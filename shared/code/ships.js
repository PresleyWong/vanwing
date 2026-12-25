// Ship loader.
//
//   import { listShips, loadShip } from './shared/code/ships.js';
//   const ship = await loadShip('lancer');      // 'auto': shows the light model at once, swaps by distance
//   scene.add(ship);
//   ship.thrust = 0.8;                           // engine flames, 0 to 1; call ship.update(seconds) every frame
//   ship.muzzles().forEach(m => shoot(m.position, m.direction));
//
// The nose points to +Z and up is +Y. One unit is 3 metres. ship.info is that ship's ship.json.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const BASE = new URL('../ships/', import.meta.url).href;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const once = (cache, key, make) => {   // each file is fetched one time; a failed download may be tried again
  if (!cache.has(key)) cache.set(key, make().catch(e => { cache.delete(key); throw e; }));
  return cache.get(key);
};
const json = path => fetch(BASE + path).then(r => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); });
const lists = new Map(), infos = new Map(), models = new Map();

export const listShips = () => once(lists, 'all', () => json('ships.json'));
export const shipInfo = id => once(infos, id, () => json(`${id}/ship.json`));
export const iconUrl = id => `${BASE}${id}/icon.webp`;
const model = (id, size) => once(models, id + size, async () => {
  const g = (await loader.loadAsync(`${BASE}${id}/${size}.glb`)).scene;
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; for (const k of ['map', 'emissiveMap', 'roughnessMap']) if (o.material[k]) o.material[k].anisotropy = 8; } });
  return g;
});

// Fetch models before they are needed, one after another so play is not slowed
export async function warmUp(ids, size = 'mid') { for (const id of new Set(ids)) await Promise.all([shipInfo(id), model(id, size)]).catch(() => {}); }

// Engine flame: an open cone, brightest at the nozzle, added over whatever is behind it
const flameShape = new THREE.CylinderGeometry(1, .12, 1, 20, 12, true).rotateX(Math.PI / 2).translate(0, 0, -.5);
const flameMaterial = color => new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color(color) }, power: { value: 0 }, time: { value: 0 } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying float d;varying vec3 n;varying vec3 v;void main(){d=-position.z;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;gl_Position=projectionMatrix*p;}',
  fragmentShader: 'uniform vec3 color;uniform float power;uniform float time;varying float d;varying vec3 n;varying vec3 v;void main(){float edge=abs(dot(normalize(n),normalize(v)));float e=max(0.,1.-d);float a=pow(e,1.7)*smoothstep(.0,.7,edge)*(.85+.15*sin(d*26.+time*38.));gl_FragColor=vec4(mix(color,vec3(1.),pow(e,5.)*.55),1.)*a*power*1.5;\n#include <colorspace_fragment>\n}',
});

export class Ship extends THREE.Group {
  constructor(info) {
    super(); this.info = info; this.name = info.name; this.thrust = 0; this.shown = 0;
    this.body = new THREE.Group(); this.add(this.body);
    this.flame = flameMaterial(info.glow);
    this.flames = info.engines.map(e => { const m = new THREE.Mesh(flameShape, this.flame); m.position.fromArray(e.pos); m.userData.r = e.radius; this.add(m); return m; });
    this.update(0);
  }
  update(dt) {
    this.shown += (THREE.MathUtils.clamp(this.thrust, 0, 1) - this.shown) * (1 - Math.exp(-dt * 6));
    const u = this.flame.uniforms; u.time.value += dt; u.power.value = Math.min(1, this.shown * 1.6);
    for (const f of this.flames) { const r = f.userData.r; f.visible = this.shown > .01; f.scale.set(r * .88, r * .88, r * (1.5 + this.shown * 6.5)); }
  }
  // Where shots start and which way they go, in world space
  muzzles() {
    this.updateWorldMatrix(true, false); const q = this.getWorldQuaternion(new THREE.Quaternion());
    return this.info.guns.map(g => ({ kind: g.kind, low: g.low, position: new THREE.Vector3(...g.pos).applyMatrix4(this.matrixWorld), direction: new THREE.Vector3(0, 0, 1).applyQuaternion(q) }));
  }
  // Models are shared between copies of a ship, so only this ship's own flame material is freed
  dispose() { this.removeFromParent(); this.flame.dispose(); }
}

// size: 'low', 'mid', 'high', or 'auto' for low when far away and mid when near
export async function loadShip(id, size = 'auto') {
  const info = await shipInfo(id), ship = new Ship(info);
  if (size !== 'auto') { ship.body.add((await model(id, size)).clone()); return ship; }
  const lod = new THREE.LOD(); lod.addLevel((await model(id, 'low')).clone(), 0); ship.body.add(lod);
  ship.ready = model(id, 'mid').then(g => { lod.levels[0].distance = info.radius * 9; lod.addLevel(g.clone(), 0); }, e => console.warn(`${info.name}: staying on the low model`, e));
  return ship;
}
