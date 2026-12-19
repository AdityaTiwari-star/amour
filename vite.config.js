import { defineConfig } from 'vite';

// Relative base keeps the static build deployable from any GitHub Pages path.
export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});
