// Staging boards: 3-5 key poses per set piece, 16:9 and 9:16, with timing and camera notes.
import { SCENES, doc } from './scenes.js';
import { text, defs, grain, INK, PAPER, INKS } from './kit.js';

const KEYS = {
  squash: {
    title: 'A · THE YEAR SQUASH', bars: 'bars 1–4 · 0.0–8.0 s', cam: 'Camera: one slow push-in, 100 → 112%, toward the year’s top edge. FORK (foreground) rides a faster plane, 100 → 120%.',
    curve: [[0, 0.1], [2, 0.3], [4, 0.5], [6, 0.75], [7, 0.6], [7.9, 0.85]],
    keys: [[0.5, '1.2 · Quiet. GREP reads alone on the untouched year (spinner eyes). FORK slides into the foreground and watches.'],
      [2.4, '2.1 · PATCH lands the first stomp: the year loses 28%. "260 times" types under the headline.'],
      [4.0, '3.1 · "Our turn." The one unison beat: everyone turns to camera, FORK included.'],
      [6.25, '4.1 · BASH drops from the air: "One summary." The year is a single line. Everyone else is squashed.'],
      [7.6, '4.4 · Hold the breath: crouch, eyes up, total stillness for 4 frames before the bar-5 hit.']],
  },
  reveal: {
    title: 'B · THE ≈ 994 REACTION', bars: 'bars 6–8 · 11.5–16.0 s', cam: 'Camera: the number punches in at 114% and pushes out to 100% (spring). BASH is the one big foreground body and crosses the frame.',
    curve: [[11.5, 0.5], [11.9, 0.7], [12.0, 1], [12.5, 0.9], [14, 0.6], [16, 0.5]],
    keys: [[11.8, '6.4 · Anticipation: everyone crouches, eyes up. BASH is huge and cropped in the foreground. The cursor (you) blinks.'],
      [12.0, '7.1 · Impact frame 1 (1/24 s): ink silhouettes on yellow.'],
      [12.042, '7.1 · Impact frame 2 (1/24 s): yellow silhouettes on ink.'],
      [12.25, '7.1+ · Colour. 994 at 114%. BASH crosses in an air pose behind a ghost drawing; GREP is knocked flat (keyline on blue).'],
      [14.3, '8.1 · Hold: 994 back at 100%. Caption a beat later, cells filling. BASH lands big in the corner and celebrates on the beat. FORK: no reaction.']],
  },
  night: {
    title: 'C · THE 03:58 NIGHT', bars: 'bars 11–12 + tail · 20.0–26.0 s', cam: 'Camera: one slow truck, right to left, with parallax (clock 0.35×, crew 1×, foreground 1.8×). One light source: the clock.',
    curve: [[20, 0.35], [21, 0.3], [22.5, 0.2], [23, 0.9], [23.5, 0.55], [24.7, 0.7], [26, 0.5]],
    keys: [[20.6, '11.1 · “Your longest night.” The 994 flickers on 2s into 21:49. The clock is now the only light. The crew sits around it like a campfire.'],
      [22.4, '12.1 · Through midnight: heads drop over 3 drawings (doze1 → doze3). GREP’s antenna droops. Cast shadows fall toward camera.'],
      [23.0, '12.3 · Slam on 03:58: every eye snaps open on the same frame, and the light pools jump one step.'],
      [24.0, '"We need to talk about 03:58." Nobody moves.'],
      [25.4, '24.667 · FORK turns to camera through one in-between drawing, then gives the half-lidded look. Cut.']],
  },
};

function curve(x, y, w, h, pts, from, to) {
  const X = (t) => x + (t - from) / (to - from) * w, Y = (v) => y + h - v * h;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${INK}" stroke-width="2" opacity=".25"/>`;
  s += `<polyline points="${pts.map(([t, v]) => `${X(t)},${Y(v)}`).join(' ')}" fill="none" stroke="${INKS.pink}" stroke-width="6" stroke-linejoin="round"/>`;
  s += text(x, y - 10, 'intensity', { f: 'mono', size: 15, wght: 700 });
  return s;
}

function board(name, W, H) {
  const k = KEYS[name]; const V = H > W;
  const sw = V ? 1080 : 1920, sh = V ? 1920 : 1080; // scene size
  const cols = 3; const pw = V ? 324 : 584, ph = pw * sh / sw;
  const x0 = V ? 30 : 48, y0 = V ? 190 : 170, gx = V ? 24 : 32, gy = V ? 150 : 96;
  let s = `<rect width="${W}" height="${H}" fill="${PAPER}"/>`;
  s += text(x0, V ? 84 : 78, k.title, { f: 'arch', size: V ? 52 : 64, wdth: 125, wght: 900 });
  s += text(x0, V ? 128 : 124, k.bars + (V ? ' · 9:16' : ' · 16:9'), { f: 'mono', size: 20, wght: 600 });
  k.keys.forEach(([t, note], i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const x = x0 + c * (pw + gx), y = y0 + r * (ph + gy);
    const sc = SCENES[name].render(t, sw, sh, `${name}${V ? 'v' : 'h'}${i}`);
    s += `<svg x="${x}" y="${y}" width="${pw}" height="${ph}" viewBox="0 0 ${sw} ${sh}"><rect width="${sw}" height="${sh}" fill="${sc.bg}"/>${sc.svg}${grain(sw, sh, 0.35)}</svg>`;
    s += text(x, y + ph + 26, `K${i + 1} · t ${t.toFixed(2)} s`, { f: 'arch', size: 20, wdth: 112, wght: 900 });
    // wrap the note
    const words = note.split(' '); let line = '', ly = y + ph + 50; const max = V ? 34 : 62;
    for (const w of words) { if ((line + ' ' + w).length > max) { s += text(x, ly, line.trim(), { f: 'mono', size: 14, wght: 500 }); ly += 19; line = w; } else line += ' ' + w; }
    s += text(x, ly, line.trim(), { f: 'mono', size: 14, wght: 500 });
  });
  // the sixth cell: camera note + intensity curve
  const c = 5 % cols, r = 1; const x = x0 + c * (pw + gx), y = y0 + r * (ph + gy);
  s += curve(x, y + 30, pw, ph * 0.55, k.curve, SCENES[name].from, SCENES[name].to);
  const words = k.cam.split(' '); let line = '', ly = y + 30 + ph * 0.55 + 40; const max = V ? 34 : 62;
  for (const w of words) { if ((line + ' ' + w).length > max) { s += text(x, ly, line.trim(), { f: 'mono', size: 15, wght: 600 }); ly += 21; line = w; } else line += ' ' + w; }
  s += text(x, ly, line.trim(), { f: 'mono', size: 15, wght: 600 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${s}${defs()}</svg>`;
}

export const BOARDS = {};
for (const n of ['squash', 'reveal', 'night']) {
  BOARDS[`board-${n}`] = { w: 1920, h: 1080, file: `board-${n}-16x9`, render: () => board(n, 1920, 1080) };
  BOARDS[`board-${n}-v`] = { w: 1080, h: 1920, file: `board-${n}-9x16`, render: () => board(n, 1080, 1920) };
}
// single key frames at full size (for the motion director)
import { sceneSvg } from './scenes.js';
BOARDS['key-squash-4'] = { w: 1920, h: 1080, render: () => sceneSvg('squash', 6.25) };
BOARDS['key-reveal-5'] = { w: 1920, h: 1080, render: () => sceneSvg('reveal', 14.3) };
BOARDS['key-night-3'] = { w: 1920, h: 1080, render: () => sceneSvg('night', 23.0, 1920, 1080, 'k3') };
BOARDS['key-night-5'] = { w: 1920, h: 1080, render: () => sceneSvg('night', 25.4, 1920, 1080, 'k5') };
