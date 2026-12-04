// Export clean layered SVG files for every agent: default pose (front, 3/4) and each expression.
import { writeFileSync, mkdirSync } from 'node:fs';
import { agent, ORDER, CAST, EXPRESSIONS, COLORWAYS, svgDoc } from './cast.js';
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const box = (id) => { const c = CAST[id]; return { w: c.width + 140, h: c.height + 60 }; };
for (const id of ORDER) {
  const { w, h } = box(id);
  const wrap = (inner) => svgDoc(w, h, `<title>${CAST[id].name} (${CAST[id].family}) — Coauthored 2026</title>` + inner);
  writeFileSync(`${out}/${id}.svg`, wrap(agent(id, { x: w / 2, y: h - 20 })));
  writeFileSync(`${out}/${id}-3q.svg`, wrap(agent(id, { x: w / 2, y: h - 20, view: '3q' })));
  writeFileSync(`${out}/${id}-silhouette.svg`, wrap(agent(id, { x: w / 2, y: h - 20, silhouette: '#16161A' })));
  for (const e of EXPRESSIONS) writeFileSync(`${out}/${id}-expr-${e}.svg`, wrap(agent(id, { x: w / 2, y: h - 20, expr: e })));
}
const n = COLORWAYS.Nocturnal.fork; const { w, h } = box('fork');
writeFileSync(`${out}/fork-nocturnal-conductor.svg`, svgDoc(w + 60, h + 60, agent('fork', { x: (w + 60) / 2, y: h + 40, colorway: n, expr: 'content', acc: ['baton', 'bowtie', 'moon'], bowColor: '#FF48B0', armR: 156, armL: 52 })));
console.log('exported');
