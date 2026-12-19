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
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uFade: { value: 1 }, uSakura: { value: 0 }, uEmberA: { value: new THREE.Vector3(1, .62, .76) }, uEmberB: { value: new THREE.Vector3(1, .78, .5) } },
    vertexShader: /* glsl */ `
      uniform float uTime, uScale, uSakura; attribute float seed; varying float vA, vH;
      void main(){
        vec3 p = position;
        p.y = mod(p.y + 4. - uTime * mix(-1., 1., 1. - uSakura) * (.035 + seed * .05) * mix(1., 3.4, uSakura), 8.) - 4.;
        p.x += sin(uTime * mix(.1, .45, uSakura) + seed * 40.) * mix(.25, .7, uSakura);
        p.z += sin(uTime * .3 + seed * 17.) * .5 * uSakura;
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float big = step(.93, seed) * (1. - uSakura);                                   // a few large soft out-of-focus lights
        gl_PointSize = (1.4 + seed * 2.6 + big * 16. + uSakura * (7. + seed * 9.)) * uScale * clamp(5. / -mv.z, .4, 2.);
        vA = (.16 + .30 * seed) * (1. - big * .82) * (.75 + .25 * sin(uTime * .8 + seed * 50.)) * smoothstep(-4., -2.5, p.y) * smoothstep(4., 2.5, p.y);
        vH = seed;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA, vH; uniform float uFade, uSakura; uniform vec3 uEmberA, uEmberB;
      void main(){ vec2 c = gl_PointCoord - .5; float d = length(c);
        float shape = 1.;
        if (uSakura > .5) {
          // sakura petal: a tilted ellipse with a notch; every fifth one is a four-point sparkle star
          float an = vH * 40.; vec2 q = mat2(cos(an), -sin(an), sin(an), cos(an)) * c;
          if (vH > .8) { shape = smoothstep(.06, .0, min(abs(c.x), abs(c.y)) * 3.2 - .12 + length(c) * .6); d = length(c) * 1.2; }
          else { shape = smoothstep(.5, .3, length(q * vec2(1., 1.9))) * (1. - .55 * smoothstep(.06, .0, abs(q.x)) * step(0., q.y)); d = .15; }
        } else if (d > .5) discard;
        gl_FragColor = vec4(mix(uEmberA, uEmberB, step(.5, vH)), vA * uFade * smoothstep(.5, .05, d) * shape * mix(1., 3.2, uSakura)); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 3;
  return { object: pts, material: m, reduced };
}
