import type { NormalizedAgentRequest } from '../ingest/types.js';

interface ModelMetadata {
  provider: string;
  family: string;
  displayName: string;
  contextWindowTokens: number | null;
  releaseDate?: string;
}

const models = new Map<string, ModelMetadata>();

function register(
  provider: string, family: string, id: string, displayName: string,
  contextWindowTokens: number | null, releaseDate?: string,
) {
  models.set(id, { provider, family, displayName, contextWindowTokens, ...(releaseDate ? { releaseDate } : {}) });
}

for (const [tier, version, window, release] of [
  ['opus', '4', 200_000, '2025-05-22'], ['opus', '4.1', 200_000, '2025-08-05'],
  ['opus', '4.5', 200_000, '2025-11-24'], ['opus', '4.6', 1_000_000, '2026-02-05'],
  ['sonnet', '4', 200_000, '2025-05-22'], ['sonnet', '4.5', 200_000, '2025-09-29'],
  ['sonnet', '4.6', 1_000_000, '2026-02-17'], ['sonnet', '5', 1_000_000, '2026-06-30'],
  ['haiku', '4.5', 200_000, '2025-10-15'], ['haiku', '5.5', 1_000_000, '2026-10-07'],
  ['opus', '5.5', 1_000_000, '2026-09-22'], ['sonnet', '5.5', 1_000_000, '2026-09-28'],
] as const) {
  register('anthropic', `claude-${tier}`, `claude-${tier}-${version}`,
    `Claude ${tier[0]!.toUpperCase()}${tier.slice(1)} ${version}`, window, release);
}

for (const [id, label, family, window, release] of [
  ['gpt-5-codex', 'GPT-5-Codex', 'gpt-codex', 400_000, '2025-09-15'],
  ['gpt-5.2-codex', 'GPT-5.2-Codex', 'gpt-codex', 400_000, '2025-12-18'],
  ['gpt-5.3-codex', 'GPT-5.3-Codex', 'gpt-codex', 400_000, '2026-02-05'],
  ['gpt-5.4', 'GPT-5.4', 'gpt-5', 1_050_000, '2026-03-05'],
  ['gpt-5.5', 'GPT-5.5', 'gpt-5', 1_050_000, '2026-04-23'],
  ['gpt-6.1-sol', 'GPT-6.1 Sol', 'gpt-sol', 1_050_000, '2026-09-29'],
  ['gpt-6.2-sol', 'GPT-6.2 Sol', 'gpt-sol', 1_050_000, '2026-11-17'],
  ['o3', 'OpenAI o3', 'openai-o', 200_000, '2025-04-16'],
  ['o4-mini', 'OpenAI o4-mini', 'openai-o', 200_000, '2025-04-16'],
] as const) register('openai', family, id, label, window, release);

register('google', 'gemini-pro', 'gemini-2.5-pro', 'Gemini 2.5 Pro', 1_048_576, '2025-06-17');
register('google', 'gemini-flash', 'gemini-2.5-flash', 'Gemini 2.5 Flash', 1_048_576, '2025-06-17');
register('google', 'gemini-flash', 'gemini-3-flash-preview', 'Gemini 3 Flash', 1_048_576, '2025-12-17');
register('google', 'gemini-pro', 'gemini-3.1-pro-preview', 'Gemini 3.1 Pro', 1_048_576, '2026-02-19');
register('google', 'gemini-neon', 'gemini-4-neon', 'Gemini 4 Neon', 1_048_576, '2026-11-18');
register('deepseek', 'deepseek', 'deepseek-v3.2-exp', 'DeepSeek V3.2-Exp', 131_072, '2025-09-29');
register('deepseek', 'deepseek', 'deepseek-v3.2', 'DeepSeek V3.2', 131_072, '2025-12-01');
register('deepseek', 'deepseek-pro', 'deepseek-v4-pro', 'DeepSeek V4 Pro', 1_048_576);
register('deepseek', 'deepseek-flash', 'deepseek-flash', 'DeepSeek Flash', 1_048_576);
register('together', 'gpt-oss', 'gpt-oss-120b', 'GPT-OSS 120B', 131_072, '2025-08-05');

const nativeProviders = new Set(['anthropic', 'openai', 'google', 'deepseek', 'together']);

// Called for every request; a year holds only a handful of distinct model strings.
const modelKeys = new Map<string, string>();

export function modelKey(raw: string): string {
  let key = modelKeys.get(raw);
  if (key === undefined) {
    key = computeModelKey(raw);
    if (modelKeys.size >= 4096) modelKeys.clear();
    modelKeys.set(raw, key);
  }
  return key;
}

function computeModelKey(raw: string): string {
  const id = raw.trim().toLowerCase()
    .replace(/^openrouter\//, '')
    .replace(/^(models\/|(?:anthropic|openai|google|deepseek|together)\/)/, '')
    .replace(/^(?:(?:us|eu|apac|global)\.)?anthropic\./, '')
    .replace(/-v\d+:\d+$/, '')
    .replace(/@(20\d{6})$/, '-$1')
    .replace(/(?:\[1m\]|-1m)$/, '')
    .replace(/-(?:20\d{2}-\d{2}-\d{2}|20\d{6})$/, '')
    .replace(/-latest$/, '');
  if (id === 'deepseek-v4-flash' || id === 'deepseek-v4.1-flash-1017') return 'deepseek-flash';
  if (id === 'deepseek-v4-pro-0813') return 'deepseek-v4-pro';
  return id.replace(/^(claude)-(opus|sonnet|haiku)-(\d+)-(\d+)$/, '$1-$2-$3.$4')
    .replace(/^claude-(\d+)[.-](\d+)-(opus|sonnet|haiku)$/, 'claude-$3-$1.$2')
    .replace(/^claude-(\d+)-(opus|sonnet|haiku)$/, 'claude-$2-$1');
}

export function normalizeModelId(raw: string, providerHint = ''): ModelMetadata {
  const id = modelKey(raw);
  const known = models.get(id);
  if (known) return { ...known };
  const claude = /^claude-(opus|sonnet|haiku)-(\d+(?:\.\d+)?)$/.exec(id);
  if (claude) {
    const [, tier, version] = claude;
    return { provider: 'anthropic', family: `claude-${tier}`, displayName: `Claude ${tier![0]!.toUpperCase()}${tier!.slice(1)} ${version}`, contextWindowTokens: null };
  }
  const provider = providerHint.toLowerCase();
  return { provider: nativeProviders.has(provider) ? provider : 'unknown', family: 'unknown', displayName: 'Unlisted model', contextWindowTokens: null };
}

export function contextFill(request: Pick<NormalizedAgentRequest, 'modelId' | 'provider' | 'contextFillTokens'>): number | null {
  if (request.contextFillTokens === undefined) return null;
  const limit = normalizeModelId(request.modelId, request.provider).contextWindowTokens;
  const input = request.contextFillTokens;
  return limit && Number.isFinite(input) && input > 0 ? Math.min(100, Math.max(0, 100 * input / limit)) : null;
}
