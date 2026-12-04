// Real-time riso compositor for the OVERPRINT route (Canvas2D; a WebGL version crashed
// the headless renderer on this machine and is kept as riso-webgl.js.bak).
// Each ink is a plate canvas drawn every frame; coverage lives in ALPHA:
//   SOLID  = opaque white (full ink)      tone(v) = white at alpha v (screened as AM dots)
// Composite per ink: plate × (1 − screen) → alpha threshold (SVG filter) → colourise →
// knock out drum speckles → MULTIPLY over paper at the ink's misregistration offset.

export const INKS = { yellow: '#ffe800', pink: '#ff48b0', blue: '#0078bf', black: '#221e20' };
export const SOLID = '#ffffff';
export const tone = (v) => `rgba(255,255,255,${Math.max(0, Math.min(1, v)).toFixed(3)})`;

let filterInstalled = false;
function installFilter() {
  if (filterInstalled) return;
  filterInstalled = true;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.innerHTML = `<filter id="riso-thr" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncA type="linear" slope="14" intercept="-1.6"/></feComponentTransfer></filter>`;
  document.body.appendChild(svg);
}

function screenTile(cell, angleDeg) {
  // a seamless tile of AM dot distance (alpha = distance from dot centre, 0..0.8)
  const n = 96;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d');
  const img = x.createImageData(n, n);
  const a = (angleDeg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (ca * i + sa * j) / cell, v = (-sa * i + ca * j) / cell;
    const fu = u - Math.floor(u) - 0.5, fv = v - Math.floor(v) - 0.5;
    const d = Math.min(1, Math.sqrt(fu * fu + fv * fv) / 0.7071);
    const k = (j * n + i) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
    img.data[k + 3] = Math.round(d * 0.8 * 255);
  }
  x.putImageData(img, 0, 0);
  return c;
}

export function createRiso(parent, W, H, { order = ['yellow', 'pink', 'blue', 'black'], scale = 0.5 } = {}) {
  installFilter();
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  Object.assign(cv.style, { position: 'absolute', left: 0, top: 0, width: W + 'px', height: H + 'px' });
  parent.appendChild(cv);
  const out = cv.getContext('2d');
  const MG = 64; // plate margin so misregistered inks never expose a plate edge
  const WW = W + 2 * MG, HH = H + 2 * MG;
  const work = document.createElement('canvas'); work.width = WW; work.height = HH;
  const wx = work.getContext('2d');
  const work2 = document.createElement('canvas'); work2.width = WW; work2.height = HH;
  const wx2 = work2.getContext('2d');
  const pw = Math.round(WW * scale), ph = Math.round(HH * scale);
  const plates = {};
  // seamless screens: 0° tiles need cell | 96; 45° tiles need cell·√2 | 96
  const SCR = { yellow: [12, 0], pink: [9.6, 0], blue: [96 / 8 / Math.SQRT2, 45], black: [96 / 7 / Math.SQRT2, 45] };
  order.forEach((name) => {
    const c = document.createElement('canvas');
    c.width = pw; c.height = ph;
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    ctx.translate(MG, MG);
    plates[name] = { canvas: c, ctx, screen: out.createPattern(screenTile(...SCR[name]), 'repeat') };
  });
  const paper = new Image();
  const grain = new Image();
  const ready = Promise.all([
    new Promise((r) => { paper.onload = r; paper.onerror = r; paper.src = '/production/round2/art/textures/paper.png'; }),
    new Promise((r) => { grain.onload = r; grain.onerror = r; grain.src = '/production/round2/art/textures/fine-grain.png'; }),
  ]);
  let grainPat = null;

  return {
    canvas: cv, plates, ready,
    begin() {
      for (const p of Object.values(plates)) {
        p.ctx.save(); p.ctx.setTransform(1, 0, 0, 1, 0, 0);
        p.ctx.globalCompositeOperation = 'source-over';
        p.ctx.clearRect(0, 0, pw, ph); p.ctx.restore();
        p.ctx.globalCompositeOperation = 'lighter';
      }
    },
    end({ offsets = {}, boil = 0, on = {} } = {}) {
      out.globalCompositeOperation = 'source-over';
      out.globalAlpha = 1;
      if (paper.naturalWidth) out.drawImage(paper, (boil * 37) % 300, (boil * 53) % 300, W, H, 0, 0, W, H); else { out.fillStyle = '#f2ede4'; out.fillRect(0, 0, W, H); }
      if (!grainPat && grain.naturalWidth) grainPat = out.createPattern(grain, 'repeat');
      for (const name of order) {
        if ((on[name] ?? 1) <= 0) continue;
        const p = plates[name];
        const [ox, oy] = offsets[name] || [0, 0];
        wx.globalCompositeOperation = 'source-over';
        wx.clearRect(0, 0, WW, HH);
        wx.drawImage(p.canvas, 0, 0, WW, HH);
        wx.globalCompositeOperation = 'destination-out';
        wx.fillStyle = p.screen;
        wx.fillRect(0, 0, WW, HH);
        wx2.globalCompositeOperation = 'source-over';
        wx2.clearRect(0, 0, WW, HH);
        wx2.filter = 'url(#riso-thr)';
        wx2.drawImage(work, 0, 0);
        wx2.filter = 'none';
        if (grainPat) {
          wx2.globalCompositeOperation = 'destination-out';
          wx2.save();
          wx2.translate(-((boil * 131 + name.length * 97) % 1024), -((boil * 71 + name.length * 41) % 1024));
          wx2.globalAlpha = 0.9;
          wx2.fillStyle = grainPat;
          wx2.fillRect(0, 0, WW + 1024, HH + 1024);
          wx2.restore();
        }
        wx2.globalCompositeOperation = 'source-in';
        wx2.fillStyle = INKS[name];
        wx2.fillRect(0, 0, WW, HH);
        out.globalCompositeOperation = 'multiply';
        out.drawImage(work2, ox - MG, oy - MG);
      }
      out.globalCompositeOperation = 'source-over';
    },
  };
}

/** Erase a shape from a plate (knockout). fn(ctx) draws the shape. */
export function knock(plate, fn) {
  const c = plate.ctx;
  c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#fff'; c.strokeStyle = '#fff'; fn(c); c.restore();
  c.globalCompositeOperation = 'lighter';
}
export function draw(plate, fn) {
  const c = plate.ctx;
  c.save(); c.globalCompositeOperation = 'lighter'; fn(c); c.restore();
}
