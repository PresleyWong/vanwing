// The debris field: dead warships and drifting wreckage in space, for the battle map and for the attack scenes.
// The hulls are scenery/dead-hull.glb, an old War fleet ship, cut into pieces and burnt out. Plates and girders are made here.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)], V = (x, y, z) => new THREE.Vector3(x, y, z);

let hull = null; const wreck = () => (hull ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL('scenery/dead-hull.glb', import.meta.url).href).catch(e => { hull = null; throw e; })).then(g => g.scene.clone());
// One piece of a dead ship: the part between z0 and z1 along the hull, put with its middle at `at`. Cuts are slanted, so they look torn
export async function piece(group, at, scale, [z0, z1], [rx, ry, rz], tint) {
  const s = new THREE.Group(), o = new THREE.Group(); s.add(await wreck()); o.add(s); s.position.z = -(z0 + z1) / 2; o.scale.setScalar(scale); o.rotation.set(rx, ry, rz); o.position.copy(at); group.add(o); group.updateMatrixWorld(true);
  const cuts = []; if (z0 > -40) for (const x of [-.5, .4]) cuts.push(new THREE.Plane().setFromNormalAndCoplanarPoint(V(x, .25 * x, 1).normalize(), V(0, 0, z0))); if (z1 < 40) for (const x of [-.35, .55]) cuts.push(new THREE.Plane().setFromNormalAndCoplanarPoint(V(x, -.3 * x, -1).normalize(), V(0, 0, z1)));
  cuts.forEach(c => c.applyMatrix4(s.matrixWorld)); const mats = [];
  s.traverse(m => { if (!m.isMesh) return; m.material = m.material.clone(); Object.assign(m.material, { clippingPlanes: cuts, side: THREE.DoubleSide, emissiveIntensity: 0, envMapIntensity: .5 }); m.material.color.set(tint); m.castShadow = m.receiveShadow = false; mats.push(m.material); });
  return { o, s, mats };
}
// Bent plates and broken girders
function plate() { const g = new THREE.BoxGeometry(1, .07, .7, 5, 1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x + .16 * Math.sin(z * 9), p.getY(i) + .28 * x * x + .1 * Math.sin(z * 5 + x * 3), z + .14 * Math.sin(x * 11)); } g.computeVertexNormals(); return g; }
function girder() { const parts = [[0, .09, .09, 1.5], [0, -.09, .09, 1.5], [.0, 0, .02, 1.35]], p = [], n = []; for (const [x, y, w, l] of parts) { const g = new THREE.BoxGeometry(w ? .22 : .1, .03 + (w < .05 ? .16 : 0), l).translate(x, y, 0).toNonIndexed(); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; }
const GREY = [0x6d747c, 0x565c63, 0x868c92, 0x4a4a4c, 0x7a6a5c], HOT = 0xff7a30;
// Loose scraps that tumble slowly: list of [x, y, z, size]
function scraps(group, geometry, list) {
  const m = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: .7, metalness: .5, side: THREE.DoubleSide, envMapIntensity: .7 }), list.length), d = new THREE.Object3D(), c = new THREE.Color(), spin = list.map(() => [between(-.2, .2), between(-.2, .2), rnd() * 6, rnd() * 6]);
  list.forEach((_, i) => m.setColorAt(i, c.set(pick(GREY)))); m.frustumCulled = false; group.add(m);
  return t => { list.forEach(([x, y, z, s], i) => { const [a, b, p, q] = spin[i]; d.position.set(x, y + .15 * Math.sin(t * .5 + p), z); d.rotation.set(p + t * a, q + t * b, p * 2); d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.instanceMatrix.needsUpdate = true; };
}
// Sparks and embers at the torn ends
export function embers(group, list) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3)); const m = new THREE.PointsMaterial({ color: new THREE.Color(HOT).multiplyScalar(1.8), size: .34, transparent: true, depthWrite: false }); group.add(new THREE.Points(g, m)); return t => { m.opacity = .55 + .35 * Math.sin(t * 2.3) * Math.sin(t * 5.1); }; }

export async function battleDebris(renderer, b, at) {
  renderer.localClippingEnabled = true; seed = 5; const group = new THREE.Group(), towers = [], plates = [], girders = [], hot = [], jobs = []; let n = 0;
  for (const [k, kind] of Object.entries(b.terrain)) {
    const p = at(...k.split(',').map(Number));
    if (kind === 'rock') {   // half a ship: it blocks the way
      const front = n++ % 2, turn = between(0, 6.3); jobs.push(piece(group, p.clone().add(V(0, 2.6, 0)), .33, front ? [2, 41] : [-41, -1], [between(-.25, .25), turn, between(.25, .6) * (n % 3 ? 1 : -1)], 0x76716b).then(({ mats }) => towers.push({ x: p.x, z: p.z, h: 7, mats, seen: 1 })));
      for (let i = 0; i < 7; i++) (i % 2 ? girders : plates).push([p.x + between(-4.6, 4.6), between(-.5, 4), p.z + between(-4.6, 4.6), between(.6, 1.5)]); for (let i = 0; i < 6; i++) hot.push([p.x + between(-1.6, 1.6), between(1.6, 3.6), p.z + between(-1.6, 1.6)]);
    }
    if (kind === 'wreck') {   // small pieces round the edge and low in the middle, so a ship sits down among them
      const a = between(0, 6.3), z = pick([-30, -14, 4, 18]); jobs.push(piece(group, p.clone().add(V(Math.cos(a) * 3.4, .5, Math.sin(a) * 3.4)), .23, [z, z + 13], [between(-.5, .5), rnd() * 6, between(-1, 1)], 0x827c75));
      for (let i = 0; i < 11; i++) { const q = a + 1 + i * 2.4, r = i < 8 ? between(3.3, 4.8) : between(0, 3); (i % 3 ? plates : girders).push([p.x + Math.cos(q) * r, i < 8 ? between(.2, 2.2) : between(.1, .7), p.z + Math.sin(q) * r, i < 8 ? between(1.6, 3.4) : between(.5, 1)]); }
      for (let i = 0; i < 3; i++) hot.push([p.x + Math.cos(a) * 3.4 + between(-.8, .8), between(.4, 1.2), p.z + Math.sin(a) * 3.4 + between(-.8, .8)]);
    }
  }
  const w = b.cols * 5, h = b.rows * 5;   // larger wrecks drift round and below the battlefield
  for (const [x, y, z, s, cut, r] of [[-w - 22, -14, -h * .5, .8, [-41, 6], [.3, .8, .4]], [w + 26, -20, -h * .7, .9, [-4, 41], [-.3, 2.4, -.5]], [w + 24, -16, h * .45, .6, [-41, -6], [.5, 4, .3]], [-w - 24, -20, h * .6, .7, [4, 41], [.2, 5.4, -.7]], [-w * .3, -26, -h - 34, .9, [-22, 22], [.5, 1.7, .9]]]) jobs.push(piece(group, V(x, y, z), s, cut, r, 0x5f5c59));
  for (let i = 0; i < 130; i++) { const side = i % 4, x = side < 2 ? (side ? 1 : -1) * (w + between(4, 50)) : between(-w, w), z = side < 2 ? between(-h - 30, h) : side === 2 ? -h - between(4, 45) : h + between(3, 14); (i % 3 ? plates : girders).push([x, between(-16, 1), z, between(.8, 3.2)]); }
  await Promise.all(jobs); const drift = [scraps(group, plate(), plates), scraps(group, girder(), girders), embers(group, hot)]; drift.forEach(f => f(0)); return { group, towers, drift };
}
// Dead ships far behind an attack scene
export async function graveyard(renderer, scene) {
  renderer.localClippingEnabled = true; seed = 9; const group = new THREE.Group(); group.name = 'graveyard'; const plates = [], girders = [];
  await Promise.all([[V(-330, -40, -430), 4.2, [-41, 5], [.2, .9, .4]], [V(330, 70, -620), 5, [-2, 41], [-.3, 2.5, -.5]], [V(60, -190, -420), 4, [-24, 20], [.5, 1.8, .9]], [V(-120, 170, -900), 5, [-41, -4], [.6, 4.2, .2]]].map(([p, s, cut, r]) => piece(group, p, s, cut, r, 0x6f6c69)));
  for (let i = 0; i < 160; i++) (i % 3 ? plates : girders).push([between(-520, 520), between(-190, 190), between(-560, -110), between(5, 20)]); scraps(group, plate(), plates)(0); scraps(group, girder(), girders)(0); scene.add(group); return group;
}
