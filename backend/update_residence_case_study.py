"""Replace the legacy PHP Residence Management entry in an existing portfolio database."""

from uuid import NAMESPACE_URL, uuid5

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert

from db import connect_database, images, projects
from project_routes import ProjectContent
from seed_projects import FRONTEND_SRC, ROOT, SCREENSHOTS, read_json


SLUG = "residence-management"


def update_case_study():
    summary = next(project for project in read_json(ROOT / "projects.json") if project["slug"] == SLUG)
    case = next(project for project in read_json(FRONTEND_SRC / "case-studies.json") if project["slug"] == SLUG)
    case.pop("slug")
    screenshots = case.pop("images")

    engine = connect_database()
    with engine.begin() as connection:
        existing = connection.execute(
            select(projects).where(projects.c.slug == SLUG).with_for_update()
        ).mappings().one_or_none()
        if existing is None:
            raise SystemExit("Residence Management is missing. Run seed_projects.py for a fresh portfolio.")

        details = existing["details"] or {}
        draft_note = " The existing draft was kept." if existing["draft_content"] is not None else ""
        if details and "PHP" not in details.get("stack", []):
            print("Residence Management has no legacy PHP version to replace." + draft_note)
            return

        media = []
        for screenshot in screenshots:
            key = screenshot["key"]
            image_id = str(uuid5(NAMESPACE_URL, f"luyanda-portfolio/{SLUG}/{key}"))
            path = FRONTEND_SRC / "assets" / SCREENSHOTS[key]
            connection.execute(
                insert(images).values(id=image_id, content_type="image/png", data=path.read_bytes())
                .on_conflict_do_nothing(index_elements=[images.c.id])
            )
            media.append({"id": image_id, **{field: value for field, value in screenshot.items() if field != "key"}})

        content = ProjectContent(
            title=summary["title"], summary=summary["summary"], **case,
            images=media, sort_order=details.get("sort_order", 20),
        )
        connection.execute(update(projects).where(projects.c.id == existing["id"]).values(
            title=content.title, summary=content.summary,
            details=content.model_dump(mode="json", exclude={"title", "summary"}),
            revision=existing["revision"] + 1,
        ))
    print("Residence Management now uses the React Step 7 case study." + draft_note)


if __name__ == "__main__":
    update_case_study()
