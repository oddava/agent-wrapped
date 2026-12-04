import { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useAnimate } from 'motion/react-mini';

function Tracks({ ready }) {
  const [scope, animate] = useAnimate();
  useLayoutEffect(() => {
    const effects = [...scope.current.children].map(node => {
      const effect = animate(node, { transform: ['translateX(0px)', 'translateX(90px)'], opacity: [1, .6] }, { duration: 1, ease: 'linear' });
      effect.pause();
      return effect;
    });
    ready(effects);
  }, [animate, ready, scope]);
  return <div className="boxes" ref={scope}>{Array.from({ length: 48 }, (_, i) => <i className="box" key={i} />)}</div>;
}

export function tracks(stage) {
  return new Promise(ready => createRoot(stage).render(<Tracks ready={ready} />));
}
