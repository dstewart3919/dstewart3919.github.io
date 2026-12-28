/* What the things of a world's destruction are made of: glows, beams, falling rocks, the disc round a black hole, and
   the pieces of a broken world. */
import * as THREE from 'three';
import { R, MOBILE, V3, sunDir, flat, swap, LOG_PARS_V, LOG_V, LOG_PARS_F, LOG_F, GLOW, LATE, V4 } from '../engine/world.js';
import { S as SHADE, SHADE_V, SHADE_F } from '../engine/shadow.js';
import { ROCK_GLSL, tRock } from '../ground/pom.js';
import { generateRock } from '../vendor/rock-smasher/js/rock.js';

export const SUNW = { value: sunDir }; // for things that turn: their shaders take the light into their own frame

export const glow = (r, g, b) =>
  new THREE.ShaderMaterial({
    userData: { late: true },
    uniforms: { ...LATE.U, uK: { value: 1 }, uCol: { value: new V3(r, g, b) } },
    transparent: true,
    depthWrite: false,
    ...GLOW,
    side: THREE.DoubleSide,
    vertexShader:
      LOG_PARS_V +
      `
varying vec2 vUv;
varying vec3 vN, vV;
void main(){
vUv=uv;
vN=normalMatrix*normal;
vec4 mv=modelViewMatrix*vec4(position,1.0);
vV=-mv.xyz;
gl_Position=projectionMatrix*mv;` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `
uniform highp sampler2D tSceneD;
uniform vec3 uSceneP;
uniform float uK;
uniform vec3 uCol;
varying vec2 vUv;
varying vec3 vN, vV;
void main(){` +
      LOG_F +
      `
 if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
 float f=pow(abs(dot(normalize(vN),normalize(vV))),1.5);
 gl_FragColor=vec4(uCol*uK*f,1.0);
 }`,
  });

/** a beam: a white-hot core in a coloured sheath. It covers what is behind it instead of only adding light, so it
    looks the same over black space, bright cloud and burning ground. BEAM_W: the sheath is this much wider than the
    core */
export const BEAM_W = 3.4,
  beamGeo = new THREE.CylinderGeometry(BEAM_W, BEAM_W, 1, 28, 1, true);

export const beamMat = (r, g, b) =>
  new THREE.ShaderMaterial({
    userData: { late: true },
    uniforms: { ...LATE.U, uK: { value: 1 }, uCol: { value: new V3(r, g, b) }, uTm: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    vertexShader:
      LOG_PARS_V +
      `
varying vec3 vN, vV, vA;
void main(){
vN=normalMatrix*normal;
vA=(modelViewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz;
vec4 mv=modelViewMatrix*vec4(position,1.0);
vV=-mv.xyz;
gl_Position=projectionMatrix*mv;` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `uniform highp sampler2D tSceneD; uniform vec3 uSceneP; uniform float uK; uniform vec3 uCol; varying vec3 vN, vV, vA; void main(){ ` +
      LOG_F +
      ` if(uSceneP.z>0.5 && gl_FragDepth>texture2D(tSceneD,gl_FragCoord.xy*uSceneP.xy).r) discard;
  vec3 A=normalize(vA), V=normalize(vV-A*dot(vV,A));
  float f=clamp(dot(normalize(vN),V),0.0,1.0), x=sqrt(1.0-f*f);          // x: how far off the axis, 0 to 1
  float k=min(uK,1.6), core=1.0-smoothstep(${(0.62 / 3.4).toFixed(3)},${(1.25 / 3.4).toFixed(3)},x), sheath=pow(1.0-x,1.7)*0.88*min(k,1.0);
  vec3 hue=uCol/max(uCol.r,max(uCol.g,uCol.b));
  vec3 c=hue*sheath*1.35;
  float a=sheath;
  float ca=core*min(k,1.0);
  c=mix(c,mix(mix(hue,vec3(1.0),0.30)*1.5,mix(hue,vec3(1.0),0.85)*2.3,1.0-smoothstep(0.0,0.24,x))*(0.7+0.4*k),ca);
  a=mix(a,1.0,ca);
  gl_FragColor=vec4(c,a);
  }`,
  });

// meteors and asteroids: rock-smasher's boulder generator for the shape, parallax-tool rock for the surface
export const makeRockMat = () =>
  new THREE.ShaderMaterial({
    uniforms: { tRock, uSun: SUNW, uHot: { value: 0 }, uKind: { value: 5 }, uVel: { value: new V3(0, 0, 1) } },
    vertexShader:
      LOG_PARS_V +
      `
uniform vec3 uSun;
varying vec3 vO, vNo, vN, vVo, vLo;
void main(){
vO=position;
vNo=normal;
mat3 M3=mat3(modelMatrix);
vN=M3*normal;
vVo=(cameraPosition-(modelMatrix*vec4(position,1.0)).xyz)*M3;
vLo=uSun*M3;
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      ROCK_GLSL +
      `uniform vec3 uVel; uniform float uHot, uKind; varying vec3 vO, vNo, vN, vVo, vLo;
void main(){ ` +
      LOG_F +
      `
 vec3 Vo=normalize(vVo), Lo=normalize(vLo);
 Rk rk=rkMat(vO,normalize(vNo),Vo,Lo,uKind,0.75,0.075); // rock-smasher material with parallax (pom.js)
float lead=max(dot(normalize(vN),normalize(uVel)),0.0);                       // the face ploughing through the air glows
vec3 col=rockLit(rk,Vo,Lo,uKind,clamp(0.35+uHot,0.0,1.0),0.12)+mix(vec3(2.5,0.5,0.06),vec3(4.0,2.4,1.0),lead)*pow(lead,1.5)*uHot*(0.5+0.9*(1.0-rk.h));
gl_FragColor=vec4(col,1.0); }`,
  });

const rockGeos = [];

export function rockGeo() {
  if (!rockGeos.length)
    for (let i = 0; i < 4; i++) {
      const g = generateRock({
        form: 'boulder',
        curve: 1,
        seed: 11 + i * 37,
        size: 2,
        detail: MOBILE ? 14 : 20,
        facets: 8 + i * 2,
        cut: 0.55,
        sharp: 0.7,
        lumps: 0.4,
        rough: 0.45,
        elong: 0.15 + 0.12 * i,
        flat: 0.15,
      });
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.BufferAttribute(g.position, 3));
      b.setAttribute('normal', new THREE.BufferAttribute(g.normal, 3));
      b.setIndex(new THREE.BufferAttribute(g.index, 1));
      rockGeos.push(b);
    }
  return rockGeos[(Math.random() * rockGeos.length) | 0];
}

// the glowing disc of matter falling into a black hole
export const makeDiskMat = () =>
  new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    transparent: true,
    depthWrite: false,
    ...GLOW,
    side: THREE.DoubleSide,
    vertexShader:
      LOG_PARS_V +
      `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); ` +
      LOG_V +
      `}`,
    fragmentShader:
      LOG_PARS_F +
      `uniform float uT; varying vec2 vP; void main(){ ` +
      LOG_F +
      ` float r=length(vP), a=atan(vP.y,vP.x)+uT*2.2/(r*r+0.12)*0.35+log(r)*3.0, k=(r-0.42)/0.58, s=0.55+0.25*sin(a*3.0+r*20.0)+0.2*sin(a*5.0-r*47.0);
  gl_FragColor=vec4(mix(vec3(3.6,2.6,1.7),vec3(1.6,0.35,0.05),smoothstep(0.0,0.6,k))*s*smoothstep(0.0,0.08,k)*pow(1.0-k,1.6),1.0); }`,
  });

/** the pieces of a broken world: their outside is the ground's own shader, their inside layered rock. chunkQuick is
    the same without what only a holed or half-eaten piece needs */
export function makeChunkMats(Earth) {
  const chunkMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      ...Earth.U,
      ...SHADE,
      tRock,
      uSunW: SUNW, // in the open, not in the world's own frame: a piece is turned back from there
      uOff: { value: new V3() },
      uCrack: { value: 1 },
      uHot: { value: 1 },
      uWarm: { value: 1 },
      uSkinCool: { value: 0 },
      uGone: { value: 0 },
      uGoneHot: { value: 0 },
      uGoneD: { value: V4() },
    },
    vertexShader:
      LOG_PARS_V +
      SHADE_V +
      `
attribute float aSkin, aBurn, aTall;
attribute vec3 aQ;
uniform vec3 uSunW;
varying vec2 vUv;
varying vec3 vQ, vNo, vVo, vLo;
varying float vSkin, vBurn, vTall;
void main(){
  vTall=aTall;
  vUv=uv;
  vSkin=aSkin;
  vBurn=aBurn;
  mat3 M3=mat3(modelMatrix);
  vNo=normal;
  vec4 wp4=modelMatrix*vec4(position,1.0);
  vSh=(uShM*wp4).xyz;
  vVo=(cameraPosition-wp4.xyz)*M3;
  vLo=uSunW*M3;
  vQ=aQ;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);` +
      LOG_V +
      `}`,
    // The outside of a piece is drawn by the very shader that drew the ground (Earth.GROUND_GLSL), from the same textures,
    // fire, scars and depth of damage, so nothing changes when the planet comes apart. A piece turns, so the light is
    // turned into its own space: gSun stands in for uSun.
    fragmentShader:
      LOG_PARS_F +
      swap(swap(Earth.GROUND_GLSL, 'uniform vec3 uSun, uOff;', 'uniform vec3 uOff; vec3 gSun;'), /\buSun\b/g, 'gSun') +
      `
` +
      SHADE_F +
      `
uniform float uHot, uWarm, uSkinCool, uGone, uGoneHot;
uniform vec4 uGoneD; // uGone: how much of this piece has been eaten, 0 to 1. uGoneD: which side goes first (doom)
void worn(inout vec3 c, inout float g, float rim){
  vec3 e=vec3(4.5,1.35,0.18)*rim*rim*uGoneHot;
  c=mix(c,vec3(0.17,0.14,0.12)*(0.25+max(c.g,0.0)*2.0),rim*0.6*(1.0-uGoneHot))+e;
  g+=e.r;
}
varying vec2 vUv;
varying vec3 vQ, vNo, vVo, vLo;
varying float vSkin, vBurn, vTall; // vTall: how far out the ground stands there (the comet; 1 elsewhere)
void main(){ if(bored(vQ*(${R}.0*vTall))) discard;
  float rim=0.0;
  if(uGone>0.0){
    float k=0.62*(0.6*vno(vQ*11.0)+0.4*vno(vQ*34.0))+0.38*(0.5-0.5*clamp(dot(vQ,uGoneD.xyz)-uGoneD.w,-1.0,1.0)), at=mix(0.06,0.93,uGone);
    if(k<at) discard;
    rim=smoothstep(0.085,0.0,k-at);
  }
  ` +
      LOG_F +
      ` gSun=normalize(vLo); gShade=sunShade();   /* holes drilled through the planet go through its pieces */
  if(vSkin>0.5){ vec3 up=normalize(vQ), Vs=normalize(vVo), Ns=normalize(vNo);
    // the burning skin sets, patch by patch, into a charred crust: glowing cracks between the plates at first, then cold
    float ck=smoothstep(0.0,0.17,uSkinCool*1.2-0.55*vno(up*5.0)-0.40*vno(up*19.0)); /* narrow, as where it turns both skins are worked out */
    vec3 c=vec3(0.0);
    float g=0.0;
    if(ck<0.996){
      c=shadeGround(vUv,Ns,up,vQ*(${R}.0*vTall),(vTall-1.0)*${R}.0,length(vVo),Vs,max(vSkin-1.0,0.0)*${R}.0,clamp(vBurn,0.0,1.0));
      g=gEm;
    }
    if(ck>0.004){
      gEm=0.0;
      Rk rk=rkMat(vQ,Ns,Vs,gSun,0.0,3.1,0.085);
      rk.sh*=gShade;
      rk.alb*=mix(1.0,0.45+0.5*vno(up*11.0),1.0-rk.hot);
      float ht=clamp(1.25-uSkinCool*1.45+0.35*(vno(up*7.0)-0.5),0.0,1.0)*(1.0-smoothstep(0.86,1.0,uSkinCool));
      vec3 k=rockLit(rk,Vs,gSun,0.0,ht,0.05);
      c=mix(c,k,ck);
      g=mix(g,gEm,ck);
    }
    if(rim>0.0) worn(c,g,rim); gl_FragColor=vec4(c,1.0+g); return; }
  // fracture faces: rock-smasher materials with parallax (pom.js), in layers by depth: broken crust, basalt, plates of
  // magma crust with molten cracks, and obsidian shot through with molten veins near the core. The cracks cool from white-orange to dull bronze.
  vec3 face=vec3(0.0);
  { float depth=1.0-length(vQ), nz=vno(vQ*7.0); vec3 Vo=normalize(vVo), Lo=normalize(vLo);
    float layer=depth>0.34+0.1*nz ? 1.0 : depth>0.10+0.08*nz ? 0.0 : depth>0.035+0.03*nz ? 5.0 : 6.0;
    Rk rk=rkMat(vQ,normalize(vNo),Vo,Lo,layer,2.6,0.095);
    rk.sh*=gShade;   // deep relief: it stands in for the triangles the piece does not have
    float heat=clamp(uHot*1.1+uWarm*smoothstep(0.08,0.4,depth),0.0,1.0);
    face=rockLit(rk,Vo,Lo,layer,heat,0.06)+vec3(1.5,0.32,0.04)*uHot*smoothstep(0.03,0.5,depth)*(0.05+1.5*pow(1.0-rk.h,2.5))*step(0.5,layer);
    }
    // heat stays in the hollows, so the relief shows
  if(uFrost.w>2.0){ // clear ice right through: deep blue inside, white where it is bruised, with flaws that hang in it at three depths
    vec3 n=normalize(vNo), Vo=normalize(vVo), Lo=normalize(vLo);
    float dp=1.0-length(vQ);
    vec3 rf=refract(-Vo,n,0.76);
    float f1=0.0;
    for(int i=0;i<4;i++){
      float fi=float(i);
      vec3 q=vQ+rf*(0.006+0.034*fi), dr=normalize(sin(vec3(1.7,3.1,5.3)*(fi+1.0)+vec3(0.0,1.0,2.0)));
      float br=vno(q*5.0+fi*7.0), s=abs(fract(dot(q,dr)*(5.0+3.0*fi)+(br-0.5)*0.9)-0.5), on=smoothstep(0.42,0.70,vno(q*(8.0+3.0*fi)+fi*3.0));
      f1+=(smoothstep(0.016,0.0,s)*0.95+0.16*smoothstep(0.22,0.0,s))*on*(1.0-0.20*fi);
    }
    // the flaws are flat, as they are in real ice
    vec3 nn=normalize(n+(vec3(vno(vQ*23.0),vno(vQ*23.0+7.0),vno(vQ*23.0+13.0))-0.5)*0.35);
    float sd=max(dot(nn,Lo),0.0)*gShade, back=pow(max(dot(-Vo,Lo),0.0),2.0), fr=pow(1.0-max(dot(nn,Vo),0.0),3.0), cl=vno(vQ*4.0);
    vec3 body=mix(vec3(0.020,0.085,0.135),vec3(0.16,0.42,0.52),cl*cl)*(1.0-0.45*smoothstep(0.1,0.5,dp));
    face=body*(0.08+1.25*sd+0.9*back*gShade)+vec3(0.72,0.88,0.96)*clamp(f1,0.0,1.4)*(0.05+0.95*sd+0.4*back*gShade)+vec3(1.0)*pow(max(dot(nn,normalize(Lo+Vo)),0.0),220.0)*1.5*gShade+vec3(0.35,0.55,0.70)*fr*(0.05+0.30*gShade);
    gEm=0.0;
    }
  if(rim>0.0) worn(face,gEm,rim); gl_FragColor=vec4(face,1.0+gEm); }`,
  });
  const chunkQuick = flat(chunkMat);
  // whole pieces, seen from outside: what is hidden is not shaded (world.js: FLAT_V)
  chunkQuick.fragmentShader = swap(chunkQuick.fragmentShader, /if\(bored\(vQ\*[^;]*;/, '');
  chunkQuick.fragmentShader = swap(chunkQuick.fragmentShader, /if\(uGone>0\.0\)\{\s*float k=[^}]*\}/, '');
  return { chunkMat, chunkQuick };
}
