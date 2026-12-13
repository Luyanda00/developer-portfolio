import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../dist-static/', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const fileExists = (url) => existsSync(url) && statSync(url).isFile();

const snapshot = JSON.parse(read('projects.json'));
const site = JSON.parse(read('site.json'));
assert.ok(Array.isArray(snapshot) && snapshot.length > 0, 'The public snapshot needs published projects');
assert.ok(fileExists(new URL('.nojekyll', root)), 'Missing .nojekyll');
assert.ok(!existsSync(new URL('editor/', root)), 'Editor found in the public build');
assert.ok(!existsSync(new URL('project.html', root)), 'Unprocessed project shell found');

const pages = [
  '', 'about/', 'portfolio/', 'qualification/', 'achievements/', 'contact/',
  ...snapshot.map((project) => `portfolio/${project.slug}/`),
];

for (const page of pages) {
  const url = new URL(page, root);
  const html = read(`${page}index.html`);
  const expectedBase = page ? '../'.repeat(page.split('/').filter(Boolean).length) : './';
  assert.ok(html.includes(`data-static-root="${expectedBase}"`), `Wrong static root on /${page}`);
  const assets = [...html.matchAll(/(?:href|src)="([^"]*\/assets\/[^"]+)"/g)];
  assert.ok(assets.length >= 2, `Missing bundles on /${page}`);

  for (const [, path] of assets) {
    const resolved = new URL(path, url);
    assert.ok(resolved.href.startsWith(root.href) && fileExists(resolved), `Broken asset on /${page}: ${path}`);
  }
}

for (const project of snapshot) {
  const html = read(`portfolio/${project.slug}/index.html`);
  assert.ok(html.includes(`data-project-slug="${project.slug}"`), `Missing project route: ${project.slug}`);
  for (const image of project.images) {
    assert.ok(fileExists(new URL(`project-images/${encodeURIComponent(image.file)}`, root)), `Missing image: ${image.file}`);
  }
}

for (const key of ['home', 'about', 'contact']) {
  assert.ok(site[key], `Missing page data: ${key}`);
  const portrait = site[key].portrait;
  if (portrait) {
    assert.ok(fileExists(new URL(`project-images/${encodeURIComponent(portrait)}`, root)), `Missing portrait: ${key}`);
  }
}

console.log(`Verified ${pages.length} static routes, relative assets and published images under ${fileURLToPath(root)}`);
