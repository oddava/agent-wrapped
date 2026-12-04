// Campaign frames for the Coauthors universe (night-owl fixture facts only).
import { agent, userCursor, CAST, ORDER, COLORWAYS, svgDoc } from './cast.js';
import { text, vtext, defs, grain, rail, brand, cells, numeral, measure, INK, PAPER, INKS } from './kit.js';

export const FRAMES = {};
const NOCT = COLORWAYS.Nocturnal.fork;

function frame(w, h, bg, inner, g = 0.45) {
  return svgDoc(w, h, defs() + `<rect width="${w}" height="${h}" fill="${bg}"/>` + inner + grain(w, h, g));
}

// ── (a) OPENING · "Compacting 2026…" · intensity: anticipation ─────────────────────────────
FRAMES['a-opening'] = { w: 1920, h: 1080, render() {
  const W = 1920, H = 1080;
  let s = brand(64, 76);
  const hw = measure('Compacting', { f: 'arch', size: 196, wdth: 112, wght: 900, ls: -0.03 });
  s += text(60, 300, 'Compacting', { f: 'arch', size: 196, wdth: 112, wght: 900, ls: -0.03 });
  // the ellipsis is three cursor blocks (they blink in sequence in motion)
  [0, 1, 2].forEach((i) => { s += `<rect x="${60 + hw + 26 + i * 58}" y="${300 - 40}" width="36" height="40" fill="${INK}" opacity="${[1, 0.55, 0.22][i]}"/>`; });
  s += text(66, 374, '/compact   820 sessions · 295 days  →  1 summary', { f: 'mono', size: 25, wght: 500 });
  // the year being squashed flat: pink plate misregistered under the ink (overprint)
  const base = 1046;
  const yw = measure('2026', { f: 'arch', size: 100, wdth: 125, wght: 900, ls: -0.04 });
  const ysz = (W - 140 + 60) / yw * 100; // year fills the frame up to the rail, bleeding left
  s += text(-30 + 12, base + 10, '2026', { f: 'arch', size: ysz, wdth: 125, wght: 900, ls: -0.04, fill: INKS.pink, sy: 640 / ysz * 0.5 });
  s += text(-30, base, '2026', { f: 'arch', size: ysz, wdth: 125, wght: 900, ls: -0.04, fill: INK, sy: 640 / ysz * 0.5 });
  const top = 782;
  s += agent('grep', { x: 300, y: top + 6, s: 0.86, lean: 34, armL: 150, armR: 150, expr: 'determined', view: '3q' });
  s += agent('patch', { x: 640, y: top + 4, s: 1.0, sx: 1.22, sy: 0.66, expr: 'determined', armL: 80, armR: 80 });
  s += agent('bash', { x: 990, y: top - 250, s: 0.84, lean: -14, armL: 160, armR: 160, legL: 16, legR: 4, expr: 'triumph' });
  s += `<ellipse cx="990" cy="${top + 2}" rx="66" ry="7" fill="${INK}" opacity=".16"/>`;
  s += agent('todo', { x: 1300, y: top + 6, s: 0.82, expr: 'thinking', t: 1, armL: 20, armR: 20 });
  s += agent('fork', { x: 1590, y: top + 6, s: 0.8, expr: 'smug', lean: -8, armL: 6, armR: 6 });
  s += rail(W, H, { jp: '圧縮中', idx: '01' });
  return frame(W, H, PAPER, s);
}};

// ── (b0) TEASE · "Go on. Guess." · intensity: still, tense (the room goes dark) ─────────────
FRAMES['b0-tease'] = { w: 1920, h: 1080, render() {
  const W = 1920, H = 1080;
  let s = brand(64, 76, PAPER);
  s += text(60, 340, 'Go on.', { f: 'arch', size: 236, wdth: 125, wght: 900, ls: -0.03, fill: PAPER });
  const gw = measure('Guess.', { f: 'arch', size: 236, wdth: 125, wght: 900, ls: -0.03 });
  s += text(60, 580, 'Guess.', { f: 'arch', size: 236, wdth: 125, wght: 900, ls: -0.03, fill: PAPER });
  s += userCursor(60 + gw + 24, 580, 176, true, INKS.pink); // the user is the cursor
  s += text(66, 680, 'How many hours with your agents?', { f: 'arch', size: 40, wdth: 100, wght: 700, fill: PAPER, op: 0.85 });
  const y = 1010;
  s += agent('grep', { x: 940, y, s: 0.72, expr: 'wide', lean: 12, view: '3q' });
  s += agent('patch', { x: 1160, y, s: 0.72, expr: 'neutral', look: -0.6 });
  s += agent('bash', { x: 1390, y, s: 0.72, expr: 'determined', lean: 8, legL: 6 });
  s += agent('todo', { x: 1580, y, s: 0.68, expr: 'thinking', t: 2 });
  s += agent('fork', { x: 1730, y, s: 0.72, expr: 'neutral' }); // black on black: only the eyes
  s += rail(W, H, { jp: '何時間', idx: '06', fg: PAPER });
  return frame(W, H, INK, s, 0.35);
}};

// ── (b) REVEAL PEAK · ≈ 994 hours · intensity: maximum ─────────────────────────────────────
FRAMES['b-reveal'] = { w: 1920, h: 1080, render() {
  const W = 1920, H = 1080;
  const size = 820, base = 930;
  const nw = numeral('994', 0, 0, size).width;
  const x = (W - 140 - nw) / 2 + 30;
  const shadow = numeral('994', x + 16, base + 14, size, { fill: INKS.yellow });
  const n = numeral('994', x, base, size, { fill: INKS.pink });
  let s = shadow.svg + n.svg;
  const [d1, d2, d4] = n.boxes;
  const hH = d1.bottom - d1.top;
  s += numeral('≈', 40, 300, 330, { fill: INKS.yellow }).svg;
  // reactions: every agent reacts in character
  s += agent('patch', { x: d1.cx - 8, y: d1.top + hH * 0.47, s: 0.36, expr: 'wide', mouth: 'o', armL: 150, armR: 150 }); // peeking out of the 9's counter
  s += agent('bash', { x: d2.cx + 10, y: d2.top + 4, s: 0.5, hop: 120, armL: 168, armR: 168, legL: 22, legR: 6, expr: 'triumph', lean: 8 });
  s += agent('todo', { x: d2.cx - 150, y: d2.top + 44, s: 0.44, expr: 'panic', wobble: [-12, 30, -34], lean: -14, armL: 130, armR: 150 });
  s += agent('fork', { x: d4.x0 + (d4.x1 - d4.x0) * 0.66, y: d4.top + 2, s: 0.46, expr: 'smug', lean: -10 });
  s += agent('grep', { x: d2.cx + 150, y: base, s: 0.62, expr: 'wide', lean: -16, view: '3q', armL: 20, armR: 40 });
  s += text(W - 170, 1050, 'hours', { f: 'arch', size: 118, wdth: 125, wght: 900, fill: PAPER, anchor: 'end', ls: -0.02 });
  s += text(64, 1004, 'That’s ≈ 41 days.', { f: 'arch', size: 40, wdth: 112, wght: 900, fill: PAPER });
  s += cells(66, 1024, 41, { cols: 41, cw: 9, ch: 18, gap: 4, fill: PAPER });
  s += rail(W, H, { jp: '約九九四時間', idx: '07', fg: PAPER, bg: INKS.blue });
  return frame(W, H, INKS.blue, s, 0.5);
}};

FRAMES['b-reveal-vertical'] = { w: 1080, h: 1920, render() {
  const W = 1080, H = 1920, size = 790;
  let s = '';
  const rows = [['9', -36, 820], ['9', null, 1390], ['4', -30, 1890]];
  const boxes = [];
  rows.forEach(([d, xx, b]) => {
    let x = xx;
    if (x == null) { const w = numeral(d, 0, 0, size).width; x = W - w + 40; }
    s += numeral(d, x + 14, b + 12, size, { fill: INKS.yellow }).svg;
    const r = numeral(d, x, b, size, { fill: INKS.pink }); s += r.svg; boxes.push(r.boxes[0]);
  });
  const [a, b2, c] = boxes;
  s += numeral('≈', 740, 560, 270, { fill: INKS.yellow }).svg;
  s += agent('fork', { x: a.cx + 110, y: a.top + 2, s: 0.46, expr: 'smug', lean: -8 });
  s += agent('patch', { x: a.cx - 6, y: a.top + (a.bottom - a.top) * 0.47, s: 0.34, expr: 'wide', mouth: 'o', armL: 150, armR: 150 });
  s += agent('bash', { x: b2.cx + 60, y: b2.top + 2, s: 0.5, hop: 90, armL: 168, armR: 168, legL: 22, expr: 'triumph' });
  s += agent('todo', { x: b2.cx - 170, y: b2.top + 60, s: 0.44, expr: 'panic', wobble: [-10, 26, -30], lean: -18, armL: 130, armR: 120 });
  s += agent('grep', { x: c.x0 + 520, y: c.bottom - 8, s: 0.56, expr: 'wide', lean: -14, view: '3q', flip: true });
  s += text(W - 40, H - 80, 'hours', { f: 'arch', size: 104, wdth: 125, wght: 900, fill: PAPER, anchor: 'end' });
  s += text(56, 92, 'That’s ≈ 41 days.', { f: 'arch', size: 40, wdth: 112, wght: 900, fill: PAPER });
  s += cells(58, 116, 41, { cols: 41, cw: 8, ch: 16, gap: 3.4, fill: PAPER });
  return frame(W, H, INKS.blue, s, 0.5);
}};

// ── (c) CLIFFHANGER · 21:49 → 03:58 · intensity: quiet, tense ──────────────────────────────
FRAMES['c-cliffhanger'] = { w: 1920, h: 1080, render() {
  const W = 1920, H = 1080;
  let s = brand(64, 76, PAPER);
  // the night as cells: 18:00 → 06:00, 10-minute cells, lit from 21:49 to 03:58 (the real stretch)
  const n = 72;
  for (let i = 0; i < n; i++) {
    const m = 18 * 60 + i * 10, mm = m % 1440;
    const lit = m + 10 > 21 * 60 + 49 && m <= 27 * 60 + 58;
    const peak = m === 23 * 60 + 30;
    s += `<rect x="${64 + i * 14}" y="${peak ? 140 : 150}" width="10" height="${peak ? 40 : 24}" fill="${lit ? INKS.yellow : PAPER}" opacity="${lit ? 1 : 0.16}"/>`;
    if (mm % 180 === 0) s += text(64 + i * 14, 210, String(Math.floor(mm / 60)).padStart(2, '0') + ':00', { f: 'mono', size: 15, wght: 500, fill: PAPER, op: 0.55 });
  }
  s += text(64 + 33 * 14 - 4, 128, '23:39 peak', { f: 'mono', size: 15, wght: 700, fill: INKS.yellow });
  s += text(64, 330, '21:49 →', { f: 'dela', size: 84, fill: PAPER, op: 0.92 });
  // the clock; its colon is two cursor blocks (the species' eyes, standing up)
  const size = 470, base = 830;
  const w03 = numeral('03', 0, 0, size).width, w58 = numeral('58', 0, 0, size).width, colW = 150;
  const x0 = (W - 140 - (w03 + colW + w58)) / 2 + 40;
  s += numeral('03', x0, base, size, { fill: INKS.yellow }).svg;
  const cx = x0 + w03 + colW / 2, hgt = 0.736 * size;
  s += `<rect x="${cx - 28}" y="${base - hgt * 0.78}" width="56" height="88" rx="8" fill="${INKS.yellow}"/><rect x="${cx - 28}" y="${base - hgt * 0.36}" width="56" height="88" rx="8" fill="${INKS.yellow}"/>`;
  s += numeral('58', x0 + w03 + colW, base, size, { fill: INKS.yellow }).svg;
  // the crew in front of the lit clock: asleep, still working. Fork turns to camera.
  const y = base;
  s += agent('grep', { x: x0 + 130, y, s: 0.44, expr: 'sleepy', lean: 18, view: '3q', armL: 70, armR: 80 });
  s += agent('patch', { x: x0 + 360, y, s: 0.44, expr: 'blink', sy: 0.9, sx: 1.06, armL: 4, armR: 4 });
  s += agent('bash', { x: x0 + 560, y, s: 0.44, expr: 'sleepy', lean: 34, sy: 0.92, armL: 0, armR: 0 });
  s += agent('fork', { x: x0 + 1150, y, s: 0.72, expr: 'suspicious', view: '3q' });
  s += agent('todo', { x: x0 + 1420, y, s: 0.4, expr: 'sleepy', wobble: [0, 10, 24], lean: 8 });
  s += text(64, 990, 'We need to talk about 03:58.', { f: 'arch', size: 64, wdth: 100, wght: 800, fill: PAPER });
  s += rail(W, H, { jp: '話がある', idx: '12', fg: INKS.yellow });
  return frame(W, H, INKS.midnight, s, 0.45);
}};

// ── (d) ORCHESTRA · 9 at once / 1,397 subagents · intensity: spectacle (by count, not by effects) ──
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// night-owl tool mix (investigate, modify, execute, plan, delegate); research = 0 so CURL never appears
const MIX = [['grep', 0.2663], ['patch', 0.2676], ['bash', 0.2984], ['todo', 0.1305], ['fork', 0.0371]];
export function crowd(n, seed = 0x5eed) {
  const tot = MIX.reduce((a, [, v]) => a + v, 0);
  let ids = [];
  MIX.forEach(([id, v]) => { for (let i = 0; i < Math.round(n * v / tot); i++) ids.push(id); });
  while (ids.length > n) ids.pop(); while (ids.length < n) ids.push('bash');
  const r = rng(seed); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids;
}
FRAMES['d-orchestra'] = { w: 1920, h: 1080, render() {
  const W = 1920, H = 1080;
  let s = brand(64, 76, PAPER);
  const num = numeral('1,397', 50, 480, 380, { fill: INKS.yellow });
  s += num.svg;
  const lx = 50 + num.width + 40;
  s += text(lx, 300, 'subagents', { f: 'arch', size: 60, wdth: 112, wght: 900, fill: PAPER });
  s += text(lx, 368, 'launched.', { f: 'arch', size: 60, wdth: 112, wght: 900, fill: PAPER });
  s += text(lx, 470, 'Up to 9', { f: 'arch', size: 40, wdth: 112, wght: 900, fill: INKS.yellow });
  s += text(lx, 512, 'at once.', { f: 'arch', size: 40, wdth: 112, wght: 900, fill: INKS.yellow });
  // the podium is a cursor block; Fork conducts the whole page
  s += `<rect x="96" y="${H - 250}" width="150" height="250" fill="${INKS.yellow}"/>`;
  s += agent('fork', { x: 171, y: H - 250, s: 0.62, expr: 'smug', acc: ['baton', 'bowtie'], armR: 150, armL: 60, lean: 6, bowColor: INKS.pink });
  // exactly 1,397 subagents, set like a page of text (TEXT MODE: one cell per launch), all facing the conductor
  const ids = crowd(1397);
  const x0 = 300, y0 = 590, cols = 70, cw = 20.8, rh = 24.4;
  ids.forEach((id, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    s += agent(id, { x: x0 + c * cw + 10, y: y0 + r * rh + 22, s: 0.075, flip: true, expr: 'neutral' });
  });
  // the first nine (max concurrency) stand in front, full size
  ['grep', 'bash', 'patch', 'todo', 'grep', 'bash', 'patch', 'bash', 'todo'].forEach((id, i) => {
    s += agent(id, { x: 330 + i * 64, y: y0 - 4, s: 0.2, flip: true, expr: i % 3 === 0 ? 'determined' : 'neutral' });
  });
  s += rail(W, H, { jp: '九人同時', idx: '13', fg: PAPER, bg: INKS.violet });
  return frame(W, H, INKS.violet, s, 0.45);
}};

// ── (e) IDENTITY · Nocturnal Conductor as a collectible card ───────────────────────────────
function nameGrid(x, y, cw, word, fill, bg, size) {
  let s = '';
  [...word].forEach((ch, i) => {
    if (bg) s += `<rect x="${x + i * cw + 3}" y="${y - size * 0.92}" width="${cw - 6}" height="${size * 1.06}" fill="${bg}"/>`;
    s += text(x + i * cw + cw / 2, y, ch, { f: 'arch', size, wdth: 112, wght: 900, fill, anchor: 'middle' });
  });
  return s;
}
function hanko(x, y, r, ch, color) {
  return `<g transform="rotate(-8 ${x} ${y})"><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="${r * 0.12}"/>` + text(x, y + r * 0.36, ch, { f: 'dela', size: r * 1.05, fill: color, anchor: 'middle' }) + '</g>';
}
export function card(W, H) {
  const pad = 44;
  let s = `<rect x="${pad / 2}" y="${pad / 2}" width="${W - pad}" height="${H - pad}" rx="44" fill="${NOCT.color}"/>`;
  s += `<rect x="${pad}" y="${pad}" width="${W - pad * 2}" height="${H - pad * 2}" rx="30" fill="none" stroke="${INKS.yellow}" stroke-width="3"/>`;
  s += text(84, 124, 'No. 01 / 12', { f: 'arch', size: 30, wdth: 125, wght: 900, fill: INKS.yellow });
  s += text(W - 84, 124, 'NOCTURNAL EDITION', { f: 'mono', size: 20, wght: 700, fill: INKS.yellow, anchor: 'end' });
  const cw = (W - 168) / 9;
  s += nameGrid(84, 300, cw, 'NOCTURNAL', NOCT.color, INKS.yellow, 104);
  s += nameGrid(84, 420, cw, 'CONDUCTOR', INKS.yellow, null, 104);
  // the moon / spotlight
  const cy = 980;
  s += `<circle cx="${W / 2}" cy="${cy}" r="360" fill="${INKS.yellow}"/>`;
  s += agent('fork', { x: W / 2 - 10, y: cy + 330, s: 1.65, colorway: NOCT, expr: 'content', acc: ['baton', 'bowtie', 'moon'], bowColor: INKS.pink, armR: 156, armL: 52, lean: -4 });
  s += vtext(W - 104, 560, '夜型の指揮者', { size: 46, fill: INKS.yellow });
  s += hanko(176, 1300, 60, '夜', INKS.pink);
  // evidence on the card, always
  const ev = [['1,397', 'subagents launched'], ['9', 'agents at once'], ['23:39', 'prompts peak']];
  ev.forEach(([n, l], i) => {
    const yy = 1510 + i * 96;
    s += `<rect x="84" y="${yy - 70}" width="${W - 168}" height="2" fill="${INKS.yellow}" opacity=".5"/>`;
    s += text(84, yy, n, { f: 'dela', size: 62, fill: INKS.yellow });
    s += text(W - 84, yy - 6, l, { f: 'arch', size: 34, wdth: 100, wght: 800, fill: PAPER, anchor: 'end' });
  });
  s += text(84, H - 92, 'Runner-up: Nomad', { f: 'mono', size: 20, wght: 600, fill: PAPER, op: 0.7 });
  s += text(W - 84, H - 92, 'COAUTHORED 2026', { f: 'arch', size: 22, wdth: 125, wght: 900, fill: PAPER, anchor: 'end', op: 0.7 });
  return s;
}
FRAMES['e-card'] = { w: 1080, h: 1920, render() { return frame(1080, 1920, INKS.yellow, card(1080, 1920), 0.4); } };
FRAMES['e-identity'] = { w: 1920, h: 1080, render() {
  const W = 1920, H = 1080;
  let s = brand(64, 76, INK);
  // nine agents deliver nine letters (9 at once = 9 letters)
  const crew = ['grep', 'patch', 'bash', 'fork', 'grep', 'bash', 'patch', 'fork', 'grep'];
  const word1 = 'NOCTURNAL', word2 = 'CONDUCTOR';
  const cw = 112, x0 = 64;
  [...word1].forEach((ch, i) => {
    s += `<rect x="${x0 + i * cw + 4}" y="186" width="${cw - 8}" height="128" fill="${NOCT.color}"/>`;
    s += text(x0 + i * cw + cw / 2, 290, ch, { f: 'arch', size: 112, wdth: 112, wght: 900, fill: INKS.yellow, anchor: 'middle' });
  });
  crew.forEach((id, i) => {
    const x = x0 + i * cw + cw / 2, lift = [0, 18, 6, 26, 0, 12, 30, 4, 20][i];
    const sc = 0.5, top = 840 - (id === 'grep' ? 234 : id === 'fork' ? 150 : 176) * sc - lift * 2 * sc;
    s += `<rect x="${x - 50}" y="${top - 164}" width="100" height="118" fill="${INK}"/>` + text(x, top - 70, word2[i], { f: 'arch', size: 100, wdth: 112, wght: 900, fill: INKS.yellow, anchor: 'middle' });
    s += agent(id, { x, y: 840, s: sc, armL: 172, armR: 172, hop: lift * 2, expr: i === 3 ? 'smug' : (i % 2 ? 'triumph' : 'determined') });
  });
  s += text(64, 920, '1,397 subagents launched · up to 9 at once', { f: 'mono', size: 22, wght: 600, fill: INK });
  s += text(64, 956, 'prompts peak at 23:39 · runner-up: Nomad', { f: 'mono', size: 22, wght: 600, fill: INK, op: 0.6 });
  // the card, presented
  s += `<g transform="translate(1210 60) rotate(4) scale(0.5)">${card(1080, 1920)}</g>`;
  s += rail(W, H, { jp: '夜型', idx: '21', fg: INK });
  return frame(W, H, INKS.yellow, s, 0.4);
}};

// ── (f) STICKER SHEET and PFP ───────────────────────────────────────────────────────────────
function stick(inner, x, y, rot = 0) { return `<g transform="translate(${x} ${y}) rotate(${rot})"><g filter="url(#sticker)">${inner}</g></g>`; }
function typeSticker(str, o) {
  const pad = 26, w = o.w;
  return `<rect x="${-w / 2}" y="${-o.h / 2}" width="${w}" height="${o.h}" rx="${o.r ?? 18}" fill="${o.bg}"/>` + text(0, o.h * 0.18 + (o.dy || 0), str, { f: o.f || 'arch', size: o.size, wdth: o.wdth || 112, wght: 900, fill: o.fg, anchor: 'middle' });
}
FRAMES['f-stickers'] = { w: 1920, h: 1920, render() {
  const W = 1920, H = 1920;
  let s = text(80, 130, 'COAUTHORS', { f: 'arch', size: 96, wdth: 125, wght: 900 }) + text(80, 190, 'Sticker sheet · Series 2026 · die-cut', { f: 'mono', size: 24, wght: 600 });
  s += text(W - 80, 150, '共著', { f: 'dela', size: 120, anchor: 'end' });
  s += stick(agent('fork', { s: 1.45, colorway: NOCT, acc: ['baton', 'bowtie'], bowColor: INKS.pink, armR: 156, armL: 52, expr: 'content' }), 330, 720, -6);
  s += stick(agent('bash', { s: 1.4, expr: 'triumph', armL: 165, armR: 165, legL: 16 }), 780, 620, 8);
  s += stick(agent('grep', { s: 1.25, expr: 'suspicious', view: '3q', lean: 8 }), 1200, 700, -4);
  s += stick(agent('patch', { s: 1.25, expr: 'content', lean: 34, armL: 40, armR: 40 }) + text(0, 80, 'You’re absolutely right.', { f: 'arch', size: 38, wdth: 100, wght: 900, anchor: 'middle' }), 1620, 640, 5);
  s += stick(agent('todo', { s: 1.3, expr: 'panic', wobble: [-12, 22, -26], lean: -8, armL: 120, armR: 150 }), 360, 1250, 6);
  s += stick(agent('bash', { s: 1.25, expr: 'error', lean: -30, sy: 0.85, sx: 1.1 }), 780, 1200, -10);
  s += stick(agent('grep', { s: 1.2, expr: 'sleepy', lean: 20, view: '3q' }) + `<path d="M40 -330 h28 l-28 34 h28" fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`, 1150, 1240, 4);
  s += stick(agent('curl', { s: 1.2, expr: 'happy', armL: 140, armR: 30 }), 1560, 1230, -6);
  s += stick(typeSticker('≈ 994 h', { w: 420, h: 150, bg: INKS.pink, fg: INK, size: 96 }), 420, 1620, -4);
  s += stick(typeSticker('03:58', { w: 330, h: 150, bg: NOCT.color, fg: INKS.yellow, size: 104, f: 'dela' }), 860, 1640, 6);
  s += stick(typeSticker('Don’t ask again', { w: 440, h: 96, bg: INK, fg: PAPER, size: 46, wdth: 100 }), 1300, 1600, -3);
  s += stick(`<circle r="92" fill="${PAPER}"/><circle r="80" fill="none" stroke="${INKS.red}" stroke-width="10"/>` + text(0, 34, '承認', { f: 'dela', size: 74, fill: INKS.red, anchor: 'middle' }), 1690, 1660, 12);
  s += stick(typeSticker('約994時間', { w: 380, h: 110, bg: INKS.yellow, fg: INK, size: 70, f: 'dela' }), 1280, 1780, 2);
  s += stick(typeSticker('/compact', { w: 300, h: 90, bg: INKS.blue, fg: PAPER, size: 48, f: 'mono', wdth: 100 }), 600, 1820, 3);
  return frame(W, H, '#E9E4DA', s, 0.35);
}};
FRAMES['f-pfp'] = { w: 1080, h: 1080, render() {
  let s = `<circle cx="540" cy="600" r="420" fill="${INKS.yellow}"/>`;
  s += agent('fork', { x: 520, y: 1180, s: 2.6, colorway: NOCT, expr: 'content', acc: ['baton', 'bowtie', 'moon'], bowColor: INKS.pink, armR: 150, armL: 40, lean: -3 });
  s += text(70, 120, '23:39', { f: 'dela', size: 64, fill: INKS.yellow });
  return frame(1080, 1080, NOCT.color, s, 0.35);
}};
const PFPS = [
  ['fork', 'Nocturnal Conductor', NOCT, INKS.yellow, { acc: ['baton', 'bowtie', 'moon'], bowColor: INKS.pink, armR: 150, armL: 40, expr: 'content' }, '夜型'],
  ['bash', 'Daylight Sprinter', null, PAPER, { expr: 'determined', lean: 10, acc: ['headphones'] }, '昼型'],
  ['grep', 'Dawn Archaeologist', null, INKS.pink, { expr: 'suspicious', view: '3q', lean: 10 }, '朝型'],
  ['todo', 'Twilight Architect', null, INKS.violet, { expr: 'thinking', t: 3 }, '夕方'],
  ['patch', 'Round-the-Clock Surgeon', null, INKS.blue, { expr: 'sleepy', acc: ['headphones'] }, '終日'],
  ['curl', 'Rookie Nomad', null, INK, { expr: 'happy', acc: ['shoshinsha'] }, '初心者'],
];
FRAMES['f-pfp-grid'] = { w: 1920, h: 1080, render() {
  let s = text(64, 92, 'One archetype, one lead agent, one colourway', { f: 'arch', size: 44, wdth: 112, wght: 900 });
  s += text(64, 132, 'Chronotype = colourway. Archetype = lead agent + prop + pose. Illustrative, not this fixture.', { f: 'mono', size: 20, wght: 500 });
  PFPS.forEach(([id, label, cw, bg, o, jp], i) => {
    const cx = 64 + (i % 3) * 610 + 280, cy = 180 + Math.floor(i / 3) * 450 + 190;
    s += `<clipPath id="pc${i}"><circle cx="${cx}" cy="${cy}" r="170"/></clipPath>`;
    const fs = 250 / CAST[id].height;
    s += `<g clip-path="url(#pc${i})"><rect x="${cx - 170}" y="${cy - 170}" width="340" height="340" fill="${bg}"/>${agent(id, { x: cx, y: cy + 150, s: fs * 1.05, colorway: cw, ...o })}</g>`;
    // 32 px and 64 px legibility checks
    s += `<clipPath id="pd${i}"><circle cx="${cx + 230}" cy="${cy - 120}" r="32"/></clipPath><g clip-path="url(#pd${i})"><rect x="${cx + 198}" y="${cy - 152}" width="64" height="64" fill="${bg}"/>${agent(id, { x: cx + 230, y: cy - 120 + 28, s: fs * 0.2, colorway: cw, ...o })}</g>`;
    s += `<clipPath id="pe${i}"><circle cx="${cx + 230}" cy="${cy - 40}" r="16"/></clipPath><g clip-path="url(#pe${i})"><rect x="${cx + 214}" y="${cy - 56}" width="32" height="32" fill="${bg}"/>${agent(id, { x: cx + 230, y: cy - 40 + 14, s: fs * 0.1, colorway: cw, ...o })}</g>`;
    s += text(cx - 170, cy + 222, label, { f: 'arch', size: 28, wdth: 100, wght: 900 });
    s += text(cx + 200, cy + 30, jp, { f: 'dela', size: 26 });
  });
  return frame(1920, 1080, PAPER, s, 0.3);
}};
