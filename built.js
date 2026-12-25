// What the two built-up maps share: a painted ground, worn walls and roofs, pitched roofs, struts and street light. Used by harbour.js and metro.js,
// on top of the city's kit (city.js). One plan is drawn for the ground, and everything standing on it follows the same plan.
import * as THREE from 'three';
import { kit } from './city.js';
import { specks, patch, ss } from './nature.js';

const { face } = kit;
// ---------- The painted ground ----------
// A picture of the ground, drawn in the map's own units: g for its colours, l for the pools of street light after dark
export function paper([x0, x1, z0, z1], base, size = 4096) {
  const make = big => { const k = big / (x1 - x0), c = document.createElement('canvas'); c.width = big; c.height = Math.round((z1 - z0) * k); const g = c.getContext('2d'); g.scale(k, c.height / (z1 - z0)); g.translate(-x0, -z0); return g; }, g = make(Math.min(innerWidth, innerHeight) < 700 ? Math.min(2048, size) : size), l = make(1024);
  l.fillStyle = '#000'; l.fillRect(x0, z0, x1 - x0, z1 - z0); l.globalCompositeOperation = 'lighter'; g.fillStyle = base; g.fillRect(x0, z0, x1 - x0, z1 - z0);
  const p = { g, l, box: [x0, x1, z0, z1],
    rect(x, z, w, d, color) { g.fillStyle = color; g.fillRect(x - w / 2, z - d / 2, w, d); },
    path(pts, color, width, dash = []) { g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.setLineDash(dash); g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); g.setLineDash([]); },
    // an area whose edge wanders, for grass, water stains and worn earth
    blob(x, z, w, d, color, wild = .3, rnd = kit.rnd) { const n = 18, r = Array.from({ length: n }, () => 1 - wild * rnd()); g.fillStyle = color; g.beginPath(); for (let i = 0; i <= n; i++) { const at = k => { const a = (k % n) / n * Math.PI * 2, s = r[k % n], c = Math.cos(a), t = Math.sin(a), e = Math.max(Math.abs(c), Math.abs(t)) ** .55; return [x + c / e * w / 2 * s, z + t / e * d / 2 * s]; }, [ax, az] = at(i), [bx, bz] = at(i + 1); if (i) g.quadraticCurveTo(ax, az, (ax + bx) / 2, (az + bz) / 2); else g.moveTo((ax + bx) / 2, (az + bz) / 2); } g.fill(); },
    stain(x, z, r, color, strength, long = 1, turn = 0) { g.save(); g.translate(x, z); g.rotate(turn); g.scale(long, 1); const f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, `rgba(${color},${strength})`); f.addColorStop(1, `rgba(${color},0)`); g.fillStyle = f; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); },
    lamp(x, z, r = 2.6, color = '255,186,104', strength = .5) { const f = l.createRadialGradient(x, z, 0, x, z, r); f.addColorStop(0, `rgba(${color},${strength})`); f.addColorStop(.35, `rgba(${color},${strength * .4})`); f.addColorStop(1, `rgba(${color},0)`); l.fillStyle = f; l.fillRect(x - r, z - r, r * 2, r * 2); } };
  return p;
}
// The ground itself. shore: distances to the water, where the ground is left out
// bend: changes its shape, for land that is not flat; holes: leave out what was cleared from the picture
export function floor(p, { shore, rect, y = 0, bend, holes } = {}) {
  const [x0, x1, z0, z1] = p.box, pic = (g, srgb) => { const t = new THREE.CanvasTexture(g.canvas); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }, map = pic(p.g, true), lamps = pic(p.l, true);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0, bend ? 160 : 1, 1).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), patch(new THREE.MeshStandardMaterial({ map, alphaTest: holes ? .5 : 0, emissiveMap: lamps, emissive: 0xffffff, emissiveIntensity: 0, roughness: .92, userData: { lit: .85 } }), { speck: { value: specks() }, own: { value: new THREE.Vector4(x0, z0, x1 - x0, z1 - z0) }, ...(shore && { shore: { value: shore }, box: { value: rect } }) }, {
    head: `uniform sampler2D speck;uniform vec4 own;float gs;vec3 q1,q2;${shore ? 'uniform sampler2D shore;uniform vec4 box;' : ''}`,
    // grass is ragged and lush or dry in patches; hard ground is stained and worn
    color: `vec2 ga=own.xy+vec2(vMapUv.x,1.-vMapUv.y)*own.zw;${shore ? 'if(texture2D(shore,(ga-box.xy)/box.zw).r<0.)discard;' : ''}q1=texture2D(speck,ga*.047).rgb;q2=texture2D(speck,ga.yx*.39).rgb;vec3 q3=texture2D(speck,ga*1.3).rgb;vec3 bs=diffuseColor.rgb;gs=smoothstep(.0,.045,bs.g-max(bs.r,bs.b));
      vec3 gc=mix(bs*vec3(.72,.86,.7),bs*vec3(1.42,1.16,1.12),smoothstep(.35,.65,q1.g*.65+q1.r*.35))*(.5+.65*q2.g+.4*q3.g);vec3 hc=bs*(.72+.3*q2.b+.26*q3.g);hc*=1.-.26*smoothstep(.5,.72,q1.g*.6+q2.r*.4);hc*=mix(vec3(.97,.99,1.02),vec3(1.05,1.01,.94),smoothstep(.3,.7,q1.r));diffuseColor.rgb=mix(hc,gc,gs);`,
    rough: 'roughnessFactor=mix(.9-.22*smoothstep(.5,.72,q1.g*.6+q2.r*.4),1.,gs);', normal: 'normal=normalize(normal-(viewMatrix*vec4((q2.g-.5)*.5*gs,0.,(q2.b-.5)*.5*gs,0.)).xyz);' }));
  m.receiveShadow = true; m.renderOrder = 1; bend?.(m.geometry); m.dispose = () => { map.dispose(); lamps.dispose(); }; return m;
}

// ---------- Worn surfaces ----------
// Everything built with the kit gets rain streaks and dirt on its walls, stains on flat roofs, and ribs and moss on sloping ones
export function weather(group, { ribs = 16, deep = .5 } = {}) {
  group.traverse(o => { const m = o.material; if (!m?.isMeshStandardMaterial || !m.vertexColors || o.isInstancedMesh || m.userData.worn) return; m.userData.worn = true;
    patch(m, { speck: { value: specks() }, ribs: { value: ribs }, deep: { value: deep } }, { head: 'uniform sampler2D speck;uniform float ribs,deep;',
      color: `vec3 fn=normalize(cross(dFdx(vAt),dFdy(vAt)));if(fn.y<0.)fn=-fn;vec3 fa=abs(fn);fa/=fa.x+fa.y+fa.z;vec3 g3=texture2D(speck,vAt.zy*.37).rgb*fa.x+texture2D(speck,vAt.xz*.37).rgb*fa.y+texture2D(speck,vAt.xy*.37).rgb*fa.z,g4=texture2D(speck,vAt.xz*.06).rgb;
        float wall=1.-smoothstep(.2,.35,fn.y),level=smoothstep(.985,.996,fn.y),slope=(1.-wall)*(1.-level);vec2 tg=normalize(vec2(-fn.z,fn.x)+1e-4);float run=dot(vAt.xz,tg),fine=smoothstep(1.4,.35,fwidth(run)*ribs*.5);
        diffuseColor.rgb*=1.+deep*(g3.g*.7+g3.b*.7-.68);float streak=texture2D(speck,vec2(run*.8,vAt.y*.045+g4.r)).g;diffuseColor.rgb*=1.-wall*(.34*smoothstep(.48,.72,streak)+.3*smoothstep(.4,0.,vAt.y)*g3.g*2.);
        diffuseColor.rgb*=1.-level*.3*smoothstep(.45,.68,g3.g*.5+g4.b*.5);diffuseColor.rgb*=1.-slope*(.3*fine*(.5+.5*sin(run*ribs)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.115,.075),slope*.35*smoothstep(.5,.75,g3.r*.5+g4.g*.5));` }); m.needsUpdate = true; });
  return group;
}

// ---------- Shapes ----------
// A pitched roof on a block; the ridge follows the longer side. over: how far the eaves stand out
export function gable(x, z, w, d, y, h, roof, wall, over = .07) {
  const long = w >= d, P = (a, q, u) => long ? [x + a, u, z + q] : [x + q, u, z + a], L = (long ? w : d) / 2, D = (long ? d : w) / 2, O = L + over, E = D + over, low = y - over * h / D;
  for (const s of [-1, 1]) { const out = long ? [0, 1, s] : [s, 1, 0]; face('plain', [P(-O, s * E, low), P(O, s * E, low), P(O, 0, y + h), P(-O, 0, y + h)], out, roof); face('plain', [P(s * L, -D, y), P(s * L, D, y), P(s * L, 0, y + h)], long ? [s, 0, 0] : [0, 0, s], wall); }
}
// A beam between two points
export function strut(a, b, w, color) {
  const u = b.map((v, i) => v - a[i]), l = Math.hypot(...u), n = u.map(v => v / l), p = Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0], c = (s, t) => [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], unit = v => { const k = Math.hypot(...v); return v.map(e => e / k); }, s = unit(c(n, p)), t = unit(c(n, s));
  for (const [o, q] of [[s, t], [t, s]]) for (const k of [-1, 1]) { const at = (e, j) => e.map((v, i) => v + (o[i] * k + q[i] * j) * w / 2); face('plain', [at(a, -1), at(a, 1), at(b, 1), at(b, -1)], o.map(v => v * k), color); }
}
// A lattice girder: two rails and the zigzag between them
export function truss(a, b, high, w, step, color) { const n = Math.max(2, Math.round(Math.hypot(...b.map((v, i) => v - a[i])) / step)), at = (k, y) => a.map((v, i) => v + (b[i] - v) * k + (i === 1 ? y : 0)); strut(at(0, 0), at(1, 0), w, color); strut(at(0, high), at(1, high), w, color); for (let i = 0; i < n; i++) strut(at(i / n, i % 2 ? high : 0), at((i + 1) / n, i % 2 ? 0 : high), w * .7, color); }
// Distances to the shore as a picture for the water, and as numbers for the plants
export function chart(near, [x0, x1, z0, z1], step) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), d = new Uint16Array((nx + 1) * (nz + 1)); for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k++) d[k] = THREE.DataUtils.toHalfFloat(Math.max(-40, Math.min(40, near(x0 + i * step, z0 + j * step))));
  const t = new THREE.DataTexture(d, nx + 1, nz + 1, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { shore: t, rect: new THREE.Vector4(x0, z0, x1 - x0, z1 - z0) };
}
