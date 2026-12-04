// Stage drawing for the loom and the cloth. Everything is a pure function of
// (cloth model, state, view), so pause / back / replay can never desync.
import { rgbToCss, clamp, mix, hexToRgb, mulberry32, monthShort } from './util.js';
import { COLORS } from './cloth.js';

const WOOD = '#6b4b33';
const WOOD_DARK = '#4a3322';

export function makeGrain(seed, size = 220) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = rng();
    const a = v > 0.985 ? 26 : v > 0.93 ? 10 : 0;
    const dark = rng() > 0.35;
    img.data[i * 4] = dark ? 60 : 255;
    img.data[i * 4 + 1] = dark ? 48 : 250;
    img.data[i * 4 + 2] = dark ? 36 : 240;
    img.data[i * 4 + 3] = a;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function drawPaper(ctx, w, h, grain) {
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, w, h);
  if (grain) {
    const pat = ctx.createPattern(grain, 'repeat');
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
  }
}

// view: { ox, oy, s } maps cloth buffer px -> screen px
export function drawLoom(ctx, cl, st, view, opts = {}) {
  const { ox, oy, s } = view;
  const W = cl.W * s;
  const H = cl.H * s;
  const top = oy;
  const bot = oy + H;
  const ext = Math.max(28, H * 0.075);
  const loomTop = top - ext;
  const loomBot = bot + ext;
  const fellY = top + st.wovenRows * cl.CH * s;
  const endW = cl.CW * s;
  const lw = Math.max(0.6, endW * 0.74);
  const loomA = st.loomA;

  // --- soft shadow under the finished cloth
  if (st.lift > 0 && st.wovenRows > 0) {
    ctx.save();
    ctx.globalAlpha = 0.32 * st.lift;
    ctx.shadowColor = 'rgba(60,40,20,0.55)';
    ctx.shadowBlur = 26 * st.lift + 6;
    ctx.shadowOffsetY = 10 * st.lift;
    ctx.fillStyle = '#d8ccb6';
    ctx.fillRect(ox + 2, top + 2, W - 4, H - 4);
    ctx.restore();
  }

  // --- beams
  if (loomA > 0 && st.warpP > 0) {
    ctx.save();
    ctx.globalAlpha = loomA * clamp(st.warpP * 3);
    const bh = Math.max(5, ext * 0.22);
    for (const y of [loomTop - bh, loomBot]) {
      ctx.fillStyle = WOOD;
      ctx.fillRect(ox - endW * 6, y, W + endW * 12, bh);
      ctx.fillStyle = WOOD_DARK;
      ctx.fillRect(ox - endW * 6, y + bh * 0.72, W + endW * 12, bh * 0.28);
    }
    ctx.restore();
  }

  // --- unwoven warp (and the warp above the cloth while it is still on the loom)
  if (st.warpP > 0) {
    const dyeLine = loomBot - st.dyeP * (loomBot - loomTop);
    ctx.save();
    ctx.lineWidth = lw;
    ctx.lineCap = 'butt';
    for (let i = 0; i < cl.C; i++) {
      const delay = (i / cl.C) * 0.55;
      const g = clamp((st.warpP - delay) / 0.45);
      if (g <= 0) continue;
      const x = ox + (i + 0.5) * endW;
      const yEnd = loomTop + (loomBot - loomTop) * g;
      const undyed = rgbToCss(cl.warpUndyed[i]);
      const dyed = rgbToCss(cl.warpDyed[i]);
      // segments to draw: [loomTop, top] (above cloth, only while on loom) and [fell, loomBot]
      const segs = [];
      if (st.wovenRows <= 0) segs.push([loomTop, yEnd, loomA]);
      else {
        if (loomA > 0) segs.push([loomTop, top, loomA]);
        segs.push([fellY, Math.min(yEnd, loomBot), st.wovenRows >= cl.R - 0.01 ? loomA : 1]);
      }
      for (const [y0, y1, a] of segs) {
        if (y1 <= y0 || a <= 0) continue;
        ctx.globalAlpha = a;
        if (st.dyeP > 0 && dyeLine < y1) {
          const split = Math.max(y0, dyeLine);
          if (split > y0) { ctx.strokeStyle = undyed; line(ctx, x, y0, x, split); }
          ctx.strokeStyle = dyed; line(ctx, x, split, x, y1);
        } else {
          ctx.strokeStyle = undyed; line(ctx, x, y0, x, y1);
        }
      }
    }
    ctx.restore();
    // dye bath meniscus
    if (st.dyeP > 0 && st.dyeP < 1 && st.wovenRows <= 0) {
      ctx.save();
      ctx.globalAlpha = 0.35 * Math.sin(Math.PI * st.dyeP);
      ctx.strokeStyle = '#262a3b';
      ctx.lineWidth = 1;
      line(ctx, ox - endW * 3, dyeLine, ox + W + endW * 3, dyeLine);
      ctx.restore();
    }
  }

  // --- woven cloth
  if (st.wovenRows > 0) {
    const rowsPx = Math.min(cl.H, st.wovenRows * cl.CH);
    ctx.save();
    ctx.globalAlpha = st.clothA;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cl.canvas, 0, 0, cl.W, rowsPx, ox, top, W, rowsPx * s);
    ctx.restore();
  }

  // --- reed + shuttles at the fell while weaving
  if (st.shuttles > 0 && st.wovenRows > 0 && st.wovenRows < cl.R) {
    ctx.save();
    ctx.globalAlpha = st.shuttleA;
    ctx.fillStyle = WOOD_DARK;
    ctx.fillRect(ox - endW * 4, fellY + 2, W + endW * 8, Math.max(2, s * 6));
    const row = cl.rows[Math.max(0, Math.min(cl.R - 1, Math.floor(st.wovenRows)))];
    const n = st.shuttles;
    for (let k = 0; k < n; k++) {
      const ph = (st.clock * (0.9 + k * 0.07) + k / n) % 2;
      const tt = ph < 1 ? ph : 2 - ph;
      const e = 0.5 - 0.5 * Math.cos(Math.PI * tt);
      const sx = ox - endW * 10 + e * (W + endW * 20);
      const sy = fellY + 2 + Math.max(2, s * 6) + 9 + k * Math.max(7, s * 16);
      drawShuttle(ctx, sx, sy, Math.max(38, W * 0.13), row && row.rgb ? rgbToCss(row.rgb) : '#cdbb9a');
    }
    ctx.restore();
  }

  // --- hour scale above the warp
  if (st.hoursA > 0) {
    ctx.save();
    ctx.globalAlpha = st.hoursA;
    ctx.fillStyle = COLORS.muted;
    ctx.strokeStyle = COLORS.muted;
    ctx.font = `500 ${opts.small ? 10 : 11}px "Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 1;
    const y = loomTop - Math.max(10, ext * 0.22) - 12;
    for (let h = 0; h <= 24; h += 6) {
      const x = ox + (cl.S + h * 2 * cl.E) * endW;
      ctx.fillText(String(h).padStart(2, '0'), x, y);
      line(ctx, x, y + 4, x, y + 8);
    }
    ctx.restore();
  }

  // --- month points labels (film only; the share artifact never carries dates)
  if (st.monthsA > 0 && st.wovenRows > 0) {
    ctx.save();
    ctx.font = `500 ${opts.small ? 9 : 10}px "Plex Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    let lastY = -1e9;
    for (const m of cl.monthMarks) {
      if (m.row > st.wovenRows) break;
      const y = top + m.row * cl.CH * s;
      if (y - lastY < 13) continue;
      lastY = y;
      ctx.globalAlpha = st.monthsA * 0.9;
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(monthShort(m.month).toUpperCase(), ox - 8, y + 1);
    }
    ctx.restore();
  }

  // --- longest streak bracket (right margin, film only)
  const sr = cl.streakRows;
  const streakA = st.monthsA * (1 - st.marksA);
  if (streakA > 0 && sr && sr.from != null && sr.days > 1 && sr.from <= st.wovenRows) {
    const y0 = top + sr.from * cl.CH * s;
    const y1 = top + Math.min(sr.to, st.wovenRows) * cl.CH * s;
    ctx.save();
    ctx.globalAlpha = streakA;
    ctx.strokeStyle = '#a2372a';
    ctx.lineWidth = 1.5;
    const x = ox + W + 8;
    ctx.beginPath(); ctx.moveTo(x - 4, y0); ctx.lineTo(x, y0); ctx.lineTo(x, y1); ctx.lineTo(x - 4, y1); ctx.stroke();
    ctx.fillStyle = '#a2372a';
    ctx.font = `500 ${opts.small ? 9 : 10}px "Plex Mono", monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(opts.small ? `${sr.days}D` : `${sr.days} DAYS STRAIGHT`, x + 6, (y0 + y1) / 2);
    ctx.restore();
  }

  // --- longest-night running stitch & main-event knot
  if (st.knotsA > 0) {
    ctx.save();
    ctx.globalAlpha = st.knotsA;
    for (const sti of cl.stitches) {
      if (sti.y / cl.CH > st.wovenRows) continue;
      ctx.strokeStyle = '#a2372a';
      ctx.lineWidth = Math.max(1.4, s * 3);
      ctx.setLineDash([Math.max(3, s * 9), Math.max(2, s * 5)]);
      line(ctx, ox + sti.x0 * s, top + sti.y * s, ox + sti.x1 * s, top + sti.y * s);
    }
    ctx.setLineDash([]);
    for (const k of cl.knots) {
      if (k.y / cl.CH > st.wovenRows) continue;
      const r = Math.max(2.6, s * 7);
      const x = ox + k.x * s, y = top + k.y * s;
      ctx.fillStyle = '#c9981f';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a5a10'; ctx.lineWidth = Math.max(0.8, r * 0.3);
      ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0.3, 4.6); ctx.stroke();
    }
    ctx.restore();
  }

  // --- dye-lot marks (right margin)
  if (st.marksA > 0) {
    ctx.save();
    ctx.globalAlpha = st.marksA;
    ctx.font = `500 ${opts.small ? 9 : 11}px "Plex Mono", monospace`;
    ctx.textBaseline = 'middle';
    let prevY = -1e9;
    let stack = 0;
    for (const m of cl.lotMarks.slice().sort((a, b) => a.row - b.row)) {
      let y = top + m.row * cl.CH * s;
      if (y - prevY < 16) { stack++; y = prevY + 16; } else stack = 0;
      prevY = y;
      const d = cl.dyes[m.family];
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      line(ctx, ox + W + 4, y, ox + W + 22, y);
      ctx.fillStyle = d ? d.hex : COLORS.ink;
      ctx.fillRect(ox + W + 26, y - 5, 10, 10);
      if (!opts.noMarkText) {
        ctx.fillStyle = COLORS.ink;
        ctx.textAlign = 'left';
        const nm = d ? (opts.small ? d.displayName.split(' ').slice(-1)[0] : d.displayName) : m.family;
        const t = m.kind === 'migrate' ? `→ ${nm}` : `+ ${nm}`;
        ctx.fillText(t, ox + W + 42, y);
      }
    }
    ctx.restore();
  }

  // --- fringe after cutting
  if (st.fringeP > 0) {
    const fl = ext * 0.95 * st.fringeP;
    ctx.save();
    ctx.lineCap = 'round';
    const groups = 24;
    const per = (cl.C - 2 * cl.S) / groups;
    for (let g = 0; g < groups; g++) {
      const t = cl.tassels[g];
      const i0 = cl.S + g * per;
      const cx = ox + (i0 + per / 2) * endW;
      const colr = rgbToCss(cl.warpDyed[Math.floor(i0 + per / 2)]);
      for (const side of [-1, 1]) {
        const L = fl * (side < 0 ? t.top : t.bottom);
        const y0 = side < 0 ? top : bot;
        ctx.strokeStyle = colr;
        ctx.lineWidth = Math.max(0.6, endW * 0.6);
        for (let e = 0; e < per; e += 1) {
          const x = ox + (i0 + e + 0.5) * endW;
          const knotY = y0 + side * Math.min(L * 0.28, 10);
          ctx.beginPath();
          ctx.moveTo(x, y0);
          ctx.lineTo(cx, knotY);
          ctx.lineTo(cx + (e - per / 2) * endW * 0.35 + (t.twist - 0.5) * 3, y0 + side * L);
          ctx.stroke();
        }
        ctx.fillStyle = colr;
        ctx.beginPath();
        ctx.arc(cx, y0 + side * Math.min(L * 0.28, 10), Math.max(1.2, endW * 0.9), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // --- woven label, sewn on
  if (st.labelP > 0) {
    const r = cl.labelRect;
    const p = st.labelP;
    const slide = (1 - p) * 30;
    const x = ox + r.x * s + slide;
    const y = top + r.y * s;
    ctx.save();
    ctx.globalAlpha = clamp(p * 2);
    ctx.shadowColor = 'rgba(50,35,20,0.35)';
    ctx.shadowBlur = 6 * s + 2;
    ctx.shadowOffsetY = 2 * s + 1;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cl.label, x, y, r.w * s, r.h * s);
    ctx.restore();
    // corner stitches appear one by one
    const corners = [[0.03, 0.12], [0.97, 0.12], [0.97, 0.88], [0.03, 0.88]];
    ctx.save();
    ctx.strokeStyle = '#a2372a';
    ctx.lineWidth = Math.max(1, s * 2.2);
    corners.forEach(([cx, cy], k) => {
      const a = clamp((p - 0.45 - k * 0.12) / 0.1);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      const px = x + cx * r.w * s, py = y + cy * r.h * s;
      const d = Math.max(3, s * 8);
      line(ctx, px - d * 0.5, py - d * 0.5, px + d * 0.5, py + d * 0.5);
      line(ctx, px - d * 0.5, py + d * 0.5, px + d * 0.5, py - d * 0.5);
    });
    ctx.restore();
  }
}

function drawShuttle(ctx, x, y, len, weftColor) {
  const h = len * 0.24;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#8a6142';
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(-len * 0.3, -h / 2, 0, -h / 2);
  ctx.quadraticCurveTo(len * 0.3, -h / 2, len / 2, 0);
  ctx.quadraticCurveTo(len * 0.3, h / 2, 0, h / 2);
  ctx.quadraticCurveTo(-len * 0.3, h / 2, -len / 2, 0);
  ctx.fill();
  ctx.fillStyle = weftColor;
  ctx.fillRect(-len * 0.2, -h * 0.22, len * 0.4, h * 0.44);
  ctx.restore();
}

function line(ctx, x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

// --- pre-loom scenes -------------------------------------------------------

export function drawSpools(ctx, report, area, a, t, cl) {
  if (a <= 0) return;
  const hs = report.capturedWindow.perHarness || [];
  const n = Math.max(hs.length, 1);
  const gap = Math.min(area.w / (n + 0.6), 170);
  const cy = area.y + area.h * 0.5;
  const coneH = Math.min(area.h * 0.36, 190);
  const coneW = coneH * 0.62;
  ctx.save();
  ctx.globalAlpha = a;
  hs.forEach((h, k) => {
    const cx = area.x + area.w / 2 + (k - (n - 1) / 2) * gap;
    const appear = clamp(a * 1.4 - k * 0.12);
    const yy = cy + (1 - appear) * 18;
    ctx.globalAlpha = a * appear;
    // cone
    ctx.fillStyle = '#d9cdb4';
    ctx.beginPath();
    ctx.moveTo(cx - coneW * 0.18, yy - coneH / 2);
    ctx.lineTo(cx + coneW * 0.18, yy - coneH / 2);
    ctx.lineTo(cx + coneW / 2, yy + coneH / 2);
    ctx.lineTo(cx - coneW / 2, yy + coneH / 2);
    ctx.closePath();
    ctx.fill();
    // wound yarn lines; amount of yarn ~ sessions
    const wound = clamp(Math.log10(1 + h.sessions) / 3);
    ctx.strokeStyle = 'rgba(90,70,50,0.28)';
    ctx.lineWidth = 1;
    const lines = Math.round(10 + wound * 26);
    for (let i = 0; i < lines; i++) {
      const f = i / lines;
      const y = yy - coneH / 2 + f * coneH;
      const half = coneW * (0.18 + 0.32 * f);
      ctx.beginPath();
      ctx.moveTo(cx - half, y);
      ctx.lineTo(cx + half, y + 2);
      ctx.stroke();
    }
    // core tube
    ctx.fillStyle = '#7a5a3d';
    ctx.fillRect(cx - coneW * 0.08, yy - coneH / 2 - 10, coneW * 0.16, 12);
    // labels
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = 'center';
    ctx.font = '500 13px "Plex Mono", monospace';
    ctx.fillText(h.displayName, cx, yy + coneH / 2 + 24);
    ctx.fillStyle = COLORS.muted;
    ctx.font = '400 11px "Plex Mono", monospace';
    ctx.fillText(`${h.sessions.toLocaleString('en-US')} sessions`, cx, yy + coneH / 2 + 41);
  });
  ctx.restore();
}

// Punched-card chain: one card per day, one hole column per half hour (as Jacquard: one card per pick).
export function drawCards(ctx, report, area, a, p) {
  if (a <= 0) return;
  const days = report.helicorder.days || [];
  const n = days.length;
  const cardW = Math.min(area.w * 0.86, 620);
  const hole = cardW / 54;
  const cardH = hole * 3.2;
  const cx = area.x + area.w / 2;
  const x0 = cx - cardW / 2;
  const cur = p * n;
  const visible = Math.ceil(area.h / (cardH + 4)) + 2;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.rect(area.x - 40, area.y, area.w + 80, area.h);
  ctx.clip();
  const baseY = area.y + area.h * 0.62;
  for (let k = -visible; k <= 2; k++) {
    const di = Math.floor(cur) + k;
    if (di < 0 || di >= n) continue;
    const frac = cur - Math.floor(cur);
    const y = baseY + (k - frac) * (cardH + 4);
    const punched = di < cur;
    ctx.fillStyle = '#e8dcc3';
    ctx.fillRect(x0, y, cardW, cardH);
    ctx.strokeStyle = 'rgba(90,70,50,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 0.5, y + 0.5, cardW - 1, cardH - 1);
    // lacing holes
    ctx.fillStyle = COLORS.paper;
    for (const lx of [hole * 1.5, cardW - hole * 1.5]) {
      ctx.beginPath(); ctx.arc(x0 + lx, y + cardH / 2, hole * 0.45, 0, Math.PI * 2); ctx.fill();
    }
    const b = days[di].buckets;
    for (let i = 0; i < 48; i++) {
      const hx = x0 + hole * 3 + i * hole + hole / 2;
      const on = b[i] > 0 && punched;
      ctx.beginPath();
      ctx.arc(hx, y + cardH / 2, hole * (on ? 0.34 : 0.12), 0, Math.PI * 2);
      ctx.fillStyle = on ? '#2a211b' : 'rgba(90,70,50,0.25)';
      ctx.fill();
    }
  }
  // punch head
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x0 - 8, baseY - 3, cardW + 16, cardH + 6);
  ctx.restore();
}

export function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

export { mix, hexToRgb };
