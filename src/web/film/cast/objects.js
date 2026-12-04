// Story objects that bridge shots. v3: the compacted year as a dense black cube.
import { numeral, INK, INKS } from './kit.js';

/**
 * yearCube(cx, cy, size, { id, k, plate, digits, face })
 * The year after compaction: a dense black cube whose front face still shows the crushed 2026 inside it,
 * layered like strata (each layer is 2026 squashed flatter than the last). Flat cel 3D: front, top and side faces.
 * k (0..1) = how crushed the strata look (0 = loosely stacked, 1 = dense). plate = misregistered pink plate offset (px).
 * Scales cleanly to fill the frame (the 7.267 → 7.800 grow, then the camera goes inside the face at 8.0).
 */
export function yearCube(cx, cy, size, o = {}) {
  const id = o.id || 'cube';
  const k = o.k ?? 1;
  const d = size * 0.14;
  const x0 = cx - size / 2, y0 = cy - size / 2, x1 = cx + size / 2, y1 = cy + size / 2;
  const plate = o.plate ?? size * 0.02;
  let s = '';
  if (plate) s += `<rect x="${x0 + plate}" y="${y0 + plate}" width="${size}" height="${size}" fill="${INKS.pink}"/>`;
  s += `<path d="M${x0} ${y0} L${x0 + d} ${y0 - d} L${x1 + d} ${y0 - d} L${x1} ${y0} Z" fill="#30303A"/>`;
  s += `<path d="M${x1} ${y0} L${x1 + d} ${y0 - d} L${x1 + d} ${y1 - d} L${x1} ${y1} Z" fill="#0B0B0E"/>`;
  s += `<rect x="${x0}" y="${y0}" width="${size}" height="${size}" fill="${o.face || INK}"/>`;
  // the strata: 2026 crushed into layers, slightly misaligned, visible as near-black relief on the face
  s += `<clipPath id="${id}-face"><rect x="${x0}" y="${y0}" width="${size}" height="${size}"/></clipPath><g clip-path="url(#${id}-face)">`;
  const layers = 7;
  let y = y1 - size * 0.04;
  for (let i = 0; i < layers; i++) {
    const sq = (0.08 + 0.06 * (layers - i) / layers) * (1.35 - 0.35 * k); // lower layers are crushed hardest
    const fs = size * 0.62;
    const h = fs * 0.736 * sq;
    const nx = x0 - size * 0.06 + ((i * 37) % 11 - 5) * size * 0.012;
    const tone = i % 2 ? '#26262E' : '#2E2E38';
    const tilt = ((i * 53) % 7 - 3) * 0.4 * k;
    s += `<g transform="translate(${nx} ${y}) rotate(${tilt}) scale(1 ${sq}) translate(${-nx} ${-y})">${numeral('2026', nx, y, fs, { fill: tone, track: -0.05 }).svg}</g>`;
    y -= h + size * 0.012;
  }
  // one last, freshest layer on top still legible: the year's ghost
  s += `<g transform="translate(${x0 + size * 0.05} ${y0 + size * 0.36}) scale(1 0.42) translate(${-(x0 + size * 0.05)} ${-(y0 + size * 0.36)})">${numeral('2026', x0 + size * 0.05, y0 + size * 0.36, size * 0.3, { fill: '#3A3A46', track: -0.04 }).svg}</g>`;
  s += '</g>';
  return s;
}
