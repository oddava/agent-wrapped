// Brush-ink alarm clock (art director's A3-handless plates) as riso plates with live hands.
// Pivots from production/round2/art/imagegen/A3-handless/notes.txt.
const BASE = '/production/round2/art/imagegen/A3-handless/';
const DIAL = { file: 'clock-v2.png', pivot: [1036.3, 1082.2], axis: -3.7 };

function toMask(img) {
  // black-on-white plate → white coverage in alpha
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) {
    const a = 255 - d.data[i];
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
    d.data[i + 3] = a;
  }
  x.putImageData(d, 0, 0);
  return c;
}
function load(src) {
  return new Promise((r) => { const i = new Image(); i.onload = () => r(toMask(i)); i.src = BASE + src; });
}

export async function loadClock() {
  const [dial, hour, minute] = await Promise.all([load(DIAL.file), load('hand-hour-v1.png'), load('hand-minute-v1.png')]);
  return { dial, hour, minute };
}

/**
 * Draw the clock into plate contexts.
 * ctxInk: the ink plate for line art (black); ctxFill: plate for the dial flood (yellow), or null.
 * minutes: clock time in minutes (fractional ok). x,y: pivot position on stage. size: px for 2048 art.
 * ring: 0..1 bell vibration (rotational shake). smear: minute-hand smear copies.
 */
export function drawClock(C, ctxInk, ctxFill, { minutes, x, y, size = 760, ring = 0, tilt = 0, smear = 0, t = 0 }) {
  const k = size / 2048;
  const [px, py] = DIAL.pivot;
  const wob = ring * Math.sin(t * 90) * 4;
  const place = (c, fn) => { c.save(); c.translate(x, y); c.rotate(((tilt + wob) * Math.PI) / 180); fn(c); c.restore(); };
  if (ctxFill) place(ctxFill, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc((1000 - px) * k, (1060 - py) * k, 470 * k, 0, Math.PI * 2); c.fill(); });
  place(ctxInk, (c) => {
    c.drawImage(C.dial, -px * k, -py * k, 2048 * k, 2048 * k);
    const hand = (img, deg, alpha = 1) => {
      c.save(); c.rotate(((deg + DIAL.axis) * Math.PI) / 180); c.globalAlpha = alpha;
      c.drawImage(img, -1024 * k, -1024 * k, 2048 * k, 2048 * k); c.restore();
    };
    const mDeg = (minutes % 60) * 6, hDeg = ((minutes / 60) % 12) * 30;
    for (let s = 1; s <= 3 && smear > 0; s++) hand(C.minute, mDeg - s * smear, 0.45 / s);
    hand(C.hour, hDeg);
    hand(C.minute, mDeg);
  });
}
