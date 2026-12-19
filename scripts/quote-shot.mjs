import { launch } from './harness.mjs';
for (const [name, vp, theme] of [['m', { width: 390, height: 780 }, 'rose'], ['d', { width: 1280, height: 720 }, 'ink']]) {
  const { browser, page, logs } = await launch(vp, { touch: name === 'm' });
  await page.goto(`http://localhost:5173/?theme=${theme}&quality=mobile`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
  await page.evaluate(() => { window.amour.state.mode = 'free'; window.amour.setTime(20); window.amour.state.playing = true; });
  await page.waitForFunction(() => document.querySelector('#quote').classList.contains('show'), null, { timeout: 60000 });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `shots/quote-${name}.png` });
  console.log(name, await page.evaluate(() => document.querySelector('#quote').innerText.replace(/\n/g, ' | ')), logs.filter((l) => /pageerror/.test(l)).join());
  await browser.close();
}
