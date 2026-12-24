/* The Milky Way as a body with thickness, and the black hole in its middle, for the star map (galaxy.js).
     the disc    a map of arms, bar, dust and nurseries is painted once from a formula. A ray then marches through the slab it fills: young blue stars in a thin sheet, old ones in a thicker one,
                 the bar and its bulge as a real swelling, and cold dust in the thinnest sheet of all, which swallows what is behind it, blue first. Seen from the side that is the dark lane.
     the edges   torn by a small 3D noise of puffs, as the clouds are in the user's cloud-surfing demo (Aurélien's Cloud Surfing, MIT; the idea, not its code): the shape first, then the detail eats into it; steps close together where the matter is; half size, with the grain smoothed out
     the hole    Sagittarius A*: every pixel follows its ray as gravity bends it, so the far side of the glowing disc shows above and below the shadow, and the sky behind is warped
   Units: kpc for the galaxy, the hole's own radius (12.3 million km) for the hole. */
import * as THREE from 'three';
import { V3, MOBILE } from './world.js';
export const RS = 1.227e7, MAP_R = 19; // km; kpc
const quad = new THREE.PlaneGeometry(2, 2), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), one = new THREE.Mesh(quad); one.frustumCulled = false; const stage = new THREE.Scene(); stage.add(one);
const FULL = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
/* a bar, two great arms and two lesser ones, dust along their inner edges, pink nurseries on them. Out: r young stars, g old stars, b dust, a nurseries */
const PAINT = `varying vec2 vUv; float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<6;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=0.5; } return s; }
float arm(float a, float r, float ph, float w){ float l=log(max(r,0.3)/3.0)/0.235; float d=mod(a-l-ph+3.14159265,6.2831853)-3.14159265; return exp(-d*d*r*r/(w*w)); }
void main(){ vec2 p=(vUv*2.0-1.0)*${MAP_R.toFixed(1)}; float r=length(p), a=atan(p.y,p.x); float n=fb(p*0.75), m=fb(p*2.3+7.0), f=fb(p*6.5+n*2.0); float w=1.25+r*0.10; a+=(n-0.5)*0.55+(m-0.5)*0.18; float A=arm(a,r,0.35,w)+arm(a,r,3.49,w), B=0.55*(arm(a,r,1.92,w*0.8)+arm(a,r,5.06,w*0.8)); float D=arm(a,r,0.19,w*0.30)+arm(a,r,3.33,w*0.30)+0.5*(arm(a,r,1.80,w*0.22)+arm(a,r,4.94,w*0.22));
  float edge=1.0-smoothstep(12.5,18.0,r+(n-0.5)*5.0), in_=smoothstep(2.4,4.2,r); vec2 q=mat2(0.90,-0.44,0.44,0.90)*p; float bar=exp(-pow(abs(q.x)/3.4,3.0)-q.y*q.y/0.75), core=exp(-r*r/0.5);
  float knot=smoothstep(0.38,0.72,fb(p*4.3+21.0)); float young=(A+B)*in_*edge*(0.07+1.15*m*m*m+0.35*f*f)*(0.45+1.1*knot)*(0.35+1.7*exp(-r/6.5))+smoothstep(0.70,0.86,fb(p*11.0+3.0))*(A+B)*in_*edge*0.5, old=exp(-r/4.6)*1.1*(0.35+0.5*m)*edge;
  float hii=smoothstep(0.66,0.80,f)*smoothstep(0.35,0.9,A+B)*in_*edge, web=smoothstep(0.50,0.68,fb(p*1.7+11.0)); float du=D*in_*edge*(0.35+1.1*f)+0.55*bar*(1.0-core)*smoothstep(0.42,0.68,m)+edge*in_*(0.10+0.30*web*f)*exp(-r/16.0);
  gl_FragColor=vec4(young,old,max(du,0.0),hii); }`;
/* small tiling noise. r: round puffs, g: finer ones, b: soft waves */
function puffs() { const N = 32, D = new Uint8Array(N * N * N * 4), pts = c => { const P = new Float32Array(c * c * c * 3); for (let i = 0; i < P.length; i++) P[i] = Math.random(); return P; };
  const cell = c => { const P = pts(c); return (x, y, z) => { x *= c; y *= c; z *= c; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let b = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const o = (((Z + k + c) % c) * c * c + ((Y + j + c) % c) * c + ((X + i + c) % c)) * 3, u = X + i + P[o] - x, v = Y + j + P[o + 1] - y, w = Z + k + P[o + 2] - z, d = u * u + v * v + w * w; if (d < b) b = d; } return 1 - Math.min(1, Math.sqrt(b)); }; };
  const a = cell(4), b = cell(8), c = cell(11); let o = 0; for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, w = z / N, A = a(u, v, w), B = b(u, v, w), t = 6.2831853; D[o++] = 255 * (A * 0.65 + B * 0.35); D[o++] = 255 * (B * 0.5 + c(u, v, w) * 0.5); D[o++] = 127 + 60 * Math.sin(t * (u + 2 * v)) * Math.sin(t * (2 * w - v) + 1) + 60 * Math.sin(t * (v + w) + 2) * Math.sin(t * (u * 2 - w)); D[o++] = 255; }
  const T = new THREE.Data3DTexture(D, N, N, N); T.minFilter = T.magFilter = THREE.LinearFilter; T.wrapS = T.wrapT = T.wrapR = THREE.RepeatWrapping; T.needsUpdate = true; return T; }
const STEPS = MOBILE ? 44 : 72;
/** the outer disc is bent, up on one side and down on the other, as the real one is */
export const warp = (x, y) => { const r = Math.hypot(x, y); return r > 8 ? 0.010 * (r - 8) ** 2 * (y / r) : 0; };
const MARCH = `precision highp sampler3D; varying vec2 vUv; uniform sampler2D tMap; uniform sampler3D tN; uniform vec3 uO, uX, uY, uF; uniform float uK, uNear;
void main(){ vec2 c=vUv*2.0-1.0; vec3 rd=normalize(uF+uX*c.x+uY*c.y); if(abs(rd.z)<0.0015) rd.z=rd.z<0.0 ? -0.0015 : 0.0015; float zm=2.7; gl_FragColor=vec4(0.0,0.0,0.0,1.0);
  float t0=(-zm-uO.z)/rd.z, t1=(zm-uO.z)/rd.z, ta=max(min(t0,t1),0.0), tb=max(t0,t1); float b=dot(uO,rd), q=dot(uO,uO)-18.2*18.2, h=b*b-q; if(h<0.0) return; h=sqrt(h); ta=max(ta,-b-h); tb=min(tb,-b+h); if(tb<=ta) return;
  const float H=0.16; float sa=asinh((uO.z+ta*rd.z)/H), sb=asinh((uO.z+tb*rd.z)/H), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); // the steps crowd together near the middle plane, where everything is
  vec3 L=vec3(0.0), T=vec3(1.0); float pt=ta;
  for(int i=0;i<${STEPS};i++){ float s=mix(sa,sb,(float(i)+j)/float(${STEPS})), se=mix(sa,sb,(float(i)+1.0)/float(${STEPS})); float t=(H*sinh(s)-uO.z)/rd.z, te=(H*sinh(se)-uO.z)/rd.z, dt=te-pt; pt=te; vec3 p=uO+rd*t; float r=length(p.xy);
    vec4 m=texture2D(tMap,p.xy/${(MAP_R * 2).toFixed(1)}+0.5); vec3 n=textureLod(tN,vec3(p.xy*0.21,p.z*0.55),0.0).rgb, n2=textureLod(tN,vec3(p.yx*0.83,p.z*1.9)+0.37,0.0).rgb;
    float w=max(r-8.0,0.0), z=p.z-0.010*w*w*p.y/max(r,0.01)-(n.b-0.5)*0.10*smoothstep(2.0,5.0,r), az=abs(z); float puff=n.r*0.6+n2.g*0.4;
    float hy=0.075+0.15*puff+0.010*w, ho=0.24+0.02*w; float ey=exp(-az/hy)/(2.0*hy)*(0.15+1.9*puff*puff+0.4*puff), eo=exp(-az/ho)/(2.0*ho);
    vec2 k=mat2(0.90,-0.44,0.44,0.90)*p.xy; float x2=k.x*k.x/4.4+k.y*k.y/0.85, bu=sqrt(x2+p.z*p.z/(0.42+0.16*min(k.x*k.x,2.2))), bulge=4.6*exp(-bu*2.1)+5.0*exp(-dot(p,p)*6.0);
    vec3 e=vec3(0.50,0.66,1.0)*pow(m.r,1.35)*ey*2.5+vec3(0.90,0.79,0.70)*m.g*eo*1.0+vec3(1.0,0.80,0.55)*bulge*0.80+vec3(1.0,0.26,0.42)*m.a*exp(-az/0.05)*8.0;
    float hd=0.050+0.070*n.r, eat=clamp(exp(-az/hd)*1.5-(1.0-puff)*0.85,0.0,1.0), du=m.b*eat/(1.6*hd)*0.95; e+=vec3(0.30,0.20,0.16)*du*0.10*(bulge*0.6+m.g+m.r); // what the dust throws back of the light round it
    vec2 us=p.xy+vec2(7.97,0.0); e*=1.0-0.9*uNear*exp(-dot(us,us)*6.0);
    vec3 a=exp(-du*dt*vec3(0.95,1.35,1.85)); L+=T*e*dt*0.5*(1.0+a); T*=a; }
  L*=uK; gl_FragColor=vec4(L,(T.r+T.g+T.b)/3.0); }`;
/* on the screen: four taps over the half-size picture, and light that eases into white instead of clipping */
const PUT = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; ${'vec3 gal(vec2 u){ return texture2D(t,u).rgb; }'} void main(){ vec2 o=px*0.5; vec3 c=0.25*(gal(vUv+o)+gal(vUv-o)+gal(vUv+vec2(o.x,-o.y))+gal(vUv+vec2(-o.x,o.y))); float l=max(c.r,max(c.g,c.b)); c*=(1.0-exp(-l*1.25))/max(l,1e-4); c=mix(c,vec3(1.0),0.30*smoothstep(1.6,6.0,l)); gl_FragColor=vec4(pow(c,vec3(0.90)),1.0); }`;
const add = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }, over = { ...add, blendDst: THREE.OneMinusSrcAlphaFactor };
export const march = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tMap: { value: null }, tN: { value: null }, uO: { value: new V3() }, uX: { value: new V3() }, uY: { value: new V3() }, uF: { value: new V3() }, uK: { value: 0 }, uNear: { value: 0 } }, vertexShader: FULL, fragmentShader: MARCH });
export const put = new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...add, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: FULL, fragmentShader: PUT })); put.frustumCulled = false; put.renderOrder = -2;
const pass = (r, m, to) => { one.material = m; r.setRenderTarget(to); r.render(stage, flatCam); };
let map = null, rt = null;
/** draw the galaxy into its own small picture. cam: the map's camera, centre and size of a kpc in its units, axes: the galaxy's */
export function draw(r, cam, at, kpc, axes, w, h) { const U = march.uniforms;
  if (!map) { const n = MOBILE ? 1024 : 1536; map = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); pass(r, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: FULL, fragmentShader: PAINT }), map); U.tMap.value = map.texture; U.tN.value = puffs(); }
  const k = MOBILE ? 0.5 : 0.6, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); if (!rt || rt.width !== W || rt.height !== H) { if (rt) rt.dispose(); rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }); }
  const into = (v, o) => o.set(v.dot(axes[0]), v.dot(axes[1]), v.dot(axes[2])), e = cam.matrixWorld.elements, t = Math.tan(cam.fov * Math.PI / 360); into(cam.position.clone().sub(at).divideScalar(kpc), U.uO.value); into(new V3(e[0], e[1], e[2]).multiplyScalar(t * cam.aspect), U.uX.value); into(new V3(e[4], e[5], e[6]).multiplyScalar(t), U.uY.value); into(new V3(-e[8], -e[9], -e[10]), U.uF.value);
  pass(r, march, rt); put.material.uniforms.t.value = hole.material.uniforms.tG.value = rt.texture; put.material.uniforms.px.value.set(1 / W, 1 / H); }

/* ----- the black hole ----- */
const REACH = 15, BEND = MOBILE ? 90 : 140;
const HOLE = sky => `varying vec3 vP; uniform vec3 uC, uAx, uAy, uAz; uniform float uR, uT, uLive, uG; uniform sampler2D tG; uniform mat4 uV; uniform vec2 uTan; ${sky}
float hn(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float vn(vec2 x, float per){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); vec2 a=vec2(mod(i.x,per),i.y), b=vec2(mod(i.x+1.0,per),i.y); return mix(mix(hn(a),hn(b),f.x),mix(hn(a+vec2(0,1)),hn(b+vec2(0,1)),f.x),f.y); }
// the glowing gas: hottest inside, drawn into streaks as the inner parts lap the outer ones. Two copies take turns, or it would wind up without end
float gas(float r, float a){ float s=0.0; for(int k=0;k<2;k++){ float ph=fract(uT*0.045+float(k)*0.5), w=1.0-abs(2.0*ph-1.0), A=(a+(ph-0.5)*22.0*9.0/pow(r,1.5)*0.55)/6.2831853+float(k)*0.37; float n=0.55*vn(vec2(A*9.0,r*2.6+float(k)*7.0),9.0)+0.30*vn(vec2(A*22.0,r*6.0),22.0)+0.15*vn(vec2(A*48.0,r*13.0),48.0); s+=w*n; } return s; }
void main(){ vec3 rd=normalize(vP-cameraPosition), o=(cameraPosition-uC)/uR; float b=dot(o,rd), q=dot(o,o)-${(REACH * REACH).toFixed(1)}, h=b*b-q; if(h<0.0) discard; float t=max(-b-sqrt(h),0.0); vec3 p=o+rd*t, v=rd; float imp=sqrt(max(dot(o,o)-b*b,0.0)); vec3 L=cross(p,v); float h2=dot(L,L);
  vec3 col=vec3(0.0); float T=1.0, dead=0.0, done=0.0, near=99.0;
  for(int i=0;i<${BEND};i++){ if(done<0.5){ float r=length(p); near=min(near,r); if(r<1.02){ dead=1.0; done=1.0; } else if(r>${(REACH + 0.5).toFixed(1)} && dot(p,v)>0.0) done=1.0; else {
      float dl=clamp(0.11*(r-0.75),0.03,1.1), y0=dot(p,uAz); vec3 a=-1.5*h2*p/pow(r,5.0); v+=a*dl*0.5; vec3 pn=p+v*dl; float rn=length(pn); v+=-1.5*h2*pn/pow(rn,5.0)*dl*0.5; float y1=dot(pn,uAz);
      if(y0*y1<0.0){ vec3 c=mix(p,pn,y0/(y0-y1)); float R=length(c); if(R>2.3 && R<9.5){ float an=atan(dot(c,uAy),dot(c,uAx)), g=gas(R,an), den=smoothstep(2.4,3.3,R)*(1.0-smoothstep(5.0,9.5,R+(g-0.5)*3.5)); vec3 w=normalize(cross(uAz,c))*sqrt(0.5/max(R-1.0,0.6)); float dop=sqrt(max(1.0-1.0/R,0.02))*sqrt(max(1.0-dot(w,w),0.05))/(1.0+dot(w,normalize(v))); // the side that comes towards us is brighter and bluer
          float heat=pow(3.0/R,0.85)*dop; vec3 k=mix(vec3(1.0,0.30,0.07),vec3(1.0,0.72,0.38),smoothstep(0.25,0.75,heat)); k=mix(k,vec3(0.86,0.92,1.0),smoothstep(0.85,1.6,heat)); float al=den*clamp(0.18+1.25*smoothstep(0.18,0.75,g),0.0,1.0)*0.93; col+=T*al*k*(0.25+0.95*g)*pow(heat,2.2)*3.4; T*=1.0-al; } }
      p=pn; } } }
  float fade=1.0-smoothstep(6.0,${(REACH - 1).toFixed(1)},imp); vec3 d=normalize(v), sky_=vec3(0.0); if(dead<0.5 && done>0.5){ sky_=skyAt(d); vec3 c=(uV*vec4(d,0.0)).xyz; if(uG>0.01 && c.z<-0.05){ vec2 u=c.xy/(-c.z*uTan)*0.5+0.5; vec3 c0=(uV*vec4(rd,0.0)).xyz; vec2 u0=c0.xy/(-c0.z*uTan)*0.5+0.5; u=u0+(u-u0)*0.07; /* from out here it is drawn far too large, so it may bend the galaxy only a little */ vec3 g=texture2D(tG,u).rgb; float l=max(g.r,max(g.g,g.b)); sky_+=pow(g*(1.0-exp(-l*1.25))/max(l,1e-4),vec3(0.90)); } }
  float halo=0.05*exp(-max(imp-2.6,0.0)*0.55); col+=vec3(1.0,0.62,0.34)*halo*T*(1.0-dead); col=1.0-exp(-col*1.15); float A=max(fade,1.0-T); gl_FragColor=vec4((col+T*sky_*fade)*uLive,A*uLive); }`;
export const hole = new THREE.Mesh(quad, null); hole.frustumCulled = false; hole.renderOrder = 3; hole.visible = false;
export function makeHole(sky, U) { hole.material = new THREE.ShaderMaterial({ ...over, uniforms: { ...U, uC: { value: new V3() }, uR: { value: 1 }, uAx: { value: new V3(1, 0, 0) }, uAy: { value: new V3(0, 1, 0) }, uAz: { value: new V3(0, 0, 1) }, uT: { value: 0 }, uLive: { value: 1 }, uG: { value: 0 }, tG: { value: null }, uV: { value: new THREE.Matrix4() }, uTan: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: HOLE(sky) }); return hole; }
/** at: its place, rs: its radius, both in the map's units. live: 0 hidden to 1. g: how much of the galaxy's own picture lies behind it */
export function placeHole(cam, at, rs, t, live, g) { hole.visible = live > 0.01; if (!hole.visible) return; const U = hole.material.uniforms, d = cam.position.distanceTo(at), s = rs * REACH; hole.position.copy(at); hole.quaternion.copy(cam.quaternion); hole.scale.setScalar(d > s * 1.05 ? s * d / Math.sqrt(d * d - s * s) * 1.02 : s * 6); if (d <= s * 1.05) hole.position.copy(cam.position).addScaledVector(new V3(0, 0, -1).applyQuaternion(cam.quaternion), s); U.uC.value.copy(at); U.uR.value = rs; U.uT.value = t; U.uLive.value = live; U.uG.value = g; U.uV.value.copy(cam.matrixWorldInverse); const k = Math.tan(cam.fov * Math.PI / 360); U.uTan.value.set(k * cam.aspect, k); }
