// Dev-time: author a Lottie (Bodymovin JSON) rig in code — an owl conductor beating 4/4 at 120 BPM.
// The point is the pipeline: whatever an animator exports from After Effects/Bodymovin has this shape,
// and the lab page drives it frame-exactly from the transport. Licence: ours (part of this repo).
// node prototypes/lab/tools/make-lottie.mjs prototypes/lab/12-lottie-rig/owl.json
import { writeFile } from 'node:fs/promises';

const FR = 60, BEAT = 30, OP = 480; // 120 BPM at 60 fps = 30 frames per beat, 4 bars
const rgb = h => [1, 3, 5].map(i => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4)).concat(1);
const COL = { tomato: '#FF4A1C', deep: '#C2300D', paper: '#F3EEE3', ink: '#141217', lemon: '#FFE03D', pink: '#FF9BD2' };
const st = k => ({ a: 0, k });
const EASE = {
  io: { o: { x: 0.33, y: 0 }, i: { x: 0.67, y: 1 } },
  ictus: { o: { x: 0.55, y: 0 }, i: { x: 0.2, y: 1 } },     // accelerate into the beat point, like a baton
  back: { o: { x: 0.3, y: 0 }, i: { x: 0.35, y: 1.5 } },     // overshoot
  lin: { o: { x: 0, y: 0 }, i: { x: 1, y: 1 } },
};
// keys: [[frame, value, ease?], ...] — ease describes the segment leaving this key
const an = keys => ({ a: 1, k: keys.map(([t, v, e = 'io'], i) => (i === keys.length - 1 ? { t, s: [].concat(v) } : { t, s: [].concat(v), o: EASE[e].o, i: EASE[e].i })) });
const tr = (o = {}) => ({ ty: 'tr', p: o.p ?? st([0, 0]), a: o.a ?? st([0, 0]), s: o.s ?? st([100, 100]), r: o.r ?? st(0), o: st(100), sk: st(0), sa: st(0), nm: 'Transform' });
const fill = c => ({ ty: 'fl', c: st(rgb(c)), o: st(100), r: 1, nm: 'Fill' });
const stroke = (c, w) => ({ ty: 'st', c: st(rgb(c)), o: st(100), w: st(w), lc: 2, lj: 2, nm: 'Stroke' });
const ell = (size, p = [0, 0]) => ({ ty: 'el', p: st(p), s: st(size), d: 1, nm: 'Ellipse' });
const path = (v, closed = true, inT, outT) => ({ ty: 'sh', ks: st({ v, i: inT ?? v.map(() => [0, 0]), o: outT ?? v.map(() => [0, 0]), c: closed }), nm: 'Path' });
const group = (nm, items, t) => ({ ty: 'gr', nm, it: [...items, tr(t)] });
let ind = 0;
const layer = (nm, shapes, ks, parent) => ({ ddd: 0, ind: ++ind, ty: 4, nm, sr: 1, ks: { o: st(100), r: ks.r ?? st(0), p: ks.p ?? st([0, 0, 0]), a: ks.a ?? st([0, 0, 0]), s: ks.s ?? st([100, 100, 100]) }, ao: 0, shapes, ip: 0, op: OP, st: 0, bm: 0, ...(parent ? { parent } : {}) });

const beats = Array.from({ length: 16 }, (_, b) => b * BEAT);

// ---------- body: squash on every beat, bigger on the downbeat
const squash = []; beats.forEach((f, b) => { const big = b % 4 === 0; squash.push([f, big ? [110, 88, 100] : [104, 94, 100], 'io'], [f + 6, [97, 104, 100], 'io'], [f + 16, [100, 100, 100], 'io']); });
squash.push([OP, [110, 88, 100]]);
const body = layer('body', [
  group('belly-marks', [path([[-60, 40], [-40, 60], [-20, 40]], false), path([[20, 40], [40, 60], [60, 40]], false), path([[-20, 110], [0, 130], [20, 110]], false), stroke(COL.tomato, 9)]),
  group('belly', [ell([290, 310], [0, 70]), fill(COL.paper)]),
  group('body', [ell([450, 500]), fill(COL.tomato)]),
], { p: st([420, 900, 0]), a: st([0, 250, 0]), s: an(squash) });
const B = body.ind;

// ---------- feet
const feet = layer('feet', [group('feet', [ell([90, 40], [-80, 245]), ell([90, 40], [80, 245]), fill(COL.lemon)])], {}, B);

// ---------- left wing: small flap on the backbeat
const flap = []; beats.forEach((f, b) => flap.push([f, b % 2 ? -14 : -4, 'io'])); flap.push([OP, -4]);
const wingL = layer('wing-left', [group('wing', [path([[0, 0], [-90, 60], [-130, 190], [-40, 150]], true), fill(COL.deep)])], { p: st([-180, -40, 0]), r: an(flap) }, B);

// ---------- right wing + baton: a real 4/4 conducting pattern (down, in, out, up), ictus on each beat
const PATTERN = [38, -8, 62, -40];
const baton = []; beats.forEach((f, b) => { baton.push([f, PATTERN[b % 4], 'ictus']); baton.push([f + 8, PATTERN[b % 4] * 0.8 + (b % 4 === 3 ? -6 : 6), 'io']); });
baton.push([OP, PATTERN[0]]);
const wingR = layer('wing-right', [
  group('tip', [ell([46, 46], [330, -150]), fill(COL.lemon)]),
  group('baton', [path([[70, -30], [330, -150]], false), stroke(COL.paper, 14)]),
  group('wing', [path([[0, 0], [90, -20], [150, -60], [70, 60]], true), fill(COL.deep)]),
], { p: st([170, -40, 0]), r: an(baton) }, B);

// ---------- head: parented to body, tilts per bar, with ear tufts
const tilt = [[0, -3], [120, 5], [240, -6], [360, 4], [OP, -3]].map(([f, v]) => [f, v, 'back']);
const head = layer('head', [
  group('tufts', [path([[-170, -70], [-200, -190], [-90, -120]]), path([[170, -70], [200, -190], [90, -120]]), fill(COL.tomato)]),
  group('head', [ell([420, 330]), fill(COL.tomato)]),
], { p: st([0, -230, 0]), r: an(tilt) }, B);
const H = head.ind;

// ---------- eyes: whites blink (scale Y) twice; pupils follow the baton
const blink = f => [[f, [100, 100], 'io'], [f + 5, [100, 8], 'io'], [f + 11, [100, 100], 'io']];
const blinkKeys = [[0, [100, 100], 'io'], ...blink(150), ...blink(390), [OP, [100, 100]]];
const eyes = layer('eye-whites', [
  group('eyeL', [ell([150, 150]), fill(COL.paper), stroke(COL.ink, 10)], { p: st([-90, -10]), s: an(blinkKeys) }),
  group('eyeR', [ell([150, 150]), fill(COL.paper), stroke(COL.ink, 10)], { p: st([90, -10]), s: an(blinkKeys) }),
], {}, H);
const look = []; beats.forEach((f, b) => look.push([f, [[-6, 16], [-14, 4], [22, 6], [8, -18]][b % 4].concat(0), 'io'])); look.push([OP, [-6, 16, 0]]);
const pupilScale = [[0, [100, 100], 'io'], [150, [100, 100], 'io'], [155, [100, 0], 'io'], [161, [100, 100], 'io'], [390, [100, 100], 'io'], [395, [100, 0], 'io'], [401, [100, 100], 'io'], [OP, [100, 100]]];
const pupils = layer('pupils', [
  group('pL', [ell([18, 18], [10, -12]), fill(COL.paper), ell([66, 66]), fill(COL.ink)], { p: st([-90, -10]), s: an(pupilScale) }),
  group('pR', [ell([18, 18], [10, -12]), fill(COL.paper), ell([66, 66]), fill(COL.ink)], { p: st([90, -10]), s: an(pupilScale) }),
], { p: an(look) }, H);
const beak = layer('beak', [group('beak', [path([[-38, 55], [38, 55], [0, 120]]), fill(COL.lemon)])], {}, H);

// ---------- stars twinkle on the offbeats
const stars = [[150, 170, 0], [860, 130, 1], [780, 330, 2], [90, 420, 3], [930, 520, 0]].map(([x, y, k], i) => {
  const sc = []; beats.forEach((f, b) => { if (b % 4 === k) { sc.push([f + 15, [40, 40], 'back'], [f + 24, [120, 120], 'io'], [f + 50, [70, 70], 'io']); } });
  if (!sc.length || sc[0][0] > 0) sc.unshift([0, [70, 70], 'io']); sc.push([OP, [70, 70]]);
  const r = 26, q = 7;
  return layer(`star-${i}`, [group('star', [path([[0, -r], [q, -q], [r, 0], [q, q], [0, r], [-q, q], [-r, 0], [-q, -q]]), fill(i % 2 ? COL.pink : COL.paper)])], { p: st([x, y, 0]), s: an(sc) });
});

// draw order: lottie layers are top-first
const layers = [beak, pupils, eyes, head, wingR, feet, body, wingL, ...stars];
const json = { v: '5.7.4', fr: FR, ip: 0, op: OP, w: 1000, h: 1000, nm: 'owl-conductor', ddd: 0, assets: [], layers, markers: beats.filter((_, b) => b % 4 === 0).map((f, i) => ({ tm: f, cm: `bar ${i + 1}`, dr: 0 })) };
const out = process.argv[2];
await writeFile(out, JSON.stringify(json));
console.log('wrote', out, layers.length, 'layers', OP, 'frames');
