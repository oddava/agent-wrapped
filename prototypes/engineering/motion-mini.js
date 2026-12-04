import { animate } from 'motion/mini';

export function tracks(nodes) {
  return nodes.map(node => {
    const effect = animate(node, { transform: ['translateX(0px)', 'translateX(90px)'], opacity: [1, .6] }, { duration: 1, ease: 'linear' });
    effect.pause();
    return effect;
  });
}
