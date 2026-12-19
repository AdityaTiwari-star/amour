import * as THREE from 'three';

/** A handful of faint motes drifting upward. Depth-tested against the invisible shell so petals hide them. */
export function createParticles(count, reduced) {
  const rand = Math.random;
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rand() * 2 - 1) * 5; pos[i * 3 + 1] = -4 + rand() * 8; pos[i * 3 + 2] = (rand() * 2 - 1) * 4;
    seed[i] = rand();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uFade: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uScale; attribute float seed; varying float vA;
      void main(){
        vec3 p = position;
        p.y = mod(p.y + 4. + uTime * (.035 + seed * .05), 8.) - 4.;
        p.x += sin(uTime * .1 + seed * 40.) * .25;
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.2 + seed * 2.2) * uScale * clamp(5. / -mv.z, .4, 2.);
        vA = (.10 + .22 * seed) * smoothstep(-4., -2.5, p.y) * smoothstep(4., 2.5, p.y);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; uniform float uFade;
      void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); if (d > .5) discard;
        gl_FragColor = vec4(1., .62, .76, vA * uFade * smoothstep(.5, .1, d)); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 3;
  return { object: pts, material: m, reduced };
}
