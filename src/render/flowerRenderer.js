/**
 * GPU side of the flower: ONE instanced draw call for all phrases, ONE depth-only draw call for the shell.
 * No per-phrase meshes, no DOM, no CPU work while the camera moves.
 */
import * as THREE from 'three';
import { MAX_SURFACES, textVertex, textFragment, shellVertex, shellFragment, fillVertex, fillFragment } from './shaders.js';
import { buildShell } from '../flower/shell.js';
import { PETALS } from '../flower/garden.js';

const COLUMNS = 5; // strip columns per phrase (4 bendable segments)

function stripGeometry() {
  const pos = [], idx = [];
  for (let c = 0; c < COLUMNS; c++) {
    const x = -1 + (2 * c) / (COLUMNS - 1);
    pos.push(x, 0.5, 0, x, -0.5, 0);
    if (c < COLUMNS - 1) { const v = c * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export class FlowerRenderer {
  constructor({ garden, layout, atlas, renderer, debugShell = false }) {
    this.garden = garden; this.layout = layout; this.atlas = atlas;
    const { surfaces } = garden;

    const uniforms = {
      uTime: { value: 0 },
      uClock: { value: 0 },
      uMotion: { value: 1 },
      uNeon: { value: 0 }, uWeight: { value: 0 }, uSoft: { value: 0 }, uLeafTint: { value: new THREE.Vector3(1, 1, 1) },
      uToon: { value: 0 }, uOutline: { value: 0 }, uOutlineCol: { value: new THREE.Vector3(.2, .04, .16) }, uDistCol: { value: new THREE.Vector3(.2, .04, .16) }, uHaloCol: { value: new THREE.Vector3(.04, .005, .07) }, uHalo: { value: 1.0 },
      uSweep: { value: new THREE.Vector4(0, 0, 0, 0) }, uSweepR: { value: 0.5 }, uSweepCol: { value: new THREE.Vector3(1, .7, .5) },
      uRip: { value: [new THREE.Vector4(0, 0, 0, -99), new THREE.Vector4(0, 0, 0, -99), new THREE.Vector4(0, 0, 0, -99)] }, uRipScale: { value: 0.3 },
      uP: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
      uCore: { value: new THREE.Vector3(1, .66, .46) }, uRim: { value: new THREE.Vector3(1, .62, .74) },
      uGradeCool: { value: new THREE.Vector3(.72, .84, 1.12) }, uGradeWarm: { value: new THREE.Vector3(1, 1, 1) },
      uHinge: { value: Array.from({ length: MAX_SURFACES }, () => new THREE.Vector3()) },
      uSurf: { value: Array.from({ length: MAX_SURFACES }, () => new THREE.Vector4(-100, 1, 0, 0)) },
      uCamRight: { value: new THREE.Vector3(1, 0, 0) },
      uCamUp: { value: new THREE.Vector3(0, 1, 0) },
      uHover: { value: -1 },
      uEps: { value: layout.em * 0.12 },
      uFade: { value: 1 },
      uLightDir: { value: new THREE.Vector3(-0.45, 0.6, 0.65).normalize() },
      uAtlas: { value: atlas.texture },
      uAtlasSize: { value: new THREE.Vector2(atlas.width, atlas.height) },
      uDebug: { value: debugShell ? 1 : 0 },
      uPetals: { value: PETALS }, uFill: { value: new THREE.Vector3(.34, 0, .6) },
    };
    this.uniforms = uniforms;

    // Per-surface data: hinge point (petal base), bloom schedule and when its depth shell switches on.
    const act = new Float32Array(surfaces.length);
    const { tim } = layout.arrays, sidArr = layout.inst.sid;
    for (let i = 0; i < layout.count; i++) {
      const s = sidArr[i];
      act[s] = Math.max(act[s], tim[i * 4] + tim[i * 4 + 1] * 0.6);
    }
    surfaces.forEach((s, i) => {
      uniforms.uHinge.value[i].set(s.B[0], s.B[1], s.B[2]);
      uniforms.uSurf.value[i].set(s.bloom.start, s.bloom.dur, act[i], 0);
    });

    // Text: instanced bent strips.
    const geo = stripGeometry();
    const A = layout.arrays;
    this.attributes = {};
    for (const key of Object.keys(A)) {
      const attr = new THREE.InstancedBufferAttribute(A[key], 4);
      attr.setUsage(THREE.StaticDrawUsage);
      geo.setAttribute(key, attr);
      this.attributes[key] = attr;
    }
    geo.instanceCount = layout.count;
    this.textMaterial = new THREE.ShaderMaterial({
      uniforms, vertexShader: textVertex, fragmentShader: textFragment,
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    });
    this.text = new THREE.Mesh(geo, this.textMaterial);
    this.text.frustumCulled = false;
    this.text.renderOrder = 2;

    // Shell: invisible depth-only geometry.
    const shell = buildShell(surfaces, 1);
    this.shellData = shell;
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(shell.open, 3));
    sg.setAttribute('posC', new THREE.BufferAttribute(shell.closed, 3));
    sg.setAttribute('sid', new THREE.BufferAttribute(shell.sid, 1));
    sg.setIndex(new THREE.BufferAttribute(shell.index, 1));
    this.shellMaterial = new THREE.ShaderMaterial({
      uniforms, vertexShader: shellVertex, fragmentShader: shellFragment, side: THREE.DoubleSide,
      colorWrite: debugShell, depthWrite: true,
    });
    this.shell = new THREE.Mesh(sg, this.shellMaterial);
    this.shell.frustumCulled = false;
    this.shell.renderOrder = 1;

    // the petals' body: tinted surfaces between the depth shell and the words
    this.fillMaterial = new THREE.ShaderMaterial({
      uniforms, vertexShader: fillVertex, fragmentShader: fillFragment, side: THREE.DoubleSide,
      transparent: true, depthWrite: false, depthTest: true,
    });
    this.fill = new THREE.Mesh(sg, this.fillMaterial);
    this.fill.frustumCulled = false;
    this.fill.renderOrder = 1.5;

    this.group = new THREE.Group();
    this.group.add(this.shell, this.fill, this.text);
    atlas.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  update(time, camera, clock = 0) {
    this.uniforms.uTime.value = time;
    this.uniforms.uClock.value = clock;
    camera.matrixWorld.extractBasis(this._r || (this._r = new THREE.Vector3()), this._u || (this._u = new THREE.Vector3()), this._z || (this._z = new THREE.Vector3()));
    this.uniforms.uCamRight.value.copy(this._r);
    this.uniforms.uCamUp.value.copy(this._u);
  }

  setHover(index) { this.uniforms.uHover.value = index; }
  setFade(f) { this.uniforms.uFade.value = f; }

  /**
   * Pick nine "hero" phrases for the opening drift. They are real instances of the flower, so they travel to
   * their true petal positions. `offset` rotates the choice on every replay.
   */
  setHeroes(base, anchorsFor) {
    const { inst, arrays } = this.layout;
    const { tim, fl } = arrays;
    if (this._heroes) for (const i of this._heroes) tim[i * 4 + 2] = 0;
    const heroes = [];
    const nLang = this.atlas.info.length;
    for (let k = 0; k < 9; k++) {
      const phrase = (k + base) % nLang;
      const a = anchorsFor(k);
      let best = -1, bd = Infinity;
      for (let i = 0; i < this.layout.count; i++) {
        if (inst.phrase[i] !== phrase || inst.expo[i] < 0.8 || inst.sid[i] >= PETALS || inst.face[i] !== 1) continue;
        const dx = inst.center[i * 3] - a.target[0], dy = inst.center[i * 3 + 1] - a.target[1], dz = inst.center[i * 3 + 2] - a.target[2];
        const d = dx * dx + dy * dy + dz * dz;
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) continue;
      tim[best * 4 + 2] = 1;
      tim[best * 4] = 3.0 + 0.32 * k; tim[best * 4 + 1] = 3.6; // heroes set off early and travel gracefully
      fl[best * 4] = a.start[0]; fl[best * 4 + 1] = a.start[1]; fl[best * 4 + 2] = a.start[2];
      const cellW = this.atlas.info[phrase].cellW * this.layout.em;
      fl[best * 4 + 3] = a.width / cellW;
      heroes.push(best);
    }
    this._heroes = heroes;
    this.attributes.tim.needsUpdate = true;
    this.attributes.fl.needsUpdate = true;
  }

  dispose() {
    this.text.geometry.dispose(); this.shell.geometry.dispose();
    this.textMaterial.dispose(); this.shellMaterial.dispose(); this.fillMaterial.dispose(); this.atlas.texture.dispose();
  }
}
