// Pass 3 drawings at close-up scale: "Our turn." group close-up, BASH "So close.", impact silhouettes,
// squash depth (climb / push / low angle / the cube), night drawings, and a close-up rig sheet.
import { agent, pose, POSES, IMPACT, FORK_TURN, CAST, COLORWAYS, userCursor, svgDoc } from './cast.js';
import { text, vtext, defs, grain, rail, brand, cells, numeral, measure, INK, PAPER, INKS } from './kit.js';
import { yearCube } from './objects.js';

export const PASS3 = {};
const NOCT = COLORWAYS.Nocturnal.fork;
const frame = (W, H, bg, inner, g = 0.38) => svgDoc(W, H, `<rect width="${W}" height="${H}" fill="${bg}"/>` + inner + grain(W, H, g) + defs());
const label = (x, y, str, fill = INK) => text(x, y, str, { f: 'mono', size: 18, wght: 700, fill });

// ── 1a. "Our turn." (4.0): the crew turns to camera together, at close-up scale (>= 45% of frame height) ──
function ourTurn(blink) {
  const W = 1920, H = 1080;
  let s = '';
  // the type floods the frame, ~90% width, pink
  const tw = measure('Our turn.', { f: 'arch', size: 100, wdth: 125, wght: 900, ls: -0.04 });
  const size = (W * 0.9) / tw * 100;
  s += text(W * 0.05, H * 0.52, 'Our turn.', { f: 'arch', size, wdth: 125, wght: 900, ls: -0.04, fill: INKS.pink });
  const e = blink === 1 ? 'blinkHalf' : blink === 2 ? 'blink' : 'wide';
  // back row (faces at ~50% height), then the front row cropped by the frame bottom
  s += agent('grep', { x: 330, y: H + 40, s: 2.05, cu: true, expr: e, lean: 4, crestRot: -6 });
  s += agent('fork', { x: 980, y: H + 30, s: 2.1, cu: true, expr: e });
  s += agent('todo', { x: 1600, y: H + 50, s: 2.0, cu: true, expr: e, wobble: [0, 4, -3] });
  s += agent('patch', { x: 660, y: H + 160, s: 2.7, cu: true, expr: e, keyline: 0 });
  s += agent('bash', { x: 1300, y: H + 170, s: 2.6, cu: true, expr: e });
  s += brand(64, 76);
  s += rail(W, H, { jp: '出番', idx: '03' });
  return frame(W, H, PAPER, s, 0.32);
}
PASS3['cu-our-turn'] = { w: 1920, h: 1080, file: 'cu-our-turn-4.0', render: () => ourTurn(0) };
PASS3['cu-our-turn-blink'] = { w: 1920, h: 1080, file: 'cu-our-turn-4.5-blink', render: () => ourTurn(2) };

// ── 1b. "So close." (17.0): push in on BASH's face, deflated and slightly crushed ──
function soClose(drawing) {
  const W = 1920, H = 1080;
  let s = '';
  // the pink 9's bowl edge behind, as context (the number stays in the world)
  s += numeral('9', -380, 1500, 2100, { fill: INKS.pink }).svg;
  const o = [{}, pose('soClose'), pose('soClose2')][drawing];
  s += agent('bash', { x: 1060, y: H + 150, s: 4.1, cu: true, expr: 'neutral', ...o });
  s += `<rect x="64" y="${H - 220}" width="560" height="130" fill="${INK}"/>`;
  s += text(96, H - 128, 'So close.', { f: 'arch', size: 92, wdth: 112, wght: 900, fill: PAPER });
  s += rail(W, H, { jp: '惜しい', idx: '09', fg: PAPER, bg: INKS.blue });
  return frame(W, H, INKS.blue, s, 0.4);
}
PASS3['cu-so-close'] = { w: 1920, h: 1080, file: 'cu-so-close-17.0', render: () => soClose(2) };
PASS3['cu-so-close-seq'] = { w: 1920, h: 1080, file: 'cu-so-close-3-drawings', render() {
  const W = 1920, H = 1080; let s = '';
  s += text(56, 84, 'BASH · “So close.” · 3 drawings on 2s', { f: 'arch', size: 54, wdth: 112, wght: 900, fill: PAPER });
  ['idle (16.917)', 'soClose (17.0)', 'soClose2 (17.083 → hold)'].forEach((l, i) => {
    const x = 56 + i * 610;
    s += `<clipPath id="sc${i}"><rect x="${x}" y="130" width="590" height="860"/></clipPath><g clip-path="url(#sc${i})"><rect x="${x}" y="130" width="590" height="860" fill="${INKS.blue}"/>`;
    s += agent('bash', { x: x + 330, y: 1100, s: 3.3, cu: true, expr: 'neutral', ...[{}, pose('soClose'), pose('soClose2')][i] }) + '</g>';
    s += label(x, 1030, l, PAPER);
  });
  return frame(W, H, INK, s, 0.3);
}};

// ── 2. Impact silhouettes for 12.0: designed shapes, one frame mostly dark ink ──
function impact(variant) {
  const W = 1920, H = 1080;
  const bg = variant === 'a' ? INKS.yellow : INK;
  const fg = variant === 'a' ? INK : INKS.yellow;
  let s = '';
  // 994 at 116%, bleeding off both edges, ≈ attached in the same ink
  const size = 600; const nw = numeral('≈994', 0, 0, size).width; // ≈ 116% of the 100% fit
  const x = (W - nw) / 2, base = 880;
  const n = numeral('≈994', x, base, size, { fill: fg });
  s += n.svg;
  const [, d1, d2, d4] = n.boxes; const hH = d1.bottom - d1.top;
  // PATCH springs up inside the 9's counter (cut out of the numeral: draw in ground colour + silhouette)
  s += `<clipPath id="ih${variant}"><rect x="${d1.x0}" y="${d1.top}" width="${d1.x1 - d1.x0}" height="${hH * 0.47}"/></clipPath>`;
  s += `<g clip-path="url(#ih${variant})">${agent('patch', { x: d1.cx - 6, y: d1.top + hH * 0.47, s: 0.4, ...IMPACT.patch, silhouette: fg })}</g>`;
  // GREP thrown backward off the second 9 (its antenna whips: the signature reads as a shape)
  s += agent('grep', { x: d2.cx + 30, y: d2.top + 6, s: 0.95, ...IMPACT.grep, silhouette: fg });
  // FORK: the one who doesn't react; a small, still silhouette on the 4
  s += agent('fork', { x: d4.x0 + (d4.x1 - d4.x0) * 0.62, y: d4.top + 2, s: 0.5, silhouette: fg });
  return frame(W, H, bg, s, 0.3);
}
PASS3['impact-a'] = { w: 1920, h: 1080, file: 'impact-12.000-ink-on-yellow', render: () => impact('a') };
PASS3['impact-b'] = { w: 1920, h: 1080, file: 'impact-12.042-yellow-on-ink', render: () => impact('b') };
PASS3['impact-silhouettes'] = { w: 1920, h: 1080, file: 'impact-silhouettes', render() {
  const W = 1920, H = 1080; let s = '';
  s += text(56, 84, 'IMPACT SILHOUETTES · IMPACT[id]', { f: 'arch', size: 54, wdth: 112, wght: 900 });
  s += label(58, 122, 'each reads as a shape: the signature feature (antenna, plaster, tines, slabs, curl, the chevron) is thrown clear of the body');
  ['grep', 'patch', 'bash', 'fork', 'todo', 'curl'].forEach((id, i) => {
    const x = 300 + i * 290, y = 640;
    s += agent(id, { x, y, s: 1.05, ...IMPACT[id], silhouette: INK });
    s += label(x - 30, 700, id.toUpperCase());
  });
  // BASH before / after: the old smear vs the designed launch
  s += label(58, 790, 'BASH smear, pass 2 (read as a blob)  →  launch, pass 3 (tapered, notch kept, point leads)');
  s += agent('bash', { x: 260, y: 1050, s: 1.0, ...POSES.smear, lean: 28, point: 30, silhouette: INK, expr: 'tiny' });
  s += agent('bash', { x: 900, y: 1040, s: 1.0, ...POSES.launch, silhouette: INK });
  s += agent('bash', { x: 1500, y: 1040, s: 1.0, ...POSES.launch, expr: 'tiny' });
  return frame(W, H, INKS.yellow, s, 0.25);
}};

// ── 3. Squash depth: climbing the digits, pushing from inside, a low angle, and the cube ──
function yearText(x, base, size, sq, fill = INK) {
  return text(x + 12, base + 10, '2026', { f: 'arch', size, wdth: 125, wght: 900, ls: -0.04, fill: INKS.pink, sy: sq }) +
    text(x, base, '2026', { f: 'arch', size, wdth: 125, wght: 900, ls: -0.04, fill, sy: sq });
}
PASS3['squash-climb'] = { w: 1920, h: 1080, file: 'squash-depth-climb', render() {
  const W = 1920, H = 1080; let s = brand(64, 76);
  const size = 520, sq = 0.7, base = 1000;
  const yw = measure('2026', { f: 'arch', size, wdth: 125, wght: 900, ls: -0.04 });
  const x = (W - 150 - yw) / 2 + 60; const top = base - size * 0.712 * sq;
  s += yearText(x, base, size, sq);
  s += text(60, 230, '820 sessions.', { f: 'arch', size: 150, wdth: 112, wght: 900, ls: -0.03 });
  // stomp from the top, climb the outer sides, push from inside the 0's counter
  s += agent('bash', { x: x + yw * 0.62, y: top + 2, s: 0.8, ...POSES.stomp });
  s += agent('grep', { x: x - 30, y: top + 230, s: 0.72, ...POSES.climbL, cu: true }); // up the left side of the 2
  s += agent('todo', { x: x + yw + 40, y: top + 250, s: 0.66, ...POSES.climbR, cu: true }); // up the right side of the 6
  s += agent('patch', { x: x + yw * 0.37, y: base - 46, s: 0.5, ...POSES.pushUp }); // inside the 0, pushing up
  s += rail(W, H, { jp: '圧縮中', idx: '01' });
  return frame(W, H, PAPER, s);
}};
PASS3['squash-low'] = { w: 1920, h: 1080, file: 'squash-depth-low-angle', render() {
  const W = 1920, H = 1080; let s = '';
  // low angle: the year towers from a low horizon; the crew on top is far and small, two faces huge in the foreground
  const size = 560, sq = 1.45, base = 820;
  const yw = measure('2026', { f: 'arch', size, wdth: 125, wght: 900, ls: -0.04 });
  const x = (W - 150 - yw) / 2; const top = base - size * 0.712 * sq;
  s += `<rect x="0" y="${base}" width="${W}" height="${H - base}" fill="#E4DED2"/>`;
  s += yearText(x, base, size, sq);
  s += agent('patch', { x: x + yw * 0.38, y: top + 2, s: 0.34, ...POSES.stomp });
  s += agent('bash', { x: x + yw * 0.64, y: top - 110, s: 0.34, ...POSES.air });
  s += agent('grep', { x: 330, y: H + 260, s: 2.6, cu: true, view: '3q', expr: 'wide', lookY: -1, crestRot: -10 });
  s += agent('todo', { x: 1500, y: H + 200, s: 2.2, cu: true, flip: true, view: '3q', expr: 'wide', lookY: -1 });
  s += rail(W, H, { jp: '圧縮中', idx: '02' });
  return frame(W, H, PAPER, s);
}};
PASS3['squash-cube'] = { w: 1920, h: 1080, file: 'squash-depth-cube-7.267', render() {
  const W = 1920, H = 1080; let s = brand(64, 76);
  s += text(60, 230, 'One summary.', { f: 'arch', size: 150, wdth: 112, wght: 900, ls: -0.03 });
  s += `<rect x="0" y="900" width="${W}" height="180" fill="#E4DED2"/>`;
  const size = 440; const cx = 900, cy = 900 - size / 2;
  s += yearCube(cx, cy, size, { id: 'cA' });
  // the crew, done: one sits on top, one leans on it, one dusts its mitts; FORK supervises
  s += agent('patch', { x: cx - 120, y: cy - size / 2 - 2, s: 0.62, ...POSES.sitAwake, expr: 'content', cu: true });
  s += agent('bash', { x: cx + 110, y: cy - size / 2 - 2, s: 0.6, expr: 'triumph', armL: 165, armR: 165, cu: true });
  s += agent('grep', { x: cx - size / 2 - 70, y: 905, s: 0.86, view: '3q', lean: 22, armR: 70, expr: 'content', cu: true });
  s += agent('todo', { x: cx + size / 2 + 150, y: 905, s: 0.84, flip: true, view: '3q', expr: 'squint', armR: 120, wobble: [0, 4, 0], cu: true });
  s += agent('fork', { x: W - 120, y: H + 40, s: 1.45, flip: true, view: '3q', expr: 'smug' });
  s += rail(W, H, { jp: '一つに', idx: '04' });
  return frame(W, H, PAPER, s);
}};
PASS3['cube-states'] = { w: 1920, h: 1080, file: 'cube-states', render() {
  const W = 1920, H = 1080; let s = '';
  s += text(56, 84, 'yearCube(cx, cy, size, { k, plate })', { f: 'arch', size: 54, wdth: 112, wght: 900, fill: PAPER });
  s += label(58, 122, 'the compacted year: crushed 2026 strata on the face · grows 7.267 → 7.800 · the camera enters the face at 8.0', PAPER);
  [[0.3, 260], [0.65, 330], [1, 420]].forEach(([k, sz], i) => {
    const cx = 300 + i * 560; s += yearCube(cx, 640, sz, { id: `cs${i}`, k });
    s += label(cx - sz / 2, 640 + sz / 2 + 50, `k ${k}`, PAPER);
  });
  return frame(W, H, '#2A2A33', s, 0.25);
}};
PASS3['cube-fill'] = { w: 1920, h: 1080, file: 'cube-7.800-fills-frame', render() {
  const W = 1920, H = 1080;
  return frame(W, H, PAPER, yearCube(W / 2 - 40, H / 2 + 40, 1240, { id: 'cf', plate: 18 }), 0.3);
}};

// ── 4. Night drawings: seated silhouettes, dozing, snap-awake, FORK's turn ──
PASS3['night-drawings'] = { w: 1920, h: 1080, file: 'night-drawings', render() {
  const W = 1920, H = 1080; let s = '';
  s += text(56, 76, 'NIGHT DRAWINGS', { f: 'arch', size: 54, wdth: 112, wght: 900, fill: PAPER });
  s += label(58, 112, 'seated (front / 3q) · doze 1–2–3 · snap · FORK turn to camera (eyes lead)', PAPER);
  // row 1: true seated silhouettes
  ['grep', 'patch', 'bash', 'fork', 'todo', 'curl'].forEach((id, i) => {
    const x = 110 + i * 150;
    s += agent(id, { x, y: 380, s: 0.6, ...POSES.sitAwake, cu: true });
    s += agent(id, { x: x + 10, y: 470, s: 0.32, ...POSES.sitAwake, silhouette: INKS.yellow });
  });
  // row 1 right: dozing sequence (GREP) + snap
  ['sitAwake', 'doze1', 'doze2', 'doze3', 'snap'].forEach((n, i) => {
    const x = 1060 + i * 170;
    s += agent('grep', { x, y: 400, s: 0.68, ...POSES[n], view: '3q', cu: true, turn: 1 });
    s += label(x - 40, 440, n, PAPER);
  });
  // row 2: the big snap (close-up grade) + FORK turn in the Nocturnal colourway (eyes-only camouflage on midnight)
  s += `<rect x="40" y="520" width="700" height="520" fill="#2C3175"/>`;
  s += agent('patch', { x: 390, y: 1080, s: 2.4, ...POSES.snap, cu: true });
  s += label(56, 1020, 'snap (23.0) · eyes 44 tall · sy 1.12 · mitts out', PAPER);
  s += `<rect x="780" y="520" width="1100" height="520" fill="#2C3175"/>`;
  FORK_TURN.forEach((f, i) => {
    const x = 900 + i * 260;
    s += agent('fork', { x, y: 990, s: 1.25, cu: true, ...POSES.sitAwake, ...f, flip: true });
    s += label(x - 60, 1030, `turn ${f.turn}${i === 3 ? ' · the look' : ''}`, PAPER);
  });
  s += label(800, 550, 'FORK, black colourway on the light pool (in the dark it is eyes only)', PAPER);
  return frame(W, H, INKS.midnight, s, 0.3);
}};

// ── 5. Rig sheet at close-up scale ──
PASS3['rig-closeup'] = { w: 1920, h: 1080, file: 'rig-closeup', render() {
  const W = 1920, H = 1080; let s = '';
  s += text(56, 76, 'RIG · CLOSE-UP SCALE (cu: true)', { f: 'arch', size: 54, wdth: 112, wght: 900 });
  s += label(58, 112, 'cel side-shade · toy tampo · blink in 2 drawings · crushed · snap · launch · climb · pushUp · hang — figures at 45–60% of frame height');
  const cells2 = [
    ['patch', { expr: 'wide' }, 'wide'], ['patch', { expr: 'blinkHalf' }, 'blinkHalf'], ['patch', { expr: 'blink' }, 'blinkShut'],
    ['bash', pose('soClose2'), 'soClose2 · crushed'], ['todo', pose('snap', { sit: false }), 'snap'],
  ];
  cells2.forEach(([id, o, l], i) => {
    const x = 200 + i * 380;
    s += agent(id, { x, y: 720, s: 2.0, cu: true, ...o });
    s += label(x - 90, 760, l);
  });
  const row2 = [['bash', pose('launch'), 'launch'], ['grep', pose('climbL'), 'climbL'], ['patch', pose('pushUp'), 'pushUp'], ['curl', pose('hang'), 'hang'], ['fork', pose('sitAwake'), 'sit (soles forward)']];
  row2.forEach(([id, o, l], i) => {
    const x = 220 + i * 380;
    s += agent(id, { x, y: 1010, s: 0.9, cu: true, ...o });
    s += label(x - 70, 1050, l);
  });
  return frame(W, H, PAPER, s, 0.22);
}};
