import './style.css';
import * as THREE from 'three';
import { LANGUAGES, DEDICATION } from './data/languages.js';
import { loadUiFont } from './text/fonts.js';
import { buildAtlas } from './text/sdfAtlas.js';
import { buildGarden, PETALS } from './flower/garden.js';
import { computeExposure } from './flower/exposure.js';
import { layoutFlower } from './flower/layout.js';
import { ShellRaycaster } from './flower/shell.js';
import { FlowerRenderer } from './render/flowerRenderer.js';
import { createBackdrop } from './render/backdrop.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { THEMES, ThemeController } from './themes.js';
import { createNameParticles } from './render/nameParticles.js';
import { createParticles } from './render/particles.js';
import { CameraRig, MAX_ZOOM, FRAME, HOME_EL } from './interaction/cameraRig.js';
import { initShare, drawCaption } from './share.js';
import { QUOTES } from './data/quotes.js';
import { DURATION, STAGES, timelinePose, stageIndex, stageProgress } from './timeline.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer:coarse), (max-width:700px)').matches;
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
const PRESETS = { mobile: 9600, desktop: 17000, high: 22186 };
const quality = params.get('quality') || (coarse ? 'mobile' : 'desktop');
const BUDGET = PRESETS[quality] || PRESETS.desktop;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function fallback(msg) {
  document.body.insertAdjacentHTML('beforeend', `<div class="fallback">${msg}</div>`);
  $('#loader')?.remove();
}

async function boot() {
  const canvas = $('#scene');
  const gl = canvas.getContext('webgl2', { antialias: !coarse, alpha: true, powerPreference: 'high-performance' });
  if (!gl) return fallback('Amour needs WebGL 2 to bloom.<br/>Please try a recent browser.');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true });
  renderer.setClearColor(0x000000, 0);
  let pixelRatio = Math.min(devicePixelRatio, coarse ? 1.75 : 2);
  renderer.setPixelRatio(pixelRatio);

  const bar = $('#loader b');
  const progress = (f) => { bar.style.width = `${Math.round(f * 100)}%`; };
  await loadUiFont();

  // 1 ─ typography atlas (browser-shaped text → SDF + coverage)
  const maxTex = renderer.capabilities.maxTextureSize;
  const atlas = await buildAtlas(LANGUAGES, {
    emPx: coarse ? 64 : 96,
    maxWidth: Math.min(coarse ? 2048 : 4096, maxTex),
    maxHeight: Math.min(coarse ? 4096 : 4096, maxTex),
    onProgress: (f) => progress(f * 0.7),
  });
  // 2 ─ geometry, visibility, layout
  await new Promise((r) => setTimeout(r, 0));
  const garden = buildGarden();
  const exposure = computeExposure(garden.surfaces); progress(0.8);
  await new Promise((r) => setTimeout(r, 0));
  const layout = layoutFlower(garden, atlas, exposure, { budget: BUDGET, em0: 0.02 }); progress(0.95);

  // 3 ─ scene
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.01, 80);
  const rig = new CameraRig(camera);
  const flower = new FlowerRenderer({ garden, layout, atlas, renderer, debugShell: params.has('shell') });
  scene.add(flower.group);
  const backdrop = createBackdrop();
  scene.add(backdrop.object);
  // bloom: lets bright words and glints throw a halo (skipped on weak devices or with ?bloom=0)
  let bloomOn = params.get('bloom') !== '0';
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), coarse ? 0.38 : 0.5, 0.65, 0.62);
  composer.addPass(bloom);
  const BLOOM_BASE = coarse ? 0.38 : 0.5;
  const draw = () => { backdrop.render(renderer); if (bloomOn) composer.render(); else renderer.render(scene, camera); };
  let bgScale = 0.75;
  const dust = createParticles(coarse ? 120 : 260, reduced);
  scene.add(dust.object);
  const caster = new ShellRaycaster(flower.shellData);
  const nameFx = createNameParticles();
  scene.add(nameFx.object);
  const sealEl = $('#seal');
  const burst = { k: 99 };   // seconds into a name burst (a replay of the finale after the dedication is edited)

  // colour themes (?theme=<id>, remembered between visits, T cycles); first-time visitors get Spirit Train
  const themes = new ThemeController({ dustMaterial: dust.material, flowerUniforms: flower.uniforms, backdropUniforms: backdrop.material.uniforms, dustUniforms: dust.material.uniforms, bloom, bloomBase: BLOOM_BASE });
  {
    let want = params.get('theme'); try { want ||= localStorage.getItem('amour.theme'); } catch {}
    const find = (id) => THEMES.findIndex((x) => x.id === id);
    themes.set(find(want) < 0 ? find('train') : find(want), true);
  }
  const themeLabel = $('#themeName'); let themeTimer = 0;
  const looksEl = $('#looks'), themeBtn = $('#theme'), hintEl = $('#lookHint');
  let lastGroup = '';
  looksEl.innerHTML = THEMES.map((th, i) => {
    const head = th.group !== lastGroup ? `<div class="grp">${th.group}</div>` : ''; lastGroup = th.group;
    return head + `
    <button class="look" role="menuitemradio" aria-checked="false" data-i="${i}" title="${th.name}">
      <span class="sw" style="background:${th.sw[0]}"><i style="left:50%;top:-30%;width:90%;height:150%;margin-left:-45%;background:${th.sw[1]}"></i><i style="right:10%;bottom:14%;width:22%;height:46%;background:${th.sw[2]}"></i>${i < 9 ? `<span class="num">${i + 1}</span>` : ''}</span>
      <span class="nm">${th.name}</span><span class="ds">${th.desc}</span>
    </button>`;
  }).join('') + '<div class="foot">Press T to cycle · 1–9 to jump</div>';
  const looks = [...looksEl.querySelectorAll('.look')];
  function markLook() { looks.forEach((b, i) => b.setAttribute('aria-checked', String(i === themes.index))); }
  function chooseLook(i, announce = true) {
    themes.set(i);
    const th = themes.theme;
    try { localStorage.setItem('amour.theme', th.id); } catch { /* private mode */ }
    markLook(); logoFlare();
    if (announce) {
      themeLabel.textContent = th.name; themeLabel.classList.add('show');
      clearTimeout(themeTimer); themeTimer = setTimeout(() => themeLabel.classList.remove('show'), 1600);
    }
    hideHint();
  }
  function setPanel(open) {
    if (open) { looksEl.hidden = false; requestAnimationFrame(() => looksEl.classList.add('open')); }
    else { looksEl.classList.remove('open'); setTimeout(() => { if (!looksEl.classList.contains('open')) looksEl.hidden = true; }, 320); }
    themeBtn.setAttribute('aria-expanded', String(open)); themeBtn.setAttribute('aria-pressed', String(open));
    if (open) hideHint();
  }
  const panelOpen = () => looksEl.classList.contains('open');
  function hideHint() { hintEl.classList.remove('show'); themeBtn.classList.remove('nudge'); try { localStorage.setItem('amour.hint', '1'); } catch { /* ignore */ } setTimeout(() => (hintEl.hidden = true), 600); }
  themeBtn.addEventListener('click', (e) => { e.stopPropagation(); setPanel(!panelOpen()); });
  looksEl.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('.look'); if (b) { chooseLook(+b.dataset.i); if (coarse) setPanel(false); } });
  document.addEventListener('pointerdown', (e) => { if (panelOpen() && !looksEl.contains(e.target) && e.target !== themeBtn && !themeBtn.contains(e.target)) setPanel(false); });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.isContentEditable) return;
    if (e.key === 'Escape' && panelOpen()) { setPanel(false); themeBtn.focus(); return; }
    if (e.key === 't' || e.key === 'T') chooseLook(themes.index + 1);
    else if (/^[1-9]$/.test(e.key) && +e.key <= THEMES.length) chooseLook(+e.key - 1);
    else if (panelOpen() && (e.key === 'ArrowDown' || e.key === 'ArrowRight')) { e.preventDefault(); const j = (looks.indexOf(document.activeElement) + 1) % looks.length; looks[j].focus(); }
    else if (panelOpen() && (e.key === 'ArrowUp' || e.key === 'ArrowLeft')) { e.preventDefault(); const j = (looks.indexOf(document.activeElement) - 1 + looks.length) % looks.length; looks[j].focus(); }
  });
  markLook();
  let hintShown = false;
  function maybeHint(t) {
    if (hintShown || t < 20 || reduced) return;
    let seen = false; try { seen = !!localStorage.getItem('amour.hint'); } catch { /* ignore */ }
    hintShown = true; if (seen) return;
    hintEl.hidden = false; requestAnimationFrame(() => hintEl.classList.add('show')); themeBtn.classList.add('nudge');
    setTimeout(hideHint, 7000);
  }

  // per-surface instance lists (used for hover / tap picking)
  const bySurface = garden.surfaces.map(() => []);
  for (let i = 0; i < layout.count; i++) bySurface[layout.inst.sid[i]].push(i);

  // ── state ───────────────────────────────────────────────────────────────
  const state = { t: reduced ? DURATION : 0, playing: !reduced, mode: 'timeline', tour: false, tourIdx: 0, tourClock: 0, idle: 99, heroOffset: 0, spin: 0, langBase: 0, lang: -1 };
  const ui = { nav: $('nav'), toggle: $('#toggle'), reset: $('#reset'), tourBtn: $('#tour'), footer: $('footer'), spans: [...document.querySelectorAll('footer span')], ded: $('#dedication'), seal: $('#seal'), zoomRead: $('#zoomRead'), tip: $('#tip') };

  const mark = $('#mark');
  for (let i = 0; i < 8; i++) mark.innerHTML += `<g transform="rotate(${45 * i})"><ellipse cy="-8" rx="5" ry="10" style="--k:${i}"/></g>`;
  mark.innerHTML += '<circle class="heart" r="2.2"/>';
  const logoEl = $('#logo');
  // replay the logo's entrance (used when the look changes)
  function logoFlare() { logoEl.classList.remove('flare'); void logoEl.offsetWidth; logoEl.classList.add('flare'); }
  logoEl.addEventListener('click', logoFlare);

  // dedication (customisable: ?dedication=…, or click it once the rose has bloomed)
  const saved = (() => { try { return localStorage.getItem('amour.dedication'); } catch { return null; } })();
  const received = { to: (params.get('to') || '').slice(0, 40), from: (params.get('from') || '').slice(0, 40) };
  const isGift = !!(received.to || received.from);
  ui.ded.textContent = (params.get('dedication') || (isGift ? '' : saved) || (received.to ? `For ${received.to}` : DEDICATION)).slice(0, 120);
  { const l = parseInt(params.get('lang') || '', 10); if (l >= 0 && l < atlas.info.length) { state.langBase = l; state.lang = l; } }

  // the size everything renders at: the window, or a fixed size while a video / postcard is being made
  const view = { w: innerWidth, h: innerHeight };
  let rec = null;   // a video export in progress
  function resize() {
    renderer.setSize(view.w, view.h, false);
    composer.setPixelRatio(pixelRatio); composer.setSize(view.w, view.h); backdrop.resize(renderer, bgScale);
    backdrop.material.uniforms.uAspect.value = view.w / view.h;
    rig.resize(view.w / view.h);
    dust.material.uniforms.uScale.value = pixelRatio;
  }
  addEventListener('resize', () => { if (rec) return; view.w = innerWidth; view.h = innerHeight; resize(); nameFx.setText(ui.ded); if (state.mode === 'timeline') applyTimelineCamera(); });

  // ── hero phrases for the opening drift (positions in front of the very first camera view) ───────────
  const FO = [[0, 0], [.49, .4], [-.56, -.32], [-.36, .56], [.42, -.57], [-.64, .17], [.68, -.12], [.06, -.69], [-.03, .71]];
  function placeHeroes() {
    const cam0 = camera.clone();
    const p0 = timelinePose(0, rig.baseDist);
    const save = { ...rig.cur, t: rig.cur.t.clone() };
    rig.setPose(p0, false);
    const cam = rig.camera;
    const r = new THREE.Vector3(), u = new THREE.Vector3(), z = new THREE.Vector3();
    cam.matrixWorld.extractBasis(r, u, z);
    const fov = Math.tan((cam.fov * Math.PI) / 360);
    const depth = (k) => 3.4 + (k % 3) * 1.0 + (k === 0 ? 0 : 0.4);
    const half = (k) => { const D = depth(k), hh = D * fov; return [D, hh, hh * cam.aspect]; };
    const starts = FO.map(([x, y], k) => { const [D, hh, hw] = half(k); return cam.position.clone().addScaledVector(z, -D).addScaledVector(r, x * hw * 0.88).addScaledVector(u, y * hh * 0.8); });
    rig.setPose(save, false);
    flower.setHeroes(state.heroOffset * 9 + state.langBase, (k) => ({
      start: starts[k].toArray(),
      width: (k === 0 ? 0.52 : 0.34) * half(k)[2] * (cam.aspect < 0.8 ? 1.25 : 1),
      target: [Math.cos(k * 0.7 + 0.4) * 0.85, 0.05 + 0.18 * Math.sin(k), Math.sin(k * 0.7 + 0.4) * 0.85],
    }));
    void cam0;
  }

  function applyTimelineCamera() { rig.setPose(timelinePose(state.t, rig.baseDist)); }

  // ── interaction ─────────────────────────────────────────────────────────
  const interactive = () => state.t >= 16;
  const ray = new THREE.Vector3();
  function rayFrom(cx, cy) {
    const x = (cx / innerWidth) * 2 - 1, y = -(cy / innerHeight) * 2 + 1;
    ray.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
    return { o: camera.position.toArray(), d: ray.toArray() };
  }
  function pick(cx, cy) {
    const r = rayFrom(cx, cy);
    const hit = caster.cast(r.o, r.d, 60);
    if (!hit) return null;
    return { ...hit, r, point: new THREE.Vector3(r.o[0] + r.d[0] * hit.t, r.o[1] + r.d[1] * hit.t, r.o[2] + r.d[2] * hit.t) };
  }
  function anchorFor(cx, cy) {
    const h = pick(cx, cy);
    if (h) return h.point;
    const r = rayFrom(cx, cy), f = new THREE.Vector3(); camera.getWorldDirection(f);
    const o = camera.position, d = new THREE.Vector3(...r.d);
    const tt = rig.cur.t.clone().sub(o).dot(f) / d.dot(f);
    return o.clone().addScaledVector(d, tt);
  }

  /** the phrase under a screen position, found on the open-pose shell */
  function pickPhrase(cx, cy) {
    const h = pick(cx, cy);
    if (!h) return -1;
    const { oB, oT, oQ, oN } = layout.arrays;
    let best = -1, bs = 1.0;
    for (const i of bySurface[h.sid]) {
      const o = i * 4;
      if (-(oN[o] * h.r.d[0] + oN[o + 1] * h.r.d[1] + oN[o + 2] * h.r.d[2]) < 0.02) continue;
      const dx = h.point.x - oB[o], dy = h.point.y - oB[o + 1], dz = h.point.z - oB[o + 2];
      const tl = Math.hypot(oT[o], oT[o + 1], oT[o + 2]);
      const tx = oT[o] / tl, ty = oT[o + 1] / tl, tz = oT[o + 2] / tl;
      const px = (dx * tx + dy * ty + dz * tz) / tl;
      if (Math.abs(px) > 1) continue;
      const ux = oN[o + 1] * tz - oN[o + 2] * ty, uy = oN[o + 2] * tx - oN[o] * tz, uz = oN[o] * ty - oN[o + 1] * tx;
      const py = (dx * ux + dy * uy + dz * uz - oQ[o + 3]) / (oT[o + 3] / 2);
      if (Math.abs(py) > 1) continue;
      const s = Math.max(Math.abs(px), Math.abs(py));
      if (s < bs) { bs = s; best = i; }
    }
    return best;
  }

  function takeControl() {
    if (state.mode === 'timeline') {
      state.mode = 'free';
      rig.setPose({ az: rig.cur.az, el: rig.cur.el, dist: rig.cur.dist, t: rig.cur.t.clone() });
    }
    if (state.tour) stopTour();
    rig.collide = true;
    state.idle = 0;
  }

  const pointers = new Map();
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!interactive()) return;
    takeControl();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag = { x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: 0, button: e.button, shift: e.shiftKey, pinch: pointers.size === 2 };
    rig.dragging = true; rig.vel.az = rig.vel.el = 0; rig.rate = 9;
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && interactive()) hoverAt(e.clientX, e.clientY);
      return;
    }
    const prev = pointers.get(e.pointerId);
    const cur = { x: e.clientX, y: e.clientY };
    if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)[1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(cur.x - other.x, cur.y - other.y);
      const mx = (cur.x + other.x) / 2, my = (cur.y + other.y) / 2, pmx = (prev.x + other.x) / 2, pmy = (prev.y + other.y) / 2;
      if (d0 > 4) rig.zoomAt(d1 / d0, anchorFor(mx, my));
      rig.pan(mx - pmx, my - pmy, innerHeight);
      drag.moved += 10; state.idle = 0;
    } else {
      const dx = cur.x - prev.x, dy = cur.y - prev.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      const panMode = (rig.goalZoom > 1.2) !== (drag.shift || drag.button === 2);
      if (panMode) rig.pan(dx, dy, innerHeight);
      else rig.orbit(-dx * 0.0062, dy * 0.0048);
      state.idle = 0;
    }
    pointers.set(e.pointerId, cur);
  });
  const endPointer = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (!pointers.size) {
      rig.dragging = false; canvas.style.cursor = 'default';
      if (drag && drag.moved < 6 && performance.now() - drag.t0 < 400 && e.type === 'pointerup') tapAt(e.clientX, e.clientY);
      drag = null;
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('wheel', (e) => {
    if (!interactive()) return;
    e.preventDefault();
    takeControl();
    const unit = e.deltaMode === 1 ? 0.05 : e.deltaMode === 2 ? 0.5 : 0.0017;
    const k = Math.exp(-e.deltaY * unit * (e.ctrlKey ? 4.5 : 1));
    rig.rate = 9;
    rig.zoomAt(k, anchorFor(e.clientX, e.clientY));
  }, { passive: false });

  canvas.addEventListener('dblclick', (e) => {
    if (!interactive()) return;
    takeControl();
    if (rig.goalZoom > 3) return goHome();
    const h = pick(e.clientX, e.clientY);
    if (!h) return;
    // face the petal: blend the surface normal (towards the viewer) with the current direction
    let n = new THREE.Vector3(...h.n).normalize();
    if (n.dot(new THREE.Vector3(...h.r.d)) > 0) n.negate();
    const cur = new THREE.Vector3(Math.sin(rig.cur.az) * Math.cos(rig.cur.el), Math.sin(rig.cur.el), Math.cos(rig.cur.az) * Math.cos(rig.cur.el));
    const d = n.multiplyScalar(0.55).add(cur.multiplyScalar(0.45)).normalize();
    rig.rate = 3.2; rig.collide = false;
    rig.setGoal({ az: Math.atan2(d.x, d.z), el: clamp(Math.asin(d.y), -0.2, 1.3), dist: rig.baseDist / 7, t: h.point });
  });

  function goHome() {
    rig.rate = 3.4; rig.collide = false;
    const h = rig.homePose();
    // choose the nearest equivalent azimuth so the flower does not spin backwards
    h.az = rig.cur.az;
    rig.setGoal(h); rig.vel.az = rig.vel.el = 0;
  }
  ui.reset.addEventListener('click', () => { takeControl(); goHome(); });

  // hover glow + tap tooltip
  let hoverIdx = -1, hoverReq = 0, lastMove = null, tipTimer = 0;
  function hoverAt(x, y) {
    lastMove = [x, y];
    if (hoverReq) return;
    hoverReq = requestAnimationFrame(() => {
      hoverReq = 0;
      if (lastMove && interactive() && !reduced) rippleAt(lastMove[0], lastMove[1], false);
      if (!lastMove || rig.zoom < 1.5) { setHover(-1); return; }
      const i = pickPhrase(lastMove[0], lastMove[1]);
      setHover(i);
    });
  }
  function setHover(i) {
    if (i === hoverIdx) return;
    hoverIdx = i; flower.setHover(i);
    canvas.style.cursor = i >= 0 ? 'pointer' : 'default';
  }
  // hover ripples (ring buffer of 3): spawn where the cursor touches the rose, spaced out in space and time
  let ripI = 0, ripLast = -9, ripPos = null;
  function rippleAt(x, y, strong) {
    const h = pick(x, y);
    if (!h) { ripPos = null; return; }
    const now = performance.now() / 1000;
    const s = clamp(0.55 / Math.pow(rig.zoom, 0.85), 0.03, 0.6);
    if (!strong && ripPos && (now - ripLast < 0.22 || ripPos.distanceTo(h.point) < s * 0.7)) return;
    ripPos = h.point; ripLast = now;
    flower.uniforms.uRip.value[ripI].set(h.point.x, h.point.y, h.point.z, lastClock);
    flower.uniforms.uRipScale.value = strong ? s * 1.5 : s;
    ripI = (ripI + 1) % 3;
  }
  function tapAt(x, y) {
    if (!reduced) rippleAt(x, y, true);
    const i = pickPhrase(x, y);
    setHover(i);
    clearTimeout(tipTimer);
    if (i < 0) { ui.tip.classList.remove('on'); return; }
    const info = atlas.info[layout.inst.phrase[i]];
    state.lang = layout.inst.phrase[i];
    ui.tip.textContent = info.name;
    ui.tip.style.left = `${clamp(x, 60, innerWidth - 60)}px`; ui.tip.style.top = `${y}px`;
    ui.tip.classList.add('on');
    tipTimer = setTimeout(() => ui.tip.classList.remove('on'), 2400);
  }

  // macro tour: a slow glide over the curved petals, language by language
  let waypoints = null;
  function buildWaypoints() {
    const { inst } = layout, { oN } = layout.arrays, list = [];
    for (let j = 0; j < 14; j++) {
      const th = j * 2.399963, ring = 0.55 + 0.4 * ((j * 7) % 5) / 4;
      const target = [Math.cos(th) * ring, 0.1 + 0.25 * (j % 3), Math.sin(th) * ring];
      let best = -1, bd = Infinity;
      for (let i = 0; i < layout.count; i++) {
        if (inst.sid[i] >= PETALS || inst.expo[i] < 0.8) continue;
        const dx = inst.center[i * 3] - target[0], dy = inst.center[i * 3 + 1] - target[1], dz = inst.center[i * 3 + 2] - target[2];
        const dd = dx * dx + dy * dy + dz * dz;
        if (dd < bd) { bd = dd; best = i; }
      }
      if (best < 0) continue;
      const c = [inst.center[best * 3], inst.center[best * 3 + 1], inst.center[best * 3 + 2]];
      const n = new THREE.Vector3(oN[best * 4], oN[best * 4 + 1], oN[best * 4 + 2]);
      const out = new THREE.Vector3(c[0], 0, c[2]).normalize();
      const d = n.multiplyScalar(0.7).addScaledVector(out, 0.5).add(new THREE.Vector3(0, 0.35, 0)).normalize();
      list.push({ az: Math.atan2(d.x, d.z), el: clamp(Math.asin(d.y), 0.05, 1.2), dist: rig.baseDist / 10, t: new THREE.Vector3(...c) });
    }
    return list;
  }
  function startTour() {
    if (!interactive()) return;
    takeControl();
    waypoints ||= buildWaypoints();
    state.tour = true; state.tourIdx = 0; state.tourClock = 0;
    ui.tourBtn.setAttribute('aria-pressed', 'true');
    rig.rate = 1.7; rig.collide = false;
    rig.setGoal(waypoints[0]);
  }
  function stopTour() {
    state.tour = false; ui.tourBtn.setAttribute('aria-pressed', 'false'); rig.rate = 9;
  }
  ui.tourBtn.addEventListener('click', () => (state.tour ? (stopTour(), goHome()) : startTour()));

  // ── pictures and video ──────────────────────────────────────────────────
  const capStyle = () => {
    const cs = getComputedStyle(ui.ded), th = themes.theme;
    return { font: cs.fontFamily, fontStyle: cs.fontStyle, fontWeight: cs.fontWeight, color: cs.color, light: !!th.light && th.id !== 'anime', anime: th.id === 'anime', accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#fe5689' };
  };
  const download = (blob, name) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  /** render at a fixed size and hand back a 2D canvas; the live view is restored afterwards */
  function withView(W, H, fn) {
    const old = { w: view.w, h: view.h, pr: pixelRatio, bg: bgScale };
    view.w = W; view.h = H; pixelRatio = 1; bgScale = 0.75; renderer.setPixelRatio(1); resize();
    try { return fn(); } finally {
      view.w = old.w; view.h = old.h; pixelRatio = old.pr; bgScale = old.bg; renderer.setPixelRatio(pixelRatio); resize();
    }
  }
  function clampSize(W, H) { const k = Math.min(1, maxTex / Math.max(W, H)); return [Math.round(W * k), Math.round(H * k)]; }
  /** the finished rose, framed at home, at W×H */
  function renderFinale(W, H) {
    [W, H] = clampSize(W, H);
    const sv = { t: state.t, mode: state.mode, cur: { az: rig.cur.az, el: rig.cur.el, dist: rig.cur.dist, t: rig.cur.t.clone() }, goal: { az: rig.goal.az, el: rig.goal.el, dist: rig.goal.dist, t: rig.goal.t.clone() } };
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    withView(W, H, () => {
      state.t = DURATION; state.mode = 'free';
      rig.setPose({ az: sv.cur.az, el: HOME_EL, dist: rig.baseDist, t: new THREE.Vector3(0, FRAME.cy, 0) });
      updateVisuals(0, performance.now(), true); draw();
      out.getContext('2d').drawImage(canvas, 0, 0, W, H);
    });
    state.t = sv.t; state.mode = sv.mode;
    rig.setPose(sv.cur, false); rig.goal.az = sv.goal.az; rig.goal.el = sv.goal.el; rig.goal.dist = sv.goal.dist; rig.goal.t.copy(sv.goal.t);
    return out;
  }
  // Save image: exactly what is on screen, with the dedication once it has appeared
  function saveImage() {
    const w0 = innerWidth, h0 = innerHeight;
    const scale = Math.min(3, 4096 / Math.max(w0, h0), maxTex / Math.max(w0, h0));
    const W = Math.round(w0 * scale), H = Math.round(h0 * scale);
    const op = parseFloat(ui.ded.style.opacity || '0');
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    withView(W, H, () => { draw(); out.getContext('2d').drawImage(canvas, 0, 0, W, H); });
    if (op > 0.05) drawCaption(out.getContext('2d'), W, H, { text: ui.ded.textContent.trim(), alpha: op, fs: parseFloat(getComputedStyle(ui.ded).fontSize) * scale, cy: H - (h0 * 0.07 + parseFloat(getComputedStyle(ui.ded).fontSize) * 0.6) * scale, ...capStyle() });
    out.toBlob((b) => download(b, 'amour.png'));
  }

  /** a framed postcard (4:5): the rose, then the message and who it is from */
  function makePostcard(o) {
    const W = 1600, H = 2000, M = 84;
    const rose = renderFinale(W - 2 * M, Math.round((H - 2 * M) * 0.76));
    const st = capStyle();
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const paper = st.light ? '#f6eee2' : '#0b0710';
    x.fillStyle = paper; x.fillRect(0, 0, W, H);
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.18)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.drawImage(rose, M, M);
    x.strokeStyle = st.accent; x.globalAlpha = 0.55; x.lineWidth = 3; x.strokeRect(M - 14, M - 14, W - 2 * M + 28, rose.height + 28); x.globalAlpha = 1;
    const ink = st.light ? '#2b1424' : '#ffe6ef', soft = st.light ? '#7a4a6e' : '#d9a9bd';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const y0 = M + rose.height + 28;
    if (o.to) { x.font = `italic 400 44px ${st.font}`; x.fillStyle = soft; x.fillText(`for ${o.to}`, W / 2, y0 + 70); }
    drawCaption(x, W, H, { text: o.text, alpha: 1, fs: 76, cy: y0 + (o.to ? 175 : 150), ...st, color: ink, glow: false, maxW: W * 0.82 });
    if (o.from) { x.font = `italic 400 46px ${st.font}`; x.fillStyle = soft; x.fillText(`— ${o.from}`, W / 2, y0 + (o.to ? 275 : 255)); }
    x.font = `400 24px ${st.font}`; x.fillStyle = soft; x.globalAlpha = 0.8; x.letterSpacing = '9px';
    x.fillText('A ROSE OF “I LOVE YOU” IN 117 LANGUAGES', W / 2, H - 58);
    return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
  }

  /** a story-sized video of the 20-second bloom, ending on the message */
  function recordVideo(o) {
    if (rec) return null;
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
    const mime = [o.mime, 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => m && MediaRecorder.isTypeSupported(m));
    if (!mime) return null;
    const [W, H] = clampSize(o.w, o.h);
    const prev = { ded: ui.ded.textContent, w: view.w, h: view.h, pr: pixelRatio, bg: bgScale, playing: state.playing };
    if (o.text) ui.ded.textContent = o.text;
    const fs = Math.min(W * 0.06, H * 0.04), cy = H * 0.9;
    const st = capStyle();
    view.w = W; view.h = H; pixelRatio = 1; bgScale = 0.5; renderer.setPixelRatio(1);
    const vc = document.createElement('canvas'); vc.width = W; vc.height = H;
    const chunks = [];
    const mr = new MediaRecorder(vc.captureStream(30), { mimeType: mime, videoBitsPerSecond: W * H > 1e6 ? 9e6 : 5e6 });
    mr.onerror = (e) => console.warn('recorder error', e.error?.message || e);
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec = { vc, ctx: vc.getContext('2d'), mr, W, H, fs, cy, st, text: ui.ded.textContent.trim(), from: o.from || '', to: o.to || '', hold: o.hold ?? 3.4, total: DURATION - (o.startT || 0) + (o.hold ?? 3.4), spent: 0, cancelled: false, onProgress: o.onProgress, onDone: o.onDone };
    const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
    mr.onstop = () => {
      const r = rec; rec = null;
      view.w = prev.w; view.h = prev.h; pixelRatio = prev.pr; bgScale = prev.bg; renderer.setPixelRatio(pixelRatio);
      ui.ded.textContent = prev.ded; resize(); nameFx.setText(ui.ded); nameFx.last = ui.ded.textContent.trim();
      state.mode = 'free'; state.t = DURATION; state.playing = true; syncToggle(); goHome();
      const blob = new Blob(chunks, { type: mime.split(';')[0] });
      if (!r.cancelled && blob.size) { download(blob, `amour-${W > H ? 'wide' : 'story'}.${ext}`); }
      r.onDone?.({ ok: !r.cancelled && blob.size > 0, bytes: blob.size, mime, w: W, h: H, blob });
    };
    resize();
    nameFx.setText(ui.ded, { W, H, cx: W / 2, cy, fs });
    state.heroOffset--; replay(); state.t = o.startT || 0; applyTimelineCamera();
    mr.start(250);
    return { cancel() { if (rec && !rec.cancelled) { rec.cancelled = true; rec.mr.stop(); } }, mime, w: W, h: H };
  }
  function recFrame(dt, domOp) {
    const r = rec; if (!r || r.cancelled) return;
    const x = r.ctx; x.drawImage(canvas, 0, 0, r.W, r.H);
    const t = state.t;
    drawCaption(x, r.W, r.H, { text: r.text, alpha: domOp, fs: r.fs, cy: r.cy, ...r.st });
    const fa = smoothstep(19.6, 20.6, t) * (t >= DURATION ? 1 : 0.999);
    if (r.from && fa > 0.01) { x.save(); x.globalAlpha = fa; x.font = `italic 400 ${r.fs * 0.62}px ${r.st.font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = r.st.color; x.shadowColor = r.st.light ? '#fff' : r.st.accent; x.shadowBlur = r.fs * 0.3; x.fillText(`— ${r.from}`, r.W / 2, r.cy + r.fs * 1.25); x.restore(); }
    if (r.to && t < 5.5) {
      const a = smoothstep(0.6, 1.8, t) * (1 - smoothstep(4.2, 5.4, t));
      x.save(); x.globalAlpha = a; x.font = `italic 400 ${r.fs * 1.05}px ${r.st.font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = r.st.color; x.shadowColor = r.st.light ? '#fff' : r.st.accent; x.shadowBlur = r.fs * 0.4;
      x.fillText(`for ${r.to}`, r.W / 2, r.H * 0.46); x.restore();
    }
    r.spent += dt;
    if (t >= DURATION) r.hold -= dt;
    r.onProgress?.(Math.min(1, r.spent / r.total));
    if (r.hold <= 0) r.mr.stop();
  }

  // pause / play / replay
  function syncToggle() {
    const play = state.playing;
    ui.toggle.title = ui.toggle.ariaLabel = play ? 'Pause' : 'Play';
    ui.toggle.querySelector('path').setAttribute('d', play ? 'M9 6V18M15 6V18' : 'M7 5L18 12L7 19Z');
  }
  ui.toggle.addEventListener('click', () => {
    if (reduced && !state.playing && state.t >= DURATION) return replay();
    state.playing = !state.playing; syncToggle();
  });
  function replay() {
    stopTour();
    state.heroOffset++;
    state.t = 0; state.mode = 'timeline'; state.playing = true; state.idle = 99; state.spin = 0;
    rig.rate = 9; rig.vel.az = rig.vel.el = 0; rig.dragging = false;
    pointers.clear(); setHover(-1); ui.tip.classList.remove('on');
    applyTimelineCamera();
    placeHeroes();
    syncToggle();
  }
  $('#replay').addEventListener('click', replay);

  // dedication editing
  ui.ded.addEventListener('focus', () => ui.ded.classList.add('editing'));
  ui.ded.addEventListener('blur', () => {
    const v = ui.ded.textContent.trim() || DEDICATION;
    const changed = nameFx.last !== v;
    ui.ded.textContent = v;
    nameFx.last = v; nameFx.setText(ui.ded);
    if (changed && !reduced) burst.k = 0;
    try { localStorage.setItem('amour.dedication', v); } catch { /* private mode */ }
  });
  ui.ded.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ')); });
  ui.ded.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ui.ded.blur(); } e.stopPropagation(); });
  addEventListener('keydown', (e) => {
    if (e.target === ui.ded) return;
    if (e.key === ' ') { e.preventDefault(); ui.toggle.click(); }
    if (!interactive()) return;
    takeControl();
    const k = { ArrowLeft: [0.08, 0], ArrowRight: [-0.08, 0], ArrowUp: [0, -0.06], ArrowDown: [0, 0.06] }[e.key];
    if (k) rig.orbit(k[0], k[1]);
    if (e.key === '+' || e.key === '=') rig.zoomAt(1.3, rig.cur.t);
    if (e.key === '-') rig.zoomAt(1 / 1.3, rig.cur.t);
    if (e.key === '0' || e.key === 'Escape') goHome();
  });

  // ── a rose that was sent to you ──────────────────────────────────────────
  const greetEl = $('#greet'), fromEl = $('#fromLine');
  if (isGift) {
    document.body.classList.add('gift');
    greetEl.textContent = received.to ? `For ${received.to}` : 'A rose for you';
    $('span', fromEl).textContent = received.from ? `— ${received.from}` : '';
    document.title = received.from ? `A rose from ${received.from} — Amour` : 'A rose for you — Amour';
  }
  // literature: one line at a time, after the bloom; tap for the next
  const quoteEl = $('#quote'), qText = $('blockquote', quoteEl), qBy = $('figcaption', quoteEl);
  let qi = Math.floor(Math.random() * QUOTES.length), qClock = 0, qShown = false, qSwap = 0;
  function showQuote(i) {
    const [q, who, work] = QUOTES[i];
    qText.textContent = `“${q}”`; qBy.textContent = `${who} · ${work}`;
  }
  showQuote(qi);
  function nextQuote() {
    quoteEl.classList.remove('show'); qClock = 0; qSwap = setTimeout(() => { qi = (qi + 1) % QUOTES.length; showQuote(qi); qShown = false; }, 1100);
  }
  quoteEl.addEventListener('click', () => { clearTimeout(qSwap); nextQuote(); });
  function quoteUi(dt, t) {
    const ok = t >= 20 - 0.01 && !rec && rig.zoom < 1.25 && !state.tour && !document.querySelector('#share:not([hidden])');
    quoteEl.classList.toggle('hide', !ok);
    if (!ok) { quoteEl.classList.remove('show'); qShown = false; return; }
    if (!qShown) { quoteEl.classList.add('show'); qShown = true; qClock = 0; }
    qClock += dt;
    if (qClock > 11) nextQuote();
  }
  function giftUi(t) {
    greetEl.style.opacity = state.mode === 'timeline' && !rec ? smoothstep(0.6, 1.8, t) * (1 - smoothstep(4.2, 5.6, t)) : 0;
    const show = t >= 19.8 && !rec;
    fromEl.classList.toggle('show', show);
  }
  const share = initShare({
    themes: THEMES, getTheme: () => themes.theme.id, chooseLook: (i, a) => { chooseLook(i, a); }, getText: () => ui.ded.textContent.trim(), defaultText: DEDICATION,
    getLang: () => state.lang, saveImage, makePostcard, recordVideo, download, isMobile: coarse,
  });

  // ── main loop ───────────────────────────────────────────────────────────
  resize();
  nameFx.setText(ui.ded); nameFx.last = ui.ded.textContent.trim();
  placeHeroes();
  syncToggle();
  if (reduced) applyTimelineCamera(); else applyTimelineCamera();
  ui.nav.hidden = false;

  const _c = new THREE.Vector3(), _white = new THREE.Vector3(1, 1, 1);
  const QUALITY_LEVELS = [
    { pr: Math.min(devicePixelRatio, coarse ? 1.75 : 2), bloom: true, bg: 0.75 },
    { pr: Math.min(devicePixelRatio, 1.5), bloom: true, bg: 0.6 },
    { pr: 1, bloom: true, bg: 0.45 },
    { pr: 1, bloom: false, bg: 0.35 },
  ];
  const wantBloom = bloomOn;
  let qLevel = 0, qMin = 0, qCool = 4, frameMs = 16, lastRaw = performance.now();
  function applyQuality() {
    const q = QUALITY_LEVELS[qLevel];
    bloomOn = wantBloom && q.bloom;
    if (Math.abs(q.bg - bgScale) > 0.01) { bgScale = q.bg; backdrop.resize(renderer, bgScale); }
    if (Math.abs(q.pr - pixelRatio) > 0.01) { pixelRatio = q.pr; renderer.setPixelRatio(pixelRatio); resize(); }
  }
  let lastClock = 0, finK = 0, lastDomOp = 0;
  const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _z = new THREE.Vector3(), _L = new THREE.Vector3(), _tc = new THREE.Vector3();
  let last = performance.now(), slow = 0, lastStage = -1, lastProgress = -1, lastReadout = '';
  // everything that depends on time: theme blend, flower + backdrop uniforms, sweep (`still` = a posed frame for a picture)
  function updateVisuals(dt, now, still) {
    const t = state.t;
    themes.update(dt);
    flower.uniforms.uMotion.value = reduced ? 0 : 1;
    // opening: rise out of the dark (only on the timeline, and never when the user scrubs or has reduced motion)
    const rise = state.mode === 'timeline' && !reduced ? smoothstep(0, 2.2, t) : 1;
    flower.setFade(rise);
    const clock = reduced ? 0 : now / 1000;
    lastClock = clock;
    flower.update(t, camera, clock);
    // lantern sweep: starts as the rose finishes blooming, then returns every 13 s
    {
      const fu = flower.uniforms, bu = backdrop.material.uniforms;
      if (t >= 18.8 && state.playing) finK += dt;
      const ph = finK % 13, active = !reduced && t >= 18.8 && ph < 5.4;
      let strength = 0;
      if (active) {
        const s = ph / 5.4, ease = s * s * (3 - 2 * s);
        strength = Math.pow(Math.sin(Math.PI * s), 0.8);
        camera.matrixWorld.extractBasis(_r, _u, _z);
        const tgt = rig.cur.t, dist = camera.position.distanceTo(tgt);
        const halfH = Math.tan((camera.fov * Math.PI) / 360) * dist, halfW = halfH * camera.aspect;
        _tc.copy(camera.position).sub(tgt).normalize();
        _L.copy(tgt).addScaledVector(_r, (-1.2 + 2.4 * ease) * halfW).addScaledVector(_u, (-0.02 + 0.2 * Math.sin(s * Math.PI + 0.4)) * halfH).addScaledVector(_tc, 0.3 * halfH + 0.3);
        fu.uSweep.value.set(_L.x, _L.y, _L.z, strength);
        fu.uSweepR.value = halfH * 0.34;
        fu.uSweepCol.value.copy(themes.vecs.core);
        _L.project(camera);
        bu.uLight.value.set(_L.x * 0.5 + 0.5, _L.y * 0.5 + 0.5, strength);
        bu.uLightCol.value.copy(themes.vecs.core);
      } else { fu.uSweep.value.w = 0; bu.uLight.value.z = 0; }
    }
    dust.material.uniforms.uTime.value = clock;
    {
      const u = backdrop.material.uniforms;
      _c.set(0, FRAME.cy + 0.45, 0).project(camera);
      u.uCenter.value.set(_c.x * 0.5 + 0.5, _c.y * 0.5 + 0.5);
      u.uGlow.value = (1 / (1 + 0.28 * Math.max(0, rig.zoom - 1) ** 1.2)) * (state.mode === 'timeline' && !reduced ? smoothstep(0.2, 5, t) : 1);
      u.uWarm.value = smoothstep(2, 9, t);
      u.uClock.value = clock;
      backdrop.copy.uniforms.uClock.value = clock; backdrop.copy.uniforms.uGrain.value = 1 / (140 - 80 * themes.anime);
      u.uSize.value = Math.max(0.2, 0.46 * Math.min(1, 1.55 * rig.zoom * 0.42 + 0.35)) * (view.h > view.w ? 1.15 : 1);
    }
  }
  function frame(now) {
    const dt = Math.max(0, Math.min(rec ? 0.1 : 0.05, (now - last) / 1000)); last = now;
    // while the share dialog is open the scene is paused: all the GPU time goes to a smooth dialog
    if (!rec && share.isOpen()) { requestAnimationFrame(frame); return; }
    if (state.playing) state.t = Math.min(DURATION, state.t + dt);
    const t = state.t;

    if (state.mode === 'timeline') {
      applyTimelineCamera();
      if (t >= DURATION && state.playing) { state.mode = 'free'; state.idle = 99; }
    } else {
      state.idle += dt;
      // slow turn while nobody is inspecting the flower
      const want = state.playing && !state.tour && !reduced && !rig.dragging && rig.zoom < 1.06 && state.idle > 2.4 ? 1 : 0;
      state.spin += (want - state.spin) * (1 - Math.exp(-dt * 1.4));
      const da = state.spin * dt * 0.075;
      rig.goal.az += da; rig.cur.az += da;
      if (state.tour) {
        state.tourClock += dt;
        if (state.tourClock > 5.8) { state.tourClock = 0; state.tourIdx = (state.tourIdx + 1) % waypoints.length; rig.setGoal(waypoints[state.tourIdx]); }
      }
      rig.update(dt, interactive() ? caster : null);
    }

    maybeHint(t);
    const clock = reduced ? 0 : now / 1000;
    updateVisuals(dt, now, false);
    draw();

    // interface
    const stage = stageIndex(t);
    if (stage !== lastStage) { ui.spans.forEach((s, i) => s.classList.toggle('active', i === stage)); lastStage = stage; }
    const pr = Math.round(stageProgress(t) * 1000);
    if (pr !== lastProgress) { ui.footer.style.setProperty('--progress', `${(pr / 10) * (4 / 3)}%`); lastProgress = pr; }
    ui.footer.classList.toggle('done', t >= DURATION);
    if (burst.k < 90) burst.k += dt;
    {
      const nu = nameFx.material.uniforms;
      let prog = 0, fade = 0, domOp = smoothstep(18.9, 20.2, t);
      if (!reduced) {
        if (burst.k < 4) { prog = Math.min(1, burst.k / 2.3); fade = 1 - smoothstep(2.5, 3.5, burst.k); domOp = smoothstep(2.0, 3.1, burst.k); }
        else if (t < DURATION + 0.01) { prog = Math.min(1, Math.max(0, (t - 16.6) / 2.6)); fade = 1 - smoothstep(19.3, 20.3, t); }
      }
      nu.uProg.value = prog; nu.uFade.value = fade; nu.uPx.value = pixelRatio; nu.uClock.value = clock;
      const lightTheme = !!themes.theme.light && themes.theme.id !== 'anime';
      if (lightTheme !== nameFx.light) nameFx.setLight(lightTheme);
      nu.uColor.value.copy(themes.vecs.emberA);
      if (!lightTheme) nu.uColor.value.lerp(_white, 0.35);
      ui.seal.classList.toggle('show', themes.theme.id === 'ink' && t >= 19.4);
      ui.ded.style.opacity = domOp;
      lastDomOp = domOp;
    }
    if (rec) recFrame(dt, lastDomOp);
    if (isGift) giftUi(t, lastDomOp);
    quoteUi(dt, t);
    ui.ded.classList.toggle('editable', t >= 19.5);
    const z = rig.zoom;
    const read = z > 1.05 ? `×${z < 10 ? z.toFixed(1) : Math.round(z)}` : '';
    if (read !== lastReadout) { ui.zoomRead.textContent = read; ui.zoomRead.style.opacity = read ? 0.8 : 0; lastReadout = read; }
    const off = interactive() && (z > 1.04 || Math.abs(rig.cur.el - HOME_EL) > 0.12 || Math.hypot(rig.cur.t.x, rig.cur.t.y - FRAME.cy, rig.cur.t.z) > 0.1);
    ui.reset.hidden = !off;

    // quality governor: keeps motion fluid by trading resolution and glow for frame time (and winning them back when there is headroom)
    if (!rec) {
      const raw = Math.min(0.25, (now - lastRaw) / 1000); lastRaw = now;
      if (now > 3500 && raw > 0) frameMs += (raw * 1000 - frameMs) * 0.06;
      qCool -= raw;
      if (qCool <= 0) {
        if (frameMs > 20 && qLevel < QUALITY_LEVELS.length - 1) { qLevel++; applyQuality(); qCool = 2.5; }
        else if (frameMs < 11.5 && qLevel > qMin) { qLevel--; applyQuality(); qCool = 9; }
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { last = performance.now(); });

  progress(1);
  $('#loader').classList.add('gone');
  setTimeout(() => $('#loader')?.remove(), 1200);

  // test / debugging hook (also handy in the console): window.amour.setTime(10)
  window.amour = {
    layout, atlas, garden, rig, state, quality,
    setSweep(k) { finK = k; },
    share, makePostcard, recordVideo, renderFinale, themes, setTheme(id) { themes.set(THEMES.findIndex((x) => x.id === id), true); },
    setTime(t) { state.t = t; state.playing = false; syncToggle(); if (state.mode === 'timeline') applyTimelineCamera(); },
    freeCam(p) { state.mode = 'free'; state.playing = false; rig.setPose({ az: p.az, el: p.el, dist: rig.baseDist / p.zoom, t: new THREE.Vector3(...p.target) }); syncToggle(); },
    focus(i) { const o = i * 4, a = layout.arrays; return [a.oB[o], a.oB[o + 1], a.oB[o + 2]]; },
    pickPhrase, MAX_ZOOM,
  };
}

boot().catch((err) => { console.error(err); fallback('Something went wrong while weaving the flower.'); });
