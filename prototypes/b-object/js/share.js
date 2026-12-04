// The finished piece. Deterministic: same report -> same pixels (seeded from statsSeedHex,
// fonts bundled locally, no clock or Math.random anywhere in the path).
import { drawLoom, drawPaper, makeGrain, wrapText } from './draw.js';
import { COLORS } from './cloth.js';
import { mulberry32 } from './util.js';

export const SHARE_W = 1080;
export const SHARE_H = 1350;

export function finishedState(cl) {
  return {
    warpP: 1, dyeP: 1, wovenRows: cl.R, loomA: 0, lift: 1, clothA: 1,
    shuttles: 0, shuttleA: 0, hoursA: 0, monthsA: 0, knotsA: 1, marksA: 0,
    fringeP: 1, labelP: 1, clock: 0,
  };
}

export function renderShare(cl, report, opts = {}) {
  const c = document.createElement('canvas');
  c.width = SHARE_W;
  c.height = SHARE_H;
  const ctx = c.getContext('2d');
  const rng = mulberry32(cl.seed ^ 0x5eed);
  drawPaper(ctx, SHARE_W, SHARE_H, makeGrain(cl.seed, 240));

  const M = 76;
  const runner = cl.kind === 'runner';
  // cloth placement
  let area;
  if (runner) area = { x: M - 10, y: 132, w: 600, h: SHARE_H - 132 - 96 };
  else area = { x: M, y: 150, w: SHARE_W - 2 * M, h: 720 };
  const fringeK = 1.17;
  const s = Math.min(area.w / cl.W, area.h / (cl.H * fringeK));
  const view = {
    ox: area.x + (area.w - cl.W * s) / 2,
    oy: area.y + (area.h - cl.H * s) / 2,
    s,
  };
  if (runner) view.ox = area.x + 10;
  // a hand-laid piece is never perfectly square to the page
  const tilt = (rng() - 0.5) * 0.012;
  ctx.save();
  const cx = view.ox + (cl.W * s) / 2, cy = view.oy + (cl.H * s) / 2;
  ctx.translate(cx, cy); ctx.rotate(tilt); ctx.translate(-cx, -cy);
  if (!opts.skipCloth) drawLoom(ctx, cl, finishedState(cl), view, { noMarkText: true });
  ctx.restore();
  // hour axis: the one piece of reading aid the cloth needs
  ctx.save();
  ctx.fillStyle = COLORS.muted;
  ctx.strokeStyle = COLORS.muted;
  ctx.font = '500 12px "Plex Mono"';
  ctx.textAlign = 'center';
  const axY = view.oy - cl.H * s * (fringeK - 1) / 2 - 14;
  for (let hh = 0; hh <= 24; hh += 6) {
    const x = view.ox + (cl.S + hh * 2 * cl.E) * cl.CW * s;
    ctx.fillText(String(hh).padStart(2, '0'), x, axY);
  }
  ctx.restore();

  // ---- typography
  const ink = COLORS.ink;
  const muted = COLORS.muted;
  const tx = runner ? Math.max(view.ox + cl.W * s + 56, 700) : M;
  const tw = runner ? SHARE_W - tx - M : SHARE_W - 2 * M;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink;
  ctx.font = '500 17px "Plex Mono"';
  ctx.letterSpacing = '3px';
  ctx.fillText('COAUTHORED', runner ? tx : M, 86);
  ctx.textAlign = 'right';
  ctx.fillText(String(report.year), SHARE_W - M, 86);
  ctx.textAlign = 'left';
  ctx.letterSpacing = '0px';
  ctx.fillStyle = COLORS.rule;
  ctx.fillRect(runner ? tx : M, 102, runner ? tw : SHARE_W - 2 * M, 1.5);

  let y = runner ? 196 : view.oy + cl.H * s * (1 + (fringeK - 1) / 2) + 70;
  const a = report.archetype;
  ctx.fillStyle = ink;
  const titleSize = runner ? 58 : 64;
  ctx.font = `400 ${titleSize}px "Newsreader"`;
  const tl = wrapText(ctx, a.title, tw);
  if (!runner) {
    // sampler layout: title left column, stats right column
    ctx.font = `400 ${titleSize}px "Newsreader"`;
  }
  const colW = runner ? tw : tw * 0.52;
  ctx.font = `400 ${titleSize}px "Newsreader"`;
  const tlines = wrapText(ctx, a.title, colW);
  tlines.forEach((l, i) => ctx.fillText(l, tx, y + i * titleSize * 1.0));
  y += (tlines.length - 1) * titleSize + 46;
  ctx.font = `italic 300 ${runner ? 27 : 30}px "Newsreader"`;
  ctx.fillStyle = '#4a3f35';
  const tag = wrapText(ctx, a.tagline, colW);
  tag.forEach((l, i) => ctx.fillText(l, tx, y + i * 36));
  y += tag.length * 36 + 24;

  // stats
  const stats = report.shareableStats.filter((st) => st.defaultSelected && !st.sensitiveByDefault).slice(0, 3);
  let sx = tx, sy = y + 28;
  if (!runner) { sx = M + tw * 0.58; sy = view.oy + cl.H * s * (1 + (fringeK - 1) / 2) + 64; }
  stats.forEach((st, i) => {
    const yy = sy + i * (runner ? 104 : 96);
    ctx.fillStyle = COLORS.rule;
    ctx.fillRect(sx, yy - 6, runner ? tw : tw * 0.42, 1);
    ctx.fillStyle = ink;
    ctx.font = '400 50px "Newsreader"';
    ctx.fillText(st.value, sx, yy + 46);
    ctx.fillStyle = muted;
    ctx.font = '500 13px "Plex Mono"';
    ctx.letterSpacing = '1.5px';
    ctx.fillText(st.label.toUpperCase() + (st.epistemic === 'estimated' ? ' · EST.' : ''), sx, yy + 72);
    ctx.letterSpacing = '0px';
  });

  // the one interpretive line, set apart and in italic
  if (runner && report.probableCause && report.probableCause.headline) {
    const py = sy + stats.length * 104 + 18;
    ctx.fillStyle = COLORS.rule;
    ctx.fillRect(tx, py - 6, tw, 1);
    ctx.fillStyle = '#4a3f35';
    ctx.font = 'italic 300 23px "Newsreader"';
    wrapText(ctx, report.probableCause.headline, tw).slice(0, 4).forEach((l, i) => ctx.fillText(l, tx, py + 30 + i * 29));
  }

  // legend: how to read it
  const legendY = runner ? SHARE_H - 352 : SHARE_H - 150;
  const lx = runner ? tx : M;
  const lw = runner ? tw : tw * 0.52;
  {
    const legendY2 = runner ? legendY : y + 30;
    ctx.fillStyle = muted;
    ctx.font = '500 12px "Plex Mono"';
    ctx.letterSpacing = '1.5px';
    ctx.fillText('HOW TO READ IT', lx, legendY2);
    ctx.letterSpacing = '0px';
    ctx.font = '400 15px "Plex Mono"';
    ctx.fillStyle = '#4a3f35';
    const leg = 'One row per day, top to bottom. Left to right, midnight to midnight. Dark threads: the hours you prompted. Colour: the model. Hem: the heaviest session.';
    wrapText(ctx, leg, lw).forEach((l, i) => ctx.fillText(l, lx, legendY2 + 28 + i * 23));
  }
  // dye swatches
  const dyes = Object.values(cl.dyes).sort((p, q) => q.total - p.total).slice(0, 4);
  let dy = runner ? SHARE_H - 186 : SHARE_H - 124;
  const dx0 = runner ? tx : M;
  ctx.font = '400 14px "Plex Mono"';
  dyes.forEach((d, i) => {
    const yy = runner ? dy + i * 25 : dy + (i % 2) * 25;
    const xx = runner ? dx0 : dx0 + Math.floor(i / 2) * 300;
    ctx.fillStyle = d.hex;
    ctx.fillRect(xx, yy - 10, 12, 12);
    ctx.fillStyle = '#4a3f35';
    ctx.fillText(`${d.displayName} · ${d.name}`, xx + 20, yy);
  });

  // colophon
  ctx.fillStyle = muted;
  ctx.font = '500 12px "Plex Mono"';
  ctx.letterSpacing = '2px';
  ctx.fillText(`${report.registration} · WOVEN LOCALLY`, runner ? tx : M, SHARE_H - 56);
  ctx.letterSpacing = '0px';
  c.clothView = view;
  return c;
}
