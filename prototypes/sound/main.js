import { compose, sketches } from './score.js';
import { Transport } from './transport.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const sketch = params.get('sketch') === 'relay' ? 'relay' : 'grain';
const profiles = ['night-owl', 'polyglot', 'starter', 'specialist', 'partial'];
const requested = params.get('profile');
const profile = profiles.includes(requested) ? requested : sketches[sketch].defaultProfile;

for (const id of profiles) $('profile').add(new Option(id, id, false, id === profile));
for (const id of Object.keys(sketches)) {
  if (requested && profiles.includes(requested)) $(id).href = '?sketch=' + id + '&profile=' + requested;
}
$(sketch).setAttribute('aria-current', 'page');
$('profile').addEventListener('change', ({ target }) => {
  location.search = new URLSearchParams({ sketch, profile: target.value });
});

function timecode(seconds) {
  seconds = Math.floor(seconds);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

try {
  const response = await fetch('/production/fixtures/' + profile + '.json');
  if (!response.ok) throw new Error('Fixture unavailable');
  const report = await response.json();
  const score = compose(sketch, report);
  const transport = new Transport(score);
  const details = [
    'Your year in sessions with coding agents.',
    report.capturedWindow.activeDays ? report.capturedWindow.activeDays + ' active days' : 'Year overview',
    score.hours ? (score.clock === 'human' ? 'Human prompt rhythm' : 'Agent activity rhythm') : 'Daily rhythm unavailable',
    report.craft.eligible ? 'Your working patterns' : 'Craft detail unavailable',
    report.delegation.eligible ? 'Work assigned to subagents' : 'Delegation detail unavailable',
    report.evolution.eligible ? 'How your tool use changed' : 'Evolution detail unavailable',
    report.scale.eligible ? 'The scale of your activity' : 'Scale detail unavailable',
    report.mainEvent.eligible ? 'Session activity over time' : 'Session detail unavailable',
    report.archetype.archetypeName,
    'Your year, coauthored.',
  ];
  let started = false;
  let unavailable = false;
  let last = {};
  $('progress').max = score.duration;

  function draw() {
    const view = transport.view();
    const cue = score.scenes[view.scene];
    if (last.scene !== view.scene) $('scene').textContent = cue.title;
    if (last.scene !== view.scene || last.revealed !== view.revealed) {
      $('detail').textContent = view.revealed ? details[view.scene] : '';
    }
    const hour = view.scene === 2 && score.hours ? Math.floor((view.position - cue.reveal) / (score.beatSeconds / 2)) : -1;
    const mapping = hour >= 0 && hour < 24 ? 'Rhythm phrase · ' + String(hour).padStart(2, '0') + ':00'
      : view.scene === 7 && score.contour ? 'Bass accent follows the session contour' : '';
    if ($('mapping').textContent !== mapping) $('mapping').textContent = mapping;
    $('progress').value = view.position;
    $('time').value = timecode(view.position) + ' / ' + timecode(score.duration);
    $('start').hidden = $('silent').hidden = started;
    $('start').disabled = $('silent').disabled = transport.busy;
    $('previous').disabled = view.scene <= 0;
    $('next').disabled = view.scene === score.scenes.length - 1;
    $('pause').disabled = transport.busy;
    $('mute').disabled = transport.busy || !started;
    $('pause').textContent = transport.playing ? 'Pause' : view.position >= score.duration ? 'Replay' : 'Resume';
    $('mute').setAttribute('aria-pressed', String(transport.muted));
    const status = sketches[sketch].name + ' · ' + sketches[sketch].bpm + ' BPM · ' + profile +
      (unavailable ? ' · audio unavailable' : transport.muted ? ' · silent' : '');
    if ($('status').textContent !== status) $('status').textContent = status;
    last = view;
    requestAnimationFrame(draw);
  }

  async function start(withSound) {
    if (transport.busy || started) return;
    started = true;
    if (withSound) unavailable = !(await transport.enable());
    transport.start();
  }
  async function mute() {
    if (!started || transport.busy) return;
    if (transport.muted && (!transport.context || transport.context.state !== 'running')) {
      unavailable = !(await transport.enable());
    } else {
      transport.setMute(!transport.muted);
    }
  }
  async function pause() {
    if (transport.busy) return;
    if (!started) return start(false);
    if (transport.playing) return transport.pause();
    if (transport.context && transport.context.state !== 'running') {
      const wasMuted = transport.muted;
      unavailable = !(await transport.enable());
      if (unavailable) transport.useSilentClock();
      else transport.setMute(wasMuted);
    }
    transport.start();
  }
  function move(offset) {
    transport.seek(transport.view().scene + offset);
  }

  $('start').addEventListener('click', () => void start(true));
  $('silent').addEventListener('click', () => void start(false));
  $('pause').addEventListener('click', () => void pause());
  $('mute').addEventListener('click', () => void mute());
  $('previous').addEventListener('click', () => move(-1));
  $('next').addEventListener('click', () => move(1));
  $('volume').addEventListener('input', ({ target }) => transport.setLevel(Number(target.value)));
  document.addEventListener('visibilitychange', () => { if (document.hidden && transport.playing) transport.pause(); });
  document.addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)) return;
    const key = event.key.toLowerCase();
    if (key === 'arrowright' || key === 'arrowleft') {
      event.preventDefault();
      move(key === 'arrowright' ? 1 : -1);
    }
    if (key === 'p') void pause();
    if (key === 'm') void mute();
  });
  draw();
} catch {
  $('status').textContent = 'This fixture could not be loaded. Select another fixture to try again.';
}
