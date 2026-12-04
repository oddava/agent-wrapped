import lottie from 'lottie-web';
import owl from '../../12-lottie-rig/owl.json';
import { probe } from '../probe.js';
probe('lottie-full', async () => {
  const box = document.createElement('div'); box.style.width = '300px'; box.style.height = '300px'; document.body.append(box);
  const a = lottie.loadAnimation({ container: box, renderer: 'svg', loop: false, autoplay: false, animationData: owl });
  a.goToAndStop(90, true);
  return { note: `full build plays expression-free data: ${box.querySelectorAll('path').length} paths` };
});
