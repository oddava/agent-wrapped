import { animate } from 'motion';

export function tracks(nodes) {
  const effect = animate(nodes, { transform: ['translateX(0px)', 'translateX(90px)'], opacity: [1, .6] }, { duration: 1, ease: 'linear' });
  effect.pause();
  return [effect];
}
