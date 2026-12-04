// Coauthored 2026 · stories v2.1 · the content chapter's HTML surfaces: the second (consent) seal, the "Your phrases"
// review drawer and the share card's word-stat toggles. All copy comes from copybank-content.json (consent-*, review-*);
// all keep/hide calls go through content-api.js. Real <button>/<input> elements: keyboard-reachable, focus-visible.

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const curly = (s) => s.replace(/'/g, '’');

export function bankLine(bank, beat, ui = {}, values = {}) {
  const list = bank[beat] || [];
  const ok = (w) => Object.entries(w || {}).every(([op, arg]) => {
    if (op === 'all') return arg.every((c) => ok(c));
    if (op === 'any') return arg.some((c) => ok(c));
    if (op === 'exists') return ui[arg] != null;
    const [p, v] = arg, x = ui[p];
    if (x == null) return false;
    return op === 'eq' ? x === v : op === 'gt' ? x > v : op === 'gte' ? x >= v : op === 'lte' ? x <= v : false;
  });
  const v = list.find((x) => ok(x.when));
  return v ? curly(v.text.replace(/\{(\w+)\}/g, (m, t) => (t in values ? values[t] : m))) : null;
}

/** the second seal on the start screen. Never pre-checked. In the demo it previews the flow on fictional text. */
export function mountSeal(el, { bank, content, isDemo, onChange, initial = false, presentation = false }) {
  if (!content) { el.hidden = true; return { get checked() { return false; } }; }
  const ui = (checked) => ({ 'ui.contentSealShown': true, 'ui.isDemo': isDemo, 'ui.phase2Enabled': !!content.private, 'ui.contentChecked': checked, 'cfact.on': true });
  const L = (beat, checked = false) => bankLine(bank, beat, ui(checked));
  el.innerHTML = `
    <label class="seal__row"><input type="checkbox" id="consent" ${initial ? 'checked' : ''}><span class="seal__title">${esc(L('content-consent-title'))}</span></label>
    <p class="seal__detail">${esc(L('content-consent-detail'))}</p>
    <ul class="seal__list">
      <li>${esc(L('content-consent-read'))}</li><li>${esc(L('content-consent-left-out'))}</li>
      <li>${esc(L('content-consent-comes-out'))}</li>
    </ul>
    <div class="seal__actions"><button type="button" id="sample" class="seal__btn">${esc(L('content-consent-try'))}</button>
      <label class="seal__row seal__row--small"><input type="checkbox" id="presentation" ${presentation ? 'checked' : ''}><span>${esc(L('content-presentation-toggle', true) || '')}</span></label></div>
    <p class="seal__detail seal__detail--small">${esc(L('content-presentation-detail', true) || '')}</p>
    <p class="seal__status" id="seal-status" aria-live="polite">${esc(L('content-consent-toggle', initial))}</p>
    <div class="seal__sample" id="sample-out" hidden></div>`;
  const box = el.querySelector('#consent'), pres = el.querySelector('#presentation'), status = el.querySelector('#seal-status');
  const fire = () => { status.textContent = L('content-consent-toggle', box.checked); onChange({ consent: box.checked, presentation: pres.checked }); };
  box.addEventListener('change', fire); pres.addEventListener('change', fire);
  el.querySelector('#sample').addEventListener('click', () => {
    // the sample preview: a few counts from this (fictional) profile, shown with their display forms; nothing is read
    const out = el.querySelector('#sample-out');
    const rows = ['please', 'thanks', 'why', 'agent-agree'].map((id) => content.lexicon.find((r) => r.id === id)).filter((r) => r && r.total > 0)
      .map((r) => { const t = [...r.topTerms].sort((a, b) => b.count - a.count)[0]; return `<span class="seal__chip">“${esc(curly(t?.display || t?.term || r.id))}” ×${r.total.toLocaleString('en-US')}</span>`; });
    out.innerHTML = rows.join('');
    out.hidden = false;
  });
  return { get checked() { return box.checked; }, get presentation() { return pres.checked; } };
}

/** the "Your phrases" review drawer: blurred chips with lower-bound counts; reveal one, then Keep or Hide; Hide all */
export function mountDrawer(el, { bank, review, onDone, announce }) {
  let cands = [], revealed = new Map(), decided = new Map(), busy = false;
  const ui = () => ({ 'ui.reviewOpen': true, 'ui.candidateCount': cands.length, 'ui.keptCount': [...decided.values()].filter((v) => v === 'kept').length, 'ui.allDecided': cands.length > 0 && cands.every((c) => decided.has(c.id)) });
  const L = (beat, values = {}) => bankLine(bank, beat, ui(), values);
  async function load() {
    const { candidates } = await review.list();
    // phrases only: those are what can reach the film (the phrase-of-the-year beat); the strongest first
    cands = candidates.filter((c) => c.kind === 'phrases').sort((a, b) => b.count - a.count || b.sessions - a.sessions).slice(0, 8);
    // already kept in this run (coming back to the drawer): show it as kept, with its term (the user revealed it to keep it)
    for (const c of cands) if (c.state === 'kept') { decided.set(c.id, 'kept'); if (!revealed.has(c.id)) revealed.set(c.id, (await review.reveal(c.id)).candidate.term); }
    render();
  }
  function render() {
    const kept = [...decided.values()].filter((v) => v === 'kept').length;
    const live = cands.filter((c) => decided.get(c.id) !== 'hidden');
    const chips = live.map((c, i) => {
      const term = revealed.get(c.id), st = decided.get(c.id);
      const n = `${c.sessions}`;
      if (!term) return `<li class="chip chip--hidden"><button type="button" class="chip__reveal" data-i="${esc(c.id)}" aria-label="${esc(L('content-review-chip-aria', { phraseSessionsN: n }))}"><span class="chip__blur" aria-hidden="true"></span><span class="chip__meta">${esc(L('content-review-chip-hidden', { phraseSessionsN: n }))}</span></button></li>`;
      return `<li class="chip chip--open${st === 'kept' ? ' chip--kept' : ''}"><span class="chip__term">“${esc(curly(term))}”</span><span class="chip__meta">${c.sessions}+ sessions</span>${st === 'kept' ? `<span class="chip__state">${esc(L('content-review-kept'))}</span>` : `<span class="chip__btns"><button type="button" class="chip__hide" data-hide="${esc(c.id)}">${esc(L('content-review-hide'))}</button><button type="button" class="chip__keep" data-keep="${esc(c.id)}">${esc(L('content-review-keep'))}</button></span>`}</li>`;
    }).join('');
    const empty = !cands.length ? L('content-review-empty') : !live.length || (ui()['ui.allDecided'] && kept === 0) ? L('content-review-all-hidden') : null;
    el.innerHTML = `
      <h2 class="drawer__title">${esc(L('content-review-title'))}</h2>
      ${cands.length ? `<p class="drawer__intro">${esc(L('content-review-intro'))}</p>` : ''}
      ${empty ? `<p class="drawer__intro">${esc(empty)}</p>` : `<ul class="drawer__chips">${chips}</ul>`}
      <div class="drawer__actions">
        ${live.length ? `<button type="button" class="drawer__hideall" data-hideall="1">${esc(L('content-review-hide-all'))}</button>` : ''}
        <button type="button" class="drawer__done" data-done="1">${esc(L('content-review-done', { keptN: String(kept) }))}</button>
      </div>
      <p class="drawer__footer">${esc(L('content-review-footer'))}</p>`;
  }
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || busy) return;
    busy = true;
    try {
      if (b.dataset.i) { const id = b.dataset.i; const { candidate } = await review.reveal(id); revealed.set(id, candidate.term); render(); el.querySelector(`[data-hide="${CSS.escape(id)}"]`)?.focus(); } // Hide is the default
      else if (b.dataset.keep) { await review.keep(b.dataset.keep); decided.set(b.dataset.keep, 'kept'); announce(L('content-review-kept')); render(); focusNext(); }
      else if (b.dataset.hide) {
        const id = b.dataset.hide;
        await review.hide(id); decided.set(id, 'hidden'); revealed.delete(id);
        // the API also drops every containing candidate and its component words (L3): resync from the list and
        // forget the terms of everything that is gone, kept or not
        const { candidates } = await review.list(); const still = new Set(candidates.map((c) => c.id));
        for (const c of cands) if (!still.has(c.id)) { decided.set(c.id, 'hidden'); revealed.delete(c.id); }
        announce(L('content-review-hidden')); render(); focusNext();
      } else if (b.dataset.hideall) { await review.hideAll(); for (const c of cands) decided.set(c.id, 'hidden'); revealed.clear(); announce(L('content-review-hidden')); render(); el.querySelector('[data-done]')?.focus(); }
      else if (b.dataset.done) { const kept = await review.finalize(); revealed.clear(); onDone(kept); } // Hide is the default: everything not kept is hidden now
    } finally { busy = false; }
  });
  function focusNext() { (el.querySelector('.chip__reveal') || el.querySelector('[data-done]'))?.focus(); }
  /** forget everything the drawer showed: revealed terms leave its DOM and its memory (Done, or tapping past it) */
  function reset() { cands = []; revealed.clear(); decided.clear(); el.innerHTML = ''; }
  return { reset, load, focusFirst: () => (el.querySelector('.chip__reveal') || el.querySelector('[data-done]'))?.focus(), state: () => ({ revealed: revealed.size, kept: [...decided.values()].filter((v) => v === 'kept').length, hidden: [...decided.values()].filter((v) => v === 'hidden').length }) };
}

/** opt-in word stats for the share card (default off; swears need a second toggle and only ever show censored) */
export function mountWordStats(el, { stats, onChange, labels, caption = () => null }) {
  // stats(includeSwears) → the src/report/share.ts projection (shareableContentStats); never private, never safety
  let includeSwears = false;
  const picked = new Set();
  function render() {
    const list = stats(includeSwears);
    for (const id of [...picked]) if (!list.some((s) => s.id === id)) picked.delete(id);
    const anySwear = stats(true).some((s) => s.sensitiveByDefault);
    el.innerHTML = `<p class="ws__title">${esc(labels.title)}</p><ul class="ws__list">${list.map((s) => `<li><label><input type="checkbox" data-id="${esc(s.id)}" ${picked.has(s.id) ? 'checked' : ''} ${!picked.has(s.id) && picked.size >= 2 ? 'disabled' : ''}><span>${esc(s.label)}</span><b>${esc(s.value)}</b></label></li>`).join('')}</ul>
      ${(() => { const c = caption([...picked], includeSwears); return c ? `<p class="ws__caption" data-caption="1">${esc(c)}</p>` : ''; })()}
      ${anySwear ? `<label class="ws__swear"><input type="checkbox" data-swear="1" ${includeSwears ? 'checked' : ''}><span>${esc(labels.swear)}</span></label>` : ''}
      <button type="button" class="ws__close" data-close="1">${esc(labels.close)}</button>`;
  }
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.swear) includeSwears = t.checked;
    else if (t.dataset.id) t.checked ? picked.add(t.dataset.id) : picked.delete(t.dataset.id);
    render();
    onChange(stats(includeSwears).filter((s) => picked.has(s.id)));
    el.querySelector(t.dataset.swear ? '[data-swear]' : `[data-id="${CSS.escape(t.dataset.id || '')}"]`)?.focus();
  });
  render();
  return { render };
}
