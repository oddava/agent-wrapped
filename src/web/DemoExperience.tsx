import { useEffect, useMemo, useState } from 'react';
import type { DemoProfileId, WrappedReport } from '../report/types.js';
import { DemoSwitch, Notice } from './components/ui.js';
import { Film } from './Film.js';
import { DEMO_PROFILE_MENU } from './types.js';

/**
 * The public demo: the film over the five synthetic fixtures in production/fixtures, with a fixture picker. No backend,
 * no local reads. Each fixture is its own lazily loaded chunk, so a visitor downloads only the one they watch.
 */
const FIXTURES = import.meta.glob<WrappedReport>('../../production/fixtures/*.json', { import: 'default' });
const loaderFor = (id: DemoProfileId) => FIXTURES[`../../production/fixtures/${id}.json`];

const PROFILE_IDS = new Set<string>(DEMO_PROFILE_MENU.map((p) => p.id));

export function isDemoProfileId(v: string | null | undefined): v is DemoProfileId {
  return typeof v === 'string' && PROFILE_IDS.has(v) && !!loaderFor(v as DemoProfileId);
}

export function DemoExperience(props: {
  initialProfile?: DemoProfileId | undefined;
  /** demo builds: the film's flags from the address bar (?capture exposes the verification tools' hooks) */
  flags?: URLSearchParams | undefined;
  /** opened from the local app (CLI --demo or "preview the demo") rather than the public page */
  fromLocal?: boolean;
}) {
  const [profile, setProfile] = useState<DemoProfileId>(props.initialProfile ?? 'night-owl');
  const [report, setReport] = useState<{ id: DemoProfileId; r: WrappedReport } | { id: DemoProfileId; error: true } | null>(null);
  const [playing, setPlaying] = useState(false);
  const capture = !!props.flags?.has('capture');
  const hooks = !!props.flags?.has('hooks');

  useEffect(() => {
    let live = true;
    const load = loaderFor(profile);
    if (!load) return;
    load().then(
      (r) => live && setReport({ id: profile, r }),
      () => live && setReport({ id: profile, error: true }),
    );
    return () => {
      live = false;
    };
  }, [profile]);

  const demo = useMemo(
    () => ({
      profiles: DEMO_PROFILE_MENU,
      current: profile,
      onSelect: (id: DemoProfileId) => {
        if (id === profile) return;
        setPlaying(false);
        setProfile(id);
        try {
          const u = new URL(window.location.href);
          u.searchParams.set('profile', id);
          u.searchParams.delete('fixture');
          window.history.replaceState(null, '', u.pathname + u.search);
        } catch {
          /* address bar sync is a nicety */
        }
      },
    }),
    [profile],
  );

  if (!report || report.id !== profile) return <Notice title="Loading the demo…" detail="Five fictional developers. Zero real data." busy />;
  if ('error' in report) return <Notice title="That demo profile didn’t load." detail="Nothing real was read. Pick another profile or reload the page." />;

  return (
    <>
      <Film
        key={profile}
        report={report.r}
        mode="demo"
        {...(props.flags ? { flags: props.flags } : {})}
        capture={capture}
        hooks={hooks}
        onStateChange={(s) => setPlaying(s.started && !s.last)}
      />
      {/* the picker sits on the start screen and the share card, never over a playing slide */}
      {!capture && !hooks && !playing ? <DemoSwitch demo={demo} /> : null}
    </>
  );
}
