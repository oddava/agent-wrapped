/**
 * Public static showcase. No backend, no local reads: the film over five synthetic fixtures (production/fixtures),
 * with a fixture picker. ?profile=<id> (or ?fixture=<id>) picks one; the film's demo flags (?reduced, ?layout=…,
 * ?slide=…, ?consent=1, ?capture) pass through for the verification tools.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.js';
import { DemoExperience, isDemoProfileId } from './DemoExperience.js';

function flags(): URLSearchParams {
  try {
    return new URLSearchParams(window.location.search);
  } catch {
    return new URLSearchParams();
  }
}

const q = flags();
const wanted = q.get('profile') ?? q.get('fixture');

const el = document.getElementById('root');
if (el) {
  createRoot(el).render(
    <StrictMode>
      <DemoExperience initialProfile={isDemoProfileId(wanted) ? wanted : undefined} flags={q} />
    </StrictMode>,
  );
}
