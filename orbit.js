// Low orbit: Earth, its satellites and the pull of gravity, for the battle map and for the attack scenes. All made in code.
import * as THREE from 'three';

let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a), T = 10;

// ---------- Earth ----------
// Its seas, land and clouds are drawn once into a picture by the graphics card, which is sharp and costs nothing afterwards.
// The continents are made up, not the real ones
let picture = null; function surface(renderer) {
  if (picture) return picture; const w = Math.min(innerWidth, innerHeight) < 700 ? 2048 : 4096, target = new THREE.WebGLRenderTarget(w, w / 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping });
  const m = new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;
    float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float f(vec3 p){float a=.5,s=0.;for(int i=0;i<8;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
    vec3 c(float r,float g,float b){return pow(vec3(r,g,b),vec3(2.2));}
    void main(){float a=u.x*6.2831853,b=u.y*3.14159265;vec3 p=vec3(-cos(a)*sin(b),-cos(b),sin(a)*sin(b))+11.;
      float land=f(p*2.3+f(p*3.)*.8),rough=f(p*14.),dry=f(p*4.+30.),k=smoothstep(.5,.512,land);
      vec3 sea=mix(c(.03,.13,.27),c(.07,.36,.5),smoothstep(.42,.505,land)),ground=mix(c(.2,.33,.17),c(.62,.53,.35),smoothstep(.45,.58,dry));ground=mix(ground,c(.36,.31,.25),smoothstep(.58,.66,land)*.8)*(.65+.7*rough);
      vec3 col=mix(sea,ground,k);float ice=smoothstep(.86,.93,abs(cos(b))+.08*(rough-.5));col=mix(col,c(.92,.95,.98),ice);
      vec3 q=p*vec3(3.,4.6,3.)+f(p*4.)*1.7;float cloud=smoothstep(.53,.76,f(q))*(.45+.7*f(q*5.))+smoothstep(.58,.8,f(q*3.+4.))*.25;col=mix(col,vec3(.93,.95,.98),clamp(cloud,0.,1.));gl_FragColor=vec4(col,1.);}` });
  const s = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); quad.frustumCulled = false; s.add(quad); const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(was); m.dispose(); quad.geometry.dispose(); target.texture.anisotropy = 8; return picture = target.texture;
}
const halo = (power, side, edge) => new THREE.ShaderMaterial({ side, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: `varying vec3 n;varying vec3 v;void main(){float d=abs(dot(normalize(n),normalize(v)));float a=${edge};gl_FragColor=vec4(vec3(.25,.56,1.)*a*${power.toFixed(2)},1.);}` });
// light: how bright its ground is. Keep it low, so ships and tiles stand out in front of it
export function earth(renderer, at, size, turn, light) {
  const g = new THREE.Group(), ball = (r, m) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, 160, 100), m); g.add(x); return x; }, body = ball(size, new THREE.MeshStandardMaterial({ map: surface(renderer), color: new THREE.Color().setScalar(light), roughness: 1, metalness: 0, envMapIntensity: .1 })); body.rotation.set(...turn);
  ball(size * 1.004, halo(.4, THREE.FrontSide, 'pow(1.-d,3.)')); ball(size * 1.045, halo(.75, THREE.BackSide, 'pow(smoothstep(0.,.32,d),2.2)')); g.position.copy(at); g.name = 'earth'; return { group: g, body };
}

// ---------- Satellites ----------
// Boxes and tubes joined into one shape with its own colours, so a satellite can fade when a ship is behind it
export function builder() {
  const p = [], n = [], c = [], k = new THREE.Color(), add = (g, color, x, y, z, rx = 0, ry = 0, rz = 0) => { const a = g.index ? g.toNonIndexed() : g; a.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z); p.push(...a.attributes.position.array); n.push(...a.attributes.normal.array); k.set(color); for (let i = 0; i < a.attributes.position.count; i++) c.push(k.r, k.g, k.b); };
  return { add, box: (w, h, d, color, x, y, z, ...r) => add(new THREE.BoxGeometry(w, h, d), color, x, y, z, ...r), tube: (a, b, l, color, x, y, z, ...r) => add(new THREE.CylinderGeometry(a, b, l, 20), color, x, y, z, ...r),
    dish: (r, color, x, y, z, ...q) => add(new THREE.SphereGeometry(r, 24, 8, 0, 6.2832, 0, .95), color, x, y, z, ...q),
    mesh: () => { const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3)); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .35, side: THREE.DoubleSide })); } };
}
const WHITE = 0xd6d9dc, GREY = 0x7d858d, DARK = 0x34393f, GOLD = 0xb98a3c, CELL = 0x1f3a72, LINE = 0x6f86b4;
export function panels(b, x, y, z, w, d) { const s = Math.sign(x); b.box(w, .08, d, CELL, x, y, z); const n = Math.round(w / .75); for (let i = 0; i <= n; i++) b.box(.05, .1, d, LINE, x - w / 2 + i * w / n, y + .01, z); for (const q of [-d / 2, 0, d / 2]) b.box(w, .12, .07, WHITE, x, y, z + q); b.box(.9, .16, .16, GREY, x - s * (w / 2 + .4), y, z); }
const KINDS = [
  b => {   // a station: a row of tubes, a cross piece and four wings
    b.tube(1.15, 1.15, 2.6, WHITE, 0, 0, -1.6, Math.PI / 2); b.tube(1.25, 1.25, .3, GOLD, 0, 0, -.1, Math.PI / 2); b.tube(1.05, 1.05, 2.4, 0xbfc4c9, 0, 0, 1.3, Math.PI / 2); b.tube(.5, .95, .9, GREY, 0, 0, 2.95, Math.PI / 2); b.tube(.85, .4, .8, DARK, 0, 0, -3.3, Math.PI / 2); b.tube(.6, .6, 1.5, GREY, 0, 1.4, 1.2); b.tube(.72, .72, .25, WHITE, 0, 2.2, 1.2); b.box(4.6, .28, .28, GREY, 0, .7, 0);
    for (const s of [-1, 1]) for (const z of [-1.55, 1.55]) panels(b, s * 3.5, .7, z, 2.6, 2.3); b.dish(.8, WHITE, 0, 2, -1.8, Math.PI + .5); },
  b => {   // a relay: a gold body, a big dish and two long wings
    b.box(2, 2.1, 2, GOLD, 0, 0, 0); b.box(2.1, .25, 2.1, DARK, 0, .5, 0); b.box(1.2, .5, 1.2, WHITE, 0, 1.3, 0); b.dish(2.3, WHITE, 0, 4.3, 0, Math.PI); b.tube(.07, .07, 2.4, GREY, 0, 2.9, 0); b.box(.35, .35, .35, DARK, 0, 4.1, 0); b.tube(.5, .8, .8, DARK, 0, -1.4, 0); for (const s of [-1, 1]) panels(b, s * 3.4, 0, 0, 3, 2.6); },
  b => {   // a telescope: a long tube with an open lid
    b.tube(1.35, 1.35, 4.2, WHITE, 0, 0, 0, Math.PI / 2); b.tube(1.6, 1.6, 1.5, 0xaab0b6, 0, 0, -2.2, Math.PI / 2); b.tube(1.38, 1.38, .25, GOLD, 0, 0, .9, Math.PI / 2); b.tube(1.2, 1.2, .1, DARK, 0, 0, 2.12, Math.PI / 2); b.tube(1.35, 1.35, .12, WHITE, 0, 1.6, 2.9, .5); for (const s of [-1, 1]) panels(b, s * 3.3, 0, -.4, 2.8, 3.2); },
];
function satellite(kind) { const b = builder(); KINDS[kind % KINDS.length](b); return b.mesh(); }

// ---------- Gravity ----------
let arrows = null; function chevrons() {   // two arrows that point right, towards Earth
  if (arrows) return arrows; const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; for (const [x, a] of [[26, .5], [90, 1]]) { g.globalAlpha = a; g.beginPath(); g.moveTo(x - 9, 44); g.lineTo(x + 9, 64); g.lineTo(x - 9, 84); g.stroke(); } arrows = new THREE.CanvasTexture(c); arrows.wrapS = arrows.wrapT = THREE.RepeatWrapping; arrows.anisotropy = 8; return arrows;
}
export async function battleOrbit(renderer, b, at) {
  seed = 3; const group = new THREE.Group(), towers = [], w = b.cols * T / 2, tile = new THREE.PlaneGeometry(T * .95, T * .95).rotateX(-Math.PI / 2), flat = (color, opacity, map = null) => new THREE.MeshBasicMaterial({ color, opacity, map, transparent: true, depthWrite: false }), map = chevrons().clone(), pull = flat(0x7fc0ff, .4, map), tint = flat(0x2f6fd0, .2), hot = flat(0xffa040, .3), hotPull = flat(0xffe0a0, .6, map); let n = 0;
  const put = (g, m, p, y) => { const x = new THREE.Mesh(g, m); x.position.copy(p).setY(y); group.add(x); };
  for (const [k, kind] of Object.entries(b.terrain)) {
    const p = at(...k.split(',').map(Number));
    if (kind === 'gravity' || kind === 'heat') { put(tile, kind === 'heat' ? hot : tint, p, 0); put(tile, kind === 'heat' ? hotPull : pull, p, .02); }
    if (kind === 'rock') { const m = satellite(n++); m.position.copy(p).setY(2.4); m.rotation.set(.12, between(-.5, .5), between(-.18, .18)); m.scale.setScalar(1.08); group.add(m); towers.push({ x: p.x, z: p.z, h: 6, mats: [m.material], seen: 1, m }); }
  }
  for (const [x, y, z, s, k] of [[-w - 30, -30, -40, 1.6, 0], [-w - 24, -24, 38, 1.3, 1], [-20, -42, -98, 1.8, 2]]) { const m = satellite(k); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.set(rnd(), rnd() * 6, rnd()); group.add(m); }
  const { group: home, body } = earth(renderer, new THREE.Vector3(w + 510, -430, -60), 600, [.5, 2.2, .4], .26); group.add(home);
  const drift = [t => { map.offset.x = -t * .35 % 1; hot.opacity = .27 + .1 * Math.sin(t * 2.6); body.rotation.y = 2.2 + t * .0025; for (const { m, z } of towers) if (m) m.position.y = 2.4 + .15 * Math.sin(t * .6 + z); }]; drift[0](0); return { group, towers, drift };
}
// Earth below the ships in an attack scene
export function earthBelow(renderer, scene) { const { group } = earth(renderer, new THREE.Vector3(260, -1560, -1500), 1500, [-.5, 4.9, .1], .3); scene.add(group); return group; }
