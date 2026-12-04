// 00 SKELETON — route-neutral timing animatic of SCRIPT.md (O1 + R1 + T1).
// Purpose: lock the beat grid, the hit placements and the one persistent object
// (the digit rack) before any route's art is applied. Placeholder palette only.
//
// Spine: the rack never leaves the screen:
//   2026 → 260 → (chip) → 820 → 295 → 1 → counter → 994 → [_]994 → 21:49 → … → 03:58

import { createStudy } from '../shared/stage.js';
import { layer, put, rack, reelPos, sampleDigits, words, cutIn, whip, after, antic, shake, step, at, F, E, clamp, spring, noise } from '../shared/kit.js';

const C = { ink: '#0d0d0d', orange: '#ff5a1f', blue: '#2335ff', yellow: '#ffe23d', night: '#0b1033', paper: '#f4efe6' };
const lerp = (a, b, p) => a + (b - a) * p;

createStudy({
  title: '00 skeleton',
  duration: 26,
  markers: [
    { t: at(3), label: 'Our turn' }, { t: at(5), label: 'BAR 5 HIT' }, { t: at(7), label: '≈ 994' },
    { t: at(9, 3), label: 'So close' }, { t: at(10), label: 'night' }, { t: at(12, 3), label: '03:58' },
  ],
  setup(stage, { W, H }) {
    const cx = W / 2, cy = H / 2;
    const ground = layer(stage, '', 'ground');
    const fill = layer(stage, '', 'fill');
    const wallL = layer(stage, '', 'wall');
    const wallR = layer(stage, '', 'wall');

    // ---- opening status line -------------------------------------------------
    const status = layer(stage, '<span class="spin">✻</span><span class="pre">Compacting </span><span class="hole"></span><span class="dots">…</span>', 'status');
    const spin = status.querySelector('.spin');
    const hole = status.querySelector('.hole');
    const dots = status.querySelector('.dots');
    const RACK0 = 0.25; // rack scale while it sits in the status line
    hole.style.display = 'inline-block';
    hole.style.width = 4 * 0.7 * 200 * RACK0 + 'px';

    const R = rack(stage, { n: 5, unit: 200, font: 'Dela', colonAt: 2 });
    const hugeDots = [0, 1, 2].map(() => layer(stage, '', '', { width: '64px', height: '64px', background: C.ink }));

    // ---- cards -------------------------------------------------------------
    const yourAgents = words(stage, 'Your agents did this', 'small', { fontSize: '96px' });
    const times = words(stage, 'times.', 'small', { fontSize: '120px' });
    const ourTurn = words(stage, 'Our turn.', '', { fontSize: '420px', color: C.orange });
    const sessions = layer(stage, 'sessions', 'label');
    const days = layer(stage, 'days', 'label');
    const summary = layer(stage, 'summary.', 'label');
    const kept = words(stage, 'We kept the good parts.', 'small', { fontSize: '44px', color: C.paper });
    const howMany = words(stage, 'How many', 'small', { fontSize: '90px', color: '#fff' });
    const hours = words(stage, 'hours', '', { fontSize: '520px', color: '#fff' });
    const withAgents = words(stage, 'with your agents?', 'small', { fontSize: '90px', color: '#fff' });
    const goOn = words(stage, 'Go on.', '', { fontSize: '300px', color: '#fff' });
    const guess = words(stage, 'Guess.', '', { fontSize: '300px', color: C.yellow });
    const higher1 = words(stage, 'Higher.', '', { fontSize: '340px', color: '#fff' });
    const higher2 = words(stage, 'Higher.', '', { fontSize: '620px', color: '#fff' });
    const approx = layer(stage, '≈', '', { fontFamily: 'Dela', fontSize: '200px', color: C.blue });
    const hoursTag = words(stage, 'hours', '', { fontSize: '200px', color: C.blue });
    const days41 = words(stage, 'That’s ≈ 41 days.', 'small', { fontSize: '96px', color: C.ink });
    const sixShort = words(stage, 'Six short of a thousand.', 'small', { fontSize: '72px', color: C.ink });
    const soClose = words(stage, 'So close.', '', { fontSize: '300px', color: C.ink });
    const oneMore = words(stage, 'One more night', 'small', { fontSize: '110px', color: C.yellow });
    const wouldHave = words(stage, 'would have done it.', 'small', { fontSize: '110px', color: C.yellow });
    const nightLike = words(stage, 'A night like this:', 'small', { fontSize: '64px', color: C.paper });
    const arrow = layer(stage, '→', '', { fontFamily: 'Dela', fontSize: '220px', color: C.yellow });
    const peakTick = layer(stage, '23:39 · peak prompt time', 'label', { color: C.orange, fontSize: '40px' });
    const talk = words(stage, 'We need to talk about 03:58.', 'small', { fontSize: '96px', color: C.paper });

    // ---- rack choreography data ------------------------------------------------
    // Counter under "hours" (8.0 → 12.0) lands on 994 exactly at the bar-7 downbeat.
    const counterVal = (t) => {
      const p = clamp((t - at(5)) / (at(7) - at(5)));
      return Math.min(994, Math.floor(994 * Math.pow(p, 1.6)));
    };
    const cDigits = sampleDigits(counterVal, at(5), at(7), (v) => [Math.floor(v / 100) % 10, Math.floor(v / 10) % 10, v % 10]);
    // Clock 21:49 (at 21.0) → 03:58 (slam at 23.0). Minutes since midnight of day 1.
    const m0 = 21 * 60 + 49, m1 = 24 * 60 + 3 * 60 + 58;
    const clockMin = (t) => {
      if (t < at(11, 3)) return m0;
      const p = clamp((t - at(11, 3)) / (at(12, 3) - at(11, 3)));
      // creep for a beat, then accelerate through midnight, brake into 03:58
      const e = p < 0.25 ? 0.04 * (p / 0.25) : 0.04 + 0.96 * E.inOutCubic((p - 0.25) / 0.75);
      return Math.round(lerp(m0, m1, e));
    };
    const clkDigits = sampleDigits(clockMin, at(11, 3), at(12, 3) + 0.01, (m) => {
      const hh = Math.floor(m / 60) % 24, mm = m % 60;
      return [Math.floor(hh / 10), hh % 10, Math.floor(mm / 10), mm % 10];
    });

    // Per-slot change lists across the film. Slots: [d0, d1, colon, d2, d3]
    const join = (...parts) => parts.flat();
    // slot-machine spin from 19.0, locking left→right on the 16ths before 21.0
    const spinTo = (from, target, lock) => {
      const out = []; let d = from;
      for (let tt = at(10, 3); tt < lock - 0.09; tt += 0.06) { d = (d + 1) % 10; out.push([tt, d]); }
      out.push([lock, target]);
      return out;
    };
    const d0 = join([[-1, 2]], spinTo(0, 2, at(11, 3) - 0.5), clkDigits[0].slice(1));
    const d1 = join([[-1, 0], [at(2, 2), 2], [at(3, 3), 8], [at(3, 4), 2], [at(5, 1), 0]],
      cDigits[0].slice(1).map(([t, d]) => [t, d]), spinTo(9, 1, at(11, 3) - 0.375), clkDigits[1].slice(1));
    const d2 = join([[-1, 2], [at(2, 2), 6], [at(3, 3), 2], [at(3, 4), 9], [at(4, 1), 5]],
      [[at(5, 1), 0]], cDigits[1].slice(1), spinTo(9, 4, at(11, 3) - 0.25), clkDigits[2].slice(1));
    const d3 = join([[-1, 6], [at(2, 2), 0], [at(3, 3), 0], [at(3, 4), 5], [at(4, 1), 1]],
      [[at(5, 1), 0]], cDigits[2].slice(1), spinTo(4, 9, at(11, 3) - 0.125), clkDigits[3].slice(1));
    const rate = (list, t) => { let n = 0; for (const [ct] of list) if (ct > t - 0.1 && ct <= t) n++; return n; };

    let measured = null;
    function measure() {
      const pre = status.querySelector('.pre');
      measured = { spinW: spin.offsetWidth, preW: pre.offsetWidth, holeW: hole.offsetWidth, h: status.offsetHeight };
    }

    return function render(t) {
      if (!measured || t < 1.1) measure();
      // ================= GROUND (hard cuts only; colour = chapter) =================
      const g = step(t, [[0, C.ink], [at(1, 3), C.orange], [at(3), C.ink], [at(3, 3), C.paper], [at(5), C.blue], [at(7), C.yellow], [at(9, 3), C.orange], [at(10), C.night]]);
      ground.style.background = g;

      // ================= OPENING: status line → dive =================
      const SX = 90, SY = 975; // status line left/centre-y
      const rackHome = { x: SX + measured.spinW + measured.preW + measured.holeW / 2, y: SY };
      const diveA = at(1, 2) + 0.2, diveB = at(1, 3); // 0.7 → 1.0
      const k = E.inExpo(clamp((t - diveA) / (diveB - diveA)));
      const pull = t < diveA && t > diveA - 0.2 ? 1 - 0.03 * E.inCubic((t - (diveA - 0.2)) / 0.2) : 1;
      const HERO = 2.6;
      const S = Math.exp(Math.log(HERO / RACK0) * k) * pull; // camera scale
      const Cx = lerp(rackHome.x, cx, k), Cy = lerp(rackHome.y, cy, k);
      if (t < diveB + F) {
        const left = Cx + S * (SX - rackHome.x);
        status.style.visibility = 'visible';
        status.style.color = C.paper;
        status.style.transform = `translate(${left}px, ${Cy - measured.h / 2 * S}px) scale(${S})`;
        status.style.transformOrigin = '0 0';
        spin.style.transform = `rotate(${Math.floor(t / (2 * F)) * 45}deg)`;
        dots.textContent = ['', '.', '..', '…'][Math.floor(t / 0.25) % 4];
        status.style.opacity = t < 2 * F ? '0' : '';
      } else status.style.visibility = 'hidden';

      // ================= RACK =================
      let rx = cx, ry = cy, rs = HERO, rColor = C.ink, rRot = 0;
      const spec = [
        { pos: reelPos(t, d0), w: 1 },
        { pos: reelPos(t, d1), w: 1 },
        { pos: 0, w: 0 },
        { pos: reelPos(t, d2), w: 1 },
        { pos: reelPos(t, d3), w: 1 },
      ];
      if (t < diveB) { rx = Cx; ry = Cy; rs = RACK0 * S; rColor = C.paper; }
      else if (t < at(2)) { rs = HERO * cutIn(t, diveB, { over: 0.1 }); }
      else if (t < at(3)) {
        // compaction: first slot squeezed out, digits roll to 260, slam on beat 3
        spec[0].w = 1 - E.inOutCubic(clamp((t - at(2)) / 0.4));
        const squeeze = t < at(2, 3) ? 1 - 0.18 * E.outCubic(clamp((t - at(2)) / 0.9)) : 1;
        rs = HERO * 1.25 * (t >= at(2, 3) ? cutIn(t, at(2, 3), { over: 0.16 }) : squeeze);
        ry = cy + 60;
        const [sx_, sy_] = shake(t, at(2, 3), 16);
        rx += sx_; ry += sy_;
      } else if (t < at(3, 3)) {
        spec[0].w = 0; // chip parked in the corner while "Our turn." owns the frame
        rs = 0.55; rx = W - 200; ry = H - 120; rColor = C.orange;
      } else if (t < at(5)) {
        spec[0].w = 0;
        if (t >= at(4, 1)) { spec[1].w = 1 - after(t, at(4, 1), 0.2, E.inOutCubic); spec[3].w = spec[1].w; }
        rs = (t < at(4) ? 1.6 : 2.4) * cutIn(t, step(t, [[0, at(3, 3)], [at(3, 4), at(3, 4)], [at(4), at(4)]]), { over: 0.1 });
        ry = cy - 40;
        rColor = C.ink;
        if (t > at(4, 4)) { // anticipation into bar 5: tremble
          const [a, b] = shake(t, at(4, 4), 6 * after(t, at(4, 4), 0.5), 0); rx += a; ry += b;
        }
      } else if (t < at(7)) {
        // counter under "HOURS", then riding the rising fill
        spec[0].w = 0;
        const sp = [rate(cDigits[0], t), rate(cDigits[1], t), rate(cDigits[2], t)];
        spec[1].blur = Math.min(8, sp[0] * 3); spec[3].blur = Math.min(10, sp[1] * 2); spec[4].blur = Math.min(14, sp[2] * 1.2);
        rs = 0.9; rColor = '#fff';
        ry = H - 150;
        const fillTop = H - fillLevel(t);
        if (t >= at(6, 3)) { ry = Math.min(H - 150, fillTop - 110); rColor = C.blue; rs = lerp(0.9, 1.3, after(t, at(6, 3), 1)); }
      } else if (t < at(10)) {
        // ≈ 994 hero
        spec[0].w = 0;
        const a = antic(t, at(7), { len: 0.001, over: 0.22 });
        rs = 3.0 * (t < at(7) + 2 * F ? 1.16 : a); // 2-frame hitstop on the peak
        ry = cy - 30; rColor = C.blue;
        if (t >= at(8)) { ry = lerp(cy - 30, cy - 120, whip(t, at(8), 3 * F, E.outCubic)); rs = 3.0; }
        if (t >= at(8, 3)) rs = 3.0 * (1 + 0.025 * Math.exp(-((t - at(8, 3)) % 0.5) * 9)); // beat breathing on the hold
        if (t >= at(9)) { spec[0].w = E.outBack(clamp((t - at(9)) / 0.25)); spec[0].empty = true; rx = cx - 40; }
        if (t >= at(9, 3)) {
          // "So close.": punch in on the empty thousands slot; the last reel strains and fails
          spec[0].empty = true; spec[0].w = 1;
          const z = cutIn(t, at(9, 3), { over: 0.08 });
          rs = 4.4 * z; rx = cx + 380; ry = cy + 200; rColor = C.ink;
          const strain = (tt) => Math.max(0, Math.sin(Math.PI * clamp(tt / 0.4))) * 0.42;
          spec[4].pos = 4 + strain(t - at(9, 4)) + strain(t - at(9, 3) - 0.1) * 0.5;
        }
        const [sx_, sy_] = shake(t, at(7), 26);
        rx += sx_; ry += sy_;
      } else {
        // night: 994 becomes a clock
        spec[0].w = 1; spec[0].empty = t < at(10, 3);
        spec[2].w = after(t, at(10, 3), 0.5, E.inOutCubic);
        [[0, d0], [1, d1], [3, d2], [4, d3]].forEach(([i, l]) => (spec[i].blur = t > at(10, 3) && t < at(11, 3) ? Math.min(9, rate(l, t) * 4) : 0));
        rColor = C.yellow;
        rs = 2.6; ry = cy;
        if (t >= at(11, 3)) { rs = 2.6 * cutIn(t, at(11, 3), { over: 0.08 }); rx = cx - 90; }
        if (t >= at(12, 1)) {
          const sp2 = [0, 1, 3, 4].map((i, k) => Math.min(10, rate(clkDigits[k], t) * (k > 1 ? 1.5 : 3)));
          [0, 1, 3, 4].forEach((i, k) => (spec[i].blur = sp2[k]));
        }
        if (t >= at(12, 3)) { // SLAM 03:58
          rs = 3.6 * (t < at(12, 3) + 2 * F ? 1.18 : antic(t, at(12, 3), { len: 0.001, over: 0.18 }));
          rx = cx; ry = cy - 80;
          const [a, b] = shake(t, at(12, 3), 28); rx += a; ry += b;
        }
      }
      R.root.style.color = rColor;
      R.draw(spec);
      put(R.root, { x: rx, y: ry, s: rs, r: rRot });

      // hugeDots: ellipsis after the dive, one per eighth
      hugeDots.forEach((d, i) => {
        const on = t >= diveB && t < at(2) && Math.floor((t - diveB) / 0.25) % 4 > i;
        put(d, { x: cx + 330 + i * 110, y: cy + 230, vis: on });
      });

      // ================= BAR 2 =================
      const yaOn = live(t, at(2), at(3));
      yourAgents.ws.forEach((w, i) => (w.style.opacity = t >= at(2) + i * 0.25 ? '1' : '0'));
      put(yourAgents, { x: cx - 360, y: 170, vis: yaOn, s: cutIn(t, at(2), { over: 0.06 }) });
      put(times, { x: cx + 610, y: cy + 260, vis: live(t, at(2, 4), at(3)), s: cutIn(t, at(2, 4)) });

      // ================= BAR 3: Our turn. / vice =================
      put(ourTurn, { x: cx, y: cy, vis: live(t, at(3), at(3, 3)), s: cutIn(t, at(3), { over: 0.1 }) * (1 + 0.04 * after(t, at(3), 1)) });
      const wallW = t < at(3, 3) ? 0 : step(t, [[at(3, 3), 260], [at(3, 4), 520], [at(4), 760], [at(4, 4), 760]]);
      const wallSpring = (base, a) => base + (t >= a ? 40 * (1 - spring(t - a, { freq: 4, zeta: 0.4 })) : 0);
      let ww = wallW;
      for (const a of [at(3, 3), at(3, 4), at(4)]) if (t >= a && t < a + 0.5) ww = wallSpring(wallW, a);
      if (t >= at(4, 4)) ww = 760 + 70 * E.inCubic(clamp((t - at(4, 4)) / 0.5)); // anticipation squeeze
      if (t >= at(5)) ww = (760 + 70) * (1 - E.outExpo(clamp((t - at(5)) / 0.35))); // blast open
      if (t >= at(5) + 0.4) ww = 0;
      wallL.style.width = ww + 'px'; wallR.style.width = ww + 'px'; wallR.style.left = W - ww + 'px';
      wallL.style.background = wallR.style.background = C.ink;
      put(sessions, { x: cx, y: cy + 200, vis: live(t, at(3, 3), at(3, 4)), s: cutIn(t, at(3, 3)) });
      put(days, { x: cx, y: cy + 200, vis: live(t, at(3, 4), at(4)), s: cutIn(t, at(3, 4)) });
      put(summary, { x: cx, y: cy + 230, vis: live(t, at(4), at(5)), s: cutIn(t, at(4)) });
      put(kept, { x: 380, y: H - 90, vis: live(t, at(4, 3), at(5)), s: 1 });

      // ================= BAR 5–6: the question =================
      put(howMany, { x: cx, y: 150, vis: live(t, at(5), at(6)), s: cutIn(t, at(5)) });
      put(hours, { x: cx, y: cy - 10, vis: live(t, at(5), at(6)), s: cutIn(t, at(5), { over: 0.2 }) * (1 + 0.05 * after(t, at(5), 2, E.linear)) });
      put(withAgents, { x: cx, y: cy + 250, vis: live(t, at(5, 2), at(6)), s: cutIn(t, at(5, 2)) });
      put(goOn, { x: cx - 300, y: cy - 150, r: -6, vis: live(t, at(6), at(6, 3)), s: cutIn(t, at(6)) });
      put(guess, { x: cx + 260, y: cy + 120, r: -6, vis: live(t, at(6, 2), at(6, 3)), s: cutIn(t, at(6, 2)) });
      put(higher1, { x: cx, y: cy - 120, vis: live(t, at(6, 3), at(6, 4)), s: cutIn(t, at(6, 3), { over: 0.12 }) });
      put(higher2, { x: cx, y: cy - 140, vis: live(t, at(6, 4), at(7)), s: cutIn(t, at(6, 4), { over: 0.12 }) * (1 + 0.1 * after(t, at(6, 4), 0.5, E.inCubic)) });
      const fl = fillLevel(t);
      fill.style.height = fl + 'px';
      fill.style.visibility = t >= at(6, 3) && t < at(7) ? 'visible' : 'hidden';

      // ================= BAR 7–9: ≈ 994 =================
      const heroOn = live(t, at(7), at(9, 3));
      const rw = 3 * 0.7 * 200 * rs;
      put(approx, { x: rx - rw / 2 - 150, y: ry - 80, vis: heroOn && t < at(9), s: cutIn(t, at(7, 2)) });
      put(hoursTag, { x: rx + rw / 2 - 150, y: ry + 360, vis: heroOn && t < at(9), s: cutIn(t, at(7, 2)) });
      put(days41, { x: cx, y: H - 120, vis: live(t, at(8), at(9)), s: cutIn(t, at(8)) });
      put(sixShort, { x: cx, y: H - 110, vis: live(t, at(9), at(9, 3)), s: cutIn(t, at(9)) });
      put(soClose, { x: 560, y: 260, r: -4, vis: live(t, at(9, 3), at(10)), s: cutIn(t, at(9, 3), { over: 0.2 }) });

      // ================= BAR 10–12: the night =================
      put(oneMore, { x: cx, y: 170, vis: live(t, at(10), at(11)), s: cutIn(t, at(10)) });
      put(wouldHave, { x: cx, y: H - 170, vis: live(t, at(10, 3), at(11)), s: cutIn(t, at(10, 3)) });
      put(nightLike, { x: cx - 520, y: 200, vis: live(t, at(11), at(12, 3)), s: cutIn(t, at(11)) });
      put(arrow, { vis: live(t, at(11, 3), at(12, 3)), s: cutIn(t, at(11, 3)), x: cx + 700 + 30 * Math.sin(t * Math.PI * 4), y: cy });
      const m = clockMin(t);
      put(peakTick, { x: cx, y: cy + 300, vis: t >= at(12) && m >= 23 * 60 + 39 && m < 24 * 60 + 20, s: 1 });
      put(talk, { x: cx, y: H - 170, vis: t >= at(12, 4), s: cutIn(t, at(12, 4), { over: 0.06 }) });
    };

    function fillLevel(t) {
      if (t < at(6, 3)) return 0;
      // riser: two-stage climb on the two "Higher." beats, top at the bar-7 downbeat
      const a = E.outCubic(clamp((t - at(6, 3)) / 0.5)) * 0.35;
      const b = E.inQuad(clamp((t - at(6, 4)) / 0.5)) * 0.65;
      return (a + b) * H;
    }
  },
});

function live(t, a, b) { return t >= a && t < b; }
