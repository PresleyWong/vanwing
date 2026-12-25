// The place beyond the jump gates, for the battle map and for the attack scenes. All made in code.
// The ground and sky are lit from inside in dull green
import * as THREE from 'three';
import { builder } from './orbit.js';

const T = 10, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), COLD = 0xcfe2ff, SHELL = 0x17191f, BONE = 0x8d8a7c; export const GATE = [0xffc23d, 0xb98aff, 0x5fe0b0];
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a), lamp = (color, power) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });
const lit = (b, material) => { const m = b.mesh(); m.material.dispose(); m.material = material; return m; };
// A body drawn along a line: f(t) gives its middle p, the directions across r and up u, and its half width w and half thickness h
export function sweep(f, n = 18, m = 10) {
  const p = [], ix = []; for (let i = 0; i <= n; i++) { const s = f(i / n); for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2, q = s.p.clone().addScaledVector(s.r, Math.cos(a) * s.w).addScaledVector(s.u, Math.sin(a) * s.h); p.push(q.x, q.y, q.z); if (i < n) { const k = (j + 1) % m, A = i * m + j, B = i * m + k; ix.push(A, B, A + m, B, B + m, A + m); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// A tall curved blade. It stands at 0,0,0, l high, and leans by lean towards +x
export const blade = (l, w, lean) => { const at = t => V(lean * l * t * t, l * t); return t => { const p = at(t), d = at(Math.min(1, t + .02)).sub(at(Math.max(0, t - .02))).normalize(), k = Math.sin(Math.PI * Math.min(1, .3 + t * .7)) ** .8; return { p, r: V(0, 0, 1), u: V(d.y, -d.x), w: w * k + .01, h: w * .3 * k + .01 }; }; };
const edgeLight = (b, f, thick) => { for (const s of [-1, 1]) { const pts = Array.from({ length: 9 }, (_, i) => { const x = f(.1 + i / 8 * .86); return x.p.clone().addScaledVector(x.r, s * x.w); }); b.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, thick, 5)); } };

// ---------- Sky and ground ----------
const NOISE = `float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;
export function sky(power) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { time: { value: 0 }, power: { value: power } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float time;uniform float power;${NOISE}void main(){vec3 p=normalize(d);float w=fbm(p*2.2+vec3(0.,time*.012,0.)),k=fbm(vec3(p.x*3.+w*2.6,p.y*6.+w*3.2,p.z*3.-time*.01));float band=smoothstep(.36,.78,k),vein=pow(1.-abs(2.*fbm(p*4.+w*2.)-1.),9.);vec3 c=mix(vec3(.007,.02,.026),vec3(.05,.17,.15),band);c+=vec3(.16,.22,.13)*vein*band;gl_FragColor=vec4(c*power,1.);}` })); m.renderOrder = -10; m.frustumCulled = false; return m;
}
// A skin stretched over the ground: pale cells with dark borders and slow light under it. fade is where it ends, in units from the middle
function skin(w, d, cell, fade, power) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 } }, vertexShader: 'varying vec3 a;varying vec2 q;void main(){q=position.xz;a=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 a;varying vec2 q;uniform float time;${NOISE}vec2 h2(vec2 p){return vec2(h3(vec3(p,1.7)),h3(vec3(p,8.3)));}void main(){vec2 p=a.xz/${cell.toFixed(1)}+.35*vec2(n3(vec3(a.xz*.05,1.)),n3(vec3(a.xz*.05,5.)));vec2 i=floor(p),f=fract(p);float A=9.,B=9.;vec2 id;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=h2(i+g),r=g+o-f;float l=dot(r,r);if(l<A){B=A;A=l;id=i+g;}else if(l<B)B=l;}float e=sqrt(B)-sqrt(A),soft=fwidth(p.x)+fwidth(p.y);float line=1.-smoothstep(.03,.12+soft,e),near=1.-smoothstep(.2,1.,soft);float pulse=.5+.5*sin(time*.5+h3(vec3(id,2.))*6.283+a.x*.02);vec3 c=mix(vec3(.05,.092,.092),vec3(.062,.112,.106),h3(vec3(id,4.)));c*=mix(1.,1.-.26*line,near);c+=vec3(.018,.042,.036)*pulse*smoothstep(.5,.0,sqrt(A));c*=.72+.5*n3(vec3(a.xz*.03,3.));float k=max(abs(q.x)/${(w / 2).toFixed(1)},abs(q.y)/${(d / 2).toFixed(1)});float edge=k+.16*n3(vec3(a.xz*.09,9.));gl_FragColor=vec4(c*${power.toFixed(2)},1.-smoothstep(${fade.toFixed(2)},1.02,edge));}` }));
}
const cloud = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 4, 64, 64, 64); f.addColorStop(0, 'rgba(255,255,255,.8)'); f.addColorStop(.5, 'rgba(255,255,255,.25)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
// A soft dark patch where something tall meets the ground
const foot = (map, size, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, color: 0x020606, transparent: true, opacity: .95, depthWrite: false })); m.position.set(x, y, z); m.renderOrder = -4; return m; };
export const number = n => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = '700 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 32, 35); return new THREE.CanvasTexture(c); };

// ---------- The battle map ----------
export function battleAlien(renderer, b, at) {
  seed = 33; const group = new THREE.Group(), towers = [], drift = [], w = b.cols * T / 2, h = b.rows * T / 2, dome = sky(1), ground = skin(b.cols * T + 90, b.rows * T + 90, 5.5, .8, 1); ground.position.y = -.3; ground.renderOrder = -5; group.add(dome, ground); drift.push(t => { dome.material.uniforms.time.value = ground.material.uniforms.time.value = t; });
  const smoke = cloud(), tile = new THREE.PlaneGeometry(T * .93, T * .93).rotateX(-Math.PI / 2), pale = new THREE.MeshBasicMaterial({ color: 0xe2f48a, transparent: true, opacity: .1, depthWrite: false }), bolts = [], twins = [];
  const spire = (n, l, wide, x, z, y = -.6) => { const s = builder(), e = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + between(-.3, .3), f = blade(l * (i ? between(.45, .8) : 1), wide * between(.8, 1.1), i ? between(.12, .34) : .08), o = i ? wide * .9 : 0, turn = new THREE.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * o, 0, Math.sin(a) * o); s.add(sweep(f, 16, 10).applyMatrix4(turn), SHELL, 0, 0, 0); const own = []; edgeLight(own, f, wide * .035); e.push(...own.map(g => g.applyMatrix4(turn))); }
    const m = s.mesh(), g = builder(); Object.assign(m.material, { roughness: .28, metalness: .5, envMapIntensity: 1.2 }); e.forEach(x => g.add(x, 0xffffff, 0, 0, 0)); const q = lit(g, lamp(COLD, .9)), out = new THREE.Group(); out.add(m, q); out.position.set(x, y, z); return { out, mats: [m.material, q.material] }; };
  for (const [k, kind] of Object.entries(b.terrain)) {
    const [c, r] = k.split(',').map(Number), p = at(c, r);
    if (kind === 'rock') { const s = spire(6, between(9.5, 12), 2, p.x, p.z); group.add(s.out, foot(smoke, 15, p.x, -.05, p.z)); towers.push({ x: p.x, z: p.z, h: 10, mats: s.mats, seen: 1 }); }
    if (kind === 'ion') {
      const m = new THREE.Mesh(tile, pale); m.position.copy(p).setY(p.y + .01); group.add(m); const puffs = []; for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, color: i % 2 ? 0x9fae5a : 0x5f7a6a, transparent: true, opacity: .3, depthWrite: false })); s.position.copy(p).add(V(between(-3, 3), between(.8, 3.4), between(-3, 3))); s.scale.setScalar(between(7, 11)); puffs.push([s, s.position.x, between(0, 6)]); group.add(s); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(16 * 3), 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(0xf2ffb0).multiplyScalar(2.4), transparent: true })); l.frustumCulled = false; group.add(l); bolts.push({ l, p, next: between(0, 2), end: 0, puffs });
    }
    if (kind === 'gate' && b.gates[k] > k) twins.push([k, b.gates[k]]);
  }
  twins.sort(([x], [y]) => +x.split(',')[0] - +y.split(',')[0]).forEach((pair, n) => pair.forEach(k => {   // the same colour and number on both
    const p = at(...k.split(',').map(Number)), color = GATE[n % 3], frame = builder(), glow = builder(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; frame.box(1.5, .7, 2, SHELL, Math.cos(a) * 4.35, .25, Math.sin(a) * 4.35, 0, -a); } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, f = blade(3.2, .7, -.25); frame.add(sweep(f, 10, 8).applyMatrix4(new THREE.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * 5.1, 0, Math.sin(a) * 5.1)), 0x2a2d36, 0, 0, 0); }
    frame.add(new THREE.TorusGeometry(4.35, .32, 8, 48).rotateX(Math.PI / 2), SHELL, 0, .15, 0); glow.add(new THREE.TorusGeometry(3.85, .17, 8, 48).rotateX(Math.PI / 2), 0xffffff, 0, .3, 0);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(3.8, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, color: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 q;void main(){q=position.xz/3.8;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float time;uniform vec3 color;void main(){float r=length(q),a=atan(q.y,q.x);float s=.5+.5*sin(a*3.+9.*pow(r,.6)+time*2.2),k=smoothstep(.15,1.,r);gl_FragColor=vec4(color*(.18+.75*s*k),.5+.35*k);}' })); disc.position.y = .015;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: number(n + 1), color: 0xffffff, transparent: true, depthWrite: false })); sign.position.set(0, .03, .2); const g = new THREE.Group(); g.add(frame.mesh(), lit(glow, lamp(color, 1.5)), disc, sign); g.position.copy(p); group.add(g); drift.push(t => { disc.material.uniforms.time.value = t; });
  }));
  drift.push(t => { for (const x of bolts) {
    for (const [s, home, k] of x.puffs) { s.position.x = home + Math.sin(t * .5 + k) * .9; } if (t > x.next) { x.next = t + .5 + Math.random() * 2.6; x.end = t + .22; const a = x.l.geometry.attributes.position, d = [Math.random() - .5, Math.random() - .5]; let from = V(d[0] * 8, 5.5, d[1] * 8); for (let i = 0; i < 8; i++) { const to = V(from.x * .75 + (Math.random() - .5) * 3, 5.5 - (i + 1) * .68, from.z * .75 + (Math.random() - .5) * 3); a.setXYZ(i * 2, x.p.x + from.x, x.p.y + from.y, x.p.z + from.z); a.setXYZ(i * 2 + 1, x.p.x + to.x, x.p.y + to.y, x.p.z + to.z); from = to; } a.needsUpdate = true; }
    x.l.visible = t < x.end; } });
  // round the battlefield: great ribs that lean over it from the far side and the flanks, and loose spires
  const ribs = builder(), rib = (x, z, l, turn, lean) => ribs.add(sweep(blade(l, l * .075, lean), 26, 12).applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(x, -6, z)), new THREE.Color(BONE).multiplyScalar(between(.5, .75)), 0, 0, 0);
  for (let i = -3; i < 4; i++) rib(i * 25 + between(-4, 4), -h - 24 - Math.abs(i) * 2, between(34, 44), -Math.PI / 2, .22); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) rib(s * (w + 24 + i * 2), -h + 6 + i * 27, between(30, 38), s > 0 ? Math.PI : 0, .2);
  const bones = ribs.mesh(); Object.assign(bones.material, { roughness: .8, metalness: 0, envMapIntensity: .5 }); group.add(bones); for (let i = 0; i < 12; i++) { const s = i % 3 - 1; group.add(spire(5, between(10, 18), between(1.8, 2.8), s ? s * (w + between(12, 40)) : between(-w, w), s ? between(-h, h * .5) : -h - between(12, 40), -2).out); }
  return { group, towers, drift };
}

// ---------- Behind an attack scene ----------
export function quiet(scene) {
  seed = 12; const group = new THREE.Group(), dome = sky(1.05), ground = skin(5200, 3400, 70, .86, .8), dark = builder(), glow = builder(), ribs = builder(), smoke = cloud(); group.name = 'alien'; ground.position.set(0, -170, -700); ground.renderOrder = -5; group.add(dome, ground);
  const stand = (b, x, z, l, wide, turn, lean, color, light) => { const f = blade(l, wide, lean), m = new THREE.Matrix4().makeRotationY(turn).setPosition(x, -185, z); b.add(sweep(f, 28, 14).applyMatrix4(m), color, 0, 0, 0); if (light) { const e = []; edgeLight(e, f, wide * .03); e.forEach(g => glow.add(g.applyMatrix4(m), 0xffffff, 0, 0, 0)); } };
  for (let i = 0; i < 26; i++) { const x = between(-1300, 1300), z = -between(260, 1250), n = 5, l = between(110, 260); group.add(foot(smoke, l * 1.3, x, -168, z)); for (let j = 0; j < n; j++) { const a = j / n * 6.283 + between(-.3, .3), k = j ? between(.45, .8) : 1, o = j ? l * .1 : 0; stand(dark, x + Math.cos(a) * o, z + Math.sin(a) * o, l * k, l * .12, -a, j ? between(.12, .3) : .06, SHELL, true); } }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) stand(ribs, s * (420 + i * 24), -330 - i * 105, 520 + i * 14, 34, s > 0 ? Math.PI : 0, .42, new THREE.Color(BONE).multiplyScalar(.62 - i * .035), false);   // an avenue of ribs, meeting overhead
  const a = dark.mesh(), r = ribs.mesh(); Object.assign(a.material, { roughness: .3, metalness: .5, envMapIntensity: 1 }); Object.assign(r.material, { roughness: .85, metalness: 0, envMapIntensity: .5 }); group.add(a, r, lit(glow, lamp(COLD, .8))); group.userData.drift = t => { dome.material.uniforms.time.value = ground.material.uniforms.time.value = t; }; scene.add(group); return group;
}
