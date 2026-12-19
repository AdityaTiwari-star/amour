/**
 * The 20-second bloom: Drift 0–3 · Gather 3–8 · Bloom 8–16 · Reveal 16–20.
 * The camera follows a smooth (C1) keyframed path: wide while words drift, a macro close-up that reads the text
 * woven into the unfolding petals, then a slow pull-back to the complete rose.
 */
import * as THREE from 'three';

export const DURATION = 20;
export const STAGES = [0, 3, 8, 16, 20];

//            t     az     el    zoom   ty    ty
const KEYS = [
  [0.0, -0.62, 0.14, 0.74, 0.0, -0.5],
  [3.0, -0.46, 0.17, 0.84, 0.0, -0.5],
  [8.0, -0.22, 0.26, 1.0, 0.0, -0.5],
  [9.6, 0.1, 0.5, 3.4, 0.0, 0.42],
  [12.8, 0.8, 0.62, 5.2, 0.0, 0.42],
  [15.6, 1.2, 0.5, 3.0, 0.0, 0.34],
  [20.0, 1.5, 0.46, 1.0, 0.0, -0.5],
];

/** Cubic Hermite with finite-difference tangents → continuous velocity, no stop-and-go between keys. */
function channel(t, col, log) {
  const v = (i) => (log ? Math.log(KEYS[i][col]) : KEYS[i][col]);
  const n = KEYS.length;
  let i = 0;
  while (i < n - 2 && t > KEYS[i + 1][0]) i++;
  const t0 = KEYS[i][0], t1 = KEYS[i + 1][0], h = t1 - t0;
  const s = Math.min(1, Math.max(0, (t - t0) / h));
  const m = (j) => (j <= 0 || j >= n - 1 ? 0 : (v(j + 1) - v(j - 1)) / (KEYS[j + 1][0] - KEYS[j - 1][0]));
  const p0 = v(i), p1 = v(i + 1), m0 = m(i) * h, m1 = m(i + 1) * h;
  const s2 = s * s, s3 = s2 * s;
  const r = (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * m1;
  return log ? Math.exp(r) : r;
}

export function timelinePose(t, baseDist) {
  t = Math.min(DURATION, Math.max(0, t));
  const zoom = channel(t, 3, true);
  return {
    az: channel(t, 1), el: channel(t, 2), dist: baseDist / zoom,
    t: new THREE.Vector3(0, channel(t, 5), 0),
  };
}

export const stageIndex = (t) => Math.min(3, STAGES.slice(1, 4).filter((s) => t >= s).length);
export const stageProgress = (t) => {
  const i = stageIndex(t);
  return Math.min(1, (i + (t - STAGES[i]) / (STAGES[i + 1] - STAGES[i])) / 4);
};
