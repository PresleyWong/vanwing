// Inside a space colony: land that curves up on both sides, towns and parks, and long windows in the floor with the stars
// below, for the battle map and for the attack scenes. All made in code
import * as THREE from 'three';
import { builder } from './orbit.js';

const T = 10, LOW = -1.2, ROOFS = [0x8b9196, 0x767f86, 0xa39d90, 0x6d7a78, 0x979a94, 0x5f6b74], WALLS = [0xd8d5ca, 0xc4c7c4, 0xe0dccf, 0xb4bbbd], LEAF = [0x2f5230, 0x3b6238, 0x47703c, 0x2a4a34], FRAME = 0x9aa3aa;   // everything on an open tile stays under the ship rings
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)], lamp = (color, power) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });
const matt = b => { const m = b.mesh(); Object.assign(m.material, { roughness: .9, metalness: 0, envMapIntensity: .7 }); return m; };

// Fields, woods, a river and lanes, W x H pixels with k pixels to a unit. strips are windows as [from, to] in pixels
function land(W, H, k, strips, clear, lane = '#a7a797') {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#41583a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / (k * k * 42); i++) { g.fillStyle = pick(['#4a6440', '#3a5036', '#566b42', '#68704a', '#34493a', '#4f6a4a']); g.globalAlpha = between(.35, .8); g.beginPath(); g.ellipse(between(0, W), between(0, H), between(3, 13) * k, between(2, 9) * k, between(0, 3), 0, 7); g.fill(); }
  g.globalAlpha = 1; g.strokeStyle = lane; g.lineWidth = .55 * k; for (let y = 5 * k; y < H; y += 20 * k) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } for (let x = W / 2 - Math.floor(W / 2 / (20 * k)) * 20 * k; x < W; x += 20 * k) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  g.lineCap = 'round'; for (const at of [.1, .5, .9]) { g.beginPath(); let x = W * at; g.moveTo(x, -20); for (let y = 0; y <= H + 9 * k; y += 9 * k) { x = Math.min(W * at + 9 * k, Math.max(W * at - 9 * k, x + between(-5, 5) * k)); g.lineTo(x, y); } g.strokeStyle = '#8f9a72'; g.lineWidth = 4.6 * k; g.stroke(); g.strokeStyle = '#3c7288'; g.lineWidth = 3.2 * k; g.stroke(); }
  for (const [a, z, open] of strips) { if (open && clear) g.clearRect(a, 0, z - a, H); else { g.fillStyle = '#070d1a'; g.fillRect(a, 0, z - a, H); for (let i = 0; i < (z - a) * H / (k * k * 22); i++) { g.fillStyle = '#dfe9ff'; g.globalAlpha = between(.3, 1); g.fillRect(between(a, z), between(0, H), Math.max(1, k * .16), Math.max(1, k * .16)); } g.globalAlpha = 1; g.fillStyle = '#6f7a83'; for (let y = 0; y < H; y += 10 * k) g.fillRect(a, y, z - a, .5 * k); } g.fillStyle = '#b9bfc2'; g.fillRect(a - .8 * k, 0, .8 * k, H); g.fillRect(z, 0, .8 * k, H); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// The windows of the map, with the holes that open in them. strips: [from, to] across; back: where the colony ends
export function glazing(add, b, at, strips, back, drift) {
  const h = b.rows * T / 2, L = h + 75 - back;
  // the windows: panes that can break, in a frame
  const frame = builder(), glass = new THREE.MeshStandardMaterial({ color: 0x2b5f8c, transparent: true, opacity: .34, roughness: .08, metalness: .3, depthWrite: false }), pane = new THREE.PlaneGeometry(T - .5, T - .5).rotateX(-Math.PI / 2), holes = [], shard = new THREE.MeshBasicMaterial({ color: 0x5d8fb8, transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false }), rim = lamp(0xff5a34, 1.5);
  for (const [a, z] of strips) { for (const x of [a, z]) frame.box(.7, 1, L, 0xb9bfc2, x, LOW, back + L / 2); for (let x = a + T; x < z; x += T) frame.box(.35, .5, L, FRAME, x, LOW, back + L / 2); for (let q = -h; q > back; q -= T) frame.box(z - a, .5, .35, FRAME, (a + z) / 2, LOW, q); for (let q = -h + T; q < h + 75; q += T) frame.box(z - a, .5, .35, FRAME, (a + z) / 2, LOW, q); for (const [q0, q1] of [[back, -h], [h, h + 75]]) { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(z - a, q1 - q0).rotateX(-Math.PI / 2), glass)); m.position.set((a + z) / 2, LOW, (q0 + q1) / 2); } }
  add(matt(frame));
  for (const [q, kind] of Object.entries(b.terrain)) if (kind === 'window' || kind === 'breach') {
    const p = at(...q.split(',').map(Number)), m = add(new THREE.Mesh(pane, glass)), hole = new THREE.Group(), v = [], e = []; m.position.set(p.x, LOW + .05, p.z);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, z = (i + 1) / 16 * 6.283, edge = t => { const n = 4.7 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))); return [Math.cos(t) * n, 0, Math.sin(t) * n]; }, n = between(2.7, 4.3), mid = (a + z) / 2; v.push(...edge(a), ...edge(z), Math.cos(mid) * n, 0, Math.sin(mid) * n); }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); hole.add(new THREE.Mesh(s, shard)); for (const [x, z, a, c] of [[0, -4.7, 9.7, .3], [0, 4.7, 9.7, .3], [-4.7, 0, .3, 9.7], [4.7, 0, .3, 9.7]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(a, .3, c), rim); r.position.set(x, .4, z); hole.add(r); }
    for (let i = 0; i < 26; i++) e.push(rnd() * 6.283, rnd(), between(.7, 1.3)); const wind = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(26 * 6), 3)), new THREE.LineBasicMaterial({ color: 0xe6f3ff, transparent: true, opacity: .6, depthWrite: false })); wind.frustumCulled = false; hole.add(wind); hole.position.set(p.x, LOW + .1, p.z); add(hole); holes.push({ q, m, hole, wind, e });
  }
  drift.push(t => { for (const { q, m, hole, wind, e } of holes) { const open = b.terrain[q] === 'breach'; m.visible = !open; hole.visible = open; if (!open) continue; const a = wind.geometry.attributes.position; for (let i = 0; i < 26; i++) { const f = (e[i * 3 + 1] + t * .45 * e[i * 3 + 2]) % 1; [0, .05].forEach((d, j) => { const n = 1 - Math.min(1, f + d), o = e[i * 3] + (1 - n) * 4; a.setXYZ(i * 2 + j, Math.cos(o) * n * 12, 3.2 * n * n - .5, Math.sin(o) * n * 12); }); } a.needsUpdate = true; } });
}

// ---------- The battle map ----------
export function battleInside(renderer, b, at) {
  seed = 23; const group = new THREE.Group(), towers = [], drift = [], w = b.cols * T / 2, h = b.rows * T / 2, F = w + 5, R = 78, A = (F + R * 1.9) * 2, back = -h - 200, L = h + 75 - back, k = Math.min(innerWidth, innerHeight) < 700 ? 4 : 8, add = m => (group.add(m), m);
  // s is the way across, along the ground; past the map the ground curves up
  const bend = s => { const a = Math.max(0, Math.abs(s) - F) / R; return a ? { x: Math.sign(s) * (F + R * Math.sin(a)), y: LOW + R * (1 - Math.cos(a)), a: a * Math.sign(s) } : { x: s, y: LOW, a: 0 }; };
  const cols = [...new Set(Object.keys(b.terrain).filter(q => ['window', 'breach'].includes(b.terrain[q])).map(q => +q.split(',')[0]))].sort((x, y) => x - y), strips = []; for (const c of cols) { const x = at(c, 0).x; if (strips.at(-1)?.[1] === x - T / 2) strips.at(-1)[1] = x + T / 2; else strips.push([x - T / 2, x + T / 2]); }
  const high = [[-F - 74, -F - 48], [F + 48, F + 74]], glazed = s => [...strips, ...high].some(([a, z]) => s > a - 2 && s < z + 2), px = s => (s + A / 2) * k;
  const g = new THREE.PlaneGeometry(A, L, 120, 1).rotateX(-Math.PI / 2), pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const q = bend(pos.getX(i)); pos.setXYZ(i, q.x, q.y, pos.getZ(i) + back + L / 2); } g.computeVertexNormals();
  add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: land(Math.round(A * k), Math.round(L * k), k, [...strips.map(([a, z]) => [px(a), px(z), true]), ...high.map(([a, z]) => [px(a), px(z)])], true), alphaTest: .5, roughness: 1, metalness: 0, envMapIntensity: .6, side: THREE.DoubleSide })));
  const town = builder(), wood = builder(), put = (d, s, z, wide, tall, deep, color, lift = 0) => { const q = bend(s), y = tall / 2 + lift; d.box(wide, tall, deep, color, q.x - Math.sin(q.a) * y, q.y + Math.cos(q.a) * y, z, 0, 0, q.a); };
  const house = (s, z, tall) => { const x = between(1.5, 3), d = between(1.5, 3); put(town, s, z, x, tall, d, pick(WALLS)); put(town, s, z, x + .15, .14, d + .15, pick(ROOFS), tall); }, tree = (s, z, r) => { const q = bend(s); wood.add(new THREE.IcosahedronGeometry(r, 0), pick(LEAF), q.x - Math.sin(q.a) * r * .5, q.y + Math.cos(q.a) * r * .5, z, between(0, 3), between(0, 3)); };
  // open tiles: low houses and small trees in the corners
  for (let c = 0; c < b.cols; c++) for (let r = 0; r < b.rows; r++) {
    const kind = b.terrain[`${c},${r}`], p = at(c, r); if (['window', 'breach', 'supply'].includes(kind)) continue;
    if (kind === 'canopy') { for (let i = 0; i < 34; i++) { const x = between(-4.6, 4.6), z = between(-4.6, 4.6), rim = Math.max(Math.abs(x), Math.abs(z)) > 3.9; tree(p.x + x, p.z + z, rim ? between(1, 1.7) : between(.55, .8)); } continue; }
    if (kind === 'rock') {   // a garden tower: white steps with green terraces
      const s = builder(), l = builder(), tall = between(8, 10.5); let y = LOW, wide = 7.4; for (let i = 0; i < 4; i++) { const step = tall * [.3, .28, .24, .18][i]; s.box(wide, step, wide * .86, i % 2 ? 0xc3c8ca : 0xdad8cf, p.x, y + step / 2, p.z); s.box(wide + .3, .3, wide * .86 + .3, 0x496b42, p.x, y + step, p.z); for (const f of [.35, .7]) l.box(wide * .82, .22, wide * .87, 0xffffff, p.x, y + step * f, p.z); y += step; wide *= .74; } s.tube(.12, .2, 2.4, FRAME, p.x, y + 1.2, p.z); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; s.add(new THREE.IcosahedronGeometry(between(.5, .8), 0), pick(LEAF), p.x + Math.cos(a) * 4.3, LOW + .4, p.z + Math.sin(a) * 4.2); }
      const m = add(matt(s)), q = l.mesh(); q.material.dispose(); q.material = lamp(0xffdfa8, .95); add(q); towers.push({ x: p.x, z: p.z, h: tall, mats: [m.material, q.material], seen: 1 }); continue;
    }
    for (const [x, z] of [[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7]]) { const n = rnd(); if (n < .5) house(p.x + x, p.z + z, between(.4, .85)); else if (n < .8) for (let i = 0; i < 3; i++) tree(p.x + x + between(-1.4, 1.4), p.z + z + between(-1.4, 1.4), between(.35, .65)); }
  }
  // the land round the map, up both sides and off into the distance
  for (let i = 0; i < 1500; i++) { const s = between(-A / 2 + 4, A / 2 - 4), z = between(back, h + 60); if (glazed(s) || (Math.abs(s) < w + 3 && Math.abs(z) < h + 3)) continue; const near = Math.sin(s * .07) + Math.sin(z * .06 + s * .02); if (near > .1) house(s, z, between(.8, near > 1.2 ? 6 : 2.4)); else tree(s, z, between(.8, 1.7)); }
  add(matt(town)); add(matt(wood));
  glazing(add, b, at, strips, back, drift);
  return { group, towers, drift };
}

// ---------- Behind an attack scene ----------
export function within(scene) {
  seed = 31; const group = new THREE.Group(), R = 620, up = 235, L = 3000, near = 700, far = near - L, k = .52, round = Math.PI * 2 * R, W = Math.round(round * k), H = Math.round(L * k); group.name = 'inside';
  const strips = [0, 1, 2].map(i => { const m = W * ((i + .5) / 3 + .02); return [m - W * .055, m + W * .055]; }), map = land(W, H, k * 6, strips, false, '#6f7d68'), c = map.image.getContext('2d');
  for (let i = 0; i < 5200; i++) { const x = between(0, W), y = between(0, H); if (strips.some(([a, z]) => x > a - 5 && x < z + 5) || Math.sin(x * .02) + Math.sin(y * .017 + x * .01) < .1) continue; c.fillStyle = pick(['#d8d5ca', '#a9b0b4', '#c4c7c4', '#7d878d']); c.fillRect(x, y, between(2, 6), between(2, 6)); }
  const haze = c.createLinearGradient(0, 0, 0, H); haze.addColorStop(0, 'rgba(178,205,222,.86)'); haze.addColorStop(.55, 'rgba(150,185,205,.34)'); haze.addColorStop(1, 'rgba(150,185,205,0)'); c.fillStyle = haze; c.fillRect(0, 0, W, H);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L, 128, 1, true).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, color: new THREE.Color(.82, .82, .82) })); tube.position.set(0, up, near - L / 2); group.add(tube);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshBasicMaterial({ color: 0x93aebd })); cap.position.set(0, up, far + 4); group.add(cap); for (const [a, z, col, n] of [[0, 90, 0xfff2d6, 1.5], [150, 162, 0xdbe7ee, 1], [330, 346, 0xc3d3dc, 1], [540, 580, 0x7b95a4, 1]]) { const m = new THREE.Mesh(new THREE.RingGeometry(a, z, 96), lamp(col, n)); m.position.set(0, up, far + 8); group.add(m); }
  // buildings on the ground nearby, standing towards the middle of the tube
  const town = builder(); for (let i = 0; i < 900; i++) { const a = between(-1.5, 1.5), z = between(far * .75, 60), u = (.5 - a / (Math.PI * 2)) * W, tall = between(12, 46) * (rnd() < .12 ? 2.4 : 1), n = Math.max(0, -z / 2600); if (strips.some(([p, q]) => u > p - 14 && u < q + 14) || Math.sin(a * 9) + Math.sin(z * .009) < -.1) continue; const col = new THREE.Color(pick(WALLS)).multiplyScalar(.8).lerp(new THREE.Color(0xa9c2d0), Math.min(.75, n)); town.box(between(14, 34), tall, between(14, 34), col, Math.sin(a) * (R - tall / 2), up - Math.cos(a) * (R - tall / 2), z, 0, 0, a); const top = R - tall - 1.5; town.box(15, 3, 15, new THREE.Color(pick(ROOFS)).lerp(new THREE.Color(0xa9c2d0), Math.min(.75, n)), Math.sin(a) * top, up - Math.cos(a) * top, z, 0, 0, a); }
  group.add(matt(town)); scene.add(group); return group;
}
