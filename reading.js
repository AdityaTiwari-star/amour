import { MathUtils, InstancedBufferAttribute } from "three";

// Recompute only when magnification or pose changes. Pan keeps the same
// phrases in view by translating the entire layout in the vertex shader.
export function readingLayout(mesh) {
  const { open, closed, flight, rect } = mesh.geometry.attributes;
  const labels = new InstancedBufferAttribute(new Float32Array(open.count), 1);
  mesh.geometry.setAttribute("labelSize", labels);
  let previous = "";
  return function layout(scale, time, turn, pitch, aspect) {
    if (scale === 1) return;
    const key = [scale, time, turn, pitch, aspect, innerHeight].join();
    if (key === previous) return;
    previous = key;
    const smooth = (a, b) => MathUtils.smoothstep(time, a, b);
    const height =
      Math.max(11.35, 6.45 / aspect) *
      (1 - 0.61 * smooth(7, 11) + 0.61 * smooth(14, 19));
    const pixels = (innerHeight * scale) / height;
    const size = Math.min(66, 36 + scale * 3);
    const candidates = [];
    const { sin, cos } = Math;
    // Match the petal interpolation and orientation in flower.js.
    for (let i = 0; i < open.count; i++) {
      const layer = flight.getW(i) % 2;
      const f = smooth(8 + 4.7 * layer, 11.7 + 4.7 * layer);
      const x = MathUtils.lerp(closed.getX(i), open.getX(i), f);
      const y = MathUtils.lerp(closed.getY(i), open.getY(i), f);
      const z = MathUtils.lerp(closed.getZ(i), open.getZ(i), f);
      const tilt = pitch + (flight.getW(i) < 1.5 ? 0.48 * smooth(8, 16) : 0);
      const depth = x * sin(turn) + z * cos(turn);
      const h = Math.min(size, (innerWidth * 0.8) / (rect.getZ(i) * 32));
      candidates.push({
        i,
        x: (x * cos(turn) - z * sin(turn)) * pixels,
        y: (y * cos(tilt) - depth * sin(tilt)) * pixels,
        z: y * sin(tilt) + depth * cos(tilt),
        h,
        w: h * rect.getZ(i) * 32,
      });
    }
    // Reserve complete text rectangles, nearest first.
    labels.array.fill(0);
    const grid = new Set();
    for (const { i, x, y, w, h } of candidates.sort((a, b) => b.z - a.z)) {
      const left = Math.floor((x - w / 2) / 8),
        right = Math.floor((x + w / 2) / 8);
      const top = Math.floor((y - h * 0.42) / 8),
        bottom = Math.floor((y + h * 0.42) / 8);
      let free = true;
      for (let row = top; free && row <= bottom; row++)
        for (let col = left; col <= right; col++)
          if (grid.has(row * 65536 + col)) {
            free = false;
            break;
          }
      if (!free) continue;
      labels.setX(i, (h * 2) / innerHeight);
      for (let row = top; row <= bottom; row++)
        for (let col = left; col <= right; col++) grid.add(row * 65536 + col);
    }
    labels.needsUpdate = true;
  };
}
