import { launch } from './harness.mjs';
const looks = (process.argv[2] || 'crimson,rose,comet,train,ink,crossing').split(',');
const { browser, page, logs } = await launch({ width: 1280, height: 720 });
await page.goto('http://localhost:5173/?quality=desktop', { waitUntil: 'load' });
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
for (const id of looks) {
  await page.evaluate((id) => { const a = window.amour; a.setTheme(id); const f = a.focus(40); a.freeCam({ az: 0.3, el: 0.5, zoom: 7, target: f }); a.state.t = 20; }, id);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `shots/z2-${id}.png` });
  console.log(id, 'ok');
}
console.log(logs.filter((l) => /pageerror|rror/.test(l) && !/GL Driver/.test(l)).join('\n') || 'no errors');
await browser.close();
