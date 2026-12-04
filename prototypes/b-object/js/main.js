import { buildCloth, TOOL_TONES } from './cloth.js';
import { drawLoom, drawPaper, makeGrain, drawSpools, drawCards } from './draw.js';
import { renderShare, SHARE_W, SHARE_H } from './share.js';
import { captions } from './copy.js';
import { clamp, lerp, ease, fmt } from './util.js';
import { toggleSound, clack, chime } from './audio.js';

const params = new URLSearchParams(location.search);
const PROFILE = params.get('profile') || 'night-owl';
const AUTO = params.has('auto');
const SPEED = Number(params.get('speed') || 1);
const reduced = params.has('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const capEl = document.getElementById('cap');
const ticksEl = document.getElementById('ticks');

const res = await fetch(`/production/fixtures/${PROFILE}.json`);
const report = await res.json();
await Promise.all([
  document.fonts.load('400 40px "Newsreader"'),
  document.fonts.load('italic 300 30px "Newsreader"'),
  document.fonts.load('400 14px "Plex Mono"'),
  document.fonts.load('500 14px "Plex Mono"'),
]);

const cl = buildCloth(report);
const C = captions(report, cl);
const shareCanvas = renderShare(cl, report);
const sharePaper = renderShare(cl, report, { skipCloth: true });
const grain = makeGrain(cl.seed);
const sec = cl.sections;

// ---------------------------------------------------------------- scenes
const nShuttles = Math.max(1, Math.min(9, report.delegation.orchestra.eligible ? report.delegation.orchestra.maxConcurrent : 1));
const weaving = (p) => 1 - clamp((p - 0.9) / 0.08);
const SCENES = [
  { id: 'discover', dur: 3.4, wait: !AUTO, cap: C.discover, cam: 'full',
    apply: (s, p) => { s.spoolsA = ease.beat(clamp(p * 2.2)); } },
  { id: 'scan', dur: 4.2, autoNext: true, cap: C.scan, cam: 'full',
    apply: (s, p) => { s.spoolsA = 1 - clamp(p * 4); s.scanA = clamp(p * 4) * (1 - clamp((p - 0.88) / 0.12)); s.scanP = clamp(p / 0.88); } },
  { id: 'open', dur: 4.6, cap: C.open, cam: 'full',
    apply: (s, p) => { s.spoolsA = 0; s.scanA = 0; s.loomA = 1; s.warpP = ease.draw(clamp(p / 0.78)); s.hoursA = clamp((p - 0.45) / 0.3); } },
  { id: 'dye', dur: 4.8, cap: C.dye, cam: 'full',
    apply: (s, p) => { s.dyeP = ease.draw(clamp((p - 0.04) / 0.72)); } },
  { id: 'head', dur: 4.6, cap: C.head, cam: 'head',
    apply: (s, p) => { s.wovenRows = (sec.headEnd + 4) * ease.beat(clamp(p / 0.82)); s.shuttles = 1; s.shuttleA = weaving(p); } },
  { id: 'weave', dur: 12, cap: C.weave, beats: [0, 0.58], cam: 'full',
    apply: (s, p) => {
      const q = clamp(p / 0.86);
      s.wovenRows = lerp(sec.headEnd + 4, sec.bodyEnd + 4, q);
      s.shuttles = nShuttles; s.shuttleA = weaving(p);
      s.monthsA = clamp(p * 6); s.hoursA = 1;
      s.knotsA = clamp((p - 0.86) / 0.1);
    } },
  { id: 'lots', dur: 5.2, cap: C.lots, cam: 'full',
    apply: (s, p) => { s.marksA = ease.beat(clamp(p / 0.3)); } },
  { id: 'hem', dur: 7.5, cap: C.hem, beats: [0, 0.62], cam: 'hem',
    apply: (s, p) => {
      s.marksA = 1 - clamp(p * 4);
      s.wovenRows = lerp(sec.bodyEnd + 4, sec.brocEnd + 3, ease.linear(clamp(p / 0.55)));
      s.shuttles = 1; s.shuttleA = 1 - clamp((p - 0.5) / 0.08);
    } },
  { id: 'cut', dur: 5.6, cap: C.cut, cam: 'cut',
    apply: (s, p) => {
      s.wovenRows = lerp(sec.brocEnd + 3, cl.R, ease.beat(clamp(p / 0.22)));
      s.loomA = 1 - clamp((p - 0.22) / 0.25);
      s.fringeP = ease.settle(clamp((p - 0.3) / 0.45));
      s.lift = ease.beat(clamp((p - 0.35) / 0.4));
      s.hoursA = 1 - clamp(p * 3); s.monthsA = 1 - clamp(p * 3);
    } },
  { id: 'label', dur: 5.2, cap: C.label, cam: 'label', chime: 523,
    apply: (s, p) => { s.labelP = ease.beat(clamp((p - 0.12) / 0.6)); } },
  { id: 'share', dur: 4.6, cap: C.share, cam: 'cut', chime: 392,
    apply: (s, p) => { s.shareA = clamp(p / 0.5); } },
  { id: 'end', dur: 6, cap: C.end, cam: 'cut',
    apply: (s, p) => { s.endA = ease.beat(clamp(p / 0.6)); } },
];

function baseState() {
  return {
    spoolsA: 0, scanA: 0, scanP: 0, loomA: 0, warpP: 0, dyeP: 0, wovenRows: 0, hoursA: 0,
    monthsA: 0, marksA: 0, knotsA: 0, fringeP: 0, labelP: 0, lift: 0, clothA: 1,
    shuttles: 0, shuttleA: 0, shareA: 0, endA: 0, clock: 0,
  };
}
function stateAt(idx, p) {
  const s = baseState();
  for (let k = 0; k < idx; k++) SCENES[k].apply(s, 1);
  SCENES[idx].apply(s, p);
  return s;
}

// ---------------------------------------------------------------- layout & camera
let L = null;
function layout() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth, h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const mobile = w < 760;
  let area, cap;
  if (mobile) {
    const ah = Math.round(h * 0.56);
    area = { x: 16, y: 56, w: w - 32, h: ah - 40 };
    cap = { x: 20, y: 56 + ah - 8, w: w - 40 };
  } else {
    const cw = Math.min(460, Math.max(340, w * 0.3));
    const capX = Math.min(w - cw - 64, Math.round(w * 0.54));
    area = { x: 64, y: 72, w: capX - 64 - 64, h: h - 72 - 60 };
    cap = { x: capX, y: null, w: cw };
  }
  const s0 = Math.min(area.w / (cl.W * 1.25), area.h / (cl.H * 1.2));
  L = { w, h, dpr, mobile, area, cap, s0 };
  capEl.style.left = cap.x + 'px';
  capEl.style.width = cap.w + 'px';
  capEl.style.maxWidth = cap.w + 'px';
  if (mobile) { capEl.style.top = cap.y + 'px'; capEl.style.bottom = ''; capEl.style.transform = ''; }
  else { capEl.style.top = '50%'; capEl.style.bottom = ''; capEl.style.transform = 'translateY(-50%)'; }
}

function camTarget(kind) {
  const full = { fx: cl.W / 2, fy: cl.H / 2, z: 1 };
  if (kind === 'head') return { fx: cl.W / 2, fy: (sec.headStart + sec.headEnd) / 2 * cl.CH + cl.H * 0.12, z: 1.55 };
  if (kind === 'hem') return { fx: cl.W / 2, fy: (sec.brocStart + sec.brocEnd) / 2 * cl.CH - cl.H * 0.04, z: cl.kind === 'sampler' ? 1.5 : 1.9 };
  if (kind === 'label') {
    const r = cl.labelRect;
    return { fx: cl.W / 2 + (r.x + r.w / 2 - cl.W / 2) * 0.6, fy: r.y + r.h / 2 - cl.H * 0.06, z: cl.kind === 'sampler' ? 1.6 : 2.1 };
  }
  if (kind === 'cut') return { ...full, z: 0.94 };
  return full;
}
function viewFor(cam) {
  const s = L.s0 * (L.mobile ? 1 + (cam.z - 1) * 0.7 : cam.z);
  const cx = L.area.x + L.area.w / 2;
  const cy = L.area.y + L.area.h / 2;
  return { ox: cx - cam.fx * s, oy: cy - cam.fy * s, s };
}

// ---------------------------------------------------------------- playback
let idx = 0;
let t0 = performance.now();
let camFrom = camTarget('full');
let camCur = camFrom;
let camT0 = t0;
let lastBeatKey = '';
let lastRow = 0;
let prevSnapshot = null; // for reduced-motion crossfades

const startId = params.get('scene');
if (startId) {
  const k = SCENES.findIndex((s) => s.id === startId);
  if (k >= 0) { idx = k; camFrom = camCur = camTarget(SCENES[k].cam); }
}

function go(k, force = false) {
  k = Math.max(0, Math.min(SCENES.length - 1, k));
  if (k === idx && !force) return;
  if (reduced) prevSnapshot = { idx, p: 1 };
  camFrom = camCur;
  camT0 = performance.now();
  idx = k;
  t0 = performance.now();
  lastBeatKey = '';
  if (SCENES[k].chime) chime(SCENES[k].chime);
  renderTicks();
}
const next = () => go(idx + 1);
const back = () => go(idx - 1);

function renderTicks() {
  ticksEl.replaceChildren(...SCENES.map((s, k) => {
    const li = document.createElement('li');
    if (k < idx) li.className = 'on';
    if (k === idx) li.className = 'now';
    return li;
  }));
}

// ---------------------------------------------------------------- captions
let swapTimer = null;
function setCaption(c, key) {
  if (key === lastBeatKey) return;
  lastBeatKey = key;
  capEl.classList.remove('in');
  capEl.classList.add('out');
  clearTimeout(swapTimer);
  swapTimer = setTimeout(() => {
    capEl.querySelector('.kicker').textContent = c.kicker || '';
    const line = capEl.querySelector('.line');
    line.textContent = c.line || '';
    line.classList.toggle('big', !!c.big);
    capEl.querySelector('.sub').textContent = c.sub || '';
    const ex = capEl.querySelector('.extra');
    ex.replaceChildren();
    if (c.consent) ex.append(consentUI());
    if (c.counter) { const d = document.createElement('p'); d.className = 'counter'; d.id = 'counter'; ex.append(d); }
    if (c.legend) ex.append(legendUI(c.legend));
    if (c.swatches) ex.append(legendUI(c.swatches.map((s) => ({ hex: TOOL_TONES[s.family], text: s.label }))));
    capEl.classList.remove('out');
    void capEl.offsetWidth;
    capEl.classList.add('in');
  }, lastBeatKey.endsWith(':0') && !capEl.querySelector('.line').textContent ? 0 : 230);
}
function legendUI(items) {
  const ul = document.createElement('ul');
  ul.className = 'legend';
  items.forEach((it) => {
    const li = document.createElement('li');
    const i = document.createElement('i');
    i.style.background = it.hex;
    li.append(i, document.createTextNode(it.text));
    ul.append(li);
  });
  return ul;
}
function consentUI() {
  const frag = document.createDocumentFragment();
  const ul = document.createElement('ul');
  ul.className = 'consent';
  (report.capturedWindow.perHarness || []).forEach((h) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', 'true');
    b.textContent = `${h.displayName} · ${fmt(h.sessions)} sessions`;
    b.addEventListener('click', (e) => { e.stopPropagation(); b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); });
    li.append(b);
    ul.append(li);
  });
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'go';
  go.textContent = `Weave ${report.year} →`;
  go.addEventListener('click', (e) => { e.stopPropagation(); next(); });
  frag.append(ul, go);
  return frag;
}

// ---------------------------------------------------------------- draw
function cardRect(st) {
  const { area } = L;
  const k = Math.min(area.w / SHARE_W, (area.h + (L.mobile ? 20 : 40)) / SHARE_H);
  const scale = k * (1 - 0.04 * st.endA);
  const w = SHARE_W * scale, h = SHARE_H * scale;
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h, scale };
}

function drawState(st, view, alpha = 1) {
  const { area } = L;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (st.spoolsA > 0) drawSpools(ctx, report, area, st.spoolsA, 0, cl);
  if (st.scanA > 0) drawCards(ctx, report, area, st.scanA, st.scanP);
  const card = st.shareA > 0 ? cardRect(st) : null;
  if (card) {
    // the paper arrives around the cloth...
    ctx.save();
    ctx.globalAlpha = alpha * clamp(st.shareA * 1.6);
    ctx.shadowColor = 'rgba(60,40,20,0.25)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    ctx.drawImage(sharePaper, card.x, card.y, card.w, card.h);
    ctx.shadowColor = 'transparent';
    ctx.globalAlpha = alpha * clamp((st.shareA - 0.78) / 0.22);
    ctx.drawImage(shareCanvas, card.x, card.y, card.w, card.h);
    ctx.restore();
  }
  const clothVis = st.shareA < 1 ? 1 : 0;
  if (clothVis > 0 && (st.warpP > 0 || st.wovenRows > 0)) {
    // ...while the cloth itself travels to its exact place on the page (no fade to blank)
    let v = view;
    if (card) {
      const cv = shareCanvas.clothView;
      const tv = { ox: card.x + cv.ox * card.scale, oy: card.y + cv.oy * card.scale, s: cv.s * card.scale };
      const e = ease.draw(clamp(st.shareA / 0.78));
      v = { ox: lerp(view.ox, tv.ox, e), oy: lerp(view.oy, tv.oy, e), s: lerp(view.s, tv.s, e) };
    }
    ctx.save();
    ctx.globalAlpha = alpha * (card ? 1 - clamp((st.shareA - 0.8) / 0.2) : 1);
    if (!L.mobile) {
      ctx.beginPath();
      ctx.rect(0, 0, L.cap.x - 32, L.h);
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.rect(0, 44, L.w, L.cap.y - 48);
      ctx.clip();
    }
    drawLoom(ctx, cl, st, v, { small: L.mobile });
    ctx.restore();
  }
  ctx.restore();
}

function frame(now) {
  const sc = SCENES[idx];
  const t = ((now - t0) / 1000) * SPEED;
  const p = reduced ? 1 : clamp(t / sc.dur);
  const st = stateAt(idx, p);
  st.clock = t * 1.25;
  if (reduced) { st.shuttleA = 0; }

  const target = camTarget(sc.cam);
  const ct = reduced ? 1 : ease.draw(clamp((now - camT0) / (1500 / SPEED)));
  camCur = {
    fx: lerp(camFrom.fx, target.fx, ct),
    fy: lerp(camFrom.fy, target.fy, ct),
    z: lerp(camFrom.z, target.z, ct),
  };
  const view = viewFor(camCur);

  ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  drawPaper(ctx, L.w, L.h, grain);
  if (reduced && prevSnapshot) {
    const fa = clamp((now - t0) / 450);
    if (fa < 1) {
      const pst = stateAt(prevSnapshot.idx, 1);
      drawState(pst, view, 1 - fa); // same framing: rows dissolve in place, no double exposure
      drawState(st, view, fa);
    } else { prevSnapshot = null; drawState(st, view, 1); }
  } else drawState(st, view, 1);

  // captions (beats)
  const beats = sc.beats || [0];
  let b = 0;
  const pb = reduced ? clamp(t / sc.dur) : p; // reduced motion: picture lands at once, words keep their pace
  beats.forEach((bp, k) => { if (pb >= bp) b = k; });
  const capList = sc.cap;
  setCaption(capList[Math.min(b, capList.length - 1)], `${sc.id}:${b}`);
  const counter = document.getElementById('counter');
  if (counter) {
    const files = (report.receipt.sources || []).reduce((a, s) => a + s.filesSeen, 0);
    counter.innerHTML = '';
    counter.append(document.createTextNode(fmt(files * clamp(p / 0.88))));
    const sm = document.createElement('small');
    sm.textContent = `/ ${fmt(files)} FILES`;
    counter.append(sm);
  }

  // sound: a clack per woven day
  const row = Math.floor(st.wovenRows);
  if (row !== lastRow) {
    if (row > lastRow && row - lastRow < 40) {
      const r = cl.rows[Math.min(row, cl.R - 1)];
      if (r && r.k === 'day' && r.sub === 0) {
        const d = report.helicorder.days[r.di];
        clack(Math.min(1, (d.activeMinutes || 0) / 600));
      } else if (r && r.k !== 'day' && row % 3 === 0) clack(0.2);
    }
    lastRow = row;
  }

  if ((AUTO && !sc.wait) || sc.autoNext) {
    if (t > sc.dur + (sc.autoNext ? 0.2 : 1.4) && idx < SCENES.length - 1) next();
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- input
function savePng() {
  shareCanvas.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `coauthored-${report.year}-${report.registration}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); next(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
  else if (e.key === "r" || e.key === "R") go(idx, true);
  else if (e.key === 's' || e.key === 'S') savePng();
  else if (e.key === 'm' || e.key === 'M') document.getElementById('snd').textContent = toggleSound() ? 'sound on' : 'sound off';
});
canvas.addEventListener('click', (e) => { if (e.clientX < L.w * 0.25) back(); else next(); });
window.addEventListener('resize', layout);

// profile switcher
const prof = document.getElementById('profiles');
['night-owl', 'polyglot', 'starter', 'specialist', 'partial'].forEach((p) => {
  const a = document.createElement('a');
  a.href = `?profile=${p}`;
  a.textContent = p;
  if (p === PROFILE) a.setAttribute('aria-current', 'true');
  prof.append(a);
});
document.getElementById('alt').textContent =
  `A woven cloth: ${report.helicorder.days.length} rows, one per day; columns are the 48 half hours of the day. ${report.archetype.title}.`;

// test hooks for captures
window.__loom = {
  ready: true,
  scenes: SCENES.map((s) => s.id),
  go: (id) => go(typeof id === 'number' ? id : SCENES.findIndex((s) => s.id === id)),
  shareDataUrl: () => renderShare(cl, report).toDataURL('image/png'),
  current: () => SCENES[idx].id,
  kind: cl.kind,
};

layout();
renderTicks();
requestAnimationFrame(frame);
