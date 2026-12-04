// Production build of the proof into the scratchpad (nothing written into the repo).
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
const ROOT = process.cwd().replaceAll('\\', '/');
const require = createRequire(ROOT + '/package.json');
const { build } = await import(pathToFileURL(require.resolve('vite')).href);
const OUT = process.argv[2];
await build({
  configFile: false, root: ROOT, base: '/', logLevel: 'warn', publicDir: false,
  build: { outDir: OUT, emptyOutDir: true, assetsInlineLimit: 0, sourcemap: false, rollupOptions: { input: ROOT + '/prototypes/round2-proof/index.html', output: { entryFileNames: 'assets/app-[hash].js', assetFileNames: 'assets/[name]-[hash][extname]' } } },
});
// runtime-fetched files the bundler cannot see
mkdirSync(`${OUT}/production/round2/music`, { recursive: true });
for (const f of ['shortcut-parade.cues.json', 'shortcut-parade.ogg']) copyFileSync(`${ROOT}/production/round2/music/${f}`, `${OUT}/production/round2/music/${f}`);
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = `${d}/${f}`; if (statSync(p).isDirectory()) walk(p); else { const b = readFileSync(p); files.push({ f: p.slice(OUT.length), raw: b.length, gz: gzipSync(b).length }); } } };
walk(OUT);
writeFileSync(`${OUT}.sizes.json`, JSON.stringify(files, null, 1));
console.table(files);
