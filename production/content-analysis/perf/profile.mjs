import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

for (const file of process.argv.slice(2)) {
  const profile = JSON.parse(readFileSync(file, 'utf8'));
  const samples = new Map();
  const label = ({ functionName, url, lineNumber }) => `${functionName || '(anonymous)'} ${basename(url)}:${lineNumber + 1}`.trim();
  const add = (frame, weight) => {
    const name = label(frame);
    samples.set(name, (samples.get(name) ?? 0) + weight);
  };
  if (profile.samples && profile.nodes) {
    const nodes = new Map(profile.nodes.map(node => [node.id, node.callFrame]));
    for (const [i, id] of profile.samples.entries()) add(nodes.get(id), profile.timeDeltas[i]);
  } else {
    const visit = node => {
      if (node.selfSize) add(node.callFrame, node.selfSize);
      for (const child of node.children) visit(child);
    };
    visit(profile.head);
  }
  const total = [...samples.values()].reduce((sum, n) => sum + n, 0);
  console.log(basename(file), profile.nodes ? 'CPU sample time' : 'sampled live heap');
  for (const [name, weight] of [...samples].sort((a, b) => b[1] - a[1]).slice(0, 30)) {
    console.log(`${(100 * weight / total).toFixed(2)}% ${name}`);
  }
}
