import { RuntimeLoader } from '@rive-app/canvas';
import wasmUrl from '@rive-app/canvas/rive.wasm?url';
import { probe } from '../probe.js';
probe('rive', async () => {
  RuntimeLoader.setWasmUrl(wasmUrl);
  const rt = await RuntimeLoader.awaitInstance();
  return { note: `runtime loaded: ${!!rt}` };
});
