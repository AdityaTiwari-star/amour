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
      uBase: { value: new THREE.Vector3() }, uCool: { value: new THREE.Vector3() }, uWarmC: { value: new THREE.Vector3() }, uGold: { value: new THREE.Vector3() }, uAurora: { value: 0 }, uAnime: { value: 0 }, uSA: { value: new THREE.Vector4(0, 0, 0, 0) }, uSB: { value: 0 }, uSC: { value: new THREE.Vector4(0, 0, 0, 0) }, uSD: { value: 0 }, uInk: { value: 0 }, uNeon: { value: 0 }, uLight: { value: new THREE.Vector3(.5, .5, 0) }, uLightCol: { value: new THREE.Vector3(1, .7, .5) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv; uniform vec2 uCenter; uniform float uAspect, uGlow, uWarm, uClock, uSize, uAurora, uAnime, uInk, uNeon, uSB, uSD; uniform vec4 uSA, uSC; uniform vec3 uBase, uCool, uWarmC, uGold, uLight, uLightCol;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
      }
      float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
      // a generic standing figure, seen from behind, feet at the origin, height 1 (kind 0: long hair and skirt, 1: short hair)
      float figureD(vec2 p, float kind, float t){
        float sw = sin(t * 1.3 + p.y * 2.) * .018;
        float d = length(p - vec2(0., .865)) - .068;
        d = min(d, sdSeg(p, vec2(0., .80), vec2(0., .52)) - .058);
        d = min(d, sdSeg(p, vec2(-.07, .78), vec2(-.10, .55)) - .02);
        d = min(d, sdSeg(p, vec2(.07, .78), vec2(.10, .55)) - .02);
        if (kind < .5) {
          float sk = abs(p.x) - (.065 + (.55 - p.y) * .30);
          d = min(d, max(sk, max(p.y - .55, .33 - p.y)));
          d = min(d, sdSeg(p, vec2(-.03, .33), vec2(-.035, .02)) - .016);
          d = min(d, sdSeg(p, vec2(.03, .33), vec2(.035, .02)) - .016);
          d = min(d, sdSeg(p, vec2(0., .90), vec2(-.12 + sw, .62)) - .040);
          d = min(d, sdSeg(p, vec2(-.12 + sw, .62), vec2(-.21 + 2. * sw, .46)) - .022);
        } else {
          d = min(d, sdSeg(p, vec2(-.035, .52), vec2(-.04, .02)) - .022);
          d = min(d, sdSeg(p, vec2(.035, .52), vec2(.04, .02)) - .022);
          d = min(d, length(p - vec2(-.012, .915)) - .066);
        }
        return d;
      }
      float figureMask(vec2 p, vec2 pos, float H, float kind){ return smoothstep(.01, -.01, figureD((p - pos) / H, kind, uClock)); }
      float stars(vec2 p, float dens, float tw){
        vec2 sp = p * dens; float sh = hash(floor(sp));
        return step(.965, sh) * smoothstep(.5, .0, length(fract(sp) - .5)) * (.55 + .45 * sin(uClock * tw + sh * 80.));
      }

      // ── life in the background: birds, shooting stars, fireflies ──────────────────────────────
      float birdShape(vec2 q, float flap){
        float w = abs(q.x);
        float yw = w * (.55 * sin(flap) + .22);
        return smoothstep(.12, .03, abs(q.y - yw)) * (1. - smoothstep(.8, 1., w));
      }
      // a loose V of five birds crossing at height y0 (speed < 0 flies right to left)
      float flock(vec2 p, float y0, float speed, float phase, float size){
        if (abs(p.y - y0) > size * 8.) return 0.;
        float head = (fract(uClock * speed + phase) * 1.5 - .25) * uAspect;
        float m = 0.;
        for (int i = 0; i < 5; i++) {
          float k = float(i) - 2.;
          vec2 bp = vec2(head - abs(k) * 2.4 * size * sign(speed), y0 + k * size * .9 + .006 * sin(uClock * .7 + k));
          m = max(m, birdShape((p - bp) / size, uClock * 7. + float(i) * 1.3 + phase * 20.));
        }
        return m;
      }
      float shootingStar(vec2 p, float seed){
        float per = 9.;
        float tt = uClock / per + seed;
        float ph = fract(tt), idx = floor(tt);
        if (ph > .10) return 0.;
        float s = ph / .10;
        vec2 st = vec2((.25 + .65 * hash(vec2(idx, seed))) * uAspect, .62 + .32 * hash(vec2(idx, seed + 3.)));
        vec2 dir = normalize(vec2(-1., -.42));
        vec2 q = p - (st + dir * s * .55);
        float al = dot(q, -dir), ac = dot(q, vec2(-dir.y, dir.x));
        float tail = step(0., al) * exp(-al * 16.) * exp(-pow(ac / .0016, 2.));
        return (tail + exp(-dot(q, q) * 90000.) * 2.) * sin(s * 3.14159);
      }
      float fireflies(vec2 p, float dens){
        vec2 g = p * dens, id = floor(g); float h = hash(id);
        if (h < .5) return 0.;
        vec2 c = id + .5 + .3 * vec2(sin(uClock * .6 + h * 30.), cos(uClock * .5 + h * 47.));
        float d = length(g - c) / dens;
        float blink = pow(.5 + .5 * sin(uClock * 1.3 + h * 60.), 3.);
        return (exp(-d * d * 70000.) + exp(-d * d * 4000.) * .25) * blink;
      }

      // 1 ─ comet night: violet horizon, milky way, a two-tailed comet, two figures on a ridge
      vec3 sceneComet(){
        float y = vUv.y; vec2 p = vUv * vec2(uAspect, 1.);
        vec3 sky = mix(vec3(.34, .13, .36), vec3(.025, .035, .17), smoothstep(.0, .65, y));
        sky = mix(sky, vec3(.008, .01, .07), smoothstep(.55, 1., y));
        sky += vec3(.95, .38, .32) * exp(-pow(y * 5.5, 2.)) * .34;
        float band = dot(p - vec2(.5 * uAspect, .5), normalize(vec2(1., -.85)));
        sky += vec3(.5, .38, .75) * exp(-band * band * 16.) * (.5 + .5 * vnoise(p * 16.)) * .3 * smoothstep(.2, .7, y);
        sky += vec3(1., .96, .9) * (stars(p, 95., 1.6) + .8 * stars(p + 7., 48., 1.1)) * smoothstep(.2, .6, y);
        vec2 h = vec2(.30 * uAspect + .02 * sin(uClock * .12), .79);
        vec2 d = normalize(vec2(1., .30)); vec2 q = p - h;
        float al = dot(q, d), ac = dot(q, vec2(-d.y, d.x));
        float fl = 1. + .1 * sin(uClock * 2.2 + al * 28.);
        float t1 = step(0., al) * exp(-al * 2.0) * exp(-pow(ac / ((.010 + .05 * al) * fl), 2.));
        float t2 = step(0., al) * exp(-al * 2.8) * exp(-pow((ac - .035 * al) / (.008 + .032 * al), 2.));
        sky += vec3(.45, .68, 1.) * t1 * 1.5 + vec3(1., .5, .28) * t2 * 1.2;
        sky += vec3(1., .92, .8) * exp(-length(q) * 70.) * 3. * (1. + .15 * sin(uClock * 3.)) + vec3(.6, .72, 1.) * exp(-length(q) * 16.) * .55;
        sky += (vec3(1., .96, .9) * (shootingStar(p, .0) + shootingStar(p, .5))) * smoothstep(.3, .6, y);
        sky += vec3(.9, 1., .5) * fireflies(p, 15.) * smoothstep(.0, .05, y) * smoothstep(.26, .1, y) * .9;
        float ridge = .11 + .04 * sin(p.x * 3.1 + 1.) + .025 * sin(p.x * 7. + 2.) + .0028 * sin(p.x * 70. + uClock * 1.7) * smoothstep(.0, .5, y);
        vec3 col = mix(sky, vec3(.008, .01, .035), smoothstep(.003, -.003, y - ridge));
        float rg = .11 + .04 * sin(.30 * uAspect * 3.1 + 1.) + .025 * sin(.30 * uAspect * 7. + 2.);
        float rg2 = .11 + .04 * sin(.345 * uAspect * 3.1 + 1.) + .025 * sin(.345 * uAspect * 7. + 2.);
        float fm = max(figureMask(p, vec2(.30 * uAspect, rg - .004), .17, 0.), figureMask(p, vec2(.345 * uAspect, rg2 - .004), .185, 1.));
        return mix(col, vec3(.006, .008, .03), fm);
      }

      // 2 ─ spring railway crossing: pale sky, blossom boughs in the corners, a flashing signal, a girl waiting
      vec3 sceneCrossing(){
        float y = vUv.y; vec2 p = vUv * vec2(uAspect, 1.);
        vec3 sky = mix(vec3(.95, .98, 1.), vec3(.58, .78, .97), smoothstep(.15, 1., y));
        float cl = vnoise(vec2(p.x * 3. + uClock * .02, y * 8.)) * .7 + vnoise(p * 9.) * .3;
        sky = mix(sky, vec3(1.), smoothstep(.55, .85, cl) * smoothstep(.3, .8, y) * .7);
        // blossom canopy in the top corners
        float side = smoothstep(.22, .5, abs(vUv.x - .5));
        vec2 pc = p + vec2(.012 * sin(uClock * .5 + p.y * 3.), .006 * sin(uClock * .4 + p.x * 2.));
        float cn = vnoise(pc * 7.) * .6 + vnoise(pc * 17.) * .4;
        float canopy = smoothstep(.55, .62, y + .16 * cn + .04 * (side - 1.)) * side;
        vec3 bl = mix(vec3(.93, .55, .70), vec3(1., .80, .88), smoothstep(.3, .8, cn));
        bl = mix(bl, vec3(1., .93, .96), smoothstep(.72, .85, vnoise(p * 26.)) * .8);
        sky = mix(sky, bl, canopy);
        sky = mix(sky, vec3(.35, .40, .58), flock(p, .62, .012, .1, .012) * .8);
        // ground, rails, barrier, signal, wires
        vec3 col = sky;
        float gy = .15 + .01 * sin(p.x * 4.);
        col = mix(col, vec3(.34, .36, .50), smoothstep(.003, -.003, y - gy));
        col = mix(col, vec3(.16, .17, .26), smoothstep(.003, -.003, abs(y - (gy - .045)) - .006));
        float cyc = fract(uClock / 26.);
        float lowered = smoothstep(.0, .05, cyc) * (1. - smoothstep(.44, .5, cyc));
        float bar = smoothstep(.002, -.002, abs(y - (gy + .075 + (1. - lowered) * .13 * smoothstep(.25, .6, vUv.x))) - .008);
        float stripe = step(.5, fract(p.x * 9.));
        col = mix(col, mix(vec3(.95, .95, .98), vec3(.86, .12, .16), stripe), bar * step(.46, vUv.x));
        vec2 sg = p - vec2(.90 * uAspect, gy + .12);
        col = mix(col, vec3(.13, .14, .2), smoothstep(.003, -.003, abs(sg.x) - .006) * step(-.01, sg.y) * step(sg.y, .22));
        float flash = step(0., sin(uClock * 5.5)) * lowered;
        vec2 l1 = sg - vec2(-.014, .19), l2 = sg - vec2(.014, .19);
        col += vec3(1., .12, .1) * (exp(-dot(l1, l1) * 4500.) * flash + exp(-dot(l2, l2) * 4500.) * (lowered - flash)) * 1.6;
        // a commuter train crosses while the barrier is down
        float ts = clamp((cyc - .08) / .3, 0., 1.);
        float tx = mix(-.45, 1.45, ts) * uAspect;
        float inTr = step(p.x, tx) * step(tx - .5 * uAspect, p.x) * step(.0, ts) * step(ts, .999) * smoothstep(.003, -.003, abs(y - (gy + .03)) - .028);
        float twin = step(.45, fract((tx - p.x) * 16.)) * step(abs(y - (gy + .043)), .011);
        col = mix(col, mix(vec3(.18, .20, .30), vec3(1., .88, .55), twin), inTr);
        col = mix(col, vec3(.2, .2, .28), exp(-pow((y - (.80 + .025 * sin(p.x * 2.6))) / .0018, 2.)) * .75);
        float fm = figureMask(p, vec2(.20 * uAspect, gy - .02), .20, 0.);
        return mix(col, vec3(.10, .08, .18), fm);
      }

      // 3 ─ spirit train: moonlit night, a mirror lake, a lit steam train on a causeway, rising lanterns
      const float HZ = .40;
      vec3 skyT(float y){
        float k = clamp((y - HZ) / (1. - HZ), 0., 1.);
        vec3 c = mix(vec3(.98, .46, .56), vec3(.60, .20, .50), smoothstep(.0, .12, k));
        c = mix(c, vec3(.14, .11, .40), smoothstep(.08, .42, k));
        return mix(c, vec3(.015, .025, .13), smoothstep(.40, .95, k));
      }
      vec3 skyFull(vec2 p, float y){
        vec3 col = skyT(y);
        float cl = vnoise(vec2(p.x * 2.2 - uClock * .10, y * 10.)) * .65 + vnoise(vec2(p.x * 6. - uClock * .17, y * 24.)) * .35;
        float cm = smoothstep(.55, .78, cl) * smoothstep(.43, .56, y) * (1. - smoothstep(.82, .98, y));
        col = mix(col, mix(vec3(.26, .13, .44), vec3(.95, .52, .55), exp(-(y - HZ) * 9.)), cm * .62);
        col += vec3(1., .96, .88) * (stars(p, 170., 1.5) + .8 * stars(p + 3., 85., 1.)) * smoothstep(.5, .8, y);
        vec2 q = p - vec2(.84 * uAspect, .79); float r = length(q);
        col += vec3(.55, .62, 1.) * exp(-r * 6.) * .2 + vec3(.8, .85, 1.) * exp(-r * 20.) * .32;
        vec3 mc = mix(vec3(.80, .85, 1.), vec3(.99, .97, .90), smoothstep(-.05, .05, q.y)) * (.82 + .10 * vnoise(q * 40.) + .10 * smoothstep(.45, .8, vnoise(q * 26. + 3.)));
        mc *= 1. - .22 * smoothstep(.55, .85, vnoise(q * 18. + 9.));
        return mix(col, mc, smoothstep(.052, .047, r));
      }
      vec3 waterT(vec2 p, float y){
        float d = HZ - y;
        float yy = HZ + d * .92 + .0045 * sin(y * 330. + uClock * 1.2 + p.x * 5.) * min(d * 9., 1.);
        vec2 pp = vec2(p.x + .004 * sin(y * 250. + uClock * 1.5) * min(d * 8., 1.), yy);
        vec3 col = skyFull(pp, yy) * vec3(.60, .70, .86) + vec3(0., .03, .06);
        float g = exp(-pow((p.x - .84 * uAspect + .012 * sin(y * 160. + uClock * 2.1)) / (.012 + d * .06), 2.)) * smoothstep(.45, .9, vnoise(vec2(p.x * 70., y * 160. + uClock * 1.8)));
        col += vec3(.8, .86, 1.) * g * 1.1;
        col += vec3(.7, .8, 1.) * smoothstep(.93, 1., vnoise(vec2(p.x * 38. + uClock * .4, y * 150.))) * d * 1.6;
        return col;
      }
      // the causeway, the train (loco + carriages), its smoke and headlight; y is in above-water space, rf dims the reflection
      vec3 trainBits(vec3 col, vec2 p, float y, float rf){
        float top = HZ + .030;
        float bridge = smoothstep(.002, -.002, abs(y - (HZ + .016)) - .014);
        col = mix(col, vec3(.02, .015, .07), bridge * rf);
        col += vec3(.55, .48, .85) * smoothstep(.0015, .0, abs(y - top)) * .5 * rf;
        float cyc = fract(uClock / 17.);
        float ts = clamp(cyc / .64, 0., 1.);
        float head = mix(-.3, uAspect + 1.45, ts);
        float u = head - p.x;
        float ly = y - (top + .002);
        if (u > -.05 && u < 1.5 && ly > -.003 && ly < .13) {
          float body = 0., win = 0., cid = 0.;
          if (u < .20) {
            body = step(0., u) * step(0., ly) * max(step(ly, .040) * step(u, .14), step(ly, .060) * step(.13, u));
            body = max(body, step(.028, u) * step(u, .05) * step(0., ly) * step(ly, .068));
            body = max(body, step(.0, u) * step(u, .06) * step(abs(ly - .052), .004));
            win = step(.145, u) * step(u, .185) * step(.026, ly) * step(ly, .046) * body;
          } else {
            float v = u - .205, f = fract(v / .225); cid = floor(v / .225);
            float inRange = step(0., v) * step(v, 1.12);
            body = inRange * step(f, .95) * step(0., ly) * step(ly, .042);
            win = body * step(.14, fract(v / .225 * 4.)) * step(.016, ly) * step(ly, .034) * step(.04, f) * step(f, .9);
          }
          float fl = .86 + .14 * sin(uClock * 8. + cid * 2.7 + floor(u * 12.));
          vec3 tc = vec3(.045, .04, .13) + vec3(.22, .19, .42) * smoothstep(.034, .042, ly);
          tc = mix(tc, vec3(1., .78, .42) * fl, win);
          col = mix(col, tc, body * rf);
          col += vec3(1., .66, .30) * exp(-pow((ly - .02) / .045, 2.)) * smoothstep(-.02, .0, u) * (1. - smoothstep(1.15, 1.3, u)) * .10 * rf;
        }
        float a = p.x - head;
        float ay = y - (top + .030);
        col += vec3(1., .86, .6) * step(0., a) * exp(-a * 4.5) * exp(-pow(ay / (.006 + .055 * a), 2.)) * .5 * rf;
        vec2 lq = p - vec2(head + .004, top + .030);
        col += vec3(1., .9, .7) * exp(-dot(lq, lq) * 3000.) * 1.5 * rf;
        // smoke streams back from the chimney and fades as it rises
        if (abs(y - (top + .13)) < .16) {
          vec2 ch = vec2(head - .04, top + .072);
          for (int i = 0; i < 5; i++) {
            float fi = float(i);
            vec2 c = ch + vec2(-(.05 + .095 * fi), .012 + .022 * fi + .006 * sin(uClock * 2. + fi * 2.));
            vec2 dq = (p - c) / vec2(1.5, 1.);
            float rad = .014 + .011 * fi;
            col = mix(col, vec3(.72, .66, .90), smoothstep(rad, rad * .35, length(dq)) * (.62 - .11 * fi) * rf * step(0., ts) * step(ts, .995));
          }
        }
        return col;
      }
      float lanterns(vec2 p){
        vec2 g = vec2(p.x * 6., p.y * 6. - uClock * .5); vec2 id = floor(g); float h = hash(id);
        if (h < .72) return 0.;
        vec2 c = id + vec2(.5 + .3 * sin(uClock * .5 + h * 40.), .5 + .2 * sin(uClock * .7 + h * 23.));
        float d = length((g - c) / 6.);
        return (exp(-d * d * 26000.) * 1.6 + exp(-d * d * 1800.) * .26) * (.75 + .25 * sin(uClock * 6. + h * 50.));
      }
      vec3 sceneTrain(){
        float y = vUv.y; vec2 p = vUv * vec2(uAspect, 1.);
        vec3 col;
        if (y > HZ) col = trainBits(skyFull(p, y), p, y, 1.);
        else {
          float rx = .003 * sin(y * 300. + uClock * 1.8);
          col = trainBits(waterT(p, y), vec2(p.x + rx, p.y), HZ + (HZ - y) * .92, .5);
        }
        col += vec3(1., .68, .30) * lanterns(p) * smoothstep(HZ + .03, HZ + .12, y) * (1. - smoothstep(.72, .98, y));
        col += vec3(1., .96, .9) * shootingStar(p, .2) * smoothstep(.5, .7, y);
        float gr = .042 + .02 * vnoise(vec2(p.x * 14. + sin(uClock * .8 + p.x * 3.) * .15, 1.));
        col = mix(col, vec3(.01, .012, .045), smoothstep(.004, -.004, y - gr));
        float fm = figureMask(p, vec2(.80 * uAspect, gr - .02), .21, 1.);
        return mix(col, vec3(.008, .01, .04), fm);
      }

      // 4 ─ crimson sky: a blood-red sky with black streaks, ruined skyline and pylons, letterbox bars, a lone figure
      vec3 sceneCrimson(){
        float y = vUv.y; vec2 p = vUv * vec2(uAspect, 1.);
        vec3 sky = mix(vec3(1., .30, .10), vec3(.55, .02, .05), smoothstep(.1, .55, y));
        sky = mix(sky, vec3(.20, .0, .03), smoothstep(.5, 1., y));
        float st = vnoise(vec2(p.x * .9 + uClock * .005, y * 26.));
        sky = mix(sky, vec3(.05, .0, .02), smoothstep(.62, .72, st) * smoothstep(.12, .5, y) * .6);
        sky += vec3(1., .75, .5) * exp(-length((p - vec2(.7 * uAspect, .3)) * vec2(.6, 1.)) * 3.2) * .22;
        sky *= .93 + .07 * sin(uClock * .8);
        sky = mix(sky, vec3(.04, .0, .03), flock(p, .50, .020, .2, .011) * .9);
        vec2 eg = vec2(p.x * 70., (p.y - uClock * .03) * 70.);
        sky += vec3(1., .6, .3) * step(.9965, hash(floor(eg))) * smoothstep(.28, .0, length(fract(eg) - .5)) * smoothstep(.1, .35, y) * 1.8;
        vec3 col = sky;
        float sk = .10 + .09 * step(.55, hash(vec2(floor(p.x * 26.), 1.))) + .05 * hash(vec2(floor(p.x * 26.), 6.)) + .03 * sin(p.x * 3.);
        col = mix(col, vec3(.02, .0, .02), smoothstep(.003, -.003, y - sk));
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float tx = (.16 + .34 * fi) * uAspect, th = .30 + .04 * fi;
          float leg = abs(p.x - tx) - (.004 + (th - y) * .10);
          float body = smoothstep(.002, -.002, leg) * step(y, th) * (1. - smoothstep(.002, -.002, abs(p.x - tx) - (.0005 + (th - y) * .075)) * .0);
          float arms = smoothstep(.002, -.002, abs(y - (th - .05)) - .003) * step(abs(p.x - tx), .045);
          col = mix(col, vec3(.02, .0, .02), max(body * step(.5, fract(y * 55. + fi)), arms));
          col = mix(col, vec3(.02, .0, .02), smoothstep(.002, -.002, abs(p.x - tx) - .0035) * step(y, th));
          vec2 bq = p - vec2(tx, th + .006);
          col += vec3(1., .15, .1) * exp(-dot(bq, bq) * 40000.) * step(0., sin(uClock * 2.2 + fi * 2.1)) * 1.4;
        }
        col = mix(col, vec3(.02, .0, .02), exp(-pow((y - (.24 + .012 * sin(p.x * 2.))) / .0016, 2.)) * .8);
        float fm = figureMask(p, vec2(.12 * uAspect, sk - .004), .20, 1.);
        col = mix(col, vec3(.015, .0, .015), fm);
        float bars = smoothstep(.055, .05, y) + smoothstep(.945, .95, y);
        return mix(col, vec3(0.), clamp(bars, 0., 1.));
      }
      // 5 ─ ship's bow at sunset: a golden sea, a huge low sun, gulls, a couple at the rail
      vec3 sceneBow(){
        float y = vUv.y; vec2 p = vUv * vec2(uAspect, 1.);
        float hz = .44; vec2 sun = vec2(.64 * uAspect, hz + .035);
        vec3 col;
        if (y > hz) {
          float k = (y - hz) / (1. - hz);
          col = mix(vec3(1., .74, .36), vec3(.98, .46, .46), smoothstep(0., .25, k));
          col = mix(col, vec3(.52, .28, .58), smoothstep(.2, .7, k));
          col = mix(col, vec3(.16, .13, .40), smoothstep(.6, 1., k));
          float cl = vnoise(vec2(p.x * 1.6 - uClock * .08, y * 26.)) * .7 + vnoise(vec2(p.x * 4. - uClock * .14, y * 60.)) * .3;
          float cm = smoothstep(.5, .75, cl) * smoothstep(.0, .2, k) * (1. - smoothstep(.55, .9, k));
          col = mix(col, mix(vec3(.55, .2, .42), vec3(1., .62, .32), exp(-length(p - sun) * 1.6)), cm * .72);
          vec2 q = p - sun; float r = length(q);
          col += vec3(1., .72, .38) * exp(-r * 5.) * .5 + vec3(1., .9, .6) * exp(-r * 18.) * .5;
          col = mix(col, vec3(1., .96, .78), smoothstep(.058, .052, r));
          col += vec3(1., .95, .9) * stars(p, 160., 1.4) * smoothstep(.65, .9, y) * .6;
        } else {
          float d = hz - y;
          vec3 sea = mix(vec3(.96, .50, .34), vec3(.09, .09, .30), smoothstep(0., .34, d));
          sea *= .86 + .14 * sin(d * 150. - uClock * 1.4 + vnoise(vec2(p.x * 3., d * 12.)) * 4.);
          float gl = exp(-pow((p.x - sun.x + .02 * sin(d * 90. + uClock * 1.5)) / (.02 + d * .2), 2.)) * smoothstep(.35, .9, vnoise(vec2(p.x * 60., d * 140. - uClock * 1.6)));
          sea += vec3(1., .8, .45) * gl * 1.5 * exp(-d * 2.5);
          col = sea;
        }
        col = mix(col, vec3(.20, .12, .28), flock(p, .62, .022, .4, .013) * .8);
        col = mix(col, vec3(.20, .12, .28), flock(p, .72, -.016, .1, .009) * .7);
        float bob = .004 * sin(uClock * .7);
        float hull = smoothstep(.004, -.004, y - (.14 + bob));
        float rail = smoothstep(.003, -.003, abs(y - (.235 + bob)) - .005) + smoothstep(.003, -.003, abs(y - (.19 + bob)) - .003) * .8;
        float post = smoothstep(.004, -.004, abs(fract(p.x * 18.) - .5) * .056 - .0016) * step(.14 + bob, y) * step(y, .235 + bob);
        col = mix(col, vec3(.05, .025, .07), max(hull, min(1., rail + post)));
        float fm = max(figureMask(p, vec2(.40 * uAspect, .14 + bob), .27, 0.), figureMask(p, vec2(.40 * uAspect + .075, .14 + bob), .29, 1.));
        return mix(col, vec3(.04, .02, .06), fm);
      }

      // 6 ─ lake at dawn: pale mist, white birds, a rowboat, reeds
      vec3 skyL(float y){
        float k = clamp((y - .42) / .58, 0., 1.);
        vec3 c = mix(vec3(1., .86, .66), vec3(.62, .74, .80), smoothstep(0., .35, k));
        return mix(c, vec3(.30, .46, .68), smoothstep(.3, 1., k));
      }
      vec3 sceneLake(){
        float y = vUv.y; vec2 p = vUv * vec2(uAspect, 1.);
        float hz = .42; vec3 col;
        float mist = exp(-pow((y - hz - .01) / .06, 2.)) * (.6 + .4 * vnoise(vec2(p.x * 2. - uClock * .06, y * 28.)));
        if (y > hz) {
          col = skyL(y);
          float cl = vnoise(vec2(p.x * 2. - uClock * .05, y * 9.));
          col = mix(col, vec3(1., .93, .84), smoothstep(.55, .85, cl) * smoothstep(.45, .7, y) * .45);
          vec2 q = p - vec2(.3 * uAspect, hz + .06);
          col += vec3(1., .85, .6) * (exp(-length(q) * 5.) * .35 + exp(-length(q) * 24.) * .6);
        } else {
          float d = hz - y;
          float yy = hz + d * .9 + .004 * sin(y * 300. + uClock * 1.1 + p.x * 5.) * min(d * 9., 1.);
          col = skyL(yy) * vec3(.88, .94, .96) + vec3(0., .02, .03);
          col += vec3(1., .9, .7) * smoothstep(.9, 1., vnoise(vec2(p.x * 44. + uClock * .3, y * 140.))) * d * 1.5;
        }
        col += vec3(1., .95, .88) * mist * .5;
        // a rowboat with two figures, bobbing
        vec2 bc = vec2(.34 * uAspect, .31 + .003 * sin(uClock * .8));
        vec2 bq = (p - bc) / vec2(.12, .022);
        float boat = smoothstep(1.03, .97, length(bq)) * step(bq.y, .25);
        float fm = max(figureMask(p, bc + vec2(-.022, -.012), .105, 0.), figureMask(p, bc + vec2(.028, -.012), .115, 1.));
        col = mix(col, vec3(.10, .09, .14), max(fm, boat));
        col = mix(col, vec3(.10, .09, .14), exp(-pow((y - (bc.y - .03)) / .006, 2.)) * smoothstep(.14, .0, abs(p.x - bc.x)) * .35);
        // flocks of white birds
        float b = max(flock(p, .64, .030, .0, .016), max(flock(p, .74, -.022, .5, .012), flock(p, .56, .018, .7, .010)));
        col = mix(col, vec3(1., .99, .97), b);
        // reeds
        float side = smoothstep(.12, .42, abs(vUv.x - .5));
        float cell = floor(p.x * 60.); float h = .06 + .14 * hash(vec2(cell, 3.)) * side;
        float sway = sin(uClock * 1.3 + cell) * .012 * (y / max(h, .01));
        float blade = smoothstep(.003, .0, abs(fract(p.x * 60.) - .5 + sway * 60.) / 60. - .0009 * (1. - y / max(h, .01))) * step(y, h);
        col = mix(col, vec3(.10, .15, .12), blade * side * step(.35, hash(vec2(cell, 9.))));
        return col;
      }

      // 7 ─ moors at dawn: layered misty hills, a low sun with rays, a lone tree, a figure on the ridge
      float hillH(float x, float k){
        return k < .5 ? .36 + .05 * sin(x * 2.1 + 1.) + .02 * sin(x * 5. + .5) : (k < 1.5 ? .25 + .06 * sin(x * 1.6 + 3.) + .02 * sin(x * 4.3) : .13 + .05 * sin(x * 1.1 + 5.) + .015 * sin(x * 3.7));
      }
      vec3 sceneMoor(){
        float y = vUv.y; vec2 p = vUv * vec2(uAspect, 1.);
        vec3 col = mix(vec3(.96, .68, .42), vec3(.26, .42, .66), smoothstep(.25, .85, y));
        vec2 sun = vec2(.26 * uAspect, .43); vec2 q = p - sun; float r = length(q);
        float ang = atan(q.y, q.x);
        float ray = smoothstep(.5, 1., vnoise(vec2(ang * 13., uClock * .08))) * exp(-r * 2.4);
        col += vec3(1., .82, .5) * (exp(-r * 6.) * .26 + exp(-r * 22.) * .4 + ray * .2);
        col = mix(col, vec3(1., .97, .82), smoothstep(.04, .035, r));
        float cl = vnoise(vec2(p.x * 2. - uClock * .06, y * 10.));
        col = mix(col, vec3(.95, .72, .6), smoothstep(.55, .8, cl) * smoothstep(.45, .75, y) * .3);
        float h0 = hillH(p.x, 0.), h1 = hillH(p.x, 1.), h2 = hillH(p.x, 2.);
        float fog = vnoise(vec2(p.x * 2.5 - uClock * .10, y * 18.)) * .5 + .5;
        col = mix(col, mix(vec3(.38, .45, .62), vec3(.9, .65, .5), exp(-r * 2.) * .6), smoothstep(.004, -.004, y - h0));
        col = mix(col, vec3(.9, .72, .62), exp(-pow((y - h0 + .02) / .05, 2.)) * fog * .4);
        col = mix(col, mix(vec3(.20, .28, .40), vec3(.6, .45, .38), exp(-r * 2.) * .5), smoothstep(.004, -.004, y - h1));
        col = mix(col, vec3(.75, .62, .58), exp(-pow((y - h1 + .02) / .05, 2.)) * fog * .35);
        col = mix(col, vec3(.07, .14, .13), smoothstep(.004, -.004, y - h2));
        // a lone tree and a traveller on the near ridge
        float tx = .80 * uAspect, tb = hillH(tx, 2.);
        float tr = sdSeg(p, vec2(tx, tb - .01), vec2(tx + .004, tb + .13)) - .006;
        vec2 cc = p - vec2(tx + .004, tb + .17); cc.x *= .8;
        float can = length(cc) - .06 + .018 * vnoise(p * 40.) + .012 * sin(uClock * .9 + p.x * 20.);
        col = mix(col, vec3(.04, .08, .07), smoothstep(.004, -.004, min(tr, can)));
        float fx = .56 * uAspect;
        col = mix(col, vec3(.03, .05, .06), figureMask(p, vec2(fx, hillH(fx, 2.) - .004), .20, 0.));
        float gr = .04 + .035 * vnoise(vec2(p.x * 20. + sin(uClock * .9 + p.x * 4.) * .2, 4.));
        col = mix(col, vec3(.04, .09, .08), smoothstep(.004, -.004, y - gr));
        return col;
      }

      // 8 ─ twilight boulevard: a violet-to-orange dusk, palms, a lit skyline, a street lamp and two dancers
      vec3 sceneBlvd(){
        float y = vUv.y; vec2 p = vUv * vec2(uAspect, 1.);
        vec3 col = mix(vec3(1., .56, .30), vec3(.82, .26, .55), smoothstep(.22, .42, y));
        col = mix(col, vec3(.30, .15, .52), smoothstep(.38, .62, y));
        col = mix(col, vec3(.07, .05, .26), smoothstep(.58, 1., y));
        float cl = vnoise(vec2(p.x * 2. - uClock * .07, y * 22.));
        col = mix(col, vec3(1., .55, .5), smoothstep(.6, .85, cl) * smoothstep(.2, .4, y) * (1. - smoothstep(.45, .6, y)) * .45);
        col += vec3(1., .96, .9) * (stars(p, 150., 1.6) + .8 * stars(p + 5., 80., 1.1)) * smoothstep(.5, .85, y);
        float pl = fract(uClock * .03 + .2); vec2 pq = p - vec2(pl * (uAspect + .2) - .1, .84 + .03 * pl);
        col += vec3(1., .3, .3) * exp(-dot(pq, pq) * 90000.) * step(.5, sin(uClock * 3.)) * 1.4;
        // skyline
        float id = floor(p.x * 16.), bh = .03 + .09 * hash(vec2(id, 1.));
        float isB = step(y, .13 + bh) * step(.06, y);
        vec2 wg = floor(p * vec2(120., 70.)); float wl = step(.80, hash(wg + floor(uClock * .25 + hash(wg) * 4.)));
        vec3 bc = mix(vec3(.10, .05, .20), vec3(1., .78, .4), wl * step(.35, fract(p.x * 120.)) * step(.35, fract(p.y * 70.)));
        col = mix(col, bc, isB);
        // palms
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          float bx = (.12 + .78 * fi) * uAspect, hgt = .44 - .06 * fi;
          vec2 top = vec2(bx + .035 * (1. - 2. * fi) + .004 * sin(uClock * .7 + fi), hgt);
          float d = sdSeg(p, vec2(bx, .04), top) - .006;
          for (int j = 0; j < 7; j++) {
            float a = -.35 + float(j) * .62 + .05 * sin(uClock * .9 + float(j) + fi);
            vec2 e = top + vec2(cos(a) * .11, sin(a) * .05 - .045);
            d = min(d, sdSeg(p, top, e) - .004 * (1. - .5 * step(float(j), 2.)));
          }
          col = mix(col, vec3(.035, .02, .09), smoothstep(.003, -.003, d));
        }
        // street lamp and a pair dancing in its light
        float lx = .60 * uAspect;
        vec2 lp = vec2(lx + .05, .34);
        float pole = min(sdSeg(p, vec2(lx, .04), vec2(lx, .33)), sdSeg(p, vec2(lx, .33), lp)) - .003;
        vec2 lq = p - lp;
        col += vec3(1., .78, .42) * (exp(-dot(lq, lq) * 1200.) * 1.1 + exp(-dot(lq, lq) * 60.) * .25 + exp(-pow((p.x - lp.x) / (.01 + (lp.y - y) * .3), 2.)) * step(y, lp.y) * .08);
        col = mix(col, vec3(.04, .03, .09), smoothstep(.003, -.003, pole));
        float ground = smoothstep(.004, -.004, y - .06);
        col = mix(col, mix(vec3(.05, .03, .10), vec3(.55, .38, .2), exp(-pow((p.x - lp.x) * 4., 2.)) * .5), ground);
        float fm = max(figureMask(p, vec2(.65 * uAspect, .05), .23, 0.), figureMask(p, vec2(.65 * uAspect + .06 + .01 * sin(uClock * 1.1), .05), .25, 1.));
        return mix(col, vec3(.03, .02, .08), fm);
      }

      // 9 ─ foggy airfield: black and white, searchlights, a waiting plane, two figures in coats
      vec3 sceneNoir(){
        float y = vUv.y; vec2 p = vUv * vec2(uAspect, 1.);
        float g = mix(.50, .05, smoothstep(.16, .9, y));
        float f = vnoise(vec2(p.x * 1.5 - uClock * .14, y * 6.)) * .6 + vnoise(vec2(p.x * 4. - uClock * .24, y * 14.)) * .4;
        g += f * .24 * exp(-y * 2.2);
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          vec2 o = vec2((.10 + .78 * fi) * uAspect, .15);
          float a = 1.57 + .55 * sin(uClock * .30 + fi * 2.4) * (1. - 2. * fi) * .8;
          vec2 dir = vec2(cos(a), sin(a)), q = p - o;
          float al = dot(q, dir), ac = dot(q, vec2(-dir.y, dir.x));
          g += step(0., al) * exp(-pow(ac / (.014 + .07 * al), 2.)) * exp(-al * .55) * .55;
        }
        g += .05 * sin(uClock * .5) * .0;
        vec3 col = vec3(g) * vec3(1., .98, .94);
        col = mix(col, vec3(.02), smoothstep(.003, -.003, y - .15));
        float rl = step(.9, fract(p.x * 12.)) * exp(-pow((y - .115) / .004, 2.));
        col += vec3(1., .92, .75) * rl * (.7 + .3 * sin(uClock * 2. + p.x * 10.));
        col += vec3(.7) * exp(-pow((y - .15) / .04, 2.)) * f * .25;
        // the aeroplane
        vec2 pc = vec2(.76 * uAspect, .205);
        vec2 b = (p - pc) / vec2(.17, .022);
        float body = smoothstep(1.02, .98, length(b));
        float wing = smoothstep(1.02, .98, length((p - pc - vec2(.02, -.004)) / vec2(.10, .008)));
        float fx = (p.x - pc.x - .13) / .05, fy = (p.y - pc.y) / .06;
        float fin = smoothstep(.04, -.04, max(max(-fx, fx - 1.), max(-fy + .2 * 0., fy - (1. - .55 * clamp(fx, 0., 1.)))));
        float prop = smoothstep(.02, .0, abs(p.x - pc.x + .165)) * smoothstep(.05, .0, abs(p.y - pc.y)) * (.4 + .3 * sin(uClock * 40.));
        col = mix(col, vec3(.02), max(max(body, wing), fin));
        col += vec3(.5) * prop * .5;
        // two figures: a man in a hat and coat, a woman beside him
        vec2 fa = vec2(.30 * uAspect, .15);
        float fm = max(figureMask(p, fa, .25, 1.), figureMask(p, fa + vec2(.065, 0.), .23, 0.));
        vec2 hq = (p - (fa + vec2(-.003, .25 * .96))) / vec2(.034, .007);
        float hat = smoothstep(1.02, .98, length(hq)) + smoothstep(.004, -.004, max(abs(p.x - fa.x + .003) - .018, abs(p.y - (fa.y + .25 * .99)) - .012));
        col = mix(col, vec3(.015), max(fm, min(1., hat)));
        return col;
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
        if (uSA.x > .001) {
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
          sky += vec3(1., .85, .7) * exp(-max(mr - R, 0.) * 9.) * .22 * (1. + .22 * sin(uClock * .7)) * uGlow * (1. - disc);
          sky = mix(sky, vec3(.16, .06, .26), flock(vUv * vec2(uAspect, 1.), .72, .014, .0, .013) * .85);
          sky = mix(sky, vec3(1., .9, .75), smoothstep(.006, .0, abs(mr - R * 1.09)) * .5 * uGlow);
          col = mix(col, sky, uSA.x);
        }
        if (uSA.y > .001) col = mix(col, sceneComet(), uSA.y);
        if (uSA.z > .001) col = mix(col, sceneCrossing(), uSA.z);
        if (uSA.w > .001) col = mix(col, sceneTrain(), uSA.w);
        if (uSB > .001) col = mix(col, sceneCrimson(), uSB);
        if (uSC.x > .001) col = mix(col, sceneBow(), uSC.x);
        if (uSC.y > .001) col = mix(col, sceneLake(), uSC.y);
        if (uSC.z > .001) col = mix(col, sceneMoor(), uSC.z);
        if (uSC.w > .001) col = mix(col, sceneBlvd(), uSC.w);
        if (uSD > .001) col = mix(col, sceneNoir(), uSD);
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
          for (int ci = 0; ci < 3; ci++) {
            float fc = float(ci);
            float lane = .30 + .14 * fc + .01 * sin(uClock * .5 + fc);
            float hx = (fract(uClock * (.045 + .02 * fc) + fc * .37) * 1.4 - .2) * uAspect * (ci == 1 ? -1. : 1.) + (ci == 1 ? uAspect : 0.);
            float al = (hx - vUv.x * uAspect) * (ci == 1 ? -1. : 1.);
            float strk = step(0., al) * exp(-al * 18.) * exp(-pow((y - lane) / .0016, 2.));
            n += mix(vec3(.2, .9, 1.), vec3(1., .2, .8), fc * .5) * (strk * 2. + exp(-(al * al + (y - lane) * (y - lane)) * 60000.) * 3.);
          }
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
        gl_FragColor = vec4(max(col, 0.), 1.);
      }`,
  });
  // The sky is smooth, so it is painted into a smaller buffer (about a quarter of the pixels) and stretched up;
  // film grain is added afterwards at full resolution. This is what keeps the busy scenes fluid on weaker GPUs.
  const skyScene = new THREE.Scene();
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  skyMesh.frustumCulled = false; skyScene.add(skyMesh);
  const skyCam = new THREE.Camera();
  const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const copy = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { uTex: { value: rt.texture }, uGrain: { value: 1 / 140 }, uClock: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: `
      precision highp float; varying vec2 vUv; uniform sampler2D uTex; uniform float uGrain, uClock;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec3 c = texture2D(uTex, vUv).rgb; c += (hash(gl_FragCoord.xy + fract(uClock)) - .5) * uGrain; gl_FragColor = vec4(max(c, 0.), 1.); }`,
  });
  const object = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copy);
  object.frustumCulled = false; object.renderOrder = -10;
  const size = new THREE.Vector2();
  function render(renderer) {
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt); renderer.render(skyScene, skyCam); renderer.setRenderTarget(prev);
  }
  function resize(renderer, scale) {
    renderer.getDrawingBufferSize(size);
    rt.setSize(Math.max(2, Math.round(size.x * scale)), Math.max(2, Math.round(size.y * scale)));
  }
  return { object, material, copy, render, resize };
}
