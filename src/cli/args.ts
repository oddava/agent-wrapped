import { parseArgs } from 'node:util';
import type { DemoProfileId } from '../report/types.js';

const DEMO_PROFILES: readonly DemoProfileId[] = ['night-owl', 'polyglot', 'starter', 'specialist', 'partial'];
const DEFAULT_DEMO = DEMO_PROFILES[0]!;

export interface CliArgs {
  demo?: DemoProfileId;
  dryRun: boolean;
  terminal: boolean;
  noBrowser: boolean;
  noOpen: boolean;
  inspectReport: boolean;
  exportJson?: string;
  privacyReceipt: boolean;
  input?: string;
  analyticsLog?: string;
  year: number;
  timezone: string;
  port?: number;
  confirm: boolean;
  content: boolean;
  confirmContent: boolean;
  includePrivatePhrases: boolean;
  force: boolean;
  help: boolean;
  version: boolean;
}

export const HELP_TEXT = `coauthored · flight recorder 2026

Usage: coauthored [options]

  --demo [profile]      Replay a fictional recorder. Default profile is night-owl.
                        Profiles: ${DEMO_PROFILES.join(', ')}
  --dry-run             List exact source paths and the field policy. Zero content reads.
  --terminal            Review the plan and read the report in the terminal.
  --no-browser          Alias for --terminal.
  --no-open             Start the local UI for manual navigation.
  --inspect-report      Write export-safe report JSON to stdout.
  --export-json <path>  Save the browser-safe report JSON to a file.
  --privacy-receipt       Include the exact source ledger in the terminal.
  --input <dir>           Discover recorders in an explicit directory.
  --analytics-log <path>  Include an explicit Aider analytics JSONL file.
  --year <YYYY>           Set the reporting year. Default is 2026.
  --tz <IANA>           Set the reporting timezone. Default is the local timezone.
  --port <n>            Set the loopback port. Default is chosen by the OS.
  --confirm             Explicitly release the plan for a terminal scan.
  --content             Ask to count prompt and reply words in the terminal.
  --confirm-content     Confirm word counting with --content in automation.
  --include-private-phrases  Review phrases in a terminal and include the ones you keep in JSON output.
  --force               Replace an existing JSON export.
  --help                Print this field guide.
  --version             Print the recorder version.`;

export function parseCliArgs(argv: readonly string[] = process.argv.slice(2)): CliArgs {
  // parseArgs supports string options but has no optional-value form.
  const args = argv.map((arg, i) => arg === '--demo' && (argv[i + 1] === undefined || argv[i + 1]?.startsWith('-'))
    ? `--demo=${DEFAULT_DEMO}`
    : arg);
  const { values } = parseArgs({
    args,
    options: {
      demo: { type: 'string' },
      'dry-run': { type: 'boolean' },
      terminal: { type: 'boolean' },
      'no-browser': { type: 'boolean' },
      'no-open': { type: 'boolean' },
      'inspect-report': { type: 'boolean' },
      'export-json': { type: 'string' },
      'privacy-receipt': { type: 'boolean' },
      input: { type: 'string' },
      'analytics-log': { type: 'string' },
      year: { type: 'string', default: '2026' },
      tz: { type: 'string', default: Intl.DateTimeFormat().resolvedOptions().timeZone },
      port: { type: 'string' },
      confirm: { type: 'boolean' },
      content: { type: 'boolean' },
      'confirm-content': { type: 'boolean' },
      'include-private-phrases': { type: 'boolean' },
      force: { type: 'boolean' },
      help: { type: 'boolean' },
      version: { type: 'boolean' },
    },
  });

  const demo = DEMO_PROFILES.find((profile) => profile === values.demo);
  if (values.demo !== undefined && !demo) throw new Error(`Choose a demo profile from ${DEMO_PROFILES.join(', ')}.`);
  const year = Number(values.year);
  if (!/^\d{4}$/.test(values.year) || year < 2020 || year > 2035) throw new Error('--year must be between 2020 and 2035.');
  try {
    if (/^[+-]/.test(values.tz)) throw new Error();
    new Intl.DateTimeFormat('en', { timeZone: values.tz });
  } catch {
    throw new Error('--tz must be an IANA timezone, such as America/New_York or UTC.');
  }
  const port = values.port === undefined ? undefined : Number(values.port);
  if (values.port !== undefined && (!/^\d{1,5}$/.test(values.port) || port! > 65_535)) {
    throw new Error('--port must be an integer from 0 to 65535.');
  }
  if (values.input === '') throw new Error('--input requires a directory.');
  if (values['analytics-log'] === '') throw new Error('--analytics-log requires a file path.');
  if (values['export-json'] === '') throw new Error('--export-json requires a file path.');

  return {
    demo,
    dryRun: values['dry-run'] ?? false,
    terminal: values.terminal === true || values['no-browser'] === true,
    noBrowser: values['no-browser'] ?? false,
    noOpen: values['no-open'] ?? false,
    inspectReport: values['inspect-report'] ?? false,
    exportJson: values['export-json'],
    privacyReceipt: values['privacy-receipt'] ?? false,
    input: values.input,
    analyticsLog: values['analytics-log'],
    year,
    timezone: values.tz,
    port,
    confirm: values.confirm ?? false,
    content: values.content === true,
    confirmContent: values['confirm-content'] === true,
    includePrivatePhrases: values['include-private-phrases'] === true,
    force: values.force ?? false,
    help: values.help ?? false,
    version: values.version ?? false,
  };
}
