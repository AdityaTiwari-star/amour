import * as T from "three";
import { phrases } from "./phrases";
const files = import.meta.glob("./fonts/*.woff", {
  eager: true,
  import: "default",
});
export async function atlas() {
  const fonts = phrases.map(([, , font = "roman"]) => font);
  await Promise.all(
    [...new Set(fonts)].map(async (name) => {
      document.fonts.add(
        await new FontFace(
          name,
          "url(" + files["./fonts/" + name + ".woff"] + ")",
        ).load(),
      );
    }),
  );
  const sheet = document.createElement("canvas");
  sheet.width = 2048;
  // Four columns keep 117 languages within a 2048px mobile texture.
  const cells = new Map();
  sheet.height =
    64 * Math.ceil(new Set(phrases.map(([, word]) => word)).size / 4);
  const ctx = sheet.getContext("2d");
  ctx.fillStyle = "white";
  ctx.shadowColor = "white";
  ctx.shadowBlur = 1;
  ctx.textAlign = "center";
  const entries = phrases.map(([, word], i) => {
    if (cells.has(word)) return cells.get(word);
    const slot = cells.size;
    const size = fonts[i] === "roman" ? 44 : 30;
    ctx.font = size + "px " + fonts[i];
    ctx.direction = ["arabic", "Hebrew"].includes(fonts[i]) ? "rtl" : "ltr";
    const m = ctx.measureText(word),
      x = (slot % 4) * 512 + 256,
      y = Math.floor(slot / 4) * 64 + 32;
    const width = Math.min(496, m.width + 16);
    ctx.fillText(
      word,
      x,
      y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
      480,
    );
    const rect = [
      x / 2048,
      1 - y / sheet.height,
      width / 2048,
      64 / sheet.height,
    ];
    cells.set(word, rect);
    return rect;
  });
  return { entries, texture: new T.CanvasTexture(sheet) };
}
const { sin, cos, PI } = Math;
const stem = (t) => 0.34 * sin(t * PI * 1.6) * (1 - t);
const heroes = [
  [0, 0],
  [0.49, 0.4],
  [-0.56, -0.32],
  [-0.36, 0.56],
  [0.42, -0.57],
  [-0.64, 0.17],
  [0.68, -0.12],
  [0.06, -0.69],
  [-0.03, 0.71],
];
export function flower(count, { entries, texture }) {
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry());
  geometry.instanceCount = count;
  let seed = 42;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = {
    open: [],
    closed: [],
    axis: [],
    ink: [],
    flight: [],
    rect: [],
  };
  for (let i = 0; i < count; i++) {
    const k = rand(),
      u = rand() * 2 - 1,
      t = rand() ** 0.73,
      a = rand() * 2 * PI;
    let point, bud, axis, color, delay, size;
    if (k < 0.8) {
      const layer = Math.floor((k * 7) / 0.8),
        l = layer / 6,
        n = 3 + Math.floor(layer * 0.65);
      const angle = (2 * PI * Math.floor(rand() * n)) / n + layer * 2.4;
      function petal(v, unfold) {
        const b =
          angle + ((v * 3.72) / n) * (0.55 + 0.45 * sin(t * 2.3)) + 0.52 * t;
        const r = 0.07 + (0.28 + l * 2.4) * sin(t * 1.52) * (1 - 0.26 * v * v);
        const y =
          t * (2.06 - 0.6 * l) +
          0.34 * sin(PI * t) -
          0.94 * l * l * t ** 4 -
          0.52 * v * v * t +
          0.06 * sin(v * 7 + b * 3) * t ** 5;
        const radius = unfold ? r : 0.07 + (0.36 + 0.47 * l) * sin(t * 2.73);
        return [cos(b) * radius, unfold ? y : t * 2.35, sin(b) * radius];
      }
      point = petal(u, true);
      bud = petal(u, false);
      axis = new T.Vector3(...petal(u + 0.01, true))
        .sub(new T.Vector3(...point))
        .normalize()
        .toArray();
      const rim = t ** 6;
      color = [
        1,
        0.14 + 0.49 * rim + 0.1 * l,
        0.38 + 0.4 * rim + 0.08 * l,
        0.28 + 0.7 * t * t,
      ];
      delay = l;
      size = 0.055 + 0.05 * l;
    } else {
      const leaf = k > 0.862;
      if (leaf) {
        const side = k > 0.932 ? 1 : -1,
          h = side > 0 ? 0.48 : 0.215;
        const w = 0.56 * sin(PI * t) ** 0.85;
        point = [
          stem(h) + side * t * 1.92,
          5 * (h - 1) + 1.05 * t + 0.34 * sin(PI * t) + u * w * 0.83,
          0.35 * t + u * w * 0.75 + 0.15 * Math.abs(u) * sin(t * PI),
        ];
        axis = [side, 0.52 + 0.54 * cos(t * PI), 0.17];
      } else {
        point = [stem(t) + 0.065 * cos(a), 5 * (t - 1), 0.065 * sin(a)];
        axis = [0.28 * cos(t * 5), 1, 0];
      }
      bud = point;
      delay = leaf ? 0.53 + 0.46 * t : 0.59 * t;
      size = leaf ? 0.095 : 0.064;
      color = [
        0.44 + 0.29 * t,
        1,
        0.65 + 0.17 * t,
        leaf ? 0.35 + 0.46 * Math.abs(u) : 0.53,
      ];
    }
    data.open.push(...point);
    data.closed.push(...bud);
    data.axis.push(...axis);
    data.ink.push(...color);
    const hero = heroes[i];
    data.flight.push(
      ...(hero || [rand() * 2.5 - 1.25, rand() * 2.5 - 1.25]),
      hero ? 2 + i : rand(),
      delay + (k < 0.8 ? 0 : 2),
    );
    data.rect.push(...entries[i % entries.length].slice(0, 4));
    data.axis.push(size);
  }
  for (const [key, list] of Object.entries(data))
    geometry.setAttribute(
      key,
      new T.InstancedBufferAttribute(
        new Float32Array(list),
        list.length / count,
      ),
    );
  let offset = 0;
  geometry.userData.nextLanguages = () => {
    offset = (offset + heroes.length) % entries.length;
    const rect = geometry.getAttribute("rect");
    for (let i = 0; i < count; i++)
      rect.setXYZW(i, ...entries[(i + offset) % entries.length]);
    rect.needsUpdate = true;
  };
  const uniforms = {
    map: { value: texture },
    magnify: { value: 1 },
    pan: { value: new T.Vector2() },
    time: { value: 0 },
    aspect: { value: 1 },
    turn: { value: 0 },
    tilt: { value: 0 },
  };
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
 attribute vec3 open,closed;
 attribute float labelSize;
 uniform float magnify;
 uniform vec2 pan;
 attribute vec4 axis,ink,flight,rect;
 uniform float time,aspect,turn,tilt;
 varying vec2 tex;
 varying vec4 tint;
 mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 vec3 pose(vec3 p,bool pink){
 
 p.xz=rot(turn)*p.xz;
 p.yz=rot(tilt+(pink?.48*smoothstep(8.,16.,time):0.))*p.yz;
 return p;
 }
 void main(){
 float d=flight.z;
 bool hero=d>1.,pink=flight.w<1.5;
 float layer=mod(flight.w,2.);
 float gather=smoothstep(3.+layer*1.8+float(pink)*.52,5.6+layer*1.8+float(pink)*1.95+fract(d),time);
 float bloom=smoothstep(8.+4.7*layer,11.7+4.7*layer,time);
 vec3 p=pose(mix(closed,open,bloom),pink);
 vec3 dir=pose(normalize(axis.xyz),pink);
 float reveal=smoothstep(14.,19.,time);
 float zoom=mix(1.,.39,smoothstep(7.,11.,time))+.61*reveal;
 float height=max(11.35,6.45/aspect)*zoom;
 p.y+=mix(1.86,-1.05,smoothstep(6.,10.,time))+2.91*reveal;
 vec2 view=vec2(aspect,1.);
 vec2 target=p.xy*2./height;
 vec2 start=flight.xy*view;
 start+=vec2(sin(time*.57+d*25.),cos(time*.41+d*19.))*(hero?.032:.12);
 // Project drifting text from staggered depths before it joins the surface.
 float perspective=hero?1.:1./(1.+(1.-d)*4.-.026*min(time,6.));
 start*=perspective;
 vec2 center=mix(rot(gather*6.283*(pink?1.:-.55))*start,target,gather);
 float small=min(aspect*1.32,1.);
 float h=hero?(d==2.?.19:.115)*small:(.011+.039*pow(d,36.))*small;
 float w=rect.z*32.;
 if(hero)h=min(h,(d==2.?1.04:.56)*aspect/w);
 vec2 quad=position.xy*vec2(w,1.)*perspective*h*(1.+.06*sin(d*12.+time));
 if(dot(dir.xy,vec2(1.,0.))<0.)dir=-dir;
 float angle=atan(dir.y,dir.x+.001);
 vec2 woven=rot(angle)*position.xy*vec2(min(w,4.25)*(.64+.36*length(dir.xy)),1.24)*axis.w*2./height;
 bool reading=magnify>1. && labelSize>0.;
 vec2 glyph=reading?position.xy*vec2(w,1.)*labelSize:mix(quad,woven,gather)*magnify;
 gl_Position=vec4((center*magnify+glyph)/view+pan,0.,1.);
 tex=rect.xy+position.xy*rect.zw;
 vec4 initial=vec4(hero?vec3(1.,.72,.81):ink.rgb,hero?1.:step(.95,d)*(.12+.42*pow(d,75.)));
 if(!pink||d==4.||d==7.)initial.rgb=vec3(.63,1.,.79);
 initial.a*=1.-smoothstep(.73,.94,abs(start.y));
 float light=clamp(.81+.39*p.z,.18,1.24);
 vec3 color=ink.rgb*mix(.57,1.,light);
 tint=mix(initial,vec4(color,ink.a*light),smoothstep(.35,1.,gather));
 if(magnify>1.){
   if(reading)tint=vec4(pink?vec3(1.,.72,.82):vec3(.67,1.,.8),1.);
   else tint.a*=.055;
 }
 }`,
      fragmentShader: `
 uniform sampler2D map;
 varying vec2 tex;
 varying vec4 tint;
 void main(){gl_FragColor=vec4(tint.rgb,tint.a*texture2D(map,tex,-.65).a);}`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}
