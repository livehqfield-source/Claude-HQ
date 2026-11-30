import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const backend = process.env.HQ_BACKEND ?? 'http://127.0.0.1:8000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api/hq/ws': { target: backend.replace(/^http/, 'ws'), ws: true },
      '/api': backend,
    },
  },
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: { output: { manualChunks: { three: ['three'], r3f: ['@react-three/fiber', '@react-three/drei', '@react-three/postprocessing'] } } },
  },
});
