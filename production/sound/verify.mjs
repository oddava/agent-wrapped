import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFile, mkdir, open, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { compose } from '../../prototypes/sound/score.js';

const origin = 'http://localhost:5314';
const route = '/prototypes/sound/';
const renders = fileURLToPath(new URL('./renders/', import.meta.url));
const output = name => fileURLToPath(new URL('./renders/' + name, import.meta.url));
const path = profile => origin + route + 'index.html' + profile;
const browser = await chromium.launch({ executablePath: chromium.executablePath() });
const result = { browser: browser.version(), cpu: cpus()[0]?.model };
await mkdir(renders, { recursive: true });

async function testLive(page) {
  await page.addInitScript(() => {
    const Native = window.AudioContext;
    window.createdAudioContexts = 0;
    window.AudioContext = class extends Native {
      constructor(...args) { super(...args); window.createdAudioContexts++; }
    };
  });
  const errors = [];
  const remote = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text() + ' [' + message.location().url + ']');
  });
  page.on('request', request => { if (!request.url().startsWith(origin)) remote.push(request.url()); });
  await page.goto(path('?sketch=grain&profile=night-owl'));
  await page.locator('#status').filter({ hasText: 'Grain' }).waitFor();
  assert.equal(await page.evaluate(() => window.createdAudioContexts), 0);
  await page.getByRole('button', { name: 'Play with sound' }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.createdAudioContexts), 1);
  assert.doesNotMatch(await page.locator('#status').textContent(), /silent|unavailable/);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.locator('#scene').filter({ hasText: 'Rhythm' }).waitFor();
  await page.locator('#mapping').filter({ hasText: 'Rhythm phrase' }).waitFor({ timeout: 5500 });
  await page.keyboard.press('m');
  await page.locator('#mute[aria-pressed="true"]').waitFor();
  await page.waitForFunction(() => document.querySelector('progress').value > 33.5);
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Resume' }).waitFor();
  const position = () => page.$eval('progress', element => element.value);
  const paused = await position();
  await page.waitForTimeout(220);
  assert.equal(await position(), paused);
  await page.keyboard.press('ArrowLeft');
  await page.locator('#scene').filter({ hasText: 'The year' }).waitFor();
  assert.equal(await position(), 12);
  await page.keyboard.press('p');
  await page.keyboard.press('m');
  await page.locator('#mute[aria-pressed="false"]').waitFor();
  await page.waitForFunction(() => document.querySelector('progress').value > 12.1);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.getByRole('button', { name: 'Resume' }).waitFor();
  assert.equal(await page.locator('#scene').textContent(), 'The year');
  await page.goto(path('?sketch=relay&profile=starter'));
  await page.locator('#status').filter({ hasText: 'Relay' }).waitFor();
  await page.getByRole('button', { name: 'Play silently' }).click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.locator('#detail').filter({ hasText: 'Daily rhythm unavailable' }).waitFor({ timeout: 4500 });
  assert.equal(await page.evaluate(() => window.createdAudioContexts), 0);
  assert.equal(await page.locator('#mapping').textContent(), '');
  await page.keyboard.press('m');
  await page.locator('#mute[aria-pressed="false"]').waitFor();
  assert.equal(await page.evaluate(() => window.createdAudioContexts), 1);
  assert.equal(await page.locator('#scene').textContent(), 'Rhythm');
  await page.keyboard.press('p');
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight');
  await page.locator('#scene').filter({ hasText: 'Closure' }).waitFor();
  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Replay' }).waitFor({ timeout: 12000 });
  await page.getByRole('button', { name: 'Replay' }).click();
  await page.locator('#scene').filter({ hasText: 'Opening' }).waitFor();
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
}

async function testFallback(page) {
  await page.addInitScript(() => {
    window.AudioContext.prototype.resume = () => Promise.reject(new DOMException('Mock refusal', 'NotAllowedError'));
  });
  await page.goto(path('?sketch=relay&profile=partial'));
  await page.getByRole('button', { name: 'Play with sound' }).click();
  await page.locator('#status').filter({ hasText: 'audio unavailable' }).waitFor();
  await page.waitForFunction(() => document.querySelector('progress').value > 0.25);
  await page.keyboard.press('ArrowRight');
  await page.locator('#scene').filter({ hasText: 'The year' }).waitFor();
}

async function checkScores() {
  for (const profile of ['night-owl', 'polyglot', 'starter', 'specialist', 'partial']) {
    const raw = await readFile(new URL('../fixtures/' + profile + '.json', import.meta.url), 'utf8');
    for (const sketch of ['grain', 'relay']) {
      const score = compose(sketch, JSON.parse(raw));
      assert.equal(score.scenes.length, 10);
      assert.equal(Boolean(score.hours), profile !== 'starter');
      assert.equal(score.contour?.length, 8);
      assert.ok(score.events.every((event, i) => Number.isFinite(event.gain) &&
        event.time >= (score.events[i - 1]?.time ?? 0) && event.time + event.duration < score.duration));
    }
  }
}

async function testCsp(page) {
  const source = await readFile(new URL('../../src/cli/server.ts', import.meta.url), 'utf8');
  const csp = source.match(/'Content-Security-Policy': "([^"]+)"/)[1];
  const files = new Map();
  for (const file of ['index.html', 'sound.css', 'main.js', 'transport.js', 'audio.js', 'score.js']) {
    const ext = file.split('.').at(-1);
    files.set(route + file, [await readFile(new URL('../../prototypes/sound/' + file, import.meta.url)),
      { html: 'text/html', css: 'text/css', js: 'text/javascript' }[ext]]);
  }
  for (const file of ['production/fixtures/partial.json', 'public/favicon.svg']) {
    files.set(file.startsWith('public') ? '/favicon.svg' : '/' + file,
      [await readFile(new URL('../../' + file, import.meta.url)), file.endsWith('.svg') ? 'image/svg+xml' : 'application/json']);
  }
  files.set(route + 'probe-helper.js', ['export const name = "probe";', 'text/javascript']);
  files.set(route + 'probe-worklet.js', [
    'import { name } from "./probe-helper.js"; registerProcessor(name, class extends AudioWorkletProcessor { process() { return false; } });',
    'text/javascript',
  ]);
  const wav = Buffer.alloc(46);
  wav.write('RIFF'); wav.writeUInt32LE(38, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(2, 40);
  files.set(route + 'probe.wav', [wav, 'audio/wav']);
  // Worklet fetches need a real response on the wire, outside Playwright page interception.
  const server = createServer((request, response) => {
    const file = files.get(new URL(request.url, origin).pathname);
    if (!file) return response.writeHead(404).end();
    response.writeHead(200, { 'Content-Security-Policy': csp, 'Content-Type': file[1] }).end(file[0]);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await page.addInitScript(() => {
      const Native = window.AudioContext;
      window.AudioContext = class extends Native {
        constructor(...args) { super(...args); window.probeContext = this; }
      };
    });
    await page.goto('http://127.0.0.1:' + server.address().port + route + 'index.html?profile=partial');
    await page.getByRole('button', { name: 'Play with sound' }).click();
    await page.getByRole('button', { name: 'Pause', exact: true }).waitFor();
    assert.doesNotMatch(await page.locator('#status').textContent(), /silent|unavailable/);
    return await page.evaluate(probeCsp);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

async function probeCsp() {
  const ctx = window.probeContext;
  const violations = [];
  document.addEventListener('securitypolicyviolation', event => {
    violations.push([event.effectiveDirective, event.blockedURI]);
  });
  async function add(url) {
    try {
      return await Promise.race([
        ctx.audioWorklet.addModule(url).then(() => true),
        new Promise(resolve => setTimeout(() => resolve('timeout'), 2500)),
      ]);
    } catch (error) {
      return error.name;
    }
  }
  const local = await add('./probe-worklet.js');
  if (local === true) new AudioWorkletNode(ctx, 'probe').connect(ctx.destination);
  const blob = URL.createObjectURL(new Blob(['registerProcessor("other", class extends AudioWorkletProcessor {})'], { type: 'text/javascript' }));
  const blobResult = await add(blob);
  URL.revokeObjectURL(blob);
  const data = await add('data:text/javascript,registerProcessor("data",class%20extends%20AudioWorkletProcessor%7B%7D)');
  const decoded = await ctx.decodeAudioData(await fetch('./probe.wav').then(response => response.arrayBuffer()));
  const media = new Audio('./probe.wav');
  const mediaError = await new Promise(resolve => {
    media.onerror = () => resolve(media.error.code);
    media.oncanplay = () => resolve(false);
    setTimeout(() => resolve(media.error?.code ?? 'timeout'), 2500);
  });
  let worker;
  try {
    worker = await new Promise((resolve, reject) => {
      const instance = new Worker('./probe-helper.js', { type: 'module' });
      instance.onerror = () => { instance.terminate(); resolve('blocked'); };
      instance.onmessage = () => { instance.terminate(); resolve('loaded'); };
      setTimeout(() => { instance.terminate(); reject(new Error('Worker result unknown')); }, 750);
    });
  } catch (error) { worker = error.name; }
  return { secure: isSecureContext, local, blob: blobResult, data, decodedFrames: decoded.length, mediaError, worker, violations };
}

async function render(page, sketch, profile) {
  await page.goto(path('?sketch=' + sketch + '&profile=' + profile));
  const name = sketch + '-' + profile;
  const wav = output(name + '.wav');
  const handle = await open(wav, 'w');
  let metrics;
  try {
    await page.exposeFunction('writeWav', async base64 => { await handle.writeFile(Buffer.from(base64, 'base64')); });
    metrics = await page.evaluate(async ({ sketch, profile }) => {
      const [{ compose }, { renderScore }] = await Promise.all([import('./score.js'), import('./audio.js')]);
      const report = await fetch('/production/fixtures/' + profile + '.json').then(response => response.json());
      const score = compose(sketch, report);
      const { buffer, graphMs, offlineMs, bankBytes, maxVoices } = await renderScore(score);
      const left = buffer.getChannelData(0);
      const right = buffer.getChannelData(1);
      const rate = buffer.sampleRate;
      const wav = new ArrayBuffer(44 + left.length * 4);
      const bytes = new DataView(wav);
      const tag = (index, text) => Array.from(text).forEach((letter, i) => bytes.setUint8(index + i, letter.charCodeAt(0)));
      tag(0, 'RIFF'); bytes.setUint32(4, wav.byteLength - 8, true); tag(8, 'WAVE'); tag(12, 'fmt ');
      bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 2, true);
      bytes.setUint32(24, rate, true); bytes.setUint32(28, rate * 4, true); bytes.setUint16(32, 4, true);
      bytes.setUint16(34, 16, true); tag(36, 'data'); bytes.setUint32(40, wav.byteLength - 44, true);
      let peak = 0;
      let clips = 0;
      let squares = 0;
      const pcm16 = value => Math.round(Math.max(-1, Math.min(1, value)) * 32767);
      const db = value => +Math.max(-150, 20 * Math.log10(value)).toFixed(2);
      const rms = (from, to) => {
        let sum = 0;
        const first = Math.round(from * rate);
        const last = Math.round(to * rate);
        for (let i = first; i < last; i++) sum += left[i] ** 2 + right[i] ** 2;
        return db(Math.sqrt(sum / (2 * (last - first))));
      };
      for (let i = 0; i < left.length; i++) {
        const hi = Math.max(Math.abs(left[i]), Math.abs(right[i]));
        if (hi >= 1) clips++;
        peak = Math.max(peak, hi);
        squares += left[i] ** 2 + right[i] ** 2;
        bytes.setInt16(44 + i * 4, pcm16(left[i]), true);
        bytes.setInt16(46 + i * 4, pcm16(right[i]), true);
      }
      const pcm = new Uint8Array(wav);
      const chunkSize = 512 * 1024;
      for (let offset = 0; offset < pcm.length; offset += chunkSize) {
        await window.writeWav(pcm.subarray(offset, offset + chunkSize).toBase64());
      }
      const step = i => Math.max(Math.abs(left[i] - left[i - 1]), Math.abs(right[i] - right[i - 1]));
      const boundaries = score.scenes.slice(1).map(({ title, time }) => {
        const i = Math.round(time * rate);
        const near = 3;
        const neighborhood = Math.round(rate * 0.020);
        let baseline = 0;
        for (let j = i - neighborhood; j <= i + neighborhood; j++) {
          if (Math.abs(j - i) > near) baseline = Math.max(baseline, step(j));
        }
        const boundary = Math.max(...Array.from({ length: near * 2 + 1 }, (_, j) => step(i - near + j)));
        return { title, time, stepDbfs: db(boundary), localMaxStepDbfs: db(baseline) };
      });
      const hit = score.scenes[7].reveal;
      return { seconds: buffer.duration, rate, events: score.events.length, peakDbfs: db(peak), clips,
        rmsDbfs: db(Math.sqrt(squares / (left.length * 2))), boundaries,
        preImpactRmsDbfs: rms(hit - 0.26, hit - 0.06), impactRmsDbfs: rms(hit + 0.03, hit + 0.23),
        graphMs: Math.round(graphMs), offlineMs: Math.round(offlineMs), bankBytes,
        offlinePcmBytes: left.length * 8, maxVoices, endRmsDbfs: rms(buffer.duration - 0.2, buffer.duration) };
    }, { sketch, profile });
  } finally {
    await handle.close();
  }
  metrics.wavBytes = (await stat(wav)).size;
  assert.equal(metrics.wavBytes, metrics.offlinePcmBytes / 2 + 44);
  const meter = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', wav, '-af', 'ebur128=peak=true',
    '-f', 'null', process.platform === 'win32' ? 'NUL' : '/dev/null'], { encoding: 'utf8' });
  if (meter.status !== 0) throw meter.error ?? new Error(meter.stderr);
  const summary = meter.stderr.split('Summary:').at(-1);
  metrics.integratedLufs = Number(summary.match(/I:\s+(-?[\d.]+) LUFS/)[1]);
  metrics.rangeLu = Number(summary.match(/LRA:\s+([\d.]+) LU/)[1]);
  metrics.truePeakDbtp = Number(summary.match(/Peak:\s+(-?[\d.]+) dBFS/)[1]);
  const plots = {
    waveform: 'showwavespic=s=1600x360:split_channels=1:colors=0x365ca8|0xb6573e:filter=peak:scale=lin',
    spectrogram: 'showspectrumpic=s=1480x550:legend=1:mode=combined:color=intensity:scale=log:fscale=log:drange=85',
  };
  for (const [kind, filter] of Object.entries(plots)) {
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav,
      '-lavfi', filter, '-frames:v', '1', '-update', '1', output(name + '-' + kind + '.png')]);
  }
  return metrics;
}

try {
  await checkScores();
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block', reducedMotion: 'reduce',
    viewport: { width: 390, height: 845 } });
  const live = await context.newPage();
  await testLive(live);
  await live.close();
  const fallback = await context.newPage();
  await testFallback(fallback);
  await fallback.close();
  console.log('Live transport passed.');
  result.live = 'Passed keyboard, denied-audio fallback, sparse fallback, consent, mute, pause, seek, visibility, replay, both scores against all five fixtures, and no external HTTP requests or console errors in Vite playback.';
  const cspPage = await context.newPage();
  result.csp = await testCsp(cspPage);
  await cspPage.close();
  console.log('CSP probe', result.csp);
  assert.equal(result.csp.secure, true);
  assert.equal(result.csp.local, true);
  assert.equal(result.csp.blob, 'AbortError');
  assert.equal(result.csp.data, 'AbortError');
  assert.ok(result.csp.decodedFrames > 0);
  assert.equal(result.csp.mediaError, 4);
  assert.notEqual(result.csp.worker, 'loaded');
  result.renders = {};
  for (const [sketch, profile] of [['grain', 'night-owl'], ['relay', 'polyglot']]) {
    const page = await context.newPage();
    const name = sketch + '-' + profile;
    result.renders[name] = await render(page, sketch, profile);
    console.log('Rendered', name, result.renders[name].integratedLufs, 'LUFS.');
    await page.close();
    assert.equal(result.renders[name].clips, 0);
    assert.ok(result.renders[name].truePeakDbtp < -1);
    assert.ok(result.renders[name].boundaries.every(boundary => boundary.stepDbfs <= boundary.localMaxStepDbfs));
    assert.ok(result.renders[name].impactRmsDbfs - result.renders[name].preImpactRmsDbfs > 20);
  }
  await writeFile(output('metrics.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
}
