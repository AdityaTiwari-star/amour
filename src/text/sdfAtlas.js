/**
 * Phrase atlas. Every translation is shaped by the browser's text engine, rasterised once at a high
 * resolution, converted to a signed distance field (exact Euclidean distance transform on the
 * anti-aliased coverage) and packed into a single RG8 texture:
 *   R = signed distance (edge at 0.5)  → razor sharp edges when magnified, derivative anti-aliasing
 *   G = plain coverage                 → correctly mip-filtered tone when the text is minified
 * Cells carry a transparent gutter so mip-mapping / bilinear filtering never bleeds between entries.
 */
import * as THREE from 'three';
import { FONT_SCALE, RTL_FONTS, loadFonts } from './fonts.js';

const INF = 1e20;

/** 1-D squared distance transform (Felzenszwalb & Huttenlocher). */
function edt1d(grid, offset, stride, length, f, v, z) {
  v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 0; q < length; q++) f[q] = grid[offset + q * stride];
  let k = 0;
  for (let q = 1; q < length; q++) {
    let s;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (2 * q - 2 * r);
    } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < length; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    grid[offset + q * stride] = f[r] + (q - r) * (q - r);
  }
}

function edt(grid, w, h) {
  const n = Math.max(w, h);
  const f = new Float64Array(n), v = new Uint16Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) edt1d(grid, x, w, h, f, v, z);
  for (let y = 0; y < h; y++) edt1d(grid, y * w, 1, w, f, v, z);
}

/** Convert coverage (0..255 alpha) into an 8-bit SDF (0.5 on the edge, ±spread px mapped to 0..1). */
function coverageToSdf(alpha, w, h, spread, out, outStride, outOffset) {
  const size = w * h;
  const outer = new Float64Array(size), inner = new Float64Array(size);
  for (let i = 0; i < size; i++) {
    const a = alpha[i * 4 + 3] / 255;
    if (a >= 1) { outer[i] = 0; inner[i] = INF; }
    else if (a <= 0) { outer[i] = INF; inner[i] = 0; }
    else { const d = 0.5 - a; outer[i] = d > 0 ? d * d : 0; inner[i] = d < 0 ? d * d : 0; }
  }
  edt(outer, w, h); edt(inner, w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dist = Math.sqrt(outer[i]) - Math.sqrt(inner[i]); // >0 outside
      const sd = 0.5 - dist / (2 * spread);
      const o = outOffset + (y * outStride + x) * 2;
      out[o] = Math.max(0, Math.min(255, Math.round(sd * 255)));
      out[o + 1] = alpha[i * 4 + 3];
    }
  }
}

function measure(ctx, entry, size) {
  ctx.font = `${size * FONT_SCALE[entry.font]}px "${entry.font}"`;
  ctx.direction = RTL_FONTS.has(entry.font) ? 'rtl' : 'ltr';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(entry.text);
  return {
    left: m.actualBoundingBoxLeft, right: m.actualBoundingBoxRight,
    ascent: m.actualBoundingBoxAscent, descent: m.actualBoundingBoxDescent,
  };
}

const idle = () => new Promise((r) => setTimeout(r, 0));

/**
 * @param {{name:string,text:string,font?:string}[]} languages
 * @param {{emPx:number, maxWidth:number, maxHeight:number, onProgress?:(f:number)=>void}} opts
 */
export async function buildAtlas(languages, opts) {
  const entries = languages.map((l) => ({ ...l, font: l.font || 'roman' }));
  await loadFonts(entries.map((e) => e.font));
  await document.fonts.ready;

  const scratch = document.createElement('canvas');
  const sctx = scratch.getContext('2d', { willReadFrequently: true });

  // 1. Choose the largest em size whose shelf packing fits the texture budget.
  let emPx = opts.emPx, layout;
  for (let attempt = 0; attempt < 8; attempt++) {
    const spread = Math.max(6, Math.round(emPx * 0.12));
    const gutter = 6;
    const cells = entries.map((e) => {
      const m = measure(sctx, e, emPx);
      const inkW = Math.ceil(m.left + m.right), inkH = Math.ceil(m.ascent + m.descent);
      return { m, inkW, inkH, w: inkW + 2 * spread, h: inkH + 2 * spread };
    });
    const order = cells.map((_, i) => i).sort((a, b) => cells[b].h - cells[a].h);
    let x = 0, y = 0, rowH = 0, ok = true;
    for (const i of order) {
      const c = cells[i];
      if (x + c.w + gutter > opts.maxWidth) { x = 0; y += rowH + gutter; rowH = 0; }
      c.x = x; c.y = y; x += c.w + gutter; rowH = Math.max(rowH, c.h);
    }
    const height = y + rowH;
    if (height <= opts.maxHeight) { layout = { cells, spread, width: opts.maxWidth, height }; break; }
    emPx = Math.floor(emPx * 0.9);
  }
  if (!layout) throw new Error('phrase atlas does not fit the texture budget');
  const { cells, spread, width } = layout;
  const height = layout.height; // WebGL2 mip-maps non-power-of-two textures just fine
  const data = new Uint8Array(width * height * 2);

  // 2. Rasterise + distance transform each phrase.
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i], c = cells[i];
    scratch.width = c.w; scratch.height = c.h;
    sctx.clearRect(0, 0, c.w, c.h);
    sctx.font = `${emPx * FONT_SCALE[e.font]}px "${e.font}"`;
    sctx.direction = RTL_FONTS.has(e.font) ? 'rtl' : 'ltr';
    sctx.textAlign = 'left';
    sctx.textBaseline = 'alphabetic';
    sctx.fillStyle = '#fff';
    sctx.fillText(e.text, spread + c.m.left, spread + c.m.ascent);
    const px = sctx.getImageData(0, 0, c.w, c.h).data;
    coverageToSdf(px, c.w, c.h, spread, data, width, (c.y * width + c.x) * 2);
    if (i % 6 === 5) { opts.onProgress?.((i + 1) / entries.length); await idle(); }
  }

  const texture = new THREE.DataTexture(data, width, height, THREE.RGFormat, THREE.UnsignedByteType);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.flipY = false;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;

  // 3. Metrics expressed in "em" units of the roman font so that world sizes follow glyph size.
  const info = entries.map((e, i) => {
    const c = cells[i];
    const baselineFromTop = spread + c.m.ascent;
    return {
      name: e.name, text: e.text, font: e.font,
      rect: [c.x / width, c.y / height, (c.x + c.w) / width, (c.y + c.h) / height],
      cellW: c.w / emPx, cellH: c.h / emPx, inkW: c.inkW / emPx, inkH: c.inkH / emPx, fs: FONT_SCALE[e.font],
      // distance (em) from the cell middle up to the baseline's complement: placing the baseline on the row line
      baselineShift: (baselineFromTop - c.h / 2) / emPx,
      rtl: RTL_FONTS.has(e.font),
    };
  });
  return { texture, info, emPx, spread, width, height };
}
