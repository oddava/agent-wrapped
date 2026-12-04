/* coauthored — Direction C "Duet" prototype.
 * Vanilla JS + Canvas 2D + DOM. No network beyond the local fixture. No eval, no inline styles in HTML.
 * The film is one continuous score: 100 "turns" (human strokes + agent ticks) that persist and
 * re-lay themselves from scene to scene. Two inks, two typefaces, two synthesized timbres.
 */
(() => {
  'use strict';

  // ---------- utilities ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const ease = {
    out: (p) => 1 - Math.pow(1 - p, 3),
    inOut: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    expo: (p) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
    back: (p) => { const c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); },
  };
  const seg = (t, a, d) => clamp((t - a) / d, 0, 1);
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  const word = (n) => (n >= 0 && n <= 20 ? WORDS[n] : fmt(n));
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const listJoin = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const params = new URLSearchParams(location.search);
  const profile = (params.get('profile') || 'night-owl').replace(/[^a-z-]/g, '');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || params.get('rm') === '1';

  // ---------- DOM ----------
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const scriptEl = document.getElementById('script');
  const plateFig = document.getElementById('plate');
  const plateImg = document.getElementById('plate-img');
  const slate = document.getElementById('slate');
  const soundBtn = document.getElementById('sound');
  const pauseBtn = document.getElementById('pause');

  let R; // report
  let C = {}; // colours
  let L = {}; // layout
  let P; // phrase
  let scenes = [];
  let si = 0;
  let st = 0; // scene time (s)
  let paused = params.get('paused') === '1';
  let last = performance.now();
  let ghost = null; let ghostT = 1; // crossfade snapshot for skips
  let plate = null; // { url, colon:{x,y1,y2,r}, w, h }

  // ---------- sound: two synthesized timbres (Web Audio only, no files) ----------
  const Sound = {
    ac: null, on: false, master: null,
    enable() {
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ac = new AC();
        this.master = this.ac.createGain();
        this.master.gain.value = 0.7;
        const comp = this.ac.createDynamicsCompressor();
        this.master.connect(comp); comp.connect(this.ac.destination);
      }
      this.ac.resume();
      this.on = true;
    },
    disable() { this.on = false; },
    // The human hand: one low, felt-damped note. Rare, warm, weighted.
    hand(pitch = 146.83, vel = 1) {
      if (!this.on) return;
      const ac = this.ac, t = ac.currentTime;
      const o1 = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      o1.type = 'sine'; o1.frequency.value = pitch;
      o2.type = 'triangle'; o2.frequency.value = pitch * 2.003;
      f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(380, t + 0.9);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.32 * vel, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      const g2 = ac.createGain(); g2.gain.value = 0.18;
      o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(f); f.connect(this.master);
      o1.start(t); o2.start(t); o1.stop(t + 1.7); o2.stop(t + 1.7);
    },
    // The agents: short glassy ticks on a pentatonic set. Many, light, even.
    tick(i = 0, vel = 1) {
      if (!this.on) return;
      const ac = this.ac, t = ac.currentTime;
      const notes = [1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2349.32];
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = notes[((i % notes.length) + notes.length) % notes.length];
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05 * vel, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + 0.12);
    },
  };

  // ---------- data → phrase ----------
  // 100 turns. H = human prompts per hundred turns (pilot split). The gaps between human strokes
  // follow a log-normal fitted to the leash median/p90, clamped to the max, first gap = median exactly.
  function buildPhrase(r) {
    const seed = parseInt((r.statsSeedHex || '1').slice(0, 8), 16) || 1;
    const rnd = mulberry32(seed);
    const ps = r.craft.pilotSplit;
    let H = ps.eligible ? Math.round(ps.humanPromptsShare * 100) : 20;
    H = clamp(H, 1, 50);
    const A = 100 - H;
    const lz = r.craft.leashLength;
    const m = lz.eligible ? Math.max(1, lz.median) : Math.max(1, Math.round(A / H));
    const p90 = lz.eligible ? Math.max(m + 0.5, lz.p90) : m * 2;
    const mx = lz.eligible ? Math.max(p90, lz.maxCount) : m * 4;
    const sigma = Math.log(p90 / m) / 1.2816;
    const gaps = [Math.min(m, A)];
    const raw = [];
    for (let i = 1; i < H; i++) {
      const u1 = Math.max(1e-6, rnd()), u2 = rnd();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      raw.push(clamp(Math.exp(Math.log(m) + sigma * z), 1, mx));
    }
    let remain = A - gaps[0];
    if (H === 1) gaps[0] = A;
    else {
      const sum = raw.reduce((a, b) => a + b, 0);
      const scaled = raw.map((v) => Math.max(1, (v * remain) / sum));
      const fl = scaled.map(Math.floor);
      let diff = remain - fl.reduce((a, b) => a + b, 0);
      const order = scaled.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
      let oi = 0;
      while (diff > 0) { fl[order[oi % order.length][1]]++; diff--; oi++; }
      while (diff < 0) { const j = fl.indexOf(Math.max(...fl)); fl[j]--; diff++; }
      gaps.push(...fl);
    }
    const ev = []; let pos = 0; let ai = 0; let hi = 0;
    gaps.forEach((g, i) => {
      if (i > 0) pos += 1.5; // breath before the hand returns
      ev.push({ t: 'h', pos, hi: hi++, gi: i });
      pos += 1.25;
      for (let j = 0; j < g; j++) { ev.push({ t: 'a', pos, ai: ai++, gi: i, j }); pos += 1; }
    });
    ev.forEach((e, k) => { e.k = k; });
    return { ev, H, A, gaps, span: pos, median: m };
  }

  // ---------- layout ----------
  function layout() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, Hh = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mobile = W < 720;
    const mx = Math.max(16, W * 0.075);
    L = { W, H: Hh, dpr, mobile, mx, Wd: W - 2 * mx };
    L.staffTop = Math.round(Hh * (mobile ? 0.5 : 0.47));
    L.staffBot = L.staffTop + (mobile ? 58 : 86);
    L.unit = mobile ? 15 : 24;
    L.markH = mobile ? 26 : 34; L.markW = mobile ? 3 : 3.6;
    L.tickH = mobile ? 12 : 15; L.tickW = 1.5;
    if (mobile) {
      const size = Math.min(L.Wd, Hh * 0.4);
      L.grid = { x: mx, y: Hh * 0.43, size };
    } else {
      const size = Math.min(Hh * 0.56, W * 0.36);
      L.grid = { x: W - mx - size, y: (Hh - size) / 2 + 8, size };
    }
    L.dotR = mobile ? 6 : 8;
    L.cast1 = Hh * (mobile ? 0.22 : 0.27);
    L.cast2 = Hh * (mobile ? 0.62 : 0.66);
  }

  // ---------- mark states ----------
  // A mark state: {x, y, w, h, a, c}. c = 'you' | 'them'
  function lineState(e, unit, scroll, yTop = L.staffTop, yBot = L.staffBot) {
    const x = L.mx + 64 + e.pos * unit - scroll;
    return e.t === 'h'
      ? { x, y: yTop, w: L.markW, h: L.markH, a: 1, c: 'you' }
      : { x, y: yBot, w: L.tickW, h: L.tickH, a: 1, c: 'them' };
  }
  function gridState(e) {
    const g = L.grid, cell = g.size / 10;
    const col = e.k % 10, row = Math.floor(e.k / 10);
    const x = g.x + (col + 0.5) * cell, y = g.y + (row + 0.5) * cell;
    return e.t === 'h'
      ? { x, y, w: Math.max(3, cell * 0.1), h: cell * 0.66, a: 1, c: 'you' }
      : { x, y, w: 1.6, h: cell * 0.3, a: 1, c: 'them' };
  }
  function blend(s0, s1, p) {
    return { x: lerp(s0.x, s1.x, p), y: lerp(s0.y, s1.y, p), w: lerp(s0.w, s1.w, p), h: lerp(s0.h, s1.h, p), a: lerp(s0.a, s1.a, p), c: p < 0.5 ? s0.c : s1.c };
  }
  function drawMark(s, attack = 1) {
    if (s.a <= 0.003) return;
    const k = attack < 1 ? ease.back(attack) : 1;
    const h = s.h * k, w = s.w;
    ctx.globalAlpha = clamp(s.a * Math.min(1, attack * 3), 0, 1);
    ctx.fillStyle = s.c === 'you' ? C.you : C.them;
    ctx.fillRect(s.x - w / 2, s.y - h / 2, w, h);
    ctx.globalAlpha = 1;
  }
  function dot(x, y, r, col, a = 1) {
    if (a <= 0.003 || r <= 0) return;
    ctx.globalAlpha = a; ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  }
  function hline(x0, x1, y, col, a = 1, dash = null, lw = 1) {
    if (a <= 0.003 || x1 <= x0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = lw;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x0, y + 0.5); ctx.lineTo(x1, y + 0.5); ctx.stroke(); ctx.restore();
  }
  function label(txt, x, y, col, a = 1, size = 11, align = 'left', font = 'Plex Mono', weight = 500, italic = false) {
    if (a <= 0.003) return;
    ctx.globalAlpha = a; ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px "${font}"`;
    if (font === 'Plex Mono') { try { ctx.letterSpacing = '0.12em'; } catch (_) { /* older engines */ } }
    ctx.fillText(txt, x, y);
    try { ctx.letterSpacing = '0px'; } catch (_) { /* noop */ }
    ctx.globalAlpha = 1;
  }
  function staves(a, x1p = 1, yTop = L.staffTop, yBot = L.staffBot) {
    const x1 = L.mx + L.Wd * x1p;
    hline(L.mx, x1, yTop, C.rule, a);
    hline(L.mx, x1, yBot, C.rule, a);
  }

  // ---------- scene text ----------
  function chars(s) {
    // words stay unbroken; spaces stay breakable so captions wrap at 390px
    let i = 0;
    return s.split(' ').map((w) => `<span class="w">${[...w].map((ch) => `<span class="c" data-i="${i++}">${esc(ch)}</span>`).join('')}</span>`).join('<span class="c"> </span>');
  }
  function mountTexts(sc) {
    [...scriptEl.children].forEach((el) => { el.classList.add('out'); setTimeout(() => el.remove(), 420); });
    const make = (tx, cls) => {
      const el = document.createElement('div');
      el.className = cls + ' ' + tx.cls;
      if (tx.cascade) {
        el.innerHTML = chars(tx.text);
        el.querySelectorAll('.c').forEach((c, i) => { c.style.animationDelay = `${i * 16}ms`; });
      } else el.innerHTML = tx.html;
      return el;
    };
    sc.els = [];
    (sc.texts || []).forEach((tx) => {
      let el;
      if (tx.stack) {
        el = document.createElement('div'); el.className = 'blk stack';
        tx.parts.forEach((pt) => { const c = make(pt, 'part'); el.appendChild(c); sc.els.push({ el: c, at: pt.at, out: pt.out, shown: false }); });
      } else { el = make(tx, 'blk'); sc.els.push({ el, at: tx.at, out: tx.out, shown: false }); }
      const top = Array.isArray(tx.top) ? tx.top[L.mobile ? 1 : 0] : tx.top;
      el.style.top = typeof top === 'number' ? `${(top * 100).toFixed(2)}%` : top;
      if (tx.left) el.style.left = tx.left;
      if (tx.width) el.style.maxWidth = tx.width;
      scriptEl.appendChild(el);
    });
  }
  function updateTexts(sc, t) {
    (sc.els || []).forEach((o) => {
      const show = RM ? true : t >= o.at && !(o.out != null && t >= o.out);
      if (show && !o.shown) { o.el.classList.add('in'); o.shown = true; }
      if (!show && o.shown) { o.el.classList.remove('in'); o.shown = false; }
    });
  }

  // ---------- scenes ----------
  function buildScenes(r) {
    const ev = P.ev;
    const first = ev.filter((e) => e.gi === 0);
    const lz = r.craft.leashLength;
    const unitWord = lz.unit === 'agent-requests' ? 'requests' : 'tool calls';
    const fw = r.winks.find((w) => w.id === 'first-words');
    let firstLine = 'You write first.';
    let firstWhen = '';
    if (fw) {
      const m = fw.text.match(/(\d{4})-(\d{2})-(\d{2}) at (\d{2}:\d{2})/);
      if (m) firstWhen = `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[4]}.`;
    } else if (r.capturedWindow.startDate) {
      const m = r.capturedWindow.startDate.split('-');
      firstWhen = `${MONTHS[+m[1] - 1]} ${+m[2]}.`;
    }
    const dark = L.house === 'dark';
    const prelim = r.format === 'preliminary' || r.format === 'empty';
    const humanPct = P.H, agentPct = P.A;
    const S = [];

    // timing of playback for the call scene: each human stroke waits a breath, ticks follow evenly
    const playT = []; { let t = 0.35; ev.forEach((e) => { if (e.gi === 0) { playT.push(-1); return; } t += e.t === 'h' ? 0.5 : 0.065; playT.push(t); }); }
    const callDur = 11;
    const callScroll = (t) => {
      let head = 0; ev.forEach((e, k) => { if (e.gi === 0 || playT[k] <= t) head = Math.max(head, e.pos); });
      const target = L.mx + 64 + head * L.unit - (L.mx + L.Wd * (L.mobile ? 0.8 : 0.66));
      return Math.max(0, target);
    };
    // smooth scroll: low-pass of the head over time (deterministic: sample a few steps behind)
    const smoothScroll = (t) => { let s = 0, n = 0; for (let d = 0; d <= 0.6; d += 0.1) { s += callScroll(Math.max(0, t - d)); n++; } return s / n; };

    const dotsCenter = () => ({ x: L.W / 2, y1: L.H * 0.5 - 18, y2: L.H * 0.5 + 18, r: L.dotR });
    const slotDots = (id) => {
      const el = scriptEl.querySelector(`[data-slot="${id}"]`);
      if (!el) return null;
      const b = el.getBoundingClientRect(); if (!b.width) return null;
      const em = parseFloat(getComputedStyle(el).fontSize);
      const r = em * 0.052;
      return { x: b.left + b.width / 2, y1: b.bottom - em * 0.4, y2: b.bottom - r, r };
    };

    // 0 — Opening: the colon. Two dots, one each. Then they part and draw the staves.
    S.push({
      id: 'open', dur: 8.6, settle: 2.6, // reduced motion: the still is co:authored with its colon in place
      texts: [
        { stack: true, top: [0.3, 0.3], parts: [
          { at: 0.3, out: 5.8, cls: 'title', html: 'co<span class="slot" data-slot="open"></span>authored' },
          { at: 2.8, out: 5.8, cls: 'mono', cascade: true, text: `${r.year} · ${prelim ? 'a rehearsal' : 'a duet in two hands'}` },
        ] },
        { at: 3.4, cls: 'dir', top: [0.66, 0.66], html: '(A year written in two hands. The record kept <span class="you">when</span> each of you spoke — never the words.)' },
      ],
      onEnter() { this.f = [false, false]; },
      draw(t) {
        const d = slotDots('open') || dotsCenter();
        if (t >= 1.3 && !this.f[0]) { this.f[0] = true; Sound.hand(146.83); }
        if (t >= 1.9 && !this.f[1]) { this.f[1] = true; Sound.tick(2); }
        const a1 = RM ? 1 : ease.out(seg(t, 1.3, 0.3)), a2 = RM ? 1 : ease.out(seg(t, 1.9, 0.3));
        const drop1 = RM ? 0 : (1 - ease.back(seg(t, 1.3, 0.38))) * -26, drop2 = RM ? 0 : (1 - ease.back(seg(t, 1.9, 0.38))) * 26;
        const part = RM ? 0 : ease.inOut(seg(t, 6.0, 1.5));
        const draw = RM ? 0 : ease.inOut(seg(t, 6.6, 1.7));
        const x = lerp(d.x, L.mx, part);
        const y1 = lerp(d.y1 + drop1, L.staffTop, part), y2 = lerp(d.y2 + drop2, L.staffBot, part);
        const rr = lerp(d.r || L.dotR, L.dotR * 0.65, part);
        staves(1, draw);
        dot(x, y1, rr, C.you, a1);
        dot(x, y2, rr, C.them, a2);
        if (part > 0 && part < 1) { ctx.globalAlpha = 0.35 * (1 - part); ctx.fillStyle = C.rule; ctx.fillRect(x - 0.5, y1, 1, y2 - y1); ctx.globalAlpha = 1; }
      },
      state: null,
    });

    // 1 — First words: the top dot becomes the first stroke; the bottom dot answers.
    S.push({
      id: 'first', dur: 6.4, settle: 4.5,
      texts: [
        { at: 0.3, cls: 'dir', top: [0.16, 0.14], html: `(${firstWhen ? `<span class="num">${esc(firstWhen)}</span> ` : ''}${firstLine})` },
        { at: 2.3, cls: 'dir', top: [0.66, 0.66], html: '(The agents answer.)' },
      ],
      onEnter() { this.fired = new Set(); },
      reveal(e, t) { return e.t === 'h' ? 1.1 : 2.5 + e.j * 0.11; },
      draw(t) {
        staves(1);
        labels(1, 0);
        const d0 = { x: L.mx, y: L.staffTop }, d1 = { x: L.mx, y: L.staffBot };
        const pTravel = ease.inOut(seg(t, 0.2, 0.9));
        dot(lerp(d0.x, L.mx + 64 - 18, pTravel), d0.y, L.dotR * 0.65 * (1 - seg(t, 1.0, 0.2)), C.you);
        dot(L.mx, d1.y, L.dotR * 0.65 * (1 - seg(t, 2.4, 0.2)), C.them);
        threads(first.filter((e) => t >= this.reveal(e, t)).map((e) => ({ e, s: lineState(e, L.unit, 0) })));
        first.forEach((e) => {
          const at = this.reveal(e, t);
          if (t < at) return;
          if (!this.fired.has(e.k)) { this.fired.add(e.k); e.t === 'h' ? Sound.hand() : Sound.tick(e.j); }
          drawMark(lineState(e, L.unit, 0), RM ? 1 : seg(t, at, 0.22));
        });
      },
      state(e, t) { return lineState(e, L.unit, 0); },
    });

    // 2 — Call and response: the phrase plays on. Median leash is the first measure.
    const lzMax = lz.eligible ? lz.maxCount : null;
    S.push({
      id: 'call', dur: callDur, settle: callDur,
      texts: [
        { at: 0.3, cls: 'dir', top: [0.14, 0.12], html: `(You prompt. ${lz.eligible ? `Then, typically, ${word(P.median)} ${unitWord} before you step back in.` : 'They answer, you return.'})` },
        lz.eligible ? { at: 2.2, cls: 'mono', top: [0.68, 0.66], cascade: true, text: `median leash ${P.median} · 90th percentile ${lz.p90} · longest ${lzMax} ${unitWord} (${fmt(lz.maxActiveMinutes)} min)` } : null,
        { at: 6.6, cls: 'mono them', top: [0.75, 0.73], cascade: true, text: `phrase drawn from your leash distribution · not a literal session` },
      ].filter(Boolean),
      onEnter() { this.fired = new Set(ev.filter((e) => e.gi === 0).map((e) => e.k)); },
      draw(t) {
        staves(1);
        labels(1, seg(t, 7.2, 0.8));
        const sc = RM ? smoothScroll(callDur) : smoothScroll(t);
        const vis = [];
        ev.forEach((e, k) => { const at = e.gi === 0 ? -9 : playT[k]; if ((RM ? 99 : t) >= at) { const s = lineState(e, L.unit, sc); s.a *= clamp((s.x - L.mx + 10) / 60, 0, 1); vis.push({ e, s }); } });
        threads(vis);
        ev.forEach((e, k) => {
          const at = e.gi === 0 ? -9 : playT[k];
          const tt = RM ? 99 : t;
          if (tt < at) return;
          if (!this.fired.has(k)) { this.fired.add(k); e.t === 'h' ? Sound.hand(146.83 * (e.hi % 3 === 2 ? 1.122 : 1)) : Sound.tick(e.j + e.gi); }
          const s = lineState(e, L.unit, sc);
          if (s.x < -10 || s.x > L.W + 10) return;
          // fade the left edge so the line reads as "the year continues"
          s.a *= clamp((s.x - L.mx + 10) / 60, 0, 1);
          drawMark(s, RM ? 1 : seg(tt, at, 0.22));
        });
      },
      state(e) {
        const sc = smoothScroll(callDur);
        const k = e.k; const at = e.gi === 0 ? -9 : playT[k];
        const s = lineState(e, L.unit, sc);
        if (at > callDur) s.a = 0;
        s.a *= clamp((s.x - L.mx + 10) / 60, 0, 1);
        return s;
      },
    });

    // 3 — Pilot split: zoom out to the whole phrase, then fold the line into a page of 100.
    const fitUnit = (L.Wd - 80) / P.span;
    S.push({
      id: 'split', dur: 9.5, settle: 5.4,
      texts: [
        { at: 3.6, cls: 'dir', top: [0.2, 0.12], html: `(Of every hundred turns, <span class="you">${word(humanPct)}</span> were yours.)`, width: L.mobile ? null : `${Math.round(L.grid.x - L.mx - 40)}px` },
        { at: 4.6, cls: 'big num', top: [0.42, 0.3], html: `<span class="you">${humanPct}</span><span class="them">:${agentPct}</span>` },
        { at: 5.6, cls: 'mono', top: [0.62, 0.92], cascade: true, text: L.mobile ? `pilot split · you : agents` : `pilot split · your prompts : agent actions · ${fmt(r.totals.humanPrompts)} prompts in all` },
      ],
      draw(t) {
        const pz = RM ? 1 : ease.inOut(seg(t, 0.2, 2.0));
        const sAlpha = 1 - ease.out(seg(t, 2.4, 1.2));
        staves(sAlpha);
        labels(sAlpha, sAlpha);
        ev.forEach((e) => this.drawOne(e, t, pz));
      },
      drawOne(e, t, pz) {
        const from = S[2].state(e);
        const fitted = lineState(e, fitUnit, 0);
        let s = blend({ ...from, a: Math.max(from.a, 0) }, fitted, pz);
        if (from.a === 0) s.a = pz; // unplayed marks arrive with the zoom
        const pg = RM ? 1 : ease.inOut(seg(t, 2.6 + e.k * 0.014, 1.1));
        s = blend(s, gridState(e), pg);
        drawMark(s);
      },
      state(e) { return gridState(e); },
    });

    // 4a — Nobody typing (unattended runs)
    const un = r.delegation.unattended;
    const orch = r.delegation.orchestra;
    if (un.eligible && un.longestRunMinutes > 0) {
      const lastHuman = ev.find((e) => e.t === 'h');
      const agents = ev.filter((e) => e.t === 'a');
      const x0 = () => L.mx + L.Wd * (L.mobile ? 0.08 : 0.1);
      const aliveState = (e) => {
        if (e.t === 'h') return e === lastHuman ? { x: x0(), y: L.staffTop, w: L.markW, h: L.markH, a: 1, c: 'you' } : { ...gridState(e), a: 0, y: gridState(e).y - 30 };
        const n = agents.length; const i = e.ai;
        return { x: L.mx + L.Wd * (0.15 + 0.82 * (i / Math.max(1, n - 1))), y: L.staffBot, w: L.tickW, h: L.tickH, a: 1, c: 'them' };
      };
      S.push({
        id: 'alone', dur: 10.5, settle: 6.5,
        texts: [
          { at: 0.5, cls: 'dir', top: [0.14, 0.12], html: '(Nobody is typing.)' },
          { at: 3.0, cls: 'dir', top: [0.22, 0.18], html: '(The agents keep going.)' },
          { at: 6.4, cls: 'mono', top: [0.68, 0.68], cascade: true, text: `longest run after the last prompt · ≈ ${fmt(un.totalHours)} h of such work in the record` },
        ],
        onEnter() { this.fired = new Set(); },
        draw(t) {
          const sIn = ease.out(seg(t, 0.4, 1.0));
          staves(sIn);
          labels(sIn, 0);
          ev.forEach((e) => {
            const delay = e.t === 'a' ? 1.0 + e.ai * (RM ? 0 : 0.045) : 0.2;
            const p = RM ? 1 : ease.inOut(seg(t, delay, 0.75));
            if (e.t === 'a' && p > 0.6 && !this.fired.has(e.k)) { this.fired.add(e.k); if (e.ai % 3 === 0) Sound.tick(e.ai, 0.6); }
            drawMark(blend(gridState(e), aliveState(e), p));
          });
          // rest: the human staff carries a dotted silence where the agents run on
          const restP = RM ? 1 : ease.inOut(seg(t, 2.4, 3.6));
          const rx0 = x0() + 18, rx1 = L.mx + L.Wd * 0.97;
          hline(rx0, lerp(rx0, rx1, restP), L.staffTop, C.you, 0.55, [2, 6], 1.5);
          label('NO PROMPTS', rx0, L.staffTop - 14, C.muted, ease.out(seg(t, 3.2, 0.8)), L.mobile ? 9 : 10);
          // bracket over the run
          const bp = RM ? 1 : ease.out(seg(t, 4.6, 1.0));
          if (bp > 0) {
            const bx0 = L.mx + L.Wd * 0.15, bx1 = lerp(bx0, L.mx + L.Wd * 0.97, bp), by = L.staffBot + (L.mobile ? 22 : 28);
            ctx.save(); ctx.strokeStyle = C.them; ctx.globalAlpha = 0.9; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(bx0, by - 6); ctx.lineTo(bx0, by); ctx.lineTo(bx1, by); ctx.lineTo(bx1, by - 6); ctx.stroke(); ctx.restore();
            label(`${fmt(un.longestRunMinutes)} minutes`, bx0, by + (L.mobile ? 30 : 42), C.them, bp, L.mobile ? 24 : 34, 'left', 'Newsreader', 330, false);
          }
        },
        state(e) { return aliveState(e); },
        extra: { x0 },
      });
    }

    // 4b — Divisi (subagent orchestra): the agents' staff splits into parts that phase against each other.
    if (orch.eligible && orch.maxConcurrent > 1) {
      const N = clamp(orch.maxConcurrent, 2, 12);
      const agents = ev.filter((e) => e.t === 'a');
      const cols = Math.ceil(agents.length / N);
      const prev = S[S.length - 1];
      const gap = () => Math.min(L.mobile ? 24 : 30, (L.H * 0.86 - L.staffBot) / N);
      const yOf = (i) => L.staffBot + i * gap();
      const divState = (e) => {
        if (e.t === 'h') return e.hi === 0 ? { x: L.mx + L.Wd * (L.mobile ? 0.08 : 0.1), y: L.staffTop, w: L.markW, h: L.markH, a: 1, c: 'you' } : { ...prev.state(e), a: 0 };
        const row = e.ai % N, col = Math.floor(e.ai / N);
        return { x: L.mx + L.Wd * (0.15 + 0.82 * (col / Math.max(1, cols - 1))), y: yOf(row), w: L.tickW, h: L.tickH * 0.85, a: 1, c: 'them' };
      };
      const beat = 3.4; // conductor's downbeat period (s)
      S.push({
        id: 'divisi', dur: 12, settle: 2.6,
        texts: [
          { at: 0.4, cls: 'dir', top: [0.1, 0.1], html: '(Divisi. The agents split into parts.)' },
          { at: 3.2, cls: 'big num', top: [0.17, 0.17], html: `<span class="them">${fmt(orch.totalSpawns)}</span>` },
          { at: 4.2, cls: 'mono them', top: [0.32, 0.27], cascade: true, text: `subagents launched · never more than ${orch.maxConcurrent} at once` },
          r.delegation.parallelism.eligible ? { at: 7.0, cls: 'mono', top: [0.89, 0.86], cascade: true, text: `≈ ${r.delegation.parallelism.factor.toFixed(1)}× parallelism (estimated): agent-hours stacked past the wall clock` } : null,
        ].filter(Boolean),
        onEnter() { this.lastBeat = -1; },
        draw(t) {
          const split = RM ? 1 : ease.inOut(seg(t, 0.3, 1.6));
          hline(L.mx, L.mx + L.Wd, L.staffTop, C.rule, 1);
          for (let i = 0; i < N; i++) hline(L.mx, L.mx + L.Wd, lerp(L.staffBot, yOf(i), split), C.rule, i === 0 ? 1 : split);
          label('YOU', L.mx, L.staffTop - (L.mobile ? 24 : 30), C.muted, 1, L.mobile ? 9 : 10);
          label(`THE AGENTS · ${N} PARTS`, L.mx, L.staffBot - 12, C.muted, split, L.mobile ? 9 : 10);
          const tb = t - 2.0; // downbeats start once parts exist
          const nb = tb >= 0 ? Math.floor(tb / beat) : -1;
          if (!RM && nb > this.lastBeat) { this.lastBeat = nb; Sound.hand(110); }
          const since = tb >= 0 ? tb - nb * beat : -1;
          const xHand = L.mx + L.Wd * (L.mobile ? 0.08 : 0.1);
          // the cue: a hairline from the hand down through every part
          if (!RM && since >= 0 && since < 0.5) {
            ctx.globalAlpha = 0.7 * (1 - since / 0.5); ctx.fillStyle = C.you;
            ctx.fillRect(xHand - 0.5, L.staffTop, 1, yOf(N - 1) - L.staffTop + 8); ctx.globalAlpha = 1;
          }
          // the parts' own texture: fine ghost ticks that only light up as the phase front passes
          if (split > 0.2) {
            const step = L.mobile ? 9 : 12;
            ctx.fillStyle = C.them;
            for (let row = 0; row < N; row++) {
              const y = yOf(row);
              const speed = (L.Wd * 0.38) * (1 + row * 0.055);
              const front = since >= 0 ? L.mx + L.Wd * 0.15 + since * speed : -1e4;
              for (let x = L.mx + L.Wd * 0.15; x <= L.mx + L.Wd * 0.97; x += step) {
                const dd = x - front; const pulse = RM ? 0 : Math.exp(-(dd * dd) / (2 * 46 * 46));
                const tail = !RM && dd < 0 && dd > -260 ? 0.25 * (1 + dd / 260) : 0;
                const a = (0.1 + 0.7 * pulse + tail) * split; const hh = L.tickH * 0.55 * (1 + 0.8 * pulse);
                ctx.globalAlpha = a; ctx.fillRect(x - 0.5, y - hh / 2, 1, hh);
              }
            }
            ctx.globalAlpha = 1;
          }
          ev.forEach((e) => {
            const s0 = prev.state(e), s1 = divState(e);
            const p = RM ? 1 : ease.inOut(seg(t, 0.3 + (e.t === 'a' ? (e.ai % N) * 0.07 : 0), 1.5));
            const s = blend(s0, s1, p);
            if (e.t === 'a' && since >= 0) {
              // Reich: every part starts together on the downbeat, then drifts at its own tempo.
              const row = e.ai % N;
              const speed = (L.Wd * 0.38) * (1 + row * 0.055);
              const front = L.mx + L.Wd * 0.15 + since * speed;
              const dist = s.x - front;
              const pulse = Math.exp(-(dist * dist) / (2 * 46 * 46));
              s.a = 0.35 + 0.65 * pulse; s.h *= 1 + 0.9 * pulse;
              if (pulse > 0.96 && Math.floor(e.ai / N) % 3 === 0 && !RM) { if (!e._f || e._f !== nb) { e._f = nb; Sound.tick(row, 0.35); } }
            }
            if (e.t === 'h' && e.hi === 0 && since >= 0 && !RM) s.h *= 1 + 0.4 * Math.exp(-since * 8);
            drawMark(s);
          });
        },
        state(e) { return divState(e); },
      });
    }

    // 4c — Unison (sparse fallback: one thread at a time, short leash)
    if (!(un.eligible && un.longestRunMinutes > 0) && !(orch.eligible && orch.maxConcurrent > 1)) {
      const yT = () => L.H * 0.5 - 16, yB = () => L.H * 0.5 + 16;
      const fit = () => (L.Wd - 80) / P.span;
      S.push({
        id: 'unison', dur: 9.5, settle: 2.4,
        texts: [
          { at: 0.5, cls: 'dir', top: [0.14, 0.12], html: '(One voice answers at a time.)' },
          lz.eligible ? { at: 2.8, cls: 'dir', top: [0.24, 0.22], html: `(A short leash: ${word(P.median)} ${unitWord}, then you again.)` } : null,
          { at: 5.0, cls: 'mono', top: [0.64, 0.64], cascade: true, text: `parallelism ${r.delegation.parallelism.factor.toFixed(1)}× · no long unattended runs on record` },
        ].filter(Boolean),
        draw(t) {
          const p = RM ? 1 : ease.inOut(seg(t, 0.2, 1.6));
          const sIn = ease.out(seg(t, 1.2, 1.0));
          hline(L.mx, L.mx + L.Wd, yT(), C.rule, sIn); hline(L.mx, L.mx + L.Wd, yB(), C.rule, sIn);
          const playX = L.mx + 64 + ((t * 9) % (P.span + 14)) * fit();
          ev.forEach((e) => {
            const s = blend(gridState(e), lineState(e, fit(), 0, yT(), yB()), p);
            if (!RM && p >= 1) { const d = Math.abs(s.x - playX); s.a = 0.45 + 0.55 * Math.exp(-(d * d) / 300); }
            drawMark(s);
          });
          label('YOU', L.mx, yT() - 26, C.muted, sIn, 10); label('THE AGENT', L.mx, yB() + 32, C.muted, sIn, 10);
        },
        state(e) { return lineState(e, fit(), 0, yT(), yB()); },
      });
    }

    // 5 — Cast list (identity reveal): every mark returns to its dot. The colon, stretched into a cast list.
    const arch = r.archetype;
    const youName = arch.title.replace(/^(.)/, (c) => c);
    const sn = r.rhythm.solarNoon;
    const youMeta = [sn.eligible && sn.peakTimeFormatted ? `most often at ${sn.peakTimeFormatted}` : null, `${fmt(r.capturedWindow.activeDays)} active ${r.capturedWindow.activeDays === 1 ? 'day' : 'days'}`, `${fmt(r.totals.humanPrompts)} prompts`].filter(Boolean).join(' · ');
    const fams = (r.capabilities.modelIds !== 'absent' ? r.evolution.modelRiver.families : []).slice().sort((a, b) => b.totalRequests - a.totalRequests).map((f) => f.displayName);
    const harn = r.capturedWindow.perHarness.map((h) => h.displayName);
    const agentsMeta = [harn.length ? `via ${listJoin(harn)}` : null, orch.eligible && orch.totalSpawns ? `${fmt(orch.totalSpawns)} subagents` : null, `${fmt(r.totals.agentRequests)} requests`].filter(Boolean).join(' · ');
    const provisional = arch.isProvisional;
    const prevForCast = () => S[castIndex - 1];
    const castDot = (c) => ({ x: L.mx + L.dotR, y: (c === 'you' ? L.cast1 : L.cast2) + (L.mobile ? 6 : 8) });
    const castIndex = S.length;
    const textLeft = `calc(var(--gutter) + ${L.mobile ? 26 : 40}px)`;
    S.push({
      id: 'cast', dur: 12, settle: 2.0,
      texts: [
        { at: 1.6, cls: 'mono', top: [0.13, 0.12], cascade: true, text: 'dramatis personae', left: textLeft },
        { stack: true, top: L.cast1 / L.H, left: textLeft, parts: [
          { at: 2.4, cls: 'cue', html: 'You' },
          { at: 2.4, cls: 'big', html: `${provisional ? '' : 'the '}${esc(youName)}` },
          { at: 3.6, cls: 'dir tag', html: esc(arch.tagline) },
          { at: 4.4, cls: 'mono', cascade: true, text: provisional ? `provisional · ${fmt(r.totals.sessions)} sessions on record · casting completes after 11 sessions over 6 days` : youMeta },
        ] },
        { stack: true, top: `calc(${(L.cast2 / L.H * 100).toFixed(2)}% - ${L.mobile ? 4 : 6}px)`, left: textLeft, parts: [
          { at: 5.4, cls: 'cue', html: fams.length > 1 ? 'The agents' : 'The agent' },
          { at: 5.6, cls: 'agents-line', cascade: true, text: fams.length ? fams.join(', ') : 'Your agents' },
          { at: 6.8, cls: 'mono them', cascade: true, text: agentsMeta },
        ] },
      ],
      onEnter() { this.f = [false, false]; },
      draw(t) {
        const prevS = prevForCast();
        const d1 = castDot('you'), d2 = castDot('them');
        let arrivedY = 0, arrivedA = 0, nY = 0, nA = 0;
        ev.forEach((e) => {
          const s0 = prevS.state(e);
          const d = e.t === 'h' ? d1 : d2;
          const delay = (RM ? 0 : 0.1 + ((e.k * 37) % 100) / 100 * 0.6);
          const p = RM ? 1 : ease.inOut(seg(t, delay, 1.0));
          const s = blend(s0, { x: d.x, y: d.y, w: 1, h: 1, a: s0.a, c: s0.c }, p);
          s.a *= 1 - seg(p, 0.85, 0.15);
          drawMark(s);
          if (e.t === 'h') { nY++; if (p >= 1) arrivedY++; } else { nA++; if (p >= 1) arrivedA++; }
        });
        const fy = arrivedY / Math.max(1, nY), fa = arrivedA / Math.max(1, nA);
        if (fy >= 1 && !this.f[0]) { this.f[0] = true; Sound.hand(146.83); }
        if (fa >= 1 && !this.f[1]) { this.f[1] = true; Sound.tick(4); }
        dot(d1.x, d1.y, L.dotR * Math.sqrt(fy), C.you, fy > 0 ? 1 : 0);
        dot(d2.x, d2.y, L.dotR * Math.sqrt(fa), C.them, fa > 0 ? 1 : 0);
        // a hairline joins them once both are cast — the colon, stretched
        const j = RM ? 1 : ease.inOut(seg(t, 1.8, 1.2));
        if (j > 0) { ctx.globalAlpha = 0.5; ctx.fillStyle = C.rule; ctx.fillRect(d1.x - 0.5, d1.y + L.dotR + 6, 1, (d2.y - d1.y - 2 * L.dotR - 12) * j); ctx.globalAlpha = 1; }
      },
      state() { return null; },
    });

    // 6 — Plate (share artifact): the two dots fly into the plate's colon.
    S.push({
      id: 'plate', dur: 10.5, settle: 2.0,
      texts: [
        { at: 0.3, cls: 'dir', top: [0.14, 0.08], html: '(Curtain call.)' },
        { at: 2.4, cls: 'dir', top: [0.24, 0.14], html: '(A plate to keep. Dates, costs, paths and project names stay off it.)', width: L.mobile ? null : `${Math.round(L.W - L.mx * 2 - plateRect().w - 40)}px` },
      ],
      onEnter() { plateFig.hidden = false; },
      draw(t) {
        const rct = plateRect();
        const c = plate.colon; const k = rct.w / plate.w;
        const tgt1 = { x: rct.x + c.x * k, y: rct.y + c.y1 * k }, tgt2 = { x: rct.x + c.x * k, y: rct.y + c.y2 * k };
        const d1 = castDot('you'), d2 = castDot('them');
        const p = RM ? 1 : ease.inOut(seg(t, 0.4, 1.3));
        const r1 = lerp(L.dotR, c.r * k, p);
        const show = RM || t >= 1.6;
        if (show && !plateFig.classList.contains('in')) plateFig.classList.add('in');
        if (!show && plateFig.classList.contains('in')) plateFig.classList.remove('in');
        const fade = RM ? 0 : 1 - seg(t, 1.9, 0.5);
        dot(lerp(d1.x, tgt1.x, p), lerp(d1.y, tgt1.y, p), r1, C.you, fade);
        dot(lerp(d2.x, tgt2.x, p), lerp(d2.y, tgt2.y, p), r1, C.them, fade);
      },
      onExit() { plateFig.classList.remove('in'); plateFig.hidden = true; },
      state() { return null; },
    });

    // 7 — Exeunt
    S.push({
      id: 'exit', dur: 9, settle: 6,
      texts: [
        { stack: true, top: [0.3, 0.3], parts: [
          { at: 0.2, cls: 'title', html: 'co<span class="slot" data-slot="exit"></span>authored' },
        ] },
        { at: 1.4, cls: 'dir', top: [0.62, 0.6], html: '(Exeunt.)' },
        { at: 3.2, cls: 'mono', top: [0.7, 0.68], cascade: true, text: 'nothing left this machine · 0 bytes sent' },
        { at: 5.6, cls: 'mono', top: [0.75, 0.73], cascade: true, text: 'R — replay' },
      ],
      draw(t) {
        const d = slotDots('exit') || dotsCenter();
        const inn = RM ? 1 : ease.out(seg(t, 0.6, 0.6));
        const a1 = RM ? 1 : 1 - seg(t, 2.8, 1.0);
        const a2 = RM ? 1 : 1 - seg(t, 4.2, 1.6); // the agents' dot lingers a beat longer
        dot(d.x, d.y1, d.r, C.you, a1 * inn);
        dot(d.x, d.y2, d.r, C.them, a2 * inn);
      },
      state() { return null; },
    });

    return S;
  }

  // Hand-off threads: a hairline from each prompt down to the first answer, and from the last answer back up.
  function threads(list) {
    ctx.save(); ctx.strokeStyle = C.rule; ctx.lineWidth = 1;
    for (let i = 0; i < list.length; i++) {
      const cur = list[i], nx = list[i + 1];
      if (!nx) break;
      if (cur.e.t !== nx.e.t) {
        const a = Math.min(cur.s.a, nx.s.a); if (a <= 0.01) continue;
        const down = cur.e.t === 'h';
        const x0 = cur.s.x, y0 = cur.s.y + (down ? cur.s.h / 2 : -cur.s.h / 2);
        const x1 = nx.s.x, y1 = nx.s.y + (down ? -nx.s.h / 2 : nx.s.h / 2);
        ctx.globalAlpha = a * (down ? 0.9 : 0.45);
        ctx.beginPath(); ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(x0, (y0 + y1) / 2, x1, (y0 + y1) / 2, x1, y1); ctx.stroke();
      }
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function labels(aName, aCount) {
    const yT = L.staffTop - (L.mobile ? 24 : 30), yB = L.staffBot + (L.mobile ? 32 : 40);
    label('YOU', L.mx, yT, C.muted, aName, L.mobile ? 9 : 10);
    label('THE AGENTS', L.mx, yB, C.muted, aName, L.mobile ? 9 : 10);
    if (aCount > 0) {
      const off = L.mobile ? 34 : 46;
      label(`${fmt(R.totals.humanPrompts)} PROMPTS`, L.mx + off, yT, C.you, aCount, L.mobile ? 9 : 10);
      label(`${fmt(R.totals.agentRequests)} REQUESTS${R.capabilities.toolNames !== 'absent' && R.totals.toolCalls ? ` · ${fmt(R.totals.toolCalls)} TOOL CALLS` : ''}`, L.mx + (L.mobile ? 88 : 116), yB, C.them, aCount, L.mobile ? 9 : 10);
    }
  }

  // ---------- share plate (canvas → PNG) ----------
  function plateRect() {
    const b = plateFig.getBoundingClientRect();
    if (b.width > 0) return { x: b.left, y: b.top, w: b.width, h: b.height };
    // before first layout, mirror the CSS
    if (L.mobile) { const w = Math.min(L.W - 2 * L.mx, L.H * 0.52 * 0.8); return { x: L.mx, y: L.H - 120 - w * 1.25, w, h: w * 1.25 }; }
    const h = Math.min(L.H * 0.78, 760); return { x: L.W - L.mx - h * 0.8, y: (L.H - h) / 2, w: h * 0.8, h };
  }

  function wrap(c, text, maxW) {
    const words = text.split(' '); const lines = []; let cur = '';
    words.forEach((w) => { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines;
  }

  function renderPlate(r) {
    const W = 1080, H = 1350, pad = 84;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const ls = (v) => { try { c.letterSpacing = v; } catch (_) { /* */ } };
    c.fillStyle = C.ground; c.fillRect(0, 0, W, H);
    const prelim = r.format === 'preliminary' || r.format === 'empty';
    // head
    c.textBaseline = 'alphabetic';
    c.font = '500 24px "Plex Mono"'; ls('0.16em'); c.fillStyle = C.text; c.textAlign = 'left';
    c.fillText(`COAUTHORED ${r.year}`, pad, 118);
    c.fillStyle = C.muted; c.textAlign = 'right';
    c.fillText(prelim ? 'A REHEARSAL · METADATA ONLY' : 'METADATA ONLY', W - pad, 118);
    ls('0px');
    c.fillStyle = C.rule; c.fillRect(pad, 146, W - 2 * pad, 1.5);

    // the ratio: 1 : N — one prompt, N steps. The colon is the mark.
    const lz = r.craft.leashLength;
    const n = lz.eligible ? Math.max(1, lz.median) : Math.max(1, Math.round(r.craft.pilotSplit.agentActionsShare / Math.max(0.01, r.craft.pilotSplit.humanPromptsShare)));
    const unitWord = lz.eligible ? (lz.unit === 'agent-requests' ? 'requests' : 'tool calls') : 'agent actions';
    const size = String(n).length > 1 ? 380 : 440;
    c.font = `300 ${size}px "Newsreader"`; c.textAlign = 'left';
    try { c.fontVariationSettings = '"opsz" 72'; } catch (_) { /* */ }
    const base = 640;
    c.fillStyle = C.you; c.fillText('1', pad - 10, base);
    const w1 = c.measureText('1').width;
    const colonX = pad - 10 + w1 + size * 0.17, cr = size * 0.052;
    const y1 = base - size * 0.43, y2 = base - cr;
    c.fillStyle = C.you; c.beginPath(); c.arc(colonX, y1, cr, 0, Math.PI * 2); c.fill();
    c.fillStyle = C.them; c.beginPath(); c.arc(colonX, y2, cr, 0, Math.PI * 2); c.fill();
    c.fillStyle = C.them; c.fillText(String(n), colonX + size * 0.15, base);

    c.font = 'italic 340 42px "Newsreader"'; c.fillStyle = C.text;
    c.fillText(`One prompt, then ${word(n)} ${n === 1 ? unitWord.replace(/s$/, '') : unitWord}.`, pad, base + 78);
    c.font = '500 20px "Plex Mono"'; ls('0.12em'); c.fillStyle = C.muted;
    c.fillText(lz.eligible ? `MEDIAN LEASH · LONGEST ${lz.maxCount}` : 'AGENT ACTIONS PER PROMPT', pad, base + 122);
    ls('0px');

    // the page of 100 turns (signature)
    const gs = 330, gx = W - pad - gs, gy = 800, cell = gs / 10;
    P.ev.forEach((e) => {
      const col = e.k % 10, row = Math.floor(e.k / 10);
      const x = gx + (col + 0.5) * cell, y = gy + (row + 0.5) * cell;
      if (e.t === 'h') { c.fillStyle = C.you; const h = cell * 0.66; c.fillRect(x - 2, y - h / 2, 4, h); }
      else { c.fillStyle = C.them; const h = cell * 0.3; c.fillRect(x - 0.9, y - h / 2, 1.8, h); }
    });
    c.font = '500 17px "Plex Mono"'; ls('0.12em'); c.fillStyle = C.muted; c.textAlign = 'right';
    c.fillText(`${P.H} OF 100 TURNS YOURS`, W - pad, gy + gs + 34);
    ls('0px');

    // the cast
    c.textAlign = 'left';
    c.font = '500 18px "Plex Mono"'; ls('0.16em'); c.fillStyle = C.muted;
    c.fillText('YOU, CAST AS', pad, 836); ls('0px');
    const arch = r.archetype;
    c.font = '330 66px "Newsreader"'; c.fillStyle = C.text;
    const nameLines = wrap(c, (arch.isProvisional ? '' : 'the ') + arch.title, gx - pad - 40);
    nameLines.forEach((ln, i) => c.fillText(ln, pad, 908 + i * 66));
    c.font = 'italic 340 32px "Newsreader"'; c.fillStyle = C.text;
    const tagY = 908 + nameLines.length * 66 + 12;
    wrap(c, arch.tagline, gx - pad - 40).forEach((ln, i) => c.fillText(ln, pad, tagY + i * 38));

    // stats row (default-selected, non-sensitive only)
    const stats = r.shareableStats.filter((s) => s.defaultSelected && !s.sensitiveByDefault).slice(0, 3);
    c.fillStyle = C.rule; c.fillRect(pad, 1196, W - 2 * pad, 1.5);
    const colW = (W - 2 * pad) / Math.max(1, stats.length);
    stats.forEach((s, i) => {
      const x = pad + i * colW;
      c.font = '330 44px "Newsreader"'; c.fillStyle = C.text; c.fillText(s.value, x, 1252);
      c.font = '500 15px "Plex Mono"'; ls('0.12em'); c.fillStyle = C.muted; c.fillText(s.label.toUpperCase(), x, 1282); ls('0px');
    });
    return { canvas: cv, w: W, h: H, colon: { x: colonX, y1, y2, r: cr } };
  }

  // ---------- engine ----------
  function go(i, keepGhost = true) {
    i = clamp(i, 0, scenes.length - 1);
    const old = scenes[si];
    if (old && old.onExit) old.onExit();
    if (keepGhost && !RM) { ghost = ghost || document.createElement('canvas'); ghost.width = canvas.width; ghost.height = canvas.height; ghost.getContext('2d').drawImage(canvas, 0, 0); ghostT = 0; }
    si = i; st = 0;
    const sc = scenes[si];
    if (sc.onEnter) sc.onEnter();
    mountTexts(sc);
    slate.textContent = `sc. ${si + 1}/${scenes.length} · ${sc.id}`;
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!paused) st += dt;
    const sc = scenes[si];
    ctx.clearRect(0, 0, L.W, L.H);
    ctx.fillStyle = C.ground; ctx.fillRect(0, 0, L.W, L.H);
    const t = RM ? Math.max(st, sc.settle) : st;
    sc.draw(t);
    if (ghost && ghostT < 1) {
      ghostT += dt / 0.35;
      // only crossfade on skips; natural transitions are designed to be continuous
      if (sc._skipped) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - ease.out(Math.min(1, ghostT)); ctx.drawImage(ghost, 0, 0); ctx.restore(); }
    }
    updateTexts(sc, st);
    const hold = RM ? sc.dur + 4 : sc.dur;
    if (!paused && st >= hold && si < scenes.length - 1 && !params.get('scene')) { scenes[si + 1]._skipped = false; go(si + 1, false); }
    requestAnimationFrame(frame);
  }

  function next() { if (si < scenes.length - 1) { scenes[si + 1]._skipped = st < scenes[si].dur - 0.2; go(si + 1); } }
  function prev() { if (si > 0) { scenes[si - 1]._skipped = true; go(si - 1); } }
  function setPaused(v) { paused = v; pauseBtn.textContent = paused ? 'play' : 'pause'; }

  function bind() {
    addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
      else if (e.key === 'p' || e.key === 'P') setPaused(!paused);
      else if (e.key === 'm' || e.key === 'M') toggleSound();
      else if (e.key === 's' || e.key === 'S') savePlate();
      else if (e.key === 'r' || e.key === 'R') { scenes[0]._skipped = true; go(0); }
    });
    document.getElementById('next').addEventListener('click', next);
    document.getElementById('prev').addEventListener('click', prev);
    pauseBtn.addEventListener('click', () => setPaused(!paused));
    soundBtn.addEventListener('click', toggleSound);
    document.getElementById('save').addEventListener('click', savePlate);
    canvas.addEventListener('click', next);
    let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { layout(); rebuild(); }, 150); });
  }
  function toggleSound() {
    if (Sound.on) { Sound.disable(); soundBtn.textContent = 'sound off'; soundBtn.setAttribute('aria-pressed', 'false'); }
    else { Sound.enable(); soundBtn.textContent = 'sound on'; soundBtn.setAttribute('aria-pressed', 'true'); }
  }
  function savePlate() {
    if (!plate) return;
    const a = document.createElement('a'); a.href = plate.url; a.download = `coauthored-${R.year}-duet.png`; a.click();
  }

  function rebuild() {
    const keep = si; const keepT = st;
    scenes = buildScenes(R);
    si = clamp(keep, 0, scenes.length - 1); st = keepT;
    if (scenes[si].onEnter) scenes[si].onEnter();
    mountTexts(scenes[si]);
    updateTexts(scenes[si], st);
  }

  async function boot() {
    const res = await fetch(`/production/fixtures/${profile}.json`);
    R = await res.json();
    // House lights: stage dark when the human clock peaks between 20:00 and 05:59, paper otherwise.
    const sn = R.rhythm.solarNoon;
    let peakH = sn.eligible && sn.peakMinuteOfDay != null ? Math.floor(sn.peakMinuteOfDay / 60) : null;
    if (peakH == null) { const hd = sn.hourlyDistribution || []; peakH = hd.indexOf(Math.max(...hd)); }
    const house = (peakH >= 20 || peakH < 6) ? 'dark' : 'light';
    document.documentElement.dataset.house = house;
    if (RM) document.documentElement.dataset.rm = '1';
    await Promise.all([
      document.fonts.load('300 40px "Newsreader"'), document.fonts.load('italic 340 40px "Newsreader"'),
      document.fonts.load('500 12px "Plex Mono"'), document.fonts.load('400 12px "Plex Mono"'),
    ]).catch(() => {});
    const cs = getComputedStyle(document.documentElement);
    C = { ground: cs.getPropertyValue('--ground').trim(), text: cs.getPropertyValue('--text').trim(), muted: cs.getPropertyValue('--muted').trim(), you: cs.getPropertyValue('--you').trim(), them: cs.getPropertyValue('--them').trim(), rule: cs.getPropertyValue('--rule').trim() };
    layout(); L.house = house;
    P = buildPhrase(R);
    const pr = renderPlate(R);
    plate = { ...pr, url: pr.canvas.toDataURL('image/png') };
    plateImg.src = plate.url;
    plateImg.alt = `Coauthored ${R.year} plate: one prompt to ${P.median} agent steps; ${R.archetype.title}.`;
    scenes = buildScenes(R);
    bind();
    const sId = params.get('scene');
    let start = 0;
    if (sId) { const ix = scenes.findIndex((s) => s.id === sId); if (ix >= 0) start = ix; }
    go(start, false);
    if (params.get('t')) st = parseFloat(params.get('t')) || 0;
    setPaused(paused);
    window.duet = {
      ids: () => scenes.map((s) => s.id), durs: () => scenes.map((s) => s.dur),
      go: (id, t = 0) => { const ix = typeof id === 'number' ? id : scenes.findIndex((s) => s.id === id); scenes[ix]._skipped = false; go(ix, false); st = t; updateTexts(scenes[si], st); },
      seek: (t) => { st = t; }, pause: () => setPaused(true), play: () => setPaused(false),
      plateDataUrl: () => plate.url, scene: () => ({ id: scenes[si].id, t: st }),
    };
    last = performance.now();
    requestAnimationFrame(frame);
  }
  boot().catch((err) => { scriptEl.textContent = 'Could not load fixture: ' + err.message; });
})();
