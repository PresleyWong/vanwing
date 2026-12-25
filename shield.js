// The hexagon shield of a ship with an energy barrier. It is out of sight until a shot arrives, lights up where the shot lands and fades again, or bursts.
// It only shows what the rules did (attack in rules.js): the shield holds (barred) or the shot is too strong for it (broke)
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { ease } from './anim.js';
import { V } from './effects.js';

// The three tiers of barrier (upgrades.js), each with its colour and layers: [size, light, size of the hexagons, a second line inside each hexagon, a filled plate in it]
export const TIERS = [
  { tint: 0x58b8ff, layers: [[1, 1, .13, 0, 0]] },
  { tint: 0x3fe6c4, layers: [[1, 1, .13, 1, 0], [1.08, .5, .26, 0, 0]] },
  { tint: 0xa88cff, layers: [[1, 1, .13, 1, 1], [1.075, .5, .26, 0, 0], [1.15, .55, .26, 1, 0]] },
];
const AMBER = 0xff8a2c;
// All layers of a shield share these, so they light up and burst as one
const shared = (r, color) => ({ hit: { value: V() }, color: { value: new THREE.Color(color) }, r: { value: r }, t: { value: 0 }, power: { value: 0 }, hole: { value: 0 } });
const field = (uniforms, bright, cell, inner, plate) => new THREE.ShaderMaterial({
  uniforms: { ...uniforms, bright: { value: bright }, cell: { value: cell }, inner: { value: inner }, plate: { value: plate } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,   // light alone would vanish against a bright sky
  vertexShader: 'varying vec3 p,n,v;void main(){p=position;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;gl_Position=projectionMatrix*q;}',
  // The hexagons are laid out round the place that was hit, so they are regular there. x: the place in a cell and the cell's middle, c: how far that cell is from the hit
  fragmentShader: `uniform vec3 hit,color;uniform float r,t,power,hole,bright,cell,inner,plate;varying vec3 p,n,v;
  vec4 hex(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);return dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy*s):vec4(h.zw,(c.zw+.5)*s);}
  void main(){vec3 d=p-hit,h=normalize(hit),a=normalize(cross(vec3(0.,1.,.01),h)),b=cross(h,a);vec2 q=vec2(dot(d,a),dot(d,b));q=q/max(length(q),1e-4)*length(d)/r;
  vec4 x=hex(q/cell);vec2 in1=abs(x.xy);float e=.5-max(dot(in1,vec2(.5,.8660254)),in1.x),c=length(x.zw)*cell,rnd=fract(sin(dot(floor(x.zw*2.+.5),vec2(12.9,78.2)))*43758.5);
  if(hole>0.&&c<hole*(.8+.4*rnd))discard;
  float w=(c-t*2.1)/.17,front=exp(-w*w)*exp(-c*1.5)*.6,glow=exp(-c*4.6)*(1.-smoothstep(.15,1.1,t)*.75),lit=glow*1.25+front*.8;
  float line=max(1.-smoothstep(.025,.075,e),inner*(1.-smoothstep(.015,.04,abs(e-.17)))),core=plate*smoothstep(.2,.24,e),fill=.1+.25*(1.-smoothstep(0.,.34,e))+core*.45,rim=pow(max(0.,1.-abs(dot(normalize(n),normalize(v)))),2.6),torn=hole>0.?exp(-max(0.,c-hole)*7.):0.;
  float s=(lit*(line*1.25+fill*(.6+.8*rnd))+rim*(.5+.35*line)*(.4+lit)+torn*(line*1.6+.35)+line*.045+core*.05)*power;if(!gl_FrontFacing)s*=.28;
  gl_FragColor=vec4(mix(color,vec3(1.),clamp(glow*.45*line,0.,.6))*s*1.9*bright,clamp(s*.42,0.,.62));}`,
});

// The smallest rounded shape that holds every point of the ship, with a little room to spare. ROUND: 2 is an egg, higher is boxier and follows long ships more closely.
// Worked out once for each ship, behind the loading message
const ROUND = 2.6, SPARE = 1.05, bend = n => Math.abs(n) ** ROUND, norm = (x, y, z) => (bend(x) + bend(y) + bend(z)) ** (1 / ROUND), shapes = new Map(), at = V();
function shape(ship) {
  const { name, radius: r } = ship.info; if (shapes.has(name)) return shapes.get(name);
  ship.updateMatrixWorld(true); const back = ship.matrixWorld.clone().invert(), box = new THREE.Box3(), pts = []; ship.body.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position, m = back.clone().multiply(o.matrixWorld); for (let i = 0; i < a.count; i++) { box.expandByPoint(at.fromBufferAttribute(a, i).applyMatrix4(m)); pts.push(at.x, at.y, at.z); } });
  const mid = box.getCenter(V()), half = box.getSize(V()).multiplyScalar(.5).max(V(r * .2, r * .2, r * .2)); for (let i = 0; i < pts.length; i += 3) { pts[i] = bend((pts[i] - mid.x) / half.x); pts[i + 1] = bend((pts[i + 1] - mid.y) / half.y); pts[i + 2] = bend((pts[i + 2] - mid.z) / half.z); }
  let best = null; for (let y = .8; y < 1.9; y += .15) for (let x = .8; x < 1.9; x += .15) { const X = 1 / bend(x), Y = 1 / bend(y); let far = 0; for (let i = 0; i < pts.length; i += 3) far = Math.max(far, pts[i] * X + pts[i + 1] * Y + pts[i + 2]); const k = far ** (1 / ROUND), size = x * y * k ** 3; if (!best || size < best.size) best = { size, axes: V(half.x * x, half.y * y, half.z).multiplyScalar(k * SPARE) }; }
  const axes = best.axes, ball = new THREE.IcosahedronGeometry(1, 24); ball.deleteAttribute('normal'); ball.deleteAttribute('uv'); const P = ball.attributes.position; for (let i = 0; i < P.count; i++) { at.fromBufferAttribute(P, i); at.divideScalar(norm(at.x, at.y, at.z)).multiply(axes).add(mid); P.setXYZ(i, at.x, at.y, at.z); }
  const geometry = mergeVertices(ball, r * 1e-4); geometry.computeVertexNormals(); const made = { axes, mid, geometry }; shapes.set(name, made); return made;
}

const chip = new THREE.CylinderGeometry(1, 1, .06, 6), place = new THREE.Object3D();
export class Shield {
  // bright: more on Earth, where the sky is light
  constructor(ship, bright = 1, tier = 1) {
    const { tint, layers } = TIERS[tier - 1] ?? TIERS[0], u = shared(ship.info.radius, tint); this.ship = ship; this.shape = shape(ship); this.tint = tint; this.u = u; this.out = layers.at(-1)[0]; this.mesh = new THREE.Group(); ship.add(this.mesh);
    this.parts = layers.map(([size, light, ...look], i) => { const m = new THREE.Mesh(this.shape.geometry, field(u, bright * light, ...look)); m.scale.setScalar(size); m.position.copy(this.shape.mid).multiplyScalar(1 - size); m.renderOrder = 5 + i; this.mesh.add(m); return m; });
  }
  // The point of the outer layer in this direction (in the world) from the ship's middle
  at(way) { const { axes, mid } = this.shape, d = way.clone().normalize().applyQuaternion(this.ship.quaternion.clone().invert()); return this.ship.localToWorld(d.divideScalar(norm(d.x / axes.x, d.y / axes.y, d.z / axes.z) / this.out).add(mid)); }
  // The shot is on its way to this point: a faint shield. wait is the clock of the scene
  rise(point, wait) { const u = this.u; u.hit.value.copy(this.ship.worldToLocal(point.clone())); this.point = point; return wait(.18, k => { if (!this.struck) u.power.value = k * .32; }); }
  // It holds: a ring of light runs over the hexagons, then the shield fades
  flare(wait, seconds) { const u = this.u; this.struck = true; return wait(seconds, k => { const t = k * seconds; u.t.value = t; u.power.value = Math.min(1, .8 + t * 4) * (1 - THREE.MathUtils.smoothstep(k, .5, 1)); }); }
  // Too strong a hit: the hexagons burst round it, the rest turns amber and goes out
  burst(fx, wait, seconds, n) {
    const u = this.u, r = this.ship.info.radius, from = this.point, out = from.clone().sub(this.ship.position).normalize(), m = chips(n); this.struck = true; u.color.value.set(AMBER); fx.add(m); this.chips = m;
    const bits = Array.from({ length: n }, () => ({ from: V().randomDirection().multiplyScalar(r * .3 * Math.random()).add(from), way: V().randomDirection().multiplyScalar(.75).add(out).normalize(), far: r * (.25 + Math.random() * 1.05), size: r * (.012 + Math.random() * .034), turn: Math.random() * 6 }));
    return wait(seconds, k => { u.t.value = k * seconds; u.hole.value = .12 + ease(k) * 1.3; u.power.value = 1 - k; m.material.opacity = 1 - k * k; bits.forEach((b, i) => { place.position.copy(b.from).addScaledVector(b.way, b.far * (1 - (1 - k) ** 2)); place.rotation.set(b.turn + k * 5, b.turn * 2 + k * 3, b.turn); place.scale.setScalar(b.size * (1 - k * k) + .001); place.updateMatrix(); m.setMatrixAt(i, place.matrix); }); m.instanceMatrix.needsUpdate = true; });
  }
  dispose() { this.mesh.removeFromParent(); this.parts.forEach(m => m.material.dispose()); if (this.chips) { this.chips.removeFromParent(); this.chips.material.dispose(); this.chips.dispose(); } }   // the shape stays for the next time
}
export function chips(n) { const m = new THREE.InstancedMesh(chip, new THREE.MeshBasicMaterial({ color: new THREE.Color(AMBER).multiplyScalar(1.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n); m.frustumCulled = false; return m; }
