// The city: buildings, river, sky and light, for the battle map and for the attack scenes. All shapes are made in code.
// Tiles are 10 units, and the streets between them are the grid of the map. Pictures of the design: 3D-ship-forge/concepts/maps
import * as THREE from 'three';
import { SKY as SKY_OF, greyed } from './weather.js';
import { V } from './effects.js';

const T = 10, CELL = .21, SHEET = 16;   // one window, and windows across the wall texture
export const DECK = 1;   // ships, rings and highlights sit this far above the street, over the low houses
let seed = 7; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)], C = h => new THREE.Color(h), between = (a, b) => a + rnd() * (b - a);

// ---------- Sky and light ----------
const SKY = { sun: 0xfff0d8, power: 3.4, from: [-70, 105, 45], high: 0xa9cdf0, low: 0xe6eef2, ground: 0x8f8a80, fog: 0xc3d8e6 };
function dome(size, SKY) { return new THREE.Mesh(new THREE.SphereGeometry(size, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: C(SKY.high) }, b: { value: C(SKY.low) }, g: { value: C(SKY.fog) } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b,g;varying vec3 p;void main(){vec3 n=normalize(p);vec3 c=mix(b,a,pow(clamp(n.y,0.,1.),.45));gl_FragColor=vec4(mix(c,g,smoothstep(.05,-.02,n.y)),1.);}' })); }
// look is the sky of another place, in the same form as SKY
export function daylight(renderer, near, far, look = SKY) {
  const SKY = look, scene = new THREE.Scene(), sky = dome(5000, look); if (!look.env) { const s = new THREE.Scene(); s.add(dome(50, look)); look.env = new THREE.PMREMGenerator(renderer).fromScene(s, .02).texture; }
  scene.environment = look.env; scene.environmentIntensity = .55; scene.fog = new THREE.Fog(SKY.fog, near, far);
  const sun = new THREE.DirectionalLight(SKY.sun, SKY.power); sun.position.set(...SKY.from); const hemi = new THREE.HemisphereLight(SKY.high, SKY.ground, .85), p = []; scene.add(sky, sun, hemi);
  for (let i = 0; i < 700; i++) { const a = Math.random() * 6.283, y = Math.random() ** 1.5; p.push(Math.cos(a) * Math.sqrt(1 - y * y) * 4600, y * 4600 + 60, Math.sin(a) * Math.sqrt(1 - y * y) * 4600); }
  const dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const stars = new THREE.Points(dots, new THREE.PointsMaterial({ color: 0xcfdcff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: .8 })); stars.visible = false; scene.add(stars);
  scene.userData.light = { renderer, base: look, sky, sun, hemi, stars }; return { scene, sun };
}
// Times of day, as changes to a place's own afternoon sky: [colour, how much of it]. lit is how strongly windows and streets shine,
// glow is the light from above where the sky itself is too dark to give any, air tints mist and blown sand. Evening stays golden: in red light the red ships would vanish
const HOURS = {
  morning: { sun: 0xffdcb4, power: .95, from: [88, 66, 42], high: [0xa8b9ea, .6], low: [0xffe0c8, .75], ground: [0xa09aa8, .4], fog: [0xe9dcdc, .6], fill: 1, env: .6, lit: .2, air: 0xfff0e2 },
  evening: { sun: 0xffb163, power: 1, from: [-104, 58, 34], high: [0x93a0c0, .7], low: [0xffcf94, .85], ground: [0x7c7468, .6], fog: [0xdcb994, .7], fill: 1.05, env: .6, lit: .8, air: 0xf2c4a0 },
  night: { sun: 0xbcd4f2, power: .62, from: [60, 110, 30], high: [0x0d1d36, .97], low: [0x1f3650, .97], ground: [0x2c3a48, .9], fog: [0x1b2f46, .97], glow: 0x5f86a8, fill: 1.5, env: 1.6, lit: 1.6, air: 0x54648e, stars: true },
};
const mix = (h, [to, k]) => C(h).lerp(C(to), k);
// Light a scene made by daylight() for a time of day. Call it once everything is in the scene, so windows and mist change too
export function relight(scene, time, air) {
  const { renderer, base, sky, sun, hemi, stars } = scene.userData.light, h = HOURS[time], w = SKY_OF[air]; let look = base;
  if (h) look = (base.hours ??= {})[time] ??= { sun: h.sun, power: base.power * h.power, from: h.from, high: mix(base.high, h.high), low: mix(base.low, h.low), ground: mix(base.ground, h.ground), fog: mix(base.fog, h.fog) };
  if (w) { const clear = look; look = (clear.skies ??= {})[air] ??= { sun: greyed(clear.sun, w.grey * .7), power: clear.power * w.sun, from: clear.from, high: greyed(clear.high, w.grey), low: greyed(clear.low, w.grey), ground: greyed(clear.ground, w.grey * .6), fog: greyed(clear.fog, w.grey) }; }
  if (!look.env) { const s = new THREE.Scene(); s.add(dome(50, look)); look.env = new THREE.PMREMGenerator(renderer).fromScene(s, .02).texture; }
  const u = sky.material.uniforms; u.a.value.set(look.high); u.b.value.set(look.low); u.g.value.set(look.fog); scene.fog.color.set(look.fog); scene.environment = look.env; scene.environmentIntensity = h?.env ?? .55;
  sun.color.set(look.sun); sun.intensity = look.power; sun.position.set(...look.from); hemi.color.set(h?.glow ?? look.high); hemi.groundColor.set(look.ground); hemi.intensity = .85 * (h?.fill ?? 1) * (w?.fill ?? 1); stars.visible = !!h?.stars && !w;
  scene.traverse(o => { const m = o.material; if (!m || Array.isArray(m)) return; if (m.userData.lit) m.emissiveIntensity = m.userData.lit * Math.max(h?.lit ?? 0, w?.lit ?? 0); if (m.userData.air !== undefined) m.color.set(m.userData.air).multiply(C(h?.air ?? 0xffffff)); });
}

// ---------- One mesh per material ----------
class Bag { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(q, n, uv, cols) { const k = this.p.length / 3; for (let j = 0; j < 4; j++) { this.p.push(q[j][0], q[j][1], q[j][2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[j][0], uv[j][1]); this.c.push(cols[j].r, cols[j].g, cols[j].b); } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  mesh(mat) { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; } }
const newBags = () => ({ mass: new Bag(), glass: new Bag(), plain: new Bag(), neon: new Bag() });
let bags, trees, cars, river;
function windows(glass) {   // which windows are lit after dark
  const n = SHEET, p = 32, c = document.createElement('canvas'); c.width = c.height = n * p; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, n * p, n * p);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (Math.random() < .3) { g.fillStyle = ['#ffd38a', '#ffe2b0', '#ffc46a', '#dfe8ff'][Math.floor(Math.random() * 4)]; g.fillRect(...(glass ? [i * p + 1.5, j * p + 3, p - 3, p - 5] : [i * p + 7, j * p + 7, p - 14, p - 12])); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
let walls = null; function materials() {   // colour and shine of the walls, 16 by 16 windows
  walls ??= Object.fromEntries(['mass', 'glass'].map(kind => {
    const n = SHEET, p = 32, glass = kind === 'glass', [a, r] = [0, 0].map(() => { const c = document.createElement('canvas'); c.width = c.height = n * p; return c.getContext('2d'); }); a.fillStyle = glass ? '#dfe9ee' : '#fff'; r.fillStyle = glass ? '#00a000' : '#00e800'; a.fillRect(0, 0, n * p, n * p); r.fillRect(0, 0, n * p, n * p);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const [x, y, w, h] = glass ? [i * p + 1.5, j * p + 3, p - 3, p - 5] : [i * p + 7, j * p + 7, p - 14, p - 12], v = 60 + rnd() * 50; a.fillStyle = glass ? `rgb(${v + 85},${v + 108},${v + 122})` : `rgb(${v * .7},${v * .85},${v})`; a.fillRect(x, y, w, h); r.fillStyle = '#002c00'; r.fillRect(x, y, w, h); }
    return [kind, [a, r].map((g, i) => { const t = new THREE.CanvasTexture(g.canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; }).concat(windows(glass))];
  }));
  const wall = (kind, metalness) => new THREE.MeshStandardMaterial({ map: walls[kind][0], roughnessMap: walls[kind][1], metalness, vertexColors: true, emissiveMap: walls[kind][2], emissive: 0xffffff, emissiveIntensity: 0, userData: { lit: kind === 'glass' ? .8 : .9 } });
  return { mass: wall('mass', 0), glass: wall('glass', .6), plain: new THREE.MeshStandardMaterial({ roughness: .85, vertexColors: true }), neon: new THREE.MeshBasicMaterial({ vertexColors: true }) };
}
const NONE = [[0, 0], [0, 0], [0, 0], [0, 0]], UP = [0, 1, 0];
// A block on any outline (points go anticlockwise seen from above); top narrows it
function prism(kind, pts, y0, y1, color, roof = 0x8a8d92, top = 1) {
  const col = C(color), dark = col.clone().multiplyScalar(kind === 'plain' ? .8 : .55), cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cz = pts.reduce((s, q) => s + q[1], 0) / pts.length, up = pts.map(([x, z]) => [cx + (x - cx) * top, cz + (z - cz) * top]), ou = Math.floor(rnd() * SHEET), ov = Math.floor(rnd() * SHEET);
  pts.forEach((a, i) => { const j = (i + 1) % pts.length, b = pts[j], w = Math.hypot(b[0] - a[0], b[1] - a[1]), u0 = ou / SHEET, u1 = u0 + Math.max(1, Math.round(w / CELL)) / SHEET, v0 = ov / SHEET, v1 = v0 + Math.max(1, Math.round((y1 - y0) / CELL)) / SHEET;
    bags[kind].quad([[a[0], y0, a[1]], [b[0], y0, b[1]], [up[j][0], y1, up[j][1]], [up[i][0], y1, up[i][1]]], [-(b[1] - a[1]) / w, 0, (b[0] - a[0]) / w], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [dark, dark, col, col]); });
  const r = C(roof); for (let i = 1; i < up.length - 1; i += 2) bags.plain.quad([up[0], up[i], up[i + 1], up[Math.min(i + 2, up.length - 1)]].map(([x, z]) => [x, y1, z]), UP, NONE, [r, r, r, r]);
}
const rect = (x, z, w, d, a = 0) => { const c = Math.cos(a), s = Math.sin(a); return [[-w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2]].map(([px, pz]) => [x + px * c - pz * s, z + px * s + pz * c]); };
const ring = (x, z, r, n) => Array.from({ length: n }, (_, i) => { const t = -i / n * Math.PI * 2; return [x + Math.cos(t) * r, z + Math.sin(t) * r]; });
const box = (kind, x, z, w, d, y0, h, color, roof, a, top) => prism(kind, rect(x, z, w, d, a), y0, y0 + h, color, roof, top);
const light = (x, y, z, w, h, color) => { const c = C(color).multiplyScalar(1.4), pts = rect(x, z, w, w), k = [c, c, c, c]; pts.forEach((a, i) => { const b = pts[(i + 1) % 4]; bags.neon.quad([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]], UP, NONE, k); }); bags.neon.quad(pts.map(([px, pz]) => [px, y + h, pz]), UP, NONE, k); };

// ---------- City parts ----------
// Walls and roofs stay pale: red ships would vanish against red roofs
const WALLS = [0xe9e2d4, 0xd9cbb4, 0xcfd3d6, 0xd2b79c, 0xc2a68c, 0xe2d3b0, 0xaeb8bd], ROOFS = [0x9aa0a3, 0xb4aea2, 0x7e868c, 0xa39a8c, 0x8c9a86], HOUSE = [0xc9c4b8, 0xb3b8b8, 0xd6cfbf, 0x9fabad, 0xbfb4a0, 0xa9b3a6], GLASS = [0x8fb6cc, 0x6fa3b8, 0x9cc4c0, 0x7f9cc4, 0xb8ccd6], WIDE = 8.5;
const wet = (x, z, m = 0) => Math.abs(z - river(x)) < WIDE / 2 + m;
function clutter(x, z, w, d, y) { for (let i = 1 + Math.floor(rnd() * 3); i--;) box('plain', x + (rnd() - .5) * w * .55, z + (rnd() - .5) * d * .55, between(.15, .4), between(.15, .4), y, between(.08, .18), 0xb8bdc0, 0xd0d4d6); }
function park(x, z, s, fine) { box('plain', x, z, s, s, .05, .05, 0x5b7d55, 0x67895f); if (fine) { box('plain', x, z, s, .22, .1, .02, 0xd8cdb2, 0xd8cdb2); box('plain', x, z, .22, s, .1, .02, 0xd8cdb2, 0xd8cdb2); } for (let i = 0; i < s * s * (fine ? 1.2 : .5); i++) { const px = x + (rnd() - .5) * s * .92, pz = z + (rnd() - .5) * s * .92; if (Math.min(Math.abs(px - x), Math.abs(pz - z)) > .3) trees.push([px, pz, between(.2, .38)]); } }
function low(x, z, fine) {   // houses and parks: ships fly over them, so nothing here is higher than DECK
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const bx = x + sx * 2.2, bz = z + sz * 2.2; if (wet(bx, bz, 2.4)) { for (let i = 0; i < 7; i++) { const px = bx + (rnd() - .5) * 4, pz = bz + (rnd() - .5) * 4; if (!wet(px, pz, .75)) trees.push([px, pz, between(.2, .34)]); } continue; }
    box('plain', bx, bz, 4.28, 4.28, 0, .06, 0xb9b6ae, 0xb9b5ab); if (rnd() < .2) { park(bx, bz, 4.1, fine); continue; }
    const n = fine && rnd() < .5 ? 3 : 2, s = 4.1 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const hx = bx + (i - (n - 1) / 2) * s, hz = bz + (j - (n - 1) / 2) * s; if (rnd() > .88) { trees.push([hx, hz, .34]); continue; }
      const w = s * between(.68, .9), d = s * between(.68, .9), h = between(.35, .7); box('mass', hx, hz, w, d, .06, h, pick(WALLS), pick(HOUSE)); if (rnd() < .5) box('plain', hx, hz, w * .96, d * .96, .06 + h, .18, pick(HOUSE), pick(HOUSE), 0, .45); else if (fine) clutter(hx, hz, w, d, .06 + h); }
  }
}
function mid(x, z, fine) {   // mid-rise round a courtyard: tall at the corners, so a ship sits down among them
  box('plain', x, z, 8.6, 8.6, 0, .08, 0xb4b0a8, 0xbdb8ae); park(x, z, 4.4, fine);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = between(1.7, 2.1), d = between(1.7, 2.1), h = between(3.4, 5.2), px = x + sx * 3.3, pz = z + sz * 3.3, c = pick(WALLS); box('mass', px, pz, w, d, .08, h, c, pick(ROOFS)); if (fine) { box('mass', px, pz, w * .62, d * .62, .08 + h, .5, c, pick(ROOFS)); clutter(px, pz, w * .5, d * .5, .58 + h); } }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const h = between(1.1, 1.9), px = x + dx * 3.5, pz = z + dz * 3.5; box('mass', px, pz, dx ? 1.35 : 4.2, dx ? 4.2 : 1.35, .08, h, pick(WALLS), pick(ROOFS)); if (fine) clutter(px, pz, dx ? 1 : 3.4, dx ? 3.4 : 1, .08 + h); }
}
const TOWERS = [
  (x, z, c) => { box('glass', x, z, 5, 5, .1, 5.5, c); box('glass', x, z, 4, 4, 5.6, 4.2, c); box('glass', x, z, 2.7, 2.7, 9.8, 3, c); box('plain', x, z, .16, .16, 12.8, 2.6, 0xd8dde0); light(x, 15.4, z, .24, .24, 0xff3020); },
  (x, z, c) => { prism('glass', ring(x - .4, z, 2.6, 20), .1, 11.4, c, 0xc8d0d4, .84); prism('plain', ring(x - .4, z, 2.2, 20), 11.4, 11.8, 0xe8ecee, 0xe8ecee, .9); prism('plain', ring(x - .4, z, 1.3, 16), 11.8, 11.95, 0x4a5860, 0x4a5860); },
  (x, z, c) => { box('glass', x - 1.7, z, 2.4, 3.8, .1, 11.6, c); box('glass', x + 1.7, z, 2.4, 3.8, .1, 9.7, c); box('glass', x, z, 1.2, 1.7, 6.7, 1, 0xd8e4ea, 0xe6eaec); clutter(x - 1.7, z, 2, 3, 11.7); clutter(x + 1.7, z, 2, 3, 9.8); },
  (x, z, c) => { for (let i = 0; i < 6; i++) box('glass', x, z, 4.6 - i * .28, 4.6 - i * .28, .1 + i * 2, 1.92, c, 0xdfe6e8, i * .16); prism('plain', ring(x, z, .5, 8), 12.1, 14.1, 0xe4e8ea, 0xe4e8ea, .1); light(x, 14.1, z, .2, .2, 0xff3020); },
], TALL = [13, 12, 12, 13];
function tower(x, z, kind) { TOWERS[kind](x, z, pick(GLASS)); for (const [sx, sz] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) { const h = between(2.6, 5), px = x + sx * 3.45, pz = z + sz * 3.45; box(rnd() < .5 ? 'glass' : 'mass', px, pz, 1.6, 1.6, .1, h, pick(rnd() < .5 ? GLASS : WALLS), pick(ROOFS)); clutter(px, pz, 1, 1, .1 + h); } }
const plaza = (x, z) => box('plain', x, z, 8.8, 8.8, 0, .1, 0xc6c4be, 0xd0cec6);
function pad(x, z) {   // repairs, like a supply buoy
  prism('plain', ring(x, z, 4.3, 40), 0, .9, 0xa7adb2, 0x5d666e, .94); prism('plain', ring(x, z, 2.9, 40), .9, .94, 0x47525a, 0x47525a); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; light(x + Math.cos(a) * 3.75, .92, z + Math.sin(a) * 3.75, .34, .16, 0x35e89a); }
  box('plain', x, z, 2.6, .7, .94, .04, 0xe9f7f0, 0x7af0bf); box('plain', x, z, .7, 2.6, .94, .04, 0xe9f7f0, 0x7af0bf); for (const s of [-1, 1]) for (const q of [-1, 1]) { box('plain', x + s * 4.1, z + q * 4.1, .5, .5, 0, 1.7, 0xd4d9dc, 0xd4d9dc); light(x + s * 4.1, 1.7, z + q * 4.1, .5, .12, 0x35e89a); }
}
function street(x, z, fine) {   // the streets on the right and lower side of a tile
  const gx = x + T / 2, gz = z + T / 2; if (fine) for (let i = 0; i < 6; i++) { const q = -4.2 + i * 1.7; if (!wet(gx, z + q, .3)) box('plain', gx, z + q, .05, .7, .012, .01, 0xe8e6de, 0xe8e6de); if (!wet(x + q, gz, .3)) box('plain', x + q, gz, .7, .05, .012, .01, 0xe8e6de, 0xe8e6de); }
  for (let i = 0; i < (fine ? 5 : 2); i++) { const s = pick([-1, 1]), q = between(-4.6, 4.6); if (rnd() < .5) cars.push([gx + s * .28, z + q, 0]); else if (!wet(x + q, gz + s * .28, .3)) cars.push([x + q, gz + s * .28, 1]); }
}
function bridge(x) { const z = river(x), h = .32; box('plain', x, z, 1.15, WIDE + 2.4, h - .18, .2, 0xd6d2c8, 0x5a5f66); for (const s of [-1, 1]) { box('plain', x + s * .56, z, .06, WIDE + 2.4, h, .14, 0xeeeae0, 0xeeeae0); for (const q of [-1, 1]) box('plain', x + s * .52, z + q * WIDE * .24, .16, .3, -.3, 1.2, 0xeeeae0, 0xf4f0e6); } }
function strip(half, y, mat, from, to) { const p = [], ix = []; for (let x = from, i = 0; x <= to; x += 2, i++) { p.push(x, y, river(x) - half, x, y, river(x) + half); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m; }
function many(group, geo, mat, list, set) { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((t, i) => { o.rotation.set(0, 0, 0); o.scale.setScalar(1); set(o, t, i, m); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; group.add(m); }

// kinds(c, r) names each tile from [c0, c1) and [r0, r1): 'tower', 'mid', 'pad', 'low'. inside(c, r) says which get full detail.
function city(at, [c0, c1, r0, r1], kinds, inside, fade) {
  const group = new THREE.Group(), towers = []; bags = newBags(); trees = []; cars = []; let turn = 0;
  for (let c = c0; c < c1; c++) for (let r = r0; r < r1; r++) {
    const { x, z } = at(c, r), fine = inside(c, r), kind = kinds(c, r, x, z);
    if (kind === 'tower') { plaza(x, z); const n = fine ? turn++ % 4 : Math.floor(rnd() * 4); if (fine && fade) { const all = bags, mats = materials(); bags = newBags(); tower(x, z, n); const g = new THREE.Group(); for (const k in bags) if (bags[k].i.length) g.add(bags[k].mesh(mats[k])); group.add(g); towers.push({ x, z, h: TALL[n], mats: Object.values(mats), seen: 1 }); bags = all; } else tower(x, z, n); }
    else if (kind === 'mid') mid(x, z, fine); else if (kind === 'pad') pad(x, z); else low(x, z, fine);
    street(x, z, fine);
  }
  const x0 = at(c0, 0).x - T, x1 = at(c1, 0).x; for (let c = c0; c < c1; c++) bridge(at(c, 0).x + T / 2);
  const mats = materials(); for (const k in bags) if (bags[k].i.length) { const m = bags[k].mesh(mats[k]); if (k === 'neon') m.castShadow = false; group.add(m); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x55595f, roughness: .92, emissive: 0xffb050, emissiveIntensity: 0, userData: { lit: .07 } })); ground.receiveShadow = true;
  group.add(ground, strip(WIDE / 2 + .55, .1, new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: .9 }), x0, x1), strip(WIDE / 2, .12, new THREE.MeshStandardMaterial({ color: 0x2f7f98, roughness: .16, metalness: .1 }), x0, x1));
  many(group, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 1 }), trees, (o, [x, z, s], i, m) => { o.position.set(x, .1 + s * .9, z); o.scale.set(s, s * 1.2, s); o.rotation.y = i; m.setColorAt(i, C(pick([0x4f7f45, 0x5f9150, 0x467240, 0x739a52]))); });
  many(group, new THREE.BoxGeometry(.13, .1, .3), new THREE.MeshStandardMaterial({ roughness: .4 }), cars, (o, [x, z, side], i, m) => { o.position.set(x, wet(x, z, .3) ? .42 : .07, z); o.rotation.y = side ? Math.PI / 2 : 0; m.setColorAt(i, C(pick([0xf4f4f4, 0x2c3036, 0xc23b2e, 0x3d6fae, 0xe0b23c, 0x9aa2a8]))); });
  bags = trees = cars = null; return { group, towers };
}

// The battle map: its own tiles, with more city around them
const KIND = { rock: 'tower', block: 'mid', supply: 'pad' };
export function battleCity(b, at) {
  seed = 7; river = x => 6 + 13 * Math.sin(x * .026 + .4) + 4 * Math.sin(x * .07); const inside = (c, r) => c >= 0 && r >= 0 && c < b.cols && r < b.rows;
  const out = city(at, [-11, b.cols + 11, -11, b.rows + 8], (c, r, x, z) => { if (inside(c, r)) return KIND[b.terrain[c + ',' + r]] ?? 'low'; if (wet(x, z, 4)) return 'low'; return r < -2 && rnd() < .14 ? 'tower' : rnd() < .1 ? 'mid' : 'low'; }, inside, true);
  frame(out.group, b); return out;
}
// An outline round the battlefield, and the land outside it a little darker
export function frame(group, b, y = .22) {
  const w = b.cols * T / 2, h = b.rows * T / 2, flat = g => g.rotateX(-Math.PI / 2), loop = q => q.map(p => new THREE.Vector2(...p)), shape = new THREE.Shape(loop([[-700, -700], [700, -700], [700, 700], [-700, 700]])); shape.holes.push(new THREE.Path(loop([[-w, -h], [-w, h], [w, h], [w, -h]])));
  const shade = new THREE.Mesh(flat(new THREE.ShapeGeometry(shape)), new THREE.MeshBasicMaterial({ color: 0x0a1020, transparent: true, opacity: .45, depthWrite: false, depthTest: false, fog: false })); shade.position.y = .2; shade.renderOrder = -1; shade.name = 'grid'; group.add(shade);
  for (const [x, z, a, d] of [[0, -h, w * 2, .4], [0, h, w * 2, .4], [-w, 0, .4, h * 2], [w, 0, .4, h * 2]]) { const m = new THREE.Mesh(flat(new THREE.PlaneGeometry(a, d)), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, depthWrite: false })); m.position.set(x, y, z); m.name = 'grid'; group.add(m); }   // hidden together with the grid
}
// Landing pads for the other places on Earth
// The building kit, for the sea port. begin() opens a new set of shapes and end() adds it to a group; between them the other parts can be used.
// aside(f) builds f's shapes with materials of their own, so they can fade or be swapped
export const kit = {
  seed(n) { seed = n; }, rnd: () => rnd(), box, prism, ring, light, clutter, pad, many, begin() { bags = newBags(); },
  end(group) { const mats = materials(); for (const k in bags) if (bags[k].i.length) { const m = bags[k].mesh(mats[k]); if (k === 'neon') m.castShadow = false; group.add(m); } bags = null; return Object.values(mats); },
  // One flat piece facing out, and a round wall that shades smoothly
  face(kind, q, out, color) { const c = C(color), [a, b, d] = q, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, s = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1; bags[kind].quad(s < 0 ? [q[0], q[3] ?? q[2], q[2], q[1]] : [q[0], q[1], q[2], q[3] ?? q[2]], n.map(e => e / l * s), NONE, [c, c, c, c]); },
  drum(x, z, r0, r1, y0, y1, color, seg = 24) { const c = C(color), B = bags.plain, l = Math.hypot(y1 - y0, r0 - r1) || 1, up = (r0 - r1) / l, side = (y1 - y0) / l; for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, p = (t, r, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r], k = B.n.length; B.quad([p(b, r0, y0), p(a, r0, y0), p(a, r1, y1), p(b, r1, y1)], UP, NONE, [c, c, c, c]); [b, a, a, b].forEach((t, j) => { B.n[k + j * 3] = Math.cos(t) * side; B.n[k + j * 3 + 1] = up; B.n[k + j * 3 + 2] = Math.sin(t) * side; }); } },
  aside(group, f) { const all = bags, g = new THREE.Group(); kit.begin(); f(); const mats = kit.end(g); bags = all; group.add(g); return { g, mats }; },
};
export function pads(group, spots) { const mats = materials(); bags = newBags(); for (const { x, z } of spots) pad(x, z); for (const k of ['plain', 'neon']) if (bags[k].i.length) { const m = bags[k].mesh(mats[k]); if (k === 'neon') m.castShadow = false; group.add(m); } }
// What is below and behind the ships in an attack scene: a skyline that fades into haze
export function skyline() {
  seed = 11; river = x => -46 + 5 * Math.sin(x * .05); const at = (c, r) => V((c - 13) * T, 0, r * T + 5);
  const { group } = city(at, [0, 27, -15, 4], (c, r, x, z) => wet(x, z, 4) || r > -3 ? 'low' : rnd() < .24 ? 'tower' : rnd() < .3 ? 'mid' : 'low', () => false, false); group.scale.setScalar(13); group.position.y = -210; return group;
}
export function dispose(group) { group.traverse(o => { o.geometry?.dispose(); o.dispose?.(); for (const m of [o.material].flat()) m?.dispose(); }); group.removeFromParent(); }   // the wall pictures are kept for the next city
