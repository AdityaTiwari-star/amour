/**
 * Invisible "shell": a depth-only triangle mesh that follows every surface exactly (both poses).
 * It is drawn with colour writes disabled, so petals in front occlude text behind them, while the visible
 * flower stays 100 % typography. The very same triangles power CPU ray casting (picking, camera collision,
 * baked exposure for the typography density).
 */
import { KIND } from './surfaces.js';

export function buildShell(surfaces, detail = 1) {
  const grids = surfaces.map((s) => (s.kind === KIND.STEM
    ? { nu: Math.round(56 * detail), nv: Math.max(8, Math.round(14 * detail)) }
    : { nu: Math.max(6, Math.round(34 * detail)), nv: Math.max(6, Math.round(24 * detail)) }));
  let verts = 0, tris = 0;
  for (const g of grids) { verts += (g.nu + 1) * (g.nv + 1); tris += g.nu * g.nv * 2; }
  const open = new Float32Array(verts * 3), closed = new Float32Array(verts * 3);
  const sid = new Float32Array(verts), index = new Uint32Array(tris * 3);
  const ranges = [];
  const p = [0, 0, 0];
  let vo = 0, io = 0;
  surfaces.forEach((s, si) => {
    const { nu, nv } = grids[si];
    const base = vo;
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const a = i / nu;
        const b = s.kind === KIND.STEM ? j / nv : -1 + (2 * j) / nv;
        for (let pose = 0; pose < 2; pose++) {
          s.pos(a, b, pose, p);
          const dst = pose === 0 ? open : closed;
          dst[vo * 3] = p[0]; dst[vo * 3 + 1] = p[1]; dst[vo * 3 + 2] = p[2];
        }
        sid[vo] = si;
        vo++;
      }
    }
    const t0 = io;
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = base + i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1;
        index[io++] = a; index[io++] = b; index[io++] = c;
        index[io++] = b; index[io++] = d; index[io++] = c;
      }
    }
    ranges.push({ start: t0, end: io });
  });
  return { open, closed, sid, index, ranges, count: verts };
}

/** Brute-force-with-AABB ray caster over the open-pose shell (a few thousand triangles). */
export class ShellRaycaster {
  constructor(shell) {
    this.shell = shell;
    const { open, index, ranges } = shell;
    this.boxes = ranges.map((r) => {
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = r.start; i < r.end; i++) {
        const v = index[i] * 3;
        for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], open[v + k]); b[k + 3] = Math.max(b[k + 3], open[v + k]); }
      }
      for (let k = 0; k < 3; k++) { b[k] -= 0.02; b[k + 3] += 0.02; }
      return b;
    });
  }

  /** @returns {{t:number, sid:number, n:number[]}|null} nearest hit along o + t·d, 0 < t < tMax */
  cast(o, d, tMax = Infinity, skipSid = -1, anyHit = false) {
    const { open, index, ranges } = this.shell;
    let best = tMax, hit = null;
    const inv = [1 / (d[0] || 1e-12), 1 / (d[1] || 1e-12), 1 / (d[2] || 1e-12)];
    for (let s = 0; s < ranges.length; s++) {
      const b = this.boxes[s];
      let t0 = 0, t1 = best;
      for (let k = 0; k < 3; k++) {
        let ta = (b[k] - o[k]) * inv[k], tb = (b[k + 3] - o[k]) * inv[k];
        if (ta > tb) { const x = ta; ta = tb; tb = x; }
        if (ta > t0) t0 = ta;
        if (tb < t1) t1 = tb;
        if (t0 > t1) break;
      }
      if (t0 > t1) continue;
      const r = ranges[s];
      for (let i = r.start; i < r.end; i += 3) {
        const ia = index[i] * 3, ib = index[i + 1] * 3, ic = index[i + 2] * 3;
        const e1x = open[ib] - open[ia], e1y = open[ib + 1] - open[ia + 1], e1z = open[ib + 2] - open[ia + 2];
        const e2x = open[ic] - open[ia], e2y = open[ic + 1] - open[ia + 1], e2z = open[ic + 2] - open[ia + 2];
        const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-12 && det < 1e-12) continue;
        const id = 1 / det;
        const tx = o[0] - open[ia], ty = o[1] - open[ia + 1], tz = o[2] - open[ia + 2];
        const u = (tx * px + ty * py + tz * pz) * id;
        if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const v = (d[0] * qx + d[1] * qy + d[2] * qz) * id;
        if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * id;
        if (t > 1e-5 && t < best && s !== skipSid) {
          best = t;
          hit = { t, sid: s, tri: i, n: [e1y * e2z - e1z * e2y, e1z * e2x - e1x * e2z, e1x * e2y - e1y * e2x] };
          if (anyHit) return hit;
        }
      }
    }
    return hit;
  }
}
