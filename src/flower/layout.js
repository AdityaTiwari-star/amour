/**
 * Typography layout. Phrases are packed into organised, gently curved rows that follow each surface:
 *   petals   → contour rows that echo the rim of the petal (text runs across the petal)
 *   leaves   → rows parallel to the lateral veins
 *   stem     → rows running up the stem
 * Spacing is measured in true 3-D arc length along each row (never in UV), using the measured width of
 * every phrase. Each phrase stores three surface samples (start / centre / end) for BOTH the open bloom and
 * the closed bud, so the strip bends with the petal and stays glued to the same patch of petal while it unfolds.
 * Everything is deterministic: nothing is random at run time.
 */
import { rng, shuffled } from '../util/rng.js';
import { KIND } from './surfaces.js';

const GAP = 0.42;         // minimum gap between phrases (em)
const MAX_GAP = 1.0;
const MAX_FOLD = 0.9;      // chord / arc must stay above this (≈ 90° of turn per phrase)
const MIN_EXPOSURE = 0.02;

/* ───────────────────────── rows ───────────────────────── */

function makeRow(surface, pts) {
  const n = pts.length / 2;
  const pos = new Float32Array(n * 3), cum = new Float32Array(n);
  const p = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    surface.pos(pts[i * 2], pts[i * 2 + 1], 0, p);
    pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
    if (i) cum[i] = cum[i - 1] + Math.hypot(p[0] - pos[i * 3 - 3], p[1] - pos[i * 3 - 2], p[2] - pos[i * 3 - 1]);
  }
  return { surface, pts, pos, cum, len: cum[n - 1] };
}

function petalRows(s, em, pitch) {
  const rows = [], margin = 0.22 * pitch, dl = em * 0.45;
  const add = (pts) => {
    if (pts.length < 8) return;
    const row = makeRow(s, Float32Array.from(pts));
    if (row.len > 2.2 * em) rows.push(row);
  };
  // The rows are arcs that droop toward their ends, so they start above the tip: those upper arcs only exist
  // on the two shoulders of the petal, which would otherwise stay bare.
  const TOP = 0.988;
  for (let uc = 0.975 + Math.ceil(0.6 / (pitch / s.L)) * (pitch / s.L); uc > 0.05; uc -= pitch / s.L) {
    const shoulder = uc > TOP;
    const w0 = s.width(Math.min(uc, 0.975));
    if (!shoulder && w0 < margin * 1.4) continue;
    const R = Math.max(1.5 * s.width(Math.min(uc, 0.75)), 0.2);   // upper rows curve as gently as those below
    const uAt = (l) => uc - (R - Math.sqrt(R * R - Math.min(l * l, R * R * 0.998))) / s.L;
    const side = (sign) => {
      const out = [];
      for (let l = 0; l <= R; l += dl) {
        const u = uAt(l);
        if (u < 0.02) break;
        if (u > TOP) continue;
        const w = s.width(u);
        // a shoulder row may start outside the outline and only come inside further along
        if (l > w - margin) { if (shoulder && !out.length) continue; break; }
        out.push(u, sign * (l / w));
      }
      return out;
    };
    const left = side(-1), right = side(1);
    const flipped = [];
    for (let i = left.length - 2; i >= (shoulder ? 0 : 2); i -= 2) flipped.push(left[i], left[i + 1]); // full rows: skip the duplicate centre
    if (shoulder) { add(flipped); add(right); } else add(flipped.concat(right));
  }
  return rows;
}

function veinRows(s, em, pitch) {
  const rows = [], g = s.gamma, sg = Math.sin(g), cg = Math.cos(g);
  const margin = 0.7 * pitch, dt = em * 0.45, midMargin = 0.8 * pitch;
  const ds = pitch / sg;
  for (const sign of [-1, 1]) {
    for (let s0 = -s.W / Math.tan(g); s0 < s.L * 0.96; s0 += ds) {
      const pts = [];
      for (let t = midMargin / sg; ; t += dt) {
        const sArc = s0 + t * cg, l = t * sg;
        if (sArc > s.L * 0.985) break;
        if (sArc < s.L * 0.03) continue;
        const u = sArc / s.L, w = s.width(u);
        if (l > w - margin) { if (pts.length) break; else continue; }
        pts.push(u, sign * (l / w));
      }
      if (pts.length < 8) continue;
      const row = makeRow(s, Float32Array.from(pts));
      if (row.len > 2.5 * em) rows.push(row);
    }
  }
  return rows;
}

function stemRows(s, em, pitch) {
  const rows = [], rho = 0.5 * (s.radius(0) + s.radius(1));
  const count = Math.max(6, Math.floor((2 * Math.PI * rho) / pitch));
  const dh = (em * 0.45) / s.H;
  for (let j = 0; j < count; j++) {
    const pts = [];
    for (let h = 0.03; h < 0.985; h += dh) pts.push(h, j / count);
    const row = makeRow(s, Float32Array.from(pts));
    row.forced = true; // always reads upward
    rows.push(row);
  }
  return rows;
}

function buildRows(surfaces, em, pitch) {
  const rows = [];
  for (const s of surfaces) {
    if (s.kind === KIND.STEM) rows.push(...stemRows(s, em, pitch));
    else if (s.rowStyle === 'contour') rows.push(...petalRows(s, em, pitch));
    else rows.push(...veinRows(s, em, pitch));
  }
  return rows;
}

function atArc(row, arc, out) {
  const { cum, pts } = row, n = cum.length;
  let i;
  if (arc <= 0) i = 0;
  else if (arc >= cum[n - 1]) i = n - 2;
  else { let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= arc) lo = m; else hi = m; } i = lo; }
  const seg = cum[i + 1] - cum[i] || 1e-9, t = (arc - cum[i]) / seg;
  out[0] = pts[i * 2] + (pts[i * 2 + 2] - pts[i * 2]) * t;
  out[1] = pts[i * 2 + 1] + (pts[i * 2 + 3] - pts[i * 2 + 1]) * t;
  return out;
}

function posAt(row, arc, out) {
  const { cum, pos } = row, n = cum.length;
  let i;
  if (arc <= 0) i = 0;
  else if (arc >= cum[n - 1]) i = n - 2;
  else { let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= arc) lo = m; else hi = m; } i = lo; }
  const seg = cum[i + 1] - cum[i] || 1e-9, t = (arc - cum[i]) / seg;
  for (let k = 0; k < 3; k++) out[k] = pos[i * 3 + k] + (pos[i * 3 + 3 + k] - pos[i * 3 + k]) * t;
  return out;
}

/** Can a phrase whose cell spans [c-hw, c+hw] along the row follow the row's curvature? (chord ≥ 90 % of arc) */
const pA = [0, 0, 0], pB = [0, 0, 0], pC = [0, 0, 0];
function bendOK(row, c, hw) {
  posAt(row, c - hw, pA); posAt(row, c, pB); posAt(row, c + hw, pC);
  const chord = Math.hypot(pC[0] - pA[0], pC[1] - pA[1], pC[2] - pA[2]);
  const sag = Math.hypot((pA[0] + pC[0]) / 2 - pB[0], (pA[1] + pC[1]) / 2 - pB[1], (pA[2] + pC[2]) / 2 - pB[2]);
  return chord >= 2 * hw * MAX_FOLD && sag <= 0.42 * hw;
}

/* ───────────────────────── packing ───────────────────────── */

class PhraseQueue {
  constructor(count, seed) { this.count = count; this.rand = rng(seed); this.q = []; this.refill(); }
  refill() { this.q.push(...shuffled(this.count, this.rand)); }
  /** Pick (among the next 8) the longest phrase that still fits `room`; returns -1 if none fits. */
  take(room, widths, ok) {
    if (this.q.length < 16) this.refill();
    let best = -1, bw = -1;
    for (let i = 0; i < 8; i++) {
      const w = widths[this.q[i]];
      if (w <= room && w > bw && (!ok || ok(this.q[i], w))) { best = i; bw = w; }
    }
    if (best < 0) return -1;
    return this.q.splice(best, 1)[0];
  }
  /** At the end of a row: the longest phrase among many that still fits, so rows run right up to the edge. */
  takeShort(room, widths, ok) {
    if (this.q.length < 64) this.refill();
    let best = -1, bw = -1;
    for (let i = 0; i < 64; i++) {
      const w = widths[this.q[i]];
      if (w <= room && w > bw && (!ok || ok(this.q[i], w))) { best = i; bw = w; }
    }
    return best < 0 ? -1 : this.q.splice(best, 1)[0];
  }
}

function packRow(row, queue, widthsWorld, em, cellHalf) {
  const out = [];
  let x = 0, used = 0, skipped = false;
  for (;;) {
    const room = row.len - x;
    const xx = x, ok = (k, w) => bendOK(row, xx + w / 2, cellHalf[k]);
    let idx = queue.take(room, widthsWorld, ok);
    if (idx < 0) idx = queue.takeShort(room, widthsWorld, ok);
    if (idx < 0) {
      // nothing fits here: a tight bend (slide past it) or simply the end of the row
      if (room < 2 * em) break;
      x += em * 0.6; skipped = true;
      continue;
    }
    out.push({ idx, w: widthsWorld[idx], x });
    used += widthsWorld[idx];
    x += widthsWorld[idx] + GAP * em;
  }
  const n = out.length;
  if (!n || skipped) return out; // rows with a tight bend keep their checked positions
  let gap = n > 1 ? (row.len - used) / (n - 1) : 0;
  gap = Math.min(MAX_GAP * em, Math.max(GAP * em, gap));
  const total = used + gap * (n - 1);
  let cx = (row.len - total) / 2;
  for (const p of out) { p.x = cx; cx += p.w + gap; }
  return out;
}

/* ───────────────────────── main ───────────────────────── */

export function layoutFlower(garden, atlas, exposureAt, opts) {
  const { surfaces } = garden;
  const info = atlas.info;
  const lineEm = (() => {
    const hs = info.map((e) => e.inkH).sort((a, b) => a - b);
    return Math.max(0.95, hs[Math.floor(hs.length * 0.9)]);
  })();

  const faceOf = (s) => (s.kind === KIND.STEM ? [0] : [0, 1]);

  function pass(em, emit) {
    const pitch = em * lineEm * 0.9;
    const widths = info.map((e) => e.inkW * em);
    const cellHalf = info.map((e) => (e.cellW * em) / 2);
    const queue = new PhraseQueue(info.length, 1234);
    const rows = buildRows(surfaces, em, pitch);
    const placed = [];
    const ab = [0, 0], a1 = [0, 0], a2 = [0, 0], q0 = [0, 0, 0], q1 = [0, 0, 0], q2 = [0, 0, 0];
    for (const row of rows) {
      for (const face of faceOf(row.surface)) {
        const list = packRow(row, queue, widths, em, cellHalf);
        for (const p of list) {
          atArc(row, p.x + p.w / 2, ab);
          const ex = exposureAt(row.surface.id, face, ab[0], ab[1]);
          if (ex < MIN_EXPOSURE) continue;
          // Too tightly curved for the phrase to follow legibly (e.g. the wound heart of the rose)? skip it.
          const hw = (info[p.idx].cellW * em) / 2, mid = p.x + p.w / 2;
          atArc(row, mid - hw, a1); atArc(row, mid + hw, a2);
          const s0 = row.surface;
          s0.pos(a1[0], a1[1], 0, q0); s0.pos(ab[0], ab[1], 0, q1); s0.pos(a2[0], a2[1], 0, q2);
          const chord = Math.hypot(q2[0] - q0[0], q2[1] - q0[1], q2[2] - q0[2]);
          const sag = Math.hypot((q0[0] + q2[0]) / 2 - q1[0], (q0[1] + q2[1]) / 2 - q1[1], (q0[2] + q2[2]) / 2 - q1[2]);
          if (chord < 1.72 * hw * MAX_FOLD || sag > 0.42 * hw) continue;
          placed.push({ row, face, p, ex });
        }
      }
    }
    return { placed, pitch, rows };
  }

  // Fit the number of phrases to the quality preset by scaling the text size.
  let em = opts.em0 || 0.03;
  for (let i = 0; i < 4; i++) {
    const { placed } = pass(em, false);
    const ratio = placed.length / opts.budget;
    if (Math.abs(ratio - 1) < 0.015) break;
    em *= Math.pow(ratio, 0.5) * (ratio > 1 ? 1.0 : 1.0);
  }
  const { placed, pitch } = pass(em, true);

  // Trim the least-visible phrases if the fit overshoots the budget.
  if (placed.length > opts.budget) {
    placed.sort((a, b) => b.ex - a.ex);
    placed.length = opts.budget;
  }
  // Restore a stable order (by row) so memory access and the stagger order stay coherent.
  const order = new Map();
  placed.forEach((q, i) => order.set(q, i));
  const n = placed.length;

  const A = {
    oB: new Float32Array(n * 4), oT: new Float32Array(n * 4), oQ: new Float32Array(n * 4), oN: new Float32Array(n * 4),
    cB: new Float32Array(n * 4), cT: new Float32Array(n * 4), cQ: new Float32Array(n * 4), cN: new Float32Array(n * 4),
    rect: new Float32Array(n * 4), meta: new Float32Array(n * 4), fl: new Float32Array(n * 4), tim: new Float32Array(n * 4),
  };
  const inst = {
    phrase: new Uint16Array(n), sid: new Uint16Array(n), face: new Uint8Array(n),
    center: new Float32Array(n * 3), halfW: new Float32Array(n), halfH: new Float32Array(n), expo: new Float32Array(n),
  };

  const rand = rng(99);
  const pa = [0, 0, 0], pb = [0, 0, 0], pc = [0, 0, 0], nrm = [0, 0, 0], ab = [0, 0], ac = [0, 0], aa = [0, 0];
  const dirCache = new Map();

  /** Does the row read with increasing arc (false) or decreasing arc (true)? Keeps text upright w.r.t. gravity. */
  function reversed(row, face) {
    if (row.forced) return true;
    const key = row;
    let rec = dirCache.get(key);
    if (!rec) { rec = [null, null]; dirCache.set(key, rec); }
    if (rec[face] !== null) return rec[face];
    const s = row.surface, n2 = row.cum.length;
    atArc(row, row.len / 2, ab);
    s.normal(ab[0], ab[1], 0, nrm);
    const f = face ? -1 : 1;
    const nx = nrm[0] * f, ny = nrm[1] * f, nz = nrm[2] * f;
    // "up" for a viewer standing in front of this face: world up projected on the face
    // (biased away from the camera for faces that lie flat).
    let ux = -nx * ny, uy = 1 - ny * ny, uz = -nz * ny;
    if (ux * ux + uy * uy + uz * uz < 0.02) { ux = 0; uy = 0; uz = -1; } // flat face: far side is "up"
    const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
    const rx = uy * nz - uz * ny, ry = uz * nx - ux * nz, rz = ux * ny - uy * nx; // up × n
    const e = row.pos, m = n2 * 3;
    const dx = e[m - 3] - e[0], dy = e[m - 2] - e[1], dz = e[m - 1] - e[2];
    rec[face] = dx * rx + dy * ry + dz * rz < 0;
    return rec[face];
  }

  function pose(s, pt, ci, out4T, out4Q, out4B, out4N, o, f, cellHW, yOff, cellH, sid) {
    s.pos(pt[0][0], pt[0][1], ci, pa);
    s.pos(pt[1][0], pt[1][1], ci, pb);
    s.pos(pt[2][0], pt[2][1], ci, pc);
    s.normal(pt[1][0], pt[1][1], ci, nrm);
    const B = out4B, T = out4T, Q = out4Q, N = out4N;
    B[o] = pb[0]; B[o + 1] = pb[1]; B[o + 2] = pb[2]; B[o + 3] = sid;
    T[o] = (pc[0] - pa[0]) / 2; T[o + 1] = (pc[1] - pa[1]) / 2; T[o + 2] = (pc[2] - pa[2]) / 2; T[o + 3] = cellH;
    Q[o] = (pa[0] + pc[0]) / 2 - pb[0]; Q[o + 1] = (pa[1] + pc[1]) / 2 - pb[1]; Q[o + 2] = (pa[2] + pc[2]) / 2 - pb[2]; Q[o + 3] = yOff;
    N[o] = nrm[0] * f; N[o + 1] = nrm[1] * f; N[o + 2] = nrm[2] * f; N[o + 3] = 0;
  }

  let i = 0;
  const pts = [aa, ab, ac];
  for (const q of placed) {
    const { row, face, p, ex } = q;
    const s = row.surface, e = info[p.idx];
    const f = face ? -1 : 1;
    const rev = reversed(row, face);
    const rc = p.x + p.w / 2, hw = (e.cellW * em) / 2;
    const arcOf = (r) => (rev ? row.len - r : r);
    atArc(row, arcOf(rc - hw), aa); atArc(row, arcOf(rc), ab); atArc(row, arcOf(rc + hw), ac);
    const cellH = e.cellH * em;
    const yOff = (e.baselineShift - 0.3 * e.fs) * em;
    const o = i * 4;
    pose(s, pts, 0, A.oT, A.oQ, A.oB, A.oN, o, f, hw, yOff, cellH, s.id);
    pose(s, pts, 1, A.cT, A.cQ, A.cB, A.cN, o, f, hw, yOff, cellH, s.id);
    A.rect.set(e.rect, o);
    const stem = s.kind === KIND.STEM;
    A.meta[o] = s.kind; A.meta[o + 1] = ab[0]; A.meta[o + 2] = stem ? 0 : Math.abs(ab[1]); A.meta[o + 3] = ex;
    inst.phrase[i] = p.idx; inst.sid[i] = s.id; inst.face[i] = face; inst.expo[i] = ex;
    inst.center[i * 3] = A.oB[o]; inst.center[i * 3 + 1] = A.oB[o + 1]; inst.center[i * 3 + 2] = A.oB[o + 2];
    inst.halfW[i] = Math.hypot(A.oT[o], A.oT[o + 1], A.oT[o + 2]); inst.halfH[i] = cellH / 2;

    // Assembly schedule (deterministic) and a scattered flight start for the opening drift.
    const g = s.gather;
    let start = g.start + rand() * g.spread;
    if (stem) start = g.start + 1.9 * (1 - ab[0]) + rand() * g.spread;
    A.tim[o] = start; A.tim[o + 1] = g.dur + rand() * 0.4; A.tim[o + 2] = 0; A.tim[o + 3] = rand();
    A.fl[o] = (rand() * 2 - 1) * 4.4; A.fl[o + 1] = -1.1 + (rand() * 2 - 1) * 3.6; A.fl[o + 2] = (rand() * 2 - 1) * 3.4;
    A.fl[o + 3] = 1.3 + 1.7 * rand() * rand();
    i++;
  }
  return { count: n, em, pitch, arrays: A, inst, lineEm };
}
