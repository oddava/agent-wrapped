// Staged set pieces for the 24 s proof. Pure functions of time: scene(t, W, H, uid) -> SVG inner markup.
// One camera move per scene. Depth = scale + overlap + occlusion. No rows.
// Times follow production/round2/SEQUENCE.md + motion/TIMING.md (120 BPM, beat 0.5 s).
import { agent, pose, CAST, userCursor, COLORWAYS, INKS as CI } from './cast.js';
import { text, defs, grain, rail, brand, cells, numeral, measure, INK, PAPER, INKS } from './kit.js';

const on2 = (t) => Math.floor(t * 12 + 1e-6) / 12;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const spring = (k, f = 3, d = 5) => (k <= 0 ? 0 : 1 - Math.exp(-d * k) * Math.cos(f * Math.PI * k));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
const isV = (W, H) => H > W;

export function doc(W, H, bg, inner, g = 0.4) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${bg}"/>${inner}${grain(W, H, g)}${defs()}</svg>`;
}

// ───────────────────────────── (a) THE YEAR SQUASH · bars 1–4 · 0–8 s ─────────────────────────────
// Quiet, precise start: one agent reading on top of an untouched 2026. Arrivals one per stab, each a stomp.
// Unison only for the joke ("Our turn."). Camera: one slow push-in toward the year's top edge.
const STOMPS = [[2.0, 0.72], [4.0, 0.5], [5.0, 0.36], [5.5, 0.24], [6.0, 0.045]];
function yearSquash(t) {
  let v = 1, prev = 1;
  for (const [at, to] of STOMPS) { if (t >= at) { prev = v; v = to; } }
  const last = [...STOMPS].reverse().find(([at]) => t >= at);
  if (!last) return 1;
  const k = spring(clamp((t - last[0]) / 0.3), 2.2, 6);
  return lerp(prev, v, k);
}
const HEADLINES = [[0, 'Compacting'], [4.0, 'Our turn.'], [5.0, '820 sessions.'], [5.5, '295 days.'], [6.0, 'One summary.']];

export function squash(t, W = 1920, H = 1080) {
  const V = isV(W, H); const T = on2(t);
  let s = '';
  // camera push-in (one move)
  const cam = lerp(1, 1.12, easeInOut(clamp(t / 8)));
  const base = V ? 1260 : 1010;
  const pivot = [V ? W / 2 : (W - 150) / 2, base - (V ? 200 : 160)];
  const head = HEADLINES.filter(([at]) => t >= at).pop()[1];
  // headline slot (on 1s); the ellipsis blocks cycle on the beat
  const hs = V ? 120 : 150;
  const hx = V ? 56 : 60, hy = V ? 300 : 230;
  s += brand(V ? 56 : 64, V ? 76 : 76);
  s += text(hx, hy, head, { f: 'arch', size: hs, wdth: 112, wght: 900, ls: -0.03 });
  if (head === 'Compacting') {
    const hw = measure('Compacting', { f: 'arch', size: hs, wdth: 112, wght: 900, ls: -0.03 });
    const b = Math.floor(t / 0.5) % 4;
    [0, 1, 2].forEach((i) => { s += `<rect x="${hx + hw + 20 + i * hs * 0.3}" y="${hy - hs * 0.21}" width="${hs * 0.19}" height="${hs * 0.21}" fill="${INK}" opacity="${i < b ? 1 : i === b ? 0.45 : 0.12}"/>`; });
  }
  if (t >= 2.0 && t < 4.0) {
    const line = 'Your agents did this 260 times.';
    const n = Math.floor(clamp((t - 2.0) / 0.9) * line.length);
    s += text(hx + 4, hy + (V ? 70 : 74), line.slice(0, n) + (n < line.length ? '▮' : ''), { f: 'mono', size: V ? 30 : 32, wght: 600 });
  }
  // the year: Archivo Expanded Black, squashed around its baseline
  const ysz = V ? 470 : 690;
  const yw = measure('2026', { f: 'arch', size: ysz, wdth: 125, wght: 900, ls: -0.04 });
  const yx = V ? (W - yw) / 2 : (W - 150 - yw) / 2;
  const sq = yearSquash(t);
  const capH = ysz * 0.712; // Archivo figure height at wdth 125 / wght 900 (measured)
  const top = base - capH * sq;
  let world = '';
  world += text(yx + 12, base + 10, '2026', { f: 'arch', size: ysz, wdth: 125, wght: 900, ls: -0.04, fill: INKS.pink, sy: sq });
  world += text(yx, base, '2026', { f: 'arch', size: ysz, wdth: 125, wght: 900, ls: -0.04, fill: INK, sy: sq });
  // ── the crew, arriving one per stab ──
  const P = V
    ? { grep: 230, patch: 520, bash: 760, todo: 330 }
    : { grep: 380, patch: 800, bash: 1180, todo: 560 };
  const sc = V ? 0.62 : 0.74;
  const stompAt = { patch: 2.0, grep: 5.0, todo: 5.5, bash: 6.0 };
  const arrive = { grep: -1, patch: 1.75, bash: 3.0, todo: 3.5 };
  const turnUnison = T >= 4.0 && T < 5.0;
  const holdBreath = T >= 7.0;
  let front = '';
  for (const id of ['grep', 'patch', 'bash', 'todo']) {
    if (T < arrive[id]) continue;
    let o = { x: P[id], y: top + 4, s: sc, expr: 'neutral' };
    if (id === 'todo') {
      // TODO never climbs: it plans from the floor in the foreground, ticking a box on every stomp
      const tick = STOMPS.some(([at]) => T >= at && T < at + 0.17);
      let to = { x: P.todo, y: V ? H - 40 : H + 10, s: V ? 1.25 : 1.3, view: '3q', expr: tick ? 'squint' : 'thinking', t: Math.floor(T * 4), wobble: tick ? [0, 8, -6] : [0, 0, 0], armR: tick ? 120 : 40, armL: 20, lookY: -0.5 };
      if (T < 3.75) to = { ...to, y: to.y + lerp(400, 0, easeOut(clamp((T - 3.5) / 0.25))) };
      if (turnUnison) to = { ...to, turn: 0, expr: 'wide', lookY: 0 };
      if (holdBreath) to = { ...to, ...pose('crouch'), view: '3q', lookY: -1, expr: 'wide' };
      front += agent('todo', to);
      continue;
    }
    // arrival: drop in from above over 3 drawings, land squash 2 drawings
    const ta = T - arrive[id];
    if (arrive[id] > 0 && ta < 0.25) o = { ...o, ...pose('air'), hop: lerp(420, 0, ta / 0.25) };
    else if (arrive[id] > 0 && ta < 0.42) o = { ...o, ...pose('land') };
    // its stomp: anticipation 4 frames, stomp, recover
    const st = stompAt[id];
    if (st && T >= st - 0.17 && T < st) o = { ...o, ...pose('crouch'), hop: 60 };
    else if (st && T >= st && T < st + 0.17) o = { ...o, ...pose('stomp') };
    if (id === 'grep' && T < 2.0) o = { ...o, expr: 'thinking', t: Math.floor(T * 4), view: '3q', lean: 10 };
    if (id === 'bash' && T >= 5.5 && T < 6.0) o = { ...o, ...pose('air'), hop: 320 * Math.sin(clamp((T - 5.5) / 0.5) * Math.PI / 2) };
    if (turnUnison) o = { ...o, expr: 'wide', view: 'front', turn: 0, sy: 1, sx: 1, lean: 0 };
    if (holdBreath) o = { ...o, ...({ grep: pose('crouch', { lookY: -1, expr: 'wide', lean: 14, crestRot: -12 }), patch: pose('deflate', { expr: 'tiny', lookY: -0.8 }), bash: pose('crouch', { expr: 'determined', point: 14, lean: -6 }) }[id]) };
    // the last stomp throws everyone else into the air (a scatter, not a row)
    if (T >= 6.0 && T < 7.0 && id !== 'bash') { const q = clamp((T - 6.0) / 0.9); const hgt = { grep: 260, patch: 170 }[id]; o = { ...o, ...pose('air'), expr: 'panic', hop: hgt * Math.sin(q * Math.PI), lean: id === 'grep' ? -30 * Math.sin(q * Math.PI) : 20 * Math.sin(q * Math.PI), crestRot: 20 * Math.sin(q * Math.PI * 2) }; }
    world += agent(id, o);
  }
  s += `<g transform="translate(${pivot[0]} ${pivot[1]}) scale(${cam}) translate(${-pivot[0]} ${-pivot[1]})">${world}</g>`;
  s += `<g transform="translate(${pivot[0]} ${pivot[1]}) scale(${lerp(1, 1.18, easeInOut(clamp(t / 8)))}) translate(${-pivot[0]} ${-pivot[1]})">${front}</g>`;
  // FORK in the foreground: never stomps. Watches the year (3/4), turns to camera only for the joke.
  const fx = V ? W - 150 : W - 120, fy = V ? H + 40 : H + 40, fs = V ? 1.8 : 1.45;
  const fcam = lerp(1, 1.2, easeInOut(clamp(t / 8)));
  let fo = { x: fx, y: fy, s: fs * fcam, flip: true, view: '3q', expr: 'smug', armL: 6, armR: 6, crestRot: 0 };
  if (T < 1.0) fo.x = lerp(W + 260, fx, easeOut(T / 1.0));
  if (turnUnison) fo = { ...fo, turn: T < 4.083 ? 0.5 : 0, expr: 'wide' };
  if (T >= 6.0 && T < 6.25) fo = { ...fo, expr: 'blink' };
  if (holdBreath) fo = { ...fo, lean: -6, expr: 'wide', lookY: -0.6 };
  s += agent('fork', fo);
  s += rail(W, H, { jp: '圧縮中', idx: '01' });
  return s;
}

// ───────────────────────────── (b) THE REVEAL REACTION · 11.5–16 s ─────────────────────────────
// One big agent at 12.0: BASH's launch crosses the frame in the foreground. Camera: the number punches to 114% and pushes out to 100%.
export function reveal(t, W = 1920, H = 1080) {
  const V = isV(W, H); const T = on2(t);
  const u = t - 12.0;
  const f1 = u >= 0 && u < 1 / 24, f2 = u >= 1 / 24 && u < 2 / 24; // impact frames on 1s
  let s = '';
  if (u < 0) {
    // tease: ink ground, "Higher." huge, crew in depth
    const big = t >= 11.5 ? 'Higher.' : 'Higher.';
    s += brand(V ? 56 : 64, 76, PAPER);
    s += text(V ? 40 : 40, V ? 620 : 520, big, { f: 'arch', size: V ? 250 : 400, wdth: 125, wght: 900, ls: -0.04, fill: INKS.pink });
    const crouch = clamp((t - 11.5) / 0.25);
    const k = (id, x, y, sc, extra = {}) => agent(id, { x, y, s: sc, ...pose('crouch'), sy: lerp(1, 0.84, crouch), sx: lerp(1, 1.12, crouch), expr: 'wide', lookY: -0.6, ...extra });
    if (V) {
      s += k('fork', 760, 1300, 0.6); s += k('todo', 560, 1330, 0.55, { expr: 'thinking', t: Math.floor(t * 8) }); s += k('patch', 880, 1420, 0.62);
      s += k('grep', 330, 1380, 0.66, { view: '3q', keyline: 4 });
      s += userCursor(980, 640, 160, Math.floor(t * 2) % 2 === 0, INKS.pink);
      s += k('bash', 380, 2080, 2.1, { view: '3q', expr: 'determined' });
    } else {
      s += k('fork', 1500, 860, 0.5); s += k('todo', 1340, 880, 0.46, { expr: 'thinking', t: Math.floor(t * 8) }); s += k('patch', 1640, 900, 0.5);
      s += k('grep', 1180, 920, 0.56, { view: '3q', keyline: 4 });
      s += userCursor(1790, 520, 180, Math.floor(t * 2) % 2 === 0, INKS.pink);
      s += k('bash', 300, 1240, 1.9, { view: '3q', expr: 'determined' });
    }
    s += rail(W, H, { jp: '何時間', idx: '06', fg: PAPER });
    return { bg: INK, svg: s };
  }
  const bg = f1 ? INKS.yellow : f2 ? INK : INKS.blue;
  const sil = f1 ? INK : f2 ? INKS.yellow : null;
  // the number: punches at 114%, pushes out to 100% (the camera move)
  const k = u < 1 / 12 ? 1.14 : lerp(1.14, 1, spring(clamp((u - 1 / 12) / 0.7), 2.6, 5));
  let world = '';
  let boxes;
  if (!V) {
    const size = 760, base = 940;
    const nw = numeral('994', 0, 0, size).width;
    const x = (W - 140 - nw) / 2 + 20;
    const reg = sil ? 0 : 14 + 26 * Math.exp(-u * 6);
    if (!sil) world += numeral('994', x + reg, base + reg * 0.85, size, { fill: INKS.yellow }).svg;
    const n = numeral('994', x, base, size, { fill: sil || INKS.pink });
    world += n.svg; boxes = n.boxes;
    world += numeral('≈', 60, base - size * 0.8, 230, { fill: sil || INKS.yellow }).svg;
  } else {
    const size = 700; const rows = [['9', -20, 760], ['9', null, 1300], ['4', -20, 1840]];
    boxes = [];
    rows.forEach(([d, xx, b]) => {
      let x = xx; if (x == null) x = W - numeral(d, 0, 0, size).width + 30;
      if (!sil) world += numeral(d, x + 14, b + 12, size, { fill: INKS.yellow }).svg;
      const r = numeral(d, x, b, size, { fill: sil || INKS.pink }); world += r.svg; boxes.push(r.boxes[0]);
    });
    world += numeral('≈', 690, 560, 240, { fill: sil || INKS.yellow }).svg;
  }
  const [d1, d2, d4] = boxes; const hH = d1.bottom - d1.top;
  // crew on the digits (12% headroom kept by the size choice)
  const U = T - 12.0;
  const smear = U >= 0 && U < 0.17;
  const so = (o) => (sil ? { ...o, silhouette: sil } : o);
  world += `<clipPath id="ctr${V ? 'v' : 'h'}"><rect x="${d1.x0}" y="${d1.top}" width="${d1.x1 - d1.x0}" height="${hH * 0.47}"/></clipPath>`;
  const pIn = clamp((U - 0.08) / 0.25);
  world += `<g clip-path="url(#ctr${V ? 'v' : 'h'})">${agent('patch', so({ x: d1.cx - 8, y: d1.top + hH * 0.47 + (1 - easeOut(pIn)) * 120, s: 0.34, expr: 'wide', mouth: 'o', armL: 150, armR: 150 }))}</g>`;
  const scat = [-60, 80, -110].map((v, i) => v * (1 - spring(clamp((U - 1.5 - i * 0.5) / 0.8))));
  world += agent('todo', so({ x: d2.cx - (V ? 120 : 150), y: d2.top + 40, s: V ? 0.4 : 0.42, expr: U < 3 ? 'panic' : 'determined', wobble: scat, lean: -14, armL: 130, armR: 150, ...(smear ? { sy: 1.3, sx: 0.8 } : {}) }));
  world += agent('fork', so({ x: d4.x0 + (d4.x1 - d4.x0) * 0.66, y: d4.top + 2, s: V ? 0.42 : 0.44, expr: U > 0.5 && U < 0.67 ? 'blink' : 'smug', lean: -10, tines: U > 0.17 && U < 0.5 ? 6 : 0 }));
  const fall = clamp(U / 0.3);
  world += agent('grep', so({ x: d2.cx + (V ? 60 : 160), y: d2.bottom - 6, s: V ? 0.5 : 0.56, view: '3q', expr: U < 0.17 ? 'wide' : 'error', lean: -16 - 70 * easeOut(fall), armL: 20 + 120 * fall, armR: 40 + 100 * fall, crestRot: -20 * fall, keyline: sil ? 0 : 6 }));
  const cx = W / 2, cy = V ? H / 2 : 600;
  s += `<g transform="translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})">${world}</g>`;
  // BASH: the one big foreground character. Smear across the frame, ghosts, then lands big in the corner.
  let bo;
  if (U < 0.17) bo = { x: V ? 420 : 560, y: V ? 1500 : 980, s: V ? 2.3 : 2.1, ...pose('smear'), lean: 28, point: 30 };
  else if (U < 0.5) { const q = (U - 0.17) / 0.33; bo = { x: lerp(V ? 420 : 560, V ? 760 : 1180, q), y: lerp(V ? 1500 : 980, V ? 700 : 420, q), s: V ? 1.6 : 1.4, ...pose('air'), lean: 18, point: 16 }; }
  else if (U < 1.0) { const q = (U - 0.5) / 0.5; bo = { x: lerp(V ? 760 : 1180, V ? 300 : 260, easeOut(q)), y: lerp(V ? 700 : 420, V ? 2040 : 1210, easeOut(q)), s: lerp(V ? 1.6 : 1.4, V ? 2.1 : 1.8, q), ...pose('air'), lean: -10 }; }
  else if (U < 1.17) bo = { x: V ? 300 : 260, y: V ? 2040 : 1210, s: V ? 2.1 : 1.8, ...pose('land'), view: '3q' };
  else bo = { x: V ? 300 : 260, y: V ? 2040 : 1210, s: V ? 2.1 : 1.8, view: '3q', expr: 'triumph', armL: 165, armR: 165, hop: 14 * Math.abs(Math.sin((T - 13.17) * Math.PI / 0.5)), lookY: -0.6 };
  // ghost drawings: two decaying copies behind the smear (no speed lines)
  if (!sil && U >= 0.17 && U < 0.34) {
    s += agent('bash', { ...bo, x: bo.x - 140, y: bo.y + 170, opacity: 0.35, expr: 'tiny', ...pose('smear') });
  }
  s += agent('bash', so({ ...bo, keyline: sil ? 0 : 8 }));
  // captions: words a beat after the number
  const capOn = (at) => T >= at;
  if (!sil) s += text(W - (V ? 40 : 170), H - (V ? 60 : 30), 'hours', { f: 'arch', size: V ? 104 : 118, wdth: 125, wght: 900, fill: PAPER, anchor: 'end', op: clamp((u - 0.5) / 0.08) });
  if (!sil && capOn(14.0)) {
    const cxp = V ? 56 : 520, cyp = V ? 110 : 1004;
    s += text(cxp, cyp, 'That’s ≈ 41 days.', { f: 'arch', size: 40, wdth: 112, wght: 900, fill: PAPER });
    s += cells(cxp + 2, cyp + 20, Math.min(41, Math.max(0, Math.floor((t - 14.0) * 48))), { cols: 41, cw: V ? 8 : 9, ch: 18, gap: V ? 3.4 : 4, fill: PAPER });
  }
  if (!V) s += rail(W, H, { jp: '約九九四時間', idx: '07', fg: sil ? bg === INK ? INKS.yellow : INK : PAPER, bg });
  return { bg, svg: s };
}

// ───────────────────────────── (c) THE 03:58 NIGHT · 20–26 s ─────────────────────────────
// One light source: the clock. Two-tone cel light (lit side / night side), cast shadows toward camera,
// light pools on the floor. The crew sits around the clock like a campfire, in depth. Camera: one slow truck with parallax.
const NIGHT = '#1C1F4F';
const FLOOR = '#15173D';
function clockAt(t) {
  if (t < 20.0) return '994';
  if (t < 20.5) return '994';
  if (t < 21.0) return Math.floor(on2(t) * 12) % 2 === 0 ? '994' : '21:49'; // flickers on 2s from 994 into 21:49
  const a = 21 * 60 + 49, b = 27 * 60 + 58;
  const k = t >= 23.0 ? 1 : easeInOut(clamp((t - 21.0) / 2.0));
  const m = Math.round(lerp(a, b, k)) % 1440;
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}
function clockSvg(str, cx, base, size, fill) {
  const cell = 0.9 * size, colW = 0.3 * size;
  const chars = [...str];
  const total = chars.reduce((a, c) => a + (c === ':' ? colW : cell), 0);
  let x = cx - total / 2, s = '';
  const capH = 0.736 * size;
  for (const c of chars) {
    if (c === ':') {
      s += `<rect x="${x + colW / 2 - size * 0.05}" y="${base - capH * 0.78}" width="${size * 0.1}" height="${size * 0.155}" rx="${size * 0.014}" fill="${fill}"/><rect x="${x + colW / 2 - size * 0.05}" y="${base - capH * 0.36}" width="${size * 0.1}" height="${size * 0.155}" rx="${size * 0.014}" fill="${fill}"/>`;
      x += colW; continue;
    }
    const w = numeral(c, 0, 0, size).width;
    s += numeral(c, x + (cell - w) / 2, base, size, { fill }).svg;
    x += cell;
  }
  return s;
}
function nightOf(id, cw) {
  const c = (cw && cw.color) || CAST[id].color, sh = (cw && cw.shade) || CAST[id].shade;
  return { color: mix(c, NIGHT, 0.62), shade: mix(sh, NIGHT, 0.7), eye: mix(PAPER, NIGHT, 0.15) };
}
function litOf(id, cw) {
  const c = (cw && cw.color) || CAST[id].color, sh = (cw && cw.shade) || CAST[id].shade;
  return { color: mix(c, INKS.yellow, id === 'fork' ? 0.2 : 0.22), shade: mix(sh, INKS.yellow, 0.25), eye: (cw && cw.eye) || CAST[id].eye };
}
function shadowOf(id, o, L, color) {
  const ang = Math.atan2(o.x - L.x, Math.max(40, o.y - L.y)) * 180 / Math.PI;
  return `<g transform="translate(${o.x} ${o.y}) skewX(${ang}) scale(1 -0.42) translate(${-o.x} ${-o.y})">${agent(id, { ...o, silhouette: color, keyline: 0 })}</g>`;
}
function litAgent(id, o, L, uid, rim = 0.3) {
  const ch = CAST[id]; const sc = o.s || 1;
  const cy = o.y - ch.height * 0.5 * sc;
  const d = Math.hypot(o.x - L.x, cy - L.y);
  const r = Math.max(10, d - ch.height * sc * rim);
  return agent(id, { ...o, colorway: nightOf(id, o.colorway) }) +
    `<clipPath id="${uid}"><circle cx="${L.x}" cy="${L.y}" r="${r}"/></clipPath><g clip-path="url(#${uid})">${agent(id, { ...o, colorway: litOf(id, o.colorway) })}</g>`;
}

export function night(t, W = 1920, H = 1080, uid = 'n') {
  const V = isV(W, H); const T = on2(t);
  let s = '';
  const truck = lerp(V ? 30 : 60, V ? -30 : -60, easeInOut(clamp((t - 20) / 6)));
  const par = (f, inner) => `<g transform="translate(${truck * f} 0)">${inner}</g>`;
  const size = V ? 250 : 330;
  const clockCx = W / 2 - (V ? 0 : 40), clockBase = V ? 700 : 470;
  const L = { x: clockCx, y: clockBase - size * 0.36 };
  const slam = t >= 23.0 && t < 23.0 + 1 / 12;
  const horizon = V ? 780 : 520;
  // floor + light pools (hard-edged, two tones: the riso way to draw light)
  let back = `<rect x="-200" y="${horizon}" width="${W + 400}" height="${H - horizon + 200}" fill="${FLOOR}"/>`;
  const pool = slam ? 1.12 : 1;
  back += `<ellipse cx="${clockCx}" cy="${horizon + (V ? 220 : 200)}" rx="${(V ? 620 : 900) * pool}" ry="${(V ? 260 : 210) * pool}" fill="#22265E"/>`;
  back += `<ellipse cx="${clockCx}" cy="${horizon + (V ? 160 : 140)}" rx="${(V ? 400 : 560) * pool}" ry="${(V ? 150 : 120) * pool}" fill="#2C3175"/>`;
  back += clockSvg(clockAt(t), clockCx, clockBase, size * (slam ? 1.06 : 1), INKS.yellow);
  s += par(0.35, back);
  // the crew: positions by depth (mid layer) and one big foreground sleeper
  const awake = T >= 23.0; // eyes snap open together on the slam
  const dozing = T >= 22.0 && T < 23.0;
  const exprMid = awake ? 'wide' : dozing ? 'sleepy' : 'thinking';
  const sleepy = (o) => (awake ? { ...o, ...pose('snapAwake'), turn: o.turn } : dozing ? { ...o, ...pose('sitAsleep'), turn: o.turn } : { ...o, sit: true });
  const M = V
    ? { grep: [230, 1090, 0.92], todo: [880, 1040, 0.7], patch: [800, 1210, 0.96], fork: [470, 1420, 1.3], bash: [640, 2010, 2.3] }
    : { grep: [600, 700, 0.84], todo: [1500, 650, 0.66], patch: [1330, 730, 0.86], fork: [1060, 860, 1.12], bash: [250, 1200, 1.9] };
  const SH = '#0F1130';
  let mid = '';
  const crew = [
    ['todo', sleepy({ x: M.todo[0], y: M.todo[1], s: M.todo[2], flip: true, turn: 1, wobble: dozing ? [0, 8, 20] : [0, 0, 0], expr: exprMid, t: Math.floor(T * 8) })],
    ['patch', sleepy({ x: M.patch[0], y: M.patch[1], s: M.patch[2], flip: true, turn: 0.6, lean: dozing ? -14 : 0, expr: exprMid, t: Math.floor(T * 8) + 1 })],
    ['grep', sleepy({ x: M.grep[0], y: M.grep[1], s: M.grep[2], turn: 1, lean: 12, expr: awake ? 'wide' : dozing ? 'sleepy' : 'squint', crestRot: dozing ? 14 : 0 })],
  ];
  crew.forEach(([id, o]) => { if (!awake && !dozing) o.expr = o.expr || exprMid; });
  // FORK: awake through it all (faces the clock in 3/4); the late turn to camera at 24.667 (one in-between drawing)
  const ft = t < 24.667 ? 1 : t < 24.75 ? 0.5 : 0;
  const fork = { x: M.fork[0], y: M.fork[1], s: M.fork[2], flip: true, turn: ft, sit: true, expr: t < 23.0 ? 'neutral' : t < 24.667 ? 'wide' : t < 25.25 ? 'half' : 'suspicious', lookY: t >= 25.25 ? 0 : -0.2, armL: 10, armR: 10 };
  // shadows first (all on the floor), then bodies back-to-front
  crew.forEach(([id, o]) => { mid += shadowOf(id, o, L, SH); });
  mid += shadowOf('fork', fork, L, SH);
  crew.forEach(([id, o], i) => { mid += litAgent(id, o, L, `${uid}-c${i}`); });
  mid += litAgent('fork', fork, L, `${uid}-f`, 0.18);
  s += par(1, mid);
  // the big foreground sleeper: BASH, cropped, rim-lit from behind
  const bo = { x: M.bash[0], y: M.bash[1], s: M.bash[2], ...(awake ? pose('snapAwake') : pose('sitAsleep')), turn: 0.4, lean: awake ? 0 : 16 };
  s += par(1.8, shadowOf('bash', bo, L, SH) + litAgent('bash', bo, L, `${uid}-b`, 0.16));
  // type: words only; the clock is the star
  const words = t < 20.0 ? '' : t < 21.0 ? 'Your longest night.' : '';
  if (words) s += text(V ? 56 : 64, V ? 230 : 160, words, { f: 'arch', size: V ? 64 : 72, wdth: 112, wght: 900, fill: PAPER });
  if (t >= 21.0) s += text(V ? 56 : 64, V ? 160 : 120, '21:49 →', { f: 'dela', size: V ? 52 : 60, fill: PAPER, op: 0.85 });
  // (no '23:39 peak' here: that is the year-wide prompt peak, not this night's — V2-BRIEF §12)
  if (t >= 23.5) {
    const line = 'We need to talk about 03:58.';
    s += V ? text(56, H - 380, 'We need to talk', { f: 'arch', size: 72, wdth: 100, wght: 900, fill: PAPER }) + text(56, H - 300, 'about 03:58.', { f: 'arch', size: 72, wdth: 100, wght: 900, fill: PAPER })
      : text(W - 170, H - 60, line, { f: 'arch', size: 60, wdth: 100, wght: 900, fill: PAPER, anchor: 'end' });
  }
  if (!V) s += rail(W, H, { jp: t >= 23.5 ? '話がある' : '深夜', idx: '12', fg: INKS.yellow });
  return { bg: NIGHT, svg: s };
}

export const SCENES = {
  squash: { from: 0, to: 8, render: (t, W, H) => ({ bg: PAPER, svg: squash(t, W, H) }) },
  reveal: { from: 11.5, to: 16, render: reveal },
  night: { from: 20, to: 26, render: night },
};
export function sceneSvg(name, t, W = 1920, H = 1080, uid) {
  const r = SCENES[name].render(t, W, H, uid);
  return doc(W, H, r.bg, r.svg, name === 'night' ? 0.35 : 0.42);
}
