// Re-review probe 3: the neighbour-word veto. The path appears in ONE message; the codename is then typed as an
// ordinary word in 12 other prompts. Is the codename vetoed? Also tests the documented "redaction marker" neighbour
// claim, the bound, and whether agent text can switch phrases off.
// Synthetic only. Usage: node production/content-analysis/review2/p3-neighbours.mjs
import { ContentAnalyzer } from '../review/build/src/analytics/content/analyzer.js';
import { validateContentChapter } from '../review/build/src/report/content/validate.js';

const day = d => Date.UTC(2026, 2, 1 + d, 12);
function terms(a) {
  const p = validateContentChapter(a.finish()).private ?? { phrases: [], words: [], openers: [] };
  return [...new Set([...p.phrases, ...p.words, ...p.openers].map(t => t.term))];
}
function plantCodename(a, codename) {
  for (let s = 0; s < 12; s++) {
    a.add({ ts: day(s % 6) + s, session: 'c' + s, role: 'user', text: `can you check the ${codename} deploy again` });
    a.add({ ts: day(s % 6) + s + 1, session: 'c' + s, role: 'agent', text: 'Done. I updated the module and the checks pass now. '.repeat(12) });
  }
}

console.log('--- path once, codename typed elsewhere (12 prompts) ---');
for (const [name, pathMessage, codename] of [
  ['control: own segment /srv/zephyr/main', 'open /srv/zephyr/main please', 'zephyr'],
  ['hyphen middle /srv/acme-zephyr-portal/', 'open /srv/acme-zephyr-portal/main please', 'zephyr'],
  ['underscore middle /srv/acme_zephyr_portal/', 'open /srv/acme_zephyr_portal/main please', 'zephyr'],
  ['dot middle /srv/acme.zephyr.portal/', 'open /srv/acme.zephyr.portal/main please', 'zephyr'],
  ['spaced middle /srv/Acme Zephyr Portal/', 'open /srv/Acme Zephyr Portal/main please', 'zephyr'],
  ['spaced middle C:\\Clients\\Quokka Freight Ltd\\', 'open C:\\Clients\\Quokka Freight Ltd\\plan.md please', 'freight'],
  ['relative ..\\acme-zephyr-api\\', 'open ..\\acme-zephyr-api\\src please', 'zephyr'],
  ['initial stops redaction C:\\Users\\John Q. Public\\Quokka Freight Ltd\\', 'open C:\\Users\\John Q. Public\\Quokka Freight Ltd\\plan please', 'freight'],
  ['git remote style org/acme-zephyr-api', 'clone github.com/acme/acme-zephyr-api please', 'zephyr'],
  ['path only in agent reply (agent text)', null, 'zephyr'],
]) {
  const a = new ContentAnalyzer({ timezone: 'UTC' });
  if (pathMessage) a.add({ ts: day(0), session: 'p', role: 'user', text: pathMessage });
  else a.add({ ts: day(0), session: 'p', role: 'agent', text: 'I opened /srv/acme-zephyr-portal/main and /srv/zephyr/main for you.' });
  plantCodename(a, codename);
  const t = terms(a);
  const hit = t.filter(x => x.split(' ').includes(codename));
  console.log(`${name.padEnd(64)} ${hit.length ? 'NOT VETOED: ' + hit.join(' | ') : 'vetoed'}`);
}

console.log('\n--- "word that touched a redaction marker" (PRIVACY.md claim) ---');
for (const [name, markMessage] of [
  ['shipped test shape: "mail jane.doe@example.com cobalt now"', 'mail jane.doe@example.com cobalt now'],
  ['email with comma: "mail jane.doe@example.com, cobalt now"', 'mail jane.doe@example.com, cobalt now'],
  ['email then words: "ping jane.doe@example.com about cobalt"', 'ping jane.doe@example.com about cobalt'],
  ['secret before word: "token sk-ant-api03-…AAAA cobalt"', 'use sk-ant-api03-abcdefghijklmnopqrstuvwxyz cobalt now'],
  ['url before word: "see https://example.com/x cobalt"', 'see https://example.com/x cobalt now'],
  ['no marker control: "mail jane cobalt now"', 'mail jane cobalt now'],
]) {
  const a = new ContentAnalyzer({ timezone: 'UTC' });
  for (let i = 0; i < 12; i++) a.add({ ts: day(i % 6) + i, session: 'm' + i, role: 'user', text: 'please check the cobalt boundary again' });
  a.add({ ts: day(0) + 99, session: 'mark', role: 'user', text: markMessage });
  for (let i = 0; i < 12; i++) a.add({ ts: day(i % 6) + 50 + i, session: 'm' + i, role: 'agent', text: 'Done. I updated the module and the checks pass now. '.repeat(12) });
  const t = terms(a);
  console.log(`${name.padEnd(64)} ${t.some(x => x.split(' ').includes('cobalt')) ? 'NOT vetoed' : 'vetoed'}`);
}

console.log('\n--- bound: agent text alone can switch every phrase candidate off ---');
{
  const a = new ContentAnalyzer({ timezone: 'UTC' });
  plantCodename(a, 'harbour');
  const before = terms(a).length;
  const b = new ContentAnalyzer({ timezone: 'UTC' });
  plantCodename(b, 'harbour');
  // One synthetic agent "file listing" reply with 33,000 distinct path-adjacent words, split into 256 KiB-safe replies.
  const word = i => 'w' + i.toString(26).replace(/[0-9]/g, d => 'abcdefghij'[d]).replace(/[a-p]/g, c => String.fromCharCode(c.charCodeAt(0) + 10));
  let lines = [];
  for (let i = 0; i < 33_000; i++) {
    lines.push(`see /src/${word(i)}`);
    if (lines.length === 2000) { b.add({ ts: day(1) + i, session: 'agentlist', role: 'agent', text: lines.join('\n') }); lines = []; }
  }
  if (lines.length) b.add({ ts: day(1) + 40_000, session: 'agentlist', role: 'agent', text: lines.join('\n') });
  const after = terms(b).length;
  console.log(`user candidates without the listing: ${before}; with an agent reply listing 33,000 path words: ${after}`);
}

console.log('\n--- per-message skip: one long agent reply switches every phrase candidate off ---');
{
  const a = new ContentAnalyzer({ timezone: 'UTC' });
  plantCodename(a, 'harbour');
  const before = terms(a).length;
  const b = new ContentAnalyzer({ timezone: 'UTC' });
  plantCodename(b, 'harbour');
  // 600 short prose lines (each under the 8 KiB line cap) = 4,800 words, about 32 KB: an ordinary long design reply.
  b.add({ ts: day(2), session: 'long', role: 'agent', text: Array(600).fill('This is ordinary explanatory prose about the design.').join('\n') });
  const ch = b.finish();
  console.log(`user candidates before: ${before}; after one 4,800-word agent reply: ${terms(b).length};`,
    `timeBudgetMessagesSkipped=${ch.receipt.timeBudgetMessagesSkipped ?? 0}`);
  for (const lines of [500, 250, 100]) {
    const c = new ContentAnalyzer({ timezone: 'UTC' });
    plantCodename(c, 'harbour');
    const t0 = performance.now();
    c.add({ ts: day(2), session: 'long', role: 'agent', text: Array(lines).fill('This is ordinary explanatory prose about the design.').join('\n') });
    const ms = performance.now() - t0;
    const r = c.finish().receipt;
    console.log(`control, ${lines * 8}-word agent reply: ${terms(c).length} candidates; timeBudgetMessagesSkipped=${r.timeBudgetMessagesSkipped ?? 0}; add() took ${ms.toFixed(0)} ms (same process, loaded host)`);
  }
}
