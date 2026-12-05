import { basename, dirname, join } from 'node:path';
import { normalizeContentText } from '../../report/content/redact.js';
import { CONTENT_EXCLUDED_FLAGS, contentExcluded, textParts } from './content.js';
import { arr, count, defineAdapter, fileSession, hasCounts, obj, pick, profileDirs, segments, str, timestamp, tokens } from './shared.js';

type OwnerIdentity = { session: string; cwd?: string; child: boolean; parent?: string; rank: number };
type Owner = { identity: OwnerIdentity; ts: number };
const usageFields = ['input_tokens', 'output_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens'];

// Parse threads hand parse() a slimmed copy of each row: only the fields it reads below. Most of a Claude Code log
// is tool output, thinking text and request blobs that parse() never looks at. Keep these lists in sync with parse();
// test/ingest-parallel.test.ts checks that both paths produce the same dataset.
const ROW_KEYS = ['type', 'subtype', 'timestamp', 'sessionId', 'uuid', 'cwd', 'isSidechain', 'agentId', 'parentSessionId',
  'requestId', 'compactMetadata', ...CONTENT_EXCLUDED_FLAGS];
const ASSISTANT_MESSAGE_KEYS = ['id', 'usage', 'stop_reason', 'model', ...CONTENT_EXCLUDED_FLAGS];

function slimBlock(block: unknown, content: boolean): unknown {
  if (block === null || typeof block !== 'object' || Array.isArray(block)) return block;
  const row = block as Record<string, unknown>;
  if (row.type === 'text') return row;
  if (row.type === 'tool_result') return pick(row, ['type', 'tool_use_id', 'is_error']);
  if (row.type === 'tool_use') return pick(row, content ? ['type', 'name', 'id', 'input'] : ['type', 'name', 'id']);
  return pick(row, ['type']);
}

export function slimClaudeRecord(record: unknown, content: boolean): unknown {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) return record;
  const row = record as Record<string, unknown>;
  const slim = pick(row, ROW_KEYS);
  const message = row.message;
  if ((row.type === 'user' || row.type === 'assistant') && message !== null && typeof message === 'object' && !Array.isArray(message)) {
    const source = message as Record<string, unknown>;
    const kept = pick(source, row.type === 'assistant' ? ASSISTANT_MESSAGE_KEYS : CONTENT_EXCLUDED_FLAGS);
    if (Object.hasOwn(source, 'content')) {
      kept.content = Array.isArray(source.content) ? source.content.map(block => slimBlock(block, content)) : source.content;
    }
    slim.message = kept;
  }
  return slim;
}

export const claudeCodeAdapter = defineAdapter({
  id: 'claude-code', displayName: 'Claude Code', tier: 1, defaultRetentionDays: 30,
  roots: ({ env, homeDir }) => profileDirs(homeDir, '.claude', env.CLAUDE_CONFIG_DIR).map((dir) => join(dir, 'projects')),
  matches(path) {
    const parts = segments(path);
    return parts.includes('projects') && /\.jsonl$/i.test(path) &&
      !['history.jsonl', 'sessions-index.jsonl'].includes(basename(path)) &&
      (!parts.includes('subagents') || /^agent-/i.test(basename(path)));
  },
  async parse(state, files) {
    const calls = new Map<string, { owner: Owner; ts: number; name: string }>();
    const outcomes = new Map<string, boolean>();
    const bareOwners = new Map<string, Owner>();
    const pairedOwners = new Map<string, Owner>();
    let recentIdentity: OwnerIdentity | undefined;
    const requests = new Map<string, { owner: Owner; usage: ReturnType<typeof tokens>; model?: string; cache: boolean; quality: number }>();
    for (const path of files) {
      const fileId = fileSession(path);
      const isChild = basename(dirname(path)) === 'subagents' || fileId.startsWith('agent-');
      const folderParent = basename(dirname(path)) === 'subagents' ? basename(dirname(dirname(path))) : undefined;
      await state.jsonl(path, (row, ordinal) => {
        const message = obj(row.message);
        const ts = timestamp(row.timestamp);
        if (ts === undefined) return;
        const child = isChild || row.isSidechain === true;
        const agentId = str(row.agentId);
        const parent = child ? str(row.parentSessionId, folderParent, row.sessionId) : undefined;
        const unresolved = child && !isChild && !agentId;
        const session = child ? (agentId ? (agentId.startsWith('agent-') ? agentId : `agent-${agentId}`) :
          isChild ? fileId : JSON.stringify(['sidechain', parent ?? fileId])) : str(row.sessionId, fileId)!;
        const entry = str(row.uuid) ?? JSON.stringify([path, ordinal]);
        const cwd = str(row.cwd);
        if (!unresolved) state.session(session, ts, cwd, child, parent);
        if (row.type === 'user') {
          let hasResult = false;
          let hasPrompt = typeof message.content === 'string';
          for (const raw of arr(message.content)) {
            const block = obj(raw);
            if (block.type === 'tool_result') {
              hasResult = true;
              const id = str(block.tool_use_id);
              if (id) outcomes.set(id, block.is_error === true);
            } else if (block.type === 'text' || block.type === 'image') hasPrompt = true;
          }
          if (!child && !row.isMeta && !row.isCompactSummary && !row.isReplay && !hasResult && hasPrompt) {
            state.prompt(session, ts, entry);
            if (state.ctx.content && !contentExcluded(row, message)) {
              const text = textParts(message.content, 'text');
              if (typeof text !== 'string' || !/^\s*<(?:bash-[\w-]+|local-command-stdout|command-name)\b/i.test(normalizeContentText(text))) {
                state.content('user', session, ts, entry, text, typeof row.uuid === 'string');
              }
            }
          }
        }
        if (!unresolved && row.type === 'system' && row.subtype === 'compact_boundary') {
          state.compact(session, ts, entry, obj(row.compactMetadata).trigger);
        }
        if (row.type !== 'assistant' || row.isMeta || row.isCompactSummary) return;
        if (state.ctx.content && !unresolved && !contentExcluded(row, message) && Array.isArray(message.content)) {
          state.content('agent', session, ts, entry, textParts(message.content, 'text'), typeof row.uuid === 'string');
        }
        const messageId = str(message.id) ?? entry;
        const requestId = str(row.requestId);
        const pair = requestId === undefined ? undefined : JSON.stringify([messageId, requestId]);
        const owners = pair === undefined ? bareOwners : pairedOwners;
        const ownerKey = pair ?? JSON.stringify(messageId);
        let owner = owners.get(ownerKey);
        const rank = isChild ? 3 : agentId ? 2 : child ? 0 : 1;
        if (!owner || rank > owner.identity.rank) {
          if (!recentIdentity || recentIdentity.session !== session || recentIdentity.cwd !== cwd ||
              recentIdentity.child !== child || recentIdentity.parent !== parent || recentIdentity.rank !== rank) {
            recentIdentity = { session, cwd, child, parent, rank };
          }
          // A request or tool call from an earlier row must see the final owner too.
          if (owner) { owner.identity = recentIdentity; owner.ts = ts; }
          else { owner = { identity: recentIdentity, ts }; owners.set(ownerKey, owner); }
        } else if (owner.identity.session === session) owner.ts = Math.min(ts, owner.ts);
        const usage = obj(message.usage);
        if (hasCounts(usage, usageFields)) {
          const key = pair ?? JSON.stringify([messageId, null]);
          const split = obj(usage.cache_creation);
          const long = count(split.ephemeral_1h_input_tokens);
          const short = Math.max(count(split.ephemeral_5m_input_tokens), count(usage.cache_creation_input_tokens) - long);
          const current = tokens(count(usage.input_tokens), count(usage.output_tokens), count(usage.cache_read_input_tokens), short, long);
          const cache = hasCounts(usage, ['cache_read_input_tokens', 'cache_creation_input_tokens']) ||
            hasCounts(split, ['ephemeral_5m_input_tokens', 'ephemeral_1h_input_tokens']);
          const quality = (message.stop_reason ? 4 : 0) + (hasCounts(usage, ['input_tokens']) ? 2 : 0) + Number(cache);
          const prior = requests.get(key);
          if (!prior || quality > prior.quality || (quality === prior.quality && current.output > prior.usage.output)) {
            requests.set(key, { owner, usage: current, model: str(message.model, prior?.model), cache, quality });
          }
        }
        const blocks = arr(message.content);
        for (let index = 0; index < blocks.length; index++) {
          const block = obj(blocks[index]);
          if (block.type !== 'tool_use') continue;
          if (state.ctx.content) state.identifiers(block.input);
          const name = str(block.name);
          if (!name) continue;
          const id = str(block.id) ?? JSON.stringify([pair ?? JSON.stringify([messageId, null]), index]);
          if (!calls.has(id)) calls.set(id, { owner, ts, name });
        }
      });
    }
    for (const [key, request] of requests) {
      const { identity, ts } = request.owner;
      state.session(identity.session, ts, identity.cwd, identity.child, identity.parent);
      state.request(identity.session, ts, key, request.usage, request);
    }
    for (const [id, call] of calls) {
      const { session, cwd, child, parent } = call.owner.identity;
      state.session(session, call.ts, cwd, child, parent);
      state.tool(session, call.ts, id, call.name, outcomes.get(id) ?? null);
    }
  },
});
