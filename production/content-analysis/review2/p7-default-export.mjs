// Re-review probe 7: what the DEFAULT content export (no phrase review) says about the person. Synthetic only.
// Usage: node production/content-analysis/review2/p7-default-export.mjs
import { EMOJI_NAMES } from '../review/build/src/report/content/emoji-names.js';
import { ContentAnalyzer } from '../review/build/src/analytics/content/analyzer.js';
import { getDemoReport } from '../review/build/src/analytics/demo-fixtures.js';
import { serializeExport } from '../review/build/src/cli/terminal.js';
import { buildShareCardData, defaultShareOptions } from '../review/build/src/report/share.js';

const keys = Object.keys(EMOJI_NAMES);
const skin = keys.filter(k => /\p{Emoji_Modifier}/u.test(k));
const flags = keys.filter(k => /\p{Regional_Indicator}{2}/u.test(k) || /\u{E007F}/u.test(k));
console.log(`glyph map: ${keys.length} entries; skin-tone sequences: ${skin.length} (e.g. ${skin.slice(0, 3).join(' ')}); flags: ${flags.length} (e.g. ${flags.slice(0, 4).join(' ')})`);

const a = new ContentAnalyzer({ timezone: 'UTC' });
for (let s = 0; s < 8; s++) {
  const ts = Date.UTC(2026, 3, 1 + s, 9);
  a.add({ ts, session: 's' + s, role: 'user', text: 'thanks 👍🏿 looks good 🇮🇱 shalom' });
  a.add({ ts: ts + 1, session: 's' + s, role: 'user', text: 'спасибо, проверь ещё раз пожалуйста' });
  a.add({ ts: ts + 2, session: 's' + s, role: 'agent', text: 'Done. The tests pass now.' });
}
const content = a.finish();
const report = getDemoReport('night-owl');
report.content = { ...content };
delete report.content.private;
report.receipt.content = content.receipt;
const exported = JSON.parse(serializeExport(report)).content;
console.log('default export emoji.user:', JSON.stringify(exported.emoji.user));
console.log('default export style.scripts:', JSON.stringify(exported.style.scripts));
console.log('default export thanksByLanguage:', JSON.stringify(exported.combos.thanksByLanguage));
const share = JSON.stringify(buildShareCardData(report, defaultShareOptions(report)));
console.log('share card (default options) mentions emoji or scripts:', /👍|🇮🇱|Cyrillic|scripts/.test(share));
