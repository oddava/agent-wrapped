// Synthetic prompt/response corpus. Every string here was written for this prototype; no real log was read.
// Secret-shaped values are assembled at runtime from a seeded PRNG so that this source file contains no
// literal key-shaped strings (which would also trip push-protection scanners).

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type R = () => number;
const pick = <T>(r: R, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;
const chars = (r: R, alphabet: string, n: number) => Array.from({ length: n }, () => alphabet[Math.floor(r() * alphabet.length)]).join('');
const AZ09 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const az09 = 'abcdefghijklmnopqrstuvwxyz0123456789';
const b62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const hex = '0123456789abcdef';

/** Fake secrets, built at runtime. Each has a label so the redaction test can report caught/missed by kind. */
export function fakeSecrets(r: R): Array<{ kind: string; value: string }> {
  const j = (s: string) => Buffer.from(s).toString('base64url');
  return [
    { kind: 'anthropic-key', value: ['sk', 'ant', 'api03', chars(r, b62 + '_-', 80)].join('-') },
    { kind: 'openai-key', value: ['sk', 'proj', chars(r, b62 + '_-', 48)].join('-') },
    { kind: 'aws-access-key', value: 'AK' + 'IA' + chars(r, AZ09, 16) },
    { kind: 'github-token', value: 'gh' + 'p_' + chars(r, b62, 36) },
    { kind: 'github-pat', value: 'github' + '_pat_' + chars(r, b62 + '_', 82) },
    { kind: 'gitlab-token', value: 'gl' + 'pat-' + chars(r, b62 + '_-', 20) },
    { kind: 'slack-token', value: 'xo' + 'xb-' + chars(r, '0123456789', 12) + '-' + chars(r, b62, 24) },
    { kind: 'stripe-key', value: 'sk' + '_live_' + chars(r, b62, 24) },
    { kind: 'google-api-key', value: 'AI' + 'za' + chars(r, b62 + '_-', 35) },
    { kind: 'npm-token', value: 'np' + 'm_' + chars(r, b62, 36) },
    { kind: 'jwt', value: [j('{"alg":"HS256","typ":"JWT"}'), j(`{"sub":"${chars(r, az09, 10)}","iat":1767225600}`), chars(r, b62 + '_-', 43)].join('.') },
    { kind: 'private-key', value: '-----BEGIN ' + 'RSA PRIVATE KEY-----\n' + chars(r, b62 + '+/', 64) + '\n-----END RSA PRIVATE KEY-----' },
    { kind: 'url-credentials', value: `postgres://admin:${chars(r, b62, 14)}@db.internal:5432/app` },
    { kind: 'bearer', value: 'Bearer ' + chars(r, b62 + '._-', 40) },
    { kind: 'assignment', value: `API_KEY=${chars(r, b62, 32)}` },
    { kind: 'password-prose', value: `password is ${chars(r, b62, 6)}${chars(r, '0123456789', 3)}!` },
    { kind: 'high-entropy', value: chars(r, b62, 40) },
    { kind: 'hex-secret', value: chars(r, hex, 64) },
    { kind: 'email', value: `${chars(r, 'abcdefghijklmnopqrstuvwxyz', 7)}.${chars(r, 'abcdefghijklmnopqrstuvwxyz', 5)}@example.com` },
    { kind: 'ipv4', value: `10.${Math.floor(r() * 255)}.${Math.floor(r() * 255)}.${Math.floor(r() * 255)}` },
    { kind: 'uuid', value: [8, 4, 4, 4, 12].map(n => chars(r, hex, n)).join('-') },
    { kind: 'windows-path', value: `C:\\Users\\${pick(r, ['jdoe', 'mira', 'k.tanaka'])}\\src\\acme-billing\\index.ts` },
    { kind: 'posix-path', value: `/home/${pick(r, ['jdoe', 'mira'])}/work/acme-billing/src/server.ts` },
    { kind: 'url', value: `https://grafana.${pick(r, ['acme', 'initech'])}.internal/d/${chars(r, az09, 8)}` },
    { kind: 'phone', value: `+1 415 ${chars(r, '23456789', 3)} ${chars(r, '0123456789', 4)}` },
    { kind: 'card-number', value: '4111 1111 1111 1111' },
    { kind: 'hostname', value: `build-${chars(r, az09, 4)}.corp.acme.io` },
  ];
}

