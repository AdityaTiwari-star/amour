// usage: node scripts/shot.mjs "<query>" WxH[xDPR] [t=20] name:az,el,zoom,tx,ty,tz ...
import path from 'node:path';
import { serve, launch } from './harness.mjs';
const [query, size, ...rest] = process.argv.slice(2);
const [w, h, dpr] = size.split('x').map(Number);
const server = await serve(path.resolve('dist'), 4000 + Math.floor(Math.random() * 500));
const port = server.address().port;
const { browser, page, logs } = await launch({ width: w, height: h }, { dpr: dpr || 1, touch: (w < 600) });
await page.goto(`http://127.0.0.1:${port}/?${query}`);
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
let t = 20;
for (const a of rest) {
  if (a.startsWith('t=')) { t = +a.slice(2); continue; }
  if (a.startsWith('theme=')) { await page.evaluate((id) => window.amour.setTheme(id), a.slice(6)); continue; }
  const [name, spec] = a.split(':');
  await page.evaluate(([t, spec]) => {
    window.amour.setTime(t);
    if (spec) { const [az, el, zoom, x, y, z] = spec.split(',').map(Number); window.amour.freeCam({ az, el, zoom, target: [x, y, z] }); }
  }, [t, spec]);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}
console.log(logs.filter((l) => !l.includes('GPU stall')).join('\n'));
await browser.close(); server.close();
