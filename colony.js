// A space colony seen from outside: a turning drum with land behind its windows, the piers with its docking ports, and the
// sun mirrors that stand off it, for the battle map and for the attack scenes. All made in code
import * as THREE from 'three';
import { builder } from './orbit.js';
import { docksOpen } from './rules.js';

const T = 10, WHITE = 0xc9cdd0, GREY = 0x7b838b, DARK = 0x30363e, RUST = 0x9a5a34, GOLD = 0xf0d9a0, SHUT = 0xff5a3a, OPEN = 0x54e0a0;
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)], lamp = (color, power) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });
const lit = (b, material) => { const m = b.mesh(); m.material.dispose(); m.material = material; return m; };

// The skin of the drum, unrolled: across is round the drum, down is along it. Three strips of hull and three of window
function skins() {
  const W = 2048, H = 2048, make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }, [a, g] = make(), [e, l] = make(), third = W / 3, half = third / 2; l.fillStyle = '#000'; l.fillRect(0, 0, W, H);
  for (let n = 0; n < 3; n++) {
    const x = n * third; g.fillStyle = '#868d94'; g.fillRect(x, 0, half, H); for (let i = 0; i < 700; i++) { const w = between(20, 90), h = between(14, 60), v = Math.floor(between(122, 150)); g.fillStyle = `rgb(${v},${v + 3},${v + 6})`; g.fillRect(x + between(-10, half), between(0, H), w, h); } g.fillStyle = 'rgba(30,36,44,.55)'; for (let y = 0; y < H; y += 32) g.fillRect(x, y, half, 2); for (let i = 0; i < 9; i++) g.fillRect(x + i * half / 8, 0, 2, H); g.fillStyle = '#9a5a34'; g.fillRect(x + half * .46, 0, half * .08, H);
    for (let i = 0; i < 900; i++) { l.fillStyle = pick(['#ffcf8a', '#ffe2b0', '#9fd8ff']); l.globalAlpha = between(.4, 1); l.fillRect(x + 4 + Math.floor(between(0, half / 8 - 1)) * 8, Math.floor(between(0, H / 8)) * 8, 4, 3); }
    const s = x + half; g.save(); g.beginPath(); g.rect(s, 0, half, H); g.clip(); g.fillStyle = '#3d5b34'; g.fillRect(s, 0, half, H); for (let i = 0; i < 420; i++) { g.fillStyle = pick(['#4d6e3a', '#38542f', '#5f7a42', '#7b7a4c', '#2f4a34']); g.beginPath(); g.ellipse(s + between(0, half), between(0, H), between(10, 60), between(8, 40), between(0, 3), 0, 7); g.fill(); }
    g.strokeStyle = '#3f86a8'; g.lineCap = 'round'; for (let k = 0; k < 2; k++) { g.lineWidth = between(14, 30); g.beginPath(); let px = s + half * between(.25, .75); g.moveTo(px, -20); for (let y = 0; y <= H + 60; y += 60) { px = Math.min(s + half - 30, Math.max(s + 30, px + between(-34, 34))); g.lineTo(px, y); } g.stroke(); }
    for (let k = 0; k < 13; k++) { const cx = s + between(40, half - 40), cy = between(40, H - 40); for (let i = 0; i < 60; i++) { const bx = cx + between(-46, 46), by = cy + between(-60, 60); g.fillStyle = pick(['#c8c3b6', '#a9a69d', '#8e9196']); g.fillRect(bx, by, between(4, 10), between(4, 10)); if (rnd() < .6) { l.globalAlpha = .8; l.fillStyle = '#ffd99a'; l.fillRect(bx + 1, by + 1, 3, 3); } } } g.restore();
    g.fillStyle = 'rgba(190,225,255,.13)'; g.fillRect(s, 0, half, H); l.globalAlpha = .16; l.fillStyle = '#5b8f6a'; l.fillRect(s, 0, half, H); l.globalAlpha = 1; g.fillStyle = '#4b535c'; for (let y = 0; y < H; y += 64) g.fillRect(s, y, half, 5); for (let i = 0; i <= 5; i++) g.fillRect(s + i * half / 5 - 3, 0, 6, H);
  }
  return [a, e].map((c, i) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
}
// The drum lies along x. turn() is called with the time
function drum(radius, length, dim = 1) {
  const g = new THREE.Group(), [map, glow] = skins(), n = Math.max(1, Math.round(length / (radius * 6))); map.repeat.set(1, n); glow.repeat.set(1, n);
  const skin = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 96, 1, true).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 1.1, color: new THREE.Color(dim, dim, dim), roughness: .62, metalness: .1, envMapIntensity: .5 })), b = builder(), l = builder();
  for (let i = 0; i <= n * 2; i++) b.add(new THREE.TorusGeometry(radius * 1.012, radius * .028, 8, 96).rotateY(Math.PI / 2), i % 2 ? GREY : WHITE, (i / (n * 2) - .5) * length, 0, 0);
  for (const s of [-1, 1]) { const x = s * length / 2; b.add(new THREE.CylinderGeometry(s > 0 ? radius : radius * .55, s > 0 ? radius * .55 : radius, radius * .4, 64, 1, true).rotateZ(-Math.PI / 2 * 1), WHITE, x + s * radius * .2, 0, 0); b.tube(radius * .55, radius * .55, radius * .06, GREY, x + s * radius * .4, 0, 0, 0, 0, Math.PI / 2); b.tube(radius * .2, radius * .24, radius * .5, DARK, x + s * radius * .6, 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; l.box(radius * .02, radius * .05, radius * .05, 0xffffff, x + s * radius * .44, Math.cos(a) * radius * .42, Math.sin(a) * radius * .42); } }
  g.add(skin, b.mesh(), lit(l, lamp(0xffd99a, 1.3))); g.userData.turn = t => { g.rotation.x = t * .035; }; return g;
}
// A sun mirror on a mast: gold film in a white frame, leaning away from the sun, which is on the left
function mirror(b, x, z, w, l, y = 0) {
  const lean = -.95, c = Math.cos(lean), s = Math.sin(lean), at = (u, v) => [x + u * c - v * s, y + u * s + v * c]; const plate = (pw, ph, pd, color, u, v, dz) => { const [px, py] = at(u, v); b.box(pw, ph, pd, color, px, py, z + dz, 0, 0, lean); };
  plate(w, .22, l, GOLD, 0, 0, 0); for (let i = 1; i < 4; i++) plate(.1, .3, l, 0xb98d45, (i / 4 - .5) * w, .02, 0); for (let i = 1; i < 5; i++) plate(w, .3, .1, 0xb98d45, 0, .02, (i / 5 - .5) * l); for (const q of [-1, 1]) { plate(.45, .5, l + .5, WHITE, q * w / 2, 0, 0); plate(w, .5, .45, WHITE, 0, 0, q * l / 2); }
}

// ---------- The battle map ----------
export function battleColony(renderer, b, at) {
  seed = 41; const group = new THREE.Group(), towers = [], drift = [], w = b.cols * T / 2, h = b.rows * T / 2, tile = new THREE.PlaneGeometry(T * .96, T * .96).rotateX(-Math.PI / 2), add = m => (group.add(m), m);
  const sunlit = add(new THREE.Mesh(new THREE.PlaneGeometry(b.cols * T, b.rows * T).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5d6470, transparent: true, opacity: .3, depthWrite: false }))); sunlit.position.y = -.06; sunlit.renderOrder = -5;
  const dark = new THREE.MeshBasicMaterial({ color: 0x030814, transparent: true, opacity: .84, depthWrite: false }), rimmed = new THREE.LineBasicMaterial({ color: 0x86b4ff, transparent: true, opacity: .55 }), signs = [];
  for (const [k, kind] of Object.entries(b.terrain)) {
    const [c, r] = k.split(',').map(Number), p = at(c, r);
    if (kind === 'shade') { const m = add(new THREE.Mesh(tile, dark)), e = add(new THREE.LineSegments(new THREE.EdgesGeometry(tile), rimmed)); m.renderOrder = e.renderOrder = -4; m.position.copy(p).setY(-.02); e.position.copy(p).setY(.04); }
    if (kind === 'rock' && r) { const s = builder(); s.tube(.5, .7, 3.4, GREY, p.x + 1.2, .4, p.z); s.box(2.4, 1.1, 2.4, DARK, p.x + 1.2, -.9, p.z); s.box(1.5, .8, 1.5, RUST, p.x + 1.2, 1.4, p.z); mirror(s, p.x, p.z, 8.4, 9.3, 3.8); const m = add(s.mesh()); Object.assign(m.material, { roughness: .24, metalness: .82, envMapIntensity: 1.5 }); towers.push({ x: p.x, z: p.z, h: 7.5, mats: [m.material], seen: 1 }); }
    if (kind === 'rock' && !r) {   // a block of the pier
      const s = builder(), l = builder(); s.box(10, 3.4, 9.6, WHITE, p.x, .4, p.z); s.box(10.05, .8, 9.8, RUST, p.x, -.2, p.z); s.box(6.4, 1.3, 5.6, GREY, p.x, 2.7, p.z - .8); for (let i = 0; i < 4; i++) s.box(between(.8, 2.2), between(.4, 1.1), between(.8, 2), pick([DARK, WHITE, GREY]), p.x + between(-2.4, 2.4), 3.6, p.z + between(-2.6, 1.2)); for (let i = 0; i < 6; i++) l.box(.8, .4, .12, 0xffffff, p.x - 3.9 + i * 1.56, 1.1, p.z + 4.84); if (c % 3 === 0) { s.tube(.12, .2, 5, GREY, p.x + 2.8, 5, p.z - 2); s.dish(1.2, WHITE, p.x - 2, 5.2, p.z - 1.4, Math.PI - .5); } const m = add(s.mesh()), q = add(lit(l, lamp(0xffd08a, 1.4))); towers.push({ x: p.x, z: p.z, h: 4, mats: [m.material, q.material], seen: 1 });
    }
    if (kind === 'dock') {   // an open berth: a floor with a ring of lamps, clamps on both sides and a lit gate at the back
      const s = builder(), l = builder(); s.box(9.8, .5, 9.8, DARK, p.x, -.6, p.z); for (const q of [-1, 1]) { s.box(.7, 1.5, 9.4, WHITE, p.x + q * 4.75, .3, p.z); for (const z of [-2.6, 1.8]) { s.box(1.5, .5, 1.1, RUST, p.x + q * 4, 1.1, p.z + z); } for (let i = 0; i < 6; i++) l.box(.25, .25, .7, 0xffffff, p.x + q * 4.75, 1.15, p.z - 3.9 + i * 1.55); } s.box(9.8, 5, 1, WHITE, p.x, 1.6, p.z - 4.6); s.box(6.6, 3.2, .3, DARK, p.x, 1.6, p.z - 4); l.box(7, .3, .2, 0xffffff, p.x, 3.5, p.z - 4); for (const q of [-1, 1]) l.box(.3, 3.4, .2, 0xffffff, p.x + q * 3.5, 1.7, p.z - 4); l.add(new THREE.RingGeometry(3.1, 3.6, 40).rotateX(-Math.PI / 2), 0xffffff, p.x, -.3, p.z + .3); for (let i = 0; i < 3; i++) for (const q of [-1, 1]) l.box(2.2, .08, .45, 0xffffff, p.x + q * .75, -.3, p.z + 7.4 + i * 1.7, 0, q * .7);
      add(s.mesh()); signs.push(add(lit(l, lamp(SHUT, 1.5))));
    }
  }
  drift.push(t => { const open = docksOpen(b), k = open ? 1.5 + .5 * Math.sin(t * 4) : 1.3; for (const m of signs) m.material.color.set(open ? OPEN : SHUT).multiplyScalar(k); });
  // behind the piers: the drum, a collar that does not turn, and the arms that hold the piers to it
  const body = drum(27, 420, .85); body.position.set(0, -17, -h - 37); group.add(body); drift.push(body.userData.turn); const s = builder(); for (const x of [-46, -22, 22, 46]) { s.box(3.2, 2.4, 26, GREY, x, -1.6, -h - 10); s.box(1.2, 1, 26, WHITE, x, .2, -h - 10); } for (const x of [-52, 52]) s.add(new THREE.TorusGeometry(28.6, 2.2, 8, 80).rotateY(Math.PI / 2), WHITE, x, -17, -h - 37); s.box(b.cols * T + 40, 1.6, 3, GREY, 0, -1.4, -h - 1.5);
  for (const q of [-1, 1]) { s.box(20, 3, 8, WHITE, q * (w + 10), .2, -h + 5); s.box(20.1, .7, 8.2, RUST, q * (w + 10), -.3, -h + 5); s.tube(3.2, 3.2, 9, GREY, q * (w + 24), 0, -h + 5, 0, 0, Math.PI / 2); s.tube(3.3, 3.3, .8, RUST, q * (w + 24), 0, -h + 5, 0, 0, Math.PI / 2); }
  add(s.mesh()); const far = builder(); for (const [x, y, z, k] of [[-w - 30, -14, -8, 24], [-w - 42, -20, 32, 28], [w + 28, -16, 8, 24], [w + 44, -24, 46, 28]]) { mirror(far, x, z, k, k * 1.3, y); far.tube(.7, .7, 20, GREY, x, y - 9, z); } const m = add(far.mesh()); Object.assign(m.material, { roughness: .26, metalness: .82, envMapIntensity: 1.1 });
  return { group, towers, drift };
}
// The light of a flare: a tall bright band, for map.js to sweep across
export function flareBand(depth) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 4; const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 128, 0); f.addColorStop(0, '#000'); f.addColorStop(.75, '#a8480c'); f.addColorStop(.93, '#ffdf9a'); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(0, 0, 128, 4);
  return new THREE.Mesh(new THREE.PlaneGeometry(56, depth).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(1.5, 1.5, 1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
}

// ---------- Behind an attack scene ----------
export function outside(scene) {
  seed = 17; const group = new THREE.Group(), body = drum(250, 1900, .8), far = builder(), wrap = new THREE.Group(); group.name = 'colony'; wrap.add(body); wrap.position.set(-170, -40, -1150); wrap.rotation.set(.06, -.42, .1); group.add(wrap); const s = builder(); for (const x of [-480, 480]) s.add(new THREE.TorusGeometry(268, 16, 10, 120).rotateY(Math.PI / 2), WHITE, x, 0, 0); for (const x of [-480, 0, 480]) { s.box(46, 46, 230, GREY, x, -60, 340); } s.box(1200, 44, 70, WHITE, 0, -60, 470); s.box(1201, 12, 72, RUST, 0, -66, 470); for (let i = 0; i < 26; i++) s.box(between(16, 44), between(12, 34), between(16, 44), pick([GREY, DARK, WHITE]), between(-580, 580), -32, 470 + between(-20, 20)); wrap.add(s.mesh());
  const l = builder(); for (let i = 0; i < 60; i++) l.box(9, 5, 2, 0xffffff, -590 + i * 20, -52, 507); wrap.add(lit(l, lamp(0xffd08a, 1.3)));
  for (const [x, y, z, k] of [[620, 120, -700, 170], [980, -60, -1050, 210], [-760, 210, -900, 150]]) mirror(far, x, z, k, k * 1.3, y); const m = far.mesh(); Object.assign(m.material, { roughness: .28, metalness: .82, envMapIntensity: 1.1 }); group.add(m); group.userData.drift = body.userData.turn; scene.add(group); return group;
}
