from io import BytesIO
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Request, Response, UploadFile
from PIL import Image, UnidentifiedImageError
from PIL.Image import DecompressionBombError
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import insert, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert

from auth import require_editor
from db import images, projects, site_sections


public = APIRouter(prefix="/api")
editor = APIRouter(prefix="/api/editor", dependencies=[Depends(require_editor)])
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 24_000_000
IMAGE_TYPES = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp"}


class ProjectImage(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: UUID
    title: str = Field(min_length=1, max_length=160)
    alt: str = Field(min_length=1, max_length=300)
    caption: str = Field(default="", max_length=500)


class ProjectContent(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    summary: str = Field(min_length=1, max_length=2000)
    category: str = Field(default="", max_length=120)
    headline: str = Field(default="", max_length=200)
    problem: str = Field(default="", max_length=8000)
    implementation: str = Field(default="", max_length=8000)
    decision: str = Field(default="", max_length=8000)
    verification: str = Field(default="", max_length=8000)
    stack: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]] = Field(default_factory=list, max_length=24)
    images: list[ProjectImage] = Field(default_factory=list, max_length=12)
    sort_order: int = Field(default=100, ge=0, le=9999)


class ProjectEdit(ProjectContent):
    revision: int | None = Field(default=None, ge=1)


class ProjectDraft(ProjectContent):
    slug: str = Field(min_length=1, max_length=100, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")


class Revision(BaseModel):
    revision: int | None = Field(default=None, ge=1)


def current_content(row):
    return ProjectContent(
        title=row["title"], summary=row["summary"], **(row["details"] or {}),
    ).model_dump(mode="json")


def public_content(row):
    return {"slug": row["slug"], **current_content(row)}


def editor_content(row):
    return {
        "id": row["id"], "slug": row["slug"], "published": row["published"],
        "revision": row["revision"], "has_draft": row["draft_content"] is not None,
        **(row["draft_content"] or current_content(row)),
    }


def public_cards(request: Request, include_content: bool):
    order = projects.c.details["sort_order"].as_integer()
    order_by = (order.asc().nulls_last(), projects.c.id)
    columns = [
        projects.c.slug, projects.c.title, projects.c.summary,
    ]
    if include_content:
        columns.extend((
            projects.c.details["category"].as_string().label("category"),
            projects.c.details["images"][0].label("cover"),
        ))
    with request.app.state.engine.connect() as connection:
        rows = connection.execute(
            select(*columns).where(projects.c.published.is_(True)).order_by(*order_by),
        ).mappings()
        return [dict(row) for row in rows]


@public.get("/projects")
def list_projects(request: Request, include_content: bool = False):
    return public_cards(request, include_content)


@public.get("/projects/{slug}")
def get_project(slug: str, request: Request):
    with request.app.state.engine.connect() as connection:
        row = connection.execute(
            select(projects).where(projects.c.slug == slug, projects.c.published.is_(True)),
        ).mappings().one_or_none()
    if row is None:
        raise HTTPException(404, "Project not found")
    return public_content(row)


@editor.get("/projects")
def list_editor_projects(request: Request):
    with request.app.state.engine.connect() as connection:
        rows = connection.execute(select(projects).order_by(projects.c.id)).mappings()
        return [editor_content(row) for row in rows]


def verify_images(connection, content):
    ids = {image["id"] for image in content.get("images", [])}
    if ids and set(connection.scalars(select(images.c.id).where(images.c.id.in_(ids)))) != ids:
        raise HTTPException(422, "One or more selected screenshots do not exist")


@editor.post("/projects", status_code=201)
def create_project(draft: ProjectDraft, request: Request):
    content = draft.model_dump(mode="json", exclude={"slug"})
    with request.app.state.engine.begin() as connection:
        verify_images(connection, content)
        row = connection.execute(
            pg_insert(projects).values(
                slug=draft.slug, title=draft.title, summary=draft.summary,
                published=False, draft_content=content,
            ).on_conflict_do_nothing(index_elements=[projects.c.slug]).returning(*projects.c),
        ).mappings().one_or_none()
    if row is None:
        raise HTTPException(409, "That project URL is already in use")
    return editor_content(row)


def lock_project(connection, project_id: int, expected_revision: int | None):
    row = connection.execute(
        select(projects).where(projects.c.id == project_id).with_for_update(),
    ).mappings().one_or_none()
    if row is None:
        raise HTTPException(404, "Project not found")
    if expected_revision is not None and row["revision"] != expected_revision:
        raise HTTPException(409, "This project has changed. Copy any unsaved edits, then reopen it before saving.")
    return row


def change_project(connection, row, **changes):
    updated = connection.execute(
        update(projects).where(projects.c.id == row["id"])
        .values(revision=row["revision"] + 1, **changes).returning(*projects.c),
    ).mappings().one()
    return editor_content(updated)


@editor.put("/projects/{project_id}")
def edit_project(project_id: int, changes: ProjectEdit, request: Request):
    with request.app.state.engine.begin() as connection:
        row = lock_project(connection, project_id, changes.revision)
        content = {
            **(row["draft_content"] or current_content(row)),
            **changes.model_dump(mode="json", exclude={"revision"}, exclude_unset=True),
        }
        verify_images(connection, content)
        return change_project(connection, row, draft_content=content)


@editor.post("/projects/{project_id}/publish")
def publish_project(project_id: int, request: Request, expected: Revision | None = None):
    with request.app.state.engine.begin() as connection:
        row = lock_project(connection, project_id, expected.revision if expected else None)
        content = dict(row["draft_content"] or current_content(row))
        verify_images(connection, content)
        title = content.pop("title")
        summary = content.pop("summary")
        return change_project(
            connection, row, title=title, summary=summary, details=content,
            published=True, draft_content=None,
        )


@editor.post("/projects/{project_id}/unpublish")
def unpublish_project(project_id: int, request: Request, expected: Revision):
    with request.app.state.engine.begin() as connection:
        row = lock_project(connection, project_id, expected.revision)
        return change_project(connection, row, published=False)


@editor.post("/projects/{project_id}/discard-draft")
def discard_project_draft(project_id: int, request: Request, expected: Revision):
    with request.app.state.engine.begin() as connection:
        row = lock_project(connection, project_id, expected.revision)
        if not row["published"]:
            raise HTTPException(409, "A published version is required to discard a draft")
        return change_project(connection, row, draft_content=None)


@editor.post("/images", status_code=201)
def upload_image(request: Request, file: Annotated[UploadFile, File()]):
    if file.size is not None and file.size > MAX_IMAGE_BYTES:
        raise HTTPException(413, "Choose an image no larger than 5 MB")
    data = file.file.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "Choose an image no larger than 5 MB")
    try:
        with Image.open(BytesIO(data)) as image:
            content_type = IMAGE_TYPES.get(image.format)
            if not content_type or image.width * image.height > MAX_IMAGE_PIXELS:
                raise HTTPException(422, "Use PNG, JPEG or WebP with up to 24 megapixels")
            image.verify()
    except (UnidentifiedImageError, DecompressionBombError, OSError, SyntaxError, ValueError):
        raise HTTPException(422, "The chosen image could not be read") from None

    image_id = str(uuid4())
    with request.app.state.engine.begin() as connection:
        connection.execute(insert(images).values(id=image_id, content_type=content_type, data=data))
    return {"id": image_id}


def load_image(request: Request, image_id: UUID, published_only: bool):
    key = str(image_id)
    query = select(images.c.content_type, images.c.data).where(images.c.id == key)
    if published_only:
        referenced = select(projects.c.id).where(
            projects.c.published.is_(True), projects.c.details.contains({"images": [{"id": key}]}),
        ).exists()
        page_reference = select(site_sections.c.key).where(
            site_sections.c.live_content["portrait"].as_string() == key,
        ).exists()
        query = query.where(referenced | page_reference)
    with request.app.state.engine.connect() as connection:
        row = connection.execute(query).mappings().one_or_none()
    if row is None:
        raise HTTPException(404, "Image not found")
    return Response(
        row["data"], media_type=row["content_type"],
        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"},
    )


@public.get("/project-images/{image_id}")
def public_image(image_id: UUID, request: Request):
    return load_image(request, image_id, published_only=True)


@editor.get("/images/{image_id}")
def editor_image(image_id: UUID, request: Request):
    return load_image(request, image_id, published_only=False)
