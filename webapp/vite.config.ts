import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `npm run dev:web` serves the webapp with hot reload and forwards /ws to a running agent on 8765.
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  server: { host: true, proxy: { '/ws': { target: 'ws://127.0.0.1:8765', ws: true } } },
});
