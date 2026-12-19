import path from 'node:path';
import { serve, launch } from './harness.mjs';
const server = await serve(path.resolve('dist'), 4000 + Math.floor(Math.random() * 500));
const { browser, page, logs } = await launch({ width: 1280, height: 800 }, { dpr: 1 });
await page.goto(`http://127.0.0.1:${server.address().port}/?`);
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
await page.evaluate(() => { window.amour.setTime(20); window.amour.freeCam({ az: 1.5, el: 0.46, zoom: 1, target: [0, -0.5, 0] }); });
await page.waitForTimeout(1500);
for (const [name, k] of [['sweep_a', 1.6], ['sweep_b', 2.9], ['sweep_c', 4.2]]) {
  await page.evaluate((k) => window.amour.setSweep(k), k);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `shots/${name}.png` });
  console.log('shot', name);
}
await page.evaluate(() => { window.amour.setSweep(99.5); window.amour.freeCam({ az: 0.5, el: 0.45, zoom: 4, target: [0, 0.2, 0] }); });
await page.waitForTimeout(1500);
await page.mouse.move(500, 380); await page.waitForTimeout(600);
await page.mouse.move(640, 400); await page.waitForTimeout(600);
await page.mouse.move(760, 380);
await page.waitForTimeout(350);
await page.screenshot({ path: 'shots/ripple_a.png' });
await page.waitForTimeout(500);
await page.screenshot({ path: 'shots/ripple_b.png' });
console.log('ripples');
console.log(logs.filter((l) => !l.includes('GPU stall')).join('|'));
await browser.close(); server.close();
