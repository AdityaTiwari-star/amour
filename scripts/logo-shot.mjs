import { launch } from './harness.mjs';
const ids = ['rose','golden','moon','aurora','anime','comet','crossing','train','crimson','ink','neon'];
const { browser, page, logs } = await launch({ width: 900, height: 500 }, { });
await page.goto('http://localhost:5173/?quality=mobile', { waitUntil: 'load' });
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
await page.evaluate(() => { window.amour.state.mode = 'free'; window.amour.setTime(20); });
for (const id of ids) {
  await page.evaluate((id) => { window.amour.setTheme(id); }, id);
  await page.waitForTimeout(3600);
  await page.screenshot({ path: `shots/logo-${id}.png`, clip: { x: 0, y: 0, width: 330, height: 120 } });
}
console.log(logs.filter((l) => /pageerror/.test(l)).join() || 'no errors');
await browser.close();
