import * as Tone from 'tone';
import { probe, sleep } from '../probe.js';
probe('tone', async () => {
  await Tone.start();
  const synth = new Tone.MembraneSynth().toDestination();
  let fired = 0;
  const tr = Tone.getTransport(); tr.bpm.value = 120;
  tr.scheduleRepeat(time => { synth.triggerAttackRelease('C2', '8n', time); fired++; }, '4n');
  tr.start(); await sleep(1300); tr.stop();
  return { note: `transport fired ${fired} kicks, ctx ${Tone.getContext().state}` };
});
