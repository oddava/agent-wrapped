// Dev-time: convert a variable TTF instance into three.js typeface JSON (FontLoader format).
// node prototypes/lab/tools/make-typeface.mjs <in.ttf> <out.json> wght=900 wdth=110
import { readFile, writeFile } from 'node:fs/promises';
import * as opentype from '../node_modules/opentype.js/dist/opentype.mjs';

const [, , input, output, ...axes] = process.argv;
const variation = Object.fromEntries(axes.map(a => { const [k, v] = a.split('='); return [k, +v]; }));
const buf = await readFile(input);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const chars = '0123456789:,.≈→←↓\'’ABCDEFGHIJKLMNOPQRSTUVWXYZ ';
const glyphs = {};
for (const ch of chars) {
  const g0 = font.charToGlyph(ch);
  const g = font.variation ? font.variation.getTransform(g0, variation) : g0;
  const o = [];
  for (const c of g.path.commands) {
    if (c.type === 'M') o.push('m', c.x, c.y);
    else if (c.type === 'L') o.push('l', c.x, c.y);
    else if (c.type === 'Q') o.push('q', c.x, c.y, c.x1, c.y1);
    else if (c.type === 'C') o.push('b', c.x, c.y, c.x1, c.y1, c.x2, c.y2);
  }
  const bb = g.getBoundingBox();
  glyphs[ch] = { ha: Math.round(g.advanceWidth), x_min: Math.round(bb.x1), x_max: Math.round(bb.x2), o: o.map(v => (typeof v === 'number' ? Math.round(v) : v)).join(' ') };
}
const json = {
  glyphs, familyName: `${font.names.fontFamily?.en ?? 'font'} ${JSON.stringify(variation)}`, ascender: font.ascender, descender: font.descender,
  underlinePosition: font.tables.post.underlinePosition, underlineThickness: font.tables.post.underlineThickness,
  boundingBox: { yMin: font.tables.head.yMin, xMin: font.tables.head.xMin, yMax: font.tables.head.yMax, xMax: font.tables.head.xMax },
  resolution: font.unitsPerEm, original_font_information: { license: 'SIL Open Font License 1.1 (see OFL-Anybody.txt)', source: 'google/fonts ofl/anybody', variation },
};
await writeFile(output, JSON.stringify(json));
console.log('wrote', output, Object.keys(glyphs).length, 'glyphs', variation, glyphs['9'].ha);
