// Pass 4: night relight (one warm key light, full colour + flat navy shadow), high-camera seated set,
// switching off one by one, FORK in the dark, PATCH trapped in the 9, "Our turn." in depth, perching on grid rows.
import { agent, pose, POSES, SWITCH_OFF, FORK_DARK, FORK_TURN, CAST, COLORWAYS, NIGHT_SHADOW, userCursor, svgDoc } from './cast.js';
import { text, vtext, defs, grain, rail, brand, cells, numeral, measure, INK, PAPER, INKS } from './kit.js';

export const PASS4 = {};
const MID = '#1C1F4F', FLOOR = '#181B45', CONTACT = '#11133A';
const frame = (W, H, bg, inner, g = 0.32) => svgDoc(W, H, `<rect width="${W}" height="${H}" fill="${bg}"/>` + inner + grain(W, H, g) + defs());
const label = (x, y, str, fill = PAPER, size = 17) => text(x, y, str, { f: 'mono', size, wght: 700, fill });
const deg = (from, to) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;

// the clock as the only light (tabular digits; colon = two cursor blocks)
function clock(str, cx, base, size, fill = INKS.yellow) {
  const cell = 0.9 * size, colW = 0.3 * size, capH = 0.736 * size;
  const total = [...str].reduce((a, c) => a + (c === ':' ? colW : cell), 0);
  let x = cx - total / 2, s = '';
  for (const c of str) {
    if (c === ':') { s += `<rect x="${x + colW / 2 - size * 0.05}" y="${base - capH * 0.78}" width="${size * 0.1}" height="${size * 0.155}" fill="${fill}"/><rect x="${x + colW / 2 - size * 0.05}" y="${base - capH * 0.36}" width="${size * 0.1}" height="${size * 0.155}" fill="${fill}"/>`; x += colW; continue; }
    const w = numeral(c, 0, 0, size).width; s += numeral(c, x + (cell - w) / 2, base, size, { fill }).svg; x += cell;
  }
  return s;
}

// ── 1+2. The relit night, high camera: the crew around the clock in an arc, seen from ~30° above ──
// hour = 0 (21:49, all awake) .. 4 (03:58, only FORK's eyes). lightsOut = the lamp cut at 24.0.
function nightScene(W, H, hour, opts = {}) {
  const V = H > W;
  const clockStr = ['21:49', '23:12', '00:41', '02:20', '03:58'][Math.min(4, hour)];
  const size = V ? 230 : 300;
  const C = { x: W / 2 - (V ? 0 : 70), y: V ? 560 : 250 };
  const lightOn = !opts.lightsOut;
  let s = '';
  // floor plane, seen from above: a big flat stage, one warm pool around the clock (two flat tones, hard edges)
  const horizon = V ? 470 : 180;
  s += `<rect x="0" y="${horizon}" width="${W}" height="${H - horizon}" fill="${FLOOR}"/>`;
  if (lightOn) s += `<ellipse cx="${C.x}" cy="${C.y + (V ? 520 : 500)}" rx="${V ? 560 : 900}" ry="${V ? 420 : 340}" fill="#262A62"/>`;
  s += clock(clockStr, C.x, C.y + size * 0.36, size, lightOn || hour >= 4 ? INKS.yellow : INKS.yellow);
  const L = { x: C.x, y: C.y };
  // seats in an arc around the clock (depth by y and scale: further = higher on screen, smaller)
  const seats = V
    ? { grep: [220, 1000, 1.25], patch: [860, 980, 1.25], todo: [270, 1520, 1.7], curl: null, bash: [800, 1600, 1.8], fork: [540, 1250, 1.45] }
    : { grep: [470, 640, 1.15], patch: [1390, 630, 1.15], todo: [300, 1010, 1.6], bash: [1560, 1030, 1.65], fork: [950, 830, 1.4] };
  // who is asleep at each hour: one switches off per hour (TODO, PATCH, GREP, BASH); FORK never does
  const order = ['todo', 'patch', 'grep', 'bash'];
  const drawingFor = (id) => {
    const idx = order.indexOf(id);
    if (idx < 0) return null;
    const into = hour - idx; // 0 = awake, 1..3 = switching off, >=3 off
    return SWITCH_OFF[id][Math.max(0, Math.min(3, into <= 0 ? 0 : into === 1 ? 2 : 3))];
  };
  const items = Object.entries(seats).filter(([, v]) => v).sort((a, b) => a[1][1] - b[1][1]); // back to front
  for (const [id, [x, y, sc]] of items) {
    const ang = deg({ x, y: y - CAST[id].height * sc * 0.5 }, L);
    if (id === 'fork') {
      const d = opts.lightsOut ? (opts.forkTurn != null ? { ...FORK_TURN[opts.forkTurn], sit: true, eyesOnly: true, eyeColor: INKS.yellow } : FORK_DARK[2]) : hour >= 4 ? FORK_DARK[1] : FORK_DARK[0];
      // FORK keeps its black: lit side = ink, shadow side = a deeper near-black, eyes yellow
      const base = { x, y, s: sc, cam: 'high', contact: lightOn ? CONTACT : null, colorway: d.eyesOnly ? COLORWAYS.Nocturnal.fork : { color: INK, shade: '#2C2C36', eye: INKS.yellow }, flip: true, turn: d.eyesOnly ? (d.turn ?? 1) : 0.5, acc: d.eyesOnly ? [] : ['baton'], armR: d.eyesOnly ? 10 : 130, armL: 30 };
      s += agent('fork', { ...base, ...d, lit: { angle: ang, k: d.litK ?? 0.8, shadow: '#0A0A12' } });
      continue;
    }
    const d = drawingFor(id) || SWITCH_OFF[id][0];
    if (opts.lightsOut) { s += agent(id, { x, y, s: sc, ...d, cam: 'high', silhouette: '#15183F' }); continue; }
    const k = hour >= 4 && id !== 'fork' ? 0 : d.litK;
    s += agent(id, { x, y, s: sc, cam: 'high', contact: CONTACT, ...d, t: hour * 3, lit: { angle: ang, k }, eyeColor: k === 0 ? '#3A3F80' : undefined });
  }
  return s;
}
PASS4['night-relit-0'] = { w: 1920, h: 1080, file: 'night-relit-21.49-all-awake', render: () => frame(1920, 1080, MID, nightScene(1920, 1080, 0) + text(64, 92, 'Your longest night.', { f: 'arch', size: 56, wdth: 112, wght: 900, fill: PAPER })) };
PASS4['night-relit-2'] = { w: 1920, h: 1080, file: 'night-relit-00.41-two-off', render: () => frame(1920, 1080, MID, nightScene(1920, 1080, 2)) };
PASS4['night-relit-4'] = { w: 1920, h: 1080, file: 'night-relit-03.58-only-fork', render: () => frame(1920, 1080, MID, nightScene(1920, 1080, 4) + vtext(1800, 200, '話がある', { size: 120, fill: INKS.yellow })) };
PASS4['night-lights-out'] = { w: 1920, h: 1080, file: 'night-24.0-lights-out', render: () => frame(1920, 1080, '#101231', nightScene(1920, 1080, 4, { lightsOut: true, forkTurn: 0 })) };
PASS4['night-fork-turn-dark'] = { w: 1920, h: 1080, file: 'night-24.5-fork-turns-in-the-dark', render: () => frame(1920, 1080, '#101231', nightScene(1920, 1080, 4, { lightsOut: true, forkTurn: 3 })) };
PASS4['night-final'] = { w: 1920, h: 1080, file: 'night-26.0-final-frame', render() {
  const W = 1920, H = 1080; let s = '';
  s += agent('fork', { x: 1380, y: 760, s: 1.6, ...FORK_TURN[3], sit: true, eyesOnly: true, eyeColor: INKS.yellow });
  s += text(160, 600, 'We need to talk about 03:58.', { f: 'arch', size: 76, wdth: 100, wght: 900, fill: PAPER });
  s += userCursor(120, 600, 70, true, INKS.pink);
  s += text(160, 980, 'coauthored · npx coauthored', { f: 'mono', size: 22, wght: 600, fill: PAPER, op: 0.6 });
  return frame(W, H, '#0E0F24', s, 0.25);
}};
PASS4['night-relit-v'] = { w: 1080, h: 1920, file: 'night-relit-9x16-00.41', render: () => frame(1080, 1920, MID, nightScene(1080, 1920, 2)) };

// ── 3. Switching off, one by one (sheet) + FORK in the dark ──
PASS4['switch-off'] = { w: 1920, h: 1080, file: 'switch-off-sheet', render() {
  const W = 1920, H = 1080; let s = '';
  s += text(56, 70, 'SWITCHING OFF · SWITCH_OFF[id] · lit k .8 → .6 → .32 → 0', { f: 'arch', size: 40, wdth: 112, wght: 900, fill: PAPER });
  s += label(58, 102, 'eyes → lines, the body settles, each one’s signature droops; light from the upper right; FORK: lit → glance → eyes only (yellow) → blink');
  const L = { x: 1900, y: 0 };
  ['todo', 'patch', 'grep', 'bash', 'curl'].forEach((id, r) => {
    SWITCH_OFF[id].forEach((d, c) => {
      const x = 130 + c * 210, y = 250 + r * 168, sc = 0.56;
      s += agent(id, { x, y, s: sc, cam: 'high', contact: CONTACT, ...d, t: c, lit: { angle: deg({ x, y: y - 70 }, L), k: d.litK }, eyeColor: d.litK === 0 ? '#3A3F80' : undefined });
    });
    s += label(30, 250 + r * 168 - 40, CAST[id].name, PAPER, 15);
  });
  // FORK in the dark + its turn in the dark
  s += `<rect x="960" y="140" width="920" height="880" fill="#101231"/>`;
  FORK_DARK.forEach((d, c) => {
    const x = 1060 + c * 220, y = 470;
    s += agent('fork', { x, y, s: 0.9, flip: true, turn: 0.5, colorway: COLORWAYS.Nocturnal.fork, cam: 'high', ...d, lit: { angle: -40, k: d.litK ?? 0 } });
    s += label(x - 60, y + 50, ['lit', 'glance', 'eyes only', 'blink'][c]);
  });
  FORK_TURN.forEach((d, c) => {
    const x = 1060 + c * 220, y = 880;
    s += agent('fork', { x, y, s: 0.9, flip: true, ...d, sit: true, eyesOnly: true, eyeColor: INKS.yellow });
    s += label(x - 60, y + 50, `turn ${d.turn}`);
  });
  s += label(980, 650, 'the turn to camera, in the dark: only the eyes move (they lead the head)');
  return frame(W, H, MID, s, 0.25);
}};

// ── high-camera seated set ──
PASS4['seated-high'] = { w: 1920, h: 1080, file: 'seated-high-camera-set', render() {
  const W = 1920, H = 1080; let s = '';
  s += text(56, 70, 'SEATED · HIGH CAMERA (cam: \'high\') · feet read as boots, FORK upright', { f: 'arch', size: 40, wdth: 112, wght: 900, fill: PAPER });
  s += label(58, 102, 'top: front · bottom: 3/4 · lit from the upper left, flat navy shadow side, contact shadow (no mirrored cast shadows)');
  const L = { x: 0, y: 0 };
  ['grep', 'patch', 'bash', 'fork', 'todo', 'curl'].forEach((id, i) => {
    const x = 170 + i * 300;
    const cw = id === 'fork' ? COLORWAYS.Nocturnal.fork : undefined;
    s += agent(id, { x, y: 520, s: 0.9, sit: true, cam: 'high', contact: CONTACT, colorway: cw, expr: 'neutral', lit: { angle: deg({ x, y: 400 }, L), k: 0.78 } });
    s += agent(id, { x, y: 930, s: 0.9, sit: true, cam: 'high', contact: CONTACT, colorway: cw, turn: 1, expr: 'neutral', lit: { angle: deg({ x, y: 820 }, L), k: 0.78 } });
    s += label(x - 30, 1000, CAST[id].name);
  });
  return frame(W, H, FLOOR, s, 0.25);
}};

// ── 4. PATCH trapped inside the 9's counter, close-up ──
// Dela 9 counter (measured from the outline, font units): x 281..562, y 386..548 → centre (421.5, 467), rx 140.5, ry 81
const NINE = { cx: 421.5, cy: 467, rx: 140.5, ry: 81 };
function patchIn9(drawing) {
  const W = 1920, H = 1080; let s = '';
  const size = 2600, k = size / 1000;
  const gx = W / 2 - NINE.cx * k, base = H / 2 + NINE.cy * k; // counter centred in frame
  s += numeral('9', gx + 26, base + 22, size, { fill: INKS.yellow }).svg;
  s += numeral('9', gx, base, size, { fill: INKS.pink }).svg;
  const cx = W / 2, cy = H / 2, rx = NINE.rx * k, ry = NINE.ry * k;
  // PATCH fills the counter: squashed against the walls, mitts pressed outward, indignant (not distressed)
  const o = [
    { sx: 1.12, sy: 0.86, armL: 84, armR: 84, expr: 'indignant', crestRot: -22, lean: 0 },
    { sx: 1.18, sy: 0.8, armL: 90, armR: 78, expr: 'indignant', crestRot: -30, lean: -5, look: 0.4 },
    { sx: 1.08, sy: 0.9, armL: 80, armR: 88, expr: 'determined', mouth: 'pout', crestRot: -16, lean: 4, look: -0.5, lookY: -0.3 },
  ][drawing];
  s += `<clipPath id="nine-ctr-${drawing}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath>`;
  s += `<g clip-path="url(#nine-ctr-${drawing})"><rect x="${cx - rx}" y="${cy - ry}" width="${rx * 2}" height="${ry * 2}" fill="${INKS.blue}"/>${agent('patch', { x: cx + 6, y: cy + ry + 6, s: 2.55, cu: true, ...o })}</g>`;
  return frame(W, H, INKS.blue, s, 0.35);
}
PASS4['patch-in-9-a'] = { w: 1920, h: 1080, file: 'patch-trapped-in-9-a', render: () => patchIn9(0) };
PASS4['patch-in-9-b'] = { w: 1920, h: 1080, file: 'patch-trapped-in-9-b-push', render: () => patchIn9(1) };
PASS4['patch-in-9-c'] = { w: 1920, h: 1080, file: 'patch-trapped-in-9-c-glare', render: () => patchIn9(2) };

// ── 5. "Our turn." with depth and scale contrast ──
function ourTurnDepth(blink) {
  const W = 1920, H = 1080; let s = '';
  const tw = measure('Our turn.', { f: 'arch', size: 100, wdth: 125, wght: 900, ls: -0.04 });
  s += text(W * 0.05, 330, 'Our turn.', { f: 'arch', size: (W * 0.9) / tw * 100, wdth: 125, wght: 900, ls: -0.04, fill: INK });
  const e = blink ? 'blink' : 'wide';
  // stepping back in space: smaller and higher = further away; one huge face in the foreground
  s += agent('patch', { x: 1700, y: 600, s: 0.5, expr: e, keyline: 5, contact: '#E0379C' });
  s += agent('bash', { x: 1440, y: 700, s: 0.78, expr: e, contact: '#E0379C', keyline: 5 });
  s += agent('todo', { x: 1130, y: 830, s: 1.15, expr: e, contact: '#E0379C', cu: true });
  s += agent('fork', { x: 840, y: 1010, s: 1.7, expr: e, contact: '#E0379C', cu: true });
  s += agent('grep', { x: 250, y: H + 520, s: 4.4, expr: e, cu: true, crestRot: -4 });
  return frame(W, H, INKS.pink, s, 0.3);
}
PASS4['our-turn-depth'] = { w: 1920, h: 1080, file: 'our-turn-depth-4.0', render: () => ourTurnDepth(false) };
PASS4['our-turn-depth-blink'] = { w: 1920, h: 1080, file: 'our-turn-depth-4.5-blink', render: () => ourTurnDepth(true) };

// ── 6. The quiz: the crew perched on grid rows (cells as seats) ──
PASS4['quiz-perch'] = { w: 1920, h: 1080, file: 'quiz-crew-perched-on-rows', render() {
  const W = 1920, H = 1080; let s = '';
  const cols = 50, rows = 20, cw = 34, ch = 34, gap = 4, x0 = 64, y0 = 260;
  const lit = 200; // "200 h?" lights 200 cells
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, on = (rows - 1 - r) * cols + c < lit;
    s += `<rect x="${x0 + c * (cw + gap)}" y="${y0 + r * (ch + gap)}" width="${cw}" height="${ch}" fill="${on ? INKS.pink : '#2A2A32'}"/>`;
  }
  s += text(64, 200, '200 h?', { f: 'arch', size: 150, wdth: 125, wght: 900, fill: PAPER });
  const rowY = (r) => y0 + r * (ch + gap) - gap / 2;
  // perched on row edges at different heights: legs dangle over the cell faces
  s += agent('grep', { x: 1240, y: rowY(4), s: 0.64, perch: true, expr: 'thinking', t: 2, legL: 10, legR: -6 });
  s += agent('todo', { x: 1560, y: rowY(7), s: 0.6, perch: true, expr: 'squint', legL: -8, legR: 12, armR: 110 });
  s += agent('bash', { x: 960, y: rowY(10), s: 0.64, perch: true, expr: 'determined', legL: 18, legR: -14 });
  s += agent('patch', { x: 1720, y: rowY(13), s: 0.62, perch: true, expr: 'wide', legL: 4, legR: -4 });
  s += agent('fork', { x: 1320, y: rowY(15), s: 0.64, perch: true, expr: 'smug', legL: -10, legR: 10 });
  return frame(W, H, INK, s, 0.3);
}};
