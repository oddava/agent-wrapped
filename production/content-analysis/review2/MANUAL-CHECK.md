# Manual check: the terminal phrase review

Automated tests can't cover this check: it needs a real keyboard on a real terminal. It takes about 5 minutes and uses a synthetic input folder only, never your agent logs.

Run it in **Windows Terminal** (PowerShell) and, if you can, once in a POSIX terminal. Every expected line below was produced by driving the current build with the same keys through fake terminal streams. This check confirms them on real hardware.

Wait about one second between key presses unless a step says otherwise.

## 0. Set up (new terminal window)

**PowerShell:**

```powershell
cd C:\Users\Oddava\Projects\agent-wrapped
npm run build:cli
$M = Join-Path $env:TEMP "coauthored-manual-check-$(Get-Random)"
node production/content-analysis/review2/manual-input.mjs $M
$env:USERPROFILE = $M; $env:HOME = $M; $env:APPDATA = "$M\AppData\Roaming"; $env:LOCALAPPDATA = "$M\AppData\Local"
node dist/cli/cli/index.js --input $M --dry-run
```

**POSIX:**

```sh
npm run build:cli
M="$(mktemp -d)/coauthored-manual-check"
node production/content-analysis/review2/manual-input.mjs "$M"
export HOME="$M" XDG_DATA_HOME="$M/xdg" XDG_CONFIG_HOME="$M/xdgc"
node dist/cli/cli/index.js --input "$M" --dry-run
```

**Expected:** exactly one recorder, `CH1 · CLAUDE CODE · REC_01 · 10 files`, at a path inside `$M`. **If anything else is listed, stop.**

The input has one ordinary prompt, "ship the harbour deploy", and five planted strings that must never appear:
- an API key split by a zero-width space;
- a Windows path containing `Jane Smith` and `quokka billing`;
- the passphrase “velvet otter lantern”;
- `priya.raman@acme.io`;
- `SYNTHETIC_SENTINEL_99121`.

**REVIEW** (POSIX: use `"$M/out-X.json"`):

```powershell
node dist/cli/cli/index.js --input $M --confirm --content --confirm-content --include-private-phrases --export-json "$M\out-X.json"
```

## Run A: keep, hide, export (`out-a.json`)

1. You see `6 phrase candidates for review.` The screen then switches to a blank alternate screen.
2. Each prompt reads `Candidate N (…). Hidden.` and `Space or Enter reveals it. Any other key hides it.` **No term is visible until you reveal it.**
3. Follow the table, one row per prompt:

   | Prompt | Reveal with | Term you should see | Then press |
   |---|---|---|---|
   | 1 | Space | `ship the harbour deploy` | K |
   | 2 | Enter | `ship` | K |
   | 3 | Space | `harbour` | K |
   | 4 | Space | `deploy` | K |
   | 5 | Space | `staging` | **Enter** (hides it; hide is the default) |
   | 6 | — | (never shown) | **H** without revealing |

4. The normal screen returns with:
   - `Kept 4 of 6 phrase candidates.`
   - `JSON includes word and emoji counts with hour and month series, and the phrases you kept. Flags, script and language mix, and safety counts stay out.`
   - `Saved sanitized report JSON to …out-a.json`
5. **Scroll up:** no candidate term appears in the scrollback.
6. Type at the shell prompt: the letters echo normally. Clear the line.
7. Check the export:

   ```powershell
   node -e "console.log(JSON.stringify(require(process.argv[1]).content.private))" "$M\out-a.json"
   Select-String -Path "$M\out-a.json" -Pattern 'quokka','Jane','velvet','priya','mrtplxcd','SYNTHETIC_SENTINEL','staging','failing'
   ```

   **Expected:**
   - `phrases` is exactly `ship the harbour deploy`.
   - `words` is exactly `ship`, `harbour` and `deploy`.
   - `openers` is empty.
   - `Select-String` prints **nothing**. (POSIX: the same `grep -E` pattern prints nothing.)

## Run B: Ctrl+C, then end of input (`out-b.json`)

1. Run **REVIEW**. At prompt 1 press Space; `ship the harbour deploy` appears. Press **Ctrl+C**.
2. **Expected:**
   - The normal screen returns at once, with `coauthored failed: SCAN_CANCELLED`.
   - `$LASTEXITCODE` (POSIX: `echo $?`) is `1`.
   - `Test-Path "$M\out-b.json"` is `False`.
   - Typing echoes normally, and the scrollback shows no term.
3. Run **REVIEW** again. At prompt 1, press **Ctrl+D** (end of input) without revealing anything.

   **Expected:** the same as step 2.

## Run C: holding K (`out-c.json`)

1. Run **REVIEW**. When prompt 1 appears, **press and hold K for about 3 seconds**, then release.
2. **Expected:**
   - Prompt 1 is hidden by the first K. Its term is never shown.
   - The screen moves to `Candidate 2 …`, still hidden, and **nothing else happens while K is held**.
3. Tap **H** twice, about a second apart.
4. **Expected:**
   - `Kept 0 of 6 phrase candidates. Hiding also removed 3 related candidates that shared a word, including any you had kept.`
   - No term was ever shown.
   - The Run A `node -e` command on `out-c.json` prints `undefined`.
5. Clear any stray `k` characters at the shell prompt.

The parent process dying mid-review is covered by an automated test: `test/content-privacy-review.test.ts`, "an orphaned ingest worker exits".

## Clean up and report

```powershell
Remove-Item -Recurse -Force $M
```

Close the window; that discards the overridden home variables. For each run, report pass or fail, anything that differed from **Expected**, and the terminal and OS. If terms stay in the scrollback after Run A, say which terminal: the legacy console host may lack the alternate screen, while Windows Terminal has it.
