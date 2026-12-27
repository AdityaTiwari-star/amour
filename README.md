# Amour — a rose made of "I love you" in 117 languages

A real-time 3D rose in which **every visible pixel is typography**. From a distance it is a flower; as you
zoom, the same continuous object resolves into petals, rows, and finally individual, razor-sharp translations.

Vanilla JavaScript · Three.js · Vite · static (GitHub Pages friendly, no backend, no network assets).

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # → dist/  (relative base, deploy anywhere static)
npm run preview
```

## Publish on GitHub Pages

The `main` branch is deployed automatically by GitHub Actions. In the repository,
open **Settings → Pages** and set the build and deployment source to **GitHub Actions**.
Then push or merge your changes to `main`; the live URL appears in the Pages settings
and in the deployment workflow run.

Query options: `?quality=high` (22 186 phrases) · `?quality=desktop` (17 000) · `?quality=mobile` (9 600) ·
`?dedication=Your+words` · `?shell=1` (debug: draws the otherwise invisible depth shell).
Mobile / coarse-pointer devices default to the mobile preset, everything else to desktop.

## Why the old zoom looked wrong, and what replaced it

The previous build kept a 2-D `magnify` uniform and a CPU "label selector" (`reading.js`): on zoom it dimmed the
flower to 5 % and re-placed a few phrases as screen-space labels. The text atlas was 44 px/glyph with a 1 px blur,
phrases were placed at random (hence overlapping, pink mass) and blended additively with no depth test.

Now zoom is a **true dolly of a perspective camera**. Nothing is re-laid-out, scaled, dimmed or swapped at run time.

| Concern | Implementation |
|---|---|
| Sharp text at 30× | Browser-shaped phrases (HarfBuzz via canvas, so Arabic/Hebrew RTL and all Indic/SE-Asian/CJK shaping is correct) → exact Euclidean distance transform → **RG8 atlas**: R = SDF (edge-sharp when magnified), G = coverage (correct mip-filtered tone when minified). Fragment shader blends by texels-per-pixel, derivative anti-aliasing, trilinear + anisotropic filtering, transparent gutters (no bleeding). Atlas resolution adapts to the device texture budget. |
| Typography on the surface | Petals/sepals/leaves/stem are analytic parametric surfaces with an *open* and a *closed* pose (`src/flower/surfaces.js`). Phrases are packed into rows measured in true 3-D **arc length** using each phrase's measured width, justified, and stored as three surface samples (start/centre/end) per pose, so every phrase **bends with its petal** and stays glued to the same patch of petal while it unfolds. Rows follow the petal rim; leaves follow veins; the stem reads upward. Text is kept upright w.r.t. gravity, never mirrored. Phrases that would have to fold harder than ~90° (the wound heart) are skipped; short phrases fill those spots. |
| Occlusion | An **invisible depth-only shell** of the same surfaces (`colorWrite:false`). Front petals occlude rear text; no solid petal is ever drawn. Text is lifted a hair (0.12 em) above its surface — no z-fighting. |
| Density where it is seen | A baked **exposure** pass ray-casts every face from 18 outside directions; the phrase budget is spent only where a viewer can see it, and the value doubles as baked ambient occlusion (crimson in the folds). |
| LOD | There is no LOD switch to pop: geometry/layout are fixed; only the filtering blend (SDF↔coverage) changes smoothly with magnification. Deterministic placement — nothing is random at run time. |
| Rendering cost | One instanced draw call for all phrases + one for the shell. No per-phrase meshes/DOM. 12 instance attributes, ~200 B/phrase. Pixel ratio capped (2 desktop / 1.75 mobile) and auto-lowered if frames get slow. |

## Interaction

Wheel / trackpad pinch / touch pinch (zoom toward the cursor or pinch midpoint, up to **30×**) · drag to orbit at 1× and
to pan when zoomed (Shift/right-drag does the opposite) · double-click / double-tap focuses the petal under the pointer
(again to go home) · hover lights a phrase in place · click/tap shows its language · **macro tour** button glides over the
petals · **save image** (up to 4096 px, composited on the background) · reset view · Pause / Play / Replay · arrow keys,
`+`/`-`, `0`/Esc, Space. Rotation pauses while you inspect. Click the dedication after the bloom to rewrite it
(stored locally). `prefers-reduced-motion` shows the finished rose with no drift or spin. The camera cannot tunnel
through petals (ray-cast against the shell).

## Timeline (20 s, unchanged)

Drift 0–3 (readable translations at different depths) → Gather 3–8 (phrases spiral in; stem and leaves first, then
the bud from spiralling pink phrases) → Bloom 8–16 (petals unfold from the centre outward while the camera moves in
for a macro close-up) → Reveal 16–20 (slow pull-back, dedication fades in). Every phrase rides its petal through the
unfolding (arc-blended between the closed and open pose around the petal's hinge).

## Layout of the code

```
src/main.js                 bootstrap, input, UI, loop
src/text/sdfAtlas.js        shaping → SDF/coverage atlas        src/text/fonts.js   bundled fonts (src/assets/fonts)
src/flower/surfaces.js      parametric petals / leaves / stem   src/flower/garden.js the plant
src/flower/layout.js        arc-length typography layout        src/flower/exposure.js baked visibility
src/flower/shell.js         depth shell + CPU ray caster
src/render/shaders.js       pose blending, text, shell GLSL     src/render/flowerRenderer.js, particles.js
src/interaction/cameraRig.js damped orbit/pan/dolly + collision src/timeline.js  the 20 s camera path
scripts/                    headless-browser verification (see below)
```

## Verification scripts (Playwright + the installed Edge/Chrome; `npm run build` first)

`scripts/shot.mjs "<query>" 1280x800 t=20 name:az,el,zoom,tx,ty,tz …` screenshots · `zoomtest.mjs` real wheel/drag/dblclick/hover/tap/tour/replay ·
`misctest.mjs` touch pinch, save image, reduced motion · `layout-test.mjs` Node-only layout sanity · `atlas-sheet.mjs` language contact sheet.

Fonts: Noto families (licenses in `public/licenses`), bundled locally. CJK/Ethiopic/Hebrew are tiny subsets that
cover exactly these phrases.
