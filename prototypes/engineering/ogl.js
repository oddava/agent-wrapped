import { Geometry, Mesh, Program, Renderer } from 'ogl';

export function create(canvas, points, shaders) {
  const renderer = new Renderer({ canvas, webgl: 1, width: canvas.width, height: canvas.height, dpr: 1, alpha: true, antialias: false });
  const { gl } = renderer;
  const geometry = new Geometry(gl, { position: { size: 2, data: points } });
  const program = new Program(gl, { ...shaders, uniforms: { phase: { value: 0 } }, depthTest: false, depthWrite: false, cullFace: false });
  const scene = new Mesh(gl, { geometry, program, mode: gl.POINTS });
  return { gl, draw(t) { program.uniforms.phase.value = t; renderer.render({ scene }); } };
}
