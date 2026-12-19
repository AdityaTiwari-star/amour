/**
 * Analytic parametric surfaces. Every surface exposes
 *   pos(a, b, pose, out)     pose 0 = open (final bloom) · pose 1 = closed (rosebud)
 *   normal(a, b, pose, out)  unit normal of the "front" face (petal: inner face, stem: outside)
 * Both poses share the same (a, b) parameterisation, so a phrase glued to (a, b) on the bud stays glued
 * to exactly the same piece of petal when the petal unfolds.
 */
export const KIND = { PETAL: 0, SEPAL: 1, LEAF: 2, STEM: 3 };
const TAU = Math.PI * 2;
const NS = 96;
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

function cross(a, b, o) {
  o[0] = a[1] * b[2] - a[2] * b[1];
  o[1] = a[2] * b[0] - a[0] * b[2];
  o[2] = a[0] * b[1] - a[1] * b[0];
  return o;
}
function normalize(o) {
  const l = Math.hypot(o[0], o[1], o[2]) || 1;
  o[0] /= l; o[1] /= l; o[2] /= l;
  return o;
}

class Surface {
  /** Finite-difference normal; sign is fixed per surface so it always points at the front face. */
  normal(a, b, pose, out) {
    const h = 0.004, da = this.da, db = this.db;
    const a0 = clamp(a - h, da[0], da[1]), a1 = clamp(a + h, da[0], da[1]);
    const b0 = this.wrapB ? b - h : clamp(b - h * db[2], db[0], db[1]);
    const b1 = this.wrapB ? b + h : clamp(b + h * db[2], db[0], db[1]);
    const p0 = this._t0 || (this._t0 = [0, 0, 0]), p1 = this._t1 || (this._t1 = [0, 0, 0]);
    const p2 = this._t2 || (this._t2 = [0, 0, 0]), p3 = this._t3 || (this._t3 = [0, 0, 0]);
    this.pos(a0, b, pose, p0); this.pos(a1, b, pose, p1);
    this.pos(a, b0, pose, p2); this.pos(a, b1, pose, p3);
    const sa = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const sb = [p3[0] - p2[0], p3[1] - p2[1], p3[2] - p2[2]];
    cross(sa, sb, out);
    normalize(out);
    out[0] *= this.sign; out[1] *= this.sign; out[2] *= this.sign;
    return out;
  }
}

/** Petals, sepals and leaves: a swept, cupped, ruffled blade defined in arc-length-like coordinates. */
export class BladeSurface extends Surface {
  constructor(o) {
    super();
    Object.assign(this, { skew: 0, vfold: 0, gamma: 0.9, rowStyle: 'contour', ruffle: { amp: 0, freq: 2, phase: 0 } }, o);
    this.da = [0, 1]; this.db = [-1, 1, 1]; this.wrapB = false;
    const ca = Math.cos(this.alpha), sa = Math.sin(this.alpha);
    this.er = [ca, 0, sa]; this.et = [-sa, 0, ca];
    this.tables = this.cfg.map((c) => this._centerline(c));
    this.sign = 1;
    // Orient the sign so that "front" is the inner (upper) face of the blade.
    const n = [0, 0, 0], p = [0, 0, 0];
    this.pos(0.5, 0.0, 0, p);
    this.normal(0.5, 0.1, 0, n);
    const th = this.cfg[0].phi + this.cfg[0].bend * Math.pow(0.5, this.cfg[0].bendPow);
    const nin = [-Math.cos(th) * this.er[0], Math.sin(th), -Math.cos(th) * this.er[2]];
    if (n[0] * nin[0] + n[1] * nin[1] + n[2] * nin[2] < 0) this.sign = -1;
  }

  _centerline(c) {
    const r = new Float32Array(NS + 1), y = new Float32Array(NS + 1);
    const ds = this.L / NS;
    for (let i = 0; i < NS; i++) {
      const um = (i + 0.5) / NS;
      const th = c.phi + c.bend * Math.pow(um, c.bendPow);
      r[i + 1] = r[i] + ds * Math.sin(th);
      y[i + 1] = y[i] + ds * Math.cos(th);
    }
    return { r, y };
  }

  /** Half-width of the blade at normalised length u. */
  width(u) {
    if (this.shape === 'petal') {
      const g = Math.pow(u, 0.45) * Math.pow(Math.max(0, 1 - Math.pow(u, 2.4)), 0.6) / 0.65;
      return this.W * g * (1 + 0.05 * Math.sin(u * 11 + this.ruffle.phase));
    }
    const s = Math.sin(Math.PI * Math.pow(u, 0.78));
    return this.W * Math.pow(Math.max(0, s), 0.85) * (1 - 0.18 * u);
  }

  kappa(u, pose, rho) {
    const c = this.cfg[pose];
    if (c.wrap) {
      const w = Math.max(this.width(u), 0.03);
      return Math.min(1 / Math.max(rho, 0.07), 2.3 / w);
    }
    return (c.psi * (1 + 0.45 * (1 - u))) / (this.W * 0.9);
  }

  pos(u, v, pose, out) {
    const c = this.cfg[pose], tb = this.tables[pose];
    u = clamp(u, 0, 1);
    const f = u * NS, i = Math.min(Math.floor(f), NS - 1), fr = f - i;
    const cr = tb.r[i] + (tb.r[i + 1] - tb.r[i]) * fr;
    const cy = tb.y[i] + (tb.y[i + 1] - tb.y[i]) * fr;
    const th = c.phi + c.bend * Math.pow(u, c.bendPow);
    const s = Math.sin(th), co = Math.cos(th);
    const w = this.width(u), l = v * w;
    const k = this.kappa(u, pose, Math.hypot(this.B[0], this.B[2]) + cr);
    let lat = l, lift = 0;
    if (k > 1e-3) { const ang = k * l; lat = Math.sin(ang) / k; lift = (1 - Math.cos(ang)) / k; }
    const rv = Math.abs(v);
    const ruf = this.ruffle.amp * (pose === 0 ? 1 : 0.35) * Math.pow(rv, 2.4) *
      Math.sin(this.ruffle.freq * u * TAU + this.ruffle.phase + 1.7 * v);
    const off = lift + this.vfold * Math.abs(l) * (1 - 0.35 * u) + ruf;
    lat += this.skew * this.W * u * u;
    const er = this.er, et = this.et;
    const radial = cr - co * off;
    out[0] = this.B[0] + er[0] * radial + et[0] * lat;
    out[1] = this.B[1] + cy + s * off;
    out[2] = this.B[2] + er[2] * radial + et[2] * lat;
    return out;
  }
}

/** The tapered, gently curving stem: a = height (0 at the flower, 1 at the bottom), b = fraction around. */
export class TubeSurface extends Surface {
  constructor(o) {
    super();
    Object.assign(this, o);
    this.da = [0, 1]; this.db = [0, 1, 1]; this.wrapB = true;
    this.sign = 1;
    const n = [0, 0, 0], p = [0, 0, 0], c = [0, 0, 0];
    this.pos(0.5, 0, 0, p); this.centre(0.5, c);
    this.normal(0.5, 0.0, 0, n);
    if (n[0] * (p[0] - c[0]) + n[1] * (p[1] - c[1]) + n[2] * (p[2] - c[2]) < 0) this.sign = -1;
  }
  centre(h, out) {
    out[0] = 0.34 * Math.sin(1.6 * Math.PI * h) * Math.pow(h, 0.9) * (1 - 0.35 * h);
    out[1] = -this.H * h;
    out[2] = 0.10 * Math.sin(1.2 * Math.PI * h + 0.5) * h;
    return out;
  }
  radius(h) { return 0.074 + 0.03 * h; }
  frame(h, n1, n2) {
    const e = 0.002, a = this.centre(Math.max(0, h - e), [0, 0, 0]), b = this.centre(Math.min(1, h + e), [0, 0, 0]);
    const t = normalize([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const d = t[0];
    n1[0] = 1 - d * t[0]; n1[1] = -d * t[1]; n1[2] = -d * t[2];
    normalize(n1);
    cross(t, n1, n2);
  }
  pos(h, b, _pose, out) {
    const c = this.centre(h, this._c || (this._c = [0, 0, 0]));
    const n1 = this._n1 || (this._n1 = [0, 0, 0]), n2 = this._n2 || (this._n2 = [0, 0, 0]);
    this.frame(h, n1, n2);
    const r = this.radius(h), ang = b * TAU, ca = Math.cos(ang) * r, sa = Math.sin(ang) * r;
    out[0] = c[0] + n1[0] * ca + n2[0] * sa;
    out[1] = c[1] + n1[1] * ca + n2[1] * sa;
    out[2] = c[2] + n1[2] * ca + n2[2] * sa;
    return out;
  }
}
