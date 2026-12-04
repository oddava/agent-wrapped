// 11 Type flythrough — three.js extruded lettering from a variable-font instance (tools/make-typeface.mjs),
// flat-coloured faces with ink sides (graphic 3D, no lighting), camera dives through the counter of the
// "0" in 2026 on the downbeat, lands on 994, orbits to show depth, then dives into the 9 for the loop.
import { WebGLRenderer, Scene, PerspectiveCamera, Mesh, MeshBasicMaterial, Group, Color, Vector3 } from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import fontJson from './anybody-900-110.typeface.json';
import { lab, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { E, seg, spring, lerp, keys, clamp, noise } from '../shared/motion.js';

const font = new FontLoader().parse(fontJson);
const UNITS = fontJson.resolution;

function word(text, { size = 400, depth = 140, face, side, y = 0, z = 0 }) {
  const g = new Group();
  const mats = [new MeshBasicMaterial({ color: face }), new MeshBasicMaterial({ color: side })];
  let x = 0; const chars = [];
  for (const ch of text) {
    const gl = fontJson.glyphs[ch];
    if (ch !== ' ') {
      const geo = new TextGeometry(ch, { font, size, depth, curveSegments: 10, bevelEnabled: false });
      geo.computeBoundingBox();
      const m = new Mesh(geo, mats);
      const holder = new Group(); holder.add(m); holder.position.x = x; g.add(holder);
      const bb = geo.boundingBox;
      chars.push({ ch, holder, cx: x + (bb.min.x + bb.max.x) / 2, cy: (bb.min.y + bb.max.y) / 2, w: bb.max.x - bb.min.x });
    }
    x += (gl.ha / UNITS) * size - size * 0.03;
  }
  const width = x;
  g.children.forEach(c => { c.position.x -= width / 2; });
  chars.forEach(c => { c.cx -= width / 2; });
  g.position.set(0, y, z);
  return { g, chars, width, depth };
}

const events = [
  ...groove(4, { drop: [3, 15] }),
  ...[0, 0.5, 1, 1.5].map((b, i) => ({ beat: b, type: 'snap', gain: 0.6 })),
  { beat: 2, type: 'riser', beats: 2, gain: 0.8 },
  { beat: 4, type: 'impact', gain: 1 },
  ...[5, 6, 7].map((b, i) => ({ beat: b, type: 'stab', notes: [65 + i * 3, 69 + i * 3, 72 + i * 3], gain: 0.8 })),
  { beat: 8, type: 'impact', gain: 0.9 }, { beat: 8, type: 'sub', len: 1.6 },
  { beat: 14.5, type: 'riser', beats: 1.5, gain: 0.8 },
];

lab({
  id: '11', title: 'Type flythrough', tool: 'three.js r187 TextGeometry · Anybody VF instance → typeface JSON · flat materials', bars: 4, events,
  holds: [0.9, 3.7, 5.5, 6.9],
  mount(stage, { size, onResize }) {
    const renderer = new WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(size.dpr); renderer.setSize(size.w, size.h);
    renderer.domElement.className = 'lab-canvas'; stage.appendChild(renderer.domElement);
    const scene = new Scene(); scene.background = new Color(C.cobalt);
    const cam = new PerspectiveCamera(50, size.w / size.h, 10, 20000);
    onResize(() => { renderer.setSize(size.w, size.h); cam.aspect = size.w / size.h; cam.updateProjectionMatrix(); });

    const YOUR = word('YOUR', { size: 380, face: C.paper, side: C.ink, y: 240, z: 0 });
    const Y26 = word('2026', { size: 520, face: C.lemon, side: C.ink, y: -260, z: -1600, depth: 220 });
    const N994 = word('994', { size: 700, face: C.tomato, side: C.ink, y: -250, z: -4200, depth: 300 });
    const HOURS = word('HOURS', { size: 210, face: C.paper, side: C.ink, y: -560, z: -4050, depth: 90 });
    const APPROX = word('≈', { size: 420, face: C.lemon, side: C.ink, y: 40, z: -4150, depth: 120 });
    APPROX.g.position.x = -N994.width / 2 - 260;
    [YOUR, Y26, N994, HOURS, APPROX].forEach(w => scene.add(w.g));
    const zero = Y26.chars[1];
    const zeroC = new Vector3(zero.cx, Y26.g.position.y + zero.cy, Y26.g.position.z + Y26.depth / 2);
    const nine = N994.chars[0];
    const nineC = new Vector3(nine.cx, N994.g.position.y + nine.cy + 150, N994.g.position.z + N994.depth / 2);
    const numC = new Vector3(0, N994.g.position.y + 260, N994.g.position.z);

    return {
      update(t) {
        // ---- letters animate in on the grid
        YOUR.chars.forEach((c, i) => { const p = spring(t - i * 0.25, { freq: 2.4, zeta: 0.5 }); c.holder.position.y = (1 - p) * 700; c.holder.rotation.x = (1 - p) * 1.2; });
        N994.chars.forEach((c, i) => { const p = spring(t - (2.0 + i * 0.2), { freq: 2.6, zeta: 0.42 }); c.holder.position.y = (1 - p) * -900; c.holder.scale.setScalar(Math.max(0.001, p)); });
        const hp = spring(t - 4.0, { freq: 2.2, zeta: 0.45 });
        HOURS.g.scale.set(Math.max(0.001, hp), Math.max(0.001, hp), 1); HOURS.g.visible = t >= 4.0;
        const ap = spring(t - 4.5, { freq: 2.6, zeta: 0.4 }); APPROX.g.scale.setScalar(Math.max(0.001, ap)); APPROX.g.visible = t >= 4.5;
        APPROX.g.rotation.z = (1 - ap) * 1.5;

        // ---- camera: keyframed position + look target (seconds)
        const grp = [0, numC.y - 90, numC.z + 120]; // centre of 994 + HOURS
        const pos = keys(t, [
          [0, [0, 300, 2700]],
          [1.0, [zeroC.x * 0.5, 120, 1200], E.outCubic],
          [2.0, [zeroC.x, zeroC.y, zeroC.z - 40], E.inCubic],          // through the counter of the 0 ON the downbeat
          [2.5, [0, grp[1], N994.g.position.z + 2100], E.outExpo],
          [4.0, [0, grp[1] - 40, N994.g.position.z + 1800], E.inOutCubic],
          [6.0, [-250, grp[1] + 60, N994.g.position.z + 1650], E.inOutCubic],
          [7.2, [1150, grp[1] + 260, N994.g.position.z + 1050], E.inOutCubic], // orbit to show the extrusion
          [8.0, [nineC.x, nineC.y, nineC.z - 60], E.inQuart],          // dive into the 9's counter for the loop
        ]);
        const look = keys(t, [
          [0, [0, 200, 0]],
          [1.0, [zeroC.x, zeroC.y, zeroC.z], E.inOutCubic],             // lock onto the 0 early so the dive is centred
          [2.0, [zeroC.x, zeroC.y, zeroC.z - 2000], E.inCubic],
          [2.5, grp, E.outExpo],
          [7.2, grp, E.linear],
          [8.0, [nineC.x, nineC.y, nineC.z - 1000], E.inCubic],
        ]);
        // downbeat kick on the 994 reveal
        const kick = t >= 4.0 ? Math.exp(-(t - 4.0) * 6) : 0;
        cam.position.set(pos[0] + noise(t * 30) * 40 * kick, pos[1] + noise(t * 30 + 9) * 40 * kick, pos[2]);
        cam.lookAt(look[0], look[1], look[2]);
        cam.rotation.z += Math.sin(t * 0.8) * 0.02 + (t > 6 && t < 7.4 ? -0.08 * Math.sin(Math.PI * clamp((t - 6) / 1.4)) : 0);
        cam.fov = 50 + 22 * E.inQuart(seg(t, 1.5, 2.0)) * (1 - E.outCubic(seg(t, 2.0, 2.4))) + 25 * E.inQuart(seg(t, 7.5, 8.0));
        cam.updateProjectionMatrix();
        scene.background.set(t >= 2.0 && t < 7.9 ? C.night : C.cobalt);
        renderer.render(scene, cam);
      },
    };
  },
});
