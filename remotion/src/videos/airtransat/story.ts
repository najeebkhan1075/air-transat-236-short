// Air Transat Flight 236. Timed to words.json (223 words, 66.891 s).
export const FPS = 30;
export const TOTAL = 2007;
export const D0 = 0.0;
export const PARK: V3 = [150, D0, -150];
export const POND_AT: V3 = [150, D0, -150];
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const CRACK = 16.586; // fuel line cracked
export const LUCKY = 28.782; // Luckily, an Azores runway
export const UNLUCKY = 31.518; // Unluckily, tanks nearly empty
export const ENG_R = 34.52; // right engine stopped
export const ENG_L = 37.461; // left fell silent (kick)
export const BIKE = 43.508; // bicycle coasting downhill
export const MASKS = 49.105; // oxygen masks fell
export const CIRCLE = 51.541; // circled once
export const TOUCH = 53.934; // touched down (kick)
export const SURVIVED = 58.944; // survived
export const CALLBACK = 64.613; // The Azores Glider
export type Light = "day" | "golden";
export type Crowd = "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 123, light: "golden", crowd: "none", tau: (t) => t },
  { id: 2, a: 123, b: 321, light: "day", crowd: "none", tau: (t) => t },
  { id: 3, a: 321, b: 431, light: "day", crowd: "none", tau: (t) => t },
  { id: 4, a: 431, b: 552, light: "golden", crowd: "none", tau: (t) => t },
  { id: 5, a: 552, b: 704, light: "day", crowd: "none", tau: (t) => t },
  { id: 6, a: 704, b: 863, light: "day", crowd: "none", tau: (t) => t },
  { id: 7, a: 863, b: 1010, light: "golden", crowd: "none", tau: (t) => t },
  { id: 8, a: 1010, b: 1139, light: "golden", crowd: "none", tau: (t) => t },
  { id: 9, a: 1139, b: 1257, light: "golden", crowd: "none", tau: (t) => t },
  { id: 10, a: 1257, b: 1396, light: "day", crowd: "none", tau: (t) => t },
  { id: 11, a: 1396, b: 1509, light: "golden", crowd: "none", tau: (t) => t },
  { id: 12, a: 1509, b: 1611, light: "golden", crowd: "none", tau: (t) => t },
  { id: 13, a: 1611, b: 1731, light: "golden", crowd: "none", tau: (t) => t },
  { id: 14, a: 1731, b: 1841, light: "golden", crowd: "none", tau: (t) => t },
  { id: 15, a: 1841, b: 2007, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 3: 8, 5: 8, 6: 8, 10: 8, 11: 8, 15: 8 };
export const FLASH_AT = 123;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const S1a=(f:number)=>dolly([15, 7, 30],[0, 2.6, 0],pushK(f,0,0.0017),{fov:45,roll:0});
const S1b=(f:number)=>dolly([-13, 6.5, 28],[0, 2.6, 0],pushK(f,61,0.0017),{fov:43,roll:0.035});
const S2a=(f:number)=>dolly([16.5, 7.9, 31.5],[0, 2, 0],pushK(f,123,0.0017),{fov:45,roll:0});
const S2b=(f:number)=>dolly([-14.8, 7.4, 29.6],[0, 2, 0],pushK(f,222,0.0017),{fov:43,roll:-0.035});
const S3a=(f:number)=>dolly([7.5, 4.6, 16],[0, 1.9, 0],pushK(f,321,0.0017),{fov:45,roll:0});
const S3b=(f:number)=>dolly([-6.8, 4.4, 15.4],[0, 1.9, 0],pushK(f,376,0.0017),{fov:43,roll:0.035});
const S4a=(f:number)=>dolly([14.5, 7.3, 29],[0, 2.6, 0],pushK(f,431,0.0017),{fov:45,roll:0});
const S4b=(f:number)=>dolly([-13.5, 6.9, 27.5],[0, 2.6, 0],pushK(f,491,0.0017),{fov:43,roll:-0.035});
const S5a=(f:number)=>dolly([7.8, 4.9, 16.5],[0, 2, 0],pushK(f,552,0.0017),{fov:45,roll:0});
const S5b=(f:number)=>dolly([-7, 4.6, 15.8],[0, 2, 0],pushK(f,628,0.0017),{fov:43,roll:0.035});
const S6a=(f:number)=>dolly([11, 6.2, 22.5],[0, 2.1, 0],pushK(f,704,0.0017),{fov:45,roll:0});
const S6b=(f:number)=>dolly([-10.2, 5.9, 21.5],[0, 2.1, 0],pushK(f,783,0.0017),{fov:43,roll:-0.035});
const S7a=(f:number)=>dolly([16, 8.2, 32],[0, 2.8, 0],pushK(f,863,0.0017),{fov:45,roll:0});
const S7b=(f:number)=>dolly([-14.4, 7.7, 30.4],[0, 2.8, 0],pushK(f,936,0.0017),{fov:43,roll:0.035});
const S8a=(f:number)=>dolly([14.4, 7.3, 28.8],[0, 2.6, 0],pushK(f,1010,0.0017),{fov:45,roll:0});
const S8b=(f:number)=>dolly([-13.5, 6.8, 27],[0, 2.6, 0],pushK(f,1074,0.0017),{fov:43,roll:-0.035});
const S9a=(f:number)=>dolly([16.2, 8.3, 32.4],[0, 2.8, 0],pushK(f,1139,0.0017),{fov:45,roll:0});
const S9b=(f:number)=>dolly([-14.4, 7.8, 30.6],[0, 2.8, 0],pushK(f,1198,0.0017),{fov:43,roll:0.035});
const S10a=(f:number)=>dolly([8.2, 4.9, 17],[0, 1.9, 0],pushK(f,1257,0.0017),{fov:45,roll:0});
const S10b=(f:number)=>dolly([-7.4, 4.6, 16.2],[0, 1.9, 0],pushK(f,1326,0.0017),{fov:43,roll:-0.035});
const S11a=(f:number)=>dolly([11.5, 6.4, 23.5],[0, 2.4, 0],pushK(f,1396,0.0017),{fov:45,roll:0});
const S11b=(f:number)=>dolly([-10.6, 6.1, 22.4],[0, 2.4, 0],pushK(f,1452,0.0017),{fov:43,roll:0.035});
const S12a=(f:number)=>dolly([15.7, 7.4, 30.5],[0, 2.6, 0],pushK(f,1509,0.0017),{fov:45,roll:0});
const S12b=(f:number)=>dolly([-14.8, 7.1, 28.7],[0, 2.6, 0],pushK(f,1560,0.0017),{fov:43,roll:-0.035});
const S13a=(f:number)=>dolly([14.8, 6.7, 28.7],[0, 2, 0],pushK(f,1611,0.0017),{fov:45,roll:0});
const S13b=(f:number)=>dolly([-13.9, 6.4, 27.8],[0, 2, 0],pushK(f,1671,0.0017),{fov:43,roll:0.035});
const S14a=(f:number)=>dolly([12.6, 6.6, 26.1],[0, 2, 0],pushK(f,1731,0.0017),{fov:45,roll:0});
const S14b=(f:number)=>dolly([-11.7, 6.3, 25.2],[0, 2, 0],pushK(f,1786,0.0017),{fov:43,roll:-0.035});
const S15a=(f:number)=>dolly([13.5, 7, 27.5],[0, 2.3, 0],pushK(f,1841,0.0017),{fov:45,roll:0});
const S15b=(f:number)=>dolly([-12.6, 6.7, 26.4],[0, 2.3, 0],pushK(f,1938,0.0017),{fov:43,roll:0.035});
const CAMS: Record<number, Key[]> = {
 1:[{f:0,s:S1a},{f:61,dur:26,s:S1b}],
 2:[{f:123,s:S2a},{f:222,dur:26,s:S2b}],
 3:[{f:321,s:S3a},{f:376,dur:26,s:S3b}],
 4:[{f:431,s:S4a},{f:491,dur:26,s:S4b}],
 5:[{f:552,s:S5a},{f:628,dur:26,s:S5b}],
 6:[{f:704,s:S6a},{f:783,dur:26,s:S6b}],
 7:[{f:863,s:S7a},{f:936,dur:26,s:S7b}],
 8:[{f:1010,s:S8a},{f:1074,dur:26,s:S8b}],
 9:[{f:1139,s:S9a},{f:1198,dur:26,s:S9b}],
 10:[{f:1257,s:S10a},{f:1326,dur:26,s:S10b}],
 11:[{f:1396,s:S11a},{f:1452,dur:26,s:S11b}],
 12:[{f:1509,s:S12a},{f:1560,dur:26,s:S12b}],
 13:[{f:1611,s:S13a},{f:1671,dur:26,s:S13b}],
 14:[{f:1731,s:S14a},{f:1786,dur:26,s:S14b}],
 15:[{f:1841,s:S15a},{f:1938,dur:26,s:S15b}],
};
const KICKS: [number, number][] = [[ENG_L, 0.4], [TOUCH, 0.7]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
{f:0,cInf:5,focus:()=>[0,2.6,0]}, {f:123,cInf:5,focus:()=>[0,2,0]}, {f:321,cInf:8,focus:()=>[0,1.9,0]}, {f:431,cInf:5,focus:()=>[0,2.6,0]}, {f:552,cInf:8,focus:()=>[0,2,0]}, {f:704,cInf:7,focus:()=>[0,2.1,0]}, {f:863,cInf:0,focus:()=>[0,2.8,0]}, {f:1010,cInf:5,focus:()=>[0,2.6,0]}, {f:1139,cInf:0,focus:()=>[0,2.8,0]}, {f:1257,cInf:7,focus:()=>[0,1.9,0]}, {f:1396,cInf:6,focus:()=>[0,2.4,0]}, {f:1509,cInf:5,focus:()=>[0,2.6,0]}, {f:1611,cInf:6,focus:()=>[0,2,0]}, {f:1731,cInf:6,focus:()=>[0,2,0]}, {f:1841,cInf:6,focus:()=>[0,2.3,0]},
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
