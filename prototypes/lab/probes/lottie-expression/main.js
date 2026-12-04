import lottie from 'lottie-web';
import owl from '../../12-lottie-rig/owl.json';
import { probe } from '../probe.js';
probe('lottie-expression', async () => {
  const data = structuredClone(owl);
  data.layers[0].ks.r = { a: 0, k: 0, x: 'var $bm_rt; $bm_rt = time * 90;' }; // an AE expression
  const box = document.createElement('div'); box.style.width = '300px'; box.style.height = '300px'; document.body.append(box);
  const a = lottie.loadAnimation({ container: box, renderer: 'svg', loop: false, autoplay: false, animationData: data });
  a.goToAndStop(90, true);
  return { note: 'expression data loaded; check violations for eval' };
});
