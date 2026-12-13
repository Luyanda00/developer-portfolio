# Luyanda Nkosi Portfolio

This version combines the updated React, TypeScript and Vite portfolio with the FastAPI and PostgreSQL backend. Use the editor sidebar to manage projects, case studies, Home, About, Qualifications, Achievements and Contact. Each page and project has its own draft and published version.

## Update Residence Management on an existing database

This package replaces the Residence Management case study with the React/TypeScript Step 7 version and includes its updated static preview. Once your backend environment is ready and PostgreSQL is running, run `UPDATE-RESIDENCE-CASE-STUDY.cmd` from the project folder. Enter the same PostgreSQL password you use with `START-PORTFOLIO.cmd`.

The command updates only the legacy Residence Management entry. It keeps the existing URL, publication status, display order and any saved draft. If the editor still shows a saved draft containing the PHP text, review it before publishing it. Re-running the command skips a case study that already uses the React stack.

On a fresh database, the normal `seed_projects.py` command loads the React case study. To refresh the static export with changes from your own database, publish the changes you want visible and run `EXPORT-PUBLIC-SITE.cmd` with the portfolio running.

## Upgrade an existing local installation

Stop the previous FastAPI server, extract this package into a new folder, and point it at your existing PostgreSQL database. From the new project's `backend` folder, follow the commands in step 2. `alembic upgrade head` adds the page-content table, and the import preserves existing project edits. Default page content is available immediately. If you already have a Python virtual environment, you can use its full executable path for these commands.

## Local setup on Windows

Extract this ZIP into a new folder. You’ll need Python 3.12 or 3.13 and PostgreSQL running locally. The React build is included, so Node.js is only needed when editing the frontend code.

### 1. PostgreSQL

If your previous backend already connects successfully as `portfolio_app` to `developer_portfolio` on port 5432, reuse that database and continue to step 2. The migration adds the new editor fields. The import keeps existing titles, summaries and publication flags for matching slugs, and skips case studies that already have managed content.

For a fresh setup, open PostgreSQL’s **SQL Shell (psql)** as `postgres` and run:

```sql
CREATE ROLE portfolio_app LOGIN;
\password portfolio_app
CREATE DATABASE developer_portfolio OWNER portfolio_app;
\q
```

The password you choose for `portfolio_app` is the **database password**. Use it for the migration, import and startup prompts.

### 2. Install and import once

Open Command Prompt in the extracted folder containing this README and run these commands in order:

```cmd
cd backend
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\python.exe seed_projects.py
```

You can use `python -m venv .venv` if you installed Python without the `py` launcher. The import loads TCP Protectors and Residence Management with their existing screenshots. On an empty database, both start published. It is safe to rerun the import.

### 3. Start the integrated site

From the `backend` folder:

```cmd
.venv\Scripts\python.exe main.py
```

After the first setup you can also open `START-PORTFOLIO.cmd` from the project folder. Enter the PostgreSQL password, then choose an **editor password** for this run. Keep the terminal running.

- Public site — http://127.0.0.1:8000/
- Editor — http://127.0.0.1:8000/editor/
- Database health — http://127.0.0.1:8000/health

Sign in as `editor` with the editor password. FastAPI serves the React build and the API together at port 8000. The old `python -m http.server` command serves static files only.

The default database connection can also be configured through `PORTFOLIO_DB_HOST`, `PORTFOLIO_DB_PORT`, `PORTFOLIO_DB_NAME`, `PORTFOLIO_DB_USER` and `PORTFOLIO_DB_PASSWORD`. To skip the editor password prompt, supply `PORTFOLIO_EDITOR_PASSWORD` through the environment. The app binds to loopback for local review.

## Edit and publish a project

1. Select a project or choose **New**. Enter its title, short description, category and case-study content. The URL slug is chosen when the project is created. Lower display-order numbers appear first.
2. Upload or replace screenshots, fill in alt text and captions, and arrange them with the arrow buttons. The first screenshot is the cover. The editor accepts PNG, JPEG and WebP up to 5 MB each.
3. Use **Preview** to check the case study. Then go back to editing and select **Save draft**. A saved draft survives closing and reopening the editor. The previous published version stays visible.
4. Select **Publish project** to show the saved draft. Existing links continue to work. New projects receive a public page under `/portfolio/<slug>/`. Use **Unpublish** to hide a project and **Discard draft** to return to the published version.

Publishing is a database operation. Refresh the public page to see the change. No Vite rebuild is needed for project edits made through the dashboard.

## Edit the public pages

Open a page using the editor sidebar. Change its fields or reorder entries, preview, save the draft and select **Publish page**. Published content appears on the public site after refresh. Use **Discard draft** to revert your unpublished edits to the last published version.

See [BACKEND-TESTING.md](BACKEND-TESTING.md) for exercises that cover every editor section, HTTP responses and the static export.

## Change the React design

With the backend running, open a second Command Prompt and use Node.js 22.12+ or 24 LTS:

```cmd
cd frontend
npm ci
npm run dev
```

Open Vite’s printed URL. Vite proxies API requests to the local FastAPI backend. After a code or design change, run `npm run build` from `frontend` to update the build served by FastAPI on port 8000.

## How the integration works

- **React** renders public pages and the private editor. Each case study loads by its slug through the API. Editor preview uses the same case-study component.
- **FastAPI** verifies editor access, validates input and uploads, and reads only published projects for public requests.
- **PostgreSQL** stores project content, the separate draft and screenshot files. Publishing applies the draft inside a transaction. A revision number prevents a stale editor tab from silently overwriting newer changes.
- **Alembic** upgrades the original project table. `seed_projects.py` imports the initial case studies from the supplied React files. Once imported, project content is updated through the dashboard.

## Export the public portfolio

The project includes a static build of the two bundled case studies in `frontend/dist-static/`.
Use it to preview the recruiter site with FastAPI and PostgreSQL stopped. From the folder
containing this README, run:

```cmd
py -3 -m http.server 8080 --bind 127.0.0.1 --directory frontend/dist-static
```

Open http://127.0.0.1:8080/. Check the project cards and open both case studies. Stop the
preview with Ctrl+C.

To export the changes you publish in your local editor:

1. Start the integrated site at http://127.0.0.1:8000/.
2. Save and publish the changes in the editor.
3. Double-click `EXPORT-PUBLIC-SITE.cmd`. It captures the published projects, page content and images
   from the local public API, installs frontend dependencies if missing, and builds the static
   site. You can preview it with the command above after stopping the backend.
4. Upload the **contents** of `frontend/dist-static/` to your static host. This version contains
   the public pages, case studies and images. The editor remains available on your local
   integrated site.

The export replaces `frontend/published/` after a successful capture. This folder holds
`projects.json`, `site.json` and their image files. Commit it with the source so a future CI runner can
regenerate the export with `npm --prefix frontend ci` followed by
`npm --prefix frontend run build:static`. These build commands work with FastAPI and PostgreSQL
stopped. When you publish further updates in the editor, capture and deploy a new export.

The launcher uses port 8000 for capture. To capture from a different local API port, run
`py -3 export_published.py --api http://127.0.0.1:8001` before building the static site.
