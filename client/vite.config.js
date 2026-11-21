import { defineConfig } from 'vite';

// In development the Rust server runs on :8080 and Vite forwards /api to it.
// In production the server serves the built bundle itself.
export default defineConfig({
  server: {
    host: true,
    port: 5173,
    proxy: { '/api': 'http://127.0.0.1:8080' },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
