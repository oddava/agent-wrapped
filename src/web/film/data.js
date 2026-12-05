// Coauthored 2026 · stories v1 · facts. Every number on screen comes from the report (here a synthetic fixture).
// Extends the proof's factsFrom (prototypes/round2-proof/data.js, frozen) with what the tap-through story needs:
// the quiz options, the summary slide and the talk line. Arithmetic lines are computed and gated; when a gate fails
// the line (or the whole slide) is simply not shown.
//
// Precision gate (V3-BRIEF "Decisions"): the exact figure ("≈ 994") and the arithmetic jokes appear only when the 5- and
// 15-minute sensitivity bounds round to the same 3-significant-figure value as the main estimate. Otherwise "≈ 990",
// "Just shy of a thousand." and no six-hour arithmetic. ?precision=coarse forces the fallback.

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const fmtInt = (n) => n.toLocaleString('en-US');
const sig3 = (v) => Number(Number(v).toPrecision(3));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const plural = (n, one, many) => `${fmtInt(n)} ${n === 1 ? one : many}`;

// "Nice" round numbers for the quiz: one significant figure.
const mag = (x) => 10 ** Math.floor(Math.log10(Math.max(1e-9, x)));
const niceRound = (x) => Math.max(1, Math.round(x / mag(x)) * mag(x));
const niceCeil = (x) => Math.ceil(x / mag(x)) * mag(x);

export function quizOptions(hours, hoursR) {
  // ≈ 0.2×, ≈ 0.6× (both too low) and ≥ 1.0× (too high); never equal to the shown answer.
  let a = niceRound(hours * 0.2), b = niceRound(hours * 0.6), c = niceCeil(hours);
  if (b <= a) b = a + mag(a);
  if (c <= hours || c === hoursR) c += mag(c);
  const lows = [a, b].filter((v) => v < hours && v !== hoursR);
  if (lows.length < 2) return null; // too small a number to make an honest game of it
  const near = (c - hours) / hours <= 0.1;
  return {
    opts: [
      { v: a, who: 'bash', label: `${fmtInt(a)} h?`, aria: `${fmtInt(a)} hours`, low: true },
      { v: b, who: 'todo', label: `${fmtInt(b)} h?`, aria: `${fmtInt(b)} hours`, low: true },
      { v: c, who: 'fork', label: `${fmtInt(c)} h+?`, aria: `${fmtInt(c)} hours or more`, low: false },
    ],
    highLine: near ? 'Lower. Barely.' : 'Lower.',
  };
}

export function factsFrom(r, { forceCoarse = false } = {}) {
  const year = Number((r.capturedWindow?.startDate || '2026').slice(0, 4));
  const hours = r.delegation?.parallelism?.wallClockHours ?? r.totals.wallClockActiveMinutes / 60;
  const b5 = (r.totals.wallClockSensitivity5m ?? NaN) / 60, b15 = (r.totals.wallClockSensitivity15m ?? NaN) / 60;
  const precise = !forceCoarse && [b5, b15].every((b) => Number.isFinite(b) && sig3(b) === sig3(hours));
  const hoursR = precise || hours < 100 ? Math.round(hours) : Math.round(hours / 10) * 10;
  const days = Math.round(hours / 24);
  const ln = r.rhythm?.longestNight;
  const night = ln?.eligible && !ln.isDayFallback ? { start: ln.startTimeLabel, end: ln.endTimeLabel, hours: ln.activeMinutes / 60, minutes: ln.activeMinutes } : null;
  const gapR = 1000 - hoursR;
  const sixShort = precise && hoursR < 1000 && gapR >= 1 && gapR <= 12 ? `${cap(WORDS[gapR])} short of a thousand.` : null;
  const shy = !precise && hours < 1000 && hours >= 900 ? 'Just shy of a thousand.' : null;
  const oneMoreNight = !!(sixShort && night && hours + night.hours >= 1000);
  const dOf = (iso) => new Date(iso + 'T00:00:00Z');
  const md = (iso) => { const d = dOf(iso); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`; };
  const cw = r.capturedWindow || {};
  const window = cw.startDate && cw.endDate ? (cw.isFullYear ? `${year}, the full year` : `${md(cw.startDate)} – ${md(cw.endDate)}`) : '';
  let nightHeader = null;
  if (night && ln.dateRangeLabel) {
    const [a, b] = ln.dateRangeLabel.split(/\s+[–-]\s+/).map(dOf);
    const day = (d) => `${WD[d.getUTCDay()]} ${d.getUTCDate()}`;
    const mon = MON[(b || a).getUTCMonth()];
    nightHeader = (b && +b !== +a ? `${day(a)} → ${day(b)} ${mon}` : `${day(a)} ${mon}`) + (ln.humanPrompts ? ` · ${ln.humanPrompts} prompts` : '');
  }
  const quiz = quizOptions(hours, hoursR);
  const compactions = r.totals.compactions || 0;
  const v2 = factsV2(r, { hoursStr: fmtInt(hoursR), md, MON });
  return {
    ...v2,
    year, yearStr: String(year), precise,
    compactions, sessions: r.totals.sessions, activeDays: cw.activeDays,
    hours, hoursR, hoursStr: fmtInt(hoursR), days, window, nightHeader, gapR, sixShort, shy, night, oneMoreNight, quiz,
    lines: {
      compact: compactions > 0 ? [`/compact ×${fmtInt(compactions)}`, `Your agents compacted their context ${plural(compactions, 'time', 'times')} this year.`] : null,
      sessions: plural(r.totals.sessions, 'session', 'sessions'),
      daysLabel: cw.activeDays === 1 ? ['day with', 'an agent open.'] : ['days with', 'an agent open.'],
      daysLine: hours >= 48 ? `That’s ≈ ${days} days.` : null,
      gap: sixShort || shy,
      night: night ? 'Your longest night.' : null,
      more: oneMoreNight ? ['One more night like this', 'would have done it.'] : null,
      talk: night ? `We need to talk about ${night.end}.` : 'We need to talk.',
    },
  };
}

export async function loadFacts(url, opts) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('fixture ' + res.status);
  const r = await res.json();
  const D = factsFrom(r, opts);
  D.report = r;
  return D;
}

// ------------------------------------------------------------------------------------------------ v2 facts
import { estimate } from './content.js';
import { CREW } from './crew-copy.js';
const pct = (x) => Math.round(x * 100);
const SHARE_LABEL = { sessions: 'sessions', launches: 'subagents launched', written: 'tokens written', 'cache-share': 'reads from cache', streak: 'longest streak', parallelism: 'parallelism', 'solar-noon': 'my peak prompt time', 'api-equivalent': 'at API list prices' };
// tool family → its character; the verb ("ran commands", …) is the bank's (crew-copy.js)
const FAMILY = { execute: 'bash', modify: 'patch', investigate: 'grep', plan: 'todo', delegate: 'fork', research: 'curl' };
const LEAD = { conductor: 'fork', architect: 'todo', 'pair-programmer': 'patch', archaeologist: 'grep', surgeon: 'patch', 'shell-whisperer': 'bash', 'deep-diver': 'grep', nomad: 'curl', metronome: 'todo', sprinter: 'bash', 'free-radical': 'curl', rookie: 'patch' };
/** hours label: ≥ 100 → nearest 5, ≥ 10 → whole, else one decimal; always ≈ (an estimate) */
export const approxHours = (h) => `≈ ${h >= 100 ? fmtInt(Math.round(h / 5) * 5) : h >= 10 ? Math.round(h) : (Math.round(h * 10) / 10).toFixed(1)}`;
const hm = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `≈ ${h} h${m ? ` ${m} min` : ''}` : `≈ ${m} min`; };

export function factsV2(r, { hoursStr, md }) {
  const out = {};
  // ---- harnesses: every harness in the captured window; prompt share where the share data covers every harness
  const per = r.capturedWindow?.perHarness || [];
  const poly = r.evolution?.harnessPolyglot;
  if (per.length) {
    const shares = new Map((poly?.shares || []).map((s) => [s.displayName, s.share]));
    const promptKind = per.every((h) => shares.has(h.displayName));
    const totalS = per.reduce((a, h) => a + h.sessions, 0) || 1;
    const rows = per.map((h) => ({ name: h.displayName, sessions: h.sessions, days: h.activeDays, share: promptKind ? shares.get(h.displayName) : h.sessions / totalS }))
      .sort((a, b) => b.share - a.share)
      .map((h) => ({ ...h, pctLabel: `${pct(h.share)}%`, kind: promptKind ? 'of prompts' : 'of sessions', stats: `${fmtInt(h.sessions)} ${h.sessions === 1 ? 'session' : 'sessions'} · ${fmtInt(h.days)} ${h.days === 1 ? 'day' : 'days'}` }));
    const sd = poly?.switchDays || 0;
    out.harness = {
      rows, count: rows.length, loyal: rows.length === 1,
      title: rows.length === 1 ? 'Loyal.' : 'Your harnesses.',
      line: rows.length > 1 && sd >= 7 ? `On ${fmtInt(sd)} coding days, you had more than one harness going. Why choose.` : null,
    };
  }
  // ---- the crew: tool families as the cast (an empty spot for research only when tool names were captured)
  const mix = r.craft?.toolMix || [];
  const fams = mix.filter((f) => FAMILY[f.family] && (f.count > 0 || (f.family === 'research' && r.capabilities?.toolNames === 'present')))
    .map((f) => ({ family: f.family, id: FAMILY[f.family], verb: CREW.verb(f.family), share: f.share, count: f.count, pctLabel: f.count > 0 ? `${Math.max(1, pct(f.share))}%` : '0' }))
    .sort((a, b) => b.share - a.share);
  if (fams.filter((f) => f.count > 0).length >= 2) out.crew = { fams, leader: fams[0].id };
  // ---- orchestra
  const o = r.delegation?.orchestra;
  if (o?.eligible && o.totalSpawns >= 2 && o.maxConcurrent >= 2) out.orchestra = { spawns: fmtInt(o.totalSpawns), peak: o.maxConcurrent, line1: `${fmtInt(o.totalSpawns)} subagents.`, line2: `${o.maxConcurrent} at once.` };
  // ---- pilot + leash
  const ps = r.craft?.pilotSplit, ll = r.craft?.leashLength;
  if (ps?.eligible) {
    const a = pct(ps.agentActionsShare), y = 100 - a;
    out.pilot = {
      agent: a, you: y, line1: `Agents took ${a}% of the turns.`, line2: `You took ${y}%.`,
      leash: ll?.eligible ? `Median: ${fmtInt(ll.median)} ${ll.unit === 'tool-calls' ? (ll.median === 1 ? 'tool call' : 'tool calls') : ll.median === 1 ? 'request' : 'requests'} before you stepped back in.` : null,
    };
  }
  // ---- bounce
  const bb = r.craft?.bounceBack;
  if (bb?.eligible && bb.totalErrors >= 10 && bb.recoveryRate != null) {
    out.bounce = {
      errors: bb.totalErrors, line1: `${fmtInt(bb.totalErrors)} tool errors.`, line2: `${pct(bb.recoveryRate)}% shaken off within 3 steps.`, rate: bb.recoveryRate,
      nemesis: bb.nemesisFamily && bb.nemesisErrorRate != null ? (bb.nemesisFamily === 'execute' ? `The terminal put up a fight. ${pct(bb.nemesisErrorRate)}% of commands errored.` : `Toughest tool: ${bb.nemesisFamily}. ${pct(bb.nemesisErrorRate)}% of those calls errored.`) : null,
    };
  }
  // ---- the main event: the biggest session (the privacy joke is the point)
  const me = r.mainEvent;
  if (me?.eligible && me.activeMinutes >= 30 && me.dateLabel) {
    const parts = ['One session.', `${hm(me.activeMinutes)}.`];
    if (me.toolCalls > 0 && r.capabilities?.toolNames === 'present') parts.push(`${fmtInt(me.toolCalls)} tool calls.`);
    out.mainevent = { date: `${md(me.dateLabel)}.`, facts: parts.join(' '), q: 'What were you building?', a: 'We don’t know. We didn’t look.' };
  }
  // ---- the night shift: agent hours ≥ 30 min after the last prompt
  const un = r.delegation?.unattended;
  // the report's own estimate rounding (src/analytics/dataset.ts estimate(), mirrored in content.js): film = report = share
  if (un?.eligible && un.totalHours >= 1) out.nightshift = { hours: `≈ ${estimate(un.totalHours)} hours`, rest: 'of agent work ran 30+ min after your last prompt.', joke: 'Somebody pulled the night shift and it wasn’t you.' };
  // ---- identity: the cycle → near-miss → the reveal
  const ar = r.archetype;
  if (ar) {
    const eligible = (ar.allScores || []).filter((s) => s.eligible && s.id !== ar.id).sort((a, b) => a.score - b.score).map((s) => s.name);
    const pool = eligible.length >= 3 ? eligible : (ar.allScores || []).map((s) => s.name).filter((n) => n !== ar.archetypeName);
    const runner = ar.runnerUp?.name || null;
    const cycle = [...pool.filter((n) => n !== runner).slice(-6), ...(runner ? [runner] : [])];
    const par = r.delegation?.parallelism;
    let evidence = ar.body;
    if (ar.id === 'conductor' && o?.totalSpawns) evidence = `${fmtInt(o.totalSpawns)} subagents` + (par?.eligible ? ` · ≈ ${estimate(par.factor)}× parallelism` : '');
    else if (ar.id === 'nomad' && per.length) evidence = `${per.length} harnesses` + (poly?.switchDays ? ` · ${fmtInt(poly.switchDays)} mixed days` : '');
    else if (ar.id === 'archaeologist') { const inv = mix.find((f) => f.family === 'investigate')?.count, mod = mix.find((f) => f.family === 'modify')?.count; evidence = inv && mod ? `${(inv / mod).toFixed(1)} reads for every edit.` : null; }
    else if (ar.isProvisional) evidence = `${fmtInt(r.totals.sessions)} ${r.totals.sessions === 1 ? 'session' : 'sessions'} so far.`;
    else if (/\d{4}/.test(evidence || '')) evidence = null;
    out.identity = {
      id: ar.id, title: ar.title, name: ar.archetypeName, chrono: ar.chronotype && !ar.isProvisional ? ar.chronotype : null, provisional: !!ar.isProvisional,
      tagline: ar.isProvisional ? 'It’s too early to typecast you.' : ar.tagline, runner, cycle, lead: LEAD[ar.id] || 'patch', evidence,
    };
  }
  // ---- share card: default share policy (src/report/share.ts): non-sensitive default stats; no dates, no times
  // src/web: a stat that rounds to nothing ("≈ 0 hours") is dropped, never shown as 0; "1 session", not "1 sessions"
  const card = (s) => (s.id === 'active-time' ? { id: s.id, label: 'hours with agents', value: `≈ ${hoursStr}` } : { id: s.id, label: s.id === 'sessions' && s.value === '1' ? 'session' : SHARE_LABEL[s.id] || s.label, value: s.epistemic === 'estimated' && !s.value.includes('≈') ? `≈ ${s.value}` : s.value });
  const usable = (r.shareableStats || []).filter((s) => !(s.id === 'active-time' && hoursStr === '0'));
  const stats = usable.filter((s) => s.defaultSelected && !s.sensitiveByDefault).slice(0, 4).map(card);
  // "Customize card": every shareable stat can be picked; the sensitive ones (a clock time, a dollar figure) start unticked
  const pool = usable.map(card);
  out.share = { stats, pool, closing: `That was your ${(r.capturedWindow?.startDate || '2026').slice(0, 4)} with agents. Same time next year.` };
  return out;
}
