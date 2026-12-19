import { launch } from './harness.mjs';
const ids = (process.argv[2] || 'bow,lake,moor,blvd,noir').split(',');
const { browser, page, logs } = await launch({ width: 1280, height: 720 });
await page.goto('http://localhost:5173/?quality=desktop', { waitUntil: 'load' });
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
await page.evaluate(() => { const a = window.amour; a.state.mode = 'free'; a.setTime(20); });
for (const id of ids) {
  await page.evaluate((id) => window.amour.setTheme(id), id);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `shots/cin-${id}.png` });
  console.log(id);
}
console.log(logs.filter((l) => /rror/.test(l) && !/GL Driver/.test(l)).slice(0, 6).join('\n') || 'no errors');
await browser.close();
