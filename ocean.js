// The open sea in a storm: one swell explains everything. Long waves roll in with the wind and break where they grow too steep; they burst on the sea stacks and
// leave calm water behind them; and under a squall the rain beats the waves flat and dark. For the battle map and for the attack scenes.
import * as THREE from 'three';
import { pads } from './city.js';
import { grid } from './wilds.js';
import { ripples } from './port.js';
import { T, TAU, WIND, C, reseed, rnd, between, pick, clamp, ss, mix, noise, fbm, wave, specks, patch, grainy, haze, billows, plant, smoke, shuffle } from './nature.js';

const SEA = -.3, SHROUD = { color: 0x5d6d77, sheets: [[.5, .3], [.9, .26], [2, .16]], speed: 4, tone: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.96,1.06)*(dot(diffuseColor.rgb,vec3(.3,.5,.2))+.035),.8)*(.6+.8*n);' }, CLOUD = { n: 9, low: 0x36424b, top: 0x8d9ba4, strength: .62, own: true };   // rain clouds keep their own grey: tinted by the hour they were brown in the evening and could not be seen at night
// ---------- The lie of the sea ----------
// marks: { stacks: [x, z, R, H], rocks: [x, z, r], pads, tile, squall(c, r) }. near: how far the closest rock is; lee: calm water behind it; cup: squall
function survey({ stacks, rocks, pads: spots, tile, squall }) {
  return (x, z) => {
    const rag = fbm(x * .4 + 20, z * .4) - .5; let near = 40, lee = 0; for (const [a, b, R] of rocks) { const dx = x - a, dz = z - b; if (Math.abs(dx) < 5 && Math.abs(dz) < 5) near = Math.min(near, Math.hypot(dx, dz) - R + rag * R); } for (const [a, b, R] of stacks) { const dx = x - a, dz = z - b; near = Math.min(near, Math.hypot(dx, dz) - R + rag * Math.min(R, 2)); if (R < 1.4) continue; const along = (dx * WIND[0] + dz * WIND[1]) / R, over = Math.abs(dx * WIND[1] - dz * WIND[0]) / R; if (along > 0) lee = Math.max(lee, ss(5.5, 1.2, along) * ss(1.25, .5, over - .08 * along + rag * .4)); }
    for (const [a, b] of spots) near = Math.min(near, Math.hypot(x - a, z - b) - 4.2);
    // a squall covers its tiles, but its edge wanders over the lines between them
    const wx = x + 9 * (fbm(x * .17 + 31, z * .17, 3) - .5), wz = z + 9 * (fbm(x * .17 + 5, z * .17 + 66, 3) - .5), [c, r, tx, tz] = tile(wx, wz), dx = wx - tx, dz = wz - tz, over = (d, s) => clamp((5 + 2 - Math.abs(d - s * T)) / 4); let cover = 0; for (const i of [0, dx < 0 ? -1 : 1]) for (const j of [0, dz < 0 ? -1 : 1]) if (squall(c + i, r + j)) cover += over(dx, i) * over(dz, j);
    return { near, lee, cup: ss(.25, .7, cover + rag * .2) };
  };
}
// Height of the swell, 0 to 1: three trains of waves, close to the wind's direction, that come in groups. Worked out at each point of the grid, not for every pixel, which halved the frame rate
const SWELL = /* glsl */`uniform float clock,span;uniform vec4 calm;uniform vec2 tall;
float crest(float a){return pow(.5+.5*sin(a),1.7);}
float swell(vec2 p){vec2 w=vec2(dot(p,vec2(.86,-.5)),dot(p,vec2(.5,.86)))/span;float t=clock*.8;float bend=1.1*sin(w.y*.19+w.x*.05)+.6*sin(w.y*.43+2.);
  float a=crest(w.x*.58+bend-t),b=crest(w.x*.83+w.y*.36+.7*sin(w.y*.31-w.x*.12)-t*1.24+1.7),c=crest(w.x*1.37-w.y*.62+.8*sin(w.x*.21+w.y*.27)-t*1.6+4.);return a*(.38+.2*sin(w.y*.13+w.x*.09))+b*(.28+.14*sin(w.x*.17-w.y*.11+1.))+c*.16;}
float rise(vec2 p){vec2 o=max(abs(p-calm.xy)-calm.zw,0.);return mix(tall.x,tall.y,smoothstep(0.,50.,length(o)));}`;
function sea(facts, rect, clock, { span, tall, calm, mid }) {
  const n = 300, g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), a = g.attributes.position, far = u => 150 * u + 750 * u ** 7; for (let i = 0; i < a.count; i++) a.setXYZ(i, far(a.getX(i)), SEA, far(a.getZ(i)) + mid);   // fine in the middle, coarse towards the horizon
  const uniforms = { facts: { value: facts }, box: { value: rect }, speck: { value: specks() }, waves: { value: ripples() }, clock, span: { value: span }, tall: { value: new THREE.Vector2(...tall) }, calm: { value: new THREE.Vector4(...calm) } }, m = patch(new THREE.MeshStandardMaterial({ roughness: .2 }), uniforms, {
    head: `uniform sampler2D facts,speck,waves;uniform vec4 box;uniform float clock,span;varying vec3 vSea;float foam,rain,sharp;vec2 slant;vec2 turn(vec2 p){return vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y);}float web(float n){return smoothstep(.8,.97,1.-abs(2.*n-1.)*1.6);}`,
    color: `vec2 p=vAt.xz,at=(p-box.xy)/box.zw,ed=min(at,1.-at)*box.zw;float inn=smoothstep(0.,14.,min(ed.x,ed.y));vec4 f=texture2D(facts,at);float d=mix(40.,f.r,inn),lee=f.g*inn;rain=f.b*inn;
      vec2 w=vec2(dot(p,vec2(.86,-.5)),dot(p,vec2(.5,.86)))/span;float px=length(fwidth(p))/span;sharp=smoothstep(2.2,.3,px);
      vec3 s1=texture2D(speck,w*vec2(.05,.028)-vec2(clock*.006,0.)).rgb,s2=texture2D(speck,turn(w)*.085-clock*.004).rgb,s3=texture2D(speck,w*vec2(.011,.05)+vec2(-clock*.003,.3)).rgb,s4=texture2D(speck,turn(w)*.21+clock*.003).rgb;
      float quiet=(1.-.65*lee)*(1.-.55*rain),h=vSea.x;slant=vSea.yz*quiet;
      vec3 c=mix(vec3(.018,.085,.115),vec3(.045,.175,.20),smoothstep(.2,.75,h));c=mix(c,vec3(.09,.31,.31),smoothstep(.6,1.,h)*smoothstep(.35,.6,s1.g)*quiet*.8);c*=.8+.45*s1.r;
      c=mix(c,vec3(.07,.30,.30),smoothstep(5.,.5,d+(s1.g-.5)*4.)*.75);c=mix(c,c*vec3(.62,.66,.7)+vec3(.006,.012,.016),rain*.85);c=mix(c,c*1.15+vec3(.008,.02,.022),lee*.6);
      // foam: caps on the steepest crests, a web left behind them, long streaks down the wind, and surf round every rock
      float cap=smoothstep(.74,.92,h+(s2.g-.5)*.34+(s1.r-.5)*.25)*smoothstep(.36,.56,s2.b*.5+s4.g*.5),lace=web(s2.g)*smoothstep(.48,.75,h*.5+s1.g*.5)*.34+web(s4.r)*smoothstep(.6,.85,h)*.2,lines=web(s3.g)*smoothstep(.5,.68,s1.r)*.16;
      float beat=sin(clock*.9+s1.r*9.+p.x*.3),surf=smoothstep(1.5+.7*beat,-.1,d+(s4.g-.5)*1.8)*(.5+.5*smoothstep(.35,.6,s4.b)),ring=smoothstep(.5,0.,abs(d-1.6-1.5*fract(clock*.16+s1.g*1.4))+(s4.g-.5)*.9)*(1.-fract(clock*.16+s1.g*1.4))*.6;
      foam=clamp((cap*.8+lace+lines)*quiet*mix(.55,1.,sharp)+surf+ring+lee*web(s4.g)*smoothstep(12.,3.,d)*.35,0.,1.);float drops=smoothstep(.62,.8,texture2D(speck,p*.9+vec2(floor(clock*9.)*.37,floor(clock*9.)*.61)).b)*rain*sharp;foam=max(foam,drops*.4);
      diffuseColor.rgb=mix(c,vec3(.74,.81,.83),foam);`,
    rough: 'roughnessFactor=mix(mix(.2+.12*s1.b,.5,rain),.9,foam);',
    normal: 'vec3 w1=texture2D(waves,w*.06+vec2(-clock*.012,0.)).xyz*2.-1.,w2=texture2D(waves,turn(w)*.13-vec2(clock*.015,0.)).xyz*2.-1.;vec2 fine=(w1.xy*.45+w2.xy*.35)*(.28+.3*s1.r)*mix(.3,1.,sharp)*quiet;fine+=(texture2D(speck,p*.7+floor(clock*9.)*.23).gb-.5)*rain*.35*sharp;normal=normalize(normal-(viewMatrix*vec4(slant.x+fine.x,0.,slant.y+fine.y,0.)).xyz);' });
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = s => { was(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform sampler2D facts;uniform vec4 box;varying vec3 vSea;' + SWELL).replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec2 at=(position.xz-box.xy)/box.zw;vec4 f=texture2D(facts,clamp(at,0.,1.));float in1=step(0.,min(min(at.x,at.y),min(1.-at.x,1.-at.y)));vec2 p=position.xz;float h=swell(p),k=rise(p),e=.25*span;vSea=vec3(h,vec2(swell(p+vec2(e,0.))-h,swell(p+vec2(0.,e))-h)/e*k);transformed.y+=k*(h-.45)*(1.-(.65*f.g+.35*f.b)*in1);}'); }; m.customProgramCacheKey = () => key + 'swell';
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; o.renderOrder = -2; m.dispose = () => facts.dispose(); return o;
}

// ---------- Sea stacks ----------
// What the waves have left of a cliff: tilted layers, gullies, a notch cut at the waterline, black weed below and grass and birds on top
const D = new THREE.Color();
function stack(cx, cz, R, H, o, nu, nv, tops) {
  const p = [], N = [], col = [], ix = [], info = [], c = new THREE.Color(), lean = [between(-.06, .06), between(-.06, .06)], tilt = between(.12, .3), way = rnd() * TAU, dip = between(.1, .25), dipway = rnd() * TAU, layer = y => ss(.42, .6, noise(y * 1.35 + o, 3));
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const a = i / nu * TAU, k = j / nv, ca = Math.cos(a), sa = Math.sin(a), rib = 1 - Math.abs(2 * wave(a, 2.7, o + 5) - 1), fin = 1 - Math.abs(2 * wave(a, 8, o + 25) - 1), plan = .68 + .64 * wave(a, 1.4, o), top = H * (1 - tilt * (.5 + .5 * Math.cos(a - way)) - .22 * ss(.55, .65, wave(a, 1.3, o + 70))), cut = ss(.55, .98, rib) * .17 + ss(.6, 1, fin) * .06; let r, y;
    if (k < .82) { const q = k / .82; y = mix(-1.4, top, q); const bed = y + dip * R * Math.cos(a - dipway); r = mix(1.02, .74, ss(0, H, y) ** .8) + .045 * layer(bed) + .04 * noise(bed * 4 + o, a * 3) - cut * (1 - .3 * q) - .13 * ss(1.3, .5, y) * ss(-.7, .1, y) + .12 * ss(-.2, -1.2, y); }
    else { const q = (k - .82) / .18, bed = top + dip * R * Math.cos(a - dipway); const edge = (.74 + .045 * layer(bed) - cut * .7 - .015) * plan; r = mix(edge, .66, ss(0, .7, q)) * (1 - q) / plan; const flat = H * (1 - tilt * (.5 + .5 * Math.cos(a - way) * (1 - q)) - .03) + .9 * (fbm(ca * r * plan * 2 + o, sa * r * plan * 2, 3) - .4); y = mix(top, flat, ss(0, .3, q)); }   // the top is one sloping meadow, whatever shape its edge has
    r *= plan * R * (1 + .05 * (noise(i * .41, y * 1.7 + o) - .5)); p.push(cx + ca * r + lean[0] * y, y, cz + sa * r + lean[1] * y); info.push([a, k, cut]);
  }
  const at = (i, j) => (clamp(j, 0, nv) * nu + (i + nu) % nu) * 3; for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const l = at(i - 1, j), q = at(i + 1, j), d = at(i, j - 1), u = at(i, j + 1), me = at(i, j), ax = p[q] - p[l], ay = p[q + 1] - p[l + 1], az = p[q + 2] - p[l + 2], bx = p[u] - p[d], by = p[u + 1] - p[d + 1], bz = p[u + 2] - p[d + 2]; let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const len = Math.hypot(nx, ny, nz); if (len < 1e-6) { nx = nz = 0; ny = 1; } else { nx /= len; ny /= len; nz /= len; } N.push(nx, ny, nz);
    const [a, k, cut] = info[j * nu + i], x = p[me], y = p[me + 1], z = p[me + 2], bed = y + dip * R * Math.cos(a - dipway), m = fbm(x * .7, z * .7 + y * .4); c.set(0x8a857a).lerp(D.set(0x5a5852), ss(.36, .62, noise(bed * 1.35 + o, 3))).lerp(D.set(0xa39a84), ss(.6, .75, noise(bed * 3.3 + o, 9)) * .6).lerp(D.set(0x77694f), ss(.55, .75, m) * .4).multiplyScalar(1 - 1.9 * cut);
    if (k < .82) c.lerp(D.set(0xd5d6cc), ss(.6, .8, wave(a, 15, o + 40)) * ss(H * .45, H * .8, y) * .55); const green = ss(.5, .75, ny) * ss(H * .4, H * .6, y); c.lerp(D.set(0x66803e).lerp(D2.set(0x8b8d4c), ss(.4, .65, m)), green * ss(.25, .4, m + .1)); c.lerp(D.set(0x3a4230), ss(1.7, .9, y + m) * .75); c.lerp(D.set(0x1f2a28), ss(.8, .2, y) * .8); col.push(c.r, c.g, c.b);
    if (k > .84 && k < .97 && ny > .7 && m > .36 && rnd() < .16) tops.push([x, y, z]); if (j < nv) { const A = j * nu + i, B = j * nu + (i + 1) % nu; ix.push(A, A + nu, B, B, A + nu, B + nu); }
  }
  const G = new THREE.BufferGeometry(); for (const [n, v] of [['position', p], ['normal', N], ['color', col]]) G.setAttribute(n, new THREE.Float32BufferAttribute(v, 3)); G.setIndex(ix); return G;
}
const D2 = new THREE.Color();

// ---------- Rain ----------
// Every drop is a short line that falls with the wind. The graphics card moves them, so there can be many
function rain(spots, clock, tall) {
  const p = [], k = []; for (const [x, z] of spots) for (let i = 0; i < 130; i++) { const a = x + between(-5.6, 5.6), b = z + between(-5.6, 5.6), h = rnd(), len = between(.7, 1.6); p.push(a, 0, b, a, len, b); k.push(h, h); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('fall', new THREE.Float32BufferAttribute(k, 1)); const m = new THREE.LineBasicMaterial({ color: 0xc9d8e0, transparent: true, opacity: .34, depthWrite: false });
  m.onBeforeCompile = s => { s.uniforms.clock = clock; s.uniforms.tall = { value: tall }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fall;uniform float clock,tall;').replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.y+=tall*fract(fall-clock*1.7*(.85+.3*fract(fall*7.)));transformed.xz+=vec2(-.86,.5)*(transformed.y-1.)*.2;'); };
  const o = new THREE.LineSegments(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}

// ---------- Putting it together ----------
function build(marks, [x0, x1, z0, z1], look, fade) {
  const group = new THREE.Group(), clock = { value: 0 }, drift = [t => { clock.value = t; }], towers = [], stone = [C(0x55564f), C(0x6b6961), C(0x474a46)], lists = { rock: [], tuft: [], shrub: [] };
  for (const [x, z, R] of marks.stacks) for (let i = 0; i < 9; i++) { const a = rnd() * TAU, r = R * between(.95, 1.45), s = between(.35, 1) * R * .3; marks.rocks.push([x + Math.cos(a) * r, z + Math.sin(a) * r, s * .5]); }
  const facts = survey(marks), step = 1, nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), data = new Uint16Array((nx + 1) * (nz + 1) * 4), all = [], half = THREE.DataUtils.toHalfFloat; for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k += 4) { const s = facts(x0 + i * step, z0 + j * step); all.push(s); data.set([half(s.near), half(s.lee), half(s.cup), half(1)], k); }
  const map = new THREE.DataTexture(data, nx + 1, nz + 1, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; const read = (x, z) => all[clamp(Math.round((z - z0) / step), 0, nz) * (nx + 1) + clamp(Math.round((x - x0) / step), 0, nx)];
  group.add(sea(map, new THREE.Vector4(x0, z0, x1 - x0, z1 - z0), clock, look)); if (marks.squalls.length) group.add(haze(read, [x0, x1, z0, z1], clock, SHROUD), rain(marks.squalls, clock, 8)); if (fade) for (const [x, z] of marks.squalls) drift.push(billows(group, x, z, CLOUD));
  for (const [x, z, R, H] of marks.stacks) { const near = fade && fade(x, z), tops = [], m = new THREE.Mesh(stack(x, z, R, H, between(1, 90), near ? 110 : 150, near ? 60 : 76, tops), grainy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }), fade ? .34 : .11, .6)); m.castShadow = m.receiveShadow = true; group.add(m);
    if (near) { const last = towers.find(t => Math.hypot(t.x - x, t.z - z) < 6); if (last) last.mats.push(m.material); else towers.push({ x, z, h: H, mats: [m.material], seen: 1 }); } else for (const [a, b, c] of tops) lists[rnd() < .75 ? 'tuft' : 'shrub'].push([a, b - .05, c, between(.5, 1.1) * R / 8, pick([C(0x7f9048), C(0x9a9650), C(0x5f7a3c)]), rnd() * TAU]); }   // no plants on the near ones: they would stay when the stack fades in front of a ship
  for (const [x, z, r] of marks.rocks) lists.rock.push([x, SEA - r * .5, z, r * 2.6, pick(stone), rnd() * TAU]);
  for (const [x, y, z, size, strength] of marks.cloud) drift.push(smoke(group, x, y, z, { n: 8, spread: size, rise: size * .12, drift: size * 1.6, size: size * .85, strength, colors: [0x7d8c96, 0x5f6e79, 0x99a7af] }));
  plant(group, lists);
  if (marks.pads.length) { const steel = new THREE.MeshStandardMaterial({ color: 0x66727a, roughness: .55, metalness: .4 }), dark = new THREE.MeshStandardMaterial({ color: 0x39434a, roughness: .7 }); for (const [x, z] of marks.pads) { for (const [r1, r2, h, y, mat] of [[4.7, 4.4, .5, .2, steel], [3.9, 4.3, 1, -.5, dark]]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 40).translate(x, y, z), mat); o.castShadow = o.receiveShadow = true; group.add(o); } } pads(group, marks.pads.map(([x, z]) => ({ x, z }))); }
  drift.forEach(f => f(0)); return { group, towers, drift };
}
export function battleOcean(renderer, b, at) {
  reseed(shuffle(b, 7)); const w = b.cols * T / 2, h = b.rows * T / 2, o = at(0, 0), marks = { stacks: [], rocks: [], pads: [], squalls: [], cloud: [[-w - 34, 7, -40, 18, .3], [w + 36, 7, -50, 18, .3], [-24, 7, -h - 36, 20, .3], [40, 7, -h - 40, 20, .3]],
    tile: (x, z) => { const c = Math.round((x - o.x) / T), r = Math.round((z - o.z) / T); return [c, r, o.x + c * T, o.z + r * T]; }, squall: (c, r) => b.terrain[c + ',' + r] === 'squall' };
  for (const k in b.terrain) { const [c, r] = k.split(',').map(Number), { x, z } = at(c, r); if (b.terrain[k] === 'rock') { const R = between(3.7, 4.3), H = between(8.5, 12), a = rnd() * TAU; marks.stacks.push([x, z, R, H]); if (rnd() < .65) marks.stacks.push([x + Math.cos(a) * 3.7, z + Math.sin(a) * 3.7, 1.5, H * between(.35, .6)]); } if (b.terrain[k] === 'supply') marks.pads.push([x, z]); if (b.terrain[k] === 'squall') marks.squalls.push([x, z]); }
  for (const [x, z, R, H] of [[-92, -44, 9, 19], [-82, -53, 4, 11], [94, -28, 8, 17], [102, -38, 3.5, 12], [-90, 36, 6, 13], [30, -92, 7, 16], [38, -86, 3, 8], [-46, -98, 6, 14]]) marks.stacks.push([x, z, R, H]);
  const inside = (x, z) => Math.abs(x) < w && Math.abs(z) < h, out = build(marks, [-w - 60, w + 60, -h - 60, h + 50], { span: 1.7, tall: [.62, 2.4], calm: [0, 0, w, h], mid: 0 }, inside); grid(out.group, b, 0xffffff); return out;
}
// Below and behind the ships in an attack scene: heavy swell, a broken line of stacks, and the wall of the storm all round
export function oceanVista() {
  reseed(11); const marks = { rocks: [], pads: [], squalls: [], tile: (x, z) => [0, 0, 0, 0], squall: () => false, cloud: [[-70, 14, -128, 34, .5], [0, 16, -138, 38, .5], [70, 14, -126, 34, .5], [-20, 4, -96, 22, .22], [44, 4, -90, 22, .22]],
    stacks: [[-44, -72, 9, 20], [-33, -66, 4, 12], [-60, -84, 5, 15], [14, -96, 12, 23], [27, -92, 5, 16], [54, -76, 8, 19], [63, -72, 3.4, 10], [90, -100, 12, 24], [-92, -100, 13, 25], [-10, -124, 11, 24]] };
  const { group, drift } = build(marks, [-135, 135, -150, 45], { span: 3.4, tall: [2.6, 3.4], calm: [0, -50, 100, 80], mid: -50 }, null); group.scale.setScalar(13); group.position.y = -210; group.userData.moving = drift; return group;
}
