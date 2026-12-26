// The attack scene, for each shot in the log: over the attacker's shoulder with the target ahead, then the hit seen from in front, and for a last hit
// a wide, slow picture in which the ship breaks up. The player's ship is always on the left
import * as THREE from 'three';
import { loadShip } from './shared/code/ships.js';
import { tween, ease } from './anim.js';
import { play, hush } from './sound.js';
import { V, space, shell, missile, flash, impact } from './effects.js';
import { fireball, debris, ray } from './blast.js';
import { burn, dress, split } from './hull.js';
import { Shield, chips, TIERS } from './shield.js';
import { SKY as SKY_OF, weather } from './weather.js';
import { daylight, relight, skyline } from './city.js';
import { SKIES, vista } from './wilds.js';
import { islandVista } from './island.js';
import { jungleVista } from './jungle.js';
import { passVista } from './highpass.js';
import { tundraVista } from './tundra.js';
import { dunesVista } from './dunes.js';
import { oceanVista } from './ocean.js';
import { harbourVista } from './harbour.js';
import { metroVista } from './metro.js';
import { older } from './map.js';
import { PORT_SKY, harbour } from './port.js';
import { graveyard } from './debris.js';
import { earthBelow } from './orbit.js';
import { horizonVista } from './horizon.js';
import { moonscape } from './moon.js';
import { lunarVista } from './lunar.js';
import { stronghold } from './fortress.js';
import { quiet } from './alien.js';
import { outside } from './colony.js';
import { habitatVista } from './habitat.js';
import { citadelVista } from './citadel.js';
import { broodVista } from './brood.js';
import { wreckageVista } from './wreckage.js';
import { heavens } from './deepspace.js';
import { within } from './inside.js';
import { withinGarden } from './garden.js';

const NATURAL = { island: islandVista, jungle: jungleVista, mountains: passVista, tundra: tundraVista, desert: dunesVista, ocean: oceanVista, port: harbourVista, city: metroVista }, STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
// The light on the ships in space is the light of the sky around them. sky: how bright that is, sun: how bright the sun is. Each place has its own numbers, because
// some skies are nearly black and others shine. Dark grey ships must stay readable in all of them
const LIGHT = { belt: [6, 7.4], cloud: [5.5, 7], debris: [8, 7], orbit: [7, 7.4], moon: [3.4, 7.4], colony: [7, 7.4], inside: [2.8, 6], fortress: [4, 7.4], alien: [3.6, 6.4] };
export class Duel {
  constructor(renderer, hud) {
    this.renderer = renderer; this.worlds = { space: this.scene = space(renderer, V(-500, -900, -2200), 800, 0x34566e) }; if (!older('space')) this.far = heavens(this.scene, true); this.camera = new THREE.PerspectiveCamera(36, 1, 1, 6000); this.hud = hud; this.on = false; this.shake = 0; this.pace = 1; this.rich = 1; this.eye = V(); this.look = V(); this.kept = []; this.count = 0;   // pace slows time for a moment; rich: how much fire, set by the graphics setting; kept: what prepare() holds ready
    const p = []; for (let i = 0; i < 500; i++) p.push((Math.random() - .5) * 900, (Math.random() - .5) * 260, -60 - Math.random() * 500);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fb4d0, size: 1.1, transparent: true, opacity: .6 })); this.scene.add(this.dust); this.shadows = true;   // off to save the battery
    const s = this.scene, sun = this.sun = s.children.find(o => o.isDirectionalLight && o.name !== 'backlight'); Object.assign(renderer.shadowMap, { enabled: true, type: THREE.PCFSoftShadowMap, autoUpdate: false }); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; s.add(sun.target);
    this.room = { map: s.environment, sky: s.environmentIntensity, sun: sun.intensity, color: sun.color.clone(), from: sun.position.clone() };   // the light behind the front page and in the hangar
  }
  // Light the ships in space by the sky they are in: a small picture of it, taken once for each battle. Without look, by the even light of the pages again
  shine(look) {
    const s = this.worlds.space, room = this.room; if (!look) { Object.assign(s, { environment: room.map, environmentIntensity: room.sky }); this.sun.intensity = room.sun; this.sun.color.copy(room.color); this.sun.position.copy(room.from); this.sun.target.position.set(0, 0, 0); return; }
    if (this.sky?.look !== look) { this.sky?.target.dispose(); const hide = s.children.filter(o => o.visible && (o.info || o === this.dust || o === this.fx)), make = new THREE.PMREMGenerator(this.renderer); hide.forEach(o => { o.visible = false; }); this.sky = { look, target: make.fromScene(s, .01, 1, 5000) }; make.dispose(); hide.forEach(o => { o.visible = true; }); }
    s.environment = this.sky.target.texture; [s.environmentIntensity, this.sun.intensity] = LIGHT[look]; this.sun.color.set(0xfffaf2);
  }
  // The sun's shadows are drawn only round the ship that the camera looks at, so they are fine
  aim(ship) {
    if (this.scene !== this.worlds.space) return; const { sun, room } = this, r = ship.info.radius * 1.15; sun.target.position.copy(ship.position); sun.position.copy(room.from).setLength(r * 3).add(ship.position); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: r, far: r * 5 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r * .0012;
  }
  go(place, time, look, air) {
    this.air?.stop(); this.air = null;
    if (place === 'space') { this.far?.(look); this.place = look ?? 'belt'; }
    if (look === 'inside') this.inside ??= (older('inside') ? within : withinGarden)(this.worlds.space);
    if (look === 'colony') this.colony ??= older('colony') ? outside(this.worlds.space) : habitatVista(this.renderer, this.worlds.space);
    if (look === 'alien') this.beyond ??= older('alien') ? quiet(this.worlds.space) : broodVista(this.renderer, this.worlds.space);
    if (look === 'fortress') this.fort ??= older('fortress') ? stronghold(this.worlds.space) : citadelVista(this.renderer, this.worlds.space);
    if (look === 'moon') this.moon ??= (older('moon') ? moonscape : lunarVista)(this.renderer, this.worlds.space);
    if (look === 'orbit') this.earth ??= (older('orbit') ? earthBelow : horizonVista)(this.renderer, this.worlds.space);
    if (look === 'debris') this.wrecks ??= (older('debris') ? graveyard : wreckageVista)(this.renderer, this.worlds.space).catch(e => { this.wrecks = null; console.warn('No wrecks behind the attack scenes', e); }); this.worlds.space.children.forEach(o => { if (o.name === 'graveyard') o.visible = look === 'debris'; if (o.name === 'earth') o.visible = look === 'orbit'; if (o.name === 'moon') o.visible = look === 'moon'; if (o.name === 'fortress') o.visible = look === 'fortress'; if (o.name === 'alien') o.visible = look === 'alien'; if (o.name === 'colony') o.visible = look === 'colony'; if (o.name === 'inside') o.visible = look === 'inside'; if (o.name === 'planet') o.visible = !['orbit', 'moon', 'alien', 'colony', 'inside'].includes(look); });
    if (place !== 'space' && !this.worlds[place]) { this.worlds[place] = daylight(this.renderer, 500, 2300, SKIES[place] ?? (place === 'port' ? PORT_SKY : undefined)).scene; this.worlds[place].add(NATURAL[place] && !older(place) ? NATURAL[place](this.renderer) : place === 'city' ? skyline() : place === 'port' ? harbour() : vista(place)); } this.scene = this.worlds[place] ?? this.worlds.space; if (place !== 'space') { relight(this.scene, time, air); this.air = weather(this.scene, air, time, true); const k = SKY_OF[air]?.haze ?? 1; Object.assign(this.scene.fog, { near: 500 * k, far: 2300 * k }); }
    if (!this.scene.userData.lamp) this.scene.add(this.scene.userData.lamp = new THREE.PointLight(0xffa050, 0, 0, 1.6)); }   // light from shots and blasts. It is always there, so no shader has to be made again
  resize(w, h) { this.camera.aspect = w / h; this.back = Math.max(1, 1.25 / (w / h)); this.camera.updateProjectionMatrix(); }
  // Make everything an attack needs ready behind the loading message: models, pictures, shaders and scenery, drawn once out of sight. Without this the first attack
  // stops the picture for up to half a second. shielded: the ships with an energy barrier. go() turns false when the battle is left
  async prepare(ids, go, shielded = []) {
    this.release(); const r = this.renderer, scene = this.scene, box = new THREE.Group(), effects = new THREE.Group(), small = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }), wide = new THREE.PerspectiveCamera(100, 1, 1, 6000); wide.position.set(0, 20, 160);
    const pause = () => new Promise(f => setTimeout(f)), draw = f => { const was = r.getRenderTarget(); scene.add(box); r.setRenderTarget(small); const out = f(); r.setRenderTarget(was); box.removeFromParent(); return out; };   // shaders for a target differ from shaders for the screen. The box is in the scene only for this moment, because an attack may already be running
    try {
      for (const id of new Set(ids)) { const ship = await loadShip(id, 'mid').catch(() => null); if (!go()) return ship?.dispose(); if (!ship) continue; this.kept.push(dress(ship, id)); box.add(ship); if (shielded.includes(id)) this.kept.push(new Shield(ship)); ship.scale.setScalar(.2); ship.body.traverse(o => { for (const k in o.material) if (o.material[k]?.isTexture) r.initTexture(o.material[k]); }); await pause(); if (!go()) return; }
      await this.wrecks; if (!go()) return; if (scene === this.worlds.space) this.shine(this.place); const at = V(), to = V(9, 0, 0), ship = box.children[0]; if (ship) { this.kept.push(split(ship)); ship.body.visible = true; }
      fireball(effects, at, 5, { n: 2, seconds: .1 }); debris(effects, at, 5, 2, .1); ray(effects, at, to, 1, 0xffffff, .1); shell(effects, at, to, 1, 0xffffff, .1); missile(effects, at, to, 1, 0xffffff, .1, V()); flash(effects, at, 1, 0xffffff, .1); impact(effects, at, V(1, 0, 0), 5, 0xffffff, .3); if (shielded.length) effects.add(chips(1));
      const held = effects.clone(); held.traverse(o => { if (!o.material) return; o.material = o.material.clone(); this.kept.push(o.material); if (o.isInstancedMesh) this.kept.push(o); if (o.geometry.isInstancedBufferGeometry) this.kept.push(o.geometry); }); box.add(held); box.traverse(o => { o.frustumCulled = false; }); await draw(() => r.compileAsync(scene, wide)); if (!go()) return;
      for (const y of [0, 1.3, -1.3]) { wide.rotation.y = y; draw(() => r.render(scene, wide)); await pause(); if (!go()) return; }
    } finally { box.children.filter(o => o.info).forEach(o => o.dispose()); small.dispose(); }
  }
  release() { for (const x of this.kept) (x.clear ?? x.dispose).call(x); this.kept = []; }   // a shader lives as long as something uses it, so these stay until the next battle
  stop() { this.skip = true; this.count++; }   // the battle was left
  async play(a, t, log, before, brief) {   // a: attacker, t: target; before: hull points before the first shot; brief: short scenes
    const id = ++this.count; this.skip = false; this.brief = brief; const [A, B] = await Promise.all([loadShip(a.ship, 'mid'), loadShip(t.ship, 'mid')]); if (id !== this.count) { A.dispose(); B.dispose(); return; } const gap = 230 + A.info.radius + B.info.radius;
    // the player's ship is always on the left
    const left = a.team === 'player' ? A : B, right = left === A ? B : A; left.position.x = -gap / 2; right.position.x = gap / 2; left.rotation.y = Math.PI / 2; right.rotation.y = -Math.PI / 2;
    const who = { [a.id]: { u: a, s: A }, [t.id]: { u: t, s: B } }; for (const { u, s } of Object.values(who)) { dress(s, u.id + u.ship).hurt(before[u.id] / u.maxHp); s.body.traverse(o => { if (o.isMesh) o.receiveShadow = this.shadows; }); }
    if (this.scene === this.worlds.space) this.shine(this.place); this.fx = new THREE.Group(); this.scene.add(A, B, this.fx); A.thrust = B.thrust = .5; for (let i = 0; i < 20; i++) { A.update(.05); B.update(.05); }
    this.hud.open(left === A ? a : t, left === A ? t : a, before); this.on = true;
    try { for (const e of log) { if (this.skip) break; await this.shot(e, who[e.from], who[e.to]); } if (!this.skip) await this.wait(brief ? .15 : .35); }
    finally { if (this.skip) hush(); for (const e of log) this.hud.hp(who[e.to].u, e.hp); this.on = false; this.shake = 0; this.pace = 1; this.lit = null; this.scene.userData.lamp.intensity = 0; this.hud.close(); this.fx.removeFromParent(); this.guards?.forEach(g => g.dispose()); this.guards = null; for (const s of [A, B]) { s.look.dispose(); s.dispose(); } }
  }
  // Where the damage number goes: just above the place that was hit
  on2d(at, r) { const p = at.clone().add(V(0, r * .3, 0)).project(this.camera); return [Math.min(.8, Math.max(-.8, p.x)), Math.min(.55, Math.max(-.6, p.y))].map((n, i) => (i ? 1 - n : n + 1) * 50); }
  wait(s, f) { return this.skip ? Promise.resolve() : tween(s, f); }
  lamp(at, color, power, seconds) { const l = this.scene.userData.lamp, mine = this.lit = {}; l.position.copy(at); l.color.set(color); this.wait(seconds, k => { if (this.lit === mine) l.intensity = power * (1 - k) ** 2; }); }   // light on the hulls from a shot or a blast
  // Camera from a to b, looking at c and then d. All in ship radii from the ship's middle: along the line of fire, up, towards us
  dolly(ship, dir, a, b, c, d, seconds) {
    this.aim(ship); const p = ship.position.clone(), r = ship.info.radius, k = this.back, eye = ([x, y, z]) => V(p.x + dir * x * r * k, p.y + y * r * k, p.z + z * r * k), look = ([x, y, z]) => V(p.x + dir * x * r, p.y + y * r, p.z + z * r), [A, B, C, D] = [eye(a), eye(b), look(c), look(d)], mine = this.cut = {};
    this.wait(seconds, q => { if (this.cut !== mine) return; const e = STILL ? 1 : ease(q); this.eye.lerpVectors(A, B, e); this.look.lerpVectors(C, D, e); });
  }
  async shot(e, F, T) {
    const s = F.s, t = T.s, w = e.weapon, fx = this.fx, brief = this.brief, start = s.position.x, dir = Math.sign(t.position.x - s.position.x), color = s.info.glow, guns = s.muzzles().filter(m => w.mount.includes(m.kind)), size = s.info.radius, big = Math.max(.9, size / 26); this.hud.call(F.u, w.name, T.u, e.stance, e.cover, e);
    // over the attacker's shoulder. A tall, narrow picture looks from further behind, or the target would be outside it
    const shoulder = this.back > 1.6 ? [[-1.7, .78, .62], [-1.4, .64, .54], [1.6, .1, 0], [2, .1, 0]] : [[-1.75, .62, 1.75], [-1.2, .5, 1.62], [.9, .02, -.25], [1.35, 0, -.3]]; this.dolly(s, dir, ...shoulder, brief ? .8 : 1.5);
    if (w.kind === 'beam') { play('charge', size, -dir * .3); for (const { position } of guns) this.wait(brief ? .15 : .55, k => { if (k < .9 && Math.random() < .5) flash(fx, position, size * .05 * (1 + k), color, .12); }); } await this.wait(brief ? .2 : .6); s.thrust = 1;
    const rounds = w.kind === 'beam' ? 1 : w.kind === 'missile' ? 2 : 3, nose = guns[0]?.position ?? V(start + dir * size, 0, 0);
    for (let n = 0; n < rounds && !this.skip; n++) {
      play(w.kind, size, -dir * .3); this.lamp(nose.clone().add(V(dir * big * 4, big * 3, big * 6)), color, 260 * big * big, .5); this.jolt(.8);
      guns.forEach(({ position: from, low }, i) => { const to = from.clone().lerp(t.position, .9).add(V(0, e.hit ? 0 : 14, 0)); flash(fx, from, big * 2.6, color, .22); if (w.kind === 'beam') ray(fx, from, to, big * 1.05 / Math.sqrt(guns.length), color, .8); else if (w.kind === 'missile') missile(fx, from, to, big * .7, color, .8, V(0, (26 + n * 12) * (low ? -1 : 1), i % 2 ? 24 : -14)); else shell(fx, from, to, big * .75, color, .5); }); await this.wait(brief ? .1 : .17);
    }
    await this.wait(brief ? .2 : .45); if (this.skip) return;
    // the target, seen from in front
    s.thrust = .5; const p = t.position, r = t.info.radius, [wide, high, long] = t.info.size, home = p.clone(), roll = t.rotation.x; const held = !!e.barred, far = held || e.broke ? 1.2 * (TIERS[T.u.barrier?.tier - 1] ?? TIERS[0]).layers.at(-1)[0] : 1;   // held: an energy barrier stops the shot. broke: it is too strong for the barrier
     this.dolly(t, dir, [-1.25, .42, 2.35].map(n => n * far), [-.85, .3, 2.05].map(n => n * far), [-.12, .02, 0], [-.05, 0, 0], 1.5); await this.wait(brief ? .06 : .16);
    if (!e.hit || e.stance === 'evade') { t.thrust = 1; this.wait(.5, k => { p.y = home.y + r * (e.hit ? .1 : .24) * ease(k); p.z = home.z - (e.hit ? 0 : r * 1.1) * ease(k); t.rotation.x = roll + ease(k) * .5; }); }
    // where it is hit: each spot moves onto the side of the hull that the camera sees
    const spots = Array.from({ length: Math.max(2, Math.min(5, guns.length)) }, () => V(home.x - dir * r * (.15 + Math.random() * .5), home.y + (Math.random() - .5) * high * .4, (Math.random() - .5) * wide * .3)), cast = new THREE.Raycaster(); t.updateMatrixWorld(true);
    for (const q of spots) for (const near of [1, .6, .25, 0]) { cast.set(V(home.x + (q.x - home.x) * near, home.y + (q.y - home.y) * near, r * 3), V(0, 0, -1)); const on = cast.intersectObject(t.body, true)[0]; if (on) { q.copy(on.point); q.z += r * .03; break; } }
    const wait = (s, f) => this.wait(s, f), guard = (held || e.broke) && new Shield(t, this.scene === this.worlds.space ? 1 : 1.25, T.u.barrier?.tier); if (guard) { (this.guards ??= []).push(guard); guard.rise(guard.at(V(-dir * .72, .16, .68)), wait); if (held) spots.forEach((q, i) => q.copy(guard.at(V(-dir * .72, .16 + (i / (spots.length - 1) - .5) * .3, .68 + i % 2 * .1)))); }   // an energy barrier shows as a shield. The shots come from our side, and end on it if it holds
    const cost = Math.min(1, e.dmg / T.u.maxHp * 1.6 + (e.crit ? .25 : 0) + (e.dead ? .3 : 0));
    spots.forEach((to, i) => { const from = to.clone().add(guard ? V(-dir * 320, 24, 70) : V(-dir * 320, 0, -170)), end = e.hit ? to : to.clone().add(V(dir * 420, 0, 0)), time = e.hit ? .3 : .6; if (w.kind === 'beam') { if (!i) ray(fx, from, end, big * .8, color, .7); } else if (w.kind === 'missile') missile(fx, from, end, big * .7, color, time + .15, V(0, 30, i % 2 ? 20 : -20)); else shell(fx, from, end, big * .75, color, time); });
    await this.wait(w.kind === 'beam' ? .12 : w.kind === 'missile' ? .4 : .28); if (this.skip) return;
    if (held) {
      flash(fx, guard.point, r * .3, 0xffffff, .16); flash(fx, guard.point, r * .55, guard.tint, .4); this.lamp(guard.point.clone().add(V(-dir * r * .1, r * .1, r * .3)), guard.tint, r * r * 1.1, .8); this.jolt(.8); play('block', r, dir * .3); this.hud.damage(T.u, e, this.on2d(guard.point, r));
      guard.flare(wait, brief ? .6 : 1.3);
    } else if (!e.hit) { play('miss', r, dir * .3); this.hud.damage(T.u, e, this.on2d(home, r)); }
    else {
      if (guard) guard.burst(fx, wait, .9, this.puffs(46));
      t.look.hurt(e.hp / T.u.maxHp); spots.forEach((q, i) => tween(i * .045).then(() => { if (this.skip) return; impact(fx, q, V(-dir * .55, .6, .4), r * .42, i % 2 ? 0xffb060 : color, cost); if (cost > .3) fireball(fx, q, r * .16 * (.6 + cost), { n: this.puffs(9), seconds: 1.1, smoke: .35 }); }));
      this.lamp(spots[0].clone().add(V(-dir * r * .2, r * .2, r * .35)), 0xffa860, r * r * 1.5 * cost, .9); this.jolt(1 + 2.4 * cost); play('hit', r, dir * .3, e.crit); this.hud.damage(T.u, e, this.on2d(spots[0], r)); this.wait(.4, k => { p.x = home.x + dir * r * .12 * Math.sin(k * Math.PI); });
      if (!brief) { this.pace = .12; await this.wait(.02); this.pace = 1; }   // the blow holds for a moment
      if (e.dead) return this.fall(t, dir, home);
    }
    await this.wait(brief ? .55 : .95); if (!this.skip) { p.copy(home); t.rotation.x = roll; t.thrust = .5; }
  }
  // The last hit: small blasts along the hull, then the ship breaks up in slow motion
  async fall(t, dir, home) {
    const fx = this.fx, brief = this.brief, r = t.info.radius, [wide, high, long] = t.info.size, L = Math.max(wide, long), along = wide > long ? V(0, 0, 1) : V(1, 0, 0);   // the ship lies along x, or across it if it is wider than long
    await this.wait(brief ? .1 : .3); if (this.skip) return; this.dolly(t, dir, [-1.5, .5, 2.7], [-2.1, .85, 3.5], [0, 0, 0], [.05, 0, 0], brief ? 1.4 : 2.7);
    for (let i = 0; i < (brief ? 1 : 4) && !this.skip; i++) { const q = home.clone().addScaledVector(along, (i / 3 - .5) * L * .7 * -dir).add(V(0, (Math.random() - .5) * high * .4, r * .12)); fireball(fx, q, r * .17, { n: this.puffs(8), seconds: .8, smoke: .3 }); this.lamp(q.clone().add(V(0, r * .1, r * .3)), 0xffa050, r * r * .9, .25); play('explode', r * .5, dir * .2, .3); await this.wait(.11); }
    if (this.skip) return; play('explode', r, dir * .2); this.jolt(4); flash(fx, home, r * .8, 0xfff0d8, .3); fireball(fx, home, r * .52, { n: this.puffs(34), seconds: 2.5, along: along.multiplyScalar(L * .3), smoke: .55 }); debris(fx, home, r * .7, this.puffs(46)); this.lamp(home.clone().add(V(-dir * r * .3, r * .35, r * .8)), 0xffa050, r * r * 3.2, 1.6);
    const bits = split(t); try { this.pace = brief ? 1 : .55; await this.wait(brief ? .9 : 1.5, k => bits.move(k)); } finally { this.pace = 1; bits.clear(); t.visible = false; }
  }
  jolt(n) { if (!STILL) this.shake = n; }
  puffs(n) { return Math.max(4, Math.round(n * this.rich)); }
  update(dt) {
    if (this.scene === this.worlds.space) this.far?.tick(performance.now() / 1000);
    for (const g of [this.beyond, this.colony]) if (g?.visible) g.userData.drift(performance.now() / 1000);
    if (this.scene === this.worlds.space && this.shadows) this.renderer.shadowMap.needsUpdate = true;
    this.time = (this.time ?? 0) + dt; burn(this.time); this.air?.tick(this.time, this.camera.position); this.scene.children.forEach(o => { if (o.info) o.update(dt); o.userData.moving?.forEach(f => f(this.time)); }); this.shake = Math.max(0, this.shake - dt * 5);
    this.camera.position.copy(this.eye).add(V().randomDirection().multiplyScalar(this.shake)); this.camera.lookAt(this.look);
  }
}
