// Narrative voice: a weaver's notebook. Calm, exact, second person, dry when it is earned.
// Every number comes from the report; absent data hides its line instead of saying 0.
import { fmt, compact, shortDate, monthName, word } from './util.js';

const CHRONO = {
  Nocturnal: 'Most of the colour sits at the edges of the cloth, either side of midnight.',
  Twilight: 'The colour gathers in a single band, early evening.',
  Daylight: 'The colour sits in the middle of the cloth, in working hours.',
  Dawn: 'The colour sits early, before most people are up.',
  'Round-the-Clock': 'No hour stays entirely pale.',
};

export function captions(r, cl) {
  const days = r.helicorder.days.length;
  const active = r.capturedWindow.activeDays;
  const sn = r.rhythm.solarNoon;
  const prompts = r.totals.humanPrompts;
  const tools = cl.sections.headTools;
  const st = r.rhythm.streaks;
  const orch = r.delegation.orchestra;
  const me = r.mainEvent;
  const fams = cl.fams.slice().sort((a, b) => b.totalRequests - a.totalRequests);
  const dye = (f) => cl.dyes[f];
  const sources = r.receipt.sources || [];
  const files = sources.reduce((a, s) => a + s.filesSeen, 0);
  const hs = r.capturedWindow.perHarness || [];
  const tok = r.totals.tokens;

  const C = {};
  C.discover = [{
    kicker: 'On this machine',
    line: hs.length === 1 ? `One spool of logs, found where ${hs[0].displayName} keeps them.` : `${word(hs.length)} spools of logs, found where your agents keep them.`,
    sub: 'Only metadata is read: when things happened, how many, which kinds of tool. Prompts and code stay where they are.',
    consent: true,
  }];
  C.scan = [{
    kicker: 'Reading',
    line: 'Punching the cards.',
    sub: `${fmt(files)} ${files === 1 ? 'file' : 'files'} read, one card per day. Nothing leaves this machine.`,
    counter: true,
  }];
  C.open = [{
    kicker: `Coauthored · ${r.year}`,
    line: 'Forty-eight threads, one for every half hour of the day.',
    sub: 'Your year is about to be woven from when you worked. Never from what you wrote.',
  }];
  C.dye = sn.eligible && sn.peakTimeFormatted
    ? [{
      kicker: 'The warp is your clock',
      line: `The dye took deepest at ${sn.peakTimeFormatted}.`,
      sub: `Each thread is dipped in iron-gall ink as often as you prompted in its hour: ${fmt(prompts)} prompts sampled. ${CHRONO[sn.chronotype] || ''}`,
    }]
    : [{
      kicker: 'The warp is your clock',
      line: 'The dye barely took.',
      sub: `${word(prompts)} prompts are too few to call a daily rhythm, so the warp stays pale. For now.`,
    }];
  C.head = tools.length
    ? [{
      kicker: 'The heading',
      line: 'First, a striped heading: what your agents reached for.',
      sub: tools.map((t) => `${t.label} ${Math.round(t.share * 100)}`).join(' · ') + ` (per cent of ${fmt(r.totals.toolCalls)} tool calls)`,
      swatches: tools.map((t) => ({ family: t.family, label: t.label })),
    }]
    : [{
      kicker: 'The heading',
      line: 'The heading stays plain.',
      sub: 'These logs do not name their tools, so there is nothing to stripe. Absence is woven as absence.',
    }];
  const weave1 = cl.kind === 'sampler'
    ? {
      kicker: 'The year',
      line: `${word(days)} days on the loom, ${word(active).toLowerCase()} with you in them.`,
      sub: 'Too short for a bolt, so each day gets a broad band. This is a sampler: the square a weaver makes before committing to the length.',
    }
    : {
      kicker: 'The year',
      line: `One pick per day. ${fmt(days)} days on the loom, ${fmt(active)} with you in them.`,
      sub: 'Where you were working, the coloured weft floats over the warp. Where you were not, the plain ground shows through.',
    };
  const weave2Parts = [];
  if (st.longestStreakDays > 1) weave2Parts.push(`Longest unbroken run: ${word(st.longestStreakDays).toLowerCase()} days, marked red on the right edge.`);
  if (st.longestExhaleDays) weave2Parts.push(`Longest pause: ${word(st.longestExhaleDays).toLowerCase()}.`);
  const many = orch.eligible && orch.maxConcurrent > 1;
  const weave2 = many
    ? {
      kicker: 'The year',
      line: `Up to ${word(orch.maxConcurrent).toLowerCase()} shuttles in the shed at once.`,
      sub: `That is your peak of parallel agents: ${fmt(orch.totalSpawns)} subagent launches in all. ` + weave2Parts.join(' '),
    }
    : weave2Parts.length
      ? { kicker: 'The year', line: weave2Parts[0].split(',')[0] + '.', sub: [st.longestStreakDays > 1 ? 'Marked red on the right edge.' : '', ...weave2Parts.slice(st.longestStreakDays > 1 ? 1 : 0), 'One shuttle at a time: mostly one thread of work.'].filter(Boolean).join(' ') }
      : null;
  C.weave = weave2 ? [weave1, weave2] : [weave1];

  // dye lots
  const mig = r.evolution.modelRiver.migration;
  const late = cl.lotMarks.filter((m) => m.kind === 'arrive').map((m) => dye(m.family)).filter(Boolean);
  let lots;
  if (mig && mig.detected && mig.fromFamily && mig.toFamily && dye(mig.fromFamily) && dye(mig.toFamily)) {
    lots = {
      line: `The week of ${shortDate(mig.weekStart)}, the yarn changed: ${dye(mig.fromFamily).displayName} to ${dye(mig.toFamily).displayName}.`,
      sub: `${dye(mig.toFamily).name[0].toUpperCase() + dye(mig.toFamily).name.slice(1)} held more than half the weft for four straight weeks after.`,
    };
  } else if (late.length) {
    const d = late[late.length - 1];
    lots = {
      line: `${d.name[0].toUpperCase() + d.name.slice(1)} entered the weft in ${monthName(d.firstSeen)}: ${d.displayName}.`,
      sub: `${fmt(d.total)} requests by year end. Each week's picks are dyed in proportion to that week's models.`,
    };
  } else if (fams.length === 1) {
    lots = {
      line: `One yarn all the way through: ${fams[0].displayName}.`,
      sub: `${dye(fams[0].family).name[0].toUpperCase() + dye(fams[0].family).name.slice(1)}, no change of dye lot.`,
    };
  } else {
    lots = {
      line: `${word(fams.length)} yarns, no change of lead.`,
      sub: "Each week's picks are dyed in proportion to that week's models.",
    };
  }
  C.lots = [{ kicker: 'Dye lots', ...lots, legend: fams.map((f) => ({ hex: dye(f.family).hex, text: `${f.displayName}, ${dye(f.family).name}` })) }];

  const metric = { heaviest: 'heaviest', longest: 'longest', busiest: 'busiest' }[me.metricType] || 'biggest';
  C.hem = me.eligible
    ? [
      {
        kicker: 'The hem',
        line: `${shortDate(me.dateLabel)}: your ${metric} session, woven into the hem.`,
        sub: `${fmt(me.activeMinutes)} minutes, ${fmt(me.toolCalls)} tool calls${me.compactions ? `, ${word(me.compactions).toLowerCase()} compactions in red` : ''}${me.subagents ? `, ${word(me.subagents).toLowerCase()} subagents in gold` : ''}. One column per minute, mirrored.`,
      },
      { kicker: 'The hem', line: me.punchline, sub: 'The gold knot in the body marks where that session sits in the year.' },
    ]
    : [{ kicker: 'The hem', line: 'A plain hem.', sub: 'No single session stood out enough to weave on its own.' }];

  const anchor = r.scale.writtenAnchor;
  C.cut = [{
    kicker: 'Off the loom',
    line: 'Cut, knotted, and lifted off.',
    sub: tok
      ? `Your agents wrote ${compact(tok.written)} tokens${anchor ? `, about ${fmt(anchor.multiple)} ${anchor.multiple >= 1.5 ? 'copies' : 'copy'} of ${anchor.anchorTitle}` : ''}. This is what the hours looked like.`
      : 'This is what the hours looked like.',
  }];
  const a = r.archetype;
  C.label = [{
    kicker: 'The label',
    line: a.title,
    big: true,
    sub: `${a.tagline} ${a.isProvisional ? 'A provisional label: the full reading needs more days on the loom.' : a.body}`,
  }];
  C.share = [{
    kicker: 'The finished piece',
    line: 'Ready to hang.',
    sub: 'Same record, same cloth: it is seeded from your report, so it weaves identically every time. No dates, paths or costs on it. Press S to save.',
  }];
  C.end = [{
    kicker: r.deadWaxInscription,
    line: 'Woven on this machine. Nothing left it.',
    sub: 'Next year’s warp is already on the loom.',
  }];
  return C;
}
