// review3 probe 3, re-run for M1 against the one-click request shape and the repo's dist/ (production/integration).
// The client's errors carry `code` as src/web/api.ts's ApiError does. Original header:
// review3 probe 3 (latent): IF the parent ever held candidates (mocked onExecuteScan returning the night-owl demo
// fixture's synthetic content.private), does content-api.js finalize() really drop every unkept candidate?
// Drives the real film/content-api.js liveBackend against the real (flag-on) server. Synthetic only.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getDemoReport } from '../../../dist/cli/analytics/demo-fixtures.js';
import { startLocalServer } from '../../../dist/cli/cli/server.js';
import { createPhraseReview } from '../../../src/web/film/content-api.js';

const staticDir = mkdtempSync(join(tmpdir(), 'r3-static-'));
writeFileSync(join(staticDir, 'index.html'), '<!doctype html><title>x</title>');
const demo = getDemoReport('night-owl'); const worst = structuredClone(demo); worst.isDemo = false;
const plan = { planId: 'plan_' + 'a'.repeat(16), generatedAtIso: demo.generatedAtIso, year: 2026, timezone: 'UTC', candidates: [], neverReadManifest: ['x'] };
const server = await startLocalServer({ staticDir, mode: 'local', plan, onExecuteScan: async () => structuredClone(worst) });
const url = new URL(server.launchUrl);
const post = async (path, tok, body) => { const r = await fetch(url.origin + path, { method: 'POST', headers: { Origin: url.origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.errorCode), { status: r.status, code: j.errorCode }); return j; };
const tok = (await post('/api/session', url.hash.slice(7), {})).sessionToken;
await post('/api/scan', tok, { planId: plan.planId, candidateIds: [], countWords: true });
while ((await post('/api/status', tok, {})).state !== 'ready') await new Promise((r) => setTimeout(r, 50));
const review = createPhraseReview(null, { mode: 'live', fetchJson: (p, init) => post(p, tok, JSON.parse(init.body)), fetchReport: () => post('/api/report', tok, {}) });
const all = (await review.list()).candidates;
const terms = new Map(); for (const c of all) terms.set(c.id, (await review.reveal(c.id)).candidate.term);
console.log('candidates:', all.length, JSON.stringify(all.reduce((a, c) => ((a[c.kind] = (a[c.kind] || 0) + 1), a), {})));
// the drawer: keep the strongest phrase (what a user keeping one phrase does), then Done → finalize()
const top = all.filter((c) => c.kind === 'phrases').sort((a, b) => b.count - a.count || b.sessions - a.sessions)[0];
await review.keep(top.id);
console.log('kept:', JSON.stringify(terms.get(top.id)));
const kept = await review.finalize();
console.log('finalize() returned kept:', JSON.stringify({ p: kept.phrases.map((x) => x.term), w: kept.words.map((x) => x.term), o: kept.openers.map((x) => x.term) }));
const left = (await post('/api/content/phrases', tok, { action: 'list' })).candidates;
console.log('still in server memory after Done:', left.length, 'of', all.length, JSON.stringify(left.slice(0, 12).map((c) => `${c.state}:${terms.get(c.id)}`)));
try { await review.list(); console.log('review usable after finalize'); } catch (e) { console.log('review after finalize: unavailable (off=true):', e.message); }
await server.close();
