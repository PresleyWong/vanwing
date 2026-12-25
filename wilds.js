// The jungle, the tundra, the desert, the mountains, the volcanic island and the ocean: ground, plants, peaks and weather, for the battle map and for the attack scenes.
// All shapes are made in code. Tiles are 10 units, like the city's; its light, landing pads and outline are in city.js.
import * as THREE from 'three';
import { V } from './effects.js';
import { DECK, frame, pads } from './city.js';
import { sea } from './port.js';

const T = 10, C = h => new THREE.Color(h);
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Smooth noise from 0 to 1, the same for every battle
const cell = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j); return (cell(i, j) * (1 - u) + cell(i + 1, j) * u) * (1 - v) + (cell(i, j + 1) * (1 - u) + cell(i + 1, j + 1) * u) * v; }
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 7, y * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 3) * .17;

export const SKIES = {
  jungle: { sun: 0xfff0cf, power: 3.2, from: [-70, 105, 45], high: 0x9cc6e2, low: 0xdfeee6, ground: 0x5f7350, fog: 0xbfd6cd },
  tundra: { sun: 0xfff0de, power: 3.7, from: [-85, 80, 40], high: 0x9fc0e4, low: 0xe9eef5, ground: 0xa9b6c6, fog: 0xd3deea },
  desert: { sun: 0xffedcc, power: 3.3, from: [-85, 85, 35], high: 0x8fb9dc, low: 0xf1e5cd, ground: 0xb39a72, fog: 0xe4d3b2 },
  mountains: { sun: 0xfff2dc, power: 3.4, from: [-80, 95, 45], high: 0x86b2e0, low: 0xdfe9f2, ground: 0x7a8068, fog: 0xc6d4e0 },
  island: { sun: 0xfff0d2, power: 3.3, from: [-75, 100, 40], high: 0x86bfe6, low: 0xe2eef0, ground: 0x6f7a74, fog: 0xc2d8de },
  ocean: { sun: 0xe9eef2, power: 2.3, from: [-70, 105, 45], high: 0x6f8496, low: 0xb4c0c8, ground: 0x55646c, fog: 0x93a4ae },
};
// ---------- What makes each place ----------
// river: its middle line. half: its half width. tint(x, z, h): ground colour. bump(x, z): ground height, below DECK
const LAND = {
  jungle: {
    river: x => 5 + 11 * Math.sin(x * .03 + 2) + 4 * Math.sin(x * .075), half: 3.6, water: { color: 0x3f7d74, roughness: .14, metalness: .1 }, bump: (x, z) => .45 * fbm(x * .12, z * .12),
    tint: (x, z, c, near) => { const n = fbm(x * .09, z * .09), m = fbm(x * .5 + 9, z * .5); c.set(0x7a8a55).lerp(C2.set(0x9a9f68), ss(.4, .7, n)).lerp(C2.set(0x5f7548), ss(.5, .75, m) * .7); if (near < 1.6) c.lerp(C2.set(0xb7a277), ss(1.6, .3, near)); return c; },
  },
  tundra: {
    river: x => -8 + 9 * Math.sin(x * .034 + 1) + 3 * Math.sin(x * .09), half: 3.4, water: { color: 0x9cc4da, roughness: .2, metalness: .05 }, bump: (x, z) => .75 * fbm(x * .1, z * .16),
    tint: (x, z, c, near) => { const n = fbm(x * .07 + 4, z * .1), m = fbm(x * .45, z * .45 + 5); c.set(0xf1f5f9).lerp(C2.set(0xd5dfe9), ss(.35, .65, m) * .8).lerp(C2.set(0x8c8a72), ss(.56, .66, n) * ss(.42, .58, m) * .85); if (near < 1.5) c.lerp(C2.set(0xb4cbdc), ss(1.5, 0, near)); return c; },
  },
  desert: {
    river: x => 12 + 10 * Math.sin(x * .028 + 4) + 4 * Math.sin(x * .08), half: 3, water: null,
    bump: (x, z) => { const w = x * .28 + z * .5 + 5 * fbm(x * .05, z * .05), k = w - Math.floor(w); return (k < .72 ? ss(0, .72, k) : 1 - ss(.72, 1, k)) * .8 * ss(.3, .6, fbm(x * .035 + 3, z * .035)) + .15 * fbm(x * .3, z * .3); },
    tint: (x, z, c, near) => { const n = fbm(x * .06, z * .06), m = fbm(x * .4, z * .4 + 5); c.set(0xd8bd8a).lerp(C2.set(0xe6d0a2), ss(.4, .7, n)).lerp(C2.set(0xbd9d6d), ss(.55, .75, m) * .6); if (near < 1) { const crack = Math.abs(noise(x * .9, z * .9) - .5) < .05 ? .25 : 0; c.lerp(C2.set(0xb7a083).multiplyScalar(1 - crack), ss(1, -.6, near) * .9); } return c; },
  },
};
const C2 = new THREE.Color();
Object.assign(LAND, {
  mountains: {
    river: x => 3 + 10 * Math.sin(x * .032 + 5) + 3 * Math.sin(x * .1), half: 2.2, water: { color: 0x5f9db4, roughness: .15, metalness: .1 }, bump: (x, z) => .7 * fbm(x * .1, z * .1),
    tint: (x, z, c, near) => { const n = fbm(x * .08 + 2, z * .08), m = fbm(x * .42, z * .42 + 3); c.set(0x84946a).lerp(C2.set(0x9ba57c), ss(.4, .7, n)).lerp(C2.set(0x8f8d84), ss(.52, .66, m) * .85); if (near < 1.4) c.lerp(C2.set(0xa9a698), ss(1.4, .2, near)); return c; },
  },
  // Places in the sea have no river: near(x, z) is how far inland a point is, and less than 0 in the water
  island: {
    near: (x, z) => { let d = -99; for (const [a, b, p, q] of ISLES) d = Math.max(d, (1 - Math.hypot((x - a) / p, (z - b) / q)) * Math.min(p, q)); return d + 9 * (fbm(x * .06 + 3, z * .06) - .5); }, bump: (x, z) => .6 * fbm(x * .12, z * .12),
    sea: { color: 0x2f8fa6, transparent: true, opacity: .5 },
    tint: (x, z, c, near) => { if (near < 0) return c.set(0xd8cfa0).lerp(C2.set(0x3fa7a8), ss(0, -4, near)).lerp(C2.set(0x1d5470), ss(-3, -13, near)); const n = fbm(x * .09, z * .09), m = fbm(x * .4 + 6, z * .4); c.set(0x5b6350).lerp(C2.set(0x6f8a50), ss(.42, .62, n)).lerp(C2.set(0x4c4946), ss(.5, .68, m) * .8); return c.lerp(C2.set(0xdccb9c), ss(6, 2.5, near)); },
  },
  ocean: { near: () => -99, bump: () => 0, sea: { color: 0x2b5266, roughness: .38 }, tint: (x, z, c) => c.set(0x1c3a4a) },
});
const ISLES = [[0, 0, 57, 50], [-112, -62, 26, 18], [106, -78, 34, 22], [98, 52, 22, 17], [-18, -128, 44, 20], [-104, 38, 17, 13]];
const shore = (land, x, z) => land.near ? land.near(x, z) : Math.abs(z - land.river(x)) - land.half;
let grain = null; function grains() {   // fine speckle, so the ground does not look like plastic
  if (grain) return grain; const c = document.createElement('canvas'), n = c.width = c.height = 256, g = c.getContext('2d'), d = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = 222 + 33 * Math.random(); d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0);
  grain = new THREE.CanvasTexture(c); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.anisotropy = 8; grain.colorSpace = THREE.SRGBColorSpace; return grain;
}
// The ground is one sheet; flat(x, z) from 0 to 1 presses it down under pads and peaks, stain(x, z, colour) changes its colour
function ground(land, x0, x1, z0, z1, step, flat, stain) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), p = [], col = [], uv = [], ix = [], c = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * step, z = z0 + j * step, near = shore(land, x, z), y = land.bump(x, z) * (1 - flat(x, z)) * ss(0, 1.5, near) - (near < 0 ? .5 * ss(0, -1, near) : 0);
    p.push(x, y, z); uv.push(x / 9, z / 9); land.tint(x, z, c, near); stain(x, z, c); col.push(c.r, c.g, c.b); if (i && j) { const k = j * (nx + 1) + i, a = k - nx - 2; ix.push(a, k - 1, a + 1, a + 1, k - 1, k); }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: grains(), roughness: .95 })); m.receiveShadow = true; return m;
}

// ---------- Peaks: they block the way, like towers ----------
// A round shape whose radius and colour are set for each height k (0 to 1) and direction a. top(k) gives the height
function spire(x, z, segs, rows, h, radius, tint) {
  const p = [], col = [], ix = [], c = new THREE.Color(), n = segs + 1; for (let j = 0; j <= rows; j++) for (let i = 0; i <= segs; i++) { const k = j / rows, a = (i % segs) / segs * Math.PI * 2, r = j === rows ? 0 : radius(k, a), y = h(k, a); p.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); col.push(0, 0, 0); if (j < rows && i < segs) { const q = j * n + i; ix.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal;
  for (let q = 0; q < N.count; q++) { tint(c, p[q * 3 + 1], N.getY(q), Math.atan2(p[q * 3 + 2] - z, p[q * 3] - x), q); col[q * 3] = c.r; col[q * 3 + 1] = c.g; col[q * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
const wave = (a, s, o) => noise(Math.cos(a) * s + o, Math.sin(a) * s + o * 1.7);   // noise round a circle, with no seam
const PEAK = {
  jungle(x, z, o) {   // a limestone pillar with trees on its head
    const H = between(10, 13), w = between(3, 3.5), out = [spire(x, z, 40, 26, (k, a) => k < .82 ? k / .82 * H : H + 1.1 * Math.sin((k - .82) / .18 * Math.PI / 2) + wave(a, 1.5, o) * .3, (k, a) => { const kk = k / .82; return k < .82 ? w * (1.36 - .5 * ss(0, .28, kk) + .24 * ss(.7, 1, kk)) * (.8 + .42 * wave(a, 2.4, o)) + (noise(kk * 9 + o, a * 2) - .5) * .5 : w * 1.1 * Math.cos((k - .82) / .18 * Math.PI / 2) * (.8 + .42 * wave(a, 2.4, o)); },
      (c, y, ny, a) => { c.set(0xb9b19c).lerp(C2.set(0x8d8776), ss(.45, .7, wave(a, 6, o))).lerp(C2.set(0x5d8045), ss(.5, .72, noise(a * 3 + o, y * .5)) * .75); if (ny > .42 || y > H * .97) c.set(0x5b8043); if (y < 1.6) c.lerp(C2.set(0x5b7f42), ss(1.6, .6, y)); })];
    for (let i = 0; i < 14; i++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * w * .85, s = between(.5, .95); out.push(blob(x + Math.cos(a) * r, H + .7 + s * .5, z + Math.sin(a) * r, s, pick([0x4a7238, 0x5c8543, 0x3f6533]))); } return { parts: out, h: H + 2.4 };
  },
  tundra(x, z, o) {   // a sharp peak: blue ice and dark rock, with snow where it is not too steep
    const H = between(10, 13.5), lean = between(-1, 1), out = [spire(x, z, 30, 18, k => k * H, (k, a) => (4.5 * (1 - k) ** .8) * (.62 + .7 * wave(a, 2.2 + k, o)) + .1, (c, y, ny, a) => { c.set(0x7f94a8).lerp(C2.set(0x56616e), ss(.4, .62, wave(a, 3.5, o + y * .15))).lerp(C2.set(0xa9d3e8), ss(.55, .7, noise(a * 2.2 + o, y * .35)) * .8); c.lerp(C2.set(0xeef4fa), ss(.3, .52, ny + .16 * noise(a * 5, y))); if (y > H * .8) c.lerp(C2.set(0xf2f7fc), .8); })];
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + rnd() + lean, h = between(2.6, 5.4), px = x + Math.cos(a) * 3.2, pz = z + Math.sin(a) * 3.2, r = between(.8, 1.3); out.push(spire(px, pz, 8, 6, k => k * h, (k, b) => r * (1 - k) * (.7 + .6 * wave(b, 2, o + i)), (c, y, ny) => { c.set(0x86a9c2).lerp(C2.set(0xeaf2f9), ss(.25, .5, ny)); })); } return { parts: out, h: H };
  },
  desert(x, z, o) {   // a mesa: banded cliffs on a slope of rubble, with a flat top
    const H = between(8.5, 11.5), foot = H * .34, bands = [0xb58055, 0xc99a68, 0x9d6b47, 0xd4b083, 0xad7850], out = [spire(x, z, 44, 26, (k, a) => k < .25 ? k / .25 * foot : k < .88 ? foot + (k - .25) / .63 * (H - foot) : H + .12 * noise(a * 3, k * 9), (k, a) => { const s = .82 + .34 * wave(a, 2.1, o); return k < .25 ? (4.6 - 1.5 * (k / .25) ** .7) * s : k < .88 ? (3.05 - .25 * (k - .25) / .63 + .2 * (noise(k * 26, o) - .5) + .3 * (wave(a, 7, o) - .5)) * s : 2.75 * (1 - (k - .88) / .12) * s; },
      (c, y, ny, a) => { const q = y * 1.15 + .5 * wave(a, 2, o); c.set(bands[((Math.floor(q) % 5) + 5) % 5]).lerp(C2.set(0x8a6144), ss(.6, .75, wave(a, 8, o)) * .5); if (ny > .8 && y > H * .9) c.set(0xcfae7d); else if (y < foot) c.lerp(C2.set(0xc7a473), ss(foot, 0, y)); })];
    for (let i = 0; i < 7; i++) { const a = rnd() * 6.3, r = between(3.4, 4.5); out.push(blob(x + Math.cos(a) * r, .3, z + Math.sin(a) * r, between(.25, .65), pick(bands), .7)); } return { parts: out, h: H };
  },
};
function blob(x, y, z, s, color, tall = .85, detail = 1) { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, c = C(color), col = []; for (let i = 0; i < p.count; i++) { const f = .82 + .36 * noise(p.getX(i) * 2 + x, p.getZ(i) * 2 + p.getY(i) + z), v = .72 + .28 * p.getY(i); p.setXYZ(i, x + p.getX(i) * f * s, y + p.getY(i) * f * s * tall, z + p.getZ(i) * f * s); col.push(c.r * v, c.g * v, c.b * v); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; }
function join(parts) { const p = [], n = [], c = [], ix = []; for (const g of parts) { const k = p.length / 3; for (const [to, a] of [[p, 'position'], [n, 'normal'], [c, 'color']]) for (const v of g.attributes[a].array) to.push(v); const m = g.attributes.position.count; if (g.index) for (const i of g.index.array) ix.push(i + k); else for (let i = 0; i < m; i++) ix.push(i + k); g.dispose(); } const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix); return g; }
const stone = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide });

const rubble = (out, x, z, n, r0, r1, s0, s1, colors, y = .3) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.3, r = between(r0, r1); out.push(blob(x + Math.cos(a) * r, y, z + Math.sin(a) * r, between(s0, s1), pick(colors), .8)); } };
Object.assign(PEAK, {
  mountains(x, z, o) {   // a grey summit with a green foot and a white cap
    const H = between(12, 16), out = [spire(x, z, 34, 22, k => k * H, (k, a) => (5 * (1 - k) ** .9) * (.6 + .72 * wave(a, 2.6 + k, o)) + .1, (c, y, ny, a) => { c.set(0x8b8a88).lerp(C2.set(0x62625f), ss(.42, .62, wave(a, 4.5, o + y * .12))).lerp(C2.set(0xa39a8a), ss(.55, .7, noise(a * 3 + o, y * .5)) * .6); if (y < H * .3) c.lerp(C2.set(0x74855a), ss(H * .3, H * .08, y) * ss(.2, .45, ny + .2 * noise(a * 5, y))); c.lerp(C2.set(0xf1f5fa), ss(H * .5, H * .66, y + 2.4 * (noise(a * 4 + o, y * .6) - .5))); })];
    rubble(out, x, z, 6, 3.9, 4.7, .3, .8, [0x8b8a88, 0x74736f, 0xa09a8c]); return { parts: out, h: H };
  },
  island(x, z, o) {   // a volcano: dark slopes with old lava flows and a glowing crater
    const H = between(8.5, 10.5), rim = .84, out = [spire(x, z, 40, 26, (k, a) => k < rim ? H * k / rim + .5 * (wave(a, 3, o) - .5) * k : H - (k - rim) / (1 - rim) * 1.5, (k, a) => (k < rim ? 1.7 + 3.4 * (1 - k / rim) ** 1.7 : 1.7 * (1 - (k - rim) / (1 - rim) * .9)) * (.82 + .36 * wave(a, 2.4, o)), (c, y, ny, a, q) => { c.set(0x4b4643).lerp(C2.set(0x6a5d55), ss(.4, .65, wave(a, 6, o))).lerp(C2.set(0x5e6d47), ss(H * .42, 0, y) * .8); if (wave(a, 5, o + 9) > .74 && y > H * .45) c.set(0xc8641c); if (q >= 41 * 23) c.set(0xff7a26).multiplyScalar(2.2); })];
    rubble(out, x, z, 7, 4, 4.8, .3, .7, [0x3f3b39, 0x57504b]); return { parts: out, h: H };
  },
  ocean(x, z, o) {   // a sea stack: a worn pillar with grass on top and foam round its foot
    const H = between(7.5, 11), w = between(2.7, 3.3), out = [spire(x, z, 36, 22, (k, a) => k < .86 ? -.8 + k / .86 * (H + .8) : H + .5 * Math.sin((k - .86) / .14 * 1.57) + .3 * wave(a, 2, o), (k, a) => (k < .86 ? w * (1.22 - .3 * ss(0, .5, k) + .1 * (noise(k * 14, o) - .5)) : w * (1 - (k - .86) / .14)) * (.72 + .5 * wave(a, 2.6, o)), (c, y, ny, a) => { c.set(0x7d7a72).lerp(C2.set(0x575650), ss(.42, .64, noise(y * 1.5 + o, a * 1.4))).lerp(C2.set(0x99937f), ss(.55, .75, wave(a, 6, o)) * .6); if (ny > .5 && y > H * .8) c.set(0x6d8457); if (y < .9) c.lerp(C2.set(0x34403f), .7); if (y < .1) c.set(0xe2edef); })];
    rubble(out, x, z, 5, 3.7, 4.6, .4, .9, [0x57564f, 0x6c6a61], .1); return { parts: out, h: H };
  },
});

// ---------- Plants and small things: many copies of a few shapes ----------
const cone = (r, h, y, n = 7) => new THREE.ConeGeometry(r, h, n).translate(0, y + h / 2, 0), shade = (g, dark, lite) => { const p = g.attributes.position, c = []; g.computeBoundingBox(); const { min, max } = g.boundingBox; for (let i = 0; i < p.count; i++) { const v = dark + (lite - dark) * (p.getY(i) - min.y) / (max.y - min.y); c.push(v, v, v); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
const paintAll = (g, h) => { const c = C(h), a = []; for (let i = 0; i < g.attributes.position.count; i++) a.push(c.r, c.g, c.b); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return g; };
const SHAPES = {   // each about 1 unit high
  crown: () => join([[0, .62, 0, .42], [.3, .5, .12, .3], [-.24, .5, .22, .3], [-.05, .48, -.32, .32]].map(([x, y, z, s]) => blob(x, y, z, s, 0xffffff, .72)).concat(paintAll(new THREE.CylinderGeometry(.04, .07, .55, 5).translate(0, .26, 0), 0x6b5a42))),
  bush: () => join([[0, .62, 0, .46], [.27, .5, .14, .36], [-.25, .48, -.1, .38]].map(([x, y, z, s]) => blob(x, y, z, s, 0xffffff, .72, 0))),   // the same, much lighter: there are thousands of them
  pine: () => join([shade(cone(.34, .55, .12), .5, .95), shade(cone(.26, .45, .38), .6, 1), shade(cone(.17, .4, .64), .7, 1.1)]),
  palm: () => { const parts = [paintAll(new THREE.CylinderGeometry(.03, .05, .85, 5).translate(0, .42, 0), 0x8a7350)]; for (let i = 0; i < 7; i++) { const g = new THREE.PlaneGeometry(.13, .55, 1, 3).rotateX(-Math.PI / 2).translate(0, 0, .27), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const d = p.getZ(j); p.setY(j, .1 * Math.sin(d * 5) - d * d * .55); if (d > .5) p.setX(j, p.getX(j) * .2); } parts.push(shade(g.rotateY(i / 7 * 6.28).translate(0, .86, 0), .55, 1)); } parts.forEach(g => g.computeVertexNormals()); return join(parts); },
  shard: () => shade(new THREE.ConeGeometry(.22, 1, 5).translate(0, .5, 0), .7, 1.15), rock: () => blob(0, .25, 0, .5, 0xffffff, .7),
  ember: () => {   // a jagged crack, widest in the middle
    const p = [], n = 9, side = i => [(i / n * 2 - 1) * 1.6, .28 * Math.sin(i * 2.3), .2 * Math.sin(i / n * Math.PI) * (.7 + .3 * Math.sin(i * 5))]; for (let i = 0; i < n; i++) { const [x, z, w] = side(i), [X, Z, W] = side(i + 1); p.push(x, 0, z - w, x, 0, z + w, X, 0, Z - W, X, 0, Z - W, x, 0, z + w, X, 0, Z + W); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return paintAll(g, 0xffffff); },
};
function many(group, name, list, o = {}) {   // list: [x, y, z, size, colour, lean]
  if (!list.length) return; const m = new THREE.InstancedMesh(SHAPES[name](), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: name === 'palm' ? THREE.DoubleSide : THREE.FrontSide, ...o }), list.length), d = new THREE.Object3D();
  list.forEach(([x, y, z, s, color, lean = 0], i) => { d.position.set(x, y, z); d.scale.setScalar(s); d.rotation.set(lean * Math.sin(i), i * 2.4, lean * Math.cos(i)); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, C2.set(color)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m);
}
const GREEN = [0x54763f, 0x67874b, 0x48663c, 0x7a9152], DEEP = [0x39593a, 0x466a40, 0x324f36, 0x587548], FIR = [0x3f5a50, 0x4a665a, 0x35504a], SAGE = [0x7d8558, 0x8f9264, 0x6b7449];
// Open tiles stay below DECK. fine is false far from the battle, where fewer things are enough
const FILL = {
  jungle: { low(x, z, put, dry, fine) { for (let i = 0; i < (fine ? 26 : 12); i++) { const px = x + between(-4.8, 4.8), pz = z + between(-4.8, 4.8); if (dry(px, pz) > .4 && fbm(px * .16, pz * .16) > .44) put('bush', px, .1, pz, between(.6, 1), pick(GREEN)); } if (fine) for (let i = 0; i < 3; i++) { const px = x + between(-4.8, 4.8), pz = z + between(-4.8, 4.8); if (dry(px, pz) > .2) put('palm', px, .1, pz, between(.8, 1.15), 0x7fae4e); } },
    // tall trees round the edge and low ones in the middle, so a ship sits down among them
    hide(x, z, put, dry, fine) { const n = fine ? 9 : 5; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const px = x + ((i + .5) / n - .5) * 9.6 + between(-.4, .4), pz = z + ((j + .5) / n - .5) * 9.6 + between(-.4, .4), d = Math.max(Math.abs(px - x), Math.abs(pz - z)); put(fine && d > 4 ? 'crown' : 'bush', px, 0, pz, d > (fine ? 4 : 3.5) ? between(2.2, 3.3) * (fine ? 1 : 1.2) : between(.78, 1) * (fine ? 1 : 1.3), pick(DEEP)); } } },
  tundra: { low(x, z, put, dry, fine) { for (let i = 0; i < (fine ? 7 : 3); i++) { const px = x + between(-4.6, 4.6), pz = z + between(-4.6, 4.6); if (dry(px, pz) < .5) continue; if (fbm(px * .1 + 2, pz * .1) > .5) for (let k = 0; k < 3; k++) put('pine', px + between(-.7, .7), .1, pz + between(-.7, .7), between(.8, 1.25), pick(FIR)); else if (rnd() < .35) put('rock', px, .1, pz, between(.4, 1), pick([0x77808a, 0x9aa5b1, 0xdfe7ef])); } },
    hide(x, z, put) { for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + rnd() * .2, r = between(3.3, 4.7) , s = between(1, 3.4); put('shard', x + Math.cos(a) * r, 0, z + Math.sin(a) * r, s, pick([0x8fc4e0, 0xa9d6ea, 0x74aed0]), .35); } } },
  desert: { low(x, z, put, dry, fine) { for (let i = 0; i < (fine ? 6 : 2); i++) { const px = x + between(-4.6, 4.6), pz = z + between(-4.6, 4.6), wet = dry(px, pz) < 1.2; if (wet ? rnd() < .8 : rnd() < .3) put('bush', px, .05, pz, between(.35, .65), pick(SAGE)); else if (rnd() < .4) put('rock', px, .1, pz, between(.3, .9), pick([0xb08a60, 0x9a7752, 0xc7a578])); } }, hide(x, z, put) { for (let i = 0; i < 4; i++) put('rock', x + between(-4, 4), .1, z + between(-4, 4), between(.6, 1.3), 0x9a7752); } },
};

Object.assign(FILL, {
  mountains: { low(x, z, put, dry, fine) { for (let i = 0; i < (fine ? 8 : 4); i++) { const px = x + between(-4.6, 4.6), pz = z + between(-4.6, 4.6); if (dry(px, pz) < .6) continue; if (fbm(px * .11 + 5, pz * .11) > .5) for (let k = 0; k < 3; k++) put('pine', px + between(-.8, .8), .1, pz + between(-.8, .8), between(.8, 1.2), pick(FIR)); else if (rnd() < .4) put('rock', px, .1, pz, between(.4, 1), pick([0x8b8a88, 0xa39e92, 0x74736f])); } },
    // a flat shelf of rock with broken edges
    hide(x, z, put, dry, fine, solid) { const o = between(1, 90); solid(spire(x, z, 28, 8, (k, a) => k < .5 ? k * 1.6 : .8 + (k < .99 ? .1 * wave(a, 3, o + k) : 0), (k, a) => { const q = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** -.6; return (k < .5 ? 5.2 - 1.1 * k : 4.65 * (1 - (k - .5) * 2)) * (.8 + .28 * wave(a, 2.4, o)) * q; }, (c, y, ny, a) => { c.set(y > .7 ? 0xaaa594 : 0x625e57).lerp(C2.set(0x8d8c74), ss(.42, .62, noise(a * 1.5 + o, y * 9)) * .7); })); for (let i = 0; i < 11; i++) { const a = rnd() * 6.283, r = between(3.9, 4.9); put(i % 4 ? 'rock' : 'pine', x + Math.cos(a) * r, .4, z + Math.sin(a) * r, i % 4 ? between(.6, 2.6) : between(1.2, 1.8), i % 4 === 0 ? pick(FIR) : pick([0x8b867b, 0x9d978a, 0x716d65])); } } },
  island: { low(x, z, put, dry, fine) { for (let i = 0; i < (fine ? 9 : 5); i++) { const px = x + between(-4.7, 4.7), pz = z + between(-4.7, 4.7), d = dry(px, pz); if (d < 1.2) continue; if (d < 7 ? rnd() < .45 : fbm(px * .14, pz * .14) > .5) put(rnd() < .5 ? 'palm' : 'bush', px, .1, pz, between(.7, 1.1), pick([0x6f9a4c, 0x5d8544, 0x82a857])); else if (rnd() < .4) put('rock', px, .1, pz, between(.3, .9), pick([0x4a4643, 0x5d5650])); } },
    hide(x, z, put) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + rnd() * .3, r = between(3.8, 4.7); put('rock', x + Math.cos(a) * r, .1, z + Math.sin(a) * r, between(.8, 1.8), pick([0x3c3836, 0x4e4844])); } for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? between(1.6, 3.8) : 0; put('ember', x + Math.cos(a) * r, .72 + i * .004, z + Math.sin(a) * r, i ? between(.7, 1.3) : 2.1, pick([0xff5a18, 0xff7a24, 0xe8420f])); } } },
  ocean: { low() {}, hide() {} },
});

// ---------- Weather ----------
let puff = null; export function puffs() { if (puff) return puff; const c = document.createElement('canvas'), n = c.width = c.height = 128, g = c.getContext('2d'), d = g.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = Math.hypot(i - 64, j - 64) / 64; d.data.set([255, 255, 255, 255 * ss(1, .15, r) * ss(.25, .75, fbm(i * .045, j * .045))], (j * n + i) * 4); } g.putImageData(d, 0, 0); return puff = new THREE.CanvasTexture(c); }
function mist(group, x, z, k) { const all = []; for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), color: i % 2 ? 0xf6fbff : 0xbfd9ea, transparent: true, depthWrite: false, rotation: rnd() * 6 })); s.material.userData.air = s.material.color.getHex(); s.scale.setScalar(between(6, 8.5)); group.add(s); all.push({ s, a: i / 9 * 6.283, r: between(1.4, 3.6), y: between(1.2, 2.6), q: rnd() * 6 }); }
  return t => { for (const { s, a, r, y, q } of all) { s.position.set(x + Math.cos(a + t * .05 + k) * r, y, z + Math.sin(a + t * .05 + k) * r); s.material.opacity = .72 + .16 * Math.sin(t * .6 + q); } }; }
function storm(group, x, z, k) { const all = []; for (let i = 0; i < 20; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), color: pick([0x9c7140, 0x86602f, 0xb18450, 0xa87a45, 0xe6cb95]), transparent: true, depthWrite: false })); s.material.userData.air = s.material.color.getHex(); group.add(s); all.push({ s, a: i * 2.4, y: i / 20, q: rnd() }); }
  return t => { for (const { s, a, y, q } of all) { const w = a + t * (.9 + .5 * (1 - y)) + k, r = 1.5 + 2.4 * y; s.position.set(x + Math.cos(w) * r, .9 + y * 5.5, z + Math.sin(w) * r); s.scale.setScalar(4.4 + 2.6 * y + q); s.material.rotation = -w; s.material.opacity = .95 - .4 * y; } }; }

// Dark ash that climbs from a vent, thickest round the edge so the ship in it still shows
function ash(group, x, z, k) { const all = []; for (let i = 0; i < 11; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), color: pick([0x6b645f, 0x857c75, 0xa0968d]), transparent: true, depthWrite: false, rotation: rnd() * 6 })); s.material.userData.air = s.material.color.getHex(); group.add(s); all.push({ s, a: i * 2.4, r: between(2.4, 4), q: i / 11 }); }
  return t => { for (const { s, a, r, q } of all) { const y = (q + t * .07 + k * .13) % 1; s.position.set(x + Math.cos(a + t * .1) * r + y * 1.4, .8 + y * 6, z + Math.sin(a + t * .1) * r); s.scale.setScalar(3 + y * 4.5); s.material.opacity = .85 * ss(0, .15, y) * (1 - y) ** .7; } }; }
// A squall: a dark patch of sea, low cloud round its edge and falling rain
function squall(group, x, z, k) {
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).translate(x, .1, z), new THREE.MeshBasicMaterial({ map: puffs(), color: 0x0b1a24, transparent: true, opacity: .95, depthWrite: false })); group.add(dark);
  const n = 90, base = [], p = new Float32Array(n * 6), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) base.push([x + between(-4.9, 4.9), z + between(-4.9, 4.9), rnd() * 9]); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.LineBasicMaterial({ color: 0xd5e4ec, transparent: true, opacity: .55, depthWrite: false }); const rain = new THREE.LineSegments(g, m); rain.frustumCulled = false; group.add(rain);
  const all = []; for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), color: i % 2 ? 0x5d6e79 : 0x80919b, transparent: true, depthWrite: false, opacity: .6, rotation: rnd() * 6 })); s.material.userData.air = s.material.color.getHex(); s.scale.setScalar(between(5, 7)); group.add(s); all.push([s, i / 6 * 6.283]); }
  return t => { base.forEach(([a, b, h], i) => { const y = 9 - (h + t * 15) % 9; p.set([a + y * .12, y, b, a + (y + 1.3) * .12, y + 1.3, b], i * 6); }); g.attributes.position.needsUpdate = true; for (const [s, a] of all) s.position.set(x + Math.cos(a + t * .08 + k) * 4, 1.6, z + Math.sin(a + t * .08 + k) * 4); };
}

// ---------- Putting a place together ----------
// kinds(c, r, x, z) names each tile: 'peak', 'hide', 'pad' or 'low'. fade gives every peak near the battle its own material, so it can turn see-through
function wild(place, at, [c0, c1, r0, r1], kinds, inside, fade, step) {
  const land = LAND[place], group = new THREE.Group(), towers = [], drift = [], lists = {}, spots = [], hides = [], far = [], dry = (x, z) => shore(land, x, z), solid = g => far.push(g); const put = (n, x, y, z, s, color, lean) => (lists[!fade && n === 'bush' && s > 2 ? 'crown' : n] ??= []).push([x, y, z, s, color, lean]);   // tall trees are seen from close by in an attack scene
  for (let c = c0; c < c1; c++) for (let r = r0; r < r1; r++) {
    const { x, z } = at(c, r), fine = inside(c, r), kind = kinds(c, r, x, z);
    if (kind === 'peak') { const { parts, h } = PEAK[place](x, z, between(1, 90)); spots.push([x, z, 0]); if (fine && fade) { const m = new THREE.Mesh(join(parts), stone()); m.castShadow = m.receiveShadow = true; group.add(m); towers.push({ x, z, h, mats: [m.material], seen: 1 }); } else far.push(join(parts)); }
    else if (kind === 'hide') { hides.push([x, z]); FILL[place].hide(x, z, put, dry, fine, solid); if (fine && place === 'tundra') drift.push(mist(group, x, z, c + r)); if (fine && place === 'desert') drift.push(storm(group, x, z, c * 2 + r)); if (fine && place === 'island') drift.push(ash(group, x, z, c * 2 + r)); if (fine && place === 'ocean') drift.push(squall(group, x, z, c * 2 + r)); }
    else if (kind === 'pad') { spots.push([x, z, 1]); if (land.sea) solid(spire(x, z, 28, 6, k => -1 + Math.min(1, k * 2) * 1.12, k => k < .5 ? 5 : 5 * (1 - (k - .5) * 2), (c, y) => c.set(y > 0 ? 0x9aa3a8 : 0x5c666c))); if (place === 'desert') for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = between(4.6, 5.3); put('palm', x + Math.cos(a) * q, .1, z + Math.sin(a) * q, between(1.4, 2.3), 0x7da04c); } }
    else FILL[place].low(x, z, put, dry, fine);
  }
  if (far.length) { const m = new THREE.Mesh(join(far), stone()); m.castShadow = m.receiveShadow = true; group.add(m); } for (const n in lists) many(group, n, lists[n], n === 'shard' ? { roughness: .25, metalness: .1 } : n === 'ember' ? { emissive: 0xff5a18, emissiveIntensity: 1.3 } : {});
  const a = at(c0, r0), z = at(c1, r1), box = [a.x - 5, z.x - 5, a.z - 5, z.z - 5], key = (x, y) => Math.round((x - a.x) / T) + ',' + Math.round((y - a.z) / T), near = new Map(spots.map(s => [key(s[0], s[1]), s])), hid = new Map(hides.map(s => [key(...s), s]));
  const HIDE = { jungle: 0x2f4a2a, tundra: 0x86b2cd, desert: 0xa98452, mountains: 0x9a958a, island: 0x34302e, ocean: 0 }[place];
  if (place !== 'ocean') group.add(ground(land, ...box, step, (x, y) => { const s = near.get(key(x, y)); return s ? ss(5, 3.8, Math.max(Math.abs(x - s[0]), Math.abs(y - s[1]))) : 0; }, (x, y, c) => {
    const h = hid.get(key(x, y)), s = near.get(key(x, y)); if (h) c.lerp(C2.set(HIDE), .8 * ss(5, 3.7, Math.hypot(x - h[0], y - h[1]) * .55 + .45 * Math.max(Math.abs(x - h[0]), Math.abs(y - h[1])))); if (s?.[2] && place === 'desert') c.lerp(C2.set(0x7f9650), ss(5.4, 4.2, Math.hypot(x - s[0], y - s[1]))); }));
  if (land.sea) drift.push(sea(group, -.12, land.sea));
  if (land.water) { const w = new THREE.Mesh(new THREE.PlaneGeometry(box[1] - box[0], box[3] - box[2]).rotateX(-Math.PI / 2).translate((box[0] + box[1]) / 2, -.12, (box[2] + box[3]) / 2), new THREE.MeshStandardMaterial(land.water)); w.receiveShadow = true; group.add(w); }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2).translate(0, -.6, 0), new THREE.MeshStandardMaterial({ color: land.tint(300, 300, new THREE.Color(), land.sea ? -99 : 99), roughness: 1 })); group.add(under);
  const pad = spots.filter(s => s[2]).map(([x, z]) => ({ x, z })); if (pad.length) pads(group, pad); drift.forEach(f => f(0)); return { group, towers, drift };
}
const KIND = { rock: 'peak', canopy: 'hide', mist: 'hide', sand: 'hide', ridge: 'hide', vent: 'hide', squall: 'hide', supply: 'pad' }, OUT = { jungle: [.1, .5], tundra: [.12, .16], desert: [.07, 0], mountains: [.3, .06], island: [.12, 0], ocean: [.03, 0] };
// The battle map: its own tiles, with more land around them, and lines for the grid (a city has streets instead)
export function battleWilds(b, at) {
  seed = 7; const inside = (c, r) => c >= 0 && r >= 0 && c < b.cols && r < b.rows, [peak, hide] = OUT[b.place], land = LAND[b.place];
  const out = wild(b.place, at, [-11, b.cols + 11, -11, b.rows + 8], (c, r, x, z) => { if (inside(c, r)) return KIND[b.terrain[c + ',' + r]] ?? 'low'; if (land.river ? shore(land, x, z) < 5 : b.place === 'island' && shore(land, x, z) < 7) return 'low'; return r < -2 && rnd() < peak ? 'peak' : rnd() < hide ? 'hide' : 'low'; }, inside, true, .8);
  grid(out.group, b, !['tundra', 'desert'].includes(b.place) || b.time === 'night' ? 0xffffff : 0x26364a); return out;
}
export function grid(group, b, color, strength = .34) {
  frame(group, b, DECK - .02); const w = b.cols * T / 2, h = b.rows * T / 2, p = []; for (let c = 1; c < b.cols; c++) p.push(c * T - w, DECK, -h, c * T - w, DECK, h); for (let r = 1; r < b.rows; r++) p.push(-w, DECK, r * T - h, w, DECK, r * T - h);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: strength, depthWrite: false })); l.name = 'grid'; group.add(l);
}
// What is below and behind the ships in an attack scene
export function vista(place) {
  seed = 11; const at = (c, r) => V((c - 13) * T, 0, r * T + 5), land = LAND[place], [, hide] = OUT[place];
  const { group } = wild(place, at, [0, 27, -15, 4], (c, r, x, z) => (place !== 'ocean' && shore(land, x, z) < 5) || r > -3 ? 'low' : rnd() < (place === 'ocean' ? .07 : place === 'mountains' ? .42 : .2) ? 'peak' : rnd() < hide ? 'hide' : 'low', () => false, false, 1.6); group.scale.setScalar(13); group.position.y = -210; return group;
}
