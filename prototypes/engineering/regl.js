import createREGL from 'regl';

export function create(gl, points, shaders) {
  const regl = createREGL({ gl });
  const draw = regl({ vert: shaders.vertex, frag: shaders.fragment, attributes: { position: { buffer: regl.buffer(points), size: 2 } }, uniforms: { phase: regl.prop('phase') }, count: points.length / 2, primitive: 'points', depth: { enable: false } });
  return { gl, draw(t) { regl.clear({ color: [0, 0, 0, 0] }); draw({ phase: t }); } };
}
