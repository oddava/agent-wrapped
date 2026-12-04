import type { NormalizedAgentRequest } from '../ingest/types.js';
import { modelKey, normalizeModelId } from './models.js';

export const PRICING_CATALOG_DATE = '2026-12-03';

// Rates are integer thousandths of a micro-dollar per token (USD per billion tokens).
type Rates = readonly [input: number, output: number, read?: number, writeShort?: number, writeLong?: number];
interface Tariff {
  provider: string;
  source: string;
  rates: Rates;
  long?: { above: number; rates: Rates };
  effectiveFrom?: string;
  effectiveUntil?: string;
  peak?: Rates;
}

const anthropic = 'https://platform.claude.com/docs/en/about-claude/pricing';
const openai = 'https://developers.openai.com/api/docs/pricing';
const google = 'https://aistudio.google.com/docs/pricing';
const deepseek = 'https://api-docs.deepseek.com/quick_start/pricing/';

export const PRICING_CATALOG: Readonly<Record<string, Tariff>> = {
  'claude-opus-4': { provider: 'anthropic', source: anthropic, rates: [15000, 75000, 1500, 18750, 30000] },
  'claude-opus-4.1': { provider: 'anthropic', source: anthropic, rates: [15000, 75000, 1500, 18750, 30000] },
  'claude-opus-4.5': { provider: 'anthropic', source: anthropic, rates: [5000, 25000, 500, 6250, 10000] },
  'claude-opus-4.6': { provider: 'anthropic', source: anthropic, rates: [5000, 25000, 500, 6250, 10000] },
  'claude-opus-5.5': { provider: 'anthropic', source: anthropic, rates: [4000, 20000, 200, 5000, 8000] },
  'claude-sonnet-4': { provider: 'anthropic', source: anthropic, rates: [3000, 15000, 300, 3750, 6000], long: { above: 200000, rates: [6000, 22500, 600, 7500, 12000] } },
  'claude-sonnet-4.5': { provider: 'anthropic', source: anthropic, rates: [3000, 15000, 300, 3750, 6000], long: { above: 200000, rates: [6000, 22500, 600, 7500, 12000] } },
  'claude-sonnet-4.6': { provider: 'anthropic', source: anthropic, rates: [3000, 15000, 300, 3750, 6000] },
  'claude-sonnet-5': { provider: 'anthropic', source: anthropic, rates: [2000, 10000, 200, 2500, 4000] },
  'claude-sonnet-5.5': { provider: 'anthropic', source: anthropic, rates: [2000, 10000, 100, 2500, 4000] },
  'claude-haiku-4.5': { provider: 'anthropic', source: anthropic, rates: [1000, 5000, 100, 1250, 2000] },
  'claude-haiku-5.5': { provider: 'anthropic', source: anthropic, rates: [100, 500, 10, 125, 200], long: { above: 100000, rates: [500, 2500, 50, 625, 1000] } },
  'gpt-5-codex': { provider: 'openai', source: 'https://developers.openai.com/api/docs/models/gpt-5-codex', rates: [1250, 10000, 125] },
  'gpt-5.2-codex': { provider: 'openai', source: 'https://developers.openai.com/api/docs/models/gpt-5.2-codex', rates: [1750, 14000, 175] },
  'gpt-5.3-codex': { provider: 'openai', source: 'https://developers.openai.com/api/docs/models/gpt-5.3-codex', rates: [1750, 14000, 175] },
  'gpt-5.4': { provider: 'openai', source: openai, rates: [2500, 15000, 250], long: { above: 272000, rates: [5000, 22500, 500] } },
  'gpt-5.5': { provider: 'openai', source: 'https://developers.openai.com/api/docs/models/gpt-5.5', rates: [5000, 30000, 500], long: { above: 272000, rates: [10000, 45000, 1000] } },
  'gpt-6.1-sol': { provider: 'openai', source: openai, rates: [2000, 10000, 100, 2500, 5000] },
  'gpt-6.2-sol': { provider: 'openai', source: openai, rates: [2000, 10000, 100, 2500, 5000] },
  o3: { provider: 'openai', source: openai, rates: [2000, 8000, 500], effectiveFrom: '2025-06-10' },
  'o3-launch-rate': { provider: 'openai', source: 'https://community.openai.com/t/o3-is-80-cheaper-and-introducing-o3-pro/1284925', rates: [10000, 40000, 2500], effectiveFrom: '2025-04-16', effectiveUntil: '2025-06-10' },
  'o4-mini': { provider: 'openai', source: 'https://developers.openai.com/api/docs/models/o4-mini', rates: [1100, 4400, 275] },
  'gemini-2.5-pro': { provider: 'google', source: google, rates: [1250, 10000, 125], long: { above: 200000, rates: [2500, 15000, 250] } },
  'gemini-2.5-flash': { provider: 'google', source: google, rates: [300, 2500, 30] },
  'gemini-3-flash-preview': { provider: 'google', source: google, rates: [500, 3000, 50] },
  'gemini-3.1-pro-preview': { provider: 'google', source: google, rates: [2000, 12000, 200], long: { above: 200000, rates: [4000, 18000, 400] } },
  'gemini-4-neon': { provider: 'google', source: 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/', rates: [3000, 15000, 150] },
  'deepseek-v3.2-exp': { provider: 'deepseek', source: 'https://api-docs.deepseek.com/news/news250929/', rates: [280, 420, 28], effectiveFrom: '2025-09-29T10:00:00Z', effectiveUntil: '2025-12-01' },
  'deepseek-v3.2': { provider: 'deepseek', source: 'https://api-docs.deepseek.com/news/news251201/', rates: [280, 420, 28] },
  'deepseek-v4-pro': { provider: 'deepseek', source: deepseek, rates: [660, 1980, 22], peak: [1320, 3960, 44], effectiveFrom: '2026-08-16T16:00:00Z' },
  'deepseek-flash': { provider: 'deepseek', source: deepseek, rates: [150, 600, 3], peak: [300, 1200, 6], effectiveFrom: '2026-09-10T04:00:00Z' },
  'gpt-oss-120b': { provider: 'together', source: 'https://www.together.ai/models/gpt-oss-120b', rates: [150, 600] },
};

const CHINA_HOLIDAYS_2026 = [
  ['01-01', '01-03'], ['02-15', '02-23'], ['04-04', '04-06'], ['05-01', '05-05'],
  ['06-19', '06-21'], ['09-25', '09-27'], ['10-01', '10-07'],
];

function isDeepSeekPeak(ts: number): boolean {
  const date = new Date(ts);
  const hour = date.getUTCHours();
  if (date.getUTCDay() === 0 || date.getUTCDay() === 6 || !((hour >= 1 && hour < 4) || (hour >= 6 && hour < 10))) return false;
  const civilDay = new Date(ts + 8 * 3_600_000).toISOString().slice(5, 10);
  return !CHINA_HOLIDAYS_2026.some(([start, end]) => civilDay >= start! && civilDay <= end!);
}

type PriceRequest = Pick<NormalizedAgentRequest, 'inputUncached' | 'cacheRead' | 'cacheWrite5m' | 'cacheWrite1h' | 'output' | 'modelId' | 'provider'>
  & { tsMs?: number; cacheWrite30m?: number; cacheWrite12h?: number };

export function priceRequest(request: PriceRequest) {
  let id = modelKey(request.modelId);
  const ts = request.tsMs ?? Date.parse(PRICING_CATALOG_DATE);
  if (!Number.isFinite(ts)) return null;
  if (id === 'o3' && ts < Date.parse('2025-06-10')) id = 'o3-launch-rate';
  if (id === 'deepseek-chat' || id === 'deepseek-reasoner') {
    if (ts >= Date.parse('2025-12-01') && ts < Date.parse('2026-04-24')) id = 'deepseek-v3.2';
    else if (ts >= Date.parse('2025-09-29T10:00:00Z') && ts < Date.parse('2025-12-01')) id = 'deepseek-v3.2-exp';
  }
  const tariff = Object.hasOwn(PRICING_CATALOG, id) ? PRICING_CATALOG[id] : undefined;
  if (!tariff) return null;
  const provider = request.provider.trim().toLowerCase();
  const directProvider = ({ 'google-ai': 'google', gemini: 'google' } as Record<string, string>)[provider] ?? provider;
  if (directProvider !== tariff.provider) return null;
  const from = tariff.effectiveFrom ?? normalizeModelId(id).releaseDate;
  if ((from && ts < Date.parse(from)) || (tariff.effectiveUntil && ts >= Date.parse(tariff.effectiveUntil))) return null;
  const usesOpenAiWrites = id === 'gpt-6.1-sol' || id === 'gpt-6.2-sol';
  if (usesOpenAiWrites && (request.cacheWrite5m || request.cacheWrite1h)) return null;
  if (!usesOpenAiWrites && (request.cacheWrite30m || request.cacheWrite12h)) return null;
  const short = usesOpenAiWrites ? request.cacheWrite30m ?? 0 : request.cacheWrite5m;
  const long = usesOpenAiWrites ? request.cacheWrite12h ?? 0 : request.cacheWrite1h;
  const tokens = [request.inputUncached, request.output, request.cacheRead, short, long];
  if (!tokens.every((value) => Number.isSafeInteger(value) && value >= 0)) return null;
  const input = request.inputUncached + request.cacheRead + short + long;
  if (tariff.peak && new Date(ts).getUTCFullYear() !== 2026) return null;
  const rates = tariff.long && input > tariff.long.above ? tariff.long.rates
    : tariff.peak && isDeepSeekPeak(ts) ? tariff.peak : tariff.rates;
  let actualMilliMicros = 0n;
  for (const [i, count] of tokens.entries()) {
    const rate = rates[i];
    if (count && rate === undefined) return null;
    actualMilliMicros += BigInt(count) * BigInt(rate ?? 0);
  }
  const inputTokens = BigInt(request.inputUncached) + BigInt(request.cacheRead) + BigInt(short) + BigInt(long);
  const noCacheMilliMicros = inputTokens * BigInt(rates[0]) + BigInt(request.output) * BigInt(rates[1]);
  return { actualMilliMicros, noCacheMilliMicros, netSavingsMilliMicros: noCacheMilliMicros - actualMilliMicros };
}

export const milliMicrosToUsd = (amount: bigint): number => Number(amount) / 1_000_000_000;

export function computePricing<T extends PriceRequest>(requests: readonly T[], measured: (request: T) => boolean = () => true) {
  let actualMilliMicros = 0n, noCacheMilliMicros = 0n, pricedRequestCount = 0;
  for (const request of requests) {
    const price = measured(request) ? priceRequest(request) : null;
    if (!price) continue;
    actualMilliMicros += price.actualMilliMicros;
    noCacheMilliMicros += price.noCacheMilliMicros;
    pricedRequestCount++;
  }
  return {
    actualMilliMicros, noCacheMilliMicros, netSavingsMilliMicros: noCacheMilliMicros - actualMilliMicros,
    actualEquivalentUsd: milliMicrosToUsd(actualMilliMicros),
    noCacheCounterfactualUsd: pricedRequestCount ? milliMicrosToUsd(noCacheMilliMicros) : null,
    netSavingsUsd: pricedRequestCount ? milliMicrosToUsd(noCacheMilliMicros - actualMilliMicros) : null,
    unpricedRequestCount: requests.length - pricedRequestCount,
    pricedRequestCount, pricedCoverageShare: requests.length ? pricedRequestCount / requests.length : 0,
  };
}
