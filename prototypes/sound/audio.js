const bankRate = 32000;
const tau = 2 * Math.PI;
const fade = 0.025;
const roots = [38, 50, 62, 74];
const pitched = ['wood', 'bow', 'key', 'bass', 'glass', 'bell'];
const sampleSeconds = { wood: 2.9, bow: 5.8, key: 2.6, bass: 5, glass: 5.8,
  bell: 3.1, knock: 0.47, brush: 0.42, kick: 0.55, hat: 0.27, rise: 2.2 };

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}

function instrument(kind, note) {
  const hz = 440 * 2 ** ((note - 69) / 12);
  const seconds = sampleSeconds[kind];
  const data = new Float32Array(Math.ceil(seconds * bankRate));
  const noise = random(note + kind.charCodeAt(0) * 97);
  let slow = 0;
  let slower = 0;
  let phase = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / bankRate;
    const n = noise();
    slow += 0.24 * (n - slow);
    slower += 0.024 * (n - slower);
    const p = tau * hz * t;
    let value;
    switch (kind) {
      case 'wood': {
        // A struck string sheds its high partials faster than its body modes.
        value = 0.46 * Math.sin(p) * Math.exp(-1.85 * t)
          + 0.17 * Math.sin(p * 2.004 + 0.1) * Math.exp(-3 * t)
          + 0.22 * Math.sin(p * 3.013 + 0.45) * Math.exp(-5 * t)
          + 0.12 * Math.sin(p * 4.035) * Math.exp(-8 * t)
          + 0.13 * Math.sin(p * 5.09 + 1.2) * Math.exp(-13 * t)
          + 0.13 * Math.sin(p * 1.001 + 0.3) * Math.exp(-3.9 * t)
          + 0.15 * slow * Math.exp(-55 * t);
        break;
      }
      case 'bow': {
        const q = p + 0.32 * Math.sin(tau * 4.8 * t) * Math.min(1, t * 0.65);
        value = (0.38 * Math.sin(q) + 0.17 * Math.sin(2 * q + 0.46)
          + 0.13 * Math.sin(3 * q) + 0.06 * Math.sin(4 * q + 0.5)
          + 0.045 * slow) * Math.min(1, t * 3.2) * (0.86 + 0.14 * Math.sin(tau * 0.7 * t));
        break;
      }
      case 'glass': {
        const opening = Math.min(1, t * 2);
        value = (0.38 * Math.sin(p + 0.65 * Math.sin(p * 2.002))
          + 0.23 * Math.sin(p * 1.004) + 0.14 * Math.sin(p * 3.002)
          + 0.07 * Math.sin(p * 4)) * opening * (0.82 + 0.18 * Math.sin(tau * 1.13 * t));
        break;
      }
      case 'key': {
        const index = 1.2 * Math.exp(-4.2 * t) + 0.18;
        value = (0.48 * Math.sin(p + index * Math.sin(p * 2))
          + 0.24 * Math.sin(p * 1.003 + index * Math.sin(p * 3.03))
          + 0.11 * Math.sin(p * 2.009)) * Math.exp(-2.8 * t);
        break;
      }
      case 'bass':
        value = (0.51 * Math.sin(p) + 0.19 * Math.sin(2 * p) + 0.17 * Math.sin(3 * p)
          + 0.11 * Math.sin(4 * p) * Math.exp(-4 * t)
          + 0.095 * Math.sin(5 * p) * Math.exp(-7 * t)) * (0.53 + 0.47 * Math.exp(-2.3 * t));
        break;
      case 'bell':
        value = 0.34 * Math.sin(p) * Math.exp(-2.1 * t)
          + 0.22 * Math.sin(p * 2.01) * Math.exp(-3.6 * t)
          + 0.21 * Math.sin(p * 2.76) * Math.exp(-6.2 * t)
          + 0.16 * Math.sin(p * 5.04) * Math.exp(-15 * t)
          + 0.07 * slow * Math.exp(-28 * t);
        break;
      case 'knock':
        value = (0.49 * Math.sin(tau * 175 * t) + 0.19 * Math.sin(tau * 324 * t)) * Math.exp(-31 * t)
          + 0.54 * (slow - slower) * Math.exp(-44 * t);
        break;
      case 'brush':
        value = (slow - slower) * (Math.exp(-11 * t) - Math.exp(-38 * t)) * 2.3;
        break;
      case 'kick':
        phase += tau * (55 + 115 * Math.exp(-36 * t)) / bankRate;
        value = 0.87 * Math.sin(phase) * Math.exp(-13 * t) + 0.27 * slow * Math.exp(-100 * t);
        break;
      case 'hat':
        value = (n - slow) * Math.exp(-30 * t) * 0.71;
        break;
      case 'rise': {
        const swell = Math.min(1, (t / 1.05) ** 1.7);
        value = swell * ((slow - slower) * 0.78 + 0.13 * Math.sin(tau * (139 * t + 28 * t * t))
          + 0.09 * Math.sin(tau * (206 * t + 43 * t * t)));
        break;
      }
    }
    data[i] = value * Math.min(1, t / 0.004, (seconds - t) / 0.035);
  }
  return data;
}

export function createMixer(context, score, initialLevel = 1) {
  const bank = new Map();
  const out = context.createGain();
  out.gain.value = score.sketch === 'grain' ? 1.10 : 1.02;
  const cleanup = context.createBiquadFilter();
  cleanup.type = 'highpass';
  cleanup.frequency.value = 32;
  cleanup.Q.value = 0.55;
  out.connect(cleanup).connect(context.destination);
  const userGain = context.createGain();
  userGain.gain.value = initialLevel;
  userGain.connect(out);

  function rootFor(event) {
    return pitched.includes(event.voice)
      ? roots.reduce((best, root) => Math.abs(root - event.note) < Math.abs(best - event.note) ? root : best)
      : 60;
  }
  function sampleFor(event) {
    const root = rootFor(event);
    const key = event.voice + root;
    if (!bank.has(key)) {
      const data = instrument(event.voice, root);
      const buffer = context.createBuffer(1, data.length, bankRate);
      buffer.copyToChannel(data, 0);
      bank.set(key, buffer);
    }
    return [bank.get(key), 2 ** ((event.note - root) / 12)];
  }
  for (const event of score.events) sampleFor(event);

  const tail = score.sketch === 'grain' ? 0.63 : 0.46;
  const ir = context.createBuffer(2, Math.ceil(context.sampleRate * tail), context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = ir.getChannelData(channel);
    const diffuse = random(711 + channel * 557);
    const first = Math.floor(context.sampleRate * (0.018 + channel * 0.006));
    let smoothed = 0;
    for (let i = first; i < samples.length; i++) {
      smoothed += (diffuse() - smoothed) * 0.42;
      samples[i] = smoothed * (1 - i / samples.length) ** 4;
    }
    for (const [seconds, gain] of [[0.031, 0.48], [0.048, 0.28], [0.067, -0.19]]) {
      samples[Math.floor(context.sampleRate * (seconds + channel * 0.007))] += gain;
    }
  }

  function passage(at) {
    const voices = new Set();
    const dry = context.createGain();
    const endpoint = context.createGain();
    const room = context.createConvolver();
    room.buffer = ir;
    const wet = context.createGain();
    wet.gain.value = score.sketch === 'grain' ? 0.19 : 0.14;
    dry.connect(endpoint);
    dry.connect(room).connect(wet).connect(endpoint);
    endpoint.connect(userGain);
    endpoint.gain.setValueAtTime(0, at);
    endpoint.gain.linearRampToValueAtTime(1, at + fade);

    function play(event, at, elapsed = 0) {
      const [sample, speed] = sampleFor(event);
      const end = Math.min(event.duration, sample.duration / speed);
      if (elapsed >= end) return;
      const release = Math.min(event.voice === 'rise' ? 0.29 : 0.17, end / 3);
      const attack = Math.min(0.012, end / 5);
      const gain = context.createGain();
      const pan = context.createStereoPanner();
      const source = context.createBufferSource();
      source.buffer = sample;
      source.playbackRate.value = speed;
      pan.pan.value = event.pan;
      const initial = Math.min(1, elapsed / attack, (end - elapsed) / release);
      gain.gain.setValueAtTime(event.gain * initial, at);
      if (elapsed < attack) gain.gain.linearRampToValueAtTime(event.gain, at + attack - elapsed);
      if (elapsed < end - release) gain.gain.setValueAtTime(event.gain, at + end - release - elapsed);
      gain.gain.linearRampToValueAtTime(0, at + end - elapsed);
      source.connect(gain).connect(pan).connect(dry);
      voices.add(source);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        pan.disconnect();
        voices.delete(source);
      };
      source.start(at, elapsed * speed);
      source.stop(at + end - elapsed);
    }

    function stop() {
      const now = context.currentTime;
      endpoint.gain.cancelAndHoldAtTime(now);
      endpoint.gain.setTargetAtTime(0, now, 0.005);
      for (const source of voices) source.stop(now + fade);
      setTimeout(() => { dry.disconnect(); room.disconnect(); wet.disconnect(); endpoint.disconnect(); }, 55);
    }

    return { play, stop, voiceCount: () => voices.size };
  }
  return {
    passage,
    setLevel(value) { userGain.gain.setTargetAtTime(value, context.currentTime, 0.012); },
    bankBytes: [...bank.values()].reduce((bytes, buffer) => bytes + buffer.length * 4, ir.length * 8),
  };
}

export async function renderScore(score, rate = 48000) {
  const started = performance.now();
  const context = new OfflineAudioContext(2, Math.round(score.duration * rate), rate);
  const mixer = createMixer(context, score);
  const segment = mixer.passage(0);
  const boundaries = [];
  score.events.forEach(event => {
    segment.play(event, event.time);
    boundaries.push([event.time, 1], [event.time + event.duration, -1]);
  });
  let concurrent = 0;
  let maxVoices = 0;
  boundaries.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, change]) => {
    concurrent += change;
    maxVoices = Math.max(maxVoices, concurrent);
  });
  const graphMs = performance.now() - started;
  const buffer = await context.startRendering();
  return { buffer, graphMs, offlineMs: performance.now() - started - graphMs, maxVoices, bankBytes: mixer.bankBytes };
}
