// The naval base and sea port, laid out the way a real one is: cranes and container yards on the quay, sheds behind them along the roads, and the airfield at
// the back, on a bay between two wooded headlands. For the battle map and the attack scenes. Anything on an open tile stays below DECK.
import * as THREE from 'three';
import { kit } from './city.js';
import { grid } from './wilds.js';
import { TALL, jet } from './port.js';
import { water } from './island.js';
import { paper, floor, weather, gable, strut, truss, chart } from './built.js';
import { T, C, reseed, rnd, between, pick, clamp, ss, fbm, noise, slab, grainy, plant, shuffle, layoutOf, flipped } from './nature.js';

const SEA = -1, { box, prism, ring, light, face, drum } = kit;
// Paint stays grey, olive, blue and sand: red ships would vanish against red
const CRATE = [0x5f7684, 0x7f8f98, 0x8f9078, 0x5d7467, 0xa59f8a, 0x47606e, 0x8a7a5e, 0xb4b3a8], ROOFS = [0x7a817c, 0x8b8f88, 0x646d6e, 0x8d8876, 0x6f7a68], WALLS = [0xb9b8ac, 0xa7aca8, 0xc4bfae, 0x929a98], OLIVE = [0x5a6145, 0x666b4e, 0x4d5540], LEAF = [C(0x5f7a3e), C(0x4f6b38), C(0x76854a), C(0x586f42)], NAVY = 0x838d93;
const css = h => '#' + new THREE.Color(h).getHexString();
let paint, trees, tufts;
const tree = (x, z, s, y = 0) => trees.push([x, y - .06, z, s, pick(LEAF), rnd() * 6.3, between(.85, 1.1)]);

// ---------- Ships ----------
// A real hull: narrow at the waterline, flared at the bow, with a dark band where the sea wets it. l runs from stern to bow
function hull(at, L, W, deck, color, floorc, blunt = .62) {
  const n = 14, prof = t => (t < .12 ? .8 + 1.6 * t : 1) * (t > blunt ? Math.sqrt(Math.max(0, 1 - ((t - blunt) / (1 - blunt)) ** 2)) : 1), rows = [[SEA - .1, .8, .93, 0x3a3f42], [SEA + .28, .88, .955, 0x3a3f42], [SEA + .3, .88, .955, color], [deck, 1, 1, color]], rise = t => deck + .22 * ss(.7, 1, t);
  const P = (i, s, [y, k, long]) => { const t = i / n, [x, z] = at((t - .5) * L * long, s * W / 2 * prof(t) * k); return [x, y === deck ? rise(t) : y, z]; };
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const mid = at((i + .5) / n * L - L / 2, 0), side = at((i + .5) / n * L - L / 2, s); for (let r = 0; r < 3; r++) if (r !== 1) face('plain', [P(i, s, rows[r]), P(i + 1, s, rows[r]), P(i + 1, s, rows[r + 1]), P(i, s, rows[r + 1])], [side[0] - mid[0], 0, side[1] - mid[1]], rows[r][3]); }
  for (let i = 0; i < n; i++) { const a = P(i, -1, rows[3]), b = P(i + 1, -1, rows[3]), c = P(i + 1, 1, rows[3]), d = P(i, 1, rows[3]); face('plain', [a, b, c, d], [0, 1, 0], floorc); for (const s of [-1, 1]) strut(P(i, s, rows[3]), P(i + 1, s, rows[3]), .07, color); }
  const a = P(0, -1, rows[0]), b = P(0, 1, rows[0]), c = P(0, 1, rows[3]), d = P(0, -1, rows[3]), o = at(-1, 0), e = at(0, 0); face('plain', [a, b, c, d], [o[0] - e[0], 0, o[1] - e[1]], color);
}
function vessel(x, z, L, W, a, kind) {
  const c = Math.cos(a), s = Math.sin(a), at = (l, w) => [x + l * c - w * s, z + l * s + w * c], on = (l, w, len, wid, y, h, col, roof = col, top) => box('plain', ...at(l, w), len, wid, y, h, col, roof, a, top), lit = (l, w, len, wid, y, h, col, roof) => box('mass', ...at(l, w), len, wid, y, h, col, roof, a);
  if (kind === 'carrier') {   // flight deck, parked jets and an island
    hull(at, L, W * .8, .5, NAVY, 0x5b6165, .7); prism('plain', [[-.5, -.42], [-.5, .4], [-.1, .52], [.2, .5], [.44, .3], [.5, .08], [.5, -.2], [.1, -.5], [-.3, -.5]].map(([l, w]) => at(l * L, w * W)), .5, .72, 0x6d7579, 0x565c60);
    for (let i = 0; i < 12; i++) on(-L * .42 + i * L * .075, -W * .06, L * .045, .1, .72, .012, 0xc9c8bd); for (const w of [-.3, .14]) on(-L * .02, w * W, L * .86, .07, .72, .012, 0xb59b4c); for (let i = 0; i < 7; i++) jet(...at(-L * .4 + i * 1.75, W * .33), a + 2.2, .72); for (let i = 0; i < 3; i++) jet(...at(L * .2 + i * 1.7, W * .3), a + 2.5, .72);
    lit(L * .06, W * .42, 3.6, .9, .72, .8, 0x9aa3a7, 0x777f82); lit(L * .055, W * .42, 2.2, .7, 1.52, .45, 0x9aa3a7, 0x777f82); on(L * .08, W * .42, .5, .5, 1.97, .3, 0x4d5458); on(L * .03, W * .42, .12, .12, 1.97, .9, 0xb4bcc0); return;
  }
  const cargo = kind === 'cargo', body = cargo ? pick([0x3f5563, 0x4a5a4c, 0x5a5850]) : NAVY; hull(at, L, W, .22, body, cargo ? 0x6d6a5f : 0x646b6e, cargo ? .8 : .45);
  if (cargo) { const n = Math.floor(L * .6 / 1.3); for (let i = 0; i < n; i++) { const tall = 1 + Math.floor(rnd() * 3); for (let k = 0; k < 5; k++) for (let y = 0; y < Math.max(1, tall - (rnd() < .3 ? 1 : 0)); y++) on(-L * .2 + i * 1.3, (k - 2) * W * .175, 1.2, W * .165, .24 + y * .27, .26, pick(CRATE)); }
    lit(-L * .37, 0, L * .09, W * .8, .22, .9, 0xcfd0c8, 0x9da19c); lit(-L * .36, 0, L * .06, W * .95, 1.12, .25, 0xd8d8cf, 0xa9aca6); on(-L * .43, 0, L * .035, W * .3, .22, 1.2, 0x4b5b66, 0x2e3336); on(-L * .36, 0, .1, .1, 1.37, .6, 0xb4bcc0); return; }
  lit(-L * .03, 0, L * .26, W * .62, .22, .4, 0x8f999e, 0x6f777b); lit(L * .05, 0, L * .11, W * .5, .62, .42, 0x98a2a7, 0x6f777b); on(L * .06, 0, L * .05, W * .56, 1.04, .1, 0x7a8387); on(L * .03, 0, .13, .13, 1.1, .85, 0xb4bcc0); on(L * .03, 0, .1, .9, 1.6, .06, 0xb4bcc0); on(-L * .09, 0, L * .05, W * .26, .62, .42, 0x596165, 0x2e3336, .8);   // a frigate
  drum(...at(L * .25, 0), W * .13, W * .1, .3, .52, 0x7c868b, 12); on(L * .31, 0, L * .08, .09, .42, .08, 0x596165); on(L * .17, 0, L * .06, W * .32, .24, .12, 0x5b6468); on(-L * .33, 0, L * .2, W * .72, .22, .03, 0x4f575b); on(-L * .33, 0, .8, .09, .25, .012, 0xc9c8bd); on(-L * .33, .28, .09, .5, .25, .012, 0xc9c8bd);
}
function pier(x, z0, z1) {   // a deck on piles, with a rail for the shore crane, stores and bollards
  const len = z0 - z1, mid = (z0 + z1) / 2; box('plain', x, mid, 3.4, len, .05, .3, 0x7e7f78, 0x9a998f); for (let q = .8; q < len; q += 2.2) { for (const s of [-1.35, 1.35]) drum(x + s, z0 - q, .22, .22, SEA - .3, .06, 0x55554d, 8); for (const s of [-1, 1]) { box('plain', x + s * 1.78, z0 - q, .16, .5, SEA + .2, 1, 0x24282a, 0x24282a); if (q % 4.4 < 2) box('plain', x + s * 1.5, z0 - q - 1, .14, .14, .35, .14, 0x3a3f42, 0x3a3f42); } }
  for (const s of [-.9, .9]) box('plain', x + s, mid, .05, len - 1, .35, .02, 0x56585a, 0x56585a); for (let q = 3; q < len - 2; q += between(1.6, 4)) { const w = between(-.5, .5), n = Math.ceil(rnd() * 3); for (let i = 0; i < n; i++) box('plain', x + w, z0 - q - i * .55, between(.5, 1.1), .46, .35, between(.15, .36), pick([...CRATE, ...OLIVE]), undefined, between(-.06, .06)); }
  light(x, .35, z1 + .4, .2, .5, 0x35e89a);
}

// ---------- Tall things: they block the way ----------
function crane(x, z) {   // a quay crane: braced legs, a machine house, and a lattice boom held up by stays over the water
  const col = 0xb0935a, dark = 0x596165; for (const a of [-1, 1]) { for (const c of [-1, 1]) { strut([x + a * 2.1, .5, z + c * 2.4], [x + a * 1.7, 8, z + c * 2.2], .42, col); box('plain', x + a * 2.1, z + c * 2.4, .7, 1.7, .05, .45, dark, 0x4a5155); } strut([x + a * 1.95, 3.4, z - 2.3], [x + a * 1.95, 3.4, z + 2.3], .3, col); strut([x + a * 1.95, 3.4, z - 2.3], [x + a * 1.75, 7.8, z + 2.1], .2, col); strut([x + a * 1.7, 8, z - 2.2], [x + a * 1.7, 8, z + 2.2], .34, col); }
  for (const c of [-2.3, 2.3]) { strut([x - 1.7, 8, z + c], [x + 1.7, 8, z + c], .34, col); strut([x - 1.95, 3.4, z + c], [x + 1.95, 3.4, z + c], .26, col); } for (const a of [-.55, .55]) truss([x + a, 8.2, z + 5], [x + a, 8.2, z - 8.2], .75, .15, .9, col); for (let q = -8; q <= 5; q += 1.45) strut([x - .55, 8.2, z + q], [x + .55, 8.2, z + q], .1, col);
  box('mass', x, z + 3, 1.9, 2.4, 8.9, 1.1, 0xb9b8ac, 0x7a817c); for (const a of [-.5, .5]) { strut([x + a, 8.9, z - 2], [x, 12.4, z - 1.2], .2, col); strut([x + a, 8.9, z + .4], [x, 12.4, z - 1.2], .2, col); strut([x, 12.3, z - 1.2], [x + a, 9, z - 7.6], .07, dark); strut([x, 12.3, z - 1.2], [x + a, 9, z + 4.4], .07, dark); }
  box('plain', x, z - 5.2, 1, .9, 7.7, .5, dark, dark); for (const a of [-.35, .35]) strut([x + a, 7.7, z - 5.2], [x + a, 4.2, z - 5.2], .04, 0x2a2e30); box('plain', x, z - 5.2, 1.2, .5, 4, .22, 0xb59b4c); light(x, 12.4, z - 1.2, .2, .2, 0xff8a30); return 12.5;
}
const HIGH = { ...TALL, crane };

// ---------- Fuel depots ----------
// Four tanks in a walled basin. They keep their orange bands, as a missed shot blows them up
const SPOTS = [[-1, -1], [1, -1], [-1, 1], [1, 1]], bund = (x, z, col) => { box('plain', x, z, 9, 9, 0, .08, 0x8d8e86, col); for (const s of [-1, 1]) { box('plain', x + s * 4.5, z, .22, 9.22, 0, .5, 0xa3a298, 0xb4b2a6); box('plain', x, z + s * 4.5, 9.22, .22, 0, .5, 0xa3a298, 0xb4b2a6); } };
function depot(x, z) {
  bund(x, z, 0x77786f); for (const [a, c] of SPOTS) { const px = x + a * 2.95, pz = z + c * 2.95, h = between(2.3, 3), r = 1.3; drum(px, pz, r + .12, r + .12, .08, .2, 0x8a8a82); drum(px, pz, r, r, .2, h, 0xd3d0c2); drum(px, pz, r + .02, r + .02, h * .6, h * .6 + .3, 0xd08a2a); drum(px, pz, r + .05, r + .05, h - .1, h, 0xa9a89c); drum(px, pz, r, .12, h, h + .22, 0xc6c4b7); drum(px, pz, .12, .1, h + .2, h + .34, 0x8a9094, 8);
    for (let i = 0; i < 9; i++) { const t = i / 9 * 2.6 + a + c, y = .3 + (h - .4) * i / 9; box('plain', px + Math.cos(t) * (r + .13), pz + Math.sin(t) * (r + .13), .24, .3, y, .06, 0x6b7276, 0x8a9094, t); } strut([px - a * r, .35, pz], [x, .35, pz], .16, 0xb59b4c); }
  for (const s of [-1, 1]) strut([x + s * .3, .35, z - 3], [x + s * .3, .35, z + 3], .16, 0xb59b4c); box('mass', x, z, 1.3, 1.6, .08, .6, 0x9da39c, 0x6f7a72); box('plain', x + 1.3, z - .3, .5, .5, .08, .4, 0x596165);
}
function wreck(x, z) { bund(x, z, 0x24211f); for (const [a, c] of SPOTS) { const px = x + a * 2.95, pz = z + c * 2.95; drum(px, pz, 1.3, between(1.1, 1.36), .08, between(.35, .9), 0x3a322c, 11); drum(px, pz, 1.2, .3, .3, .16, 0x191716, 11); for (let i = 0; i < 4; i++) strut([px + between(-1, 1), .1, pz + between(-1, 1)], [px + between(-1.5, 1.5), between(.2, .9), pz + between(-1.5, 1.5)], .1, pick([0x4a3d33, 0x2b2624])); } }

// ---------- What stands on the land. Each fills a stretch between two roads: middle x, z, width, depth ----------
function containers(x, z, w, d) {
  paint.rect(x, z, w, d, '#7f8079'); const nx = Math.floor(w / 1.32), nz = 3; for (let j = 0; j < nz; j++) { const cz = z - d / 2 + d * (j + .5) / nz, rows = 3; let tall = 2; paint.rect(x, cz + d / nz / 2, w, .5, '#6c6e6a'); for (let i = 0; i < nx; i++) { if (rnd() < .3) tall = Math.floor(rnd() * 4); const cx = x + (i - (nx - 1) / 2) * 1.32; if ((i + j * 3) % 8 === 7) continue; for (let k = 0; k < rows; k++) { const n = clamp(tall - (rnd() < .35 ? 1 : 0), 0, 3); let col = pick(CRATE); for (let y = 0; y < n; y++) { if (rnd() < .5) col = pick(CRATE); box('plain', cx, cz + (k - 1) * .56, 1.24, .5, .02 + y * .275, .265, col, col); } } } }
}
function sheds(x, z, w, d) {   // long sheds side by side, doors to the road
  paint.rect(x, z, w, d, '#8b8c85'); let left = x - w / 2; while (x + w / 2 - left > 4) { const room = x + w / 2 - left, s = room < 13 ? room : between(8, Math.min(15, room - 4)), cx = left + s / 2, rows = d > 7 ? 2 : 1, col = pick(WALLS), roof = pick(ROOFS); left += s; for (let j = 0; j < rows; j++) { const D = rows > 1 ? (d - 1.4) / 2 : d - 1.4, cz = z + (rows > 1 ? (j - .5) * D : 0) - .4, W = s - .9; box('plain', cx, cz, W, D, 0, .5, col, col); gable(cx, cz, W, D, .5, .4, roof, col);
      for (let q = -W / 2 + 1.2; q < W / 2 - .8; q += 1.9) for (const e of [-1, 1]) if (rnd() < .8) { const y = .5 + .4 * .5 + .014, t = D * .25, k = .4 / (D / 2) * .22; face('plain', [[cx + q, y - k, cz + e * (t + .22)], [cx + q + .5, y - k, cz + e * (t + .22)], [cx + q + .5, y + k, cz + e * (t - .22)], [cx + q, y + k, cz + e * (t - .22)]], [0, 1, 0], 0xc3cdca); }
      if (j === rows - 1) for (let q = -W / 2 + 1; q < W / 2 - .6; q += 1.7) { box('plain', cx + q, cz + D / 2, .9, .05, 0, .36, 0x4a5256, 0x4a5256); paint.stain(cx + q, cz + D / 2 + .5, .7, '40,38,34', .4); if (rnd() < .4) truck(cx + q, cz + D / 2 + .75, Math.PI / 2); } } }
}
function truck(x, z, a, col = pick([...CRATE, ...OLIVE])) { const c = Math.cos(a), s = Math.sin(a), on = (l, len, wid, y, h, k) => box('plain', x + l * c, z + l * s, len, wid, y, h, k, k, a); on(-.12, 1, .4, .1, .28, col); on(.52, .24, .38, .08, .24, pick([0xc4c3b8, 0x5a6145, 0x596165])); on(.1, 1.2, .3, .04, .06, 0x2a2d2f); }
function vehicles(x, z, w, d) { paint.rect(x, z, w, d, '#6f716d'); for (const q of [-.3, .3]) for (let i = 0; i < (w - 1) / .85; i++) { const px = x - w / 2 + .9 + i * .85; paint.rect(px - .42, z + q * d, .05, 1.7, '#b9b8ae'); if (rnd() < .72) truck(px, z + q * d, Math.PI / 2 * (rnd() < .5 ? 1 : 3), pick(OLIVE)); else if (rnd() < .5) paint.stain(px, z + q * d, .4, '30,28,26', .5); } if (w > 12) box('plain', x, z, 1.6, 1, 0, .5, 0xa7aca8, 0x646d6e); }
function green(x, z, w, d) {   // a corner left to grass, with a path people have worn
  paint.rect(x, z, w + .5, d + .3, '#6d7a47'); paint.path([[x - w / 2, z + between(-2, 2)], [x - w / 5, z + between(-1.5, 1.5)], [x + w / 5, z + between(-1.5, 1.5)], [x + w / 2, z + between(-2, 2)]], '#a0957a', .45); const n = Math.ceil(w * d / 22); for (let i = 0; i < n; i++) { const cx = x + between(-.42, .42) * w, cz = z + between(-.38, .38) * d, m = 2 + Math.floor(rnd() * 5); for (let k = 0; k < m; k++) tree(clamp(cx + between(-1.3, 1.3), x - w / 2 + .3, x + w / 2 - .3), clamp(cz + between(-1.1, 1.1), z - d / 2 + .3, z + d / 2 - .3), between(.55, .95)); }
}
function quarters(x, z, w, d) {   // offices and barracks among trees
  paint.rect(x, z, w + .4, d + .3, '#727d4e'); const n = Math.max(1, Math.round(w / 6.5)); for (let i = 0; i < n; i++) { const cx = x + (i - (n - 1) / 2) * w / n, s = w / n - 1.8, col = pick(WALLS), roof = pick(ROOFS), side = rnd() < .5 ? -1 : 1; paint.rect(cx, z, s + 1, d - .6, '#928f82'); for (const [a, b, W, D] of [[0, -d * .26, s, 1.9], [0, d * .26, s, 1.9], [side * (s / 2 - .9), 0, 1.8, d * .5]]) { box('mass', cx + a, z + b, W, D, 0, .55, col, roof); gable(cx + a, z + b, W, D, .55, .33, roof, col); } paint.blob(cx - side * .7, z, s * .55, d * .3, '#6d7a47', .15); for (let k = 0; k < 4; k++) tree(cx - side * between(0, s * .4), z + between(-.7, .7), between(.5, .85)); tree(cx + s / 2 + .7, z + between(-3, 3), between(.6, .9)); }
}
function hangars(x, z, w, d) {   // round roofs, open towards the airfield
  paint.rect(x, z, w, d, '#94958d'); const n = Math.max(1, Math.floor(w / 6.4)); for (let i = 0; i < n; i++) { const cx = x + (i - (n - 1) / 2) * w / n, R = Math.min(2.8, w / n / 2 - .25), z0 = z - d / 2 + .5, z1 = z + d / 2 - 2.6, col = pick(ROOFS), k = 9, P = (j, q) => [cx - Math.cos(j / k * Math.PI) * R, Math.sin(j / k * Math.PI) ** .8 * .92, q]; for (let j = 0; j < k; j++) { const m = (j + .5) / k * Math.PI; face('plain', [P(j, z0), P(j, z1), P(j + 1, z1), P(j + 1, z0)], [-Math.cos(m), Math.sin(m), 0], col); for (const [q, s] of [[z0, -1], [z1, 1]]) face('plain', [P(j, q), P(j + 1, q), [cx, 0, q]], [0, 0, s], s > 0 ? 0x3f474b : col); } paint.stain(cx, z1 + 1, 1.8, '45,43,40', .35); if (rnd() < .6) jet(cx, z1 + 1.4, Math.PI / 2, .04); }
}
const USE = [[containers, containers, containers, sheds], [sheds, sheds, vehicles, quarters], [quarters, green, sheds, vehicles, green], [hangars, hangars, green, quarters]];

// ---------- Headlands ----------
// lands: [x, z, long, wide, height]. How far inland a point is; below 0 it is sea
const inland = lands => (x, z) => { let best = -40; for (const [a, b, L, W] of lands) { const u = Math.hypot((x - a) / L, (z - b) / W), R = Math.min(L, W); best = Math.max(best, (1 - u) * R + (fbm(x * .09 + a, z * .09 + b) - .5) * R * .9 + (noise(x * .5, z * .5) - .5) * 1.2); } return best; };
function headlands(group, lands, step) {
  const near = inland(lands); for (const [a, b, L, W, H] of lands) { const high = (x, z) => { const n = near(x, z), hill = ss(0, Math.min(L, W) * .8, n); return SEA - .6 + (n < -2 ? -1 : ss(-2, 1.4, n) * (1.4 + 1.1 * noise(x * .7, z * .7)) + hill * H * (.65 + .7 * fbm(x * .07 + 9, z * .07))); }, c2 = new THREE.Color();
    const m = new THREE.Mesh(slab(a, b, Math.max(L, W) * 1.35, step, high, (x, z) => near(x, z) > -2, (c, x, y, z, N) => { const n = near(x, z), k = fbm(x * .5, z * .5); c.set(0x68783f).lerp(c2.set(0x8a8a52), ss(.4, .65, k)); c.lerp(c2.set(0x8a8375).lerp(c2.clone().set(0x6a655b), k), Math.max(ss(3, 1.4, n + k), ss(.86, .7, N[1]))); c.lerp(c2.set(0x3a3b36), ss(.4, -.4, n)); }), grainy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), .28, .8)); m.castShadow = m.receiveShadow = true; group.add(m);
    for (let i = 0; i < L * W * 1.1; i++) { const x = a + between(-1.2, 1.2) * L, z = b + between(-1.2, 1.2) * W, n = near(x, z); if (n > 2.2 && fbm(x * .12 + 30, z * .12) + n * .02 > .47) tree(x, z, between(1.2, 2.1), high(x, z)); } }
  return near;
}
function breakwater(x0, x1, z) { const list = []; for (let x = x0; x < x1; x += .8) for (let k = 0; k < 4; k++) { const w = between(-2, 2); list.push([x + between(-.5, .5), SEA - .5 + 1.35 * (1 - Math.abs(w) / 2.1), z + w, between(1, 1.9), pick([C(0x77766d), C(0x8a877c), C(0x65655f)]), rnd() * 6.3]); } drum(x1, z, 2.2, 2, SEA - .5, .5, 0x8f8e84); face('plain', [[x1 - 2, .5, z - 2], [x1 + 2, .5, z - 2], [x1 + 2, .5, z + 2], [x1 - 2, .5, z + 2]].map(([a, y, b]) => [x1 + (a - x1) * .7, y, z + (b - z) * .7]), [0, 1, 0], 0x9f9d92); drum(x1, z, .85, .58, .5, 6, 0xd3d1c6); drum(x1, z, .87, .8, 2.4, 3.4, 0x54707c); drum(x1, z, .8, .8, 6, 6.15, 0x54606a); drum(x1, z, .45, .45, 6.15, 6.9, 0x9fc0c8); drum(x1, z, .6, .05, 6.9, 7.4, 0x54606a); light(x1, 6.3, z, .34, .4, 0xf2c96a); return list; }

// ---------- Putting it together ----------
// quay: the z where land begins. special(c, i): what a tile holds, i rows from the quay; c counts from the middle. keep(c, i): it can fade or burn
function port(quay, [c0, c1, last], special, keep, { lands, ships, piers, walls, key, step, seed = 7 }) {
  const group = new THREE.Group(), towers = [], depots = new Map(), clock = { value: 0 }, x0 = c0 * T - 5, x1 = c1 * T + 5, z1 = quay + (last + 1) * T, row = i => quay + i * T, roads = new Set([-10, -7, -4, -1, 3, 7, 10]); kit.seed(seed); reseed(seed); trees = []; tufts = []; kit.begin(); paint = paper([x0, x1, quay, z1], '#85867f');
  // concrete laid in slabs, each poured on another day
  for (let x = x0; x < x1; x += 2.5) for (let z = quay; z < row(4); z += 2.5) { const v = Math.round(between(-9, 9)); paint.g.fillStyle = `rgb(${134 + v},${134 + v},${127 + v})`; paint.g.fillRect(x + .03, z + .03, 2.44, 2.44); }
  const asphalt = '#54575a', road = (a, b, w) => { paint.path([a, b], '#8f9089', w + .5); paint.path([a, b], asphalt, w); paint.path([a, b], '#b7b5a8', .07, [.7, .7]); const n = Math.hypot(b[0] - a[0], b[1] - a[1]) / 7; for (let i = 0; i < n; i++) { const k = (i + .5) / n; paint.lamp(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 3.4); } };
  // the airfield: grass, a taxiway with links, and a runway blackened where wheels touch down
  const tx = row(4) + 5, rz = row(5) + 5; paint.rect((x0 + x1) / 2, (row(4) + z1) / 2, x1 - x0, z1 - row(4), '#717d4c'); for (let i = 0; i < 40; i++) paint.blob(between(x0, x1), between(row(4), z1), between(4, 14), between(1.5, 4), pick(['#7f8453', '#65733f', '#8b875d']), .5);
  const strip = (z, w, col) => { paint.rect((x0 + x1) / 2, z, x1 - x0, w + .7, '#87887f'); paint.rect((x0 + x1) / 2, z, x1 - x0, w, col); }; for (const x of [-65, -25, 25, 65]) { paint.path([[x, row(4)], [x, tx], [x + 5, rz]], '#696c6b', 3); paint.path([[x, row(4)], [x, tx], [x + 5, rz]], '#b09a52', .1); } strip(tx, 4.2, '#696c6b'); strip(rz, 7.4, '#505356'); paint.path([[x0, tx], [x1, tx]], '#b09a52', .12);
  for (const s of [-1, 1]) paint.path([[x0, rz + s * 3.4], [x1, rz + s * 3.4]], '#c9c7bb', .14); paint.path([[x0, rz], [x1, rz]], '#c9c7bb', .28, [4, 3]); for (let i = 0; i < 90; i++) paint.rect(between(-1, 1) * between(10, 60), rz + pick([-1, 1]) * between(.5, 1.8), between(3, 14), between(.06, .16), 'rgba(28,28,30,.35)'); for (let i = 0; i < 26; i++) paint.path([[between(x0, x1), rz - 3.6], [between(x0, x1), rz + 3.6]].map(([x, z], j, a) => [j ? a[0][0] + between(-1, 1) : x, z]), 'rgba(40,40,42,.5)', .07);
  for (let x = x0 + 3; x < x1; x += 5) { for (const s of [-1, 1]) light(x, .02, rz + s * 4, .13, .12, 0xf2c96a); paint.lamp(x, rz, 3.4, '120,150,190', .16); }
  // roads, then a use for every stretch between them
  road([x0, row(1)], [x1, row(1)], 1.5); road([x0, row(4) - .2], [x1, row(4) - .2], 1.2); for (const c of roads) if (c > c0 && c < c1) road([c * T + 5, row(0) + 3], [c * T + 5, row(4)], 1.3);
  for (let i = 0; i < 4; i++) { let from = null, before = null; for (let c = c0; c <= c1 + 1; c++) { const free = c <= c1 && !special(c, i); if (free && from === null) from = c; if (from !== null && (!free || roads.has(c))) { const to = free ? c : c - 1, a = from * T - 5 + (roads.has(from - 1) ? 1.2 : .3), b = to * T + 5 - (roads.has(to) ? 1.2 : .3), top = row(i) + (i === 0 ? 2.6 : i === 1 ? 1.3 : .35), low = row(i + 1) - (i === 0 ? 1.3 : i === 3 ? 1.2 : .35); let use = pick(USE[i]); if (use === before) use = pick(USE[i]); before = use; if (to >= from) use((a + b) / 2, (top + low) / 2, b - a, low - top); from = null; } } }
  // the quay: rails for the cranes, bollards, a worn edge
  for (const z of [quay + 2.6, quay + 7.4]) { paint.path([[x0, z], [x1, z]], '#6b6c67', .5); paint.path([[x0, z], [x1, z]], '#3e4144', .1); } paint.path([[x0, quay + .3], [x1, quay + .3]], '#a89458', .22); for (let i = 0; i < 70; i++) paint.stain(between(x0, x1), quay + between(0, 40), between(.5, 2.2), '48,44,38', between(.1, .35), between(1, 3), rnd() * 3); for (let i = 0; i < 30; i++) { const x = between(x0, x1), z = quay + between(1, 9); paint.path([[x, z], [x + between(3, 9), z + between(-1, 1)]], 'rgba(45,45,45,.16)', .28); }
  const W = x1 - x0; box('plain', (x0 + x1) / 2, quay + .2, W, .4, SEA - .4, 1.5, 0x77776e, 0x97968b); for (let x = x0 + 1; x < x1; x += 1.9) { box('plain', x, quay - .08, .26, .2, SEA, .95, 0x24282a, 0x24282a); if (Math.round(x) % 3 === 0) drum(x, quay + .75, .16, .2, 0, .24, 0x3a3f42, 8); }
  for (let c = c0; c <= c1; c++) for (let i = -10; i < 6; i++) { const kind = special(c, i), x = c * T, z = row(i) + 5; if (!kind || kind === 'low') continue; const k = keep(c, i);
    if (HIGH[kind]) { if (i >= 0) { paint.rect(x, z, 9, 9, i > 3 ? '#8b8c84' : '#7b7c76'); paint.stain(x, z, 5, '40,38,34', .3); } if (k) { let h; const { mats } = kit.aside(group, () => { h = HIGH[kind](x, z); }); towers.push({ x, z, h, mats, seen: 1 }); } else HIGH[kind](x, z); }
    else if (kind === 'fuel' || kind === 'burnt') { paint.rect(x, z, 9.6, 9.6, '#7b7c76'); if (!k) depot(x, z); else { const full = kit.aside(group, () => depot(x, z)).g, burnt = kit.aside(group, () => wreck(x, z)).g; full.visible = kind === 'fuel'; burnt.visible = !full.visible; depots.set(k, { full, burnt }); } }
    else if (kind === 'pad') { paint.rect(x, z, 9.4, 9.4, '#7d7e78'); paint.stain(x, z, 5.4, '35,34,32', .4); paint.lamp(x, z, 6, '90,230,170', .3); kit.pad(x, z); } }
  for (const x of piers) pier(x, quay, quay - 33); for (const v of ships) vessel(...v); const rocks = []; for (const w of walls) rocks.push(...breakwater(...w));
  for (let i = 0; i < 260; i++) { const x = between(x0, x1), z = between(rz + 6, z1 - .5); if (z > rz + 5 && fbm(x * .06, z * .1) > .47) tree(x, z, between(.7, 1.25)); }
  kit.end(group); const land = headlands(group, lands, step), feet = []; for (let c = c0; c <= c1; c++) for (let i = -10; i < 0; i++) if (special(c, i) === 'platform') for (const a of [-2.6, 2.6]) for (const b of [-2.6, 2.6]) feet.push([c * T + a, row(i) + 5 + b]);
  const near = (x, z) => { let n = Math.max(z - quay, land(x, z)); for (const [a, b, q] of walls) n = Math.max(n, 2.2 - Math.hypot(Math.max(a - x, 0, x - b), z - q)); for (const [a, b] of feet) n = Math.max(n, 1 - Math.hypot(x - a, z - b)); return n; }, sea = chart(near, [x0 - 40, x1 + 40, quay - 110, quay + 10], 1);
  group.add(water(sea.shore, sea.rect, clock, { level: SEA, edge: [.075, .19, .19], mid: [.028, .125, .16], deep: [.014, .075, .115], surf: 0, solid: 1 }), floor(paint)); weather(group); plant(group, { tree: trees, rock: rocks });
  // the country beyond, seen only from the edge
  for (const [x, z, w, d] of [[(x0 + x1) / 2, z1 + 300, 1600, 600], [x0 - 300, quay + 300, 600, 600], [x1 + 300, quay + 300, 600, 600]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, -.05, z), grainy(new THREE.MeshStandardMaterial({ color: 0x6b7747, roughness: 1 }), .05, .7)); m.receiveShadow = true; group.add(m); }
  paint = trees = null; const drift = [t => { clock.value = t; }]; drift[0](0); return { group, towers, drift, depots };
}

const KIND = { fuel: 'fuel', burnt: 'burnt', supply: 'pad' }, SHORE = 5, BERTHS = [[2, 10, 6], [3, 7, 10.5], [5, 11, 8], [1, 5, 8.5]];   // the first row of land; the sea is above it
export function battleHarbour(renderer, b, at) {
  const quay = at(0, SHORE).z - 5, mid = Math.round(-at(0, 0).x / T), inside = (c, r) => c >= 0 && r >= 0 && c < b.cols && r < b.rows; let n = 0; const names = new Map();
  for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) { const t = b.terrain[c + ',' + r], k = KIND[t] ?? (t === 'rock' ? r < SHORE ? 'platform' : r === SHORE ? 'crane' : n++ % 2 ? 'radar' : 'control' : null); if (k) names.set(c + ',' + r, k); }
  const special = (c, i) => { c += mid; const r = i + SHORE; if (inside(c, r)) return names.get(c + ',' + r); if (i === 0) return (c + 40) % 4 === 0 ? 'crane' : null; return { '-3,7': 'fuel', '-4,7': 'fuel', '15,8': 'fuel', '16,8': 'fuel', '15,6': 'radar' }[c + ',' + r]; };
  // two piers in front of the battlefield and the carrier at the quay, at tiles of this layout; platforms in the sea must keep off them
  const [near, far, big] = BERTHS[layoutOf(b)] ?? BERTHS[0], way = flipped(b) ? -1 : 1, X = c => (c - mid) * T, P = c => (c - mid) * T * way, q = z => quay - z, V = -Math.PI / 2, out = port(quay, [-12, 12, 8], special, (c, i) => inside(c + mid, i + SHORE) && `${c + mid},${i + SHORE}`, { step: 1, seed: shuffle(b, 7), piers: [X(-3), P(near), P(far), X(15)], lands: [[-104, q(62), 30, 34, 9], [108, q(70), 34, 30, 11]], walls: [[-78, X(2), q(60)], [X(12), 84, q(62)]],
    ships: [[P(big), q(4.6), 36, 7, 0, 'carrier'], [P(near) - 3.6, q(13), 19, 3, V], [P(near) + 3.6, q(21), 17, 3, V], [P(far) - 3.6, q(21), 18, 3, V], [P(far) + 4, q(14), 20, 4, V, 'cargo'], [X(-3) + 4, q(14), 20, 4, V, 'cargo'], [X(-3) - 3.7, q(17), 22, 3.2, V], [X(15) - 3.7, q(16), 21, 3.2, V], [X(15) + 4, q(17), 19, 4, V, 'cargo'], [X(6), q(74), 24, 4, .25, 'cargo']] });
  grid(out.group, b, 0xffffff, .3); return out;
}
// Below and behind the ships in an attack scene: the base in front, then the harbour, the headlands and the open sea
export function harbourVista() {
  const quay = -50, special = (c, i) => { if (i < 0) return i === -3 && (c === -9 || c === 5) ? 'platform' : null; if (i === 0) return (c + 30) % 4 === 0 ? 'crane' : null; return { '-6,1': 'fuel', '-5,1': 'fuel', '4,2': 'fuel', '5,2': 'fuel', '-9,2': 'radar', '8,3': 'control', '1,1': 'radar' }[c + ',' + i]; }, V = -Math.PI / 2;
  const { group, drift } = port(quay, [-13, 13, 8], special, () => false, { step: 1.4, piers: [-88, -48, 32, 74], lands: [[-104, -128, 48, 28, 13], [92, -134, 56, 26, 16]], walls: [[-60, -20, -112], [14, 50, -114]],
    ships: [[-6, -56, 40, 8, .04, 'carrier'], [-92, -66, 22, 4, V, 'cargo'], [-84, -67, 22, 3.4, V], [-52, -66, 22, 3.4, V], [-44, -67, 22, 4, V, 'cargo'], [28, -66, 22, 4, V, 'cargo'], [36, -67, 22, 3.4, V], [70, -66, 22, 3.4, V], [-20, -88, 26, 4.4, .3, 'cargo'], [56, -92, 26, 3.8, 2.9]] });
  group.scale.setScalar(13); group.position.y = -210; group.userData.moving = drift; return group;
}
