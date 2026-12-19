import * as THREE from 'three';

/**
 * Looks for the rose. Each theme sets the petal gradient (dark → light), the stage colours behind the flower,
 * the colour grade over the 20 s (cool → warm), the ember colours and the UI accent. Switching fades smoothly.
 */
const c = (r, g, b) => new THREE.Vector3(r, g, b);
const ONE = new THREE.Vector3(1, 1, 1);
const DARK_HALO = new THREE.Vector3(.04, .005, .07);
export const THEMES = [
  {
    id: 'rose', desc: 'Wine & blush', sw: ['#2a0d1d', '#ff7aa0', '#ffb3c9'], name: 'Midnight Rose', accent: '#ff91b5',
    petal: [c(.30, .010, .085), c(.80, .085, .28), c(1., .44, .58), c(1., .84, .89)],
    core: c(1., .66, .46), rim: c(1., .62, .74),
    gradeCool: c(.72, .84, 1.12), gradeWarm: c(1, 1, 1),
    bgBase: c(.020, .014, .032), bgCool: c(.10, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .62, .76), emberB: c(1., .78, .5), aurora: 0, bloom: 1, anime: 0, toon: 0, outline: 0, sakura: 0,
  },
  {
    id: 'golden', desc: 'Warm amber glow', sw: ['#3a1a0a', '#ffa040', '#ffe0a0'], name: 'Golden Hour', accent: '#ffc277',
    petal: [c(.30, .02, .03), c(.80, .17, .05), c(1., .60, .20), c(1., .90, .60)],
    core: c(1., .86, .50), rim: c(1., .78, .45),
    gradeCool: c(.98, .86, .80), gradeWarm: c(1.04, .98, .9),
    bgBase: c(.030, .016, .010), bgCool: c(.20, .08, .04), bgWarm: c(.46, .15, .05), bgGold: c(1., .62, .20),
    emberA: c(1., .72, .35), emberB: c(1., .88, .6), aurora: 0, bloom: 1.1, anime: 0, toon: 0, outline: 0, sakura: 0,
  },
  {
    id: 'moon', desc: 'Silver-blue calm', sw: ['#0a1330', '#a9c4ff', '#e6efff'], name: 'Moonlit', accent: '#a9c4ff',
    petal: [c(.07, .10, .28), c(.30, .40, .84), c(.68, .78, 1.), c(.94, .97, 1.)],
    core: c(.86, .92, 1.), rim: c(.7, .82, 1.),
    gradeCool: c(.82, .92, 1.15), gradeWarm: c(.92, .98, 1.06),
    bgBase: c(.010, .016, .036), bgCool: c(.04, .07, .22), bgWarm: c(.07, .14, .36), bgGold: c(.55, .72, 1.),
    emberA: c(.7, .84, 1.), emberB: c(.92, .96, 1.), aurora: 0, bloom: 1.15, anime: 0, toon: 0, outline: 0, sakura: 0,
  },
  {
    id: 'aurora', desc: 'Northern lights', sw: ['#0a2430', '#c070e8', '#7ff0d2'], name: 'Aurora', accent: '#7ff0d2',
    petal: [c(.17, .03, .26), c(.52, .15, .72), c(.93, .46, .86), c(.86, 1., .96)],
    core: c(.62, 1., .86), rim: c(.55, 1., .85),
    gradeCool: c(.8, .98, 1.1), gradeWarm: c(.96, 1.02, 1.04),
    bgBase: c(.008, .018, .030), bgCool: c(.03, .16, .20), bgWarm: c(.18, .08, .36), bgGold: c(.3, .95, .75),
    emberA: c(.5, 1., .85), emberB: c(.85, .6, 1.), aurora: 1, bloom: 1.15, anime: 0, toon: 0, outline: 0, sakura: 0,
  },
  {
    id: 'anime', desc: 'Dusk, moon & sakura', sw: ['#7a4fb0', '#e0456b', '#ffe3b0'], name: '90s Anime', accent: '#ff8fb8',
    petal: [c(.26, .0, .11), c(.74, .03, .25), c(.95, .26, .42), c(1., .58, .68)],
    core: c(1., .50, .32), rim: c(1., .78, .84),
    gradeCool: c(1., .96, 1.), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .55, .72), emberB: c(1., .88, .92), aurora: 0, bloom: 0, anime: 1, toon: 1, outline: .22, sakura: 1,
    inkCol: c(.16, .015, .12), leafTint: c(.10, .55, .24),
  },
  {
    id: 'comet', desc: 'Comet night, two on a ridge', sw: ['#1a1450', '#e8507a', '#ffb27a'], name: 'Comet Night', accent: '#ffb27a',
    petal: [c(.95, .50, .38), c(1., .74, .52), c(1., .90, .68), c(1., .98, .88)],
    core: c(1., .70, .42), rim: c(1., .85, .8),
    gradeCool: c(1., .96, 1.), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .66, .4), emberB: c(.55, .75, 1.), aurora: 0, bloom: .8, anime: 1, scene: 1, toon: 1, outline: .2, sakura: 0,
    inkCol: c(.04, .02, .16), distCol: c(1., .90, .70), leafTint: c(.7, 1., .85),
  },
  {
    id: 'crossing', desc: 'Spring crossing, falling petals', sw: ['#8fc2f7', '#d42a66', '#ffc6dc'], name: 'Sakura Crossing', accent: '#d9366f', light: true,
    petal: [c(.45, .03, .22), c(.88, .10, .38), c(1., .42, .60), c(1., .80, .88)],
    core: c(1., .62, .46), rim: c(1., .9, .94),
    gradeCool: c(1., .98, 1.), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .55, .72), emberB: c(1., .88, .93), aurora: 0, bloom: 0, anime: 1, scene: 2, toon: 1, outline: .22, sakura: 1,
    inkCol: c(.16, .02, .14), leafTint: c(.30, .60, .40),
  },
  {
    id: 'train', desc: 'Moonlit lake, a lit steam train, rising lanterns', sw: ['#1a1450', '#ffd2a0', '#ff8a5c'], name: 'Spirit Train', accent: '#ffb069',
    petal: [c(.62, .16, .34), c(.96, .50, .52), c(1., .78, .64), c(1., .95, .86)],
    core: c(1., .82, .46), rim: c(1., .9, .75),
    gradeCool: c(1., .96, 1.), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .78, .45), emberB: c(.62, .78, 1.), aurora: 0, bloom: .7, anime: 1, scene: 3, toon: 1, outline: .2, sakura: 0,
    inkCol: c(.03, .02, .13), distCol: c(1., .86, .74), leafTint: c(.55, .98, .82),
  },
  {
    id: 'crimson', desc: 'Red sky, pylons, one figure', sw: ['#a8140f', '#fff0e8', '#1a0008'], name: 'Crimson Sky', accent: '#ff5a3c',
    petal: [c(.55, .06, .12), c(.97, .52, .50), c(1., .86, .80), c(1., 1., .97)],
    core: c(1., 1., 1.), rim: c(1., .85, .8),
    gradeCool: c(1., .96, .96), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .8, .7), emberB: c(1., .4, .3), aurora: 0, bloom: .35, anime: 1, scene: 4, toon: 1, outline: .30, sakura: 0,
    inkCol: c(.02, .0, .02), leafTint: c(.55, 1., .62),
  },
  {
    id: 'bow', desc: 'Golden sunset at sea, a couple at the rail', sw: ['#ff9a4a', '#5a1f55', '#fff0c0'], name: 'Ship’s Bow', accent: '#ffb35c',
    petal: [c(.18, .02, .08), c(.42, .05, .14), c(.72, .12, .22), c(.93, .30, .36)],
    core: c(1., .78, .4), rim: c(1., .8, .7),
    gradeCool: c(1., .96, 1.), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .8, .5), emberB: c(1., .55, .5), aurora: 0, bloom: .4, anime: 1, scene: 5, toon: 1, outline: .22, sakura: 0,
    inkCol: c(1., .95, .86), distCol: c(.2, .03, .1), leafTint: c(.14, .34, .24),
  },
  {
    id: 'lake', desc: 'Misty dawn lake, white birds, a rowboat', sw: ['#a8c4d0', '#fff0d6', '#1c1a26'], name: 'Lake at Dawn', accent: '#e0457f', light: true,
    petal: [c(.20, .02, .09), c(.50, .06, .18), c(.78, .14, .27), c(.95, .36, .42)],
    core: c(.7, .1, .2), rim: c(1., .8, .75),
    gradeCool: c(1., 1., 1.), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .55, .6), emberB: c(1., .8, .7), aurora: 0, bloom: 0, anime: 1, scene: 6, toon: 1, outline: .22, sakura: 0,
    inkCol: c(1., .97, .92), distCol: c(.2, .03, .1), leafTint: c(.14, .34, .26), halo: c(1., .96, .9),
  },
  {
    id: 'moor', desc: 'Misty hills at sunrise, a lone tree and a traveller', sw: ['#9fb4d0', '#ffd49a', '#1a2c2a'], name: 'Moors at Dawn', accent: '#ffc27a',
    petal: [c(.16, .02, .08), c(.40, .05, .14), c(.72, .12, .22), c(.93, .30, .36)],
    core: c(1., .78, .4), rim: c(1., .8, .7),
    gradeCool: c(1., .98, 1.), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .85, .55), emberB: c(.8, .88, 1.), aurora: 0, bloom: .4, anime: 1, scene: 7, toon: 1, outline: .22, sakura: 0,
    inkCol: c(1., .96, .88), distCol: c(.2, .03, .1), leafTint: c(.12, .30, .22),
  },
  {
    id: 'blvd', desc: 'Violet dusk, palms, a street lamp, two dancing', sw: ['#2a1060', '#ff7a4a', '#ffd070'], name: 'Twilight Boulevard', accent: '#ff8a5c',
    petal: [c(.60, .14, .34), c(.97, .48, .50), c(1., .78, .62), c(1., .95, .85)],
    core: c(1., .8, .42), rim: c(1., .9, .75),
    gradeCool: c(1., .96, 1.), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .7, .4), emberB: c(.8, .6, 1.), aurora: 0, bloom: .6, anime: 1, scene: 8, toon: 1, outline: .2, sakura: 0,
    inkCol: c(.04, .02, .13), distCol: c(1., .86, .74), leafTint: c(.55, .98, .82),
  },
  {
    id: 'noir', desc: 'Black and white, fog, searchlights, a plane waiting', sw: ['#d9d9dc', '#4a4a50', '#0c0c0e'], name: 'Foggy Airfield', accent: '#e8e8ee',
    petal: [c(.40, .40, .44), c(.66, .66, .70), c(.88, .88, .91), c(1., 1., .98)],
    core: c(1., .92, .74), rim: c(1., 1., 1.),
    gradeCool: c(1., 1., 1.), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(1., .95, .85), emberB: c(.8, .8, .85), aurora: 0, bloom: .5, anime: 1, scene: 9, toon: 1, outline: .2, sakura: 0,
    inkCol: c(.02, .02, .03), distCol: c(.9, .9, .92), leafTint: c(.34, .80, .52),
  },
  {
    id: 'ink', desc: 'Brush ink on paper', sw: ['#efe6d2', '#1d1613', '#c2281d'], name: 'Ink Wash', accent: '#b3261e', light: true, normal: true,
    petal: [c(.015, .012, .014), c(.07, .06, .065), c(.22, .20, .20), c(.50, .47, .45)],
    core: c(.72, .07, .05), rim: c(0, 0, 0),
    gradeCool: c(1., 1., 1.), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(.12, .10, .10), emberB: c(.45, .40, .38), aurora: 0, bloom: 0, anime: 0, toon: 0, outline: 0, sakura: 0,
    ink: 1, weight: .085, soft: .02, leafTint: c(.20, .24, .20), halo: c(.96, .92, .82),
  },
  {
    id: 'neon', desc: 'City lights, glass tubes', sw: ['#14062e', '#ff2fb5', '#33f0ff'], name: 'Neon Night', accent: '#ff4fd8',
    petal: [c(.26, .0, .36), c(1., .04, .66), c(1., .34, .88), c(1., .70, .98)],
    core: c(.2, .95, 1.), rim: c(.4, 1., 1.),
    gradeCool: c(1., .9, 1.1), gradeWarm: c(1., 1., 1.),
    bgBase: c(.02, .014, .03), bgCool: c(.1, .07, .24), bgWarm: c(.34, .05, .17), bgGold: c(.95, .38, .30),
    emberA: c(.2, .95, 1.), emberB: c(1., .25, .85), aurora: 0, bloom: 1.25, anime: 0, toon: 0, outline: 0, sakura: 0,
    neon: 1, leafTint: c(.25, 1.6, 2.1),
  },
];

const GROUP = { rose: 'Colour looks', golden: 'Colour looks', moon: 'Colour looks', aurora: 'Colour looks', anime: 'Anime scenes', comet: 'Anime scenes', crossing: 'Anime scenes', train: 'Anime scenes', crimson: 'Anime scenes', bow: 'Cinema', lake: 'Cinema', moor: 'Cinema', blvd: 'Cinema', noir: 'Cinema', ink: 'Art styles', neon: 'Art styles' };
const ORDER = ['rose', 'golden', 'moon', 'aurora', 'anime', 'comet', 'crossing', 'train', 'crimson', 'bow', 'lake', 'moor', 'blvd', 'noir', 'ink', 'neon'];
THEMES.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
THEMES.forEach((t) => { t.group = GROUP[t.id]; });
// the body behind the words, as (shade of the petal colour, how far toward white, opacity):
// pale and solid under dark words, deep under light words
THEMES.forEach((t) => {
  t.fill = t.id === 'ink' ? c(1., .84, .6) : t.id === 'neon' ? c(.16, 0, .85)
    : t.light || t.id === 'bow' || t.id === 'moor' ? c(1., .76, .94)
      : t.anime ? c(.52, 0, .92) : c(.55, 0, .62);
});
THEMES.find((t) => t.id === 'anime').scene = 0;
THEMES.find((t) => t.id === 'anime').name = '90s Dusk';

export class ThemeController {
  constructor({ flowerUniforms, dustMaterial, backdropUniforms, dustUniforms, bloom, bloomBase }) {
    this.f = flowerUniforms; this.dm = dustMaterial; this.b = backdropUniforms; this.d = dustUniforms; this.bloom = bloom; this.bloomBase = bloomBase;
    this.index = 0; this.k = 1;
    this.petal = Array.from({ length: 4 }, () => new THREE.Vector3());
    this.vecs = { core: new THREE.Vector3(), rim: new THREE.Vector3(), gradeCool: new THREE.Vector3(), gradeWarm: new THREE.Vector3(),
      bgBase: new THREE.Vector3(), bgCool: new THREE.Vector3(), bgWarm: new THREE.Vector3(), bgGold: new THREE.Vector3(),
      emberA: new THREE.Vector3(), emberB: new THREE.Vector3() };
    this.aurora = 0; this.bloomMul = 1; this.sw = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; this.neon = 0; this.weight = 0; this.soft = 0; this.inkPaper = 0; this.leafTint = new THREE.Vector3(1, 1, 1); this.anime = 0; this.toon = 0; this.outline = 0; this.sakura = 0; this.ink = new THREE.Vector3(.2, .04, .16); this.dist = new THREE.Vector3(.2, .04, .16); this.halo = new THREE.Vector3(.04, .005, .07); this.fill = new THREE.Vector3(.34, 0, .6);
    this.apply(THEMES[0], 1);
  }
  get theme() { return THEMES[this.index]; }
  set(i, instant = false) {
    this.index = ((i % THEMES.length) + THEMES.length) % THEMES.length;
    this.target = THEMES[this.index];
    if (instant) this.apply(this.target, 1);
    document.documentElement.style.setProperty('--accent', this.target.accent);
    document.documentElement.dataset.look = this.target.light ? 'light' : 'dark';
    document.documentElement.dataset.theme = this.target.id;
    document.documentElement.dataset.group = this.target.anime ? 'anime' : '';
    // petals fall instead of embers rising; they need ordinary (not additive) blending on a bright sky
    this.pendingBlend = { blend: this.target.sakura || this.target.normal ? THREE.NormalBlending : THREE.AdditiveBlending, sakura: this.target.sakura ? 1 : 0 };
    if (instant || this.dm.blending === this.pendingBlend.blend) this.commitBlend();
  }
  commitBlend() {
    const pb = this.pendingBlend; if (!pb) return;
    if (this.dm.blending !== pb.blend) { this.dm.blending = pb.blend; this.dm.needsUpdate = true; }
    this.d.uSakura.value = pb.sakura; this.pendingBlend = null;
  }
  next() { this.set(this.index + 1); return this.theme; }
  /** ease the live values toward the target theme */
  update(dt) {
    const t = this.target; if (!t) return;
    this.apply(t, 1 - Math.exp(-dt * 4.5));
    // particles that change blend mode fade out, swap while invisible, and fade back in (no pop)
    const f = this.d.uFade;
    if (this.pendingBlend) { f.value = Math.max(0, f.value - dt * 5); if (f.value <= 0.02) this.commitBlend(); }
    else if (f.value < 1) f.value = Math.min(1, f.value + dt * 2.5);
  }
  apply(t, a) {
    for (let i = 0; i < 4; i++) this.petal[i].lerp(t.petal[i], a);
    for (const k in this.vecs) this.vecs[k].lerp(t[k], a);
    this.aurora += (t.aurora - this.aurora) * a;
    this.bloomMul += (t.bloom - this.bloomMul) * a;
    this.anime += ((t.anime || 0) - this.anime) * a; this.toon += ((t.toon || 0) - this.toon) * a; this.outline += ((t.outline || 0) - this.outline) * a;
    this.ink.lerp(t.inkCol || this.ink, a); this.dist.lerp(t.distCol || t.inkCol || this.ink, a); this.halo.lerp(t.halo || DARK_HALO, a); this.fill.lerp(t.fill, a);
    for (let i = 0; i < 10; i++) this.sw[i] += (((t.anime && (t.scene || 0) === i) ? 1 : 0) - this.sw[i]) * a;
    this.neon += ((t.neon || 0) - this.neon) * a; this.weight += ((t.weight || 0) - this.weight) * a; this.soft += ((t.soft || 0) - this.soft) * a;
    this.inkPaper += ((t.ink || 0) - this.inkPaper) * a; this.leafTint.lerp(t.leafTint || ONE, a);
    const f = this.f, b = this.b, d = this.d;
    f.uP.value.forEach((v, i) => v.copy(this.petal[i]));
    f.uCore.value.copy(this.vecs.core); f.uRim.value.copy(this.vecs.rim);
    f.uGradeCool.value.copy(this.vecs.gradeCool); f.uGradeWarm.value.copy(this.vecs.gradeWarm);
    b.uBase.value.copy(this.vecs.bgBase); b.uCool.value.copy(this.vecs.bgCool); b.uWarmC.value.copy(this.vecs.bgWarm); b.uGold.value.copy(this.vecs.bgGold);
    b.uAurora.value = this.aurora; b.uAnime.value = this.anime; b.uSA.value.set(this.sw[0], this.sw[1], this.sw[2], this.sw[3]); b.uSB.value = this.sw[4]; b.uSC.value.set(this.sw[5], this.sw[6], this.sw[7], this.sw[8]); b.uSD.value = this.sw[9]; b.uInk.value = this.inkPaper; b.uNeon.value = this.neon;
    f.uNeon.value = this.neon; f.uWeight.value = this.weight; f.uSoft.value = this.soft; f.uLeafTint.value.copy(this.leafTint);
    f.uToon.value = this.toon; f.uOutline.value = this.outline; f.uOutlineCol.value.copy(this.ink); f.uDistCol.value.copy(this.dist); f.uHaloCol.value.copy(this.halo); f.uFill.value.copy(this.fill);
    d.uEmberA.value.copy(this.vecs.emberA); d.uEmberB.value.copy(this.vecs.emberB);
    this.bloom.strength = this.bloomBase * this.bloomMul;
  }
}
