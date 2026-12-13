import os
from contextlib import asynccontextmanager
from getpass import getpass
from html import escape
from pathlib import Path
from secrets import token_urlsafe

import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select, text
from starlette.middleware.sessions import SessionMiddleware

from auth import router as auth
from db import connect_database, projects
from project_routes import editor, public
from site_routes import editor as site_editor, public as site_public


DIST = Path(__file__).resolve().parents[1] / "frontend" / "dist"
STATIC_PAGES = frozenset(("about", "portfolio", "qualification", "achievements", "contact", "editor"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    editor_password = os.getenv("PORTFOLIO_EDITOR_PASSWORD", "")
    if not editor_password:
        raise RuntimeError("Set PORTFOLIO_EDITOR_PASSWORD or start the site with python main.py")
    app.state.editor_password = editor_password.encode("utf-8")
    app.state.engine = connect_database()
    try:
        yield
    finally:
        app.state.engine.dispose()


app = FastAPI(title="Developer Portfolio", lifespan=lifespan)
app.add_middleware(
    SessionMiddleware, secret_key=token_urlsafe(48),
    session_cookie="portfolio_editor", same_site="strict", max_age=8 * 60 * 60,
    https_only=os.getenv("PORTFOLIO_HTTPS_ONLY") == "1",
)
app.include_router(auth)
app.include_router(editor)
app.include_router(public)
app.include_router(site_public)
app.include_router(site_editor)
app.mount("/assets", StaticFiles(directory=DIST / "assets", check_dir=False), name="assets")


@app.middleware("http")
async def prevent_document_caching(request: Request, call_next):
    response = await call_next(request)
    if response.headers.get("content-type", "").startswith("text/html") or request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/health")
def health(request: Request):
    with request.app.state.engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return {"status": "ok"}


def serve_page(path: str):
    file = DIST / path
    if not file.is_file():
        raise HTTPException(503, "Frontend build missing. Run npm run build in the frontend folder.")
    return FileResponse(file, media_type="text/html")


@app.get("/", include_in_schema=False)
def homepage():
    return serve_page("index.html")


@app.get("/portfolio/{slug}/", include_in_schema=False)
def case_study_shell(slug: str, request: Request):
    shell = DIST / "project.html"
    if not shell.is_file():
        raise HTTPException(503, "Frontend build missing. Run npm run build in the frontend folder.")
    with request.app.state.engine.connect() as connection:
        project = connection.execute(select(projects.c.title, projects.c.summary).where(
            projects.c.slug == slug, projects.c.published.is_(True),
        )).mappings().one_or_none()

    html = shell.read_text(encoding="utf-8")
    if project is None:
        return HTMLResponse(html, status_code=404)
    html = html.replace(
        "<title>Project | Luyanda Nkosi</title>",
        f"<title>{escape(project['title'])} | Luyanda Nkosi</title>",
        1,
    ).replace("Engineering case study by Luyanda Nkosi.", escape(project["summary"]), 1)
    return HTMLResponse(html)


@app.get("/{page}/", include_in_schema=False)
def static_page(page: str):
    if page not in STATIC_PAGES:
        raise HTTPException(404, "Page not found")
    return serve_page(f"{page}/index.html")


if __name__ == "__main__":
    if not os.getenv("PORTFOLIO_DB_PASSWORD"):
        os.environ["PORTFOLIO_DB_PASSWORD"] = getpass("Portfolio database password: ")
        if not os.environ["PORTFOLIO_DB_PASSWORD"]:
            raise SystemExit("The database password cannot be empty.")
    if not os.getenv("PORTFOLIO_EDITOR_PASSWORD"):
        os.environ["PORTFOLIO_EDITOR_PASSWORD"] = getpass("Choose an editor password for this run: ")
        if not os.environ["PORTFOLIO_EDITOR_PASSWORD"]:
            raise SystemExit("The editor password cannot be empty.")
    uvicorn.run(app, host="127.0.0.1", port=8000)
