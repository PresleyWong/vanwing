// The desert: sand and lost water explain everything. The wind heaps the sand into dunes, gentle on its own side and steep behind; a river that dried up left cracked
// mud and bushes; the last of its water makes the oasis; and the hardest rock still stands as mesas. For the battle map and for the attack scenes.
import * as THREE from 'three';
import { DECK, pads } from './city.js';
import { grid } from './wilds.js';
import { T, TAU, WIND, C, NOISE, reseed, rnd, between, pick, clamp, ss, mix, noise, fbm, wave, grainy, ground, river, LEVEL, haze, billows, plant, smoke, shuffle, flow, flipped } from './nature.js';

const D = new THREE.Color();
const WATER = [[.12, .30, .22], [.02, .12, .13]];
// Blown sand: darker than the ground, or a storm would not show, and brown rather than orange, or the red Raiders fade into it in the evening. It hangs over the ship too, but thinly
const STORM = { color: 0x94703f, sheets: [[.45, .42], [.85, .4], [1.8, .26], [3, .2]], speed: 5, tone: 'float puff=texture2D(speck,vec2(w.x*.03-clock*.05,w.y*.04)+l*.37).g;diffuseColor.a*=.35+1.1*puff;diffuseColor.rgb*=.55+.95*puff;' };
const DUST = { n: 13, low: 0x5e4426, top: 0xd2b586, strength: 1 };
// ---------- The lie of the land ----------
// Long dunes across the wind: a slow rise, a crest, then a short steep fall. 0 to 1
function dune(x, z, long) {
  const u = (x * WIND[0] + z * WIND[1]) / long, v = (x * WIND[1] - z * WIND[0]) / long, q = u + 1.5 * fbm(u * .45 + 3, v * .5 + 7, 2) + .3 * noise(v * 1.7, u * .4 + 9), f = q - Math.floor(q), high = .3 + .7 * noise(v * .8 + 40, Math.floor(q) * 5.3); return (f < .74 ? (f / .74) ** 1.35 : 1 - ss(.74, .97, f)) * high;
}
// marks: { mesas: [x, z, R, H], pads, line(x): the dry river, pools: [x0, z0, x1, z1, half width], tile, stormy(c, r), swell(x, z): height of the dunes, long }
function survey({ mesas, pads: spots, line, pools, tile, stormy, swell, long }) {
  return (x, z) => {
    const mid = line(x), rag = fbm(x * .3 + 20, z * .3) - .5, bed = Math.abs(z - mid) / Math.hypot(1, line(x + 1) - mid) - 2.4 - 1.6 * noise(x * .08, 3) + rag * 2.6; let near = 40, foot = 0, pad = 0;
    for (const [a, b, c, d, half] of pools) { const ux = c - a, uz = d - b, k = clamp(((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz)); near = Math.min(near, Math.hypot(x - a - ux * k, z - b - uz * k) - half * (.6 + .7 * noise(k * 3 + a, 2)) + rag * 1.6); }
    for (const [a, b, R] of mesas) { const d = Math.hypot(x - a, z - b); foot = Math.max(foot, ss(R * 1.75, R * .85, d + rag * R * 1.2)); }
    for (const [a, b] of spots) { const d = Math.hypot(x - a, z - b); near = Math.max(near, 6 - d); pad = Math.max(pad, ss(6, 4.6, d)); }
    // a storm covers its tiles, but its edge wanders over the lines between them
    const wx = x + 10 * (fbm(x * .17 + 31, z * .17, 3) - .5) + rag * 2, wz = z + 10 * (fbm(x * .17 + 5, z * .17 + 66, 3) - .5) - rag * 2, [c, r, tx, tz] = tile(wx, wz), dx = wx - tx, dz = wz - tz, over = (d, s) => clamp((5 + 1.7 - Math.abs(d - s * T)) / 3.4); let cover = 0; for (const i of [0, dx < 0 ? -1 : 1]) for (const j of [0, dz < 0 ? -1 : 1]) if (stormy(c + i, r + j)) cover += over(dx, i) * over(dz, j);
    const cup = ss(.3, .65, cover + rag * .25) * (1 - pad), wadi = ss(1.4, -.8, bed) * (1 - pad), green = Math.max(ss(7, 1, near) * ss(-.3, .3, near), pad * .6), hard = Math.max(foot, ss(.6, .72, fbm(x * .05 + 80, z * .05)) * .75), still = (1 - ss(4, -1, bed)) * (1 - .8 * foot) * (1 - pad) * (1 - ss(9, 3, near)) * (1 - .6 * hard) * (1 - .5 * cup), sand = still > .02 ? dune(x, z, long) * still : 0;
    const y = near < 0 ? Math.max(-.6, LEVEL + near * .3) : LEVEL + .1 * ss(0, .8, near) + (.28 - .22 * wadi) * ss(.4, 3, near) + swell(x, z) * sand; return { near, ash: cup, flow: wadi, vent: Math.max(hard * (1 - wadi * .6), 0) * (1 - pad), veg: green, y: mix(y, .1, pad), pad, cup, bed, foot, sand };
  };
}
// a: near water, storm, dry river, stony ground. b: green, height
const BAKE = /* glsl */`
varying vec4 a;varying vec2 b,p;uniform float mode;${NOISE}
vec3 hex(int h){vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.;return pow(c,vec3(2.2));}
float blend(float k,float n,float w){return smoothstep(.5-w,.5+w,k+(n-.5)*.75*step(.001,k)*step(k,.999));}
void main(){
  float n0=fbm(p*.09),n1=fbm(p*.4+9.),n2=fbm(p*1.7+3.),n3=fbm(p*6.),near=a.x,h,rough=.95;vec2 w=vec2(dot(p,vec2(.86,-.5)),dot(p,vec2(.5,.86)));
  // sand: paler on the crests, small ripples across the wind that bend and fork
  float rp=w.x*2.3+4.2*fbm(p*.24)+1.7*n1,ri=.5+.5*sin(rp*6.283),soft=smoothstep(.3,.6,fbm(p*.13+30.));ri=mix(.5,ri,soft*smoothstep(.35,.6,n1*.5+n2*.5));
  vec3 c=mix(hex(0xc3a271),hex(0xdcc597),smoothstep(.36,.62,n0*.6+n1*.4));c=mix(c,hex(0xe6d3aa),smoothstep(.35,.95,b.y)*.6);c=mix(c,hex(0xb08d5e),smoothstep(.56,.72,n1)*.35);c*=(.92+.08*ri)*(.82+.36*n3);h=.08*ri+.05*n3+.05*n2;
  // stony ground: the wind has taken the sand and left gravel and slabs
  float ks=blend(a.w,n2*.5+n1*.5,.14);float s1=cracks(p*1.1+.5*n2),s2=cracks(p*3.1);vec3 st=mix(hex(0xb0946c),hex(0x8d7454),n2);st=mix(st,hex(0xc4ab82),smoothstep(.5,.65,n1)*.6);st*=(.75+.35*hash(floor(p*3.1)))*mix(.65,1.,smoothstep(0.,.1,s2))*(.8+.4*n3);st*=mix(1.,mix(.62,1.,smoothstep(0.,.1,s1)),smoothstep(.55,.9,a.w));c=mix(c,st,ks*.9);h=mix(h,.09*smoothstep(0.,.14,s2)+.1*smoothstep(0.,.2,s1)*smoothstep(.55,.9,a.w),ks);
  // dry river: pale mud split into plates that curl at the edge, with gravel threads where the last water ran
  float kw=blend(a.z,n1*.6+n2*.4,.16);float m1=cracks(p*.95+.35*n2),m2=cracks(p*2.6+4.);vec3 mu=mix(hex(0xb5a183),hex(0x978166),smoothstep(.35,.65,n1));mu=mix(mu,hex(0xd0c1a2),smoothstep(.1,.32,m1)*.45);mu*=mix(.45,1.,smoothstep(.0,.065,m1))*mix(.8,1.,smoothstep(0.,.06,m2))*(.85+.3*n3);
  float th=smoothstep(.12,.03,abs(fbm(vec2(p.x*.07,p.y*.3)+50.)-.5));vec3 gr=mix(hex(0xa8987c),hex(0x7f715d),hash(floor(p*2.7)))*(.8+.4*n3);mu=mix(mu,gr,th*.8);c=mix(c,mu,kw);h=mix(h,.12*smoothstep(0.,.1,m1)*(1.-th)+.05*n3,kw);
  // under a storm: scoured, darker, combed into long streaks
  float kc=blend(a.y,n1,.42);float lo=fbm(vec2(w.x*.14,w.y*1.3)+11.);c=mix(c,mix(hex(0x9c7d52),hex(0xc2a173),smoothstep(.35,.65,lo))*(.8+.4*n3),kc*.65);h=mix(h,.16*lo,kc*.7);
  // the oasis: damp sand, then grass
  float kg=blend(b.x,n2*.6+n1*.4,.2)*(1.-smoothstep(.55,.7,n1)*.5);vec3 gs=mix(hex(0x5f7a35),hex(0x8a9148),smoothstep(.38,.62,n2))*(.65+.7*n3);c=mix(c,gs,kg);h=mix(h,.05+.09*n3,kg);
  float wet=1.-smoothstep(.1,.9,near+(n1-.5)*.8);c*=mix(vec3(1.),vec3(.5,.5,.47),wet);rough=mix(rough,.4,wet);
  if(mode<.5){gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),0.);return;}float H=clamp(h+.2,0.,.999)*255.;gl_FragColor=vec4(floor(H)/255.,fract(H),rough,1.);}`;

// ---------- Mesas ----------
// Flat hard rock on softer layers: rubble slopes, cliffs cut by gullies, ledges where a hard layer sticks out. wide and turn stretch it
function mesa(cx, cz, R, H, o, nu, nv, wide = 1, turn = 0) {
  const p = [], N = [], col = [], ix = [], c = new THREE.Color(), hard = y => noise(y * 9 + o, 3), layer = y => ss(.45, .6, hard(y)), ct = Math.cos(turn), st = Math.sin(turn), info = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const a = i / nu * TAU, k = j / nv, rib = 1 - Math.abs(2 * wave(a, 3.1, o + 5) - 1), fin = 1 - Math.abs(2 * wave(a, 8, o + 25) - 1), plan = .84 + .5 * (wave(a, 1.3, o) - .5) * 2.1, low = 1 - .34 * ss(.56, .66, wave(a, 1.2, o + 70));   // part of the top has broken off lower down
     let r, y, g = 0;
    if (k < .24) { const q = k / .24; r = mix(1.06 + .1 * rib, .7, q ** .8); y = .3 * q ** 1.25 * (.85 + .3 * rib); }
    else if (k < .86) { const q = (k - .24) / .62; y = mix(.3 * (.85 + .3 * rib), low, q); g = ss(.55, .98, rib) * .13 + ss(.6, 1, fin) * .045; r = .7 - .13 * q + .045 * layer(y) - g * (1 - .25 * q); if (q > .93) r -= .02 * ((q - .93) / .07) ** 2; }
    else { const q = (k - .86) / .14; g = ss(.55, .98, rib) * .13 + ss(.6, 1, fin) * .045; r = (.57 + .045 * layer(1) - g * .75 - .02) * (1 - q); y = mix(low, 1, ss(.3, .42, q)) + .035 * ss(0, .4, q) * noise(a * 2 + o, q * 3); }
    r *= plan * R * (1 + .05 * (noise(i * .37, y * 14 + o) - .5)); const lx = Math.cos(a) * r * wide, lz = Math.sin(a) * r; p.push(cx + lx * ct - lz * st, y * H - .15, cz + lx * st + lz * ct); info.push([a, k, y, g]);
  }
  const at = (i, j) => (clamp(j, 0, nv) * nu + (i + nu) % nu) * 3; for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const l = at(i - 1, j), q = at(i + 1, j), d = at(i, j - 1), u = at(i, j + 1), ax = p[q] - p[l], ay = p[q + 1] - p[l + 1], az = p[q + 2] - p[l + 2], bx = p[u] - p[d], by = p[u + 1] - p[d + 1], bz = p[u + 2] - p[d + 2]; let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const len = Math.hypot(nx, ny, nz); if (len < 1e-6) { nx = 0; ny = 1; nz = 0; } else { nx /= len; ny /= len; nz /= len; } N.push(nx, ny, nz);
    const [a, k, y, g] = info[j * nu + i], lie = y + .025 * (wave(a, 1.5, o + 60) - .5), b1 = noise(lie * 17 + o, 11), b2 = noise(lie * 46 + o, 17); c.set(0xc79c69).lerp(D.set(0x9d7350), ss(.38, .6, b1)).lerp(D.set(0xe2caa0), ss(.6, .72, b2) * .75).lerp(D.set(0x7d6450), ss(.32, .22, b2) * .55);
    if (k >= .24 && k < .86) c.lerp(D.set(0x5a4638), ss(.55, .8, wave(a, 13, o + 90)) * ss(.35, .9, y) * .5).multiplyScalar(1 - 2.6 * g); else if (k < .24) c.lerp(D.set(0xb99768), .8 - 2 * k).multiplyScalar(.86 + .3 * wave(a, 9, o)); else c.lerp(D.set(0xcdb080), .75); col.push(c.r, c.g, c.b); if (j < nv) { const A = j * nu + i, B = j * nu + (i + 1) % nu; ix.push(A, A + nu, B, B, A + nu, B + nu); }
  }
  const G = new THREE.BufferGeometry(); for (const [n, a] of [['position', p], ['normal', N], ['color', col]]) G.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); G.setIndex(ix); return G;
}

// ---------- Plants and stones ----------
// ring: 0 in the battle, 1 beside it, 2 far away
function grow(look, [x0, x1, z0, z1], ring, big) {
  const lists = { palm: [], shrub: [], rock: [], tuft: [] }, sage = [C(0x7d8757), C(0x8f9464), C(0x667647)], stone = [C(0xb0906a), C(0x937452), C(0xc4a77c)], straw = [C(0xb9a566), C(0xa39a58)], leaf = [C(0x8fae55), C(0x7b9c49), C(0xa3b765)];
  for (const [gap, r] of [[.95, 0], [2, 1], [3.4, 2]]) for (let z = z0; z < z1; z += gap) for (let x = x0; x < x1; x += gap) {
    const px = x + between(-.55, .55) * gap, pz = z + between(-.55, .55) * gap; if (ring(px, pz) !== r) continue; const s = look(px, pz), k = rnd(), far = r ? big * (r > 1 ? 1.4 : 1) : 1; if (s.near < .1) { if (s.near > -.5 && k < .5) lists.tuft.push([px, LEVEL - .1, pz, between(.6, 1), leaf[1], rnd() * TAU]); continue; }
    if (s.near < 6 && s.pad < .3 && k < .34 * ss(6, 1.5, s.near)) { if (k < .1) lists.palm.push([px, s.y - .05, pz, between(1.3, 2.4) * (r ? 1.5 * big : 1), pick(leaf), rnd() * TAU]); else (k < .17 ? lists.shrub : lists.tuft).push([px, s.y - .04, pz, between(.35, .75) * far, pick(leaf), rnd() * TAU]); continue; }
    if (s.pad > .2) continue; const clump = fbm(px * .22 + 8, pz * .22);
    if (s.flow > .15 && s.flow < .95 && k < .3 * ss(.45, .6, clump)) lists[k < .1 ? 'shrub' : 'tuft'].push([px, s.y - .04, pz, between(.35, .8) * far, pick(k < .1 ? sage : straw), rnd() * TAU, .8]);
    else if (k > .997 - .1 * s.vent * (1 - s.cup * .5) - .025 * s.cup - .02 * s.flow) lists.rock.push([px, s.y - .05, pz, Math.min(.16 + 1.2 * rnd() ** 3 * (.4 + s.foot), r ? 9 : .95) * (r ? far : 1), pick(stone), rnd() * TAU]);
    else if (k < .012 && s.sand < .3) lists[k < .004 ? 'shrub' : 'tuft'].push([px, s.y - .04, pz, between(.3, .6) * far, pick(k < .004 ? sage : straw), rnd() * TAU, .8]);
  }
  return lists;
}

// ---------- Putting it together ----------
function build(renderer, marks, box, ring, fade, big) {
  const group = new THREE.Group(), clock = { value: 0 }, drift = [t => { clock.value = t; }], towers = [], land = ground(renderer, survey(marks), box, 1, clock, BAKE); group.add(land.m, haze(land.read, box, clock, STORM)); if (marks.pools.length) group.add(river(land.shore, land.rect, clock, box, WATER));
  for (const [x, z, R, H, wide, turn] of marks.mesas) { const near = fade && !ring(x, z), o = between(1, 90), m = new THREE.Mesh(mesa(x, z, R, H, o, near ? 120 : 200, near ? 64 : 80, wide, turn), grainy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }), fade ? .3 : .1, .5)); m.castShadow = m.receiveShadow = true; group.add(m); if (near) { const last = towers.find(t => Math.hypot(t.x - x, t.z - z) < 6); if (last) last.mats.push(m.material); else towers.push({ x, z, h: H, mats: [m.material], seen: 1 }); } }
  for (const [x, y, z, size, strength = .2] of marks.dust) drift.push(smoke(group, x, y, z, { n: 8, spread: size, rise: size * .15, drift: size * 2, size: size * .8, strength, colors: [0xe2c893, 0xcfae76] }));
  for (const [x, z] of marks.storms) drift.push(billows(group, x, z, DUST));
  plant(group, grow(land.read, box, ring, big)); const bed = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2).translate(0, -.75, 0), new THREE.MeshStandardMaterial({ color: 0xcdb284, roughness: 1 })); group.add(bed); if (marks.pads.length) pads(group, marks.pads.map(([x, z]) => ({ x, z }))); drift.forEach(f => f(0)); return { group, towers, drift };
}
export function battleDunes(renderer, b, at) {
  reseed(shuffle(b, 7)); const w = b.cols * T / 2, h = b.rows * T / 2, o = at(0, 0), on = (c, r) => c >= 0 && r >= 0 && c < b.cols && r < b.rows, out2 = (x, z) => Math.max(Math.abs(x) - w, Math.abs(z) - h), marks = { mesas: [], pads: [], storms: [], long: 19, dust: [[-w - 34, 5, -30, 15], [w + 30, 5, -40, 16], [-10, 5, -h - 30, 16]],
    line: null, pools: [],   // the dry river passes the oasis and the mesa on the left edge
    tile: (x, z) => { const c = Math.round((x - o.x) / T), r = Math.round((z - o.z) / T); return [c, r, o.x + c * T, o.z + r * T]; }, stormy: (c, r) => on(c, r) ? b.terrain[c + ',' + r] === 'sand' : false, swell: (x, z) => .62 + 3 * ss(4, 45, out2(x, z)) };   // dunes in the battle stay below the ship rings
  for (const k in b.terrain) { const [c, r] = k.split(',').map(Number), { x, z } = at(c, r); if (b.terrain[k] === 'rock') { const R = between(4.6, 5.2), H = between(9.5, 13), a = rnd() * TAU, one = rnd() < .6; marks.mesas.push([x, z, R, H, one ? .86 : between(.95, 1.1), a]); if (one) marks.mesas.push([x + Math.cos(a) * 3.5, z + Math.sin(a) * 3.5, 1.9, H * between(.45, .7), 1, 0]); } if (b.terrain[k] === 'sand') marks.storms.push([x, z]); if (b.terrain[k] === 'supply') marks.pads.push([x, z]); }
  // the pools lie round the landing pad, and the dry river passes them
  const way = flipped(b) ? -1 : 1, [px, pz] = marks.pads[0] ?? [0, 0], spring = [px, pz + 8.5]; if (marks.pads.length) marks.pools.push([px - 8 * way, pz + 7.5, px + 8 * way, pz + 8, 2], [px + 8 * way, pz + 8, px + 11 * way, pz + 3, 1.5]);
  marks.line = flow(b, at, x => 8.5 - 14 * ss(-36, -55, x) + 1.8 * Math.sin(x * .09) + ss(66, 95, Math.abs(x)) * 12 * Math.sin(x * .05), { off: { rock: 8, supply: 7 }, pull: [spring[0] * way, spring[1]] });
  marks.mesas.push([-98, -50, 15, 20, 1.5, .4], [-118, 26, 18, 23, 1.3, 1.9], [98, -62, 16, 22, 1.4, 2.6], [112, 20, 15, 19, 1.5, 1.2], [-40, -96, 14, 18, 1.7, .1], [26, -104, 17, 23, 1.5, 2.9], [64, -100, 9, 20, 1, 0]);
  const ring = (x, z) => { const d = out2(x, z); return d < 2 ? 0 : d < 40 ? 1 : 2; }, out = build(renderer, marks, [-w - 110, w + 110, -h - 110, h + 80], ring, true, 1); grid(out.group, b, ...(b.time === 'night' ? [0xffffff] : [0x26364a, .5])); return out;
}
// Below and behind the ships in an attack scene: a sea of dunes, mesas at every distance, and a storm coming in between them
export function dunesVista(renderer) {
  reseed(11); const marks = { pads: [], pools: [], storms: [], long: 26, dust: [[-60, 5, -112, 30, .34], [10, 5, -120, 34, .34], [70, 5, -104, 28, .3], [-20, 2, -60, 18, .12]], line: x => -30 + 10 * Math.sin(x * .04 + .6) + 4 * Math.sin(x * .11), tile: (x, z) => { const c = Math.round(x / T), r = Math.round(z / T); return [c, r, c * T, r * T]; }, stormy: (c, r) => r < -4 && fbm(c * .42 + 14, r * .42 + 2) > .6, swell: () => 3.4,
    mesas: [[-46, -76, 15, 20, 1.5, .3], [-24, -84, 6, 17, 1, 0], [20, -98, 17, 23, 1.7, 2.9], [50, -80, 11, 19, 1.2, 1], [62, -88, 5, 16, 1, 0], [92, -104, 20, 25, 1.5, .5], [-92, -104, 20, 25, 1.6, 2.7], [-8, -134, 20, 27, 1.8, .1], [56, -136, 18, 27, 1.4, .2]] };
  const { group, drift } = build(renderer, marks, [-135, 135, -150, 45], (x, z) => z > -75 ? 1 : 2, false, 1.15); group.scale.setScalar(13); group.position.y = -210; group.userData.moving = drift; return group;
}
