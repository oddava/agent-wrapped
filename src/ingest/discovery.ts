import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import type { DiscoveryPlan } from '../report/types.js';
import { ALL_ADAPTERS, getAdapter } from './adapters/index.js';
import { yearWindow } from './time-window.js';
import type { CandidateLocation } from './types.js';

export interface DiscoveryOptions {
  year: number;
  timezone: string;
  customInputDir?: string;
  inputDir?: string;
  analyticsLog?: string;
  homeDir?: string;
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
}

export async function discoverRecorders(options: DiscoveryOptions): Promise<{ plan: DiscoveryPlan; locations: CandidateLocation[] }> {
  yearWindow(options.year, options.timezone);
  const adapterOptions = {
    customInputDir: options.customInputDir ?? options.inputDir, homeDir: options.homeDir ?? homedir(),
    env: { ...(options.env ?? process.env), COAUTHORED_AIDER_ANALYTICS_LOG: undefined }, platform: options.platform ?? process.platform,
  };
  const discovered = await Promise.all(ALL_ADAPTERS.map(adapter => adapter.discover(adapterOptions)));
  if (options.analyticsLog) {
    discovered.push(await getAdapter('aider').discover({
      ...adapterOptions, customInputDir: undefined,
      env: { ...adapterOptions.env, COAUTHORED_AIDER_ANALYTICS_LOG: resolve(options.analyticsLog) },
    }));
  }
  const seen = new Set<string>();
  const locations = discovered.flat().filter(location => {
    const path = (options.platform ?? process.platform) === 'win32' ? location.canonicalPath.toLowerCase() : location.canonicalPath;
    const key = JSON.stringify([location.harness, path]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const candidates = locations.map((location, index) => {
    const number = String(index + 1).padStart(2, '0');
    location.candidateId = `rec_${number}`;
    location.channelLabel = `CH${index + 1}`;
    const { candidateId, harness, displayName, tier, channelLabel, fileCount, totalBytes, earliestMtimeMs,
      latestMtimeMs, snapshotMethod, notes, hasCredentialRiskWarning } = location;
    return { candidateId, harness, displayName, tier, channelLabel, fileCount, totalBytes, earliestMtimeMs,
      latestMtimeMs, snapshotMethod, notes: [...notes], hasCredentialRiskWarning };
  });
  return {
    locations,
    plan: {
      planId: `plan_${randomBytes(16).toString('hex')}`, generatedAtIso: new Date().toISOString(),
      year: options.year, timezone: options.timezone, candidates,
      neverReadManifest: [
        'Prompt text and user messages',
        'Assistant responses, generated code, and diffs',
        'Tool arguments, file paths, and command output',
        'Authentication, account, and provider credential table rows',
        'Settings files and unrelated environment variables',
      ],
    },
  };
}
