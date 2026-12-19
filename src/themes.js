import * as THREE from 'three';

/**
 * Looks for the rose. Each theme sets the petal gradient (dark → light), the stage colours behind the flower,
 * the colour grade over the 20 s (cool → warm), the ember colours and the UI accent. Switching fades smoothly.
 */
const c = (r, g, b) => new THREE.Vector3(r, g, b);
export const THEMES = [
  {
    id: 'rose', name: 'Midnight Rose', accent: '#ff91b5',
    petal: [c(.30, .010, .085), c(.80, .085, .28), c(1., .44, .58), c(1., .84, .89)],
    core: c(1., .66, .46), rim: c(1., .62, .74),
    gradeCool: c(.72, .84, 1.12), gradeWarm: c(1, 1, 1),
    bgBase: c(.020, .014, .032), bgCool: c(.10, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .62, .76), emberB: c(1., .78, .5), aurora: 0, bloom: 1,
  },
  {
    id: 'golden', name: 'Golden Hour', accent: '#ffc277',
    petal: [c(.30, .02, .03), c(.80, .17, .05), c(1., .60, .20), c(1., .90, .60)],
    core: c(1., .86, .50), rim: c(1., .78, .45),
    gradeCool: c(.98, .86, .80), gradeWarm: c(1.04, .98, .9),
    bgBase: c(.030, .016, .010), bgCool: c(.20, .08, .04), bgWarm: c(.46, .15, .05), bgGold: c(1., .62, .20),
    emberA: c(1., .72, .35), emberB: c(1., .88, .6), aurora: 0, bloom: 1.1,
  },
  {
    id: 'moon', name: 'Moonlit', accent: '#a9c4ff',
    petal: [c(.07, .10, .28), c(.30, .40, .84), c(.68, .78, 1.), c(.94, .97, 1.)],
    core: c(.86, .92, 1.), rim: c(.7, .82, 1.),
    gradeCool: c(.82, .92, 1.15), gradeWarm: c(.92, .98, 1.06),
    bgBase: c(.010, .016, .036), bgCool: c(.04, .07, .22), bgWarm: c(.07, .14, .36), bgGold: c(.55, .72, 1.),
    emberA: c(.7, .84, 1.), emberB: c(.92, .96, 1.), aurora: 0, bloom: 1.15,
  },
  {
    id: 'aurora', name: 'Aurora', accent: '#7ff0d2',
    petal: [c(.17, .03, .26), c(.52, .15, .72), c(.93, .46, .86), c(.86, 1., .96)],
    core: c(.62, 1., .86), rim: c(.55, 1., .85),
    gradeCool: c(.8, .98, 1.1), gradeWarm: c(.96, 1.02, 1.04),
    bgBase: c(.008, .018, .030), bgCool: c(.03, .16, .20), bgWarm: c(.18, .08, .36), bgGold: c(.3, .95, .75),
    emberA: c(.5, 1., .85), emberB: c(.85, .6, 1.), aurora: 1, bloom: 1.15,
  },
];

export class ThemeController {
  constructor({ flowerUniforms, backdropUniforms, dustUniforms, bloom, bloomBase }) {
    this.f = flowerUniforms; this.b = backdropUniforms; this.d = dustUniforms; this.bloom = bloom; this.bloomBase = bloomBase;
    this.index = 0; this.k = 1;
    this.petal = Array.from({ length: 4 }, () => new THREE.Vector3());
    this.vecs = { core: new THREE.Vector3(), rim: new THREE.Vector3(), gradeCool: new THREE.Vector3(), gradeWarm: new THREE.Vector3(),
      bgBase: new THREE.Vector3(), bgCool: new THREE.Vector3(), bgWarm: new THREE.Vector3(), bgGold: new THREE.Vector3(),
      emberA: new THREE.Vector3(), emberB: new THREE.Vector3() };
    this.aurora = 0; this.bloomMul = 1;
    this.apply(THEMES[0], 1);
  }
  get theme() { return THEMES[this.index]; }
  set(i, instant = false) {
    this.index = ((i % THEMES.length) + THEMES.length) % THEMES.length;
    this.target = THEMES[this.index];
    if (instant) this.apply(this.target, 1);
    document.documentElement.style.setProperty('--accent', this.target.accent);
  }
  next() { this.set(this.index + 1); return this.theme; }
  /** ease the live values toward the target theme */
  update(dt) {
    const t = this.target; if (!t) return;
    this.apply(t, 1 - Math.exp(-dt * 4.5));
  }
  apply(t, a) {
    for (let i = 0; i < 4; i++) this.petal[i].lerp(t.petal[i], a);
    for (const k in this.vecs) this.vecs[k].lerp(t[k], a);
    this.aurora += (t.aurora - this.aurora) * a;
    this.bloomMul += (t.bloom - this.bloomMul) * a;
    const f = this.f, b = this.b, d = this.d;
    f.uP.value.forEach((v, i) => v.copy(this.petal[i]));
    f.uCore.value.copy(this.vecs.core); f.uRim.value.copy(this.vecs.rim);
    f.uGradeCool.value.copy(this.vecs.gradeCool); f.uGradeWarm.value.copy(this.vecs.gradeWarm);
    b.uBase.value.copy(this.vecs.bgBase); b.uCool.value.copy(this.vecs.bgCool); b.uWarmC.value.copy(this.vecs.bgWarm); b.uGold.value.copy(this.vecs.bgGold);
    b.uAurora.value = this.aurora;
    d.uEmberA.value.copy(this.vecs.emberA); d.uEmberB.value.copy(this.vecs.emberB);
    this.bloom.strength = this.bloomBase * this.bloomMul;
  }
}
