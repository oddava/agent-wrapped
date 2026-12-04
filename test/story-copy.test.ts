/**
 * The film's copy (src/web/film, the v2.1 player) on the five synthetic fixtures in production/fixtures:
 *   · every slide line it can put on screen (title + summary, the screen reader's copy of the slide) passes the copy lint;
 *   · the dialogue act's lines come from the content copy bank with every {token} filled;
 *   · the film's estimate rounding IS the report's (one source);
 *   · the phrase review keeps the privacy rules (hidden-first, keep needs a reveal, Hide is the default, hide wins);
 *   · the share card never carries a private phrase.
 * The film is plain JS (bundled by Vite); this test loads it from source and maps its few `.ts` imports to this build.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { estimate as reportEstimate } from '../src/analytics/dataset.js';
import { CATEGORIES } from '../src/report/content/lexicons.js';
import { lintText } from '../src/report/copy-lint.js';

const REPO_ROOT = resolve(import.meta.dirname, '..', '..', '..');
const v2Bank = JSON.parse(readFileSync(join(REPO_ROOT, 'production', 'narrative', 'v2', 'copybank-v2.json'), 'utf8'));
const FIXTURES = ['night-owl', 'polyglot', 'specialist', 'partial', 'starter'] as const;

// src/web/film imports `../../report/*.ts` / `../../analytics/*.ts` (Vite resolves them in the app); here they resolve
// to the same modules compiled for this test run (dist/test/src/**), so `estimate` is literally the report's function.
// `virtual:film-copy` (vite.film.ts picks v2-bank beats at build time) resolves to the whole v2 bank here.
const V2_MODULE = `data:text/javascript,${encodeURIComponent(`export const v2 = ${readFileSync(join(REPO_ROOT, 'production', 'narrative', 'v2', 'copybank-v2.json'), 'utf8')};`)}`;
register(
  'data:text/javascript,' +
    encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (spec === 'virtual:film-copy') return { url: ${JSON.stringify(V2_MODULE)}, shortCircuit: true };
  if (spec.endsWith('.ts') && ctx.parentURL && ctx.parentURL.includes('/src/web/film/')) {
    const u = new URL(spec, ctx.parentURL).href.replace('/src/', '/dist/test/src/').slice(0, -3) + '.js';
    return next(u, ctx);
  }
  return next(spec, ctx);
}`),
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyModule = any;
const film = (file: string): Promise<AnyModule> => import(pathToFileURL(join(REPO_ROOT, 'src', 'web', 'film', file)).href);
const fixture = (id: string): AnyModule => JSON.parse(readFileSync(join(REPO_ROOT, 'production', 'fixtures', `${id}.json`), 'utf8'));
const contentBank = JSON.parse(readFileSync(join(REPO_ROOT, 'production', 'narrative', 'content', 'copybank-content.json'), 'utf8'));

async function loadFilm() {
  const [data, slides, content, api, slides2] = await Promise.all([film('data.js'), film('slides.js'), film('content.js'), film('content-api.js'), film('slides2.js')]);
  const CE = content.makeContent({ bank: contentBank, categories: CATEGORIES });
  /** the film's facts and slide list for one fixture, in one content mode */
  async function story(id: string, mode: 'off' | 'on' | 'kept' | 'presentation') {
    const r = fixture(id);
    const D = data.factsFrom(r);
    D.report = r;
    let kept = { phrases: [], words: [], openers: [] };
    if (mode === 'kept' && r.content?.private?.phrases?.length) {
      const review = api.createPhraseReview(r.content, { mode: 'demo' });
      const first = (await review.list()).candidates.filter((c: AnyModule) => c.kind === 'phrases')[0];
      await review.reveal(first.id);
      await review.keep(first.id);
      kept = await review.finalize();
    }
    if (mode !== 'off' && r.content) {
      D.act = content.planAct(CE, r, { presentation: mode === 'presentation', kept, isDemo: !!r.isDemo });
      D.drawer = !!(D.act?.playable && mode !== 'presentation' && (r.content.private?.phrases || []).length);
    }
    return { D, slides: slides.buildSlides(D) as Array<{ id: string; title: string; summary: string }> };
  }
  return { story, content, api, slides2 };
}

test('every film line on every fixture and content mode passes the copy lint, with no leaked values or unfilled tokens', async () => {
  const { story } = await loadFilm();
  let lines = 0;
  for (const id of FIXTURES) {
    for (const mode of ['off', 'on', 'kept', 'presentation'] as const) {
      const { slides } = await story(id, mode);
      assert.ok(slides.length >= 8, `${id}/${mode}: only ${slides.length} slides`);
      assert.equal(slides[slides.length - 1]!.id, 'share', `${id}/${mode}: the share card closes the film`);
      for (const s of slides) {
        for (const text of [s.title, s.summary]) {
          lines++;
          assert.equal(typeof text, 'string', `${id}/${mode}/${s.id}: missing line`);
          assert.deepEqual(lintText(text, `${id}:film:${s.id}`), [], `${id}/${mode}/${s.id}: "${text}"`);
          assert.ok(!/undefined|NaN|\bnull\b|\[object /.test(text), `${id}/${mode}/${s.id}: leaked value in "${text}"`);
          assert.ok(!/\{\w+\}/.test(text), `${id}/${mode}/${s.id}: unfilled token in "${text}"`);
        }
      }
    }
  }
  assert.ok(lines > 300, `expected a full film's worth of lines, got ${lines}`);
});

test('the dialogue act plays only with consent, and "We didn’t look." holds without it', async () => {
  const { story } = await loadFilm();
  const off = await story('night-owl', 'off');
  assert.ok(!off.slides.some((s) => /^c\d/.test(s.id) || s.id === 'phrases'), 'no act or drawer without consent');
  const on = await story('night-owl', 'kept');
  assert.ok(on.slides.some((s) => s.id === 'phrases'), 'the drawer opens the act');
  assert.ok(on.slides.filter((s) => /^c\d/.test(s.id)).length >= 3, 'the act has at least three beats');
  const pres = await story('night-owl', 'presentation');
  assert.ok(!pres.slides.some((s) => s.id === 'phrases'), 'presentation mode has no drawer');
  // partial and starter have too few eligible beats: the act is skipped, never padded
  for (const id of ['partial', 'starter']) {
    const s = await story(id, 'on');
    assert.ok(!s.slides.some((x) => /^c\d/.test(x.id)), `${id}: act skipped`);
  }
});

test('the crew slide says what it measures and names each job in the bank’s words', async () => {
  const { story } = await loadFilm();
  const crew = v2Bank.crew as Array<{ id: string; text: string }>;
  const line = (id: string) => crew.find((v) => v.id === id)!.text;
  const verbs = new Set(['execute', 'investigate', 'modify', 'plan', 'delegate', 'research'].map(line));
  for (const id of FIXTURES) {
    const s = (await story(id, 'off')).slides.find((x) => x.id === 'crew');
    if (!s) continue;
    assert.equal(s.title, line('title'));
    assert.ok(s.summary.startsWith(line('line')), `${id}: the crew summary opens with what is measured`);
    assert.ok([...verbs].some((v) => s.summary.includes(v)), `${id}: plain-language verbs`);
    assert.ok(!/investigated|executed|modified|: 0 calls/.test(s.summary), `${id}: old jargon in "${s.summary}"`);
  }
  // specialist captures tool names but never went online: the zero case reads "CURL · went online · never called"
  const sp = (await story('specialist', 'off')).slides.find((x) => x.id === 'crew')!;
  if (/CURL/.test(sp.summary)) assert.match(sp.summary, new RegExp(`CURL · ${line('research')} · ${line('never')}`));
});

test('the film prints the report’s own estimate (one source of rounding)', async () => {
  const { content } = await loadFilm();
  assert.equal(content.estimate, reportEstimate, 'src/web/film must re-export src/analytics/dataset.ts estimate()');
  for (const v of [0, 0.4, 4.25, 17.5, 174.8, 994.2, 1397, 25_431]) assert.equal(content.estimate(v), reportEstimate(v));
});

test('the phrase review: hidden-first, keep needs a reveal, Hide is the default, hide wins over keep', async () => {
  const { api } = await loadFilm();
  const r = fixture('night-owl');
  const review = api.createPhraseReview(r.content, { mode: 'demo' });
  const list = (await review.list()).candidates as AnyModule[];
  assert.ok(list.length > 3);
  assert.ok(list.every((c) => c.state === 'hidden' && !('term' in c)), 'descriptors start hidden and carry no text');
  await assert.rejects(review.keep(list[0].id), /reveal/);
  const phrases = list.filter((c) => c.kind === 'phrases');
  await review.reveal(phrases[0].id);
  await review.keep(phrases[0].id);
  await review.reveal(phrases[1].id); // revealed, never decided
  const kept = await review.finalize();
  assert.equal(kept.phrases.length, 1, 'only the kept phrase survives the review');
  const after = (await review.list()).candidates as AnyModule[];
  assert.ok(after.every((c) => c.state === 'kept'), 'everything not kept was hidden');
  // hide wins: hiding a revealed phrase drops it even if a related candidate was kept
  const r2 = api.createPhraseReview(r.content, { mode: 'demo' });
  const l2 = ((await r2.list()).candidates as AnyModule[]).filter((c) => c.kind === 'phrases');
  await r2.reveal(l2[0].id);
  await r2.keep(l2[0].id);
  await r2.hide(l2[0].id);
  assert.equal((await r2.finalize()).phrases.length, 0);
});

test('the live review treats a 404 as "no review" and never throws into the film', async () => {
  const { api } = await loadFilm();
  const calls: string[] = [];
  const fetchJson = async (path: string) => {
    calls.push(path);
    throw Object.assign(new Error('HTTP_404'), { status: 404 });
  };
  const review = api.createPhraseReview({ lexicon: [] }, { mode: 'live', fetchJson, fetchReport: async () => ({}) });
  assert.equal(await review.available(), false);
  const kept = await review.finalize();
  assert.deepEqual(kept, { phrases: [], words: [], openers: [] });
  assert.equal(calls.length, 1, 'it stops asking after the first 404');
});

test('review3 M1: leaving the drawer is one server call that keeps the kept phrase; a cascaded 404 is "already hidden"', async () => {
  const { api } = await loadFilm();
  const calls: string[] = [];
  const kept = { phrases: [{ term: 'amber build', count: 9, sessions: 4, days: 3 }], words: [], openers: [] };
  const fetchJson = async (_path: string, init: { body: string }) => {
    const body = JSON.parse(init.body) as { action: string };
    calls.push(body.action);
    return body.action === 'list' ? { candidates: [] } : { ok: true };
  };
  const review = api.createPhraseReview({ lexicon: [] }, { mode: 'live', fetchJson, fetchReport: async () => ({ content: { private: kept } }) });
  assert.deepEqual((await review.finalize()).phrases.map((p: AnyModule) => p.term), ['amber build']);
  assert.deepEqual(calls, ['finalize'], 'one server call, no per-candidate hides from a stale list');
  // fallback (a server without `finalize`): re-list before every hide; PHRASE_NOT_FOUND counts as hidden, not "off"
  let alive = ['a', 'b', 'c'];
  const fallbackCalls: string[] = [];
  const legacy = async (_path: string, init: { body: string }) => {
    const body = JSON.parse(init.body) as { action: string; id?: string };
    fallbackCalls.push(body.action + (body.id ?? ''));
    if (body.action === 'finalize') throw Object.assign(new Error('INVALID_PHRASE_REQUEST'), { status: 400, code: 'INVALID_PHRASE_REQUEST' });
    if (body.action === 'list') return { candidates: alive.map((id) => ({ id, kind: 'phrases', state: 'hidden' })) };
    if (body.action === 'hide') {
      if (body.id === 'a') { alive = alive.filter((x) => x !== 'a' && x !== 'b'); return { ok: true }; } // the cascade takes b too
      if (!alive.includes(body.id!)) throw Object.assign(new Error('PHRASE_NOT_FOUND'), { status: 404, code: 'PHRASE_NOT_FOUND' });
      alive = alive.filter((x) => x !== body.id); return { ok: true };
    }
    return { ok: true };
  };
  const r2 = api.createPhraseReview({ lexicon: [] }, { mode: 'live', fetchJson: legacy, fetchReport: async () => ({ content: {} }) });
  await r2.finalize();
  assert.deepEqual(alive, [], 'nothing unkept left on the server');
  assert.equal(await r2.available(), true, 'a cascaded 404 does not switch the review off');
});

test('review3 M2: leaving the drawer clears every revealed term from its DOM and its memory', async () => {
  const { contentUi } = { contentUi: await film('content-ui.js') };
  const g = globalThis as AnyModule;
  g.CSS ??= { escape: (x: string) => x };
  let onClick: ((e: AnyModule) => Promise<void>) | null = null;
  const el: AnyModule = { innerHTML: '', addEventListener: (_t: string, fn: AnyModule) => { onClick = fn; }, querySelector: () => null };
  const review = {
    list: async () => ({ candidates: [{ id: 'p1', kind: 'phrases', count: 9, sessions: 4, days: 3, state: 'hidden' }] }),
    reveal: async () => ({ candidate: { id: 'p1', term: 'amber build' } }),
    keep: async () => ({ ok: true }), hide: async () => ({ ok: true }), hideAll: async () => ({ ok: true }),
    finalize: async () => ({ phrases: [], words: [], openers: [] }), kept: () => ({ phrases: [], words: [], openers: [] }),
  };
  const drawer = contentUi.mountDrawer(el, { bank: contentBank, review, onDone: () => undefined, announce: () => undefined });
  await drawer.load();
  assert.ok(!el.innerHTML.includes('amber build'), 'hidden-first: no text before a reveal');
  await onClick!({ target: { closest: () => ({ dataset: { i: 'p1' } }) } });
  assert.ok(el.innerHTML.includes('amber build'), 'revealed in the drawer');
  drawer.reset();
  assert.equal(el.innerHTML, '', 'the DOM forgets the term');
  assert.equal(drawer.state().revealed, 0, 'and so does the drawer state');
});

/** The card lays type out with SVG text metrics; in Node an approximate measurer stands in (only the strings matter here). */
function installTextMeasureShim() {
  const g = globalThis as AnyModule;
  if (g.document) return;
  const el = (): AnyModule => {
    const node: AnyModule = { attrs: {} as Record<string, string>, textContent: '', classList: { add() {} }, style: {} };
    node.setAttribute = (k: string, v: string) => (node.attrs[k] = v);
    node.appendChild = () => undefined;
    node.getComputedTextLength = () => String(node.textContent).length * Number(node.attrs['font-size'] ?? 16) * 0.6;
    return node;
  };
  g.document = { createElementNS: el, createElement: el, getElementById: () => null, body: { appendChild() {} }, fonts: { status: 'loaded' } };
}

test('the share card never carries a private phrase', async () => {
  installTextMeasureShim();
  const { story, slides2 } = await loadFilm();
  for (const id of FIXTURES) {
    // the invariant: the card is the same whether or not the report carries private phrases at all
    const { D } = await story(id, 'kept');
    const withPrivate = (slides2.cardLayout(D) as { texts: Array<{ str: string }> }).texts.map((t) => t.str);
    const report = structuredClone(D.report);
    if (report.content) delete report.content.private;
    const withoutPrivate = (slides2.cardLayout({ ...D, report }) as { texts: Array<{ str: string }> }).texts.map((t) => t.str);
    assert.deepEqual(withPrivate, withoutPrivate, `${id}: private phrases changed the share card`);
    const onCard = withPrivate.join(' | ').toLowerCase();
    for (const c of D.report.content?.private?.phrases ?? []) {
      // multi-word phrases are distinctive enough to search for verbatim
      if (String(c.term).includes(' ')) assert.ok(!onCard.includes(String(c.term).toLowerCase()), `${id}: private phrase "${c.term}" on the share card`);
    }
  }
});
