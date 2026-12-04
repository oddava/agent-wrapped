import { useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';

function Tracks({ ready }) {
  const scope = useRef(null);
  useLayoutEffect(() => {
    const effects = [...scope.current.children].map(node => {
      const effect = node.animate({ transform: ['translateX(0px)', 'translateX(90px)'], opacity: [1, .6] }, { duration: 1000, fill: 'both' });
      effect.pause();
      return { set time(t) { effect.currentTime = t * 1000; } };
    });
    ready(effects);
  }, [ready]);
  return <div className="boxes" ref={scope}>{Array.from({ length: 48 }, (_, i) => <i className="box" key={i} />)}</div>;
}

export function tracks(stage) {
  return new Promise(ready => createRoot(stage).render(<Tracks ready={ready} />));
}
