import fs from 'node:fs';
import { launch } from './harness.mjs';
const base = process.env.BASE || 'http://localhost:5173/';
const T0 = Date.now(); const log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
const { browser, page, logs } = await launch({ width: 390, height: 780 }, { touch: true });
await page.goto(base + '?theme=moon&to=Maya&from=Sam&dedication=Happy%20birthday%20my%20love&lang=5&quality=mobile', { waitUntil: 'load' });
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
log('loaded', JSON.stringify(await page.evaluate(() => ({ ded: document.querySelector('#dedication').textContent, greet: document.querySelector('#greet').textContent, from: document.querySelector('#fromLine span').textContent, lang: window.amour.state.lang, theme: window.amour.themes.theme.id, title: document.title }))));
await page.evaluate(() => window.amour.setTime(2.6)); await page.waitForFunction(() => +getComputedStyle(document.querySelector('#greet')).opacity > 0.8, null, { timeout: 60000 }).catch(() => log('greet not visible'));
await page.screenshot({ path: 'shots/gift-greet.png' }); log('greet shot');
await page.evaluate(() => { window.amour.state.mode = 'free'; window.amour.setTime(20); });
await page.waitForFunction(() => document.querySelector('#fromLine').classList.contains('show') && +document.querySelector('#dedication').style.opacity > 0.9, null, { timeout: 90000 }).catch(() => log('end ui not shown'));
await page.waitForTimeout(3000);
await page.screenshot({ path: 'shots/gift-end.png' }); log('end shot');
// postcard
const pc = await page.evaluate(async () => { const b = await window.amour.makePostcard({ text: 'Happy birthday my love', to: 'Maya', from: 'Sam' }); return b.size; });
log('postcard bytes', pc);
await page.screenshot({ path: 'shots/after-postcard.png' }); log('page still fine after postcard');
// video: short, tiny
const v = await page.evaluate((MM) => new Promise((res) => {
  const h = window.amour.recordVideo({ w: 270, h: 480, startT: 17.5, hold: 2, mime: MM, text: 'Happy birthday my love', to: 'Maya', from: 'Sam', onDone: (r) => res({ ok: r.ok, bytes: r.bytes, mime: r.mime }) });
  if (!h) res('unsupported');
  setTimeout(() => res('TIMEOUT'), 150000);
}), process.env.MIME || undefined);
log('video', JSON.stringify(v));
await page.screenshot({ path: 'shots/after-video.png' });
log(logs.filter((l) => /error/i.test(l)).slice(0, 8).join(' | ') || 'no errors');
await browser.close();
