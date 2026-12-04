// Coauthored 2026 · stories v1 runtime: the proof's art as a tap-through story (production/round2/stories/BRIEF.md).
// Interaction = src/web/App.tsx: progress segments; tap the right two-thirds for next, the left third for back; press and
// hold to pause; ← → Space (Shift+Space back) P/K M Home End 1–9; auto-advance once a slide has been read.
// Flags: ?fixture=starter|polyglot|specialist|partial · ?precision=coarse · ?reduced · ?layout=portrait|landscape · ?slide=<id> · ?muted · ?standin
//        ?nocontent (no word counts at all) · ?presentation · ?consent=1 (test only: pre-ticks the second seal, which is never pre-checked)
// Music (v2): ONE continuous adaptive transport (adaptive.js); slide changes change the arrangement on the beat / bar.
//        ?capture (no start screen; exposes window.__stories / __study / __sim for the tools)
// One clock: the slide's audio file. Pausing suspends the AudioContext, so the picture, the timers and the music stop together.

import { buildSlides, holdFor, DEFS, NIGHT_DEFAULT } from './slides.js';
import { createStage } from './render.js';
import { loadFacts } from './data.js';
import { outputTime, toWav } from './audio.js';
import { loadAdaptive, createAdaptive, BEAT } from './adaptive.js';
import { cardLayout } from './slides2.js';
// v2.1: the dialogue act (word counts): the copy bank, the lexicon, the share projection, the one keep/hide adapter
import contentBank from '/production/narrative/content/copybank-content.json';
import { CATEGORIES } from '/src/report/content/lexicons.ts';
import { shareableContentStats } from '/src/report/share.ts';
import { makeContent, planAct, shareCaption } from './content.js';
import { createPhraseReview } from './content-api.js';
import { mountSeal, mountDrawer, mountWordStats } from './content-ui.js';

const q = new URLSearchParams(location.search);
const CAPTURE = q.has('capture');
const FIXTURE = (q.get('fixture') || 'night-owl').replace(/[^a-z0-9-]/g, '');
const rmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const M = { reduced: q.has('reduced') || rmQuery.matches };
if (CAPTURE) document.body.classList.add('capture');

// ---------------------------------------------------------------- DOM
const $ = (id) => document.getElementById(id);
const frameEl = $('frame'), stageEl = $('stage'), chromeEl = $('chrome'), barsEl = $('bars');
const guessesEl = $('guesses'), guessBtns = [...guessesEl.querySelectorAll('.guess')];
const replayBtn = $('replay'), saveBtn = $('save'), wordsBtn = $('words'), wordsEl = $('wordstats'), drawerEl = $('drawer'), actionsEl = $('actions'), tapfx = $('tapfx'), live = $('live'), pausedBadge = $('paused-badge');
const pauseBtn = $('btn-pause'), soundBtn = $('btn-sound'), edgePrev = $('edge-prev'), edgeNext = $('edge-next');
frameEl.setAttribute('aria-hidden', 'true');
const NS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(NS, 'svg');
const bg = document.createElementNS(NS, 'rect'), defs = document.createElementNS(NS, 'g'), world = document.createElementNS(NS, 'g');
svg.append(bg, defs, world);
frameEl.appendChild(svg);
const grainEl = document.createElement('div');
grainEl.className = 'grain';
frameEl.appendChild(grainEl);
const stage = createStage(world);
{
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), img = x.createImageData(256, 256);
  let s = 7; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < img.data.length; i += 4) { const v = r() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 40; }
  x.putImageData(img, 0, 0);
  grainEl.style.backgroundImage = `url(${c.toDataURL()})`;
}

// ---------------------------------------------------------------- layout: the frame fills the stage below the chrome
let L = null, chromeH = 76, kScale = 1;
function layout() {
  chromeH = Math.ceil(chromeEl.getBoundingClientRect().bottom + 6);
  document.documentElement.style.setProperty('--chrome-h', chromeH + 'px');
  const vw = innerWidth, vh = Math.max(200, innerHeight - chromeH);
  const forced = q.get('layout');
  const P = forced ? forced === 'portrait' : vw / vh < 0.8;
  const W = P ? 1080 : 1920;
  const H = Math.round((W * vh) / vw);
  L = { W, H, P };
  kScale = vw / W;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
  bg.setAttribute('width', W + 40); bg.setAttribute('height', H + 40); bg.setAttribute('x', -20); bg.setAttribute('y', -20);
  frameEl.style.width = W + 'px'; frameEl.style.height = H + 'px';
  frameEl.style.transform = `scale(${kScale})`;
  stage.commit([]);
  if (ready) draw();
}

// ---------------------------------------------------------------- clocks (audio, performance fallback, virtual for the capture)
function audioClock(ctx, lag = () => 0) {
  return { kind: 'audio', now: () => outputTime(ctx) - lag(), sched: () => ctx.currentTime, suspend: () => ctx.state === 'running' && ctx.suspend().catch(() => {}), resume: () => ctx.state !== 'running' && ctx.resume().catch(() => {}) };
}
function perfClock() {
  let base = performance.now(), frozenAt = null, t0 = 0;
  const now = () => (frozenAt != null ? frozenAt : t0 + (performance.now() - base) / 1000);
  return { kind: 'perf', now, sched: now, suspend: () => { if (frozenAt == null) frozenAt = now(); }, resume: () => { if (frozenAt != null) { t0 = frozenAt; base = performance.now(); frozenAt = null; } } };
}
function virtualClock() { let t = 0; return { kind: 'virtual', now: () => t, sched: () => t, set: (x) => { t = x; }, suspend() {}, resume() {} }; }

// ---------------------------------------------------------------- content (v2.1): consent → plan the act → (review) → replan
const CE = makeContent({ bank: contentBank, categories: CATEGORIES });
const CS = { consent: CAPTURE ? !q.has('nocontent') : q.get('consent') === '1', presentation: q.has('presentation'), kept: { phrases: [], words: [], openers: [] }, review: null, drawer: null, words: null };
function replan() {
  const r = D.report, c = r.content;
  const on = !!c && CS.consent;
  D.act = on ? planAct(CE, r, { presentation: CS.presentation, kept: CS.kept, isDemo: !!r.isDemo }) : null;
  D.drawer = !!(on && D.act?.playable && c.private && !CS.presentation && (c.private.phrases || []).length);
  const curId = SL[st.idx]?.id;
  SL = buildSlides(D);
  const k = SL.findIndex((x) => x.id === curId);
  st.idx = k >= 0 ? k : Math.min(st.idx, SL.length - 1);
  buildBars();
  if (ready) syncUi(true);
}
function finishDrawer(kept) {
  if (!cur()?.drawer || st.drawerDone != null) return;
  // Hide is the default: leaving the drawer any way (Done, tap/→ past it) hides every phrase that wasn't kept
  const fin = kept ? null : CS.review?.finalize();
  CS.kept = kept || CS.review?.kept() || { phrases: [], words: [], openers: [] };
  fin?.then((k) => { if (JSON.stringify(k) !== JSON.stringify(CS.kept)) { CS.kept = k; replan(); } });
  replan();
  st.drawerDone = Math.max(0.01, τNow());
  say(cur().title);
}

// ---------------------------------------------------------------- state
let D = null, SL = [], ready = false;
let clock = perfClock(), engine = null, actx = null, bankP = null;
const st = { idx: 0, visit: 0, zero: 0, quiz: { picks: [], reaction: null }, sched: NIGHT_DEFAULT, pickup: 0, paused: false, holding: false, started: false, muted: q.has('muted') };
window.__state = st;
window.__tau = () => τNow();
window.__slide = () => cur()?.id;
window.__ids = () => SL.map((s) => s.id);
window.__settle = () => cur()?.settle(st);
window.__act = () => ({ consent: CS.consent, presentation: CS.presentation, on: !!D?.act?.on, playable: !!D?.act?.playable, slides: (D?.act?.slides || []).map((x) => `${x.id}:${x.beat.replace('content-', '')}.${x.variant}`), mainEvent: D?.act?.mainEvent?.text || null, drawer: !!D?.drawer, shareExtra: D?.shareExtra || [] });
// test hook: the review's descriptors (no text): what is still alive in review memory, and in what state
window.__review = async () => (CS.review ? (await CS.review.list()).candidates.map((c) => c.state) : null);
const cur = () => SL[st.idx];
const τNow = () => clock.now() - st.zero;
function endOf(s) {
  if (s.last) return Infinity;
  if (s.wait) { const u = s.until(st, M); return u == null ? Infinity : u; }
  return s.settle(st) + holdFor(s, M);
}

function startSlide(i, { held = false, restart = false } = {}) {
  i = Math.max(0, Math.min(SL.length - 1, i));
  const prevτ = τNow(), same = i === st.idx;
  const s = SL[i];
  // keep drawing the outgoing slide until the incoming file actually starts (≤ one eighth note): cuts land on the beat
  st.prev = st.visit > 0 && SL[st.idx] ? { idx: st.idx, zero: st.zero, quiz: st.quiz } : null;
  if (!held) st.quiz = { picks: [], reaction: null };
  if (!held && SL[i]?.drawer) { st.drawerDone = null; openDrawer(); }
  st.idx = i; st.visit++;
  st.sched = NIGHT_DEFAULT;
  const τs = held ? s.settle(st) : 0;
  const now = clock.sched();
  if (engine && restart) engine.start(engine.nextBeat(now));
  if (engine && held && same) {
    // a skip within the slide: the song keeps going; the picture jumps to its held state on the next beat
    const nb = engine.nextBeat(now);
    st.zero = nb - τs;
    for (const c of s.cues?.(st) || []) if (c.at > prevτ && c.at <= τs) engine.oneshot(c.name, nb); // a skipped hit still lands
  } else if (engine) {
    // a slide change: same section → next beat; new section → next bar line, where the slide's key hit lands
    const g = engine.goto(s.id, now);
    st.zero = g.zero - τs;
    for (const c of s.cues?.(st) || []) if (c.at >= τs) engine.cue(c.name, st.zero + c.at);
  } else st.zero = now + 0.02 - τs;
  st.preroll = st.zero + τs - now;
  announce(s, held && same);
  syncUi(true);
}
function next(src = 'key') {
  if (!ready) return;
  const s = cur(), τ = τNow();
  // (0.4 s covers the ≤ 1 beat wait for the next beat after a jump, so a quick second press advances)
  if (τ < s.settle(st) - 0.4) return startSlide(st.idx, { held: true });
  // the drawer is never auto-advanced, and a double tap carried over from the previous slide doesn't skip it; a
  // deliberate → past it is a skip, and a skip hides every phrase that wasn't kept (Hide is the default)
  if (s.drawer && s.until(st, M) == null) return τ < 1 ? undefined : finishDrawer();
  if (s.wait && s.until(st, M) == null) return quizSkip();
  if (s.last) return;
  startSlide(st.idx + 1);
}
function back() { if (ready) startSlide(st.idx > 0 ? st.idx - 1 : 0); }
function quizPick(i) {
  const s = cur();
  if (!s || s.id !== 'quiz') return;
  const τ = τNow();
  if (τ < s.settle(st) - 0.15) return startSlide(st.idx, { held: true });
  const Q = D.quiz, o = Q.opts[i];
  if (!o || st.quiz.picks.some((p) => p.i === i)) return;
  const r = st.quiz.reaction;
  if (r && r.kind !== 'low1') return;
  const when = engine ? engine.nextBeat(clock.sched()) : clock.sched(); // v2 §2: verdicts land on the beat
  const at = when - st.zero;
  const kind = o.low ? (st.quiz.picks.some((p) => Q.opts[p.i].low) ? 'low2' : 'low1') : 'high';
  st.quiz.picks.push({ i, at });
  st.quiz.reaction = { kind, at };
  if (engine) {
    engine.oneshot(o.low ? 'guess-low' : 'guess-high', when);
    if (o.low) engine.oneshot('higher', when + 1 / 3);
  }
  say(`${o.aria}? ${s.reactText(kind)}`);
  syncUi(true);
}
function quizSkip() {
  const s = cur();
  if (s.id !== 'quiz') return;
  const when = engine ? engine.nextBeat(clock.sched()) : clock.sched(); // v2 §2: verdicts land on the beat
  st.quiz.reaction = { kind: 'skip', at: when - st.zero };
  if (engine) engine.oneshot('skip', when);
  say(s.reactText('skip'));
  syncUi(true);
}

function openDrawer() {
  if (!CS.drawer) return;
  CS.drawer.load().then(() => { if (lastInputKeyboard && !drawerEl.hidden) CS.drawer.focusFirst(); });
}

// ---------------------------------------------------------------- pause / mute
function applyRun() {
  const run = st.started && !st.paused && !st.holding && !document.hidden;
  run ? clock.resume() : clock.suspend();
  pausedBadge.hidden = run || !st.started || st.holding;
  syncUi(false);
}
function setPaused(p) { st.paused = p; applyRun(); }
function setMuted(m) { st.muted = m; engine?.setMuted(m); syncUi(false); }

// ---------------------------------------------------------------- UI sync (chrome, a11y, quiz buttons, replay)
let barsBuilt = 0, lastAnnounced = '', focusTimer = 0, lastInputKeyboard = false;
function buildBars() {
  barsEl.replaceChildren(...SL.map(() => { const b = document.createElement('span'); b.className = 'bar'; const f = document.createElement('span'); f.className = 'bar__fill'; b.appendChild(f); return b; }));
  barsBuilt = SL.length;
}
function say(text) { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); }
function announce(s, quiet) {
  $('slide-title').textContent = s.title;
  $('slide-summary').textContent = s.summary;
  const msg = `Slide ${st.idx + 1} of ${SL.length}: ${s.title} ${s.summary}`;
  if (!quiet && msg !== lastAnnounced && !CAPTURE) { lastAnnounced = msg; say(msg); }
  clearTimeout(focusTimer);
  focusTimer = setTimeout(() => {
    const a = document.activeElement;
    const lost = !a || a === document.body || !!a.closest?.('.stage') || !!a.closest?.('.edge');
    if (lost && !a?.classList?.contains('guess') && !a?.closest?.('.drawer, .wordstats')) $('slide-title').focus({ preventScroll: true });
  }, 60);
}
function syncUi(structural) {
  if (!ready) return;
  if (barsBuilt !== SL.length) buildBars();
  const s = cur();
  [...barsEl.children].forEach((b, i) => { b.dataset.state = i < st.idx ? 'done' : i === st.idx ? 'active' : 'todo'; if (i !== st.idx) b.firstChild.style.transform = i < st.idx ? 'scaleX(1)' : 'scaleX(0)'; });
  const playing = !st.paused;
  pauseBtn.setAttribute('aria-pressed', String(!playing));
  pauseBtn.setAttribute('aria-label', playing ? 'Pause (P)' : 'Play (P)'); pauseBtn.title = pauseBtn.getAttribute('aria-label');
  pauseBtn.firstChild.className = 'ic ' + (playing ? 'ic--pause' : 'ic--play');
  soundBtn.setAttribute('aria-pressed', String(!st.muted));
  soundBtn.setAttribute('aria-label', st.muted ? 'Sound off (M)' : 'Sound on (M)'); soundBtn.title = soundBtn.getAttribute('aria-label');
  soundBtn.firstChild.className = 'ic ' + (st.muted ? 'ic--mute' : 'ic--sound');
  // while the drawer is open its own buttons decide (no edge arrow over the chips: a stray click would skip the review)
  const drawerOpen = !!s.drawer && st.drawerDone == null;
  edgePrev.disabled = st.idx === 0 || drawerOpen;
  edgeNext.disabled = !!s.last || drawerOpen;
  if (structural && s.id === 'quiz') {
    D.quiz.opts.forEach((o, i) => { guessBtns[i].textContent = `${i + 1}: ${o.aria}?`; guessBtns[i].setAttribute('aria-label', `Guess ${i + 1}: ${o.aria}? (held up by ${o.who.toUpperCase()})`); });
  }
}
function placeGuesses(hot, s) {
  const on = !!hot && hot.length > 0 && s.id === 'quiz';
  if (guessesEl.hidden === on) guessesEl.hidden = !on;
  if (!on) return;
  const ids = new Set(hot.map((h) => h.i));
  guessBtns.forEach((b, i) => {
    const h = hot.find((x) => x.i === i);
    b.disabled = !ids.has(i);
    if (!h) return;
    b.style.left = `${(h.x * kScale).toFixed(1)}px`; b.style.top = `${(h.y * kScale).toFixed(1)}px`;
    b.style.width = `${(h.w * kScale).toFixed(1)}px`; b.style.height = `${(h.h * kScale).toFixed(1)}px`;
  });
  if (lastInputKeyboard && !guessesEl.contains(document.activeElement) && (document.activeElement === document.body || document.activeElement === $('slide-title'))) {
    const first = guessBtns.find((b) => !b.disabled);
    first?.focus({ preventScroll: true });
  }
}

// ---------------------------------------------------------------- the count-in (a section change waits for the bar line)
function drawCountIn(s, τ) {
  const f0 = s.frame(Math.max(0.6, s.settle(st)), L, M, st);
  const beatsLeft = Math.ceil(-τ / BEAT - 1e-6);
  const n = 4, sz = L.P ? 34 : 26, gap = sz * 0.7, w = n * sz + (n - 1) * gap;
  let dots = '';
  for (let i = 0; i < n; i++) dots += `<rect x="${(L.W / 2 - w / 2 + i * (sz + gap)).toFixed(1)}" y="${(L.H / 2 - sz / 2).toFixed(1)}" width="${sz}" height="${sz}" fill="${f0.fg}" opacity="${i < n - beatsLeft ? 1 : 0.2}"/>`;
  return drawSlide({ frame: () => ({ ground: f0.ground, fg: f0.fg, items: [{ k: 'countin', svg: dots }] }) }, τ);
}

// ---------------------------------------------------------------- the share card → PNG (local only: canvas → blob → download)
async function saveCard() {
  const C = cardLayout(D);
  const cv = document.createElement('canvas'); cv.width = C.W; cv.height = C.H;
  const x = cv.getContext('2d');
  const svgDoc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${C.W} ${C.H}" width="${C.W}" height="${C.H}"><defs>${defs.innerHTML.replace(/^<defs>|<\/defs>$/g, '')}</defs>${C.shapes}</svg>`;
  const url = URL.createObjectURL(new Blob([svgDoc], { type: 'image/svg+xml' }));
  try {
    const img = new Image(); img.src = url; await img.decode();
    x.drawImage(img, 0, 0);
  } finally { URL.revokeObjectURL(url); }
  const FONT = { ax: ['900', 'Archivo', 'expanded'], ax112: ['900', 'Archivo', 'semi-expanded'], monob: ['700', 'Martian', 'normal'], mono: ['500', 'Martian', 'normal'] };
  for (const t of C.texts) {
    const [w, fam, stretch] = FONT[t.cls] || FONT.ax;
    x.font = `${w} ${t.size}px ${fam}`;
    if ('fontStretch' in x) x.fontStretch = stretch;
    if ('letterSpacing' in x) x.letterSpacing = `${((t.ls || 0) * t.size).toFixed(2)}px`;
    x.fillStyle = t.fill; x.textAlign = t.anchor === 'end' ? 'right' : t.anchor === 'middle' ? 'center' : 'left';
    x.fillText(t.str, t.x, t.y);
  }
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `coauthored-${D.yearStr}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  say('Image saved to your downloads. Nothing was uploaded.');
  window.__saved = { bytes: blob.size, w: C.W, h: C.H };
  return blob;
}
window.__saveCard = () => saveCard();

// ---------------------------------------------------------------- draw + tick
window.__perf = { draws: [] };
function drawSlide(s, τ, extra = {}) {
  const t0 = performance.now();
  const f = s.frame(τ, L, M, { ...st, hintKeys: lastInputKeyboard, ...extra });
  bg.setAttribute('fill', f.ground);
  document.documentElement.style.setProperty('--bg', f.ground);
  document.documentElement.style.setProperty('--fg', f.fg);
  world.setAttribute('transform', f.cam || '');
  stage.commit(f.items);
  const g = Math.floor(τ * 12);
  grainEl.style.backgroundPosition = `${(g * 173) % 256}px ${(g * 97) % 256}px`;
  window.__perf.draws.push(performance.now() - t0);
  if (window.__perf.draws.length > 4000) window.__perf.draws.shift();
  return f;
}
function draw() {
  if (!ready || !L) return;
  const s = cur(), τ = Math.max(-0.2, τNow());
  // before the key hit: a short wait (≤ 1 beat) keeps the outgoing slide; a section change (up to a bar) counts in on the new ground
  const pv = st.prev && τ < 0 && st.preroll <= BEAT + 0.05 ? st.prev : null;
  const f = pv ? drawSlide(SL[pv.idx], clock.now() - pv.zero, { quiz: pv.quiz }) : τ < 0 && st.prev ? drawCountIn(s, τ) : drawSlide(s, τ);
  // progress: the active segment fills over entrance + hold; the quiz waits (it blinks) until the viewer guesses
  const bar = barsEl.children[st.idx];
  if (bar) {
    let p, wait = false;
    if (s.last) p = Math.min(1, τ / s.settle(st));
    else if (s.wait) {
      const r = st.quiz.reaction, end = endOf(s);
      if (end === Infinity) { p = 0.4 * Math.min(1, τ / s.settle(st)); wait = τ >= s.settle(st); }
      else p = 0.4 + 0.6 * Math.max(0, Math.min(1, (τ - r.at) / (end - r.at)));
    } else p = Math.max(0, Math.min(1, τ / endOf(s)));
    bar.firstChild.style.transform = `scaleX(${p.toFixed(4)})`;
    const ds = wait ? 'wait' : 'active';
    if (bar.dataset.state !== ds) bar.dataset.state = ds;
  }
  placeGuesses(f.hot, s);
  const showDrawer = !!s.drawer && st.drawerDone == null && τ >= 0;
  if (drawerEl.hidden === showDrawer) { drawerEl.hidden = !showDrawer; if (showDrawer && lastInputKeyboard) setTimeout(() => CS.drawer.focusFirst(), 80); }
  const showReplay = !!s.last && τ >= s.settle(st) - 0.3;
  if (replayBtn.hidden === showReplay) { replayBtn.hidden = !showReplay; saveBtn.hidden = !showReplay || !s.share; wordsBtn.hidden = !showReplay || !s.share || !D.act?.on || !shareableContentStats(D.report.content, true).length; if (!showReplay) { wordsEl.hidden = true; wordsBtn.setAttribute('aria-expanded', 'false'); } }
  if (showReplay && f.buttons) {
    const b = f.buttons;
    actionsEl.style.left = `${(b.x * kScale).toFixed(1)}px`; actionsEl.style.top = `${(b.y * kScale).toFixed(1)}px`; actionsEl.style.width = `${(b.w * kScale).toFixed(1)}px`;
  }
}
function tick() {
  if (!ready || !st.started) return;
  const s = cur();
  if (!st.paused && !st.holding && !s.last && !st.noAuto && τNow() >= endOf(s)) startSlide(st.idx + 1);
}
let raf = 0;
function loop() { raf = requestAnimationFrame(loop); tick(); draw(); }

// ---------------------------------------------------------------- boot
const fontsReady = (async () => {
  await Promise.allSettled(['900 100px Archivo', '800 40px Archivo', '700 40px Archivo', '40px Dela', '500 20px Martian', '700 20px Martian'].map((f) => document.fonts.load(f)));
  await document.fonts.ready;
  try { D = await loadFacts(`/production/fixtures/${FIXTURE}.json`, { forceCoarse: q.get('precision') === 'coarse' }); } catch (e) { $('error').hidden = false; throw e; }
  if (q.has('nocontent')) delete D.report.content;
  CS.review = D.report.content ? createPhraseReview(D.report.content, { mode: 'demo' }) : null;
  // tools only: ?keep=1 simulates a review that kept the strongest phrase (so the checks can reach the phrase slide)
  // it goes through the review itself (reveal, then keep), so the drawer shows it as kept and Hide-by-default leaves it
  if (CAPTURE && q.has('keep') && D.report.content?.private?.phrases?.length) {
    const first = (await CS.review.list()).candidates.filter((c) => c.kind === 'phrases').sort((a, b) => b.count - a.count || b.sessions - a.sessions)[0];
    await CS.review.reveal(first.id); await CS.review.keep(first.id);
    CS.kept = CS.review.kept();
  }
  replan();
  if (!CAPTURE) mountSeal($('seal'), { bank: contentBank, content: D.report.content, isDemo: true, initial: CS.consent, presentation: CS.presentation, onChange: ({ consent, presentation }) => { CS.consent = consent; CS.presentation = presentation; CS.kept = { phrases: [], words: [], openers: [] }; CS.review = D.report.content ? createPhraseReview(D.report.content, { mode: 'demo' }) : null; replan(); } });
  CS.drawer = mountDrawer(drawerEl, { bank: contentBank, review: { list: (...a) => CS.review.list(...a), reveal: (...a) => CS.review.reveal(...a), keep: (...a) => CS.review.keep(...a), hide: (...a) => CS.review.hide(...a), hideAll: (...a) => CS.review.hideAll(...a), finalize: () => CS.review.finalize(), kept: () => CS.review.kept() }, onDone: (kept) => finishDrawer(kept), announce: (t) => say(t) });
  if (D.report.content) CS.words = mountWordStats(wordsEl, { stats: (sw) => shareableContentStats(D.report.content, sw), onChange: (sel) => { D.shareExtra = sel.map((x) => ({ label: x.label, value: x.value })); }, labels: { title: 'Word stats on your card', swear: 'Include the swear jar (censored)', close: 'Done' }, caption: (ids2, sw) => shareCaption(CE, D.act, ids2, sw) });
  defs.innerHTML = DEFS();
  const want = SL.findIndex((s) => s.id === q.get('slide'));
  st.idx = want >= 0 ? want : 0;
  ready = true;
  layout();
  buildBars();
  announce(cur(), true);
  syncUi(true);
})();
addEventListener('resize', layout);
rmQuery.addEventListener?.('change', (e) => { M.reduced = e.matches || q.has('reduced'); });
document.addEventListener('visibilitychange', applyRun);

if (!CAPTURE) {
  // the AudioContext is created up front (suspended) so the bank decodes while the start screen is up
  try { actx = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 }); } catch { try { actx = new AudioContext(); } catch { actx = null; } }
  if (actx) bankP = loadAdaptive(actx, { forceStandIn: q.has('standin') }).catch((e) => { console.warn('audio unavailable', e); return null; });
  const start = $('start');
  const begin = async (muted, btn) => {
    btn.setAttribute('aria-busy', 'true');
    await fontsReady;
    if (actx) {
      try { await actx.resume(); } catch {}
      const bank = await bankP;
      if (bank && actx.state === 'running') { engine = createAdaptive(actx, bank, { muted }); clock = audioClock(actx, () => engine.latency); window.__bank = bank.source; engine.start(actx.currentTime + 0.06); }
    }
    st.muted = muted;
    start.hidden = true;
    $('slide-title').focus({ preventScroll: true }); // focus must not stay on the hidden start button
    st.started = true;
    startSlide(st.idx);
    applyRun();
    if (!raf) loop();
  };
  start.querySelector('[data-act="start"]').addEventListener('click', (e) => begin(false, e.currentTarget));
  start.querySelector('[data-act="start-muted"]').addEventListener('click', (e) => begin(true, e.currentTarget));
  fontsReady.then(() => start.querySelector('[data-act="start"]').focus());

  // ---- input: tap zones + press-and-hold (src/web/App.tsx), never on interactive elements
  const INTERACTIVE = 'button, a, input, [data-no-tap]';
  let press = null;
  stageEl.addEventListener('pointerdown', (e) => {
    lastInputKeyboard = false;
    if (e.button !== 0 || e.target.closest(INTERACTIVE) || !st.started) return;
    const timer = setTimeout(() => { st.holding = true; applyRun(); }, 200);
    press = { t: performance.now(), timer };
  });
  const endPress = (e, cancel) => {
    const p = press; press = null;
    if (!p) return;
    clearTimeout(p.timer);
    if (st.holding || performance.now() - p.t > 200 || cancel) { if (st.holding) { st.holding = false; applyRun(); } return; }
    const r = stageEl.getBoundingClientRect();
    if (e.clientX - r.left < r.width / 3) back(); else next('tap');
  };
  stageEl.addEventListener('pointerup', (e) => endPress(e, false));
  stageEl.addEventListener('pointercancel', (e) => endPress(e, true));
  stageEl.addEventListener('pointerleave', (e) => endPress(e, true));
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());
  guessBtns.forEach((b, i) => b.addEventListener('click', () => quizPick(i)));
  replayBtn.addEventListener('click', () => startSlide(0, { restart: true }));
  saveBtn.addEventListener('click', () => saveCard());
  wordsBtn.addEventListener('click', () => { const open = wordsEl.hidden; wordsEl.hidden = !open; wordsBtn.setAttribute('aria-expanded', String(open)); if (open) wordsEl.querySelector('input')?.focus(); });
  wordsEl.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) { wordsEl.hidden = true; wordsBtn.setAttribute('aria-expanded', 'false'); wordsBtn.focus(); } });
  pauseBtn.addEventListener('click', () => setPaused(!st.paused));
  soundBtn.addEventListener('click', () => setMuted(!st.muted));
  edgePrev.addEventListener('click', back);
  edgeNext.addEventListener('click', () => next('edge'));
  addEventListener('keydown', (e) => {
    lastInputKeyboard = true;
    if (!st.started || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const onButton = e.target instanceof HTMLButtonElement;
    if ((k === ' ' || k === 'Enter') && (onButton || e.target instanceof HTMLInputElement)) return; // the focused control handles it
    if (k === 'p' || k === 'P' || k === 'k' || k === 'K') return setPaused(!st.paused);
    if (k === 'm' || k === 'M') return setMuted(!st.muted);
    if (cur().id === 'quiz' && /^[1-3]$/.test(k)) { e.preventDefault(); return quizPick(Number(k) - 1); }
    if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) { e.preventDefault(); next('key'); }
    else if (k === 'ArrowLeft' || k === 'PageUp' || (k === ' ' && e.shiftKey)) { e.preventDefault(); back(); }
    else if (k === 'Home') startSlide(0);
    else if (k === 'End') startSlide(SL.length - 1);
    else if (/^[1-9]$/.test(k) && Number(k) <= SL.length) startSlide(Number(k) - 1);
  });
  addEventListener('pagehide', () => { st.paused = true; applyRun(); });
}

// ---------------------------------------------------------------- tool hooks (capture mode)
if (CAPTURE) {
  const ids = () => SL.map((s) => s.id);
  const idxOf = (id) => SL.findIndex((s) => s.id === id);
  const info = (id) => { const s = SL[idxOf(id)]; return { id, settle: s.settle(st), hold: holdFor(s, M), wait: !!s.wait, last: !!s.last, title: s.title, summary: s.summary }; };
  /** render one slide at τ with an optional quiz state { picks:[{i,at}], reaction:{kind,at} } */
  const render = (id, τ, quiz) => { st.idx = idxOf(id); st.quiz = quiz || { picks: [], reaction: null }; const f = drawSlide(SL[st.idx], τ); syncUi(true); placeGuesses(f.hot, SL[st.idx]); const dw = !!SL[st.idx].drawer && st.drawerDone == null; if (drawerEl.hidden === dw) { drawerEl.hidden = !dw; if (dw) CS.drawer.load(); } return { hot: f.hot || null, impact: f.impact || 0 }; };
  // the auto timeline (every slide played through; the quiz answered "too high" 1.5 s after it is ready)
  const timeline = () => {
    const segs = []; let t = 0;
    for (const s of SL) {
      let dur, quiz;
      if (s.wait) { const at = s.settle(st) + 1.5; quiz = { picks: [{ i: 2, at }], reaction: { kind: 'high', at } }; dur = s.until({ quiz }, M); }
      else if (s.last) dur = s.settle(st) + 3;
      else dur = s.settle(st) + holdFor(s, M);
      segs.push({ id: s.id, from: t, dur, quiz }); t += dur;
    }
    return { segs, duration: t };
  };
  let TL = null;
  window.__stories = { fontsReady, ids, info, render, timeline: () => (TL = timeline()),
    /** test hooks: the drawer (reveal + keep the first N phrases, or hide all), done, the share word stats */
    async drawer(op = 'keep', n = 1) { await CS.drawer.load(); for (let k = 0; k < n; k++) { const b = drawerEl.querySelector('.chip__reveal'); if (!b) break; b.click(); await new Promise((r) => setTimeout(r, 30)); const kb = drawerEl.querySelector(op === 'hide' ? '.chip__hide' : '.chip__keep'); kb?.click(); await new Promise((r) => setTimeout(r, 30)); } return CS.drawer.state(); },
    drawerDone() { finishDrawer(); return ids(); },
    shareWords(ids2 = [], swear = false) { const all = shareableContentStats(D.report.content, swear); D.shareExtra = all.filter((x) => ids2.includes(x.id)).map((x) => ({ label: x.label, value: x.value })); return D.shareExtra; },
    contentStats: (swear = false) => (D.report.content ? shareableContentStats(D.report.content, swear) : []),
  };
  window.__study = {
    get duration() { return (TL || timeline()).duration; },
    fontsReady,
    render: (t) => { TL ||= timeline(); const sg = TL.segs.find((x) => t < x.from + x.dur) || TL.segs[TL.segs.length - 1]; return render(sg.id, t - sg.from, sg.quiz); },
  };
  // ---- the walkthrough simulator: the real controller on a virtual clock, audio rendered offline from the same schedule
  let sim = null;
  window.__sim = {
    async begin({ script = [], duration = 120, audio = true, start = 0, noAuto = false, limiter = true } = {}) {
      st.noAuto = noAuto;
      await fontsReady;
      clock = virtualClock();
      engine = null;
      if (audio) {
        const off = new OfflineAudioContext(2, Math.ceil(duration * 48000), 48000);
        const bank = await loadAdaptive(off, { forceStandIn: q.has('standin') });
        engine = createAdaptive(off, bank, { limiter });
        engine.start(0);
        sim = { off, script: script.map((e) => ({ ...e, done: false })), taps: [], bank: bank.source };
      } else sim = { off: null, script: script.map((e) => ({ ...e, done: false })), taps: [], bank: 'none' };
      st.started = true; st.paused = false; st.holding = false; st.idx = start;
      startSlide(start);
      return { bank: sim.bank, slides: ids(), latency: engine?.latency || 0 };
    },
    /** advance the virtual clock to t, firing scripted interactions as their conditions are met; then draw */
    step(t) {
      const prev = clock.now();
      const steps = Math.max(1, Math.ceil((t - prev) / (1 / 120)));
      for (let k = 1; k <= steps; k++) {
        const subT = prev + ((t - prev) * k) / steps;
        clock.set(subT);
        for (const e of sim.script) {
          if (e.done) continue;
          const s = cur(), τ = τNow();
          if (e.at != null) { if (clock.now() < e.at) continue; clock.set(e.at); } // fire exactly at the scripted time
          else {
            if (s.id !== e.slide) continue;
            const ref = e.after === 'reaction' ? (st.quiz.reaction ? st.quiz.reaction.at + 0.33 : Infinity) : e.after === 'start' ? 0 : s.settle(st);
            if (τ < ref + e.plus) continue;
          }
          e.done = true;
          let x = e.x ?? 0.8, y = e.y ?? 0.5;
          if (e.type === 'pick') {
            const f = s.frame(τ, L, M, st);
            const h = f.hot?.find((h) => h.i === e.i);
            if (h) { x = (h.x + h.w / 2) / L.W; y = (h.y + h.h * 0.25) / L.H; }
            quizPick(e.i);
          } else if (e.type === 'tap') { if (x < 1 / 3) back(); else next('tap'); }
          else if (e.type === 'key') { if (e.key === 'ArrowRight') next('key'); else if (e.key === 'ArrowLeft') back(); }
          else if (e.type === 'advance') startSlide(st.idx + 1); // the reference walkthrough's taps: always advance
          if (e.type !== 'key' && e.type !== 'advance') sim.taps.push({ t: clock.now(), x, y });
        }
        clock.set(subT);
        tick();
      }
      draw();
      // tap feedback ring in the capture
      const tap = [...sim.taps].reverse().find((p) => t - p.t < 0.45 && t >= p.t);
      if (tap) {
        const k = (t - tap.t) / 0.45;
        tapfx.style.left = `${(tap.x * L.W * kScale).toFixed(1)}px`; tapfx.style.top = `${(tap.y * L.H * kScale).toFixed(1)}px`;
        tapfx.style.opacity = String((1 - k).toFixed(3)); tapfx.style.transform = `scale(${(0.6 + 0.8 * k).toFixed(3)})`;
      } else tapfx.style.opacity = '0';
      return { slide: cur().id, τ: +τNow().toFixed(3), idx: st.idx };
    },
    log: () => ({ engine: engine?.log || [], taps: sim?.taps || [] }),
    async audio({ float = false } = {}) {
      if (!sim?.off) return null;
      const buf = await sim.off.startRendering();
      const bytes = toWav(buf, { float });
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(s);
    },
  };
}
