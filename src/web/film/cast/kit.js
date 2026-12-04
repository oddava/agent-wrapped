// Shared graphic system for the Coauthors universe: type, grain, rail, cells, stickers.
// CSP-safe: no inline style attributes. Font axes use SVG presentation attributes (font-weight -> wght,
// font-stretch -> wdth, mapped by the @font-face ranges in fonts.css); blend modes use classes from fonts.css.
import { INK, PAPER, INKS, keylineDefs } from './cast.js';

const FONTS = { dela: 'Dela', arch: 'Archivo', mono: 'Martian', dot: 'DotGothic' };

export function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

/** text(x, y, str, { f:'dela'|'arch'|'mono'|'dot', size, wdth, wght, fill, anchor, ls, op, rot, sx, sy, blend }) */
export function text(x, y, str, o = {}) {
  const f = o.f || 'arch';
  let at = `font-family="${FONTS[f]}" font-size="${o.size || 40}"`;
  if (f === 'arch' || f === 'mono') at += ` font-weight="${o.wght || 900}" font-stretch="${o.wdth || 100}%"`;
  if (o.ls) at += ` letter-spacing="${(o.ls * (o.size || 40)).toFixed(2)}"`;
  if (o.blend) at += ` class="mb-${o.blend}"`;
  const tf = [];
  if (o.rot) tf.push(`rotate(${o.rot} ${x} ${y})`);
  if (o.sx || o.sy) tf.push(`translate(${x} ${y}) scale(${o.sx || 1} ${o.sy || 1}) translate(${-x} ${-y})`);
  return `<text x="${x}" y="${y}" fill="${o.fill || INK}" text-anchor="${o.anchor || 'start'}" ${at}${o.op != null ? ` opacity="${o.op}"` : ''}${tf.length ? ` transform="${tf.join(' ')}"` : ''}${o.tl ? ` textLength="${o.tl}" lengthAdjust="spacingAndGlyphs"` : ''}>${esc(str)}</text>`;
}

/** Vertical Japanese: one glyph per line, upright (tategaki). */
export function vtext(x, y, str, o = {}) {
  const size = o.size || 40, lead = o.lead || 1.04;
  let s = '';
  [...str].forEach((ch, i) => {
    s += text(x, y + i * size * lead, ch, { f: o.f || 'dela', size, fill: o.fill, anchor: 'middle', op: o.op });
  });
  return s;
}

export function defs(extra = '') {
  return `<defs>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.08  0 0 0 0 0.08  0 0 0 0 0.1  0 0 0 -2.4 1.35" />
  </filter>
  <filter id="sticker" x="-20%" y="-20%" width="140%" height="140%">
    <feMorphology in="SourceAlpha" operator="dilate" radius="14" result="d"/>
    <feFlood flood-color="#FFFFFF"/><feComposite in2="d" operator="in" result="w"/>
    <feMorphology in="SourceAlpha" operator="dilate" radius="14" result="d2"/>
    <feOffset in="d2" dx="0" dy="8" result="o"/><feGaussianBlur in="o" stdDeviation="6" result="b"/>
    <feFlood flood-color="#16161A" flood-opacity=".22"/><feComposite in2="b" operator="in" result="sh"/>
    <feMerge><feMergeNode in="sh"/><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  ${keylineDefs()}
  ${extra}
</defs>`;
}

/** Riso grain over the whole frame (OVERPRINT foundation: printed-matter warmth). */
export function grain(w, h, op = 0.5) {
  return `<rect width="${w}" height="${h}" filter="url(#grain)" opacity="${op}" class="mb-multiply" pointer-events="none"/>`;
}

/** The rail: the one layout constant of the universe. Vertical JP + chapter index on the right edge. */
export function rail(w, h, { jp = '', idx = '', fg = INK, bg = null, en = '' } = {}) {
  const x = w - 70;
  let s = bg ? `<rect x="${w - 140}" y="0" width="140" height="${h}" fill="${bg}"/>` : '';
  s += text(x, 92, idx, { f: 'arch', size: 34, wdth: 125, wght: 900, fill: fg, anchor: 'middle' });
  s += vtext(x, 170, jp, { size: 46, fill: fg });
  if (en) s += text(x + 8, h - 48, en, { f: 'mono', size: 15, wght: 600, fill: fg, rot: -90 });
  return s;
}

export function brand(x, y, fg = INK) {
  return text(x, y, 'COAUTHORED', { f: 'arch', size: 22, wdth: 125, wght: 900, fill: fg, ls: 0.02 }) +
    text(x + 232, y, '2026', { f: 'arch', size: 22, wdth: 125, wght: 400, fill: fg });
}

/** TEXT MODE foundation: n monospace cells (one per unit of real data). */
export function cells(x, y, n, { cols = 41, cw = 16, ch = 24, gap = 4, fill = INK, on = n } = {}) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const cx = x + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (ch + gap);
    s += `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${fill}"${i < on ? '' : ' opacity=".25"'}/>`;
  }
  return s;
}

export { INK, PAPER, INKS };

import { DELA } from './glyphs-dela.js';
/** Hero numerals as real outlines. Returns { svg, boxes, width }. track in em. */
export function numeral(str, x, base, size, o = {}) {
  const k = size / DELA.upm; let cx = x; let svg = ''; const boxes = [];
  const track = (o.track ?? -0.02) * size;
  for (const ch of str) {
    const g = DELA.g[ch];
    if (!g) { cx += size * 0.3; continue; }
    const [x0, y0, x1, y1] = g.bb;
    boxes.push({ ch, x0: cx + x0 * k, x1: cx + x1 * k, top: base - y1 * k, bottom: base - y0 * k, cx: cx + (x0 + x1) / 2 * k });
    if (!(o.skip || '').includes(ch)) svg += `<path d="${g.d}" transform="translate(${cx} ${base}) scale(${k} ${-k})" fill="${o.fill || INK}"/>`;
    cx += g.adv * k + track;
  }
  return { svg, boxes, width: cx - track - x };
}
export function numeralWidth(str, size, track = -0.02) { return numeral(str, 0, 0, size, { track }).width; }

/** DOM text measurement (browser only) for Archivo/Martian lines. */
export function measure(str, o = {}) {
  if (typeof document === 'undefined') return 0;
  let svg = document.getElementById('__measure');
  if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = '__measure'; svg.style.position = 'absolute'; svg.style.left = '-9999px'; svg.style.top = '0'; document.body.appendChild(svg); }
  svg.innerHTML = text(0, 100, str, o);
  return svg.firstChild.getComputedTextLength();
}
