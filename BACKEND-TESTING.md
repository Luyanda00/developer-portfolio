# Practice the portfolio publishing workflow

Use the local editor and public site in separate browser tabs. Follow README.md to set up PostgreSQL, apply migration 0003 and start the app. Sign in as `editor` at http://127.0.0.1:8000/editor/ and open http://127.0.0.1:8000/ in the second tab.

Run the exercises against a practice database, or use temporary values and restore them before capturing a public export. To create a practice database in PostgreSQL’s SQL Shell as `postgres`, run `CREATE DATABASE developer_portfolio_practice OWNER portfolio_app;`. In the Command Prompt where you run Alembic, the seed script and FastAPI, set `PORTFOLIO_DB_NAME=developer_portfolio_practice` first using the Windows command `set PORTFOLIO_DB_NAME=developer_portfolio_practice`.

## Repeat this cycle for each sidebar section

1. Look at the current page in the public tab.
2. In the editor, change one or two fields. Select **Preview**. Page previews show the fields and portraits. Case-study previews use the public layout.
3. Return to editing and select **Save draft**. Reload the editor and reopen the section. The draft should still be there. Refresh the public tab. It should still show the old version.
4. Select **Publish page** or **Publish project**. Refresh the public tab. Confirm the new content and any links or images work.
5. Save another draft, select **Discard draft**, and check that the editor returns to the last published version.

| Area | Try this | Expected public result after publishing |
|---|---|---|
| Project cards | Create a practice project with a title, summary and slug. Lower its display order. | The card appears on Home and Portfolio. Its case-study URL opens after a direct refresh. |
| Case studies | Add a category, text and tech stack. Upload two screenshots, add alt text and captions, move the second screenshot to the top and replace an image. | The first image becomes the cover. The full article, captions and image viewer work. **Unpublish** hides the practice card and its URL. |
| Home | Change availability, role, specialty and footer role. Upload a portrait and set its alt text. | The hero and footer show the changes. |
| About | Edit the biography and skills, then upload or restore the original portrait. | About shows the new paragraphs, skills and portrait. |
| Qualifications | Add a qualification with an institution, a module per line and an optional HTTPS credential link. Reorder or remove an entry. | The cards and module lists follow the saved order. The credential opens its URL. |
| Achievements | Add a certificate or award with a subtitle, description and optional HTTPS link. Move it up or remove it. | The published list matches the edited entries. |
| Contact | Change the email, displayed phone number, international dialling number, GitHub and LinkedIn. Replace the portrait if desired. | The email button copies the published address, the phone uses the dialling number, and social links update wherever they appear. |

## Inspect the backend while you test

1. Open Chrome DevTools (**F12 → Network → Fetch/XHR**) in the editor.
2. Save a Contact draft. Select the `PUT /api/editor/site/contact` request. Its JSON contains your content and the revision you edited. The response returns the saved draft and a new revision.
3. In the public tab, open http://127.0.0.1:8000/api/site. The response should contain the published values. For projects, inspect http://127.0.0.1:8000/api/projects and use `/api/projects/<slug>` to inspect a published case study.
4. Repeat after publishing. Watch the editor’s separate `POST` request and the change to the public response.
5. Open an Incognito tab and visit http://127.0.0.1:8000/api/editor/site/contact and http://127.0.0.1:8000/api/editor/projects. Both should return **401** until you sign in.
6. Open one section in two signed-in tabs. Save from the first, then attempt to save from the stale tab. Expect **409**. Copy any unsaved edits, reload and reopen the section before retrying.
7. Try a duplicate project slug or a portrait file that is not an image. Expect a validation message. The published version should stay the same.

## Verify the offline public copy

1. Publish a harmless practice change, then save another revision as a draft.
2. Run `EXPORT-PUBLIC-SITE.cmd` while FastAPI is running.
3. Stop FastAPI. From the project folder, run:

   ```cmd
   python -m http.server 8080 --bind 127.0.0.1 --directory frontend/dist-static
   ```

4. Open http://127.0.0.1:8080/. Check every changed page and refresh a case-study URL directly. Expect the last published text and images. The static copy has no editor.
5. When finished, restore any test content in your working database and export again before deploying.
