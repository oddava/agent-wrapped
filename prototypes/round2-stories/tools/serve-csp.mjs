// Static server for the production build with the CLI's exact CSP header; /production/* served from the repo.
// node serve-csp.mjs <distDir> <port>
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
const [dist, port = '5360'] = process.argv.slice(2);
const repo = resolve(import.meta.dirname, '../../..');
const CSP = readFileSync(join(repo, 'src/cli/server.ts'), 'utf8').match(/'Content-Security-Policy': "([^"]+)"/)[1];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.png': 'image/png' };
createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const base = p.startsWith('/production/') ? repo : dist;
  let f = join(base, p === '/' ? 'prototypes/round2-stories/index.html' : p);
  if (!existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Content-Security-Policy': CSP });
  res.end(readFileSync(f));
}).listen(+port, '127.0.0.1');
