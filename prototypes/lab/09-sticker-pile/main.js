// 09 Sticker pile — matter.js 0.20 physics, custom Canvas2D rendering of designed sticker chips.
// "A typical prompt: 9 tool calls" then "Your record: 64", chips dropping on the 8th/16th-note grid.
// Deterministic: fixed 1/120 s steps from a reset world, so seeking/looping/capture re-simulate exactly.
import Matter from 'matter-js';
import { lab, canvas, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { hit } from '../shared/grammar.js';
import { E, seg, stepper, rng, spring, clamp } from '../shared/motion.js';

const { Engine, Bodies, Composite, Body, Common } = Matter;
const DW = 1600, DH = 1000;
const JAR = { x: 1220, bottom: 930, w: 580, h: 720, wall: 26 };
const CHIP = { w: 118, h: 46 };
const FAMILIES = [
  ['READ', C.sky, C.ink], ['EDIT', C.tomato, C.paper], ['BASH', C.ink, C.lemon], ['GREP', C.lemon, C.ink],
  ['WRITE', C.pink, C.ink], ['SEARCH', C.mint, C.ink], ['TODO', C.violet, C.paper], ['FETCH', C.paper, C.cobalt],
];
// spawn schedule: 9 chips on 8th notes in bar 1; 64 chips on 16ths (two per 16th) in bars 3–4
const SPAWNS = [
  ...Array.from({ length: 9 }, (_, i) => ({ at: i * 0.25, phase: 0 })),
  ...Array.from({ length: 64 }, (_, i) => ({ at: 4 + Math.floor(i / 2) * 0.0625, phase: 1, side: i % 2 })),
];
const DOORS = [3.5, 7.45];

const events = [
  ...groove(4, { drop: [7, 15] }),
  ...SPAWNS.filter(s => s.phase === 0).map((s, i) => ({ beat: s.at * 2, type: 'snap', gain: 0.5 + i * 0.05 })),
  { beat: 7, type: 'riser', beats: 1, gain: 0.5 }, { beat: 7.5, type: 'snap' }, { beat: 7, type: 'stab', notes: [56, 60, 63], gain: 0.6 },
  ...Array.from({ length: 32 }, (_, i) => ({ beat: 8 + i * 0.125, type: 'hat', gain: 0.5 + (i / 32) * 0.6 })),
  { beat: 13, type: 'impact', gain: 1 }, { beat: 13, type: 'stab', notes: [65, 69, 72, 77] },
  { beat: 14.9, type: 'snap' }, { beat: 15, type: 'riser', beats: 1, gain: 0.5 },
];

lab({
  id: '09', title: 'Sticker pile', tool: 'matter.js 0.20 · fixed-step re-simulation · Canvas2D chips', bars: 4, events,
  holds: [2.5, 3.4, 6.0, 7.2],
  mount(stage, { size }) {
    const { ctx } = canvas(stage);
    // pre-render chip sprites (one per family) for crisp, cheap drawing
    const sprites = FAMILIES.map(([label, bg, fg]) => {
      const s = 2, pad = 10, c = document.createElement('canvas');
      c.width = (CHIP.w + pad * 2) * s; c.height = (CHIP.h + pad * 2) * s;
      const g = c.getContext('2d'); g.scale(s, s); g.translate(pad, pad);
      g.fillStyle = C.ink; g.beginPath(); g.roundRect(3, 4, CHIP.w, CHIP.h, CHIP.h / 2); g.fill();
      g.fillStyle = bg; g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.roundRect(0, 0, CHIP.w, CHIP.h, CHIP.h / 2); g.fill(); g.stroke();
      g.fillStyle = fg; g.font = '900 23px Anybody'; g.fontStretch = 'semi-expanded'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, CHIP.w / 2, CHIP.h / 2 + 1);
      return { c, pad };
    });

    let engine, chips, floor, spawned, doorsOpen;
    const reset = () => {
      Common._seed = 0; Common._nextId = 0;
      engine = Engine.create({ gravity: { y: 1.6 }, positionIterations: 8, velocityIterations: 6 });
      const { x, bottom, w, h, wall } = JAR;
      const walls = [
        Bodies.rectangle(x - w / 2 - wall / 2, bottom - h / 2, wall, h, { isStatic: true }),
        Bodies.rectangle(x + w / 2 + wall / 2, bottom - h / 2, wall, h, { isStatic: true }),
      ];
      floor = Bodies.rectangle(x, bottom + wall / 2, w + wall * 2, wall, { isStatic: true });
      Composite.add(engine.world, [...walls, floor]);
      chips = []; spawned = 0; doorsOpen = 0;
    };
    const r = rng(5);
    const jitter = SPAWNS.map(() => [r(), r(), r()]);
    const sim = stepper({
      h: 1 / 120, reset,
      step(h, now) {
        while (spawned < SPAWNS.length && SPAWNS[spawned].at <= now) {
          const s = SPAWNS[spawned], [a, b, c] = jitter[spawned];
          const x = JAR.x + (s.phase ? (s.side ? 1 : -1) * (60 + a * 150) : (a - 0.5) * 200);
          const body = Bodies.rectangle(x, JAR.bottom - JAR.h - 120 - b * 80, CHIP.w, CHIP.h, { chamfer: { radius: CHIP.h / 2 - 1 }, restitution: 0.25, friction: 0.4, density: 0.002 });
          Body.setAngle(body, (c - 0.5) * 1.6);
          Body.setVelocity(body, { x: (a - 0.5) * 4, y: 6 + b * 4 });
          Body.setAngularVelocity(body, (c - 0.5) * 0.3);
          body.plugin = { fam: spawned % FAMILIES.length, born: s.at };
          Composite.add(engine.world, body); chips.push(body); spawned++;
        }
        // trapdoor
        while (doorsOpen < DOORS.length && DOORS[doorsOpen] <= now) { Body.setPosition(floor, { x: JAR.x, y: 5000 }); doorsOpen++; }
        if (doorsOpen === 1 && now >= 3.95 && floor.position.y > 4000) { // close it again before the record pour
          chips.forEach(b => Composite.remove(engine.world, b)); chips = [];
          Body.setPosition(floor, { x: JAR.x, y: JAR.bottom + JAR.wall / 2 });
        }
        // the hit at 6.5: a kick from below pops the whole pile
        if (Math.abs(now - 6.5) < h / 2) chips.forEach((b, i) => Body.setVelocity(b, { x: b.velocity.x + (jitter[i][0] - 0.5) * 6, y: -14 - jitter[i][1] * 8 }));
        Engine.update(engine, h * 1000);
      },
    });

    const font = (px, st = 'normal') => { ctx.font = `900 ${px}px Anybody`; ctx.fontStretch = st; };
    return {
      update(t) {
        sim(t);
        const { w, h } = size;
        const fit = Math.min(w / DW, h / DH) * 1.0;
        const bigHit = hit(t, 6.5, { antic: 0.25, pull: 0.04, punch: 0.06, shake: 20, stop: 0.05 });
        ctx.save();
        ctx.fillStyle = t >= 4 ? C.cobalt : C.paper; ctx.fillRect(0, 0, w, h);
        if (bigHit.flash) { ctx.fillStyle = C.lemon; ctx.fillRect(0, 0, w, h); }
        ctx.translate(w / 2 + bigHit.x, h / 2 + bigHit.y); ctx.scale(fit * bigHit.scale, fit * bigHit.scale); ctx.translate(-DW / 2, -DH / 2);
        const phase = t < 4 ? 0 : 1;
        const fg = phase ? C.paper : C.ink;
        // left column type
        font(64, 'expanded'); ctx.fillStyle = fg; ctx.textBaseline = 'alphabetic';
        const intro = E.outExpo(seg(t, phase ? 4 : 0, (phase ? 4 : 0) + 0.4));
        ctx.globalAlpha = intro;
        ctx.fillText(phase ? 'YOUR RECORD:' : 'A TYPICAL PROMPT:', 90 - (1 - intro) * 60, 250);
        ctx.globalAlpha = 1;
        // live counter = chips spawned in this phase
        const n = SPAWNS.filter(s => s.phase === phase && s.at <= t).length;
        const last = SPAWNS.filter(s => s.phase === phase && s.at <= t).at(-1);
        const ch = last ? hit(t, last.at, { antic: 0, punch: phase ? 0.06 : 0.14, shake: 0, stop: 0.02 }) : { scale: 1 };
        const stamp = phase && t >= 6.5 ? hit(t, 6.5, { antic: 0, punch: 0.35, shake: 0, stop: 0.06 }) : null;
        ctx.save(); ctx.translate(90, 720); const k = (stamp ? stamp.scale : ch.scale); ctx.scale(k, k);
        font(phase ? 470 : 470, 'normal'); ctx.fillStyle = phase ? C.lemon : C.tomato; ctx.letterSpacing = '-20px';
        ctx.fillText(String(n), 0, 0); ctx.letterSpacing = '0px'; ctx.restore();
        font(58, 'expanded'); ctx.fillStyle = fg; ctx.fillText('TOOL CALLS', 96, 810);
        if (!phase && t >= 2.25) {
          const p = spring(t - 2.25, { freq: 2, zeta: 0.5 });
          ctx.save(); ctx.translate(96, 880); ctx.rotate(-0.04); ctx.scale(p, p);
          font(40, 'semi-expanded'); const tw = ctx.measureText('THAT’S THE MEDIAN').width + 36;
          ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(0, -36, tw, 54, 27); ctx.fill(); ctx.fillStyle = C.lemon; ctx.fillText('THAT’S THE MEDIAN', 18, 4); ctx.restore();
        }
        // jar
        const { x, bottom, w: jw, h: jh, wall } = JAR;
        ctx.fillStyle = phase ? 'rgba(255,255,255,.08)' : 'rgba(20,18,23,.05)';
        ctx.fillRect(x - jw / 2, bottom - jh, jw, jh);
        ctx.fillStyle = fg;
        ctx.fillRect(x - jw / 2 - wall, bottom - jh, wall, jh + wall);
        ctx.fillRect(x + jw / 2, bottom - jh, wall, jh + wall);
        const doorOpen = (t >= DOORS[0] && t < 3.95) || t >= DOORS[1];
        const da = doorOpen ? clamp(spring(t - (t >= DOORS[1] ? DOORS[1] : DOORS[0]), { freq: 2.5, zeta: 0.3 }) * 1.45, 0, 1.7) : 0;
        ctx.save(); ctx.translate(x - jw / 2, bottom); ctx.rotate(da); ctx.fillRect(0, 0, jw / 2, wall); ctx.restore();
        ctx.save(); ctx.translate(x + jw / 2, bottom); ctx.rotate(-da); ctx.fillRect(-jw / 2, 0, jw / 2, wall); ctx.restore();
        // chips
        for (const b of chips) {
          const s = sprites[b.plugin.fam];
          const pop = clamp((t - b.plugin.born) / 0.08);
          ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle); ctx.scale(pop, pop);
          ctx.drawImage(s.c, -CHIP.w / 2 - s.pad, -CHIP.h / 2 - s.pad, CHIP.w + s.pad * 2, CHIP.h + s.pad * 2);
          ctx.restore();
        }
        ctx.restore();
      },
    };
  },
});
