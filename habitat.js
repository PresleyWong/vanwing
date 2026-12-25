// A space colony from outside, natural: sunlight from the left explains everything. It falls through the drum's long windows onto the land inside, which can really
// be looked into; mirrors turn to it, and behind each mirror lies a clean, dark shadow. For the battle map and for the attack scenes.
import * as THREE from 'three';
import { builder } from './orbit.js';
import { docksOpen } from './rules.js';
import { bar, truss, bowl } from './horizon.js';
import { T, C, TAU, NOISE, reseed, rnd, between, pick, grainy, specks, shuffle } from './nature.js';

const WHITE = 0xb7babb, PALE = 0x9fa5a8, GREY = 0x6b7379, DARK = 0x2a3037, TEAL = 0x3d6f78, SHUT = 0xff5a3a, OPEN = 0x54e0a0, flat = Math.PI / 2;
const lamp = (color, power) => new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(power) }), lit = (b, material) => { const m = b.mesh(); m.material.dispose(); m.material = material; return m; };
const solid = (b, o) => { const m = b.mesh(); Object.assign(m.material, { roughness: .68, metalness: .12, envMapIntensity: .6 }, o); return grainy(m.material, .33, .3), m; };

// ---------- The drum ----------
// One picture, used over and over: on the left a strip of hull (alpha: height, or a lamp), on the right the land behind it. Lengths are in radii: a strip is 1.047 wide and the picture 4 long
const SKIN = /* glsl */`
precision highp float;varying vec2 u;${NOISE}
vec3 hex(int h){vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.;return pow(c,vec3(2.2));}
float wrap(vec2 p,float s){float k=smoothstep(3.6,4.,p.y);return mix(fbm(p*s),fbm((p-vec2(0.,4.))*s),k);}   // the ends meet
vec4 hull(vec2 p){vec2 a=p/vec2(.1309,.2),i=floor(a),f=fract(a);float r=hash(i+3.),split=step(.45,r);vec2 b=p/mix(vec2(.1309,.2),vec2(.0654,.1),split),j=floor(b),g=fract(b);float q=hash(j+17.);vec2 e=min(g,1.-g)*mix(vec2(.1309,.2),vec2(.0654,.1),split);float seam=smoothstep(.0008,.0032,min(e.x,e.y));
  vec3 c=mix(hex(0x8d9498),hex(0xa9aeb0),q);c=mix(c,hex(0x7d858a),step(.8,q));c=mix(c,hex(0xb9b6a8),step(.93,q)*.7);float h=.22+.1*step(.5,hash(j+5.));
  vec2 m=p/vec2(.0327,.05),n=floor(m),o=fract(m);float t=hash(n+41.),box_=step(.8,t)*step(.18,o.x)*step(o.x,.82)*step(.15,o.y)*step(o.y,.8);c=mix(c,mix(hex(0x656d73),hex(0xa3a7a6),step(.92,t)),box_);h+=.14*box_;
  for(int k=0;k<3;k++){float x=k==0?.17:k==1?.36:.9,d=abs(p.x-x);float pipe=smoothstep(.0085,.007,d);c=mix(c,hex(0x8b9194)*(.75+.5*smoothstep(.0085,-.004,p.x-x)),pipe);h=mix(h,.42,pipe);c*=1.-.5*pipe*step(.92,fract(p.y*10.));}
  float band=step(.485,p.x)*step(p.x,.562);c=mix(c,hex(0x3b6871)*(.85+.3*q),band*.9);c=mix(c,hex(0xc4c8c8),(step(.472,p.x)*step(p.x,.48)+step(.567,p.x)*step(p.x,.575))*.8);
  float dirt=wrap(p,5.),fine=wrap(p*vec2(1.,.4),40.);c*=.7+.42*dirt+.26*(fine-.3);c*=1.-.35*smoothstep(.62,.75,wrap(p*vec2(.35,1.),13.));c*=mix(.42,1.,seam);h*=seam;
  float row=step(.055,p.x)*step(p.x,.075)+step(.66,p.x)*step(p.x,.68)+step(.72,p.x)*step(p.x,.735)+step(.985,p.x)*step(p.x,1.);vec2 w=vec2(p.x/.01,p.y/.0125);float on=row*step(.4,hash(floor(w)+9.))*step(.35,hash(vec2(floor(p.y/.1),floor(p.x/.05))))*step(.3,fract(w.y))*step(.25,fract(w.x));c=mix(c,vec3(.02),row*(1.-on)*.4);
  return vec4(c,on>.5?1.:clamp(h,0.,.5));}
vec3 land(vec2 p){float a=wrap(p,3.),b=wrap(p,11.),c_=wrap(p,60.);vec3 c=mix(hex(0x6f7f49),hex(0x8c9156),smoothstep(.38,.62,a*.5+b*.5));c=mix(c,hex(0x5a7040),smoothstep(.5,.66,b));
  vec2 q=p*vec2(11.,8.)+vec2(.5*sin(p.y*5.),.4*sin(p.x*7.)),i=floor(q),f=fract(q);float k=hash(vec2(i.x,mod(i.y,32.))+2.),field=step(.5,k)*smoothstep(.42,.5,a);vec2 e=min(f,1.-f);vec3 fc=k<.62?hex(0xb3a765):k<.74?hex(0x86984f):k<.87?hex(0x9a8a5e):hex(0x6f8d49);fc*=.86+.2*step(.5,fract((k<.75?q.x:q.y)*9.));c=mix(c,mix(hex(0x47603a),fc,smoothstep(.03,.06,min(e.x,e.y))),field);
  float wood=smoothstep(.53,.58,wrap(p+3.,6.)+.12*(c_-.5));float crowns=cracks(p*95.);c=mix(c,mix(hex(0x33502c),hex(0x5f7d42),smoothstep(.05,.5,crowns)),wood);
  float line=.52+.16*sin(p.y*1.5708)+.06*sin(p.y*4.712+1.),d=abs(p.x-line);c=mix(c,hex(0x52693a),smoothstep(.075,.05,d));c=mix(c,hex(0x9b9067),smoothstep(.04,.034,d));c=mix(c,mix(hex(0x4d7f86),hex(0x24525f),smoothstep(.03,.012,d)),smoothstep(.032,.028,d));
  float road=min(abs(p.x-.2-.05*sin(p.y*3.1416)),abs(p.x-.84-.04*sin(p.y*4.712)));road=min(road,abs(fract(p.y*1.5+.05*sin(p.x*6.))-.5)/1.5);c=mix(c,hex(0xa8a08a),smoothstep(.0055,.0035,road));
  float town=smoothstep(.5,.6,wrap(p+9.,4.5))*smoothstep(.05,.07,d)*(1.-wood);vec2 s=p*70.,j=floor(s),g=fract(s);float z=hash(j+7.);vec2 hs=vec2(.28,.36)*(.7+.5*hash(j+21.));vec2 o=abs(g-.5);float house=step(o.x,hs.x)*step(o.y,hs.y)*step(z,town*.85)*smoothstep(.006,.008,road);vec2 os=abs(g-.5-vec2(.12,-.1));c*=1.-.45*step(os.x,hs.x)*step(os.y,hs.y)*step(z,town*.85);c=mix(c,(z<.3?hex(0xb9b4a6):z<.55?hex(0x8d9092):hex(0xa39a86))*(.82+.36*step(g.x,.5)),house);
  return c*(.75+.5*c_);}
void main(){vec2 p=vec2(fract(u.x*2.)*1.0472,u.y*4.);if(u.x<.5){vec4 h=hull(p);gl_FragColor=vec4(sqrt(h.rgb),h.a);}else gl_FragColor=vec4(sqrt(clamp(land(p),0.,1.)),0.);}`;
const DRUM_V = 'varying vec3 at,eye;varying mat3 back;void main(){at=position;mat4 m=inverse(modelMatrix);eye=(m*vec4(cameraPosition,1.)).xyz;back=mat3(m);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const DRUM_F = /* glsl */`
uniform sampler2D skin;uniform float R,dim;uniform vec3 sun;varying vec3 at,eye;varying mat3 back;
const float A=2.0943951;
vec2 wall(vec3 p){return vec2(mod(atan(p.z,p.y)+6.2831853,A)/A,p.x/R);}   // across: 0 to .5 hull, .5 to 1 window
vec4 get(float x,float y,float side){return texture2D(skin,vec2(clamp(x,.002,.998)*.5+side,y*.25));}
float frame(vec2 w,vec2 f){float x=(w.x-.5)*A*3.,y=w.y*4.;vec2 a=abs(fract(vec2(x*1.2732+.5,y+.5))-.5)/vec2(3.8197,4.),b=abs(fract(vec2(x*5.093+.5,y*4.+.5))-.5)/vec2(15.28,16.);return max(max(smoothstep(.016+f.x,.016-f.x,a.x),smoothstep(.013+f.y,.013-f.y,a.y)),.75*max(smoothstep(.0035+f.x,.0035-f.x,b.x),smoothstep(.0035+f.y,.0035-f.y,b.y)));}
void main(){vec3 N=normalize(vec3(0.,at.yz)),L=normalize(back*sun),V=normalize(eye-at);vec2 w=wall(at);float seam=fwidth(at.x)/R;vec2 f=vec2(max(seam,length(fwidth(at.yz))/R))*.6+.0006;vec3 col;
  if(w.x<.5){vec4 h=get(w.x*2.,w.y,0.);float k=.0022,e=min(h.a,.5),dx=min(get(w.x*2.+k*2.,w.y,0.).a,.5)-e,dy=min(get(w.x*2.,w.y+k,0.).a,.5)-e;vec3 T1=normalize(cross(vec3(1.,0.,0.),N));vec3 n=normalize(N-T1*dx*.9-vec3(1.,0.,0.)*dy*.9);
    float d=max(dot(n,L),0.)*smoothstep(-.02,.15,dot(N,L));vec3 H=normalize(L+V);col=h.rgb*h.rgb*(vec3(.13,.15,.18)*(1.+.5*N.y)+vec3(1.12,1.06,.97)*d)+.12*pow(max(dot(n,H),0.),40.)*d;col=mix(col,vec3(1.5,1.12,.66),smoothstep(.75,1.,h.a));float rim=smoothstep(.012,.004,min(w.x,.5-w.x));col=mix(col,vec3(.42,.44,.45)*(.18+d),rim);
  }else{   // look through the glass, across the drum, to the land on the other side
    vec3 dir=-V;float t=-2.*dot(at.yz,dir.yz)/max(dot(dir.yz,dir.yz),1e-4);vec3 q=at+dir*t;vec2 z=wall(q);vec3 inn;if(z.x<.5)inn=get(z.x*2.,z.y,.5).rgb;else inn=vec3(.09,.12,.16)+.5*frame(z,f*2.);inn*=inn;if(z.x>=.5)inn=sqrt(inn)*.35;
    float mid=length(cross(vec3(1.,0.,0.),dir));vec3 nn=cross(dir,vec3(1.,0.,0.));float gap=abs(dot(at,normalize(nn)))/R;   // how near the sight line comes to the bright line down the middle
    inn=inn*vec3(1.1,1.02,.88)*1.35;inn=mix(inn,vec3(.36,.46,.5),1.-exp(-t/(R*9.)));inn+=vec3(1.,.86,.6)*(exp(-gap*gap*900.)*.7+exp(-gap*9.)*.16)*mid;
    vec3 refl=reflect(-V,N);float fr=.05+.6*pow(1.-max(dot(N,V),0.),4.);col=inn*.8*(1.-fr)+vec3(.2,.27,.36)*fr+vec3(1.,.95,.85)*pow(max(dot(refl,L),0.),90.)*.5;float m=frame(w,f);col=mix(col,vec3(.46,.48,.49)*(.2+.85*max(dot(N,L),0.)),m);}
  gl_FragColor=vec4(col*dim,1.);}`;
function drum(renderer, radius, length, dim) {
  const g = new THREE.Group(), small = Math.min(innerWidth, innerHeight) < 700, w = small ? 1024 : 2048, t = new THREE.WebGLRenderTarget(w, w * 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, wrapT: THREE.RepeatWrapping }), m = new THREE.ShaderMaterial({ depthTest: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: SKIN }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), old = renderer.getRenderTarget(); q.frustumCulled = false; renderer.setRenderTarget(t); renderer.render(new THREE.Scene().add(q), new THREE.Camera()); renderer.setRenderTarget(old); m.dispose(); q.geometry.dispose();
  const skin = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 192, 1, true).rotateZ(flat), new THREE.ShaderMaterial({ vertexShader: DRUM_V, fragmentShader: DRUM_F, uniforms: { skin: { value: t.texture }, R: { value: radius }, dim: { value: dim }, sun: { value: new THREE.Vector3(-30, 50, 25).normalize() } } })); skin.dispose = () => t.dispose(); g.add(skin);
  // hoops that hold it together, and the ends
  const b = builder(), l = builder(), n = Math.max(2, Math.round(length / radius / 1.5)), r = radius; const hoop = (x, k, wide, color) => b.add(new THREE.CylinderGeometry(r * k, r * k, wide, 128, 1, true).rotateZ(flat), color, x, 0, 0), side = (x, a, e) => b.add(new THREE.RingGeometry(r * a, r * e, 128).rotateY(flat), GREY, x, 0, 0);
  for (let i = 0; i <= n; i++) { const x = (i / n - .5) * length; hoop(x, 1.028, r * .05, PALE); hoop(x, 1.04, r * .016, i % 2 ? TEAL : WHITE); for (const s of [-1, 1]) side(x + s * r * .025, .99, 1.028); for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; b.box(r * .085, r * .022, r * .05, k % 3 ? GREY : WHITE, x, Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03, a); if (k % 4 === 0) l.box(r * .02, r * .012, r * .02, 0xffffff, x, Math.cos(a) * r * 1.046, Math.sin(a) * r * 1.046, a); } }
  for (const s of [-1, 1]) { const x = s * length / 2, cone = (a, e, d, at, color) => b.add(new THREE.CylinderGeometry(r * (s > 0 ? e : a), r * (s > 0 ? a : e), r * d, 96, 1, true).rotateZ(-flat), color, x + s * r * at, 0, 0); cone(1.02, .8, .22, .11, WHITE); cone(.8, .5, .12, .28, PALE); cone(.5, .5, .1, .39, GREY); b.tube(r * .5, r * .5, r * .02, PALE, x + s * r * .44, 0, 0, 0, 0, flat); b.tube(r * .2, r * .26, r * .4, WHITE, x + s * r * .62, 0, 0, 0, 0, flat); b.tube(r * .28, r * .28, r * .05, TEAL, x + s * r * .74, 0, 0, 0, 0, flat); for (let k = 0; k < 48; k++) { const a = k / 48 * TAU; b.box(r * .24, r * .02, r * .025, k % 4 ? PALE : GREY, x + s * r * .11, Math.cos(a) * r * .915, Math.sin(a) * r * .915, 0, 0, 0); l.box(r * .012, r * .02, r * .03, 0xffffff, x + s * r * .39, Math.cos(a) * r * .505, Math.sin(a) * r * .505, a); } }
  g.add(solid(b), lit(l, lamp(0xffd9a0, 1.2))); g.userData.turn = t => { g.rotation.x = t * .035; }; return g;
}

// ---------- Mirrors ----------
// Silvered film in small panes, each turned a hair differently, on a truss and a mast. The panes' colours are what they reflect: the sun as a bright band, dark space beside it. It leans away from the sun, which is on the left
function mirror(b, x, z, w, l, y, foot) {
  const lean = -.95, c = Math.cos(lean), s = Math.sin(lean), at = (u, v, q) => [x + u * c - v * s, y + u * s + v * c, z + q], e = w / 9, nx = 6, nz = 7;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const [px, py, pz] = at(((i + .5) / nx - .5) * w, .12 * e, ((j + .5) / nz - .5) * l); b.box(w / nx - .05 * e, .05 * e, l / nz - .05 * e, new THREE.Color().setRGB(x + between(-.035, .035) * w, z, PANE + w), px, py, pz, between(-.014, .014), 0, lean + between(-.018, .018)); }
  for (const q of [-1, 1]) { bar(b, at(q * w / 2, 0, -l / 2), at(q * w / 2, 0, l / 2), .26 * e, WHITE); bar(b, at(-w / 2, 0, q * l / 2), at(w / 2, 0, q * l / 2), .26 * e, WHITE); }
  for (let i = 1; i < nx; i++) { const u = (i / nx - .5) * w; bar(b, at(u, -.12 * e, -l / 2), at(u, -.12 * e, l / 2), .08 * e, GREY); } for (let j = 1; j < nz; j++) { const v = (j / nz - .5) * l; bar(b, at(-w / 2, -.12 * e, v), at(w / 2, -.12 * e, v), .08 * e, GREY); }
  const hub = at(0, -1.7 * e, 0); for (const [u, v] of [[-.4, -.42], [.4, -.42], [-.4, .42], [.4, .42], [0, -.42], [0, .42]]) bar(b, hub, at(u * w, -.1 * e, v * l), .13 * e, PALE); b.add(new THREE.SphereGeometry(.55 * e, 16, 10), GREY, ...hub); b.tube(.26 * e, .4 * e, foot, PALE, hub[0], hub[1] - foot / 2, z); b.box(1.8 * e, .8 * e, 1.8 * e, DARK, hub[0], hub[1] - foot, z); b.box(1.9 * e, .16 * e, 1.9 * e, TEAL, hub[0], hub[1] - foot + .2 * e, z);
}
const PANE = 1e4, silver = b => {   // panes come marked with the middle and width of their mirror; here each corner gets the colour of what it reflects
  const m = b.mesh(), p = m.geometry.attributes.position, k = m.geometry.attributes.color, a = C(0x223148), d = C(0x8f938e), e = C(0xffeec4), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { if (k.getZ(i) < PANE / 2) continue; const w = k.getZ(i) - PANE, shine = .5 + (p.getX(i) - k.getX(i)) / w * .85 + (p.getZ(i) - k.getY(i)) / w * .4; c.copy(a).lerp(d, Math.min(1, Math.max(0, shine * 1.2))).lerp(e, Math.exp(-(((shine - .6) / .2) ** 2)) * .92); k.setXYZ(i, c.r, c.g, c.b); }
  Object.assign(m.material, { roughness: .3, metalness: .35, envMapIntensity: .9 }); return m; };

// ---------- The pier ----------
function block(b, l, x, z, kind) {   // ten units wide; what stands on it changes from one to the next
  b.box(10, 2.4, 9.2, PALE, x, -.1, z); b.box(10, .5, 9.5, WHITE, x, 1.2, z); b.box(10, .34, 9.56, TEAL, x, .62, z); b.box(10, .7, 8.6, DARK, x, -1.6, z); for (let i = 0; i < 8; i++) b.box(.16, 1.5, .2, WHITE, x - 4.6 + i * 1.31, -.35, z + 4.66); for (const [y, r] of [[-1.35, .2], [-.95, .11]]) b.tube(r, r, 10, GREY, x, y, z + 4.7, 0, 0, flat);
  for (let i = 0; i < 14; i++) if (rnd() < .75) l.box(.36, .17, .06, 0xffffff, x - 4.55 + i * .7, .12, z + 4.62); for (let i = 0; i < 7; i++) if (rnd() < .6) l.box(.7, .1, .06, 0xffffff, x - 4.2 + i * 1.4, 1.2, z + 4.77);
  for (let i = 0; i < 24; i++) b.box(between(.25, 1.1), between(.1, .45), between(.25, 1), pick([GREY, PALE, DARK, WHITE]), x + between(-4.4, 4.4), 1.55, z + between(-4, 4.2)); for (let i = 0; i < 3; i++) b.tube(.1, .1, between(4, 9), GREY, x + between(-.5, .5), 1.62, z + between(-3.8, 3.8), 0, 0, flat); for (const q of [4.6, 3.9]) { b.box(10, .05, .05, WHITE, x, 1.95, z + 4.6); b.box(.05, .5, .05, WHITE, x - q, 1.7, z + 4.6); }
  if (kind === 0) for (let i = 0; i < 3; i++) { const v = z - 2.7 + i * 2.2; b.tube(.92, .92, 6.4, i === 1 ? PALE : WHITE, x, 2.6, v, 0, 0, flat); for (const s of [-1, 1]) b.add(new THREE.SphereGeometry(.92, 20, 10), i === 1 ? PALE : WHITE, x + s * 3.2, 2.6, v); for (const s of [-2, 0, 2]) b.tube(.97, .97, .18, s ? GREY : TEAL, x + s, 2.6, v, 0, 0, flat); }
  if (kind === 1) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 2; k++) { if (rnd() < .25 + k * .3) continue; const col = pick([0x54707a, 0x8c8a7c, 0x6c7a62, 0x9aa0a2, 0x4d5b6b]), X = x - 3.6 + i * 1.8, Z = z - 2.6 + j * 2.5; b.box(1.5, 1, 2.2, col, X, 2.05 + k * 1.05, Z); for (let n = 0; n < 5; n++) b.box(1.54, .9, .05, C(col).multiplyScalar(.7), X, 2.05 + k * 1.05, Z - .9 + n * .45); }
  if (kind === 2) { b.box(5.6, 1.5, 4.4, WHITE, x - .8, 2.2, z - 1); b.box(3.6, 1.1, 2.8, PALE, x - .8, 3.5, z - 1); b.box(3.7, .4, 2.9, DARK, x - .8, 3.55, z - 1); for (let i = 0; i < 6; i++) { l.box(.4, .22, .05, 0xffffff, x - 2.3 + i * .6, 3.55, z + .47); l.box(.5, .2, .05, 0xffffff, x - 3 + i * .85, 2.3, z + 1.22); } bowl(b, 1.05, x + 3.4, 2.7, z - 1.6, .5, -.3); b.tube(.25, .4, 1.2, GREY, x + 3.4, 2, z - 1.6); b.tube(.05, .1, 3, PALE, x - 1.8, 5.2, z - 1.4); l.box(.16, .16, .16, 0xffffff, x - 1.8, 6.7, z - 1.4); }
  if (kind === 3) for (let i = 0; i < 9; i++) { b.box(.1, 2.3, 6.6, 0xc6c9c9, x - 3.8 + i * .95, 2.8, z - .3); b.tube(.07, .07, 6.8, GREY, x - 3.8 + i * .95, 3.95, z - .3, flat); }
  if (kind === 4) { for (const q of [-3.4, 3.4]) { for (const v of [-3.2, 3]) b.box(.4, 3.4, .4, WHITE, x + q, 3.1, z + v); b.box(.44, .4, 6.8, WHITE, x + q, 4.8, z); } truss(b, x - 4.2, x + 4.2, 5, z + .6, .28); b.box(1.1, .7, 1.2, 0xb08a45, x + 1.1, 4.4, z + .6); b.tube(.04, .04, 1.6, DARK, x + 1.1, 3.4, z + .6); b.box(1.5, .9, 2, 0x54707a, x + 1.1, 2.2, z + .6); b.box(1.5, .9, 2, 0x8c8a7c, x - 1.6, 1.9, z - 1.4); }
}
// An open berth: a floor with guide marks, clamps on both sides and a gate at the back. sign: everything that turns from red to green
function dock(b, sign, l, x, z) {
  b.box(9.9, .5, 9.7, DARK, x, -.95, z); for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) b.box(1.28, .1, 1.24, C(0x3b434b).multiplyScalar(between(.8, 1.15)), x - 4.1 + i * 1.37, -.68, z - 4.1 + j * 1.34);
  for (const q of [-1, 1]) { b.box(.8, 1.9, 9.4, PALE, x + q * 4.6, .1, z); b.box(.86, .3, 9.5, TEAL, x + q * 4.6, .72, z); for (const v of [-2.7, 0, 2.7]) { b.box(1, .55, 1, WHITE, x + q * 4, .9, z + v); bar(b, [x + q * 3.9, .95, z + v], [x + q * 3.1, .35, z + v], .3, GREY); b.box(.35, .3, 1.1, 0xb08a45, x + q * 3, .25, z + v); } for (let i = 0; i < 7; i++) sign.box(.22, .2, .6, 0xffffff, x + q * 4.75, 1.14, z - 3.9 + i * 1.3); }
  b.box(9.9, 5.2, 1, WHITE, x, 1.4, z - 4.7); b.box(9.9, .5, 1.6, TEAL, x, 4.1, z - 4.5); for (let i = 0; i < 6; i++) { b.box(1.08, 3.2, .2, i % 2 ? 0x434c54 : 0x39414a, x - 2.75 + i * 1.1, 1.4, z - 4.15); b.box(.08, 3.2, .26, GREY, x - 3.3 + i * 1.1, 1.4, z - 4.12); } for (const q of [-1, 1]) { sign.box(.3, 3.4, .2, 0xffffff, x + q * 3.6, 1.5, z - 4.05); b.tube(.16, .16, 4.4, GREY, x + q * 4.3, 1.7, z - 4.05); } sign.box(7.4, .3, .2, 0xffffff, x, 3.35, z - 4.05); for (let i = 0; i < 8; i++) l.box(.4, .16, .06, 0xffffff, x - 3.5 + i, 4.1, z - 3.68);
  sign.add(new THREE.RingGeometry(3, 3.42, 48).rotateX(-flat), 0xffffff, x, -.58, z + .3); for (let i = 0; i < 4; i++) sign.add(new THREE.RingGeometry(2.1, 2.3, 8, 1, i * flat + .5, .57).rotateX(-flat), 0xffffff, x, -.58, z + .3); for (let i = 0; i < 3; i++) for (const q of [-1, 1]) sign.box(2.2, .08, .42, 0xffffff, x + q * .75, -.3, z + 7.4 + i * 1.7, 0, q * .7);
}

// ---------- The battle map ----------
// Sunlight and shadow on the board: dusty light that streams from the left, and cold, clean darkness behind the mirrors
function daylight(b) {
  const data = new Uint8Array(b.cols * b.rows * 4); for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) data[(r * b.cols + c) * 4] = b.terrain[`${c},${r}`] === 'shade' ? 255 : 0;
  const t = new THREE.DataTexture(data, b.cols, b.rows); t.needsUpdate = true; const clock = { value: 0 }, m = new THREE.Mesh(new THREE.PlaneGeometry(b.cols * T, b.rows * T).rotateX(-flat), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { mask: { value: t }, size: { value: new THREE.Vector2(b.cols, b.rows) }, speck: { value: specks() }, clock }, vertexShader: 'varying vec2 u;void main(){u=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: /* glsl */`
    uniform sampler2D mask,speck;uniform vec2 size;uniform float clock;varying vec2 u;float dark(vec2 q){return q.x<0.||q.y<0.||q.x>=size.x||q.y>=size.y?0.:step(.5,texture2D(mask,(floor(q)+.5)/size).r);}
    float rim(vec2 p,float d){vec2 f=fract(p),i=floor(p);float m=1.;if(dark(i+vec2(-.5,.5))!=d)m=min(m,f.x);if(dark(i+vec2(1.5,.5))!=d)m=min(m,1.-f.x);if(dark(i+vec2(.5,-.5))!=d)m=min(m,f.y);if(dark(i+vec2(.5,1.5))!=d)m=min(m,1.-f.y);return m;}   // how far to where light and shadow meet
    void main(){vec2 p=u*size;float d=dark(p),m=rim(p,d),edge=smoothstep(.022,.008,m)*d,near=pow(1.-min(m,1.),7.);
      vec2 w=p*10.;float a=texture2D(speck,vec2(w.x*.0022-clock*.0016,w.y*.021)).g,b=texture2D(speck,vec2(w.x*.006-clock*.004,w.y*.05+.3)).r,c=texture2D(speck,w*.011+vec2(-clock*.0015,.2)).r,ray=.55+.75*smoothstep(.35,.7,a*.6+b*.4);
      vec3 sun=vec3(.125,.118,.108)*ray*(.8+.5*c)+vec3(.02,.028,.045);vec3 cold=mix(vec3(.003,.008,.022),vec3(.012,.035,.09),near);vec3 col=mix(sun,cold,d);float al=mix(.62,.9,d);col=mix(col,vec3(.2,.42,.85),edge*.75);al=mix(al,.85,edge);gl_FragColor=vec4(col,al);}` })); m.dispose = () => t.dispose(); m.position.y = -.06; m.renderOrder = -5; return { m, clock };
}
export function battleHabitat(renderer, b, at) {
  reseed(shuffle(b, 41)); const group = new THREE.Group(), towers = [], drift = [], w = b.cols * T / 2, h = b.rows * T / 2, add = m => (group.add(m), m), signs = [], light = daylight(b); add(light.m); let n = 0; const order = [2, 1, 4, 0, 3, 1, 2, 0, 4, 1, 3, 0, 2];
  for (const [k, kind] of Object.entries(b.terrain)) {
    const [c, r] = k.split(',').map(Number), p = at(c, r);
    if (kind === 'rock' && r) { const s = builder(); mirror(s, p.x, p.z, 8.4, 9.5, 3.7, 3.4); const m = add(silver(s)); towers.push({ x: p.x, z: p.z, h: 7.5, mats: [m.material], seen: 1 }); }
    if (kind === 'rock' && !r) { const s = builder(), l = builder(); block(s, l, p.x, p.z, order[n++ % order.length]); const m = add(solid(s)), q = add(lit(l, lamp(0xffd08a, 1.35))); towers.push({ x: p.x, z: p.z, h: 4, mats: [m.material, q.material], seen: 1 }); }
    if (kind === 'dock') { const s = builder(), sign = builder(), l = builder(); dock(s, sign, l, p.x, p.z); add(solid(s)); add(lit(l, lamp(0xffd08a, 1.2))); signs.push(add(lit(sign, lamp(SHUT, 1.5)))); }
  }
  drift.push(t => { light.clock.value = t; const open = docksOpen(b), k = open ? 1.5 + .5 * Math.sin(t * 4) : 1.3; for (const m of signs) m.material.color.set(open ? OPEN : SHUT).multiplyScalar(k); });
  // behind the pier: the drum, collars that do not turn, and the arms that hold the pier to them
  const Z = -h - 37, body = drum(renderer, 27, 420, .8); body.position.set(0, -17, Z); group.add(body); drift.push(body.userData.turn); const s = builder(), l = builder(); for (const x of [-46, -22, 22, 46]) { s.box(1.6, 1.2, 26, PALE, x, -1.4, -h - 10); s.box(1.9, .3, 26, TEAL, x, -1, -h - 10); for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { bar(s, [x + q * 1.6, -1.8, -h - 21 + i * 4], [x + q * 1.6, .4, -h - 19 + i * 4], .18, GREY); bar(s, [x + q * 1.6, .4, -h - 19 + i * 4], [x + q * 1.6, -1.8, -h - 17 + i * 4], .18, GREY); } for (const q of [-1, 1]) bar(s, [x + q * 1.6, .4, -h - 22], [x + q * 1.6, .4, -h + 2], .24, WHITE); }
  for (const x of [-52, 52]) { for (const [r, d, col] of [[28.9, 3.4, WHITE], [29.3, 1, TEAL]]) s.add(new THREE.CylinderGeometry(r, r, d, 128, 1, true).rotateZ(flat), col, x, -17, Z); for (const q of [-1, 1]) s.add(new THREE.RingGeometry(27.6, 28.9, 128).rotateY(flat), GREY, x + q * 1.7, -17, Z); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; s.box(2.2, .5, 1.1, pick([GREY, PALE, DARK]), x, -17 + Math.cos(a) * 29.2, Z + Math.sin(a) * 29.2, a); if (i % 5 === 0) l.box(.5, .2, .5, 0xffffff, x, -17 + Math.cos(a) * 29.7, Z + Math.sin(a) * 29.7, a); } }
  s.box(b.cols * T + 40, 1.2, 2.4, GREY, 0, -1.6, -h - 1.5); for (const q of [-1, 1]) { block(s, l, q * (w + 5), -h + 5, q > 0 ? 1 : 0); block(s, l, q * (w + 15), -h + 5, q > 0 ? 3 : 4); s.tube(2.6, 2.6, 9, WHITE, q * (w + 24), 0, -h + 5, 0, 0, flat); for (const d of [20.5, 24, 27.5]) s.tube(2.72, 2.72, .5, d === 24 ? TEAL : GREY, q * (w + d), 0, -h + 5, 0, 0, flat); s.tube(1.8, 2.6, 1.6, GREY, q * (w + 29.2), 0, -h + 5, 0, 0, -q * -flat); }
  add(solid(s)); add(lit(l, lamp(0xffd08a, 1.35))); const far = builder(); for (const [x, y, z, k] of [[-w - 30, -14, -8, 24], [-w - 42, -20, 32, 28], [w + 28, -16, 8, 24], [w + 44, -24, 46, 28]]) mirror(far, x, z, k, k * 1.3, y, k * .7); add(silver(far));
  drift[0](0); return { group, towers, drift };
}

// ---------- Behind an attack scene ----------
export function habitatVista(renderer, scene) {
  reseed(17); const group = new THREE.Group(), body = drum(renderer, 250, 1900, .85), wrap = new THREE.Group(), pier = new THREE.Group(), s = builder(), l = builder(), sign = builder(), S = 9.2; group.name = 'colony'; wrap.add(body); wrap.position.set(-170, -40, -1150); wrap.rotation.set(.06, -.42, .1); group.add(wrap);
  for (let c = -7; c <= 7; c++) { const z = 0; if (c === -3 || c === 3) dock(s, sign, l, c * 10, z); else block(s, l, c * 10, z, [2, 1, 4, 0, 3][(c + 20) % 5]); } for (const x of [-52, 0, 52]) { for (const q of [-1, 1]) { bar(s, [x + q * 1.7, .3, -4], [x + q * 1.7, .3, -30], .3, WHITE); for (let i = 0; i < 6; i++) { bar(s, [x + q * 1.7, -1.6, -4 - i * 4], [x + q * 1.7, .3, -6 - i * 4], .2, GREY); bar(s, [x + q * 1.7, .3, -6 - i * 4], [x + q * 1.7, -1.6, -8 - i * 4], .2, GREY); } } s.box(2.2, 1.2, 26, PALE, x, -1.4, -17); }
  pier.add(solid(s), lit(l, lamp(0xffd08a, 1.3)), lit(sign, lamp(OPEN, 1.2))); pier.scale.setScalar(S); pier.position.set(0, -60, 470); wrap.add(pier);
  const rings = builder(), glow = builder(); for (const x of [-480, 480]) { for (const [r, d, col] of [[268, 32, WHITE], [272, 9, TEAL]]) rings.add(new THREE.CylinderGeometry(r, r, d, 160, 1, true).rotateZ(flat), col, x, 0, 0); for (const q of [-1, 1]) rings.add(new THREE.RingGeometry(256, 268, 160).rotateY(flat), GREY, x + q * 16, 0, 0); for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; rings.box(20, 5, 10, pick([GREY, PALE, DARK]), x, Math.cos(a) * 271, Math.sin(a) * 271, a); if (i % 4 === 0) glow.box(4, 2, 4, 0xffffff, x, Math.cos(a) * 276, Math.sin(a) * 276, a); } } const hoops = rings.mesh(); Object.assign(hoops.material, { roughness: .7, metalness: .12, envMapIntensity: .6 }); wrap.add(hoops, lit(glow, lamp(0xffd9a0, 1.2)));
  const far = builder(); for (const [x, y, z, k] of [[620, 120, -700, 170], [980, -60, -1050, 210], [-760, 210, -900, 150]]) mirror(far, x, z, k, k * 1.3, y, k * .7); group.add(silver(far)); group.userData.drift = body.userData.turn; scene.add(group); return group;
}
