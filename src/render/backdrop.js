import * as THREE from 'three';

/**
 * The stage: a full-screen gradient drawn behind everything. A warm light breathes behind the rose (it follows
 * the flower on screen and fades as you zoom in, so it never washes out the words), with a soft pool of light
 * below, a vignette and a trace of grain to avoid banding.
 */
export function createBackdrop() {
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      uCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uAspect: { value: 1 }, uGlow: { value: 1 }, uWarm: { value: 0 }, uClock: { value: 0 }, uSize: { value: 0.5 },
      uBase: { value: new THREE.Vector3() }, uCool: { value: new THREE.Vector3() }, uWarmC: { value: new THREE.Vector3() }, uGold: { value: new THREE.Vector3() }, uAurora: { value: 0 }, uAnime: { value: 0 }, uLight: { value: new THREE.Vector3(.5, .5, 0) }, uLightCol: { value: new THREE.Vector3(1, .7, .5) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv; uniform vec2 uCenter; uniform float uAspect, uGlow, uWarm, uClock, uSize, uAurora, uAnime; uniform vec3 uBase, uCool, uWarmC, uGold, uLight, uLightCol;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
      }
      void main(){
        vec2 d = (vUv - uCenter) * vec2(uAspect, 1.);
        float r = length(d) / uSize;
        float breathe = .93 + .07 * sin(uClock * .5);
        vec3 cool = uCool, warm = uWarmC, gold = uGold;
        vec3 tint = mix(cool, warm, uWarm);
        vec3 col = uBase;
        // aurora: slow curtains of colour drifting across the upper sky
        float band = sin(vUv.x * 5.2 + uClock * .13 + sin(vUv.y * 3.1 + uClock * .09) * 1.7) * .5 + .5;
        float band2 = sin(vUv.x * 9.1 - uClock * .17 + vUv.y * 2.3) * .5 + .5;
        float sky = smoothstep(.15, .95, vUv.y) * (1. - smoothstep(.95, 1.15, vUv.y));
        col += uAurora * sky * (gold * pow(band, 3.) * .20 + warm * pow(band2, 4.) * .45) * (.7 + .3 * sin(uClock * .3));
        col += tint * exp(-r * r * 2.6) * .36 * uGlow * breathe;
        col += gold * exp(-r * r * 11.) * .10 * uGlow * uWarm * breathe;
        // pool of light beneath the flower
        vec2 f = (vUv - uCenter - vec2(0., -.30 * uSize / 0.5 * .5)) * vec2(uAspect, 1.);
        col += warm * exp(-(f.x * f.x * 5. + f.y * f.y * 70.) / (uSize * uSize)) * .20 * uGlow * uWarm;
        // the passing lantern lights the air around it
        vec2 ld = (vUv - uLight.xy) * vec2(uAspect, 1.);
        col += uLightCol * exp(-dot(ld, ld) / .045) * .30 * uLight.z;
        // anime sky: peach horizon rising into lavender and blue, a soft sun behind the rose, drifting clouds
        if (uAnime > .001) {
          float y = vUv.y;
          vec3 sky = mix(vec3(1., .92, .82), vec3(.99, .78, .89), smoothstep(0., .5, y));
          sky = mix(sky, vec3(.50, .64, .97), smoothstep(.45, 1., y));
          sky += vec3(1., .78, .66) * exp(-r * r * 2.2) * .10 * uGlow;
          float cl = vnoise(vec2(vUv.x * 3.2 * uAspect * .6 + uClock * .012, y * 7.)) * .65 + vnoise(vec2(vUv.x * 7. + uClock * .02, y * 15.)) * .35;
          sky = mix(sky, vec3(1.), smoothstep(.56, .8, cl) * smoothstep(.12, .45, y) * .5);
          col = mix(col, sky, uAnime);
        }
        // vignette
        float v = length((vUv - .5) * vec2(uAspect * .6, 1.));
        col *= 1. - smoothstep(.45, 1.05, v) * mix(.6, .22, uAnime);
        col += (hash(gl_FragCoord.xy + fract(uClock)) - .5) / 140.;
        gl_FragColor = vec4(max(col, 0.), 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { object: mesh, material };
}
