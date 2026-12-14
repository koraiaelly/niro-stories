import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The built app goes straight into ../public, which the Cloudflare Worker serves as static assets.
// Cloudflare's own deploy step stays unchanged: it never runs this build.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../public',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    target: 'es2020',
  },
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
});
