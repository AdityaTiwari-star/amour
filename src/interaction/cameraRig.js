/**
 * Damped orbit / pan / zoom camera. Zoom is a TRUE dolly of a perspective camera: the flower is never scaled or
 * re-laid-out, the camera simply moves closer, so petals, curvature and typography stay one continuous object.
 *   zoom 1×  = the framing that shows the whole plant   ·   zoom 30× = macro, about 1/30 of that distance
 */
import * as THREE from 'three';

export const MAX_ZOOM = 30;
export const FRAME = { cy: -0.5, halfH: 1.72, halfW: 1.55 };
export const HOME_EL = 0.46;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.cur = { az: 1.4, el: 0.3, dist: 10, t: new THREE.Vector3(0, FRAME.cy, 0) };
    this.goal = { az: 1.4, el: 0.3, dist: 10, t: new THREE.Vector3(0, FRAME.cy, 0) };
    this.baseDist = 10;
    this.aspect = 1;
    this.vel = { az: 0, el: 0 };
    this.rate = 9;
    this.collide = true; // user-driven moves are kept out of the petals; scripted glides (reset, tour) are not
    this.minDist = 0.3;
  }

  /** Distance that frames the whole plant for the current aspect ratio. */
  resize(aspect) {
    this.aspect = aspect;
    const th = Math.tan((this.camera.fov * Math.PI) / 360);
    this.baseDist = Math.max(FRAME.halfH / th, FRAME.halfW / (th * aspect)) * 1.02;
    this.minDist = this.baseDist / MAX_ZOOM;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  get zoom() { return this.baseDist / this.cur.dist; }
  get goalZoom() { return this.baseDist / this.goal.dist; }
  homePose() { return { az: this.goal.az, el: HOME_EL, dist: this.baseDist, t: new THREE.Vector3(0, FRAME.cy, 0) }; }

  setPose(p, both = true) {
    this.cur.az = p.az; this.cur.el = p.el; this.cur.dist = p.dist; this.cur.t.copy(p.t);
    if (both) { this.goal.az = p.az; this.goal.el = p.el; this.goal.dist = p.dist; this.goal.t.copy(p.t); }
    this.apply();
  }
  setGoal(p) { Object.assign(this.goal, { az: p.az, el: p.el, dist: p.dist }); this.goal.t.copy(p.t); }

  orbit(dAz, dEl) {
    this.goal.az += dAz; this.goal.el = clamp(this.goal.el + dEl, -0.55, 1.45);
    this.vel.az = dAz; this.vel.el = dEl;
  }

  /** world units per screen pixel at the current distance */
  worldPerPixel(h) { return (2 * this.cur.dist * Math.tan((this.camera.fov * Math.PI) / 360)) / h; }

  pan(dx, dy, h) {
    const k = this.worldPerPixel(h), c = this.camera;
    const r = new THREE.Vector3(), u = new THREE.Vector3(), z = new THREE.Vector3();
    c.matrixWorld.extractBasis(r, u, z);
    const d = r.multiplyScalar(-dx * k).add(u.multiplyScalar(dy * k));
    this.goal.t.add(d); this.cur.t.add(d);
    this.clampTarget(this.goal.t); this.clampTarget(this.cur.t);
  }

  clampTarget(t) {
    t.x = clamp(t.x, -2.6, 2.6); t.y = clamp(t.y, -4.2, 2.2); t.z = clamp(t.z, -2.6, 2.6);
  }

  /** Dolly towards/away from `anchor` (a world point under the cursor) so that point keeps its screen position. */
  zoomAt(factor, anchor) {
    const g = this.goal;
    const nd = clamp(g.dist / factor, this.minDist, this.baseDist);
    const k = nd / g.dist;
    if (anchor) g.t.sub(anchor).multiplyScalar(k).add(anchor);
    g.dist = nd;
    this.clampTarget(g.t);
  }

  update(dt, collider) {
    const a = 1 - Math.exp(-dt * this.rate);
    const c = this.cur, g = this.goal;
    // inertia after a drag
    if (Math.abs(this.vel.az) + Math.abs(this.vel.el) > 1e-5 && !this.dragging) {
      g.az += this.vel.az; g.el = clamp(g.el + this.vel.el, -0.55, 1.45);
      const f = Math.pow(0.0025, dt); this.vel.az *= f; this.vel.el *= f;
    }
    const prev = { az: c.az, el: c.el, dist: c.dist, t: c.t.clone() };
    const prevPos = this.camera.position.clone();
    c.az += (g.az - c.az) * a; c.el += (g.el - c.el) * a;
    c.dist = Math.exp(Math.log(c.dist) + (Math.log(g.dist) - Math.log(c.dist)) * a);
    c.t.lerp(g.t, a);
    this.apply();
    if (collider && this.collide) this.avoidPetals(collider, prev, prevPos);
  }

  /** Never let the camera tunnel through a petal: reject steps that cross the shell and keep a small clearance. */
  avoidPetals(rc, prev, prevPos) {
    const cam = this.camera.position;
    const dir = cam.clone().sub(prevPos), len = dir.length();
    if (len > 1e-6) {
      dir.divideScalar(len);
      if (rc.cast(prevPos.toArray(), dir.toArray(), len + 0.03)) {
        this.cur.az = prev.az; this.cur.el = prev.el; this.cur.dist = prev.dist; this.cur.t.copy(prev.t);
        Object.assign(this.goal, { az: prev.az, el: prev.el, dist: prev.dist }); this.goal.t.copy(prev.t);
        this.vel.az = this.vel.el = 0;
        this.apply();
        return;
      }
    }
    const fwd = this.cur.t.clone().sub(cam).normalize();
    const hit = rc.cast(cam.toArray(), fwd.toArray(), 0.05);
    if (hit) {
      const push = 0.05 - hit.t;
      this.cur.dist += push; this.goal.dist = Math.max(this.goal.dist, this.cur.dist);
      this.apply();
    }
  }

  apply() {
    const { az, el, dist, t } = this.cur;
    const ce = Math.cos(el);
    this.camera.position.set(t.x + Math.sin(az) * ce * dist, t.y + Math.sin(el) * dist, t.z + Math.cos(az) * ce * dist);
    this.camera.near = Math.max(0.004, dist * 0.02);
    this.camera.far = 80;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(t);
    this.camera.updateMatrixWorld(true);
  }
}
