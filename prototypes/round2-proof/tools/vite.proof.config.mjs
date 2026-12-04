import { defineConfig } from 'vite';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../../..');
export default defineConfig({ root, base: '/', build: { outDir: process.env.OUTDIR, emptyOutDir: true, assetsInlineLimit: 0, rollupOptions: { input: resolve(root, 'prototypes/round2-proof/index.html') } } });
