// 9:16 reveal (10.8–18 s): the stacked 9 / 9 / 4 from the designer's vertical frame.
// Portrait lets the three digits land as three hits inside the one maximum moment:
// 9 on 12.000, 9 one drawing later, 4 two drawings later (≈ 83 ms apart), then the crew.
// Open with ?ar=916 (the recorder passes --portrait).

import { createStudy } from '../shared/stage.js';
import { E, clamp, spring, noise } from '../shared/kit.js';
import { agent, INKS as CI } from '/prototypes/round2-characters/cast.js';
import { text, defs, numeral, measure, INK, PAPER, INKS } from '/prototypes/round2-characters/kit.js';

const lerp = (a, b, p) => a + (b - a) * p;
const on2 = (t) => Math.floor(t * 12 + 1e-6) / 12;
const sp = (t, a, o) => (t < a ? 0 : spring(t - a, o));
const R = 12.0;

createStudy({
  title: 'characters · 9:16 reveal',
  duration: 18.5,
  portrait: true,
  markers: [{ t: 11, label: 'Higher' }, { t: 11.5, label: 'Higher' }, { t: 12, label: '≈ 994' }, { t: 14, label: '41 days' }, { t: 16, label: 'Six short' }, { t: 17, label: 'So close' }],
  setup(stage, { W, H }) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.innerHTML = defs() + `<rect id="bg" width="${W}" height="${H}"/><g id="cam"><g id="content"></g></g>`;
    stage.appendChild(svg);
    const bg = svg.querySelector('#bg'), cam = svg.querySelector('#cam'), content = svg.querySelector('#content');
    let ok = false;
    const ready = (async () => { await document.fonts.load('900 100px Archivo'); await document.fonts.load('40px Dela'); ok = true; })();

    function render(t) {
      if (!ok) return;
      const tq = t >= 11.92 && t < 12 ? on2(11.919) : on2(t);
      let s = '', ground = INK;
      if (t < R) {
        // the tease in portrait: "Higher." stacked, the crew lifted twice, plates drifting apart
        const ten = t >= 10.87 ? E.inQuad(clamp((Math.min(t, 11.92) - 10.87) / 1.05)) : 0;
        const mis = 4 + 30 * ten;
        const big = (str, x, y, size) => text(x + mis, y + mis * 0.5, str, { f: 'arch', size, wdth: 125, wght: 900, fill: INKS.pink }) + text(x, y, str, { f: 'arch', size, wdth: 125, wght: 900, fill: PAPER });
        if (t >= 11.0) s += big('Higher.', 50, 640, 250);
        if (t >= 11.5) s += big('Higher.', 50, 980, 330);
        if (t < 11.0) s += big('Go on.', 50, 520, 230) + big('Guess.', 50, 760, 230);
        let y = 1780 - 160 * sp(tq, 11.0, { freq: 3.2, zeta: 0.55 }) - 260 * sp(tq, 11.5, { freq: 3.2, zeta: 0.5 });
        const wide = t >= 11.92;
        ['grep', 'patch', 'bash', 'todo', 'fork'].forEach((id, i) => {
          s += agent(id, { x: 140 + i * 200, y, s: 0.5, expr: wide ? 'wide' : id === 'todo' ? 'thinking' : 'neutral', t: Math.floor(t * 3), sy: t >= 11.5 ? 1.06 : 1, sx: t >= 11.5 ? 0.96 : 1 });
        });
      } else {
        ground = INKS.blue;
        const dt = t - R;
        const impact = dt < 1 / 30 ? 1 : dt < 2 / 30 ? 2 : 0;
        if (impact === 1) ground = INKS.yellow; else if (impact === 2) ground = INK;
        const size = 790;
        const rows = [['9', -36, 820, 0], ['9', null, 1390, 1 / 12], ['4', -30, 1890, 2 / 12]];
        const boxes = [];
        rows.forEach(([d, xx, b, delay]) => {
          const a = R + delay;
          if (t < a && !impact) { boxes.push(null); return; }
          let x = xx;
          if (x == null) { const w = numeral(d, 0, 0, size).width; x = W - w + 40; }
          const k = 1 + 0.16 * (1 - sp(t, a, { freq: 2.4, zeta: 0.42 }));
          const reg = 1 - sp(t, a, { freq: 3, zeta: 0.5 });
          const g = `<g transform="translate(${x + 250} ${b - 300}) scale(${k}) translate(${-x - 250} ${-b + 300})">`;
          const fill = impact === 1 ? INK : impact === 2 ? INKS.yellow : INKS.pink;
          s += g + (impact ? '' : numeral(d, x + 14 + 60 * reg, b + 12 + 40 * reg, size, { fill: INKS.yellow }).svg);
          const r = numeral(d, x, b, size, { fill });
          s += r.svg + '</g>';
          boxes.push(r.boxes[0]);
        });
        if (t >= R + 0.333 && !impact) s += numeral('≈', 740, 560, 270, { fill: INKS.yellow }).svg;
        if (t >= 12.667) s += text(W - 40, H - 80, 'hours', { f: 'arch', size: 104, wdth: 125, wght: 900, fill: PAPER, anchor: 'end' });
        if (t >= 14.0 && t < 16.0) {
          s += text(56, 92, 'That’s ≈ 41 days.', { f: 'arch', size: 40, wdth: 112, wght: 900, fill: PAPER });
          const lit = Math.min(41, Math.floor((t - 14) * 60));
          for (let i = 0; i < 41; i++) s += `<rect x="${58 + i * 11.4}" y="116" width="8" height="16" fill="${PAPER}" opacity="${i < lit ? 1 : 0.2}"/>`;
        }
        if (t >= 16.0 && t < 17.0) s += text(56, 92, 'Six short of a thousand.', { f: 'arch', size: 44, wdth: 112, wght: 900, fill: PAPER });
        if (t >= 17.0) s += text(56, 260, 'So close.', { f: 'arch', size: 170, wdth: 125, wght: 900, fill: PAPER });
        const [a, b2, c] = boxes;
        const sil = impact ? { silhouette: impact === 1 ? INK : INKS.yellow } : {};
        const close = t >= 17.0;
        const dfl = close ? { sy: 0.9, sx: 1.04 } : {};
        const look = t >= 16 && !close ? 1 : 0;
        if (a) s += agent('fork', { x: a.cx + 110, y: a.top + 2, s: 0.46, expr: close ? 'blink' : 'smug', lean: -8, look, ...sil, ...dfl });
        if (a && t >= 12.083) s += agent('patch', { x: a.cx - 6, y: a.top + (a.bottom - a.top) * 0.47 + 50 * (1 - sp(tq, 12.083, { freq: 3, zeta: 0.45 })), s: 0.34, expr: close ? 'sleepy' : 'wide', mouth: close ? 'flat' : 'o', armL: 150, armR: 150, look, ...sil, ...dfl });
        if (b2) {
          const landed = t >= 12.667;
          s += agent('bash', { x: b2.cx + 60, y: b2.top + 2, s: 0.5, hop: landed ? 0 : 90 + 30 * Math.sin(clamp(dt / 0.667) * Math.PI), armL: landed ? 40 : 168, armR: landed ? 40 : 168, legL: landed ? 0 : 22, expr: close ? 'error' : 'triumph', mouth: close ? 'wobble' : undefined, look, ...sil, ...(dt < 0.1 && !impact ? { sx: 0.6, sy: 1.6 } : dfl) });
          s += agent('todo', { x: b2.cx - 170, y: b2.top + 60, s: 0.44, expr: t >= 14 && t < 14.5 ? 'triumph' : close ? 'sleepy' : 'panic', wobble: t < 14 ? [-10, 26, -30].map((v, i) => v * Math.cos(on2(t) * 10 + i)) : [0, 0, 0], lean: -18, armL: 130, armR: 120, look, ...sil, ...dfl });
        }
        if (c) s += agent('grep', { x: c.x0 + 520, y: c.bottom - 8, s: 0.56, expr: close ? 'sleepy' : t >= 16 ? 'suspicious' : 'wide', lean: t >= 16 && !close ? 14 : -14, view: '3q', flip: true, ...sil, ...dfl });
      }
      bg.setAttribute('fill', ground);
      content.innerHTML = s;
      let cx = 0, cy = 0;
      if (t >= R && t < R + 0.8) { const e = Math.exp(-(t - R) * 7) * 26; cx = noise(R * 9 + (t - R) * 34) * e; cy = noise(R * 5 + 40 + (t - R) * 37) * e; }
      cam.setAttribute('transform', `translate(${cx} ${cy})`);
    }
    render.ready = ready;
    return render;
  },
});
