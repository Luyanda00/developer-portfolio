import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

export function staticExport(root) {
  const snapshot = join(root, 'published');
  const projects = JSON.parse(readFileSync(join(snapshot, 'projects.json'), 'utf8'));
  if (!Array.isArray(projects)) throw new Error('Published projects must be an array.');
  const slugs = new Set();
  for (const project of projects) {
    const { slug, title, summary, images } = project;
    if (typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
        slug.length > 100 || slugs.has(slug) || typeof title !== 'string' ||
        typeof summary !== 'string' || !Array.isArray(images)) {
      throw new Error(`Invalid published project: ${slug}`);
    }
    slugs.add(slug);
    for (const image of images) {
      if (!/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(image.file) ||
          !statSync(join(snapshot, 'project-images', image.file)).isFile()) {
        throw new Error(`Invalid screenshot for ${slug}: ${image.file}`);
      }
    }
  }

  return {
    name: 'portfolio-static-export',
    transformIndexHtml(html, { filename }) {
      const depth = dirname(relative(root, filename)).split(sep).filter((item) => item !== '.').length;
      const base = depth ? '../'.repeat(depth) : './';
      return html.replace('<body ', `<body data-static-root="${base}" `);
    },
    writeBundle({ dir }) {
      const shellPath = join(dir, 'project.html');
      const shell = readFileSync(shellPath, 'utf8')
        .replaceAll('="./assets/', '="../../assets/')
        .replace('data-static-root="./"', 'data-static-root="../../"');

      for (const { slug, title, summary } of projects) {
        const target = join(dir, 'portfolio', slug);
        mkdirSync(target, { recursive: true });
        const page = shell
          .replace('data-page="project"', `data-page="project" data-project-slug="${slug}"`)
          .replace('<title>Project | Luyanda Nkosi</title>', () => `<title>${escapeHtml(title)} | Luyanda Nkosi</title>`)
          .replace('Engineering case study by Luyanda Nkosi.', () => escapeHtml(summary));
        writeFileSync(join(target, 'index.html'), page, 'utf8');
      }
      rmSync(shellPath);
      writeFileSync(join(dir, '.nojekyll'), '');
    },
  };
}
