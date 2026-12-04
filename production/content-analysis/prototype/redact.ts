// Secret, PII and identifier scrubber for prose lines.
// Rules are written for this prototype. Their categories follow gitleaks (MIT) and secretlint (MIT) rule families,
// but no rule file is copied. Over-redaction is the safe failure: a redacted word is only a lost joke.
//
// Every match is replaced by MARK, a private-use character the tokenizer treats as a hard boundary,
// so no n-gram can straddle a redaction and no fragment of a match is ever counted.

export const MARK = '';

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

// Order matters: specific secrets first, then structured PII, then identifiers, then generic entropy.
const RULES: Rule[] = [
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
  { id: 'assignment', cls: 'secret',
    re: /\b(?:[A-Za-z0-9]+[_-])*(?:api[_-]?key|apikey|secret|token|passw(?:or)?d|pwd|passcode|auth|credential|private[_-]?key|access[_-]?key)s?\b["']?\s*(?:[:=]|=>|\bis\b)\s*["']?[^\s"',;]{6,}["']?/gi },
  { id: 'email', cls: 'pii', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { id: 'url', cls: 'pii', re: /\b(?:https?|ftp|wss?|file|ssh|git):\/\/[^\s<>"'`)\]]+|\bwww\.[^\s<>"'`)\]]+/gi },
  { id: 'card-number', cls: 'pii', re: /\b(?:\d[ -]?){12,18}\d\b/g, check: luhn },
  { id: 'iban', cls: 'pii', re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,4})?\b/g },
  { id: 'ssn-like', cls: 'pii', re: /\b\d{3}-\d{2}-\d{4}\b/g },
  { id: 'phone', cls: 'pii', re: /(?<![\w+])\+\d{1,3}[ .-]?(?:\(?\d{1,4}\)?[ .-]?){2,5}\d{2,4}\b|\(\d{3}\) ?\d{3}-\d{4}\b|\b\d{3}[.-]\d{3}[.-]\d{4}\b/g },
  { id: 'uuid', cls: 'identifier', re: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi },
  { id: 'mac', cls: 'identifier', re: /\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi },
  { id: 'ipv4', cls: 'pii', re: /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\b/g, check: m => ipv4(m.replace(/:\d+$/, '')) },
  { id: 'ipv6', cls: 'pii', re: /\b(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}\b|\b(?:[0-9a-f]{1,4}:){2,6}:(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,5})?\b/gi },
  { id: 'windows-path', cls: 'identifier', re: /\b[A-Za-z]:[\\/][^\s"'<>|*?]*|\\\\[^\s\\]+\\[^\s]+/g },
  { id: 'posix-path', cls: 'identifier', re: /(?:~|\.{1,2})?\/(?:[\w.@+-]+\/)+[\w.@+-]*|\b[\w.-]+\/[\w.-]+\/[\w./-]*/g },
  { id: 'file-name', cls: 'identifier', re: new RegExp(`\\b[\\w-]+(?:\\/[\\w.-]+)*\\.(?:${FILE_EXT})\\b`, 'gi') },
  { id: 'hostname', cls: 'identifier', re: new RegExp(`\\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:${TLD})\\b`, 'gi') },
  { id: 'handle', cls: 'identifier', re: /(?<![\w.])@[A-Za-z0-9_][A-Za-z0-9_.-]{1,38}/g },
  { id: 'hex-id', cls: 'identifier', re: /\b[0-9a-f]{12,}\b/gi, check: m => /\d/.test(m) && /[a-f]/i.test(m) },
  { id: 'long-number', cls: 'identifier', re: /\b\d{6,}\b/g },
  { id: 'high-entropy', cls: 'secret', re: /[A-Za-z0-9+/_=-]{20,}/g,
    check: m => mixed(m) && shannon(m) >= (m.length >= 32 ? 3.7 : 3.4) },
];

export const RULE_IDS = RULES.map(rule => rule.id);
export const RULE_CLASS: Record<string, RuleClass> = { 'pgp-block': 'secret', certificate: 'identifier', ...Object.fromEntries(RULES.map(rule => [rule.id, rule.cls])) };

export interface RedactResult { text: string; hits: Record<string, number> | null }

const quick = /[@:/\\.\d_=-]|[A-Z]{4}|eyJ|BEGIN/; // cheap pre-filter: a line with none of these cannot match any rule

export function redact(input: string): RedactResult {
  if (!quick.test(input)) return { text: input, hits: null };
  let text = input;
  let hits: Record<string, number> | null = null;
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    if (!rule.re.test(text)) continue;
    rule.re.lastIndex = 0;
    text = text.replace(rule.re, match => {
      if (rule.check && !rule.check(match)) return match;
      hits ??= {};
      hits[rule.id] = (hits[rule.id] ?? 0) + 1;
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
