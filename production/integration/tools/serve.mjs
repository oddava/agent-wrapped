// Static server for a built bundle (dist/demo or dist/web) with the CLI's exact security headers: the CSP string is read
// from src/cli/server.ts so a CSP run always tests what ships. Serves .ogg (unlike the CLI today; SERVER-REQUESTS.md #1).
// node production/integration/tools/serve.mjs <distDir> <port> [entry=demo.html]
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, resolve, normalize } from 'node:path';
const [distArg, port = '5370', entry = 'demo.html'] = process.argv.slice(2);
const dist = resolve(distArg);
const repo = resolve(import.meta.dirname, '../../..');
const CSP = readFileSync(join(repo, 'src/cli/server.ts'), 'utf8').match(/'Content-Security-Policy': "([^"]+)"/)[1];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.ogg': 'audio/ogg', '.json': 'application/json' };
const server = createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = normalize(join(dist, p === '/' ? entry : p));
  const headers = { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
  if (!f.startsWith(dist) || !existsSync(f) || statSync(f).isDirectory() || !TYPES[extname(f)]) { res.writeHead(404, headers); return res.end(); }
  res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(f)] });
  res.end(readFileSync(f));
}).listen(+port, '127.0.0.1', () => console.log(`serving ${dist} on http://127.0.0.1:${port}/ (CSP from src/cli/server.ts)`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
