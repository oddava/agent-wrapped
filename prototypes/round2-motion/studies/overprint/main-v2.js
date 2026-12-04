// OVERPRINT — motion study of the art director's riso route on the 120 BPM grid.
// Music: Double Take (production/round2/music/double-take.*), hits at 8.0 / 12.0 / 18.0 / 23.0.
//
// Route-native motion vocabulary (see MOTION-NOTES.md):
//   PRINT PASS   a hard cut lands one ink per frame (yellow → pink → blue → black)
//   MISREG       inks drift out of register as tension builds; snap back on the hit
//   BOIL         grain re-seeds at 12 fps; it FREEZES during the musical stops
//   SLAP / TEAR  stickers and tape are the collage layer, landing on beats
// Persistent objects: the accordion 2026 (squeezed by the walls), the digit rack
// (counter → 994 → clock) and the yellow dots (ellipsis → clock colon).

import { createStudy, PORTRAIT } from '../shared/stage.js';
import { createRiso, SOLID, tone, knock, draw } from '../shared/riso.js';
import { loadClock, drawClock } from './clock.js';
import { layer, put, at, F, E, clamp, spring, noise, cutIn, after, step } from '../shared/kit.js';

const lerp = (a, b, p) => a + (b - a) * p;
const live = (t, a, b) => t >= a && t < b;
const COND = (px, wt = 800) => `${wt} ${px}px Bricolage`;

// Hard-cut hits that trigger a print pass + misregistration kick
const PASSES = [1.0, 4.0, 5.0, 5.5, 6.0, 8.0, 11.0, 12.0, 18.0, 21.0, 23.0];
const KICKS = [...PASSES, 3.0, 10.0, 10.5, 11.5, 14.0, 14.75, 17.0, 21.0];
const STOPS = [[7.75, 8.0], [11.875, 12.0]];
const inStop = (t) => STOPS.some(([a, b]) => t >= a && t < b);

createStudy({
  title: 'overprint · motion study',
  duration: 26,
  markers: [{ t: 1, label: 'print pass' }, { t: 4, label: 'Our turn' }, { t: 8, label: 'BAR 5 HIT' }, { t: 12, label: '≈ 994' }, { t: 17, label: 'So close' }, { t: 18, label: 'night' }, { t: 23, label: '03:58' }],
  setup(stage, { W, H, portrait }) {
    const cx = W / 2, cy = H / 2;
    const R = createRiso(stage, W, H, { cell: 9 });
    const P = R.plates;
    const col = layer(stage, '', '', { width: W + 'px', height: H + 'px', transform: 'none' }); // collage layer
    col.style.left = '0'; col.style.top = '0';

    // ---------- collage elements (DOM) ----------
    const tape0 = layer(col, '<span class="typed"></span><br><span class="bars"></span>', 'tape mono', { fontSize: '40px', textAlign: 'left', lineHeight: '1.25' });
    const typed = tape0.querySelector('.typed');
    const bars = tape0.querySelector('.bars');
    const dots = [0, 1, 2].map(() => layer(col, '', 'dot'));
    const s260 = layer(col, '<div style="font-size:150px">260×</div><div style="font-size:46px;margin-top:6px">times</div>', 'sticker y', { width: '330px', height: '330px' });
    const tSess = layer(col, '820 SESSIONS', 'tape', { fontSize: '64px' });
    const tDays = layer(col, '295 DAYS', 'tape', { fontSize: '64px' });
    const tSum = layer(col, 'SUMMARY.', 'tape', { fontSize: '72px' });
    const tWith = layer(col, 'WITH YOUR AGENTS?', 'tape', { fontSize: '84px' });
    const sGoOn = layer(col, '<div style="font-size:120px">GO<br>ON.</div>', 'sticker p', { width: '300px', height: '300px' });
    const sGuess = layer(col, '<div style="font-size:110px">GUESS.</div>', 'sticker y', { width: '380px', height: '380px' });
    const tHours = layer(col, 'HOURS', 'tape', { fontSize: '150px' });
    const s41 = layer(col, '<div style="font-size:46px">THAT’S</div><div style="font-size:150px;letter-spacing:-0.04em">≈41</div><div style="font-size:60px">DAYS</div>', 'sticker y', { width: '310px', height: '310px' });
    const tSix = layer(col, 'SIX SHORT OF A THOUSAND.', 'tape', { fontSize: '70px' });
    const sClose = layer(col, '<div style="font-size:120px">SO<br>CLOSE.</div>', 'sticker y', { width: '400px', height: '400px' });
    const tNight = layer(col, 'One more night', 'tape', { fontSize: '92px', fontStretch: '85%' });
    const tWould = layer(col, 'would have done it.', 'tape', { fontSize: '92px', fontStretch: '85%' });
    const tPeak = layer(col, '23:39 · PEAK PROMPT TIME', 'tape mono', { fontSize: '44px' });
    const tTalk = layer(col, 'We need to talk about 03:58.', 'tape', { fontSize: '100px', fontStretch: '85%' });

    // ---------- glyph caches ----------
    const cache = {};
    function glyph(key, text, px, color) {
      const k = key + color;
      if (cache[k]) return cache[k];
      const c = document.createElement('canvas');
      const m = c.getContext('2d');
      m.font = COND(px); m.fontStretch = 'condensed';
      const w = Math.ceil(m.measureText(text).width) + 40;
      const h = Math.ceil(px * 0.9);
      c.width = w; c.height = h;
      m.font = COND(px); m.fontStretch = 'condensed';
      m.fillStyle = color; m.textBaseline = 'alphabetic';
      m.fillText(text, 20, h - px * 0.12);
      return (cache[k] = c);
    }

    // ---------- helpers ----------
    function txt(c, s, x, y, px, { align = 'center', wt = 800, stretch = 'condensed', track = 0 } = {}) {
      c.font = COND(px, wt); c.fontStretch = stretch; c.textAlign = align; c.textBaseline = 'middle';
      c.letterSpacing = track + 'px';
      c.fillText(s, x, y);
      c.letterSpacing = '0px';
    }
    const flood = (plate, v = SOLID) => draw(plate, (c) => { c.fillStyle = v; c.fillRect(-90, -90, W + 180, H + 180); });

    // Accordion-folded wordmark: strips of the glyph image, receding panels shaded with blue tone.
    function accordion(t, img, x, y, h, squeeze, { ink = 'yellow', shadeInk = 'blue', knocks = ['pink'] } = {}) {
      const iw = img.width, ih = img.height;
      const sc = h / ih;
      const fullW = iw * sc;
      const W2 = fullW * squeeze;
      const n = 12;
      const k = clamp((1 - squeeze) / 0.35);
      const pair = (2 * W2) / n;
      const a = pair * (0.5 + 0.3 * k), b = pair - a;
      let px = x - W2 / 2;
      for (let j = 0; j < n; j++) {
        const pw = j % 2 === 0 ? a : b;
        const sx = (j * iw) / n, sw = iw / n;
        const bulge = 1 + 0.08 * k * (1 - Math.pow((px + pw / 2 - x) / (W2 / 2 + 1), 2));
        const dh = h * bulge;
        const dy = y - dh / 2;
        knocks.forEach((kk) => knock(P[kk], (c) => c.drawImage(img.white, sx, 0, sw, ih, px, dy, pw + 0.5, dh)));
        draw(P[ink], (c) => c.drawImage(img.red, sx, 0, sw, ih, px, dy, pw + 0.5, dh));
        const shade = j % 2 === 1 ? 0.55 + 0.3 * k : 0.08 * k;
        if (k > 0.01) draw(P[shadeInk], (c) => { c.globalAlpha = shade * k; c.drawImage(img.green, sx, 0, sw, ih, px, dy, pw + 0.5, dh); });
        px += pw;
      }
      return W2;
    }
    function wordmark(text, px) {
      return { red: glyph(text, text, px, '#ff0000'), green: glyph(text, text, px, '#00ff00'), white: glyph(text, text, px, '#ffffff'), get width() { return this.red.width; }, get height() { return this.red.height; } };
    }

    // Blue halftone walls with yellow chevrons pumping inward.
    function walls(t, w, pump = 0) {
      if (w <= 1) return;
      for (const side of [0, 1]) {
        const x0 = side ? W - w : 0;
        draw(P.blue, (c) => { c.fillStyle = SOLID; c.fillRect(x0, -40, w, H + 80); });
        draw(P.black, (c) => { c.fillStyle = tone(0.45); c.fillRect(x0, -40, w, H + 80); });
        knock(P.pink, (c) => c.fillRect(x0, -40, w, H + 80));
        knock(P.yellow, (c) => c.fillRect(x0, -40, w, H + 80));
        // chevrons point at the centre
        const dir = side ? -1 : 1;
        const tipX = side ? W - w + 70 + pump : w - 70 - pump;
        for (let i = 0; i < 3; i++) {
          const yy = 290 + i * 240;
          const path = (c) => { c.beginPath(); c.moveTo(tipX - dir * 150, yy - 70); c.lineTo(tipX, yy); c.lineTo(tipX - dir * 150, yy + 70); c.lineWidth = 34; c.lineJoin = 'miter'; c.stroke(); };
          for (const kk of ['blue', 'black']) knock(P[kk], path);
          draw(P.yellow, (c) => { c.strokeStyle = SOLID; path(c); });
          draw(P.black, (c) => { c.strokeStyle = SOLID; c.translate(dir * -10, 10); path(c); });
        }
      }
    }

    // Digit rack in canvas: slots [{d: reel position}] with motion-smear in the tone channel.
    function rack(t, slots, x, y, px, ops, { colon = 0, track = -0.06 } = {}) {
      const m = P.yellow.ctx; m.font = COND(px); m.fontStretch = 'condensed';
      const dw = m.measureText('0').width * (1 + track);
      const capH = px * 0.72;
      const pitch = capH * 1.3;
      const cw = dw * 0.42 * colon;
      const totalW = slots.reduce((s, sl) => s + dw * (sl.w ?? 1), 0) + cw;
      let sx = x - totalW / 2;
      const draws = [];
      slots.forEach((sl, i) => {
        const w = sl.w ?? 1;
        if (i === 2 && colon > 0) sx += cw; // colon gap after HH
        if (w > 0.02) draws.push({ x: sx + (dw * w) / 2, pos: sl.d, w, smear: sl.smear || 0, empty: sl.empty });
        sx += dw * w;
      });
      const drawAll = (c, fill, smearOnly = false) => {
        for (const g of draws) {
          if (g.empty) continue;
          c.save();
          c.beginPath(); c.rect(g.x - (dw * g.w) / 2, y - capH / 2 - 6, dw * g.w, capH + 12); c.clip();
          c.translate(g.x, y); c.scale(g.w, 1);
          c.font = COND(px); c.fontStretch = 'condensed'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
          const base = Math.floor(g.pos), fr = g.pos - base;
          const yy = capH / 2 - fr * pitch;
          c.fillStyle = fill(c);
          if (!smearOnly) {
            c.fillText(String(((base % 10) + 10) % 10), 0, yy);
            if (fr > 0.001) c.fillText(String((((base + 1) % 10) + 10) % 10), 0, yy + pitch);
          } else if (g.smear > 0) {
            for (let s = 1; s <= 3; s++) {
              c.globalAlpha = 0.5 / s;
              c.fillText(String(((base % 10) + 10) % 10), 0, yy - s * g.smear);
              c.fillText(String(((base % 10) + 10) % 10), 0, yy + s * g.smear);
            }
          }
          c.restore();
        }
      };
      for (const op of ops) {
        const plate = P[op.ink];
        if (op.mode === 'knock') knock(plate, (c) => drawAll(c, () => '#fff'));
        else if (op.mode === 'solid') { draw(plate, (c) => drawAll(c, () => SOLID)); draw(plate, (c) => drawAll(c, () => tone(0.8), true)); }
        else if (op.mode === 'ramp') draw(plate, (c) => drawAll(c, (cc) => { const g = cc.createLinearGradient(0, -capH / 2, 0, capH / 2); g.addColorStop(0, tone(op.from)); g.addColorStop(1, tone(op.to)); return g; }));
      }
      // empty slot (dashed outline) for "six short"
      for (const g of draws) if (g.empty) draw(P.black, (c) => { c.strokeStyle = SOLID; c.lineWidth = 16; c.setLineDash([46, 30]); c.strokeRect(g.x - dw * 0.42, y - capH / 2, dw * 0.84, capH); });
      return { totalW, capH, dw };
    }

    // ---------- digit timelines ----------
    const counter = (t) => {
      const p = clamp((t - 8.625) / (12 - 8.625));
      return 994 * Math.pow(p, 1.7);
    };
    const odo = (v, place) => { // continuous odometer digit position
      const unit = Math.pow(10, place);
      const base = Math.floor(v / unit);
      const below = v - base * unit;
      const carry = clamp((below - (unit - 1)) / 1);
      return base + E.inOutCubic(carry);
    };
    const m0 = 21 * 60 + 49, m1 = 24 * 60 + 3 * 60 + 58;
    const clockMin = (t) => {
      if (t < 21) return m0;
      const p = clamp((t - 21) / 2);
      const e = p < 0.25 ? 0.03 * (p / 0.25) : 0.03 + 0.97 * E.inOutCubic((p - 0.25) / 0.75);
      return lerp(m0, m1, e);
    };
    const clockSlots = (m) => {
      const hh = Math.floor(m / 60) % 24, mm = m % 60;
      const mmCont = m - Math.floor(m / 60) * 60; // continuous minutes in hour
      return [Math.floor(hh / 10), hh % 10, Math.floor(mmCont / 10) + E.inOutCubic(clamp(mmCont % 10 - 9)), odo(mmCont, 0)];
    };

    // ---------- misregistration ----------
    const REST = { yellow: [0, 0], pink: [3, -2], blue: [-2, 3], black: [1, 2] };
    const DIRS = { yellow: [1, -0.4], pink: [-0.8, 0.6], blue: [0.3, 1], black: [-0.5, -0.9] };
    function misreg(t) {
      const out = {};
      // tension: drift apart during the fills and risers, snap on the downbeat
      let ten = 0;
      if (t >= 7.0 && t < 8.0) ten = 26 * E.inQuad(clamp((Math.min(t, 7.75) - 7.0) / 0.75));
      if (t >= 11.0 && t < 12.0) ten = 30 * E.inQuad(clamp((Math.min(t, 11.875) - 11.0) / 0.875));
      if (t >= 22.25 && t < 23.0) ten = 22 * E.inQuad(clamp((t - 22.25) / 0.75));
      for (const ink of Object.keys(REST)) {
        let [x, y] = REST[ink];
        const [dx, dy] = DIRS[ink];
        x += dx * ten; y += dy * ten;
        for (const k of KICKS) {
          if (t >= k && t < k + 0.6) {
            const big = PASSES.includes(k) ? 18 : 8;
            const v = big * Math.exp(-(t - k) * 9) * Math.cos((t - k) * 40);
            x += dx * v; y += dy * v;
          }
        }
        out[ink] = [x, y];
      }
      return out;
    }
    function passOn(t) {
      const on = { yellow: 1, pink: 1, blue: 1, black: 1 };
      for (const p of PASSES) {
        if (t >= p && t < p + 4 * F) {
          const k = Math.floor((t - p) / F + 1e-6);
          on.pink = k >= 1 ? 1 : 0; on.blue = k >= 2 ? 1 : 0; on.black = k >= 3 ? 1 : 0;
        }
      }
      return on;
    }
    function camShake(t) {
      let x = 0, y = 0;
      for (const [k, amp] of [[1.0, 10], [8.0, 26], [12.0, 30], [18.0, 12], [23.0, 26]]) {
        if (t >= k && t < k + 0.7) { const e = Math.exp(-(t - k) * 8) * amp; x += noise(k * 9 + (t - k) * 38) * e; y += noise(k * 5 + 40 + (t - k) * 41) * e; }
      }
      return [x, y];
    }

    // sticker slap: lands on beat a from 1.35× with a twist, settles with spring
    function slap(el, t, a, b, x, y, r = -6, s0 = 1) {
      if (!live(t, a, b)) return put(el, { vis: false });
      const p = spring(t - a, { freq: 3.4, zeta: 0.45 });
      put(el, { x, y, s: s0 * lerp(1.35, 1, p), r: lerp(r - 14, r, p) });
    }
    function tear(el, t, a, b, x, y, r = -3, dur = 3 * F) {
      if (!live(t, a, b)) return put(el, { vis: false });
      const p = clamp((t - a) / dur);
      el.style.clipPath = '';
      el.style.webkitMaskImage = `linear-gradient(90deg, #000 ${p * 100}%, transparent ${p * 100}%)`;
      el.style.maskImage = el.style.webkitMaskImage;
      put(el, { x, y, r });
    }

    let W2026, WTURN, WONE, WHOURS, CLK;
    const ready = (async () => {
      await Promise.all([document.fonts.load(COND(100)), document.fonts.load('700 40px SpaceMono'), R.ready]);
      W2026 = wordmark('2026', 1150);
      CLK = await loadClock();
      WTURN = null;
    })();

    function render(t) {
      if (!W2026) return;
      const frozen = inStop(t);
      R.begin();
      const [shx, shy] = camShake(t);
      for (const p of Object.values(P)) { p.ctx.setTransform(0.5, 0, 0, 0.5, (64 + shx) * 0.5, (64 + shy) * 0.5); }
      col.style.transform = `translate(${shx}px, ${shy}px)`;

      // ======================= 0.0–1.0  paper + status tape =======================
      if (t < 1.0) {
        // nothing printed yet: paper only
      }
      // ======================= 1.0–4.0  COMPACTING 2026 =======================
      else if (t < 4.0) {
        flood(P.pink);
        // walls enter on the print pass, then close in on every beat of bar 2
        const wBase = t < 2.0 ? 330 * E.outCubic(clamp((t - 1.0) / 0.25)) : step(t, [[2.0, 330], [2.5, 390], [3.0, 450], [3.5, 520]]);
        let wv = wBase;
        for (const b of [2.0, 2.5, 3.0, 3.5]) if (t >= b && t < b + 0.5) wv = wBase + 34 * (1 - spring(t - b, { freq: 4, zeta: 0.4 }));
        const pump = 26 * Math.exp(-((t % 0.5) * 10));
        const squeeze = t < 2.0 ? 1 : lerp(1, 0.56, E.outCubic(clamp((t - 2.0) / 2.0))) - 0.04 * Math.exp(-((t % 0.5) * 9));
        accordion(t, W2026, cx, cy + 90, 930, Math.min(squeeze, (W - 2 * wv + 40) / W2026.width * 1.0 / (930 / W2026.height)));
        walls(t, wv, pump);
        // header: COMPACTING → YOUR AGENTS DID THIS (word per eighth)
        const hdr = t < 2.0 ? 'COMPACTING' : ['YOUR', 'YOUR AGENTS', 'YOUR AGENTS DID', 'YOUR AGENTS DID THIS'][Math.min(3, Math.floor((t - 2.0) / 0.25))];
        knock(P.pink, (c) => { txt(c, hdr, cx, 105, 150, { track: 4 }); });
        draw(P.black, (c) => { c.fillStyle = SOLID; txt(c, hdr, cx, 105, 150, { track: 4 }); });
      }
      // ======================= 4.0–5.0  OUR TURN. =======================
      else if (t < 5.0) {
        flood(P.yellow);
        const s = cutIn(t, 4.0, { over: 0.08 }) * (1 + 0.03 * (t - 4.0));
        const ps = 560 * s;
        draw(P.pink, (c) => { c.fillStyle = SOLID; txt(c, 'OUR TURN.', cx + 16, cy + 30 + 14, ps, { track: -10 }); });
        draw(P.black, (c) => { c.fillStyle = SOLID; txt(c, 'OUR TURN.', cx, cy + 30, ps, { track: -10 }); });
      }
      // ======================= 5.0–8.0  the squeeze → One summary =======================
      else if (t < 8.0) {
        flood(P.pink);
        let wv = step(t, [[5.0, 560], [5.5, 700], [6.0, 820]]);
        for (const b of [5.0, 5.5, 6.0]) if (t >= b && t < b + 0.5) wv = wv - 60 * (1 - spring(t - b, { freq: 4.5, zeta: 0.35 }));
        // drum fill 7.25–7.75: walls jab inward on 16ths; stop 7.75–8.0: frozen
        if (t >= 7.25) { const tt = Math.min(t, 7.7499); wv += 14 * Math.floor((tt - 7.25) / 0.125) + 10 * Math.exp(-((tt - 7.25) % 0.125) * 30); }
        const gap = W - 2 * wv;
        if (t < 6.0) {
          const sq = (gap - 40) / (W2026.width * (930 / W2026.height));
          accordion(t, W2026, cx, cy + 40, 930, sq);
        } else {
          // ONE: the fold collapses into a single tall 1
          const s = cutIn(t, 6.0, { over: 0.12 });
          knock(P.pink, (c) => txt(c, '1', cx, cy - 20, 1250 * s));
          draw(P.yellow, (c) => { c.fillStyle = SOLID; txt(c, '1', cx, cy - 20, 1250 * s); });
          draw(P.blue, (c) => { c.fillStyle = tone(0.5); txt(c, '1', cx + 30, cy - 20, 1250 * s); });
        }
        walls(t, wv, 30 * Math.exp(-((t % 0.5) * 10)));
      }
      // ======================= 8.0–11.0  HOW MANY HOURS? =======================
      else if (t < 11.0) {
        flood(P.blue);
        // the walls blast outward and are gone by 8.3
        const blast = 820 * (1 - E.outExpo(clamp((t - 8.0) / 0.3)));
        if (blast > 2) walls(t, blast, 0);
        const s = cutIn(t, 8.0, { over: 0.2, freq: 2.6 }) * (1 + 0.04 * (t - 8));
        knock(P.blue, (c) => txt(c, 'HOURS?', cx, cy + 10, 640 * s, { track: -12 }));
        draw(P.pink, (c) => { c.fillStyle = SOLID; txt(c, 'HOURS?', cx, cy + 10, 640 * s, { track: -12 }); });
        draw(P.yellow, (c) => { const g = c.createLinearGradient(0, cy - 230, 0, cy + 250); g.addColorStop(0, tone(0)); g.addColorStop(1, tone(0.75)); c.fillStyle = g; txt(c, 'HOURS?', cx, cy + 10, 640 * s, { track: -12 }); });
        knock(P.blue, (c) => txt(c, 'HOW MANY', cx, 120, 130, { track: 6 }));
        draw(P.black, (c) => { c.fillStyle = SOLID; txt(c, 'HOW MANY', cx, 120, 130, { track: 6 }); });
        if (t >= 8.625) {
          const v = counter(t);
          const sl = [2, 1, 0].map((pl) => ({ d: odo(v, pl), smear: pl === 0 ? 40 : pl === 1 ? 12 : 0 }));
          rack(t, sl, cx, H - 110, 200, [{ ink: 'blue', mode: 'knock' }, { ink: 'yellow', mode: 'solid' }]);
        }
      }
      // ======================= 11.0–12.0  HIGHER. HIGHER. =======================
      else if (t < 12.0) {
        flood(P.blue);
        const level = (E.outCubic(clamp((t - 11.0) / 0.5)) * 0.35 + E.inQuad(clamp((t - 11.5) / 0.375)) * 0.65) * H;
        draw(P.yellow, (c) => { const g = c.createLinearGradient(0, H - level - 220, 0, H); g.addColorStop(0, tone(0)); g.addColorStop(0.35, tone(0.6)); g.addColorStop(1, tone(1)); c.fillStyle = g; c.fillRect(-40, H - level - 220, W + 80, level + 260); });
        const big = t >= 11.5;
        const ps = big ? 900 * cutIn(t, 11.5, { over: 0.1 }) * (1 + 0.12 * E.inCubic(clamp((t - 11.5) / 0.375))) : 470 * cutIn(t, 11.0, { over: 0.12 });
        knock(P.blue, (c) => txt(c, 'HIGHER.', cx, cy - (big ? 30 : 140), ps, { track: -12 }));
        draw(P.pink, (c) => { c.fillStyle = SOLID; txt(c, 'HIGHER.', cx, cy - (big ? 30 : 140), ps, { track: -12 }); });
        const v = counter(t);
        const sl = [2, 1, 0].map((pl) => ({ d: odo(v, pl), smear: pl === 0 ? 50 : 20 }));
        rack(t, sl, cx, Math.max(170, H - level - 40), 200 + 120 * clamp((t - 11.0)), [{ ink: 'blue', mode: 'knock' }, { ink: 'pink', mode: 'knock' }, { ink: 'black', mode: 'solid' }]);
      }
      // ======================= 12.0–18.0  ≈ 994 HOURS =======================
      else if (t < 18.0) {
        flood(P.blue);
        let s = t < 12 + 2 * F ? 1.14 : 1 + 0.14 * (1 - spring(t - 12 - 2 * F, { freq: 2.4, zeta: 0.38 }));
        if (t >= 15.0 && t < 16.0) s *= 1 + 0.018 * Math.exp(-((t - 15.0) % 0.5) * 9); // breathe on the hold
        let x = cx + 175, y = cy + 30, px = 1600;
        let d4 = 4;
        const slots = [{ d: 9, empty: true, w: 0 }, { d: 9 }, { d: 9 }, { d: d4 }];
        if (t >= 16.0) { // pull back to reveal the empty thousands slot
          const p = E.inOutCubic(clamp((t - 16.0) / 0.35));
          px = lerp(1600, 1050, p); x = lerp(cx + 175, cx + 60, p); y = lerp(cy + 30, cy - 40, p);
          slots[0].w = E.outBack(clamp((t - 16.15) / 0.3));
        }
        if (t >= 17.0) { // punch in; the 4 strains toward 5 and falls back, twice
          const z = cutIn(t, 17.0, { over: 0.06 });
          px = 1180 * z; x = cx + 260; y = cy + 120;
          const strain = (tt) => (tt > 0 && tt < 0.4 ? Math.sin((Math.PI * tt) / 0.4) * 0.38 : 0);
          slots[3].d = 4 + strain(t - 17.0) + strain(t - 17.5) * 0.6;
        }
        rack(t, slots, x, y, px * s, [{ ink: 'blue', mode: 'knock' }, { ink: 'pink', mode: 'solid' }, { ink: 'yellow', mode: 'ramp', from: 0, to: 0.95 }], { track: -0.1 });
        // ≈ : yellow wave knocked out of blue with a black double strike
        if (t >= 12.5 && t < 16.0) {
          const ss = cutIn(t, 12.5, { over: 0.25 });
          knock(P.blue, (c) => txt(c, '≈', 160, 300, 420 * ss));
          knock(P.pink, (c) => txt(c, '≈', 160, 300, 420 * ss));
          draw(P.black, (c) => { c.fillStyle = SOLID; txt(c, '≈', 174, 316, 420 * ss); });
          knock(P.black, (c) => txt(c, '≈', 160, 300, 420 * ss));
          draw(P.yellow, (c) => { c.fillStyle = SOLID; txt(c, '≈', 160, 300, 420 * ss); });
        }
      }
      // ======================= 18.0–26.0  the night: 994 → clock =======================
      else {
        flood(P.blue); flood(P.pink); // overprint = indigo night
        let slots, px, x = cx, y = cy - 20, colon = 0;
        if (t < 19.0) {
          slots = [{ d: 9, w: 0 }, { d: 9 }, { d: 9 }, { d: 4 }];
          px = 1180; x = cx + 120; y = cy + 20;
        } else if (t < 21.0) {
          // slot machine: spin from 19.0, lock left→right on 16ths into 21:49
          const tgt = [2, 1, 4, 9];
          const locks = [20.5, 20.625, 20.75, 21.0];
          const start = [9, 9, 9, 4];
          slots = tgt.map((g, i) => {
            const sp = (t - 19.0) * 34; // reel turns (fast enough to never read as a number)
            const lockAt = locks[i];
            if (t >= lockAt) return { d: g, smear: 0 };
            return { d: start[i] + sp, smear: 60 };
          });
          slots.forEach((s, i) => { if (t >= locks[i]) { const k = 1 - spring(t - locks[i], { freq: 5, zeta: 0.35 }); s.d = tgt[i] - k * 0.35; } });
          slots[0].w = E.outBack(clamp((t - 19.0) / 0.3));
          colon = E.outBack(clamp((t - 20.75) / 0.25));
          px = lerp(1180, 780, E.inOutCubic(clamp((t - 19.0) / 1.0)));
          x = lerp(cx + 120, cx, E.inOutCubic(clamp((t - 19.0) / 1.0)));
        } else {
          const m = clockMin(t);
          const cs = clockSlots(m);
          const speed = t > 21.5 && t < 23 ? 1 : 0;
          slots = cs.map((d, i) => ({ d, smear: speed * [0, 8, 20, 40][i] }));
          colon = 1;
          // the clock prints in on the left (print pass at 21.0); digits move right
          const k = E.outCubic(clamp((t - 21.0) / 0.3));
          px = lerp(780, 620, k); x = lerp(cx, cx + 380, k); y = cy - 20;
          const ckx = 420, cky = cy + 40, cs2 = 820;
          const rate = (clockMin(t) - clockMin(t - F)) * 6; // minute-hand degrees per frame
          knock(P.blue, (c) => { c.beginPath(); c.arc(ckx - 10, cky - 10, 0.235 * cs2, 0, Math.PI * 2); c.fill(); });
          knock(P.pink, (c) => { c.beginPath(); c.arc(ckx - 10, cky - 10, 0.235 * cs2, 0, Math.PI * 2); c.fill(); });
          const ring = t >= 23.0 ? Math.exp(-(t - 23.0) * 2.5) : 0;
          drawClock(CLK, P.black.ctx, P.yellow.ctx, { minutes: t >= 23.0 ? 3 * 60 + 58 : clockMin(t), x: ckx, y: cky, size: cs2, ring, tilt: -6, smear: Math.min(30, rate * 0.5), t });
          if (t >= 23.0) { // SLAM 03:58
            const s = t < 23 + 2 * F ? 1.16 : 1 + 0.16 * (1 - spring(t - 23 - 2 * F, { freq: 2.6, zeta: 0.4 }));
            px = 820 * s; x = cx + 400; y = cy - 40;
            slots = [0, 3, 5, 8].map((d) => ({ d }));
          }
        }
        rack(t, slots, x, y, px, [{ ink: 'blue', mode: 'knock' }, { ink: 'pink', mode: 'knock' }, { ink: 'yellow', mode: 'solid' }, { ink: 'pink', mode: 'ramp', from: 0, to: 0.9 }], { colon, track: -0.04 });
        if (t >= 20.0 && t < 23.0) {
          knock(P.blue, (c) => txt(c, 'A night like this:', 120, 150, 90, { align: 'left', stretch: 'semi-condensed' }));
          draw(P.yellow, (c) => { c.fillStyle = SOLID; txt(c, 'A night like this:', 120, 150, 90, { align: 'left', stretch: 'semi-condensed' }); });
        }
        if (t >= 21.0) { // the start time docks top-left and stays: 21:49 →
          const p = E.outCubic(clamp((t - 21.0) / 0.3));
          const fx = t < 23 ? lerp(cx, 120, p) : 120;
          knock(P.blue, (c) => txt(c, '21:49 →', fx, t < 23 ? 260 : 100, 110, { align: 'left' }));
        }
      }

      // ======================= collage layer =======================
      // status tape: typed at terminal speed, then pushed into
      const full = '/compact 2026 · 295 days · 820 sessions';
      if (t < 1.0) {
        const n = Math.min(full.length, Math.floor(t / (F * 0.6)));
        typed.textContent = full.slice(0, n);
        const prog = clamp((t - 0.35) / 0.6);
        bars.textContent = '▮'.repeat(Math.floor(prog * 24)) + '▯'.repeat(24 - Math.floor(prog * 24));
        const push = 1 + 0.12 * (t / 0.75) + (t > 0.75 ? E.inExpo((t - 0.75) / 0.25) * 4 : 0);
        put(tape0, { x: cx + (push - 1) * 140, y: cy + (push - 1) * 10, s: push, r: -1.5 });
      } else if (t < 4.0) {
        typed.textContent = full;
        const prog = clamp((t - 1.0) / 3.0);
        bars.textContent = '▮'.repeat(Math.floor(12 + prog * 12)) + '▯'.repeat(12 - Math.floor(prog * 12));
        put(tape0, { x: cx, y: H - 95, r: -1.5, s: t < 1 + 4 * F ? 0 : 1, vis: t >= 1 + 4 * F });
      } else put(tape0, { vis: false });

      // ellipsis dots: slap on 8ths after the print pass, pulse on beats
      dots.forEach((d, i) => {
        const a = 1.25 + i * 0.25;
        if (t < a || t >= 4.0) {
          // they come back as the clock colon
          if (t >= 20.75) {
            const p = spring(t - 20.75 - i * F, { freq: 3, zeta: 0.5 });
            const m = rackGeom(t);
            if (i < 2 && m) put(d, { x: m.cx, y: m.cy + (i ? 1 : -1) * m.capH * 0.2, s: lerp(1.6, 1, p) * m.capH / 520 });
            else put(d, { vis: false });
          } else put(d, { vis: false });
          return;
        }
        const pulse = 1 + 0.08 * Math.exp(-((t % 0.5) * 10));
        const p = spring(t - a, { freq: 3.4, zeta: 0.45 });
        put(d, { x: 1435 + i * 75 - (t > 2 ? 1 : 0) * (t - 2) * 60, y: 118, s: lerp(1.5, 1, p) * pulse * 0.6 });
      });
      slap(s260, t, 3.0, 4.0, W - 300, cy + 40, 8);
      slap(tSess, t, 5.0, 6.0, 330, 300, -7);
      slap(tDays, t, 5.5, 6.0, W - 330, 760, 5);
      tear(tSum, t, 6.25, 7.75 + 0.25, cx, cy + 330, -4);
      tear(tWith, t, 8.625, 10.0, cx, H - 300, 3, 4 * F);
      slap(sGoOn, t, 10.0, 11.0, 330, 300, -10);
      slap(sGuess, t, 10.5, 11.0, W - 380, H - 330, 8);
      tear(tHours, t, 13.0, 16.0, 1010, 880, -4, 3 * F);
      slap(s41, t, 14.0, 16.0, 300, 820, 9);
      tear(tSix, t, 16.0, 17.0, cx + 120, H - 110, -2, 4 * F);
      slap(sClose, t, 17.0, 18.0, 520, 330, -12);
      tear(tNight, t, 18.0, 20.0, cx - 300, 140, -3, 4 * F);
      tear(tWould, t, 19.0, 20.0, cx + 260, H - 150, 2, 4 * F);
      if (t >= 22.3 && t < 22.75) put(tPeak, { x: cx + 360, y: H - 160, r: -3, s: cutIn(t, 22.3) }); else put(tPeak, { vis: false });
      tear(tTalk, t, 23.5, 30, cx, H - 150, -2, 5 * F);

      const boil = Math.floor((frozen ? STOPS.find(([a, b]) => t >= a && t < b)[0] : t) * 12);
      const stop = STOPS.find(([a, b]) => t >= a && t < b);
      R.end({ offsets: misreg(stop ? stop[0] - 1e-4 : t), boil, on: passOn(t) });
    }
    // where the clock sits (for the colon dots)
    let lastRack = null;
    function rackGeom(t) {
      if (t < 20.75) return null;
      let px = 780, x = cx, y = cy - 20;
      if (t < 21.0) px = 780;
      if (t >= 23.0) { const s = t < 23 + 2 * F ? 1.16 : 1 + 0.16 * (1 - spring(t - 23 - 2 * F, { freq: 2.6, zeta: 0.4 })); px = 1000 * s; x = cx + 90; y = cy - 70; }
      return { cx: x, cy: y, capH: px * 0.72 };
    }
    render.ready = ready;
    return render;
  },
});
