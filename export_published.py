"""Capture the public portfolio and its screenshots for the static build."""

import argparse
import json
import re
import shutil
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.error import URLError
from urllib.request import Request, urlopen
from uuid import NAMESPACE_URL, UUID, uuid5

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / "frontend"
SNAPSHOT = FRONTEND / "published"
MAX_IMAGE_BYTES = 5 * 1024 * 1024
IMAGE_TYPES = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}
PROJECT_FIELDS = (
    "slug", "title", "summary", "category", "headline", "problem", "implementation",
    "decision", "verification", "stack", "sort_order",
)
IMAGE_FIELDS = ("id", "title", "alt", "caption")
BUNDLED_IMAGES = {
    "tcp-control": "TCP-Protectors-Control-Room.png",
    "tcp-mobile": "TCP-Protectors-Mobile-Panic.png",
    "residence-react-rooms": "Residence-React-Rooms-And-Beds.png",
    "residence-react-stay": "Residence-React-My-Stay.png",
    "residence-react-map": "Residence-React-Campus-Map.png",
    "residence-react-request": "Residence-React-Maintenance-Request.png",
}


def request_json(base_url, path):
    with urlopen(Request(base_url + path, headers={"Accept": "application/json"}), timeout=15) as response:
        return json.load(response)


def write_snapshot(staging, slug, raw_project, fetch_image, saved_images):
    if raw_project["slug"] != slug:
        raise ValueError(f"The public API returned a different project for {slug}")
    project = {field: raw_project[field] for field in PROJECT_FIELDS}
    project["images"] = []
    for raw_image in raw_project["images"]:
        image = {field: raw_image[field] for field in IMAGE_FIELDS}
        image_id = str(UUID(image["id"]))
        if image_id not in saved_images:
            content_type, content = fetch_image(image_id)
            extension = IMAGE_TYPES.get(content_type)
            if not extension or not 0 < len(content) <= MAX_IMAGE_BYTES:
                raise ValueError(f"Invalid screenshot data for {image_id}")
            filename = f"{image_id}.{extension}"
            (staging / "project-images" / filename).write_bytes(content)
            saved_images[image_id] = filename
        project["images"].append({**image, "id": image_id, "file": saved_images[image_id]})
    return project


def read_live_projects(base_url, staging):
    def image_from_api(image_id):
        with urlopen(base_url + f"/api/project-images/{image_id}", timeout=15) as response:
            return response.headers.get_content_type(), response.read(MAX_IMAGE_BYTES + 1)

    cards = request_json(base_url, "/api/projects")
    records = []
    saved_images = {}
    slugs = set()
    for card in cards:
        slug = card["slug"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug) or len(slug) > 100 or slug in slugs:
            raise ValueError(f"Invalid or duplicate project slug: {slug}")
        slugs.add(slug)
        detail = request_json(base_url, f"/api/projects/{slug}")
        if any(detail[field] != card[field] for field in ("title", "summary")):
            raise ValueError(f"{slug} changed during export. Run the export again.")
        records.append(write_snapshot(staging, slug, detail, image_from_api, saved_images))
    if request_json(base_url, "/api/projects") != cards:
        raise ValueError("The published project list changed during export. Run the export again.")
    return records


def read_bundled_projects(staging):
    source = FRONTEND / "src"
    cards = json.loads((ROOT / "projects.json").read_text(encoding="utf-8"))
    studies = {
        case["slug"]: case for case in json.loads((source / "case-studies.json").read_text(encoding="utf-8"))
    }
    records = []
    saved_images = {}
    for index, card in enumerate(cards, start=1):
        slug = card["slug"]
        study = studies[slug]
        media = {}
        images = []
        for screenshot in study["images"]:
            key = screenshot["key"]
            image_id = str(uuid5(NAMESPACE_URL, f"luyanda-portfolio/{slug}/{key}"))
            media[image_id] = source / "assets" / BUNDLED_IMAGES[key]
            images.append({**screenshot, "id": image_id})

        def image_from_source(image_id):
            return "image/png", media[image_id].read_bytes()

        project = {**study, **card, "images": images, "sort_order": index * 10}
        records.append(write_snapshot(staging, slug, project, image_from_source, saved_images))
    return records


def read_site_content(base_url, staging, bundled):
    if bundled:
        return json.loads((FRONTEND / "src/site-defaults.json").read_text(encoding="utf-8"))
    content = request_json(base_url, "/api/site")
    original = json.loads(json.dumps(content))
    for section in ("home", "about", "contact"):
        portrait = content[section]["portrait"]
        if portrait is None:
            continue
        image_id = str(UUID(portrait))
        with urlopen(base_url + f"/api/project-images/{image_id}", timeout=15) as response:
            content_type = response.headers.get_content_type()
            data = response.read(MAX_IMAGE_BYTES + 1)
        if content_type not in IMAGE_TYPES or not 0 < len(data) <= MAX_IMAGE_BYTES:
            raise ValueError(f"Invalid published portrait for {section}")
        filename = f"{image_id}.{IMAGE_TYPES[content_type]}"
        (staging / "project-images" / filename).write_bytes(data)
        content[section]["portrait"] = filename
    if request_json(base_url, "/api/site") != original:
        raise ValueError("Page content changed during export. Run the export again.")
    return content


def export(base_url, bundled):
    with TemporaryDirectory(prefix=".portfolio-export-", dir=FRONTEND) as scratch:
        staging = Path(scratch) / "snapshot"
        (staging / "project-images").mkdir(parents=True)
        records = read_bundled_projects(staging) if bundled else read_live_projects(base_url, staging)
        (staging / "projects.json").write_text(
            json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        content = read_site_content(base_url, staging, bundled)
        (staging / "site.json").write_text(
            json.dumps(content, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        if SNAPSHOT.exists():
            previous = Path(scratch) / "previous"
            SNAPSHOT.rename(previous)
            try:
                staging.rename(SNAPSHOT)
            except OSError:
                previous.rename(SNAPSHOT)
                raise
            shutil.rmtree(previous)
        else:
            staging.rename(SNAPSHOT)
    print(f"Exported {len(records)} published case studies to {SNAPSHOT.relative_to(ROOT)}.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api", default="http://127.0.0.1:8000", help="Base URL of the local FastAPI app")
    parser.add_argument("--bundled", action="store_true", help="Export the sample case studies shipped with the project")
    args = parser.parse_args()
    try:
        export(args.api.rstrip("/"), args.bundled)
    except (OSError, URLError, KeyError, TypeError, ValueError) as error:
        print(f"Export failed: {error}", file=sys.stderr)
        if not args.bundled:
            print("Check that the integrated portfolio is running and try again.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
