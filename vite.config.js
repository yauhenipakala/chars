import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  // index.html and app source live under src/, so that is the Vite root.
  root: 'src',
  // Relative URLs, so the build works from any subfolder (e.g. /chars/).
  base: './',
  build: {
    // Emit the production bundle to <projectRoot>/dist, not src/dist.
    outDir: '../dist',
    emptyOutDir: true,
  },
  test: {
    // Tests live at the project root (../test relative to the Vite root),
    // so pin Vitest's root back to the project so its globs resolve.
    root: projectRoot,
    environment: 'node',
    include: ['test/**/*.test.js'],
  },
});
