# Luyanda Nkosi · Developer Portfolio

A full-stack developer portfolio with an editor for managing projects and public pages. I built the public site and editor with **React and TypeScript**, the API with **FastAPI**, and the publishing workflow with **PostgreSQL**. The public site can run as a static export of published content.

## Screenshots

[![Portfolio home page](docs/screenshots/01-home.png)](docs/screenshots/01-home.png)

| Project listing | Residence Management case study |
| --- | --- |
| [![Project listing showing featured work](docs/screenshots/02-projects.png)](docs/screenshots/02-projects.png) | [![Residence Management case study with Rooms & Beds screenshot](docs/screenshots/03-residence-case-study.png)](docs/screenshots/03-residence-case-study.png) |

[View the mobile home screenshot](docs/screenshots/04-mobile-home.png)

## Run the public portfolio locally

You need **Node.js 24** and **npm**. In the repository folder, run these commands in Windows PowerShell:

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build:static
node frontend/scripts/verify-static.mjs
npm.cmd --prefix frontend run preview -- --mode static --host 127.0.0.1 --port 4173 --strictPort
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). On macOS or Linux, use `npm` in place of `npm.cmd`. The public preview uses the published JSON and images committed in `frontend/published/`. PostgreSQL and FastAPI are needed for the editor.

## How publishing works

1. The editor saves a draft in PostgreSQL through the FastAPI API.
2. Publishing makes the approved content available to public routes.
3. The export script captures the published JSON and images. Vite uses that snapshot to build the public site, including direct case-study links.

| Folder or file | Purpose |
| --- | --- |
| `frontend/src/` | React portfolio, editor and shared components |
| `backend/` | FastAPI routes, PostgreSQL models and Alembic migrations |
| `frontend/published/` | Snapshot checked in for the public build |
| `export_published.py` | Captures public content from the running API |
| `.github/workflows/portfolio.yml` | Checks the static build and publishes it to GitHub Pages when triggered |

See [Local editor setup](LOCAL-EDITOR.md) to run the full stack and [Backend testing](BACKEND-TESTING.md) for the draft and publishing walkthrough.
