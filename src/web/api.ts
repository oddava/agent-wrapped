/**
 * Loopback API client.
 *
 * Handshake: the CLI opens http://127.0.0.1:<port>/#token=<bootstrap>. We read the
 * fragment once, scrub it from the address bar and history immediately, and trade
 * it for a session token held only in this module's memory (never storage, never
 * a cookie). Every call is a same-origin POST with an explicit Bearer header and
 * no credentials, so nothing ambient can ride along.
 */
import type {
  ApiScanRequest,
  ApiSessionResponse,
  ApiStatusResponse,
  ScanLifecycleState,
  WrappedReport,
} from '../report/types.js';
import { isPlainObject, validateDiscoveryPlan, validateWrappedReport } from '../report/validators.js';

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const STATES = new Set<ScanLifecycleState>(['awaiting-consent', 'scanning', 'ready', 'cancelled', 'error']);

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

/** Read and immediately scrub `#token=…`. Returns null if absent or malformed. */
export function takeBootstrapToken(): string | null {
  const hash = window.location.hash;
  if (!hash) return null;
  // Scrub first, validate second: the token must not linger even if it's junk.
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  } catch {
    window.location.hash = '';
  }
  const m = /^#token=([A-Za-z0-9_-]{43})$/.exec(hash);
  return m ? m[1]! : null;
}

async function post(path: string, token: string, body: unknown): Promise<unknown> {
  if (!TOKEN_RE.test(token)) throw new ApiError('INVALID_TOKEN', 0);
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      mode: 'same-origin',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new ApiError('NETWORK_UNREACHABLE', 0);
  }
  let json: unknown = null;
  const text = await res.text();
  if (text.length > 0) {
    try {
      json = JSON.parse(text);
    } catch {
      throw new ApiError('MALFORMED_RESPONSE', res.status);
    }
  }
  if (!res.ok) {
    const code = isPlainObject(json) && typeof json['errorCode'] === 'string' ? (json['errorCode'] as string) : `HTTP_${res.status}`;
    throw new ApiError(code.slice(0, 48), res.status);
  }
  return json;
}

function count(v: unknown): number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0;
}
function shortStr(v: unknown): string | null {
  return typeof v === 'string' && v.length <= 64 ? v : null;
}

function parseStatus(raw: unknown): ApiStatusResponse {
  if (!isPlainObject(raw)) throw new ApiError('MALFORMED_STATUS', 200);
  const state = raw['state'];
  if (typeof state !== 'string' || !STATES.has(state as ScanLifecycleState)) throw new ApiError('MALFORMED_STATUS', 200);
  const p = isPlainObject(raw['progress']) ? raw['progress'] : {};
  const out: ApiStatusResponse = {
    state: state as ScanLifecycleState,
    progress: {
      currentHarness: shortStr(p['currentHarness']),
      channelLabel: shortStr(p['channelLabel']),
      filesDone: count(p['filesDone']),
      filesTotal: count(p['filesTotal']),
      eventsProcessed: count(p['eventsProcessed']),
    },
  };
  if (p['label'] === 'Counting words…') out.progress.label = 'Counting words…';
  const code = shortStr(raw['errorCode']);
  if (code) out.errorCode = code;
  return out;
}

export class LocalApi {
  #token: string;

  private constructor(token: string) {
    this.#token = token;
  }

  /** Exchange the one-shot bootstrap token for a session. */
  static async open(bootstrap: string): Promise<{ api: LocalApi; session: ApiSessionResponse }> {
    const raw = await post('/api/session', bootstrap, {});
    if (!isPlainObject(raw)) throw new ApiError('MALFORMED_SESSION', 200);
    const token = raw['sessionToken'];
    const mode = raw['mode'];
    if (typeof token !== 'string' || !TOKEN_RE.test(token)) throw new ApiError('MALFORMED_SESSION', 200);
    if (mode !== 'local' && mode !== 'demo') throw new ApiError('MALFORMED_SESSION', 200);
    const plan = validateDiscoveryPlan(raw['plan']);
    const session: ApiSessionResponse = {
      sessionToken: '[held in memory]',
      mode,
      plan,
      demoReportReady: raw['demoReportReady'] === true,
      // only an explicit `true` turns the browser content flow on; anything else means no /api/content/* request
      contentUi: raw['contentUi'] === true,
    };
    const demoId = raw['demoProfileId'];
    if (typeof demoId === 'string') session.demoProfileId = demoId as ApiSessionResponse['demoProfileId'];
    return { api: new LocalApi(token), session };
  }

  async scan(req: ApiScanRequest): Promise<ApiStatusResponse> {
    return parseStatus(await post('/api/scan', this.#token, req));
  }
  async status(): Promise<ApiStatusResponse> {
    return parseStatus(await post('/api/status', this.#token, {}));
  }
  async report(): Promise<WrappedReport> {
    return validateWrappedReport(await post('/api/report', this.#token, {}));
  }

  // ---- the content chapter (production/content-analysis/API.md). Called only when the session says contentUi: true.

  /** Sample counts from the fictional profile (no source files are opened). */
  async contentSample(): Promise<unknown> {
    const raw = await post('/api/content/sample', this.#token, {});
    return isPlainObject(raw) && isPlainObject(raw['content']) ? raw['content'] : null;
  }
  /** Raw authenticated POST for the phrase review (src/web/film/content-api.js validates nothing it doesn't render). */
  async contentJson(path: '/api/content/phrases', body: unknown): Promise<unknown> {
    return post(path, this.#token, body);
  }
  async contentForget(): Promise<void> {
    await post('/api/content/forget', this.#token, {});
  }
  async cancel(): Promise<void> {
    await post('/api/cancel', this.#token, {});
  }
  async close(): Promise<void> {
    try {
      await post('/api/close', this.#token, {});
    } finally {
      this.#token = '';
    }
  }
}

/** Human words for the codes a person might actually see. */
export function explainError(e: unknown): string {
  const code = e instanceof ApiError ? e.code : e instanceof Error ? e.message : 'UNKNOWN';
  switch (code) {
    case 'INVALID_TOKEN':
    case 'HTTP_401':
      return 'This link has expired or was already used. Links are single-use and only live for two minutes, on purpose.';
    case 'NETWORK_UNREACHABLE':
      return 'Can’t reach the local coauthored process. It may have timed out or been closed in the terminal.';
    case 'SERVER_CLOSED':
      return 'The local server has already shut down.';
    case 'SCAN_FAILED':
      return 'The read-out hit a problem it couldn’t recover from. The partial data was discarded.';
    case 'FORBIDDEN_ORIGIN':
    case 'FORBIDDEN_AUTHORITY':
      return 'The request came from somewhere unexpected, so the server refused it. Open the exact link the terminal printed.';
    default:
      return `Something went sideways (${code.slice(0, 40)}).`;
  }
}
