import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { IncomingHttpHeaders } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { reissueBootstrapToken, startLocalServer } from '../src/cli/server.js';
import type { LocalServerOptions } from '../src/cli/server.js';
import { getDemoReport } from '../src/analytics/demo-fixtures.js';
import { PhraseReview } from '../src/cli/phrase-review.js';
import { serializeExport } from '../src/cli/terminal.js';
import { buildShareCardData, defaultShareOptions } from '../src/report/share.js';
import type { ApiSessionResponse, DiscoveryPlan, WrappedReport } from '../src/report/types.js';
import { validateWrappedReport } from '../src/report/validators.js';

const CSP = "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; style-src-attr 'none'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self'; object-src 'none'; frame-ancestors 'none'; frame-src 'none'; worker-src 'none'; media-src 'none'; manifest-src 'none'; base-uri 'none'; form-action 'none'";
const shell = '<!doctype html><title>Flight Recorder</title>';
const plan: DiscoveryPlan = {
  planId: 'plan_security_test', generatedAtIso: '2026-01-01T00:00:00.000Z', year: 2026, timezone: 'UTC',
  candidates: [{
    candidateId: 'rec_01', harness: 'codex-cli', displayName: 'Codex CLI', tier: 1, channelLabel: 'CH1', fileCount: 1,
    totalBytes: 10, earliestMtimeMs: null, latestMtimeMs: null, snapshotMethod: 'stream-readonly', notes: [], hasCredentialRiskWarning: false,
  }],
  neverReadManifest: ['prompt text'],
};

// A small boundary fixture that does not depend on the scan or demo implementations.
const report = {
  schemaVersion: '1.1.0', registration: 'N-TEST', docketNumber: 'CR-2026-TEST', year: 2026, timezone: 'UTC',
  capabilities: {
    humanPromptTimestamps: 'present', agentRequestTimestamps: 'absent', tokenBreakdown: 'absent', cacheTokens: 'absent',
    reasoningTokens: 'absent', modelIds: 'absent', toolNames: 'absent', toolErrors: 'absent', subagentSpawns: 'absent',
    compactions: 'absent', interrupts: 'absent',
  },
  receipt: { externalBytesSent: 0, sources: [{ candidateId: 'rec_01' }] },
  totals: { sessions: 1, humanPrompts: 2 },
} as WrappedReport;

interface Response {
  status: number;
  headers: IncomingHttpHeaders;
  body: string;
}

function send(
  port: number,
  { method = 'GET', path = '/', headers = [], body = '', chunked = false }: {
    method?: string;
    path?: string;
    headers?: string[];
    body?: string | Buffer;
    chunked?: boolean;
  } = {},
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const outgoing = request({ host: '127.0.0.1', port, method, path, headers, setHost: false, agent: false }, (incoming) => {
      const chunks: Buffer[] = [];
      incoming.on('data', (chunk: Buffer) => chunks.push(chunk));
      incoming.on('error', reject);
      incoming.on('end', () => resolve({ status: incoming.statusCode!, headers: incoming.headers, body: Buffer.concat(chunks).toString() }));
    });
    outgoing.on('error', reject);
    outgoing.setTimeout(5_000, () => outgoing.destroy(new Error('Test request timed out')));
    if (chunked) {
      outgoing.write(body.slice(0, 20));
      outgoing.end(body.slice(20));
    } else {
      outgoing.end(body);
    }
  });
}

function assertSecurityHeaders({ headers }: Response): void {
  assert.equal(headers['content-security-policy'], CSP);
  assert.equal(headers['referrer-policy'], 'no-referrer');
  assert.equal(headers['cross-origin-opener-policy'], 'same-origin');
  assert.equal(headers['cross-origin-resource-policy'], 'same-origin');
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.equal(headers['x-frame-options'], 'DENY');
  assert.equal(headers['x-dns-prefetch-control'], 'off');
  assert.equal(headers['permissions-policy'], 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  assert.equal(headers['cache-control'], 'no-store');
  assert.ok(Object.keys(headers).every((name) => !name.startsWith('access-control-')));
}

async function fixture(t: TestContext, options: Partial<LocalServerOptions> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'coauthored-http-'));
  const staticDir = join(dir, 'web');
  mkdirSync(join(staticDir, 'assets'), { recursive: true });
  mkdirSync(join(dir, 'outside'));
  writeFileSync(join(dir, 'package.json'), '{"private":true}');
  writeFileSync(join(dir, 'outside', 'private.js'), 'private content');
  symlinkSync(join(dir, 'outside'), join(staticDir, 'redirected'), 'junction');
  writeFileSync(join(staticDir, 'index.html'), shell);
  writeFileSync(join(staticDir, 'assets', 'app.js'), 'export {};');
  writeFileSync(join(staticDir, 'assets', 'app.js.map'), '{}');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const server = await startLocalServer({ staticDir, plan, mode: 'local', onExecuteScan: async () => report, ...options });
  t.after(() => server.close());
  const host = `127.0.0.1:${server.port}`;
  const origin = `http://${host}`;
  const bootstrapToken = new URL(server.launchUrl).hash.slice('#token='.length);

  function apiHeaders(token: string, body: string | Buffer = '{}'): string[] {
    return [
      'Host', host, 'Origin', origin, 'Sec-Fetch-Site', 'same-origin',
      'Authorization', `Bearer ${token}`, 'Content-Type', 'application/json; charset=utf-8',
      'Content-Length', String(Buffer.byteLength(body)),
    ];
  }

  function api(path: string, token: string, body = '{}'): Promise<Response> {
    return send(server.port, { method: 'POST', path, headers: apiHeaders(token, body), body });
  }

  async function session(token = bootstrapToken): Promise<ApiSessionResponse> {
    const response = await api('/api/session', token);
    assert.equal(response.status, 200);
    assertSecurityHeaders(response);
    return JSON.parse(response.body) as ApiSessionResponse;
  }

  return { server, staticDir, host, origin, bootstrapToken, apiHeaders, api, session };
}

function withoutHeader(headers: string[], name: string): string[] {
  const i = headers.indexOf(name);
  assert.ok(i >= 0);
  return headers.toSpliced(i, 2);
}

test('requires one exact Host and rejects forwarded or absolute targets', async (t) => {
  const { server, host, origin } = await fixture(t);
  const invalid = [
    [], ['Host', ''], ['Host', 'foreign.example'], ['Host', `localhost:${server.port}`],
    ['Host', `127.0.0.1.:${server.port}`], ['Host', `[::1]:${server.port}`],
    ['Host', host, 'Host', host], ['Host', host, 'Host', 'foreign.example'],
    ['Host', host, 'X-Forwarded-Host', host], ['Host', host, 'Forwarded', `host=${host}`],
  ];
  for (const headers of invalid) {
    const response = await send(server.port, { headers });
    assert.equal(response.status, 403, JSON.stringify(headers));
    assertSecurityHeaders(response);
  }
  const response = await send(server.port, { path: `${origin}/`, headers: ['Host', host] });
  assert.equal(response.status, 403);
  assertSecurityHeaders(response);
});

test('serves an immutable static allowlist by GET and HEAD with security headers', async (t) => {
  const { server, staticDir, host } = await fixture(t);
  const headers = ['Host', host];
  const home = await send(server.port, { headers });
  assert.equal(home.status, 200);
  assert.equal(home.body, shell);
  assertSecurityHeaders(home);
  const head = await send(server.port, { method: 'HEAD', headers });
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal(head.headers['content-length'], String(Buffer.byteLength(shell)));
  assertSecurityHeaders(head);

  writeFileSync(join(staticDir, 'late.js'), 'late content');
  writeFileSync(join(staticDir, 'assets', 'app.js'), 'different content');
  const asset = await send(server.port, { path: '/assets/app.js', headers });
  assert.equal(asset.status, 200);
  assert.equal(asset.body, 'export {};');
  assert.match(asset.headers['content-type']!, /^text\/javascript/);

  for (const path of ['/../package.json', '/%2e%2e/package.json', '/assets/', '/assets/app.js.map', '/redirected/private.js', '/late.js']) {
    const response = await send(server.port, { path, headers });
    assert.equal(response.status, 404, path);
    assertSecurityHeaders(response);
  }
  assert.equal((await send(server.port, { method: 'POST', headers })).status, 405);
  assert.equal((await send(server.port, { path: '/assets/app.js', headers: [...headers, 'Service-Worker', 'script'] })).status, 404);
  const upgrade = await send(server.port, { headers: [...headers, 'Connection', 'Upgrade', 'Upgrade', 'websocket'] });
  assert.equal(upgrade.status, 405);
  assertSecurityHeaders(upgrade);
});

test('rejects preflight, wrong methods, ambiguous Origin and Fetch Metadata', async (t) => {
  const { server, host, origin, bootstrapToken, apiHeaders } = await fixture(t);
  const preflight = await send(server.port, {
    method: 'OPTIONS', path: '/api/report', headers: [
      'Host', host, 'Origin', 'http://foreign.example', 'Access-Control-Request-Method', 'POST',
      'Access-Control-Request-Headers', 'authorization, content-type', 'Access-Control-Request-Private-Network', 'true',
    ],
  });
  assert.equal(preflight.status, 405);
  assertSecurityHeaders(preflight);
  const wrongMethod = await send(server.port, { path: '/api/report', headers: ['Host', host] });
  assert.equal(wrongMethod.status, 405);
  assertSecurityHeaders(wrongMethod);

  const headers = apiHeaders(bootstrapToken);
  const withoutOrigin = withoutHeader(headers, 'Origin');
  const withoutSite = withoutHeader(headers, 'Sec-Fetch-Site');
  for (const invalid of [
    withoutOrigin, [...withoutOrigin, 'Origin', 'http://foreign.example'], [...withoutOrigin, 'Origin', 'null'],
    [...headers, 'Origin', origin], withoutSite, [...withoutSite, 'Sec-Fetch-Site', 'cross-site'],
    [...withoutSite, 'Sec-Fetch-Site', 'same-site'], [...headers, 'Sec-Fetch-Site', 'same-origin'],
  ]) {
    const response = await send(server.port, { method: 'POST', path: '/api/session', headers: invalid, body: '{}' });
    assert.equal(response.status, 403);
    assertSecurityHeaders(response);
  }
  const media = await send(server.port, {
    method: 'POST', path: '/api/session', headers: [...withoutHeader(headers, 'Content-Type'), 'Content-Type', 'application/jsonp'], body: '{}',
  });
  assert.equal(media.status, 415);
  assertSecurityHeaders(media);
});

test('consumes bootstrap exactly once even with concurrent exchanges and reissues safely', async (t) => {
  const candidate = { ...plan.candidates[0]!, canonicalPath: 'private-path-sentinel' };
  const { server, origin, bootstrapToken, api, session, apiHeaders } = await fixture(t, {
    plan: { ...plan, candidates: [candidate] },
  });
  assert.equal(Buffer.from(bootstrapToken, 'base64url').length, 32);
  const ambiguous = await send(server.port, {
    method: 'POST', path: '/api/session', body: '{}',
    headers: [...apiHeaders(bootstrapToken), 'Authorization', `Bearer ${bootstrapToken}`],
  });
  assert.equal(ambiguous.status, 401);
  const duplicate = await Promise.all([api('/api/session', bootstrapToken), api('/api/session', bootstrapToken)]);
  assert.deepEqual(duplicate.map(({ status }) => status).sort(), [200, 401]);
  const opened = duplicate.find(({ status }) => status === 200)!;
  const payload = JSON.parse(opened.body) as ApiSessionResponse;
  assert.deepEqual(payload.plan, plan);
  assert.equal(Buffer.from(payload.sessionToken, 'base64url').length, 32);
  assert.notEqual(payload.sessionToken, bootstrapToken);
  assert.equal((await api('/api/session', bootstrapToken)).status, 401);
  assert.equal((await api('/api/report', payload.sessionToken)).status, 409);
  assert.equal((await api('/api/status', bootstrapToken)).status, 401);

  const newUrl = new URL(reissueBootstrapToken(server));
  assert.equal(newUrl.origin, origin);
  assert.equal((await api('/api/status', payload.sessionToken)).status, 401);
  const renewed = await session(newUrl.hash.slice('#token='.length));
  assert.notEqual(renewed.sessionToken, payload.sessionToken);
});

test('rejects an expired bootstrap token', async (t) => {
  const { api, bootstrapToken } = await fixture(t, { bootstrapTtlMs: 10 });
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal((await api('/api/session', bootstrapToken)).status, 401);
});

test('enforces the 8 KiB cap and rejects malformed or unapproved scan requests', async (t) => {
  let scans = 0;
  const { server, api, apiHeaders, session } = await fixture(t, { onExecuteScan: async () => { scans++; return report; } });
  const { sessionToken } = await session();
  const largeBody = JSON.stringify({ data: 'a'.repeat(8 * 1024) });
  const boundary = '{}'.padEnd(8 * 1024, ' ');
  const declared = await api('/api/status', sessionToken, largeBody);
  assert.equal(declared.status, 413);
  assertSecurityHeaders(declared);
  const chunked = await send(server.port, {
    method: 'POST', path: '/api/status', headers: [...withoutHeader(apiHeaders(sessionToken), 'Content-Length'), 'Transfer-Encoding', 'chunked'],
    body: largeBody, chunked: true,
  });
  assert.equal(chunked.status, 413);
  assertSecurityHeaders(chunked);
  assert.equal((await api('/api/status', sessionToken, boundary)).status, 200);

  for (const body of [
    '{', 'null', `{"planId":"${plan.planId}","candidateIds":["rec_01"],"nested":{"__proto__":{}}}`,
    JSON.stringify({ planId: plan.planId, candidateIds: ['rec_unknown'], countWords: false }),
    JSON.stringify({ planId: 'plan_other', candidateIds: ['rec_01'], countWords: false }),
    // the one-click word-count choice is required and strictly boolean; unknown keys are refused
    JSON.stringify({ planId: plan.planId, candidateIds: ['rec_01'] }),
    JSON.stringify({ planId: plan.planId, candidateIds: ['rec_01'], countWords: 'false' }),
    JSON.stringify({ planId: plan.planId, candidateIds: ['rec_01'], countWords: false, deferForContentConsent: true }),
  ]) {
    const response = await api('/api/scan', sessionToken, body);
    assert.equal(response.status, 400);
    assertSecurityHeaders(response);
  }
  assert.equal(scans, 0);
});

test('only releases a validated report after approved scanning, then closes cleanly', async (t) => {
  const result = Promise.withResolvers<WrappedReport>();
  let closeCalls = 0;
  let scans = 0;
  const { server, host, api, session } = await fixture(t, {
    onClose: () => { closeCalls++; },
    onExecuteScan: (request, progress, signal) => {
      scans++;
      assert.deepEqual(request, { planId: plan.planId, candidateIds: ['rec_01'], countWords: false });
      assert.equal(signal.aborted, false);
      progress({ currentHarness: 'codex-cli', channelLabel: 'CH1', filesDone: 1, filesTotal: 1, eventsProcessed: 2 });
      return result.promise;
    },
  });
  const { sessionToken, mode, demoReportReady } = await session();
  assert.equal(mode, 'local');
  assert.equal(demoReportReady, false);
  assert.equal((await api('/api/report', sessionToken)).status, 409);
  const scanRequest = JSON.stringify({ planId: plan.planId, candidateIds: ['rec_01'], countWords: false });
  assert.equal((await api('/api/scan', sessionToken, scanRequest)).status, 202);
  assert.equal((await api('/api/scan', sessionToken, scanRequest)).status, 202);
  assert.equal(scans, 1);
  const scanning = await api('/api/status', sessionToken);
  assert.deepEqual(JSON.parse(scanning.body), {
    state: 'scanning', progress: { currentHarness: 'codex-cli', channelLabel: 'CH1', filesDone: 1, filesTotal: 1, eventsProcessed: 2 },
  });
  assert.equal((await api('/api/report', sessionToken)).status, 409);
  result.resolve(report);
  const ready = await api('/api/status', sessionToken);
  assert.equal(JSON.parse(ready.body).state, 'ready');
  const published = await api('/api/report', sessionToken);
  assert.equal(published.status, 200);
  assert.deepEqual(JSON.parse(published.body), report);
  assertSecurityHeaders(published);

  const closed = await api('/api/close', sessionToken);
  assert.equal(closed.status, 200);
  assert.deepEqual(JSON.parse(closed.body), { ok: true });
  assertSecurityHeaders(closed);
  await server.closed;
  assert.equal(closeCalls, 1);
  await assert.rejects(send(server.port, { headers: ['Host', host] }), { code: 'ECONNREFUSED' });
});

test('aborts a scan and ignores late completion after cancellation', async (t) => {
  const result = Promise.withResolvers<WrappedReport>();
  let activeSignal: AbortSignal | undefined;
  const { api, session } = await fixture(t, {
    onExecuteScan: (_request, _progress, signal) => { activeSignal = signal; return result.promise; },
  });
  const { sessionToken } = await session();
  await api('/api/scan', sessionToken, JSON.stringify({ planId: plan.planId, candidateIds: ['rec_01'], countWords: false }));
  assert.equal((await api('/api/cancel', sessionToken)).status, 200);
  assert.equal(activeSignal?.aborted, true);
  result.resolve(report);
  assert.equal(JSON.parse((await api('/api/status', sessionToken)).body).state, 'cancelled');
  assert.equal((await api('/api/report', sessionToken)).status, 409);
});

test('never exposes an invalid worker report or its validation messages', async (t) => {
  const unsafe = { ...report, receipt: { ...report.receipt, sources: [{ candidateId: 'rec_01', canonicalPath: 'private-path-sentinel' }] } };
  const { api, session } = await fixture(t, { onExecuteScan: async () => unsafe as unknown as WrappedReport });
  const { sessionToken } = await session();
  assert.equal((await api('/api/scan', sessionToken, JSON.stringify({ planId: plan.planId, candidateIds: ['rec_01'], countWords: false }))).status, 202);
  const status = await api('/api/status', sessionToken);
  assert.equal(JSON.parse(status.body).errorCode, 'SCAN_FAILED');
  assert.doesNotMatch(status.body, /private-path-sentinel/);
  assert.equal((await api('/api/report', sessionToken)).status, 409);
});

test('allows only an authenticated demo session to read the validated demo report', async (t) => {
  const { bootstrapToken, api, session } = await fixture(t, {
    mode: 'demo', demoProfileId: 'starter', initialDemoReport: { ...report, isDemo: true, demoProfileId: 'starter' },
  });
  assert.equal((await api('/api/report', bootstrapToken)).status, 401);
  const { sessionToken, mode, demoProfileId, demoReportReady } = await session();
  assert.deepEqual({ mode, demoProfileId, demoReportReady }, { mode: 'demo', demoProfileId: 'starter', demoReportReady: true });
  assert.equal(JSON.parse((await api('/api/report', sessionToken)).body).isDemo, true);
});

test('idle expiry closes the listener', async (t) => {
  const { api, bootstrapToken, server, session } = await fixture(t, { idleTtlMs: 70 });
  await session();
  await server.closed;
  await assert.rejects(api('/api/status', bootstrapToken), { code: 'ECONNREFUSED' });
});

test('authenticated activity cannot extend the absolute lifetime', { timeout: 8_000 }, async (t) => {
  const idleTtlMs = 1_000;
  const { api, server, session } = await fixture(t, { idleTtlMs, absoluteTtlMs: 2_500 });
  const { sessionToken } = await session();
  const initialIdleDeadline = performance.now() + idleTtlMs;
  let activePastInitialIdle = false;
  const heartbeat = setInterval(() => {
    const sentAt = performance.now();
    void api('/api/status', sessionToken).then(response => {
      if (response.status === 200 && sentAt > initialIdleDeadline) activePastInitialIdle = true;
    }, () => {});
  }, 50);
  t.after(() => clearInterval(heartbeat));
  await server.closed;
  clearInterval(heartbeat);
  assert.ok(activePastInitialIdle);
  await assert.rejects(api('/api/status', sessionToken), { code: 'ECONNREFUSED' });
});

test('allows retrying POST /api/scan cleanly after cancellation or scan error', async (t) => {
  const firstAttempt = Promise.withResolvers<WrappedReport>();
  let attempt = 0;
  const { api, session } = await fixture(t, {
    onExecuteScan: () => {
      attempt++;
      if (attempt === 1) return firstAttempt.promise;
      if (attempt === 2) return Promise.reject(new Error('TRANSIENT_FAILURE'));
      return Promise.resolve(report);
    },
  });
  const { sessionToken } = await session();
  const scanBody = JSON.stringify({ planId: plan.planId, candidateIds: ['rec_01'], countWords: false });

  // Attempt 1: cancel while scanning
  assert.equal((await api('/api/scan', sessionToken, scanBody)).status, 202);
  assert.equal((await api('/api/cancel', sessionToken)).status, 200);
  assert.equal(JSON.parse((await api('/api/status', sessionToken)).body).state, 'cancelled');
  firstAttempt.resolve(report);

  // Attempt 2: retry after cancel -> fails into error state
  assert.equal((await api('/api/scan', sessionToken, scanBody)).status, 202);
  const failed = JSON.parse((await api('/api/status', sessionToken)).body) as { state: string; errorCode?: string };
  assert.equal(failed.state, 'error');
  assert.equal(failed.errorCode, 'SCAN_FAILED');

  // Attempt 3: retry after error -> clears errorCode and reaches ready state
  const retry = await api('/api/scan', sessionToken, scanBody);
  assert.equal(retry.status, 202);
  assert.equal(JSON.parse(retry.body).errorCode, undefined);
  const ready = JSON.parse((await api('/api/status', sessionToken)).body) as { state: string; errorCode?: string };
  assert.equal(ready.state, 'ready');
  assert.equal(ready.errorCode, undefined);
  const published = await api('/api/report', sessionToken);
  assert.equal(published.status, 200);
  assert.deepEqual(JSON.parse(published.body), report);
});

test('serves /favicon.ico cleanly from /favicon.svg when present', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'coauthored-favicon-'));
  const staticDir = join(dir, 'web');
  mkdirSync(staticDir, { recursive: true });
  writeFileSync(join(staticDir, 'index.html'), shell);
  writeFileSync(join(staticDir, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const server = await startLocalServer({ staticDir, plan, mode: 'local', onExecuteScan: async () => report });
  t.after(() => server.close());
  const res = await send(server.port, { path: '/favicon.ico', headers: ['Host', `127.0.0.1:${server.port}`] });
  assert.equal(res.status, 200);
  assert.equal(res.headers['content-type'], 'image/svg+xml');
  assertSecurityHeaders(res);
});

test('validateWrappedReport recursively rejects path-like keys and non-allowlisted receipt properties', () => {
  for (const key of ['canonicalPath', 'filePath', 'absPath', 'sourcePath', 'localPath', 'cwd']) {
    const nestedObj = { ...report, extraNested: { deep: [{ [key]: '/Users/dev/secret' }] } };
    assert.throws(() => validateWrappedReport(nestedObj), /PRIVACY_VIOLATION_FORBIDDEN_KEY/);
  }
  const unexpectedReceiptKey = {
    ...report,
    receipt: { ...report.receipt, sources: [{ candidateId: 'rec_01', unexpectedExtra: 'nope' }] },
  };
  assert.throws(() => validateWrappedReport(unexpectedReceiptKey), /INVALID_RECEIPT_SOURCE_KEY/);
  assert.equal(validateWrappedReport(report), report);
});

test('buildShareCardData omits exact dates and clock times by default and includes them only when opted in', () => {
  const partialReport = getDemoReport('partial');
  const defaults = defaultShareOptions(partialReport);
  assert.equal(defaults.includeWindowLabel, false);

  const defaultCard = buildShareCardData(partialReport, defaults);
  assert.equal(defaultCard.windowLabel, null);
  assert.doesNotMatch(defaultCard.altText, /\b\d{4}-\d{2}-\d{2}\b/);
  assert.doesNotMatch(defaultCard.altText, /\b\d{2}:\d{2}\b/);
  assert.ok(defaultCard.altText.includes(String(partialReport.year)));

  const optedInCard = buildShareCardData(partialReport, { ...defaults, includeWindowLabel: true });
  assert.equal(optedInCard.windowLabel, partialReport.capturedWindow.titleLabel.toUpperCase());
  assert.ok(optedInCard.altText.includes(partialReport.helicorder.textEquivalent));
});

test('one-click consent: only countWords === true counts, the retired consent route is gone, Start without stays metadata', async t => {
  const seen: Array<true | undefined> = [];
  const { api, session } = await fixture(t, {
    onExecuteScan: async (_request, _onProgress, _signal, content) => {
      seen.push(content);
      return report;
    },
  });
  const { sessionToken, contentUi } = await session();
  assert.equal(contentUi, true);
  const call = (path: string, body: unknown = {}) => api(path, sessionToken, JSON.stringify(body));
  const scan = { planId: plan.planId, candidateIds: ['rec_01'] };
  assert.equal((await call('/api/scan', { ...scan, deferForContentConsent: true })).status, 400);
  assert.equal((await call('/api/content/consent', { planId: plan.planId, count: true })).status, 404);
  assert.equal((await call('/api/content/sample')).status, 200);
  assert.deepEqual(seen, []);
  assert.equal((await call('/api/scan', { ...scan, countWords: false })).status, 202);
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.deepEqual(seen, [undefined]);
  assert.ok(!JSON.parse((await call('/api/report')).body).content);
  assert.equal((await call('/api/scan', { ...scan, countWords: true })).status, 409);
});

test('phrase review consumes the draft and a veto removes kept component words and containing phrases', () => {
  const draft = getDemoReport('night-owl');
  const term = (value: string) => ({ term: value, count: 20, sessions: 8, days: 5 });
  draft.content!.private = {
    localOnly: true, reviewRequired: true,
    phrases: [term('cobalt boundary'), term('cobalt boundary check'), term('parser cleanup')],
    words: [{ ...term('boundary'), agentCountAtMost: 0, g2: 20 }],
    openers: [term('cobalt')],
  };
  assert.equal(JSON.parse(serializeExport(draft)).content.private, undefined);
  const review = new PhraseReview();
  const clean = review.take(draft);
  assert.equal(draft.content?.private, undefined);
  const chips = review.list();
  assert.ok(chips.every(chip => chip.state === 'hidden' && !('term' in chip)));
  assert.equal(review.keep(chips[0]!.id), false);
  for (const chip of chips) { review.reveal(chip.id); review.keep(chip.id); }
  assert.equal(review.hide(chips[0]!.id), true);
  assert.equal(review.reveal(chips[0]!.id), null);
  assert.equal(review.keep(chips[0]!.id), false);
  const kept = review.withKept(clean).content?.private;
  assert.deepEqual(JSON.parse(serializeExport(clean, kept)).content.private, {
    localOnly: true, reviewRequired: true, phrases: [term('parser cleanup')], words: [], openers: [],
  });
});

test('shareable lexicon counts require per-stat selection and swears require a separate toggle', () => {
  const demo = getDemoReport('night-owl');
  const base = { ...defaultShareOptions(demo), selectedStatIds: [] };
  const opt = { ...base, selectedContentStatIds: ['content-please', 'content-swear-strong'] };
  const off = buildShareCardData(demo, base);
  assert.equal(off.stats.length, 0);
  const partial = buildShareCardData(demo, opt);
  assert.deepEqual(partial.stats.map(s => s.label), ['Please']);
  const card = buildShareCardData(demo, { ...opt, includeCensoredSwears: true });
  assert.equal(card.stats.length, 2);
  assert.match(card.stats[1]!.label, /f\*\*\*/);
  assert.doesNotMatch(JSON.stringify(card), /\bfuck\b|rawBytesPersisted|localOnly|still failing/);
});
