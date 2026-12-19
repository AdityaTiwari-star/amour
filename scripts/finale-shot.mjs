import path from 'node:path';
import { serve, launch } from './harness.mjs';
const [w, h] = (process.argv[2] || '1280x800').split('x').map(Number);
const server = await serve(path.resolve('dist'), 4000 + Math.floor(Math.random() * 500));
const { browser, page, logs } = await launch({ width: w, height: h }, { dpr: 1, touch: w < 600 });
await page.goto(`http://127.0.0.1:${server.address().port}/?`);
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
for (const [name, t] of [['fin_a', 17.6], ['fin_b', 18.4], ['fin_c', 19.2], ['fin_d', 20]]) {
  await page.evaluate((t) => window.amour.setTime(t), t);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}
console.log(logs.filter((l) => !l.includes('GPU stall')).join('\n'));
await browser.close(); server.close();
