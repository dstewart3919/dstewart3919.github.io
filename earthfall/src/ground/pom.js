/* Rock materials with parallax occlusion, taken from rock-smasher.

   assets/rock.webp holds eight of rock-smasher's own materials (js/texworker.js, baked with the Parallax
   Texture Generator library): albedo in RGB and height in alpha, one 512 x 512 layer each.
     0 magma crust (cracked plates over molten rock)   4 obsidian
     1 magma veins in obsidian                          5 vesicular basalt
     2 iron meteorite                                   6 breccia
     3 gold                                             7 gabbro
   ROCK_GLSL is the shader side. rock() is rock-smasher's parallax core (layer march, bisection to the hit,
   soft self-shadow, fade with distance), run on the one plane the face mostly lies in. rockLit() lights the
   result: rough stone, glass-sharp obsidian, metal, and molten cracks that give light of their own. Highlights
   and molten rock are well above 1, so the bloom pass picks them up as sparkles and glow. */
import * as THREE from 'three';
import { MOBILE, swap } from '../engine/world.js';

export const ROCK = { magma: 0, veins: 1, iron: 2, gold: 3, obsidian: 4, basalt: 5, breccia: 6, gabbro: 7 };
export const tRock = { value: null };

{
  // a 1 x 1 stand-in until the picture is in
  const t = new THREE.DataArrayTexture(new Uint8Array(8 * 4).fill(90), 1, 1, 8);
  t.needsUpdate = true;
  tRock.value = t;
  const im = new Image();
  im.onload = () => {
    const s = im.naturalWidth,
      layers = im.naturalHeight / s,
      cv = document.createElement('canvas');
    cv.width = s;
    cv.height = im.naturalHeight;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    const px = g.getImageData(0, 0, s, im.naturalHeight).data;
    const a = new THREE.DataArrayTexture(new Uint8Array(px.buffer), s, s, layers);
    a.format = THREE.RGBAFormat;
    a.wrapS = a.wrapT = THREE.RepeatWrapping;
    a.minFilter = THREE.LinearMipmapLinearFilter;
    a.magFilter = THREE.LinearFilter;
    a.generateMipmaps = true;
    a.anisotropy = 4;
    a.needsUpdate = true;
    tRock.value = a;
  };
  im.src = 'assets/rock.webp';
}

export const ROCK_GLSL = `
uniform highp sampler2DArray tRock;
float gEm=0.0;                       // light given off at this pixel (brightest channel). Written as alpha = 1 + gEm: post.js turns it into light shafts
void emit(inout vec3 c, vec3 e){ c+=e; gEm+=max(e.r,max(e.g,e.b)); }
struct Rk { vec3 alb; vec3 n; float h; float sh; float hot; float spark; };
#ifndef ROCK_SHADE
#define ROCK_SHADE true // the comet does without the shade inside its stone: it moved 0.07% of the pixels and cost an eighth of its time (v99)
#endif
#define RKH(q) textureGrad(tRock,vec3(q,layer),gx,gy).a
// p, n, V, L in one space (unit n, V, L). tile = repeats per unit of p. depth = relief as a share of one repeat.
Rk rkMat(vec3 p, vec3 n, vec3 V, vec3 L, float layer, float tile, float depth){
  vec3 a=abs(n), T, B, Nx; vec2 uv;
  if(a.x>=a.y && a.x>=a.z){ Nx=vec3(sign(n.x),0.0,0.0); T=vec3(0.0,1.0,0.0); B=vec3(0.0,0.0,1.0); uv=p.yz; }
  else if(a.y>=a.z){ Nx=vec3(0.0,sign(n.y),0.0); T=vec3(0.0,0.0,1.0); B=vec3(1.0,0.0,0.0); uv=p.zx; }
  else { Nx=vec3(0.0,0.0,sign(n.z)); T=vec3(1.0,0.0,0.0); B=vec3(0.0,1.0,0.0); uv=p.xy; }
  uv*=tile; vec2 gx=dFdx(uv), gy=dFdy(uv);
  float lod=log2(max(max(length(gx),length(gy)),1e-8)*512.0), fade=1.0-smoothstep(2.0,4.0,lod), D=depth*fade, rpx=D*512.0*exp2(-lod); // rpx: the relief's depth in pixels. Marching finer than that shows nothing
  vec3 Vt=vec3(dot(V,T),dot(V,B),max(dot(V,Nx),0.0)); vec2 c=uv;
  if(D>1e-4){
    float n_=max(2.0,mix(${MOBILE ? '9.0' : '16.0'},4.0,Vt.z)*mix(0.3,1.0,fade));
    n_=min(n_,max(2.0,ceil(rpx*1.2/max(Vt.z,0.3))));
    float ld=1.0/n_;
    vec2 dUV=Vt.xy/max(Vt.z,0.25)*D/n_;
    float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), cur=ld*jit*0.9;
    c-=dUV*jit*0.9;
    float d=1.0-RKH(c);                  // each pixel starts a little further in, so the steps never line up into grooves
    if(cur>=d){ c+=dUV*jit*0.9; cur=0.0; d=1.0-RKH(c); }
    for(int i=0;i<16;i++){ if(cur>=d || float(i)>=n_) break; c-=dUV; d=1.0-RKH(c); cur+=ld; }
    vec2 A=c+dUV, Bq=c; float ca=cur-ld, cb=cur;
    for(int k=0;k<3;k++){
      if(rpx<n_*exp2(float(k))*0.5) break;
      vec2 m=(A+Bq)*0.5;
      float cm=(ca+cb)*0.5;
      if(1.0-RKH(m)>cm){
        A=m;
        ca=cm;
      } else {
        Bq=m;
        cb=cm;
      }
    }
    c=(A+Bq)*0.5; }
  vec4 t=textureGrad(tRock,vec3(c,layer),gx,gy); Rk r; r.alb=pow(t.rgb,vec3(2.2)); r.h=t.a;
  r.n=n;
  if(fade>0.004){
    float e=1.5/512.0, hx=RKH(c+vec2(e,0.0))-RKH(c-vec2(e,0.0)), hy=RKH(c+vec2(0.0,e))-RKH(c-vec2(0.0,e)), k=depth/(2.0*e)*1.4*fade;
    r.n=normalize(n-(T*hx+B*hy)*k);
  }
  r.sh=1.0; vec3 Lt=vec3(dot(L,T),dot(L,B),dot(L,Nx));
  if(D>1e-4 && Lt.z>0.0 && ROCK_SHADE){ float dh=(1.0-t.a)/5.0, hh=t.a+dh, s=0.0; vec2 duv=Lt.xy/max(Lt.z,0.25)*D*dh, q=c+duv;
    for(int i=0;i<5;i++){ float df=RKH(q)-hh; if(df>0.0) s=max(s,df*7.0*(1.0-float(i)/5.0)); q+=duv; hh+=dh; } r.sh=1.0-clamp(s,0.0,1.0); }
  r.hot=smoothstep(0.22,0.6,t.r-t.b*1.3)*step(layer,1.5);                         // the bright orange parts of the lava materials are molten
  vec2 cell=floor(c*170.0); r.spark=fract(sin(dot(cell,vec2(127.1,311.7))+layer*7.0)*43758.5453);
  return r; }
// light it. heat 0..1: how molten the cracks still are. Returns HDR colour.
vec3 rockLit(Rk r, vec3 V, vec3 L, float layer, float heat, float amb){
  float metal=step(1.5,layer)*step(layer,3.5), gloss=layer<0.5?0.3:layer<1.5?0.85:layer<2.5?0.72:layer<3.5?0.8:layer<4.5?0.93:layer<5.5?0.18:layer<6.5?0.3:0.45;
  vec3 alb=mix(r.alb,vec3(0.10,0.055,0.018)*(0.6+0.8*r.h),r.hot*(1.0-heat));       // cracks that have gone cold: dull bronze, not orange paint
  float ndl=max(dot(r.n,L),0.0)*r.sh, pw=mix(8.0,260.0,gloss*gloss); vec3 H=normalize(L+V);
  float spec=pow(max(dot(r.n,H),0.0),pw)*(pw+8.0)/26.0*gloss*ndl;
  // glints: one grain in a dozen is a tiny mirror, and it flashes when it lines up with the sun
  vec3 tilt=vec3(fract(r.spark*17.3),fract(r.spark*71.9),fract(r.spark*33.7))-0.5;
  float glint=step(0.92-0.05*metal,r.spark)*pow(max(dot(normalize(r.n+tilt*0.55),H),0.0),420.0)*(18.0+60.0*gloss)*r.sh*step(0.0,dot(r.n,L))*(1.0-r.hot);
  vec3 F0=mix(vec3(0.045),r.alb,metal), refl=F0*(0.10+0.22*max(dot(reflect(-V,r.n),L)*0.5+0.5,0.0))*metal;   // metal is never plain black in shade
  vec3 col=alb*(1.0-0.8*metal)*(ndl*2.0+amb)+F0*(spec*2.0+glint)*(0.35+0.65*max(metal,gloss))+refl*(0.3+0.7*r.sh);
  emit(col,mix(vec3(1.5,0.3,0.03),vec3(5.0,2.6,0.6),r.hot*r.hot*heat)*r.hot*heat*(0.35+0.9*heat));                 // molten: bright enough to bloom
  return col; }
`;

// the same parallax march on the ground atlas (moss, cliff, snow, dunes, scoria, lava), for healthy ground close up
const from = ROCK_GLSL.indexOf('#define RKH'),
  to = ROCK_GLSL.indexOf('// light it. heat');

export const GROUND_POM_GLSL = swap(
  ROCK_GLSL.slice(from, to).replaceAll('RKH', 'GKH').replaceAll('tRock', 'tGround').replaceAll('rkMat(', 'gndMat('),
  'step(layer,1.5)',
  '0.0',
);
