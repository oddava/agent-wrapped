import * as Tone from 'tone';
import { probe, sleep } from '../probe.js';
probe('tone-timeout', async () => {
  // Tone's Ticker defaults to a Worker clock (blob:) which worker-src 'none' blocks. Use the timeout clock.
  Tone.setContext(new Tone.Context({ clockSource: 'timeout', lookAhead: 0.1 }));
  await Tone.start();
  const synth = new Tone.MembraneSynth().toDestination();
  let fired = 0;
  const tr = Tone.getTransport(); tr.bpm.value = 120;
  tr.scheduleRepeat(time => { synth.triggerAttackRelease('C2', '8n', time); fired++; }, '4n');
  tr.start(); await sleep(1300); tr.stop();
  return { note: `timeout clock: transport fired ${fired} kicks in 1.3 s` };
});
