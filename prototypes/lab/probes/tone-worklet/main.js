import * as Tone from 'tone';
import { probe, sleep } from '../probe.js';
probe('tone-worklet', async () => {
  await Tone.start();
  const crusher = new Tone.BitCrusher(4).toDestination();
  const s = new Tone.Synth().connect(crusher);
  s.triggerAttackRelease('C4', '8n');
  await sleep(800);
  return { note: 'BitCrusher (AudioWorklet) constructed; see violations for blob: worklet module' };
});
