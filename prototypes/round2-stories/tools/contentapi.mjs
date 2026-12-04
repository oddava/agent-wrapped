// The keep/hide adapter's privacy rules, offline (no browser): hidden-first, Hide is the default, L3 component hiding,
// and the live path treating the endpoints' 404 (no src/web content UI yet) as "no review": nothing kept, no drawer.
// node prototypes/round2-stories/tools/contentapi.mjs
import { readFileSync } from 'node:fs';
import { createPhraseReview } from '../content-api.js';
const log = [];
const check = (name, ok, detail) => log.push({ name, ok: !!ok, detail });
for (const fx of ['night-owl', 'polyglot', 'specialist', 'partial', 'starter']) {
  const content = JSON.parse(readFileSync(new URL(`../../../production/fixtures/${fx}.json`, import.meta.url), 'utf8')).content;
  const r = createPhraseReview(content, { mode: 'demo' });
  const { candidates } = await r.list();
  check(`${fx}: every candidate starts hidden, no text in descriptors`, candidates.every((c) => c.state === 'hidden' && !('term' in c)), candidates.length);
  if (!candidates.length) { check(`${fx}: finalize with nothing to review keeps nothing`, Object.values(await r.finalize()).every((a) => a.length === 0)); continue; }
  let threw = false; try { await r.keep(candidates[0].id); } catch { threw = true; }
  check(`${fx}: keep without a reveal is refused`, threw);
  const ph = candidates.filter((c) => c.kind === 'phrases');
  await r.reveal(ph[0].id); await r.keep(ph[0].id);
  if (ph[1]) await r.reveal(ph[1].id); // revealed, never decided
  const kept = await r.finalize();
  const left = (await r.list()).candidates;
  check(`${fx}: finalize hides everything not kept (left: ${left.map((c) => c.state).join(',') || 'none'})`, left.every((c) => c.state === 'kept') && kept.phrases.length === left.length, { left: left.length, kept: kept.phrases.length });
}
// L3 on night-owl: hiding "still failing" drops the phrases containing it and the word "failing"
{
  const content = JSON.parse(readFileSync(new URL('../../../production/fixtures/night-owl.json', import.meta.url), 'utf8')).content;
  const r = createPhraseReview(content, { mode: 'demo' });
  const all = (await r.list()).candidates;
  const terms = {}; for (const c of all) terms[c.id] = (await r.reveal(c.id)).candidate.term;
  const sf = all.find((c) => terms[c.id] === 'still failing');
  await r.hide(sf.id);
  const alive = new Set((await r.list()).candidates.map((c) => terms[c.id]));
  const gone = ['still failing', 'parser still failing', 'is still failing', 'suite is still failing', 'the parser still failing', 'failing'];
  check(`L3: hiding "still failing" drops ${gone.length} related candidates, keeps unrelated ones`, gone.every((t) => !alive.has(t)) && alive.has('the parser') && alive.has('continue'), [...alive].slice(0, 8));
}
// live: the endpoints answer 404 until src/web has the UI → unavailable, nothing kept, never a throw into the film
{
  const calls = [];
  const fetchJson = async (path) => { calls.push(path); throw Object.assign(new Error('Not Found'), { status: 404 }); };
  const r = createPhraseReview({ private: { phrases: [{ term: 'x', count: 9, sessions: 3, days: 2 }] } }, { mode: 'live', fetchJson });
  const avail = await r.available();
  const kept = await r.finalize();
  check('live + 404: review unavailable', avail === false, calls);
  check('live + 404: finalize keeps nothing and does not throw', Object.values(kept).every((a) => a.length === 0), kept);
  check('live + 404: no further requests after the first 404', calls.length === 1, calls);
}
// live, endpoints present: finalize hides every non-kept candidate server-side, then refetches the report
{
  const state = { a: 'kept', b: 'hidden', c: 'hidden' }; const hidden = [];
  const fetchJson = async (path, { body }) => {
    const j = JSON.parse(body);
    if (path === '/api/content/phrases' && j.action === 'list') return { candidates: Object.entries(state).map(([id, s]) => ({ id, kind: 'phrases', count: 5, sessions: 3, days: 2, state: s })) };
    if (path === '/api/content/phrases' && j.action === 'hide') { hidden.push(j.id); delete state[j.id]; return { ok: true }; }
    if (path === '/api/report') return { content: { private: { phrases: [{ term: 'kept one', count: 5, sessions: 3, days: 2 }] } } };
    throw Object.assign(new Error('unexpected'), { status: 500 });
  };
  const r = createPhraseReview(null, { mode: 'live', fetchJson });
  const kept = await r.finalize();
  check(`live: finalize hides the unkept server-side (${hidden.join(',')}) and reads kept from /api/report`, hidden.join() === 'b,c' && kept.phrases.length === 1, { hidden, kept });
}
console.log(JSON.stringify({ passed: log.filter((x) => x.ok).length, of: log.length, checks: log.map((x) => `${x.ok ? 'PASS' : 'FAIL'} ${x.name}`), failed: log.filter((x) => !x.ok) }, null, 1));
process.exit(log.every((x) => x.ok) ? 0 : 1);
