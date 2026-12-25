// The tundra: one wind explains everything. It sweeps the frozen river and the rises bare, combs the snow into long low ridges, and piles it up behind the peaks.
// Cold air sinks, so the freezing mist lies in hollows over blue ice. For the battle map and for the attack scenes.
import * as THREE from 'three';
import { DECK, pads } from './city.js';
import { grid } from './wilds.js';
import { T, TAU, WIND, C, NOISE, reseed, rnd, between, pick, clamp, ss, mix, noise, fbm, haze, grainy, ground, LEVEL, massif, range, plant, smoke, shuffle, flow } from './nature.js';

// ---------- The lie of the land ----------
// marks: { peaks: [x, z, radius, height], pads: [x, z], line(x): the middle of the river, tile(x, z): [c, r, x, z], cold(c, r): is that tile a hollow }
function survey({ peaks, pads: spots, line, tile, cold }) {
  return (x, z) => {
    const mid = line(x), rag = fbm(x * .3 + 20, z * .3) - .5; let near = Math.abs(z - mid) / Math.hypot(1, line(x + 1) - mid) - 2.7 - 1.5 * noise(x * .07, 3) + rag * 2.4, foot = 0, lee = 0, pad = 0;
    for (const [a, b, R] of peaks) { const dx = x - a, dz = z - b, d = Math.hypot(dx, dz); near = Math.max(near, R * .95 - d); const along = (dx * WIND[0] + dz * WIND[1]) / R, over = Math.abs(dx * WIND[1] - dz * WIND[0]) / R; foot = Math.max(foot, ss(R * 1.6, R * .8, d + rag * R * 1.1)); if (along > 0) lee = Math.max(lee, ss(2.7, .9, along) * ss(1.05, .35, over + .22 * along + rag * .5)); }
    for (const [a, b] of spots) { const d = Math.hypot(x - a, z - b); near = Math.max(near, 6 - d); pad = Math.max(pad, ss(6, 4.6, d)); }
    // a hollow covers its tiles, but its edge wanders over the lines between them
    const wx = x + 11 * (fbm(x * .17 + 31, z * .17, 3) - .5) + rag * 2, wz = z + 11 * (fbm(x * .17 + 5, z * .17 + 66, 3) - .5) - rag * 2, [c, r, tx, tz] = tile(wx, wz), dx = wx - tx, dz = wz - tz, over = (d, s) => clamp((5 + 1.7 - Math.abs(d - s * T)) / 3.4); let cover = 0; for (const i of [0, dx < 0 ? -1 : 1]) for (const j of [0, dz < 0 ? -1 : 1]) if (cold(c + i, r + j)) cover += over(dx, i) * over(dz, j);
    const cup = ss(.3, .6, cover + rag * .25) * ss(-.5, 1.5, near) * (1 - pad) * (1 - foot), rise = fbm(x * .06 + 50, z * .06), bare = ss(.52, .64, rise + rag * .1) * ss(1.5, 5, near) * (1 - lee) * (1 - cup) * (1 - pad), wood = ss(.52, .62, fbm(x * .06 + 12, z * .06 + 3)) * ss(1.5, 4, near) * (1 - foot) * (1 - cup) * (1 - pad) * (1 - ss(.3, .7, lee)) * (1 - bare * .7);
    const y = near < 0 ? LEVEL : LEVEL + .34 * ss(0, 1.8, near) + ss(.8, 5, near) * .3 * noise((x * WIND[0] + z * WIND[1]) * .08, (x * WIND[1] - z * WIND[0]) * .3) + .22 * lee; return { near, ash: cup, flow: bare, vent: Math.max(lee, foot * .8) * (1 - pad), veg: wood, y: mix(mix(y, -.28, cup), .1, pad), pad, cup };
  };
}
// a: near the river ice, hollow, bare ground, drift. b: trees, height
const BAKE = /* glsl */`
varying vec4 a;varying vec2 b,p;uniform float mode;${NOISE}
vec3 hex(int h){vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.;return pow(c,vec3(2.2));}
float blend(float k,float n,float w){return smoothstep(.5-w,.5+w,k+(n-.5)*.75*step(.001,k)*step(k,.999));}
float split(vec2 q,float w){return 1.-smoothstep(0.,w,cracks(q));}
void main(){
  float n0=fbm(p*.09),n1=fbm(p*.4+9.),n2=fbm(p*1.7+3.),n3=fbm(p*6.),near=a.x,h,rough=.86;vec2 w=vec2(dot(p,vec2(.86,-.5)),dot(p,vec2(.5,.86)));w.y+=1.6*n1;
  // snow combed by the wind: long ridges, bright on the crest and blue between, smooth in the drifts
  float comb=fbm(vec2(w.x*.16,w.y*.95)),fine=fbm(vec2(w.x*.6,w.y*3.6)+20.),calm=smoothstep(.2,.8,a.w);comb=mix(comb,.62,calm*.8);
  vec3 c=mix(hex(0xb4c4d4),hex(0xe6ebf0),smoothstep(.34,.62,comb));c=mix(c,hex(0xa9bccf),smoothstep(.56,.72,n0)*.35*(1.-calm));c*=(.9+.2*fine*(1.-calm*.6))*(.95+.1*n3);h=.26*smoothstep(.3,.7,comb)+.07*fine*(1.-calm);
  // rises swept clean: stones, dry grass and lichen, with snow left in long tails behind each stone
  float kb=blend(a.z,n2*.4+comb*.6,.16);float s1=cracks(p*1.3+.5*n2);vec3 g=mix(hex(0x8b8770),hex(0x6b6f66),smoothstep(.4,.6,n1));g=mix(g,hex(0x9b8f63),smoothstep(.52,.66,n2)*.7);g=mix(g,hex(0x86898b)*(.8+.4*hash(floor(p*2.2))),smoothstep(.1,.2,s1)*smoothstep(.5,.6,fbm(p*.7+70.)));g*=.7+.6*n3;g=mix(g,hex(0xd9e1e8),smoothstep(.52,.6,fine*.6+comb*.4));c=mix(c,g,kb);h=mix(h,.08+.07*n3,kb);
  c=mix(c,mix(hex(0x8f9c98),hex(0xc6d2da),smoothstep(.4,.6,n2)),blend(b.x,n2,.2)*.6);
  // river ice: deep and clear in the middle, milky at the banks, long splits and fine ones, snow blown across it
  float ki=smoothstep(.25,-.1,near+(n1-.5)*.7);vec3 ice=mix(hex(0x8fb9cb),hex(0x3f7f9f),smoothstep(-.3,-2.6,near+(n1-.5)*2.));ice=mix(ice,hex(0x2c6484),smoothstep(.5,.7,n1)*.6);vec2 q=p+1.3*(vec2(n1,n0)-.5);float big=split(q*.23+4.,.022),small=split(q*.75+vec2(n2*.3),.03);ice+=vec3(.36,.42,.44)*(big*.9+small*.4*smoothstep(.4,.6,n1));ice*=.88+.24*n2;
  float dust=smoothstep(.5,.63,fbm(vec2(w.x*.13,w.y*.75)+60.)+.1*(fine-.5)+.12*smoothstep(-1.4,0.,near));ice=mix(ice,hex(0xd8e3ec),dust*.85);c=mix(c,ice,ki);h=mix(h,.1+.05*dust-.05*big,ki);rough=mix(rough,mix(.22,.85,dust),ki);
  // hollows: pale blue ice split into plates, furred with frost towards the edge
  float kh=blend(a.y,n1*.6+n2*.4,.14);float pl=cracks(p*.62+.7*vec2(n1,n2));vec3 fr=mix(hex(0x2f7396),hex(0x5b9dbb),smoothstep(.35,.65,n1));fr=mix(fr,hex(0xbfdcea),(1.-smoothstep(.01,.07,pl))*.8);fr=mix(fr,hex(0xc9dde8),smoothstep(.52,.68,n2)*.35);fr=mix(fr,hex(0xdbe7ef),smoothstep(.75,.5,a.y)*.6);fr*=.88+.24*n3;c=mix(c,fr,kh);h=mix(h,.1*smoothstep(0.,.12,pl)+.05*n3,kh);rough=mix(rough,.45,kh);
  if(mode<.5){gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),0.);return;}float H=clamp(h+.2,0.,.999)*255.;gl_FragColor=vec4(floor(H)/255.,fract(H),rough,1.);}`;

// ---------- Peaks ----------
const D = new THREE.Color();
// Dark rock where it is steepest, old blue ice hanging on the walls, snow wherever it can lie and most of all out of the wind
const icy = (H, R) => (c, x, y, z, [nx, ny, nz]) => {
  const f = 5.6 / R, m = fbm(x * .55 * f, z * .55 * f), k = y / H, big = ss(8, 20, R), bed = noise((y * 2.1 + x * .6 - z * .3) * f + 2 * m, 4), lee = nx * WIND[0] + nz * WIND[1]; c.set(0x6f7a86).lerp(D.set(0x464e5a), ss(.35, .65, bed)); c.lerp(D.set(0x8a8478), ss(.56, .72, fbm(x * .3 * f + 30, z * .3 * f)) * .4);
  c.lerp(D.set(0x7fb4d2).lerp(D2.set(0xb9dcec), ss(.4, .6, noise(x * 1.4 * f, y * .5 * f + z * 1.4 * f))), ss(.46, .6, fbm(x * .42 * f + 9, z * .42 * f + y * .12 * f) + .12 * lee) * .85); c.lerp(D.set(0xe9f0f6), Math.max(ss(.36 + .27 * big, .54 + .27 * big, ny + (m - .5) * .5 + .14 * lee), ss(.22, .05, k) * .85));
}, D2 = new THREE.Color();

// Thin sheets of mist. The ship rings lie between the third and the last, faint one. It stays cool in golden light
const MIST = { color: 0xeaf4fb, sheets: [[.3, .34], [.62, .34], [.92, .34], [1.7, .2]], speed: 1, tone: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.96,1.06)*(dot(diffuseColor.rgb,vec3(.3,.5,.2))+.05),.7)*(.8+.3*n);' };

// ---------- Trees, stones and broken ice ----------
// top(x, z) is the most a tree may rise there. ring: 0 in the battle, 1 beside it, 2 far away
function grow(look, high, [x0, x1, z0, z1], ring, top, big) {
  const lists = { pine: [], snow: [], rock: [], tuft: [], floe: [], needles: [] }, fir = [C(0x33504a), C(0x3f5c50), C(0x4a6455)], stone = [C(0x7c848c), C(0x646c75), C(0x949a9c)], ice = [C(0x86bfdb), C(0xa9d6e8), C(0x62a4c8)], straw = [C(0xa89c6a), C(0x8f8a63)], white = C(0xe4ebf2);
  for (const [gap, r] of [[.95, 0], [1.9, 1], [3.1, 2]]) for (let z = z0; z < z1; z += gap) for (let x = x0; x < x1; x += gap) {
    const px = x + between(-.55, .55) * gap, pz = z + between(-.55, .55) * gap; if (ring(px, pz) !== r) continue; const s = look(px, pz), k = rnd(), far = r ? big * (r > 1 ? 1.35 : 1) : 1; if (s.pad > .2 || s.vent > .3 && high(px, pz) > .15) continue;
    if (s.veg > .25 && k < .2 + s.veg * .6) { const wide = r ? 1.15 : between(1.35, 1.75), h = Math.min(top(px, pz) - s.y, between(.62, 1.05) * (r ? 2.3 * far : 1) * (.7 + .3 * s.veg)) * wide, turn = rnd() * TAU; if (h > .25) { lists.pine.push([px, s.y - .05, pz, h, pick(fir).clone().multiplyScalar(between(.85, 1.3)), turn, 1 / wide]); if (r < 2) lists.snow.push([px + WIND[0] * .035 * h, s.y - .05, pz + WIND[1] * .035 * h, h, white, turn, 1 / wide]); } }
    else if (s.cup > .12) { if (k < (s.cup < .85 ? .5 : .03) * (fbm(px * .35, pz * .35) > .44 ? 1 : .25)) lists.needles.push([px, s.y - .05, pz, between(.45, 1) * (r ? far * 1.3 : 1), pick(ice), rnd() * TAU, between(.7, 1.1)]); }
    else if (Math.abs(s.near + .1) < .8 && r < 2 && k < .3 && fbm(px * .16 + 4, pz * .16) > .5) lists.floe.push([px, Math.max(s.y, LEVEL) - .02, pz, between(.4, 1) * far, pick(ice), rnd() * TAU, between(.7, 1.1)]);
    else if (s.near > .5 && k < .004 + .06 * s.flow + .05 * s.vent * (1 - s.vent)) lists.rock.push([px, s.y - .05, pz, Math.min(.18 + rnd() ** 3 * 1.1, r ? 9 : .9) * (r ? far : 1), pick(stone), rnd() * TAU]);
    else if (r < 2 && s.flow > .4 && k > .82) lists.tuft.push([px, s.y - .02, pz, between(.3, .6) * (r ? 1.5 : 1), pick(straw), rnd() * TAU]);
  }
  return lists;
}

// ---------- Putting it together ----------
function build(renderer, marks, box, ring, top, fade, big) {
  const group = new THREE.Group(), clock = { value: 0 }, drift = [t => { clock.value = t; }], towers = [], land = ground(renderer, survey(marks), box, 1, clock, BAKE); group.add(land.m, haze(land.read, box, clock, MIST));
  const add = g => { const m = new THREE.Mesh(g, grainy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide }), fade ? .24 : .09, .4)); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  range(add, marks.peaks, fade && ring, icy, towers); plant(group, grow(land.read, massif(marks.peaks), box, ring, top, big));
  for (const [x, y, z, size] of marks.cloud) drift.push(smoke(group, x, y, z, { n: 7, spread: size, rise: size * .1, drift: size * 1.6, size: size * .75, strength: .24, colors: [0xf4f8fc, 0xe0eaf3] }));
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2).translate(0, -.75, 0), new THREE.MeshStandardMaterial({ color: 0xc9d5e0, roughness: 1 })); group.add(bed); if (marks.pads.length) pads(group, marks.pads.map(([x, z]) => ({ x, z }))); drift.forEach(f => f(0)); return { group, towers, drift };
}
export function battleTundra(renderer, b, at) {
  reseed(shuffle(b, 7)); const w = b.cols * T / 2, h = b.rows * T / 2, o = at(0, 0), on = (c, r) => c >= 0 && r >= 0 && c < b.cols && r < b.rows, marks = { peaks: [], pads: [], cloud: [[-w - 34, 9, -30, 15], [w + 36, 9, -44, 16], [-10, 9, -h - 34, 16]],
    line: flow(b, at, x => -15.5 + 11 * ss(-42, -57, x) + 1.2 * Math.sin(x * .13) + ss(66, 95, Math.abs(x)) * 10 * Math.sin(x * .05), { off: { rock: 9, mist: 8, supply: 8 } }),   // passes the peak on the left edge and the hollows in the middle
    tile: (x, z) => { const c = Math.round((x - o.x) / T), r = Math.round((z - o.z) / T); return [c, r, o.x + c * T, o.z + r * T]; }, cold: (c, r) => on(c, r) ? b.terrain[c + ',' + r] === 'mist' : fbm(c * .4 + 4, r * .4 + 9) > .62 };
  for (const k in b.terrain) { const [c, r] = k.split(',').map(Number), { x, z } = at(c, r); if (b.terrain[k] === 'rock') marks.peaks.push([x + between(-.3, .3), z + between(-.3, .3), between(5.6, 6), between(11, 15)]); if (b.terrain[k] === 'supply') marks.pads.push([x, z]); }
  marks.peaks.push([-96, -56, 20, 24], [-124, -30, 22, 26], [-92, 44, 16, 17], [96, -60, 19, 25], [124, -44, 22, 26], [94, 40, 17, 19], [122, 62, 21, 24], [-54, -94, 19, 21], [-14, -104, 21, 25], [32, -98, 18, 20], [68, -104, 20, 25]);
  const out2 = (x, z) => Math.max(Math.abs(x) - w, Math.abs(z) - h), ring = (x, z) => { const d = out2(x, z); return d < 2 ? 0 : d < 40 ? 1 : 2; }, top = (x, z) => DECK - .05 + .6 * Math.max(0, out2(x, z) - 2);
  const out = build(renderer, marks, [-w - 110, w + 110, -h - 110, h + 80], ring, top, true, 1); grid(out.group, b, ...(b.time === 'night' ? [0xffffff] : [0x26364a, .6])); return out;
}
// Below and behind the ships in an attack scene: a frozen river leads across the plain to a wall of ice peaks
export function tundraVista(renderer) {
  reseed(11); const marks = { pads: [], cloud: [[-40, 9, -84, 20], [26, 10, -96, 24], [74, 8, -80, 20]], line: x => -46 - 14 * Math.sin(x * .04 + .4) + 5 * Math.sin(x * .11), tile: (x, z) => { const c = Math.round(x / T), r = Math.round(z / T); return [c, r, c * T, r * T]; }, cold: (c, r) => fbm(c * .42 + 14, r * .42 + 2) > .57,
    peaks: [[-66, -88, 25, 22], [-34, -112, 27, 27], [6, -106, 22, 19], [38, -98, 26, 25], [78, -92, 25, 21], [-104, -104, 30, 26], [108, -114, 31, 28], [-6, -138, 28, 29], [-62, -138, 30, 30], [62, -138, 30, 31]] };
  const { group, drift } = build(renderer, marks, [-135, 135, -150, 45], (x, z) => z > -75 ? 1 : 2, () => 9, false, 1.15); group.scale.setScalar(13); group.position.y = -210; group.userData.moving = drift; return group;
}
