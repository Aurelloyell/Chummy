import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  root: 'src/client',
  build: {
    outDir: '../../dist/client',
    emptyOutDir: true
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:4848',
      '/overlay': 'http://127.0.0.1:4848',
      '/ws': {
        target: 'ws://127.0.0.1:4848',
        ws: true
      }
    }
  }
});
