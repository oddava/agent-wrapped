// Model sheets, lineup/size chart and the colour + type system page.
import { agent, CAST, ORDER, COLORWAYS, svgDoc, INKS } from './cast.js';
import { text, vtext, defs, grain, INK, PAPER } from './kit.js';
export const SHEETS = {};

const BIO = {
  grep: ['Reads everything twice. Quietly nosy.', 'Shows up in proportion to your investigate calls (Read, Grep, Glob, search).', 'Default: leaning in. Never fully upright.'],
  patch: ['Fussy perfectionist. "One tiny change."', 'Shows up in proportion to your modify calls (Edit, Write, apply_patch).', 'The plaster is the patch. It moves when Patch is nervous.'],
  bash: ['Runs first, reads the error later. Always gets back up.', 'Execute calls (shell, tests, builds). Also the error-prone one: on night-owl, execute had the most errors, and 93% were recovered within 3 steps.', 'Points where it is going. Falls apart into clean pieces, re-forms in 3 frames.'],
  fork: ['Smooth operator. Has never done a task personally.', 'Delegate calls: every subagent launch is a little Fork. The Conductor archetype\'s lead.', 'Two tines, one opinion. Black is the toy\'s default colourway.'],
  todo: ['Anxious organiser. Plans the plan.', 'Plan calls (todo lists, plan mode).', 'Three slabs that never quite line up; they wobble with overlapping action.'],
  curl: ['Eager retriever. Comes back with forty tabs.', 'Research calls (web search, fetch). Absent from night-owl (0 research calls), so Curl never appears in that film.', 'The curl is a spring: it lags behind every move.'],
};
const SHEET_EXPR = [['neutral', 'idle'], ['smug', 'smug'], ['panic', 'panic'], ['sleepy', 'sleepy but working'], ['triumph', 'triumphant'], ['content', '"you\'re absolutely right"'], ['error', 'error'], ['thinking', 'thinking (spinner eyes)']];

for (const id of ORDER) {
  SHEETS['sheet-' + id] = { w: 1920, h: 1080, file: 'sheet-' + id, render() {
    const ch = CAST[id];
    let s = `<rect width="1920" height="1080" fill="${PAPER}"/>`;
    s += `<rect x="0" y="0" width="640" height="1080" fill="${ch.color}"/>`;
    const fg = id === 'fork' ? PAPER : INK;
    s += text(56, 150, ch.name, { f: 'arch', size: 150, wdth: 125, wght: 900, fill: fg, ls: -0.02 });
    s += text(60, 214, ch.kana, { f: 'dela', size: 42, fill: fg });
    s += text(60, 270, ch.family.toUpperCase() + ' · ' + ch.role, { f: 'mono', size: 14, wght: 700, fill: fg });
    const bio = BIO[id];
    let yy = 330;
    bio.forEach((line, i) => {
      // naive wrap at ~44 chars
      const words = line.split(' '); let cur = '';
      for (const w of words) { if ((cur + ' ' + w).length > (i ? 46 : 32)) { s += text(60, yy, cur.trim(), { f: 'arch', size: i ? 24 : 32, wdth: 100, wght: i ? 600 : 900, fill: fg }); yy += i ? 32 : 40; cur = w; } else cur += ' ' + w; }
      s += text(60, yy, cur.trim(), { f: 'arch', size: i ? 24 : 32, wdth: 100, wght: i ? 600 : 900, fill: fg }); yy += i ? 46 : 56;
    });
    // big front + 3/4 + silhouette + back (faceless) on the colour panel bottom
    s += `<rect x="40" y="740" width="560" height="300" fill="${PAPER}"/>`;
    s += agent(id, { x: 150, y: 1010, s: 0.8, silhouette: INK });
    s += agent(id, { x: 330, y: 1010, s: 0.4, silhouette: INK });
    s += agent(id, { x: 430, y: 1010, s: 0.2, silhouette: INK });
    s += agent(id, { x: 495, y: 1010, s: 0.1, silhouette: INK });
    s += agent(id, { x: 540, y: 1010, s: 0.06, silhouette: INK });
    s += text(56, 770, 'silhouette test  ·  100% / 50% / 25% / 12% / 7%', { f: 'mono', size: 15, wght: 600, fill: INK });
    // turnaround
    s += text(690, 70, 'TURNAROUND', { f: 'mono', size: 18, wght: 700 });
    s += agent(id, { x: 820, y: 470, s: 1.25, expr: 'neutral' });
    s += agent(id, { x: 1130, y: 470, s: 1.25, view: '3q' });
    s += agent(id, { x: 1430, y: 470, s: 1.25, expr: 'neutral', silhouette: ch.color });
    s += text(820, 510, 'front', { f: 'mono', size: 16, wght: 600, anchor: 'middle' });
    s += text(1130, 510, '3/4', { f: 'mono', size: 16, wght: 600, anchor: 'middle' });
    s += text(1430, 510, 'back (no face)', { f: 'mono', size: 16, wght: 600, anchor: 'middle' });
    // colour chips
    [[ch.color, 'body'], [ch.shade, 'limbs / side'], [ch.eye, 'eyes'], [INK, 'feet']].forEach(([c, l], i) => {
      s += `<rect x="${1640}" y="${120 + i * 88}" width="64" height="64" fill="${c}" stroke="${INK}" stroke-opacity=".15"/>` + text(1720, 150 + i * 88, c.toUpperCase(), { f: 'mono', size: 18, wght: 700 }) + text(1720, 174 + i * 88, l, { f: 'mono', size: 15, wght: 500, op: 0.7 });
    });
    // expressions
    s += text(690, 600, 'REACTIONS  (eyes + pose only; mouths are rare and tiny)', { f: 'mono', size: 18, wght: 700 });
    SHEET_EXPR.forEach(([e, label], i) => {
      const x = 770 + (i % 4) * 300, y = 600 + 60 + Math.floor(i / 4) * 210 + 150;
      const pose = { smug: { lean: -8 }, panic: { sy: 1.08, sx: 0.94, armL: 150, armR: 150 }, sleepy: { lean: 14, sy: 0.94 }, triumph: { armL: 165, armR: 165, hop: 20 }, content: { lean: 30 }, error: { lean: -24, sy: 0.9 }, thinking: { t: i } }[e] || {};
      s += agent(id, { x, y, s: 0.5, expr: e, ...pose, wobble: e === 'panic' ? [-8, 14, -12] : undefined });
      s += text(x, y + 34, label, { f: 'mono', size: 15, wght: 600, anchor: 'middle' });
    });
    return svgDoc(1920, 1080, defs() + s + grain(1920, 1080, 0.25));
  }};
}

SHEETS['lineup-chart'] = { w: 1920, h: 1080, file: 'lineup-size-chart', render() {
  let s = `<rect width="1920" height="1080" fill="${PAPER}"/>`;
  s += text(64, 110, 'THE COAUTHORS', { f: 'arch', size: 96, wdth: 125, wght: 900 });
  s += text(66, 160, 'Lineup and size chart · one species, six tool families · grid unit = 50', { f: 'mono', size: 20, wght: 600 });
  const g = 820;
  for (let i = 0; i <= 6; i++) { s += `<rect x="64" y="${g - i * 70}" width="1792" height="2" fill="${INK}" opacity="${i ? 0.12 : 1}"/>`; if (i) s += text(70, g - i * 70 - 8, String(i * 50), { f: 'mono', size: 14, wght: 500, op: 0.5 }); }
  ORDER.forEach((id, i) => {
    const x = 230 + i * 290;
    s += agent(id, { x, y: g, s: 1.4, expr: 'neutral' });
    s += text(x, g + 60, CAST[id].name, { f: 'arch', size: 40, wdth: 125, wght: 900, anchor: 'middle' });
    s += text(x, g + 96, CAST[id].kana, { f: 'dela', size: 22, anchor: 'middle' });
    s += text(x, g + 130, CAST[id].family, { f: 'mono', size: 17, wght: 600, anchor: 'middle', op: 0.7 });
    s += text(x, g + 156, `h ${CAST[id].height} · w ${CAST[id].width}`, { f: 'mono', size: 15, wght: 500, anchor: 'middle', op: 0.55 });
  });
  s += text(1856, 1040, 'The user is never drawn. The user is the cursor ▮ the agents look at.', { f: 'mono', size: 17, wght: 600, anchor: 'end' });
  return svgDoc(1920, 1080, defs() + s + grain(1920, 1080, 0.25));
}};

SHEETS['system'] = { w: 1920, h: 1080, file: 'color-type-line-rules', render() {
  let s = `<rect width="1920" height="1080" fill="${PAPER}"/>`;
  s += text(64, 110, 'SYSTEM', { f: 'arch', size: 96, wdth: 125, wght: 900 });
  s += text(66, 160, 'Colour = riso drums. Type = Dela Gothic One + Archivo + Martian Mono. Line = none.', { f: 'mono', size: 20, wght: 600 });
  const inks = [['blue', INKS.blue, 'GREP · reveal flood'], ['pink', INKS.pink, 'PATCH · hero number'], ['red', INKS.red, 'BASH'], ['black', INK, 'FORK · ink'], ['yellow', INKS.yellow, 'TODO · night digits'], ['green', INKS.green, 'CURL'], ['midnight', INKS.midnight, 'night flood · Nocturnal colourway'], ['violet', INKS.violet, 'orchestra flood'], ['paper', PAPER, 'stock']];
  inks.forEach(([n, c, l], i) => {
    const x = 64 + (i % 9) * 196;
    s += `<rect x="${x}" y="200" width="180" height="180" fill="${c}" stroke="${INK}" stroke-opacity=".12"/>`;
    s += text(x, 410, n.toUpperCase() + '  ' + c.toUpperCase(), { f: 'mono', size: 15, wght: 700 });
    s += text(x, 432, l, { f: 'mono', size: 13, wght: 500, op: 0.7 });
  });
  s += text(64, 540, '994', { f: 'dela', size: 150 });
  s += text(420, 500, 'Dela Gothic One · OFL', { f: 'mono', size: 18, wght: 700 });
  s += text(420, 530, 'Hero numbers and Japanese accents. Numerals drawn from real outlines.', { f: 'mono', size: 16, wght: 500 });
  s += text(64, 690, 'Compacting', { f: 'arch', size: 120, wdth: 125, wght: 900, ls: -0.03 });
  s += text(1000, 650, 'Archivo (wdth 62–125, wght 100–900) · OFL', { f: 'mono', size: 18, wght: 700 });
  s += text(1000, 680, 'Latin display set expanded and black; captions at width 100.', { f: 'mono', size: 16, wght: 500 });
  s += text(64, 760, '/compact   820 sessions · 295 days → 1 summary', { f: 'mono', size: 30, wght: 500 });
  s += text(1000, 760, 'Martian Mono · OFL · system voice', { f: 'mono', size: 18, wght: 700 });
  s += vtext(1820, 500, '共著の相棒', { size: 52 });
  const rules = ['No outlines. Shapes are flat drum colours; edges come from contrast.', 'Eyes are two cursor bars. They blink like a terminal cursor, on the beat.', 'No speed lines, starbursts, halftone dots or sweat drops. Expression = pose, timing, eye shape.', 'Never place an agent on its own drum colour unless the camouflage is the joke (Fork in the dark).', 'Overprint: one offset plate behind hero type (yellow under pink, pink under ink).', 'Text mode: counts are drawn as exact cells (41 day cells, 1,397 subagents).'];
  rules.forEach((r, i) => { s += text(64, 850 + i * 34, (i + 1) + '  ' + r, { f: 'arch', size: 22, wdth: 100, wght: 700 }); });
  return svgDoc(1920, 1080, defs() + s + grain(1920, 1080, 0.25));
}};

// ── pass 2: rig + extremes sheet for the motion director ──
import { pose, POSES } from './cast.js';
SHEETS['rig-extremes'] = { w: 1920, h: 1080, file: 'rig-extremes', render() {
  let s = `<rect width="1920" height="1080" fill="${PAPER}"/>`;
  s += text(56, 84, 'RIG + EXTREMES', { f: 'arch', size: 72, wdth: 125, wght: 900 });
  s += text(58, 120, 'cast.js v2 · additive API · every drawing below is one agent() call', { f: 'mono', size: 18, wght: 600 });
  // row 1: dedicated extremes (BASH and PATCH alternate)
  const names = ['crouch', 'air', 'land', 'stomp', 'push', 'deflate', 'sitAsleep', 'snapAwake', 'smear', 'bow', 'yawn', 'pointAt'];
  names.forEach((n, i) => {
    const id = ['bash', 'patch', 'grep', 'todo'][i % 4];
    const x = 110 + i * 150, y = 340;
    s += agent(id, pose(n, { x, y, s: 0.5, t: i }));
    s += text(x, y + 30, n, { f: 'mono', size: 15, wght: 700, anchor: 'middle' });
  });
  s += text(56, 180, 'POSES · pose(name, extra)', { f: 'mono', size: 16, wght: 700 });
  // row 2: BASH error explosion, re-forms in 3 frames
  s += text(56, 430, 'BASH · shatter 0 → 1 → .55 → .2 → 0 (hit, then re-forms in 3 frames)', { f: 'mono', size: 16, wght: 700 });
  [0, 1, 0.55, 0.2, 0].forEach((k, i) => {
    const x = 130 + i * 210, y = 640;
    s += agent('bash', { x, y, s: 0.62, shatter: k, expr: k > 0.3 ? 'error' : i === 4 ? 'determined' : 'neutral' });
    s += text(x, y + 32, `f${i} · ${k}`, { f: 'mono', size: 15, wght: 600, anchor: 'middle' });
  });
  // row 2 right: turn in-betweens
  s += text(1120, 430, 'turn 0 → .5 → 1 (the in-between drawing)', { f: 'mono', size: 16, wght: 700 });
  [0, 0.5, 1].forEach((k, i) => { s += agent('fork', { x: 1200 + i * 220, y: 640, s: 0.62, turn: k, expr: i === 1 ? 'half' : 'neutral' }); s += text(1200 + i * 220, 672, `turn ${k}`, { f: 'mono', size: 15, wght: 600, anchor: 'middle' }); });
  // row 3: lookY, crestRot lag, tines, keyline on blue, mouths
  s += text(56, 740, 'lookY −1 / 0 / +1', { f: 'mono', size: 16, wght: 700 });
  [-1, 0, 1].forEach((k, i) => { s += agent('curl', { x: 110 + i * 130, y: 980, s: 0.5, lookY: k }); });
  s += text(520, 740, 'crestRot (one drawing behind the body)', { f: 'mono', size: 16, wght: 700 });
  [-20, 0, 20].forEach((k, i) => { s += agent('grep', { x: 560 + i * 120, y: 980, s: 0.5, crestRot: k, lean: -k / 3, view: '3q' }); });
  s += text(960, 740, 'tines 0 / 8 / 16', { f: 'mono', size: 16, wght: 700 });
  [0, 8, 16].forEach((k, i) => { s += agent('fork', { x: 1000 + i * 120, y: 980, s: 0.46, tines: k, expr: k ? 'triumph' : 'smug' }); });
  s += `<rect x="1380" y="760" width="480" height="250" fill="${INKS.blue}"/>`;
  s += text(1392, 790, 'keyline 6 on its own drum colour', { f: 'mono', size: 15, wght: 700, fill: PAPER });
  s += agent('grep', { x: 1480, y: 990, s: 0.56, view: '3q', keyline: 6 });
  s += agent('grep', { x: 1640, y: 990, s: 0.56, view: '3q' });
  s += text(1760, 990, 'no keyline', { f: 'mono', size: 13, wght: 600, fill: PAPER, anchor: 'middle' });
  // mouths
  s += text(56, 1060, 'new: expressions shut · half · tiny · squint · mouths yawn · grin · dot · lookY · sit · shatter · point · tines · keyline · turn', { f: 'mono', size: 15, wght: 600 });
  return svgDoc(1920, 1080, defs() + s + grain(1920, 1080, 0.22));
}};
