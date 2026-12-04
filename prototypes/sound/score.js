export const sketches = {
  grain: { name: 'Grain', bpm: 80, defaultProfile: 'night-owl' },
  relay: { name: 'Relay', bpm: 100, defaultProfile: 'polyglot' },
};

const chapters = [
  ['Opening', 4, 0], ['The year', 6, 4], ['Rhythm', 6, 4],
  ['Craft', 6, 4], ['Delegation', 6, 4], ['Evolution', 6, 4],
  ['Scale', 6, 4], ['Main event', 8, 0], ['Identity', 4, 4], ['Closure', 4, 0],
];
const harmony = [
  [38, 57, 60, 64, 65], // Dm9
  [34, 53, 57, 60, 62], // Bbmaj9
  [43, 53, 58, 62, 65], // Gm7
  [45, 55, 57, 62, 64], // A7sus4
];
const beds = [
  [0, 0, 1, 3], [0, 1, 0, 2, 1, 3], [0, 0, 1, 1, 2, 3],
  [0, 2, 0, 1, 2, 3], [0, 1, 2, 0, 1, 3], [1, 2, 0, 1, 2, 3],
  [2, 1, 0, 1, 3, 3], [0, 0, 1, 2, 0, 1, 2, 3],
  [3, 0, 1, 0], [2, 1, 0, 0],
];
const question = [[0, 62], [1.5, 69], [2.5, 72]];
const answer = [[0.5, 76], [1.5, 74], [3, 69]];

function activity(report) {
  const rhythm = report.rhythm?.solarNoon;
  const hours = rhythm?.hourlyDistribution;
  const validHours = rhythm?.eligible && hours?.length === 24 &&
    hours.every(value => Number.isFinite(value) && value >= 0) && Math.max(...hours) > 0;
  const values = report.mainEvent?.ekgBuckets?.map(bucket => bucket.intensity);
  const hasContour = report.mainEvent?.eligible && values?.length >= 8 &&
    values.every(value => Number.isFinite(value) && value >= 0);
  const bins = Array.from({ length: 8 }, (_, i) => {
    if (!hasContour) return 0;
    const slice = values.slice(Math.floor(i * values.length / 8), Math.floor((i + 1) * values.length / 8));
    return slice.reduce((total, value) => total + value, 0) / slice.length;
  });
  const ceiling = Math.max(...bins);
  return {
    hours: validHours ? hours.map(value => Math.sqrt(value / Math.max(...hours))) : null,
    clock: validHours ? rhythm.clockSource : null,
    contour: ceiling > 0 ? bins.map(value => Math.sqrt(value / ceiling)) : null,
  };
}

export function compose(sketch, report) {
  const bpm = sketches[sketch].bpm;
  const beatSeconds = 60 / bpm;
  const { hours, clock, contour } = activity(report);
  const grain = sketch === 'grain';
  const lead = grain ? 'wood' : 'key';
  const bass = grain ? 'wood' : 'bass';
  const pad = grain ? 'bow' : 'glass';
  const attack = grain ? 'knock' : 'kick';
  const breath = grain ? 'brush' : 'hat';
  const events = [];
  const scenes = [];
  let bar = 0;
  for (const [title, length, reveal] of chapters) {
    scenes.push({ title, bar, length, time: bar * 4 * beatSeconds, reveal: (bar * 4 + reveal) * beatSeconds });
    bar += length;
  }

  const add = (voice, beat, note, gain, length, pan = 0) => {
    events.push({ voice, time: beat * beatSeconds, note, gain, duration: length * beatSeconds, pan });
  };
  const line = (notes, time, gain, pan) => {
    for (const [offset, note] of notes) add(lead, time + offset, note, gain, grain ? 1.9 : 1.3, pan);
  };
  const voicing = ([root, ...tones], time, gain, length) => {
    add(bass, time, root, gain * 1.55, length);
    for (const [i, note] of tones.entries()) {
      add(pad, time + i * 0.08, note, gain, length - i * 0.08, [-0.58, 0.46, -0.23, 0.63][i]);
    }
  };

  for (const [scene, cue] of scenes.entries()) {
    for (let local = 0; local < cue.length; local++) {
      const t = (cue.bar + local) * 4;
      const chord = harmony[beds[scene][local]];
      const last = local === cue.length - 1;
      const middle = local > 0 && !last;

      if (scene === 6 && last) {
        add('rise', t + 0.1, 60, grain ? 0.12 : 0.17, 2.6);
        continue;
      }
      if (scene === 9 && last) continue;
      const lift = [0.09, 0.115, 0.08, 0.10, 0.08, 0.12, 0.15, 0.18, 0.13, 0.095][scene];
      if (scene !== 8 || local > 0) {
        voicing(chord, t, lift, scene === 9 && local === 2 ? 3.9 : 3.35);
      }

      if (scene === 0 && local < 2) line(local === 0 ? question : answer, t, 0.24, local ? 0.32 : -0.36);
      if (scene === 1 && [1, 3].includes(local)) line(local === 1 ? question : answer, t, 0.22, local === 1 ? -0.32 : 0.32);

      if (scene === 2 && hours && local >= 1 && local <= 3) {
        const phrase = [74, 69, 72, 76, 74, 72, 69, 76];
        for (let slot = 0; slot < 8; slot++) {
          const weight = hours[(local - 1) * 8 + slot];
          if (weight > 0) add(lead, t + slot / 2, phrase[slot], weight * 0.24, 0.61, slot % 2 ? 0.23 : -0.23);
        }
      }
      if (scene === 2 && !hours && local === 1) line(answer, t, 0.16, 0.32);

      if (scene === 3 && middle) {
        const pattern = grain ? [0, 1.5, 3] : [0, 0.75, 1.5, 2.5, 3.25];
        for (const [i, offset] of pattern.entries()) {
          add(lead, t + offset, chord[1 + (i * 2 + local) % 4] + 12, i === 0 ? 0.22 : 0.12, 0.72, i % 2 ? 0.45 : -0.35);
        }
      }
      if (scene === 4 && middle) {
        line(local % 2 ? question : answer, t, 0.18, -0.46);
        add(pad, t + 1.75, chord[3] + 12, 0.18, 2.1, 0.5);
      }
      if (scene === 5 && middle) {
        line([[0, chord[3] + 12], [2.5, chord[2] + 12]], t, 0.2, local % 2 ? -0.38 : 0.38);
        if (local >= 3) add(pad, t + 1, chord[4] + 12, 0.13, 2.5, 0.5);
      }
      if (scene === 6 && middle) {
        add(bass, t + 2, chord[0] + 7, 0.21, 1.45);
        add(pad, t + 1.5, chord[4] + 12, 0.19, 2.0, -0.42);
      }

      if (!grain && scene >= 3 && scene <= 7 && !last) {
        const kicks = scene === 4 ? [0, 2.5] : scene >= 6 ? [0, 1.5, 2, 3.25] : [0, 2];
        for (const offset of kicks) add(attack, t + offset, 60, scene === 7 ? 0.30 : 0.21, 0.62);
        const hats = scene >= 6 ? [0.5, 1.25, 1.75, 2.5, 3, 3.5] : [0.5, 1.5, 2.5, 3.5];
        for (const offset of hats) add(breath, t + offset, 60, 0.10, 0.32, offset < 2 ? 0.41 : -0.39);
      }
      if (grain && ((scene === 3 && middle) || scene === 7)) {
        add(attack, t + 2.5, 60, scene === 7 ? 0.22 : 0.14, 0.78, -0.3);
        add(breath, t + 3.25, 60, 0.09, 0.48, 0.55);
      }
      if (scene === 7) {
        const weight = contour?.[local] ?? [0.3, 0.45, 0.36, 0.62, 0.7, 0.85, 1, 0.56][local];
        line(local % 2 ? answer : question, t, 0.24, local % 2 ? 0.35 : -0.35);
        add(bass, t + 1.75, chord[0] + 12, 0.10 + 0.17 * weight, 0.94);
        add(pad, t + 2, chord[3] + 12, 0.17, 1.7, 0.53);
      }
      if (scene === 8 && local === 1) {
        add('bell', t, 74, 0.3, 3.45, -0.32);
        line(question, t, 0.21, -0.4);
        line(answer, t, 0.19, 0.45);
      }
      if (scene === 9 && local === 0) line(answer, t, 0.18, 0.38);
      if (scene === 9 && local === 2) add(lead, t, 62, 0.23, 3.75);
    }
    const cueBeat = cue.reveal / beatSeconds;
    if ([1, 3, 4, 5, 6].includes(scene)) {
      add('bell', cueBeat, [0, 74, 0, 69, 72, 76, 77][scene], 0.12, 1.8, 0.24);
    }
    if (scene === 7) {
      add('kick', cueBeat, 60, 0.39, 0.76);
      add('bell', cueBeat, 62, 0.25, 3.2);
    }
  }
  return { scenes, events: events.sort((a, b) => a.time - b.time), beatSeconds,
    duration: bar * 4 * beatSeconds, hours, clock, contour, sketch };
}
