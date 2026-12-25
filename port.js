// The naval base and sea port: quays, piers, moored ships, runway, fuel depots and sea, for the battle map and the attack scenes.
// Built with the city's kit (city.js). Tiles are 10 units. Anything on an open tile stays low, so ship rings and highlights show.
import * as THREE from 'three';
import { V } from './effects.js';
import { kit } from './city.js';
import { grid } from './wilds.js';

const T = 10, SEA = -1, { box, prism, ring, light, clutter } = kit, between = (a, b) => a + kit.rnd() * (b - a), pick = a => a[Math.floor(kit.rnd() * a.length)];
export const PORT_SKY = { sun: 0xfff1da, power: 3.3, from: [-70, 105, 45], high: 0x9cc4e8, low: 0xe3ecf1, ground: 0x7f8a8c, fog: 0xc2d6e2 };
// Roofs and paint stay grey, olive and pale: red ships would vanish against red ones
const CONCRETE = 0x999b95, SLAB = [0x9fa19b, 0x95978f, 0xa6a69d], ROOF = [0x7d8579, 0x8a8f88, 0x6f7a72, 0x969a94], WALL = [0xc9c8bd, 0xb9bdb8, 0xd3cfc0, 0xa8aea6], NAVY = [0x8d979e, 0x7f8a92, 0x98a1a6], OLIVE = [0x5f6749, 0x6d7355, 0x545c44];

// ---------- On the water ----------
// A hull seen from above; the bow points along a. Everything on deck is placed in the ship's own directions
function vessel(x, z, L, W, a, kind, color = pick(NAVY)) {
  const c = Math.cos(a), s = Math.sin(a), at = (l, w) => [x + l * c - w * s, z + l * s + w * c], deck = (l, w, len, wid, y, h, col, roof, top) => box('plain', ...at(l, w), len, wid, y, h, col, roof ?? col, a, top);
  const flat = kind === 'carrier', y = flat ? .7 : .35; prism('plain', [[-L / 2, -W * .42], [-L / 2, W * .42], [L * .2, W / 2], [L * .38, W * .3], [L / 2, 0], [L * .38, -W * .3], [L * .2, -W / 2]].map(p => at(...p)), SEA - .1, y, color, flat ? 0x666c70 : 0x8a8f90, 1.04);
  if (flat) {   // flight deck lines, parked jets and an island
    deck(-L * .03, -W * .1, L * .8, .14, y, .02, 0xe9e8de); for (let i = 0; i < 9; i++) deck(-L * .36 + i * L * .085, W * .16, L * .035, .1, y, .02, 0xd9b84a); for (let i = 0; i < 6; i++) jet(...at(-L * .32 + i * 1.9, W * .3), a + 2.2, y);
    deck(L * .05, W * .37, 3.4, 1, y, .8, color); deck(L * .05, W * .37, 2.2, .8, y + .8, .5, color); deck(L * .04, W * .37, .14, .14, y + 1.3, .8, 0xc6ccd0); return;
  }
  if (kind === 'cargo') { for (let i = 0; i < 6; i++) for (const w of [-1, 0, 1]) if (kit.rnd() < .85) deck(-L * .16 + i * L * .09, w * W * .27, L * .08, W * .25, y, between(.3, .7), pick([0x7f8f98, 0x9a9c86, 0x6f8377, 0xb7b09a, 0x5d7484])); deck(-L * .36, 0, L * .1, W * .7, y, 1.1, 0xd9dcd8); return; }
  deck(-L * .02, 0, L * .3, W * .56, y, .45, color); deck(L * .06, 0, L * .13, W * .48, y + .45, .45, color, 0x9aa3a8, .85); deck(L * .04, 0, .16, .16, y + .9, .9, 0xb4bcc0); deck(-L * .1, 0, L * .06, W * .3, y + .45, .4, 0x5d666c, 0x3c4246, .8);   // a frigate
  deck(L * .27, 0, L * .06, W * .24, y, .28, color); deck(L * .33, 0, L * .09, .1, y + .13, .09, 0x5d666c); deck(-L * .34, 0, L * .2, W * .62, y, .03, 0x5b6266); deck(-L * .34, 0, .7, .12, y + .03, .02, 0xe9e8de);
}
export function jet(x, z, a, y = .07) { const c = Math.cos(a), s = Math.sin(a), at = (l, w) => [x + l * c - w * s, z + l * s + w * c], col = 0x8b959b; for (const p of [[[-.6, -.1], [-.6, .1], [.5, .08], [.85, 0], [.5, -.08]], [[-.45, -.65], [-.45, .65], [-.2, .65], [.2, 0], [-.2, -.65]]]) prism('plain', p.map(q => at(...q)), y + .04, y + .16, col, 0x9aa4aa); }
function pier(x, z0, z1) {
  const mid = (z0 + z1) / 2, len = Math.abs(z1 - z0); box('plain', x, mid, 3.4, len, SEA - .4, 1.4 - SEA - 1, 0x8d8e88, 0xb1b0a8); for (const s of [-1, 1]) { box('plain', x + s * 1.55, mid, .12, len, .4, .02, 0xd9b84a, 0xd9b84a); for (let q = 1.5; q < len; q += 3) box('plain', x + s * 1.85, Math.min(z0, z1) + q, .3, .7, SEA, 1.1, 0x33383b, 0x33383b); }
  for (let q = 3; q < len - 2; q += between(2, 4)) box('plain', x + between(-.7, .7), Math.min(z0, z1) + q, between(.5, 1), between(.6, 1.3), .4, between(.2, .45), pick(OLIVE), pick(OLIVE)); light(x, .4, Math.min(z0, z1) + .5, .25, .5, 0x35e89a);
}
// ---------- Tall things: they block the way ----------
const mast = (x, z, w, y0, h, col = 0xb9c0c2, top = 1) => box('plain', x, z, w, w, y0, h, col, col, 0, top);
function ball(x, z, r, y, col) { let p = 0; for (let i = 0; i < 6; i++) { const a = -.6 + i * .36, b = a + .36, r0 = Math.cos(a) * r, r1 = Math.max(.02, Math.cos(Math.min(b, 1.56)) * r), y0 = y + (Math.sin(a) + .56) * r, y1 = y + (Math.sin(Math.min(b, 1.56)) + .56) * r; prism('plain', ring(x, z, r0, 18), y0, y1, col, col, r1 / r0); p = y1; } return p; }
export const TALL = {
  control(x, z) {   // control tower
    box('mass', x, z + 1.4, 6.4, 3.6, 0, 1.8, 0xc9c8bd, 0x8a8f88); clutter(x, z + 1.4, 5, 3, 1.8); prism('plain', ring(x, z - .8, 1.5, 12), 0, 7.6, 0xd2d1c8, 0x8a8f88, .86); prism('plain', ring(x, z - .8, 2.1, 12), 7.6, 8.1, 0x9aa09c, 0x9aa09c, 1.18); prism('glass', ring(x, z - .8, 2.3, 12), 8.1, 9.6, 0x7fa9bd, 0x7d8579, 1.15); prism('plain', ring(x, z - .8, 2.8, 12), 9.6, 9.9, 0xd6d5cc, 0x9aa09c); mast(x, z - .8, .14, 9.9, 2.2); light(x, 12.1, z - .8, .24, .24, 0xff8a30); return 12;
  },
  radar(x, z) {   // radar domes on a stepped block
    box('mass', x, z, 7, 6.4, 0, 2.4, 0xb9bdb8, 0x7d8579); clutter(x, z, 6, 5, 2.4); prism('plain', ring(x - 1.3, z - .8, 1.5, 10), 2.4, 6, 0xaab0ae, 0x7d8579, .8); const h = ball(x - 1.3, z - .8, 2.1, 6, 0xe4e6e0); ball(x + 2.1, z + 1.4, 1.2, 2.4, 0xdadcd6); mast(x + 2.2, z - 1.7, .4, 2.4, 6, 0xb9c0c2, .4); light(x + 2.2, 8.4, z - 1.7, .22, .22, 0xff8a30); return h;
  },
  crane(x, z) {   // dock crane; its boom hangs over the water
    const col = 0xc2a24c, dark = 0x6f7678; for (const a of [-1, 1]) for (const c of [-1, 1]) { mast(x + a * 2.1, z + c * 2.3, .5, 0, 7.6, col); box('plain', x + a * 2.1, z + c * 2.3, .9, 1.2, 0, .5, dark, dark); }
    for (const a of [-1, 1]) for (const y of [3.4, 7.4]) box('plain', x + a * 2.1, z, .4, 5, y, .4, col, col); for (const c of [-1, 1]) box('plain', x, z + c * 2.3, 4.6, .4, 7.4, .4, col, col); box('plain', x, z + .4, 2.6, 3, 7.8, 1.6, 0xd6d5cc, 0x8a8f88); for (const a of [-.5, .5]) box('plain', x + a, z - 2, .24, 11, 9.6, .5, col, col); mast(x, z, .4, 9.4, 3.4, col, .5); box('plain', x, z - 5.6, .9, .9, 8.9, .6, dark, dark); mast(x, z - 5.6, .07, 5.4, 3.5, dark); light(x, 12.8, z, .24, .24, 0xff8a30); return 12.5;
  },
  platform(x, z) {   // a watch platform out at sea
    for (const a of [-1, 1]) for (const c of [-1, 1]) prism('plain', ring(x + a * 2.6, z + c * 2.6, .7, 10), SEA - .5, 3, 0xa8a88f, 0xa8a88f); for (const c of [-1, 1]) { box('plain', x, z + c * 2.6, 5.2, .3, 1.2, .3, 0x8d979e, 0x8d979e); box('plain', x + c * 2.6, z, .3, 5.2, 1.2, .3, 0x8d979e, 0x8d979e); }
    box('plain', x, z, 7.4, 7.4, 3, .6, 0x8d979e, 0x9a9f9c); box('mass', x + 1, z + .6, 3.6, 3.6, 3.6, 2.4, 0xd3cfc0, 0x7d8579); clutter(x + 1, z + .6, 3, 3, 6); mast(x - 2, z - 2, .9, 3.6, 5.4, 0xb9c0c2, .4); const h = ball(x + 1, z + .6, 1.1, 6, 0xe4e6e0); light(x - 2, 9, z - 2, .24, .24, 0xff8a30); return Math.max(9.4, h);
  },
};
// ---------- Fuel depots ----------
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const berm = (x, z, col) => { box('plain', x, z, 9, 9, 0, .1, 0x9b9c94, col); for (const s of [-1, 1]) { box('plain', x + s * 4.55, z, .25, 9.3, 0, .5, 0xb7b6ac, 0xc4c2b6); box('plain', x, z + s * 4.55, 9.3, .25, 0, .5, 0xb7b6ac, 0xc4c2b6); } };
function depot(x, z) {
  berm(x, z, 0x8b8c84); for (const [a, c] of CORNERS) { const px = x + a * 3.15, pz = z + c * 3.15, h = between(2.3, 3); prism('plain', ring(px, pz, 1.25, 18), .1, h, 0xe0ded2, 0xcfcdc0); prism('plain', ring(px, pz, 1.28, 18), h * .62, h * .62 + .3, 0xd9962e, 0xd9962e); prism('plain', ring(px, pz, .9, 14), h, h + .16, 0xb9b7ab, 0xc6c4b8, .7); box('plain', px - a * 1.3, pz, .3, .5, .1, h - .3, 0x8d979e, 0x8d979e); }
  for (const s of [-1, 1]) { box('plain', x + s * 3.15, z, .22, 4, .5, .22, 0xb9962e, 0xd9b84a); box('plain', x, z + s * 3.15, 4, .22, .5, .22, 0xb9962e, 0xd9b84a); } box('plain', x, z, 1.7, 1.2, .1, .6, 0xa8aea6, 0x7d8579);
}
function wreck(x, z) { berm(x, z, 0x2f2d2b); for (const [a, c] of CORNERS) { const px = x + a * 3.15, pz = z + c * 3.15; prism('plain', ring(px, pz, 1.3, 9), .1, between(.4, 1), 0x4a413a, 0x1e1c1b, between(.8, 1.05)); box('plain', px + between(-.9, .9), pz + between(-.9, .9), 1.1, .12, .1, between(.4, .9), 0x5b4a3e, 0x3a322c, between(0, 3)); } }
// ---------- Open ground, all low ----------
const LOW = [
  (x, z) => { for (const s of [-1, 1]) { box('mass', x + s * 2.3, z, 3, 7.6, .06, .6, pick(WALL), pick(ROOF)); box('plain', x + s * 2.3, z, 2.4, 7.4, .66, .22, pick(ROOF), pick(ROOF), 0, .55); } },   // barracks
  (x, z) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (kit.rnd() < .85) { const px = x - 3.2 + i * 2.1, pz = z - 2.8 + j * 2.7, col = pick(OLIVE); box('plain', px, pz, .75, 1.5, .12, .34, col, col); box('plain', px, pz - .55, .7, .45, .46, .2, col, 0x4a5055); } },   // vehicle park
  (x, z) => { for (let i = 0; i < 3; i++) jet(x - 2.8 + i * 2.8, z + between(-.3, .3), -1.57); box('plain', x, z + 2.7, 7.4, .1, .06, .01, 0xd9b84a, 0xd9b84a); },   // parked jets
  (x, z) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) if (kit.rnd() < .7) box('plain', x - 3.4 + i * 1.7, z - 3 + j * 2, 1.4, .7, .06, between(.3, .8), pick([0x7f8f98, 0x9a9c86, 0x6f8377, 0xb7b09a, 0x5d7484]), pick([0x8a9aa2, 0xa5a792, 0x7a8d82])); },   // stores
  (x, z) => { box('plain', x, z, 7.4, 6, .06, .62, 0x9aa09c, 0x8a8f88); box('plain', x, z, 6.4, 5.6, .68, .2, 0x8a8f88, 0x7d8579, 0, .6); for (const s of [-1, 1]) box('plain', x + s * 1.9, z + 3.02, 2.8, .06, .1, .5, 0x4a5055, 0x4a5055); },   // hangar
];
function lawn(x, z, trees) { box('plain', x, z, 9.4, 9.4, 0, .06, 0x74805c, 0x7b8862); for (let i = 0; i < 9; i++) trees.push([x + between(-4.2, 4.2), z + between(-4.2, 4.2), between(.25, .42)]); }

// ---------- The sea ----------
let ripple = null; export function ripples() {   // slopes of a few crossing waves; it repeats without a seam
  if (ripple) return ripple; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n), W = []; for (let i = 0; i < 22; i++) { const a = i * 2.4, f = 2 + i * .75; W.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), i * 1.7]); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let u = 0, v = 0; for (const [p, q, o] of W) { const k = Math.cos((p * i + q * j) / n * 6.28319 + o); u += p * k; v += q * k; } d.data.set([128 + u * 1.7, 128 + v * 1.7, 235, 255], (j * n + i) * 4); } g.putImageData(d, 0, 0); ripple = new THREE.CanvasTexture(c); ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping; ripple.anisotropy = 8; return ripple;
}
export function sea(group, y = SEA, look = {}) { const S = 1800, map = ripples(); map.repeat.set(S / 26, S / 26); const m = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2).translate(0, y, 0), new THREE.MeshStandardMaterial({ color: 0x2c6880, roughness: .3, metalness: .1, normalMap: map, normalScale: new THREE.Vector2(.34, .34), ...look })); m.receiveShadow = true; group.add(m); return t => map.offset.set(t * .012, t * .007); }

// quay is the z where land begins. kinds(c, r) names a tile: one of TALL, 'fuel', 'burnt', 'pad', 'runway', 'taxi', or 'low'
function port(at, [c0, c1, r0, r1], quay, kinds, inside, fade, moor) {
  const group = new THREE.Group(), towers = [], depots = new Map(), trees = [], x0 = at(c0, 0).x - 5, x1 = at(c1, 0).x - 5, wide = x1 - x0 + 900, mid = (x0 + x1) / 2; kit.begin();
  box('plain', mid, quay + 450, wide, 900, SEA - .5, -SEA + .5, 0x85877f, CONCRETE); box('plain', mid, quay + .35, wide, .5, 0, .16, 0xd9b84a, 0xd9b84a);
  for (let x = x0; x < x1; x += 2.5) box('plain', x, quay + 1, .3, .3, 0, .35, 0x33383b, 0x4a5055);
  for (let c = c0; c < c1; c++) for (let r = r0; r < r1; r++) {
    const { x, z } = at(c, r), kind = kinds(c, r), fine = inside(c, r), k = c + ',' + r;
    if (TALL[kind]) { if (z > quay) box('plain', x, z, 9.2, 9.2, 0, .06, CONCRETE, pick(SLAB)); if (fine && fade) { let h; const { mats } = kit.aside(group, () => { h = TALL[kind](x, z); }); towers.push({ x, z, h, mats, seen: 1 }); } else TALL[kind](x, z); }
    else if (kind === 'fuel' || kind === 'burnt') { if (!fine) depot(x, z); else { const full = kit.aside(group, () => depot(x, z)).g, burnt = kit.aside(group, () => wreck(x, z)).g; full.visible = kind === 'fuel'; burnt.visible = !full.visible; depots.set(k, { full, burnt }); } }
    else if (kind === 'pad') kit.pad(x, z);
    else if (z < quay) continue;
    else if (kind === 'runway') { box('plain', x, z, 10, 8, 0, .05, 0x565b5e, 0x565b5e); box('plain', x, z, 4, .3, .05, .01, 0xeeece2, 0xeeece2); for (const s of [-1, 1]) { box('plain', x, z + s * 3.6, 10, .14, .05, .01, 0xeeece2, 0xeeece2); light(x, .05, z + s * 4.2, .16, .14, 0xf2c96a); } }
    else if (kind === 'taxi') { box('plain', x, z, 10, 5, 0, .04, 0x7b7f7d, 0x7b7f7d); box('plain', x, z, 10, .13, .04, .01, 0xd9b84a, 0xd9b84a); if (kit.rnd() < .3) jet(x + between(-3, 3), z + 1.2, 0); }
    else if (kit.rnd() < .22) lawn(x, z, trees); else { box('plain', x, z, 9.3, 9.3, 0, .06, 0x9b9c94, pick(SLAB)); pick(LOW)(x, z); }
  }
  moor(); kit.end(group); const drift = [sea(group)], C = new THREE.Color();
  kit.many(group, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 1 }), trees, (o, [x, z, s], i, m) => { o.position.set(x, .06 + s * .8, z); o.scale.set(s, s * 1.2, s); o.rotation.y = i; m.setColorAt(i, C.set(pick([0x5d7348, 0x6b8052, 0x546a44]))); });
  return { group, towers, drift, depots };
}
function breakwater(x0, x1, z) { for (let x = x0; x < x1; x += 1.7) for (const s of [-.8, .8]) box('plain', x + between(-.4, .4), z + s + between(-.3, .3), between(1.3, 2.1), between(1.2, 1.9), SEA - .5, between(.9, 1.6), 0x8a8a82, 0xa3a298, between(0, 1.5), .75); prism('plain', ring(x1, z, 2.4, 14), SEA - .5, .5, 0x9a9a90, 0xb1b0a8); prism('plain', ring(x1, z, 1, 14), .5, 6.5, 0xe4e2d8, 0xe4e2d8, .7); prism('glass', ring(x1, z, .7, 10), 6.5, 7.4, 0x7fa9bd, 0x55606a); light(x1, 7.4, z, .3, .3, 0xf2c96a); }

const KIND = { fuel: 'fuel', burnt: 'burnt', supply: 'pad' };
export const SHORE = 5;   // the first row of land; the sea is above it
export function battlePort(b, at) {
  kit.seed(7); const quay = at(0, SHORE).z - 5, last = b.rows - 1, inside = (c, r) => c >= 0 && r >= 0 && c < b.cols && r < b.rows; let n = 0;
  const kinds = (c, r) => {
    const t = inside(c, r) && b.terrain[c + ',' + r]; if (KIND[t]) return KIND[t]; if (t === 'rock') return r < SHORE ? 'platform' : r === SHORE ? 'crane' : n++ % 2 ? 'radar' : 'control';
    if (r === last) return 'runway'; if (r === last - 1) return 'taxi'; if (inside(c, r) || r < SHORE) return 'low'; return r === SHORE ? (c % 4 === 0 ? 'crane' : 'low') : kit.rnd() < .06 ? pick(['radar', 'control']) : kit.rnd() < .08 ? 'fuel' : 'low';
  };
  const out = port(at, [-11, b.cols + 11, -11, b.rows + 8], quay, kinds, inside, true, () => {
    const X = c => at(c, 0).x; for (const c of [-8, -3, 2, 10, 15, 20]) pier(X(c), quay, quay - 33);
    vessel(X(6), quay - 4.6, 36, 7, 0, 'carrier'); for (const [c, s, z, L, kind] of [[2, -1, 13, 19], [2, 1, 21, 17], [10, -1, 21, 18], [10, 1, 14, 20, 'cargo'], [-3, 1, 14, 20, 'cargo'], [-3, -1, 17, 22], [-8, 1, 16, 20], [15, -1, 16, 21], [15, 1, 17, 19], [20, -1, 16, 24, 'cargo']]) vessel(X(c) + s * 4, quay - z, L, kind ? 4.2 : 3.2, -Math.PI / 2, kind);
    vessel(X(-4), quay - 70, 24, 3.6, .3); vessel(X(17), quay - 78, 26, 3.8, 2.8); breakwater(X(-10), X(1), quay - 62); breakwater(X(12), X(22), quay - 62);
  });
  grid(out.group, b, 0xffffff); return out;
}
// Below and behind the ships in an attack scene: the base in front, then the harbour and the open sea
export function harbour() {
  kit.seed(11); const at = (c, r) => V((c - 13) * T, 0, r * T + 5), quay = -50;
  const { group } = port(at, [0, 27, -15, 4], quay, (c, r) => r < -5 ? (r < -7 && kit.rnd() < .04 ? 'platform' : 'low') : r === -5 ? (c % 3 === 0 ? 'crane' : 'low') : r > -3 ? (r === 0 ? 'runway' : 'low') : kit.rnd() < .16 ? pick(['radar', 'control']) : kit.rnd() < .16 ? 'fuel' : 'low', () => false, false, () => {
    for (let x = -110; x < 120; x += 42) { pier(x, quay, quay - 34); vessel(x - 4, quay - 16, 22, 3.6, -Math.PI / 2, pick(['', 'cargo'])); vessel(x + 4, quay - 17, 22, 3.4, -Math.PI / 2); } vessel(-6, quay - 48, 42, 8, .1, 'carrier'); vessel(-70, quay - 62, 28, 4, .2); vessel(62, quay - 66, 28, 4, 2.9);
  }); group.scale.setScalar(13); group.position.y = -210; return group;
}
