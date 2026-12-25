// The 3D battle map: tiles, terrain, ships and highlights
import * as THREE from 'three';
import { SKY as SKY_OF, weather } from './weather.js';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { loadShip, warmUp } from './shared/code/ships.js';
import { key, powered } from './rules.js';
import { burn, dress } from './hull.js';
import { tween, ease } from './anim.js';
import { play } from './sound.js';
import { V, space, beam, shell, missile, flash, explode } from './effects.js';
import { battleCity, daylight, relight, dispose, DECK } from './city.js';
import { SKIES, battleWilds, puffs } from './wilds.js';
import { battleIsland } from './island.js';
import { battleJungle } from './jungle.js';
import { battlePass } from './highpass.js';
import { battleTundra } from './tundra.js';
import { battleDunes } from './dunes.js';
import { battleOcean } from './ocean.js';
import { battleHarbour } from './harbour.js';
import { battleMetro } from './metro.js';
import { PORT_SKY, battlePort } from './port.js';
import { battleDebris } from './debris.js';
import { battleOrbit } from './orbit.js';
import { battleHorizon } from './horizon.js';
import { battleMoon } from './moon.js';
import { battleLunar } from './lunar.js';
import { battleFortress, bubble, cable } from './fortress.js';
import { battleAlien } from './alien.js';
import { battleColony, flareBand } from './colony.js';
import { battleHabitat } from './habitat.js';
import { battleCitadel } from './citadel.js';
import { battleBrood } from './brood.js';
import { battleWreckage } from './wreckage.js';
import { battleSpace, heavens, farLook } from './deepspace.js';
import { battleInside } from './inside.js';
import { battleGarden } from './garden.js';

const asked = new URLSearchParams(location.search), NATURAL = { island: battleIsland, jungle: battleJungle, mountains: battlePass, tundra: battleTundra, desert: battleDunes, ocean: battleOcean, port: battleHarbour, city: battleMetro };
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const older = place => asked.has('old-' + place);   // ?old-island, ?old-jungle, ?old-mountains, ?old-tundra, ?old-desert, ?old-ocean, ?old-port, ?old-city, ?old-inside, ?old-moon, ?old-orbit, ?old-colony, ?old-fortress, ?old-debris, ?old-alien or ?old-space (rocks, nebula and planets) in the address shows that map as it was, to compare
const T = 10, EXTENT = { fighter: 7, corvette: 8.1, frigate: 9.2, capital: 10.4 }, TEAM = { player: 0x3fa7ff, enemy: 0xff5a4e }, HOVER = 2.6;
const flat = g => g.rotateX(-Math.PI / 2), tileShape = flat(new THREE.PlaneGeometry(T * .93, T * .93)), padShape = flat(new THREE.RingGeometry(3.9, 4.4, 48));
const shieldShape = flat(new THREE.RingGeometry(4.5, 5.5, 24, 1, -Math.PI * .75, Math.PI / 2)), weakShape = flat(new THREE.RingGeometry(4.5, 5.5, 32, 1, Math.PI * .14, Math.PI * .72)), SHARED = [tileShape, padShape, shieldShape, weakShape];
const paint = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

// On the map a ship is seen from far above, and dark paint sinks into dark ground. A thin pale line round its outline lifts it off, and the paint keeps
// its colours. The line is a copy of the hull behind it, pushed out by the same number of pixels at any zoom. The attack scenes don't use it
const RIM = { player: 0xd6eaff, enemy: 0xffd2b8 }, rimSize = { value: new THREE.Vector2(1, 1) };
function rim(team) {
  const m = new THREE.MeshBasicMaterial({ color: RIM[team], side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.rimSize = rimSize; s.vertexShader = 'uniform vec2 rimSize;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vec3 rimN = normalize( normalMatrix * normal ); vec2 rimD = ( projectionMatrix * vec4( rimN, 0. ) ).xy * rimSize; gl_Position.xy += rimD / max( length( rimD ), 1e-4 ) / rimSize * 2.6 * gl_Position.w; vec4 rimB = projectionMatrix * vec4( mvPosition.xy, mvPosition.z - 2.4, 1. ); gl_Position.z = rimB.z / rimB.w * gl_Position.w;`); }; return m;
}

export class BattleMap {
  constructor(renderer) {
    this.rich = true; this.film = this.hurry = false;   // rich: smoke over damaged ships, off to save the battery; film: the camera flies by itself; hurry: the player has tapped to end that
    this.renderer = renderer; this.worlds = { space: this.scene = space(renderer, V(900, -700, -1500), 620, 0xb06a48) }; if (!older('space')) this.far = heavens(this.scene); this.lift = 0; this.towers = []; this.drift = []; this.smoke = new Map(); this.camera = new THREE.PerspectiveCamera(38, 1, 1, 6000);
    this.controls = Object.assign(new MapControls(this.camera, renderer.domElement), { enableDamping: true, enableRotate: false, zoomToCursor: true });
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    this.board = new THREE.Group(); this.marks = new THREE.Group(); this.scene.add(this.board, this.marks); this.ships = new Map(); this.bombs = new Map(); this.time = 0; this.auto = V(); this.edges = () => [1, -1]; this.floor = () => -.86;   // lowest free part of the picture (-1 is the bottom)
    this.cursor = new THREE.Mesh(flat(new THREE.RingGeometry(T * .62, T * .69, 4, 1, Math.PI / 4)), paint(0xffffff, .9)); this.cursor.visible = false; this.scene.add(this.cursor);
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(V(0, 1, 0), 0);
  }
  at(c, r, y = 0) { return V((c - (this.b.cols - 1) / 2) * T, y + this.lift, (r - (this.b.rows - 1) / 2) * T); }
  // Space, a city or the wilds: each has its own scene, and what every battle needs moves into it
  go(place) {
    const earth = place !== 'space'; if (earth && !this.worlds[place]) {
      const { scene, sun } = daylight(this.renderer, 210, 430, SKIES[place] ?? (place === 'port' ? PORT_SKY : undefined)), n = Math.min(innerWidth, innerHeight) < 700 ? 2048 : 4096; this.worlds[place] = scene; Object.assign(this.renderer.shadowMap, { enabled: true, type: THREE.PCFSoftShadowMap, autoUpdate: false });
      sun.castShadow = true; sun.shadow.mapSize.set(n, n); Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 80, bottom: -80, near: 1, far: 320 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
    }
    this.scene = this.worlds[place]; this.scene.add(this.board, this.marks, this.cursor); this.lift = earth ? DECK : 0; this.plane.constant = -this.lift; this.earth = earth;
  }
  async load(b, progress) {
    this.clear(); this.b = b; this.go(b.place); this.bright = this.earth || ['moon', 'alien', 'inside'].includes(b.look); if (this.earth) { const { group, towers, drift, depots } = (NATURAL[b.place] && !older(b.place) ? NATURAL[b.place].bind(null, this.renderer) : b.place === 'city' ? battleCity : b.place === 'port' ? battlePort : battleWilds)(b, (c, r) => this.at(c, r)); this.built = group; this.drift = drift ?? []; this.depots = depots ?? new Map(); this.towers = towers; this.scene.add(group); relight(this.scene, b.time, b.weather); this.air = weather(this.scene, b.weather, b.time, false, [this.lift - .25, b.cols * T / 2, b.rows * T / 2]); this.renderer.shadowMap.needsUpdate = true; } else { this.belt(b); if (this.far) this.far(farLook(b)); else this.scene.getObjectByName('planet').visible = !['orbit', 'moon', 'alien', 'colony', 'inside'].includes(b.look); if (this.far) { this.wild = battleSpace(b, (c, r) => this.at(c, r)); this.scene.add(this.wild.group); } const look = { debris: older('debris') ? battleDebris : battleWreckage, orbit: older('orbit') ? battleOrbit : battleHorizon, moon: older('moon') ? battleMoon : battleLunar, fortress: older('fortress') ? battleFortress : battleCitadel, alien: older('alien') ? battleAlien : battleBrood, colony: older('colony') ? battleColony : battleHabitat, inside: older('inside') ? battleInside : battleGarden }[b.look]; if (look) { const { group, towers, drift, ruins, parts } = await look(this.renderer, b, (c, r) => this.at(c, r)); if (this.b !== b) return dispose(group); this.built = group; this.towers = towers; this.drift = drift; this.ruins = ruins; this.parts = parts ?? null; this.scene.add(group); for (const k in b.works ?? {}) if (!b.works[k].hp) this.scrap(k); } }
    this.showGrid(); this.fires(b); warmUp(Object.keys(b.types), 'low'); this.mines(b); let done = 0;
    await Promise.all(b.units.map(async u => { const ship = await loadShip(u.ship, 'low'); if (this.b !== b) return ship.dispose(); this.place(u, ship); progress?.(++done / b.units.length); }));
    if (this.b === b) this.home();
  }
  // The lines between tiles, the border and the shading that sets the battlefield apart: every map names its own 'grid'. Rings, move and target highlights always stay
  showGrid(on = this.lines ?? true) { this.lines = on; this.scene.traverse(o => { if (o.name === 'grid') o.visible = on; }); }
  belt(b) {   // the map in space: grid, asteroids, nebula, supply buoys
    const w = b.cols * T, h = b.rows * T, pts = [];
    for (let c = 0; c <= b.cols; c++) pts.push(c * T - w / 2, 0, -h / 2, c * T - w / 2, 0, h / 2);
    for (let r = 0; r <= b.rows; r++) pts.push(-w / 2, 0, r * T - h / 2, w / 2, 0, r * T - h / 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const floor = new THREE.Mesh(flat(new THREE.PlaneGeometry(w, h)), paint(0x0d1626, this.far && !b.look ? .5 : .72)); floor.position.y = -.1; floor.name = 'grid'; if (b.look !== 'orbit') floor.renderOrder = -6;
    if (b.look !== 'moon' && !['fortress', 'alien', 'colony', 'inside'].includes(b.look)) this.board.add(floor); const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x6b8bbd, transparent: true, opacity: b.look === 'alien' && this.far ? .6 : .32 })); lines.name = 'grid'; this.board.add(lines);
    const rock = new THREE.MeshStandardMaterial({ color: 0x5a4f48, roughness: .95, flatShading: true, envMapIntensity: .35 }), cloud = cloudTexture();
    let n = 0; const rnd = () => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) + 12345 | 0; return ((n ^ n >>> 15) >>> 0) / 4294967296; };
    for (const [k, kind] of Object.entries(b.terrain)) {
      const [c, r] = k.split(',').map(Number), p = this.at(c, r);
      if (kind === 'wreck' && !this.far) { const m = new THREE.Mesh(tileShape, paint(0x9aa6b4, .15)); m.position.copy(p); this.board.add(m); }
      if (kind === 'rock' && !b.look && !this.far) for (let i = 0; i < 5; i++) { const s = new THREE.IcosahedronGeometry(1, 1), a = s.attributes.position; for (let j = 0; j < a.count; j++) { const f = 1 + .22 * Math.sin(a.getX(j) * 5 + i) + .16 * Math.sin(a.getZ(j) * 7 + n % 7); a.setXYZ(j, a.getX(j) * f, a.getY(j) * f * .8, a.getZ(j) * f); } s.computeVertexNormals(); const m = new THREE.Mesh(s, rock); m.position.copy(p).add(V((rnd() - .5) * 6, rnd() * 4, (rnd() - .5) * 6)); m.scale.setScalar(i ? 1 + rnd() * 1.4 : 3); m.rotation.set(rnd() * 6, rnd() * 6, 0); this.board.add(m); }
      if (kind === 'nebula' && !this.far) { const m = new THREE.Mesh(tileShape, paint(0x6a4fc0, .13)); m.position.copy(p); this.board.add(m); for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, color: i % 2 ? 0x4a3fa8 : 0x7a5ab8, transparent: true, opacity: .2, depthWrite: false })); s.position.copy(p).add(V((rnd() - .5) * 6, 1 + rnd() * 3, (rnd() - .5) * 6)); s.scale.setScalar(12 + rnd() * 6); this.board.add(s); } }
      if (kind === 'supply') { const m = new THREE.Mesh(padShape, paint(0x54e0a0, .9)), q = new THREE.Mesh(tileShape, paint(0x54e0a0, .16)); m.position.copy(p).setY(.05); q.position.copy(p); this.board.add(m, q); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const l = new THREE.Mesh(new THREE.OctahedronGeometry(.55), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x54e0a0).multiplyScalar(2) })); l.position.copy(p).add(V(x * 4.2, 1.2, z * 4.2)); this.board.add(l); } }
    }
  }
  place(u, ship) {
    const size = ship.info.size, k = (u.extent ?? EXTENT[u.class]) / Math.max(size[0], size[2]), g = new THREE.Group(); ship.scale.setScalar(k); ship.position.y = HOVER + (u.extent ? 2.5 : 0) + size[1] * k / 2; ship.rotation.y = Math.atan2(...u.dir);
    const { mats } = dress(ship, u.id + u.ship, .6), hulls = []; ship.body.traverse(o => { if (o.isMesh) { hulls.push(o); if (this.b.time === 'night') o.material.envMapIntensity *= 4; o.castShadow = false; } });   // The burns are paler than in a scene, or a small dark ship would be only a black spot. Shadows on Earth are drawn once, so ships have a soft spot below instead
    mats.rim = rim(u.team); for (const o of hulls) { const line = new THREE.Mesh(o.geometry, mats.rim); line.name = 'rim'; o.add(line); }
    const pad = new THREE.Mesh(padShape, paint(TEAM[u.team], .95)); pad.position.y = .12;
    const hit = new THREE.Mesh(hitShape, unseen); hit.position.y = 3; hit.userData.unit = u;
    let bay = null; if (u.launches) { bay = new THREE.Mesh(tileShape, paint(0xffb02e, 0)); bay.scale.setScalar(1.8); bay.position.y = .06; g.add(bay); }   // glows while the hangar is open
    let dome = null; if (u.field) { dome = bubble(10.5); dome.position.y = -.2; g.add(dome); }   // its energy field
    let arc = null; if (u.plates) {   // a white bar shows the armoured front, an amber bar the weak rear
      arc = new THREE.Group(); const weak = new THREE.Mesh(weakShape, paint(0xffb84a, 1)); weak.material.depthTest = false; weak.renderOrder = 5; arc.add(new THREE.Mesh(shieldShape, paint(0xf2f6ff, .95)), weak); arc.position.y = .16; arc.rotation.y = ship.rotation.y; g.add(arc);
    }
    if (this.bright) { const spot = new THREE.Mesh(tileShape, new THREE.MeshBasicMaterial({ map: spotTexture ??= cloudTexture(), color: 0x000000, transparent: true, opacity: .75, depthWrite: false })); spot.position.set(1.2, .04, -.6); spot.scale.setScalar((u.extent ?? EXTENT[u.class]) / 8); mats.spot = spot.material; g.add(spot); }
    g.add(ship, pad, hit); g.position.copy(this.at(u.c, u.r)); g.visible = u.hp > 0; this.scene.add(g); this.ships.set(u.id, { u, g, ship, pad, hit, mats, arc, bay, dome, trail: null, y: ship.position.y, top: ship.position.y + size[1] * k / 2 }); this.dim(u);
  }
  clear() { this.b = null; this.film = false; this.controls.enabled = true; this.air?.stop(); this.air = null; if (this.wild) dispose(this.wild.group); this.wild = null; this.parts = null; this.cables?.forEach(m => m.removeFromParent()); this.cables = null; if (this.built) dispose(this.built); this.built = null; this.towers = []; this.drift = []; this.smoke.forEach(m => m.removeFromParent()); this.smoke.clear(); this.bombs.forEach(m => m.removeFromParent()); this.bombs.clear(); for (const s of this.ships.values()) { s.g.removeFromParent(); s.ship.look.dispose(); s.trail?.children.forEach(m => m.material.dispose()); s.mats.spot?.dispose(); s.mats.rim.dispose(); s.ship.dispose(); } this.ships.clear(); this.board.traverse(o => { if (!SHARED.includes(o.geometry) && !o.isSprite) o.geometry?.dispose(); o.material?.dispose?.(); }); this.board.clear(); this.show(); }
  dim(u) { const s = this.ships.get(u.id); if (!s) return; const off = u.done && u.team === 'player'; s.mats.forEach(m => { m.color.setScalar(off ? .3 : 1); m.emissiveIntensity = off ? .5 : 3; }); s.mats.rim.color.set(RIM[u.team]).multiplyScalar(off ? .25 : 1); s.pad.material.opacity = off ? .35 : .95; s.ship.look.hurt(u.hp / u.maxHp, off ? .3 : 1.8); const smokes = this.rich && u.hp > 0 && u.hp < u.maxHp * SMOKES; if (smokes && !s.trail) s.g.add(s.trail = trail(this.earth && this.b.time !== 'night')); if (s.trail) s.trail.visible = smokes; }
  // New ships fly out of the carrier that launched them
  async launch(from, units) {
    const b = this.b, s = this.ships.get(from.id); play('engine', 13, .8);
    await Promise.all(units.map(async (u, i) => { const ship = await loadShip(u.ship, 'low'); if (this.b !== b) return ship.dispose(); this.place(u, ship); const n = this.ships.get(u.id), to = n.g.position.clone(), start = s.g.position.clone(); ship.thrust = 1; n.g.scale.setScalar(.3); await tween(.55 + i * .2, k => { n.g.position.lerpVectors(start, to, ease(k)); n.g.scale.setScalar(.3 + .7 * k); }); ship.thrust = .12; }));
  }
  // Hidden ships rise out of the wreckage
  async appear(units) {
    const b = this.b; play('engine', 13, .8);
    await Promise.all(units.map(async (u, i) => { const ship = await loadShip(u.ship, 'low'); if (this.b !== b) return ship.dispose(); this.place(u, ship); const g = this.ships.get(u.id).g, to = g.position.clone(); ship.thrust = 1; g.scale.setScalar(.2); flash(this.scene, to.clone().setY(3), 7, 0xff5a3a, .5); await tween(.6 + i * .15, k => { g.position.copy(to).setY(to.y - 5 * (1 - ease(k))); g.scale.setScalar(.2 + .8 * ease(k)); }); ship.thrust = .12; }));
  }
  // Show the mines that are in the battle now
  mines(b) {
    for (const [k, m] of this.bombs) if (!b.mines[k]) { m.removeFromParent(); this.bombs.delete(k); }
    for (const k in b.mines) if (!this.bombs.has(k)) { const m = mineModel(); m.position.copy(this.at(...k.split(',').map(Number))); this.scene.add(m); this.bombs.set(k, m); }
  }
  async blast(c, r) { play('explode', 14, 0, .6); await explode(this.scene, this.at(c, r, 3), 3.4, 0xff3418); }
  async drop(u, tiles) { const s = this.ships.get(u.id); play('mine'); await Promise.all(tiles.map(([c, r]) => { const m = this.bombs.get(c + ',' + r), to = m.position.clone(); return tween(.45, k => { m.position.lerpVectors(s.g.position, to, ease(k)); m.scale.setScalar(.2 + .8 * k); }); })); }
  // Smoke over buildings that were hit, and over fuel depots that blew up
  fires(b) { for (const k in b.fires ?? {}) if (!this.smoke.has(k)) { const d = this.depots?.get(k); if (d) { d.full.visible = false; d.burnt.visible = true; this.renderer.shadowMap.needsUpdate = true; } const g = new THREE.Group(); for (let i = 0; i < 14; i++) g.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), color: [0x4a4b4e, 0x7c7d7f, 0x9b9b99][i % 3], rotation: i * 2.4, transparent: true, depthWrite: false }))); g.position.copy(this.at(...k.split(',').map(Number))).add(V(-.5, 2, .5)); this.scene.add(g); this.smoke.set(k, g); } }
  heading(u) { const s = this.ships.get(u.id); return this.turn(s, ...u.dir); }
  // Highlights: groups of [colour, opacity, tiles]
  show(...groups) { this.marks.children.forEach(m => m.material.dispose()); this.marks.clear(); groups.forEach(([color, opacity, tiles], i) => tiles.forEach(([c, r]) => { const m = new THREE.Mesh(tileShape, paint(color, this.bright ? Math.min(.78, opacity * 2.4) : opacity)); m.position.copy(this.at(c, r, .03 + i * .02)); this.marks.add(m); })); }
  point(c, r) { this.cursor.visible = c != null; if (c != null) this.cursor.position.copy(this.at(c, r, .2)); }

  // ---------- Camera ----------
  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); const was = this.narrow; this.narrow = w < 700; rimSize.value.set(w, h); if (was !== this.narrow && this.b && !this.film) this.home(); }   // a phone was turned: the bars are in other places
  home() {
    this.auto.set(0, 0, 0);
    const { cols, rows } = this.b, t = Math.tan(this.camera.fov * Math.PI / 360), wide = cols * T * .56 / t / this.camera.aspect, tall = rows * T * .46 / t;
    let d = this.narrow ? Math.min(wide, 7.6 * T * .5 / t / this.camera.aspect) : Math.max(wide, tall) + 14, own = this.b.units.filter(u => u.team === 'player' && u.hp > 0);
    Object.assign(this.controls, { minDistance: 45, maxDistance: Math.max(wide, tall) * 1.5 });
    const at = this.narrow && own.length ? own.reduce((s, u) => s.add(this.at(u.c, u.r)), V()).divideScalar(own.length) : V(0, 0, rows * .45);
    if (this.narrow) at.z -= 11; const look = () => { this.controls.target.copy(at); this.camera.position.copy(at).add(V(0, .82, .57).normalize().multiplyScalar(d)); this.controls.update(); this.camera.updateMatrixWorld(); }; look();
    if (!this.narrow) { const [high, low] = this.edges(), y = r => this.at((cols - 1) / 2, r, HOVER).project(this.camera).y; for (let i = 0; i < 60 && y(-.5) > high; i++) { if (y(rows - .5) > low + .02) { at.z -= .7; at.x -= .9; } else d *= 1.012; look(); } }   // the whole battlefield fits between the bars, so the far row is not under the row of ships. A little to the right, so the orders cover no more of it
    if (this.earth) { const k = SKY_OF[this.b?.weather]?.haze ?? 1, from = d * (1.12 + .23 * k); Object.assign(this.scene.fog, { near: from, far: from + 240 * k }); }   // haze only behind the battlefield
  }
  // The battle opens low behind your fleet, looks up at the enemy and rises to the command view. The next time only the rise is shown
  async opening(whole) {
    const home = this.camera.position.clone(), aim = this.controls.target.clone(), own = this.middle('player'), foe = this.middle('enemy'), way = foe.clone().sub(own).setY(0); if (way.lengthSq() < 1) way.set(0, 0, -1); way.normalize(); const side = V(-way.z, 0, way.x), at = (ahead, across, up) => own.clone().addScaledVector(way, ahead).addScaledVector(side, across).add(V(0, up, 0));
    const [a, b, la, lb] = this.narrow || this.b.look === 'inside' ? [at(-42, 9, 25), at(-31, 3, 28), at(8, 0, 0), at(20, 0, 0)] : [at(-34, 17, 13), at(-24, 6, 17), at(16, 0, 1), at(34, 0, 0)]; this.over(a, b);   // a tall, narrow picture needs more distance to show the fleet, and inside the colony a low camera would see its open end
    await this.track(whole ? [[1.9, a, b, la, lb], [1.3, b, home, lb, aim]] : [[1, V().lerpVectors(b, home, .55), home, V().lerpVectors(lb, aim, .55), aim]], home, aim);
  }
  // It ends with a slow pass over the ships that are left, or, after a defeat, by drawing back from the Raiders
  async ending(won) {
    const centre = this.middle(won ? 'player' : 'enemy'), near = this.b.units.filter(u => u.team === (won ? 'player' : 'enemy') && u.hp > 0).map(u => this.at(u.c, u.r)).sort((p, q) => p.distanceTo(centre) - q.distanceTo(centre))[0], mid = near ?? centre, k = this.narrow ? 1.5 : 1, [a, b] = won ? [V(-24, 15, 27), V(17, 19, 31)] : [V(-6, 30, 34), V(8, 62, 62)], from = mid.clone().addScaledVector(a, k), to = mid.clone().addScaledVector(b, k); this.over(from, to); await this.track([[2.6, from, to, mid, mid]]);
  }
  middle(team) { const l = this.b.units.filter(u => u.team === team && u.hp > 0), all = l.length ? l : this.b.units.filter(u => u.team === team); return all.reduce((s, u) => s.add(this.at(u.c, u.r)), V()).divideScalar(all.length || 1); }
  over(a, b) { const p = V(), high = [...this.towers, ...Object.entries(this.b.terrain).filter(([, kind]) => kind === 'rock').map(([k]) => { const at = this.at(...k.split(',').map(Number)); return { x: at.x, z: at.z, h: this.lift + 8 }; })]; let up = 0; for (let k = 0; k <= 1; k += .1) { p.lerpVectors(a, b, k); for (const t of high) if (Math.hypot(t.x - p.x, t.z - p.z) < 11) up = Math.max(up, t.h + 5 - p.y); } a.y += up; b.y += up; }   // keep above towers and peaks on the way
  async track(shots, home, aim) {   // shots: seconds, camera from and to, looking at this and then that
    const b = this.b; this.film = true; this.hurry = false; this.controls.enabled = false;
    for (const [seconds, a, z, la, lz] of shots) if (!this.hurry) await tween(seconds, k => { if (this.b !== b) return; const e = ease(k); this.camera.position.lerpVectors(a, z, e); this.camera.lookAt(V().lerpVectors(la, lz, e)); });
    if (this.b !== b) return; this.film = false; this.controls.enabled = true; if (home) { this.camera.position.copy(home); this.controls.target.copy(aim); this.controls.update(); this.camera.updateMatrixWorld(); }
  }
  async focus(c, r) {   // slide just far enough to bring a tile out from under the panels or the edge of the picture
    const p = this.at(c, r), s = p.clone().project(this.camera), want = new THREE.Vector2(Math.min(.82, Math.max(-.82, s.x)), Math.min(.7, Math.max(this.floor(), s.y)));
    if (!this.narrow && s.y < .05 && s.x < -.32) want.x = -.32; if (Math.hypot(want.x - s.x, want.y - s.y) < .02) return;
    this.ray.setFromCamera(want, this.camera); const hit = this.ray.ray.intersectPlane(this.plane, V()); if (!hit) return;
    await this.slide(p.sub(hit).setY(0));
  }
  rest() { if (!this.narrow && this.auto.length() > 1) return this.slide(this.auto.clone().negate()); }   // back to where the player left the camera
  async slide(go) {
    this.auto.add(go); const from = this.controls.target.clone(), cam = this.camera.position.clone();
    await tween(.3, k => { const e = go.clone().multiplyScalar(ease(k)); this.controls.target.copy(from).add(e); this.camera.position.copy(cam).add(e); });
  }
  pick(x, y) {   // screen position (-1 to 1) to a tile
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera); const hit = this.ray.intersectObjects([...this.ships.values()].filter(s => s.u.hp > 0).map(s => s.hit), false)[0]; if (hit) return [hit.object.userData.unit.c, hit.object.userData.unit.r];
    const p = this.ray.ray.intersectPlane(this.plane, V()); if (!p) return null; const c = Math.round(p.x / T + (this.b.cols - 1) / 2), r = Math.round(p.z / T + (this.b.rows - 1) / 2); return c >= 0 && r >= 0 && c < this.b.cols && r < this.b.rows ? [c, r] : null;
  }
  screen(u, lift = 1) { const s = this.ships.get(u.id), p = s.g.position.clone(); p.y = s.top + lift; p.project(this.camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight, p.z < 1]; }

  // ---------- Ships ----------
  async turn(s, x, z) { const from = s.ship.rotation.y, d = Math.atan2(Math.sin(Math.atan2(x, z) - from), Math.cos(Math.atan2(x, z) - from)); if (Math.abs(d) > .02) await tween(.14, k => { s.ship.rotation.y = from + d * ease(k); if (s.arc) s.arc.rotation.y = s.ship.rotation.y; }); }
  async fly(u, path) {
    const s = this.ships.get(u.id); s.ship.thrust = 1; if (path.length > 1) play('engine', s.ship.info.radius, (path.length - 1) * .2);
    for (let i = 1; i < path.length; i++) { const a = this.at(...path[i - 1]), z = this.at(...path[i]), d = z.clone().sub(a); if (Math.abs(path[i][0] - path[i - 1][0]) + Math.abs(path[i][1] - path[i - 1][1]) > 1) { await this.jump(s, a, z); continue; } await this.turn(s, d.x, d.z); await tween(.17, k => s.g.position.lerpVectors(a, z, k)); }
    s.ship.thrust = .12;
  }
  // A solar flare: a band of light sweeps over the map from the left, where the sun is
  async flare() { const m = flareBand(this.b.rows * T * 1.5), w = this.b.cols * T / 2 + 45; m.position.set(-w, 6, 0); this.scene.add(m); play('ram', 40); await tween(1.1, k => { m.position.x = w * (2 * k - 1); m.material.opacity = Math.min(1, 4 * k, 4 * (1 - k)); }); m.removeFromParent(); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }
  // A window breaks: a flash and flying glass (the scenery swaps the pane for the hole)
  async smash(c, r) { play('mine'); const p = this.at(c, r, .4); flash(this.scene, p, 9, 0xcfe8ff, .4); const m = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.45), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true }), 30), way = Array.from({ length: 30 }, () => V((Math.random() - .5) * 13, 2 + Math.random() * 6, (Math.random() - .5) * 13)), x = new THREE.Object3D(); this.scene.add(m); await tween(.7, k => { way.forEach((v, i) => { x.position.copy(p).addScaledVector(v, k); x.position.y -= 9 * k * k; x.rotation.set(k * 9 + i, k * 7, i); x.updateMatrix(); m.setMatrixAt(i, x.matrix); }); m.instanceMatrix.needsUpdate = true; m.material.opacity = 1 - k * k; }); m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); }
  // The ship settles into its berth
  async berth(u) { const s = this.ships.get(u.id), a = s.y; await this.turn(s, 0, -1); s.ship.thrust = .02; play('repair'); await tween(1, k => { s.y = a - 1.4 * ease(k); }); }
  // Through a jump gate: the ship shrinks away in one and grows out of its twin
  async jump(s, a, z) {
    const up = V(0, 3, 0); play('charge', s.ship.info.radius); flash(this.scene, a.clone().add(up), 5, 0xffffff, .4); await tween(.2, k => { s.g.scale.setScalar(Math.max(.02, 1 - k)); }); s.g.position.copy(z); flash(this.scene, z.clone().add(up), 6, 0xffffff, .45); await tween(.25, k => { s.g.scale.setScalar(Math.max(.02, ease(k))); }); s.g.scale.setScalar(1);
  }
  // Gravity: ships slide to the tile below them
  async pull(units) { play('engine', 13, .5); await Promise.all(units.map(u => { const g = this.ships.get(u.id).g, a = g.position.clone(), z = this.at(u.c, u.r); return tween(.55, k => g.position.lerpVectors(a, z, k * k)); })); }
  put(u) { const s = this.ships.get(u.id); s.g.position.copy(this.at(u.c, u.r)); s.ship.rotation.y = Math.atan2(...u.dir); }
  face(a, t) { const s = this.ships.get(a.id), d = this.at(t.c, t.r).sub(this.at(a.c, a.r)); return this.turn(s, d.x, d.z); }
  async fire(e, from, to) {   // the short version of an attack, played on the map
    const s = this.ships.get(from.id), t = this.ships.get(to.id); await this.face(from, to);
    const color = s.ship.info.glow, aim = t.g.position.clone().setY(t.y); if (!e.hit) aim.add(V(5, 2, 0)); const kind = e.weapon.kind;
    if (kind === 'ram') { const home = s.g.position.clone(), go = t.g.position.clone().sub(home).multiplyScalar(.5); play('ram', s.ship.info.radius); await tween(.45, k => { s.g.position.copy(home).addScaledVector(go, k * k); }); tween(.35, k => { s.g.position.copy(home).addScaledVector(go, 1 - ease(k)); }); } else await this.volley(s, e.weapon, aim);
    if (e.hit) play('hit', t.ship.info.radius, 0, e.crit); else play('miss', t.ship.info.radius); if (e.hit) await flash(this.scene, aim, e.crit ? 5 : 3.4, color, .25);
  }
  async burn(u) { play('explode', 9, 0, .5); await explode(this.scene, this.at(u.c, u.r).add(V(3.3, 4, -3.3)), 2.2, 0xffa050); }
  // An enemy fires on the base. at is the base tile it hits
  async strike(u, w, c, r) {
    const s = this.ships.get(u.id), aim = this.at(c, r, 2.5); await this.face(u, { c, r }); if (w.kind === 'ram') { const home = s.g.position.clone(), go = this.at(c, r).sub(home).multiplyScalar(.45); play('ram', s.ship.info.radius); await tween(.45, k => { s.g.position.copy(home).addScaledVector(go, k * k); }); tween(.35, k => { s.g.position.copy(home).addScaledVector(go, 1 - ease(k)); }); } else await this.volley(s, w, aim);
    play('hit', 20); await flash(this.scene, aim, 5, 0xffa050, .3);
  }
  // A fortress: its parts go dark when they are destroyed, turrets follow the nearest of your ships, and cables of light run
  // from the generators to the ship whose energy field they power
  scrap(k) { const x = this.parts?.get(k); if (!x || x.dead) return; x.dead = true; x.frame.visible = false; x.mats.forEach((m, i) => m.color.setScalar(i === x.mats.length - 1 || (x.core && i) ? .02 : .16)); if (x.head) x.head.rotation.x = .3; }
  async battery(k, u) {   // a turret fires at a ship
    const x = this.parts?.get(k); if (!x) return; const to = this.at(u.c, u.r, 4), dir = to.clone().sub(x.at).normalize(); x.head.rotation.y = Math.atan2(dir.x, dir.z); play('shell', 12);
    await Promise.all([-1, 1].map(s => shell(this.scene, x.at.clone().addScaledVector(dir, 5).add(V(dir.z * s, 3.1, -dir.x * s)), to, .3, 0xff7a4a, .24))); play('hit', 12); await flash(this.scene, to, 3.4, 0xff7a4a, .25);
  }
  fortress(dt) {
    const own = [...this.ships.values()].filter(s => s.u.hp > 0), mine = own.filter(s => s.u.team === 'player'), boss = own.find(s => s.dome), on = powered(this.b); let n = 0; this.cables ??= [];
    for (const x of this.parts.values()) {
      if (x.head && !x.dead && mine.length) { const near = mine.reduce((a, s) => s.g.position.distanceToSquared(x.at) < a.g.position.distanceToSquared(x.at) ? s : a), d = Math.atan2(near.g.position.x - x.at.x, near.g.position.z - x.at.z) - x.head.rotation.y; x.head.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 2.5); }
      if (x.core) { let m = this.cables[n]; if (!m) { m = this.cables[n] = cable(); this.scene.add(m); } n++; m.visible = !x.dead && !!boss; if (m.visible) { const a = x.at.clone().setY(6.6), z = boss.g.position.clone().setY(6), l = a.distanceTo(z); m.position.copy(a).add(z).multiplyScalar(.5); m.lookAt(z); m.scale.set(1, 1, l); m.material.opacity = .4 + .2 * Math.sin(this.time * 6 + n); } }
    }
    if (boss) { boss.dome.visible = on; boss.dome.userData.net.opacity = .26 + .08 * Math.sin(this.time * 2); boss.dome.userData.net.map.offset.x = this.time * .02; }
  }
  baseAt() { const t = this.b.base.tiles, n = t.length; return this.at(t.reduce((s, p) => s + p[0], 0) / n, Math.min(...t.map(p => p[1])) - .3, 6); }
  spot(at) { const p = at.clone().project(this.camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight, p.z < 1]; }
  async ruin() { const t = this.b.base.tiles; play('explode', 40, 0, 1); await Promise.all([...t.map(async ([c, r], i) => { await tween(i * .18); await explode(this.scene, this.at(c, r, 2), 6, 0xffa050); }), tween(.5).then(() => this.ruins?.forEach(m => m.color.setScalar(.1)))]); }
  async sweep(u, w, c, r) { const s = this.ships.get(u.id); await this.face(u, { c, r }); await this.volley(s, w, this.at(c, r, 3)); }
  async volley(s, weapon, aim) {
    const kind = weapon.kind, color = s.ship.info.glow, guns = s.ship.muzzles().filter(m => weapon.mount.includes(m.kind)); play(kind, s.ship.info.radius);
    await Promise.all(guns.map((m, i) => kind === 'beam' ? beam(this.scene, m.position, aim, .35, color, .4) : kind === 'missile' ? missile(this.scene, m.position, aim, .22, color, .5, V(i % 2 ? 6 : -6, 5, 0)) : shell(this.scene, m.position, aim, .28, color, .22)));
  }
  async destroy(u, loud = 1) { const s = this.ships.get(u.id), p = s.g.position.clone().setY(s.y); play('explode', s.ship.info.radius, 0, loud); setTimeout(() => { s.g.visible = false; }, 350); await explode(this.scene, p, 6, s.ship.info.glow); s.g.visible = false; }
  // Towers and peaks in front of a ship or the cursor turn see-through
  clearView(dt) {
    const eye = this.camera.position, seek = [...this.ships.values()].filter(s => s.u.hp > 0).map(s => s.g.position); if (this.cursor.visible) seek.push(this.cursor.position);
    for (const t of this.towers) {
      const hides = seek.some(p => { const k = (t.z - p.z) / (eye.z - p.z); return k > 0 && k < 1 && Math.abs(p.x + (eye.x - p.x) * k - t.x) < 5.5 && p.y + 1 + (eye.y - p.y) * k < t.h + 1; }), was = t.seen; t.seen += ((hides ? .25 : 1) - t.seen) * Math.min(1, dt * 7); if (Math.abs(t.seen - was) < .001) continue;
      for (const m of t.mats) { const clear = t.seen < .98; if (m.transparent !== clear) { m.transparent = clear; m.needsUpdate = true; } m.opacity = clear ? t.seen : 1; }
    }
  }
  update(dt) {
    this.time += dt; burn(this.time); if (this.air) { const o = this.controls.target; this.air.tick(this.time, (this.sight ??= V()).set(o.x, 34, o.z)); } if (this.scene === this.worlds.space) { this.far?.tick(this.time); this.wild?.tick(this.time); } if (this.parts && this.b) this.fortress(dt); if (this.towers.length) this.clearView(dt); for (const f of this.drift) f(this.time); for (const g of this.smoke.values()) g.children.forEach((s, i) => { const k = (this.time * .13 + i / 14) % 1; s.position.set(k * 4 + Math.sin(i * 2.4) * .9, k * 7, -k * 2.4 + Math.cos(i * 2.4) * .9); s.scale.setScalar(4.2 + k * 6); s.material.opacity = 1.3 * Math.min(1, k * 6) * (1 - k) + .001; });
    if (this.b && !this.film) { const t = this.controls.target, w = this.b.cols * T / 2, h = this.b.rows * T / 2 + (this.narrow ? 25 : 8), x = Math.min(w, Math.max(-w, t.x)), z = Math.min(h, Math.max(-h, t.z)); this.camera.position.x += x - t.x; this.camera.position.z += z - t.z; t.x = x; t.z = z; }
    for (const s of this.ships.values()) { if (!s.ship.thrust) s.ship.thrust = .12; s.ship.position.y = s.y + Math.sin(this.time * 1.3 + s.u.id * 2) * .22; if (s.bay) s.bay.material.opacity = s.u.open ? .42 + .2 * Math.sin(this.time * 4) : 0; s.ship.update(dt); if (s.trail?.visible) s.trail.children.forEach((m, i) => { const k = ((STILL ? 0 : this.time * .2) + i / s.trail.children.length) % 1; m.position.set(.8 + k * 5, s.y + 1 + k * 3, -k * 2.2 + Math.sin(i * 2.4) * .5); m.scale.setScalar(2 + k * 4.4); m.material.opacity = s.trail.userData.thick * Math.min(1, k * 6) * (1 - k); }); }
    for (const m of this.bombs.values()) { m.children[0].rotation.y = this.time * .7; m.children[0].position.y = 3 + Math.sin(this.time * 1.7 + m.position.x) * .25; m.children[1].material.opacity = .13 + .07 * Math.sin(this.time * 4); }
    this.cursor.material.opacity = .65 + .3 * Math.sin(this.time * 5); if (!this.film) this.controls.update();
  }
}
// Thin smoke over a ship that has little hull left: dark against bright ground, pale at night and in space
const SMOKES = .4, trail = day => { const g = new THREE.Group(); g.userData.thick = day ? 4 : 1.6; for (let i = 0; i < 7; i++) g.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), color: day ? 0x2e3034 : 0xb8babd, rotation: i * 2.4, transparent: true, depthWrite: false }))); return g; };
let spotTexture = null; const hitShape = new THREE.BoxGeometry(T * .8, 5, T * .8), unseen = new THREE.MeshBasicMaterial({ visible: false });   // what a tap on a ship hits
// A dark spiked ball with a red ring, over a red tile
const mineParts = { ball: new THREE.IcosahedronGeometry(1.35, 1), spike: new THREE.ConeGeometry(.28, 1.1, 5).translate(0, 1.7, 0), ring: new THREE.TorusGeometry(1.5, .17, 6, 28).rotateX(Math.PI / 2), dark: new THREE.MeshStandardMaterial({ color: 0x4a4e58, roughness: .6, metalness: .6, flatShading: true }), hot: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3418).multiplyScalar(3) }), tile: paint(0xff3418, .3) };
function mineModel() {
  const m = new THREE.Group(), body = new THREE.Group(), p = mineParts; body.add(new THREE.Mesh(p.ball, p.dark), new THREE.Mesh(p.ring, p.hot)); const up = V(0, 1, 0);
  for (const d of [[0, 1, 0], [0, -1, 0], [1, .6, 0], [-1, .6, 0], [0, .6, 1], [0, .6, -1], [.8, -.7, .8], [-.8, -.7, -.8]]) { const s = new THREE.Mesh(p.spike, p.dark); s.quaternion.setFromUnitVectors(up, V(...d).normalize()); body.add(s); }
  const tile = new THREE.Mesh(tileShape, p.tile); tile.position.y = .02; m.add(body, tile); return m;
}
function cloudTexture() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 4, 64, 64, 64); f.addColorStop(0, 'rgba(255,255,255,.75)'); f.addColorStop(.5, 'rgba(255,255,255,.25)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
