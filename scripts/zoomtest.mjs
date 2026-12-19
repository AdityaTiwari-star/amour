// Real mouse/touch input test: wheel zoom toward cursor, drag, double-click, hover, tap tooltip, reset, replay.
import path from 'node:path';
import { serve, launch } from './harness.mjs';
const [size = '1280x800', tag = 'desk'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const server = await serve(path.resolve('dist'), 4600 + Math.floor(Math.random() * 300));
const { browser, page, logs } = await launch({ width: w, height: h });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
await page.evaluate(() => window.amour.setTime(20));
await page.waitForTimeout(800);
const zoom = () => page.evaluate(() => +window.amour.rig.goalZoom.toFixed(2));
const curZoom = () => page.evaluate(() => +window.amour.rig.zoom.toFixed(2));
const cx = w / 2, cy = h * 0.3;
await page.mouse.move(cx, cy);
const targets = [3, 5, 10, 20, 31];
for (const t of targets) {
  for (let i = 0; i < 60 && (await zoom()) < Math.min(t, 29.99); i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(40); }
  await page.waitForTimeout(1600);
  const name = t > 30 ? 'max' : t;
  await page.screenshot({ path: `shots/${tag}_zoom_${name}.png` });
  console.log('zoom target', t, 'goal', await zoom(), 'cur', await curZoom());
}
// Pan with drag at high zoom, then orbit at 1x after reset.
await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 120, cy + 60, { steps: 8 }); await page.mouse.up();
await page.waitForTimeout(800);
await page.screenshot({ path: `shots/${tag}_pan.png` });
console.log('reset visible', await page.evaluate(() => !document.querySelector('#reset').hidden));
await page.click('#reset');
await page.waitForFunction(() => window.amour.rig.zoom < 1.05, null, { timeout: 90000 }).catch(() => {});
console.log('after reset zoom', await curZoom());
await page.mouse.move(cx, h * 0.4); await page.mouse.down(); await page.mouse.move(cx + 200, h * 0.4 + 20, { steps: 10 }); await page.mouse.up();
await page.waitForTimeout(1200);
await page.screenshot({ path: `shots/${tag}_orbit.png` });
// double-click focus
await page.mouse.dblclick(cx + 80, h * 0.33);
await page.waitForFunction(() => window.amour.rig.zoom > 4.5, null, { timeout: 90000 }).catch(() => {});
await page.waitForTimeout(1500);
console.log('after dblclick zoom', await curZoom());
await page.screenshot({ path: `shots/${tag}_dbl.png` });
// hover + tap tooltip
const hit = await page.evaluate(() => { const a = window.amour; return a.pickPhrase(innerWidth / 2, innerHeight / 2); });
console.log('phrase under centre', hit);
await page.mouse.move(w / 2 + 1, h / 2 + 1); await page.waitForTimeout(300); await page.mouse.move(w / 2, h / 2); await page.waitForTimeout(400);
await page.mouse.click(w / 2, h / 2); await page.waitForTimeout(500);
console.log('tooltip', await page.evaluate(() => document.querySelector('#tip').textContent + ' on=' + document.querySelector('#tip').classList.contains('on')));
await page.screenshot({ path: `shots/${tag}_tip.png` });
// macro tour
await page.click('#reset').catch(() => {});
await page.waitForFunction(() => window.amour.rig.zoom < 1.05, null, { timeout: 90000 }).catch(() => {});
await page.click('#tour'); await page.waitForFunction(() => window.amour.rig.zoom > 7, null, { timeout: 90000 }).catch(() => {}); await page.waitForTimeout(1500);
console.log('tour zoom', await curZoom());
await page.screenshot({ path: `shots/${tag}_tour.png` });
await page.click('#tour'); await page.waitForTimeout(2500);
// replay restores the camera + animation
await page.click('#replay'); await page.waitForTimeout(600);
console.log('replay', await page.evaluate(() => JSON.stringify({ t: +window.amour.state.t.toFixed(2), mode: window.amour.state.mode, zoom: +window.amour.rig.zoom.toFixed(2) })));
await page.screenshot({ path: `shots/${tag}_replay.png` });
console.log(logs.filter((l) => !l.includes('GPU stall')).join('\n'));
await browser.close(); server.close();
