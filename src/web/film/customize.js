// Coauthored 2026 · the share card's "Customize card" panel: colour, a name or @handle, and which stats go on the card.
// Everything here stays in this page: the choices only change the card that is drawn and saved locally.
// Stats come from two places: the report's shareable stats (src/report/share.ts policy; sensitive ones start unticked)
// and, when word stats were counted, the opt-in word stats (never private phrases, never the safety counts; the swear
// jar needs its own switch and is always censored).

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const CARD_THEMES = [
  { id: 'pink', label: 'Pink' },
  { id: 'yellow', label: 'Yellow' },
  { id: 'blue', label: 'Blue' },
  { id: 'night', label: 'Night' },
];
export const MAX_CARD_STATS = 6;

/** a name or handle as it may appear on the card: printable characters only, one line, at most 24 */
export function cleanHandle(s) {
  return String(s || '').normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
}

/**
 * mountCustomize(el, opts)
 *   opts.pool()            → [{ id, label, value }] the report's shareable stats, in order
 *   opts.words(swear)      → [{ id, label, value, sensitiveByDefault }] opt-in word stats (or [] without word stats)
 *   opts.initial           → { theme, handle, picked: [ids] }
 *   opts.onChange(state)   → { theme, handle, stats: [{ label, value }], wordIds, swear }
 *   opts.caption(wordIds, swear) → an optional caption line under the list
 */
export function mountCustomize(el, { pool, words, initial, onChange, caption = () => null }) {
  let theme = initial.theme || 'pink', handle = initial.handle || '', swear = false;
  const picked = new Set(initial.picked || []);
  const all = () => [...pool().map((s) => ({ ...s, kind: 'stat' })), ...words(swear).map((s) => ({ ...s, kind: 'word', id: `w:${s.id}` }))];
  const emit = () => {
    const list = all().filter((s) => picked.has(s.id));
    onChange({
      theme, handle: cleanHandle(handle),
      stats: list.map((s) => ({ label: s.label, value: s.value })),
      wordIds: list.filter((s) => s.kind === 'word').map((s) => s.id.slice(2)), swear,
    });
  };
  function render(focus) {
    const list = all();
    for (const id of [...picked]) if (!list.some((s) => s.id === id)) picked.delete(id);
    const full = picked.size >= MAX_CARD_STATS;
    const anySwear = words(true).some((s) => s.sensitiveByDefault);
    const row = (s) => {
      const on = picked.has(s.id);
      return `<li><label><input type="checkbox" data-id="${esc(s.id)}" ${on ? 'checked' : ''} ${!on && full ? 'disabled' : ''}><span>${esc(s.label)}</span><b>${esc(s.value)}</b></label></li>`;
    };
    const stats = list.filter((s) => s.kind === 'stat'), wordStats = list.filter((s) => s.kind === 'word');
    const cap = caption(wordStats.filter((s) => picked.has(s.id)).map((s) => s.id.slice(2)), swear);
    el.innerHTML = `<p class="ws__title">Customize your card</p>
      <p class="ws__h">Colour</p>
      <div class="cz__themes" role="radiogroup" aria-label="Card colour">${CARD_THEMES.map((t) => `<button type="button" role="radio" class="cz__swatch cz__swatch--${t.id}" data-theme="${t.id}" aria-checked="${t.id === theme}" aria-label="${t.label}" title="${t.label}"></button>`).join('')}</div>
      <label class="ws__h" for="cz-handle">Name on the card</label>
      <input class="cz__handle" id="cz-handle" type="text" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Your name or @handle (optional)" value="${esc(handle)}">
      <p class="ws__h">Stats <span class="cz__count">${picked.size}/${MAX_CARD_STATS}</span></p>
      <ul class="ws__list">${stats.map(row).join('')}</ul>
      ${wordStats.length ? `<p class="ws__h">Word stats</p><ul class="ws__list">${wordStats.map(row).join('')}</ul>` : ''}
      ${cap ? `<p class="ws__caption" data-caption="1">${esc(cap)}</p>` : ''}
      ${anySwear ? `<label class="ws__swear"><input type="checkbox" data-swear="1" ${swear ? 'checked' : ''}><span>Include the swear jar (censored)</span></label>` : ''}
      <button type="button" class="ws__close" data-close="1">Done</button>`;
    if (focus) el.querySelector(focus)?.focus();
  }
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.swear) swear = t.checked;
    else if (t.dataset.id) {
      if (t.checked && picked.size < MAX_CARD_STATS) picked.add(t.dataset.id);
      else picked.delete(t.dataset.id);
    } else return;
    render(t.dataset.swear ? '[data-swear]' : `[data-id="${CSS.escape(t.dataset.id || '')}"]`);
    emit();
  });
  el.addEventListener('input', (e) => {
    if (e.target.id !== 'cz-handle') return;
    handle = e.target.value;
    emit();
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    theme = b.dataset.theme;
    render(`[data-theme="${theme}"]`);
    emit();
  });
  render();
  return { render };
}
