// Proves the player's content engine (prototypes/round2-stories/content.js) selects and renders exactly what the
// copywriter's lint does (production/narrative/content/lint-content.mjs --fixtures), and that its estimate() mirror
// equals the report's (src/analytics/dataset.ts, via the built dist). node prototypes/round2-stories/tools/contentcheck.mjs
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = new URL('../../../', import.meta.url);
const { makeContent, estimate, planAct, shareCaption } = await import(new URL('prototypes/round2-stories/content.js', root).href);
const { CATEGORIES } = await import(new URL('src/report/content/lexicons.ts', root).href);
const { estimate: reportEstimate } = await import(new URL('dist/cli/analytics/dataset.js', root).href);
const bank = JSON.parse(readFileSync(new URL('production/narrative/content/copybank-content.json', root), 'utf8'));
const CE = makeContent({ bank, categories: CATEGORIES });
// 1. estimate()
let mism = 0; const vals = [];
for (let e = -3; e <= 5; e++) for (const m of [1, 1.04, 1.05, 1.15, 2.42, 2.92, 4.95, 5, 9.94, 9.95, 9.99]) vals.push(m * 10 ** e);
vals.push(174.78333333333333, 994.3, 15.766666666666667, 56.86666666666667, 2.4166666666666665, 0, -3.3, 1e-5);
for (const v of vals) if (estimate(v) !== reportEstimate(v)) { mism++; console.log('estimate mismatch', v, estimate(v), reportEstimate(v)); }
// 2. selection parity with the lint
const lintOut = execFileSync('node', ['production/narrative/content/lint-content.mjs', '--fixtures'], { encoding: 'utf8' });
const lint = {}; let cur = null;
for (const line of lintOut.split('\n')) { const m = /^\[fixture (\S+)\]/.exec(line); if (m) { cur = m[1]; lint[cur] = []; continue; } if (cur && /^  \S/.test(line)) lint[cur].push(line.trim()); else if (cur && !line.trim()) {} }
const out = { estimate: { values: vals.length, mismatches: mism }, fixtures: {} };
for (const f of ['night-owl', 'polyglot', 'specialist', 'partial', 'starter']) {
  const r = JSON.parse(readFileSync(new URL(`production/fixtures/${f}.json`, root), 'utf8'));
  const { s, t } = CE.derive(r, { lintKeepFirst: true, isDemo: false });
  const mine = CE.playAll(s, t);
  const ref = lint[f] || [];
  const missing = ref.filter((x) => !mine.includes(x)), extra = mine.filter((x) => !ref.includes(x));
  const act = planAct(CE, r, { kept: { phrases: r.content.private?.phrases.slice(0, 1) ?? [], words: [], openers: [] } });
  out.fixtures[f] = { lintBeats: ref.length, playerBeats: mine.length, identical: !missing.length && !extra.length, missing, extra, act: act.playable ? act.slides.map((x) => `${x.id}:${x.beat.replace('content-', '')}.${x.id === x.id ? x.id && '' : ''}${x.id}`) : 'skipped (fewer than 3 eligible)', actLines: act.slides.map((x) => `${x.id} ${x.beat.replace('content-', '')}.${x.id.length ? '' : ''}${x.text}`), mainEvent: act.mainEvent?.text || null };
}
// 3. share captions: from the bank only; never in the demo (the bank's own report.isDemo rule); a picked stat picks its caption
{
  const r = JSON.parse(readFileSync(new URL('production/fixtures/night-owl.json', root), 'utf8'));
  const demo = planAct(CE, r, { isDemo: true }), real = planAct(CE, r, { isDemo: false });
  const all = bank['content-share-caption'].map((v) => v.text.split('{')[0]);
  const c = { demoPlease: shareCaption(CE, demo, ['content-please'], false), realPlease: shareCaption(CE, real, ['content-please'], false), realSwearNoToggle: shareCaption(CE, real, ['content-swear-strong'], false), realSwear: shareCaption(CE, real, ['content-swear-strong'], true), realNone: shareCaption(CE, real, [], false) };
  out.captions = { ...c, ok: c.demoPlease === null && /^I said please/.test(c.realPlease || '') && !/swear jar/.test(c.realSwearNoToggle || '') && (/swear jar this year: \d+\. Most-typed: \w\*\*\*/.test(c.realSwear || '') || /^My year with coding agents, in word counts/.test(c.realSwear || '')) /* night-owl's two swear terms tie at 26: no unique top, so the bank falls back to the generic caption */ && c.realNone === null && Object.values(c).every((x) => x == null || all.some((p) => x.startsWith(p))) };
}
console.log(JSON.stringify(out, null, 1));
