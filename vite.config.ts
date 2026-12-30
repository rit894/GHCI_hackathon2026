import { readFile } from 'node:fs/promises';
import { verifyGraphApproval } from './shared/canonicalHash.ts';
import { loadAndVerifyLessonPackage } from './src/lib/lessonLoader.ts';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/GHCI_hackathon2026/',
  plugins: [
    react(),
    {
      name: 'exclude-unapproved-lessons',
      apply: 'build',
      enforce: 'pre',
      config() {
        // Even a build launched with NODE_ENV=development must stay student-only.
        return { define: { 'import.meta.env.DEV': 'false' } };
      },
      async transform(source, id) {
        const file = id.split('?')[0];
        const match = /\/lessons\/reference\/([^/]+)\.(graph|en|ta)\.json$/.exec(file);
        if (!match) return;
        const [, moduleId, kind] = match;
        const data = JSON.parse(source);
        // Keep the card, but never ship unpublished content in the JS bundle.
        if (data?.diagram_id === moduleId) {
          if (kind === 'graph') {
            if (await verifyGraphApproval(data)) return;
          } else if (data.language === kind) {
            const graph = JSON.parse(await readFile(file.replace(/\.(en|ta)\.json$/, '.graph.json'), 'utf8'));
            const result = await loadAndVerifyLessonPackage(graph, data, { allowDevDrafts: false });
            if (result.ok) return;
          }
        }
        return { code: 'null', map: null };
      },
    },
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
});
