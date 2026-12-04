// 10 Agent assembly — exactly 1,397 designed agent tokens (three.js InstancedMesh, procedural faces in
// the fragment shader, two-sided for card flips). 9 parents pop in, burst into rosettes of subagents,
// fly into the formation "1,397", then card-flip waves recolour the number on the beat.
// The count IS the data: every token on screen is one subagent.
import { WebGLRenderer, Scene, OrthographicCamera, InstancedMesh, PlaneGeometry, ShaderMaterial, InstancedBufferAttribute, Object3D, DoubleSide, Color } from 'three';
import { lab, el, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { E, clamp, seg, spring, lerp, hash, wobble } from '../shared/motion.js';

const N = 1397, DW = 1600, DH = 1000;
const PARENT = Array.from({ length: 9 }, (_, i) => ({ x: 800 + ((i % 3) - 1) * 250, y: 470 + (Math.floor(i / 3) - 1) * 250 }));

// Sample exactly N formation points from type drawn on a canvas.
function formation(text) {
  const c = document.createElement('canvas'); c.width = DW; c.height = DH;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = '900 560px Anybody'; g.fontStretch = 'semi-condensed';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '-18px'; g.fillText(text, DW / 2, DH / 2 + 20);
  const data = g.getImageData(0, 0, DW, DH).data;
  const sample = s => { const pts = []; for (let y = s / 2; y < DH; y += s) for (let x = s / 2; x < DW; x += s) if (data[(Math.floor(y) * DW + Math.floor(x)) * 4 + 3] > 128) pts.push([x, y]); return pts; };
  let lo = 4, hi = 60;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (sample(m).length >= N) lo = m; else hi = m; }
  const pts = sample(lo);
  const out = []; for (let i = 0; i < N; i++) out.push(pts[Math.floor((i * pts.length) / N)]);
  return { pts: out, spacing: lo };
}

const vert = /* glsl */ `
attribute vec3 aFront; attribute vec3 aBack; attribute float aSeed; attribute float aBlink; attribute float aRim;
varying vec2 vUv; varying vec3 vFront; varying vec3 vBack; varying float vBlink; varying float vRim;
void main() { vUv = uv; vFront = aFront; vBack = aBack; vBlink = aBlink; vRim = aRim;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
const frag = /* glsl */ `
varying vec2 vUv; varying vec3 vFront; varying vec3 vBack; varying float vBlink; varying float vRim;
uniform vec3 uInk;
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  vec2 p = vUv - 0.5;
  float d = box(p, vec2(0.46), 0.16);
  float aa = fwidth(d);
  float body = 1.0 - smoothstep(-aa, aa, d);
  if (body < 0.01) discard;
  vec3 col = gl_FrontFacing ? vFront : vBack;
  float rim = smoothstep(-0.05 - aa, -0.05 + aa, d);            // ink outline
  col = mix(col, uInk, rim * vRim); // outlines only where tokens are big enough to carry them
  // two eyes; they blink (squash vertically) on per-token beats
  vec2 e = vec2(abs(p.x) - 0.15, (p.y - 0.04) / max(0.12, 1.0 - vBlink));
  float eye = 1.0 - smoothstep(0.065 - aa, 0.065 + aa, length(e));
  col = mix(col, uInk, eye);
  gl_FragColor = vec4(col, body);
}`;

const events = [
  ...groove(4, { drop: [3] }),
  ...PARENT.map((_, i) => ({ beat: 1 + i * 0.25, type: 'snap', gain: 0.5 + i * 0.05 })),
  { beat: 3, type: 'riser', beats: 1, gain: 0.6 },
  { beat: 4, type: 'impact', gain: 1 }, { beat: 4, type: 'sub', len: 1.6 },
  { beat: 7, type: 'riser', beats: 1, gain: 0.5 }, { beat: 8, type: 'stab', notes: [65, 68, 72, 77], gain: 1 },
  { beat: 12, type: 'stab', notes: [68, 72, 75], gain: 0.7 }, { beat: 13, type: 'stab', notes: [70, 74, 77], gain: 0.7 }, { beat: 14, type: 'stab', notes: [72, 75, 79], gain: 0.8 },
  { beat: 15, type: 'riser', beats: 1, gain: 0.5 },
];

lab({
  id: '10', title: 'Agent assembly', tool: 'three.js r187 InstancedMesh · 1,397 instances · shader-drawn tokens', bars: 4, events,
  holds: [1.8, 3.0, 5.5, 6.9],
  mount(stage, { size, onResize }) {
    const renderer = new WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(size.dpr); renderer.setSize(size.w, size.h);
    renderer.domElement.className = 'lab-canvas';
    stage.appendChild(renderer.domElement);
    const top = stage.appendChild(el('div', 'aa-label aa-top', 'Up to 9 agents at once'));
    const bottom = stage.appendChild(el('div', 'aa-label aa-bottom', 'subagents launched'));
    const scene = new Scene(); scene.background = new Color(C.cobalt);
    const cam = new OrthographicCamera(0, DW, 0, -DH, -1000, 1000);
    const fitCam = () => {
      renderer.setSize(size.w, size.h);
      const s = Math.min(size.w / DW, size.h / DH), vw = size.w / s, vh = size.h / s;
      cam.left = (DW - vw) / 2; cam.right = cam.left + vw; cam.top = -(DH - vh) / 2; cam.bottom = cam.top - vh; cam.updateProjectionMatrix();
    };
    fitCam(); onResize(fitCam);

    const { pts, spacing } = formation('1,397');
    const tok = spacing * 0.94;
    // parent assignment + rosette (burst) positions: designed rings, not random scatter
    const kids = Array.from({ length: 9 }, () => []);
    for (let i = 0; i < N; i++) kids[i % 9].push(i);
    const burst = new Array(N);
    kids.forEach((list, p) => list.forEach((i, k) => {
      const ring = Math.floor(Math.sqrt(k / 3)), per = Math.max(1, 6 * ring + 1);
      const a = (k / per) * Math.PI * 2 + p * 0.7 + ring * 0.37;
      const r = 24 + ring * tok * 0.92;
      burst[i] = [PARENT[p].x + Math.cos(a) * r, PARENT[p].y + Math.sin(a) * r];
    }));
    // map burst → formation by x order so the flight sweeps left to right without crossing chaos
    const byBurst = [...Array(N).keys()].sort((a, b) => burst[a][0] - burst[b][0] || burst[a][1] - burst[b][1]);
    const byTarget = [...Array(N).keys()].sort((a, b) => pts[a][0] - pts[b][0] || pts[a][1] - pts[b][1]);
    const target = new Array(N); byBurst.forEach((i, k) => { target[i] = pts[byTarget[k]]; });

    const geo = new PlaneGeometry(1, 1);
    // Raw ShaderMaterial output is not colour-managed: pass sRGB bytes/255 directly.
    // (new Color(hex) converts to linear under three's ColorManagement and renders lemon as olive.)
    const srgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
    const M = N + 9; // 1,397 subagents + the 9 parent agents
    const front = new Float32Array(M * 3), back = new Float32Array(M * 3), seed = new Float32Array(M), blink = new Float32Array(M);
    for (let i = 0; i < M; i++) {
      front.set(srgb(C.lemon), i * 3); // one colour: the number reads as a card stunt, not confetti
      back.set(srgb(C.paper), i * 3); seed[i] = hash(i * 3.1);
    }
    const blinkAttr = new InstancedBufferAttribute(blink, 1);
    geo.setAttribute('aFront', new InstancedBufferAttribute(front, 3));
    geo.setAttribute('aBack', new InstancedBufferAttribute(back, 3));
    geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 1));
    geo.setAttribute('aBlink', blinkAttr);
    const rimArr = new Float32Array(M); for (let i = N; i < M; i++) rimArr[i] = 1;
    geo.setAttribute('aRim', new InstancedBufferAttribute(rimArr, 1));
    const mat = new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, side: DoubleSide, transparent: true, uniforms: { uInk: { value: srgb(C.ink) } } });
    const mesh = new InstancedMesh(geo, mat, N + 9);
    scene.add(mesh);
    // the 9 parents are extra instances N..N+8 (big tokens)
    const dummy = new Object3D();
    const set = (i, x, y, s, flip = 0, tilt = 0) => {
      dummy.position.set(x, -y, 0); dummy.rotation.set(0, flip, tilt); dummy.scale.set(s, s, 1); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    };

    return {
      update(t) {
        // ---- parents: pop in on 16ths during bar 1, squash on beat 4, vanish on the downbeat burst
        for (let p = 0; p < 9; p++) {
          const at = 0.1 + p * 0.16;
          const pop = spring(t - at, { freq: 2.6, zeta: 0.45 });
          const antic = E.inCubic(seg(t, 1.6, 2.0));
          const back = E.outCubic(seg(t, 7.55 + p * 0.03, 7.95 + p * 0.03));
          let s = t < 2 ? pop * 170 * (1 - 0.18 * antic) : 170 * back;
          if (t >= 2 && t < 7.55) s = 0;
          set(N + p, PARENT[p].x, PARENT[p].y, Math.max(0, s), 0, Math.sin(t * 3 + p) * 0.05 * (t < 2 ? 1 : 0));
        }
        // ---- children
        for (let i = 0; i < N; i++) {
          const p = i % 9, [bx, by] = burst[i], [tx, ty] = target[i];
          let x = PARENT[p].x, y = PARENT[p].y, s = 0, flip = 0, tilt = 0;
          if (t >= 2 && t < 7.55) {
            const ex = E.outExpo(seg(t, 2.0, 2.55));
            // rosettes orbit gently while we wait
            const orbit = (t - 2) * 0.35 * (p % 2 ? 1 : -1);
            const dx = bx - PARENT[p].x, dy = by - PARENT[p].y;
            const ox = PARENT[p].x + (dx * Math.cos(orbit) - dy * Math.sin(orbit)) * ex;
            const oy = PARENT[p].y + (dx * Math.sin(orbit) + dy * Math.cos(orbit)) * ex;
            // flight into formation, staggered by target x (a left-to-right sweep landing on the bar 3 downbeat)
            const delay = (tx / DW) * 0.45;
            const fl = E.inOutCubic(seg(t, 3.45 + delay, 3.95 + delay));
            x = lerp(ox, tx, fl); y = lerp(oy, ty, fl) - Math.sin(Math.PI * fl) * 60;
            s = tok * (0.55 + 0.45 * ex) * (1 + 0.25 * Math.sin(Math.PI * fl));
            tilt = (1 - fl) * (hash(i) - 0.5) * 1.2 + fl * wobble(t - 3.95 - delay, { freq: 4, decay: 7 }) * 0.4;
            // card-flip waves on beats 6.0 / 6.5 / 7.0: sweep left→right, each flip a half turn
            let turns = 0;
            for (const at of [6.0, 6.5, 7.0]) turns += E.inOutCubic(seg(t, at + (tx / DW) * 0.3, at + (tx / DW) * 0.3 + 0.2));
            flip = turns * Math.PI;
            // landing hit on 4.0: the whole number punches
            const land = t >= 4.0 ? 1 + 0.12 * Math.exp(-(t - 4.0) * 7) * Math.cos((t - 4) * 18) : 1;
            x = 800 + (x - 800) * land; y = 500 + (y - 500) * land;
          } else if (t >= 7.55) {
            // collapse back into the parents
            const c = E.inExpo(seg(t, 7.55, 7.95));
            x = lerp(target[i][0], PARENT[p].x, c); y = lerp(target[i][1], PARENT[p].y, c); s = tok * (1 - c); flip = 3 * Math.PI;
          }
          set(i, x, y, s, flip, tilt);
          // blinks: each token blinks on its own beat, briefly
          const b = Math.floor(t / 0.5), bt = t - b * 0.5;
          blink[i] = hash(i * 7.3 + b) > 0.82 && bt < 0.12 ? Math.sin((bt / 0.12) * Math.PI) * 0.9 : 0;
        }
        mesh.instanceMatrix.needsUpdate = true;
        blinkAttr.needsUpdate = true;
        // labels
        const l1 = E.outExpo(seg(t, 0.5, 0.9)) * (1 - E.inCubic(seg(t, 3.4, 3.7)));
        top.style.opacity = l1; top.style.transform = `translateY(${(1 - l1) * -30}px)`;
        const l2 = E.outExpo(seg(t, 4.5, 4.9)) * (1 - E.inCubic(seg(t, 7.4, 7.6)));
        bottom.style.opacity = l2; bottom.style.transform = `translateY(${(1 - l2) * 30}px)`;
        renderer.render(scene, cam);
      },
    };
  },
});
