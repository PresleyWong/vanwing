// The moon, natural: craters explain everything. Every size of them lies over the older ones, fresh ones have bright dust thrown round them, and boulders lie
// where the ground was hit. One shader knows the height of each point; the shape, the light and the long shadows all come from it. For the battle map and the attack scenes.
import * as THREE from 'three';
import { earth, builder, panels } from './orbit.js';
import { battleMoon, moonscape } from './moon.js';
import { T, TAU, C, NOISE, reseed, rnd, between, pick, clamp, ss, noise, fbm, grainy, patch, specks, plant, shuffle } from './nature.js';

const LIGHT = new THREE.Vector3(-.74, .4, .5).normalize(), HOLES = 24, FLATS = 3;   // LIGHT: the low sun that throws the shadows
// box: x, z, width, depth of the picture; e: size of one of its dots, so what is smaller is left out; field: half the battlefield, where the ground stays under the ship rings
const LAND = /* glsl */`
precision highp float;varying vec2 u;uniform vec4 box,holes[${HOLES}],flats[${FLATS}],camp;uniform vec2 field;uniform float e,vista;${NOISE}
float prof(float k){return k<1.?mix(-1.,.34,pow(k,2.4)):.34*pow(max(0.,1.-(k-1.)/.85),2.3);}
float turnn(vec2 d,float s,vec2 o){return vn(d/max(length(d),.001)*s+o)-.5;}
// craters of one size: height, and how much bright young dust
vec2 pits(vec2 p,float s,float many,float o){if(s<e*7.)return vec2(0.);vec2 q=mat2(.8,.6,-.6,.8)*p/s+o,n=floor(q),f=q-n,r=vec2(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),id=n+g;if(hash(id+.5)>many)continue;float z=hash(id+3.1),w=mix(.1,.42,z*z*z);vec2 d=g+.15+.7*hash2(id+7.3)-f;float l=length(d);if(l>w*2.)continue;float k=l/w*(1.+.22*turnn(d,1.7,id*3.)),age=hash(id+9.7);r.x+=prof(k)*w*s*mix(.4,.09,age);r.y+=pow(1.-age,4.)*smoothstep(1.9,.8,k)*.8;}return r;}
float bag(vec2 p){vec2 d=abs(p-camp.xy)-camp.zw+2.;return length(max(d,0.))+min(max(d.x,d.y),0.)-2.;}   // distance from the edge of the base
float lane(vec2 p){float r=99.;if(camp.z>0.){vec2 q=p-camp.xy;float x=abs(q.x);if(x>9.&&x<59.)r=abs(q.y+4.-1.7*sin(x*.13)*smoothstep(9.,20.,x));if(x<16.&&q.y<-9.&&q.y>-43.)r=min(r,abs(q.x-4.-7.*sin(q.y*.07+.7)));}return r;}
vec3 land(vec2 p){
  float out_=mix(smoothstep(0.,30.,length(max(abs(p)-field,0.))),1.,vista),bright=0.;float many=smoothstep(.36,.62,fbm(p*.055+61.));vec2 c=pits(p,3.8,.1+.24*many,3.)+pits(p,1.9,.12+.4*many,11.)+pits(p,.95,.2+.4*many,23.)+pits(p,.45,.6,37.)+pits(p,.22,.7,51.);
  float y=-.72+(fbm(p*.07+4.)-.5)*.35+(fbm(p*.6)-.5)*.2+(fbm(p*2.6)-.5)*.07*step(e,.2);
  if(out_>0.){vec2 b=pits(p,100.,.75,1.7)*.85+pits(p,44.,.7,5.3)+pits(p,19.,.6,8.9)+pits(p,9.,.6,2.2);y+=out_*((fbm(p*.02+9.)-.45)*mix(30.,14.,vista)+(fbm(p*.11)-.5)*2.6+b.x);c.y+=out_*b.y;}
  if(vista>.5)y+=smoothstep(-55.,-150.,p.y)*(5.+34.*pow(fbm(p*vec2(.03,.022)+30.),1.6));
  for(int i=0;i<${HOLES};i++){vec4 h=holes[i];if(h.z<=0.)continue;vec2 d=p-h.xy;float l=length(d);if(l>h.z*4.)continue;float t=turnn(d,1.6,h.xy),k=l/h.z*(1.+.2*t+.05*(fbm(d*1.3+h.xy)-.5));float in_=smoothstep(1.05,.8,k);c.x*=1.-.75*in_;y-=.85*max(0.,1.-k*k)*h.w;y+=prof(k)*1.5*h.w+in_*(.16*sin(k*17.+5.*t)*smoothstep(.3,.6,k)+(fbm(d*.9)-.5)*.5);float ray=turnn(d,5.,h.xy+9.)+.5;bright+=smoothstep(1.7,.95,k)*.42*smoothstep(.55,.9,k)+smoothstep(3.6,1.,k)*smoothstep(.45,.85,ray)*.5*step(.95,k);}
  y+=c.x;bright+=c.y;for(int i=0;i<${FLATS};i++)if(flats[i].z>0.){float d=length(p-flats[i].xy);y=mix(y,flats[i].w,smoothstep(flats[i].z+1.6,flats[i].z,d));bright*=1.-smoothstep(flats[i].z+1.,flats[i].z,d);}
  if(camp.z>0.){float d=bag(p);float w=d-1.5+.8*(vn(p*.5)-.5);y=mix(y,-.62+.03*fbm(p*3.),smoothstep(1.2,-.4,d));y+=.55*exp(-w*w*2.6)*(.5+.6*vn(p*.7+3.))*smoothstep(1.6,2.8,lane(p));float t=lane(p);y=mix(y,-.74+.05*fbm(p*2.),smoothstep(1.7,.9,t)*.8);}
  return vec3(y,bright,0.);
}`;
const HEIGHT = LAND + 'void main(){vec3 l=land(box.xy+u*box.zw);gl_FragColor=vec4(l.x,l.y,0.,1.);}';
const TOPS = 'uniform vec4 box;varying float y;void main(){vec4 q=vec4(position,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nq=modelMatrix*q;y=q.y;gl_Position=vec4((q.xz-box.xy)/box.zw*2.-1.,-clamp(q.y/60.,-.9,.9),1.);}';
// Light on the ground. high: heights with the things that stand there; wide, wbox: the same for a larger area, used past the edge
const SHADE = LAND + /* glsl */`
uniform sampler2D low,high,wide;uniform vec4 wbox;uniform vec3 sun,edge;uniform float dim;
float top(vec2 p){vec2 q=(p-box.xy)/box.zw;return q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.?texture2D(high,q).r:texture2D(wide,(p-wbox.xy)/wbox.zw).r;}
float at(vec2 q){return texture2D(low,q).r;}
void main(){vec2 p=box.xy+u*box.zw,s=e/box.zw;float y=at(u),bright=texture2D(low,u).g;vec3 n=normalize(vec3(at(u-vec2(s.x,0.))-at(u+vec2(s.x,0.)),2.*e,at(u-vec2(0.,s.y))-at(u+vec2(0.,s.y))));
  float lit=1.,t=max(.05,e*1.5);t*=.85+.3*hash(p*91.);for(int i=0;i<34;i++){float o=top(p+sun.xz*t)-y-sun.y*t;lit=min(lit,1.-clamp(o/(t*.05+.02),0.,1.));if(lit<=0.)break;t*=1.19;}
  float ao=0.;for(int i=0;i<8;i++){float a=float(i)*.785;vec2 d=vec2(cos(a),sin(a));ao+=max(0.,at(u+d*max(.35,e*2.)/box.zw)-y)/.35+max(0.,top(p+d*1.5)-y)/1.5;}ao=1.-clamp(ao/16.*.8,0.,.6);
  float a=fbm(p*.03+40.),b=fbm(p*.35+7.),g=fbm(p*3.);float tone=.128*(.5+a)*(.78+.44*b)*(.8+.4*g)*(1.+.85*clamp(bright,0.,1.3));
  if(camp.z>0.){float d=bag(p),l=lane(p),w=fbm(p*.8);tone*=1.+.22*smoothstep(3.,-1.,d+3.*(w-.5));if(d>-.5){float r=abs(l-.42);tone*=1.-.42*smoothstep(.2,.1,r)*(.6+.4*step(.4,fract((p.x+p.y)*2.6)))*step(e,.1);tone*=1.+.14*smoothstep(1.6,.5,l);}}
  for(int i=0;i<${FLATS};i++)if(flats[i].z>0.){vec2 q=p-flats[i].xy;float d=length(q);float k=smoothstep(flats[i].z+.1,flats[i].z-.1,d);vec2 c=abs(fract(q/1.4)-.5);tone=mix(tone,(.115+.03*hash(floor(q/1.4)))*(.75+.5*b)*(1.-.4*smoothstep(.46,.485,max(c.x,c.y))),k*.85);}
  float slope=max(dot(n,sun),0.);vec3 col=tone*(vec3(.13,.15,.19)*ao*(.6+.4*n.y)+vec3(1.93,1.87,1.76)*slope*lit*mix(1.,ao,.4));
  vec2 f=abs(p-(edge.xy))/field;col*=1.-dim*smoothstep(1.,edge.z,max(f.x,f.y));gl_FragColor=vec4(sqrt(clamp(col,0.,1.)),1.);}`;

// ---------- Drawing the ground ----------
const quad = new THREE.PlaneGeometry(2, 2), flat = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,.99,1.);}';
// marks: { holes: [x, z, r, deep], flats: [x, z, r, y], camp: [x, z, half width, half depth], field: [w, h], vista }. areas: a wide one and a fine one, each { box: [x0, x1, z0, z1], step, size }
function terrain(renderer, marks, areas, { dim = 0, edge = 3 } = {}) {
  const small = Math.min(innerWidth, innerHeight) < 700, cam = new THREE.Camera(), old = renderer.getRenderTarget(), filter = renderer.extensions.has('OES_texture_float_linear') ? THREE.LinearFilter : THREE.NearestFilter, pad = (a, n, l) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(a[i] ?? Array(l).fill(0))));
  const shared = { holes: { value: pad(marks.holes, HOLES, 4) }, flats: { value: pad(marks.flats, FLATS, 4) }, camp: { value: new THREE.Vector4(...(marks.camp ?? [0, 0, 0, 0])) }, field: { value: new THREE.Vector2(...marks.field) }, vista: { value: marks.vista ? 1 : 0 }, sun: { value: LIGHT }, dim: { value: dim }, edge: { value: new THREE.Vector3(0, 0, edge) } };
  const target = (w, h, o) => new THREE.WebGLRenderTarget(w, h, { minFilter: filter, magFilter: filter, depthBuffer: false, ...o }), draw = (t, frag, uniforms) => { const m = new THREE.ShaderMaterial({ uniforms: { ...shared, ...uniforms }, vertexShader: flat, fragmentShader: frag, depthTest: false, depthWrite: false, blending: THREE.NoBlending }), q = new THREE.Mesh(quad, m); q.frustumCulled = false; renderer.setRenderTarget(t); renderer.render(new THREE.Scene().add(q), cam); m.dispose(); };
  const lands = areas.map(({ box: [x0, x1, z0, z1], step, size }) => {   // the shape first: the graphics card works out the heights and they are read back
    const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), sx = (x1 - x0) / nx, sz = (z1 - z0) / nz, t = target(nx + 1, nz + 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), Y = new Float32Array((nx + 1) * (nz + 1) * 4); draw(t, HEIGHT, { box: { value: new THREE.Vector4(x0 - sx / 2, z0 - sz / 2, x1 - x0 + sx, z1 - z0 + sz) }, e: { value: step * .6 } }); renderer.readRenderTargetPixels(t, 0, 0, nx + 1, nz + 1, Y); t.dispose();
    const read = (x, z) => { const a = clamp((x - x0) / sx, 0, nx - .001), b = clamp((z - z0) / sz, 0, nz - .001), i = Math.floor(a), j = Math.floor(b), q = (i, j) => Y[(j * (nx + 1) + i) * 4], f = a - i, g = b - j; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g; };
    const W = small ? size / 2 : size, H = Math.round(W * (z1 - z0) / (x1 - x0)); return { x0, x1, z0, z1, nx, nz, sx, sz, read, W, H, box: new THREE.Vector4(x0, z0, x1 - x0, z1 - z0) };
  });
  const fine = lands[1], within = (x, z, m) => x > fine.x0 + m && x < fine.x1 - m && z > fine.z0 + m && z < fine.z1 - m, read = (x, z) => within(x, z, 0) ? fine.read(x, z) : lands[0].read(x, z);
  // things: a group whose shadows fall on the ground
  const finish = (group, things) => {
    things.updateMatrixWorld(true); const culled = []; things.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } }); let wide = null; const spare = [];
    for (const l of lands) {
      const e = { value: (l.x1 - l.x0) / l.W }, box = { value: l.box }, f = { type: THREE.FloatType, format: THREE.RGFormat }, low = target(l.W, l.H, f), high = target(l.W / 2, Math.round(l.H / 2), { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: true }), skin = target(l.W, l.H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }); draw(low, HEIGHT, { box, e }); draw(high, 'uniform sampler2D low;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(low,u).r);}', { low: { value: low.texture } });
      const m = new THREE.ShaderMaterial({ uniforms: { box }, vertexShader: TOPS, fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(y);}', side: THREE.DoubleSide, blending: THREE.NoBlending }), scene = new THREE.Scene(), home = things.parent; scene.overrideMaterial = m; scene.add(things); const auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(high); renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = auto; home ? home.add(things) : scene.remove(things); m.dispose();
      wide ??= { high, box: l.box }; draw(skin, SHADE, { box, e, low: { value: low.texture }, high: { value: high.texture }, wide: { value: wide.high.texture }, wbox: { value: wide.box } }); low.dispose(); spare.push(high);
      const p = new Float32Array((l.nx + 1) * (l.nz + 1) * 3), ix = []; for (let j = 0, k = 0; j <= l.nz; j++) for (let i = 0; i <= l.nx; i++, k++) { const x = l.x0 + i * l.sx, z = l.z0 + j * l.sz; p.set([x, l.read(x, z) - (l !== fine && within(x, z, .5) ? .5 : 0), z], k * 3); if (i && j && (l === fine || !within(x, z, 5) || !within(x - l.sx, z - l.sz, 5))) { const q = k - l.nx - 2; ix.push(q, k - 1, q + 1, q + 1, k - 1, k); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); const mesh = new THREE.Mesh(g, patch(new THREE.MeshBasicMaterial(), { skin: { value: skin.texture }, box, speck: { value: specks() } }, { head: 'uniform sampler2D skin,speck;uniform vec4 box;', color: 'vec4 sk=texture2D(skin,(vAt.xz-box.xy)/box.zw);vec3 gr=texture2D(speck,vAt.xz*.37).rgb;diffuseColor.rgb=sk.rgb*sk.rgb*(.76+.48*mix(gr.b,gr.g,.3));' })); mesh.renderOrder = 1; mesh.dispose = () => skin.dispose(); group.add(mesh);
    }
    culled.forEach(o => { o.frustumCulled = true; }); spare.forEach(t => t.dispose()); renderer.setRenderTarget(old);
  };
  return { read, finish };
}

// ---------- Rock ----------
const STONE = [C(0x5a5b5d), C(0x68696b), C(0x4a4b4e)];
// A boulder: a rough ball with flat faces broken off it, dusty on top
function boulder(b, x, y, z, s, tall) {
  const g = new THREE.IcosahedronGeometry(1, 13), p = g.attributes.position, cuts = Array.from({ length: 11 }, () => [new THREE.Vector3().randomDirection().set(between(-1, 1), between(-.35, 1), between(-1, 1)).normalize(), between(.58, .86)]), v = new THREE.Vector3(), o = rnd() * 40;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let r = 1.02; for (const [n, d] of cuts) { const k = v.dot(n); if (k * r > d) r = d / k; } r *= .93 + .16 * fbm(v.x * 2.2 + o, v.z * 2.2 + v.y * 1.7 + o) + .05 * noise(v.x * 9 + o, v.z * 9 + v.y * 7); v.multiplyScalar(r); p.setXYZ(i, v.x * s, v.y * s * tall, v.z * s); }
  g.computeVertexNormals(); b.add(g, pick(STONE), x, y, z, 0, rnd() * 6, 0);
}
function crag(p, y, rocks) {
  const b = builder(), a = rnd() * TAU; boulder(b, p.x, y + 1.3, p.z, between(3.3, 3.6), between(1.15, 1.35)); boulder(b, p.x + Math.cos(a) * 2.9, y + .5, p.z + Math.sin(a) * 2.9, between(1.7, 2.1), 1.1); boulder(b, p.x + Math.cos(a + 2.3) * 3.2, y + .2, p.z + Math.sin(a + 2.3) * 3.2, between(1.2, 1.6), .95);
  for (let i = 0; i < 46; i++) { const t = rnd() * TAU, r = 3.3 + 3.4 * rnd() ** 1.6, s = (.18 + 1.1 * rnd() ** 4) * (r > 4.4 ? .7 : 1); rocks.push([p.x + Math.cos(t) * r, 0, p.z + Math.sin(t) * r, s, pick(STONE), rnd() * TAU]); }
  const c = b.mesh(), n = c.geometry.attributes.normal, k = c.geometry.attributes.color; for (let i = 0; i < n.count; i++) { const d = ss(.55, .9, n.getY(i)) * .4; k.setXYZ(i, k.getX(i) * (1 - d) + .19 * d, k.getY(i) * (1 - d) + .19 * d, k.getZ(i) * (1 - d) + .19 * d); } Object.assign(c.material, { roughness: 1, metalness: 0, envMapIntensity: .25 }); grainy(c.material, .33, .8); return c;
}

// ---------- The base ----------
const WHITE = 0xb9bab6, GREY = 0x767b80, DARK = 0x30353b, GOLD = 0x9c7436, SOIL = 0x6a6a6b;
const bar = (b, p, q, w, color) => { const d = q.clone().sub(p), g = new THREE.BoxGeometry(w, d.length(), w).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const m = p.clone().add(q).multiplyScalar(.5); b.add(g, color, m.x, m.y, m.z); };
// A dome of three-sided panes in a frame. tone(noise) gives the colour of a pane
function dome(b, glass, r, x, y, z, squash, tone) {
  const p = new THREE.IcosahedronGeometry(r, 3).attributes.position, v = i => new THREE.Vector3(p.getX(i), Math.max(0, p.getY(i)) * squash, p.getZ(i)), seen = new Set(); for (let i = 0; i < p.count; i += 3) { if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) < .02) continue; const q = [v(i), v(i + 1), v(i + 2)], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap(a => [a.x, a.y, a.z]), 3)); g.computeVertexNormals(); glass.add(g, tone(noise(q[0].x * .9 + 9, q[0].z * .9 + 4)), x, y, z); for (let e = 0; e < 3; e++) { const [m, n] = [q[e], q[(e + 1) % 3]], key = [m, n].map(a => a.toArray().map(k => k.toFixed(2)).join()).sort().join('|'); if (seen.has(key)) continue; seen.add(key); const o = new THREE.Vector3(x, y + .03, z); bar(b, m.clone().add(o), n.clone().add(o), .085, WHITE); } }
}
function plinth(b, r, x, z) { b.tube(r + .15, r + .5, .5, GREY, x, .1, z); b.tube(r + .2, r + .2, .35, WHITE, x, .5, z); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; b.box(.18, .5, .3, DARK, x + Math.cos(a) * (r + .24), .45, z + Math.sin(a) * (r + .24), 0, -a); } }
const airlock = (b, l, x, z, a) => { const c = Math.cos(a), s = Math.sin(a); b.box(1.5, 1.15, 1.3, WHITE, x, .35, z, 0, -a); b.box(.1, .85, .75, DARK, x + c * .76, .3, z + s * .76, 0, -a); b.box(1.6, .1, 1.4, GOLD, x, .95, z, 0, -a); l.push([x + c * .8, .85, z + s * .8, .16]); };
const mix3 = (a, b) => k => C(a).lerp(C(b), ss(.25, .75, k));
const PARTS = [   // one for each of the four tiles
  (b, g, l) => { plinth(b, 3.7, 0, 0); dome(b, g, 3.7, 0, .65, 0, .82, mix3(0x173a5c, 0x3c7299)); b.tube(.55, .7, .5, WHITE, 0, 3.85, 0); b.tube(.05, .05, 1.4, GREY, 0, 4.7, 0); l.push([0, 5.45, 0, .16]); airlock(b, l, -3.6, -2.6, -2.5); for (let i = 0; i < 24; i += 2) l.push([Math.cos((i + .5) / 24 * TAU) * 3.95, .5, Math.sin((i + .5) / 24 * TAU) * 3.95, .17]); },
  (b, g, l) => { plinth(b, 3, 0, .4); dome(b, g, 3, 0, .65, .4, .78, mix3(0x23492c, 0x6d9a55)); for (const [x, z, h] of [[3.3, -3.2, 1.9], [2.2, -3.7, 1.5]]) { b.tube(.62, .62, h, WHITE, x, h / 2 - .2, z); b.tube(.64, .64, .12, GOLD, x, h * .6, z); b.add(new THREE.SphereGeometry(.62, 18, 8, 0, TAU, 0, Math.PI / 2).scale(1, .5, 1), WHITE, x, h - .2, z); } b.box(1.8, .9, 1.4, GREY, -3, .2, -3.2); b.box(1.6, .12, 1.2, DARK, -3, .72, -3.2); for (let i = 0; i < 20; i += 2) l.push([Math.cos((i + .5) / 20 * TAU) * 3.25, .5, .4 + Math.sin((i + .5) / 20 * TAU) * 3.25, .16]); },
  (b, g, l) => { for (const z of [-2.7, .2, 3.1]) {   // tubes under a coat of moon soil in bags, which keeps the radiation out
    for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) { const a = (k + .5) / 9 * Math.PI, x = -2.9 + i * .72 + (k % 2) * .18, j = between(.94, 1.05); b.add(new THREE.SphereGeometry(1, 7, 5).scale(.42 * j, .13, .27 * j), C(SOIL).multiplyScalar(between(.72, 1.12)), x, -.05 + Math.sin(a) * 1.28, z + Math.cos(a) * 1.28, Math.PI / 2 - a, 0, 0); } b.add(new THREE.CylinderGeometry(1.24, 1.24, 7, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), SOIL, 0, 0, z);
    for (const s of [-1, 1]) { b.tube(1.12, 1.12, .3, WHITE, s * 3.55, .05, z, 0, 0, Math.PI / 2); b.box(.1, .8, .62, DARK, s * 3.73, .1, z); l.push([s * 3.75, .72, z, .16]); } } },
  (b, g, l) => { b.box(3.4, 1.3, 2.8, WHITE, -1.7, .45, -2); b.box(3.5, .12, 2.9, GREY, -1.7, 1.14, -2); for (const x of [-2.9, -1.7, -.5]) { b.box(.7, .3, .1, DARK, x, .7, -.58); l.push([x, .7, -.52, .2]); } b.box(1, .4, .8, GREY, -1, 1.4, -2.4);
    const foot = [[-.55, -.55], [.55, -.55], [.55, .55], [-.55, .55]], at = (i, y) => { const k = 1 - y / 7.5; return new THREE.Vector3(-2.6 + foot[i % 4][0] * k, 1.2 + y, -2.3 + foot[i % 4][1] * k); }; for (let i = 0; i < 4; i++) { bar(b, at(i, 0), at(i, 5.6), .09, WHITE); for (let y = 0; y < 5.6; y += .8) { bar(b, at(i, y), at(i + 1, y + .8), .05, GREY); bar(b, at(i, y), at(i + 1, y), .05, GREY); } } b.tube(.03, .03, 1.4, GREY, -2.6, 7.4, -2.3); l.push([-2.6, 7, -2.3, .22]);
    b.tube(.16, .3, 2, GREY, 2, .6, -2.4); b.dish(1.5, WHITE, 2, 2.9, -2.7, Math.PI + .7); bar(b, new THREE.Vector3(2, 1.7, -2.5), new THREE.Vector3(2, 2.9, -1.9), .06, GREY); for (const x of [-2.5, 0, 2.5]) for (const z of [1.5, 3.5]) { const q = builder(); panels(q, .001, 0, 0, 2.2, 1.5); const m = q.mesh().geometry; b.solar.push(m.rotateX(.5).translate(x, .65, z)); b.box(.08, 1.1, .08, GREY, x, .1, z); } },
];
function building(kind) {
  const b = builder(), g = builder(), l = [], group = new THREE.Group(); b.solar = []; PARTS[kind % 4](b, g, l); const solid = (q, o) => { const m = q.mesh(); Object.assign(m.material, o); return m; }, parts = [grime(solid(b, { roughness: .75, metalness: .1, envMapIntensity: .5 }))]; if (kind % 4 < 2) parts.push(solid(g, { roughness: .16, metalness: .35, envMapIntensity: 1.1 }));
  if (b.solar.length) { const all = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'color']) all.setAttribute(n, new THREE.Float32BufferAttribute(b.solar.flatMap(q => [...q.attributes[n].array]), 3)); parts.push(new THREE.Mesh(all, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .4, side: THREE.DoubleSide }))); }
  const q = builder(); for (const [x, y, z, s] of l) q.box(s, s, s, 0xffffff, x, y, z); const lamps = q.mesh(); lamps.material.dispose(); lamps.material = new THREE.MeshBasicMaterial({ color: C(0xffd08a).multiplyScalar(1.5) }); parts.push(lamps); group.add(...parts); return { group, mats: parts.map(m => m.material) };
}
// Grey dust that has crept up the walls
const grime = m => { grainy(m.material, .4, .35); const was = m.material.onBeforeCompile; m.material.onBeforeCompile = s => { was.call(m.material, s); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.139,.137),(1.-smoothstep(-.3,1.1,vAt.y+(g3.g-.5)*1.4))*.75);'); }; m.material.customProgramCacheKey = () => 'moongrime'; return m; };
function rover(b, x, y, z, a) { const at = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v], put = (w, h, d, c, u, v, e) => { const [p, q] = at(u, v); b.box(w, h, d, c, p, y + e, q, 0, -a); }; put(1.15, .14, .5, GREY, 0, 0, .24); put(.5, .24, .44, WHITE, .26, 0, .4); put(.06, .16, .36, DARK, .53, 0, .42); put(.5, .1, .46, GOLD, -.3, 0, .34); for (const u of [-.42, 0, .42]) for (const v of [-.33, .33]) { const [p, q] = at(u, v); b.tube(.15, .15, .13, DARK, p, y + .14, q, Math.PI / 2, -a); } }

// ---------- The battle map ----------
const able = r => r.extensions.has('EXT_color_buffer_float');   // without it the heights cannot be drawn, and the older look takes over
export function battleLunar(renderer, b, at) {
  if (!able(renderer)) return battleMoon(renderer, b, at);
  reseed(shuffle(b, 11)); const group = new THREE.Group(), things = new THREE.Group(), towers = [], ruins = [], w = b.cols * T / 2, h = b.rows * T / 2, mine = b.base?.tiles ?? [], of = k => Object.keys(b.terrain).filter(q => b.terrain[q] === k).map(q => q.split(',').map(Number)), spot = q => at(...q), holes = of('crater').map(spot), stops = of('supply').map(spot), isBase = ([c, r]) => mine.some(p => p[0] === c && p[1] === r), crags = of('rock').filter(q => !isBase(q)).map(spot), home = mine.map(spot);
  const xs = home.map(p => p.x), zs = home.map(p => p.z), camp = home.length ? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2, (Math.max(...xs) - Math.min(...xs)) / 2 + 5, (Math.max(...zs) - Math.min(...zs)) / 2 + 5] : null;
  const land = terrain(renderer, { holes: holes.map(p => [p.x + between(-.2, .2), p.z + between(-.2, .2), between(3.7, 4), between(.92, 1.08)]), flats: stops.map(p => [p.x, p.z, 4.5, -.6]), camp, field: [w, h] }, [{ box: [-300, 300, -300, 190], step: 1.6, size: 4096 }, { box: [-w - 14, w + 14, -h - 14, h + 14], step: .45, size: 4096 }], { dim: .8, edge: 3.6 }), rocks = [];
  for (const p of crags) { const m = crag(p, -.7, rocks); things.add(m); towers.push({ x: p.x, z: p.z, h: 5.5, mats: [m.material], seen: 1 }); }
  home.forEach((p, i) => { const { group: g, mats } = building(i); g.position.set(p.x, -.45, p.z); things.add(g); ruins.push(...mats); towers.push({ x: p.x, z: p.z, h: 5, mats, seen: 1 }); });
  // tunnels between the parts of the base, and rovers at work round it
  const joints = builder(); for (const [i, j] of [[0, 1], [2, 3], [0, 2], [1, 3]]) if (home[i] && home[j]) { const p = home[i], q = home[j], x = p.x !== q.x, mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, l = x ? 2.7 : 2.9, r = [x ? 0 : Math.PI / 2, 0, x ? Math.PI / 2 : 0]; joints.tube(.62, .62, l, WHITE, mx, .1, mz, ...r); for (let k = -3; k <= 3; k++) joints.tube(.7, .7, .12, k % 3 ? GREY : GOLD, mx + (x ? k * .4 : 0), .1, mz + (x ? 0 : k * .4), ...r); }
  if (home.length) { const m = grime(joints.mesh()); m.material.roughness = .7; ruins.push(m.material); things.add(m); const cars = builder(); for (const [x, z, a] of [[camp[0] - 21, camp[1] - 3.2, .35], [camp[0] + 25, camp[1] - 2.8, 2.9], [camp[0] + 6.6, camp[1] - 19, 1.5], [camp[0] - 13.2, camp[1] + 5, 1.1]]) rover(cars, x, land.read(x, z), z, a); things.add(grime(cars.mesh())); }
  // stones: most where something hit the ground
  const clear = (x, z) => stops.some(p => Math.hypot(x - p.x, z - p.z) < 5) || camp && Math.abs(x - camp[0]) < camp[2] + .6 && Math.abs(z - camp[1]) < camp[3] + .6; for (const p of holes) for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = between(3.6, 7) ** 1; rocks.push([p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r, .1 + .5 * rnd() ** 4, pick(STONE), rnd() * TAU]); }
  for (let i = 0; i < 1300; i++) { const x = between(-w - 60, w + 60), z = between(-h - 80, h + 30), out = Math.abs(x) > w + 2 || Math.abs(z) > h + 2; if (fbm(x * .09 + 5, z * .09) < .47) continue; rocks.push([x, 0, z, (.1 + .62 * rnd() ** 5) * (out ? 2.6 : 1), pick(STONE), rnd() * TAU]); }
  const list = rocks.filter(q => !clear(q[0], q[2])); for (const q of list) q[1] = land.read(q[0], q[2]) - q[3] * .12; stones(things, list);
  group.add(things); land.finish(group, things); lines(group, b, holes, w, h); return { group, towers, drift: [], ruins };   // ruins: what turns black when the base is destroyed
}
function stones(group, list) { const g = new THREE.Group(); plant(g, { rock: list }); g.children.forEach(m => Object.assign(m.material, { envMapIntensity: .25 })); group.add(...g.children); }
function lines(group, b, holes, w, h) {
  const m = new THREE.MeshBasicMaterial({ color: 0x9fc4e8, transparent: true, opacity: .26, depthWrite: false }), ring = new THREE.RingGeometry(4.25, 4.5, 48).rotateX(-Math.PI / 2); for (const { x, z } of holes) { const q = new THREE.Mesh(ring, m); q.position.set(x, .05, z); q.renderOrder = 2; group.add(q); }
  const p = []; for (let c = 0; c <= b.cols; c++) p.push(c * T - w, .04, -h, c * T - w, .04, h); for (let r = 0; r <= b.rows; r++) p.push(-w, .04, r * T - h, w, .04, r * T - h); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xb8cbe6, transparent: true, opacity: .42, depthWrite: false })); l.renderOrder = 2; l.name = 'grid'; group.add(l);
}

// ---------- Behind an attack scene ----------
export function lunarVista(renderer, scene) {
  if (!able(renderer)) return moonscape(renderer, scene);
  reseed(4); const S = 13, group = new THREE.Group(), ground = new THREE.Group(), things = new THREE.Group(), rocks = []; group.name = 'moon';
  const land = terrain(renderer, { holes: [[-13, -24, 7, 1.6], [21, -39, 9, 2]], flats: [], camp: null, field: [60, 60], vista: true }, [{ box: [-190, 190, -175, 45], step: .9, size: 4096 }, { box: [-62, 62, -78, 26], step: .4, size: 4096 }], { dim: .35, edge: 3 });
  for (let i = 0; i < 1500; i++) { const x = between(-85, 85), z = between(-100, 25); if (fbm(x * .07 + 5, z * .07) < .46) continue; const s = .12 + 1.5 * rnd() ** 6; rocks.push([x, land.read(x, z) - s * .12, z, s, pick(STONE), rnd() * TAU]); }
  stones(things, rocks); ground.add(things); land.finish(ground, things); ground.scale.setScalar(S); ground.position.y = -125; group.add(ground, earth(renderer, new THREE.Vector3(520, 215, -2300), 105, [.3, 3.4, .3], .8).group); scene.add(group); return group;
}
