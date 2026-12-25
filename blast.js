// Fire, debris and beams for the attack scenes. Each cloud of fire is one draw call, and its shape is noise in a shader, so there are no pictures to load
import * as THREE from 'three';
import { tween } from './anim.js';
import { V } from './effects.js';

const NOISE = `float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float f2(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*n2(p);p=p*2.13+7.7;a*=.5;}return s/.875;}`;
const quad = new THREE.PlaneGeometry(2, 2), pipe = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).rotateX(Math.PI / 2);

// n puffs burst from a point: bright, then orange, then thin dark smoke that is eaten away. along: stretches the cloud over a long hull
export async function fireball(scene, at, size, { n = 26, seconds = 1.9, smoke = .5, along = V() } = {}) {
  const g = new THREE.InstancedBufferGeometry(), way = [], own = []; g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.instanceCount = n;
  for (let i = 0; i < n; i++) { way.push(...V().randomDirection().multiplyScalar(size * (.25 + .85 * Math.random() ** .7)).addScaledVector(along, (Math.random() - .5) * 2)); own.push(Math.random() * 40, size * (.34 + .5 * Math.random()), Math.random() * .16, Math.random() * 6.28); }
  g.setAttribute('way', new THREE.InstancedBufferAttribute(new Float32Array(way), 3)); g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own), 4));
  const m = new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, smoke: { value: smoke } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec3 way;attribute vec4 own;uniform float k;varying vec2 q;varying float age,sd;void main(){age=clamp((k-own.z)/(1.-own.z),0.,1.);sd=own.x;float e=1.-pow(1.-age,3.),a=own.w+age*.5;vec4 c=modelViewMatrix*vec4(way*e,1.);q=position.xy;c.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q*own.y*(.35+1.15*e)*step(.0001,age);c.z+=own.y*.4;gl_Position=projectionMatrix*c;}',
    fragmentShader: `uniform float smoke;varying vec2 q;varying float age,sd;${NOISE}void main(){float d=length(q);if(d>1.)discard;float n=f2(q*2.1+sd+vec2(0.,-age*1.3)),m=n2(q*7.+sd*3.),left=clamp((smoothstep(1.,.15,d+(n-.5)*.9)-smoothstep(0.,1.,age)*(.55+.75*m))*2.2,0.,1.);if(left<=0.)discard;float heat=clamp(left*1.35-age*2.1+n*.55-.12,0.,1.5);const vec3 tint=vec3(1.,.195,.018);vec3 fire=mix(mix(tint*.4,tint*1.15,smoothstep(.05,.45,heat)),vec3(1.9,1.25,.6),smoothstep(.6,1.25,heat));float hot=smoothstep(.02,.3,heat),a=left*mix(smoke,.8,hot)*(1.-smoothstep(.7,1.,age));gl_FragColor=vec4(mix(vec3(.055,.05,.05)*(1.+1.4*n),fire,hot)*a,a);}` });
  const mesh = new THREE.Mesh(g, m); mesh.position.copy(at); mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh); await tween(seconds, k => { m.uniforms.k.value = k; }); mesh.removeFromParent(); m.dispose(); g.dispose();
}
// Torn hull plates, thrown far and turning, still glowing at first
const plate = (() => { const g = new THREE.BoxGeometry(1, .16, .7, 2, 1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * (1 + .35 * Math.sin(p.getZ(i) * 9))); p.setZ(i, p.getZ(i) * (1 + .4 * Math.sin(p.getX(i) * 7))); } g.computeVertexNormals(); return g; })();
export async function debris(scene, at, size, n = 46, seconds = 2.4) {
  const m = new THREE.MeshStandardMaterial({ color: 0x7c8086, roughness: .6, metalness: .5, emissive: 0xff5a14 }), mesh = new THREE.InstancedMesh(plate, m, n), o = new THREE.Object3D(); mesh.frustumCulled = false; scene.add(mesh);
  const fly = Array.from({ length: n }, () => [V().randomDirection().multiplyScalar(size * (.8 + 2.4 * Math.random() ** 1.6)), size * (.015 + .06 * Math.random() ** 3), Math.random() * 6, 2 + Math.random() * 7]);
  await tween(seconds, k => { const e = 1 - (1 - k) ** 2; fly.forEach(([d, s, a, w], i) => { o.position.copy(at).addScaledVector(d, e); o.rotation.set(a + w * k, a * 2 + w * .7 * k, a); o.scale.setScalar(s * (1 - k ** 6)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; m.emissiveIntensity = 2.5 * (1 - Math.min(1, k * 2.2)) ** 2; });
  mesh.removeFromParent(); m.dispose(); mesh.dispose();
}
// A beam: a straight line with a white core, a coloured sheath and light running along it
export async function ray(scene, from, to, width, color, seconds = .6) {
  const long = from.distanceTo(to), u = { c: { value: new THREE.Color(color) }, o: { value: 1 }, t: { value: 0 }, l: { value: long / width } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n,v,p,ax;void main(){vec4 q=modelViewMatrix*vec4(position,1.);ax=normalMatrix*vec3(0.,0.,1.);n=normalMatrix*normal;v=-q.xyz;p=position;gl_Position=projectionMatrix*q;}',
    fragmentShader: `uniform vec3 c;uniform float o,t,l;varying vec3 n,v,p,ax;${NOISE}void main(){vec3 A=normalize(ax),W=normalize(v);W=normalize(W-A*dot(W,A)+1e-5);float f=clamp(dot(normalize(n),W),0.,1.),s=n2(vec2(p.z*l*.22-t*26.,atan(p.x,p.y)*1.5)),core=smoothstep(.72,.97,f),sheath=pow(f,2.6)*(.55+.75*s),ends=smoothstep(-.5,-.47,p.z)*smoothstep(.5,.49,p.z);gl_FragColor=vec4(clamp(mix(c*2.2,vec3(1.),core*.75)*(core*1.7+sheath*.75)*o*ends,0.,6.),1.);}` });
  const mesh = new THREE.Mesh(pipe, m); mesh.position.copy(from).add(to).multiplyScalar(.5); scene.add(mesh); mesh.lookAt(to);
  await tween(seconds, k => { const w = width * 1.9 * Math.min(1, k * 9) * (1 - Math.max(0, k - .55) / .45) ** 1.3 * (1 + .06 * Math.sin(k * 90)) + .01; mesh.scale.set(w, w, long); u.t.value = k * seconds; u.o.value = 1 - k ** 4; }); mesh.removeFromParent(); m.dispose();
}
