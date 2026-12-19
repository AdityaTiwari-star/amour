import { launch } from './harness.mjs';
const { browser, page } = await launch({ width: 360, height: 640 }, { touch: true });
await page.goto('http://localhost:5173/?quality=mobile&theme=neon', { waitUntil: 'load' });
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
await page.evaluate(() => { window.amour.state.mode = 'free'; window.amour.setTime(20); });
await page.waitForTimeout(3000);
await page.screenshot({ path: 'shots/logo-mobile.png', clip: { x: 0, y: 0, width: 360, height: 110 } });
console.log(await page.evaluate(() => { const h = document.querySelector('header'); return [h.scrollWidth, h.clientWidth, document.querySelector('nav').getBoundingClientRect().left, document.querySelector('#logo').getBoundingClientRect().right]; }));
await browser.close();
