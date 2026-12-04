import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const trial = 'src/features/tiny-forest/prototype';
const pages = ['index.html', `${trial}/index.html`, `${trial}/a/index.html`,
  `${trial}/b/index.html`, `${trial}/c/index.html`, `${trial}/c/probe.html`];

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'node_modules/.cache/bioquest-ar-review',
    rollupOptions: { input: pages.map((page) => resolve(page)) },
  },
});
