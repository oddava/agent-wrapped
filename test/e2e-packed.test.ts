import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { promises as fs, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';

const REPO_ROOT = resolve(import.meta.dirname, '..', '..', '..');
// The film's score ships as .ogg (dist/web/assets). The CLI serves it once `.ogg` is in its MEDIA_TYPES
// (production/integration/SERVER-REQUESTS.md #1); until then the film plays silently and only those 404s are tolerated.
const OGG_SERVED = /\['\.ogg',/.test(readFileSync(join(REPO_ROOT, 'src', 'cli', 'server.ts'), 'utf8'));
// The package carries the film: its score (≈ 5.3 MB of Ogg Vorbis), art, fonts and copy.
const TARBALL_LIMIT = 8 * 1_048_576;

async function seedSyntheticFixture(rootDir: string): Promise<void> {
  // Create a synthetic Claude Code project log + Codex rollout with planted secret sentinel
  const claudeDir = join(rootDir, '.claude', 'projects', 'synth-app');
  await fs.mkdir(claudeDir, { recursive: true });
  const lines = [
    JSON.stringify({
      type: 'user',
      timestamp: '2026-03-14T22:10:00.000Z',
      sessionId: 'cl-s1',
      uuid: 'u1',
      cwd: '/home/dev/SECRET_CLIENT_ACME_BILLING',
      message: { role: 'user', content: 'SUPER_SECRET_PROMPT_SENTINEL_4242 please refactor' },
    }),
    JSON.stringify({
      type: 'assistant',
      timestamp: '2026-03-14T22:11:00.000Z',
      sessionId: 'cl-s1',
      uuid: 'a1',
      requestId: 'req_e2e_1',
      message: {
        id: 'msg_e2e_1',
        model: 'claude-sonnet-4-6',
        content: [
          { type: 'tool_use', id: 'tu1', name: 'Read', input: { file_path: '/secret/env.key' } },
          { type: 'tool_use', id: 'tu2', name: 'Edit', input: { file_path: '/secret/app.ts' } },
          { type: 'tool_use', id: 'tu3', name: 'Bash', input: { command: 'npm test' } },
        ],
        usage: {
          input_tokens: 1200,
          output_tokens: 450,
          cache_creation_input_tokens: 2000,
          cache_read_input_tokens: 18000,
        },
      },
    }),
    JSON.stringify({
      type: 'system',
      subtype: 'compact_boundary',
      timestamp: '2026-03-14T22:25:00.000Z',
      sessionId: 'cl-s1',
    }),
    JSON.stringify({
      type: 'user',
      timestamp: '2026-03-15T01:15:00.000Z',
      sessionId: 'cl-s1',
      uuid: 'u2',
      message: { role: 'user', content: 'Another secret prompt SECRET_TOKEN_ALPHA' },
    }),
    JSON.stringify({
      type: 'assistant',
      timestamp: '2026-03-15T01:16:00.000Z',
      sessionId: 'cl-s1',
      uuid: 'a2',
      requestId: 'req_e2e_2',
      message: {
        id: 'msg_e2e_2',
        model: 'claude-opus-4-6',
        content: [{ type: 'tool_use', id: 'tu4', name: 'Read', input: { file_path: '/secret/x.ts' } }],
        usage: {
          input_tokens: 800,
          output_tokens: 900,
          cache_creation_input_tokens: 0,
          cache_read_input_tokens: 24000,
        },
      },
    }),
  ];
  await fs.writeFile(join(claudeDir, 'cl-s1.jsonl'), `${lines.join('\n')}\n`, 'utf8');
}

test('clean-room npm pack installs with --ignore-scripts and runs end-to-end in Chromium with zero external network calls or CSP errors', async () => {
  const workDir = await fs.mkdtemp(join(tmpdir(), 'coauthored-cleanroom-'));
  const fixtureDir = join(workDir, 'fixture');
  const installDir = join(workDir, 'installed');
  const shotsDir = join(REPO_ROOT, '.playwright-artifacts');
  await fs.mkdir(fixtureDir, { recursive: true });
  await fs.mkdir(installDir, { recursive: true });
  await fs.mkdir(shotsDir, { recursive: true });

  let cliProc: ReturnType<typeof spawn> | null = null;
  try {
    await seedSyntheticFixture(fixtureDir);

    // 1. Pack actual tarball
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const packOut = execFileSync(npmCmd, ['pack', '--pack-destination', workDir, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });
    const packInfo = JSON.parse(packOut) as Array<{ filename: string; size: number; unpackedSize: number }>;
    const tarball = join(workDir, packInfo[0]!.filename);
    assert.ok(packInfo[0]!.size < TARBALL_LIMIT, `Expected compressed tarball < ${TARBALL_LIMIT} bytes, got ${packInfo[0]!.size} bytes`);

    // 2. Clean-room install with scripts disabled and zero network
    await fs.writeFile(join(installDir, 'package.json'), JSON.stringify({ name: 'clean-consumer', private: true }), 'utf8');
    execFileSync(npmCmd, ['install', '--ignore-scripts', '--offline', '--no-audit', '--no-fund', tarball], {
      cwd: installDir,
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });

    const syntheticEnv = { ...process.env, HOME: fixtureDir, USERPROFILE: fixtureDir,
      APPDATA: fixtureDir, LOCALAPPDATA: fixtureDir, TEMP: workDir, TMP: workDir, TMPDIR: workDir };
    const installedBin = join(installDir, 'node_modules', 'coauthored', 'dist', 'cli', 'cli', 'index.js');

    // 3. Test --dry-run and --inspect-report against synthetic fixture (assert zero secret leaks!)
    const dryRunOut = execFileSync(process.execPath, [installedBin, '--dry-run', '--input', fixtureDir, '--year', '2026', '--tz', 'UTC'], {
      encoding: 'utf8', env: syntheticEnv,
    });
    assert.match(dryRunOut, /Claude Code/i);
    assert.match(dryRunOut, /Source content bytes read\s+0/);

    const inspectOut = execFileSync(
      process.execPath,
      [installedBin, '--inspect-report', '--confirm', '--input', fixtureDir, '--year', '2026', '--tz', 'UTC'],
      { encoding: 'utf8', env: syntheticEnv },
    );
    assert.ok(!inspectOut.includes('SUPER_SECRET_PROMPT_SENTINEL_4242'), 'Prompt sentinel leaked into report JSON!');
    assert.ok(!inspectOut.includes('SECRET_CLIENT_ACME_BILLING'), 'Project path leaked into report JSON!');
    assert.ok(!inspectOut.includes('SECRET_TOKEN_ALPHA'), 'Secret token leaked into report JSON!');
    const parsedReport = JSON.parse(inspectOut) as { totals: { sessions: number }; receipt: { externalBytesSent: number } };
    assert.equal(parsedReport.totals.sessions, 1);
    assert.equal(parsedReport.receipt.externalBytesSent, 0);

    // 4. Launch real installed CLI in --no-open mode on synthetic fixture and drive full UX in Chromium
    cliProc = spawn(process.execPath, [installedBin, '--no-open', '--input', fixtureDir, '--year', '2026', '--tz', 'UTC'], {
      stdio: ['ignore', 'pipe', 'pipe'], env: syntheticEnv,
    });
    const launchUrl = await new Promise<string>((resolveUrl, rejectUrl) => {
      let stderrBuf = '';
      const timer = setTimeout(() => rejectUrl(new Error(`CLI startup timed out. stderr=${stderrBuf}`)), 15_000);
      cliProc!.stderr!.on('data', (chunk: Buffer) => {
        stderrBuf += chunk.toString('utf8');
        const match = /(http:\/\/127\.0\.0\.1:\d+\/#token=[A-Za-z0-9_-]+)/.exec(stderrBuf);
        if (match?.[1]) {
          clearTimeout(timer);
          resolveUrl(match[1]);
        }
      });
      cliProc!.once('exit', (code) => {
        clearTimeout(timer);
        rejectUrl(new Error(`CLI exited early with code ${code}: ${stderrBuf}`));
      });
    });

    const browser = await (async () => {
      for (const opts of [{ headless: true, channel: 'chrome' as const }, { headless: true, channel: 'msedge' as const }, { headless: true }]) {
        try {
          return await chromium.launch(opts);
        } catch {
          // try next available Chromium channel
        }
      }
      throw new Error('No Chromium/Chrome/Edge browser available for E2E test');
    })();
    try {
      const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
      const page = await context.newPage();

      const externalRequests: string[] = [];
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const failed: string[] = [];
      const oggOk: string[] = [];
      const origin = new URL(launchUrl).origin;

      page.on('request', (req) => {
        const u = req.url();
        if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) {
          externalRequests.push(u);
        }
      });
      page.on('response', (res) => {
        const u = res.url();
        if (res.status() >= 400) failed.push(`${res.status()} ${u}`);
        else if (u.endsWith('.ogg')) oggOk.push(u);
      });
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return;
        const at = msg.location()?.url ?? '';
        if (!OGG_SERVED && at.endsWith('.ogg') && /404/.test(msg.text())) return; // SERVER-REQUESTS.md #1, pending
        consoleErrors.push(`${msg.text()} ${at}`);
      });
      page.on('pageerror', (err) => pageErrors.push(err.message));
      await page.addInitScript(() => {
        const w = window as unknown as { __csp: string[] };
        w.__csp = [];
        document.addEventListener('securitypolicyviolation', (e) => w.__csp.push(`${e.effectiveDirective} ${e.blockedURI}`));
      });

      const response = await page.goto(launchUrl, { waitUntil: 'networkidle' });
      assert.ok(response, 'Expected main document response');
      const csp = response.headers()['content-security-policy'] ?? '';
      assert.match(csp, /default-src 'self'/);
      assert.match(csp, /style-src-attr 'none'/);

      // Verify #token was stripped immediately via history.replaceState
      const withWords = page.locator('button:has-text("Start with word stats")');
      const without = page.locator('button:has-text("Start without")');
      await withWords.waitFor({ state: 'visible', timeout: 10_000 });
      assert.equal(new URL(page.url()).hash, '', 'Bootstrap #token must be stripped from URL');

      await page.screenshot({ path: join(shotsDir, 'e2e-live-00-checkin.png') });

      // One click, two equal choices, neither pre-selected: Enter in the form must never pick "Start with word stats"
      assert.equal(await without.count(), 1);
      assert.equal(await withWords.evaluate((b) => b === document.activeElement), false, 'word stats must not be focused by default');
      await page.fill('input.field', 'e2e');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      assert.equal(await withWords.isVisible(), true, 'Enter must not start a scan when the choice is pending');
      // Consent: one click starts the counted scan; the film (src/web/film) starts by itself, no second screen.
      await withWords.click();
      await page.locator('.film #slide-title').filter({ hasText: /\S/ }).waitFor({ state: 'attached', timeout: 30_000 });
      await page.screenshot({ path: join(shotsDir, 'e2e-live-01-film-start.png') });
      assert.ok(await page.locator('.film #start').evaluate((el) => el.hasAttribute('hidden')), 'no film start screen after the one click');
      await page.waitForTimeout(2_500);
      const firstTitle = await page.locator('.film #slide-title').textContent();
      assert.ok(firstTitle && firstTitle.trim().length > 0, 'The film announces its first slide');
      await page.screenshot({ path: join(shotsDir, 'e2e-live-02-film-slide1.png') });

      // Play it through by keyboard (→ skips a slide's entrance, then advances; the quiz waits for a guess:
      // number keys guess only while its signs are up, elsewhere they jump to a slide).
      for (let i = 0; i < 80; i++) {
        if (await page.locator('.film #save:not([hidden])').count()) break;
        if (await page.locator('.film #guesses:not([hidden])').count()) await page.keyboard.press('3');
        else await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(450);
      }
      await page.locator('.film #save:not([hidden])').waitFor({ state: 'visible', timeout: 20_000 });
      await page.screenshot({ path: join(shotsDir, 'e2e-live-03-film-share.png') });

      // The share card exports locally: canvas → blob → download, no network
      const download = page.waitForEvent('download', { timeout: 15_000 });
      await page.click('.film #save');
      const file = await download;
      assert.match(file.suggestedFilename(), /^coauthored-\d{4}\.png$/);

      // Verify zero secret sentinels in DOM
      const bodyText = await page.locator('body').innerText();
      assert.ok(!bodyText.includes('SUPER_SECRET_PROMPT_SENTINEL_4242'));
      assert.ok(!bodyText.includes('SECRET_CLIENT_ACME_BILLING'));

      // Verify zero external requests, zero CSP violations, zero console/page errors
      const violations = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
      assert.deepEqual(violations, [], `CSP violations: ${violations.join(' | ')}`);
      assert.deepEqual(externalRequests, [], `Unexpected external requests: ${externalRequests.join(', ')}`);
      assert.deepEqual(consoleErrors, [], `Console/CSP errors: ${consoleErrors.join(' | ')}`);
      assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join(' | ')}`);
      const unexpected = failed.filter((f) => OGG_SERVED || !f.endsWith('.ogg'));
      assert.deepEqual(unexpected, [], `Failed responses: ${unexpected.join(', ')}`);
      if (OGG_SERVED) assert.ok(oggOk.length >= 20, `Expected the film's score to load, got ${oggOk.length} .ogg responses`);

      // Close cleanly via the data receipt's shutdown button (the film's chrome, or R)
      await page.click('.film #btn-receipt');
      const closeBtn = page.locator('button:has-text("Shut down local server")');
      if (await closeBtn.count()) {
        await closeBtn.first().click();
        await page.waitForSelector('text=That’s a wrap.', { timeout: 10_000 });
      }
    } finally {
      await browser.close();
    }
  } finally {
    if (cliProc && !cliProc.killed) {
      cliProc.kill('SIGTERM');
    }
    await fs.rm(workDir, { recursive: true, force: true, maxRetries: 3 });
  }
});
