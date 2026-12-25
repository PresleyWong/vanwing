// Low orbit, natural: sunlight and weather explain Earth. Storms wind the clouds up, clouds throw shadows on the ground
// and the air glows at the edge. For the battle map and for the attack scenes.
import * as THREE from 'three';
import { builder } from './orbit.js';
import { T, C, TAU, reseed, rnd, between, grainy, specks, shuffle } from './nature.js';

const V3 = (...a) => new THREE.Vector3(...a), dir = a => V3(...a).normalize();
// ---------- Earth ----------
// Only the side that can be seen is drawn, so it is sharp. q: a place in that picture, -1 to 1; every point keeps its true distance from the middle
const SKY = /* glsl */`
precision highp float;varying vec2 u;uniform float spread,mode;uniform vec3 from;uniform vec2 sunny;uniform vec4 storms[4];
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat3 R=mat3(0.,1.6,1.2,-1.6,.72,-.96,-1.2,-.96,1.28);
float f(vec3 p,int k){float a=.5,s=0.,w=0.;for(int i=0;i<k;i++){s+=a*n(p);w+=a;p=R*p+3.7;a*=.5;}return s/w;}
float rough(vec3 p,int k){float a=.5,s=0.,w=0.;for(int i=0;i<k;i++){s+=a*n(p);w+=a;p=R*p+5.1;a*=.63;}return s/w;}
float ridge(vec3 p,int k){float a=.5,s=0.,l=1.;for(int i=0;i<k;i++){float v=1.-abs(2.*n(p)-1.);v*=v*l;l=clamp(v*1.7,0.,1.);s+=a*v;p=R*p+1.9;a*=.5;}return s;}
vec3 on(vec2 q){float r=length(q)*spread;return vec3(q/max(length(q),1e-5)*sin(r),cos(r))+from;}
vec3 hex(int x){return pow(vec3(float((x>>16)&255),float((x>>8)&255),float(x&255))/255.,vec3(2.2));}
void main(){vec2 q=u*2.-1.;
  if(mode<.5){vec3 p=on(q);float base=f(p*2.6+.55*f(p*4.1+20.,4),11),k=(base-.5)*6.,land=smoothstep(0.,.02,k),mount=ridge(p*9.+.5*base,8)*smoothstep(.12,.7,k+.5*(f(p*3.3+50.,3)-.5)),wet=f(p*3.4+30.,6)-.35*mount,fine=f(p*70.,5);
    float e=max(0.,k)*.02+mount*.05;vec2 g=vec2(dFdx(e),dFdy(e))/dFdx(u.x);float hill=clamp(1.-dot(g,sunny)*.42,.35,1.75);
    vec3 c=mix(hex(0xb7a27a),hex(0x8c8456),smoothstep(.4,.47,wet));c=mix(c,hex(0x55683a),smoothstep(.46,.52,wet));c=mix(c,hex(0x2f4a2c),smoothstep(.51,.6,wet));c*=.62+.76*fine;c=mix(c,hex(0x7b7164)*(.6+.7*fine),smoothstep(.2,.42,mount)*.85);
    c=mix(c,c*vec3(.7,.86,.7),smoothstep(.55,.35,f(p*26.+70.,6))*.5);
    c*=hill;c=mix(c,vec3(.8,.84,.88)*(.5+.5*hill),smoothstep(.4,.52,mount+.1*(fine-.5)));
    vec3 sea=mix(hex(0x0a2440),hex(0x143f5c),f(p*3.+90.,5));sea=mix(sea,hex(0x2c7a86),smoothstep(-.16,-.01,k+.09*(fine-.5))*.75);sea=mix(sea,hex(0x77aea0),smoothstep(-.03,.0,k)*.6);
    gl_FragColor=vec4(sqrt(mix(sea,c,land)),land);return;}
  // weather: storms wind up the clouds round them before anything is drawn
  vec2 w=q;float storm=0.,eye=1.;for(int i=0;i<4;i++){vec4 s=storms[i];if(s.z<=0.)continue;vec2 d=w-s.xy;float r=length(d)/s.z,a=s.w*exp(-r*1.5);w=s.xy+mat2(cos(a),sin(a),-sin(a),cos(a))*d;float arms=.5+.5*sin(atan(d.y,d.x)*2.+s.w*1.6*exp(-r*1.1)*1.9);storm+=exp(-r*r*1.5)*(.02+.42*arms)+.2*exp(-r*r*9.);eye*=smoothstep(.035,.075,r);}
  vec3 p=on(w),o=on(q),z=p+.16*vec3(f(p*5.,4),f(p*5.+9.,4),f(p*5.+17.,4));float big=f(z*vec3(2.6,3.8,2.6)+4.,6),mid=f(z*13.,7),tiny=f(o*110.+z*14.,5);
  float cover=smoothstep(.4,.68,big*.75+mid*.25)*.8+storm*1.15,v=rough(z*vec3(9.,12.,9.),11),g=rough(o*64.+z*18.,8);   // always a wide, soft step from clear air to cloud: narrow ones look like paper cut-outs
  float d=smoothstep(0.,1.15,cover*1.05+(v-.5)*3.1-.3+(g-.5)*.5);d=max(d,smoothstep(.0,1.1,smoothstep(.42,.62,f(o*8.+60.,5))*.75+(g-.5)*3.4-.42)*.8);d=max(d,smoothstep(.0,1.,(rough(z*vec3(7.,30.,7.)+40.,9)-.5)*2.6+cover*.35)*.3);d*=eye;
  gl_FragColor=vec4(d,0.,f(o*40.,4),1.);
}`;
const GROUND = /* glsl */`
uniform sampler2D land,air;uniform mat3 frame;uniform vec3 sun;uniform float spread,light,ahead;varying vec3 at,eye;
vec2 place(vec3 d){float r=acos(clamp(d.z,-1.,1.));return .5+.5*d.xy/max(length(d.xy),1e-5)*r/spread;}
void main(){vec3 N=normalize(at),V=normalize(eye),L=N*frame;L.x+=ahead*L.z;L=normalize(L);vec2 q=place(L);vec3 S=sun*frame;vec2 s=(S.xy-L.xy*dot(S,L));s=s/max(length(s),.001)*min(1.6,length(s)/max(.22,dot(N,sun)))/spread;
  vec2 wind=vec2(ahead*.12,0.);vec4 g=texture2D(land,q),a=texture2D(air,q+wind);float c=a.r,c1=texture2D(air,q+wind+s*.0011).r,c2=texture2D(air,q+wind+s*.0032).r,sh=texture2D(air,q+wind+s*.004).r;
  float up=dot(N,sun),day=smoothstep(-.06,.3,up),low=smoothstep(.34,.02,up)*smoothstep(-.14,.04,up),v=max(dot(N,V),0.);vec3 ray=mix(vec3(1.,.97,.92),vec3(1.,.55,.3),low)*day;
  vec3 col=g.rgb*g.rgb*(.12+.95*max(up,0.))*ray*(1.-.62*sh);float shine=pow(max(dot(reflect(-sun,N),V),0.),38.);col+=(1.-g.a)*shine*ray*vec3(.75,.7,.58)*(1.-sh);
  float fold=clamp(1.-(c1-c)*.95-(c2-c)*.7,.34,1.35);vec3 cl=vec3(.88,.91,.95)*(.13+.82*pow(max(up,0.),.8)*fold)*ray*(.86+.28*a.b);col=mix(col,cl,smoothstep(.02,.75,c));
  float haze=pow(1.-v,2.6);col=mix(col,mix(vec3(.2,.42,.78),vec3(.55,.36,.3),low*.7)*day*.85,clamp(haze*1.05+.06,0.,.94));
  col*=light;gl_FragColor=vec4(col,1.);}`;
const AIR = /* glsl */`
uniform vec3 middle,sun;uniform float R,power;varying vec3 at,eye;
void main(){vec3 d=normalize(-eye),o=at+eye-middle;float t=-dot(o,d);vec3 near=o+d*t;float b=length(near)/R-1.;if(b<-.0015)discard;vec3 n=normalize(near);float up=dot(n,sun),day=smoothstep(-.16,.22,up),low=smoothstep(.3,.0,up)*smoothstep(-.3,-.02,up);b=max(b,0.);
  float a=exp(-b/.0045),m=exp(-b/.0125);vec3 c=vec3(.62,.8,1.)*a*.75+vec3(.13,.38,1.)*m*.75;c=mix(c,vec3(1.,.42,.14)*a+vec3(.3,.25,.6)*m*.5,low*.8);c=c*day+vec3(.1,.35,.2)*exp(-pow((b-.017)/.0028,2.))*.1;gl_FragColor=vec4(c*power*smoothstep(.055,.03,b),1.);}`;
// at, size: the ball; centre: the direction from its middle to the part that is seen; spread: how far that part reaches, as an angle. from: which part of the made-up world this is. light: keep it low, so ships and tiles stand out
export function globe(renderer, { at, size, centre, spread, sun, from, storms, light, glow = 1, dots = 4096 }) {
  const small = Math.min(innerWidth, innerHeight) < 700, px = Math.min(small ? 2048 : dots, renderer.capabilities.maxTextureSize), z = dir(centre), x = V3(1, 0, 0).addScaledVector(z, -z.x).normalize(), y = V3().crossVectors(z, x), frame = new THREE.Matrix3().set(x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z), S = dir(sun), old = renderer.getRenderTarget(), cam = new THREE.Camera();
  const m = new THREE.ShaderMaterial({ depthTest: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: SKY, uniforms: { mode: { value: 0 }, spread: { value: spread }, from: { value: V3(...from) }, sunny: { value: new THREE.Vector2(S.dot(x), S.dot(y)).normalize() }, storms: { value: Array.from({ length: 4 }, (_, i) => new THREE.Vector4(...(storms[i] ?? [0, 0, 0, 0]))) } } }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), scene = new THREE.Scene().add(quad); quad.frustumCulled = false;
  const [land, air] = [0, 1].map(k => { const t = new THREE.WebGLRenderTarget(px, px, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }); m.uniforms.mode.value = k; renderer.setRenderTarget(t); renderer.render(scene, cam); return t; }); renderer.setRenderTarget(old); m.dispose(); quad.geometry.dispose();
  const vary = 'varying vec3 at,eye;void main(){vec4 p=modelMatrix*vec4(position,1.);', ahead = { value: 0 }, body = new THREE.Mesh(new THREE.SphereGeometry(size, 384, 240), new THREE.ShaderMaterial({ vertexShader: vary + 'at=normalize(position);eye=cameraPosition-p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: GROUND, uniforms: { land: { value: land.texture }, air: { value: air.texture }, frame: { value: frame }, sun: { value: S }, spread: { value: spread }, light: { value: light }, ahead } }));
  const shell = new THREE.Mesh(new THREE.SphereGeometry(size * 1.06, 96, 64), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vary + 'at=p.xyz;eye=cameraPosition-p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: AIR, uniforms: { middle: { value: V3(...at) }, sun: { value: S }, R: { value: size }, power: { value: glow } } })); shell.renderOrder = -5;   // behind the coloured tiles, whatever the distance
  const group = new THREE.Group(); group.name = 'earth'; group.position.set(...at); group.add(body, shell); body.dispose = () => { land.dispose(); air.dispose(); }; return { group, tick: t => { ahead.value = .07 * Math.sin(t * .02); } };   // it glides past slowly, and turns back long before the edge of the picture
}

// ---------- Satellites ----------
const WHITE = 0xb4b6b6, PALE = 0x9da2a5, GREY = 0x6d747a, DARK = 0x2b3035, GOLD = 0xa87a34, FOIL = 0x8d6a35, CELL = 0x1b2f5c;
const flat = Math.PI / 2;
export function bar(b, p, q, w, color) { const d = V3(...q).sub(V3(...p)), g = new THREE.BoxGeometry(w, d.length(), w).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())); b.add(g, color, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); }
export function truss(b, x0, x1, y, z, s) { const n = Math.max(2, Math.round((x1 - x0) / (s * 2))), c = [[-s, -s], [s, -s], [s, s], [-s, s]]; for (let k = 0; k < 4; k++) { const [a, e] = c[k], [g, h] = c[(k + 1) % 4]; bar(b, [x0, y + a, z + e], [x1, y + a, z + e], .06, PALE); for (let i = 0; i < n; i++) { const u = x0 + (x1 - x0) * i / n, v = x0 + (x1 - x0) * (i + 1) / n; bar(b, [u, y + a, z + e], [v, y + g, z + h], .04, GREY); } } }
// A wing of solar cells: small panes, no two quite the same blue, on a thin frame with a mast behind
function wing(b, x, y, z, w, d, tilt = 0) { const n = Math.round(w / .42), m = Math.round(d / .5), c = Math.cos(tilt), s = Math.sin(tilt), put = (W, H, D, col, u, h, v) => b.box(W, H, D, col, x + u, y + h * c - v * s, z + v * c + h * s, tilt); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) put(w / n - .04, .04, d / m - .04, C(CELL).multiplyScalar(between(.8, 1.3)), (i + .5) * w / n - w / 2, .02, (j + .5) * d / m - d / 2); put(w + .06, .04, d + .06, 0x59636e, 0, -.02, 0); put(w + .3, .1, .1, PALE, 0, -.08, 0); for (const e of [-1, 1]) { put(w + .1, .08, .06, PALE, 0, .02, e * d / 2); put(.07, .08, d, PALE, e * w / 2, .02, 0); } }
function can(b, r, l, x, y, z, color = WHITE) { b.tube(r, r, l, color, x, y, z, flat); for (const k of [-.5, -.17, .17, .5]) b.tube(r * 1.03, r * 1.03, .09, k % .5 ? GREY : PALE, x, y, z + k * l, flat); for (let i = 0; i < 7; i++) { const a = rnd() * TAU, s = between(.18, .4); b.box(s, .08, between(.2, .6), [GREY, PALE, DARK, GOLD][i % 4], x + Math.cos(a) * r, y + Math.sin(a) * r, z + between(-.4, .4) * l, 0, 0, a - flat); } }
export function bowl(b, r, x, y, z, rx, rz = 0) { const g = new THREE.SphereGeometry(r * 1.25, 32, 8, 0, TAU, 0, .93).translate(0, -r * 1.25, 0).rotateX(Math.PI), q = new THREE.Euler(rx, 0, rz), at = (a, e, c) => V3(a, e, c).applyEuler(q).add(V3(x, y, z)).toArray(); b.add(g, PALE, x, y, z, rx, 0, rz); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, o = []; for (let k = 0; k <= 4; k++) { const t = k / 4 * .93; o.push(at(Math.cos(a) * Math.sin(t) * r * 1.25, r * 1.25 * (1 - Math.cos(t)) + .02, Math.sin(a) * Math.sin(t) * r * 1.25)); } for (let k = 0; k < 4; k++) bar(b, o[k], o[k + 1], .035, GREY); } for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; bar(b, at(Math.cos(a) * r * .8, r * .3, Math.sin(a) * r * .8), at(0, r * 1.05, 0), .05, GREY); } const [p, e, c] = at(0, r * 1.05, 0); b.box(.26, .26, .26, DARK, p, e, c, rx, 0, rz); }
const KINDS = [
  b => {   // a station: modules in a row, a truss across it with four wings, white radiators
    can(b, 1, 2.5, 0, 0, -1.7); b.tube(.7, 1, .4, GREY, 0, 0, -3.15, -flat); b.tube(.62, .62, .3, DARK, 0, 0, -3.45, flat); can(b, .92, 2.3, 0, 0, 1, PALE); b.tube(.92, .5, .5, GREY, 0, 0, 2.4, -flat); b.tube(.42, .42, .5, DARK, 0, 0, 2.8, flat); b.tube(.55, .55, 1.2, WHITE, 0, .95, 1); b.tube(.4, .55, .25, DARK, 0, 1.65, 1);
    b.tube(.5, .5, 1.5, GOLD, 1.35, 0, 1.2, 0, 0, flat); truss(b, -5, 5, 1.15, -.5, .2); for (const s of [-1, 1]) for (const z of [-2.05, 1.05]) wing(b, s * 3.75, 1.15, z, 2.3, 2.7, .12); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(.7, .05, 1.5, 0xc2c4c4, s * 1.5, .9, -1.9 - i * .02 + (i - 1) * .02, .25 * i); bowl(b, .6, -.5, 1.4, -2.2, .3, .3); },
  b => {   // a relay: a body in gold foil under a great dish
    for (let i = 0; i < 3; i++) b.box(1.8 - i * .05, .62, 1.8 - i * .05, [FOIL, GOLD, FOIL][i], 0, -.75 + i * .63, 0, 0, i * .02); for (const [x, z] of [[.9, .9], [-.9, .9], [.9, -.9], [-.9, -.9]]) b.box(.09, 2, .09, PALE, x, -.1, z); b.box(1, .3, 1, GREY, 0, .95, 0); for (let i = 0; i < 6; i++) b.box(.3, .3, .1, [DARK, PALE][i % 2], between(-.6, .6), between(-.7, .5), .93); b.tube(.25, .4, .6, GREY, 0, 1.3, 0); bowl(b, 1.95, 0, 1.6, 0, .28, -.14); b.tube(.35, .6, .6, DARK, 0, -1.4, 0); for (const s of [-1, 1]) { bar(b, [s * .9, -.1, 0], [s * 2.1, -.1, 0], .12, PALE); wing(b, s * 3.75, -.1, 0, 3.2, 1.9, .1); } },
  b => {   // a telescope: a long tube with its lid open
    b.tube(1.2, 1.2, 4, WHITE, 0, 0, .3, flat); for (const z of [-1.5, -.6, .3, 1.2, 2.1]) b.tube(1.24, 1.24, .07, GREY, 0, 0, z, flat); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(.06, .06, 3.9, PALE, Math.cos(a) * 1.21, Math.sin(a) * 1.21, .3); } b.tube(1.5, 1.5, 1.4, FOIL, 0, 0, -2.2, flat); b.tube(1.54, 1.54, .1, PALE, 0, 0, -1.6, flat); b.tube(1.54, 1.54, .1, PALE, 0, 0, -2.8, flat); b.tube(1.05, 1.05, .05, 0x0a0d10, 0, 0, 2.31, flat); b.tube(1.2, 1.2, .08, PALE, 0, 1.45, 2.75, .55); bar(b, [0, 1.15, 2.3], [0, 1.5, 2.1], .1, GREY);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .4; b.box(.5, .1, .6, i % 2 ? GREY : DARK, Math.cos(a) * 1.52, Math.sin(a) * 1.52, -2.2, 0, 0, a - flat); } for (const s of [-1, 1]) { bar(b, [s * 1.2, 0, 0], [s * 2, 0, 0], .12, PALE); wing(b, s * 3.2, 0, 0, 2.4, 3.6, -.1); bowl(b, .45, s * .2, s * 1.2 + (s < 0 ? -.1 : 0), .9, s < 0 ? Math.PI : 0); } },
];
function satellite(kind) { const b = builder(); KINDS[kind % 3](b); const m = b.mesh(); Object.assign(m.material, { roughness: .55, metalness: .3, envMapIntensity: .75 }); grainy(m.material, .5, .3); return m; }

// ---------- Gravity ----------
// The upper air streaming towards Earth. Every tile that pulls has the same blue and the same two arrows; the ones that burn are lit by hot gas
function streams(group, b, at) {
  const p = [], uv = [], hot = [], cx = [], ix = []; for (const [k, kind] of Object.entries(b.terrain)) { if (kind !== 'gravity' && kind !== 'heat') continue; const { x, z } = at(...k.split(',').map(Number)), n = p.length / 3; for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { p.push(x + a * T / 2, 0, z + e * T / 2); uv.push(a, e); hot.push(kind === 'heat' ? 1 : 0); cx.push(x + a * T / 2, z + e * T / 2); } ix.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', p, 3], ['uv', uv, 2], ['hot', hot, 1], ['at', cx, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(ix); const clock = { value: 0 };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { clock, speck: { value: specks() } }, vertexShader: 'attribute float hot;attribute vec2 at;varying vec2 q,w;varying float k;void main(){q=uv;w=at;k=hot;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: /* glsl */`
    uniform float clock;uniform sampler2D speck;varying vec2 q,w;varying float k;
    float arrow(vec2 p,float x){p.x-=x;float d=abs(p.x+abs(p.y)*.75-.1)*.8;return smoothstep(.075,.04,d)*step(abs(p.y),.26);}
    void main(){float s1=texture2D(speck,vec2(w.x*.0035-clock*.011,w.y*.052)).g,s2=texture2D(speck,vec2(w.x*.009-clock*.03,w.y*.13+.4)).r,s3=texture2D(speck,vec2(w.x*.02-clock*.05,w.y*.21+.7)).g;float line=smoothstep(.5,.78,s1*.5+s2*.5)+.6*smoothstep(.6,.8,s3*.6+s2*.4);
      float edge=smoothstep(.9,1.,max(abs(q.x),abs(q.y))),beat=.5+.5*sin(clock*1.6-q.x*1.5),ar=max(arrow(q,-.42)*(.5+.3*beat),arrow(q,.38)*(.65+.35*beat));
      vec3 cool=mix(vec3(.02,.085,.27),vec3(.14,.4,.85),line*.55),warm=mix(vec3(.5,.215,.035),vec3(1.5,.86,.25),clamp(line*.8+.12*sin(clock*2.6+w.y*.4),0.,1.));vec3 c=mix(cool,warm,k);float a=mix(.5+.22*line,.62+.25*line,k);
      c=mix(c,mix(vec3(.6,.95,1.3),vec3(1.5,1.2,.6),k),ar);a=mix(a,.85,ar);c+=mix(vec3(.08,.2,.42),vec3(.4,.24,.07),k)*edge*.5;gl_FragColor=vec4(c,a);}` })); m.position.y = -.02; m.renderOrder = -2; group.add(m); return clock;
}

// ---------- Putting it together ----------
export async function battleHorizon(renderer, b, at) {
  reseed(shuffle(b, 5)); const group = new THREE.Group(), towers = [], w = b.cols * T / 2; let n = 0;
  for (const [k, kind] of Object.entries(b.terrain)) if (kind === 'rock') { const p = at(...k.split(',').map(Number)), m = satellite(n++); m.position.copy(p).setY(2.3); m.rotation.set(between(.05, .2), between(-.5, .5), between(-.16, .16)); m.scale.setScalar(.9); group.add(m); towers.push({ x: p.x, z: p.z, h: 6, mats: [m.material], seen: 1, m }); }
  for (const [x, y, z, s, k] of [[-w - 30, -30, -40, 1.5, 0], [-w - 24, -24, 38, 1.2, 1], [-20, -42, -98, 1.7, 2]]) { const m = satellite(k); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.set(rnd() * .6, rnd() * 6, rnd() * .6); group.add(m); }
  const { group: home, tick } = globe(renderer, { at: [w + 510, -430, -60], size: 600, centre: [-.71, .67, .19], spread: .86, sun: [-.9, -.4, .2], from: [23, 3, 8], storms: [[-.36, -.16, .3, 5], [.32, .42, .22, -4.5]], light: .4 }); group.add(home);
  const clock = streams(group, b, at), drift = [t => { clock.value = t; tick(t); for (const { m, z } of towers) m.position.y = 2.3 + .15 * Math.sin(t * .6 + z); }]; drift[0](0); return { group, towers, drift };
}
export function horizonVista(renderer, scene) {
  const { group, tick } = globe(renderer, { at: [260, -1560, -1500], size: 1500, centre: [-.1, .64, .76], spread: 1, sun: [-.8, .55, .25], from: [1, 18, 14], storms: [[-.02, .22, .24, 5.5], [.5, -.2, .2, 4.5]], light: .42, dots: 4096 }); scene.add(group); group.userData.moving = [tick]; return group;
}
