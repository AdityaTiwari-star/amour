import { launch } from './harness.mjs';
const { browser, page } = await launch({ width: 1280, height: 720 });
await page.goto('http://localhost:5173/?quality=desktop', { waitUntil: 'load' });
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
for (const h of [0, 0.8]) {
  await page.evaluate((h) => { const a = window.amour; a.setTheme('crimson'); a.themes.f.uHalo.value = h; a.freeCam({ az: 0.3, el: 0.5, zoom: 7, target: a.focus(40) }); a.state.t = 20; }, h);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `shots/zl2-${h}.png` });
}
await browser.close();
