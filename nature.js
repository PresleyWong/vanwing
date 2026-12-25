// What the natural maps share: noise, the ground picture, grain, plants, rocks and smoke. Used by island.js, jungle.js, highpass.js, tundra.js, dunes.js and ocean.js.
// A map has one survey(x, z) that knows the facts about each point, and everything drawn there follows it.
import * as THREE from 'three';
import { V } from './effects.js';
import { ripples } from './port.js';
import { puffs } from './wilds.js';

export const T = 10, WIND = [.86, -.5], C = h => new THREE.Color(h), TAU = Math.PI * 2;
let seed = 1; export const reseed = n => { seed = n; }, rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const between = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
export const cell = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (cell(i, j) * (1 - u) + cell(i + 1, j) * u) * (1 - v) + (cell(i, j + 1) * (1 - u) + cell(i + 1, j + 1) * u) * v; }
// Each layer is turned a little, or the shapes line up with the map's grid
export const fbm = (x, y, layers = 4) => { let s = 0, k = .5, sum = 0; for (let i = 0; i < layers; i++) { s += k * noise(x, y); sum += k; const u = 1.62 * x - 1.18 * y + 5.3; y = 1.18 * x + 1.62 * y + 2.7; x = u; k *= .5; } return s / sum; };
export const wave = (a, s, o) => noise(Math.cos(a) * s + o, Math.sin(a) * s + o * 1.7);   // noise round a circle, with no seam

// ---------- Pictures and shaders ----------
let speck = null; export function specks() {   // three sizes of cloudy noise that repeats without a seam: red coarse, green middle, blue fine
  if (speck) return speck; const n = 256, d = new Uint8Array(n * n * 4), layer = (i, j, cells, o) => { let s = 0, k = .5; for (let q = 0; q < 3; q++) { const f = cells / n, x = i * f, y = j * f, a = Math.floor(x), b = Math.floor(y), u = ss(0, 1, x - a), v = ss(0, 1, y - b), g = (p, r) => cell((p % cells) + o + q * 97, (r % cells) + o * 3); s += k * ((g(a, b) * (1 - u) + g(a + 1, b) * u) * (1 - v) + (g(a, b + 1) * (1 - u) + g(a + 1, b + 1) * u) * v); k *= .5; cells *= 2; } return s / .875; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4; d[k] = 255 * layer(i, j, 6, 1); d[k + 1] = 255 * layer(i, j, 16, 200); d[k + 2] = 255 * layer(i, j, 48, 400); d[k + 3] = 255; }
  speck = new THREE.DataTexture(d, n, n); speck.wrapS = speck.wrapT = THREE.RepeatWrapping; speck.magFilter = THREE.LinearFilter; speck.minFilter = THREE.LinearMipmapLinearFilter; speck.generateMipmaps = true; speck.anisotropy = 4; speck.needsUpdate = true; return speck;
}
export const NOISE = /* glsl */`
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,k=.5;for(int i=0;i<5;i++){s+=k*vn(p);p=mat2(1.62,1.18,-1.18,1.62)*p+vec2(5.3,2.7);k*=.5;}return s/.97;}
float cracks(vec2 p){vec2 n=floor(p),f=fract(p),mg,mr;float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+hash2(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+hash2(n+g)-f;if(dot(mr-r,mr-r)>.00001)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return md;}`;
export const HEAT = /* glsl */`vec3 heat(float h){return vec3(2.6,.42,.05)*smoothstep(.02,.5,h)+vec3(1.6,1.25,.3)*smoothstep(.55,1.,h);}`;
export const SLOPE = 'uniform sampler2D high;varying vec2 u;uniform vec2 one;float h(vec2 o){vec4 t=texture2D(high,u+o*one);return t.r+t.g/255.;}void main(){gl_FragColor=vec4(clamp(vec2(h(vec2(1,0))-h(vec2(-1,0)),h(vec2(0,1))-h(vec2(0,-1)))/.17*.5+.5,0.,1.),texture2D(high,u).b,1.);}';   // the height pictures' neighbours give the slope: working the ground out three times over took the graphics card three seconds to prepare
// Draw the ground from above, once
export function bake(renderer, geo, frag, [x0, x1, z0, z1]) {
  const big = Math.min(innerWidth, innerHeight) < 700 ? 2048 : Math.min(4096, renderer.capabilities.maxTextureSize), k = (z1 - z0) / (x1 - x0), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10), scene = new THREE.Scene(), old = renderer.getRenderTarget(), auto = renderer.shadowMap.needsUpdate;
  const m = new THREE.ShaderMaterial({ uniforms: { mode: { value: 0 }, box: { value: new THREE.Vector4(x0, z0, x1 - x0, z1 - z0) } }, side: THREE.DoubleSide, depthTest: false, blending: THREE.NoBlending, vertexShader: 'attribute vec4 fa;attribute vec2 fb;varying vec4 a;varying vec2 b,p;uniform vec4 box;void main(){a=fa;b=fb;p=position.xz;gl_Position=vec4((p-box.xy)/box.zw*2.-1.,0.,1.);}', fragmentShader: frag }), mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; scene.add(mesh);
  const target = (w, o) => new THREE.WebGLRenderTarget(w, Math.round(w * k), { depthBuffer: false, ...o }), soft = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }, draw = (t, what) => { renderer.setRenderTarget(t); renderer.render(what, cam); };
  const skin = target(big, soft), high = target(big, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), slope = target(big / 2, soft); draw(skin, scene); m.uniforms.mode.value = 1; draw(high, scene);
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { high: { value: high.texture }, one: { value: new THREE.Vector2(.085 / (x1 - x0), .085 / (z1 - z0)) } }, depthTest: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: SLOPE })); q.frustumCulled = false; draw(slope, new THREE.Scene().add(q));
  renderer.setRenderTarget(old); renderer.shadowMap.needsUpdate = auto; high.dispose(); m.dispose(); q.geometry.dispose(); q.material.dispose(); return [skin, slope];
}
// Change a standard material's shader. head goes before main; the rest replace or follow the named parts
export function patch(m, uniforms, { vary = '', head = '', color = '', normal = '', rough = '', glow = '' }) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;' + (vary && 'attribute float hot;varying float vHot;')).replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvAt=q.xyz;}' + (vary && 'vHot=hot;'));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;' + (vary && 'varying float vHot;') + head).replace('#include <color_fragment>', '#include <color_fragment>\n' + color).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + glow); };
  m.customProgramCacheKey = () => vary + head + color + normal + rough + glow; return m;
}
// Fine grain for rocks, slopes and leaves, from three sides so steep faces are not smeared
export const grainy = (m, size, deep, heat) => patch(m, { speck: { value: specks() }, size: { value: size }, deep: { value: deep } }, { vary: heat ? 'x' : '', head: `uniform sampler2D speck;uniform float size,deep;${heat ? HEAT : ''}`, color: 'vec3 fn=abs(normalize(cross(dFdx(vAt),dFdy(vAt))));fn/=fn.x+fn.y+fn.z;vec3 g3=texture2D(speck,vAt.zy*size).rgb*fn.x+texture2D(speck,vAt.xz*size).rgb*fn.y+texture2D(speck,vAt.xy*size).rgb*fn.z;diffuseColor.rgb*=1.+deep*(g3.r*.7+g3.g+g3.b*.8-1.25);', glow: heat ? 'totalEmissiveRadiance+=heat(clamp(vHot*(.75+.5*g3.g),0.,1.))*step(.01,vHot);' : '' });

// ---------- Ground, plants and rocks ----------
// look(x, z) gives the facts about each point; frag draws the colours from near, ash, flow, vent, veg. hot: alpha is glowing heat
export function ground(renderer, look, box, step, clock, frag, hot) {
  const [x0, x1, z0, z1] = box, nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), n = (nx + 1) * (nz + 1), p = new Float32Array(n * 3), a = new Float32Array(n * 4), b = new Float32Array(n * 2), ix = [], shore = new Uint16Array(n), all = []; let k = 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k++) { const x = x0 + i * step, z = z0 + j * step, s = look(x, z); all.push(s); p[k * 3] = x; p[k * 3 + 1] = s.y; p[k * 3 + 2] = z; a[k * 4] = s.near; a[k * 4 + 1] = s.ash; a[k * 4 + 2] = s.flow; a[k * 4 + 3] = s.vent; b[k * 2] = s.veg; b[k * 2 + 1] = s.y; shore[k] = THREE.DataUtils.toHalfFloat(clamp(s.near, -40, 40)); if (i && j) { const q = k - nx - 2; if (Math.max(s.near, all[q].near, all[q + 1].near, all[k - 1].near) > -15) ix.push(q, k - 1, q + 1, q + 1, k - 1, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('fa', new THREE.BufferAttribute(a, 4)); g.setAttribute('fb', new THREE.BufferAttribute(b, 2)); g.setIndex(ix); g.computeVertexNormals();   // the sea floor is left out where the water hides it
  const [skin, slope] = bake(renderer, g, frag, box), rect = new THREE.Vector4(x0, z0, x1 - x0, z1 - z0); g.deleteAttribute('fa'); g.deleteAttribute('fb');
  const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ roughness: 1 }), { skin: { value: skin.texture }, slope: { value: slope.texture }, box: { value: rect }, speck: { value: specks() }, clock }, {
    head: `uniform sampler2D skin,slope,speck;uniform vec4 box;uniform float clock;${HEAT}`,
    color: 'vec2 at=(vAt.xz-box.xy)/box.zw;vec4 sk=texture2D(skin,at);vec4 sl=texture2D(slope,at);vec3 gr=texture2D(speck,vAt.xz*.31).rgb;diffuseColor.rgb=sk.rgb*sk.rgb*(.72+.56*mix(gr.b,gr.g,.35));',
    rough: 'roughnessFactor=sl.z;', normal: 'normal=normalize(normal-(viewMatrix*vec4((sl.x-.5)*1.7,0.,(sl.y-.5)*1.7,0.)).xyz);',
    glow: !hot ? '' : 'float br=texture2D(speck,vAt.xz*.035+vec2(clock*.006,-clock*.004)).r;totalEmissiveRadiance+=heat(sk.a*clamp(.45+br*1.1+.08*sin(clock*1.7+vAt.x),0.,1.15));' }));
  m.receiveShadow = true; m.renderOrder = 1; m.dispose = () => { skin.dispose(); slope.dispose(); };   // drawn after the things standing on it, so what they hide costs nothing
  const t = new THREE.DataTexture(shore, nx + 1, nz + 1, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const read = (x, z) => all[clamp(Math.round((z - z0) / step), 0, nz) * (nx + 1) + clamp(Math.round((x - x0) / step), 0, nx)]; return { m, shore: t, rect, read };   // read: the nearest point already surveyed, for the plants
}
// Water that drifts downstream, clear at the edges, with foam only where it runs over stones
export const LEVEL = -.12;   // of the water
export function river(shore, rect, clock, [x0, x1, z0, z1], [edge, deep]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, LEVEL, (z0 + z1) / 2), patch(new THREE.MeshStandardMaterial({ roughness: .12, metalness: 0, transparent: true }), { shore: { value: shore }, box: { value: rect }, speck: { value: specks() }, waves: { value: ripples() }, edge: { value: edge }, deep: { value: deep }, clock }, {
    head: 'uniform sampler2D shore,speck,waves;uniform vec4 box;uniform vec3 edge,deep;uniform float clock;float foam;',
    color: `float d=-texture2D(shore,(vAt.xz-box.xy)/box.zw).r;if(d<-.6)discard;vec2 go=vec2(clock*.01,0.);vec3 s1=texture2D(speck,vAt.xz*vec2(.02,.05)-go*.8).rgb,s2=texture2D(speck,vAt.xz*vec2(.07,.17)-go*2.2).rgb,s3=texture2D(speck,vAt.xz*.017).rgb;
      vec3 c=mix(edge,deep,smoothstep(.2,3.2,d+(s1.g-.5)*2.));c*=.75+.5*s1.g;float line=smoothstep(.62,.7,s2.g)*smoothstep(.48,.62,s1.r);foam=clamp(line*smoothstep(.52,.66,s3.g)*.22+smoothstep(.38,.0,abs(d-.12))*smoothstep(.45,.65,s2.g)*.5,0.,1.)*step(-.1,d);
      diffuseColor=vec4(mix(c,vec3(.72,.76,.68),foam),max(smoothstep(-.35,2.,d)*.93,foam*.7));`,
    rough: 'roughnessFactor=mix(.1+.16*s1.b,.8,foam);',
    normal: 'vec3 w1=texture2D(waves,vAt.xz*vec2(.03,.055)-go*1.4).xyz*2.-1.,w2=texture2D(waves,vAt.zx*vec2(.09,.05)-go.yx*2.).xyz*2.-1.;vec2 wv=(w1.xy*.5+w2.xy*.3)*(.1+.22*s3.r);normal=normalize(normal+(viewMatrix*vec4(wv.x,0.,wv.y,0.)).xyz);' }));
  m.receiveShadow = true; m.renderOrder = -2; m.dispose = () => shore.dispose(); return m;
}
export function lump(parts, sharp) {   // the underside of a crown is never seen, so it is left out. Soft leaves: the light falls on the whole crown, not on each side of it
  const p = [], n = [], c = []; for (const [x, y, z, s, tall] of parts) { const g = new THREE.IcosahedronGeometry(1, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) { if (!sharp && i % 3 === 0 && a.getY(i) + a.getY(i + 1) + a.getY(i + 2) < -1.35) { i += 2; continue; } const v = V().fromBufferAttribute(a, i), f = .78 + .44 * noise(v.x * 2.3 + x * 9 + 7, v.z * 2.3 + v.y * 1.9 + z * 9 + 5); p.push(x + v.x * f * s, y + v.y * f * s * tall, z + v.z * f * s); const w = V(v.x * .75 + x * 1.1, v.y + .45, v.z * .75 + z * 1.1).normalize(); n.push(w.x, w.y, w.z); const k = sharp ? .8 + .2 * v.y : .5 + .5 * ss(-.7, .8, v.y); c.push(k, k, k); } g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); if (sharp) g.computeVertexNormals(); return g;
}
export function palmShape() {   // a bent trunk and nine hanging leaves, one unit high
  const p = [], c = [], tri = (a, b, d, k) => { p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) c.push(...k); }, bend = y => .16 * y * y, trunk = [.62, .5, .34];
  for (let i = 0; i < 3; i++) for (let s = 0; s < 4; s++) { const at = (j, q) => { const y = j / 3 * .82, r = .045 - .02 * j / 3, a = q / 4 * TAU; return [bend(y) + Math.cos(a) * r, y, Math.sin(a) * r]; }; tri(at(i, s), at(i + 1, s), at(i, s + 1), trunk); tri(at(i + 1, s), at(i + 1, s + 1), at(i, s + 1), trunk); }
  for (let l = 0; l < 9; l++) { const a = l / 9 * TAU + (l % 2) * .2, L = .48 + .1 * (l % 3), u = [Math.cos(a), Math.sin(a)], at = (k, side) => { const w = side * .075 * Math.sin(Math.PI * Math.min(1, k * .9 + .08)); return [bend(.82) + u[0] * L * k - u[1] * w, .84 + .16 * Math.sin(k * 2.4) - .3 * k * k - Math.abs(side) * .035, u[1] * L * k + u[0] * w]; }; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const k0 = i / 4, k1 = (i + 1) / 4, v = .65 + .35 * k1; tri(at(k0, 0), at(k1, 0), at(k0, s), [v, v, v]); tri(at(k1, 0), at(k1, s), at(k0, s), [v, v, v]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
// A tuft of long grass: seven bent blades
function tuftShape() {
  const p = [], n = [], c = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .1 + .05 * (i % 3), x = Math.cos(a), z = Math.sin(a), h = .55 + .13 * (i % 4); p.push(x * r - z * .06, 0, z * r + x * .06, x * r + z * .06, 0, z * r - x * .06, x * (r + .3), h, z * (r + .3)); n.push(0, 1, 0, 0, 1, 0, x * .3, .95, z * .3); c.push(.5, .5, .5, .5, .5, .5, 1.1, 1.1, 1.1); }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g;
}
// A mountain pine: four ragged skirts of branches round a trunk that is hardly seen
function pineShape(wide = 1, lift = 0) {
  const p = [], n = [], c = []; for (let l = 0; l < 4; l++) { const y = .1 + l * .2 + lift, r = (.33 - l * .07) * wide, top = y + .36, m = 9; for (let i = 0; i < m; i++) { const at = q => { const a = q / m * TAU + l, w = r * (q % 2 ? .72 : 1.08) * (.85 + .3 * noise(q * 1.7 + l, l)); return [Math.cos(a) * w, y - (q % 2 ? 0 : .05), Math.sin(a) * w]; }, a = at(i), b = at((i + 1) % m); p.push(0, top, 0, ...b, ...a); for (const [q, v] of [[[0, 1, 0], .95 + l * .1], [b, .42 + l * .12], [a, .42 + l * .12]]) { const d = Math.hypot(q[0], .25, q[2]); n.push(q[0] / d, .25 / d + .3, q[2] / d); c.push(v, v, v); } } }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g;
}
// Ice: thin plates pushed up where a frozen river meets its bank, and a clump of frost needles
function prisms(list) { const p = [], c = []; for (const [w, h, d, x, y, z, a, b, e, point] of list) { const g = new THREE.CylinderGeometry(point ? .02 : .5, .5, 1, point ? 5 : 6).toNonIndexed().scale(w, h, d).rotateX(a).rotateZ(b).rotateY(e).translate(x, y, z), q = g.attributes.position.array; for (let i = 0; i < q.length; i++) { p.push(q[i]); if (i % 3 === 1) { const k = .72 + .34 * clamp(q[i] * 1.6); c.push(k, k, k); } } g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; }
const floe = () => prisms([[.95, .1, .7, 0, .1, 0, .3, .12, 0], [.7, .09, .55, .42, .2, .22, -.5, .35, 1], [.6, .08, .5, -.4, .16, -.2, .25, -.55, 2.2]]), needles = () => prisms([[.2, .95, .2, 0, .45, 0, .1, .08, 0, 1], [.16, .7, .16, .2, .3, .08, .2, -.42, 0, 1], [.15, .6, .15, -.18, .26, .1, .1, .5, 0, 1], [.13, .5, .13, .05, .22, -.2, -.5, .1, 0, 1], [.11, .42, .11, -.1, .18, .24, .55, .1, 0, 1]]);
export const SHAPES = { pine: pineShape, snow: () => pineShape(.8, .06), floe, needles,  crown: () => lump([[0, .5, 0, .56, .85]]), tree: () => lump([[0, .62, 0, .4, .8], [.3, .46, .12, .32, .85], [-.24, .44, .24, .33, .8], [-.06, .42, -.32, .34, .85], [.2, .3, -.28, .24, .8]]), shrub: () => lump([[0, .4, 0, .52, .75]]), palm: palmShape, rock: () => lump([[0, .2, 0, .5, .62]], true), tuft: tuftShape };
export function plant(group, lists) {
  for (const name in lists) { const list = lists[name]; if (!list.length) continue; const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: name === 'rock', side: name === 'palm' || name === 'tuft' ? THREE.DoubleSide : THREE.FrontSide }); if (name !== 'palm' && name !== 'tuft') grainy(mat, name === 'rock' ? .5 : .85, name === 'rock' ? .7 : 1.1);
    const m = new THREE.InstancedMesh(SHAPES[name](), mat, list.length), d = new THREE.Object3D(); list.forEach(([x, y, z, s, color, turn, squash = 1], i) => { d.position.set(x, y, z); d.scale.set(s, s * squash, s); d.rotation.set(0, turn, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, color); }); m.castShadow = name !== 'tuft'; m.receiveShadow = true; m.frustumCulled = false; group.add(m); }
}

// ---------- Mountains ----------
const crests = (x, y) => { let s = 0, k = .5, last = 1; for (let i = 0; i < 4; i++) { let v = 1 - Math.abs(2 * noise(x, y) - 1); v *= v * last; last = clamp(v * 1.6 + .25); s += k * v; const u = 1.7 * x - 1.15 * y + 5.3; y = 1.15 * x + 1.7 * y + 2.7; x = u; k *= .5; } return s; };   // sharp lines, with finer ones branching from them
// peaks: [x, z, radius, height]. Height of the mountains at a point, 0 outside them
export function massif(peaks) {
  const links = []; peaks.forEach((a, i) => peaks.slice(i + 1).forEach(b => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < (a[2] + b[2]) * 1.32) links.push([a, b]); }));
  return (x, z) => {
    let best = 0, rib = -1, R0 = 0; const lines = R => { if (R !== R0) { rib = crests(x * 1.55 / R + 3, z * 1.55 / R + 8); R0 = R; } return rib; };
    for (const [a, b, R, H] of peaks) { const dx = x - a, dz = z - b; if (Math.abs(dx) > R * 1.2 || Math.abs(dz) > R * 1.2) continue; const e = 1 - Math.hypot(dx + R * .5 * (noise(x * 2.1 / R, z * 2.1 / R + a) - .5), dz + R * .5 * (noise(x * 2.1 / R + 50, z * 2.1 / R + b) - .5)) / R; if (e > 0) best = Math.max(best, H * e ** 1.12 * (.6 + .85 * lines(R)) * ss(0, .16, e + .05)); }
    for (const [a, b] of links) { const ux = b[0] - a[0], uz = b[1] - a[1], k = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)), R = Math.min(a[2], b[2]), e = 1 - Math.hypot(x - a[0] - ux * k, z - a[1] - uz * k) / (R * .92); if (e > 0) best = Math.max(best, mix(a[3], b[3], k) * .6 * e ** 1.1 * (.55 + .85 * lines(a[2])) * ss(0, .16, e)); }
    return best;
  };
}
// A square piece of the surface high(x, z), leaving out what keep(x, z, y) refuses. tint(colour, x, y, z, normal) paints it
export function slab(cx, cz, half, step, high, keep, tint, sink = () => 0) {
  const n = Math.ceil(half * 2 / step), p = [], ix = [], map = new Int32Array((n + 1) * (n + 1)).fill(-1), from = [], W = n + 3, Y = new Float32Array(W * W), at = i => (i / n * 2 - 1) * half; for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) Y[(j + 1) * W + i + 1] = high(cx + at(i), cz + at(j));   // one row more on every side, for the slopes at the edge
  const point = (i, j) => { const k = j * (n + 1) + i; if (map[k] < 0) { map[k] = p.length / 3; p.push(cx + at(i), Y[(j + 1) * W + i + 1] - sink(cx + at(i), cz + at(j)), cz + at(j)); from.push((j + 1) * W + i + 1); } return map[k]; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j + 1) * W + i + 1; if (!keep(cx + at(i + .5), cz + at(j + .5), Math.max(Y[k], Y[k + 1], Y[k + W], Y[k + W + 1]))) continue; const a = point(i, j), b = point(i + 1, j), c = point(i, j + 1), d = point(i + 1, j + 1); if (Math.abs(Y[k] - Y[k + W + 1]) < Math.abs(Y[k + 1] - Y[k + W])) ix.push(a, c, d, a, d, b); else ix.push(a, c, b, b, c, d); }
  const N = [], col = [], c = new THREE.Color(), e = half * 2 / n; for (let k = 0; k < p.length; k += 3) { const x = p[k], z = p[k + 2], q = from[k / 3], nx = Y[q - 1] - Y[q + 1], nz = Y[q - W] - Y[q + W], l = Math.hypot(nx, 2 * e, nz); N.push(nx / l, 2 * e / l, nz / l); tint(c, x, p[k + 1], z, [nx / l, 2 * e / l, nz / l]); col.push(c.r, c.g, c.b); }   // slopes come from the surface itself, so pieces meet without a seam
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', N], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix); return g;
}
// All the peaks, each a piece of the one surface with its own material, so it can fade in front of a ship
export function range(add, peaks, ring, tint, towers) {
  const high = massif(peaks);
  // each piece reaches a little over its neighbour, as their grids do not line up, and dips under it there, or the two would flicker
  for (const q of peaks) { const [x, z, R, H] = q, near = ring && !ring(x, z), m = add(slab(x, z, R * 1.25, R / (near ? 25 : ring ? 33 : 52), (a, b) => high(a, b) - .1, (a, b, y) => { if (y < 0) return false; const mine = Math.hypot(a - x, b - z) / R - .05; return peaks.every(o => o === q || Math.hypot(a - o[0], b - o[1]) / o[2] >= mine); }, tint(H, R), (a, b) => { const mine = Math.hypot(a - x, b - z) / R; let past = 0; for (const o of peaks) if (o !== q) past = Math.max(past, mine - Math.hypot(a - o[0], b - o[1]) / o[2]); return past * R * 2; })); if (near) towers.push({ x, z, h: H, mats: [m.material], seen: 1 }); }
}

// ---------- Mist and blown sand ----------
// Thin sheets that move with the wind, only over the tiles that hide a ship (cup in the survey). sheets: [height, strength]
export function haze(read, [x0, x1, z0, z1], clock, { color, sheets, speed, tone }) {
  const step = 2.5, nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), wet = new Float32Array((nx + 1) * (nz + 1)), p = [], k = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { let s = 0; for (const [a, b] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) s += read(x0 + i * step + a, z0 + j * step + b).cup / 5; wet[j * (nx + 1) + i] = s; }
  for (const [l, [y]] of sheets.entries()) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i, all = [q, q + 1, q + nx + 1, q + nx + 2]; if (all.every(o => wet[o] < .02)) continue; const n = p.length / 3; for (const o of all) { p.push(x0 + (o % (nx + 1)) * step, y, z0 + Math.floor(o / (nx + 1)) * step); k.push(wet[o] + l * 2); } ix.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('hot', new THREE.Float32BufferAttribute(k, 1)); g.setIndex(ix); const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }); m.userData.air = color;
  patch(m, { speck: { value: specks() }, clock, speed: { value: speed }, dense: { value: sheets.map(q => q[1]) } }, { vary: 'x', head: `uniform sampler2D speck;uniform float clock,speed,dense[${sheets.length}];`, color: `float l=floor(vHot*.5+.001),wet=vHot-l*2.;vec2 w=vec2(dot(vAt.xz,vec2(.86,-.5)),dot(vAt.xz,vec2(.5,.86)));float n=texture2D(speck,vec2(w.x*.012-clock*speed*(.006+.002*l),w.y*.021+l*.31)).r*.6+texture2D(speck,vec2(w.x*.022-clock*speed*.011,w.y*.034+l*.17)).g*.55;
    diffuseColor.a*=smoothstep(.5,.86,n+(wet-.7)*.4)*smoothstep(.05,.6,wet)*dense[int(l)];${tone}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; return o;
}

// Dust or rain clouds over one storm tile. They roll across it with the wind: dark below, lit by the sun on top, and thinner there, so a ship in the storm still shows
export function billows(group, x, z, { n, low, top, strength, own }) {
  const all = []; for (let i = 0; i < n; i++) { const high = i / (n - 1), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), color: C(low).lerp(C(top), high ** 1.3), transparent: true, depthWrite: false, rotation: rnd() * 6 })); if (!own) s.material.userData.air = s.material.color.getHex(); s.renderOrder = 2; group.add(s); all.push({ s, high, side: between(-4.4, 4.4), q: rnd(), pace: between(.09, .15), size: between(5.2, 7.6), turn: between(-.5, .5) }); }
  return t => { for (const { s, high, side, q, pace, size, turn } of all) { const k = (q + t * pace) % 1, go = (k - .5) * 9.5; s.position.set(x + WIND[0] * go - WIND[1] * side, 2.2 + 2.6 * high + .3 * Math.sin(k * 6 + q * 9), z + WIND[1] * go + WIND[0] * side); s.scale.setScalar(size * (.75 + .5 * k)); s.material.rotation = q * 6 + turn * t; s.material.opacity = strength * (1 - .5 * high) * ss(0, .2, k) * ss(1, .75, k); } };
}

// ---------- Smoke: all of it leans with the same wind ----------
export function smoke(group, x, y, z, { n, spread, rise, drift, size, strength, colors }) {
  const all = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), color: pick(colors), transparent: true, depthWrite: false, rotation: rnd() * 6 })); s.material.userData.air = s.material.color.getHex(); group.add(s); const a = rnd() * TAU, r = spread * (.45 + .55 * rnd()); all.push({ s, dx: Math.cos(a) * r, dz: Math.sin(a) * r, q: i / n, w: between(.8, 1.25), turn: between(-.12, .12) }); }
  return t => { for (const { s, dx, dz, q, w, turn } of all) { const k = (q + t * .05 * w) % 1, go = drift * k ** 1.6; s.position.set(x + dx * (1 + k * .4) + WIND[0] * go, y + rise * k ** .8, z + dz * (1 + k * .4) + WIND[1] * go); s.scale.setScalar(size * (.5 + 1.5 * k) * w); s.material.rotation += turn * .01; s.material.opacity = strength * ss(0, .16, k) * (1 - k) ** 1.1; } };
}

// ---------- Layouts ----------
// A battle map can have several layouts (layouts.js). The first keeps the river that was drawn by hand for it; the others get their own, found by `course`
export const layoutOf = b => parseInt(b.layout ?? 0) || 0, flipped = b => `${b.layout ?? ''}`.endsWith('m'), shuffle = (b, n) => n + 97 * layoutOf(b);
// A river's middle line for this layout: line(x) as drawn for the first one, mirrored if the map is
export const flow = (b, at, line, o) => layoutOf(b) ? course(b, at, o) : flipped(b) ? x => line(-x) : line;
// The easiest way across the map that keeps off the tiles in `off` ({ rock: 7 }: 7 units from the middle of every rock). It enters and leaves between `ends`, where the land beside the
// battlefield lets it through. down: from the top edge to the bottom one, as x for each z. pull: [along, across] of a place it should pass
export function course(b, at, { off, ends = [-25, 8], down = false, wide = 90, pull = null, inside = null }) {
  const w = b.cols * T / 2, h = b.rows * T / 2, [L, S] = down ? [h, w] : [w, h], step = 5, own = layoutOf(b) * 3.7 + (down ? 9 : 0), stops = [], N = Math.round(2 * L / step), list = []; for (const [k, kind] of Object.entries(b.terrain)) if (off[kind]) { const { x, z } = at(...k.split(',').map(Number)), d = flipped(b) && !down ? -1 : 1; stops.push(down ? [z, x, off[kind]] : [x * d, z, off[kind]]); }
  const [lo, hi] = inside ?? [-S + 4, S - 4]; for (let q = lo; q <= hi; q += 2.5) list.push(q); const cost = (s, q) => { let n = 6 * Math.abs(q - (lo + hi) / 2 - (hi - lo) * .36 * Math.sin(s * .055 + own)) / (hi - lo); for (const [a, e, r] of stops) { const d = Math.hypot(s - a, q - e); if (d < r) n += 9 + 40 * (1 - d / r); } if (pull) n += Math.abs(q - pull[1]) * .8 * Math.max(0, 1 - Math.abs(s - pull[0]) / 12); if (Math.abs(s) > L - 1) n += 4 * Math.max(0, ends[0] - q, q - ends[1]); return n; };
  let best = list.map(q => cost(-L, q)); const back = []; for (let i = 1; i <= N; i++) { const s = -L + i * step, from = []; best = list.map((q, j) => { let m = Infinity, f = 0; for (let k = Math.max(0, j - 3); k <= Math.min(list.length - 1, j + 3); k++) { const v = best[k] + .35 * (k - j) ** 2; if (v < m) { m = v; f = k; } } from[j] = f; return m + cost(s, q); }); back.push(from); }
  let j = best.indexOf(Math.min(...best)); const path = [list[j]]; for (let i = N - 1; i >= 0; i--) { j = back[i][j]; path.unshift(list[j]); }
  const get = i => path[clamp(i, 0, N)], line = s => { const e = clamp((s + L) / step, 0, N), i = Math.floor(e), f = e - i, p = [get(i - 1), get(i), get(i + 1), get(i + 2)]; return (p[0] * (1 - f) ** 3 + p[1] * (3 * f ** 3 - 6 * f * f + 4) + p[2] * (-3 * f ** 3 + 3 * f * f + 3 * f + 1) + p[3] * f ** 3) / 6 + .7 * Math.sin(s * .19 + own) + ss(L, L + 28, Math.abs(s)) * 9 * Math.sin(s * .06 + own); };   // a smooth curve through the tiles it chose
  return flipped(b) && !down ? s => line(-s) : line;
}
