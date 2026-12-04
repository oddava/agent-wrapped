import type { WrappedReport } from '../report/types.js';
import { estimate } from './dataset.js';

export const WORDS_PER_TOKEN = 0.75;
const WORDS_PER_TOKEN_SWANN = 196966 / 258878;
const COUNTED = 'tiktoken 0.14.0 o200k_base, measured 2026-12-03';

export const WRITTEN_ANCHORS = [
  { title: 'The Great Gatsby', words: 50005, tokens: 64919, source: 'https://www.gutenberg.org/ebooks/64317',
    edition: 'Project Gutenberg 64317 plain text', sha256: '4a1d4acb31593be9582b392572b08f7aa9f5ee0587ad50b2a0adbcc3712a951a' },
  { title: 'RFC 9110', words: 72749, tokens: 117311, source: 'https://www.rfc-editor.org/rfc/rfc9110.txt',
    edition: 'IETF HTTP Semantics, full plain text', sha256: '21c1cdce6ab0e5509b04d84a28000836c7a087cf786efe6f04877ebfff47232a' },
  { title: 'Moby-Dick', words: 219456, tokens: 305432, source: 'https://www.gutenberg.org/ebooks/2701',
    edition: 'Project Gutenberg 2701 plain text, including front and back matter', sha256: 'f12eb530502755ef2b8f535e2ecef3e95802eab584e60ac7992ccf856256fdbe' },
  { title: 'The Lord of the Rings', words: 480000, tokens: Math.round(480000 * 305432 / 219456), source: 'https://www.tolkienestate.com/writing/the-lord-of-the-rings/',
    edition: 'Three-volume English text, approximate word count scaled by the measured Moby-Dick ratio' },
  { title: 'War and Peace', words: 573435, tokens: 765705, source: 'https://www.gutenberg.org/ebooks/2600',
    edition: 'Project Gutenberg 2600, Maude English translation', sha256: 'e4bcf9042609b62c7de72a6f1b311f54c412943a9d641b7efcf79a464b5f31c8' },
  { title: 'Complete Works of Shakespeare', words: 992904, tokens: 1436260, source: 'https://www.gutenberg.org/ebooks/100',
    edition: 'Project Gutenberg 100 plain text, including stage directions and speaker labels', sha256: 'a023115c2d4e2ee12221bdd780fdf2ac5a864fe225948656f51f8be462c7fffb' },
  { title: 'In Search of Lost Time', words: 1250000, tokens: Math.round(1250000 / WORDS_PER_TOKEN_SWANN), source: 'https://www.gutenberg.org/ebooks/7178',
    edition: 'Estimated for the English cycle using the measured ratio of Swann’s Way, Scott Moncrieff translation',
    calibrationSha256: '19bc9b413004d3a32429f1feb5fc32d1ef3255415cea6d6d28a0b18fbddd5f62' },
] as const;

export function pickWrittenAnchor(writtenTokens: number): WrappedReport['scale']['writtenAnchor'] {
  if (!Number.isFinite(writtenTokens) || writtenTokens <= 0) return null;
  const candidates = WRITTEN_ANCHORS.map((anchor) => {
    const multiple = writtenTokens / anchor.tokens;
    return { anchor, multiple, distance: Math.abs(Math.round(multiple) - multiple) };
  }).filter(({ multiple }) => multiple >= 1.5 && multiple <= 60);
  candidates.sort((a, b) => a.distance - b.distance || a.multiple - b.multiple);
  const chosen = candidates[0];
  if (!chosen) return null;
  const { anchor, multiple } = chosen;
  return {
    anchorTitle: anchor.title, multiple,
    metaphorCopy: `Your agents’ written output would fill ≈ ${estimate(multiple)} copies of ${anchor.title}.`,
    methodNote: `Written output tokens divided by ≈ ${anchor.tokens.toLocaleString('en-US')} reference tokens. ${anchor.edition}, ${anchor.words.toLocaleString('en-US')} word units. ${COUNTED}. Tokenizer and edition affect the comparison.${'sha256' in anchor ? '' : ' Approximate word count and tokenizer ratio, with a ±15% editorial uncertainty band.'}`,
  };
}
