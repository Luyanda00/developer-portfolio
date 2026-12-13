import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { staticExport } from './scripts/static-export.mjs';

const fromFrontend = (path) => fileURLToPath(new URL(path, import.meta.url));
const pages = [
  'index.html',
  'about/index.html',
  'portfolio/index.html',
  'project.html',
  'qualification/index.html',
  'achievements/index.html',
  'contact/index.html',
  'editor/index.html',
];
const proxy = { '/api': 'http://127.0.0.1:8000', '/health': 'http://127.0.0.1:8000' };

function serveCaseStudyShell(server) {
  server.middlewares.use((request, _response, next) => {
    if (/^\/portfolio\/[a-z0-9-]+\/?(?:\?.*)?$/.test(request.url ?? '')) {
      request.url = '/project.html';
    }
    next();
  });
}

export default defineConfig(({ mode }) => {
  if (mode === 'static') {
    return {
      appType: 'mpa',
      base: './',
      publicDir: 'published',
      build: {
        outDir: 'dist-static',
        rollupOptions: { input: pages.filter((page) => page !== 'editor/index.html').map(fromFrontend) },
      },
      plugins: [staticExport(fromFrontend('.'))],
    };
  }

  return {
    appType: 'mpa',
    server: { proxy },
    preview: { proxy },
    build: { rollupOptions: { input: pages.map(fromFrontend) } },
    plugins: [{
      name: 'portfolio-case-study-route',
      configureServer: serveCaseStudyShell,
      configurePreviewServer: serveCaseStudyShell,
    }],
  };
});
