"""Import the portfolio's two case studies without overwriting existing edits."""

import json
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert

from db import connect_database, images, projects
from project_routes import ProjectContent


ROOT = Path(__file__).resolve().parents[1]
FRONTEND_SRC = ROOT / "frontend" / "src"
SCREENSHOTS = {
    "tcp-control": "TCP-Protectors-Control-Room.png",
    "tcp-mobile": "TCP-Protectors-Mobile-Panic.png",
    "residence-react-rooms": "Residence-React-Rooms-And-Beds.png",
    "residence-react-stay": "Residence-React-My-Stay.png",
    "residence-react-map": "Residence-React-Campus-Map.png",
    "residence-react-request": "Residence-React-Maintenance-Request.png",
}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def seed():
    summaries = read_json(ROOT / "projects.json")
    studies = {case["slug"]: case for case in read_json(FRONTEND_SRC / "case-studies.json")}
    engine = connect_database()
    try:
        with engine.begin() as connection:
            for index, summary in enumerate(summaries, start=1):
                slug = summary["slug"]
                # An insert that loses a race with another seed still reads the committed row below.
                connection.execute(insert(projects).values(
                    **summary, published=True,
                ).on_conflict_do_nothing(index_elements=[projects.c.slug]))
                row = connection.execute(
                    select(projects).where(projects.c.slug == slug).with_for_update(),
                ).mappings().one()
                if row["details"] is not None or row["draft_content"] is not None:
                    print(f"Already managed: {slug}")
                    continue

                case = dict(studies[slug])
                case.pop("slug")
                media = []
                for screenshot in case.pop("images"):
                    key = screenshot["key"]
                    image_id = str(uuid5(NAMESPACE_URL, f"luyanda-portfolio/{slug}/{key}"))
                    connection.execute(insert(images).values(
                        id=image_id, content_type="image/png",
                        data=(FRONTEND_SRC / "assets" / SCREENSHOTS[key]).read_bytes(),
                    ).on_conflict_do_nothing(index_elements=[images.c.id]))
                    media.append({"id": image_id, **{k: v for k, v in screenshot.items() if k != "key"}})
                content = ProjectContent(
                    title=row["title"], summary=row["summary"], **case, images=media, sort_order=index * 10,
                )
                connection.execute(update(projects).where(projects.c.id == row["id"]).values(
                    details=content.model_dump(mode="json", exclude={"title", "summary"}),
                    revision=row["revision"] + 1,
                ))
                print(f"Imported case study: {slug}")
    finally:
        engine.dispose()


if __name__ == "__main__":
    seed()
