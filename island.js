// Ash island: one volcanic island where the volcanoes explain everything else. Ash falls downwind of them, old lava runs to the sea as black rock,
// plants grow only where neither reaches, and the sea breaks on the shore. For the battle map and for the attack scenes.
// The ground's colours are worked out once by a shader and kept as a picture, so the detail costs nothing while playing.
import * as THREE from 'three';
import { V } from './effects.js';
import { DECK, pads } from './city.js';
import { ripples } from './port.js';
import { grid } from './wilds.js';
import { T, WIND, TAU, C, NOISE, HEAT, reseed, rnd, between, pick, clamp, ss, mix, cell, noise, fbm, wave, specks, patch, grainy, ground, plant, smoke, shuffle } from './nature.js';

const SEA = -.12;

// ---------- The lie of the land ----------
const ISLES = [[0, 0, 58, 49], [-114, -64, 27, 17], [108, -80, 34, 21], [100, 54, 21, 16], [-18, -130, 44, 19], [-106, 40, 16, 12]];
// marks: { peaks: [x, z, radius], vents: [x, z], pads: [x, z] }. Everything about a point on the ground
function survey({ peaks, vents, pads: spots }) {
  // Old lava: from each peak to the sea, never straight
  const flows = peaks.map(([x, z, R], i) => { const pts = []; let a = Math.hypot(x, z) < 1 ? 1 : Math.atan2(z, x) + (cell(i, 3) - .5) * 1.5, px = x, pz = z; for (let k = 0; k < 26; k++) { pts.push([px, pz, (R * .3 + 1.1 * noise(k * .5, i * 9)) * (1 + k * .035)]); a += (noise(k * .45, i * 7 + 2) - .5) * 1.1; px += Math.cos(a) * 1.9; pz += Math.sin(a) * 1.9; } return pts; });
  const isles = (x, z) => { let d = -60; for (const [a, b, p, r] of ISLES) d = Math.max(d, (1 - Math.hypot((x - a) / p, (z - b) / r)) * Math.min(p, r)); return d; };
  const near = (x, z) => {   // how far inland; less than 0 in the water
    let d = isles(x, z); if (d < -42) return -40; const q = x + 22 * (fbm(x * .022 + 11, z * .022, 2) - .5), w = z + 22 * (fbm(x * .022 + 40, z * .022 + 9, 2) - .5); d = isles(q, w); 
    d += 13 * (fbm(x * .055 + 3, z * .055, 3) - .5); for (const [a, b, R] of peaks) { const e = R + 4 - Math.hypot(x - a, z - b), h = clamp(.5 + (e - d) / 8); d = mix(d, e, h) + 2 * h * (1 - h); } for (const [a, b] of vents) { const e = 7.5 - Math.hypot(x - a, z - b), h = clamp(.5 + (e - d) / 6); d = mix(d, e, h) + 1.5 * h * (1 - h); }
    return d + 2.6 * (fbm(x * .23 + 8, z * .23, 3) - .5);
  };
  return (x, z) => {
    const s = { near: near(x, z), ash: 0, flow: 0, vent: 0, veg: 0, y: -.56, foot: 0, pad: 0 }; if (s.near < -9) return s; const rag = fbm(x * .28 + 20, z * .28) - .5;
    let foot = 0; for (const [a, b, R] of peaks) { const dx = x - a, dz = z - b, down = clamp(dx * WIND[0] + dz * WIND[1], 0, 99), d = Math.hypot(dx, dz) - down * .45 + rag * 5; s.ash = Math.max(s.ash, ss(R * 2.5, R * .75, d)); foot = Math.max(foot, ss(R * 1.15, R * .8, Math.hypot(dx, dz))); }
    for (const [a, b] of vents) { const dx = x - a, dz = z - b, r = Math.hypot(dx, dz), down = clamp(dx * WIND[0] + dz * WIND[1], 0, 9); s.vent = Math.max(s.vent, ss(5.4, 2.2, r + rag * 3.2)); s.ash = Math.max(s.ash, .95 * ss(8, 3.2, r - down * .5 + rag * 6)); }
    for (const f of flows) if (Math.hypot(x - f[0][0], z - f[0][1]) < 58) for (const [a, b, w] of f) { const d = Math.hypot(x - a, z - b); if (d < w * 2) s.flow = Math.max(s.flow, ss(w * 1.15, w * .6, d + rag * 3)); } s.flow *= ss(-5, 0, s.near);
    let pad = 0; for (const [a, b] of spots) pad = Math.max(pad, ss(6, 4.6, Math.hypot(x - a, z - b)));
    s.veg = ss(.4, .55, fbm(x * .075 + 1, z * .075 + 4) + .12 * ss(26, 9, Math.abs(s.near - 11)) - .08) * ss(3.4, 6.5, s.near + rag * 4) * (1 - ss(.15, .55, s.ash)) * (1 - ss(.05, .4, s.flow)) * (1 - pad);
    const land = ss(1, 7, s.near); s.y = s.near < 0 ? Math.max(-.56, SEA + s.near * .05) : SEA + .3 * ss(0, 4.5, s.near) + land * (.42 * fbm(x * .13, z * .13) + .16 * s.flow * (.6 + fbm(x * .5, z * .5)) + .22 * s.vent * fbm(x * .45, z * .45 + 7));
    s.y = mix(s.y, .1, Math.max(foot, pad * ss(-3, 1, s.near))); s.foot = foot; s.pad = pad; return s;
  };
}

// ---------- The ground's colours ----------
// a: near, ash, flow, vent. b: plants, height. Writes the colour with the heat in alpha, or the height (in two parts) and the roughness
const BAKE = /* glsl */`
varying vec4 a;varying vec2 b,p;uniform float mode;${NOISE}
vec3 hex(int h){vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.;return pow(c,vec3(2.2));}
float blend(float k,float n,float w){return smoothstep(.5-w,.5+w,k+(n-.5)*.75*step(.001,k)*step(k,.999));}
struct G{vec3 c;float h,heat,r;};
G at(vec2 p){
  float n0=fbm(p*.11),n1=fbm(p*.42+9.),n2=fbm(p*1.7+3.),n3=fbm(p*6.),near=a.x,ash=a.y,flow=a.z,vent=a.w,veg=b.x;G g;g.heat=0.;g.r=.96;
  // meadow: lush in the hollows, dry on the rises, worn to soil in places
  vec3 c=mix(hex(0x5f7038),hex(0x87894c),smoothstep(.36,.64,n0*.6+n1*.4));c=mix(c,hex(0x4a5f2d),smoothstep(.5,.66,n1)*.7);c=mix(c,hex(0x7b6a4b),blend(smoothstep(.5,.7,fbm(p*.2+31.))*.8,n2,.12)*.75);c*=.72+.56*n3;g.h=.05*n3+.05*n2;
  c=mix(c,hex(0x2c3d1d)*(.7+.6*n3),blend(veg,n2,.2)*.85);
  // ash and cinders
  float ka=blend(ash,n1*.5+n2*.5,.16);vec3 cin=mix(hex(0x786e65),hex(0x524a45),smoothstep(.35,.65,n1));cin=mix(cin,hex(0x80604a),smoothstep(.56,.72,fbm(p*.33+50.))*.55);cin*=.7+.6*n3;c=mix(c,cin,ka);g.h=mix(g.h,.09*n2+.05*n3,ka);
  // beach: pale coral sand, darker where cinders wash into it
  float kb=1.-smoothstep(3.1,4.3,near+(n1-.5)*4.+(n2-.5)*2.2);vec3 sand=mix(hex(0xd8c496),hex(0xc2a878),n1);sand=mix(sand,hex(0x6f6459),smoothstep(.1,.85,ash+(n1-.5)*.6)*.75);sand*=.9+.2*n3;float drift=smoothstep(.62,.7,n2)*smoothstep(1.4,2.2,near)*smoothstep(3.6,2.4,near);sand=mix(sand,hex(0x6c5d40),drift*.55);
  float wet=1.-smoothstep(.5,1.35,near+(n1-.5)*.9);sand*=mix(vec3(1.),vec3(.62,.58,.55),wet);c=mix(c,sand,kb);g.h=mix(g.h,.02*n3+.012*sin(p.x*3.+p.y*4.+n1*14.),kb);g.r=mix(g.r,.42,wet*kb*step(-.3,near));
  // sea bed: sand with dark reef
  float reef=smoothstep(.5,.62,n1*.6+n2*.4)*smoothstep(-1.2,-3.2,near);c=mix(c,hex(0x3d4a35)*(.6+.8*n3),reef*.8);
  // old lava: black, folded like rope along its edges
  float kf=blend(flow,n2*.7+n1*.3,.09);vec2 w=p+2.2*vec2(n1,n0);float rope=.5+.5*sin(30.*fbm(w*.3)+34.*fbm(w*.17+4.)),clef=smoothstep(.05,.0,cracks(p*.34+2.2*vec2(n1,fbm(p*.42+70.))+.35*n2))*smoothstep(.35,.6,n1);vec3 bas=mix(hex(0x383432),hex(0x5e5853),rope*.75*n2+.4*n3);bas=mix(bas,hex(0x5d5a48),smoothstep(.58,.75,n1)*.5);bas*=1.-.55*clef;
  c=mix(c*(1.-.3*smoothstep(.05,.4,flow)),bas,kf);g.h=mix(g.h,.12*rope+.1*n2+.16*kf-.12*clef,kf);g.r=mix(g.r,.8,kf);
  // vents: a crust that has split, hottest in the middle and dying out unevenly
  float kv=blend(vent,n2*.6+n1*.4,.14);vec2 q=p*.62+.9*vec2(n2,fbm(p*1.7+60.));float e=cracks(q),e2=cracks(q*2.3+7.),core=smoothstep(.55,1.15,vent+(n1-.5)*1.3+(n0-.5)*.6);vec3 cr=mix(hex(0x1c1918),hex(0x3a3330),n2);cr=mix(cr,hex(0x8a7a4a),smoothstep(.6,.72,fbm(p*.9+80.))*(1.-core)*.45);
  float hot=max(smoothstep(.012+.085*core,.0,e)*(.25+.75*core)*smoothstep(.02,.3,core),.4*smoothstep(.03,.0,e2)*smoothstep(.55,1.,core));cr=mix(cr,hex(0x4a1a0c),smoothstep(.2,.02,e)*core*.7);c=mix(c,cr*(.75+.5*n3),kv);g.h=mix(g.h,.32*smoothstep(0.,.22,e)+.1*n2,kv);g.heat=hot*kv;
  g.c=c;return g;}
void main(){G g=at(p);if(mode<.5){gl_FragColor=vec4(sqrt(clamp(g.c,0.,1.)),g.heat);return;}float h=clamp(g.h+.2,0.,.999)*255.;gl_FragColor=vec4(floor(h)/255.,fract(h),g.r,1.);}`;
// ---------- Ground and sea ----------
// Clear over the sand, dark over the deep, with waves that roll in and break
export function water(shore, rect, clock, { level = SEA, edge = [.13, .50, .46], mid = [.022, .24, .30], deep = [.010, .075, .125], surf = 1, solid = 0 } = {}) {
  const S = 1800, m = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2).translate(0, level, 0), patch(new THREE.MeshStandardMaterial({ roughness: .24, metalness: 0, transparent: true }), { shore: { value: shore }, box: { value: rect }, speck: { value: specks() }, waves: { value: ripples() }, clock, edge: { value: edge }, mid: { value: mid }, deep: { value: deep }, surf: { value: surf }, solid: { value: solid } }, {
    head: 'uniform sampler2D shore,speck,waves;uniform vec4 box;uniform vec3 edge,mid,deep;uniform float clock,surf,solid;float foam;vec2 turn(vec2 p){return vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y);}',
    color: `vec2 at=(vAt.xz-box.xy)/box.zw;vec2 ed=min(at,1.-at)*box.zw;float inn=smoothstep(0.,14.,min(ed.x,ed.y));float d=mix(40.,-texture2D(shore,at).r,inn);
      vec3 s1=texture2D(speck,vAt.xz*.021+clock*.0016).rgb,s2=texture2D(speck,turn(vAt.xz)*.093-clock*.004).rgb,s3=texture2D(speck,turn(vAt.xz)*.0062).rgb;float dd=d+(s1.g-.5)*7.*smoothstep(1.,8.,d);
      vec3 c=mix(edge,mid,smoothstep(1.,9.,dd));c=mix(c,deep,smoothstep(7.,24.,dd));c*=.8+.4*s3.r;
      float wob=s1.r*1.5+s1.g*.8,ph=fract(d/6.5+clock*.075+wob),crest=smoothstep(.0,.07,ph)*smoothstep(.3,.07,ph)*smoothstep(7.5,2.,d)*smoothstep(.36,.62,s1.g+.25*s2.r);
      float wash=.75+.55*sin(clock*.55+wob*7.),rim=smoothstep(wash*.8+.2,wash*.8-.3,d+(s2.g-.5)*1.3);foam=clamp(crest*smoothstep(.3,.62,s2.g*.6+s2.b*.4+crest*.2)*surf+rim*(.45+.55*smoothstep(.35,.6,s2.b)),0.,1.)*step(-1.5,d)*inn;
      diffuseColor=vec4(mix(c,vec3(.86,.92,.92),foam),max(max(solid,mix(.14,1.,pow(smoothstep(-.8,11.,dd),.55))),foam*.85));`,
    rough: 'roughnessFactor=mix(.24+.14*s3.g,.9,foam);',
    normal: 'vec3 w1=texture2D(waves,vAt.xz*.034+vec2(clock*.011,clock*.007)).xyz*2.-1.,w2=texture2D(waves,turn(vAt.xz)*.0133-vec2(clock*.005,-clock*.004)).xyz*2.-1.,w3=texture2D(waves,turn(turn(vAt.xz))*.079+clock*.013).xyz*2.-1.;vec2 wv=(w1.xy*.4+w2.xy*.5+w3.xy*.25)*(.2+.3*s1.r)*(1.-foam*.7);normal=normalize(normal+(viewMatrix*vec4(wv.x,0.,wv.y,0.)).xyz);' }));
  m.receiveShadow = true; m.renderOrder = -2; m.dispose = () => shore.dispose(); return m;   // before the shade outside the battlefield, so the sea is dimmed with the land
}

// ---------- Volcanoes ----------
// A cone worn by rain into gullies, its rim broken on one side where the lava got out
function volcano(x, z, R, H, o, segs = 112, rows = 58) {
  const p = [], col = [], hot = [], ix = [], n = segs + 1, c = new THREE.Color(), d = new THREE.Color(), gap = o * 2.3 % TAU, rim = a => R * .29 * (.8 + .45 * wave(a, 1.7, o)), reach = a => R * (.84 + .3 * wave(a, 1.6, o + 5)), off = (a, q) => { const e = a - gap - .3 * Math.sin(q * 5 + o) * q; return Math.atan2(Math.sin(e), Math.cos(e)); };
  const lip = a => H * (1 - .13 * Math.exp(-((off(a, 0) / .42) ** 2)) + .1 * (wave(a, 3.2, o + 2) - .5)), info = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= segs; i++) {
    const a = (i % segs) / segs * TAU, t = j / rows, r0 = rim(a), top = lip(a); let r, y, q = 0, h = 0, gully = 0;
    if (t < .2) { const u = t / .2; r = r0 * u; y = mix(H * .8, top, ss(.62, 1, u)); h = ss(.8, .5, u + .3 * (noise(Math.cos(a) * r * 2 + o, Math.sin(a) * r * 2) - .5)) * (.55 + .45 * noise(Math.cos(a) * r * 3, Math.sin(a) * r * 3 + o)); }
    else { q = (t - .2) / .8; r = mix(r0, reach(a), q ** .92); const fall = (1 - q) ** 1.55; gully = Math.abs(2 * wave(a + .22 * Math.sin(q * 4 + o), 5.5, o) - 1) * .65 + Math.abs(2 * wave(a - .15 * q, 12, o + 4) - 1) * .35; const px = Math.cos(a) * r, pz = Math.sin(a) * r;
      y = top * fall + 4 * q * (1 - q) * (gully - .4) * H * .15 + (fbm(px * 1.1 + o, pz * 1.1) - .5) * H * .09 * ss(0, .15, q) * (1 - q * .6) - .35 * q ** 3;
      const w = mix(.26, .1, q), e = Math.abs(off(a, q)) / (w * (.7 + .6 * noise(q * 9, o))), run = ss(1, .45, e) * ss(.62, .3, q + .1 * noise(a * 9, q * 4)); y -= .03 * H * run; h = run * mix(1, .35, q / .6); }
    p.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); hot.push(h); info.push([a, q, y, gully, t]); if (j < rows && i < segs) { const k = j * n + i; ix.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('hot', new THREE.Float32BufferAttribute(hot, 1)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal;
  for (let j = 0; j <= rows; j++) { const s = j * n, e = s + segs, v = V(N.getX(s) + N.getX(e), N.getY(s) + N.getY(e), N.getZ(s) + N.getZ(e)).normalize(); N.setXYZ(s, v.x, v.y, v.z); N.setXYZ(e, v.x, v.y, v.z); }   // no seam where the circle closes
  info.forEach(([a, q, y, gully, t], k) => {
    const px = p[k * 3], pz = p[k * 3 + 2], m = fbm(px * .7 + o, pz * .7); c.set(0x4a423d).lerp(d.set(0x6d6058), ss(.3, .7, m)).lerp(d.set(0x2d2928), ss(.35, .05, gully) * .75); c.lerp(d.set(0x7c4a35), ss(.42, .02, q) * ss(.35, .65, wave(a, 3, o + 11) * .6 + m * .4) * .8); c.lerp(d.set(0x9a8c78), ss(.12, 0, q) * ss(.5, .7, m) * .5);   // burnt red and pale ash by the rim
    if (q > .5) c.lerp(d.set(0x5e6b37), ss(.52, .8, q + (m - .5) * .5) * ss(.62, .3, gully) * ss(.42, .56, wave(a, 1.4, o + 20)) * .85); c.lerp(d.set(0x675e56), ss(.86, 1, q) * .8); if (t < .2) c.set(0x3a2a24); if (hot[k] > .02) c.lerp(d.set(0x1f1614), .8); else if (Math.abs(off(a, q)) < .5 && q > .3) c.lerp(d.set(0x2a2625), ss(.5, .15, Math.abs(off(a, q))) * .85);   // the lava below has cooled
    col.push(c.r, c.g, c.b);
  });
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const m = new THREE.Mesh(g, grainy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, side: THREE.DoubleSide }), 1.1 / R, .75, true)); m.castShadow = m.receiveShadow = true; return m;
}

// ---------- Plants and rocks: many copies of a few shapes ----------
// Plants stand in thickets with small shrubs at the edge; palms lean out over the beach; rocks lie where something dropped them.
// tall is the most a plant may rise above the sea: open tiles stay below DECK
function grow(look, [x0, x1, z0, z1], fine, tall) {
  const lists = { crown: [], shrub: [], palm: [], rock: [] }, a = C(0x35502a), b = C(0x66803a), e = C(0x86893f), stone = [C(0x3a3533), C(0x544c46), C(0x6a6058)], sun = C(0x86a04a);
  for (const [gap, inside] of [[.92, true], [2.3, false]]) for (let z = z0; z < z1; z += gap) for (let x = x0; x < x1; x += gap) {
    const px = x + between(-.6, .6) * gap, pz = z + between(-.6, .6) * gap; if (fine(px, pz) !== inside) continue; const s = look(px, pz); if (s.near < .3 && !(s.near > -2.5 && s.flow > .1)) { if (s.near < -3) x += Math.min(12, -s.near * .4); continue; } if (s.foot > .6 || s.pad > .2) continue;
    const far = inside ? 1 : 2, room = (tall * (inside ? 1 : 1.9) - s.y) * .98, tone = fbm(px * .06 + 60, pz * .06), k = rnd();
    if (s.veg > .12 && k < .25 + s.veg) { const size = mix(.4, 1.12, s.veg * (.25 + .75 * rnd())) * (inside ? 1 : 2.2), name = s.veg > .45 ? 'crown' : 'shrub', high = name === 'crown' ? .98 : .8; lists[name].push([px, s.y - .06, pz, size, a.clone().lerp(b, clamp(ss(.3, .7, tone) + between(-.25, .25))).lerp(e, ss(.72, .95, rnd()) * .5), rnd() * TAU, Math.min(1.05, room / (high * size))]); }
    else if (s.near > 2 && s.near < 6.5 && s.flow < .2 && s.vent < .1 && s.ash < .75 && fbm(px * .12 + 9, pz * .12) > .47 && k < .36) { const size = Math.min(between(.75, 1.05) * far, room / 1.02); lists.palm.push([px, s.y - .03, pz, size, sun.clone().multiplyScalar(between(.75, 1.1)), rnd() * TAU]); }
    else { const p = .012 + .16 * s.flow + .2 * s.vent + .05 * s.ash + (s.near < 2.5 ? .05 * s.ash : 0); if (k < p * 1.3) { const size = Math.min(.16 + .9 * rnd() ** 4 + .55 * s.vent * rnd(), room * 1.6) * (inside ? 1 : 1.6); lists.rock.push([px, s.y - size * .08, pz, size, pick(stone), rnd() * TAU]); } else if (s.near > 5 && s.ash < .6 && s.flow < .1 && k > .955) lists.shrub.push([px, s.y - .04, pz, between(.25, .5) * far, e.clone().lerp(b, rnd()), rnd() * TAU, Math.min(1, room)]); }
  }
  return lists;
}
// Rubble round the feet of the volcanoes: big blocks near them, small ones further out
function scree(rock, look, [x, z, R]) { for (let i = 0; i < 46; i++) { const a = rnd() * TAU, k = rnd(), r = R * (.78 + .42 * k), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, s = (.18 + .55 * rnd() ** 3) * (1.3 - k) * R / 5.5; rock.push([px, look(px, pz).y - s * .1, pz, s, C(pick([0x36312f, 0x4a433f, 0x5e544d])), rnd() * TAU]); } }

// ---------- Putting it together ----------
function build(renderer, marks, box, step, fine, fade, tall) {
  const group = new THREE.Group(), look = survey(marks), clock = { value: 0 }, drift = [t => { clock.value = t; }], towers = [], land = ground(renderer, look, box, step, clock, BAKE, true); group.add(land.m, water(land.shore, land.rect, clock));
  const lists = grow(land.read, box, fine, tall); for (const [x, z, R, H, o] of marks.peaks) { const m = volcano(x, z, R, H, o, ...(R > 9 ? [220, 110] : [])); group.add(m); if (fade) towers.push({ x, z, h: H, mats: [m.material], seen: 1 }); scree(lists.rock, land.read, [x, z, R]); drift.push(smoke(group, x, H * .9, z, { n: 7, spread: R * .1, rise: R * .75, drift: R * 1.5, size: R * .62, strength: .42, colors: [0x8d857f, 0xaaa39c, 0x756d68] })); }
  for (const [x, z] of marks.vents) if (fine(x, z)) drift.push(smoke(group, x, .9, z, { n: 12, spread: 4.1, rise: 5, drift: 5, size: 3.6, strength: .7, colors: [0x6f6762, 0x8f8780, 0xb0a8a0] }));
  plant(group, lists); const bed = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2).translate(0, -.75, 0), new THREE.MeshStandardMaterial({ color: 0x1c3a40, roughness: 1 })); group.add(bed); if (marks.pads.length) pads(group, marks.pads.map(([x, z]) => ({ x, z }))); drift.forEach(f => f(0)); return { group, towers, drift };
}
export function battleIsland(renderer, b, at) {
  reseed(shuffle(b, 7)); const marks = { peaks: [], vents: [], pads: [] }, w = b.cols * T / 2, h = b.rows * T / 2, inside = (x, z) => Math.abs(x) < w + 2 && Math.abs(z) < h + 2;
  for (const k in b.terrain) { const [c, r] = k.split(',').map(Number), { x, z } = at(c, r); if (b.terrain[k] === 'rock') marks.peaks.push([x + between(-.3, .3), z + between(-.3, .3), between(5, 5.5), between(7.6, 10.4), between(1, 90)]); if (b.terrain[k] === 'vent') marks.vents.push([x, z]); if (b.terrain[k] === 'supply') marks.pads.push([x, z]); }
  for (const [x, z] of [[-113, -64], [108, -80]]) marks.peaks.push([x, z, between(7, 8.5), between(9, 12), between(1, 90)]);
  const out = build(renderer, marks, [-w - 110, w + 110, -h - 110, h + 80], .8, inside, true, DECK - .06); out.towers = out.towers.filter(t => inside(t.x, t.z)); grid(out.group, b, 0xffffff); return out;
}
// Below and behind the ships in an attack scene: one great volcano over the bay, and small ones at its feet
export function islandVista(renderer) {
  reseed(11); const marks = { peaks: [[-34, -62, 25, 25, 31], [30, -84, 12, 11, 58], [-62, -40, 9, 8, 12]], vents: [[14, -14], [-34, -12], [40, -30]], pads: [] };
  const { group, drift } = build(renderer, marks, [-135, 135, -150, 45], .8, () => true, false, 2.2); group.scale.setScalar(13); group.position.y = -210; group.userData.moving = drift; return group;
}
