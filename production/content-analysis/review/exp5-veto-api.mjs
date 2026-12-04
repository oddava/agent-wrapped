// Review experiment 5: veto/keep API — auth, rebinding, CSRF shapes, hide semantics and report contents.
// Usage: node exp5-veto-api.mjs <scratch-dir>
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { getDemoReport } from './build/src/analytics/demo-fixtures.js';
import { startLocalServer } from './build/src/cli/server.js';
import { serializeExport } from './build/src/cli/terminal.js';

const staticDir = mkdtempSync(join(process.argv[2], 'static-'));
writeFileSync(join(staticDir, 'index.html'), '<!doctype html><title>x</title>');
const demo = getDemoReport('night-owl');
const local = structuredClone(demo);
local.isDemo = false; // the server does not inspect this; we only need a content-bearing validated report
const plan = { planId: 'plan_' + 'a'.repeat(16), generatedAtIso: demo.generatedAtIso, year: 2026, timezone: 'UTC',
  candidates: [], neverReadManifest: ['x'] };

let server;
try {
  server = await startLocalServer({ staticDir, mode: 'local', plan: { ...plan }, onExecuteScan: async () => local });
} catch (e) {
  // fall back to the plan shape the validator wants
  console.log('plan rejected:', e.message);
  process.exit(1);
}
const url = new URL(server.launchUrl);
const origin = url.origin;
const raw = (path, { headers = {}, body = '{}', method = 'POST' } = {}) => new Promise((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port: url.port, path, method, headers: { 'Content-Length': Buffer.byteLength(body), ...headers } }, res => {
    let data = '';
    res.on('data', d => { data += d; });
    res.on('end', () => resolve({ status: res.statusCode, body: data }));
  });
  req.on('error', reject);
  req.end(body);
});
const good = token => ({ Host: url.host, Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` });
const session = JSON.parse((await raw('/api/session', { headers: good(url.hash.slice(7)) })).body).sessionToken;
const api = (path, obj = {}, h = {}) => raw(path, { headers: { ...good(session), ...h }, body: JSON.stringify(obj) });
const deferred = await api('/api/scan', { planId: plan.planId, candidateIds: [], deferForContentConsent: true });
const consent = await api('/api/content/consent', { planId: plan.planId, count: true });
// FIXES.md: the browser content routes are disabled until src/web ships the UI. Record that, then exercise the same
// PhraseReview class the server would use, in-process, for the hide semantics (L3).
const phrasesRoute = await api('/api/content/phrases', { action: 'list' });
console.log('deferForContentConsent ->', deferred.status, deferred.body, '| /api/content/consent ->', consent.status, '| /api/content/phrases ->', phrasesRoute.status);
if (phrasesRoute.status === 404) {
  const { PhraseReview } = await import('./build/src/cli/phrase-review.js');
  for (const [name, h] of Object.entries({
    'Host: localhost (DNS rebinding)': { Host: `localhost:${url.port}` }, 'Origin: null (sandboxed iframe)': { Origin: 'null' },
    'no Authorization': { Authorization: '' }, 'X-Forwarded-Host present': { 'X-Forwarded-Host': url.host },
  })) {
    const r = await api('/api/report', {}, h);
    console.log(`  /api/report ${name.padEnd(36)} -> ${r.status} ${r.body.slice(0, 60)}`);
  }
  const draft = structuredClone(local);
  const review = new PhraseReview();
  review.take(draft);
  const chips = review.list();
  console.log('in-process candidates:', chips.length, '| any term in list:', chips.some(c => 'term' in c), '| private left on report:', 'private' in draft.content);
  const terms = Object.fromEntries(chips.map(c => [c.id, review.reveal(c.id).term]));
  for (const c of chips) review.keep(c.id);
  const phrase = chips.find(c => c.kind === 'phrases');
  const vetoed = terms[phrase.id];
  review.hide(phrase.id);
  const kept = review.withKept(draft).content.private ?? { phrases: [], words: [], openers: [] };
  const keptTerms = [...kept.phrases, ...kept.words, ...kept.openers].map(t => t.term);
  const parts = vetoed.split(' ');
  console.log(`vetoed phrase "${vetoed}": still kept=${keptTerms.includes(vetoed)}; replay keep ->`, review.keep(phrase.id), '; replay reveal ->', review.reveal(phrase.id));
  console.log('component words of the vetoed phrase still kept:', keptTerms.filter(t => t.split(' ').some(w => parts.includes(w) && w.length > 3)).join(', ') || 'none');
  console.log('default export has private/safety/redactions:', ['"private"', '"safety"', '"redactions"'].map(k => serializeExport(demo).includes(k)));
  await server.close();
  rmSync(staticDir, { recursive: true, force: true });
  process.exit(0);
}
for (let i = 0; i < 50 && JSON.parse((await api('/api/status')).body).state !== 'ready'; i++) await new Promise(r => setTimeout(r, 20));
console.log('state:', JSON.parse((await api('/api/status')).body).state);

const list = JSON.parse((await api('/api/content/phrases', { action: 'list' })).body).candidates;
console.log('candidates listed:', list.length, '| any term in list response:', list.some(c => 'term' in c));

// Auth/rebinding/CSRF shapes against the phrases endpoint.
const id = list[0].id;
const probes = {
  'Host: localhost (DNS rebinding)': { Host: `localhost:${url.port}` },
  'Host: attacker.example (rebinding)': { Host: `attacker.example:${url.port}` },
  'Origin: other loopback port': { Origin: `http://127.0.0.1:${Number(url.port) + 1}` },
  'Origin: null (sandboxed iframe)': { Origin: 'null' },
  'Sec-Fetch-Site: same-site': { 'Sec-Fetch-Site': 'same-site' },
  'Content-Type: text/plain (simple CSRF)': { 'Content-Type': 'text/plain' },
  'no Authorization': { Authorization: '' },
  'X-Forwarded-Host present': { 'X-Forwarded-Host': url.host },
};
for (const [name, h] of Object.entries(probes)) {
  const r = await api('/api/content/phrases', { action: 'reveal', id }, h);
  console.log(`  ${name.padEnd(42)} -> ${r.status} ${r.body}`);
}

// Hide semantics: reveal everything, keep everything, hide one phrase, then look for it and its parts.
const terms = {};
for (const c of list) terms[c.id] = JSON.parse((await api('/api/content/phrases', { action: 'reveal', id: c.id })).body).candidate.term;
for (const c of list) await api('/api/content/phrases', { action: 'keep', id: c.id });
const phrase = list.find(c => c.kind === 'phrases');
const vetoed = terms[phrase.id];
await api('/api/content/phrases', { action: 'hide', id: phrase.id });
const report = (await api('/api/report')).body;
const after = JSON.parse((await api('/api/content/phrases', { action: 'list' })).body).candidates;
const privTerms = Object.values(JSON.parse(report).content.private ?? {}).filter(Array.isArray).flat().map(t => t.term);
console.log(`\nvetoed phrase "${vetoed}": in content.private=${privTerms.includes(vetoed)}; in lexicon topTerms (shipped string)=` +
  JSON.parse(report).content.lexicon.some(c => c.topTerms.some(t => t.term === vetoed)) + '; replay keep ->',
  (await api('/api/content/phrases', { action: 'keep', id: phrase.id })).status,
  '; replay reveal ->', (await api('/api/content/phrases', { action: 'reveal', id: phrase.id })).status);
const parts = vetoed.split(' ');
const surviving = after.filter(c => parts.includes(terms[c.id])).map(c => `${c.kind}:${terms[c.id]} (${c.state})`);
console.log('component words of the vetoed phrase still kept and in /api/report:', surviving.join(', ') || 'none');
console.log('safety in /api/report:', 'safety' in JSON.parse(report).content, '| receipt.content.redactions in /api/report:',
  'redactions' in JSON.parse(report).receipt.content);
console.log('default export has private/safety/redactions:', ['"private"', '"safety"', '"redactions"'].map(k => serializeExport(demo).includes(k)));
await server.close();
rmSync(staticDir, { recursive: true, force: true });
