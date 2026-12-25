// The ship graveyard, natural: one great battle explains everything. Broken hulls lie where they died, with their frames showing at the breaks; what tore loose drifts
// away from each of them down the same stream, large pieces near, dust far. For the battle map and for the attack scenes. The hulls are cut up in debris.js.
import * as THREE from 'three';
import { piece, embers } from './debris.js';
import { builder } from './orbit.js';
import { armour } from './citadel.js';
import { bar } from './horizon.js';
import { C, TAU, reseed, rnd, between, pick, specks, shuffle } from './nature.js';

const flat = Math.PI / 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), STREAM = [.93, .36], GREY = 0x747b82, PALE = 0x9da2a5, DARK = 0x2a2e33, NAVY = 0x253957, BURNT = 0x4d4742;

// ---------- Loose pieces ----------
const jag = (n, a, e) => { const s = new THREE.Shape(), w = []; for (let i = 0; i < n; i++) { const t = i / n * TAU, r = between(.62, 1) * (i % 2 ? .86 : 1); w.push([Math.max(-.9, Math.min(.9, Math.cos(t) * 1.25)) * r * a, Math.max(-.85, Math.min(.85, Math.sin(t) * 1.25)) * r * e]); } w.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; };
// Armour torn off a hull: a jagged sheet, bent, with the frames that held it still on its back
function sheet(bend) {
  const b = builder(), g = new THREE.ExtrudeGeometry(jag(13, .62, .45), { depth: .035, bevelEnabled: false }).rotateX(-flat); let p = g.attributes.position; const cut = []; for (let i = 0; i < p.count; i += 3) { const t = [0, 1, 2].map(k => V().fromBufferAttribute(p, i + k)); const split = (a, c, e, n) => { if (!n) return cut.push(a, c, e); const x = a.clone().add(c).multiplyScalar(.5), y = c.clone().add(e).multiplyScalar(.5), z = e.clone().add(a).multiplyScalar(.5); split(a, x, z, n - 1); split(x, c, y, n - 1); split(z, y, e, n - 1); split(x, y, z, n - 1); }; split(...t, 1); }
  const f = new THREE.BufferGeometry().setFromPoints(cut); f.computeVertexNormals(); b.add(f, PALE, 0, 0, 0); for (const x of [-.32, 0, .3]) b.box(.03, .07, between(.4, .7), DARK, x, -.04, between(-.05, .05)); b.box(.8, .05, .03, DARK, 0, -.04, between(-.1, .1)); b.box(.34, .012, .09, NAVY, between(-.1, .1), .04, between(-.12, .12));
  const m = b.mesh(), q = m.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), k = Math.max(0, x - .12); q.setXYZ(i, x - .3 * k * k, q.getY(i) + bend * x * x + 1.5 * bend * k * k + .12 * Math.sin(z * 4 + x * 3) * Math.abs(x), z); } m.geometry.computeVertexNormals(); return m.geometry;
}
function lattice() { const b = builder(), n = 5, s = .1; for (const [y, z] of [[-s, -s], [s, -s], [s, s], [-s, s]]) bar(b, [-between(.55, .8), y, z], [between(.5, .85), y, z], .035, PALE); for (let i = 0; i < n; i++) { const u = -.55 + i * .22, v = u + .22; bar(b, [u, -s, -s], [v, s, -s], .022, GREY); bar(b, [u, s, s], [v, -s, s], .022, GREY); bar(b, [u, s, -s], [v, s, s], .022, GREY); if (rnd() < .7) bar(b, [u, -s, s], [v, -s, -s], .022, GREY); } bar(b, [.6, s, s], [.95, .28, .2], .03, GREY); return b.mesh().geometry; }
function pipes() { const b = builder(); for (const [y, z, r] of [[0, 0, .07], [.12, .05, .045], [-.02, .15, .05]]) { const l = between(.8, 1.4), x = between(-.12, .12); b.tube(r, r, l, y ? GREY : PALE, x, y, z, 0, 0, flat); b.tube(r * 1.35, r * 1.35, .06, DARK, x - l * .3, y, z, 0, 0, flat); b.tube(r * 1.35, r * 1.35, .06, DARK, x + l * .25, y, z, 0, 0, flat); } return b.mesh().geometry; }
function rib() { const b = builder(), n = 7, at = (i, r) => [Math.cos(.3 + i * .3) * r, Math.sin(.3 + i * .3) * r - .55, 0]; for (let i = 0; i < n; i++) { bar(b, at(i, .8), at(i + 1, .8), .07, PALE); bar(b, at(i, .62), at(i + 1, .62), .05, GREY); bar(b, at(i, .62), at(i + 1, .8), .03, DARK); } return b.mesh().geometry; }
function lumpOf() { const b = builder(); b.box(.8, .42, .5, GREY, 0, 0, 0); b.box(.5, .2, .56, NAVY, .06, .16, 0); for (let i = 0; i < 9; i++) b.box(between(.1, .3), between(.08, .2), between(.1, .3), pick([PALE, DARK, GREY]), between(-.4, .4), between(-.24, .3), between(-.3, .3), between(-.4, .4), 0, between(-.4, .4)); for (let i = 0; i < 5; i++) bar(b, [.38, between(-.15, .15), between(-.2, .2)], [between(.5, .75), between(-.25, .25), between(-.3, .3)], .035, DARK); return b.mesh().geometry; }
const KINDS = () => [sheet(.35), sheet(-.5), sheet(.15), lattice(), pipes(), rib(), lumpOf()], SHARE = [0, 1, 2, 0, 3, 1, 4, 2, 5, 3, 6, 0];
const metal = (renderer, size, light = 1) => { const m = armour(renderer, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), size, { glow: 0, local: true }); m.color.setScalar(light); m.metalness = .4; return m; };
// list: [x, y, z, size]. Every piece turns slowly and all of them float a little down the stream and back
function loose(group, renderer, list, size, light) {
  const shapes = KINDS(), lists = shapes.map(() => []), mat = metal(renderer, size, light), ticks = []; list.forEach((x, i) => lists[SHARE[i % SHARE.length]].push(x)); lists.forEach((l, k) => { if (!l.length) return; const m = new THREE.InstancedMesh(shapes[k], mat, l.length), d = new THREE.Object3D(), c = C(0), own = l.map(() => [between(-.12, .12), between(-.12, .12), rnd() * 6, rnd() * 6]); l.forEach((_, i) => m.setColorAt(i, c.set(rnd() < .3 ? BURNT : 0xffffff).multiplyScalar(between(.3, .62)))); m.frustumCulled = false; group.add(m);
    ticks.push(t => { l.forEach(([x, y, z, s], i) => { const [a, b, p, q] = own[i], go = .25 * Math.sin(t * .13 + p) * Math.min(s, 3); d.position.set(x + go * STREAM[0], y + .12 * Math.sin(t * .4 + q) * Math.min(s, 3), z + go * STREAM[1]); d.rotation.set(p + t * a, q + t * b, p * 2); d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.instanceMatrix.needsUpdate = true; }); }); return t => ticks.forEach(f => f(t));
}
// The frames, decks and cables that show where a hull has broken. In the hull's own units; s is the hull, z where it broke, way which side is open
function guts(renderer, s, z, way) {
  const b = builder(); for (let i = 0; i < 22; i++) { const a = rnd() * TAU, r = between(1.2, 4.6), x = Math.cos(a) * r, y = Math.sin(a) * r * .62 + .4, l = between(1.2, 5.5); bar(b, [x, y, z - way * 5], [x + between(-.5, .5), y + between(-.5, .5), z + way * l], between(.14, .34), pick([GREY, PALE, DARK, BURNT])); } for (const y of [-1.4, .5, 2.2]) { b.box(between(5, 8), .16, 7, pick([GREY, BURNT]), between(-.5, .5), y, z - way * 2, between(-.06, .06)); for (let i = 0; i < 4; i++) b.box(between(.6, 1.6), .14, between(1, 3), GREY, between(-3, 3), y + between(-.2, .2), z + way * 1.8, between(-.5, .5), 0, between(-.4, .4)); }
  for (const o of [2.4, 5]) b.add(new THREE.TorusGeometry(4.6, .22, 6, 24).scale(1, .62, 1), DARK, 0, .4, z - way * o); for (let i = 0; i < 6; i++) { const x = between(-3, 3), y = between(-1.5, 2.5), c = new THREE.CatmullRomCurve3([V(x, y, z - way * 2), V(x + between(-1, 1), y - .6, z + way * 2), V(x + between(-2, 2), y + between(-2, 1), z + way * 4), V(x + between(-3, 3), y + between(-2, 2), z + way * 6)]); b.add(new THREE.TubeGeometry(c, 14, .09, 5), DARK, 0, 0, 0); }
  const m = b.mesh(); armour(renderer, m.material, 9, { glow: 0, local: true }); m.material.color.setScalar(.3); s.add(m); return m.material;
}
async function hulk(renderer, group, p, scale, cut, turn, tint) { const x = await piece(group, p, scale, cut, turn, tint); if (cut[0] > -40) x.mats.push(guts(renderer, x.s, cut[0], -1)); if (cut[1] < 40) x.mats.push(guts(renderer, x.s, cut[1], 1)); for (const m of x.mats) m.metalness = Math.min(m.metalness, .4); return x; }
// Dust as fine as sand that has left the hulls and drifts away down the stream; it glitters
function glitter(group, from, n, reach, wide, tall, size) { const p = []; for (let i = 0; i < n; i++) { const [x, y, z] = pick(from), k = rnd() ** 1.6 * reach, w = wide * (.25 + k / reach); p.push(x + STREAM[0] * k + between(-1, 1) * w, y + between(-1, 1) * tall * (.3 + k / reach), z + STREAM[1] * k + between(-1, 1) * w); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); group.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fa9b3, size, transparent: true, opacity: .55, depthWrite: false }))); }
// The trails themselves, below the battlefield: faint, long, all combed the same way
function trails(from, [w, d], y, reach, wide, power) {
  const list = Array.from({ length: 16 }, (_, i) => new THREE.Vector2(...(from[i] ? [from[i][0], from[i][2]] : [1e5, 1e5]))), clock = { value: 0 }, m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-flat), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { speck: { value: specks() }, list: { value: list }, clock }, vertexShader: 'varying vec2 w,q;void main(){q=uv;w=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: /* glsl */`
    varying vec2 w,q;uniform sampler2D speck;uniform vec2 list[16];uniform float clock;void main(){vec2 s=vec2(${STREAM[0]},${STREAM[1]});float k=0.;for(int i=0;i<16;i++){vec2 d=w-list[i];float a=dot(d,s),b=abs(dot(d,vec2(-s.y,s.x)));float u=clamp(a/${reach.toFixed(1)},0.,1.),W=${wide.toFixed(1)}*(.35+1.3*u);k+=smoothstep(-${(wide * .8).toFixed(1)},0.,a)*(1.-u)*exp(-b*b/(W*W));}
    float g=${(1 / wide).toFixed(5)};vec2 f=vec2(dot(w,s),dot(w,vec2(-s.y,s.x)));float n=texture2D(speck,vec2(f.x*.05-clock*.02,f.y*.32)*g).r*.55+texture2D(speck,vec2(f.x*.16-clock*.05,f.y*.8)*g).g*.45;float e=smoothstep(0.,.18,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));k=min(k,1.)*smoothstep(.36,.72,n)*e;gl_FragColor=vec4(mix(vec3(.10,.13,.17),vec3(.30,.31,.31),k)*${power.toFixed(2)},k*.75);}` })); m.position.y = y; m.renderOrder = -7; return { m, tick: t => { clock.value = t; } };
}

// ---------- The battle map ----------
export async function battleWreckage(renderer, b, at) {
  renderer.localClippingEnabled = true; reseed(shuffle(b, 5)); const group = new THREE.Group(), towers = [], bits = [], hot = [], jobs = [], from = []; let n = 0;
  for (const [k, kind] of Object.entries(b.terrain)) {
    const p = at(...k.split(',').map(Number)); if (kind === 'rock') {   // half a ship: it blocks the way
      const front = n++ % 2, a = between(0, TAU); from.push([p.x, 1, p.z]); jobs.push(hulk(renderer, group, p.clone().add(V(0, 2.6, 0)), .33, front ? [2, 41] : [-41, -1], [between(-.25, .25), a, between(.2, .5) * (n % 3 ? 1 : -1)], 0x6d6964).then(({ mats }) => towers.push({ x: p.x, z: p.z, h: 7, mats, seen: 1 })));
      for (let i = 0; i < 9; i++) { const q = rnd() * TAU, r = between(3, 5.2); bits.push([p.x + Math.cos(q) * r, between(-1.6, 3.2), p.z + Math.sin(q) * r, between(.5, 1.5)]); } for (let i = 0; i < 6; i++) hot.push([p.x + between(-1.4, 1.4), between(1.8, 3.4), p.z + between(-1.4, 1.4)]);
    }
    if (kind === 'wreck') {   // large pieces round the edge and small ones low in the middle, so a ship sits down among them
      const a = between(0, TAU), z = pick([-30, -14, 4, 18]); jobs.push(hulk(renderer, group, p.clone().add(V(Math.cos(a) * 3.3, .4, Math.sin(a) * 3.3)), .21, [z, z + 13], [between(-.5, .5), rnd() * 6, between(-1, 1)], 0x77726c));
      for (let i = 0; i < 9; i++) { const q = a + .9 + i * .6, r = between(3.4, 4.6); bits.push([p.x + Math.cos(q) * r, between(-.2, 1.7), p.z + Math.sin(q) * r, between(1.5, 3.1)]); } for (let i = 0; i < 12; i++) { const q = rnd() * TAU, r = between(0, 4.4); bits.push([p.x + Math.cos(q) * r, between(-.5, .4), p.z + Math.sin(q) * r, between(.3, .85)]); } for (let i = 0; i < 3; i++) hot.push([p.x + Math.cos(a) * 3.3 + between(-.7, .7), between(.4, 1.1), p.z + Math.sin(a) * 3.3 + between(-.7, .7)]);
    }
  }
  const w = b.cols * 5, h = b.rows * 5, big = [[-w - 26, -16, -h * .45, .85, [-41, 6], [.3, .8, .4]], [w + 28, -20, -h * .75, .95, [-4, 41], [-.3, 2.4, -.5]], [w + 27, -18, h * .5, .62, [-41, -6], [.5, 4, .3]], [-w - 27, -22, h * .65, .72, [4, 41], [.2, 5.4, -.7]], [-w * .35, -28, -h - 36, .95, [-22, 22], [.5, 1.7, .9]], [w * .4, -44, -h - 60, .8, [-41, 0], [.9, .4, .3]]]; for (const [x, y, z, s, cut, r] of big) { jobs.push(hulk(renderer, group, V(x, y, z), s, cut, r, 0x55524f)); from.push([x, y, z]); }
  const out = []; for (const [x, y, z, s] of big) for (let i = 0; i < 30; i++) { const k = rnd() ** 1.7 * 62, e = 8 + k * .25; out.push([x + STREAM[0] * k + between(-e, e), Math.min(-6, y + between(-8, 9)), z + STREAM[1] * k + between(-e, e), between(.8, 4.6) * (1 - k / 90)]); }
  for (let i = 0; i < 90; i++) out.push([between(-w - 60, w + 60), between(-46, -14), between(-h - 60, h + 20), between(.4, 2)]); glitter(group, from.map(([x, y, z]) => [x, Math.min(y, -5), z]), 3200, 70, 12, 5, .32);
  const dust = trails(from, [420, 380], -20, 75, 11, 1), drift = [loose(group, renderer, bits, 9, 1), loose(group, renderer, out, 16, .7), embers(group, hot), dust.tick]; group.add(dust.m); await Promise.all(jobs); drift.forEach(f => f(0)); return { group, towers, drift };
}

// ---------- Behind an attack scene ----------
export async function wreckageVista(renderer, scene) {
  renderer.localClippingEnabled = true; reseed(9); const group = new THREE.Group(); group.name = 'graveyard'; const all = [[V(-330, -30, -470), 4.4, [-41, 5], [.2, .9, .4]], [V(340, 60, -660), 5.2, [-2, 41], [-.3, 2.5, -.5]], [V(70, -200, -460), 4.2, [-24, 20], [.5, 1.8, .9]], [V(-150, 190, -980), 5.6, [-41, -4], [.6, 4.2, .2]], [V(620, -120, -1150), 6, [-41, 12], [.3, 5.6, .7]], [V(-700, -90, -1250), 6, [-10, 41], [-.4, 2, .4]]], from = all.map(([p]) => p.toArray());
  await Promise.all(all.map(([p, s, cut, r]) => hulk(renderer, group, p, s, cut, r, 0x6a6764))); const bits = []; for (const [p, s] of all) for (let i = 0; i < 46; i++) { const k = rnd() ** 1.6 * 480, e = 60 + k * .25; bits.push([p.x + STREAM[0] * k + between(-e, e), p.y + between(-70, 70), Math.min(-140, p.z + STREAM[1] * k + between(-e, e)), between(6, 40) * (1 - k / 700) * (s / 5)]); }
  loose(group, renderer, bits, 90, .8)(0); glitter(group, from, 3500, 600, 110, 70, 1.5); const dust = trails(from, [3600, 2400], -240, 900, 130, .8); group.add(dust.m); dust.m.position.z = -900; scene.add(group); return group;
}
