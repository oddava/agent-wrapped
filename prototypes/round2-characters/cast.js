// The Coauthors: original agent-character library for Coauthored 2026.
// Pure functions that return layered SVG markup. Works in the browser and in Node. No inline style attributes (CSP-safe).
// Every part is its own <g data-part="..."> so it can be posed, rigged and swapped.
// Local coordinates: origin = ground point between the feet, y up is negative.
//
// CHANGELOG (API is additive; nothing renamed or removed — see CHANGES.md for details)
// v4 (2026-12-04, pass 4: night relight, high camera, switching off, PATCH in the 9, perching)
//   + lit: { angle, k, shadow }   one warm key light: FULL colour on the lit side, one flat navy shadow shape on the far side
//                                 (per part: body, arms, crest). angle = screen-space direction toward the light (deg, 0 = right,
//                                 -90 = up). k = lit fraction (1 all lit .. 0 all shadow). No tinting, no hue shift.
//   + contact (colour)            flat contact shadow under the feet (use instead of mirrored cast shadows)
//   + cam: 'high'                 high-camera drawing: seated feet become boots pointing at the viewer (no "wheels")
//   + perch (bool)                sitting on an edge (a grid row): body on the line, legs hang in front; legL/legR swing them (deg)
//   + eyesOnly (bool)             draw only the eyes (FORK in the dark); eyeColor overrides the eye colour
//   + EXPRESSIONS += 'indignant';  mouths += 'pout'
//   + SWITCH_OFF[id]              4 drawings per agent falling asleep; each has litK for lit.k
//   + FORK_DARK                   FORK lit → glance → eyes only; FORK_TURN works with eyesOnly for the turn in the dark
//   + CAST[id].box                body extents [x0, y0, x1, y1] (local units)
// v3 (2026-12-04, pass 3: close-ups, impact, depth, night)
//   + cu (bool)                   close-up detail: cel side-shade + toy tampo mark + sole tint; for shots >= 45% frame height
//   + EXPRESSIONS += 'blinkHalf' (2-drawing blink in-between), 'crushed', 'snap', 'side'
//   + mouths += 'pinch', 'tremble'
//   + droop (px)                  BASH: the nose sags (deflated / "So close.")
//   + stretch (px)                BASH: clean tapered stretch backward along the motion (replaces the blob smear)
//   ~ sit is now a true seated silhouette: body on the ground, feet forward with soles to camera
//   + POSES += blinkHalf, blinkShut, soClose, soClose2, climbL, climbR, hang, pushUp, doze1, doze2, doze3, snap, launch
//   + IMPACT[id]                   designed silhouette poses for the 12.0 impact frames
//   + FORK_TURN[4]                 FORK's turn to camera, 4 drawings (eyes lead the head)
// v2 (2026-12-03, pass 2)
//   + lookY (-1..1)               vertical eye/mouth look (up = negative)
//   + crestRot (deg)              crest/antenna/curl/plaster pivots on its root; drive it one drawing behind the body
//   + tines (deg)                 FORK only: splays the two tines outward from their roots
//   + point (px)                  BASH only: flexes the chevron's nose forward (+) or back (-)
//   + turn (0..1)                 continuous front→3/4 turn; 0.5 is the in-between drawing. view:'3q' still means turn 1
//   + sit (bool)                  seated drawing: feet forward, body lowered onto the ground line
//   + shatter (0..1)              BASH only: breaks into three clean pieces (1 = fully apart); re-form 1 → .55 → .2 → 0 over 3 frames
//   + keyline (px)                paper keyline around the whole silhouette for coloured grounds (needs keylineDefs() in <defs>)
//   + keylineColor                keyline colour (default paper); ids are generated per colour + radius
//   + EXPRESSIONS += 'shut', 'half', 'tiny', 'squint';  mouths += 'yawn', 'grin', 'dot'
//   + POSES / pose(name, extra)   dedicated extreme drawings (crouch, air, land, stomp, push, deflate, sitAsleep, snapAwake, smear, bow, point)
//   + keylineDefs(list)           filter defs for keylines
//   ~ arms now end in mitts (read at 7 px); toy-nub proportions kept
//   ~ redesigns: TODO reads as a creature (head slab + tapering body + planner ribbon tail),
//                GREP has an angler antenna whose lens hangs in front of its face + a permanent squint,
//                CURL is an eager forward-tilted egg with a double-loop spring and eyes looking up,
//                FORK is a U (tines continuous with the body, flat tops) so it no longer reads as a rabbit
// v1 (2026-12-03, pass 1) initial cast.

export const INK = '#16161A';
export const PAPER = '#F4F1EA';
const PLASTER = '#FFE800';
const PLASTER2 = '#F2C200';

// Riso ink set (OVERPRINT foundation): each agent is printed in one drum colour.
export const INKS = {
  blue: '#0078BF', pink: '#FF48B0', red: '#F15060', black: INK, yellow: '#FFE800', green: '#00A95C',
  midnight: '#1C1F4F', violet: '#5A3FA8', paper: PAPER, ink: INK, orange: '#FF6C2F',
};

export const CAST = {
  grep: {
    id: 'grep', name: 'GREP', kana: 'グレップ', family: 'investigate', role: 'reads, searches, investigates',
    color: INKS.blue, shade: '#005A90', eye: INK,
    face: { x: 10, y: -176, gap: 26, eyeH: [1, 0.62] }, shoulders: [[-50, -112], [50, -112]], armLen: 46, legs: [-24, 24],
    height: 300, width: 112, crestPivot: [2, -232], box: [-56, -234, 56, -20],
    body: (c) => `<rect x="-56" y="-234" width="112" height="214" rx="56" fill="${c}"/>`,
    // angler antenna: arcs forward over the head; the lens hangs in front of the face
    crest: (c) => `<path d="M2 -232 C4 -300 92 -306 100 -238" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/><path d="M100 -238 L100 -222" stroke="${c}" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="-206" r="15" fill="none" stroke="${c}" stroke-width="7"/>`,
  },
  patch: {
    id: 'patch', name: 'PATCH', kana: 'パッチ', family: 'modify', role: 'edits, rewrites, fixes',
    color: INKS.pink, shade: '#D42F8C', eye: INK,
    face: { x: -4, y: -118, gap: 40 }, shoulders: [[-90, -86], [90, -86]], armLen: 44, legs: [-42, 42],
    height: 190, width: 192, crestPivot: [66, -164], box: [-96, -182, 96, -20],
    body: (c) => `<rect x="-96" y="-182" width="192" height="162" rx="62" fill="${c}"/>`,
    crest: (c, sil) => `<g transform="translate(66 -164) rotate(-12)"><rect x="-40" y="-12" width="80" height="24" rx="10" fill="${sil || PLASTER}" transform="rotate(45)"/><rect x="-40" y="-12" width="80" height="24" rx="10" fill="${sil || PLASTER}" transform="rotate(-45)"/><rect x="-9" y="-9" width="18" height="18" rx="3" fill="${sil || PLASTER2}" transform="rotate(45)"/>${sil ? '' : `<circle cx="-3" cy="0" r="1.8" fill="${INK}" opacity=".45"/><circle cx="3" cy="0" r="1.8" fill="${INK}" opacity=".45"/>`}</g>`,
  },
  bash: {
    id: 'bash', name: 'BASH', kana: 'バッシュ', family: 'execute', role: 'runs commands, breaks things, tries again',
    color: INKS.red, shade: '#C2364A', eye: INK,
    face: { x: 22, y: -112, gap: 30 }, shoulders: [[-70, -118], [48, -64]], armLen: 40, legs: [-40, 22],
    height: 190, width: 206, crestPivot: [0, 0], box: [-101, -183, 103, -11],
    body: (c, o = {}) => {
      const p = o.point || 0, d = o.droop || 0, st = o.stretch || 0;
      // stretch: the back is pulled into a clean taper (notch kept), the front keeps its point
      const bx = -84 - st, nx = -58 - st * 0.55, ty = -166 + st * 0.22, by = -28 - st * 0.22;
      return `<path d="M${bx} ${by} L${nx} -98 L${bx} ${ty} L18 ${-166 + d * 0.35} L${86 + p} ${-98 + d} L18 -28 Z" fill="${c}" stroke="${c}" stroke-width="34" stroke-linejoin="round"/>`;
    },
    crest: () => '',
  },
  fork: {
    id: 'fork', name: 'FORK', kana: 'フォーク', family: 'delegate', role: 'launches subagents, delegates, conducts',
    color: INK, shade: '#3A3A44', eye: PAPER,
    face: { x: 0, y: -100, gap: 34 }, shoulders: [[-72, -84], [72, -84]], armLen: 44, legs: [-34, 34],
    height: 262, width: 152, crestPivot: [0, -150], box: [-76, -262, 76, -20],
    // a U, not ears: tines are as wide as half the body, flat-topped, and continuous with it
    body: (c, o = {}) => {
      const sp = o.tines || 0;
      return `<rect x="-76" y="-158" width="152" height="138" rx="58" fill="${c}"/>` +
        `<g data-part="tine-l" transform="rotate(${-sp} -44 -120)"><rect x="-76" y="-262" width="60" height="176" rx="10" fill="${c}"/></g>` +
        `<g data-part="tine-r" transform="rotate(${sp} 44 -120)"><rect x="16" y="-262" width="60" height="176" rx="10" fill="${c}"/></g>`;
    },
    crest: () => '',
  },
  todo: {
    id: 'todo', name: 'TODO', kana: 'トゥードゥー', family: 'plan', role: 'plans, lists, checks boxes',
    color: INKS.yellow, shade: '#D8B900', eye: INK,
    face: { x: 2, y: -186, gap: 42 }, shoulders: [[-56, -122], [62, -122]], armLen: 40, legs: [-30, 30],
    height: 236, width: 160, crestPivot: [-70, -150], box: [-80, -236, 84, -22],
    // a creature: a big head slab, a tapering two-segment body, a planner ribbon for a tail
    body: (c, o = {}) => {
      const w = o.wobble || [0, 0, 0];
      const cb = (str) => (o.plain || o.silhouette ? '' : str);
      return `<g data-part="slab-1" transform="translate(${w[0]} 0)"><rect x="-58" y="-78" width="116" height="56" rx="24" fill="${c}"/>${cb(`<rect x="-36" y="-58" width="15" height="15" rx="3" fill="none" stroke="${INK}" stroke-width="4"/>`)}</g>` +
        `<g data-part="slab-2" transform="translate(${w[1]} 0)"><rect x="-56" y="-138" width="124" height="56" rx="24" fill="${c}"/>${cb(`<rect x="-34" y="-118" width="15" height="15" rx="3" fill="none" stroke="${INK}" stroke-width="4"/><path d="M-31 -110 L-27 -106 L-18 -117" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`)}</g>` +
        `<g data-part="slab-3" transform="translate(${w[2]} 0)"><rect x="-80" y="-236" width="164" height="94" rx="42" fill="${c}"/></g>`;
    },
    crest: (c, sil) => `<path d="M-60 -150 C-80 -132 -88 -108 -86 -82 L-96 -70 L-84 -74 L-76 -64 L-74 -84 C-74 -110 -66 -130 -50 -146 Z" fill="${sil || INKS.red}"/>`,
  },
  curl: {
    id: 'curl', name: 'CURL', kana: 'カール', family: 'research', role: 'fetches from the web, brings back tabs',
    color: INKS.green, shade: '#007E45', eye: INK,
    face: { x: 22, y: -134, gap: 34, lookY: -0.5 }, shoulders: [[-78, -96], [86, -100]], armLen: 42, legs: [-28, 34],
    height: 262, width: 176, crestPivot: [-8, -200], box: [-80, -206, 92, -18],
    body: (c) => `<ellipse cx="6" cy="-112" rx="84" ry="94" fill="${c}" transform="rotate(12 6 -112)"/>`,
    crest: (c) => `<path d="M-8 -200 C-14 -262 74 -276 74 -226 C74 -192 28 -194 30 -224 C32 -246 58 -244 56 -228" fill="none" stroke="${c}" stroke-width="14" stroke-linecap="round"/>`,
  },
};

export const ORDER = ['grep', 'patch', 'bash', 'fork', 'todo', 'curl'];

// Chronotype = colourway (designer-toy logic). Archetype = lead agent + prop + pose.
export const COLORWAYS = {
  Nocturnal: { fork: { color: '#1C1F4F', shade: '#2E3374', eye: INKS.yellow } },
};

export const EXPRESSIONS = ['neutral', 'blink', 'happy', 'smug', 'sleepy', 'wide', 'panic', 'triumph', 'error', 'suspicious', 'determined', 'thinking', 'content', 'shut', 'half', 'tiny', 'squint', 'blinkHalf', 'crushed', 'snap', 'side', 'indignant'];

function eyes(expr, f, eyeC, look = 0, t = 0, lookY = 0) {
  const g = f.gap / 2;
  const L = f.x - g + look * 10, R = f.x + g + look * 10, y = f.y + lookY * 10;
  const eh = f.eyeH || [1, 1];
  const bar = (x, h = 30, w = 10, dy = 0, rot = 0) => `<rect x="${x - w / 2}" y="${y - h / 2 + dy}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}" fill="${eyeC}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}/>`;
  const stroke = (d, w = 6) => `<path d="${d}" fill="none" stroke="${eyeC}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  switch (expr) {
    case 'blink': return bar(L, 4, 12) + bar(R, 4, 12);
    case 'happy': return stroke(`M${L - 8} ${y + 5} Q${L} ${y - 9} ${L + 8} ${y + 5}`) + stroke(`M${R - 8} ${y + 5} Q${R} ${y - 9} ${R + 8} ${y + 5}`);
    case 'content': return stroke(`M${L - 8} ${y - 2} Q${L} ${y + 8} ${L + 8} ${y - 2}`) + stroke(`M${R - 8} ${y - 2} Q${R} ${y + 8} ${R + 8} ${y - 2}`);
    case 'smug': return bar(L, 11, 10, 6) + bar(R, 11, 10, 6);
    case 'sleepy': return bar(L, 5, 16, 6, 8) + bar(R, 5, 16, 6, -8);
    case 'shut': return bar(L, 5, 16, 2) + bar(R, 5, 16, 2);
    case 'half': return bar(L, 16, 11, 7) + bar(R, 16, 11, 7) + `<rect x="${L - 8}" y="${y - 2}" width="16" height="4" rx="2" fill="${eyeC}"/><rect x="${R - 8}" y="${y - 2}" width="16" height="4" rx="2" fill="${eyeC}"/>`;
    case 'tiny': return bar(L, 10, 8) + bar(R, 10, 8);
    case 'blinkHalf': return bar(L, 14, 11, 7) + bar(R, 14, 11, 7);
    case 'crushed': return bar(L, 9, 15, 6, -10) + bar(R, 9, 15, 6, 10);
    case 'snap': return bar(L, 44, 12) + bar(R, 44, 12);
    case 'indignant': return bar(L, 20, 10, 3, 24) + bar(R, 20, 10, 3, -24);
    case 'side': return bar(L + 9, 30 * eh[0], 10) + bar(R + 9, 30 * eh[1], 10, (1 - eh[1]) * 6) ;
    case 'squint': return bar(L, 30 * eh[0], 10) + bar(R, 12, 12, 2);
    case 'wide': return bar(L, 36, 10) + bar(R, 36, 10);
    case 'panic': return `<circle cx="${L}" cy="${y}" r="4.5" fill="${eyeC}"/><circle cx="${R}" cy="${y}" r="4.5" fill="${eyeC}"/>`;
    case 'triumph': return stroke(`M${L - 7} ${y - 8} L${L + 5} ${y} L${L - 7} ${y + 8}`) + stroke(`M${R + 7} ${y - 8} L${R - 5} ${y} L${R + 7} ${y + 8}`);
    case 'error': return stroke(`M${L - 6} ${y - 6} L${L + 6} ${y + 6} M${L + 6} ${y - 6} L${L - 6} ${y + 6}`, 5) + stroke(`M${R - 6} ${y - 6} L${R + 6} ${y + 6} M${R + 6} ${y - 6} L${R - 6} ${y + 6}`, 5);
    case 'suspicious': return bar(L + 8, 12, 10, 4) + bar(R + 8, 12, 10, 4);
    case 'determined': return bar(L, 24, 9, 0, 16) + bar(R, 24, 9, 0, -16);
    case 'thinking': {
      // braille-cell eyes: a 2x3 dot cell that cycles like an agent spinner
      const pat = [[1, 1, 0, 1, 1, 0], [0, 1, 1, 0, 1, 1], [1, 0, 1, 1, 0, 1], [1, 1, 1, 0, 0, 0]][Math.floor(t) % 4];
      let s = '';
      for (const X of [L, R]) for (let i = 0; i < 6; i++) {
        const cx = X - 4 + (i % 2) * 8, cy = y - 9 + Math.floor(i / 2) * 9;
        s += `<circle cx="${cx}" cy="${cy}" r="${pat[i] ? 3 : 1.4}" fill="${eyeC}"${pat[i] ? '' : ' opacity=".5"'}/>`;
      }
      return s;
    }
    default: return bar(L, 30 * eh[0]) + bar(R, 30 * eh[1], 10, (1 - eh[1]) * 6);
  }
}

function mouth(kind, f, eyeC, look = 0, lookY = 0) {
  const x = f.x + look * 10, y = f.y + 30 + lookY * 8;
  switch (kind) {
    case 'o': return `<ellipse cx="${x}" cy="${y}" rx="5" ry="6.5" fill="${eyeC}"/>`;
    case 'D': return `<path d="M${x - 8} ${y - 3} L${x + 8} ${y - 3} Q${x + 8} ${y + 9} ${x} ${y + 9} Q${x - 8} ${y + 9} ${x - 8} ${y - 3} Z" fill="${eyeC}"/>`;
    case 'smirk': return `<path d="M${x + 2} ${y} Q${x + 9} ${y + 4} ${x + 14} ${y - 3}" fill="none" stroke="${eyeC}" stroke-width="4" stroke-linecap="round"/>`;
    case 'flat': return `<path d="M${x - 6} ${y} L${x + 6} ${y}" stroke="${eyeC}" stroke-width="4" stroke-linecap="round"/>`;
    case 'wobble': return `<path d="M${x - 10} ${y} q5 -5 10 0 t10 0" fill="none" stroke="${eyeC}" stroke-width="4" stroke-linecap="round"/>`;
    case 'yawn': return `<ellipse cx="${x}" cy="${y + 4}" rx="7" ry="11" fill="${eyeC}"/>`;
    case 'grin': return `<path d="M${x - 13} ${y - 2} L${x + 13} ${y - 2} Q${x + 12} ${y + 7} ${x} ${y + 7} Q${x - 12} ${y + 7} ${x - 13} ${y - 2} Z" fill="${eyeC}"/>`;
    case 'dot': return `<circle cx="${x}" cy="${y}" r="3" fill="${eyeC}"/>`;
    case 'pout': return `<path d="M${x - 7} ${y + 4} Q${x} ${y - 3} ${x + 7} ${y + 4}" fill="none" stroke="${eyeC}" stroke-width="4" stroke-linecap="round"/>`;
    case 'pinch': return `<path d="M${x - 5} ${y + 2} L${x + 5} ${y + 2}" stroke="${eyeC}" stroke-width="3.5" stroke-linecap="round"/>`;
    case 'tremble': return `<path d="M${x - 9} ${y + 2} l4.5 -3 l4.5 3 l4.5 -3 l4.5 3" fill="none" stroke="${eyeC}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    default: return '';
  }
}

const EXPR_MOUTH = { panic: 'o', triumph: 'D', smug: 'smirk', error: 'wobble', wide: 'o', tiny: 'dot', crushed: 'tremble', snap: 'o', indignant: 'pout' };

function arm(side, ch, angle, c, len, acc) {
  const [sx, sy] = ch.shoulders[side];
  const rot = side === 0 ? angle : -angle;
  const L = len * 0.78;
  let extra = '';
  if (acc.includes('baton') && side === 1) extra = `<path d="M0 ${L - 6} L0 ${L + 84}" stroke="${PAPER}" stroke-width="5" stroke-linecap="round"/><circle cx="0" cy="${L - 4}" r="7" fill="${PAPER}"/>`;
  // capsule + mitt: the mitt (end cap ~1.3x the arm width) keeps arms readable at 7 px
  return `<g data-part="arm-${side ? 'r' : 'l'}" transform="translate(${sx} ${sy}) rotate(${rot})"><rect x="-11" y="-6" width="22" height="${L + 6}" rx="11" fill="${c}"/><circle data-part="mitt" cx="0" cy="${L}" r="14" fill="${c}"/>${extra}</g>`;
}

// BASH error explosion: three clean pieces. k = 0 (whole) .. 1 (apart).
function bashShards(c, k, faceSvg) {
  const piece = (pts, tx, ty, r, extra = '') => `<g data-part="shard" transform="translate(${tx * k} ${ty * k}) rotate(${r * k} 0 -98)"><path d="M${pts}Z" fill="${c}" stroke="${c}" stroke-width="${34 - 18 * k}" stroke-linejoin="round"/>${extra}</g>`;
  return piece('-84 -166 L-6 -166 L-6 -104 L-58 -104 ', -46, -40, -24) +
    piece('6 -166 L18 -166 L86 -98 L6 -98 ', 52, -54, 28, faceSvg) +
    piece('-58 -92 L86 -92 L18 -28 L-84 -28 ', 12, 34, -10);
}

const KEYLINES = new Set();
function klId(px, color) { return `kl-${String(color).replace('#', '')}-${px}`; }
/** Keyline filter defs. Pass [[px, colour], ...] or nothing for the defaults. Put the result inside <defs>. */
export function keylineDefs(list) {
  const items = list || [[4, PAPER], [6, PAPER], [8, PAPER], [6, INK], ...[...KEYLINES].map((k) => k.split('|')).map(([p, c]) => [Number(p), c])];
  const seen = new Set();
  return items.map(([px, color]) => {
    const id = klId(px, color); if (seen.has(id)) return ''; seen.add(id);
    return `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feMorphology in="SourceAlpha" operator="dilate" radius="${px}" result="d"/><feFlood flood-color="${color}"/><feComposite in2="d" operator="in" result="k"/><feMerge><feMergeNode in="k"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  }).join('');
}

export const NIGHT_SHADOW = '#272B66';
// light direction in the agent's local frame (accounts for flip and lean); returns unit dx, dy and k
function lightLocal(lit, flip, lean) {
  const a = ((lit.angle ?? -60) * Math.PI) / 180;
  let dx = Math.cos(a) * flip, dy = Math.sin(a);
  const r = (-lean * Math.PI) / 180;
  const rx = dx * Math.cos(r) - dy * Math.sin(r), ry = dx * Math.sin(r) + dy * Math.cos(r);
  const n = Math.hypot(rx, ry) || 1;
  return { dx: rx / n, dy: ry / n, k: Math.max(0, Math.min(1, lit.k ?? 0.78)) };
}

/**
 * Draw one agent.
 * o: { x, y, s, flip, expr, mouth, lean, sx, sy (squash), armL, armR (raise deg), legL, legR (lift px),
 *      look (-1..1), lookY (-1..1), view: 'front'|'3q', turn (0..1), sit, crestRot, tines, point, shatter,
 *      colorway: {color,shade,eye}, acc: [], silhouette: colour, wobble, t, opacity, keyline (px), keylineColor }
 */
export function agent(id, o = {}) {
  const ch = CAST[id];
  const cw = o.colorway || {};
  const c = o.silhouette || cw.color || ch.color;
  const shade = o.silhouette || cw.shade || ch.shade;
  const eyeC = o.eyeColor || cw.eye || ch.eye;
  const acc = o.acc || [];
  const s = o.s ?? 1, flip = o.flip ? -1 : 1;
  const sx = o.sx ?? 1, sy = o.sy ?? 1;
  const expr = o.expr || 'neutral';
  const look = o.look || 0;
  const lookY = o.lookY ?? ch.face.lookY ?? 0;
  const f = { ...ch.face };
  const turn = Math.max(0, Math.min(1, o.turn ?? (o.view === '3q' ? 1 : 0)));
  const sit = !!o.sit;
  const armL = o.armL ?? 10, armR = o.armR ?? 10;
  const perch = !!o.perch;
  const legs = ch.legs.map((lx, i) => {
    const lift = i ? (o.legR || 0) : (o.legL || 0);
    if (sit || perch) return '';
    return `<rect data-part="leg-${i ? 'r' : 'l'}" x="${lx - 10}" y="${-30 - lift}" width="20" height="30" rx="10" fill="${o.silhouette || INK}"/>`;
  }).join('');
  const faceInner = o.silhouette ? '' : `<g data-part="eyes">${eyes(expr, f, eyeC, look, o.t || 0, lookY)}</g><g data-part="mouth">${mouth(o.mouth ?? EXPR_MOUTH[expr] ?? '', f, eyeC, look, lookY)}</g>`;
  const faceTf = turn ? ` transform="translate(${22 * turn} 0) scale(${1 - 0.18 * turn} 1)"` : '';
  let face = o.silhouette ? '' : `<g data-part="face"${faceTf}>${faceInner}</g>`;
  let body;
  if (id === 'bash' && o.shatter > 0) {
    body = bashShards(c, o.shatter, face);
    face = '';
  } else {
    body = ch.body(c, o);
    if (o.cu && !o.silhouette && !turn) {
      // cel side-shade: the shade silhouette behind, the lit body narrowed from its right edge -> a crescent on the left
      const rx = ch.width / 2;
      body = ch.body(shade, { ...o, plain: true }) + `<g transform="translate(${rx * 0.05} 0) scale(.95 1)">${ch.body(c, o)}</g>`;
    }
    if (o.cu && !o.silhouette) body += `<g data-part="tampo" opacity=".55"><rect x="${ch.width * 0.18}" y="-62" width="7" height="12" fill="${shade}"/><rect x="${ch.width * 0.18 + 11}" y="-54" width="12" height="4" rx="2" fill="${shade}"/></g>`;
    if (turn) body = `<g data-part="side" transform="translate(${-16 * turn} 0) scale(${1 - 0.06 * turn} 1)">${ch.body(shade, { ...o, plain: true })}</g><g transform="translate(${6 * turn} 0) scale(${1 - 0.12 * turn} 1)">${ch.body(c, o)}</g>`;
  }
  // ── one key light: full colour on the lit side, one flat shadow shape on the far side (no tint) ──
  const L = o.lit && !o.silhouette ? lightLocal(o.lit, o.flip ? -1 : 1, o.lean || 0) : null;
  const navy = L ? (o.lit.shadow || NIGHT_SHADOW) : null;
  if (L && !(id === 'bash' && o.shatter > 0)) {
    const [bx0, by0, bx1, by1] = ch.box;
    const bcx = (bx0 + bx1) / 2, bcy = (by0 + by1) / 2;
    const ax = bcx + (bx1 - bx0) / 2 * L.dx, ay = bcy + (by1 - by0) / 2 * L.dy;
    const k = L.k;
    const shadowBody = turn
      ? `<g transform="translate(${-16 * turn} 0) scale(${1 - 0.06 * turn} 1)">${ch.body(navy, { ...o, plain: true })}</g><g transform="translate(${6 * turn} 0) scale(${1 - 0.12 * turn} 1)">${ch.body(navy, { ...o, plain: true })}</g>`
      : ch.body(navy, { ...o, plain: true });
    const litBody = turn
      ? `<g transform="translate(${6 * turn} 0) scale(${1 - 0.12 * turn} 1)">${ch.body(c, o)}</g>`
      : ch.body(c, o);
    body = `<g data-part="shadow-side">${shadowBody}</g>` + (k > 0 ? `<g data-part="lit-side" transform="translate(${ax} ${ay}) scale(${k}) translate(${-ax} ${-ay})">${litBody}</g>` : '');
  }
  const [px, py] = ch.crestPivot || [0, 0];
  let crest = ch.crest(L && ((px - (ch.box[0] + ch.box[2]) / 2) * L.dx + (py - (ch.box[1] + ch.box[3]) / 2) * L.dy < -10 || L.k < 0.35) ? navy : c, o.silhouette);
  if (crest) crest = `<g transform="translate(${8 * turn} 0) rotate(${o.crestRot || 0} ${px} ${py})">${crest}</g>`;
  let accFront = '';
  if (acc.includes('bowtie')) {
    const by = f.y + 36;
    const bc = o.bowColor || INKS.yellow;
    accFront += `<g data-part="bowtie" transform="translate(${f.x + 20 * turn} ${by})"><path d="M-20 -10 L-3 0 L-20 10 Z M20 -10 L3 0 L20 10 Z" fill="${bc}" stroke="${bc}" stroke-width="5" stroke-linejoin="round"/><rect x="-5" y="-5" width="10" height="10" rx="2" fill="${bc}"/></g>`;
  }
  if (acc.includes('moon')) {
    accFront += `<g data-part="moon-pin" transform="translate(${-ch.width / 2 + 34} ${f.y + 44})"><circle r="11" fill="${INKS.yellow}"/><circle cx="5" cy="-4" r="9" fill="${c}"/></g>`;
  }
  if (acc.includes('shoshinsha')) {
    accFront += `<g data-part="wakaba" transform="translate(${ch.width / 2 - 30} ${f.y + 50}) rotate(-8)"><path d="M0 -14 L12 -6 L12 12 L0 4 Z" fill="${INKS.green}"/><path d="M0 -14 L-12 -6 L-12 12 L0 4 Z" fill="${INKS.yellow}"/></g>`;
  }
  if (acc.includes('headphones')) {
    const top = -ch.height + 30;
    accFront += `<g data-part="headphones"><path d="M${-ch.width / 2 - 2} ${f.y} C${-ch.width / 2} ${top - 30} ${ch.width / 2} ${top - 30} ${ch.width / 2 + 2} ${f.y}" fill="none" stroke="${INK}" stroke-width="8"/><rect x="${-ch.width / 2 - 14}" y="${f.y - 22}" width="20" height="44" rx="9" fill="${INK}"/><rect x="${ch.width / 2 - 6}" y="${f.y - 22}" width="20" height="44" rx="9" fill="${INK}"/></g>`;
  }
  const lean = o.lean || 0;
  const hop = o.hop || 0;
  const armCol = (side) => (!L ? shade : (L.k < 0.35 || (side ? 1 : -1) * L.dx < -0.25 ? navy : shade));
  const arms0 = arm(0, ch, armL, armCol(0), ch.armLen, acc);
  const arms1 = arm(1, ch, armR, armCol(1), ch.armLen, acc);
  const tf = `translate(${o.x || 0} ${(o.y || 0) - hop * s}) scale(${s * flip} ${s})`;
  const seat = sit ? '<g transform="translate(0 22)">' : perch ? '<g transform="translate(0 18)">' : '<g>';
  const legsFront = !perch ? '' : ch.legs.map((lx, i) => {
    const sw = i ? (o.legR || 0) : (o.legL || 0);
    return `<g data-part="leg-${i ? 'r' : 'l'}" transform="rotate(${sw} ${lx} -4)"><rect x="${lx - 10}" y="-6" width="20" height="36" rx="10" fill="${o.silhouette || INK}"/></g>`;
  }).join('');
  // seated: feet forward, soles to camera (drawn in front of the body)
  const soles = !sit ? '' : ch.legs.map((lx, i) => {
    const sxp = lx * 0.95 + 26 * turn + (i ? 6 : -6);
    const sole = o.silhouette || INK;
    const spread = sxp * 1.15;
    if (o.cam === 'high') {
      // seen from above: boots pointing at the viewer, toe caps toward camera (never discs/wheels)
      // splayed into a V, longer than wide, no inner detail (inner caps read as hubcaps)
      return `<g data-part="boot-${i ? 'r' : 'l'}" transform="rotate(${i ? -14 : 14} ${spread} -10)"><rect x="${spread - 14}" y="-16" width="28" height="48" rx="14" fill="${sole}"/></g>`;
    }
    return `<g data-part="sole-${i ? 'r' : 'l'}"><ellipse cx="${spread}" cy="-4" rx="${21 - 4 * turn}" ry="19" fill="${sole}"/>${o.silhouette ? '' : `<ellipse cx="${spread}" cy="-4" rx="${12 - 2 * turn}" ry="10" fill="#34343E"/>`}</g>`;
  }).join('');
  const contact = o.contact ? `<ellipse data-part="contact" cx="${(L ? -L.dx : 0) * ch.width * 0.12}" cy="${o.cam === 'high' ? 14 : 0}" rx="${ch.width * 0.62}" ry="${ch.width * (o.cam === 'high' ? 0.22 : 0.12)}" fill="${o.contact}"/>` : '';
  if (o.eyesOnly) {
    const fs = sit ? '<g transform="translate(0 22)">' : '<g>';
    return `<g class="agent agent-${id}" data-agent="${id}" data-expr="${expr}" data-eyes-only="1" transform="${tf}"><g transform="scale(${sx} ${sy})"><g transform="rotate(${lean})">${fs}<g data-part="face"${faceTf}><g data-part="eyes">${eyes(expr, f, eyeC, look, o.t || 0, lookY)}</g></g></g></g></g></g>`;
  }
  let out = `<g class="agent agent-${id}" data-agent="${id}" data-expr="${expr}" transform="${tf}"${o.opacity != null ? ` opacity="${o.opacity}"` : ''}>` + contact +
    `<g data-part="squash" transform="scale(${sx} ${sy})"><g data-part="lean" transform="rotate(${lean})">` +
    `<g data-part="legs">${legs}</g>${seat}` +
    `<g data-part="arm-back">${arms0}</g>` +
    `<g data-part="body">${body}</g><g data-part="crest">${crest}</g>${face}` +
    `<g data-part="arm-front">${arms1}</g><g data-part="acc">${accFront}</g>` +
    `</g>${soles}${legsFront}</g></g></g>`;
  if (o.keyline) { const kc = o.keylineColor || PAPER; KEYLINES.add(`${o.keyline}|${kc}`); out = `<g filter="url(#${klId(o.keyline, kc)})">${out}</g>`; }
  return out;
}

/** Dedicated extreme drawings (TIMING.md §4 budget). Merge with your own options: agent(id, pose('crouch', { x, y, s })). */
export const POSES = {
  crouch: { sx: 1.12, sy: 0.86, armL: 30, armR: 30, expr: 'determined', lookY: -0.3 },
  air: { sx: 0.94, sy: 1.08, armL: 165, armR: 165, legL: 14, legR: 6, expr: 'triumph' },
  land: { sx: 1.16, sy: 0.82, armL: 70, armR: 70, expr: 'shut' },
  stomp: { sx: 1.2, sy: 0.78, armL: 4, armR: 4, expr: 'determined', lookY: 0.6 },
  push: { lean: 30, armL: 100, armR: 100, expr: 'determined', legL: 6 },
  deflate: { sx: 1.05, sy: 0.9, lean: 6, armL: 0, armR: 0, expr: 'half', lookY: 0.7, mouth: 'flat' },
  sitAsleep: { sit: true, expr: 'sleepy', lookY: 0.8, lean: 8, armL: 6, armR: 6 },
  sitAwake: { sit: true, expr: 'neutral', armL: 20, armR: 20 },
  snapAwake: { sit: true, expr: 'wide', sy: 1.06, lookY: -0.4, armL: 40, armR: 40, mouth: 'dot' },
  smear: { sx: 0.6, sy: 1.7, armL: 175, armR: 175, expr: 'tiny', lean: 6 },
  bow: { lean: 34, expr: 'content', armL: 6, armR: 6 },
  pointAt: { armR: 95, armL: 10, expr: 'determined', lean: 6 },
  yawn: { expr: 'shut', mouth: 'yawn', sy: 1.04, armL: 150, armR: 150, lookY: -0.4 },
  // v3
  blinkHalf: { expr: 'blinkHalf' },
  blinkShut: { expr: 'blink' },
  soClose: { sx: 1.05, sy: 0.93, droop: 10, expr: 'half', lookY: 0.3, armL: 6, armR: 6, mouth: 'pinch' },
  soClose2: { sx: 1.09, sy: 0.86, droop: 22, point: -10, expr: 'crushed', lookY: 0.5, armL: 0, armR: 0, lean: 4 },
  // climbing a vertical face: body upright and hugging the wall, reaching up, one foot up. climbL = the wall is on its right.
  climbL: { turn: 1, lean: 10, armL: 150, armR: 174, legR: 22, legL: 4, expr: 'determined', lookY: -0.8 },
  climbR: { turn: 1, flip: true, lean: 10, armL: 150, armR: 174, legR: 22, legL: 4, expr: 'determined', lookY: -0.8 },
  hang: { armL: 178, armR: 20, lean: -8, legL: 10, legR: 4, expr: 'panic', lookY: -0.8 },
  pushUp: { sx: 1.1, sy: 0.88, armL: 176, armR: 176, expr: 'determined', lookY: -1, crestRot: 14 },
  doze1: { sit: true, expr: 'half', lookY: 0.3, lean: 6, armL: 6, armR: 6 },
  doze2: { sit: true, expr: 'shut', lookY: 0.7, lean: 14, sy: 0.97, armL: 4, armR: 4, crestRot: 12 },
  doze3: { sit: true, expr: 'shut', lookY: 1, lean: 22, sy: 0.94, armL: 2, armR: 2, crestRot: 26, mouth: 'dot' },
  snap: { sit: true, expr: 'snap', sy: 1.12, sx: 0.92, lookY: -0.2, armL: 62, armR: 62, crestRot: -28, tines: 10 },
  launch: { stretch: 95, point: 24, sy: 0.92, armL: 178, armR: 178, expr: 'tiny', lean: -6 },
};
export function pose(name, extra = {}) { return { ...(POSES[name] || {}), ...extra }; }

/** Designed silhouette poses for the 12.0 impact frames: each one reads as a shape, with its signature feature thrown out. */
export const IMPACT = {
  grep: { lean: -48, armL: 172, armR: 118, crestRot: -46, legR: 18, expr: 'snap' },
  patch: { sx: 0.86, sy: 1.18, armL: 172, armR: 172, crestRot: 36, legL: 16, legR: 16, expr: 'snap' },
  bash: { stretch: 105, point: 28, armL: 178, armR: 178, lean: -14, expr: 'tiny' },
  fork: { tines: 20, armL: 150, armR: 150, sy: 1.06, expr: 'snap' },
  todo: { wobble: [-36, 30, -52], armL: 168, armR: 168, crestRot: 40, lean: 8, expr: 'snap' },
  curl: { sx: 0.9, sy: 1.14, armL: 170, armR: 170, crestRot: -40, expr: 'snap' },
};
/** FORK's turn to camera, 4 drawings. The eyes lead the head (they reach camera a drawing early). */
/** Falling asleep, one by one: 4 drawings per agent. Use lit: { angle, k: d.litK } with each drawing. */
const OFF_SIG = {
  grep: [{}, { crestRot: 8 }, { crestRot: 22, lean: 8 }, { crestRot: 34, lean: 12 }],
  patch: [{}, { crestRot: 6 }, { crestRot: 16, sx: 1.04 }, { crestRot: 24, sx: 1.07 }],
  bash: [{}, { droop: 4 }, { droop: 12, point: -6 }, { droop: 18, point: -10 }],
  todo: [{}, { wobble: [0, 3, 6] }, { wobble: [0, 7, 16] }, { wobble: [0, 10, 24] }],
  curl: [{}, { crestRot: 10 }, { crestRot: 26 }, { crestRot: 40 }],
  fork: [{}, {}, {}, {}],
};
export const SWITCH_OFF = Object.fromEntries(Object.entries(OFF_SIG).map(([id, sig]) => [id, [
  { sit: true, expr: 'thinking', litK: 0.8, ...sig[0] },
  { sit: true, expr: 'half', lookY: 0.4, lean: 4, litK: 0.6, ...sig[1] },
  { sit: true, expr: 'shut', lookY: 0.7, lean: 8, sy: 0.96, litK: 0.32, ...sig[2] },
  { sit: true, expr: 'shut', lookY: 1, lean: 12, sy: 0.92, litK: 0, mouth: 'dot', ...sig[3] },
]]));
/** FORK stays awake: lit and conducting → a glance as the light goes → eyes only in the dark (yellow). */
export const FORK_DARK = [
  { sit: true, expr: 'neutral', litK: 0.8 },
  { sit: true, expr: 'side', look: 0.8, litK: 0.4 },
  { sit: true, expr: 'neutral', eyesOnly: true, eyeColor: INKS.yellow },
  { sit: true, expr: 'blink', eyesOnly: true, eyeColor: INKS.yellow },
];
export const FORK_TURN = [
  { turn: 1, expr: 'neutral' },
  { turn: 0.66, expr: 'side', look: -0.9 },
  { turn: 0.3, expr: 'half', look: -0.3 },
  { turn: 0, expr: 'half', look: 0, lookY: 0.1 },
];

// The user is never drawn as a character. The user is the cursor the agents follow.
export function userCursor(x, y, h = 46, on = true, color = PAPER) {
  return `<rect data-part="user-cursor" x="${x}" y="${y - h}" width="${h * 0.5}" height="${h}" fill="${color}" opacity="${on ? 1 : 0}"/>`;
}

export function svgDoc(w, h, inner, bg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ''}${inner}</svg>`;
}
