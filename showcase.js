// Ships in 3D behind the front page, in the hangar and while you choose a team. It borrows the sky and light of the attack scenes.
// Each page has an empty box, its berth. The camera is set so that the ships fill the berth, which keeps them clear of titles and buttons on every screen
import * as THREE from 'three';
import { loadShip } from './shared/code/ships.js';
import { V } from './effects.js';

const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches, UP = V(0, 1, 0);
const PATROL = [['pegasus', 0, 0, 0, 0], ['paladin', 74, 24, -96, 0], ['harrier', -74, 14, 22, .12], ['harrier', 52, -26, 46, -.08]];   // ship, x, y, z, roll
export class Showcase {
  constructor(duel) { this.duel = duel; this.on = false; this.camera = new THREE.PerspectiveCamera(30, 1, 1, 6000); this.time = 0; this.ships = new Map(); this.level = 'high'; }
  get scene() { return this.duel.worlds.space; }
  light(k) { this.scene.getObjectByName('backlight').intensity = k; }   // the warm light from behind is weak while you look at paint
  close() { this.light(.7); this.on = false; this.key = null; for (const s of this.ships.values()) s.dispose(); this.ships.clear(); this.berth?.style.removeProperty('background-image'); }
  // kind: 'front', 'bay' (one ship on show) or 'team' (the ships you bring). Ships that were there already stay
  async open(kind, berth, ids = [], picture) {
    if (this.kind !== kind || !this.on) { this.close(); this.kind = kind; this.time = 0; this.turn = 0; } this.on = this.stale = true; this.duel.shine(); this.berth = berth; this.light(kind === 'front' ? .7 : .2); const list = kind === 'front' ? PATROL : ids.map(id => [id]), key = this.key = {}, want = new Map(list.map((l, i) => [l[0] + (kind === 'front' ? i : ''), l]));
    for (const [k, s] of this.ships) if (!want.has(k)) { s.dispose(); this.ships.delete(k); } const size = this.level === 'high' || kind === 'bay' ? 'mid' : 'low'; if (kind === 'bay' && !this.ships.size) berth.style.backgroundImage = `url("${picture}")`;   // the flat picture until the model is there
    this.arrange(want); await Promise.all([...want].map(async ([k, [id]]) => { if (this.ships.has(k)) return; const s = await loadShip(id, kind === 'team' ? 'low' : size).catch(() => null); if (!s) return; if (this.key !== key || this.ships.has(k)) return s.dispose(); s.thrust = s.shown = kind === 'front' ? .75 : .2; this.ships.set(k, s); this.scene.add(s); berth.style.removeProperty('background-image'); this.arrange(want); }));
  }
  // Where each ship belongs. A team stands in rows, the largest in front
  arrange(want) {
    const here = [...want].filter(([k]) => this.ships.has(k)).map(([k, l]) => [this.ships.get(k), l]); this.stale = true; if (this.kind === 'front') { for (const [s, [, x, y, z, roll]] of here) { s.at = V(x, y, z); s.roll = roll; } return; }
    const box = this.berth.getBoundingClientRect(), n = here.length, cols = Math.min(n, box.width > box.height * 1.3 ? Math.max(3, Math.ceil(n / 2)) : n < 5 ? 2 : 3); here.sort(([a], [b]) => b.info.radius - a.info.radius);
    here.forEach(([s], i) => { const row = Math.floor(i / cols), rowed = Math.min(cols, n - row * cols), to = V((i % cols - (rowed - 1) / 2) * 100, 0, -row * 96).applyAxisAngle(UP, -.55); s.roll = 0; s.goal = to; s.at ??= to.clone(); });
  }
  resize() { this.stale = true; }
  // Nothing moves with reduced motion or to save the battery, so it is drawn only when something changed. On phones it runs at half speed
  due() {
    const place = this.kind === 'front' ? this.berth.closest('main').scrollTop : 0; if (place > innerHeight) return false; const box = this.berth.getBoundingClientRect(), key = [box.left, box.top, box.width, box.height, innerWidth, innerHeight].map(Math.round).join(); if (box.bottom < 0 || !box.width) return false;
    if (key !== this.seen) { this.seen = key; this.stale = true; } if (STILL || this.level === 'saver') { const now = this.stale; this.stale = false; return now; } this.odd = !this.odd; return this.level === 'high' || this.odd;
  }
  update(dt) {
    const quiet = STILL || this.level === 'saver', t = quiet ? 0 : this.time += dt * (this.level === 'high' ? 1 : 2), front = this.kind === 'front'; this.duel.far?.tick(t);
    let i = 0; for (const s of this.ships.values()) {
      if (s.goal) s.at.lerp(s.goal, quiet ? 1 : 1 - Math.exp(-dt * 7)); s.position.copy(s.at); if (!quiet) s.position.add(V(Math.sin(t * .23 + i * 2) * 1.6, Math.sin(t * .4 + i * 1.7) * 1.3, Math.sin(t * .17 + i) * 2.5).multiplyScalar(this.kind === 'bay' ? .3 : 1));
      s.rotation.set(0, front ? 2.45 : this.kind === 'bay' ? -1.2 + t * .2 : -1.05, s.roll + (quiet ? 0 : Math.sin(t * .5 + i * 2) * .02), 'YXZ'); s.update(dt); i++;
    }
    this.frame(quiet, front ? .16 + (quiet ? 0 : Math.sin(t * .07) * .05) : -.55, front ? .13 : this.kind === 'bay' ? .3 : .52);
  }
  // Point the camera so that every ship is inside the berth. side and high: from where it looks, in radians
  frame(quiet, side, high) {
    if (!this.ships.size) return; const team = this.kind === 'team'; const box = this.berth.getBoundingClientRect(), top = box.top + (this.kind === 'front' ? this.berth.closest('main').scrollTop : 0), c = this.camera, tall = Math.tan(c.fov * Math.PI / 360) * .96, wide = tall * box.width / box.height;
    const back = V(Math.sin(side) * Math.cos(high), Math.sin(high), Math.cos(side) * Math.cos(high)), right = V().crossVectors(UP, back).normalize(), up = V().crossVectors(back, right), all = [...this.ships.values()].map(s => { const r = s.info.radius, at = s.goal ?? s.at; return [at.dot(right), at.dot(up), at.dot(back), r * (team ? .72 : .97), Math.min(r, r * Math.sin(high) * (team ? .75 : 1) + s.info.size[1] * .5 + r * .12)]; });
    const middle = k => (Math.max(...all.map(a => a[k] + a[k + 3])) + Math.min(...all.map(a => a[k] - a[k + 3]))) / 2, x = middle(0), y = middle(1), far = Math.max(...all.map(a => a[2] + Math.max((Math.abs(a[0] - x) + a[3]) / wide, (Math.abs(a[1] - y) + a[4]) / tall)));
    this.reach = this.reach && this.kind === 'team' && this.was === this.kind && !quiet ? this.reach + (far - this.reach) * .12 : far; this.was = this.kind; const aim = right.multiplyScalar(x).addScaledVector(up, y); c.position.copy(aim).addScaledVector(back, this.reach); c.lookAt(aim.addScaledVector(back, this.reach - 100)); c.aspect = box.width / box.height; c.setViewOffset(box.width, box.height, -box.left, -top, innerWidth, innerHeight);
  }
}
