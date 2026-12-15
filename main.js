import { readingLayout } from "./reading";
import "./style.css";
import * as T from "three";
import { dedication } from "./phrases";
import { atlas, flower } from "./flower";
const counts = { mobile: 9600, desktop: 17000, high: 22186 };
const $ = (s) => document.querySelector(s);
const note = $("p"),
  main = $("main"),
  button = $("#toggle");
note.textContent = dedication;
for (let i = 0; i < 8; i++)
  $("#mark").innerHTML +=
    '<ellipse cy="-8" rx="5" ry="10" transform="rotate(' + 45 * i + ')"/>';
function fallback() {
  $("footer").remove();
  note.style.opacity = 1;
  main.insertAdjacentHTML(
    "afterbegin",
    '<svg style="position:absolute;left:20%;top:12%;width:60%;height:64%" viewBox="-150 -120 300 360"><path stroke="#97dcb2" fill="#39785a" d="M0 0Q-25 120 0 220M-11 143Q-87 145 -108 72Q-36 76 -11 143M-12 97Q15 29 97 37Q67 102 -12 97"/>' +
      Array.from(
        { length: 22 },
        (_, i) =>
          '<ellipse fill="#781d40" stroke="#ffa3c6" cy="-39" rx="55" ry="66" transform="rotate(' +
          137 * i +
          ") scale(" +
          (1 - i * 0.042) +
          ')"/>',
      ).join("") +
      "</svg>",
  );
}
async function run() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2");
  if (!context) return fallback();
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
  const mobile = matchMedia("(pointer:coarse), (max-width:700px)").matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  const scene = new T.Scene(),
    camera = new T.Camera();
  const mesh = flower(counts[mobile ? "mobile" : "desktop"], await atlas());
  scene.add(mesh);
  main.append(canvas);
  const u = mesh.material.uniforms;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let time = reduced ? 20 : 0,
    playing = !reduced,
    yaw = 0,
    pitch = 0,
    last = performance.now();
  const layout = readingLayout(mesh),
    zoom = $("#zoom");
  function draw() {
    u.time.value = time;
    u.turn.value =
      yaw + Math.min(time, 20) * 0.14 + Math.max(0, time - 20) * 0.095;
    u.tilt.value = pitch;
    zoom.hidden = time < 10;
    layout(u.magnify.value, time, u.turn.value, pitch, u.aspect.value);
    renderer.render(scene, camera);
    note.style.opacity = T.MathUtils.smoothstep(time, 17.6, 20);
    const phases = [0, 3, 8, 16, 20];
    const stage = phases.slice(1, 4).filter((x) => time >= x).length;
    document
      .querySelectorAll("span")
      .forEach((s, i) => s.classList.toggle("active", i === stage));
    $("footer").style.setProperty(
      "--progress",
      Math.min(
        100,
        ((stage +
          (time - phases[stage]) / (phases[stage + 1] - phases[stage])) *
          100) /
          3,
      ) + "%",
    );
    canvas.style.cursor =
      time >= 20 || u.magnify.value > 1 ? "grab" : "default";
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    u.aspect.value = innerWidth / innerHeight;
    draw();
  }
  addEventListener("resize", resize);
  resize();
  function controls() {
    const reading = u.magnify.value > 1;
    document.body.classList.toggle("reading", reading);
    zoom.title = reading ? "Reset zoom" : "Zoom in to read";
    zoom.setAttribute("aria-label", zoom.title);
    zoom
      .querySelector("path")
      .setAttribute("d", "M15 15L21 21M7 10H13" + (reading ? "" : "M10 7V13"));
    button.title = playing && !reading ? "Pause" : "Play";
    button.setAttribute("aria-label", button.title);
    button
      .querySelector("path")
      .setAttribute(
        "d",
        playing && !reading ? "M9 6V18M15 6V18" : "M7 5L18 12L7 19Z",
      );
    last = performance.now();
  }
  function replay() {
    mesh.geometry.userData.nextLanguages();
    time = yaw = pitch = 0;
    playing = true;
    pointers.clear();
    u.magnify.value = 1;
    u.pan.value.set(0, 0);
    controls();
    draw();
  }
  button.onclick = () => {
    if (u.magnify.value > 1) {
      playing = true;
      return zoomTo(1, 0, 0);
    }
    if (reduced && !playing && time === 20) return replay();
    playing = !playing;
    controls();
  };
  $("#replay").onclick = replay;
  $("nav").hidden = false;
  controls();
  const pointers = new Map();
  function zoomTo(value, x, y, dx = 0, dy = 0) {
    const next = T.MathUtils.clamp(value, 1, 16);
    const ratio = next / u.magnify.value;
    const pan = u.pan.value;
    pan.x = T.MathUtils.clamp(
      pan.x * ratio +
        (1 - ratio) * ((2 * x) / innerWidth - 1) +
        (2 * dx) / innerWidth,
      1 - next,
      next - 1,
    );
    pan.y = T.MathUtils.clamp(
      pan.y * ratio +
        (1 - ratio) * (1 - (2 * y) / innerHeight) -
        (2 * dy) / innerHeight,
      1 - next,
      next - 1,
    );
    u.magnify.value = next;
    controls();
    draw();
  }
  zoom.onclick = () =>
    zoomTo(
      u.magnify.value > 1 ? 1 : 5,
      innerWidth / 2,
      innerHeight * (time >= 19 ? 0.22 : 0.5),
    );
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (time < 10) return;
      e.preventDefault();
      zoomTo(
        u.magnify.value *
          Math.exp(
            -e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.009 : 0.002),
          ),
        e.clientX,
        e.clientY,
      );
    },
    { passive: false },
  );
  canvas.ondblclick = (e) => {
    if (time >= 10) zoomTo(u.magnify.value > 1 ? 1 : 5, e.clientX, e.clientY);
  };
  canvas.onpointerdown = (e) => {
    if (time < 10 || pointers.size >= 2) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  };
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId);
  canvas.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    pointers.set(e.pointerId, e);
    const dx = e.clientX - prev.clientX,
      dy = e.clientY - prev.clientY;
    if (pointers.size === 2) {
      const other = [...pointers.values()].find((p) => p !== e);
      const distance = (p) =>
        Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
      zoomTo(
        (u.magnify.value * distance(e)) / Math.max(1, distance(prev)),
        (prev.clientX + other.clientX) / 2,
        (prev.clientY + other.clientY) / 2,
        dx / 2,
        dy / 2,
      );
    } else if (u.magnify.value > 1) zoomTo(u.magnify.value, 0, 0, dx, dy);
    else if (time >= 20) {
      yaw -= dx * 0.009;
      pitch = T.MathUtils.clamp(pitch + dy * 0.006, -0.45, 0.45);
      draw();
    }
  };
  function frame(now) {
    if (playing && !pointers.size && u.magnify.value === 1) {
      time += Math.max(0, now - last) / 1000;
      draw();
    }
    last = now;
    requestAnimationFrame(frame);
  }
  document.addEventListener(
    "visibilitychange",
    () => (last = performance.now()),
  );
  requestAnimationFrame(frame);
}
run().catch((e) => {
  console.error(e);
  fallback();
});
