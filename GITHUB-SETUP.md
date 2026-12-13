# Share the portfolio with recruiters

## 1. Add the files to your existing folder

Extract this add-on outside the project first. Copy its **contents** into your existing portfolio root, the folder that contains `START-PORTFOLIO.cmd`, `backend` and `frontend`. Include the hidden `.github` folder and `.gitignore`. Accept replacement of the root README and .gitignore. The previous README is included as LOCAL-EDITOR.md.

The `frontend/published` snapshot in the supplied archive already contains the public content. If you have published newer edits in your local editor, start the portfolio, run `EXPORT-PUBLIC-SITE.cmd` and check the fresh preview before committing. Commit the updated `frontend/published` folder. GitHub builds `frontend/dist-static` from it. The provided README screenshots reflect the snapshot supplied with your archive.

## 2. Test locally before pushing

Open PowerShell **in your existing portfolio root**. Run the commands under **Run the public portfolio locally** in README.md. Open the home page and both case studies, then refresh each case-study URL directly. Press Ctrl+C to stop the local preview.

## 3. Push the source to GitHub

First check whether this folder is already a Git repository:

```powershell
git status -sb
git remote -v
```

If those commands say this is not a Git repository, create an empty public GitHub repository named `developer-portfolio` on your account. Leave the options to add a README, license and .gitignore unchecked. From your existing portfolio root, run:

```powershell
git init -b main
git add .
git diff --cached --name-only
```

Before committing, check the displayed list. It should include README.md, .github/workflows/portfolio.yml, docs/screenshots and frontend/published. Keep .env files, database dumps, real passwords and local virtual environments out of the commit. Check the published snapshot and screenshot images for any information you do not want public.

Then run:

```powershell
git commit -m "Prepare developer portfolio for recruiters"
git remote add origin https://github.com/Luyanda00/developer-portfolio.git
git push -u origin main
```

If this folder already has a Git history, keep it. Verify that `origin` points to your **portfolio** repository. On its `main` branch, stage and review the changes, then commit and run `git push`. If you use another repository name, substitute it in the GitHub URL. Use your portfolio repository rather than the Residence Management repository.

## 4. Publish the public site with GitHub Pages

1. Open the new repository and go to **Settings → Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
2. Open **Actions → Portfolio checks and Pages → Run workflow**. Select **main** and run it.
3. Open the successful run and copy the site URL from its deployment. For the suggested repository name it should be `https://luyanda00.github.io/developer-portfolio/`.
4. Test that URL in an Incognito window. Open both case studies, refresh a direct case-study URL, and check that screenshots and navigation load.
5. Add the verified site URL near the top of README.md and in the GitHub repository’s **About → Website** field. Share the site for a quick viewing experience and the repository for source and local run instructions.

Pushes to main and pull requests run the checks. The manual workflow run publishes the current main branch. After publishing new content in your local editor, export, commit and push the updated snapshot, then run the Pages workflow again.

## 5. Run a clean-clone check

Open a second PowerShell window in Downloads. This leaves the original portfolio folder alone.

```powershell
Set-Location "$env:USERPROFILE\Downloads"
git clone https://github.com/Luyanda00/developer-portfolio.git developer-portfolio-check
Set-Location developer-portfolio-check
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build:static
node frontend/scripts/verify-static.mjs
npm.cmd --prefix frontend run preview -- --mode static --host 127.0.0.1 --port 4173 --strictPort
```

Open http://127.0.0.1:4173/. Use a different port if your first preview is still running. The fresh clone should be able to build and display the portfolio from the public snapshot alone.

GitHub reference: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
