import path from 'node:path';
import { serve, launch } from './harness.mjs';
const server = await serve(path.resolve('dist'), 5300 + Math.floor(Math.random() * 100));
const { browser, page, logs } = await launch({ width: 390, height: 844 }, { dpr: 2, touch: true });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.amour, null, { timeout: 120000 });
const pose = await page.evaluate(() => {
  const { layout } = window.amour, { inst } = layout, { oN } = layout.arrays;
  let best = -1, bz = -9;
  for (let i = 0; i < layout.count; i++) if (inst.sid[i] < 33 && inst.expo[i] > 0.95 && inst.center[i * 3 + 2] + inst.center[i * 3 + 1] * 0.3 > bz) { bz = inst.center[i * 3 + 2] + inst.center[i * 3 + 1] * 0.3; best = i; }
  const c = [inst.center[best * 3], inst.center[best * 3 + 1], inst.center[best * 3 + 2]];
  const n = [oN[best * 4], oN[best * 4 + 1], oN[best * 4 + 2]];
  return { c, az: Math.atan2(n[0], n[2]), el: Math.min(0.5, Math.max(0.1, Math.asin(Math.max(-1, Math.min(1, n[1]))))) };
});
console.log('target', JSON.stringify(pose));
for (const z of [1, 3, 10, 20, 30]) {
  await page.evaluate(([z, p]) => { window.amour.setTime(20); window.amour.freeCam({ az: z === 1 ? 1.5 : p.az, el: z === 1 ? 0.46 : p.el, zoom: z, target: z === 1 ? [0, -0.5, 0] : p.c }); }, [z, pose]);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `shots/mob_${z}x.png` });
  console.log('shot', z);
}
console.log(logs.filter((l) => !l.includes('GPU stall')).join('\n'));
await browser.close(); server.close();
