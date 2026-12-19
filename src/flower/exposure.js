/**
 * Baked visibility ("exposure") of every face of every surface: the fraction of outside viewing directions
 * from which that spot can actually be seen. The typography budget is spent where a viewer can see it, and the
 * value doubles as baked ambient occlusion (deep, shadowed crimson in the folds).
 */
import { buildShell, ShellRaycaster } from './shell.js';
import { KIND } from './surfaces.js';

function viewDirections(n) {
  const dirs = [];
  for (let i = 0; i < n; i++) {
    const y = -0.3 + (1.3 * (i + 0.5)) / n, rad = Math.sqrt(1 - y * y), ph = i * 2.399963;
    dirs.push([Math.cos(ph) * rad, y, Math.sin(ph) * rad]);
  }
  return dirs;
}

export function computeExposure(surfaces) {
  const rc = new ShellRaycaster(buildShell(surfaces, 0.5));
  const dirs = viewDirections(18);
  const field = surfaces.map((s) => {
    const stem = s.kind === KIND.STEM;
    const na = stem ? 16 : 6, nb = stem ? 6 : 5;
    const data = [new Float32Array(na * nb), new Float32Array(na * nb)];
    const p = [0, 0, 0], n = [0, 0, 0], o = [0, 0, 0];
    for (let i = 0; i < na; i++) {
      for (let j = 0; j < nb; j++) {
        const a = stem ? 0.02 + 0.96 * i / (na - 1) : 0.06 + 0.9 * i / (na - 1);
        const b = stem ? j / nb : -0.85 + 1.7 * j / (nb - 1);
        s.pos(a, b, 0, p);
        s.normal(a, b, 0, n);
        for (let face = 0; face < 2; face++) {
          if (stem && face === 1) continue;
          const f = face ? -1 : 1;
          let seen = 0, valid = 0;
          for (const d of dirs) {
            if ((d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) * f < 0.12) continue;
            valid++;
            o[0] = p[0] + n[0] * f * 0.03; o[1] = p[1] + n[1] * f * 0.03; o[2] = p[2] + n[2] * f * 0.03;
            if (!rc.cast(o, d, 6, -1, true)) seen++;
          }
          data[face][i * nb + j] = valid ? seen / valid : 0;
        }
      }
    }
    return { na, nb, stem, data };
  });

  /** bilinear lookup, a ∈ [0,1], b ∈ [-1,1] (blades) or [0,1) (stem) */
  return function exposureAt(sid, face, a, b) {
    const F = field[sid];
    const { na, nb, stem } = F;
    const fa = Math.min(Math.max(stem ? a * (na - 1) : ((a - 0.06) / 0.9) * (na - 1), 0), na - 1.001);
    let fb;
    if (stem) { fb = ((b % 1) + 1) % 1 * nb; } else fb = Math.min(Math.max(((b + 0.85) / 1.7) * (nb - 1), 0), nb - 1.001);
    const i = Math.floor(fa), j = Math.floor(fb), ta = fa - i, tb = fb - j;
    const d = F.data[face];
    const j1 = stem ? (j + 1) % nb : j + 1;
    const v = d[i * nb + j] * (1 - ta) * (1 - tb) + d[(i + 1) * nb + j] * ta * (1 - tb) +
      d[i * nb + j1] * (1 - ta) * tb + d[(i + 1) * nb + j1] * ta * tb;
    return v;
  };
}
