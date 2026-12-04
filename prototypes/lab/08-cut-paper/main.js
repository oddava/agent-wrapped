// 08 Cut-paper collage — PixiJS 8 (with pixi.js/unsafe-eval for CSP), paper textures generated on
// canvas: fibre grain, torn edges with a white paper core, scissor-cut ransom letters, tape strips,
// z-lift shadows (the shadow separates while a piece is in the air), and a 12 fps grain boil.
import 'pixi.js/unsafe-eval';
import { Application, Container, Sprite, Texture } from 'pixi.js';
import { lab, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { E, clamp, seg, spring, wobble, rng, lerp } from '../shared/motion.js';

const DW = 1600, DH = 1000, RES = 1.5;

// ---------- paper factory
function paperCanvas(w, h, color, { torn = 0, cut = 0, seed = 1, core = true, fibre = 0.08 } = {}) {
  const pad = 16, c = document.createElement('canvas');
  c.width = Math.ceil((w + pad * 2) * RES); c.height = Math.ceil((h + pad * 2) * RES);
  const ctx = c.getContext('2d'); ctx.scale(RES, RES); ctx.translate(pad, pad);
  const r = rng(seed);
  // outline: torn = many small jitters; cut = a few straight scissor cuts (irregular quad)
  const pts = [];
  const edge = (x0, y0, x1, y1) => {
    const n = torn ? Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 7) : 1;
    for (let i = 0; i < n; i++) { const k = i / n; pts.push([lerp(x0, x1, k) + (torn ? (r() - 0.5) * torn : 0), lerp(y0, y1, k) + (torn ? (r() - 0.5) * torn : 0)]); }
  };
  const j = () => (r() - 0.5) * cut;
  edge(j(), j(), w + j(), j()); edge(w + j(), j(), w + j(), h + j()); edge(w + j(), h + j(), j(), h + j()); edge(j(), h + j(), j(), j());
  const path = (inset) => { ctx.beginPath(); pts.forEach(([x, y], i) => { const cx = x + (x < w / 2 ? inset : -inset), cy = y + (y < h / 2 ? inset : -inset); i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy); }); ctx.closePath(); };
  if (torn && core) { path(-2.5); ctx.fillStyle = '#FBF8F1'; ctx.fill(); } // torn paper shows its white core
  path(torn && core ? 2.5 : 0); ctx.fillStyle = color; ctx.fill();
  ctx.save(); ctx.clip();
  // fibres + grain
  for (let i = 0; i < (w * h) / 90; i++) { ctx.fillStyle = r() > 0.5 ? `rgba(255,255,255,${fibre * r()})` : `rgba(0,0,0,${fibre * r()})`; ctx.fillRect(r() * w, r() * h, 1 + r() * 6, 1); }
  ctx.restore();
  return { c, ctx, pad };
}
const tex = c => Texture.from(c);

const events = [
  ...groove(4, { drop: [15] }),
  { beat: 0, type: 'impact', gain: 0.6 }, { beat: 1, type: 'snap' },
  ...[2, 2.25, 2.5].map(b => ({ beat: b, type: 'snap', gain: 0.7 })),
  ...[4, 4.5, 5, 5.5, 6].map((b, i) => ({ beat: b, type: 'stab', notes: [65 + [0, 3, 5, 3, 7][i], 72 + [0, 3, 5, 3, 7][i]], gain: 0.7 })),
  { beat: 7, type: 'snap' }, { beat: 8, type: 'impact', gain: 0.7 }, { beat: 9, type: 'snap' }, { beat: 10, type: 'snap' },
  { beat: 12, type: 'impact', gain: 0.8 }, { beat: 12, type: 'stab', notes: [68, 72, 75, 80] },
  { beat: 14.5, type: 'riser', beats: 1.5, gain: 0.6 },
];

lab({
  id: '08', title: 'Cut-paper collage', tool: 'PixiJS 8 + pixi.js/unsafe-eval · canvas-generated paper · z-lift shadows', bars: 4, events,
  holds: [1.8, 3.8, 5.8, 7.2],
  async mount(stage, { size }) {
    const app = new Application();
    await app.init({ width: size.w, height: size.h, resolution: size.dpr, autoDensity: true, antialias: true, background: '#CDB894', autoStart: false, preference: 'webgl' });
    app.canvas.classList.add('lab-canvas');
    stage.appendChild(app.canvas);
    addEventListener('resize', () => app.renderer.resize(innerWidth, innerHeight));

    const world = new Container(); app.stage.addChild(world);
    const pieces = [];
    // add(paper, x, y, rot, landAt, opts) — x/y = centre in design space
    function add(pc, x, y, rot, at, { from = [0, -260], lift = 1.45, scale = 1 } = {}) {
      const t = tex(pc.c);
      const g = new Container();
      const shadow = new Sprite(t); shadow.anchor.set(0.5); shadow.tint = 0x2a1d10; shadow.alpha = 0.32;
      const sp = new Sprite(t); sp.anchor.set(0.5);
      shadow.scale.set(1 / RES); sp.scale.set(1 / RES);
      g.addChild(shadow, sp); world.addChild(g);
      const p = { g, sp, shadow, x, y, rot, at, from, lift, scale, seed: pieces.length };
      pieces.push(p); return p;
    }

    // ---------- the composition (design space 1600×1000)
    const kraft = paperCanvas(DW + 80, DH + 80, '#CDB894', { fibre: 0.12, seed: 9 }); add(kraft, DW / 2, DH / 2, 0, -1);
    const navy = paperCanvas(1040, 860, C.night, { torn: 9, seed: 2 }); add(navy, 1000, 520, -2.5, 0.0, { from: [400, -120] });
    // halftone-printed moon, torn out of a magazine
    const moon = paperCanvas(330, 330, '#F7F2E6', { torn: 7, seed: 3 });
    { const m = moon.ctx; m.save(); m.beginPath(); m.arc(165, 165, 150, 0, Math.PI * 2); m.clip(); m.fillStyle = C.lemon; m.fillRect(0, 0, 330, 330);
      for (let y = 0; y < 330; y += 9) for (let x = (y / 9) % 2 ? 4.5 : 0; x < 330; x += 9) { const d = Math.hypot(x - 110, y - 110) / 240; m.fillStyle = 'rgba(214,120,0,.9)'; m.beginPath(); m.arc(x, y, 4.2 * clamp(d), 0, 7); m.fill(); }
      m.restore(); }
    add(moon, 1330, 250, 8, 0.5, { from: [200, -300] });
    // punched paper stars
    const star = (col, s) => { const pc = paperCanvas(90, 90, 'rgba(0,0,0,0)', { seed: s }); const g = pc.ctx; g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 18 : 44; g.lineTo(45 + Math.cos(a) * rr, 45 + Math.sin(a) * rr); } g.fill(); return pc; };
    add(star(C.paper, 4), 700, 190, 12, 1.0); add(star(C.pink, 5), 1520, 560, -18, 1.125); add(star(C.lemon, 6), 610, 330, 30, 1.25);
    // ransom letters: each a scissor-cut scrap of a different paper/ink/stretch
    const looks = [
      [C.tomato, C.paper, 'normal', 300], [C.paper, C.ink, 'condensed', 330], [C.lemon, C.ink, 'normal', 260], [C.pink, C.night, 'expanded', 250], [C.cobalt, C.lemon, 'semi-condensed', 340],
    ];
    const letters = [...'23:39'].map((ch, i) => {
      const [bgc, ink, st, fs] = looks[i];
      const probe = document.createElement('canvas').getContext('2d'); probe.font = `900 ${fs}px Anybody`; probe.fontStretch = st;
      const w = probe.measureText(ch).width + 70, h = fs * 0.95;
      const pc = paperCanvas(w, h, bgc, { cut: 22, seed: 20 + i });
      const g = pc.ctx; g.font = `900 ${fs}px Anybody`; g.fontStretch = st; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(ch, w / 2, h * 0.86);
      return { pc, w };
    });
    let lx = 210;
    letters.forEach((L, i) => { add(L.pc, lx + L.w / 2, 560 + [0, 30, 10, -20, 25][i], [-7, 4, -3, 8, -5][i], 2.0 + i * 0.25, { from: [[-300, 0], [0, 400], [0, -400], [300, 200], [400, -100]][i] }); lx += L.w - 18; });
    // tape strips over the letters
    const tape = s => { const pc = paperCanvas(170, 50, 'rgba(240,232,200,0.72)', { torn: 3, seed: s, core: false, fibre: 0.05 }); return pc; };
    add(tape(30), 300, 390, -24, 3.5, { lift: 1.15 }); add(tape(31), 960, 420, 18, 3.625, { lift: 1.15 });
    // torn label strip
    const label = paperCanvas(720, 120, C.paper, { torn: 6, seed: 40 });
    { const g = label.ctx; g.font = '900 86px Anybody'; g.fontStretch = 'expanded'; g.fillStyle = C.tomato; g.textBaseline = 'middle'; g.fillText('PEAK HOUR', 36, 64); }
    add(label, 560, 830, -3, 4.0, { from: [-500, 0] });
    const your = paperCanvas(250, 110, C.ink, { cut: 14, seed: 41 });
    { const g = your.ctx; g.font = '900 78px Anybody'; g.fontStretch = 'condensed'; g.fillStyle = C.lemon; g.textBaseline = 'middle'; g.fillText('YOUR', 26, 60); }
    add(your, 290, 300, -10, 4.5);
    // round sticker on bar 4
    const stk = paperCanvas(330, 330, 'rgba(0,0,0,0)', { seed: 50 });
    { const g = stk.ctx; g.fillStyle = C.tomato; g.beginPath(); g.arc(165, 165, 160, 0, 7); g.fill(); g.strokeStyle = C.paper; g.lineWidth = 6; g.beginPath(); g.arc(165, 165, 140, 0, 7); g.stroke();
      g.fillStyle = C.paper; g.textAlign = 'center'; g.font = '900 58px Anybody'; g.fontStretch = 'normal'; g.fillText('≈ 6H 9M', 165, 178);
      g.font = '900 26px Anybody'; g.fillText('LONGEST NIGHT', 165, 212); g.fillText('21:49 → 03:58', 165, 116); }
    add(stk, 1395, 800, 12, 6.0, { lift: 1.8, from: [0, -500], scale: 0.86 });

    // ---------- grain boil overlay (two noise frames alternating at 12 fps, multiply)
    const grains = [0, 1].map(s => { const c = document.createElement('canvas'); c.width = 400; c.height = 250; const g = c.getContext('2d'); const r = rng(77 + s); const id = g.createImageData(400, 250); for (let i = 0; i < id.data.length; i += 4) { const v = 200 + r() * 55; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); return tex(c); });
    const grain = new Sprite(grains[0]); grain.blendMode = 'multiply'; grain.alpha = 0.55; app.stage.addChild(grain);

    return {
      update(t) {
        const { w, h } = size;
        const fit = Math.max(w / DW, h / DH);
        // camera: slow push-in, a kick on bar 4, and the peel-off at the loop
        const push = 1 + 0.03 * t / 8 + 0.04 * E.outCubic(seg(t, 6, 6.4)) * Math.exp(-Math.max(0, t - 6.4) * 0.5);
        world.scale.set(fit * push); world.position.set(w / 2, h / 2); world.pivot.set(DW / 2, DH / 2);
        for (const p of pieces) {
          const { g, shadow, sp } = p;
          if (p.at < 0) { g.position.set(p.x, p.y); continue; }
          const dt = t - p.at;
          // peel-off: everything except the kraft flies away in reverse order over the last beat
          const off = E.inCubic(seg(t, 7.5 + (pieces.length - p.seed) * 0.018, 7.9 + (pieces.length - p.seed) * 0.018));
          g.visible = dt >= 0 && off < 1;
          if (!g.visible) continue;
          const land = spring(dt, { freq: 2.4, zeta: 0.55 });
          const z = clamp(1 - E.outCubic(clamp(dt / 0.16)), 0, 1) + off * 1.5;  // height above the table
          const sc = p.scale * lerp(1, p.lift, z) * (1 + wobble(dt - 0.16, { freq: 5, decay: 9 }) * 0.03);
          g.position.set(p.x + p.from[0] * (1 - land) * 0.4, p.y + p.from[1] * (1 - land) * 0.4 - off * 900);
          g.rotation = ((p.rot + (1 - land) * 18 * (p.seed % 2 ? 1 : -1) + off * 30) * Math.PI) / 180;
          sp.scale.set(sc / RES);
          shadow.scale.set(sc / RES);
          shadow.position.set(6 + z * 38, 8 + z * 46); shadow.alpha = lerp(0.32, 0.16, z);
          g.alpha = clamp(dt / 0.05);
        }
        grain.texture = grains[Math.floor(t * 12) % 2];
        grain.width = w; grain.height = h;
        app.render();
      },
    };
  },
});
