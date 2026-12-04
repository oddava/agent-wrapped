// Re-review probe 1: are the browser content routes unreachable through method, path or encoding tricks?
// Synthetic only. Usage: node production/content-analysis/review2/p1-routes.mjs <scratch-dir>
// Needs the throwaway build at production/content-analysis/review/build.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import { getDemoReport } from '../review/build/src/analytics/demo-fixtures.js';
import { startLocalServer } from '../review/build/src/cli/server.js';

const staticDir = mkdtempSync(join(process.argv[2], 'p1-static-'));
writeFileSync(join(staticDir, 'index.html'), '<!doctype html><title>x</title>');
const demo = getDemoReport('night-owl');
const contentBearing = structuredClone(demo); // carries content + content.private, as a worst case scan result
contentBearing.isDemo = false;
const plan = { planId: 'plan_' + 'a'.repeat(16), generatedAtIso: demo.generatedAtIso, year: 2026, timezone: 'UTC',
  candidates: [], neverReadManifest: ['x'] };
let calls = [];
const server = await startLocalServer({ staticDir, mode: 'local', plan, onExecuteScan: async (req, _p, _s, content) => {
  calls.push({ content: content ?? null });
  return structuredClone(contentBearing);
} });
const url = new URL(server.launchUrl);
const host = url.host;
const origin = url.origin;

// Raw socket so nothing normalizes the request target.
function raw(method, target, headers = {}, body = '') {
  return new Promise((resolve) => {
    const socket = connect({ host: '127.0.0.1', port: Number(url.port) });
    let data = '';
    socket.on('data', d => { data += d; });
    socket.on('end', () => resolve(data));
    socket.on('error', e => resolve('SOCKET_ERROR ' + e.code));
    const lines = [`${method} ${target} HTTP/1.1`, `Host: ${host}`, 'Connection: close',
      ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`), `Content-Length: ${Buffer.byteLength(body)}`, '', body];
    socket.end(lines.join('\r\n'));
  });
}
const status = (resp) => resp.split('\r\n')[0].replace('HTTP/1.1 ', '');
// Responses are chunked; keep only the JSON object between the first { and the last }.
const bodyOf = (resp) => { const b = resp.slice(resp.indexOf('\r\n\r\n') + 4); return b.includes('{') ? b.slice(b.indexOf('{'), b.lastIndexOf('}') + 1) : b; };
const good = (token) => ({ Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` });

const session = JSON.parse(bodyOf(await raw('POST', '/api/session', good(url.hash.slice(7)), '{}'))).sessionToken;
const auth = good(session);

// 1. Start an ordinary (metadata) scan so a report exists, then check /api/report.
console.log('scan:', status(await raw('POST', '/api/scan', auth, JSON.stringify({ planId: plan.planId, candidateIds: [] }))));
for (let i = 0; i < 100; i++) {
  const s = JSON.parse(bodyOf(await raw('POST', '/api/status', auth, '{}'))).state;
  if (s === 'ready' || s === 'error') break;
  await new Promise(r => setTimeout(r, 20));
}
const report = bodyOf(await raw('POST', '/api/report', auth, '{}'));
console.log('onExecuteScan content flag(s):', JSON.stringify(calls));
console.log('/api/report has content:', report.includes('"content":{'), '| has private:', report.includes('"private"'),
  '| has safety:', report.includes('"safety"'), '| bytes:', report.length);

// 2. Content routes through path and method variants.
const targets = [
  '/api/content/phrases', '/api/content/phrases/', '/API/content/phrases', '/api/Content/phrases', '/Api/content/phrases',
  '/api/content%2Fphrases', '/api%2Fcontent%2Fphrases', '/api/%63ontent/phrases', '/%61pi/content/phrases',
  '/api//content/phrases', '//api/content/phrases', '/api/./content/phrases', '/api/content/../content/phrases',
  '/./api/content/phrases', '/api/content/phrases?action=list', '/api/content/phrases;x', '/api/content/phrases%00',
  '/api/content/phrases%20', '/api/content/phrases%2e', '/api/content/phrases\t', '/api\\content\\phrases',
  `http://${host}/api/content/phrases`, '/api/content/consent', '/api/content/sample', '/api/content/forget',
];
const methods = ['POST', 'GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE', 'PATCH'];
const seen = new Map();
for (const target of targets) {
  for (const method of methods) {
    const body = method === 'POST' || method === 'PUT' || method === 'PATCH' ? JSON.stringify({ action: 'list' }) : '';
    const resp = await raw(method, target, auth, body);
    const key = `${status(resp)} ${bodyOf(resp).slice(0, 40)}`;
    if (/^2\d\d/.test(status(resp))) console.log('  !! 2xx for', method, JSON.stringify(target), key);
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
}
console.log(`${targets.length} targets x ${methods.length} methods; responses:`);
for (const [k, n] of seen) console.log('  ', String(n).padStart(3), k);
const asterisk = await raw('OPTIONS', '*', auth, '');
console.log('OPTIONS * ->', status(asterisk));

await server.close();

// 3. Deferred-consent variants on /api/scan, each on a fresh server (should never start a content scan).
for (const variant of [{ deferForContentConsent: true }, { deferForContentConsent: 'true' }, { deferForContentConsent: 1 },
  { content: true }, { count: true }]) {
  const flags = [];
  const s2 = await startLocalServer({ staticDir, mode: 'local', plan, onExecuteScan: async (_r, _p, _s, content) => {
    flags.push(content ?? null);
    return structuredClone(contentBearing);
  } });
  const u2 = new URL(s2.launchUrl);
  const raw2 = (target, headers, body) => new Promise((resolve) => {
    const socket = connect({ host: '127.0.0.1', port: Number(u2.port) });
    let data = '';
    socket.on('data', d => { data += d; });
    socket.on('end', () => resolve(data));
    socket.end([`POST ${target} HTTP/1.1`, `Host: ${u2.host}`, 'Connection: close',
      ...Object.entries({ ...headers, Origin: u2.origin }).map(([k, v]) => `${k}: ${v}`), `Content-Length: ${Buffer.byteLength(body)}`, '', body].join('\r\n'));
  });
  const tok = JSON.parse(bodyOf(await raw2('/api/session', good(u2.hash.slice(7)), '{}'))).sessionToken;
  const r = await raw2('/api/scan', good(tok), JSON.stringify({ planId: plan.planId, candidateIds: [], ...variant }));
  await new Promise(res => setTimeout(res, 80));
  const rep = bodyOf(await raw2('/api/report', good(tok), '{}'));
  console.log('scan variant', JSON.stringify(variant).padEnd(34), '->', status(r).padEnd(14), bodyOf(r).slice(0, 44).padEnd(44),
    '| content flag:', JSON.stringify(flags), '| report has content:', rep.includes('"content":{'));
  await s2.close();
}
rmSync(staticDir, { recursive: true, force: true });
