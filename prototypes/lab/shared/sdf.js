// Signed distance fields from anything you can draw on a 2D canvas (type, SVG paths, shapes).
// Felzenszwalb & Huttenlocher exact Euclidean distance transform, O(n) per row/column.
// Returns signed distance in pixels: negative inside, positive outside.

const INF = 1e20;
function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const dq = q - v[k]; d[q] = dq * dq + f[v[k]]; }
}
function edt(grid, w, h) {
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[y * w + x] = d[x];
  }
  return grid;
}

/** draw(ctx, w, h) paints the shape in opaque white on transparent. */
export function sdfFromDrawing(draw, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
  draw(ctx, w, h);
  const a = ctx.getImageData(0, 0, w, h).data;
  const outside = new Float64Array(w * h), inside = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) { const on = a[i * 4 + 3] > 127; outside[i] = on ? 0 : INF; inside[i] = on ? INF : 0; }
  edt(outside, w, h); edt(inside, w, h);
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = Math.sqrt(outside[i]) - Math.sqrt(inside[i]);
  return out;
}

/** Pack up to four fields into one RGBA float array (for an RGBA16F texture). */
export function pack4(fields, w, h) {
  const out = new Float32Array(w * h * 4);
  // flip Y so texture coordinates match GL conventions
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const src = y * w + x, dst = ((h - 1 - y) * w + x) * 4;
    for (let k = 0; k < 4; k++) out[dst + k] = fields[k] ? fields[k][src] : 1e3;
  }
  return out;
}
