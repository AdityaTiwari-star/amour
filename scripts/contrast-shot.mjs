import { launch } from './harness.mjs';
const ids = ['crossing','rose','train','bow','ink','neon','crimson','lake'];
const { browser, page, logs } = await launch({ width: 1280, height: 720 });
await page.goto('http://localhost:5173/?quality=desktop', { waitUntil: 'load' });
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
await page.evaluate(() => { const a = window.amour; a.state.mode = 'free'; a.setTime(20); });
for (const id of ids) {
  await page.evaluate((id) => window.amour.setTheme(id), id);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `shots/v2-${id}.png`, clip: { x: 440, y: 90, width: 400, height: 520 } });
}
console.log('done');
await browser.close();
