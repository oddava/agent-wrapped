// Secret, PII and identifier scrubber for prose lines.
// Rules are written for this prototype. Their categories follow gitleaks (MIT) and secretlint (MIT) rule families,
// but no rule file is copied. Over-redaction is the safe failure: a redacted word is only a lost joke.
//
// Every match is replaced by MARK, a private-use character the tokenizer treats as a hard boundary,
// so no n-gram can straddle a redaction and no fragment of a match is ever counted.

export const MARK = '';
// NFKC, then delete every format character (\p{Cf}: ZWSP, ZWJ, ZWNJ, WJ, SHY, BOM, bidi controls, tags) and every
// default-ignorable code point (variation selectors, U+034F, the Hangul fillers, U+17B4/5, the Mongolian selectors),
// so none of them can split or glue a secret past a rule. Runs before any redaction or classification. The one
// exception is a complete RGI emoji sequence (❤️, 👨‍💻, 🏴󠁧󠁢󠁳󠁣󠁴󠁿): it is a fixed Unicode list, a pictograph is a token
// boundary anyway, and deleting its ZWJ or VS16 would miscount it. Anywhere else, including next to an emoji, they go.
// U+2800 BRAILLE PATTERN BLANK is not default-ignorable but renders as nothing, so it goes too.
const FORMAT = /[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/u;
const FORMAT_OUTSIDE_EMOJI = /(\p{RGI_Emoji})|[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/gv;
export const normalizeContentText = (text: string) => {
  const nfkc = text.normalize('NFKC');
  return FORMAT.test(nfkc) ? nfkc.replace(FORMAT_OUTSIDE_EMOJI, (_m, emoji?: string) => emoji ?? '') : nfkc;
};

export type RuleClass = 'secret' | 'pii' | 'identifier';
interface Rule { id: string; cls: RuleClass; re: RegExp; check?: (match: string) => boolean }

export function shannon(value: string): number {
  const freq = new Map<string, number>();
  for (const ch of value) freq.set(ch, (freq.get(ch) ?? 0) + 1);
  let bits = 0;
  for (const n of freq.values()) {
    const p = n / value.length;
    bits -= p * Math.log2(p);
  }
  return bits;
}

function luhn(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = digits.charCodeAt(digits.length - 1 - i) - 48;
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

const ipv4 = (m: string) => m.split('.').every(part => Number(part) <= 255);
const mixed = (m: string) => /[A-Za-z]/.test(m) && /\d/.test(m);
const TLD = 'com|net|org|io|dev|app|ai|co|local|internal|corp|lan|cloud|sh|me|xyz|gov|edu|uk|de|fr|ru|cn|jp|in|br|eu|us|ca|au|nl|se|ch|biz|info|tech|site|online';
const FILE_EXT = 'ts|tsx|js|jsx|mjs|cjs|py|rb|go|rs|java|kt|swift|c|h|cc|cpp|hpp|cs|php|vue|svelte|md|mdx|json|jsonl|ya?ml|toml|ini|env|lock|sql|sh|ps1|bat|css|scss|html|xml|csv|txt|log|png|jpe?g|svg|pdf|zip|tar|gz|db|sqlite|vscdb|dockerfile';

// Secret keywords for the `assignment` rule, with `pw`, `pin`, `passcode` and `passphrase` (R4). Recovery codes and
// seed phrases have their own rule, which takes the rest of the sentence.
const SECRET_KEYWORDS = 'api[ _-]?key|apikey|secret|token|passw(?:or)?d|passphrase|pwd|pw|pin|passcode|auth|credential|' +
  'private[ _-]?key|access[ _-]?key';
// "password" in each language the lexicons cover: fr, de, es, it, pt, ru, zh, ja, ko, tr, pl, nl.
const FOREIGN_PASSWORD = 'mot de passe|passwort|kennwort|contraseña|clave|parola d\'ordine|senha|palavra-passe|пароль|' +
  '密码|密碼|口令|パスワード|暗証番号|비밀번호|암호|패스워드|şifre|parola|hasło|wachtwoord';
// Every common quote pair, typographic and CJK included. Each body stops at its own closing quote or a newline. A
// straight or curly single quote may hold an apostrophe ('otter's lantern'), so those close only before a boundary.
const QUOTE_END = `(?=[\\s.,;:!?)\\]]|$)`;
const QUOTED = [
  `"[^"\\r\\n]{1,200}"`, `'[^\\r\\n]{1,200}?'${QUOTE_END}`, `‘[^\\r\\n]{1,200}?’${QUOTE_END}`,
  ...['“”', '«»', '»«', '„“', '„”', '‚‘', '‹›', '「」', '『』'].map(([open, close]) => `${open}[^${close}\\r\\n]{1,200}${close}`),
].join('|');

// Order matters: specific secrets first, then structured PII, then identifiers, then generic entropy.
const RULES: Rule[] = [
  { id: 'rooted-path', cls: 'identifier', re: /(?:file:\/\/|\b[A-Za-z]:[\\/]|\\\\|~[\\/]|\.{1,2}[\\/]|%[A-Za-z_][A-Za-z0-9_]{0,40}%[\\/]|\b(?:OneDrive|SharePoint)\s+-\s+|(?<![\w:/])\/)(?:(?!\.(?=\s|$))[^"'<>\r\n!?。！？])+/gi },
  { id: 'private-key', cls: 'secret', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----|$)/g },
  { id: 'anthropic-key', cls: 'secret', re: /\bsk-ant-[A-Za-z0-9_-]{20,}/g },
  { id: 'openai-key', cls: 'secret', re: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,}/g },
  { id: 'aws-access-key', cls: 'secret', re: /\b(?:AKIA|ASIA|ABIA|ACCA|AGPA|AIDA|AROA)[A-Z0-9]{16}\b/g },
  { id: 'github-token', cls: 'secret', re: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/g },
  { id: 'gitlab-token', cls: 'secret', re: /\bglpat-[A-Za-z0-9_-]{20,}/g },
  { id: 'slack-token', cls: 'secret', re: /\bxox[abposr]-[A-Za-z0-9-]{10,}|https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/]+/g },
  { id: 'stripe-key', cls: 'secret', re: /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{16,}/g },
  { id: 'google-api-key', cls: 'secret', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { id: 'npm-token', cls: 'secret', re: /\bnpm_[A-Za-z0-9]{36}\b/g },
  { id: 'jwt', cls: 'secret', re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g },
  { id: 'url-credentials', cls: 'secret', re: /\b[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:@/]+:[^\s@/]+@[^\s/]+\S*/gi },
  { id: 'bearer', cls: 'secret', re: /\b(?:Bearer|Basic|Token)\s+[A-Za-z0-9._~+/-]{16,}=*/g },
  { id: 'sensitive-value', cls: 'secret', re: /\b(?:sig|token|key|secret|password|auth)\s*=\s*(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s&#"',;]+)/gi },
  { id: 'assignment', cls: 'secret',
    // A quoted value is taken whole, in any quote pair, so `password is “correct horse battery staple”` loses all
    // four words. "the password for prod is …" allows up to three words between the keyword and the verb.
    re: new RegExp(`\\b(?:[A-Za-z0-9]+[_-])*(?:${SECRET_KEYWORDS})s?\\b["'‘’“”]?(?:\\s+(?:for|to|of|on|at)(?:\\s+[^\\s:=]{1,40}){1,3}?)?\\s*(?:[:=]|=>|\\b(?:is|was|are|were)\\b)\\s*(?:${QUOTED}|["']?[^\\s"',;]{6,}["']?)`, 'gi') },
  // A recovery or seed phrase is several ordinary words by design: take the rest of the sentence.
  { id: 'seed-phrase', cls: 'secret',
    re: /\b(?:recovery|seed|mnemonic|backup)[ _-]?(?:phrase|words?|codes?)\b[^\S\r\n]*(?:[:=]|=>|\b(?:is|was|are|were)\b)?[^\S\r\n]*[^.!?\r\n]{1,300}/gi },
  // The word for "password" in each language the lexicons cover, with that language's "is" or a colon.
  { id: 'password-word', cls: 'secret',
    re: new RegExp(`(?<![\\p{L}\\p{M}])(?:${FOREIGN_PASSWORD})[^\\S\\r\\n]*(?:[:：=—]|=>|(?:ist|est|es|é|è|is|jest|to|это)(?![\\p{L}\\p{M}])|[是为は는은이])[^\\S\\r\\n]*(?:${QUOTED}|[^\\s"',;]{4,})`, 'giu') },
  // Unicode-aware, so a non-ASCII local part or domain (jane@acmé.com, иван@почта.рф) is removed whole. The
  // lookbehind starts a match only at the beginning of a run, which keeps it linear.
  { id: 'email', cls: 'pii', re: /(?<![\p{L}\p{M}\p{N}._%+-])[\p{L}\p{M}\p{N}._%+-]+@[\p{L}\p{M}\p{N}-]+(?:\.[\p{L}\p{M}\p{N}-]+)+/gu },
  { id: 'url', cls: 'pii', re: /\b(?:https?|ftp|wss?|file|ssh|git):\/\/[^\s<>"'`)\]]+|\bwww\.[^\s<>"'`)\]]+/gi },
  { id: 'card-number', cls: 'pii', re: /\b(?:\d[ -]?){12,18}\d\b/g, check: luhn },
  { id: 'iban', cls: 'pii', re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,4})?\b/g },
  { id: 'ssn-like', cls: 'pii', re: /\b\d{3}-\d{2}-\d{4}\b/g },
  { id: 'phone', cls: 'pii', re: /(?<![\w+])\+\d{1,3}(?:[ .-]\(?\d{1,4}\)?){2,5}(?!\d)|\(\d{3}\) ?\d{3}-\d{4}\b|\b\d{3}[.-]\d{3}[.-]\d{4}\b/g },
  { id: 'uuid', cls: 'identifier', re: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi },
  { id: 'mac', cls: 'identifier', re: /\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi },
  { id: 'ipv4', cls: 'pii', re: /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\b/g, check: m => ipv4(m.replace(/:\d+$/, '')) },
  { id: 'ipv6', cls: 'pii', re: /\b(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}\b|\b(?:[0-9a-f]{1,4}:){2,6}:(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,5})?\b/gi },
  { id: 'posix-path', cls: 'identifier', re: /(?:~|\.{1,2})?\/(?:[\w.@+-]+\/)+[\w.@+-]*|\b[\w.-]+\/[\w.-]+\/[\w./-]*/g },
  { id: 'file-name', cls: 'identifier', re: new RegExp(`\\b[\\w-]+(?:\\/[\\w.-]+)*\\.(?:${FILE_EXT})\\b`, 'gi') },
  { id: 'hostname', cls: 'identifier', re: new RegExp(`\\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:${TLD})\\b`, 'gi') },
  { id: 'handle', cls: 'identifier', re: /(?<![\w.])@[A-Za-z0-9_][A-Za-z0-9_.-]{1,38}/g },
  { id: 'hex-id', cls: 'identifier', re: /\b[0-9a-f]{12,}\b/gi, check: m => /\d/.test(m) && /[a-f]/i.test(m) },
  { id: 'long-number', cls: 'identifier', re: /\b\d{6,}\b/g },
  { id: 'high-entropy', cls: 'secret', re: /[A-Za-z0-9+/_=-]{20,}/g,
    check: m => mixed(m) && shannon(m) >= (m.length >= 32 ? 3.7 : 3.4) },
  { id: 'letters-secret', cls: 'secret', re: /\b[A-Za-z]{16,}\b/g,
    check: m => /[a-z][A-Z]/.test(m) || shannon(m) >= 3.4 },
];

export const RULE_IDS = RULES.map(rule => rule.id);
export const RULE_CLASS: Record<string, RuleClass> = { 'pgp-block': 'secret', certificate: 'identifier', ...Object.fromEntries(RULES.map(rule => [rule.id, rule.cls])) };

export interface RedactResult { text: string; hits: Record<string, number> | null }

const quick = /[@:/\\.\d_=-]|[A-Z]{4}|eyJ|BEGIN|[A-Za-z]{16}/;
// The assignment rule's `is` form needs no punctuation, so its keywords trigger the rules on their own.
const quickKeyword = new RegExp(`\\b(?:key|mnemonic|backup|seed|recovery|${SECRET_KEYWORDS})s?\\b|${FOREIGN_PASSWORD}`, 'i');

// Receives the text of every redacted match. The analyzer turns it into neighbour-veto words (R2). A rooted path
// runs to the end of its sentence, so only the part up to its last separator and the first token after it is passed.
export type RedactionListener = (rule: string, match: string) => void;
const lastSeparator = /^(.*[\\/][^\s\\/]*)/s;

export function redact(input: string, listener?: RedactionListener): RedactResult {
  let text = normalizeContentText(input);
  if (!quick.test(text) && !quickKeyword.test(text)) return { text, hits: null };
  let hits: Record<string, number> | null = null;
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    if (!rule.re.test(text)) continue;
    rule.re.lastIndex = 0;
    text = text.replace(rule.re, match => {
      if (rule.check && !rule.check(match)) return match;
      hits ??= {};
      hits[rule.id] = (hits[rule.id] ?? 0) + 1;
      if (listener) listener(rule.id, rule.id === 'rooted-path' ? lastSeparator.exec(match)?.[1] ?? match : match);
      return MARK;
    });
  }
  return { text, hits };
}

// Multi-line secrets must be removed before the text is split into lines, or the header, body and footer
// would each be judged alone. Runs once per message on the raw text.
const BLOCKS: Rule[] = [
  { id: 'private-key', cls: 'secret', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----|$)/g },
  { id: 'pgp-block', cls: 'secret', re: /-----BEGIN PGP [A-Z ]+-----[\s\S]*?(?:-----END PGP [A-Z ]+-----|$)/g },
  { id: 'certificate', cls: 'identifier', re: /-----BEGIN CERTIFICATE-----[\s\S]*?(?:-----END CERTIFICATE-----|$)/g },
];

export function redactBlocks(input: string): RedactResult {
  input = normalizeContentText(input);
  if (!input.includes('-----BEGIN ')) return { text: input, hits: null };
  let text = input;
  let hits: Record<string, number> | null = null;
  for (const rule of BLOCKS) {
    text = text.replace(rule.re, () => {
      hits ??= {};
      hits[rule.id] = (hits[rule.id] ?? 0) + 1;
      return MARK;
    });
  }
  return { text, hits };
}
