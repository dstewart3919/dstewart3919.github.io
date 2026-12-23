// The sun: a sphere whose surface is animated by dissolving between baked maps (made in the parallax
// texture tool) with a few floats, plus a corona, prominence arcs, streaming particles and bursts.
import * as THREE from 'three';
import { SUN_R, MOBILE, V3, eye, sunPos, state, rand, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, GLOW } from './world.js';

export const group = new THREE.Group();
const U = { tMaps: { value: null }, uNear: { value: 0 }, uPhase: { value: 0 }, uA: { value: 0.5 }, uB: { value: 0.5 }, uC: { value: 0.5 }, uTime: { value: 0 }, uTint: { value: new V3(1, 1, 1) } };

// R: flow, G: veins, B: plates. Nothing scrolls: the look changes because the thresholds (uA, uB, uC) move
// and because uPhase cross-dissolves between two fixed placements of the maps.
const MAPS = `
uniform sampler2D tMaps; uniform float uPhase, uA, uB, uC, uTime;
vec3 triMap(vec3 p, vec3 n){ vec3 w=pow(abs(n),vec3(3.0)); w/=w.x+w.y+w.z; return texture2D(tMaps,p.yz).rgb*w.x+texture2D(tMaps,p.zx).rgb*w.y+texture2D(tMaps,p.xy).rgb*w.z; }
vec3 dissolveMap(vec3 p, vec3 n, float scale){ float k=floor(uPhase), f=fract(uPhase);
  vec3 a=triMap(p*scale+vec3(0.37,0.11,0.73)*k,n), b=triMap(p*scale+vec3(0.37,0.11,0.73)*(k+1.0),n);
  return mix(a,b,smoothstep(0.0,1.0,f)); }`;
const surface = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: LOG_PARS_V + `varying vec3 vN, vV; void main(){ vN=normal; vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; vV=normalize(cameraPosition-(modelMatrix*vec4(position,1.0)).xyz); ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + MAPS + `varying vec3 vN, vV; uniform vec3 uTint; uniform float uNear;
void main(){ ` + LOG_F + `
  vec3 n=normalize(vN); vec3 m=dissolveMap(n,n,1.6), d=dissolveMap(n,n,5.0);
  float gran=smoothstep(uA-0.22,uA+0.22,d.b*0.6+m.r*0.4);            // granulation cells
  float veins=smoothstep(uB-0.12,uB+0.12,m.g);                          // bright filaments
  float spots=smoothstep(uC+0.08,uC-0.02,m.r*0.55+m.b*0.45);           // dark sunspots open and close
  float heat=0.55+0.5*gran+0.7*veins*veins; heat*=1.0-0.82*spots;
  if(uNear>0.001){ // up close: a lava skin. Dark crusted plates ride on the plasma, with bright seams between them
    vec3 f=dissolveMap(n,n,17.0), g=dissolveMap(n+0.5,n,46.0);
    float plate=smoothstep(uA-0.05,uA+0.3,f.b*0.7+g.b*0.3), seam=smoothstep(0.22,0.0,abs(f.b*0.7+g.b*0.3-uA-0.1));
    float flow=smoothstep(uB-0.3,uB+0.1,f.r*0.5+g.g*0.5);
    heat=mix(heat,heat*(0.55+0.35*flow)*(1.0-0.45*plate)+seam*0.9,uNear); }
  float mu=max(dot(n,normalize(vV)),0.0); heat*=0.45+0.55*pow(mu,0.45);   // limb darkening
  vec3 col=mix(vec3(1.0,0.22,0.03),vec3(1.0,0.62,0.18),smoothstep(0.3,0.9,heat)); col=mix(col,vec3(1.0,0.93,0.7),smoothstep(0.95,1.6,heat));
  col+=vec3(1.0,0.5,0.15)*pow(1.0-mu,3.0)*0.9;                             // hot rim
  gl_FragColor=vec4(col*uTint*heat*4.5*(1.0-0.5*uNear),1.0); }`
});
const corona = new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, ...GLOW,
  vertexShader: LOG_PARS_V + `varying vec2 vP; void main(){ vP=position.xy; vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0); mv.xy+=position.xy*${(SUN_R * 4.2).toFixed(1)}; gl_Position=projectionMatrix*mv; ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + MAPS + `varying vec2 vP; uniform vec3 uTint;
void main(){ ` + LOG_F + ` float r=length(vP)*4.2, a=atan(vP.y,vP.x);
  if(r<0.97){ discard; }
  vec2 uv=vec2(a/6.28318*3.0, r*0.12); float k=floor(uPhase), f=fract(uPhase);
  float s=mix(texture2D(tMaps,uv+k*0.37).r,texture2D(tMaps,uv+(k+1.0)*0.37).r,f), s2=mix(texture2D(tMaps,uv*vec2(3.0,0.5)+k*0.21).g,texture2D(tMaps,uv*vec2(3.0,0.5)+(k+1.0)*0.21).g,f);
  float streak=smoothstep(uA-0.3,uA+0.3,s)*0.7+smoothstep(uB-0.2,uB+0.2,s2)*0.5;
  float fall=pow(max(0.0,1.0-(r-1.0)/3.2),3.5), glow=exp(-(r-1.0)*2.6);
  vec3 col=vec3(1.0,0.55,0.2)*(glow*0.9+fall*(0.08+streak*0.55));
  gl_FragColor=vec4(col*uTint*smoothstep(4.2,3.0,r),1.0); }`
});
// prominences: tubes along loops between two points on the surface; uLife (0..1) dissolves them in and out
const ARCS = MOBILE ? 5 : 8, arcs = [];
function arcMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { tMaps: U.tMaps, uNear: U.uNear, uLife: { value: 0 }, uSeed: { value: Math.random() }, uTint: U.uTint }, transparent: true, depthWrite: false, ...GLOW, side: THREE.DoubleSide,
    vertexShader: LOG_PARS_V + `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv=uv; vN=normalMatrix*normal; vec4 mv=modelViewMatrix*vec4(position,1.0); vV=-mv.xyz; gl_Position=projectionMatrix*mv; ` + LOG_V + `}`,
    fragmentShader: LOG_PARS_F + `uniform sampler2D tMaps; uniform float uLife, uSeed, uNear; uniform vec3 uTint; varying vec2 vUv; varying vec3 vN, vV;
void main(){ ` + LOG_F + `
  float grow=smoothstep(0.0,0.35,uLife), fade=1.0-smoothstep(0.6,1.0,uLife);
  float along=abs(vUv.x*2.0-1.0);                                   // 0 at the top of the loop, 1 at the feet
  float n=texture2D(tMaps,vec2(vUv.x*2.0+uSeed,vUv.y+uSeed*3.0)).g*0.6+texture2D(tMaps,vec2(vUv.x*5.0-uLife*0.6,vUv.y*2.0+uSeed)).r*0.4;
  float body=smoothstep(1.0-grow*1.15,1.0-grow*1.15+0.25,along+0.2);    // rises from both feet and meets at the top
  float hole=smoothstep(0.25+(1.0-fade)*0.75,0.25+(1.0-fade)*0.75+0.2,n+0.3*fade); // dissolves away at the end
  float rim=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.5);
  float a=body*hole*(0.35+0.65*n)*(0.5+rim);
  gl_FragColor=vec4(mix(vec3(1.0,0.25,0.04),vec3(1.0,0.75,0.3),n)*uTint*a*6.0*uNear,1.0); }`
  });
}
function spawnArc(A) {
  const p = new V3().randomDirection(), t = new V3().randomDirection().cross(p).normalize(), span = rand(0.12, 0.5), h = SUN_R * rand(0.12, 0.55);
  const q = p.clone().applyAxisAngle(t, span), bulge = new V3().randomDirection().multiplyScalar(0.25);
  const pts = []; for (let i = 0; i <= 20; i++) { const s = i / 20, d = p.clone().applyAxisAngle(t, span * s).addScaledVector(bulge, Math.sin(Math.PI * s) * span).normalize(); pts.push(d.multiplyScalar(SUN_R * 0.985 + h * Math.pow(Math.sin(Math.PI * s), 0.8))); }
  A.mesh.geometry.dispose(); A.mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, SUN_R * rand(0.012, 0.035), 6, false);
  A.life = 0; A.dur = rand(7, 16); A.mesh.material.uniforms.uSeed.value = Math.random(); A.top = pts[10].clone(); A.dir = pts[10].clone().normalize();
}
// fire and gas: two thin shells just above the surface. Flames show at the limb, wisps across the face.
// Like everything on the sun they only appear up close (uNear).
const fire = (lift, scale, seed) => new THREE.ShaderMaterial({
  uniforms: { ...U, uLift: { value: lift }, uScale: { value: scale }, uSeed: { value: seed } }, transparent: true, depthWrite: false, ...GLOW,
  vertexShader: LOG_PARS_V + `uniform float uLift; varying vec3 vN, vV; void main(){ vN=normal; vec4 wp=modelMatrix*vec4(position*uLift,1.0); vV=normalize(cameraPosition-wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; ` + LOG_V + `}`,
  fragmentShader: LOG_PARS_F + MAPS + `varying vec3 vN, vV; uniform vec3 uTint; uniform float uNear, uScale, uSeed, uLift;
void main(){ ` + LOG_F + `
  vec3 n=normalize(vN); float mu=abs(dot(n,normalize(vV))); float limb=pow(1.0-mu,2.2);
  vec3 m=dissolveMap(n+uSeed,n,uScale), d=dissolveMap(n+uSeed*2.0,n,uScale*3.1);
  float tongues=smoothstep(uB-0.15,uB+0.2,m.g*0.6+d.r*0.4);              // fire: filaments licking up at the edge
  float gas=smoothstep(uA-0.1,uA+0.35,m.r*0.5+d.b*0.5);                  // gas: slow blotches drifting over the face
  float a=(tongues*limb*2.2+gas*0.10*(0.3+limb))*uNear;
  gl_FragColor=vec4(mix(vec3(1.0,0.2,0.03),vec3(1.0,0.7,0.25),tongues*limb)*uTint*a*3.0,1.0); }`
});
const fires = [];
export async function init(onProgress) {
  const t = await new THREE.TextureLoader().loadAsync('assets/sun_maps.png'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; U.tMaps.value = t; onProgress();
  group.add(new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 64, 48), surface));
  const c = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), corona); c.frustumCulled = false; c.renderOrder = 2; group.add(c);
  for (let i = 0; i < ARCS; i++) { const A = { mesh: new THREE.Mesh(new THREE.BufferGeometry(), arcMaterial()) }; A.mesh.renderOrder = 3; group.add(A.mesh); spawnArc(A); A.life = Math.random(); arcs.push(A); }
  for (const [lift, scale, seed] of [[1.012, 3.2, 0.0], [1.035, 2.1, 0.37], [1.07, 1.4, 0.71]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 64, 48), fire(lift, scale, seed)); m.renderOrder = 3; fires.push(m); group.add(m); }
}
export function update(dt, viewH) {
  const t = state.t; U.uTime.value = t;
  U.uPhase.value = t * 0.11;                       // cross-dissolve between map placements
  U.uA.value = 0.5 + 0.2 * Math.sin(t * 0.37);     // granulation threshold
  U.uB.value = 0.62 + 0.16 * Math.sin(t * 0.23 + 1.7);
  U.uC.value = 0.2 + 0.1 * Math.sin(t * 0.09 + 0.6);
  // how close is the camera? 0 beyond 16 sun radii, 1 within 5: lava, fire, gas and loops fade in on approach
  const dist = eye.distanceTo(sunPos) / SUN_R; U.uNear.value = 1 - Math.min(1, Math.max(0, (dist - 5) / 11));
  const close = U.uNear.value > 0.001; fires.forEach(f => (f.visible = close));
  for (const A of arcs) { A.mesh.visible = close; A.life += dt / A.dur; A.mesh.material.uniforms.uLife.value = A.life; if (A.life >= 1) spawnArc(A); }
  group.position.subVectors(sunPos, eye); group.updateMatrixWorld(true);
}
