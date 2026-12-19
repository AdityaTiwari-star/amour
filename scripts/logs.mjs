import { launch } from './harness.mjs';
const { browser, page, logs } = await launch({ width: 800, height: 450 });
await page.goto(process.argv[2] || 'http://localhost:5173/?quality=mobile', { waitUntil: 'load' });
await page.waitForTimeout(12000);
console.log(logs.filter((l) => !/GL Driver|vite/.test(l)).slice(0, 12).join('\n').slice(0, 3000) || 'no logs');
await browser.close();
