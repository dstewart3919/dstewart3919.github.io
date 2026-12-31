/* Volcanoes at work: the lake of lava in the crater and the rivers of it down the mountain (volcanoes.js works out
   where they run, in the worker), after the Lava Systems app: the true colours of hot rock, plates of crust with the
   heat showing in the cracks between them, ropes where the skin is pushed together, broken clinker along the banks,
   all of it carried downhill by the flow and cooling on the way. The smoke, the fountain and the steam where lava
   meets the sea are plume.js's.
   Where weapons have changed the ground they stop. localStorage space-engine-volcano = off: none of it. */
import * as THREE from 'three';
import { R, V3, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F } from '../engine/world.js';
import { NOISE_GLSL } from '../engine/noise.js';
import { LIGHT_GLSL } from '../engine/light.js';
import { VOLCANO_OFF, RELIEF_OLD, LAND_OLD } from '../engine/settings.js';
import { makePlumes, LAVACOL } from '../air/plume.js';

/* ---------- the surface close by, made once: four seamless pictures. x height, y how far from a crack, zw slope.
   0 ropes, 1 cooling plates, 2 clinker, 3 loose noise (Lava Systems, after the Material Manager's lava) ---------- */
const DETAIL = `precision highp float; precision highp int; precision highp sampler2DArray;
in vec2 vUv; uniform int uLayer, uPass; uniform highp sampler2D uSrc; out vec4 o;
float hs(ivec2 i, int n, float s){
  i=((i%n)+n)%n;
  vec3 q=fract(vec3(vec2(i).xyx)*0.1031+s*0.137);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float vn(vec2 u, int n, float s){ u*=float(n); ivec2 i=ivec2(floor(u)); vec2 f=fract(u); f=f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(hs(i,n,s),hs(i+ivec2(1,0),n,s),f.x),mix(hs(i+ivec2(0,1),n,s),hs(i+ivec2(1,1),n,s),f.x),f.y); }
float fb(vec2 u, int n, int oc, float s){
  float a=0.5, r=0.0, t=0.0;
  for(int k=0;k<oc;k++){
    r+=a*vn(u,n,s+float(k)*3.1);
    t+=a;
    n*=2;
    a*=0.5;
  }
  return r/t;
}
vec4 vor(vec2 u, int n, float s, float jt){ u*=float(n); ivec2 i=ivec2(floor(u)); vec2 f=fract(u); float a=9.0, b=9.0; ivec2 id=i;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    ivec2 g=ivec2(x,y);
    vec2 r=vec2(g)+0.5+jt*(vec2(hs(i+g,n,s),hs(i+g,n,s+5.7))-0.5)-f;
    float d=length(r);
    if(d<a){
      b=a;
      a=d;
      id=i+g;
    } else b=min(b,d);
  }
  return vec4(a,b,hs(id,n,s+9.3),0.0); }
void main(){
  vec2 u=vUv;
  if(uPass==1){
    vec2 e=1.0/vec2(textureSize(uSrc,0));
    vec4 c=textureLod(uSrc,u,0.0); float k=0.25/e.x/40.0;
    vec2 g=vec2(textureLod(uSrc,u+vec2(e.x,0.0),0.0).x-textureLod(uSrc,u-vec2(e.x,0.0),0.0).x,textureLod(uSrc,u+vec2(0.0,e.y),0.0).x-textureLod(uSrc,u-vec2(0.0,e.y),0.0).x)*k;
    o=vec4(c.x,c.y,clamp(g*0.5+0.5,0.0,1.0)); return;
  }
  float h=0.5, c=1.0;
  if(uLayer==0){
    vec2 q=u+0.16*(vec2(fb(u,3,3,1.0),fb(u,3,3,2.0))-0.5); float tw=fb(u,4,3,3.0), bow=0.06*sin(u.x*6.2831853*2.0);
    float ph=(q.y+bow)*11.0+tw*0.9, a=abs(sin(ph*3.14159265)), am=0.35+0.65*smoothstep(0.3,0.65,fb(u,5,3,4.0));
    h=0.25+0.5*pow(a,0.55)*am+0.12*abs(sin((ph*2.0+tw)*3.14159265))*am+0.12*(fb(u,24,4,5.0)-0.5); c=smoothstep(0.0,0.3,a);
  } else if(uLayer==1){
    vec2 q=u+0.05*(vec2(fb(u,5,3,21.0),fb(u,5,3,22.0))-0.5);
    vec4 V=vor(q,7,4.0,0.9), W=vor(q+0.31,17,8.0,0.9);
    float e=(V.y-V.x)*0.5+(fb(u,20,3,1.0)-0.5)*0.06, e2=(W.y-W.x)*0.5+(fb(u,24,2,6.0)-0.5)*0.08;
    float rope=0.5+0.5*sin(V.x*40.0+fb(u,8,3,2.0)*6.0), crust=smoothstep(0.02,0.1,e);
    h=0.12+0.55*crust+0.12*V.z*crust+0.05*rope*crust+0.07*smoothstep(0.0,0.06,e2)+0.1*(fb(u,32,3,3.0)-0.5);
    c=clamp(min(e*2.6,0.22+e2*3.4),0.0,1.0);
  } else if(uLayer==2){
    float hh=0.0;
    for(int k=0;k<3;k++){
      int n=k==0 ? 9 : k==1 ? 20 : 44;
      float a=k==0 ? 0.5 : k==1 ? 0.3 : 0.16;
      vec4 V=vor(u+0.03*(fb(u,9,3,31.0+float(k))-0.5),n,11.0+float(k),1.0);
      hh=max(hh,a*(0.45+0.9*V.z)*smoothstep(0.0,0.32,V.y-V.x)*(1.0-0.5*V.x)+(k==0 ? 0.0 : 0.16)); if(k==0) c=smoothstep(0.0,0.25,V.y-V.x); }
    float sp=0.0;
    for(int k=0;k<3;k++){
      int n=14<<k;
      sp=max(sp,(1.0-abs(vn(u+0.013*float(k),n,36.0+float(k))*2.0-1.0))*(0.9-0.2*float(k)));
    }
    h=hh+0.42*pow(sp,3.0)+0.28*(fb(u,40,4,35.0)-0.4); c*=0.35+0.65*smoothstep(0.2,0.7,h);
  } else { h=fb(u,4,6,71.0); c=fb(u,7,5,72.0); }
  o=vec4(clamp(h,0.0,1.0),clamp(c,0.0,1.0),0.0,1.0);
}`;

const VERT =
  LOG_PARS_V +
  `attribute vec4 lav; attribute vec3 kin; varying vec4 vL; varying vec3 vK, vP, vDir; varying float vD; uniform vec3 uRel;
void main(){
  vL=lav;
  vK=kin;
  vP=position;
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  vD=length(mv.xyz);
  vDir=position+uRel; // from the eye, in the world's own directions
  gl_Position=projectionMatrix*mv;` +
  LOG_V +
  `
#ifdef USE_LOGDEPTHBUF
  vFragDepth*=1.0-0.0055*smoothstep(0.15,7.0,vD); // far off the ground's mesh is too coarse for it to lie on
#endif
}`;

const FRAG =
  LOG_PARS_F +
  `precision highp sampler2DArray;
varying vec4 vL; varying vec3 vK, vP, vDir; varying float vD;
uniform sampler2DArray tDet;
uniform vec3 uMid, uSun; uniform float uTime, uK;
${LIGHT_GLSL}
${NOISE_GLSL}
${LAVACOL}
vec4 D(float l, vec2 u){ vec4 t=texture(tDet,vec3(u,l)); t.zw=(t.zw-0.5)*2.0; return t; }
void main(){
  ${LOG_F}
  vec3 up=normalize(vP+uMid), V=-normalize(vDir);
  float lake=step(0.5,vK.y), u=vL.x, a=abs(u), half_=vL.z*1000.0, dist=vD*1000.0; // m
  vec2 q; vec3 T, S; float sp, K, core, hm;
  {
    vec3 px=dFdx(vP), py=dFdy(vP);
    if(lake>0.5){
      q=vP.xy*1000.0+vP.z*vec2(610.0,370.0);
      T=normalize(cross(up,vec3(0.31,0.52,0.79)));
      S=cross(up,T);
      q=vec2(dot(vP,T),dot(vP,S))*1000.0;
    }
    else {
      q=vec2(vL.y*1000.0,u*half_);
      float ax=dFdx(vL.y), ay=dFdy(vL.y), cx=dFdx(vL.x), cy=dFdy(vL.x), dt=ax*cy-ay*cx; dt=abs(dt)<1e-12 ? 1e-12 : dt;
      T=normalize((px*cy-py*cx)/dt); T=normalize(T-up*dot(T,up)); S=cross(up,T);
    }
  }
  vec3 fx=cross(dFdx(vP),dFdy(vP)), n0=lake>0.5 ? up : normalize(fx*sign(dot(fx,V)));
  // which way it goes and how fast, m/s: quick in the middle and where it is steep
  vec2 vel;
  if(lake>0.5){ vec4 w=vno4(vec3(q*0.0035,uTime*0.012)); vel=(w.xy-0.5)*3.2; sp=length(vel); }
  else { sp=(2.0+15.0*smoothstep(0.05,0.7,vK.x))*(0.10+0.90*smoothstep(1.0,0.72,a))*(0.35+0.65*vL.w); vel=vec2(sp,0.0); }
  float ph=uTime*0.13, f0=fract(ph), f1=fract(ph+0.5), w=abs(f0*2.0-1.0);
  vec2 s0=vel*(f0-0.5)*7.7, s1=vel*(f1-0.5)*7.7;
  // three sizes of plates, so that there are some to see from any height
  float near=1.0-smoothstep(250.0,900.0,dist), mid_=1.0-smoothstep(1500.0,5000.0,dist);
  vec4 M=vec4(0.0), P=vec4(0.0), Ro=vec4(0.0), Bg=vec4(0.0);
  for(int i=0;i<2;i++){
    float k=i==0 ? 1.0-w : w; if(k<0.02) continue;
    vec2 p=q-(i==0 ? s0 : s1), alt=float(i)*vec2(37.0,61.0);
    // stretched along the way it goes
    vec2 e=lake>0.5 ? vec2(1.0) : vec2(0.62,1.0);
    Bg+=D(1.0,(p*e+alt*7.0)*0.0016)*k;
    M+=D(1.0,(p*e+alt)*0.0074)*k;
    if(mid_>0.0) P+=D(1.0,(p*e+alt)*0.026)*k;
    if(near>0.0) Ro+=D(0.0,(p.yx+alt)*0.055)*k;
  }
  P=mix(vec4(0.6,0.55,0.0,0.0),P,mid_); Ro=mix(vec4(0.5,0.75,0.0,0.0),Ro,near);
  float nz=vno(vec3(q*0.012,3.0))*0.6+vno(vec3(q*0.041,7.0))*0.4;
  // how hot the skin is, and the melt under it
  if(lake>0.5){
    core=1.0; hm=1.0;
    float boil=smoothstep(0.62,0.80,vno(vec3(q*0.006-s0*0.004,uTime*0.05))); // where it wells up
    K=0.10+0.30*(1.0-vL.x)+0.75*boil+0.35*smoothstep(0.90,1.0,vL.x);
  } else {
    core=0.55+0.45*vL.w; hm=smoothstep(1.02,0.72,a);
    float ch=1.0-smoothstep(0.10+0.50*vL.w,0.42+0.52*vL.w,a+(nz-0.5)*0.5); // the open channel, narrower as it cools
    K=(0.08+0.52*pow(vL.w,1.35)+0.34*smoothstep(0.90,1.0,vL.w))*ch+0.10*(1.0-a)-0.06;
    K+=0.22*smoothstep(0.35,0.9,vK.x)*ch; // on steep ground the skin tears
  }
  float un=(Ro.x-0.5)*0.30*near+(M.x-0.55)*0.55+(Bg.x-0.55)*0.35, H=K+un*(1.15-0.5*clamp(K,0.0,1.0));
  float open=clamp((core-0.42)*1.9,0.0,1.0)*hm*(lake>0.5 ? 1.0 : 0.35+0.65*smoothstep(1.0,0.5,a));
  float c0=1.0-smoothstep(0.01,0.07+0.16*open,Bg.y), c1=1.0-smoothstep(0.01,0.09+0.20*open,M.y), c2=(1.0-smoothstep(0.0,0.09+0.20*open,P.y))*mid_;
  float crack=max(max(c0,c1*0.95),c2*0.82)*open;
  // from far off the cracks melt together into one glow
  crack=mix(crack,open*0.42,smoothstep(6000.0,26000.0,dist));
  H=max(H,core*crack*0.95);
  float raft=smoothstep(0.50,0.68,M.x*0.62+P.x*0.38+0.25*(0.72-K))*smoothstep(0.02,0.15,M.y);
  H-=raft*0.34*smoothstep(0.25,0.5,K)*(1.0-smoothstep(0.95,1.15,K));
  // the banks: broken blocks, cold
  float bank=lake>0.5 ? smoothstep(0.94,1.0,vL.x+(nz-0.5)*0.12) : smoothstep(0.62,0.86,a+(nz-0.5)*0.45);
  vec4 Ck=D(2.0,q*0.021), Ck2=D(2.0,q*0.0047+0.3);
  H=mix(H,min(H,0.10+0.34*smoothstep(0.5,0.1,Ck.y)*open),bank);
  H=clamp(H,0.0,1.06);
  // the light of the day on what is dark
  float hd=mix(P.x*0.5+M.x*0.5,Ck.x*0.6+Ck2.x*0.4,bank);
  vec2 sl=mix(M.zw*0.55+P.zw*0.9*mid_+Ro.zw*0.8*near,Ck2.zw*1.1+Ck.zw*1.5*mid_,bank);
  vec3 n=normalize(n0-(T*sl.x+S*sl.y)*0.55);
  float sunH=dot(up,uSun), day=smoothstep(-0.12,0.22,sunH), rock=1.0-smoothstep(0.42,0.80,H), nl=max(dot(n,uSun),0.0);
  vec3 sunCol=mix(vec3(1.0,0.42,0.18),vec3(1.0,0.96,0.9),smoothstep(0.0,0.35,sunH))*sunAt(vP+uMid,uSun);
  vec3 alb=mix(vec3(0.026,0.024,0.025),vec3(0.058,0.053,0.051),smoothstep(0.3,0.8,hd));
  alb=mix(alb,vec3(0.050,0.040,0.035)*(0.5+Ck.x),bank);
  vec3 hv=normalize(uSun+V);
  vec3 col=alb*(sunCol*nl*1.9+vec3(0.13,0.17,0.24)*day)*(0.35+0.65*smoothstep(0.1,0.6,hd))+sunCol*pow(max(dot(n,hv),0.0),36.0)*0.10*rock*(1.0-bank)*step(0.0,sunH);
  vec3 em=lavaCol(H);
  em+=vec3(1.0,0.17,0.02)*0.05*open*(1.0-bank); // the glow of the heat in the air over it
  col=col*rock+em*0.62;
  float al=lake>0.5 ? 1.0 : smoothstep(1.13,0.93,a+(nz-0.5)*0.30+(Ck2.x-0.5)*0.12);
  al*=vK.z*uK;
  if(al<0.01) discard;
  gl_FragColor=vec4(col,al); }`;

/** makes the pictures of the lava's surface */
function bake(renderer) {
  const S = 512,
    rt = new THREE.WebGLArrayRenderTarget(S, S, 4, { depthBuffer: false }),
    tmp = new THREE.WebGLRenderTarget(S, S, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    }),
    m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { uLayer: { value: 0 }, uPass: { value: 0 }, uSrc: { value: null } },
      vertexShader: 'out vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }',
      fragmentShader: DETAIL,
      depthTest: false,
      depthWrite: false,
    }),
    q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m),
    sc = new THREE.Scene(),
    cam = new THREE.Camera(),
    was = renderer.getRenderTarget();
  // the kind of target that has layers makes its own picture and forgets what it was told about it
  Object.assign(rt.texture, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 4,
  });
  q.frustumCulled = false;
  sc.add(q);
  for (let l = 0; l < 4; l++) {
    m.uniforms.uLayer.value = l;
    m.uniforms.uPass.value = 0;
    m.uniforms.uSrc.value = null;
    renderer.setRenderTarget(tmp);
    renderer.render(sc, cam);
    m.uniforms.uPass.value = 1;
    m.uniforms.uSrc.value = tmp.texture;
    renderer.setRenderTarget(rt, l);
    renderer.render(sc, cam);
  }
  renderer.setRenderTarget(was);
  tmp.dispose();
  m.dispose();
  return rt.texture;
}

const MOST = 6, // of them made at once
  SEEN = 700; // km: lava is drawn this near

/** B: the world */
export function makeVolcano(B) {
  const g = B.ground;
  if (VOLCANO_OFF || RELIEF_OLD || (B.first && LAND_OLD) || !g.volc || !(B.first || B.name === 'venus' || B.name === 'exo')) return null;
  const GU = g.U,
    { Jobs } = g,
    v = value => ({ value }),
    U = {
      uSun: GU.uSun,
      uTime: GU.uTime,
      uLit: GU.uLit,
      uRed: GU.uRed,
      uOcc: GU.uOcc,
      tNz: GU.tNz,
      tDet: v(null),
      uMid: v(new V3()),
      uK: v(1),
      uRel: v(new V3()),
    },
    material = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    }),
    live = new Map(); // number of the volcano: { v, mesh, ends, lake, mid }
  let all = [],
    listed = -1;
  /** where they stand; on a world of another sun they are others each time */
  const list = () => {
    listed = g.volc.ver;
    for (const o of [...live.values()]) drop(o);
    all = g.volc.list.map(q => ({ v: q, up: new V3(...q.up), d: 1e9 }));
    ver = -1;
  };
  const plumes = makePlumes(B);
  let asked = false,
    ver = -1;
  const take = (s, p) => {
    asked = false;
    if (!all.includes(s)) return; // the world has been painted anew meanwhile
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p.pos, 3));
    geo.setAttribute('lav', new THREE.BufferAttribute(p.lav, 4));
    geo.setAttribute('kin', new THREE.BufferAttribute(p.kin, 3));
    geo.setIndex(new THREE.BufferAttribute(p.idx, 1));
    const mesh = new THREE.Mesh(geo, material),
      mid = s.up.clone().multiplyScalar(R),
      o = { ...s, s, mesh, mid, ends: p.ends, lake: p.lake, k: 0 };
    mesh.renderOrder = -5.5;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.onBeforeRender = () => {
      U.uMid.value.copy(mid);
      U.uK.value = o.k;
      U.uRel.value.copy(mesh.position);
      material.uniformsNeedUpdate = true;
    };
    g.group.add(mesh);
    live.set(s.v.i, o);
  };
  const drop = o => {
    g.group.remove(o.mesh);
    o.mesh.geometry.dispose();
    live.delete(o.v.i);
  };
  // no lava where the mountain is no longer what it was
  const whole = s => !s.hit;
  const look = () => {
    ver = B.Deform.version;
    for (const s of all) {
      const u = s.up;
      s.hit = B.Deform.list.some(
        c => c.r > 0.3 && Math.acos(Math.min(1, c.x * u.x + c.y * u.y + c.z * u.z)) * R < c.r * 1.6 + s.v.base * 0.55,
      );
    }
  };
  return {
    material,
    plumes,
    live,
    get all() {
      return all;
    },
    warm(r) {
      if (!U.tDet.value) U.tDet.value = bake(r);
    },
    update(dt, r) {
      const eye = B.eye,
        l = eye.length(),
        ok = B.state.phase === 'alive' && !B.cut && !B.Deform.melted && (!B.first || (g.land && g.land.on));
      if (ok && listed !== g.volc.ver) list();
      if (!ok || l - R > 9000) {
        for (const o of live.values()) o.mesh.visible = false;
        plumes.update(dt, [], live);
        return;
      }
      if (ver !== B.Deform.version) look();
      for (const s of all) s.d = Math.hypot(eye.x - s.up.x * R, eye.y - s.up.y * R, eye.z - s.up.z * R);
      const work = all
        .filter(s => s.v.does > 1 && s.d < 9000)
        .sort((a, b) => a.d - b.d)
        .slice(0, 4);
      const near = all.filter(s => s.v.does && whole(s) && s.d < 2600).sort((a, b) => a.d - b.d);
      for (let i = 0; i < 4; i++) {
        const s = work[i];
        if (s) GU.uVo.value[i].set(s.up.x, s.up.y, s.up.z, s.v.base * (s.v.does > 2 ? 0.8 : 0.5));
        else GU.uVo.value[i].w = 0;
      }
      const want = near.filter(s => s.v.does > 1 && s.d < SEEN).slice(0, MOST);
      if (want.length && !U.tDet.value) U.tDet.value = bake(r);
      const next = want.find(s => !live.has(s.v.i));
      if (next && !asked) {
        asked = true;
        if (Jobs.on)
          Jobs.run(
            'lava',
            next.v.i,
            p => take(next, p),
            () => (asked = false),
          );
        else take(next, g.lava(next.v.i));
      }
      for (const o of [...live.values()]) {
        const on = whole(o.s) && o.s.d < SEEN;
        o.k += Math.max(-dt * 1.2, Math.min(dt * 1.2, (on ? 1 : 0) - o.k));
        if (B.still) o.k = on ? 1 : 0;
        o.mesh.visible = o.k > 0.002;
        if (!on && o.k <= 0 && live.size > MOST) {
          drop(o);
          continue;
        }
        o.mesh.position.subVectors(o.mid, eye);
        o.mesh.updateMatrix();
        o.mesh.matrixWorldNeedsUpdate = true;
      }
      plumes.update(dt, near, live);
    },
  };
}
