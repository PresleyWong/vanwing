// The weather over a planet: it changes only the look, not the rules, like the time of day. `WEATHERS` in rules.js says which places have which.
import * as THREE from 'three';
import { specks } from './nature.js';
// grey: how much colour the sky loses. sun: what is left of the sunlight, and fill: light from the clouds in its place. lit: lamps and windows lit by day. haze: how near the distance fades.
// The battlefield itself always stays clear, and fog keeps off maps whose own tiles are mist
export const SKY = {
  cloudy: { grey: .6, sun: .5, fill: 1.3, lit: .15, haze: .95 },
  rain: { grey: .75, sun: .36, fill: 1.35, lit: .6, haze: .85, fall: 'rain' },
  storm: { grey: .8, sun: .26, fill: 1.25, lit: .8, haze: .8, fall: 'rain', flash: true },
  snow: { grey: .6, sun: .5, fill: 1.25, lit: .4, haze: .8, fall: 'snow' },
  fog: { grey: .7, sun: .45, fill: 1.35, lit: .5, haze: .55, banks: true },
};
const G = new THREE.Color(), calm = matchMedia('(prefers-reduced-motion: reduce)');
export const greyed = (color, k) => { const c = new THREE.Color(color), l = c.r * .21 + c.g * .72 + c.b * .07; return c.lerp(G.setRGB(l * .86, l * .9, l * .95), k); };
// Rain or snow in a box that goes with `centre`. field: on the map, rain is almost clear where it is seen in front of the battlefield (y, and half its size: w, h), so it does not flicker over the ships
function falling(kind, { box, n, size, strength }, field) {
  const rain = kind === 'rain', p = [], end = []; for (let i = 0; i < n; i++) { const q = [Math.random(), Math.random(), Math.random()]; for (let e = 0; e < (rain ? 2 : 1); e++) { p.push(...q); end.push(e, Math.random()); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('end', new THREE.Float32BufferAttribute(end, 2));
  const uniforms = { clock: { value: 0 }, centre: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...box) }, size: { value: size }, tint: { value: new THREE.Color() }, strength: { value: strength }, field: { value: new THREE.Vector3(...field ?? []) } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader: `attribute vec2 end;uniform float clock,size;uniform vec3 centre,box,field;varying float k;void main(){vec3 v=${rain ? 'vec3(.16,-1.,-.09)*size*11.' : 'vec3(.55,-1.,-.32)*size*4.'};
    vec3 q=fract(position+v*clock/box-centre/box);k=smoothstep(0.,.12,q.y)*smoothstep(1.,.85,q.y);vec3 w=(q-.5)*box+centre;${rain ? 'w-=v*.1*end.x;k*=1.-.7*end.x;' + (field ? 'vec3 g=mix(cameraPosition,w,(cameraPosition.y-field.x)/max(.01,cameraPosition.y-w.y));k*=mix(.2,1.,smoothstep(-4.,30.,max(abs(g.x)-field.y,abs(g.z)-field.z)));' : '') : 'w.xz+=size*vec2(sin(clock*1.3+position.x*90.),cos(clock*1.1+position.z*90.));'}vec4 e=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*e;${rain ? '' : 'gl_PointSize=clamp(size*620./-e.z,1.5,9.);k*=smoothstep(4.,30.,-e.z);'}}`,
    fragmentShader: `uniform vec3 tint;uniform float strength;varying float k;void main(){float a=k*strength;${rain ? '' : 'a*=smoothstep(.5,.15,length(gl_PointCoord-.5));'}gl_FragColor=vec4(tint,a);}` });
  const o = rain ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; o.name = 'weather'; return o;
}
// Banks of fog that drift over the ground: below the ships, the grid and the highlights, and thinner on the battlefield (half its size: w, h) than round it
function banks(y, w, h) {
  const uniforms = { clock: { value: 0 }, speck: { value: specks() }, tint: { value: new THREE.Color() }, field: { value: new THREE.Vector2(w, h) } }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `uniform sampler2D speck;uniform vec3 tint;uniform vec2 field;uniform float clock;varying vec2 p;void main(){vec2 a=p*.0031+clock*vec2(.0016,-.0009),b=p*.0074-clock*vec2(.0011,.0014);float n=texture2D(speck,a).r*.65+texture2D(speck,b+.3).g*.35,out1=max(abs(p.x)-field.x,abs(p.y)-field.y);float k=smoothstep(.3,.74,n)*mix(.24,.56,smoothstep(-14.,40.,out1))+.06;gl_FragColor=vec4(tint*(.9+.2*n),k);}` });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), m); o.position.y = y; o.renderOrder = -1; return o;
}
// Puts the weather into a scene that relight() has lit. close: an attack scene. Gives back tick(time, centre) and stop(), or null when the sky is clear
export function weather(scene, kind, time, close, field) {
  const w = SKY[kind]; if (!w || !(w.fall || w.banks && field)) return null; const night = time === 'night', o = w.banks ? banks(...field) : falling(w.fall, close ? { box: [240, 150, 240], n: w.fall === 'rain' ? 2600 : 1300, size: w.fall === 'rain' ? 11 : 1.1, strength: w.fall === 'rain' ? .55 : .85 } : { box: [230, 70, 200], n: w.fall === 'rain' ? 2600 : 3200, size: w.fall === 'rain' ? 4 : .85, strength: w.fall === 'rain' ? .4 : .9 }, w.fall === 'rain' && !close ? field : null);
  o.material.uniforms.tint.value.set(w.banks ? (night ? 0x26343f : time === 'evening' ? 0xb3adab : 0xb9c1c6) : w.fall === 'snow' ? (night ? 0x9fb2cc : 0xffffff) : night ? 0x7f98b4 : 0xc9d6e0); scene.add(o); const { hemi } = scene.userData.light, light = hemi.intensity; let next = null;
  return { tick(t, centre) { o.material.uniforms.clock.value = t % 3600; o.material.uniforms.centre?.value.copy(centre); if (!w.flash || calm.matches) return; next ??= t + 5; const k = t - next; hemi.intensity = light * (k > 0 ? 1 + 1.3 * Math.exp(-k * 5) : 1); if (k > 1.5) next = t + 9 + Math.random() * 14; },   // one soft flash of lightning now and then
    stop() { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); hemi.intensity = light; } };
}
