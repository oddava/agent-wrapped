/**
 * Tiny geometry kit for the motion layers and the share poster.
 * Everything returns plain SVG path strings, so the same shapes can be
 * rendered by React, serialized into an exported SVG, or fed to Path2D.
 */
export type Pt = readonly [number, number];

const f = (n: number) => (Math.round(n * 10) / 10).toString();

/** Deterministic PRNG (mulberry32). Same seed, same artwork, every time. */
export function rng(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Catmull-Rom through the points, emitted as cubic Béziers. Command structure depends only on point count. */
export function smoothPath(pts: readonly Pt[], opts: { move?: boolean } = {}): string {
  if (pts.length === 0) return '';
  const out: string[] = [];
  if (opts.move !== false) out.push(`M${f(pts[0]![0])} ${f(pts[0]![1])}`);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    out.push(`C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(p2[0])} ${f(p2[1])}`);
  }
  return out.join('');
}

export function linePath(pts: readonly Pt[]): string {
  return pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('');
}

/** A sine-ish wave sampled across [x0, x1]. */
export function wavePts(o: { x0: number; x1: number; y: number; amp: number; freq: number; phase: number; n?: number; wobble?: number }): Pt[] {
  const n = o.n ?? 14;
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = o.x0 + (o.x1 - o.x0) * t;
    const y =
      o.y +
      Math.sin(t * Math.PI * 2 * o.freq + o.phase) * o.amp +
      Math.sin(t * Math.PI * 2 * o.freq * 2.3 + o.phase * 1.7) * o.amp * (o.wobble ?? 0.25);
    pts.push([x, y]);
  }
  return pts;
}

/** Point on a circle; angle in degrees, 0 = 12 o'clock, clockwise. */
export function polar(cx: number, cy: number, r: number, deg: number): Pt {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

export function arcPath(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${f(x0)} ${f(y0)}A${f(r)} ${f(r)} 0 ${large} 1 ${f(x1)} ${f(y1)}`;
}

/** Ring segment between radii r0 < r1, from a0 to a1 degrees. */
export function annularPath(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const [ax, ay] = polar(cx, cy, r1, a0);
  const [bx, by] = polar(cx, cy, r1, a1);
  const [cx2, cy2] = polar(cx, cy, r0, a1);
  const [dx, dy] = polar(cx, cy, r0, a0);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${f(ax)} ${f(ay)}A${f(r1)} ${f(r1)} 0 ${large} 1 ${f(bx)} ${f(by)}L${f(cx2)} ${f(cy2)}A${f(r0)} ${f(r0)} 0 ${large} 0 ${f(dx)} ${f(dy)}Z`;
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
