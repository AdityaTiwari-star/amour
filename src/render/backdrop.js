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
      uBase: { value: new THREE.Vector3() }, uCool: { value: new THREE.Vector3() }, uWarmC: { value: new THREE.Vector3() }, uGold: { value: new THREE.Vector3() }, uAurora: { value: 0 }, uAnime: { value: 0 }, uInk: { value: 0 }, uNeon: { value: 0 }, uLight: { value: new THREE.Vector3(.5, .5, 0) }, uLightCol: { value: new THREE.Vector3(1, .7, .5) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv; uniform vec2 uCenter; uniform float uAspect, uGlow, uWarm, uClock, uSize, uAurora, uAnime, uInk, uNeon; uniform vec3 uBase, uCool, uWarmC, uGold, uLight, uLightCol;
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
        // 90s anime dusk: indigo night over a magenta band to a peach horizon, painted clouds, stars, a big pale moon
        if (uAnime > .001) {
          float y = vUv.y;
          vec3 sky = mix(vec3(1., .60, .36), vec3(.95, .30, .48), smoothstep(0., .26, y));
          sky = mix(sky, vec3(.50, .17, .50), smoothstep(.2, .58, y));
          sky = mix(sky, vec3(.11, .10, .34), smoothstep(.5, 1., y));
          // painted clouds: dark violet bodies with a warm lit edge, only in the lower sky
          float cl = vnoise(vec2(vUv.x * 2.4 * uAspect * .6 + uClock * .008, y * 9.)) * .65 + vnoise(vec2(vUv.x * 6. + uClock * .015, y * 22.)) * .35;
          float body = smoothstep(.55, .62, cl) * smoothstep(.62, .12, y) * smoothstep(0., .1, y);
          float edge = smoothstep(.55, .62, cl) - smoothstep(.62, .69, cl);
          sky = mix(sky, vec3(.26, .09, .33), body * .62);
          sky += vec3(1., .62, .4) * edge * smoothstep(.55, .1, y) * .5;
          // stars (cel-style dots) in the upper sky
          vec2 sp = vUv * vec2(uAspect, 1.) * 70.;
          float sh = hash(floor(sp));
          float st = step(.985, sh) * smoothstep(.5, .85, y) * smoothstep(.5, .1, length(fract(sp) - .5)) * (.6 + .4 * sin(uClock * 2. + sh * 90.));
          sky += vec3(1., .95, .85) * st;
          // the moon: a flat pale disc with a thin ring and a soft halo, framing the rose head
          vec2 md = (vUv - uCenter - vec2(0., .62 * uSize)) * vec2(uAspect, 1.);
          float mr = length(md), R = .64 * uSize;
          float disc = smoothstep(R, R - .004, mr);
          vec3 moon = mix(vec3(.98, .80, .62), vec3(1., .90, .76), smoothstep(R, 0., mr));
          sky = mix(sky, moon, disc * .96 * uGlow);
          sky += vec3(1., .85, .7) * exp(-max(mr - R, 0.) * 9.) * .22 * uGlow * (1. - disc);
          sky = mix(sky, vec3(1., .9, .75), smoothstep(.006, .0, abs(mr - R * 1.09)) * .5 * uGlow);
          col = mix(col, sky, uAnime);
        }
        // ink wash: cream rice paper with fibres, a pale mist, distant hills and warm-brown edges
        if (uInk > .001) {
          float fib = vnoise(vUv * vec2(uAspect, 1.) * vec2(240., 40.)) * .5 + vnoise(vUv * vec2(uAspect, 1.) * 90.) * .5;
          vec3 paper = vec3(.94, .90, .82) - .045 * fib - .03 * vnoise(vUv * 5.);
          float mist = vnoise(vec2(vUv.x * 2.2 * uAspect + uClock * .01, vUv.y * 5.)) * smoothstep(.55, .0, vUv.y);
          paper = mix(paper, vec3(.72, .70, .66), mist * .38);
          float mt = vUv.y - (.16 + .06 * vnoise(vec2(vUv.x * 4. * uAspect, 1.)) + .05 * sin(vUv.x * 7.));
          paper = mix(paper, vec3(.50, .49, .47), smoothstep(.0, -.012, mt) * .34 * smoothstep(.0, .06, vUv.y));
          col = mix(col, paper, uInk);
        }
        // neon night city: blue-black sky, a magenta haze on the horizon, a skyline with lit windows, rain, a glowing double ring
        if (uNeon > .001) {
          float y = vUv.y;
          vec3 n = mix(vec3(.010, .006, .030), vec3(.055, .015, .12), smoothstep(.9, .15, y));
          n += vec3(.55, .08, .42) * exp(-pow((y - .13) * 4.5, 2.)) * .6;
          float bw = 34., bx = floor(vUv.x * uAspect * bw);
          float bh = .10 + .17 * hash(vec2(bx, 3.)) + .10 * step(.8, hash(vec2(bx, 9.)));
          float inB = step(y, bh);
          vec2 wc = fract(vec2(vUv.x * uAspect * bw, y * 70.));
          float win = step(.62, hash(vec2(bx, floor(y * 70.)))) * step(.2, wc.x) * step(wc.x, .8) * step(.3, wc.y) * step(wc.y, .8);
          vec3 wcol = mix(vec3(1., .75, .3), vec3(.2, .9, 1.), step(.7, hash(vec2(bx, 5.))));
          n = mix(n, vec3(.006, .004, .018) + wcol * win * .55 * (.6 + .4 * sin(uClock + bx)), inB);
          float rx = vUv.x * uAspect * 260.;
          float rain = step(.93, hash(vec2(floor(rx), 7.))) * smoothstep(.0, .12, fract(vUv.y * 2.2 + rx * .21 + uClock * (.6 + hash(vec2(floor(rx), 2.)))));
          n += vec3(.5, .6, 1.) * rain * .03 * smoothstep(.0, .5, y);
          vec2 md = (vUv - uCenter - vec2(0., .62 * uSize)) * vec2(uAspect, 1.);
          float mr = length(md), R = .64 * uSize;
          n += vec3(1., .12, .78) * exp(-pow((mr - R) / .0045, 2.)) * 2.2 * uGlow + vec3(1., .12, .78) * exp(-pow((mr - R) / .035, 2.)) * .12 * uGlow;
          n += vec3(.1, .95, 1.) * exp(-pow((mr - R * .86) / .003, 2.)) * 1.6 * uGlow;
          col = mix(col, n, uNeon);
        }
        // vignette
        float v = length((vUv - .5) * vec2(uAspect * .6, 1.));
        col *= 1. - smoothstep(.45, 1.05, v) * mix(mix(.6, .42, uAnime), .12, uInk);
        col += (hash(gl_FragCoord.xy + fract(uClock)) - .5) / mix(140., 26., uAnime);
        gl_FragColor = vec4(max(col, 0.), 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { object: mesh, material };
}
