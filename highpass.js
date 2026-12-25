// High pass: height and shade explain everything. The peaks are one surface, so neighbours join into ranges; rock too steep for snow stays bare,
// snow lasts longest on the shaded side, broken stone slides to the foot, and pines grow only in the shelter low down. For the battle map and for the attack scenes.
import * as THREE from 'three';
import { DECK, pads } from './city.js';
import { grid } from './wilds.js';
import { T, TAU, C, NOISE, reseed, rnd, between, pick, clamp, ss, mix, cell, noise, fbm, grainy, ground, river, LEVEL, massif, slab, range, plant, smoke, shuffle, flow } from './nature.js';

const WATER = [[.20, .36, .33], [.045, .19, .22]], SHADE = [.62, -.52];   // milky water from a glacier; the way shadows and old snow lie
// ---------- The lie of the land ----------
// marks: { peaks, ridges: [x, z], pads: [x, z], line(x): the middle of the stream }
function survey({ peaks, ridges, pads: spots, line }) {
  return (x, z) => {
    const mid = line(x), rag = fbm(x * .3 + 20, z * .3) - .5, bank = 1 / Math.hypot(1, line(x + 1) - mid), side = 2.6 * Math.sin(x * .21 + 2) + 1.6 * Math.sin(x * .47); let near = Math.min(Math.abs(z - mid) - .9 - 1.1 * noise(x * .11, 3), Math.abs(z - mid - side) - .35 - .8 * noise(x * .13, 9)) * bank + rag * 1.5;   // two strands that part and meet between gravel banks
    const plain = Math.abs(z - mid) * bank - 3.6 + rag * 4;
    let foot = 0, snow = 0, pad = 0, rock = 0; for (const [a, b, R] of peaks) { const dx = x - a, dz = z - b, d = Math.hypot(dx, dz); near = Math.max(near, R * .95 - d); if (d > R * 2.6) continue; foot = Math.max(foot, ss(R * 1.75, R * .8, d + rag * R * 1.1)); const lee = Math.hypot(dx - SHADE[0] * R * .95, dz - SHADE[1] * R * .95); snow = Math.max(snow, ss(R * .66, R * .36, lee + rag * R * 1.3)); }
    for (const [a, b] of ridges) { const d = Math.hypot(x - a, z - b); near = Math.max(near, 6.2 - d); rock = Math.max(rock, ss(7.4, 5.4, d + rag * 3)); } for (const [a, b] of spots) { const d = Math.hypot(x - a, z - b); near = Math.max(near, 6 - d); pad = Math.max(pad, ss(6, 4.6, d)); }
    foot = Math.max(foot, rock * .6); const wood = ss(.5, .62, fbm(x * .065 + 12, z * .065 + 3)) * ss(1.5, 4, plain) * (1 - ss(.25, .6, foot)) * (1 - pad) * (1 - ss(.1, .4, snow));
    const y = near < 0 ? Math.max(-.56, LEVEL + near * .25) : LEVEL + .26 * ss(0, 2, near) + ss(.8, 5, near) * (.42 * fbm(x * .13, z * .13) + .1 * foot); return { near, ash: foot * (1 - pad), flow: snow * (1 - pad), vent: ss(1.2, -1, plain), veg: wood, y: mix(y, .1, pad), pad, rock };
  };
}
// a: near, broken stone, old snow, gravel bed. b: pines, height
const BAKE = /* glsl */`
varying vec4 a;varying vec2 b,p;uniform float mode;${NOISE}
vec3 hex(int h){vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.;return pow(c,vec3(2.2));}
float blend(float k,float n,float w){return smoothstep(.5-w,.5+w,k+(n-.5)*.75*step(.001,k)*step(k,.999));}
void main(){
  float n0=fbm(p*.09),n1=fbm(p*.4+9.),n2=fbm(p*1.7+3.),n3=fbm(p*6.),near=a.x,h,rough=.96;
  // meadow: short grass, straw on the rises, heather in drifts, and bare rock showing through
  vec3 c=mix(hex(0x6b7a40),hex(0x9a955c),smoothstep(.36,.64,n0*.55+n1*.45));c=mix(c,hex(0x51652f),smoothstep(.5,.66,n1)*.7);c=mix(c,hex(0x7c6a5c),smoothstep(.55,.66,fbm(p*.22+40.))*smoothstep(.35,.6,n2)*.75);c*=.66+.68*n3;h=.06*n3+.06*n2;
  float ko=smoothstep(.62,.68,fbm(p*.3+90.)*.7+n2*.3);c=mix(c,mix(hex(0x8d8a80),hex(0x6d6b66),n2)*(.75+.5*n3),ko);h=mix(h,.12+.08*n2,ko);
  c=mix(c,mix(hex(0x3d4a2b),hex(0x4d4b30),smoothstep(.45,.65,n1))*(.65+.75*n3),blend(b.x,n2,.2)*.85);
  // broken stone: big pieces near the cliffs, small ones where it runs out into the grass
  float ks=blend(a.y,n2*.55+n1*.45,.13);vec2 q=p+.6*n2;float s1=cracks(q*1.15),s2=cracks(q*2.9),big=smoothstep(.55,.9,a.y);vec3 id=vec3(hash(floor(q*2.9)));vec3 st=mix(hex(0x8f8b83),hex(0x67645f),n2)*(.75+.45*n3)*(.85+.3*id.x);st=mix(st,hex(0x8a7a62),smoothstep(.55,.7,n1)*.4);st*=mix(1.,mix(.5,1.,smoothstep(0.,.14,s1)),big)*mix(.6,1.,smoothstep(0.,.1,s2));c=mix(c,st,ks);h=mix(h,.18*smoothstep(0.,.25,s1)*big+.08*smoothstep(0.,.12,s2),ks);
  // gravel bed of the stream, washed clean and pale
  float kg=blend(a.w,n1*.6+n2*.4,.15);float g1=smoothstep(.05,.16,cracks(p*2.4)),g2=smoothstep(.05,.2,cracks(p*5.));vec3 gr=mix(hex(0xa39f94),hex(0x7d7a73),hash(floor(p*2.4))*.6+n1*.4);gr=mix(gr,hex(0xb3a88f),smoothstep(.45,.6,n1)*.6);gr*=mix(.68,1.,g2)*mix(.85,1.,g1)*(.85+.3*n3);c=mix(c,gr,kg);h=mix(h,.07*g1+.04*g2,kg);
  float wet=1.-smoothstep(.1,.6,near+(n1-.5)*.6);c*=mix(vec3(1.),vec3(.55,.56,.56),wet);rough=mix(rough,.4,wet);c=mix(c,hex(0x6f7d74)*(.7+.5*g1),smoothstep(-.3,-1.3,near));
  // last winter's snow: grainy, dirty at the edge, melted into hollows
  float kn=smoothstep(.47,.55,a.z+(n1-.5)*.55+(n2-.5)*.25)*step(.02,a.z)*step(.3,near);vec3 sn=mix(hex(0xcfd6da),hex(0xeef2f5),smoothstep(.5,.75,a.z+(n1-.5)*.4))*(.92+.12*n3);c=mix(c*(1.-.25*smoothstep(.3,.47,a.z+(n1-.5)*.55)*step(.02,a.z)),sn,kn);h=mix(h,.12+.05*n1,kn);rough=mix(rough,.7,kn);
  if(mode<.5){gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),0.);return;}float H=clamp(h+.2,0.,.999)*255.;gl_FragColor=vec4(floor(H)/255.,fract(H),rough,1.);}`;

// ---------- Rock ----------
const D = new THREE.Color();
const mountain = (H, R) => (c, x, y, z, [nx, ny, nz]) => {
  const f = 5.6 / R, m = fbm(x * .55 * f, z * .55 * f), k = y / H, bed = noise((y * 2.3 + x * .5 - z * .35) * f + 2 * m, 4), dark = nx * SHADE[0] + nz * SHADE[1]; c.set(0x85817b).lerp(D.set(0x565559), ss(.35, .65, bed)); c.lerp(D.set(0x9a8468), ss(.55, .72, fbm(x * .3 * f + 30, z * .3 * f)) * .55); c.lerp(D.set(0x8f8b82), ss(.24, .06, k) * .7);
  c.lerp(D.set(0x66713f), ss(.24, .07, k + (m - .5) * .2) * ss(.5, .75, ny) * .8); const big = ss(8, 20, R), lie = ss(.4 + .22 * big, .58 + .2 * big, ny + (m - .5) * .5 + .1 * k), line = ss(.3, .46, k + dark * .2 + (m - .5) * .28); c.lerp(D.set(0xf0f4f8), lie * line); c.lerp(D.set(0xf0f4f8), ss(.72, .9, k + (m - .5) * .2) * (.7 - .35 * big));
};
// Worn bedrock: flat on top, broken at the edges, split by cracks where grass has got in. Its top stays below DECK
function outcrop(cx, cz, o) {
  const turn = [Math.cos(o), Math.sin(o)], split = (u, v, gap, q) => { const w = u / gap + .5 * noise(v * .22 + q, q) + .12 * noise(v * 1.1, u * .3 + q), i = Math.floor(w); return Math.abs(w - i - .3 - .4 * cell(i, Math.floor(q))) * gap; };   // two sets of long, nearly straight splits, unevenly spaced
  const crack = (x, z) => { const u = (x - cx) * turn[0] - (z - cz) * turn[1], v = (x - cx) * turn[1] + (z - cz) * turn[0]; return Math.min(split(u, v, 2.7, o), split(v, u, 4.3, o + 9)); }, high = (x, z) => { const dx = x - cx, dz = z - cz, d = (Math.abs(dx) ** 3 + Math.abs(dz) ** 3) ** (1 / 3) + 2.2 * (fbm(x * .4 + o, z * .4) - .5) * 1.6, lip = noise(x * .8 + o, z * .8) * .5, e = 5.1 - d; return -.12 + .52 * ss(-.35 - lip, .15, e) + .4 * ss(.55, .95, e + lip * .8) + .12 * (fbm(x * .5, z * .5 + o) - .5) - .2 * ss(.26, .06, crack(x, z)) * ss(.3, .8, e); };
  return slab(cx, cz, 6.4, .2, high, (x, z, y) => y > .02, (c, x, y, z, [, ny]) => { const m = fbm(x * .9 + o, z * .9), w = fbm(x * .35, z * .35 + o); c.set(0xaca698).lerp(D.set(0x8d897f), ss(.4, .62, m)).lerp(D.set(0xa39a72), ss(.52, .68, w) * .55); c.lerp(D.set(0x5b5853), ss(.8, .45, ny) * .85); c.lerp(D.set(0x4a4742), ss(.2, .06, crack(x, z)) * .7); c.lerp(D.set(0x5c6a38), Math.max(ss(.17, .05, crack(x, z)) * ss(.35, .6, w) , ss(.3, .1, y)) * .75); });
}
function weld(parts) { const g = new THREE.BufferGeometry(), ix = []; let k = 0; for (const q of parts) { for (const i of q.index.array) ix.push(i + k); k += q.attributes.position.count; } for (const n of ['position', 'normal', 'color']) { const a = new Float32Array(k * 3); let o = 0; for (const q of parts) { a.set(q.attributes[n].array, o); o += q.attributes[n].array.length; } g.setAttribute(n, new THREE.BufferAttribute(a, 3)); } g.setIndex(ix); parts.forEach(q => q.dispose()); return g; }

// ---------- Plants and stones ----------
// top(x, z) is the most a tree may rise there. ring: 0 in the battle, 1 beside it, 2 far away
function grow(look, high, [x0, x1, z0, z1], ring, top, big) {
  const lists = { pine: [], rock: [], tuft: [], shrub: [] }, fir = [C(0x2f4a34), C(0x3d5a3a), C(0x4d6a3e)], stone = [C(0x8f8b83), C(0x716e69), C(0xa39c8d)], straw = [C(0x9a9455), C(0x7c8445), C(0x8b7a55)];
  for (const [gap, r] of [[.85, 0], [1.9, 1], [3.1, 2]]) for (let z = z0; z < z1; z += gap) for (let x = x0; x < x1; x += gap) {
    const px = x + between(-.55, .55) * gap, pz = z + between(-.55, .55) * gap; if (ring(px, pz) !== r) continue; const s = look(px, pz), k = rnd(), far = r ? big * (r > 1 ? 1.35 : 1) : 1; if (s.pad > .2 || s.near < -.6 || s.ash > .2 && high(px, pz) > .15) continue;
    if (s.veg > .25 && k < .35 + s.veg * .65) { const h = Math.min(top(px, pz) - s.y, between(.62, 1.05) * (r ? 2.4 * far : 1) * (.7 + .3 * s.veg)); const wide = r ? 1.15 : between(1.45, 1.9); if (h > .2) lists.pine.push([px, s.y - .05, pz, h * wide, pick(fir).clone().multiplyScalar(between(.85, 1.35)), rnd() * TAU, 1 / wide]); }
    else if (k < .008 + .1 * s.ash * (1 - .6 * s.rock) + .035 * s.vent + (s.near < 0 ? .05 : 0)) lists.rock.push([px, Math.max(s.y, -.3) - .04, pz, Math.min(.16 + 1.1 * rnd() ** 3 * (.4 + s.ash), r ? 9 : .95) * (r ? far : 1), pick(stone), rnd() * TAU]);
    else if (r < 2 && s.near > 1 && s.ash < .3 && s.flow < .2 && s.vent < .3) { if (k > .72 && fbm(px * .16 + 8, pz * .16) > .5) lists.tuft.push([px, s.y - .02, pz, between(.3, .6) * (r ? 1.5 : 1), pick(straw), rnd() * TAU]); else if (k > .7 && k < .712) lists.shrub.push([px, s.y - .04, pz, between(.25, .5), pick(fir).clone().multiplyScalar(1.3), rnd() * TAU, .8]); }
  }
  return lists;
}

// ---------- Putting it together ----------
function build(renderer, marks, box, ring, top, fade, big) {
  const group = new THREE.Group(), clock = { value: 0 }, drift = [t => { clock.value = t; }], towers = [], land = ground(renderer, survey(marks), box, 1, clock, BAKE), high = massif(marks.peaks); group.add(land.m, river(land.shore, land.rect, clock, box, WATER));
  const add = g => { const m = new THREE.Mesh(g, grainy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }), fade ? .24 : .09, .5)); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  range(add, marks.peaks, fade && ring, mountain, towers);
  if (marks.ridges.length) add(weld(marks.ridges.map(([x, z], i) => outcrop(x, z, 11 + i * 7.3))));
  const lists = grow(land.read, high, box, ring, top, big); for (const [x, z] of marks.ridges) for (let i = 0; i < 16; i++) { const a = rnd() * TAU, r = between(5, 6.1), s = .3 + 1.5 * rnd() ** 3; lists.rock.push([x + Math.cos(a) * r, 0, z + Math.sin(a) * r, s, pick([C(0x8f8a80), C(0x747069), C(0xa29b8c)]), rnd() * TAU]); }
  for (const [x, y, z, size] of marks.cloud) drift.push(smoke(group, x, y, z, { n: 7, spread: size, rise: size * .12, drift: size * 1.5, size: size * .75, strength: .26, colors: [0xf2f6fa, 0xe0e8f0] }));
  plant(group, lists); const bed = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2).translate(0, -.75, 0), new THREE.MeshStandardMaterial({ color: 0x737a52, roughness: 1 })); group.add(bed); if (marks.pads.length) pads(group, marks.pads.map(([x, z]) => ({ x, z }))); drift.forEach(f => f(0)); return { group, towers, drift };
}
export function battlePass(renderer, b, at) {
  reseed(shuffle(b, 7)); const w = b.cols * T / 2, h = b.rows * T / 2, marks = { peaks: [], ridges: [], pads: [], cloud: [[-w - 34, 9, -30, 15], [w + 36, 10, -44, 16], [-20, 10, -h - 34, 16]],
    line: flow(b, at, x => { const e = Math.abs(x); return -10.5 * ss(47, 35, e) + 1.1 * Math.sin(x * .17) + ss(62, 90, e) * 9 * Math.sin(x * .06 + 1); }, { off: { rock: 9, ridge: 9, supply: 8 } }) };   // the stream enters and leaves through the gaps in the mountains, and goes round the landing pad
  for (const k in b.terrain) { const [c, r] = k.split(',').map(Number), { x, z } = at(c, r); if (b.terrain[k] === 'rock') marks.peaks.push([x + between(-.3, .3), z + between(-.3, .3), between(5.7, 6.1), between(11, 15)]); if (b.terrain[k] === 'ridge') marks.ridges.push([x, z]); if (b.terrain[k] === 'supply') marks.pads.push([x, z]); }
  marks.peaks.push([-94, -52, 20, 25], [-122, -30, 22, 27], [-88, 34, 17, 19], [-120, 52, 21, 24], [95, -56, 19, 26], [124, -34, 23, 27], [92, 38, 18, 20], [122, 60, 22, 25], [-52, -88, 19, 22], [-14, -98, 21, 26], [30, -92, 18, 21], [64, -96, 20, 26]);
  const out2 = (x, z) => Math.max(Math.abs(x) - w, Math.abs(z) - h), ring = (x, z) => { const d = out2(x, z); return d < 2 ? 0 : d < 40 ? 1 : 2; }, top = (x, z) => DECK - .05 + .6 * Math.max(0, out2(x, z) - 2);
  const out = build(renderer, marks, [-w - 110, w + 110, -h - 110, h + 80], ring, top, true, 1); grid(out.group, b, 0xffffff); return out;
}
// Below and behind the ships in an attack scene: a high valley, with the great range closing it off
export function passVista(renderer) {
  reseed(11); const marks = { pads: [], ridges: [[-16, -22], [24, -36], [-38, -14]], cloud: [[-34, 11, -78, 20], [30, 12, -92, 24], [70, 10, -84, 20]], line: x => -40 + 13 * Math.sin(x * .045 + 1.2) + 5 * Math.sin(x * .12),
    peaks: [[-50, -78, 27, 23], [-16, -104, 30, 29], [24, -92, 25, 22], [58, -84, 28, 27], [-92, -92, 30, 27], [98, -100, 31, 28], [2, -136, 30, 32], [-52, -134, 30, 31], [50, -136, 32, 34]] };
  const { group, drift } = build(renderer, marks, [-135, 135, -150, 45], (x, z) => z > -75 ? 1 : 2, () => 9, false, 1.15); group.scale.setScalar(13); group.position.y = -210; group.userData.moving = drift; return group;
}
