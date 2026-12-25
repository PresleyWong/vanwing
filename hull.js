// What battle does to a hull: burns that spread as hull is lost, a few embers when it is nearly gone, and a ship that breaks into three pieces.
// It is all in the ship's own shader, laid over the paint, so the models and the paint stay as they are
import * as THREE from 'three';

export const embers = { value: 0 };   // the time, for the slow glow of the embers
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const burn = seconds => { if (!STILL) embers.value = seconds; };
// Soft random blobs, looked up in a small block of random numbers. Working them out for every pixel cost several times as much
const blobs = (() => { const n = 32, d = new Uint8Array(n ** 3); for (let i = 0, s = 7; i < d.length; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; d[i] = (s ^ s >>> 13) >>> 24; } const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return { value: t }; })();

// u: the numbers of one hull. cut: { along, lo, hi, heat } for one piece of a broken ship, of which only the part between lo and hi is drawn
function lay(material, u, cut) {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { blobs, embers }, cut);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 toShip;varying vec3 vShip;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShip=(toShip*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float hurt,ember,soot,size,seed,embers;uniform sampler3D blobs;varying vec3 vShip;float blob(vec3 p){return texture(blobs,p/32.).r;}${cut ? 'uniform float lo,hi,heat;uniform vec3 along;' : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\nvec3 hp=vShip/size*4.+seed;float burnt=0.,hot=0.;${cut ? 'float at=dot(vShip,along);if(at<lo-size*.2||at>hi+size*.2)discard;float tear=at+((blob(hp*2.5)-.5)*.3+(blob(hp*9.)-.5)*.09)*size,edge=min(tear-lo,hi-tear);if(edge<0.)discard;' : ''}
        if(hurt>.01){float f=blob(hp*vec3(1.2,1.2,.8))*.46+blob(hp*vec3(3.,3.,1.9)+5.)*.38+blob(hp*14.+9.)*.16,limit=mix(.71,.485,hurt);burnt=smoothstep(limit-.09,limit,f)*.3+smoothstep(limit-.01,limit+.05,f)*.68;
        if(ember>0.)hot=ember*smoothstep(.67,.88,blob(hp*15.+blob(hp*31.)*1.5))*smoothstep(limit+.04,limit+.09,f)*smoothstep(.62,.74,blob(hp*2.6+17.))*(.8+.2*sin(embers*2.2+vShip.z));diffuseColor.rgb*=1.-burnt*soot;}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.95,burnt);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-burnt;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.-burnt;totalEmissiveRadiance+=vec3(1.,.2,.03)*hot;${cut ? 'totalEmissiveRadiance+=vec3(1.,.3,.06)*2.6*heat*exp(-edge/(size*.035));if(!gl_FrontFacing){diffuseColor.rgb=vec3(.03);totalEmissiveRadiance=vec3(1.,.27,.05)*heat*(.08+1.5*pow(blob(hp*6.),3.));}' : ''}`);
  }; material.customProgramCacheKey = () => cut ? 'torn' : 'worn'; return material;
}
// Give a ship its own copy of its paint, so that it can be damaged and lit by itself. name: ships with other names burn in other places. soot: how black the burns are. hurt(hull left, 0 to 1; glow of the embers) shows the damage;
// dispose() frees the copies
export function dress(ship, name, soot = .95) {
  ship.updateMatrixWorld(true); const back = ship.matrixWorld.clone().invert(), look = { hurt: { value: 0 }, ember: { value: 0 }, soot: { value: soot }, size: { value: ship.info.radius }, seed: { value: [...name].reduce((n, c) => (n * 7 + c.charCodeAt(0)) % 23, 0) } }, mats = [], hulls = [];
  ship.body.traverse(o => { if (!o.isMesh) return; const toShip = { value: back.clone().multiply(o.matrixWorld) }; o.material = lay(o.material.clone(), { ...look, toShip }); mats.push(o.material); hulls.push([o, toShip]); });
  return ship.look = { mats, all: look, hulls, hurt(left, glow = 1) { look.hurt.value = Math.min(1, Math.max(0, (1 - left) * 1.05)); look.ember.value = glow * THREE.MathUtils.smoothstep(1 - left, .68, .9); }, dispose() { mats.forEach(m => m.dispose()); } };
}
// A destroyed ship breaks into three pieces with torn, glowing edges. It hides the whole hull and gives { move(0 to 1), clear() };
// clear() must be called, also when the scene is skipped. The ship must be dressed
const SPIN = [[.35, .5, .3], [-.25, .16, -.5], [.3, -.42, -.35]], DRIFT = [[.1, .12, -.5], [-.06, -.22, .04], [.08, .2, .55]];
export function split(ship) {
  const [wide, , long] = ship.info.size, r = ship.info.radius, L = Math.max(wide, long), sideways = wide > long, along = sideways ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1), cuts = [-L * .16, L * .17];   // very wide ships break across their wings
  const pieces = [[-1e6, cuts[0]], cuts, [cuts[1], 1e6]].map(([lo, hi], i) => {
    const g = new THREE.Group(), body = ship.body.clone(), mats = [], heat = { value: 1 }, mid = (Math.max(lo, -L / 2) + Math.min(hi, L / 2)) / 2; let n = 0;
    body.traverse(o => { if (!o.isMesh) return; o.material = lay(o.material.clone(), { ...ship.look.all, toShip: ship.look.hulls[n++][1] }, { along: { value: along }, lo: { value: lo }, hi: { value: hi }, heat }); o.material.side = THREE.DoubleSide; o.castShadow = false; mats.push(o.material); });
    body.position.addScaledVector(along, -mid); g.position.copy(along).multiplyScalar(mid); g.add(body); ship.add(g); return { g, mats, heat, mid, spin: SPIN[i], go: sideways ? [DRIFT[i][2], DRIFT[i][1], DRIFT[i][0]] : DRIFT[i] };
  }); ship.body.visible = false; ship.thrust = 0;
  return {
    move(k) { const e = 1 - (1 - k) ** 2; for (const p of pieces) { p.g.position.copy(along).multiplyScalar(p.mid); p.g.position.x += p.go[0] * r * e; p.g.position.y += p.go[1] * r * e; p.g.position.z += p.go[2] * r * e; p.g.rotation.set(p.spin[0] * e, p.spin[1] * e, p.spin[2] * e); p.heat.value = Math.max(.12, 1 - k * .9); } },
    clear() { for (const p of pieces) { p.g.removeFromParent(); p.mats.forEach(m => m.dispose()); } ship.body.visible = true; },
  };
}
