import type { ReactNode } from 'react';
import type { DemoProfileId } from '../../report/types.js';
import { DEMO_SHORT, type DemoSwitcher } from '../types.js';

type IconName = 'play' | 'pause' | 'sound-on' | 'sound-off' | 'left' | 'right' | 'close' | 'lock';

export function Icon(props: { name: IconName }) {
  const p = {
    play: <path d="M8 5.5v13l11-6.5z" className="icon-fill" />,
    pause: (
      <>
        <rect x="6.5" y="5.5" width="4" height="13" rx="1" className="icon-fill" />
        <rect x="13.5" y="5.5" width="4" height="13" rx="1" className="icon-fill" />
      </>
    ),
    'sound-on': (
      <>
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" className="icon-fill" />
        <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" className="icon-stroke" />
      </>
    ),
    'sound-off': (
      <>
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" className="icon-fill" />
        <path d="M16 9.5l5 5M21 9.5l-5 5" className="icon-stroke" />
      </>
    ),
    left: <path d="M14.5 5.5L8 12l6.5 6.5" className="icon-stroke" />,
    right: <path d="M9.5 5.5L16 12l-6.5 6.5" className="icon-stroke" />,
    close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" className="icon-stroke" />,
    lock: (
      <>
        <rect x="5.5" y="10.5" width="13" height="9" rx="2" className="icon-fill" />
        <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" className="icon-stroke" />
      </>
    ),
  }[props.name];
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {p}
    </svg>
  );
}

export function Brand() {
  return (
    <span className="brand">
      <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" className="brand__bg" />
        <path d="M22 10.5a8 8 0 1 0 0 11" className="brand__c" />
        <circle cx="23" cy="16" r="2.6" className="brand__dot" />
      </svg>
      coauthored
    </span>
  );
}

/** Full-screen notice in the check-in world: connecting, errors, goodbyes. */
export function Notice(props: { title: string; detail?: string; busy?: boolean; onDemo?: (() => void) | undefined; children?: ReactNode }) {
  return (
    <div className="world world--checkin notice" data-world="checkin">
      <Grain />
      <header className="checkin__top">
        <Brand />
      </header>
      <main className="notice__body">
        <h1 className="title title--xl rise">{props.title}</h1>
        {props.detail ? <p className="line rise rise--2">{props.detail}</p> : null}
        {props.busy ? <span className="loader rise rise--3" aria-label="Working" role="status" /> : null}
        {props.children}
        {props.onDemo ? (
          <button type="button" className="cta rise rise--3" onClick={props.onDemo}>
            Preview the demo <span aria-hidden="true">→</span>
          </button>
        ) : null}
      </main>
    </div>
  );
}

export function DemoSwitch(props: { demo: DemoSwitcher }) {
  return (
    <nav className="demo-switch" aria-label="Demo profiles">
      <span className="demo-switch__tag">Demo</span>
      {props.demo.profiles.map((p) => (
        <button
          key={p.id}
          type="button"
          className="demo-switch__btn"
          aria-pressed={props.demo.current === p.id}
          title={p.label}
          onClick={() => props.demo.onSelect(p.id as DemoProfileId)}
        >
          {DEMO_SHORT[p.id as DemoProfileId] ?? p.label}
        </button>
      ))}
    </nav>
  );
}

/** Film grain for the check-in screens (an SVG filter; no inline styles). */
export function Grain() {
  return (
    <svg className="grain" aria-hidden="true" focusable="false">
      <filter id="grain-f">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#grain-f)" />
    </svg>
  );
}
