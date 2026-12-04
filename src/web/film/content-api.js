// Coauthored 2026 · stories v2.1 · the ONE adapter for the content chapter's browser API
// (production/content-analysis/API.md). The keep/hide API may change after the privacy review: change it here only.
//
// Privacy rules this adapter enforces (FIX-BRIEF.md, H1 / M3 / L3; orchestrator decision 2):
//   · hidden-first: every candidate starts hidden; a term exists in the page only between reveal and a decision.
//   · Hide is the default: finalize() (the drawer's Done, or leaving the drawer any other way) hides every candidate
//     that was not explicitly kept. Nothing unkept survives the review, in memory or in kept().
//   · only kept phrases may leave the process: kept() is the only way out, and the share card never reads it.
//   · the browser content endpoints return 404 until the server enables them (production/integration/SERVER-REQUESTS.md):
//     live mode treats any 404 (or any failure) as "no review available": no drawer, no phrases, the act plays without
//     the phrase-of-the-year beat. fetchReport (src/web: the validated LocalApi.report()) is used for the refetch.
//
// Live (served by the CLI): same-origin authenticated JSON POSTs to /api/content/phrases and /api/report.
// Demo (the public fixtures): a local simulator with the same semantics, built from the fixture's synthetic
// content.private. Nothing leaves the page in the demo; nothing is persisted in either mode.
//
// Semantics kept identical in both modes:
//   list        → descriptors only (no text): { id, kind, count, sessions, days, state: 'hidden' }
//   reveal(id)  → the term, shown only in the review drawer; revealing alone keeps nothing
//   keep(id)    → requires an explicit reveal first
//   hide(id)    → deletes the phrase, any candidate containing the full phrase, and its component words (L3)
//   hideAll()   → everything
//   finalize()  → hides everything not kept, then returns kept()
//   kept()      → what /api/report would now carry in content.private (kept candidates only)

const KINDS = ['phrases', 'words', 'openers'];
const empty = () => ({ phrases: [], words: [], openers: [] });
const toks = (s) => String(s).toLowerCase().split(/\s+/).filter(Boolean);
// whole-token containment either way: a containing phrase, or a component word / sub-phrase of the hidden one
const related = (a, b) => { const A = ` ${toks(a).join(' ')} `, B = ` ${toks(b).join(' ')} `; return A.includes(B) || B.includes(A); };

function demoBackend(content) {
  const pool = [];
  let k = 0;
  for (const kind of KINDS) for (const c of content?.private?.[kind] || []) pool.push({ id: `d${(k++).toString(36)}`, kind, term: c.term, raw: c, state: 'hidden', revealed: false });
  const live = () => pool.filter((c) => c.state !== 'gone');
  const kept = () => { const out = empty(); for (const x of live()) if (x.state === 'kept') out[x.kind].push(x.raw); return out; };
  const drop = (x) => { x.state = 'gone'; x.revealed = false; x.term = null; x.raw = null; }; // L3: forget the string itself
  return {
    available: async () => true,
    async list() { return { candidates: live().map(({ id, kind, raw, state }) => ({ id, kind, count: raw.count, sessions: raw.sessions, days: raw.days, state })) }; },
    async reveal(id) { const c = live().find((x) => x.id === id); if (!c) throw new Error('unknown candidate'); c.revealed = true; return { candidate: { id, kind: c.kind, count: c.raw.count, sessions: c.raw.sessions, days: c.raw.days, state: c.state, term: c.term } }; },
    async keep(id) { const c = live().find((x) => x.id === id); if (!c || !c.revealed) throw new Error('reveal before keep'); c.state = 'kept'; return { ok: true }; },
    async hide(id) {
      const c = live().find((x) => x.id === id); if (!c) return { ok: true };
      const term = c.term;
      for (const x of live()) if (x === c || related(x.term, term)) drop(x); // hide wins over an earlier keep
      return { ok: true };
    },
    async hideAll() { for (const x of pool) drop(x); return { ok: true }; },
    async finalize() { for (const x of live()) if (x.state !== 'kept') drop(x); return kept(); },
    kept,
  };
}

function liveBackend(fetchJson, fetchReport) {
  let keptCache = empty(), off = false;
  // any failure (404 while src/web has no content UI, 401/403, network) → review unavailable; never retried into a leak
  const post = async (path, body) => {
    if (off) throw Object.assign(new Error('content review unavailable'), { unavailable: true });
    try { return await fetchJson(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
    catch (e) {
      // a 404 PHRASE_NOT_FOUND only means that candidate is already gone (a hide cascades to related ones): not "routes off"
      const gone = e?.status === 404 && e?.code === 'PHRASE_NOT_FOUND';
      if (!gone && (e?.status === 404 || e?.status == null)) off = true;
      throw Object.assign(e instanceof Error ? e : new Error(String(e)), { unavailable: off, gone });
    }
  };
  let listed = [];
  const b = {
    async available() { try { await b.list(); return true; } catch { return false; } },
    async list() { const r = await post('/api/content/phrases', { action: 'list' }); listed = r?.candidates || []; return r; },
    reveal: (id) => post('/api/content/phrases', { action: 'reveal', id }),
    keep: (id) => post('/api/content/phrases', { action: 'keep', id }),
    hide: (id) => post('/api/content/phrases', { action: 'hide', id }),
    hideAll: () => post('/api/content/phrases', { action: 'hide-all' }),
    async finalize() {
      // Hide is the default: one server call deletes every candidate not kept, without the hide cascade, so a kept
      // phrase survives (review3 M1). Fallback for a server without it: re-list before every hide (a hide cascades,
      // so a list fetched once goes stale) and count an already-gone candidate as hidden.
      try { await post('/api/content/phrases', { action: 'finalize' }); return b.refresh(); } catch (e) { if (e?.unavailable) return b.refresh(); }
      try {
        for (let guard = 0; guard < 1000; guard++) {
          const next = ((await b.list())?.candidates || []).find((c) => c.state !== 'kept');
          if (!next) break;
          try { await b.hide(next.id); } catch (e) { if (!e?.gone) throw e; }
        }
      } catch { /* unavailable: nothing more can be hidden from here; the refetch below reports what the server keeps */ }
      return b.refresh();
    },
    /** after review: refetch the report; content.private now carries only the kept candidates */
    async refresh() { try { const r = fetchReport ? await fetchReport() : await post('/api/report', {}); keptCache = { ...empty(), ...(r?.content?.private || {}) }; } catch { keptCache = empty(); } return keptCache; },
    kept: () => keptCache,
  };
  return b;
}

/** mode 'demo' (fixtures, offline) or 'live' (CLI server). fetchJson is injected so the live path is testable. */
export function createPhraseReview(content, { mode = 'demo', fetchJson = null, fetchReport = null } = {}) {
  const b = mode === 'live' && fetchJson ? liveBackend(fetchJson, fetchReport) : demoBackend(content);
  return { mode, ...b };
}
