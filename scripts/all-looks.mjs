import path from 'node:path';
import { serve, launch } from './harness.mjs';
const [w, h] = (process.argv[2] || '1280x800').split('x').map(Number);
const ids = (process.argv[3] || 'rose,golden,moon,aurora,anime,comet,crossing,train,crimson,ink,neon').split(',');
const server = await serve(path.resolve('dist'), 4000 + Math.floor(Math.random() * 500));
const { browser, page, logs } = await launch({ width: w, height: h }, { dpr: 1, touch: w < 600 });
await page.goto(`http://127.0.0.1:${server.address().port}/?`);
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
await page.evaluate(() => { window.amour.setTime(20); window.amour.freeCam({ az: 1.5, el: 0.46, zoom: 1, target: [0, -0.5, 0] }); });
for (const id of ids) {
  await page.evaluate((id) => window.amour.setTheme(id), id);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `shots/look_${id}.png` });
  console.log('shot', id);
}
console.log(logs.filter((l) => !l.includes('GPU stall')).join('|'));
await browser.close(); server.close();
