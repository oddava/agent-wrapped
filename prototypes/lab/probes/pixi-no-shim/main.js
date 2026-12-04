import { Application, Graphics } from 'pixi.js';
import { probe } from '../probe.js';
probe('pixi-no-shim', async () => {
  const app = new Application();
  await app.init({ width: 300, height: 200, preference: 'webgl', autoStart: false, background: '#000000', preserveDrawingBuffer: true });
  document.body.append(app.canvas);
  app.stage.addChild(new Graphics().rect(10, 10, 100, 100).fill(0xff4a1c));
  app.render();
  const gl = app.renderer.gl; const px = new Uint8Array(4); gl.readPixels(50, 140, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return { note: `rendered without pixi.js/unsafe-eval; pixel ${[...px]}` };
});
