// The jungle: one valley where the water explains everything else. The river bends, leaves mud and sand on its banks and feeds the forest;
// the clearings are drier, and limestone pillars stand where the rock was too hard to wear away. For the battle map and for the attack scenes.
import * as THREE from 'three';
import { V } from './effects.js';
import { DECK, pads } from './city.js';
import { grid } from './wilds.js';
import { T, TAU, C, NOISE, reseed, rnd, between, pick, clamp, ss, mix, noise, fbm, wave, grainy, ground, river, LEVEL, lump, plant, smoke, shuffle, flow, layoutOf, flipped, course } from './nature.js';

const WATER = [[.105, .17, .075], [.022, .085, .062]];   // over the bank, and in the middle
// marks: { peaks: [x, z, radius, height, shape], pads: [x, z], forest(c, r): is this tile tall jungle?, tile(x, z): [c, r, x, z] of the tile here, bend: how far down the river runs }
const RIVER = bend => x => bend + 12 * Math.sin(x * .03 + 2) + 5 * Math.sin(x * .075) + 2.5 * Math.sin(x * .17 + 1), CREEK = z => -17 + 9 * Math.sin(z * .06 + 1) + 3 * Math.sin(z * .17);   // main and side: another river and creek
function survey({ peaks, pads: spots, forest, tile, bend, main, side }) {
  const line = main ?? RIVER(bend), creek = side ?? CREEK;
  return (x, z) => {
    const mid = line(x), lean = (line(x + 1) - mid), rag = fbm(x * .3 + 20, z * .3) - .5; let near = Math.abs(z - mid) / Math.hypot(1, lean) - 2.3 - 2.2 * noise(x * .06, 3) + rag * 2.6;
    if (z < mid) { const turn = creek(z + 1) - creek(z), c = Math.abs(x - creek(z)) / Math.hypot(1, turn) - .75 + rag * 1.2, h = clamp(.5 + (c - near) / 3); near = mix(c, near, h) - 1.5 * h * (1 - h); }
    let foot = 0, pad = 0; for (const [a, b, R] of peaks) { const d = Math.hypot(x - a, z - b) + rag * 2; near = Math.max(near, R + 1.6 - d); foot = Math.max(foot, ss(R * 1.7, R * .9, d)); } for (const [a, b] of spots) { const d = Math.hypot(x - a, z - b); near = Math.max(near, 6 - d); pad = Math.max(pad, ss(6, 4.6, d)); }
    // the forest covers its tiles, but its edge wanders over the lines between them
    const wx = x + 11 * (fbm(x * .17 + 31, z * .17, 3) - .5) + rag * 2.5, wz = z + 11 * (fbm(x * .17 + 5, z * .17 + 66, 3) - .5) - rag * 2.5, [c, r, tx, tz] = tile(wx, wz), over = (d, s) => clamp((5 + 1.7 - Math.abs(d - s * T)) / 3.4), dx = wx - tx, dz = wz - tz; let cover = 0; for (const i of [0, dx < 0 ? -1 : 1]) for (const j of [0, dz < 0 ? -1 : 1]) if (forest(c + i, r + j)) cover += over(dx, i) * over(dz, j);
    const veg = ss(.36, .54, cover + rag * .4) * ss(.2, 1.2, near) * (1 - pad) * (1 - ss(.55, .9, foot)), soil = ss(.52, .68, fbm(x * .07 + 50, z * .07)) * ss(3, 8, near) * (1 - veg);
    const y = near < 0 ? Math.max(-.56, LEVEL + near * .22) : LEVEL + .3 * ss(0, 2.4, near) + ss(.8, 5, near) * .4 * fbm(x * .13, z * .13); return { near, ash: veg, flow: soil, vent: foot, veg: pad, y: mix(y, .1, Math.max(pad, ss(.7, 1, foot))) };
  };
}
// a: near, forest, bare soil, foot of a pillar. b: landing pad, height
const BAKE = /* glsl */`
varying vec4 a;varying vec2 b,p;uniform float mode;${NOISE}
vec3 hex(int h){vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.;return pow(c,vec3(2.2));}
float blend(float k,float n,float w){return smoothstep(.5-w,.5+w,k+(n-.5)*.75*step(.001,k)*step(k,.999));}
void main(){
  float n0=fbm(p*.1),n1=fbm(p*.4+9.),n2=fbm(p*1.7+3.),n3=fbm(p*6.),near=a.x,h,rough=.96;
  // clearings: long grass, darker and greener towards the water, straw-coloured on the dry rises
  vec3 c=mix(hex(0x6d8238),hex(0x98944f),smoothstep(.38,.64,n0*.6+n1*.4)*smoothstep(2.,9.,near));c=mix(c,hex(0x4c6a2a),smoothstep(.46,.64,n1)*.75);c=mix(c,hex(0x5a7a2e),smoothstep(6.,1.5,near)*.6);c*=.62+.76*n3;c*=.85+.3*n2;h=.07*n3+.06*n2;
  vec3 dirt=mix(hex(0x8f8459),hex(0x686144),n1)*(.8+.4*n3);float ks=blend(a.z*.85,n2,.14);c=mix(c,dirt,ks*.85);h=mix(h,.03*n3,ks);
  // under the trees: old leaves, roots and shade
  float kf=blend(a.y,n2,.2);c=mix(c,mix(hex(0x2b3a18),hex(0x43351f),smoothstep(.45,.65,n1))*(.55+.8*n3),kf*.92);
  // rubble and moss at the foot of the pillars
  float kr=blend(a.w,n2*.6+n1*.4,.16),st=cracks(p*1.1+n2);vec3 rub=mix(hex(0x9b937d),hex(0x6f6a5c),n2)*(.7+.6*n3);rub=mix(rub,hex(0x55702f),smoothstep(.42,.6,n1)*.85);rub*=mix(.55,1.,smoothstep(0.,.12,st));c=mix(c,rub,kr);h=mix(h,.16*smoothstep(0.,.2,st)+.05*n3,kr);
  // banks: sand on one stretch, mud on the next, always dark at the waterline
  float kb=1.-smoothstep(1.1,2.,near+(n1-.5)*4.2+(n2-.5)*1.6),sandy=smoothstep(.4,.6,fbm(p*.05+77.));vec3 bank=mix(hex(0x5e4c33),hex(0xb9a274),sandy*(.6+.4*n1));bank*=.85+.3*n3;float peb=smoothstep(.09,.2,cracks(p*2.6));bank=mix(bank,mix(hex(0x8f8874),hex(0x6b665a),hash(floor(p*2.6)))*peb,smoothstep(.55,.68,n2)*.6);
  float wet=1.-smoothstep(.15,.8,near+(n1-.5)*.7);bank*=mix(vec3(1.),vec3(.5,.47,.42),wet);c=mix(c,bank,kb);h=mix(h,.03*n3+.05*peb*smoothstep(.55,.68,n2),kb);rough=mix(rough,.4,wet*kb);
  c=mix(c,hex(0x4a4a2c)*(.6+.7*n2),smoothstep(-.3,-1.6,near));
  if(mode<.5){gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),0.);return;}float H=clamp(h+.2,0.,.999)*255.;gl_FragColor=vec4(floor(H)/255.,fract(H),rough,1.);}`;

// ---------- Limestone pillars ----------
const GREENS = [0x35541f, 0x4a6c2a, 0x5f8233, 0x2c4a22];
// Rain has cut the rock into upright ribs and ledges; plants hold on wherever it is flat enough
function pillar(x, z, R, H, o, segs = 96, rows = 64) {
  const p = [], ix = [], col = [], n = segs + 1, c = new THREE.Color(), d = new THREE.Color(), lean = [(noise(o, 1) - .5) * R * .35, (noise(o, 5) - .5) * R * .35], body = .84;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= segs; i++) {
    const t = j / rows, a = (i % segs) / segs * TAU, k = Math.min(1, t / body), wide = .74 + .42 * wave(a, 1.5, o), high = H * (.9 + .16 * (wave(a, 1.3, o + 8) - .5)); let r, y;
    const rib = mix(1, Math.abs(2 * wave(a + .5 * noise(k * 4, o), 3.6, o + 3) - 1) * .7 + .3 * Math.abs(2 * wave(a, 9, o + 6 + k) - 1), .35 + .65 * noise(k * 5 + a, o)), dent = noise(Math.cos(a) * 2 + o, Math.sin(a) * 2 + k * 6) - .5, step = noise(k * 7 + o, wave(a, 1.2, o) * 3), shelf = .5 + .5 * Math.sin(k * 15 + 5 * wave(a, 1.6, o + 2)); r = R * wide * (1.02 - .3 * ss(0, .28, k) - .1 * k + .09 * shelf + .2 * (step - .5) + .34 * dent) - R * .15 * (1 - rib) * ss(0, .15, k) + R * .05 * (noise(a * 9 + o, k * 22) - .5);
    if (t <= body) y = -.3 + (high + .3) * k; else { const u = (t - body) / (1 - body); r *= Math.cos(u * Math.PI / 2); y = high + H * .1 * Math.sin(u * Math.PI / 2) + (noise(Math.cos(a) * r + o, Math.sin(a) * r) - .5) * H * .05 * u; }
    p.push(x + Math.cos(a) * r + lean[0] * k * k, y, z + Math.sin(a) * r + lean[1] * k * k); if (j < rows && i < segs) { const q = j * n + i; ix.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal;
  for (let j = 0; j <= rows; j++) { const s = j * n, e = s + segs, v = V(N.getX(s) + N.getX(e), N.getY(s) + N.getY(e), N.getZ(s) + N.getZ(e)).normalize(); N.setXYZ(s, v.x, v.y, v.z); N.setXYZ(e, v.x, v.y, v.z); }
  for (let j = 0, q = 0; j <= rows; j++) for (let i = 0; i <= segs; i++, q++) {
    const a = (i % segs) / segs * TAU, y = p[q * 3 + 1], k = y / H, m = wave(a, 4, o + k * 1.5), run = wave(a, 11, o + 30 + k * .3), up = N.getY(q); c.set(0xb3ab96).lerp(d.set(0x837d6e), ss(.35, .65, m)); c.lerp(d.set(0xa58455), ss(.6, .78, wave(a, 3, o + 12 + k * 2)) * .6); c.lerp(d.set(0x45443b), ss(.52, .72, run) * ss(.1, .6, k) * .75);   // black streaks where rain runs down
    c.lerp(d.set(0x4c672b), Math.max(ss(.2, .42, up + (m - .5) * .3), ss(.24, .04, k + (m - .5) * .25) * .8)); if (j / rows > body) c.set(0x3c5522); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const rock = new THREE.Mesh(g, grainy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), 1.5 / R, .7));
  // trees on the head, and bushes on the ledges
  const at = []; for (let i = 0; i < 44; i++) { const a = i * 2.4, e = Math.sqrt((i + .5) / 44), r = R * .74 * e * (.74 + .42 * wave(a, 1.5, o)), s = R * between(.1, .21); at.push([x + Math.cos(a) * r + lean[0], H * .97 + H * .08 * (1 - e * e) + s * .3, z + Math.sin(a) * r + lean[1], s, .85]); }
  for (let i = 0; i < 9; i++) { const j = rows * between(.1, .78), m = rnd() * segs; for (let q = 0; q < 7; q++) { const v = (clamp(Math.round(j - q * rows * .018 * rnd()), 0, rows) * n + (Math.round(m + (rnd() - .5) * segs * .1) + segs) % segs) * 3, s = R * between(.03, .1); at.push([x + (p[v] - x) * .97, p[v + 1], z + (p[v + 2] - z) * .97, s, between(.7, 1.6)]); } }   // in clusters, hanging down from a ledge
  const l = lump(at), L = l.attributes.color, each = L.count / at.length; for (let i = 0; i < at.length; i++) { c.set(pick(GREENS)).multiplyScalar(1.15); for (let v = 0; v < each; v++) { const q = i * each + v, w = L.getX(q); L.setXYZ(q, w * c.r, w * c.g, w * c.b); } }
  const trees = new THREE.Mesh(l, grainy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), .8, 1.1)); for (const m of [rock, trees]) m.castShadow = m.receiveShadow = true; return [rock, trees];
}

// ---------- Plants ----------
// top(x, z) is the most a plant may rise there: in the battle it stays below DECK round the middle of every tile, so rings and highlights show, and trees stand tall only where tiles meet
function grow(look, [x0, x1, z0, z1], inside, top, big) {
  const lists = { crown: [], shrub: [], palm: [], rock: [], tuft: [], tree: [] }, dark = C(0x2c4a1f), mid = C(0x4b7029), lite = C(0x7f9a3c), straw = C(0x9a9a4c), stone = [C(0x8d8672), C(0x6f6a5c), C(0xa39b84)], color = (x, z) => dark.clone().lerp(mid, clamp(ss(.28, .7, fbm(x * .06 + 60, z * .06)) + between(-.3, .3))).lerp(lite, rnd() ** 5 * .8);
  for (const [gap, ring] of [[1, 0], [3.3, 1], [4.7, 2]]) for (let z = z0; z < z1; z += gap) for (let x = x0; x < x1; x += gap) {
    const px = x + between(-.55, .55) * gap, pz = z + between(-.55, .55) * gap; if (inside(px, pz) !== ring) continue; const near = !ring; const s = look(px, pz), k = rnd(), max = top(px, pz), far = near ? 1 : big * (ring > 1 ? 1.3 : 1); if (s.veg > .2) continue;
    if (s.near < .15) { if (s.near > -1.6 && k < .03) lists.rock.push([px, Math.max(s.y, -.35), pz, between(.3, .75), pick(stone), rnd() * TAU]); continue; } if (s.vent > .85) continue;
    if (s.ash > .3) { if (s.ash < .75 && k < .35) { lists.shrub.push([px, s.y, pz, between(.5, .8) * far, color(px, pz), rnd() * TAU, Math.min(1, .92 / far)]); continue; }
      const h = near ? Math.min(max, between(.82, 1) * mix(.95, max, .55 + .45 * noise(px * .4, pz * .4))) : Math.min(max, between(2.2, 4.4)), w = near ? clamp(h * .75, .85, 1.5) * between(.85, 1.4) : between(.62, 1.05) * gap * (max < 2 ? .6 : 1); if (k > (near ? .955 : .975)) { lists.palm.push([px, Math.max(s.y, h - w * 1.3), pz, w * 1.3, lite.clone().multiplyScalar(between(.8, 1.1)), rnd() * TAU]); continue; }
      const squash = clamp((h - s.y) / w, .6, 1.25); lists[big > 2 && pz > -75 ? 'tree' : 'crown'].push([px, h - .98 * w * squash, pz, w, color(px, pz), rnd() * TAU, squash]); }
    else if (s.near < 2.6 && k < .22 && fbm(px * .2, pz * .2 + 30) > .45) (k < .05 ? lists.palm : lists.shrub).push([px, s.y - .03, pz, k < .05 ? between(.7, .85) : between(.35, .75), color(px, pz).lerp(lite, .3), rnd() * TAU, .95]);
    else if (s.vent > .15 && k < .3) (k < .12 ? lists.shrub : lists.rock).push([px, s.y - .05, pz, between(.25, .75), k < .12 ? color(px, pz) : pick(stone), rnd() * TAU]);
    else { const patch = fbm(px * .13 + 8, pz * .13); if (k < .5 * ss(.42, .62, patch) * (1 - s.flow)) lists.tuft.push([px, s.y - .02, pz, between(.45, .85), mid.clone().lerp(straw, clamp(ss(.4, .6, fbm(px * .09, pz * .09)) + between(-.2, .3))).multiplyScalar(1.25), rnd() * TAU]); else if (k > .985) lists.shrub.push([px, s.y - .04, pz, between(.35, .8), color(px, pz), rnd() * TAU]); else if (k > .978) lists.rock.push([px, s.y - .05, pz, between(.2, .5), pick(stone), rnd() * TAU]); }
  }
  return lists;
}

// ---------- Putting it together ----------
function build(renderer, marks, box, inside, top, fade, big) {
  const group = new THREE.Group(), look = survey(marks), clock = { value: 0 }, drift = [t => { clock.value = t; }], towers = [], land = ground(renderer, look, box, 1, clock, BAKE); group.add(land.m, river(land.shore, land.rect, clock, box, WATER));
  const lists = grow(land.read, box, inside, top, big); for (const [x, z, R, H, o] of marks.peaks) { const parts = pillar(x, z, R, H, o, ...(!fade ? [140, 90] : Math.hypot(x, z) > 85 ? [56, 36] : [])); group.add(...parts); if (fade) towers.push({ x, z, h: H * 1.1, mats: parts.map(m => m.material), seen: 1 }); }
  for (const [x, z, size] of marks.mist) drift.push(smoke(group, x, size * .22, z, { n: 6, spread: size, rise: size * .1, drift: size * 1.4, size: size * .8, strength: .2, colors: [0xe6efe6, 0xd4e2d8] }));
  plant(group, lists); const bed = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2).translate(0, -.75, 0), new THREE.MeshStandardMaterial({ color: 0x3c5226, roughness: 1 })); group.add(bed); if (marks.pads.length) pads(group, marks.pads.map(([x, z]) => ({ x, z }))); drift.forEach(f => f(0)); return { group, towers, drift };
}
export function battleJungle(renderer, b, at) {
  reseed(shuffle(b, 7)); const w = b.cols * T / 2, h = b.rows * T / 2, o = at(0, 0), on = (c, r) => c >= 0 && r >= 0 && c < b.cols && r < b.rows, marks = { peaks: [], pads: [], main: flow(b, at, RIVER(5), { off: { rock: 8, supply: 8, canopy: 5 } }), side: layoutOf(b) ? course(b, at, { off: { rock: 7, supply: 7, canopy: 4 }, down: true, ends: [-30, 30] }) : flipped(b) ? z => -CREEK(z) : CREEK, mist: [[-w - 30, -20, 16], [w + 32, -34, 18], [10, -h - 24, 20]],
    tile: (x, z) => { const c = Math.round((x - o.x) / T), r = Math.round((z - o.z) / T); return [c, r, o.x + c * T, o.z + r * T]; }, forest: (c, r) => on(c, r) ? b.terrain[c + ',' + r] === 'canopy' : fbm(c * .31 + 4, r * .31 + 9) > .36 };
  for (const k in b.terrain) { const [c, r] = k.split(',').map(Number), { x, z } = at(c, r); if (b.terrain[k] === 'rock') marks.peaks.push([x, z, between(3.9, 4.3), between(9, 12.5), between(1, 90)]); if (b.terrain[k] === 'supply') marks.pads.push([x, z]); }
  for (const [x, z, R, H] of [[-88, -70, 6, 15], [-74, -78, 4.5, 11], [22, -82, 5.5, 14], [96, -58, 6.5, 16], [84, -72, 4.5, 11], [-92, 4, 5, 12]]) marks.peaks.push([x, z, R, H, between(1, 90)]);
  const out2 = (x, z) => Math.max(Math.abs(x) - w, Math.abs(z) - h), inside = (x, z) => out2(x, z) < 1, ring = (x, z) => { const d = out2(x, z); return d < 2 ? 0 : d < 45 ? 1 : 2; }, top = (x, z) => { if (inside(x, z)) { const [, , tx, tz] = marks.tile(x, z); return DECK - .05 + 2.5 * ss(4.5, 6.3, Math.hypot(x - tx, z - tz)) * ss(0, 3, -out2(x, z)); } return DECK - .1 + .62 * Math.max(0, out2(x, z) - 2.5); };   // lower beside the battlefield, or the trees in front would cover its first row
  const out = build(renderer, marks, [-w - 110, w + 110, -h - 110, h + 80], ring, top, true, 1.5); out.towers = out.towers.filter(t => inside(t.x, t.z)); grid(out.group, b, 0xffffff); return out;
}
// Below and behind the ships in an attack scene: the river winds between great pillars into the haze
export function jungleVista(renderer) {
  reseed(11); const marks = { pads: [], bend: -34, mist: [[-30, -60, 26], [36, -70, 28], [0, -100, 34]], tile: (x, z) => { const c = Math.round(x / T), r = Math.round(z / T); return [c, r, c * T, r * T]; }, forest: (c, r) => fbm(c * .33 + 14, r * .33 + 2) > .4,
    peaks: [[-42, -54, 6, 15], [-30, -67, 7.5, 19], [-60, -86, 10, 22], [10, -82, 7.5, 18], [21, -96, 9, 22], [47, -64, 7, 17], [59, -78, 9, 20], [-10, -116, 10, 22], [36, -126, 11, 25], [-38, -128, 10, 23], [84, -110, 12, 24], [-94, -114, 13, 26]].map((q, i) => [...q, 7 + i * 6.7]) };
  const { group, drift } = build(renderer, marks, [-135, 135, -150, 45], (x, z) => z > -80 ? 1 : 2, () => 9, false, 2.1); group.scale.setScalar(13); group.position.y = -210; group.userData.moving = drift; return group;
}
