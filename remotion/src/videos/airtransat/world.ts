// Air Transat Flight 236 (2001): wrong hydraulic part chafed a fuel
// line, cross-feed fed the leak, both engines flamed out over the
// Atlantic, 65-nautical-mile glide to Lajes in the Azores, hard
// 200-knot touchdown shredding locked tyres, all 306 survived.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 165, el: 20 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 162 },
  6: { az: 162 }, 7: { az: 162 }, 8: { az: 162 }, 9: { az: 162 }, 10: { az: 162 },
  11: { az: 165, el: 20 }, 12: { az: 165, el: 18 }, 13: { az: 165, el: 20 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private airport = new THREE.Group(); private skyfield = new THREE.Group();
  private dragstrip = new THREE.Group(); private scalesSet = new THREE.Group();
  private bikeSet = new THREE.Group(); private hangar = new THREE.Group();
  private plane = new THREE.Group(); private glider = new THREE.Group();
  private bike = new THREE.Group(); private flag = new THREE.Group();
  private fanL = new THREE.Group(); private fanR = new THREE.Group();
  private gearNose = new THREE.Group(); private gearMain = new THREE.Group();
  private rat = new THREE.Group(); private slide = new THREE.Group();
  private gaugeBoard = new THREE.Group(); private dripstick = new THREE.Group();
  private pipes = new THREE.Group(); private masks = new THREE.Group();
  private fuelL: THREE.Mesh | null = null; private fuelR: THREE.Mesh | null = null;
  private valve: THREE.Group | null = null; private lamps: THREE.MeshBasicMaterial[] = [];
  private leakDrops: THREE.Mesh[] = []; private smoke: THREE.Mesh[] = []; private leakStream: THREE.Mesh | null = null;
  private hose = new THREE.Group(); private scaleL = new THREE.Group(); private scaleR = new THREE.Group();
  private cars: THREE.Group[] = []; private sparks: THREE.Mesh[] = []; private confetti: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9"), glassDark = M("glassDark", "#243a4c");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a"), orange = M("safetyOrange", "#e8762a");
    const navy = M("airlineNavy", "#2c4a7c"), teal = M("seaTeal", "#2f7fa3");
    const brass = M("brass", "#b07a3a"), rubber = M("rubber", "#2a2a30");
    const asphalt = M("asphalt", "#4a4f58"), tarmac = M("tarmac", "#8a8f96");

    // ---------- hero Boeing 767 (nose +x, fuselage centre = group origin) ----------
    {
      const P = this.plane;
      const body = cyl(white, 1.05, 1.05, 9.6, 0, 0, 0, 26); body.rotation.z = Math.PI / 2; P.add(body);
      P.add(sph(white, 1.05, 4.8, 0.02, 0, 1.45, 0.96, 0.96)); // nose
      const tailCone = cyl(white, 0.42, 1.02, 2.6, -6.0, 0.28, 0, 20); tailCone.rotation.z = Math.PI / 2 - 0.16; P.add(tailCone);
      P.add(bx(navy, -5.2, -0.28, 1.0, 5.6, 0.02, 1.09)); // cheatline, camera side
      P.add(bx(navy, -5.2, -0.28, -1.09, 5.6, 0.02, -1.0));
      P.add(bx(navy, -5.2, -1.06, -0.7, 5.2, -0.78, 0.7)); // belly stripe
      for (let i = 0; i < 11; i++) P.add(bx(glassDark, -4.4 + i * 0.88 - 0.2, 0.34, 1.0, -4.4 + i * 0.88 + 0.2, 0.72, 1.1));
      P.add(bx(glassDark, 4.55, 0.42, 0.55, 5.75, 0.82, 1.02)); // cockpit windows
      P.add(bx(glassDark, 4.55, 0.42, -1.02, 5.75, 0.82, -0.55));
      P.add(bx(cream, 3.7, -0.5, 1.02, 4.25, 0.75, 1.1)); // front door
      P.add(bx(cream, -4.9, -0.5, 1.02, -4.35, 0.75, 1.1)); // rear door
      for (const sz of [-1, 1]) { // swept wings + engines
        const wing = bx(steel, -1.7, -0.62, sz > 0 ? 0.6 : -5.4, 1.15, -0.34, sz > 0 ? 5.4 : -0.6);
        wing.rotation.y = sz * -0.22; P.add(wing);
        P.add(bx(navy, -0.35, -0.42, sz > 0 ? 5.22 : -5.42, 0.15, 0.28, sz > 0 ? 5.42 : -5.22)); // winglet
        const eng = new THREE.Group(); eng.position.set(0.75, -1.28, sz * 2.75);
        const nac = cyl(white, 0.74, 0.66, 2.15, 0, 0, 0, 20); nac.rotation.z = Math.PI / 2; eng.add(nac);
        eng.add(bx(navy, -1.05, -0.22, 0.62, 1.05, 0.08, 0.74));
        const intake = mesh(new THREE.TorusGeometry(0.65, 0.12, 10, 24), steelD, 1.08, 0, 0); intake.rotation.y = Math.PI / 2; eng.add(intake);
        const fan = sz > 0 ? this.fanR : this.fanL; fan.position.set(1.04, 0, 0);
        fan.add(sph(steelD, 0.17, 0, 0, 0));
        for (let i = 0; i < 9; i++) {
          const blade = bx(steel, -0.03, 0.12, -0.09, 0.03, 0.52, 0.09);
          const holder = new THREE.Group(); holder.rotation.x = (i / 9) * Math.PI * 2; holder.add(blade); fan.add(holder);
        }
        eng.add(fan); P.add(eng);
        const stab = bx(steel, -7.1, 0.55, sz > 0 ? 0.3 : -2.5, -5.9, 0.78, sz > 0 ? 2.5 : -0.3);
        stab.rotation.y = sz * -0.18; P.add(stab);
      }
      const fin = bx(navy, -7.15, 0.7, -0.13, -5.55, 3.15, 0.13); fin.rotation.z = 0.08; P.add(fin);
      const star = mesh(new THREE.BoxGeometry(0.58, 0.58, 0.1), white, -6.5, 1.95, 0.18); star.rotation.z = Math.PI / 4; P.add(star); // plain star, no logo text
      // landing gear
      const GN = this.gearNose; GN.position.set(3.9, -0.95, 0);
      GN.add(cyl(steelD, 0.09, 0.09, 1.05, 0, -0.5, 0, 10));
      for (const wz of [-0.22, 0.22]) { const wh = cyl(rubber, 0.34, 0.34, 0.2, 0, -1.08, wz, 16); wh.rotation.x = Math.PI / 2; GN.add(wh); }
      P.add(GN);
      const GM = this.gearMain;
      for (const sz of [-1, 1]) {
        GM.add(cyl(steelD, 0.11, 0.11, 1.0, -0.35, -1.35, sz * 1.15, 10));
        for (const wx of [-0.75, 0.05]) { const wh = cyl(rubber, 0.42, 0.42, 0.26, wx, -1.92, sz * 1.15, 16); wh.rotation.x = Math.PI / 2; GM.add(wh); }
      }
      P.add(GM);
      // ram air turbine (drops when both engines stop)
      const RAT = this.rat; RAT.position.set(1.6, -1.15, 0.55);
      RAT.add(cyl(steelD, 0.06, 0.06, 0.55, 0, -0.2, 0, 8));
      for (let i = 0; i < 3; i++) {
        const bl = bx(yellow, -0.03, 0.05, -0.08, 0.03, 0.48, 0.08);
        const holder = new THREE.Group(); holder.rotation.x = (i / 3) * Math.PI * 2; holder.add(bl); RAT.add(holder);
      }
      RAT.visible = false; P.add(RAT);
      // fuel leak stream from the right engine, trailing back and down
      const stream = cyl(new THREE.MeshBasicMaterial({ color: "#e8762a", transparent: true, opacity: 0.85 }), 0.1, 0.24, 6.4, -2.6, -2.15, 2.75, 10);
      stream.rotation.z = Math.PI / 2 - 0.32; stream.castShadow = false; stream.layers.set(NOINK);
      stream.visible = false; P.add(stream); this.leakStream = stream;
      // evacuation slide (rear door, camera side)
      const SL = this.slide; SL.position.set(-4.6, -0.45, 1.05);
      const chute = bx(orange, -0.55, -1.75, 0, 0.55, 0, 2.3); chute.rotation.x = 0.62; SL.add(chute);
      SL.visible = false; P.add(SL);
      P.traverse((o) => { o.frustumCulled = false; });
      R.add(P);
    }
    // small sailplane (paper-glider analogy)
    {
      const G = this.glider;
      const b = cyl(cream, 0.34, 0.2, 3.6, 0, 0, 0, 14); b.rotation.z = Math.PI / 2; G.add(b);
      G.add(sph(glassSolid, 0.34, 0.7, 0.24, 0, 1.7, 0.8, 0.9));
      const wing = bx(white, -0.35, 0.28, -3.4, 0.45, 0.42, 3.4); G.add(wing);
      G.add(bx(red, -1.95, 0.05, -0.08, -1.45, 1.05, 0.08));
      G.add(bx(white, -1.95, 0.28, -0.95, -1.5, 0.42, 0.95));
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // Canada flag (red-white-red, maple diamond, no text)
    {
      const F = this.flag;
      F.add(cyl(steelD, 0.05, 0.06, 4.2, 0, 2.1, 0, 8));
      F.add(bx(red, 0.06, 2.9, -0.03, 0.62, 4.05, 0.03));
      F.add(bx(white, 0.62, 2.9, -0.03, 1.72, 4.05, 0.03));
      F.add(bx(red, 1.72, 2.9, -0.03, 2.28, 4.05, 0.03));
      const leaf = bx(red, 1.02, 3.22, 0.03, 1.32, 3.72, 0.08); leaf.rotation.z = Math.PI / 4; F.add(leaf);
      R.add(F);
    }
    // fire trucks
    const carCols = ["#c0353a", "#c0353a", "#f7f2e4", "#c0353a"];
    for (let i = 0; i < 4; i++) {
      const C = new THREE.Group(); const cm = M("car" + i, carCols[i]);
      C.add(bx(cm, -1.7, 0.42, -0.55, 1.15, 0.92, 0.55));
      C.add(bx(cm, 1.15, 0.3, -0.42, 2.15, 0.62, 0.42)); // long nose
      C.add(bx(glassDark, -0.75, 0.92, -0.45, 0.35, 1.42, 0.45)); // cabin
      C.add(bx(steel, -2.0, 1.5, -0.28, 0.9, 1.72, 0.28)); // ladder on top
      C.add(cyl(steelD, 0.07, 0.09, 0.75, -1.25, 0.95, 0.62, 8)); // exhaust stack
      for (const [wx, wz, wr] of [[-1.25, 0.62, 0.52], [-1.25, -0.62, 0.52], [1.55, 0.5, 0.34], [1.55, -0.5, 0.34]] as const) {
        const wh = cyl(rubber, wr, wr, 0.3, wx, wr, wz, 16); wh.rotation.x = Math.PI / 2; C.add(wh);
        const hub = cyl(steel, wr * 0.45, wr * 0.45, 0.34, wx, wr, wz, 12); hub.rotation.x = Math.PI / 2; C.add(hub);
      }
      C.traverse((o) => { o.frustumCulled = false; });
      this.cars.push(C); R.add(C);
    }
    // sparks (nose scrape) + confetti (survived / callback)
    for (let i = 0; i < 26; i++) {
      const sp = sph(new THREE.MeshBasicMaterial({ color: i % 3 ? "#ffd76a" : "#ff9a3a" }), 0.14, 0, 0, 0);
      sp.castShadow = false; sp.visible = false; sp.layers.set(NOINK); this.sparks.push(sp); R.add(sp);
    }
    const buntCols = ["#c0353a", "#f7f2e4", "#2c4a7c", "#e8b93a"];
    for (let i = 0; i < 30; i++) {
      const cf = mesh(new THREE.PlaneGeometry(0.34, 0.22), new THREE.MeshBasicMaterial({ color: buntCols[i % 4], side: THREE.DoubleSide }));
      cf.castShadow = false; cf.visible = false; cf.layers.set(NOINK); this.confetti.push(cf); R.add(cf);
    }

    for (let i = 0; i < 26; i++) {
      const dr = sph(new THREE.MeshBasicMaterial({ color: "#e8762a" }), 0.13, 0, 0, 0);
      dr.castShadow = false; dr.visible = false; dr.layers.set(NOINK); this.leakDrops.push(dr); R.add(dr);
    }
    for (let i = 0; i < 18; i++) {
      const sm = sph(new THREE.MeshBasicMaterial({ color: "#8a9098", transparent: true, opacity: 0.7 }), 0.42, 0, 0, 0);
      sm.castShadow = false; sm.visible = false; sm.layers.set(NOINK); this.smoke.push(sm); R.add(sm);
    }
    // chafing pipes prop (shot 3): blue hydraulic line millimetres above orange fuel line
    {
      const PP = this.pipes; PP.position.set(0, 1.55, 1.7); PP.rotation.y = 0.1;
      const hyd = cyl(M("hydBlue", "#2c6aa8"), 0.34, 0.34, 7.6, 0, 0.42, 0, 18); hyd.rotation.z = Math.PI / 2; PP.add(hyd);
      const fuel = cyl(M("fuelOrange", "#e8762a"), 0.34, 0.34, 7.6, 0, -0.34, 0, 18); fuel.rotation.z = Math.PI / 2; PP.add(fuel);
      for (const px of [-2.9, 2.9]) {
        PP.add(bx(steelD, px - 0.16, -1.55, -0.16, px + 0.16, 0.75, 0.16));
        const ring1 = mesh(new THREE.TorusGeometry(0.38, 0.09, 8, 20), steelD, px, 0.42, 0); ring1.rotation.y = Math.PI / 2; PP.add(ring1);
        const ring2 = mesh(new THREE.TorusGeometry(0.38, 0.09, 8, 20), steelD, px, -0.34, 0); ring2.rotation.y = Math.PI / 2; PP.add(ring2);
      }
      PP.add(bx(yellow, -0.55, -0.62, 0.3, 0.55, -0.1, 0.42)); // worn shiny patch where they rub
      const wrench = new THREE.Group(); wrench.position.set(2.2, -1.15, 0.55); wrench.rotation.z = 0.7;
      wrench.add(bx(steel, -0.09, -0.75, -0.05, 0.09, 0.75, 0.05));
      const whead = mesh(new THREE.TorusGeometry(0.26, 0.1, 8, 18), steel, 0, 0.9, 0); wrench.add(whead);
      PP.add(wrench);
      PP.traverse((o) => { o.frustumCulled = false; });
      PP.visible = false; R.add(PP);
    }
    // cabin oxygen masks + low seat backs (shot 11 foreground)
    {
      const MK = this.masks; MK.position.set(0, 0, 3.1);
      MK.add(bx(cream, -4.4, 4.72, -0.22, 4.4, 5.28, 0.22)); // overhead panel
      for (let i = 0; i < 4; i++) {
        const mx = -3.3 + i * 2.2;
        MK.add(cableBetween(rubber, V(mx, 4.72, 0), V(mx + 0.22, 3.62, 0.08), 0.032));
        const cup = sph(yellow, 0.34, mx + 0.26, 3.38, 0.1, 1, 0.82, 0.72); MK.add(cup); // round mask cup
        MK.add(bx(rubber, mx - 0.08, 3.62, 0.3, mx + 0.6, 3.76, 0.4)); // strap
        MK.add(bx(M("seatBlue", "#2c4a7c"), mx - 0.78, 0, -0.3, mx + 0.78, 1.18, 0.26)); // low seat back
        MK.add(bx(cream, mx - 0.5, 1.18, -0.26, mx + 0.5, 1.5, 0.22)); // headrest
      }
      MK.traverse((o) => { o.frustumCulled = false; });
      MK.visible = false; R.add(MK);
    }
    const groundTrees = (G: THREE.Group, zBack: number, n = 11) => {
      const b = new Batch();
      for (let i = 0; i < n; i++) prop(b, kit, i % 3 ? "tree_oak" : "tree_cone", -30 + i * 6.0, 0, zBack - (i % 3) * 2.5, 6 + (i % 4));
      b.build(G, false);
    };
    const houses = (G: THREE.Group, z: number, n = 6) => {
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae", "#e0c8b0"];
      for (let i = 0; i < n; i++) {
        const x = -24 + i * 9.2, h = 4.6 + ((i * 41) % 3);
        const hg = new THREE.Group(); hg.position.set(x, 0, z - (i % 2) * 2);
        hg.add(bx(M("house" + (i % 6), cols[i % 6]), -2.8, 0, -2.3, 2.8, h, 2.3));
        const rf = mesh(new THREE.ConeGeometry(4.0, 2.3, 4), lam("roof" + (i % 2), () => ({ map: roofHD(i % 2 ? "#8f97a8" : "#a34a3a", i % 2 === 1) })), 0, h + 1.15, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.85); hg.add(rf);
        for (const wx of [-1.4, 1.4]) hg.add(bx(glassSolid, wx - 0.55, h * 0.42, 2.3, wx + 0.55, h * 0.42 + 1.4, 2.42));
        G.add(hg);
      }
    };

    // ---------- airport (Montreal): tarmac, terminal, tower, fuel truck, stairs ----------
    {
      const G = this.airport, b = new Batch();
      b.add(quadUp(-70, 70, -55, 35, 46, 30, -0.06), lam("airportGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-34, 34, -14, 12, 22, 9, 0.0), tarmac);
      b.build(G, false);
      for (let i = 0; i < 9; i++) G.add(bx(white, -28 + i * 7, 0.02, -5.4, -24.5 + i * 7, 0.1, -4.9)); // runway dashes
      G.add(bx(yellow, -34, 0.02, 3.4, 34, 0.1, 3.75)); // taxi line
      // terminal + control tower behind
      G.add(bx(cream, -17, 0, -24, 13, 6.4, -19));
      for (let i = 0; i < 9; i++) G.add(bx(glassSolid, -15.5 + i * 3.3 - 0.95, 2.2, -19, -15.5 + i * 3.3 + 0.95, 5.0, -18.85));
      G.add(bx(red, -17.5, 6.4, -24.5, 13.5, 7.1, -18.5));
      const tower = new THREE.Group(); tower.position.set(17.5, 0, -21);
      tower.add(cyl(stone, 1.15, 1.6, 11, 0, 5.5, 0, 14));
      tower.add(cyl(glassDark, 2.15, 1.75, 2.0, 0, 12.0, 0, 14));
      tower.add(cyl(red, 2.45, 2.45, 0.55, 0, 13.25, 0, 14));
      G.add(tower);
      houses(G, -27, 6); groundTrees(G, -23);
      // fuel truck (right) + hose to the wing
      const truck = new THREE.Group(); truck.position.set(11.2, 0, 3.4); truck.rotation.y = -0.25;
      truck.add(bx(yellow, -2.4, 0.75, -0.95, 1.3, 2.35, 0.95));
      truck.add(bx(red, 1.3, 0.65, -0.9, 2.7, 1.95, 0.9));
      truck.add(bx(glassDark, 2.0, 1.25, -0.92, 2.68, 1.85, 0.92));
      const tank = cyl(steel, 0.92, 0.92, 3.4, -0.55, 2.95, 0, 18); tank.rotation.z = Math.PI / 2; truck.add(tank);
      for (const [wx, wz] of [[-1.7, 0.95], [1.9, 0.95], [-1.7, -0.95], [1.9, -0.95]] as const) {
        const wh = cyl(rubber, 0.52, 0.52, 0.3, wx, 0.52, wz, 16); wh.rotation.x = Math.PI / 2; truck.add(wh);
      }
      G.add(truck);
      const HO = this.hose;
      HO.add(cableBetween(rubber, V(9.6, 2.6, 3.0), V(3.4, 1.7, 0.6), 0.13));
      HO.add(cableBetween(rubber, V(3.4, 1.7, 0.6), V(0.6, 2.15, -0.6), 0.13));
      HO.visible = false; G.add(HO);
      // boarding stairs (left) + cones + baggage carts
      const stairs = new THREE.Group(); stairs.position.set(-6.2, 0, 2.2); stairs.rotation.y = 0.5;
      for (let i = 0; i < 6; i++) stairs.add(bx(steel, -1.5 + i * 0.55, 0.35 + i * 0.42, -0.8, -0.95 + i * 0.55, 0.62 + i * 0.42, 0.8));
      stairs.add(bx(steelD, -1.8, 0, -0.85, 2.2, 0.35, 0.85));
      G.add(stairs);
      for (const cx of [-8.5, -4.5, 4.5, 9.5]) {
        const cone = mesh(new THREE.ConeGeometry(0.42, 1.05, 14), orange, cx, 0.53, 4.6); G.add(cone);
        G.add(bx(white, cx - 0.24, 0.44, 4.38, cx + 0.24, 0.6, 4.82));
      }
      for (const cx of [-10.5, 11.5]) {
        G.add(bx(navy, cx - 1.4, 0.55, -3.4, cx + 1.4, 1.75, -1.9));
        G.add(bx(cream, cx - 1.0, 1.75, -3.2, cx + 0.2, 2.35, -2.1));
        G.add(bx(red, cx + 0.3, 1.75, -3.2, cx + 1.1, 2.2, -2.1));
      }
      R.add(G);
    }
    // blank gauge board + dripstick (shot 3)
    {
      const GB = this.gaugeBoard; GB.position.set(2.45, 0, 2.0); GB.scale.setScalar(0.8); GB.rotation.y = 0.18;
      GB.add(bx(steelD, -1.55, 1.15, -0.14, 1.55, 3.35, 0.14));
      GB.add(bx(black, -1.35, 1.35, 0.14, 1.35, 3.15, 0.22));
      for (let i = 0; i < 3; i++) {
        const ring = mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 22), brass, -0.85 + i * 0.85, 2.55, 0.26); GB.add(ring);
        GB.add(cyl(M("gaugeBlank", "#3a414c"), 0.4, 0.4, 0.08, -0.85 + i * 0.85, 2.55, 0.24, 20)).children;
        const face = GB.children[GB.children.length - 1] as THREE.Mesh; face.rotation.x = Math.PI / 2;
      }
      for (let i = 0; i < 3; i++) {
        const lm = new THREE.MeshBasicMaterial({ color: "#c0353a" });
        const lamp = sph(lm, 0.17, -0.85 + i * 0.85, 1.78, 0.3); lamp.castShadow = false; lamp.layers.set(NOINK);
        GB.add(lamp); this.lamps.push(lm);
      }
      for (const lx of [-1.2, 1.2]) GB.add(bx(steelD, lx - 0.1, 0, -0.1, lx + 0.1, 1.2, 0.1));
      GB.visible = false; R.add(GB);
      const DS = this.dripstick; DS.position.set(2.35, 0, 2.6);
      DS.add(cyl(brass, 0.07, 0.07, 3.1, 0, 1.55, 0, 10));
      DS.add(sph(red, 0.2, 0, 3.2, 0));
      for (let i = 0; i < 5; i++) DS.add(bx(black, -0.16, 0.7 + i * 0.5, 0.05, 0.16, 0.82 + i * 0.5, 0.12));
      DS.visible = false; R.add(DS);
    }
    // ---------- sky: Atlantic ocean far below, Azores island + mini runway ----------
    {
      const G = this.skyfield;
      const ocean = mesh(new THREE.PlaneGeometry(240, 170), M("oceanDeep", "#1f6f96"), 0, -29.2, -25);
      ocean.rotation.x = -Math.PI / 2; ocean.castShadow = false; G.add(ocean);
      for (let i = 0; i < 26; i++) { // whitecap streaks
        const wx = -95 + ((i * 37) % 190), wz = -95 + ((i * 53) % 130);
        G.add(bx(white, wx, -29.05, wz, wx + 4.5 + (i % 4), -28.95, wz + 0.55));
      }
      const isle = sph(M("isleGreen", "#5e8c4a"), 26, 8, -32.5, -46, 1.25, 0.16, 0.72); isle.castShadow = false; G.add(isle);
      const hill = mesh(new THREE.ConeGeometry(11, 7.5, 18), M("isleHill", "#4a7a42"), 26, -26.2, -46); hill.castShadow = false; G.add(hill);
      const hill2 = mesh(new THREE.ConeGeometry(8, 5.5, 16), M("isleHill2", "#6e9c5e"), -4, -27.2, -48); hill2.castShadow = false; G.add(hill2);
      G.add(bx(asphalt, -12, -28.35, -31.5, 32, -28.12, -26.5)); // island runway below
      for (let i = 0; i < 7; i++) G.add(bx(white, -9 + i * 6.2, -28.1, -29.25, -5.6 + i * 6.2, -28.04, -28.75));
      G.add(bx(cream, 16, -28.1, -38, 24, -25.4, -34.5)); // tiny terminal
      G.add(cyl(stone, 0.9, 1.3, 6.5, 28, -24.8, -37, 10)); // tiny tower
      R.add(G);
    }
    // ---------- Lajes island runway: ocean surround, edge lights, fire station ----------
    {
      const G = this.dragstrip, b = new Batch();
      b.add(quadUp(-75, 75, -55, 35, 50, 30, -0.06), lam("stripGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-36, 36, -5.2, 5.2, 24, 4, 0.0), asphalt);
      b.build(G, false);
      const sea = mesh(new THREE.PlaneGeometry(260, 190), teal, 0, -0.35, -18);
      sea.rotation.x = -Math.PI / 2; sea.castShadow = false; G.add(sea);
      for (const lz of [-3.4, 3.4]) G.add(bx(white, -36, 0.02, lz - 0.14, 36, 0.1, lz + 0.14));
      for (let i = 0; i < 10; i++) G.add(bx(white, -32 + i * 7, 0.02, -0.16, -28.6 + i * 7, 0.1, 0.16)); // centreline
      for (let i = 0; i < 8; i++) G.add(bx(white, -35.5, 0.02, -3 + i * 0.86, -33.2, 0.1, -2.55 + i * 0.86)); // threshold piano keys
      for (let i = 0; i < 13; i++) for (const lz of [-4.1, 4.1]) {
        const el = sph(new THREE.MeshBasicMaterial({ color: "#ffe9a8" }), 0.17, -33 + i * 5.5, 0.32, lz);
        el.castShadow = false; el.layers.set(NOINK); G.add(el);
        G.add(cyl(steelD, 0.05, 0.05, 0.3, -33 + i * 5.5, 0.15, lz, 6));
      }
      // start-light tree (no text): green/amber/red lamps
      const tree = new THREE.Group(); tree.position.set(-9.5, 0, 4.3);
      tree.add(cyl(steelD, 0.09, 0.11, 3.6, 0, 1.8, 0, 10));
      tree.add(bx(black, -0.42, 2.15, -0.16, 0.42, 3.85, 0.16));
      const lampCols = ["#3ec95e", "#e8b93a", "#e8b93a", "#c0353a"];
      lampCols.forEach((c, i) => tree.add(sph(new THREE.MeshBasicMaterial({ color: c }), 0.21, 0, 3.5 - i * 0.42, 0.2)));
      G.add(tree);
      // fire-station buildings behind
      for (const cx of [-19, 18.5, 23]) {
        G.add(bx(cream, cx - 2.6, 0.55, -9.5, cx + 2.6, 2.9, -6.9));
        G.add(bx(navy, cx - 2.75, 2.9, -9.65, cx + 2.75, 3.3, -6.75));
        for (const wx of [-1.4, 0.6]) G.add(bx(glassSolid, cx + wx - 0.55, 1.55, -6.9, cx + wx + 0.55, 2.45, -6.78));
        for (const wx of [-1.7, 1.7]) { const wh = cyl(rubber, 0.5, 0.5, 0.28, cx + wx, 0.5, -6.85, 14); wh.rotation.x = Math.PI / 2; G.add(wh); }
      }
      houses(G, -26, 5); groundTrees(G, -21);
      for (const cx of [-7, 7, 12]) {
        const cone = mesh(new THREE.ConeGeometry(0.42, 1.05, 14), orange, cx, 0.53, -5.2); G.add(cone);
      }
      R.add(G);
    }
    // ---------- cross-feed tanks: left tank feeds the leaking right side ----------
    {
      const G = this.scalesSet, b = new Batch();
      b.add(quadUp(-70, 70, -55, 35, 46, 30, -0.06), lam("tanksGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-30, 30, -13, 11, 20, 8, 0.0), tarmac);
      b.build(G, false);
      houses(G, -25, 5); groundTrees(G, -21);
      const mkTank = (x: number, col: string) => {
        const tank = cyl(M("tank" + col, col), 1.45, 1.45, 3.7, x, 2.5, 1.6, 22); tank.rotation.z = Math.PI / 2; G.add(tank);
        G.add(sph(M("tankCap" + col, col), 1.45, x - 1.85, 2.5, 1.6, 0.45, 1, 1));
        G.add(sph(M("tankCap2" + col, col), 1.45, x + 1.85, 2.5, 1.6, 0.45, 1, 1));
        for (const sx of [-1.6, 1.6]) G.add(bx(steelD, x + sx - 0.18, 0, 0.7, x + sx + 0.18, 1.15, 2.5));
        // glass fuel-level tube on the camera face
        G.add(bx(glassSolid, x - 0.22, 0.9, 3.22, x + 0.22, 4.1, 3.4));
        const fuel = bx(M("fuelAmber", "#e8a33a"), x - 0.15, 0.98, 3.3, x + 0.15, 3.9, 3.46);
        G.add(fuel);
        return fuel;
      };
      this.fuelL = mkTank(-3.55, "#2c6aa8");
      this.fuelR = mkTank(3.55, "#e8762a");
      const pipe = cyl(steel, 0.3, 0.3, 3.4, 0, 2.5, 1.6, 14); pipe.rotation.z = Math.PI / 2; G.add(pipe);
      const valve = new THREE.Group(); valve.position.set(0, 3.55, 1.6);
      const wheel = mesh(new THREE.TorusGeometry(0.72, 0.11, 8, 22), red, 0, 0, 0); valve.add(wheel);
      for (let i = 0; i < 3; i++) { const spoke = bx(red, -0.68, -0.07, -0.05, 0.68, 0.07, 0.05); spoke.rotation.z = (i / 3) * Math.PI; valve.add(spoke); }
      valve.add(cyl(steelD, 0.12, 0.12, 0.85, 0, -0.55, 0, 10));
      G.add(valve); this.valve = valve;
      R.add(G);
    }
    // ---------- bicycle analogy: hill road, houses, coasting bike ----------
    {
      const G = this.bikeSet, b = new Batch();
      b.add(quadUp(-70, 70, -55, 35, 46, 30, -0.06), lam("busGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-30, 30, -12, 11, 20, 8, 0.0), asphalt);
      b.build(G, false);
      for (let i = 0; i < 5; i++) {
        G.add(bx(white, -9 + i * 4.6, 0.02, -4.6, -8.7 + i * 4.6, 0.1, 4.8));
      }
      G.add(bx(yellow, -30, 0.02, 5.6, 30, 0.1, 5.95));
      houses(G, -22, 6); groundTrees(G, -18);
      // soft green hills behind the road (the downhill the bike coasts from)
      const hill = sph(M("hillGreen", "#6e9c5e"), 13, -15, -4.5, -19, 1.15, 0.55, 0.7); G.add(hill);
      const hill2 = sph(M("hillGreen2", "#5e8c4a"), 10, 13, -4.0, -21, 1.2, 0.5, 0.7); G.add(hill2);
      const BK = this.bike;
      for (const wx of [-1.25, 1.25]) {
        const tyre = mesh(new THREE.TorusGeometry(0.82, 0.11, 10, 26), rubber, wx, 0.82, 0); BK.add(tyre);
        const hub = cyl(steel, 0.14, 0.14, 0.16, wx, 0.82, 0, 10); hub.rotation.x = Math.PI / 2; BK.add(hub);
        for (let i = 0; i < 3; i++) { const sp = bx(steel, wx - 0.78, 0.78, -0.03, wx + 0.78, 0.86, 0.03); sp.rotation.z = (i / 3) * Math.PI; BK.add(sp); }
      }
      BK.add(cableBetween(red, V(-1.25, 0.82, 0), V(-0.35, 1.72, 0), 0.075));
      BK.add(cableBetween(red, V(-0.35, 1.72, 0), V(0.95, 1.62, 0), 0.075));
      BK.add(cableBetween(red, V(0.95, 1.62, 0), V(1.25, 0.82, 0), 0.075));
      BK.add(cableBetween(red, V(-0.35, 1.72, 0), V(0.05, 0.85, 0), 0.075));
      BK.add(cableBetween(red, V(0.05, 0.85, 0), V(-1.25, 0.82, 0), 0.06));
      BK.add(cableBetween(red, V(0.05, 0.85, 0), V(0.95, 1.62, 0), 0.06));
      BK.add(bx(black, -0.72, 1.78, -0.2, -0.05, 1.95, 0.2)); // saddle
      BK.add(cyl(steelD, 0.06, 0.06, 1.0, 1.02, 1.95, 0, 8)).children;
      const bars = BK.children[BK.children.length - 1] as THREE.Mesh; bars.rotation.x = Math.PI / 2;
      const basket = bx(M("basketTan", "#c9a35e"), 1.32, 1.32, -0.34, 1.88, 1.78, 0.34); BK.add(basket);
      BK.traverse((o) => { o.frustumCulled = false; });
      R.add(BK); R.add(G);
    }
    // ---------- hangar (maintenance / computers) ----------
    {
      const G = this.hangar, b = new Batch();
      b.add(quadUp(-70, 70, -55, 35, 46, 30, -0.06), lam("hangarGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-32, 32, -14, 12, 21, 9, 0.0), tarmac);
      b.build(G, false);
      G.add(bx(stone, -15.5, 0, -20.5, 15.5, 9, -19.5));
      for (let i = 0; i < 7; i++) G.add(bx(glassSolid, -12 + i * 4 - 1.1, 5.6, -19.5, -12 + i * 4 + 1.1, 7.8, -19.38));
      for (const cx of [-11, 11]) {
        G.add(bx(cream, cx - 2.2, 0, -6, cx + 2.2, 3.4, -2.6));
        G.add(bx(red, cx - 2.4, 3.4, -6.2, cx + 2.4, 3.95, -2.4));
        G.add(bx(glassSolid, cx - 1.2, 1.5, -2.6, cx + 1.2, 2.7, -2.48));
      }
      groundTrees(G, -24);
      R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id !== 3 && id !== 4 && id !== 10 && id !== 14;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    const callback = tau >= 64.613;
    this.airport.visible = id === 2 || (id === 15 && callback);
    this.skyfield.visible = id === 4 || id === 8 || id === 9 || id === 11;
    this.dragstrip.visible = id === 1 || id === 7 || id === 12 || id === 13 || id === 14;
    this.scalesSet.visible = id === 6;
    this.bikeSet.visible = id === 10;
    this.hangar.visible = id === 3 || id === 5 || (id === 15 && !callback);
    this.plane.visible = id !== 10;
    this.glider.visible = id === 10;
    this.bike.visible = id === 10;
    this.flag.visible = id === 2 || id === 14 || id === 15;
    this.flag.position.set(id === 15 ? -8.5 : 8.6, 0, 3.6);
    this.flag.rotation.y = Math.sin(t * 1.8) * 0.14;
    this.gaugeBoard.visible = id === 5 || (id === 15 && !callback);
    this.dripstick.visible = false;
    this.pipes.visible = id === 3;
    if (this.pipes.visible) { // pipes rub: tiny vibration, growing
      const rub = 0.02 + 0.05 * smooth((tau - 12.986) / 1.4);
      this.pipes.position.x = Math.sin(tau * 31) * rub;
      this.pipes.position.y = 1.55 + Math.cos(tau * 27) * rub * 0.6;
    }
    this.masks.visible = id === 11;
    if (this.masks.visible) { // masks drop on "masks fell"
      const drop = smooth((tau - 49.105) / 0.55);
      this.masks.position.y = (1 - drop) * 1.5;
      this.masks.rotation.z = Math.sin(tau * 2.6) * 0.02 * drop;
    }
    for (const lm of this.lamps) lm.color.set(id === 15 ? "#3ec95e" : (Math.sin(tau * 7) > 0 ? "#e83a3a" : "#7a1f24"));
    this.hose.visible = id === 6;
    this.slide.visible = id === 14;
    this.rat.visible = id === 9 || id === 11 || id === 12;
    if (this.rat.visible) this.rat.rotation.x = t * 22;
    // fire trucks parked at the runway sides, rolling in for the landing
    const carBase: [number, number][] = [[-8.5, -6.4], [8.5, -6.4], [-13.5, -6.4], [13.5, -6.4]];
    this.cars.forEach((car, i) => {
      car.visible = this.dragstrip.visible;
      if (!car.visible) return;
      let [cx, cz] = carBase[i];
      if (id === 13 || id === 14) cx += (i % 2 ? -1 : 1) * smooth((tau - 53.934) / 2.5) * 2.4;
      car.position.set(cx, 0, cz);
      car.rotation.y = 0;
    });
    // cross-feed: valve wheel spins open, left fuel falls, right fuel vanishes
    if (this.valve) this.valve.rotation.z = id === 6 ? -smooth((tau - 26.756) / 1.2) * 4.2 : 0;
    const feed = id === 6 ? smooth((tau - 26.756) / 1.9) : 0;
    if (this.fuelL) { this.fuelL.scale.y = 1 - feed * 0.55; this.fuelL.position.y = -feed * 0.8; }
    if (this.fuelR) { this.fuelR.scale.y = 1 - feed * 0.92; this.fuelR.position.y = -feed * 1.34; }

    // ---- hero plane posing (anchors from words.json) ----
    const P = this.plane;
    P.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = id !== 6 && id !== 15; });
    const fanAngle = (stopT: number) => tau < stopT ? tau * 26 : stopT * 26 + (1 - Math.exp(-(tau - stopT) * 1.6)) * 7;
    this.gearNose.rotation.z = 0; this.gearMain.visible = true; this.gearNose.visible = true;
    if (id === 1) { // hook: silent jet glides in over the island runway, golden
      const u = smooth((tau - 0.3) / 3.6);
      P.position.set(-3.6 + u * 5.2, 5.0 - u * 2.1, -0.9);
      P.rotation.set(0.04, 0.1, -0.05);
      this.fanL.rotation.x = this.fanR.rotation.x = tau * 2.2;
    } else if (id === 2) { // setting: Toronto airport, boarding
      P.position.set(0, 2.35, -3.4); P.rotation.set(0, 0.05, 0);
      this.fanL.rotation.x = this.fanR.rotation.x = tau * 3;
    } else if (id === 3) { // wrong part: jet in hangar behind the chafing pipes
      P.position.set(0, 3.0, -7.4); P.rotation.set(0, 0.04, 0);
      this.fanL.rotation.x = this.fanR.rotation.x = 0.6;
    } else if (id === 4) { // pipes crack over the Atlantic, leak streams out
      const u = smooth((tau - 14.376) / 4.0);
      P.position.set(-2.2 + u * 4.0, 3.9 - u * 0.5, -0.7);
      P.rotation.set(0.03, 0.09, -0.03);
      this.fanL.rotation.x = this.fanR.rotation.x = tau * 26;
      this.gearNose.visible = this.gearMain.visible = false;
    } else if (id === 5) { // strange oil gauges in front, jet behind
      P.position.set(0, 3.0, -7.4); P.rotation.set(0, 0.04, 0);
      this.fanL.rotation.x = this.fanR.rotation.x = tau * 8;
    } else if (id === 6) { // cross-feed tanks in front, jet behind, feeding the leak
      P.position.set(0, 3.2, -7.6); P.rotation.set(0, 0.04, 0);
      this.fanL.rotation.x = this.fanR.rotation.x = tau * 14;
    } else if (id === 7) { // luckily runway ahead / unluckily tanks empty
      const unlucky = smooth((tau - 31.518) / 1.0);
      P.position.set(-1.8 + smooth((tau - 28.782) / 4.8) * 3.2, 4.5 - unlucky * 0.8, -0.8);
      P.rotation.set(0.05, 0.1, -0.04 - unlucky * 0.05);
      this.fanL.rotation.x = tau * 20; this.fanR.rotation.x = tau * (tau > 31.518 ? 5 : 20);
      this.gearNose.visible = this.gearMain.visible = false;
    } else if (id === 8) { // right engine stops, then the left falls silent
      P.position.set(-1.8 + smooth((tau - 33.661) / 4.3) * 3.4, 4.1 - smooth((tau - 37.461) / 1.2) * 0.7, -0.7);
      P.rotation.set(0.03, 0.08, -0.03 - smooth((tau - 37.461) / 1.2) * 0.07);
      this.fanR.rotation.x = fanAngle(34.52);
      this.fanL.rotation.x = fanAngle(37.461);
      this.gearNose.visible = this.gearMain.visible = false;
    } else if (id === 9) { // a glider 65 nautical miles from land, island far ahead
      const u = smooth((tau - 37.974) / 3.9);
      P.position.set(-2.6 + u * 4.6, 4.6 - u * 1.2, -0.8);
      P.rotation.set(0.04, 0.09, -0.05);
      this.fanL.rotation.x = this.fanR.rotation.x = tau * 1.8;
      this.gearNose.visible = this.gearMain.visible = false;
    } else if (id === 10) { // bicycle coasts downhill; paper glider swoops beside it
      const u = smooth((tau - 41.895) / 4.4);
      this.bike.position.set(-3.4 + u * 6.8, 1.15 - u * 1.15 + Math.abs(Math.sin(tau * 9)) * 0.03, 0.4);
      this.bike.rotation.set(0, 0.06, -0.1 + u * 0.1);
      const gu = smooth((tau - 42.4) / 3.8);
      this.glider.position.set(-4.6 + gu * 6.4, 5.9 - gu * 2.0 + Math.sin(t * 1.9) * 0.18, -3.4);
      this.glider.scale.setScalar(0.85);
      this.glider.rotation.set(0.24, 0.32, -0.08);
    } else if (id === 11) { // ram-air windmill out, masks falling in the cabin
      const u = smooth((tau - 46.544) / 3.7);
      P.position.set(-2.0 + u * 3.8, 4.3 - u * 0.9, -1.6);
      P.rotation.set(0.04, 0.09, -0.05);
      this.fanL.rotation.x = this.fanR.rotation.x = tau * 1.8;
      this.gearNose.visible = this.gearMain.visible = false;
    } else if (id === 12) { // full circle + S-turns over Lajes, shedding height
      const u = smooth((tau - 50.303) / 3.3);
      P.position.set(-2.8 + u * 5.0, 5.6 - u * 2.3, -1.0);
      P.rotation.set(Math.sin(tau * 2.4) * 0.3, 0.1 + Math.sin(tau * 1.7) * 0.22, -0.06);
      this.fanL.rotation.x = this.fanR.rotation.x = tau * 1.8;
    } else if (id === 13) { // touchdown at 200 knots, bounce, locked tyres shred
      const u = smooth((tau - 53.685) / 3.9);
      const bounce = Math.abs(Math.sin(Math.max(0, tau - 54.6) * 5.2)) * Math.exp(-Math.max(0, tau - 54.6) * 1.7) * 0.55;
      P.position.set(-3.8 + u * 6.0, 3.15 - u * 0.95 + bounce, -0.9);
      P.rotation.set(0.08 * (1 - u), 0.06, 0.05 - u * 0.06);
      this.fanL.rotation.x = this.fanR.rotation.x = tau * 1.8;
    } else if (id === 14) { // stopped on the runway, slide out, relief, golden
      P.position.set(2.2, 2.2, -0.9); P.rotation.set(0, 0.06, -0.02);
      this.fanL.rotation.x = this.fanR.rotation.x = 1.2;
    } else if (id === 15) { // computers warn, then the Azores Glider takes off golden
      if (!callback) {
        P.position.set(0, 3.0, -7.4); P.rotation.set(0, 0.04, 0);
        this.fanL.rotation.x = this.fanR.rotation.x = tau * 5;
      } else {
        const u = smooth((tau - 64.613) / 2.25);
        P.position.set(-3.4 + u * 6.6, 2.35 + u * u * 3.2, -1.4);
        P.rotation.set(0, 0.06, u * 0.17);
        this.fanL.rotation.x = this.fanR.rotation.x = tau * 26;
        const gearUp = smooth((tau - 65.9) / 0.8);
        this.gearNose.visible = this.gearMain.visible = gearUp < 0.6;
      }
    }

    // ---- fuel leak droplets from the right engine ----
    const leaking = (id === 4 && tau > 16.586) || id === 6 || (id === 8 && tau < 34.9);
    if (this.leakStream) this.leakStream.visible = leaking && id !== 6;
    this.leakDrops.forEach((dr, i) => {
      dr.visible = leaking;
      if (!leaking) return;
      const age = ((tau * 1.6 + i / 26) % 1);
      dr.position.set(P.position.x + 0.4 - age * 7.5, P.position.y - 1.35 - age * age * 3.4 + Math.sin(i * 3.1) * 0.14,
        P.position.z + 2.75 + Math.cos(i * 2.3) * 0.3 * age);
      dr.scale.setScalar(1.15 - age * 0.55);
    });
    // ---- sparks + tyre smoke on touchdown ----
    this.sparks.forEach((sp, i) => {
      const age = tau - 53.934 - (i % 7) * 0.09;
      sp.visible = id === 13 && age > 0 && age < 2.2;
      if (!sp.visible) return;
      sp.position.set(P.position.x - 0.4 - age * (1.8 + (i % 5) * 0.6), 0.3 + Math.abs(Math.sin(age * 9 + i)) * 0.6 * (1 - age / 2.2),
        -0.9 + (i % 2 ? 1.15 : -1.15) + Math.sin(i * 2.7) * 0.5 * age);
      sp.scale.setScalar(Math.max(0.4, 1.5 - age / 2.2));
    });
    this.smoke.forEach((sm, i) => {
      const age = tau - 53.934 - i * 0.13;
      sm.visible = id === 13 && age > 0 && age < 2.6;
      if (!sm.visible) return;
      sm.position.set(P.position.x - 0.6 - age * 2.6, 0.45 + age * 0.55, -0.9 + (i % 2 ? 1.2 : -1.2) + Math.sin(i * 1.9) * 0.4);
      sm.scale.setScalar(0.9 + age * 1.8);
    });
    this.confetti.forEach((cf, i) => {
      cf.visible = id === 14 || (id === 15 && callback);
      if (!cf.visible) return;
      const cyc = ((t * 0.16 + i / 30) % 1);
      cf.position.set(-9 + ((i * 61) % 180) / 10, 7.4 - cyc * 7.0, -3 + ((i * 37) % 70) / 10);
      cf.rotation.set(t * (2 + (i % 5)), t * 3 + i, i);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
