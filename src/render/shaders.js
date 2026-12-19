/**
 * GLSL for the flower. Three pieces share one pose function so that visible text and the invisible depth
 * shell always agree on where the petal is, at every moment of the bloom:
 *   • pose blending   – closed bud ⇄ open bloom, with points travelling on arcs around the petal's hinge
 *   • text pass       – instanced bent strips (3 surface samples → quadratic) sampling the SDF/coverage atlas
 *   • shell pass      – colour-less depth-only geometry (occlusion without any visible solid petal)
 */
export const MAX_SURFACES = 48;

const POSE = /* glsl */ `
uniform float uTime, uClock, uMotion;
uniform vec3 uHinge[${MAX_SURFACES}];
uniform vec4 uSurf[${MAX_SURFACES}];   // x bloom start, y bloom duration, z shell activation time

float smoother(float x){ x = clamp(x, 0., 1.); return x*x*x*(x*(x*6.-15.)+10.); }

// Closed → open: direction and length are interpolated separately around the hinge, so petals swing on
// arcs instead of shrinking along a straight chord.
vec3 arcBlend(vec3 pc, vec3 po, float b, vec3 H){
  vec3 vc = pc - H, vo = po - H;
  float lc = length(vc), lo = length(vo);
  if (lc < 1e-4 || lo < 1e-4) return mix(pc, po, b);
  vec3 d = mix(vc/lc, vo/lo, b);
  float ld = length(d);
  d = ld > 1e-4 ? d/ld : vo/lo;
  return H + d * mix(lc, lo, b);
}
// a breath of wind once the rose has opened: stem and head lean and settle (identical in text and shell so occlusion holds)
vec3 sway(vec3 p){
  float amt = smoothstep(17., 20., uTime) * uMotion;
  float h = smoothstep(-1.7, .5, p.y);
  float a = h * h * amt;
  return p + a * vec3(sin(uClock * .7 + p.y * 1.3) * .022 + sin(uClock * 1.9 + p.x * 3.) * .004,
                      sin(uClock * .9 + p.x * 2.) * .003,
                      cos(uClock * .55 + p.y * 1.1) * .014);
}
float bloomOf(int sid){ vec4 s = uSurf[sid]; return smoother((uTime - s.x)/s.y); }
`;

export const textVertex = /* glsl */ `
precision highp float;
precision highp int;
${POSE}
uniform vec3 uCamRight, uCamUp;
uniform float uHover;
uniform float uEps;
uniform float uFade;
uniform vec3 uLightDir;
uniform vec4 uSweep;      // xyz light position, w strength
uniform float uSweepR;
uniform vec3 uSweepCol;
uniform vec4 uRip[3];     // xyz origin, w start time (uClock)
uniform float uRipScale;
attribute vec4 oB, oT, oQ, oN, cB, cT, cQ, cN, rect, meta, fl, tim;
varying vec2 vUv;
varying vec4 vCol;
varying float vHov;

uniform vec3 uP[4];
uniform vec3 uCore, uRim, uGradeCool, uGradeWarm;
uniform float uToon;
uniform vec3 uLeafTint;
vec3 petalPal(float t){
  vec3 a = uP[0], b = uP[1], c = uP[2], d = uP[3];
  return t < .38 ? mix(a,b,t/.38) : t < .72 ? mix(b,c,(t-.38)/.34) : mix(c,d,(t-.72)/.28);
}
vec3 leafPal(float t){
  vec3 a = vec3(.010,.17,.095), b = vec3(.06,.52,.30), c = vec3(.40,.90,.58), d = vec3(.82,1.,.88);
  return t < .38 ? mix(a,b,t/.38) : t < .72 ? mix(b,c,(t-.38)/.34) : mix(c,d,(t-.72)/.28);
}

void main(){
  int sid = int(oB.w + .5);
  float b = bloomOf(sid);
  vec3 H = uHinge[sid];
  vec3 oA = oB.xyz - oT.xyz + oQ.xyz, oC = oB.xyz + oT.xyz + oQ.xyz;
  vec3 cA = cB.xyz - cT.xyz + cQ.xyz, cC = cB.xyz + cT.xyz + cQ.xyz;
  vec3 Bp = arcBlend(cB.xyz, oB.xyz, b, H);
  vec3 Ap = arcBlend(cA, oA, b, H);
  vec3 Cp = arcBlend(cC, oC, b, H);
  vec3 Nf = normalize(mix(cN.xyz, oN.xyz, b));
  vec3 Tp = (Cp - Ap) * .5, Qp = (Ap + Cp) * .5 - Bp;

  float x = position.x;                          // -1 … 1 along the phrase
  vec3 tang = Tp + 2. * Qp * x;
  vec3 P = Bp + Tp * x + Qp * x * x;
  vec3 up = normalize(cross(Nf, tang));
  float cellH = oT.w, yOff = oQ.w;
  float yy = position.y * cellH + yOff;
  vec3 surfV = P + up * yy + Nf * uEps;

  // ── opening drift → gather ─────────────────────────────────────────────
  float g = clamp((uTime - tim.x) / tim.y, 0., 1.);
  float ge = g*g*(3. - 2.*g);
  float seed = tim.w;
  bool hero = tim.z > .5;
  vec3 r0 = fl.xyz - Bp;
  float k = 1. - ge;
  float ang = (hero ? 2.4 : (seed*2. - 1.) * 4.2) * (1. - k);   // 0 at the start → spirals in
  float ca = cos(ang), sa = sin(ang);
  vec3 rr = vec3(ca*r0.x + sa*r0.z, r0.y, -sa*r0.x + ca*r0.z) * k;
  rr += vec3(sin(uTime*.57 + seed*25.), cos(uTime*.41 + seed*19.), sin(uTime*.33 + seed*13.)) * (hero ? .03 : .09) * k;
  vec3 centre = Bp + rr;
  float hw = length(oT.xyz);
  float sc = mix(fl.w, 1., ge);
  vec3 flV = centre + (uCamRight * (x * hw) + uCamUp * yy) * sc;
  float m = smoothstep(.5, 1., g);
  vec3 V = sway(mix(flV, surfV, m));

  // hover ripples: a ring of lift travels out from where the cursor touched the rose
  float ring = 0.;
  for (int ri = 0; ri < 3; ri++) {
    float age = uClock - uRip[ri].w;
    if (age > 0. && age < 1.8) {
      float rd = distance(P, uRip[ri].xyz);
      float w = .26 * uRipScale;
      float front = 1.6 * uRipScale * age;
      float e = (rd - front) / w;
      ring = max(ring, exp(-e * e) * pow(1. - age / 1.8, 1.4) * smoothstep(0., .08, age));
    }
  }
  V += Nf * ring * .12 * uRipScale * m;

  // text petals: now and then a phrase lifts off the finished rose, tumbles down and fades, then grows back
  float fAlpha = 1.;
  if (fract(seed * 13.7) < .016 && meta.x < .5) {
    float on = smoothstep(19., 20.5, uTime) * uMotion;
    float per = 16. + 14. * fract(seed * 5.3);
    float ph = fract((uClock + seed * 100.) / per);
    float s = clamp(ph / .24, 0., 1.);
    vec3 off = vec3(sin(s * 5. + seed * 20.) * .32 * s, -2.1 * s * s - .12 * s, cos(s * 4. + seed * 9.) * .2 * s);
    float vis = ph < .24 ? 1. - smoothstep(.5, 1., s) : smoothstep(.36, .52, ph);
    V += off * on * step(ph, .24);
    fAlpha = mix(1., vis, on);
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(V, 1.);

  vUv = vec2(mix(rect.x, rect.z, (x + 1.) * .5), mix(rect.w, rect.y, position.y + .5));

  // ── colour: crimson shadows → rose → blush highlights, lit from the viewer's upper left ─────────
  vec3 Nv = normalize(mat3(viewMatrix) * Nf);
  float kind = meta.x, u = meta.y, edge = meta.z, expo = meta.w;
  float lam = max(dot(Nv, uLightDir), 0.);
  float tone;
  vec3 col;
  float alpha = 1.;
  if (kind < .5) {
    tone = .31 + .36 * pow(u, 1.15) + .26 * pow(edge, 2.2);
    tone *= mix(.6, 1., expo);
    tone += (lam - .42) * .30;
    tone = mix(tone, floor(tone * 3. + .5) / 3., uToon);          // cel-shading: hard bands of tone
    col = petalPal(clamp(tone, 0., 1.));
    // hot heart: the centre of the bloom burns toward amber-pink
    float core = pow(1. - u, 3.2);
    col = mix(col, uCore, core * .5);
    // rim light: lips of the petals and grazing angles catch a pale glow
    float graze = 1. - abs(dot(Nv, normalize(-(viewMatrix * vec4(P, 1.)).xyz)));
    col += uRim * (pow(edge, 3.) * .34 + pow(graze, 3.) * .16);
  } else {
    tone = .20 + .36 * u + .18 * edge;
    if (kind > 2.5) tone = .28 + .30 * pow(max(dot(Nv, uLightDir), 0.), .8) + .12 * expo;
    tone *= mix(.5, 1., expo);
    tone += (lam - .42) * .26;
    tone = mix(tone, floor(tone * 3. + .5) / 3., uToon);
    col = leafPal(clamp(tone, 0., 1.)) * (1. - .22 * uToon) * uLeafTint;
    alpha = min(1., alpha * (1. + .55 * uToon));   // stems and leaves hold their own against bright painted skies
    if (kind > 2.5) alpha *= 1. - smoothstep(.74, 1., u);   // the stem dissolves into the dark
  }
  // glancing view: letters get thin, dim them a little so they don't shimmer
  float facing = abs(dot(Nv, normalize(-(viewMatrix * vec4(P, 1.)).xyz)));
  alpha *= mix(.35, 1., smoothstep(.04, .35, facing));

  vec3 fc = hero ? vec3(1., .72, .81) : (kind < .5 ? vec3(1., .58, .74) : vec3(.63, 1., .79));
  float fa = hero ? 1. : (seed > .9 ? .07 + .4 * pow((seed - .9) / .1, 2.) : 0.);   // a sparse, faint drift
  // lantern sweep: a pool of warm light passes over the rose and the words flare as it goes by
  if (uSweep.w > .001) {
    vec3 dl = uSweep.xyz - P;
    float gl = uSweep.w * exp(-dot(dl, dl) / (uSweepR * uSweepR));
    float lf = .35 + .65 * max(dot(Nf, normalize(dl)), 0.);
    col = col * (1. + gl * lf * 1.8) + uSweepCol * gl * lf * .5;
    alpha = min(1., alpha * (1. + gl * lf * .9));
  }
  col = col * (1. + ring * 1.9) + uRim * ring * .5;
  float cm = smoothstep(.2, .95, g);
  // light sweeping over silk: a slow wave makes a scattering of words flare up (HDR → picked up by the bloom)
  float wave = sin(dot(P, vec3(.9, .55, .35)) * 3.1 - uClock * .85 + seed * 6.283);
  float glint = pow(max(wave, 0.), 14.) * step(.55, fract(seed * 7.13)) * smoothstep(.8, 1., g);
  col *= 1. + glint * 1.35 + .07 * sin(uClock * .6 + seed * 31.);
  // colour grade over the 20 s: cool and moonlit while words drift, warm as the rose opens
  float warm = smoothstep(2., 9., uTime);
  col *= mix(uGradeCool, uGradeWarm, warm);
  col += vec3(.10, .045, 0.) * smoothstep(8., 14., uTime) * (1. - edge) * (kind < .5 ? 1. : 0.);
  vCol = mix(vec4(fc * (hero ? 1. + 1.4 * (1. - smoothstep(0., 3., uTime)) : 1.), fa), vec4(col, alpha), cm);
  vCol.a *= uFade * fAlpha;
  vHov = (float(gl_InstanceID) == uHover) ? 1. : 0.;
}
`;

export const textFragment = /* glsl */ `
precision highp float;
uniform sampler2D uAtlas;
uniform vec2 uAtlasSize;
uniform float uOutline, uToon, uNeon, uWeight, uSoft;
uniform vec3 uOutlineCol, uDistCol, uHaloCol;
uniform float uHalo;
varying vec2 vUv;
varying vec4 vCol;
varying float vHov;
void main(){
  // texels covered by one screen pixel → decides between SDF (magnified) and mip-filtered coverage (minified)
  vec2 px = vUv * uAtlasSize;
  float rho = max(length(dFdx(px)), length(dFdy(px)));
  vec2 s = texture2D(uAtlas, vUv).rg;
  float sd = s.r;
  float w = max(fwidth(sd) * .72, .0035) + uSoft;
  float thr = .5 - .075 * vHov - uWeight;
  float aSdf = smoothstep(thr - w, thr + w, sd);
  float t = smoothstep(.85, 2.1, rho);
  float tc = smoothstep(2.4, 5.5, rho);   // colour/outline fade only when the letters are truly tiny
  float a = mix(aSdf, s.g, t);
  // thin strokes lose a bit of weight when minified: give them a gentle boost so the rose stays luminous
  a = min(1., a * (1. + (1.0 + 1.6 * uToon + 4. * uWeight) * t));
  vec3 c = vCol.rgb + vHov * vec3(.55, .42, .45);
  if (uOutline > 0.) {
    // ink line around every letter (anime): grows the glyph outward by uOutline and fills the rim with ink
    float oa = smoothstep(thr - uOutline - w, thr - uOutline + w, sd);
    float ink = (1. - tc) * oa;
    c = mix(mix(uOutlineCol, c, aSdf), mix(c, uDistCol, .22), tc);
    a = max(a, ink);
  }
  if (uNeon > 0.) {
    // glass tube: a white-hot core down the stroke and a soft coloured halo around it (the bloom pass does the rest)
    float core = smoothstep(.54, .70, sd) * (1. - t);
    float halo = smoothstep(thr - .32, thr, sd) * (1. - t) * .6;
    c = mix(c * 1.3, vec3(1.), core * .7);
    a = max(a, halo * uNeon);
  }
  // legibility halo: a soft contrasting shadow around each letter, so words stay readable on any sky or petal behind them (only when magnified enough to read)
  {
    float hz = smoothstep(thr - .42, thr - .02, sd) * (1. - aSdf) * (1. - tc) * uHalo;
    c = mix(c, uHaloCol, hz / max(a + hz, .001));
    a = max(a, hz * .92);
  }
  a *= vCol.a;
  if (a < .004) discard;
  gl_FragColor = vec4(c, min(1., a + vHov * .4 * a));
}
`;

export const shellVertex = /* glsl */ `
precision highp float;
precision highp int;
${POSE}
attribute vec3 posC;
attribute float sid;
varying float vAct;
varying vec3 vPos;
void main(){
  int s = int(sid + .5);
  vec3 p = arcBlend(posC, position, bloomOf(s), uHinge[s]);
  vAct = uSurf[s].z;
  p = sway(p);
  vPos = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;

export const shellFragment = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uDebug;
varying float vAct;
varying vec3 vPos;
void main(){
  if (uTime < vAct) discard;
  if (uDebug > .5) {
    vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
    float l = abs(dot(n, normalize(vec3(-.4, .7, .6))));
    gl_FragColor = vec4(vec3(.85, .25, .4) * (.25 + .75 * l), 1.);
  } else gl_FragColor = vec4(0.);
}
`;

// a soft solid body behind the words, so the rose does not look hollow (same geometry as the depth shell)
export const fillVertex = /* glsl */ `
precision highp float;
precision highp int;
${POSE}
attribute vec3 posC;
attribute float sid;
uniform float uPetals;
varying float vAct, vLeaf;
varying vec3 vPos;
void main(){
  int s = int(sid + .5);
  vec3 p = arcBlend(posC, position, bloomOf(s), uHinge[s]);
  vAct = uSurf[s].z;
  vLeaf = step(uPetals - .5, sid);
  p = sway(p);
  vPos = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`;

export const fillFragment = /* glsl */ `
precision highp float;
uniform float uTime, uFade, uToon;
uniform vec3 uP[4];
uniform vec3 uLeafTint, uLightDir, uFill;
varying float vAct, vLeaf;
varying vec3 vPos;
void main(){
  if (uTime < vAct) discard;
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  float l = abs(dot(n, uLightDir));
  float tone = .16 + .56 * l;
  tone = mix(tone, floor(tone * 3. + .5) / 3., uToon * .6);
  vec3 col;
  if (vLeaf < .5) col = mix(uP[0], uP[1], clamp(tone * 1.25, 0., 1.));
  else col = mix(vec3(.02, .24, .13), vec3(.22, .66, .42), tone) * uLeafTint;
  col = mix(col * uFill.x, vec3(1.), uFill.y * (.85 + .3 * l - .15));
  float a = uFill.z * uFade * smoothstep(vAct, vAct + 1.6, uTime);
  if (vLeaf > .5) a *= .8 * smoothstep(-1.9, -.9, vPos.y);
  gl_FragColor = vec4(col, a);
}
`;
