import * as THREE from 'three';

/**
 * The finale: a cloud of light gathers out of the dark and settles into the dedication's letters before the real
 * text appears. Targets are sampled from the dedication itself (rendered off-screen with its own font and size),
 * so it works for any name or message the visitor types.
 */
const MAX = 2600;

export function createNameParticles() {
  const target = new Float32Array(MAX * 2), start = new Float32Array(MAX * 2), seed = new Float32Array(MAX);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
  geo.setAttribute('aTarget', new THREE.BufferAttribute(target, 2));
  geo.setAttribute('aStart', new THREE.BufferAttribute(start, 2));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setDrawRange(0, 0);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uProg: { value: 0 }, uFade: { value: 0 }, uPx: { value: 1 }, uClock: { value: 0 }, uColor: { value: new THREE.Vector3(1, .75, .85) }, uColor2: { value: new THREE.Vector3(1, .95, .9) } },
    vertexShader: /* glsl */ `
      attribute vec2 aTarget, aStart; attribute float aSeed;
      uniform float uProg, uPx, uClock; varying float vS; varying float vE;
      void main(){
        float k = clamp((uProg * 1.55 - aSeed * .55), 0., 1.);
        float e = k * k * (3. - 2. * k);
        vec2 d = aStart - aTarget;
        float ang = (1. - e) * (aSeed * 6. - 3.);
        vec2 q = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * d * (1. - e);
        vec2 p = aTarget + q + vec2(sin(uClock * 2. + aSeed * 40.), cos(uClock * 1.7 + aSeed * 31.)) * .004 * (1. - e * .6);
        gl_Position = vec4(p, 0., 1.);
        gl_PointSize = (2.2 + 3.2 * fract(aSeed * 91.7)) * uPx * (.8 + .6 * (1. - e) + .25 * sin(uClock * 6. + aSeed * 80.));
        vS = aSeed; vE = e;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFade; uniform vec3 uColor, uColor2; varying float vS; varying float vE;
      void main(){
        float d = length(gl_PointCoord - .5);
        if (d > .5) discard;
        float a = smoothstep(.5, .0, d);
        vec3 c = mix(uColor, uColor2, vE * .6);
        gl_FragColor = vec4(c * (1.1 + .5 * vE), a * uFade * (.35 + .65 * smoothstep(0., .25, vE)));
      }`,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false; points.renderOrder = 20;

  /** Sample the dedication's letters. `el` is the DOM element that will show the real text. */
  function setText(el, v) {
    const text = el.textContent.trim();
    const cs = getComputedStyle(el);
    // `v` lays the text out for a virtual viewport (video export): { W, H, cx, cy, fs }
    const W = v ? v.W : innerWidth, H = v ? v.H : innerHeight;
    let cx, cy;
    if (v) { cx = v.cx; cy = v.cy; } else {
      const range = document.createRange(); range.selectNodeContents(el);
      const rects = [...range.getClientRects()];
      const box = rects.length ? rects[0] : el.getBoundingClientRect();
      cx = box.left + box.width / 2; cy = box.top + box.height / 2;
    }
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    const fs = v ? v.fs : parseFloat(cs.fontSize), scale = 2;
    x.font = `${cs.fontStyle} ${cs.fontWeight} ${fs * scale}px ${cs.fontFamily}`;
    const m = x.measureText(text);
    const wCss = m.width / scale;
    const fit = Math.min(1, (W * 0.92) / wCss);
    c.width = Math.ceil(m.width + 40); c.height = Math.ceil(fs * scale * 1.6);
    x.font = `${cs.fontStyle} ${cs.fontWeight} ${fs * scale}px ${cs.fontFamily}`;
    x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(text, 20, c.height / 2);
    const img = x.getImageData(0, 0, c.width, c.height).data;
    const pts = [];
    const step = Math.max(2, Math.round(Math.sqrt((c.width * c.height * 0.13) / MAX * 4)));
    for (let j = 0; j < c.height; j += step) for (let i = 0; i < c.width; i += step) if (img[(j * c.width + i) * 4 + 3] > 140) pts.push(i, j);
    let n = pts.length / 2;
    // thin out if there are too many
    const keep = n > MAX ? MAX / n : 1;
    let k = 0; let rs = 12345;
    const rnd = () => ((rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let q = 0; q < n && k < MAX; q++) {
      if (rnd() > keep) continue;
      const px = (pts[q * 2] - 20 - m.width / 2) / scale * fit + cx;
      const py = (pts[q * 2 + 1] - c.height / 2) / scale * fit + cy;
      target[k * 2] = (px / W) * 2 - 1; target[k * 2 + 1] = 1 - (py / H) * 2;
      // start: scattered around the flower's side of the screen
      const a = rnd() * Math.PI * 2, r = 0.25 + rnd() * 0.9;
      start[k * 2] = Math.cos(a) * r * 0.8; start[k * 2 + 1] = 0.15 + Math.sin(a) * r * 0.7;
      seed[k] = rnd();
      k++;
    }
    geo.setDrawRange(0, k);
    for (const name of ['aTarget', 'aStart', 'aSeed']) geo.attributes[name].needsUpdate = true;
  }
  /** on a pale paper the sparks must be dark ink, drawn with ordinary blending */
  function setLight(light) {
    material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    material.uniforms.uColor2.value.set(...(light ? [.08, .06, .06] : [1, .95, .9]));
    material.needsUpdate = true; points.userData.light = light;
  }
  return { object: points, material, setText, setLight, get light() { return !!points.userData.light; } };
}
