import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { filmCopy } from './vite.film';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react(), filmCopy()],
  base: './',
  build: {
    outDir: resolve(import.meta.dirname, 'dist/demo'),
    emptyOutDir: true,
    sourcemap: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: resolve(import.meta.dirname, 'demo.html'),
      output: {
        entryFileNames: 'assets/demo-[hash].js',
        chunkFileNames: 'assets/chunk-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
