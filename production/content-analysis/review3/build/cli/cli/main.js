import { fork } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateWrappedReport } from '../report/validators.js';
import { getDemoDiscoveryPlan, getDemoReport } from '../analytics/demo-fixtures.js';
import { discoverRecorders } from '../ingest/discovery.js';
import { HELP_TEXT, parseCliArgs } from './args.js';
import { openBrowserUrl } from './browser.js';
import { startLocalServer } from './server.js';
import { printBanner, printDryRun, printTerminalReport, promptTerminalConsent, promptContentConsent, serializeExport, printContentExportNotice, reviewTerminalPhrases, safeLine, writeExportJson, } from './terminal.js';
const activeStagingDirs = new Set();
let exitCleanupRegistered = false;
function registerStagingExitCleanup() {
    if (exitCleanupRegistered)
        return;
    exitCleanupRegistered = true;
    process.on('exit', () => {
        for (const dir of activeStagingDirs) {
            try {
                rmSync(dir, { recursive: true, force: true });
            }
            catch {
                // Best-effort synchronous fallback cleanup on parent exit.
            }
        }
        activeStagingDirs.clear();
    });
}
const activeChildren = new Set();
let terminating = false;
// R9: Node runs no 'exit' handlers when a signal ends the process, so the terminal paths install their own. Ask each
// worker to stop (it restores the terminal if a phrase review is open), give it a moment, kill what is left, delete
// every staging directory (staged SQLite copies hold conversation text), then exit 130.
export async function terminateActiveScans(code = 130) {
    if (!terminating) {
        terminating = true;
        const children = [...activeChildren];
        for (const child of children) {
            try {
                if (child.connected)
                    child.send({ tag: 'cancel' });
                if (process.platform !== 'win32')
                    child.kill('SIGTERM');
            }
            catch { /* already gone */ }
        }
        const exited = children.map(child => child.exitCode !== null || child.signalCode !== null
            ? Promise.resolve() : new Promise(resolve => child.once('exit', () => resolve())));
        await Promise.race([Promise.all(exited), new Promise(resolve => setTimeout(resolve, 1_500).unref())]);
        for (const child of children) {
            if (child.exitCode === null && child.signalCode === null) {
                try {
                    child.kill('SIGKILL');
                }
                catch { /* already gone */ }
            }
        }
        for (const dir of activeStagingDirs) {
            try {
                rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
            }
            catch { /* best effort */ }
        }
        activeStagingDirs.clear();
    }
    process.exit(code);
}
export function installTerminalSignalCleanup() {
    const onSignal = () => { void terminateActiveScans(130); };
    const names = ['SIGINT', 'SIGTERM', 'SIGHUP'];
    for (const name of names)
        process.on(name, onSignal);
    return () => { for (const name of names)
        process.removeListener(name, onSignal); };
}
function cleanupStagingDir(dir) {
    activeStagingDirs.delete(dir);
    try {
        rmSync(dir, { recursive: true, force: true });
    }
    catch {
        // Best-effort cleanup after worker exit.
    }
}
function resolvePackagePaths() {
    const here = dirname(fileURLToPath(import.meta.url));
    // Compiled layout: dist/cli/cli/main.js -> dist/web and dist/cli/ingest/worker.js
    // Test build layout: dist/test/src/cli/main.js -> dist/web and dist/test/src/ingest/worker.js
    const workerPath = resolve(here, '../ingest/worker.js');
    const candidates = [
        resolve(here, '../../web'),
        resolve(here, '../../../web'),
        resolve(here, '../../../dist/web'),
    ];
    const staticDir = candidates.find((dir) => existsSync(join(dir, 'index.html'))) ?? candidates[0];
    let pkgVersion = '1.0.0';
    for (const rel of ['../../../package.json', '../../../../package.json']) {
        const p = resolve(here, rel);
        if (existsSync(p)) {
            try {
                const parsed = JSON.parse(readFileSync(p, 'utf8'));
                if (typeof parsed.version === 'string') {
                    pkgVersion = parsed.version;
                    break;
                }
            }
            catch {
                // fall through to default version
            }
        }
    }
    return { pkgVersion, staticDir, workerPath };
}
function minimalWorkerEnv() {
    const allow = [
        'PATH',
        'HOME',
        'USERPROFILE',
        'HOMEDRIVE',
        'HOMEPATH',
        'APPDATA',
        'LOCALAPPDATA',
        'TEMP',
        'TMP',
        'TMPDIR',
        'SystemRoot',
        'ComSpec',
        'XDG_DATA_HOME',
        'XDG_CONFIG_HOME',
        'TZ',
    ];
    const env = {};
    for (const key of allow) {
        if (process.env[key] !== undefined) {
            env[key] = process.env[key];
        }
    }
    return env;
}
export async function runIngestWorker(params) {
    try {
        return await runWorker(params);
    }
    catch (error) {
        if (!params.content || params.signal?.aborted || (error instanceof Error && error.message === 'SCAN_CANCELLED'))
            throw error;
        const result = await runWorker({ ...params, content: undefined, reviewPrivatePhrases: undefined, contentAttempted: true });
        result.report.receipt.contentNote = 'CONTENT_ANALYSIS_UNAVAILABLE';
        return result;
    }
}
function runWorker(params) {
    return new Promise((resolvePromise, rejectPromise) => {
        const { workerPath, locations, approvedCandidateIds, year, timezone, investigatorInitials, content, reviewPrivatePhrases, contentAttempted, onProgress, signal, } = params;
        if (signal?.aborted) {
            rejectPromise(new Error('SCAN_CANCELLED'));
            return;
        }
        registerStagingExitCleanup();
        const stagingDir = mkdtempSync(join(realpathSync(tmpdir()), 'coauthored-'));
        try {
            chmodSync(stagingDir, 0o700);
        }
        catch {
            // POSIX mode bits are advisory on some platforms (e.g., Windows NTFS).
        }
        activeStagingDirs.add(stagingDir);
        let child;
        try {
            child = fork(workerPath, [], {
                execArgv: [],
                env: minimalWorkerEnv(),
                stdio: [reviewPrivatePhrases ? 'inherit' : 'ignore', 'ignore', reviewPrivatePhrases ? 'inherit' : 'ignore', 'ipc'],
                serialization: 'json',
            });
        }
        catch (error) {
            cleanupStagingDir(stagingDir);
            rejectPromise(error);
            return;
        }
        activeChildren.add(child);
        let settled = false;
        let sigkillTimer;
        let pendingOutcome = null;
        const scheduleForceKill = () => {
            if (sigkillTimer)
                return;
            sigkillTimer = setTimeout(() => {
                if (child.exitCode === null && child.signalCode === null) {
                    child.kill('SIGKILL');
                }
            }, 2_000);
            sigkillTimer.unref();
        };
        const finish = (fn) => {
            if (settled)
                return;
            settled = true;
            activeChildren.delete(child);
            signal?.removeEventListener('abort', onAbort);
            clearTimeout(hardTimeout);
            if (sigkillTimer) {
                clearTimeout(sigkillTimer);
                sigkillTimer = undefined;
            }
            cleanupStagingDir(stagingDir);
            fn();
        };
        const onAbort = () => {
            if (!pendingOutcome) {
                pendingOutcome = { ok: false, error: new Error('SCAN_CANCELLED') };
            }
            if (child.connected) {
                const cancelMsg = { tag: 'cancel' };
                child.send(cancelMsg);
            }
            scheduleForceKill();
        };
        signal?.addEventListener('abort', onAbort, { once: true });
        // Hard 3-minute worker ceiling so runaway inputs cannot hang indefinitely.
        const hardTimeout = setTimeout(() => {
            if (!pendingOutcome) {
                pendingOutcome = { ok: false, error: new Error('SCAN_TIMEOUT') };
            }
            onAbort();
        }, 180_000);
        hardTimeout.unref();
        child.on('message', (raw) => {
            if (typeof raw !== 'object' || raw === null || !('tag' in raw))
                return;
            const msg = raw;
            if (msg.tag === 'progress') {
                onProgress?.(msg.progress);
            }
            else if (msg.tag === 'review-ready' && reviewPrivatePhrases) {
                clearTimeout(hardTimeout);
            }
            else if (msg.tag === 'result') {
                if (!pendingOutcome) {
                    try {
                        const validated = validateWrappedReport(msg.report);
                        if (validated.content?.private || (msg.reviewed && (!reviewPrivatePhrases || !validated.content)))
                            throw new Error('UNEXPECTED_PHRASE_CANDIDATES');
                        const reviewed = msg.reviewed && validateWrappedReport({ ...validated, content: { ...validated.content, private: msg.reviewed } }).content?.private;
                        pendingOutcome = { ok: true, value: { report: validated, terminalLedger: msg.terminalLedger, reviewed } };
                    }
                    catch (err) {
                        pendingOutcome = { ok: false, error: err };
                    }
                }
                scheduleForceKill();
            }
            else if (msg.tag === 'error') {
                if (!pendingOutcome) {
                    pendingOutcome = { ok: false, error: new Error(msg.code || 'INGEST_FAILED') };
                }
                scheduleForceKill();
            }
        });
        child.on('error', (err) => {
            finish(() => rejectPromise(err));
        });
        child.on('exit', (code) => {
            finish(() => {
                const outcome = pendingOutcome;
                pendingOutcome = null;
                if (outcome) {
                    if (outcome.ok) {
                        resolvePromise(outcome.value);
                    }
                    else {
                        rejectPromise(outcome.error);
                    }
                    return;
                }
                rejectPromise(new Error(code === 0 ? 'WORKER_NO_RESULT' : `WORKER_EXIT_${code ?? 'SIGNAL'}`));
            });
        });
        const startMsg = {
            tag: 'run-ingest',
            locations,
            approvedCandidateIds,
            year,
            timezone,
            investigatorInitials,
            ...(content ? { content } : {}),
            ...(reviewPrivatePhrases ? { reviewPrivatePhrases } : {}),
            ...(contentAttempted ? { contentAttempted } : {}),
            stagingDir,
        };
        child.send(startMsg);
    });
}
function discoveryLedgerFromLocations(locations) {
    return locations.map((loc) => ({
        candidateId: loc.candidateId,
        harness: loc.harness,
        displayName: loc.displayName,
        canonicalPath: loc.canonicalPath,
        fileCount: loc.fileCount,
        bytesRead: 0,
        snapshotMethod: loc.snapshotMethod,
        status: 'skipped',
    }));
}
function buildDemoReportForProfile(profileId, investigatorInitials) {
    const report = getDemoReport(profileId);
    if (investigatorInitials && investigatorInitials.trim().length > 0) {
        return { ...report, investigatorLabel: investigatorInitials.trim().slice(0, 24) };
    }
    return report;
}
export async function runCli() {
    const { pkgVersion, staticDir, workerPath } = resolvePackagePaths();
    let args;
    try {
        args = parseCliArgs(process.argv.slice(2));
    }
    catch (error) {
        process.stderr.write(`${error instanceof Error ? error.message : String(error)}\nRun coauthored --help for usage.\n`);
        process.exit(1);
    }
    if (args.help) {
        process.stdout.write(`${HELP_TEXT}\n`);
        return;
    }
    if (args.version) {
        process.stdout.write(`coauthored ${pkgVersion}\n`);
        return;
    }
    if (args.includePrivatePhrases && (!process.stdin.isTTY || !process.stderr.isTTY)) {
        process.stderr.write('--include-private-phrases requires an interactive terminal review.\n');
        process.exitCode = 1;
        return;
    }
    // --- DEMO MODE (100% synthetic fictional telemetry, zero local files read) ---
    if (args.demo) {
        const profileId = args.demo;
        const plan = getDemoDiscoveryPlan(profileId);
        if (args.dryRun) {
            printDryRun(plan, [], process.stdout);
            return;
        }
        if (args.inspectReport) {
            const demoReport = buildDemoReportForProfile(profileId);
            const reviewed = args.includePrivatePhrases ? await reviewTerminalPhrases(demoReport) : undefined;
            printContentExportNotice(demoReport, reviewed);
            process.stdout.write(`${serializeExport(demoReport, reviewed)}\n`);
            return;
        }
        if (args.exportJson) {
            const demoReport = buildDemoReportForProfile(profileId);
            const reviewed = args.includePrivatePhrases ? await reviewTerminalPhrases(demoReport) : undefined;
            writeExportJson(args.exportJson, demoReport, { force: args.force, reviewed });
            printContentExportNotice(demoReport, reviewed);
            process.stderr.write(`Saved demo report to ${args.exportJson}\n`);
            return;
        }
        if (args.terminal) {
            printTerminalReport(buildDemoReportForProfile(profileId), [], { privacyReceipt: args.privacyReceipt });
            return;
        }
        const server = await startLocalServer({
            staticDir,
            mode: 'demo',
            demoProfileId: profileId,
            plan,
            port: args.port,
            initialDemoReport: buildDemoReportForProfile(profileId),
            onExecuteScan: async (req) => buildDemoReportForProfile(profileId, req.investigatorInitials),
        });
        printBanner(process.stderr);
        process.stderr.write(`  Demo recorder loaded (${profileId}) · fictional data · zero local files touched.\n`);
        if (args.noOpen) {
            process.stderr.write(`  Open locally: ${server.launchUrl}\n`);
        }
        else {
            const opened = await openBrowserUrl(server.launchUrl);
            if (opened.opened) {
                process.stderr.write(`  Opened Flight Recorder demo in your browser on 127.0.0.1:${server.port}.\n`);
            }
            else {
                process.stderr.write(`  Could not launch browser automatically (${opened.reason ?? 'no opener'}).\n  Open locally: ${server.launchUrl}\n`);
            }
        }
        process.stderr.write('  Press Ctrl+C to shut down the local server.\n');
        const shutdown = () => {
            void server.close();
        };
        process.once('SIGINT', shutdown);
        process.once('SIGTERM', shutdown);
        await server.closed;
        return;
    }
    // --- LOCAL DISCOVERY (Metadata-only stat, zero content reads) ---
    const { plan, locations } = await discoverRecorders({
        year: args.year,
        timezone: args.timezone,
        customInputDir: args.input,
        analyticsLog: args.analyticsLog,
    });
    const discoveryLedger = discoveryLedgerFromLocations(locations);
    if (args.dryRun) {
        printDryRun(plan, discoveryLedger, process.stdout);
        return;
    }
    // --- TERMINAL / HEADLESS / INSPECT / EXPORT MODES (Zero HTTP listener) ---
    if (args.terminal || args.inspectReport || args.exportJson || args.content) {
        const approved = await promptTerminalConsent(plan, discoveryLedger, { confirm: args.confirm });
        if (!approved) {
            process.exitCode = 1;
            return;
        }
        if (args.content && !(await promptContentConsent(args.confirmContent))) {
            process.exitCode = 1;
            return;
        }
        if (args.content)
            process.stderr.write('Counting words…\n');
        const removeSignalCleanup = installTerminalSignalCleanup();
        let result;
        try {
            result = await runIngestWorker({
                workerPath,
                ...(args.content ? { content: true } : {}),
                ...(args.content && args.includePrivatePhrases && (args.inspectReport || args.exportJson) ? { reviewPrivatePhrases: true } : {}),
                locations,
                approvedCandidateIds: plan.candidates.map((c) => c.candidateId),
                year: args.year,
                timezone: args.timezone,
            });
        }
        finally {
            removeSignalCleanup();
        }
        const { report, terminalLedger, reviewed } = result;
        if (args.inspectReport) {
            printContentExportNotice(report, reviewed);
            process.stdout.write(`${serializeExport(report, reviewed)}\n`);
            return;
        }
        if (args.exportJson) {
            writeExportJson(args.exportJson, report, { force: args.force, reviewed });
            printContentExportNotice(report, reviewed);
            process.stderr.write(`Saved sanitized report JSON to ${args.exportJson}\n`);
            return;
        }
        printTerminalReport(report, terminalLedger, { privacyReceipt: args.privacyReceipt });
        return;
    }
    // --- INTERACTIVE LOCAL FLIGHT RECORDER UI ---
    printBanner(process.stderr);
    process.stderr.write('\n  locating recorders (metadata only)...\n');
    if (plan.candidates.length === 0) {
        process.stderr.write('    · no local recorders found in default paths\n');
    }
    else {
        for (const c of plan.candidates) {
            process.stderr.write(`    · ${c.channelLabel.padEnd(4)} ${safeLine(c.displayName).padEnd(18)} ${String(c.fileCount).padStart(5)} files\n`);
        }
    }
    process.stderr.write(`\n  ${plan.candidates.length} recorder${plan.candidates.length === 1 ? '' : 's'} located. Waiting for your seal release in browser.\n`);
    const runState = {
        ledger: discoveryLedger,
        exit: null,
    };
    const server = await startLocalServer({
        staticDir,
        mode: 'local',
        plan,
        port: args.port,
        onExecuteScan: async (req, onProgress, signal, content) => {
            const { report, terminalLedger } = await runIngestWorker({
                workerPath,
                locations,
                approvedCandidateIds: req.candidateIds,
                year: args.year,
                timezone: args.timezone,
                investigatorInitials: req.investigatorInitials,
                ...(content ? { content: true } : {}),
                onProgress,
                signal,
            });
            runState.ledger = terminalLedger;
            runState.exit = report.exitCodeNote;
            return report;
        },
    });
    if (args.noOpen) {
        process.stderr.write(`  Open locally: ${server.launchUrl}\n`);
    }
    else {
        const opened = await openBrowserUrl(server.launchUrl);
        if (opened.opened) {
            process.stderr.write(`  Chain-of-custody opened on 127.0.0.1:${server.port}.\n`);
        }
        else {
            process.stderr.write(`  Could not launch browser automatically (${opened.reason ?? 'no opener'}).\n  Open locally: ${server.launchUrl}\n`);
        }
    }
    process.stderr.write('  (Prefer terminal-only mode? Run with --terminal. Press Ctrl+C to close.)\n');
    const shutdown = () => {
        void server.close();
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    await server.closed;
    if (args.privacyReceipt && runState.ledger.length > 0) {
        process.stderr.write('\n  LOCAL SOURCE LEDGER (terminal-only, never sent to browser):\n');
        for (const entry of runState.ledger) {
            process.stderr.write(`    ${safeLine(entry.candidateId)}  ${safeLine(entry.canonicalPath)}  [${safeLine(entry.status)} · ${entry.bytesRead} bytes read]\n`);
        }
    }
    if (runState.exit) {
        process.stderr.write(`\n  coauthored exited (${runState.exit.displayCode}) — ${safeLine(runState.exit.reason)}\n`);
    }
}
