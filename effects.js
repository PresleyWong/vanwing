// Things both the map and the attack scenes use: sky, light, shots and blasts
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { tween, ease } from './anim.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let env = null;
export function space(renderer, planetAt, planetSize, color) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070b);
  scene.environment = env ??= new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .6;
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(-30, 50, 25); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xff9a5a, .7); rim.position.set(25, 8, -35); rim.name = 'backlight'; scene.add(rim);
  const p = []; for (let i = 0; i < 2200; i++) p.push(...V().randomDirection().multiplyScalar(3000));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false })); scene.add(stars);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(planetSize, 64, 48), new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, envMapIntensity: .15 })); planet.position.copy(planetAt); planet.name = 'planet'; scene.add(planet);
  return scene;
}
const tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2), ring = new THREE.RingGeometry(.95, 1, 64), bolt = new THREE.CapsuleGeometry(.5, 6, 3, 8).rotateX(Math.PI / 2);
const glow = (color, power) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
async function show(scene, geometry, material, seconds, f) { const m = new THREE.Mesh(geometry, material); scene.add(m); await tween(seconds, k => f(m, k)); m.removeFromParent(); material.dispose(); }
const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#fff'); f.addColorStop(.25, 'rgba(255,255,255,.75)'); f.addColorStop(.6, 'rgba(255,255,255,.18)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
export async function flash(scene, at, size, color, seconds = .35) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: new THREE.Color(color).multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.copy(at); scene.add(s);
  await tween(seconds, k => { s.scale.setScalar(size * 3.2 * (.35 + .75 * k) + .001); s.material.opacity = (1 - k) ** 1.5; }); s.removeFromParent(); s.material.dispose();
}
export function beam(scene, from, to, width, color, seconds = .55) {
  return show(scene, tube, glow(color, 3), seconds, (m, k) => { m.position.copy(from).add(to).multiplyScalar(.5); m.lookAt(to); m.scale.set(width * Math.sin(Math.PI * Math.min(1, k * 1.25 + .12)) + .01, width * Math.sin(Math.PI * Math.min(1, k * 1.25 + .12)) + .01, from.distanceTo(to)); m.material.opacity = 1 - k * k; });
}
export const shell = (scene, from, to, size, color, seconds) => show(scene, bolt, glow(color, 3.5), seconds, (m, k) => { m.position.lerpVectors(from, to, k); m.lookAt(to); m.scale.setScalar(size); });
export function missile(scene, from, to, size, color, seconds, side) {
  const mid = from.clone().lerp(to, .45).add(side), at = V(), next = V(), path = new THREE.QuadraticBezierCurve3(from, mid, to); let puff = 0;
  return show(scene, bolt, glow(0xffffff, 2), seconds, (m, k) => { path.getPoint(ease(k) * .5 + k * .5, at); path.getPoint(Math.min(1, k + .03), next); m.position.copy(at); m.lookAt(next); m.scale.setScalar(size); if (k - puff > .07) { puff = k; flash(scene, at.clone(), size * 1.6, color, .4); } });
}
// A hit on a hull: a hard white core, sparks thrown back along the shot, torn plating, smoke, and a patch that stays hot for a while.
// at: a point on the hull; back: the way the sparks fly; power: 0 to 1, how much of the hull it cost
const spark = new THREE.BoxGeometry(.035, .035, 1), chip = new THREE.BoxGeometry(1, .18, .7), place = new THREE.Object3D(), many = (scene, geometry, material, n) => { const m = new THREE.InstancedMesh(geometry, material, n); m.frustumCulled = false; scene.add(m); return m; };
const done = m => { m.removeFromParent(); m.material.dispose(); m.dispose(); };
export function impact(scene, at, back, size, color, power = .4) {
  const n = Math.round(6 + 14 * power), s = size * (.7 + .8 * power), spread = () => back.clone().multiplyScalar(.5 + Math.random()).add(V((Math.random() - .5) * 1.3, (Math.random() - .35) * 1.5, Math.random() * .9)).normalize();
  flash(scene, at, s * .16, 0xffffff, .14); flash(scene, at, s * .42, color, .34);
  const hot = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: new THREE.Color(0xff6a20).multiplyScalar(1.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); hot.position.copy(at); hot.scale.setScalar(s * .5); scene.add(hot);
  tween(1.5, k => { hot.material.opacity = (1 - k) ** 1.4; }).then(() => { hot.removeFromParent(); hot.material.dispose(); });
  const lines = many(scene, spark, glow(new THREE.Color(color).lerp(new THREE.Color(0xffb45e), .6), 2.6), n), fly = Array.from({ length: n }, () => [spread(), s * (.6 + Math.random() * 1.9), .55 + Math.random() * .45]);
  tween(.75, k => { fly.forEach(([d, far, life], i) => { const q = Math.min(1, k / life), out = 1 - (1 - q) ** 3; place.position.copy(at).addScaledVector(d, far * out); place.position.y -= s * .5 * q * q; place.lookAt(place.position.x + d.x, place.position.y + d.y - .5 * q, place.position.z + d.z); place.scale.set(s * .32 * (1 - q) + .001, s * .32 * (1 - q) + .001, s * .34 * (1 - q) + .001); place.updateMatrix(); lines.setMatrixAt(i, place.matrix); }); lines.instanceMatrix.needsUpdate = true; }).then(() => done(lines));
  const bits = Math.round(1 + 4 * power), plates = many(scene, chip, new THREE.MeshStandardMaterial({ color: 0x8a8d92, roughness: .8, metalness: .1 }), bits), drift = Array.from({ length: bits }, () => [spread(), s * (.8 + Math.random() * 1.5), s * (.03 + Math.random() * .05), Math.random() * 6]);
  tween(1.3, k => { drift.forEach(([d, far, w, turn], i) => { place.position.copy(at).addScaledVector(d, far * (1 - (1 - k) ** 2)); place.position.y -= s * .5 * k * k; place.rotation.set(turn + k * 9, turn * 2 + k * 6, 0); place.scale.setScalar(w * (1 - k ** 4) + .001); place.updateMatrix(); plates.setMatrixAt(i, place.matrix); }); plates.instanceMatrix.needsUpdate = true; }).then(() => done(plates));
  for (let i = 0; i < 2 + Math.round(power * 2); i++) smoke(scene, at.clone().add(V((Math.random() - .5) * s * .3, (Math.random() - .5) * s * .3, s * .05)), s * (.3 + Math.random() * .4), back, 1.2 + Math.random() * .4);
}
function smoke(scene, at, size, way, seconds) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0x3b3d42, transparent: true, opacity: 0, depthWrite: false })), go = way.clone().multiplyScalar(size * 1.1).add(V(0, size * 1.1, 0)); scene.add(m);
  tween(seconds, k => { m.position.copy(at).addScaledVector(go, k); m.scale.setScalar(size * (.8 + 2.2 * k)); m.material.opacity = .34 * Math.min(1, k * 7) * (1 - k); }).then(() => { m.removeFromParent(); m.material.dispose(); });
}
export async function explode(scene, at, size, color) {
  show(scene, ring, glow(0xffe0b0, 1.6), 1.1, (m, k) => { m.position.copy(at); m.rotation.x = -Math.PI / 2.4; m.scale.setScalar(size * (.3 + 2.4 * ease(k))); m.material.opacity = (1 - k) ** 2 * .7; });
  for (let i = 0; i < 9; i++) { flash(scene, at.clone().add(V().randomDirection().multiplyScalar(size * .55 * Math.random())), size * (.35 + Math.random() * .45), i % 3 ? 0xff9a40 : color, .5); await tween(.07); }
  await flash(scene, at, size * 1.3, 0xffd9a0, .6);
}
