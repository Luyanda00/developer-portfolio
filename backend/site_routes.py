"""Draft and publication workflow for the portfolio's public pages."""

import json
from pathlib import Path
from typing import Annotated, Any
from urllib.parse import urlsplit
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, ValidationError
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert

from auth import require_editor
from db import images, site_sections


DEFAULTS = json.loads(
    (Path(__file__).resolve().parents[1] / "frontend/src/site-defaults.json").read_text(encoding="utf-8")
)
public = APIRouter(prefix="/api/site")
editor = APIRouter(prefix="/api/editor/site", dependencies=[Depends(require_editor)])


def https_link(value: str):
    if not value:
        return value
    parts = urlsplit(value)
    if parts.scheme != "https" or not parts.hostname or parts.username or parts.password or any(c.isspace() for c in value):
        raise ValueError("Use a complete HTTPS link")
    return value


Short = Annotated[str, StringConstraints(min_length=1, max_length=160, strip_whitespace=True)]
Long = Annotated[str, StringConstraints(max_length=5000, strip_whitespace=True)]
Link = Annotated[str, StringConstraints(max_length=1000, strip_whitespace=True), AfterValidator(https_link)]
Labels = Annotated[list[Short], Field(max_length=30)]


class Content(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Portrait(Content):
    portrait: UUID | None
    portraitAlt: Short


class Home(Portrait):
    availability: Short
    role: Short
    specialty: Short
    footerRole: Short


class About(Portrait):
    bio: Long
    skills: Labels


class Contact(Portrait):
    intro: Long
    email: str = Field(max_length=254, pattern=r"^[^\s@<>:?#/%&]+@[^\s@<>:?#/%&]+\.[^\s@<>:?#/%&]+$")
    phone: Short
    dial: str = Field(pattern=r"^\+?[0-9]{6,15}$")
    github: Link
    linkedin: Link


class Achievement(Content):
    title: Short
    label: Short
    description: Long
    tags: Labels
    link: Link


class Qualification(Achievement):
    institution: Short
    modules: Labels


class Qualifications(Content):
    entries: list[Qualification] = Field(max_length=30)


class Achievements(Content):
    entries: list[Achievement] = Field(max_length=30)


SCHEMAS = {
    "home": Home, "about": About, "qualifications": Qualifications,
    "achievements": Achievements, "contact": Contact,
}


class Revision(Content):
    revision: int = Field(ge=0)


class Draft(Revision):
    content: dict[str, Any]


def require_section(section):
    if section not in SCHEMAS:
        raise HTTPException(404, "Section not found")


def serialize(row):
    return {
        "revision": row["revision"],
        "published": row["live_content"],
        "draft": row["draft_content"],
    }


@public.get("")
def read_published(request: Request):
    with request.app.state.engine.connect() as connection:
        rows = connection.execute(select(site_sections.c.key, site_sections.c.live_content)).all()
        return {**DEFAULTS, **dict(rows)}


@editor.get("/{section}")
def read_section(section: str, request: Request):
    require_section(section)
    with request.app.state.engine.connect() as connection:
        row = connection.execute(
            select(site_sections).where(site_sections.c.key == section)
        ).mappings().one_or_none()
    return serialize(row) if row else {"revision": 0, "published": DEFAULTS[section], "draft": None}


def write_section(section, request, revision, operation, content=None):
    require_section(section)
    with request.app.state.engine.begin() as connection:
        connection.execute(insert(site_sections).values(
            key=section, live_content=DEFAULTS[section], revision=0,
        ).on_conflict_do_nothing(index_elements=[site_sections.c.key]))
        row = connection.execute(
            select(site_sections).where(site_sections.c.key == section).with_for_update()
        ).mappings().one()
        if revision != row["revision"]:
            raise HTTPException(409, "This section changed in another tab. Copy your edits and reopen the section.")
        if operation == "save":
            portrait = content.get("portrait")
            if portrait and not connection.scalar(select(images.c.id).where(images.c.id == portrait)):
                raise HTTPException(422, "The selected portrait does not exist")
            values = {"draft_content": content}
        else:
            if row["draft_content"] is None:
                raise HTTPException(409, "Save a draft first")
            values = {"draft_content": None}
            if operation == "publish":
                values["live_content"] = row["draft_content"]
        changed = connection.execute(update(site_sections).where(site_sections.c.key == section).values(
            **values, revision=revision + 1,
        ).returning(*site_sections.c)).mappings().one()
        return serialize(changed)


@editor.put("/{section}")
def save_section(section: str, draft: Draft, request: Request):
    require_section(section)
    try:
        content = SCHEMAS[section].model_validate(draft.content).model_dump(mode="json")
    except ValidationError as error:
        errors = error.errors(include_url=False, include_context=False, include_input=False)
        for item in errors:
            item["loc"] = ["body", *item["loc"]]
        raise HTTPException(422, errors) from None
    return write_section(section, request, draft.revision, "save", content)


@editor.post("/{section}/publish")
def publish_section(section: str, revision: Revision, request: Request):
    return write_section(section, request, revision.revision, "publish")


@editor.post("/{section}/discard")
def discard_section(section: str, revision: Revision, request: Request):
    return write_section(section, request, revision.revision, "discard")
