// review3 probe 1: the browser content routes with BROWSER_CONTENT_UI patched on (build output only), driven over raw
// HTTP against the real CLI + worker on the synthetic input from review2/manual-input.mjs. Synthetic only.
// Usage: node production/content-analysis/review3/p1-server.mjs <synthetic-input-dir> [count=true|false]
import { spawn } from 'node:child_process';
import { connect } from 'node:net';
import { join, resolve } from 'node:path';

const M = resolve(process.argv[2]);
const COUNT = (process.argv[3] ?? 'true') === 'true';
const cli = resolve(import.meta.dirname, 'build/cli/cli/index.js');
const env = { ...process.env, USERPROFILE: M, HOME: M, APPDATA: join(M, 'AppData/Roaming'), LOCALAPPDATA: join(M, 'AppData/Local') };
const child = spawn(process.execPath, [cli, '--input', M, '--no-open'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let stderr = '';
child.stderr.on('data', (d) => { stderr += d; });
child.stdout.on('data', (d) => { stderr += d; });
const launch = await new Promise((res, rej) => {
  const t = setInterval(() => { const m = /http:\/\/127\.0\.0\.1:\d+\/#token=[A-Za-z0-9_-]{43}/.exec(stderr); if (m) { clearInterval(t); res(m[0]); } }, 50);
  setTimeout(() => rej(new Error('no launch url\n' + stderr)), 20000);
});
const url = new URL(launch);
const PLANTED = ['sk-ant', 'qwhzkvbn', 'Jane', 'Smith', 'quokka', 'velvet', 'otter', 'lantern', 'priya', 'acme', 'SYNTHETIC_SENTINEL', '99121'];
function raw(method, target, headers = {}, body = '') {
  return new Promise((r) => {
    const s = connect({ host: '127.0.0.1', port: Number(url.port) });
    let data = ''; s.on('data', (d) => { data += d; }); s.on('end', () => r(data)); s.on('error', (e) => r('SOCKET_ERROR ' + e.code));
    s.end([`${method} ${target} HTTP/1.1`, `Host: ${headers.Host ?? url.host}`, 'Connection: close',
      ...Object.entries(headers).filter(([k]) => k !== 'Host').map(([k, v]) => `${k}: ${v}`), `Content-Length: ${Buffer.byteLength(body)}`, '', body].join('\r\n'));
  });
}
const status = (r) => r.split('\r\n')[0].replace('HTTP/1.1 ', '');
const bodyOf = (r) => { const b = r.slice(r.indexOf('\r\n\r\n') + 4); return b.includes('{') ? b.slice(b.indexOf('{'), b.lastIndexOf('}') + 1) : b; };
const hdr = (tok, extra = {}) => ({ Origin: url.origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', Authorization: `Bearer ${tok}`, ...extra });
const log = (...a) => console.log(...a);
const allBodies = [];
async function call(path, tok, body = {}, extra = {}) { const r = await raw('POST', path, hdr(tok, extra), JSON.stringify(body)); const b = bodyOf(r); allBodies.push(b); return { s: status(r), b, j: (() => { try { return JSON.parse(b); } catch { return null; } })() }; }
const planted = (s) => PLANTED.filter((p) => s.toLowerCase().includes(p.toLowerCase()));

try {
  const sess = await call('/api/session', url.hash.slice(7));
  const tok = sess.j.sessionToken; const plan = sess.j.plan;
  log('session contentUi:', sess.j.contentUi, '| bootstrap reuse:', (await call('/api/session', url.hash.slice(7))).s);
  log('phrases before scan:', (await call('/api/content/phrases', tok, { action: 'list' })).s, '| consent before defer:', (await call('/api/content/consent', tok, { planId: plan.planId, count: true })).s);
  const ids = plan.candidates.map((c) => c.candidateId);
  let r = await call('/api/scan', tok, { planId: plan.planId, candidateIds: ids, deferForContentConsent: true });
  log('deferred scan:', r.s, r.j?.state);
  log('report while awaiting seal:', (await call('/api/report', tok)).s, '| phrases while awaiting:', (await call('/api/content/phrases', tok, { action: 'list' })).s);
  // cross-site attempts against consent while the seal is pending
  const xs = [
    ['no token', { Authorization: 'Bearer ' + 'A'.repeat(43) }],
    ['cross-site fetch-site', { 'Sec-Fetch-Site': 'cross-site' }],
    ['same-site fetch-site', { 'Sec-Fetch-Site': 'same-site' }],
    ['evil origin', { Origin: 'http://evil.example' }],
    ['localhost origin', { Origin: `http://localhost:${url.port}` }],
    ['rebind host', { Host: `evil.example:${url.port}` }],
    ['localhost host', { Host: `localhost:${url.port}` }],
    ['text/plain', { 'Content-Type': 'text/plain' }],
    ['no origin', { Origin: '' }],
  ];
  for (const [n, e] of xs) log(`  consent with ${n}:`, (await call('/api/content/consent', tok, { planId: plan.planId, count: true }, e)).s);
  log('state still awaiting:', (await call('/api/status', tok)).j?.state);
  r = await call('/api/content/consent', tok, { planId: plan.planId, count: COUNT });
  log('consent count=' + COUNT + ':', r.s, r.j?.state, r.j?.progress?.label ?? '');
  for (let i = 0; i < 200; i++) { r = await call('/api/status', tok); if (r.j?.state !== 'scanning') break; await new Promise((x) => setTimeout(x, 150)); }
  log('final state:', r.j?.state);
  log('consent replay after ready:', (await call('/api/content/consent', tok, { planId: plan.planId, count: true })).s, '| rescan after ready:', (await call('/api/scan', tok, { planId: plan.planId, candidateIds: ids, deferForContentConsent: true })).s);
  let rep = await call('/api/report', tok);
  log('report:', rep.s, 'content?', !!rep.j?.content, 'private?', !!rep.j?.content?.private, 'receipt.content?', !!rep.j?.receipt?.content, 'planted in report:', planted(rep.b));
  { const strs = new Set(); (function w(v, k) { if (typeof v === "string") strs.add(k + "=" + v); else if (v && typeof v === "object") for (const [kk, vv] of Object.entries(v)) w(vv, kk); })(rep.j.content, ""); log("strings in report.content:", JSON.stringify([...strs])); }
  const list = await call('/api/content/phrases', tok, { action: 'list' });
  log('list:', list.s, list.b.slice(0, 160));
  if (!COUNT) { log('(metadata-only run) done'); }
  else {
    const cands = list.j.candidates;
    log('candidates:', cands.length, 'kinds:', JSON.stringify(cands.reduce((a, c) => ((a[c.kind] = (a[c.kind] || 0) + 1), a), {})), 'keys:', Object.keys(cands[0] || {}).join(','));
    log('keep unrevealed:', (await call('/api/content/phrases', tok, { action: 'keep', id: cands[0].id })).s);
    const terms = new Map();
    for (const c of cands) { const x = await call('/api/content/phrases', tok, { action: 'reveal', id: c.id }); terms.set(c.id, { kind: c.kind, term: x.j.candidate.term }); }
    log('revealed terms:', JSON.stringify([...terms.values()].map((t) => `${t.kind[0]}:${t.term}`)));
    log('planted among revealed:', planted([...terms.values()].map((t) => t.term).join(' | ')));
    rep = await call('/api/report', tok);
    const leaked = [...terms.values()].filter((t) => rep.b.includes(`"${t.term}"`)).map((t) => t.term);
    log('revealed-not-kept terms found as JSON strings in /api/report:', JSON.stringify(leaked), 'private?', !!rep.j.content.private);
    // keep a phrase, then simulate content-api.js finalize(): list, then hide every non-kept candidate one by one
    const phrase = cands.filter((c) => c.kind === 'phrases').sort((a, b) => b.count - a.count)[0];
    log('keep phrase', JSON.stringify(terms.get(phrase.id).term), (await call('/api/content/phrases', tok, { action: 'keep', id: phrase.id })).s);
    rep = await call('/api/report', tok);
    log('report private after keep:', JSON.stringify(rep.j.content.private && { p: rep.j.content.private.phrases.map((x) => x.term), w: rep.j.content.private.words.map((x) => x.term), o: rep.j.content.private.openers.map((x) => x.term) }));
    const l2 = (await call('/api/content/phrases', tok, { action: 'list' })).j.candidates;
    const fin = [];
    for (const c of l2) { if (c.state === 'kept') continue; const h = await call('/api/content/phrases', tok, { action: 'hide', id: c.id }); fin.push(`${terms.get(c.id).term}=>${h.s}`); if (h.s.startsWith('404')) break; /* content-api.js: 404 sets off=true and finalize stops */ }
    log('finalize simulation:', JSON.stringify(fin));
    const left = (await call('/api/content/phrases', tok, { action: 'list' })).j.candidates;
    log('left in server memory after finalize:', left.length, JSON.stringify(left.map((c) => `${c.state}:${terms.get(c.id).term}`)));
    rep = await call('/api/report', tok);
    log('report private after finalize:', JSON.stringify(rep.j.content.private ?? null));
    // the rest of the finalize, done correctly (ignore 404s) to see whether the kept phrase survives
    for (const c of left) if (c.state !== 'kept') await call('/api/content/phrases', tok, { action: 'hide', id: c.id });
    const left2 = (await call('/api/content/phrases', tok, { action: 'list' })).j.candidates;
    log('after complete finalize:', JSON.stringify(left2.map((c) => `${c.state}:${terms.get(c.id).term}`)));
    log('reveal hidden id:', (await call('/api/content/phrases', tok, { action: 'reveal', id: cands[cands.length - 1].id })).s);
    log('hide-all:', (await call('/api/content/phrases', tok, { action: 'hide-all' })).s, 'list after:', (await call('/api/content/phrases', tok, { action: 'list' })).b);
    log('forget:', (await call('/api/content/forget', tok)).s);
    rep = await call('/api/report', tok);
    log('after forget: report content?', !!rep.j.content, 'receipt.content?', !!rep.j.receipt?.content, '| list:', (await call('/api/content/phrases', tok, { action: 'list' })).s);
    const errs = allBodies.filter((b) => b.includes('errorCode')); const errTerms = errs.filter((b) => [...terms.values()].some((t) => b.includes(t.term)));
    log('error bodies:', new Set(errs).size, 'distinct; containing a term:', errTerms.length);
    log('terms in CLI stderr/stdout:', [...terms.values()].filter((t) => t.term.length > 3 && stderr.includes(t.term)).map((t) => t.term), '| planted in stderr:', planted(stderr.replace(M, '')));
  }
  await call('/api/close', tok);
} finally {
  setTimeout(() => { child.kill(); }, 1500);
  child.on('exit', () => log('cli exited; stderr tail:', JSON.stringify(stderr.split('\n').slice(-4).join(' / ')).replace(M, '<M>')));
}
