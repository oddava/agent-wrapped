import './bench.css';

const stage = document.querySelector('#stage');
const result = document.querySelector('#result');
const loaders = {
  'motion-mini': () => import('./motion-mini.js'),
  'motion-hybrid': () => import('./motion-hybrid.js'),
  'motion-react': () => import('./react-probe.jsx'),
  'react-waapi': () => import('./react-waapi.jsx'),
  gsap: () => import('./gsap.js'),
  ogl: () => import('./ogl.js'),
  regl: () => import('./regl.js'),
};
const params = new URLSearchParams(location.search);
const id = params.get('case') ?? 'waapi';
const count = Number(params.get('count') ?? 512);
const rate = Number(params.get('hz') ?? 0);
const violations = [];
const tasks = [];
addEventListener('securitypolicyviolation', e => violations.push({ directive: e.effectiveDirective, url: e.blockedURI }));
new PerformanceObserver(list => tasks.push(...list.getEntries().map(e => ({ start: e.startTime, duration: e.duration })))).observe({ type: 'longtask', buffered: true });
const raf = () => new Promise(resolve => requestAnimationFrame(resolve));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function boxes(shared = 0) {
  const group = document.createElement('div');
  group.className = 'boxes';
  const nodes = Array.from({ length: 48 }, (_, i) => {
    const box = document.createElement('i');
    box.className = 'box';
    if (i < shared) box.style.viewTransitionName = `tile-${i}`;
    group.append(box);
    return box;
  });
  stage.append(group);
  return nodes;
}

function stats(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const p = x => +(sorted[Math.max(0, Math.ceil(sorted.length * x) - 1)] ?? 0).toFixed(3);
  return { n: sorted.length, p50: p(.5), p95: p(.95), p99: p(.99), max: p(1) };
}

const shaders = {
  vertex: `attribute vec2 position; uniform float phase; void main() { gl_Position = vec4(position.x, position.y + sin(position.x * 12.0 + phase) * .14, 0.0, 1.0); gl_PointSize = 3.0; }`,
  fragment: `precision mediump float; void main() { gl_FragColor = vec4(.69, 1.0, .63, 1.0); }`,
};

function rawGl(gl, points) {
  if (!gl) throw Error('WebGL unavailable');
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, shaders.vertex], [gl.FRAGMENT_SHADER, shaders.fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const phase = gl.getUniformLocation(program, 'phase');
  return { gl, draw(t) { gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(phase, t); gl.drawArrays(gl.POINTS, 0, points.length / 2); } };
}

async function art() {
  const response = await fetch('/production/fixtures/night-owl.json');
  if (!response.ok) throw Error(`Fixture status ${response.status}`);
  const data = (await response.json()).helicorder.days.flatMap(day => day.buckets);
  const points = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    points[2 * i] = ((i * 8191 % count) + 0.5) / count * 1.9 - .95;
    points[2 * i + 1] = data[(i * 13) % data.length] * .9 - .45 + (i * 19 % 47) * .012;
  }
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  function forPoints(phase, plot) {
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i];
      const y = points[i + 1] + Math.sin(x * 12 + phase) * .14;
      plot((x * .5 + .5) * width, (.5 - y * .5) * height, i / 2);
    }
  }
  if (id === 'svg') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('fill', '#b0ffa0');
    const rects = Array.from({ length: count }, () => {
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('width', '3');
      rect.setAttribute('height', '3');
      svg.append(rect);
      return rect;
    });
    stage.append(svg);
    return { draw(t) { forPoints(t, (x, y, i) => { rects[i].setAttribute('x', x.toFixed(2)); rects[i].setAttribute('y', y.toFixed(2)); }); } };
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  stage.append(canvas);
  if (id === 'ogl') return (await loaders.ogl()).create(canvas, points, shaders);
  if (id === 'regl' || id === 'webgl') {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
    if (id === 'regl') return (await loaders.regl()).create(gl, points, shaders);
    return rawGl(gl, points);
  }
  const surface = id === 'offscreen' ? new OffscreenCanvas(width, height) : canvas;
  const ctx = surface.getContext('2d');
  const dest = id === 'offscreen' ? canvas.getContext('2d') : null;
  ctx.fillStyle = '#b0ffa0';
  return { draw(t) {
    ctx.clearRect(0, 0, width, height);
    forPoints(t, (x, y) => ctx.fillRect(x, y, 3, 3));
    if (dest) {
      dest.clearRect(0, 0, width, height);
      dest.drawImage(surface, 0, 0);
    }
  } };
}

async function font() {
  const group = document.createElement('div');
  group.className = 'headlines';
  const nodes = Array.from({ length: 12 }, (_, i) => {
    const headline = document.createElement('span');
    headline.className = 'headline';
    headline.textContent = i % 2 ? 'Midnight recordings 0123456789' : 'Coauthored 2026 0123456789';
    group.append(headline);
    return headline;
  });
  stage.append(group);
  const loaded = await document.fonts.load('600 46px "Benchmark Bricolage"', 'Coauthored 2026 0123');
  if (loaded.length !== 1) throw Error('Variable face missing');
  const axis = id === 'font-axis';
  return { draw(t) {
    const wave = (1 + Math.sin(t)) / 2;
    for (const headline of nodes) {
      if (axis) headline.style.fontVariationSettings = `"wght" ${250 + wave * 500}, "wdth" ${75 + wave * 25}`;
      else headline.style.transform = `scaleX(${.75 + wave * .25})`;
    }
  } };
}

async function viewTransition() {
  boxes(id === 'view-single' ? 1 : 48);
  if (!document.startViewTransition) throw Error('View Transitions unavailable');
  const ready = [];
  const finished = [];
  const skipped = [];
  await raf();
  window.measureReady = true;
  if (window.measureWait) await window.measureWait;
  const start = performance.now();
  let running = true;
  const frames = [];
  let previous = await raf();
  function tick(time) {
    if (!running) return;
    frames.push(time - previous);
    previous = time;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  for (let i = 0; i < 12; i++) {
    const began = performance.now();
    const transition = document.startViewTransition(() => stage.toggleAttribute('data-east'));
    try { await transition.ready; ready.push(performance.now() - began); } catch (error) { skipped.push(error.message); }
    await transition.finished;
    finished.push(performance.now() - began);
  }
  running = false;
  if (ready.length !== 12) throw Error(`Snapshots skipped: ${skipped.join(', ')}`);
  return { start, ms: performance.now() - start, frames: stats(frames), ready: stats(ready), finished: stats(finished) };
}

async function controls() {
  const node = document.createElement('i');
  stage.append(node);
  node.setAttribute('style', 'opacity: 0.2');
  const attr = getComputedStyle(node).opacity;
  node.style.opacity = '0.4';
  const property = getComputedStyle(node).opacity;
  let evalBlocked = false;
  let workerBlocked = false;
  let mediaBlocked = false;
  try { globalThis.eval('1'); } catch { evalBlocked = true; }
  try {
    const worker = new Worker('/prototypes/engineering/worker.js');
    workerBlocked = await new Promise(resolve => {
      worker.addEventListener('message', () => resolve(false), { once: true });
      worker.addEventListener('error', () => resolve(true), { once: true });
      setTimeout(() => resolve(false), 500);
    });
    worker.terminate();
  } catch { workerBlocked = true; }
  const media = new Audio('data:audio/wav;base64,UklGRg==');
  try { await media.play(); } catch { mediaBlocked = true; }
  return { attr, property, evalBlocked, workerBlocked, mediaBlocked };
}

async function audioProbe() {
  const context = new AudioContext();
  try {
    await context.resume();
    const start = context.currentTime + .05;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const ended = new Promise(resolve => osc.addEventListener('ended', resolve, { once: true }));
    gain.gain.value = .025;
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + .07);
    await ended;
    const end = context.currentTime;
    await context.suspend();
    const pause = context.currentTime;
    await sleep(60);
    const pausedAdvance = context.currentTime - pause;
    await context.resume();
    await sleep(60);
    return { ended: true, callbackClockDelta: end - (start + .07), pausedAdvance, resumedAdvance: context.currentTime - pause, baseLatency: context.baseLatency, outputLatency: context.outputLatency };
  } finally {
    await context.close();
  }
}

async function engine() {
  if (['font-axis', 'font-transform'].includes(id)) return font();
  if (['canvas', 'offscreen', 'svg', 'webgl', 'ogl', 'regl'].includes(id)) return art();
  if (id === 'idle') return { draw() {} };
  let effects;
  if (id === 'waapi') {
    effects = boxes().map(node => {
      const effect = node.animate({ transform: ['translateX(0px)', 'translateX(90px)'], opacity: [1, .6] }, { duration: 1000, fill: 'both' });
      effect.pause();
      return { set time(t) { effect.currentTime = t * 1000; } };
    });
  } else {
    const target = id === 'motion-react' || id === 'react-waapi' ? stage : boxes();
    effects = await (await loaders[id]()).tracks(target);
  }
  return { draw(t) { for (const effect of effects) effect.time = (1 + Math.sin(t)) / 2; }, verify() { return getComputedStyle(stage.querySelector('.box')).transform; } };
}

async function frames() {
  if (id === 'view-transition' || id === 'view-single') return viewTransition();
  const probe = await engine();
  for (let i = 0; i < 24; i++) probe.draw((await raf()) / 500);
  const initialTransform = probe.verify?.();
  window.measureReady = true;
  if (window.measureWait) await window.measureWait;
  const frameTimes = [];
  const drawTimes = [];
  const start = performance.now();
  let previous = await raf();
  const period = rate ? 1000 / rate : 0;
  let nextDue = previous + period;
  let missedTargets = 0;
  while (drawTimes.length < 100 && performance.now() - start < 5000) {
    const now = await raf();
    if (now < nextDue) continue;
    if (period) {
      const missed = Math.floor((now - nextDue) / period);
      missedTargets += missed;
      nextDue += (1 + missed) * period;
    }
    frameTimes.push(now - previous);
    previous = now;
    const began = performance.now();
    probe.draw(now / 500);
    drawTimes.push(performance.now() - began);
  }
  const info = probe.gl?.getExtension('WEBGL_debug_renderer_info');
  return { start, ms: performance.now() - start, frames: stats(frameTimes), js: stats(drawTimes), missedTargets,
    renderer: info && probe.gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    initialTransform, finalTransform: probe.verify?.(), surface: [stage.clientWidth, stage.clientHeight] };
}

document.querySelector('#run').addEventListener('click', async event => {
  event.currentTarget.disabled = true;
  let data;
  try {
    data = id === 'controls' ? await controls() : id === 'audio' ? await audioProbe() : await frames();
  } catch (error) {
    data = { error: error.message };
  }
  await sleep(75);
  window.benchmark = { id, count, rate, ...data, violations, tasks: tasks.filter(e => e.start >= (data.start ?? 0)) };
  result.textContent = JSON.stringify(window.benchmark, null, 2);
});
