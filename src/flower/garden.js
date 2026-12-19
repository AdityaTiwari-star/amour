/**
 * The plant: a spiral of 33 petals (golden-angle phyllotaxis), five sepals, a curving stem and leaves.
 * Everything is deterministic (seeded) so the flower is identical on every visit.
 * Timings are in seconds on the 20 s bloom timeline.
 */
import { rng } from '../util/rng.js';
import { BladeSurface, TubeSurface, KIND } from './surfaces.js';

const GOLDEN = 2.399963229728653;
export const STEM_HEIGHT = 2.15;
export const PETALS = 33;

export function buildGarden(seed = 11) {
  const r = rng(seed);
  const jit = (a) => (r() * 2 - 1) * a;
  const surfaces = [];

  // ── Petals ────────────────────────────────────────────────────────────────
  for (let k = 0; k < PETALS; k++) {
    const t = k / (PETALS - 1);
    const L = (0.7 + 0.6 * Math.pow(t, 0.85)) * (1 + jit(0.05));
    const W = (0.23 + 0.4 * Math.pow(t, 0.8)) * (1 + jit(0.06));
    const alpha = k * GOLDEN + jit(0.12);
    const r0 = 0.03 + 0.075 * t;
    surfaces.push(new BladeSurface({
      id: surfaces.length, kind: KIND.PETAL, shape: 'petal', rowStyle: 'contour', t,
      alpha, B: [Math.cos(alpha) * r0, 0.035 - 0.13 * t, Math.sin(alpha) * r0], L, W,
      cfg: [
        { phi: 0.05 + 0.9 * Math.pow(t, 1.6) + jit(0.04), bend: -0.12 + 0.78 * Math.pow(t, 1.4), bendPow: 2.2, psi: 2.1 - 1.2 * t, wrap: false },
        { phi: 0.02 + 0.1 * t, bend: -0.05 + 0.4 * Math.pow(t, 1.5), bendPow: 2.0, wrap: true },
      ],
      ruffle: { amp: 0.075 * W * Math.pow(t, 1.5), freq: 1.2 + r() * 1.0, phase: r() * 6.283 },
      skew: jit(0.07),
      bloom: { start: 8.4 + 4.6 * Math.pow(t, 0.9), dur: 3.1 },
      gather: { start: 3.3 + 2.1 * t, spread: 0.6, dur: 1.8 },
    }));
  }

  // ── Sepals ────────────────────────────────────────────────────────────────
  for (let j = 0; j < 5; j++) {
    const alpha = j * (Math.PI * 2 / 5) + 0.3 + jit(0.08);
    surfaces.push(new BladeSurface({
      id: surfaces.length, kind: KIND.SEPAL, shape: 'leaf', rowStyle: 'vein', gamma: 0.2, t: 1,
      alpha, B: [Math.cos(alpha) * 0.09, -0.1, Math.sin(alpha) * 0.09], L: 0.8 + jit(0.05), W: 0.125,
      cfg: [
        { phi: 1.95 + jit(0.1), bend: 0.4, bendPow: 1.8, psi: 0.6, wrap: false },
        { phi: 0.5, bend: 0.12, bendPow: 1.5, psi: 0.6, wrap: false },
      ],
      vfold: 0.08,
      bloom: { start: 7.6, dur: 2.8 },
      gather: { start: 3.8, spread: 0.5, dur: 1.7 },
    }));
  }

  // ── Stem ──────────────────────────────────────────────────────────────────
  const stem = new TubeSurface({
    id: surfaces.length, kind: KIND.STEM, H: STEM_HEIGHT, B: [0, 0, 0],
    bloom: { start: -100, dur: 1 }, gather: { start: 2.6, spread: 0.4, dur: 2.2 },
  });
  surfaces.push(stem);

  // ── Leaves (attached to the stem) ─────────────────────────────────────────
  const leafSpec = [
    { h: 0.3, alpha: 0.1, L: 1.05, W: 0.3, phi: 0.95, bend: 1.2 },
    { h: 0.5, alpha: Math.PI + 0.35, L: 0.95, W: 0.27, phi: 0.9, bend: 1.15 },
    { h: 0.7, alpha: Math.PI * 0.5 + 0.2, L: 0.7, W: 0.2, phi: 1.0, bend: 1.0 },
  ];
  leafSpec.forEach((s, i) => {
    const c = stem.centre(s.h, [0, 0, 0]);
    const rho = stem.radius(s.h) * 0.8;
    const cfg = { phi: s.phi, bend: s.bend, bendPow: 1.6, psi: 0.55, wrap: false };
    surfaces.push(new BladeSurface({
      id: surfaces.length, kind: KIND.LEAF, shape: 'leaf', rowStyle: 'vein', gamma: 0.95, t: 1,
      alpha: s.alpha, B: [c[0] + Math.cos(s.alpha) * rho, c[1], c[2] + Math.sin(s.alpha) * rho], L: s.L, W: s.W,
      cfg: [cfg, cfg], vfold: 0.2, skew: jit(0.05),
      ruffle: { amp: 0.012, freq: 5, phase: r() * 6 },
      bloom: { start: -100, dur: 1 },
      gather: { start: 3.2 + i * 0.4, spread: 0.6, dur: 1.9 },
    }));
  });

  return { surfaces, stem };
}
