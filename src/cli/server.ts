import { buildDemoContent } from '../analytics/content/demo-corpus.js';
import { PhraseReview } from './phrase-review.js';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { createServer, STATUS_CODES } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join } from 'node:path';
import type {
  ApiScanRequest,
  ApiSessionResponse,
  ApiStatusResponse,
  DemoProfileId,
  DiscoveryPlan,
  WrappedReport,
} from '../report/types.js';
import {
  assertNoPollutedKeys,
  isPlainObject,
  validateApiScanRequest,
  validateDiscoveryPlan,
  validateWrappedReport,
} from '../report/validators.js';

export interface LocalServerOptions {
  staticDir: string;
  mode: 'local' | 'demo';
  demoProfileId?: DemoProfileId;
  plan: DiscoveryPlan;
  port?: number;
  bootstrapTtlMs?: number;
  idleTtlMs?: number;
  absoluteTtlMs?: number;
  onExecuteScan: (
    request: ApiScanRequest,
    onProgress: (progress: ApiStatusResponse['progress']) => void,
    signal: AbortSignal,
    content?: true,
  ) => Promise<WrappedReport>;
  initialDemoReport?: WrappedReport;
  onClose?: () => void;
}

export interface LocalServer {
  readonly port: number;
  readonly launchUrl: string;
  readonly closed: Promise<void>;
  close(): Promise<void>;
  reissueBootstrapToken(): string;
}

const LOOPBACK = '127.0.0.1';
const TOKEN_BYTES = 32;
const BODY_LIMIT = 8 * 1024;
const REPORT_LIMIT = 16 * 1024 * 1024;
// The browser content UI: word counting chosen with the one-click start (scan request `countWords`), word stats in the
// film, and the phrase routes. In local mode the worker strips phrase candidates, so /api/content/phrases lists [].
const BROWSER_CONTENT_UI = true;
const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; style-src-attr 'none'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self'; object-src 'none'; frame-ancestors 'none'; frame-src 'none'; worker-src 'none'; media-src 'none'; manifest-src 'none'; base-uri 'none'; form-action 'none'",
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-DNS-Prefetch-Control': 'off',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cache-Control': 'no-store',
};
const MEDIA_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.woff2', 'font/woff2'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.ico', 'image/x-icon'],
  // The film's score: fetched with fetch() and decoded by Web Audio, so media-src stays 'none'.
  ['.ogg', 'audio/ogg'],
]);
const API_PATHS = new Set(['/api/session', '/api/scan', '/api/status', '/api/report', '/api/cancel', '/api/close',
  '/api/content/sample', '/api/content/phrases', '/api/content/forget']);
// /api/scan accepts exactly these keys. `countWords` (required, strict boolean; see validateApiScanRequest) is the
// word-count choice, made with the same click that starts the scan; there is no separate consent round trip.
const SCAN_KEYS = new Set(['planId', 'candidateIds', 'investigatorInitials', 'countWords']);
const EMPTY_PROGRESS: ApiStatusResponse['progress'] = {
  currentHarness: null,
  channelLabel: null,
  filesDone: 0,
  filesTotal: 0,
  eventsProcessed: 0,
};

function loadStaticFiles(directory: string): ReadonlyMap<string, { contentType: string; bytes: Buffer }> {
  const files = new Map<string, { contentType: string; bytes: Buffer }>();

  function visit(dir: string, prefix: string): void {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const absPath = join(dir, entry.name);
      const urlPath = `${prefix}/${encodeURIComponent(entry.name)}`;
      if (entry.isDirectory()) {
        visit(absPath, urlPath);
      } else if (entry.isFile()) {
        const contentType = MEDIA_TYPES.get(extname(entry.name));
        if (contentType) files.set(urlPath, { contentType, bytes: readFileSync(absPath) });
      }
    }
  }

  if (!lstatSync(directory).isDirectory()) throw new Error('INVALID_STATIC_DIRECTORY');
  visit(realpathSync(directory), '');
  const index = files.get('/index.html');
  if (index) files.set('/', index);
  if (!files.has('/favicon.ico')) {
    const faviconSvg = files.get('/favicon.svg');
    if (faviconSvg) files.set('/favicon.ico', faviconSvg);
  }
  return files;
}

function singleHeader(request: IncomingMessage, name: string): string | undefined {
  const values = request.headersDistinct[name];
  return values?.length === 1 ? values[0] : undefined;
}

function matchesBearer(request: IncomingMessage, token: Buffer): boolean {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(singleHeader(request, 'authorization') ?? '');
  if (!match?.[1]) return false;
  const bytes = Buffer.from(match[1], 'base64url');
  return bytes.length === TOKEN_BYTES && bytes.toString('base64url') === match[1] && timingSafeEqual(bytes, token);
}

class BodyError extends Error {
  constructor(readonly status: number, code: string) {
    super(code);
  }
}

async function readJsonBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  const tooLarge = new BodyError(413, 'BODY_TOO_LARGE');
  if (Number(singleHeader(request, 'content-length')) > BODY_LIMIT) throw tooLarge;

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false }) as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > BODY_LIMIT) throw tooLarge;
    chunks.push(chunk);
  }

  const body: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, size)));
  assertNoPollutedKeys(body);
  if (!isPlainObject(body)) throw new Error('INVALID_BODY');
  return body;
}

function serializeReport(report: WrappedReport): string {
  const json = JSON.stringify(validateWrappedReport(report));
  if (Buffer.byteLength(json) > REPORT_LIMIT) throw new Error('REPORT_TOO_LARGE');
  return json;
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

function reject(response: ServerResponse, status: number, errorCode: string, allow?: string): void {
  response.setHeader('Connection', 'close');
  if (allow) response.setHeader('Allow', allow);
  sendJson(response, status, { errorCode });
}

export function reissueBootstrapToken(server: LocalServer): string {
  return server.reissueBootstrapToken();
}

export async function startLocalServer(options: LocalServerOptions): Promise<LocalServer> {
  const {
    mode, demoProfileId, onExecuteScan, onClose,
    bootstrapTtlMs = 120_000, idleTtlMs = 15 * 60_000, absoluteTtlMs = 60 * 60_000,
  } = options;
  const files = loadStaticFiles(options.staticDir);
  const plan = validateDiscoveryPlan(options.plan);
  const allowedIds = new Set(plan.candidates.map(({ candidateId }) => candidateId));
  const harnessLabels = new Set(plan.candidates.flatMap(({ harness, displayName }) => [harness, displayName]));
  const channelLabels = new Set(plan.candidates.map(({ channelLabel }) => channelLabel));

  const review = new PhraseReview();
  let demoSource = mode === 'demo' ? options.initialDemoReport : undefined;
  let report: WrappedReport | undefined;
  let status: ApiStatusResponse = { state: 'awaiting-consent', progress: EMPTY_PROGRESS };
  let scan: AbortController | undefined;
  let bootstrap: Buffer | undefined;
  let session: Buffer | undefined;
  let bootstrapDeadline = 0;
  let idleDeadline = 0;
  let absoluteDeadline = 0;
  let bootstrapTimer: NodeJS.Timeout | undefined;
  let idleTimer: NodeJS.Timeout | undefined;
  let absoluteTimer: NodeJS.Timeout | undefined;
  let forceCloseTimer: NodeJS.Timeout | undefined;
  let closing = false;
  let port = 0;
  let authority = '';
  let origin = '';

  const server = createServer({
    requireHostHeader: false,
    headersTimeout: 10_000,
    requestTimeout: 15_000,
    connectionsCheckingInterval: 1_000,
  });
  server.maxConnections = 32;
  server.setTimeout(15_000);
  const closed = new Promise<void>((resolve) => {
    server.once('close', () => {
      clearTimeout(forceCloseTimer);
      resolve();
      onClose?.();
    });
  });

  function clearBootstrap(): void {
    clearTimeout(bootstrapTimer);
    bootstrap?.fill(0);
    bootstrap = undefined;
  }

  function cancelScan(): void {
    const active = scan;
    scan = undefined;
    active?.abort();
  }

  function clearSession(): void {
    clearTimeout(idleTimer);
    session?.fill(0);
    session = undefined;
    report = undefined;
    review.clear();
    status = { state: 'awaiting-consent', progress: EMPTY_PROGRESS };
    cancelScan();
  }

  function close(): Promise<void> {
    if (!closing) {
      closing = true;
      clearTimeout(absoluteTimer);
      clearBootstrap();
      clearSession();
      demoSource = undefined;
      server.close();
      server.closeIdleConnections();
      forceCloseTimer = setTimeout(() => server.closeAllConnections(), 250);
      forceCloseTimer.unref();
    }
    return closed;
  }

  function launchUrl(): string {
    return bootstrap ? `${origin}/#token=${bootstrap.toString('base64url')}` : `${origin}/`;
  }

  function issueBootstrap(): string {
    if (closing || performance.now() >= absoluteDeadline) throw new Error('SERVER_CLOSED');
    clearBootstrap();
    clearSession();
    if (demoSource) {
      installReport(demoSource);
      demoSource = report;
      status = { state: 'ready', progress: EMPTY_PROGRESS };
    }
    bootstrap = randomBytes(TOKEN_BYTES);
    bootstrapDeadline = performance.now() + bootstrapTtlMs;
    bootstrapTimer = setTimeout(clearBootstrap, bootstrapTtlMs);
    return launchUrl();
  }

  function refreshIdle(): void {
    clearTimeout(idleTimer);
    idleDeadline = performance.now() + idleTtlMs;
    idleTimer = setTimeout(() => void close(), idleTtlMs);
  }

  const count = (value: number): number => Number.isSafeInteger(value) && value >= 0 ? value : 0;

  function installReport(value: WrappedReport): void {
    serializeReport(value);
    report = review.take(value);
  }

  function forgetContent(): void {
    review.clear();
    if (!report?.content) return;
    const { content: _, ...metadata } = report;
    const { content: __, ...receipt } = metadata.receipt;
    report = { ...metadata, receipt };
    if (mode === 'demo') demoSource = report;
  }

  function beginScan(response: ServerResponse, request: ApiScanRequest, content?: true): void {
    scan = new AbortController();
    status = { state: 'scanning', progress: content ? { ...EMPTY_PROGRESS, label: 'Counting words…' } : EMPTY_PROGRESS };
    sendJson(response, 202, status);
    void executeScan(request, scan, content);
  }

  async function executeScan(request: ApiScanRequest, controller: AbortController, content?: true): Promise<void> {
    try {
      const result = await onExecuteScan(request, (progress) => {
        if (scan !== controller) return;
        status = {
          state: 'scanning',
          progress: {
            currentHarness: progress.currentHarness && harnessLabels.has(progress.currentHarness) ? progress.currentHarness : null,
            channelLabel: progress.channelLabel && channelLabels.has(progress.channelLabel) ? progress.channelLabel : null,
            filesDone: count(progress.filesDone),
            filesTotal: count(progress.filesTotal),
            eventsProcessed: count(progress.eventsProcessed),
            ...(content ? { label: 'Counting words…' as const } : {}),
          },
        };
      }, controller.signal, content);
      if (scan !== controller) return;
      installReport(result);
      if (mode === 'local' && !content) forgetContent();
      status = { state: 'ready', progress: status.progress };
    } catch {
      if (scan === controller) status = { state: 'error', progress: status.progress, errorCode: 'SCAN_FAILED' };
    } finally {
      if (scan === controller) scan = undefined;
    }
  }

  function validTarget(request: IncomingMessage): boolean {
    return request.socket.remoteAddress === LOOPBACK && singleHeader(request, 'host') === authority &&
      !['x-forwarded-host', 'x-forwarded-port', 'x-forwarded-proto', 'forwarded'].some((name) => name in request.headersDistinct) &&
      request.url?.startsWith('/') === true && !request.url.startsWith('//') && !request.url.includes('\\');
  }

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.setHeader(name, value);
    if (!validTarget(request)) return reject(response, 403, 'FORBIDDEN_AUTHORITY');
    if (closing || performance.now() >= absoluteDeadline) return reject(response, 503, 'SERVER_CLOSED');
    if ('expect' in request.headersDistinct) return reject(response, 417, 'EXPECTATION_FAILED');

    const path = request.url!;
    if (!BROWSER_CONTENT_UI && path.startsWith('/api/content/')) return reject(response, 404, 'NOT_FOUND');
    if (!path.startsWith('/api/')) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return reject(response, 405, 'METHOD_NOT_ALLOWED', 'GET, HEAD');
      }
      const file = files.get(path);
      if (!file || 'service-worker' in request.headersDistinct) return reject(response, 404, 'NOT_FOUND');
      response.writeHead(200, { 'Content-Type': file.contentType, 'Content-Length': file.bytes.length });
      response.end(request.method === 'HEAD' ? undefined : file.bytes);
      return;
    }

    if (request.method !== 'POST') return reject(response, 405, 'METHOD_NOT_ALLOWED', 'POST');
    if (singleHeader(request, 'origin') !== origin || singleHeader(request, 'sec-fetch-site') !== 'same-origin') {
      return reject(response, 403, 'FORBIDDEN_ORIGIN');
    }
    if (!/^application\/json(?:\s*;.*)?$/i.test(singleHeader(request, 'content-type') ?? '')) {
      return reject(response, 415, 'UNSUPPORTED_MEDIA_TYPE');
    }
    if (!API_PATHS.has(path)) return reject(response, 404, 'NOT_FOUND');

    const isBootstrap = path === '/api/session';
    const token = isBootstrap ? bootstrap : session;
    const currentToken = () => isBootstrap ? bootstrap : session;
    const expired = () => performance.now() >= Math.min(isBootstrap ? bootstrapDeadline : idleDeadline, absoluteDeadline);
    if (!token || expired() || !matchesBearer(request, token)) return reject(response, 401, 'INVALID_TOKEN');

    let body: Record<string, unknown>;
    let scanRequest: ApiScanRequest | undefined;
    try {
      body = await readJsonBody(request);
      if (path === '/api/scan') {
        scanRequest = validateApiScanRequest(body, plan.planId, allowedIds);
        if (Object.keys(body).some((key) => !SCAN_KEYS.has(key))) {
          throw new BodyError(400, 'INVALID_SCAN_REQUEST');
        }
      }
    } catch (error) {
      if (response.destroyed) return;
      if (error instanceof BodyError) return reject(response, error.status, error.message);
      return reject(response, 400, 'INVALID_REQUEST');
    }

    if (token !== currentToken() || expired()) return reject(response, 401, 'INVALID_TOKEN');
    if (isBootstrap) {
      clearBootstrap();
      session = randomBytes(TOKEN_BYTES);
      refreshIdle();
      const result: ApiSessionResponse = {
        sessionToken: session.toString('base64url'), mode, demoProfileId, plan, demoReportReady: mode === 'demo' && report !== undefined,
        contentUi: BROWSER_CONTENT_UI,
      };
      return sendJson(response, 200, result);
    }

    refreshIdle();
    switch (path) {
      case '/api/scan': {
        if (status.state === 'scanning') return sendJson(response, 202, status);
        const canStart = status.state === 'awaiting-consent' || status.state === 'cancelled' || status.state === 'error';
        if (!canStart || !scanRequest) return reject(response, 409, 'SCAN_NOT_AVAILABLE');
        // the choice travels with the scan request; only `=== true` counts, and never with the browser UI off
        if (scanRequest.countWords === true) {
          if (!BROWSER_CONTENT_UI) return reject(response, 404, 'NOT_FOUND');
          // demo mode never reads files: the choice is ignored there
          if (mode === 'local') return beginScan(response, scanRequest, true);
        }
        return beginScan(response, scanRequest);
      }
      case '/api/status':
        return sendJson(response, 200, status);
      case '/api/report':
        if (status.state !== 'ready' || report === undefined) return reject(response, 409, 'REPORT_NOT_READY');
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        response.end(serializeReport(review.withKept(report)));
        return;
      case '/api/content/sample': {
        if (Object.keys(body).length) return reject(response, 400, 'INVALID_SAMPLE_REQUEST');
        const { private: _, ...content } = buildDemoContent(demoProfileId ?? 'night-owl', plan.timezone);
        return sendJson(response, 200, { content });
      }
      case '/api/content/phrases': {
        if (!report?.content || status.state !== 'ready') return reject(response, 409, 'CONTENT_NOT_READY');
        const { action, id } = body;
        if ((action === 'list' || action === 'hide-all' || action === 'finalize') && Object.keys(body).length === 1) {
          if (action === 'list') return sendJson(response, 200, { candidates: review.list() });
          if (action === 'finalize') {
            review.finalize();
            return sendJson(response, 200, { ok: true });
          }
          review.clear();
          return sendJson(response, 200, { ok: true });
        }
        if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(id) || Object.keys(body).length !== 2) {
          return reject(response, 400, 'INVALID_PHRASE_REQUEST');
        }
        if (action === 'reveal') {
          const candidate = review.reveal(id);
          return candidate ? sendJson(response, 200, { candidate }) : reject(response, 404, 'PHRASE_NOT_FOUND');
        }
        if (action === 'keep') return review.keep(id) ? sendJson(response, 200, { ok: true }) : reject(response, 409, 'PHRASE_NOT_REVEALED');
        if (action === 'hide') return review.hide(id) ? sendJson(response, 200, { ok: true }) : reject(response, 404, 'PHRASE_NOT_FOUND');
        return reject(response, 400, 'INVALID_PHRASE_REQUEST');
      }
      case '/api/content/forget':
        if (Object.keys(body).length) return reject(response, 400, 'INVALID_FORGET_REQUEST');
        if (scan && status.progress.label) {
          cancelScan();
          status = { state: 'cancelled', progress: EMPTY_PROGRESS };
        }
        forgetContent();
        return sendJson(response, 200, { ok: true });
      case '/api/cancel':
        if (scan) {
          cancelScan();
          status = { state: 'cancelled', progress: status.progress };
        }
        return sendJson(response, 200, { ok: true });
      case '/api/close':
        response.setHeader('Connection', 'close');
        sendJson(response, 200, { ok: true });
        void close();
    }
  }

  function dispatch(request: IncomingMessage, response: ServerResponse): void {
    void handle(request, response).catch(() => {
      if (!response.headersSent && !response.destroyed) reject(response, 500, 'SERVER_ERROR');
      else response.destroy();
    });
  }

  server.on('request', dispatch);
  server.on('checkContinue', dispatch);
  server.on('checkExpectation', dispatch);
  const rawError = (code: number): string => [
    `HTTP/1.1 ${code} ${STATUS_CODES[code]}`,
    ...Object.entries(SECURITY_HEADERS).map(([name, value]) => `${name}: ${value}`),
    'Connection: close',
    'Content-Length: 0',
    '',
    '',
  ].join('\r\n');
  server.on('clientError', (error, socket) => {
    if (socket.writable && (error as NodeJS.ErrnoException).code !== 'ECONNRESET') socket.end(rawError(400));
    else socket.destroy();
  });
  server.on('upgrade', (request, socket) => socket.end(rawError(validTarget(request) ? 405 : 403)));
  server.on('connect', (request, socket) => socket.end(rawError(validTarget(request) ? 405 : 403)));

  await new Promise<void>((resolve, rejectListen) => {
    server.once('error', rejectListen);
    server.listen({ host: LOOPBACK, port: options.port ?? 0, exclusive: true }, () => {
      server.off('error', rejectListen);
      resolve();
    });
  });
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('INVALID_LISTENER_ADDRESS');
  port = address.port;
  authority = `${LOOPBACK}:${port}`;
  origin = `http://${authority}`;
  absoluteDeadline = performance.now() + absoluteTtlMs;
  absoluteTimer = setTimeout(() => void close(), absoluteTtlMs);
  issueBootstrap();

  return { port, get launchUrl() { return launchUrl(); }, closed, close, reissueBootstrapToken: issueBootstrap };
}
