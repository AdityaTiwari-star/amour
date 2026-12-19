import { launch } from './harness.mjs';
const { browser, page, logs } = await launch({ width: 390, height: 780 }, { touch: true });
await page.goto(process.argv[2], { waitUntil: 'load' });
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
await page.waitForTimeout(6000);
console.log(await page.evaluate(() => JSON.stringify({ t: window.amour.state.t, playing: window.amour.state.playing })));
console.log(logs.slice(0, 10).join('\n'));
await browser.close();
