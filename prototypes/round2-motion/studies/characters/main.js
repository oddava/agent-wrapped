// CHARACTERS — performance study of the Coauthors acting out the 24 s sequence.
// Rig: prototypes/round2-characters/cast.js (designer's SVG parts, posed per frame).
// Music: Shortcut Parade (180 BPM; anchors 8 / 12 / 18 / 23 s; character stabs from its cue sheet).
//
// Intensity curve (owner note): quiet, precise opening → rising tension under the guess →
// ONE maximum hit at 12.0 → deadpan laugh at 17.0 → hushed night → precise shutter at 23.0.
// Timing: character poses on 2s (12 fps, anime limited animation); type, camera, numerals on 1s.
// Smears + impact frames are reserved for 12.0 only.

import { createStudy } from '../shared/stage.js';
import { E, clamp, spring, noise } from '../shared/kit.js';
import { agent, userCursor, COLORWAYS } from '/prototypes/round2-characters/cast.js';
import { text, defs, rail, brand, numeral, measure, INK, PAPER, INKS } from '/prototypes/round2-characters/kit.js';

const lerp = (a, b, p) => a + (b - a) * p;
const live = (t, a, b) => t >= a && t < b;
const on2 = (t) => Math.floor(t * 12 + 1e-6) / 12; // hold each pose for 2 frames at 24 fps
const sp = (t, a, o) => (t < a ? 0 : spring(t - a, o));
const seg = (t, a, b, e = E.inOutCubic) => e(clamp((t - a) / (b - a)));
const NOCT = COLORWAYS.Nocturnal.fork;
const BEAT = 60 / 180;

// cue-sheet stabs (shortcut-parade.cues.json) — the acting lands on these
const STAB = { grepIn: 0.667, patchIn: 1.5, card260: 2.0, ourTurn: 4.0, s820: 5.0, s295: 5.5, one: 6.0, pickup: 7.5, hit: 8.0, tap: 9.5, guess: 10.0, hi1: 11.0, hi2: 11.5, reveal: 12.0, days: 14.0, six: 16.0, close: 17.0, night: 18.0, clock: 21.0, tick1: 22.0, tick2: 22.5, tick3: 22.833, shutter: 23.0 };
const STOPS = [[7.79, 8.0], [11.92, 12.0], [16.965, 17.0], [17.975, 18.0], [22.942, 23.0]];
const stopAt = (t) => STOPS.find(([a, b]) => t >= a && t < b);

// a hop that LANDS on beat a (take-off dur before), with 2-frame landing squash
function hopLand(t, a, h = 120, dur = 0.333) {
  const p = (t - (a - dur)) / dur;
  if (p < -0.25 || t > a + 0.25) return { hop: 0, sx: 1, sy: 1 };
  if (p < 0) { const k = (p + 0.25) / 0.25; return { hop: 0, sx: 1 + 0.12 * k, sy: 1 - 0.14 * k }; } // crouch (anticipation)
  if (p < 1) return { hop: h * Math.sin(Math.PI * p), sx: 0.94, sy: 1.08 }; // stretch in the air
  const k = 1 - clamp((t - a) / 0.167); // squash on land, recovers over 2 drawings
  return { hop: 0, sx: 1 + 0.16 * k, sy: 1 - 0.18 * k };
}
const blinkAt = (t, seeds) => seeds.some((s) => t >= s && t < s + 0.084);

createStudy({
  title: 'characters · performance study',
  duration: 26,
  markers: Object.entries(STAB).map(([k, v]) => ({ t: v, label: k })),
  setup(stage, { W, H }) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.innerHTML = defs() + `<rect id="bg" width="${W}" height="${H}"/><g id="cam"><g id="content"></g></g><rect id="flash" width="${W}" height="${H}" fill="#fff" opacity="0"/>`;
    stage.appendChild(svg);
    // grain overlay (separate, re-seeded at 12 fps; frozen during musical stops)
    const gsvg = document.createElementNS(NS, 'svg');
    gsvg.setAttribute('viewBox', `0 0 ${W} ${H}`); gsvg.setAttribute('width', W); gsvg.setAttribute('height', H);
    gsvg.style.mixBlendMode = 'multiply'; gsvg.style.pointerEvents = 'none';
    gsvg.innerHTML = `<filter id="g2" x="0" y="0" width="100%" height="100%"><feTurbulence id="turb" type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7"/><feColorMatrix type="matrix" values="0 0 0 0 0.08  0 0 0 0 0.08  0 0 0 0 0.1  0 0 0 -2.4 1.35"/></filter><rect width="${W}" height="${H}" filter="url(#g2)" opacity="0.45"/>`;
    stage.appendChild(gsvg);
    const bg = svg.querySelector('#bg'), cam = svg.querySelector('#cam'), content = svg.querySelector('#content'), flash = svg.querySelector('#flash');
    const turb = gsvg.querySelector('#turb');

    let M = null; // measurements after fonts load
    const ready = (async () => {
      await document.fonts.load("900 100px Archivo"); await document.fonts.load('40px Dela'); await document.fonts.load('500 25px Martian');
      await document.fonts.ready;
      const yw = measure('2026', { f: 'arch', size: 100, wdth: 125, wght: 900, ls: -0.04 });
      M = {
        comp: measure('Compacting', { f: 'arch', size: 196, wdth: 112, wght: 900, ls: -0.03 }),
        guess: measure('Guess.', { f: 'arch', size: 236, wdth: 125, wght: 900, ls: -0.03 }),
        ysz: ((W - 140 + 60) / yw) * 100,
      };
    })();

    // ---------------------------------------------------------------- A · OPENING (0–8)
    function opening(t, tq) {
      let s = brand(64, 76);
      // headline slot: one place, swapped on the stabs (a single graphic system)
      const hl = t < STAB.ourTurn ? 'Compacting' : t < STAB.s820 ? 'Our turn.' : t < STAB.s295 ? '820 sessions.' : t < STAB.one ? '295 days.' : 'One summary.';
      const typed = t < STAB.ourTurn ? hl.slice(0, Math.floor(tq / (2 / 24)) + 1) : hl;
      s += text(60, 300, typed, { f: 'arch', size: 196, wdth: 112, wght: 900, ls: -0.03 });
      if (t < STAB.ourTurn && typed.length === hl.length) {
        const k = Math.floor(t / BEAT) % 3; // ellipsis = three cursor blocks cycling on the beat
        [0, 1, 2].forEach((i) => { s += `<rect x="${60 + M.comp + 26 + i * 58}" y="260" width="36" height="40" fill="${INK}" opacity="${i === k ? 1 : 0.18}"/>`; });
      }
      if (t >= 0.667 && t < STAB.ourTurn) s += text(66, 374, '/compact 2026'.slice(0, Math.floor((t - 0.667) / (1 / 24))), { f: 'mono', size: 25, wght: 500 });
      if (t >= STAB.card260 && t < STAB.ourTurn) {
        const words = ['Your', 'agents', 'did', 'this', '260', 'times.'];
        const n = Math.min(words.length, 1 + Math.floor((t - STAB.card260) / (BEAT / 2)));
        s += text(66, 450, words.slice(0, n).join(' '), { f: 'arch', size: 60, wdth: 100, wght: 800 });
      }
      // the year, squashed flat by stomps. sy target per stomp (hard steps, sprung)
      const base = 1046;
      const stomps = [[2.667, 0.62], [3.333, 0.44], [STAB.s820, 0.3], [STAB.s295, 0.18], [STAB.one, 0.035]];
      let sy = 0.78, prev = 0.78;
      for (const [a, v] of stomps) if (t >= a) { prev = sy; sy = v; }
      const lastA = stomps.filter(([a]) => t >= a).pop();
      if (lastA) sy = lerp(prev, sy, Math.min(1.08, sp(t, lastA[0], { freq: 4, zeta: 0.5 }))); // overshoot flatter, settle
      const rise = t < STAB.card260 ? 360 : 360 * (1 - seg(t, STAB.card260, STAB.card260 + 0.25, E.outCubic));
      const capH = M.ysz * 0.72 * 0.5; // flattened frame proportion
      const syAbs = (640 / M.ysz) * 1.0 * sy;
      // misregistration: pink plate drifts during the riser, freezes in the stop, snaps on 8.0
      let mis = 12;
      if (t >= 7.24) mis = 12 + 40 * E.inQuad(clamp((Math.min(t, 7.79) - 7.24) / 0.55));
      s += text(-30 + mis, base + 10 + rise + mis * 0.4, '2026', { f: 'arch', size: M.ysz, wdth: 125, wght: 900, ls: -0.04, fill: INKS.pink, sy: syAbs });
      s += text(-30, base + rise, '2026', { f: 'arch', size: M.ysz, wdth: 125, wght: 900, ls: -0.04, fill: INK, sy: syAbs });
      const top = base + rise - M.ysz * 0.73 * syAbs; // feet line on top of the year

      // the crew
      const xs = { grep: 330, patch: 640, bash: 980, todo: 1290, fork: 1600 };
      const stompBeats = [2.667, 3.333, STAB.s820, STAB.s295, STAB.one];
      const stompPose = (tt, k = 1) => { // everyone stomps together; the last one is the big one
        let r = { hop: 0, sx: 1, sy: 1 };
        for (const a of stompBeats) { const h = hopLand(tt, a, a === STAB.one ? 170 : 90 * k, a === STAB.one ? 0.5 : 0.333); if (h.hop || h.sx !== 1) r = h; }
        return r;
      };
      const lookCam = t >= STAB.ourTurn && t < STAB.s820; // "Our turn." everyone faces the viewer, held
      const crouch = t >= STAB.pickup ? 1 : t >= 7.24 ? 0.5 : 0; // anticipation into the stop
      const cr = (o) => crouch ? { ...o, sx: (o.sx || 1) * (1 + 0.1 * crouch), sy: (o.sy || 1) * (1 - 0.14 * crouch), armL: -20, armR: -20, expr: 'wide' } : o;
      const blink = blinkAt(tq, [4.5, 6.5, 6.583]);
      const expr = (e) => (blink ? 'blink' : e);

      // GREP: peeks up over the "2" on the first stab (head first), then rides the year
      if (t >= STAB.grepIn) {
        const peek = t < STAB.card260 ? lerp(140, 0, sp(tq, STAB.grepIn, { freq: 3, zeta: 0.6 })) : 0;
        const st = t >= STAB.card260 ? stompPose(tq) : { hop: 0, sx: 1, sy: 1 };
        s += agent('grep', cr({ x: xs.grep, y: top + 6 + peek, s: 0.62, lean: lookCam ? 0 : t < STAB.card260 ? 6 : 24, armL: t < STAB.card260 ? 20 : 150, armR: t < STAB.card260 ? 20 : 150, expr: expr(lookCam ? 'neutral' : t < STAB.card260 ? 'suspicious' : 'determined'), view: lookCam ? 'front' : '3q', ...st }));
      }
      // PATCH: plops onto the "0" on the second stab
      if (t >= STAB.patchIn) {
        const drop = t < STAB.patchIn + 0.25 ? lerp(-420, 0, E.inQuad(clamp((tq - STAB.patchIn) / 0.167))) : 0;
        const land = hopLand(tq, STAB.patchIn + 0.167, 0, 0.001);
        const st = t >= STAB.card260 ? stompPose(tq) : land;
        s += agent('patch', cr({ x: xs.patch, y: top + 4 + drop, s: 0.74, expr: expr(lookCam ? 'neutral' : 'determined'), armL: 70, armR: 70, ...st }));
      }
      // the rest ride up with the year on 2.0; BASH arrives airborne (cut on action)
      if (t >= STAB.card260) {
        const bashAir = t < 2.5 ? lerp(230, 0, E.inQuad(clamp((tq - 2.0) / 0.5))) : 0;
        const st = stompPose(tq, 1.2);
        s += agent('bash', cr({ x: xs.bash, y: top - bashAir, s: 0.62, lean: lookCam ? 0 : -14, armL: bashAir > 0 ? 160 : 60, armR: bashAir > 0 ? 160 : 60, expr: expr(lookCam ? 'neutral' : 'triumph'), ...st, hop: st.hop + 0 }));
        s += agent('todo', cr({ x: xs.todo, y: top + 6, s: 0.62, expr: expr(lookCam ? 'neutral' : t > STAB.one ? 'content' : 'thinking'), t: Math.floor(t / BEAT), armL: 20, armR: 20, ...stompPose(tq) }));
        s += agent('fork', cr({ x: xs.fork, y: top + 6, s: 0.6, expr: expr(lookCam ? 'neutral' : 'smug'), lean: lookCam ? 0 : -8, armL: 6, armR: 6, ...stompPose(tq) }));
      }
      s += rail(W, H, { jp: '圧縮中', idx: '01' });
      return { bg: PAPER, s };
    }

    // ---------------------------------------------------------------- B · THE GUESS (8–12)
    function guess(t, tq) {
      let s = brand(64, 76, PAPER);
      const tension = t >= 10.87 ? E.inQuad(clamp((Math.min(t, 11.92) - 10.87) / 1.05)) : 0;
      const mis = 4 + 30 * tension; // the headline's pink plate drifts out of register
      const big = (str, x, y, size) => text(x + mis, y + mis * 0.5, str, { f: 'arch', size, wdth: 125, wght: 900, ls: -0.03, fill: INKS.pink }) + text(x, y, str, { f: 'arch', size, wdth: 125, wght: 900, ls: -0.03, fill: PAPER });
      if (t < STAB.guess) {
        s += big('How many', 60, 340, 236);
        s += big('hours?', 60, 580, 236);
      } else if (t < STAB.hi1) {
        s += big('Go on.', 60, 340, 236);
        if (t >= STAB.guess + BEAT) {
          s += big('Guess.', 60, 580, 236);
          s += userCursor(60 + M.guess + 24, 580, 176, Math.floor((t - STAB.guess) / BEAT) % 2 === 0, INKS.pink); // the user is the cursor
        }
      } else if (t < STAB.hi2) {
        s += big('Higher.', 60, 400, 250 * (1 + 0.05 * (1 - sp(t, STAB.hi1, { freq: 4, zeta: 0.5 }))));
      } else {
        s += big('Higher.', 60, 400, 250) + big('Higher.', 300, 690, 330 * (1 + 0.06 * (1 - sp(t, STAB.hi2, { freq: 4, zeta: 0.5 }))));
      }
      s += text(66, t < STAB.hi1 ? 680 : 1000, 'How many hours with your agents?', { f: 'arch', size: 40, wdth: 100, wght: 700, fill: PAPER, op: 0.85 });

      // the crew lands from the cut (cut on action), then waits on the user with spinner eyes
      const xs = { grep: 1080, patch: 1260, bash: 1440, todo: 1600, fork: 1740 };
      let y = 1010;
      // Higher: the whole row is lifted twice; the second lift stretches them
      y -= 60 * sp(tq, STAB.hi1, { freq: 3.2, zeta: 0.55 }) + 90 * sp(tq, STAB.hi2, { freq: 3.2, zeta: 0.5 });
      const land = (id, delay) => {
        const a = STAB.hit + 0.25 + delay;
        if (tq < a) { const p = clamp((tq - STAB.hit) / (a - STAB.hit)); return { hop: 220 * (1 - p * p), sx: 0.92, sy: 1.1, armL: 160, armR: 160 }; }
        return hopLand(tq, a, 0, 0.001);
      };
      const waiting = t >= STAB.guess; // they turn to the cursor
      const lookC = waiting ? -1 : 0;
      const wide = t >= 11.92; // the stop: eyes wide, frozen
      const thinkT = Math.floor(t / BEAT);
      const stretch = t >= STAB.hi2 ? { sy: 1.06, sx: 0.96 } : {};
      s += agent('grep', { x: xs.grep, y, s: 0.5, expr: wide ? 'wide' : t >= STAB.tap && t < STAB.guess ? 'thinking' : 'wide', t: thinkT, lean: waiting ? -6 : 10, view: '3q', flip: waiting, armR: t >= STAB.tap && t < STAB.guess ? 150 : 10, ...land('grep', 0), ...stretch });
      s += agent('patch', { x: xs.patch, y, s: 0.5, expr: wide ? 'wide' : 'neutral', look: lookC, ...land('patch', 1 / 12), ...stretch });
      // BASH: impatient foot taps on the beats while waiting
      const tap = waiting && t < STAB.hi1 ? (Math.floor((t - STAB.guess) / (BEAT)) % 2 === 1 ? 10 : 0) : 0;
      s += agent('bash', { x: xs.bash, y, s: 0.5, expr: wide ? 'wide' : 'determined', lean: 8, legL: tap, look: lookC, ...land('bash', 2 / 12), ...stretch });
      s += agent('todo', { x: xs.todo, y, s: 0.48, expr: wide ? 'wide' : 'thinking', t: thinkT, look: lookC, wobble: t >= STAB.hi1 ? [0, -10, -24].map((v) => v * Math.sin(t * 9)) : [0, 0, 0], ...land('todo', 1 / 12), ...stretch });
      s += agent('fork', { x: xs.fork, y, s: 0.5, expr: wide ? 'wide' : 'neutral', look: lookC, ...land('fork', 3 / 12), ...stretch });
      s += rail(W, H, { jp: '何時間', idx: '06', fg: PAPER });
      return { bg: INK, s };
    }

    // ---------------------------------------------------------------- C · ≈ 994 (12–18)
    function reveal(t, tq) {
      let s = brand(64, 76, PAPER);
      const dt = t - STAB.reveal;
      // impact frames (on ones): 2 frames of flat silhouettes, then full colour
      const impact = dt < 1 / 30 ? 1 : dt < 2 / 30 ? 2 : 0;
      const close = t >= STAB.close;
      // number: enters oversized (bleeds both edges) and settles; plates slide INTO register
      let size = 820 * (1 + 0.14 * (1 - sp(t, STAB.reveal, { freq: 2.2, zeta: 0.42 })));
      let base = 930;
      let xShift = 0;
      if (t >= STAB.six) { xShift = -60 * seg(t, STAB.six, STAB.six + 0.3); }
      if (close) { size = 820 * 1.25; base = 1000; xShift = -380; } // punch in on the 4 for "So close."
      const nw = numeral('994', 0, 0, size).width;
      const x = (W - 140 - nw) / 2 + 30 + xShift;
      const reg = 1 - sp(t, STAB.reveal, { freq: 3, zeta: 0.5 }); // 1 = far out of register
      const ox = 16 + 70 * reg, oy = 14 + 46 * reg;
      const silC = impact === 1 ? INK : impact === 2 ? INKS.yellow : null;
      if (!impact) s += numeral('994', x + ox, base + oy, size, { fill: INKS.yellow }).svg;
      const n = numeral('994', x, base, size, { fill: silC || INKS.pink });
      s += n.svg;
      const [d1, d2, d4] = n.boxes;
      const hH = d1.bottom - d1.top;
      if (!impact && !close) s += numeral('≈', 40, 300, 330, { fill: INKS.yellow }).svg;
      // caption waits one beat-and-a-bit (number first, words second)
      if (t >= 12.667 && !close) s += text(W - 170, 1050, 'hours', { f: 'arch', size: 118, wdth: 125, wght: 900, fill: PAPER, anchor: 'end', ls: -0.02 });
      if (t >= STAB.days && t < STAB.six) {
        s += text(64, 1004, 'That’s ≈ 41 days.', { f: 'arch', size: 40, wdth: 112, wght: 900, fill: PAPER });
        const lit = Math.min(41, Math.floor((t - STAB.days) * 60)); // the counting keeps going during the celebration
        for (let i = 0; i < 41; i++) s += `<rect x="${66 + i * 13}" y="1024" width="9" height="18" fill="${PAPER}" opacity="${i < lit ? 1 : 0.2}"/>`;
      }
      if (t >= STAB.six && !close) s += text(64, 1004, 'Six short of a thousand.', { f: 'arch', size: 48, wdth: 112, wght: 900, fill: PAPER });
      if (close) s += text(64, 230, 'So close.', { f: 'arch', size: 200, wdth: 125, wght: 900, ls: -0.03, fill: PAPER });

      // crew: burst poses from the designer's keyframe, arriving on the hit
      const sil = silC ? { silhouette: silC } : {};
      const look6 = t >= STAB.six && !close ? 1 : 0;
      const deflate = close ? { sy: 0.9, sx: 1.04 } : {};
      const ex = (e) => (close ? 'sleepy' : t >= STAB.six ? 'suspicious' : e);
      // PATCH pops out of the 9's counter (arrives 1 drawing late: overlap)
      const pp = sp(tq, 12.083, { freq: 3, zeta: 0.45 });
      s += agent('patch', { x: d1.cx - 8, y: d1.top + hH * 0.47 + 60 * (1 - pp), s: 0.36, expr: ex('wide'), mouth: close ? 'flat' : 'o', armL: 150, armR: 150, look: look6, ...sil, ...deflate });
      // BASH: launched on the hit, hangs in the air (anime hang time), lands on the 9 at 12.667
      let bashHop = 120, bashSm = {};
      if (dt < 0.1 && !impact) bashSm = { sx: 0.6, sy: 1.6 }; // smear drawing on the launch
      if (t >= 12.667) { const l = hopLand(tq, 12.667, 0, 0.001); bashHop = 0; bashSm = l; }
      else bashHop = 120 + 30 * Math.sin(clamp(dt / 0.667) * Math.PI);
      if (close) bashSm = { ...deflate };
      s += agent('bash', { x: d2.cx + 10, y: d2.top + 4, s: 0.5, hop: bashHop, armL: t >= 12.667 ? 40 : 168, armR: t >= 12.667 ? 40 : 168, legL: t >= 12.667 ? 0 : 22, legR: t >= 12.667 ? 0 : 6, expr: close ? 'error' : t >= STAB.six ? 'suspicious' : 'triumph', mouth: close ? 'wobble' : undefined, lean: 8, look: look6, ...sil, ...bashSm });
      if (dt >= 1 / 15 && dt < 0.2) for (const k of [1, 2]) s += agent('bash', { x: d2.cx + 10, y: d2.top + 4 + k * 70, s: 0.5, hop: bashHop, silhouette: INKS.red, opacity: 0.35 / k, sx: 0.8, sy: 1.3 }); // smear ghosts
      // TODO: panic wobble on 2s, checks a box on the 41-days stab
      const wob = t < STAB.days ? [-12, 30, -34].map((v, i) => v * Math.cos(on2(t) * 10 + i)) : [0, 0, 0];
      s += agent('todo', { x: d2.cx - 150, y: d2.top + 44, s: 0.44, expr: t >= STAB.days && t < STAB.days + 0.5 ? 'triumph' : ex('panic'), wobble: wob, lean: -14, armL: 130, armR: t >= STAB.days && t < STAB.six ? 60 : 150, look: look6, ...sil, ...deflate });
      // FORK: unbothered on top of the 4; the one smug hold in the shot
      s += agent('fork', { x: d4.x0 + (d4.x1 - d4.x0) * 0.66, y: d4.top + 2, s: 0.46, expr: close ? 'blink' : 'smug', lean: -10, look: look6, ...sil, ...deflate });
      // GREP: wide-eyed at the base; on "Six short" leans in to inspect the gap
      s += agent('grep', { x: d2.cx + 150, y: base, s: 0.62, expr: ex('wide'), lean: t >= STAB.six && !close ? 18 : -16, view: '3q', armL: 20, armR: t >= STAB.six ? 120 : 40, ...sil, ...deflate });
      s += rail(W, H, { jp: '約九九四時間', idx: '07', fg: PAPER, bg: impact ? null : INKS.blue });
      return { bg: impact === 1 ? INKS.yellow : impact === 2 ? INK : INKS.blue, s };
    }

    // ---------------------------------------------------------------- D · THE NIGHT (18–26)
    const m0 = 21 * 60 + 49, m1 = 27 * 60 + 58;
    function clockMin(t) {
      if (t < STAB.clock) return m0;
      // runs, catches on each tick (dry ticks tighten the count), slams on the shutter
      const keys = [[21.0, m0], [22.0, 23 * 60 + 39], [22.5, 25 * 60 + 12], [22.833, 27 * 60 + 20], [23.0, m1]];
      for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return Math.round(lerp(keys[i - 1][1], keys[i][1], E.outCubic((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))));
      return m1;
    }
    const fmt = (m) => { const hh = Math.floor(m / 60) % 24, mm = m % 60; return String(hh).padStart(2, '0') + String(mm).padStart(2, '0'); };
    function night(t, tq) {
      let s = brand(64, 76, PAPER);
      // digits: 994 → slot-machine flicker on 2s (19–21, locking left→right) → running clock → 03:58
      let digits, colon = 0;
      let spinning;
      if (t < 19.0) digits = ' 994';
      else if (t < 21.0) {
        const tgt = '2149', locks = [20.5, 20.667, 20.833, 21.0];
        digits = [...tgt].map((d, i) => (t >= locks[i] ? d : String((Math.floor(tq * 12) + i * 3) % 10))).join('');
        spinning = locks.map((l) => t < l);
        colon = clamp((t - 20.5) / 0.167);
      } else { digits = fmt(clockMin(tq)); colon = 1; }
      const size = t < 19.0 ? 640 : 470, base = 830;
      const hh = digits.slice(0, 2).trim(), mm = digits.slice(2);
      const wA = numeral(hh || '0', 0, 0, size).width, wB = numeral(mm, 0, 0, size).width, colW = 150 * colon;
      const x0 = (W - 140 - (wA + colW + wB)) / 2 + 40;
      const yel = INKS.yellow;
      const slam = t >= STAB.shutter ? 1 + 0.04 * (1 - sp(t, STAB.shutter, { freq: 5, zeta: 0.6 })) : 1;
      s += `<g transform="translate(${W / 2} ${base}) scale(${slam}) translate(${-W / 2} ${-base})">`;
      const reel = (str, x, idxs) => { // locked digits solid; spinning ones as a 3-copy vertical smear
        let out = '', cx = x;
        [...str].forEach((ch, j) => {
          const w = numeral(ch, 0, 0, size).width;
          const spin = spinning && t >= 19.0 && t < 21.0 && spinning[idxs[j]];
          if (spin) for (const k of [-1, 0, 1]) out += `<g opacity="${k ? 0.28 : 0.55}">` + numeral(ch, cx, base + k * size * 0.32, size, { fill: yel }).svg + '</g>';
          else out += numeral(ch, cx, base, size, { fill: yel }).svg;
          cx += w + size * -0.02;
        });
        return out;
      };
      if (hh) s += reel(hh, x0, hh.length === 2 ? [0, 1] : [1]);
      if (colon > 0) {
        const cx = x0 + wA + colW / 2, hgt = 0.736 * size;
        // the colon is two cursor blocks (the species' eyes, standing up). They blink once at 24.5.
        const bl = t >= 24.5 && t < 24.584 ? 0.15 : 1;
        s += `<rect x="${cx - 28}" y="${base - hgt * 0.78}" width="56" height="${88 * colon * bl}" rx="8" fill="${yel}"/><rect x="${cx - 28}" y="${base - hgt * 0.36}" width="56" height="${88 * colon * bl}" rx="8" fill="${yel}"/>`;
      }
      s += reel(mm, x0 + wA + colW, [2, 3]);
      s += '</g>';
      // the night as cells, lit up to the running clock (TEXT MODE technique: counting keeps going)
      if (t >= STAB.clock) {
        const cur = clockMin(tq);
        for (let i = 0; i < 72; i++) {
          const m = 18 * 60 + i * 10, mmn = m % 1440;
          const lit = m + 10 > m0 && m <= cur;
          const peak = m === 23 * 60 + 30 && cur >= 23 * 60 + 39;
          s += `<rect x="${64 + i * 14}" y="${peak ? 140 : 150}" width="10" height="${peak ? 40 : 24}" fill="${lit ? yel : PAPER}" opacity="${lit ? 1 : 0.16}"/>`;
          if (mmn % 180 === 0) s += text(64 + i * 14, 210, String(Math.floor(mmn / 60)).padStart(2, '0') + ':00', { f: 'mono', size: 15, wght: 500, fill: PAPER, op: 0.55 });
        }
        if (cur >= 23 * 60 + 39) s += text(64 + 33 * 14 - 4, 128, '23:39 peak', { f: 'mono', size: 15, wght: 700, fill: yel });
        s += text(64, 330, '21:49 →', { f: 'dela', size: 84, fill: PAPER, op: 0.92 });
      }
      // copy
      if (t < 20.0) {
        s += text(64, 990, 'One more night', { f: 'arch', size: 64, wdth: 100, wght: 800, fill: PAPER });
        if (t >= 19.0) s += text(64 + measure('One more night', { f: 'arch', size: 64, wdth: 100, wght: 800 }) + 22, 990, 'would have done it.', { f: 'arch', size: 64, wdth: 100, wght: 800, fill: yel });
      } else if (t < STAB.shutter) s += text(64, 990, 'A night like this:', { f: 'arch', size: 64, wdth: 100, wght: 800, fill: PAPER, op: 0.85 });
      if (t >= 23.5) {
        const line = 'We need to talk about 03:58.';
        s += text(64, 990, line.slice(0, Math.floor((t - 23.5) * 24)), { f: 'arch', size: 64, wdth: 100, wght: 800, fill: PAPER });
      }
      // crew: settle along the baseline, nod off on the ticks, snap awake on the shutter
      const y = base;
      const xs = [130, 360, 560, 1130, 1420].map((v) => v + (x0 || 0));
      const ticks = [STAB.tick1, STAB.tick2, STAB.tick3].filter((a) => tq >= a).length;
      const nod = (i) => { // head drops on each tick, slightly later per agent (overlap)
        let l = 0; for (const a of [STAB.tick1, STAB.tick2, STAB.tick3]) { const tt = tq - a - i / 24; if (tt >= 0 && tt < 0.3) l = 10 * Math.sin((Math.PI * tt) / 0.3); }
        return l;
      };
      const awake = t >= STAB.shutter;
      const ex = (sleepyE) => (awake ? 'wide' : t >= STAB.clock ? sleepyE : 'neutral');
      const settle = seg(tq, 18.0, 18.667, E.outCubic); // they slump as the night arrives
      s += agent('grep', { x: xs[0], y, s: 0.44, expr: ex('sleepy'), lean: awake ? 0 : 18 * settle + nod(0), view: '3q', armL: 70, armR: 80 });
      s += agent('patch', { x: xs[1], y, s: 0.44, expr: ex(ticks >= 2 ? 'blink' : 'sleepy'), sy: awake ? 1 : 1 - 0.1 * settle, sx: awake ? 1 : 1 + 0.06 * settle, armL: 4, armR: 4 });
      s += agent('bash', { x: xs[2], y, s: 0.44, expr: ex('sleepy'), lean: awake ? -4 : 34 * settle + nod(2), sy: awake ? 1 : 0.92, armL: 0, armR: 0 });
      // FORK (nocturnal colourway) is the only one awake; at the very end turns to camera
      const forkLook = t >= 24.667 ? 'front' : '3q';
      s += agent('fork', { x: xs[3], y, s: 0.5, expr: awake ? (t >= 24.667 ? 'smug' : 'wide') : 'suspicious', view: forkLook, colorway: NOCT, lean: nod(3) * 0.3 });
      s += agent('todo', { x: xs[4], y, s: 0.4, expr: ex('sleepy'), wobble: awake ? [0, 0, 0] : [0, 10 * settle, 24 * settle], lean: awake ? 0 : 8 + nod(4) });
      s += rail(W, H, { jp: '話がある', idx: '12', fg: yel });
      return { bg: INKS.midnight, s };
    }

    function render(t) {
      if (!M) return;
      const stop = stopAt(t);
      const tq = stop ? on2(stop[0] - 1e-3) : on2(t); // musical stops freeze the drawings
      const f = t < STAB.hit ? opening(t, tq) : t < STAB.reveal ? guess(t, tq) : t < STAB.night ? reveal(t, tq) : night(t, tq);
      bg.setAttribute('fill', f.bg);
      content.innerHTML = f.s;
      // camera: small kick on 8.0, the one big shake + punch on 12.0, a micro-shutter on 23.0
      let cx = 0, cy = 0, cs = 1;
      const kick = (a, amp, dec) => { if (t >= a && t < a + 0.8) { const e = Math.exp(-(t - a) * dec) * amp; cx += noise(a * 9 + (t - a) * 34) * e; cy += noise(a * 5 + 40 + (t - a) * 37) * e; } };
      kick(STAB.hit, 8, 10); kick(STAB.reveal, 30, 7);
      if (t >= STAB.reveal && t < STAB.reveal + 1) cs = 1 + 0.06 * (1 - sp(t, STAB.reveal, { freq: 2.4, zeta: 0.45 }));
      cam.setAttribute('transform', `translate(${W / 2 + cx} ${H / 2 + cy}) scale(${cs}) translate(${-W / 2} ${-H / 2})`);
      flash.setAttribute('opacity', t >= STAB.shutter && t < STAB.shutter + 1 / 30 ? '0.5' : '0'); // one-frame shutter
      turb.setAttribute('seed', String(stop ? Math.floor(stop[0] * 12) : Math.floor(t * 12)));
    }
    render.ready = ready;
    return render;
  },
});
