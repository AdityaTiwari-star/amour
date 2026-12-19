// pinch-to-zoom on a touch viewport, save-image download, prefers-reduced-motion.
import path from 'node:path';
import fs from 'node:fs';
import { serve, launch } from './harness.mjs';
import { chromium } from 'playwright-core';
const server = await serve(path.resolve('dist'), 5100 + Math.floor(Math.random() * 100));
const base = `http://127.0.0.1:${server.address().port}/`;

// ── touch pinch ──
{
  const { browser, page, logs } = await launch({ width: 390, height: 844 }, { dpr: 2, touch: true });
  await page.goto(base);
  await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
  console.log('mobile quality preset:', await page.evaluate(() => window.amour.quality + ' ' + window.amour.layout.count));
  await page.evaluate(() => window.amour.setTime(20));
  await page.waitForTimeout(600);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  await touch('touchStart', [[150, 300], [240, 300]]);
  for (let i = 1; i <= 14; i++) { await touch('touchMove', [[150 - i * 8, 300], [240 + i * 8, 300]]); await page.waitForTimeout(30); }
  await touch('touchEnd', []);
  await page.waitForTimeout(2500);
  console.log('pinch zoom →', await page.evaluate(() => +window.amour.rig.goalZoom.toFixed(2)));
  await page.screenshot({ path: 'shots/mobile_pinch.png' });
  // one-finger drag pans while zoomed
  const t0 = await page.evaluate(() => window.amour.rig.goal.t.toArray().map((v) => +v.toFixed(3)));
  await touch('touchStart', [[200, 400]]);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', [[200 + i * 10, 400 + i * 5]]); await page.waitForTimeout(30); }
  await touch('touchEnd', []);
  console.log('pan moved target', t0, '→', await page.evaluate(() => window.amour.rig.goal.t.toArray().map((v) => +v.toFixed(3))));
  console.log(logs.filter((l) => !l.includes('GPU stall')).join('\n'));
  await browser.close();
}

// ── save image ──
{
  const { browser, page } = await launch({ width: 1000, height: 700 });
  const ctx = page.context();
  await page.goto(base);
  await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
  await page.evaluate(() => window.amour.setTime(20));
  await page.waitForTimeout(600);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#save')]);
  await dl.saveAs('shots/saved.png');
  console.log('saved image bytes', fs.statSync('shots/saved.png').size, dl.suggestedFilename());
  await browser.close();
}

// ── reduced motion ──
{
  const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
  const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce' })).newPage();
  await page.goto(base);
  await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  console.log('reduced motion state', await page.evaluate(() => JSON.stringify({ t: window.amour.state.t, playing: window.amour.state.playing, mode: window.amour.state.mode })));
  await page.screenshot({ path: 'shots/reduced.png' });
  await browser.close();
}
server.close();
