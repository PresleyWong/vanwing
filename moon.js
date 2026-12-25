// The moon: cratered ground, crags and a lunar base, for the battle map and for the attack scenes. All made in code.
import * as THREE from 'three';
import { earth, builder, panels } from './orbit.js';

const T = 10, V = (x, y, z) => new THREE.Vector3(x, y, z), mix = (a, b, k) => a + (b - a) * k, clamp = x => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a);
const hash = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
const fbm = (x, z, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(x, z); x = x * 2.03 + 17; z = z * 2.03 + 5; a *= .5; } return s; };
// The height of a crater at distance d from its middle: a bowl, a raised rim and a gentle slope outside
const bowl = (d, r, deep, rim) => { const k = d / r; return k < 1 ? mix(-deep, rim, k * k * k) : rim * Math.max(0, 1 - (k - 1) / .7) ** 2; };

// All the craters of a list at one place. They are sorted into squares first, so only the near ones are looked at
function field(list, size) {
  const squares = new Map(); for (const h of list) { const [a, c, r] = h, q = r * 1.7; for (let i = Math.floor((a - q) / size); i <= Math.floor((a + q) / size); i++) for (let j = Math.floor((c - q) / size); j <= Math.floor((c + q) / size); j++) { const k = i * 4096 + j; squares.has(k) ? squares.get(k).push(h) : squares.set(k, [h]); } }
  return (x, z) => { let y = 0; for (const [a, c, r, deep, rim] of squares.get(Math.floor(x / size) * 4096 + Math.floor(z / size)) ?? []) { const dx = x - a, dz = z - c, d = dx * dx + dz * dz; if (d < r * r * 2.89) y += bowl(Math.sqrt(d), r, deep, rim); } return y; };
}

// Ground made of a grid that is finest in the middle. height(x, z) gives its shape and tall(x, z) the top of what stands on it.
// The long shadows are worked out here once and painted in
const LOW = V(-.74, .4, .5).normalize();   // where the light for the shadows comes from
// scale: 1 on the battle map, more for ground seen from far away. Heights along the way of the light come from a rough grid,
// filled in as it is needed, which makes this many times faster
function ground(w, d, n, m, fine, height, tall, base, far, scale = 1) {
  const cell = .7 * scale, cols = Math.ceil(2 * w / cell) + 2, rows = Math.ceil(2 * d / cell) + 2, known = new Float32Array(cols * rows).fill(NaN), top = (x, z) => { const i = Math.round((x + w) / cell), j = Math.round((z + d) / cell); if (i < 0 || j < 0 || i >= cols || j >= rows) return -999; const k = j * cols + i; if (known[k] !== known[k]) known[k] = Math.max(height(i * cell - w, j * cell - d), tall(i * cell - w, j * cell - d)); return known[k]; };
  const at = k => k * (fine + (1 - fine) * k * k), g = new THREE.PlaneGeometry(1, 1, n, m).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = at(p.getX(i) * 2) * w, z = at(p.getZ(i) * 2) * d; p.setXYZ(i, x, height(x, z), z); }
  g.computeVertexNormals(); const N = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let lit = 1; for (let s = 1; s < 15; s++) { const q = (s * s * .13 + .7) * scale, over = (top(x + LOW.x * q, z + LOW.z * q) - y - LOW.y * q) / scale; if (over > 0) { lit = Math.min(lit, 1 - clamp(over * 2.5)); if (!lit) break; } }
    const slope = clamp(N.getX(i) * LOW.x + N.getY(i) * LOW.y + N.getZ(i) * LOW.z), tone = base * (.6 + .75 * fbm(x * .035 / scale + 40, z * .035 / scale)) * (.86 + .28 * noise(x * 1.1 / scale, z * 1.1 / scale)) * (.12 + 1.75 * slope) * mix(.3, 1, lit) * far(x, z); col.setRGB(tone * .9, tone, tone * 1.17); c.set([col.r, col.g, col.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

// A rough crag that blocks the way
function crag(tint = 0x55524e) {
  const b = builder(); for (let i = 0; i < 6; i++) { const s = i ? between(1, 2.2) : 3.5, g = new THREE.IcosahedronGeometry(1, i ? 1 : 2), p = g.attributes.position, o = rnd() * 9; for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j), f = .72 + .55 * fbm(x * 1.7 + o, z * 1.7 + y * 1.9 + 20, 3); p.setXYZ(j, x * f, y * f * (i ? 1 : 1.35), z * f); } g.scale(s, s, s); g.computeVertexNormals(); g.toNonIndexed = () => g; const a = rnd() * 6.3; b.add(g, tint, i ? Math.cos(a) * 3 : 0, i ? .3 : .9, i ? Math.sin(a) * 3 : 0); }
  const m = b.mesh(); m.material.roughness = 1; m.material.metalness = 0; m.material.flatShading = true; m.material.envMapIntensity = .3; return m;
}

// ---------- The base ----------
const WHITE = 0xc9cdd0, GREY = 0x767e86, DARK = 0x343a41, GOLD = 0xa87c34, BLUE = 0x2c5f8f, GREEN = 0x4f8a52;
const dome = (b, r, color, x, y, z, squash = 1) => b.add(new THREE.SphereGeometry(r, 32, 12, 0, 6.2832, 0, Math.PI / 2).scale(1, squash, 1), color, x, y, z);
function ribs(b, r, x, y, z, n, squash = 1) { for (let i = 0; i < n; i++) b.add(new THREE.TorusGeometry(r * 1.005, .09, 5, 28, Math.PI).scale(1, squash, 1), WHITE, x, y, z, 0, i * Math.PI / n); b.add(new THREE.TorusGeometry(r, .2, 6, 40).rotateX(Math.PI / 2), GREY, x, y + .1, z); }
const PARTS = [   // one building for each of the four tiles; lights is a list of [x, y, z, size]
  (b, lights) => { b.tube(4.3, 4.6, .8, GREY, 0, .2, 0); dome(b, 3.8, BLUE, 0, .6, 0, .85); ribs(b, 3.8, 0, .6, 0, 5, .85); b.tube(.7, .9, .7, WHITE, 0, 4, 0); for (let i = 0; i < 20; i++) lights.push([Math.cos(i * .314) * 4.48, .35, Math.sin(i * .314) * 4.48, .3]); },
  (b, lights) => { b.tube(3.6, 3.9, .8, GREY, 0, .2, .3); dome(b, 3.1, GREEN, 0, .6, .3, .8); ribs(b, 3.1, 0, .6, .3, 4, .8); b.box(2.2, 1.6, 1.8, WHITE, 3, .8, -3); b.box(1.6, 1.2, 1.6, WHITE, -3.2, .6, -3.1); for (let i = 0; i < 14; i++) lights.push([Math.cos(i * .449) * 3.8, .35, .3 + Math.sin(i * .449) * 3.8, .26]); },
  (b, lights) => { for (const z of [-2.6, .2, 3]) { b.add(new THREE.CylinderGeometry(1.25, 1.25, 7, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), WHITE, 0, .1, z, 0, 0); b.box(7.1, .3, 2.7, GREY, 0, .1, z); for (const x of [-2.4, -.8, .8, 2.4]) lights.push([x, .75, z + 1.18, .3]); b.box(.35, 1.45, 2.6, GOLD, 0, .65, z); } },
  (b, lights) => { b.box(3.6, 1.7, 3.2, WHITE, -1.6, .8, -1.8); b.box(3.7, .3, 3.3, GREY, -1.6, 1.7, -1.8); b.tube(.12, .28, 6, GREY, -2.4, 3.5, -2.2); b.tube(.35, .35, .3, GOLD, -2.4, 6.4, -2.2); b.dish(1.7, WHITE, 1.6, 3.6, -2.6, Math.PI + .6); b.tube(.15, .3, 2.2, GREY, 1.6, 1.2, -2.3); panels(b, 2.6, 1.1, 2.6, 3.4, 2.6); panels(b, -2.2, 1.1, 2.6, 3.4, 2.6); b.tube(.12, .12, 1.2, GREY, 2.6, .5, 2.6); b.tube(.12, .12, 1.2, GREY, -2.2, .5, 2.6); for (const x of [-2.8, -1.6, -.4]) lights.push([x, .9, -.12, .32]); lights.push([-2.4, 6.7, -2.2, .4]); },
];
function building(kind) {
  const b = builder(), lights = [], group = new THREE.Group(); PARTS[kind % 4](b, lights); const m = b.mesh(); m.material.metalness = .15; m.material.roughness = .55; m.material.envMapIntensity = .7; const l = builder(); for (const [x, y, z, s] of lights) l.box(s, s * .8, s, 0xffffff, x, y, z); const g = l.mesh(); g.material.dispose(); g.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd08a).multiplyScalar(1.5) }); group.add(m, g); return { group, mats: [m.material, g.material] };
}

export function battleMoon(renderer, b, at) {
  seed = 11; const group = new THREE.Group(), towers = [], w = b.cols * T / 2, h = b.rows * T / 2, holes = [], blocks = [], ruins = [], mine = b.base?.tiles ?? [], isBase = (c, r) => mine.some(p => p[0] === c && p[1] === r);
  for (const [k, kind] of Object.entries(b.terrain)) {
    const [c, r] = k.split(',').map(Number), p = at(c, r);
    if (kind === 'crater') holes.push([p.x, p.z, 4.1, 2.4, 1.15]); if (kind !== 'rock') continue;
    const mats = isBase(c, r) ? (() => { const x = building(mine.findIndex(q => q[0] === c && q[1] === r)); x.group.position.copy(p); group.add(x.group); ruins.push(...x.mats); return x.mats; })() : (() => { const m = crag(); m.position.copy(p); m.rotation.y = rnd() * 6; group.add(m); return [m.material]; })();
    towers.push({ x: p.x, z: p.z, h: isBase(c, r) ? 5 : 6, mats, seen: 1 }); blocks.push([p.x, p.z, isBase(c, r) ? 3.7 : 3.6, isBase(c, r) ? 3.4 : 5]);
  }
  const tubes = builder(); if (mine.length > 1) for (const [i, j] of [[0, 1], [2, 3], [0, 2], [1, 3]]) if (mine[j]) { const p = at(...mine[i]), q = at(...mine[j]), x = p.x !== q.x; tubes.tube(.75, .75, 5, WHITE, (p.x + q.x) / 2, .55, (p.z + q.z) / 2, x ? 0 : Math.PI / 2, 0, x ? Math.PI / 2 : 0); tubes.tube(.9, .9, .5, GOLD, (p.x + q.x) / 2, .55, (p.z + q.z) / 2, x ? 0 : Math.PI / 2, 0, x ? Math.PI / 2 : 0); } if (mine.length > 1) { const m = tubes.mesh(); ruins.push(m.material); group.add(m); }
  // big craters and small pits: outside the battlefield they may be deep, inside they stay shallow
  const big = []; for (let i = 0; i < 46; i++) { const a = rnd() * 6.3, d = between(1.25, 4.4), r = between(9, 34); big.push([Math.cos(a) * w * d, Math.sin(a) * h * d, r, r * .3, r * .13]); } const pits = []; for (let i = 0; i < 170; i++) { const r = between(.5, 1.7); pits.push([between(-w, w), between(-h, h), r, r * .3, r * .12]); }
  const far1 = field(big, 20), near = field([...holes, ...pits], 6), height = (x, z) => {
    const out = ss(0, 26, Math.hypot(Math.max(0, Math.abs(x) - w), Math.max(0, Math.abs(z) - h))); let y = -.55 + (fbm(x * .16, z * .16, 3) - .45) * .5; if (out) { y += out * ((fbm(x * .02 + 9, z * .02, 3) - .4) * 30 + far1(x, z) - 3); }
    return out < .3 ? y + near(x, z) : y;
  };
  const tall = (x, z) => { let y = -99; for (const [a, c, r, top] of blocks) { const d = Math.hypot(x - a, z - c); if (d < r) y = Math.max(y, top * Math.sqrt(1 - (d / r) ** 2)); } return y; };
  const small = Math.min(innerWidth, innerHeight) < 700, n = small ? 230 : 340; group.add(ground(430, 330, n, Math.round(n * .8), .2, height, tall, .18, (x, z) => 1 - .75 * ss(1, 3.4, Math.hypot(x / w, z / h) * .72)));
  const pads = new THREE.MeshBasicMaterial({ color: 0x9fc4e8, transparent: true, opacity: .13, depthWrite: false }), ring = new THREE.RingGeometry(4.2, 4.6, 40).rotateX(-Math.PI / 2); for (const [x, z] of holes) { const m = new THREE.Mesh(ring, pads); m.position.set(x, 1.05, z); group.add(m); }
  const pts = []; for (let c = 0; c <= b.cols; c++) pts.push(c * T - w, .06, -h, c * T - w, .06, h); for (let r = 0; r <= b.rows; r++) pts.push(-w, .06, r * T - h, w, .06, r * T - h); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xb8cbe6, transparent: true, opacity: .3, depthWrite: false })); l.name = 'grid'; group.add(l);   // a clearer grid than the one for space
  return { group, towers, drift: [], ruins };   // ruins: what turns black when the base is destroyed
}
// Moon ground below an attack scene, with Earth in the black sky
export function moonscape(renderer, scene) {
  seed = 4; const group = new THREE.Group(); group.name = 'moon'; const big = []; for (let i = 0; i < 190; i++) { const r = 16 + 120 * rnd() ** 4; big.push([between(-1300, 1300), between(-1500, 250), r, r * .3, r * .1]); }
  const holes = field(big, 60), height = (x, z) => (fbm(x * .0025 + 3, z * .0025, 3) - .45) * 60 + 3 * fbm(x * .05, z * .05, 3) + 250 * ss(-900, -1900, z) * fbm(x * .0035 + 30, z * .002, 4) + holes(x, z);
  const m = ground(2400, 2100, 420, 380, .3, height, () => -999, .19, (x, z) => 1 - .45 * ss(900, 2100, Math.hypot(x, z)), 9); m.position.y = -120; group.add(m);
  group.add(earth(renderer, V(520, 215, -2300), 105, [.3, 3.4, .3], .8).group); scene.add(group); return group;
}
