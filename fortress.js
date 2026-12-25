// The space fortress: deck, walls, gun turrets and generators, for the battle map and for the attack scenes. All made in code.
// It wears the colours of the old War fleet
import * as THREE from 'three';
import { builder } from './orbit.js';

const T = 10, V = (x, y, z) => new THREE.Vector3(x, y, z), WALL = 0x8b9299, PALE = 0xa9afb5, NAVY = 0x1a2b45, DARK = 0x23282f, STEEL = 0x565e68, YELLOW = 0xb0a82c, CYAN = 0x58d0ff, WARM = 0xffc88a;
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)], shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
const lamp = (color, power) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });
const lit = (b, material) => { const m = b.mesh(); m.material.dispose(); m.material = material; return m; };
// A box with its top edges cut off
function slab(b, w, h, d, cut, color, x, y, z) { const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0; p.setXYZ(i, p.getX(i) * (w - (top ? cut * 2 : 0)), p.getY(i) * h, p.getZ(i) * (d - (top ? cut * 2 : 0))); } g.computeVertexNormals(); g.toNonIndexed = () => g; b.add(g, color, x, y, z); }

// Hull plates drawn on a surface: seams, plates of slightly different grey and a few lit windows on upright sides. size is the
// length of a plate, windows how many of the small squares are lit
function plated(material, size, windows = 0) {
  material.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;varying vec3 vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=(modelMatrix*vec4(position,1.)).xyz;vUp=normalize(mat3(modelMatrix)*normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;varying vec3 vUp;float rnd2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.);}').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 aUp=abs(vUp);vec2 q=(aUp.y>.6?vAt.xz:aUp.x>aUp.z?vAt.zy:vAt.xy)/${size.toFixed(2)};float soft=max(fwidth(q.x),fwidth(q.y)),near=1.-smoothstep(.12,.5,soft);
      vec2 g=q/vec2(3.,2.4),id=floor(g),f=fract(g),cut=vec2(1.);float kind=rnd2(id+7.);if(kind<.35)cut.x=2.;else if(kind<.55)cut.y=2.;else if(kind<.75)cut=vec2(2.,2.);else if(kind<.85)cut=vec2(3.,1.);vec2 sub=floor(f*cut),sf=fract(f*cut);id=id*5.+sub;
      vec2 wide=vec2(3.,2.4)/cut,edge=min(sf,1.-sf)*wide;float seam=min(edge.x,edge.y),line=1.-smoothstep(.03,.05+soft,seam),sink=step(.9,rnd2(id+50.))*smoothstep(.14,.16+soft,seam);diffuseColor.rgb*=mix(1.,(.9+.17*rnd2(id))*(1.-.42*line)*(1.-.3*sink),near);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 e=q*vec2(5.,3.),ei=floor(e),ef=fract(e);float on=step(1.-${windows.toFixed(3)},rnd2(ei+91.))*step(aUp.y,.6)*step(.25,ef.x)*step(ef.x,.75)*step(.35,ef.y)*step(ef.y,.65);totalEmissiveRadiance+=on*near*mix(vec3(1.,.72,.42),vec3(.35,.8,1.),step(.8,rnd2(ei)))*.8;`);
  }; material.customProgramCacheKey = () => 'plated' + size + '/' + windows;
}
// A great shield wall, from the old War fleet: k is its length
function shieldWall(k, light = 1) {
  const g = new THREE.Group(), l = builder(), shape = (w, h, c) => { const s = new THREE.Shape(); s.moveTo(-w + c, -h); for (const [x, y] of [[w - c, -h], [w, -h + c * .8], [w, h - c * .8], [w - c, h], [-w + c, h], [-w, h - c * .8], [-w, -h + c * .8]]) s.lineTo(x, y); return s; }, part = (w, h, c, d, z, color) => { const o = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(w * k, h * k, c * k), { depth: d * k, bevelEnabled: true, bevelSize: .008 * k, bevelThickness: .01 * k, bevelSegments: 1 }), new THREE.MeshStandardMaterial({ color: shade(color, light), roughness: .65, metalness: .25, envMapIntensity: .5 })); o.position.z = z * k; plated(o.material, k * .055, .03); g.add(o); return o; };
  part(.5, .3, .15, .05, 0, 0x6f777f); part(.155, .302, .02, .062, -.006, NAVY); for (const x of [-.33, .33]) part(.11, .2, .06, .062, -.006, 0x676f78).position.x = x * k; for (const x of [-.17, .17]) l.box(.012 * k, .56 * k, .075 * k, 0xffffff, x * k, 0, .025 * k); for (const x of [-.33, 0, .33]) for (const y of [-.13, .13]) l.tube(.02 * k, .02 * k, .09 * k, 0xffffff, x * k, y * k, .025 * k, Math.PI / 2); g.add(lit(l, lamp(CYAN, 1.4 * light))); return g;
}
function wall(p, c, r) {
  const b = builder(), l = builder(); slab(b, 10, 4.6, 10, .9, WALL, 0, 2, 0); slab(b, 6.6, 1.1, 6.6, .5, PALE, 0, 4.8, 0); b.box(10.05, .7, 10.05, NAVY, 0, .9, 0); b.box(10.08, .16, 10.08, YELLOW, 0, 1.4, 0);
  for (let i = 0; i < 5; i++) b.box(between(.8, 2.2), between(.3, .9), between(.8, 2.2), pick([STEEL, NAVY, PALE]), between(-2, 2), 5.5, between(-2, 2)); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { l.box(.7, .28, .1, 0xffffff, -3.2 + i * 2.1, 2.4, s * 4.62); l.box(.1, .28, .7, 0xffffff, s * 4.62, 2.4, -3.2 + i * 2.1); }
  const g = new THREE.Group(), m = b.mesh(), q = lit(l, lamp(WARM, 1.2)); m.material.color.setScalar(.8); plated(m.material, 1.5); g.add(m, q); g.position.copy(p); return { g, mats: [m.material, q.material] };
}
function turret(p) {
  const b = builder(), h = builder(), l = builder(); b.tube(3.6, 4.4, 1.6, WALL, 0, .5, 0); b.tube(3.1, 3.4, .8, NAVY, 0, 1.6, 0); b.tube(3.65, 3.65, .2, YELLOW, 0, 1.25, 0); for (let i = 0; i < 6; i++) b.box(1, 1.2, 1.8, STEEL, Math.cos(i * 1.047) * 3.9, .4, Math.sin(i * 1.047) * 3.9, 0, -i * 1.047);
  slab(h, 4.4, 1.9, 4.2, .7, PALE, 0, 0, -.4); h.box(2, .5, 2, NAVY, 0, 1.1, -.6); for (const s of [-1, 1]) { h.tube(.36, .42, 4.8, DARK, s * 1.05, .1, 3.4, Math.PI / 2); h.tube(.56, .56, 1, STEEL, s * 1.05, .1, 5.5, Math.PI / 2); } l.box(2.4, .3, .15, 0xffffff, 0, .55, 1.5); l.tube(.4, .4, .3, 0xffffff, 0, 1.5, -.6);
  const g = new THREE.Group(), head = new THREE.Group(), a = b.mesh(), m = h.mesh(), q = lit(l, lamp(0xff5a3a, 2.2)); head.add(m, q); head.position.y = 3; g.add(a, head); g.position.copy(p); return { g, head, mats: [a.material, m.material, q.material] };
}
function generator(p) {
  const b = builder(), l = builder(); b.tube(4.2, 4.6, 1, STEEL, 0, .2, 0); b.tube(3.4, 3.8, .7, NAVY, 0, 1, 0); b.tube(2.5, 2.9, .5, PALE, 0, 5.6, 0); b.tube(1.4, 2.3, .8, NAVY, 0, 6.2, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; b.box(.9, 5, .9, WALL, Math.cos(a) * 2.7, 3.2, Math.sin(a) * 2.7, 0, -a); b.box(2, .9, 1.4, STEEL, Math.cos(a) * 3.8, .9, Math.sin(a) * 3.8, 0, -a); }
  l.add(new THREE.SphereGeometry(1.55, 24, 16), 0xffffff, 0, 3.3, 0); l.tube(.45, .45, 4.4, 0xffffff, 0, 3.3, 0); const rings = builder(); for (const y of [2.2, 4.4]) rings.add(new THREE.TorusGeometry(2, .14, 8, 40).rotateX(Math.PI / 2), 0xffffff, 0, y, 0);
  const g = new THREE.Group(), a = b.mesh(), core = lit(l, lamp(CYAN, 2)), q = lit(rings, lamp(CYAN, 1.3)); g.add(a, core, q); g.position.copy(p); return { g, core, mats: [a.material, core.material, q.material] };
}
export function battleFortress(renderer, b, at) {
  seed = 21; const group = new THREE.Group(), towers = [], parts = new Map(), deck = builder(), lights = builder(), w = b.cols * T / 2, h = b.rows * T / 2, end = Math.max(...Object.keys(b.works).map(k => +k.split(',')[1])) + 1, edge = end * T - h, red = new THREE.MeshBasicMaterial({ color: 0xff5a4e, transparent: true, opacity: .8, depthWrite: false }), frame = new THREE.RingGeometry(T * .64, T * .69, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
  for (let c = 0; c < b.cols; c++) for (let r = 0; r < end; r++) {   // the deck, one group of plates a tile
    const p = at(c, r), cut = pick([[[0, 0, 9.6, 9.6]], [[-2.4, 0, 4.7, 9.6], [2.4, 0, 4.7, 9.6]], [[0, -2.4, 9.6, 4.7], [-2.4, 2.4, 4.7, 4.7], [2.4, 2.4, 4.7, 4.7]]]); for (const [x, z, a, d] of cut) deck.box(a, .5, d, shade(0x3b4350, between(.75, 1.1)), p.x + x, -.65, p.z + z);
    if (rnd() < .4) deck.box(between(1, 3), .16, between(.5, 1), shade(NAVY, 1.1), p.x + between(-3, 3), -.38, p.z + between(-3, 3)); if (rnd() < .35) lights.box(.35, .1, .35, 0xffffff, p.x + 4.8 * pick([-1, 1]), -.36, p.z + 4.8 * pick([-1, 1]));
  }
  for (let i = 0; i < 26; i++) lights.box(1.6, .12, .2, 0xffffff, -w + 2.6 + i * (2 * w - 5) / 25, -.5, edge + .1);   // the landing edge
  deck.box(2 * w, 7, end * T, DARK, 0, -4.5, edge - end * T / 2); deck.box(2 * w + 1, 1, 1.2, YELLOW, 0, -1.3, edge);
  // the rest of the fortress: hull that steps down and away round the battlefield, and shield walls that stand in it
  const hull = builder(), low = (x, y, z, a, t, d, k) => { slab(hull, a, t, d, 2.2, shade(pick([0x3a414a, 0x343b44, 0x434b55]), k), x, y - t / 2, z); if (rnd() < .4) slab(hull, a * .5, 2.4, d * .4, .8, shade(pick([NAVY, STEEL]), k * 1.3), x + between(-.15, .15) * a, y + 1, z); };
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const d = 24, a = 20; low(s * (w + 9.5 + i * 19), -1.6 - i * 3.2 - (j === 3 ? 4 : 0) - between(0, 1.6), edge - 13 - j * 23, a, 30, d, 1 - i * .13); }
  for (let i = -5; i < 6; i++) for (let j = 0; j < 4; j++) low(i * 22, -1.8 - j * 3 - Math.abs(i) * .8 - between(0, 1.6), -h - 11 - j * 21, 22.6, 30, 22, 1 - j * .12 - Math.abs(i) * .04);
  const plates = deck.mesh(), sides = hull.mesh(); for (const [m, size] of [[plates, 1.7], [sides, 2.6]]) { m.material.roughness = .7; m.material.metalness = .25; m.material.envMapIntensity = .5; plated(m.material, size, m === sides ? .04 : 0); } group.add(plates, sides, lit(lights, lamp(WARM, 1.1)));
  for (const s of [-1, 1]) for (const [x, y, z, k, turn] of [[w + 21, 4, edge - 34, 22, .12], [w + 50, -6, edge - 62, 30, .3]]) { const g = shieldWall(k); g.position.set(s * x, y, z); g.rotation.y = s * (Math.PI / 2 - turn); group.add(g); }
  for (const [k, kind] of Object.entries(b.terrain)) {
    if (kind !== 'rock') continue; const [c, r] = k.split(',').map(Number), p = at(c, r), work = b.works[k], x = work ? (work.kind === 'turret' ? turret : generator)(p) : wall(p, c, r); group.add(x.g); towers.push({ x: p.x, z: p.z, h: work?.kind === 'turret' ? 4 : 6, mats: x.mats, seen: 1 });
    if (work) { const m = new THREE.Mesh(frame, red); m.position.copy(p).setY(.12); group.add(m); parts.set(k, { ...x, frame: m, kind: work.kind, at: p }); }
  }
  const drift = [t => { for (const x of parts.values()) if (x.core && !x.dead) x.mats[1].color.set(CYAN).multiplyScalar(1.9 + .5 * Math.sin(t * 3 + x.at.x)); }]; return { group, towers, drift, parts };
}
// ---------- The energy field ----------
let cells = null; function hexes() {
  if (cells) return cells; const c = document.createElement('canvas'), g = c.getContext('2d'), s = 32, w = s * Math.sqrt(3); c.width = 222; c.height = 192; g.scale(222 / (w * 4), 1); g.strokeStyle = '#fff'; g.lineWidth = 3; for (let r = -1; r < 6; r++) for (let q = -1; q < 6; q++) { const x = q * w + (r & 1 ? w / 2 : 0), y = r * s * 1.5; g.beginPath(); for (let i = 0; i < 7; i++) { const a = (i + .5) * Math.PI / 3; g.lineTo(x + s * Math.cos(a), y + s * Math.sin(a)); } g.stroke(); }
  cells = new THREE.CanvasTexture(c); cells.wrapS = cells.wrapT = THREE.RepeatWrapping; return cells;
}
export function bubble(size) {
  const map = hexes().clone(); map.repeat.set(9, 5); const g = new THREE.Group(), add = m => { const x = new THREE.Mesh(new THREE.SphereGeometry(size, 48, 24, 0, 6.2832, 0, Math.PI / 2), m); g.add(x); return m; };
  const net = add(new THREE.MeshBasicMaterial({ map, color: 0x3fb4f0, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false })); add(new THREE.MeshBasicMaterial({ color: 0x1d6fb0, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false })); g.userData.net = net; return g;
}
export const cable = () => new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1, 6, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(CYAN).multiplyScalar(1.6), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));

// The fortress below and behind an attack scene: plated hull with trenches, and great shield walls standing on it
export function stronghold(scene) {
  seed = 8; const group = new THREE.Group(), b = builder(); group.name = 'fortress'; const dim = z => 1 - .55 * Math.min(1, Math.max(0, (-z - 100) / 1600));
  b.box(4600, 20, 2500, 0x15191e, 0, -190, -900); const step = 118; for (let i = -14; i < 15; i++) for (let j = -1; j < 17; j++) { const x = i * step + between(-4, 4), z = -j * step + 60, k = dim(z), t = pick([20, 24, 30, 30, 42]), wide = rnd() < .2 ? 1.9 : 1; slab(b, step * .93 * wide, t, step * .9, 5, shade(pick([0x3a414a, 0x343b44, 0x434b55]), k), x, -180 + t / 2, z); if (rnd() < .5) slab(b, between(24, 70), 9, between(20, 50), 3, shade(pick([STEEL, NAVY, 0x3f4650]), k), x + between(-20, 20), -177 + t, z + between(-20, 20)); if (rnd() < .16) { b.tube(13, 17, 12, shade(WALL, k * .8), x, -174 + t, z); b.tube(9, 12, 9, shade(STEEL, k), x, -164 + t, z); for (const s of [-1, 1]) b.tube(1.6, 1.8, 40, shade(DARK, k), x + s * 5, -160 + t, z + 24, Math.PI / 2 - .25); } }
  const m = b.mesh(); m.material.roughness = .75; m.material.metalness = .2; m.material.envMapIntensity = .45; plated(m.material, 16, .05); group.add(m);
  for (const [x, z, k, turn] of [[-560, -760, 210, .5], [40, -1120, 270, -.12], [640, -820, 220, -.55], [-1150, -1300, 280, .7], [1200, -1350, 280, -.75], [-330, -1650, 260, .2], [520, -1700, 260, -.2]]) { const g = shieldWall(k, dim(z)); g.position.set(x, -165 + k * .34, z); g.rotation.y = turn; group.add(g); }
  scene.add(group); return group;
}
