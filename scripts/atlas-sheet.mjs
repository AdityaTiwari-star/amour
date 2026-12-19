import path from 'node:path';
import fs from 'node:fs';
import { serve, launch } from './harness.mjs';
const server = await serve(path.resolve('dist'), 4950);
const { browser, page } = await launch({ width: 1280, height: 800 });
await page.goto('http://127.0.0.1:4950/');
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
const sheets = await page.evaluate(() => {
  const { atlas } = window.amour, d = atlas.texture.image.data, W = atlas.width, H = atlas.height;
  const out = [];
  const per = 40, cols = 2;
  for (let s = 0; s * per < atlas.info.length; s++) {
    const items = atlas.info.slice(s * per, (s + 1) * per);
    const cw = 760, ch = 70;
    const c = document.createElement('canvas'); c.width = cw * cols; c.height = ch * Math.ceil(items.length / cols);
    const x = c.getContext('2d'); x.fillStyle = '#10080d'; x.fillRect(0, 0, c.width, c.height);
    items.forEach((e, i) => {
      const ox = (i % cols) * cw, oy = Math.floor(i / cols) * ch;
      const sx = Math.round(e.rect[0] * W), sy = Math.round(e.rect[1] * H), w = Math.round((e.rect[2] - e.rect[0]) * W), h = Math.round((e.rect[3] - e.rect[1]) * H);
      const img = x.createImageData(w, h);
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        const v = d[((sy + yy) * W + sx + xx) * 2 + 1]; const k = (yy * w + xx) * 4;
        img.data[k] = 255; img.data[k + 1] = 190; img.data[k + 2] = 210; img.data[k + 3] = v;
      }
      const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').putImageData(img, 0, 0);
      const sc = Math.min(1, (cw - 190) / w, (ch - 6) / h);
      x.drawImage(t, ox + 175, oy + 3, w * sc, h * sc);
      x.fillStyle = '#c79ab0'; x.font = '13px Arial'; x.fillText((s * per + i + 1) + ' ' + e.name, ox + 6, oy + ch / 2 + 4);
    });
    out.push(c.toDataURL('image/png'));
  }
  return out;
});
sheets.forEach((u, i) => fs.writeFileSync(`shots/atlas_${i}.png`, Buffer.from(u.split(',')[1], 'base64')));
console.log('sheets', sheets.length, await page.evaluate(() => JSON.stringify([window.amour.atlas.width, window.amour.atlas.height, window.amour.atlas.emPx])));
await browser.close(); server.close();
