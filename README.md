# Amour

A 20-second typographic rose. All fonts and rendering assets are local. Use Node 22 and npm.

```sh
npm ci
npm run dev
# Production build and local preview
npm run build
npm run preview
```

For GitHub Pages, run the following from the repository with a configured GitHub origin.

```sh
npm run build
npx gh-pages -d dist
```

In Settings → Pages choose Deploy from a branch, then gh-pages and / (root). The build uses relative URLs for project subpaths.

## Personalize

- Edit the dedication at the top of `phrases.js`. Each translation row holds the language, phrase and optional font basename. The default is Cormorant Garamond. Additional fonts go in `fonts/` as WOFF with licenses in `public/licenses/`. The 117 languages share 116 distinct phrases. Replay cycles through groups of nine foreground phrases. Several fonts are subset to the supplied text. Replace them when changing those glyphs. Arabic-script text and Hebrew are shaped as a complete RTL string.
- Edit `counts` in `main.js`. Coarse pointers or widths up to 700px use 9,600 phrases at up to 1.5× density. Desktop uses 17,000 at up to 2×. Change the desktop selection to "high" for 22,186. Test on your target GPUs.
- `flower.js` builds a canvas atlas and one instanced draw. Its shader projects drift positions, interpolates between closed and open surface samples and applies the camera framing. Drag after reveal to turn the flower. Reduced motion starts paused at reveal. Play starts the sequence. Without WebGL2 a static SVG replaces the canvas.

## Reading the flower

From 10 seconds onward, use the magnifier for a 5× close-up, double-click a detail, scroll, or pinch to zoom up to 16×. Drag to pan. The magnifier resets the view. Play resumes motion and Replay starts over. At normal scale, drag after reveal to rotate.

`reading.js` mirrors the shader projection when zoomed, reserving space for nearby phrases and dimming the rest. Keep the pose and camera equations in sync with `flower.js`.
