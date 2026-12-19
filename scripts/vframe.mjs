import fs from 'node:fs';
import { launch } from './harness.mjs';
const { browser, page } = await launch({ width: 390, height: 780 }, { touch: true });
await page.goto('http://localhost:5173/?theme=crimson&quality=mobile', { waitUntil: 'load' });
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
const d = await page.evaluate(() => new Promise((res) => {
  window.amour.recordVideo({ w: 270, h: 480, startT: 17.5, hold: 2.5, text: 'Happy birthday my love', to: 'Maya', from: 'Sam', onDone: async (r) => {
    const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(r.blob);
    await new Promise((ok) => { v.onloadeddata = ok; v.onerror = ok; });
    v.currentTime = Math.max(0, v.duration - 0.4); await new Promise((ok) => { v.onseeked = ok; setTimeout(ok, 4000); }); await new Promise((ok) => setTimeout(ok, 400));
    const c = document.createElement('canvas'); c.width = 270; c.height = 480; c.getContext('2d').drawImage(v, 0, 0);
    res({ dur: v.duration, url: c.toDataURL() });
  } });
}));
console.log('duration', d.dur);
fs.writeFileSync('shots/video-last.png', Buffer.from(d.url.split(',')[1], 'base64'));
await browser.close();
