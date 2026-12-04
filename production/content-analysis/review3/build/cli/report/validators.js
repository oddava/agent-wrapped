import { validateContentChapter, validateContentReceipt } from './content/validate.js';
export { validateContentChapter } from './content/validate.js';
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const FORBIDDEN_PATH_KEYS = new Set([
    'canonicalPath',
    'filePath',
    'absPath',
    'sourcePath',
    'localPath',
    'cwd',
]);
const ALLOWED_RECEIPT_SOURCE_KEYS = new Set([
    'candidateId',
    'harness',
    'displayName',
    'adapterVersion',
    'snapshotMethod',
    'filesSeen',
    'filesOk',
    'filesQuarantined',
    'linesSeen',
    'linesSkipped',
    'bytesRead',
    'failureCodes',
]);
const VALID_HARNESS_IDS = new Set([
    'claude-code',
    'codex-cli',
    'opencode',
    'gemini-cli',
    'cursor-ide',
    'cline',
    'roo-code',
    'pi-agent',
    'aider',
]);
const VALID_CAPABILITY_STATUS = new Set(['present', 'partial', 'absent']);
const VALID_SNAPSHOT_METHODS = new Set([
    'stream-readonly',
    'sqlite-quiescent-copy',
    'sqlite-wal-pair-copy',
]);
export function isPlainObject(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false;
    }
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}
export function assertNoPollutedKeys(value, depth = 0) {
    if (depth > 32) {
        throw new Error('VALIDATION_MAX_DEPTH_EXCEEDED');
    }
    if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
            assertNoPollutedKeys(value[i], depth + 1);
        }
        return;
    }
    if (typeof value === 'object' && value !== null) {
        for (const key of Object.keys(value)) {
            if (FORBIDDEN_KEYS.has(key)) {
                throw new Error(`VALIDATION_FORBIDDEN_KEY:${key}`);
            }
            assertNoPollutedKeys(value[key], depth + 1);
        }
    }
}
export function sanitizeShortLabel(raw, fallback, maxLen = 24) {
    if (typeof raw !== 'string')
        return fallback;
    // Strip control chars, bidi overrides, path separators, angle brackets
    const cleaned = raw
        .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
        .replace(/[\\/<>"'`]/g, '')
        .trim()
        .slice(0, maxLen);
    return cleaned.length > 0 ? cleaned : fallback;
}
export function isFiniteNonNeg(v) {
    return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}
export function isHarnessId(v) {
    return typeof v === 'string' && VALID_HARNESS_IDS.has(v);
}
export function validateCapabilityMatrix(raw) {
    if (!isPlainObject(raw)) {
        throw new Error('INVALID_CAPABILITY_MATRIX');
    }
    const keys = [
        'humanPromptTimestamps',
        'agentRequestTimestamps',
        'tokenBreakdown',
        'cacheTokens',
        'reasoningTokens',
        'modelIds',
        'toolNames',
        'toolErrors',
        'subagentSpawns',
        'compactions',
        'interrupts',
    ];
    const out = {};
    for (const k of keys) {
        const val = Object.hasOwn(raw, k) ? raw[k] : undefined;
        if (typeof val !== 'string' || !VALID_CAPABILITY_STATUS.has(val)) {
            throw new Error(`INVALID_CAPABILITY_${k}`);
        }
        out[k] = val;
    }
    return out;
}
export function validateDiscoveryCandidate(raw) {
    if (!isPlainObject(raw))
        throw new Error('INVALID_DISCOVERY_CANDIDATE');
    const candidateId = raw['candidateId'];
    const harness = raw['harness'];
    const displayName = raw['displayName'];
    const tier = raw['tier'];
    const channelLabel = raw['channelLabel'];
    const fileCount = raw['fileCount'];
    const totalBytes = raw['totalBytes'];
    const earliestMtimeMs = raw['earliestMtimeMs'];
    const latestMtimeMs = raw['latestMtimeMs'];
    const snapshotMethod = raw['snapshotMethod'];
    const notes = raw['notes'];
    const hasCredentialRiskWarning = raw['hasCredentialRiskWarning'];
    if (typeof candidateId !== 'string' || !/^rec_[a-zA-Z0-9_-]{1,32}$/.test(candidateId)) {
        throw new Error('INVALID_CANDIDATE_ID');
    }
    if (!isHarnessId(harness))
        throw new Error('INVALID_CANDIDATE_HARNESS');
    if (typeof displayName !== 'string' || displayName.length === 0 || displayName.length > 64) {
        throw new Error('INVALID_CANDIDATE_DISPLAY_NAME');
    }
    if (tier !== 1 && tier !== 2)
        throw new Error('INVALID_CANDIDATE_TIER');
    if (typeof channelLabel !== 'string' || !/^CH\d{1,2}$/.test(channelLabel)) {
        throw new Error('INVALID_CANDIDATE_CHANNEL');
    }
    if (!isFiniteNonNeg(fileCount))
        throw new Error('INVALID_CANDIDATE_FILE_COUNT');
    if (!isFiniteNonNeg(totalBytes))
        throw new Error('INVALID_CANDIDATE_BYTES');
    if (earliestMtimeMs !== null && !isFiniteNonNeg(earliestMtimeMs)) {
        throw new Error('INVALID_CANDIDATE_EARLIEST_MTIME');
    }
    if (latestMtimeMs !== null && !isFiniteNonNeg(latestMtimeMs)) {
        throw new Error('INVALID_CANDIDATE_LATEST_MTIME');
    }
    if (typeof snapshotMethod !== 'string' || !VALID_SNAPSHOT_METHODS.has(snapshotMethod)) {
        throw new Error('INVALID_SNAPSHOT_METHOD');
    }
    if (!Array.isArray(notes) || !notes.every((n) => typeof n === 'string' && n.length <= 200)) {
        throw new Error('INVALID_CANDIDATE_NOTES');
    }
    if (typeof hasCredentialRiskWarning !== 'boolean') {
        throw new Error('INVALID_CREDENTIAL_WARNING_FLAG');
    }
    return {
        candidateId,
        harness,
        displayName,
        tier,
        channelLabel,
        fileCount,
        totalBytes,
        earliestMtimeMs,
        latestMtimeMs,
        snapshotMethod: snapshotMethod,
        notes: notes.slice(0, 8),
        hasCredentialRiskWarning,
    };
}
export function validateDiscoveryPlan(raw) {
    assertNoPollutedKeys(raw);
    if (!isPlainObject(raw))
        throw new Error('INVALID_DISCOVERY_PLAN');
    const planId = raw['planId'];
    const generatedAtIso = raw['generatedAtIso'];
    const year = raw['year'];
    const timezone = raw['timezone'];
    const candidates = raw['candidates'];
    const neverReadManifest = raw['neverReadManifest'];
    if (typeof planId !== 'string' || !/^plan_[a-zA-Z0-9_-]{8,64}$/.test(planId)) {
        throw new Error('INVALID_PLAN_ID');
    }
    if (typeof generatedAtIso !== 'string' || Number.isNaN(Date.parse(generatedAtIso))) {
        throw new Error('INVALID_PLAN_TIMESTAMP');
    }
    if (typeof year !== 'number' || !Number.isInteger(year) || year < 2020 || year > 2035) {
        throw new Error('INVALID_PLAN_YEAR');
    }
    if (typeof timezone !== 'string' || timezone.length === 0 || timezone.length > 80) {
        throw new Error('INVALID_PLAN_TIMEZONE');
    }
    if (!Array.isArray(candidates) || candidates.length > 64) {
        throw new Error('INVALID_PLAN_CANDIDATES');
    }
    if (!Array.isArray(neverReadManifest) ||
        !neverReadManifest.every((item) => typeof item === 'string' && item.length <= 120)) {
        throw new Error('INVALID_NEVER_READ_MANIFEST');
    }
    return {
        planId,
        generatedAtIso,
        year,
        timezone,
        candidates: candidates.map(validateDiscoveryCandidate),
        neverReadManifest: neverReadManifest.slice(0, 24),
    };
}
export function validateApiScanRequest(raw, expectedPlanId, allowedCandidateIds) {
    assertNoPollutedKeys(raw);
    if (!isPlainObject(raw))
        throw new Error('INVALID_SCAN_REQUEST');
    const planId = raw['planId'];
    const candidateIds = raw['candidateIds'];
    const investigatorInitials = raw['investigatorInitials'];
    if (planId !== expectedPlanId) {
        throw new Error('PLAN_ID_MISMATCH');
    }
    if (!Array.isArray(candidateIds) || candidateIds.length > 64) {
        throw new Error('INVALID_CANDIDATE_IDS');
    }
    const uniqueIds = [];
    const seen = new Set();
    for (const id of candidateIds) {
        if (typeof id !== 'string' || !allowedCandidateIds.has(id)) {
            throw new Error('UNAPPROVED_CANDIDATE_ID');
        }
        if (!seen.has(id)) {
            seen.add(id);
            uniqueIds.push(id);
        }
    }
    const out = { planId, candidateIds: uniqueIds };
    if (raw.deferForContentConsent === true)
        out.deferForContentConsent = true;
    if (typeof investigatorInitials === 'string' && investigatorInitials.trim().length > 0) {
        out.investigatorInitials = sanitizeShortLabel(investigatorInitials, 'the crew', 24);
    }
    return out;
}
export function assertNoForbiddenPathKeys(value, depth = 0) {
    if (depth > 32) {
        throw new Error('VALIDATION_MAX_DEPTH_EXCEEDED');
    }
    if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
            assertNoForbiddenPathKeys(value[i], depth + 1);
        }
        return;
    }
    if (typeof value === 'object' && value !== null) {
        for (const key of Object.keys(value)) {
            if (FORBIDDEN_PATH_KEYS.has(key)) {
                throw new Error(`PRIVACY_VIOLATION_FORBIDDEN_KEY:${key}`);
            }
            assertNoForbiddenPathKeys(value[key], depth + 1);
        }
    }
}
/**
 * Validates structural invariants of a WrappedReport crossing Zone 1 -> Zone 2 IPC.
 * Rejects polluted keys, unexpected schema versions, non-zero external egress claims,
 * and raw local filesystem paths anywhere in the report or receipt rows.
 */
export function validateWrappedReport(raw) {
    assertNoPollutedKeys(raw);
    assertNoForbiddenPathKeys(raw);
    if (!isPlainObject(raw))
        throw new Error('INVALID_REPORT_OBJECT');
    if (raw['schemaVersion'] !== '1.1.0')
        throw new Error('UNSUPPORTED_REPORT_SCHEMA_VERSION');
    if (typeof raw['registration'] !== 'string' || !/^N-[A-Z0-9]{4,8}$/.test(raw['registration'])) {
        throw new Error('INVALID_REGISTRATION');
    }
    if (typeof raw['docketNumber'] !== 'string' || !/^CR-\d{4}-[A-Z0-9]{4,8}$/.test(raw['docketNumber'])) {
        throw new Error('INVALID_DOCKET_NUMBER');
    }
    if (typeof raw['year'] !== 'number' || !Number.isInteger(raw['year'])) {
        throw new Error('INVALID_REPORT_YEAR');
    }
    if (typeof raw['timezone'] !== 'string' || raw['timezone'].length === 0) {
        throw new Error('INVALID_REPORT_TIMEZONE');
    }
    validateCapabilityMatrix(raw['capabilities']);
    const receipt = raw['receipt'];
    if (!isPlainObject(receipt))
        throw new Error('INVALID_RECEIPT');
    if (Object.hasOwn(receipt, 'contentNote') && (receipt['contentNote'] !== 'CONTENT_ANALYSIS_UNAVAILABLE' || Object.hasOwn(raw, 'content'))) {
        throw new Error('INVALID_CONTENT_NOTE');
    }
    if (Object.hasOwn(raw, 'content')) {
        const content = validateContentChapter(raw['content']);
        if (Object.hasOwn(receipt, 'content'))
            validateContentReceipt(receipt['content'], content);
    }
    else if (Object.hasOwn(receipt, 'content')) {
        throw new Error('UNEXPECTED_CONTENT_RECEIPT');
    }
    if (receipt['externalBytesSent'] !== 0)
        throw new Error('NONZERO_EXTERNAL_BYTES');
    const sources = receipt['sources'];
    if (!Array.isArray(sources))
        throw new Error('INVALID_RECEIPT_SOURCES');
    for (const src of sources) {
        if (!isPlainObject(src))
            throw new Error('INVALID_RECEIPT_SOURCE_ROW');
        for (const key of Object.keys(src)) {
            if (FORBIDDEN_PATH_KEYS.has(key) || key === 'path') {
                throw new Error('PRIVACY_VIOLATION_RAW_PATH_IN_RECEIPT');
            }
            if (!ALLOWED_RECEIPT_SOURCE_KEYS.has(key)) {
                throw new Error(`INVALID_RECEIPT_SOURCE_KEY:${key}`);
            }
        }
        if (typeof src['candidateId'] !== 'string' || !/^rec_[a-zA-Z0-9_-]{1,32}$/.test(src['candidateId'])) {
            throw new Error('INVALID_RECEIPT_CANDIDATE_ID');
        }
    }
    const totals = raw['totals'];
    if (!isPlainObject(totals))
        throw new Error('INVALID_TOTALS');
    if (!isFiniteNonNeg(totals['sessions']) || !isFiniteNonNeg(totals['humanPrompts'])) {
        throw new Error('INVALID_TOTAL_COUNTS');
    }
    return raw;
}
