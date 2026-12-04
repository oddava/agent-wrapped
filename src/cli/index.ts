#!/usr/bin/env node
const MIN_NODE: readonly [number, number, number] = [24, 15, 0];

const [maj = 0, min = 0, pat = 0] = process.versions.node.split('.').map((n) => Number(n));
const ok =
  maj > MIN_NODE[0] ||
  (maj === MIN_NODE[0] && min > MIN_NODE[1]) ||
  (maj === MIN_NODE[0] && min === MIN_NODE[1] && pat >= MIN_NODE[2]);

if (!ok) {
  process.stderr.write(
    `coauthored requires Node.js >= ${MIN_NODE.join('.')} (detected ${process.versions.node}) for hardened built-in node:sqlite.\n` +
      `Please upgrade to Node.js ${MIN_NODE.join('.')} or newer and try again.\n`,
  );
  process.exit(1);
}

try {
  const { runCli } = await import('./main.js');
  await runCli();
} catch (error) {
  process.stderr.write(`coauthored failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}

export {};
