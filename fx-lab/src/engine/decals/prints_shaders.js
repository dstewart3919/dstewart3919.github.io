/* Predator Engine · footprints: sizes, materials and the stamp, relax and ground shader code (decals/prints_shaders.js, split out of decals/ge_prints.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
const GE_PRINT_N = [512, 1024, 2048], GE_PRINT_L = [12, 16, 24], GE_PRINT_STEPS = [16, 24, 32];
/* how each ground takes a print (after the sandbox's materials). depth: metres for a walking boot | rim: height of the pushed-up ring (x depth) | edge: softness of the
   outline (m) | tread: how much sole pattern is kept | kick: material thrown forward at push-off | lumpy: rim noise | tan: steepest wall that stands after settling
   (0 = no slumping) | rate: how fast it slumps | settle: seconds it keeps settling | seep: how fast water fills deep prints */
const GE_PRINT_MAT = (() => {
  const m = {
    sand: { depth: .022, rim: .4, edge: .004, tread: .25, kick: .5, lumpy: .8, tan: .67, rate: .2, settle: 2.5, seep: 0 },
    wetSand: { depth: .02, rim: .55, edge: .0025, tread: .7, kick: .2, lumpy: .35, tan: 0, rate: 0, settle: 0, seep: 0 },
    snow: { depth: .07, rim: .07, edge: .0012, tread: .9, kick: .35, lumpy: 1, tan: 0, rate: 0, settle: 0, seep: 0 },
    mud: { depth: .04, rim: .8, edge: .0025, tread: .75, kick: .1, lumpy: .25, tan: .9, rate: .06, settle: 7, seep: .55 },
    dirt: { depth: .008, rim: .5, edge: .003, tread: .6, kick: .45, lumpy: 1, tan: 1, rate: .15, settle: 1.6, seep: 0 },
    grass: { depth: .004, rim: .15, edge: .004, tread: .2, kick: .1, lumpy: 1, tan: 0, rate: 0, settle: 0, seep: 0 }
  };
  m.seabed = { ...m.wetSand };
  m.shore = { ...m.wetSand, settle: 5, seep: .3 }; /* shore: the wet band by the water's edge, where water seeps back into a print */
  m.dune = { ...m.sand, depth: .012 };
  m.litter = { ...m.grass, depth: .007, rim: .3 };
  m.wetGrass = { ...m.grass, depth: .007 };
  m.swamp = { ...m.mud, depth: .05 };
  for (const k in m)
    m[k].name = k;
  return m;
})();
/* painted ground ids (GE_LAYERS) to the ground they print like; anything not listed (rock, ice, scree, roads, shore rock) takes no print */
const GE_PRINT_ID = { 1: 'beach', 2: 'grass', 3: 'litter', 5: 'snow', 6: 'dirtmud', 7: 'wetSand', 8: 'grass', 9: 'grass', 10: 'litter', 11: 'swamp', 12: 'grass', 13: 'litter', 14: 'desert', 16: 'wetSand', 18: 'dirt', 19: 'soil', 21: 'soil', 24: 'dune' };
/* the passes draw one quad per print rectangle (texels x0, y0, x1, y1 in uR), all in one instanced draw */
const GE_PRINT_VS = `#version 300 es
precision highp float; uniform vec4 uR[32]; uniform float uN; out vec2 vUv;
void main(){ vec4 r=uR[gl_InstanceID]; int v=gl_VertexID; vec2 c=vec2((v==1||v==2||v==4)?r.z:r.x,(v==2||v==4||v==5)?r.w:r.y); vUv=c/uN; gl_Position=vec4(c/uN*2.-1.,0.,1.); }`;
/* stamp: up to 16 prints a pass. sA = x, z (m), angle, length (m) | sB = shape (0 groove, 1 boot, 2 paw), depth (m), side, lumps | sC = rim, edge (m), tread kept, kick */
const GE_PRINT_STAMP = `out vec4 o; uniform sampler2D uPrev; uniform vec4 sA[16],sB[16],sC[16],uWin; uniform int uCount;
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float sdE(vec2 p,vec2 c,vec2 r){ p-=c; return (length(p/r)-1.)*min(r.x,r.y); }
  /* x: signed distance to the outline (m), y: depth multiplier (the sole's shape, tread lugs) */
  vec2 shape(int type,vec2 q,float S,float side,float treadK){
    if(type==0){ float r=length(q), R=.5*S; return vec2(r-R,sqrt(max(0.,1.-r*r/(R*R)))); }   /* a ball's groove: round bottomed */
    if(type==1){ vec2 p=vec2(q.x*side,q.y);   /* boot: forefoot, arch, heel; +x is the outer side */
      float d=min(min(sdE(p,vec2(.01,.17)*S,vec2(.195,.31)*S),sdE(p,vec2(0.,-.31)*S,vec2(.165,.19)*S)),sdE(p,vec2(.035,-.08)*S,vec2(.13,.24)*S));
      float u=p.x/S, v=p.y/S, lug; if(v>-.12){ float t=fract(v*13.+abs(u)*5.); lug=smoothstep(.12,.22,t)*smoothstep(.62,.52,t); } else { float t=fract(v*11.); lug=smoothstep(.15,.25,t)*smoothstep(.65,.55,t); }
      float w=.82+.18*max(exp(-pow((v+.31)/.12,2.)),exp(-pow((v-.12)/.14,2.)));   /* heel strike and push-off press deepest */
      return vec2(d,w*(1.-treadK*.45*(1.-lug))); }
    if(type>=3){ float r=length(q), R=.5*S; if(type>=4) r*=1.+.4*(vnoise(q/S*5.+side*3.)-.5); return vec2(r-R,type==3?sqrt(max(0.,1.-r*r/(R*R))):1.); }   /* v181 unified stamps: 3 droplet (round dent), 4 crater chunk, 5 wet or scorch spot (ragged round) */
    vec2 p=vec2(q.x*side,q.y); float pad=sdE(p,vec2(0.,-.16)*S,vec2(.3,.25)*S);   /* paw: pad, four toes */
    float toes=min(min(sdE(p,vec2(.33,.14)*S,vec2(.11,.14)*S),sdE(p,vec2(-.33,.14)*S,vec2(.11,.14)*S)),min(sdE(p,vec2(.12,.33)*S,vec2(.11,.14)*S),sdE(p,vec2(-.12,.33)*S,vec2(.11,.14)*S)));
    float d=min(pad,toes); return vec2(d,(d==pad?.9:1.)*(.75+.25*smoothstep(0.,-.06*S,d))); }
  void main(){ vec4 v=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0); float tx=uWin.z/uWin.w; vec2 p=uWin.xy+(gl_FragCoord.xy/uWin.w-.5)*uWin.z;
    for(int i=0;i<16;i++){ if(i>=uCount) break; vec4 A=sA[i], B=sB[i], C=sC[i]; int type=int(B.x+.5); vec2 d=p-A.xy; float S=A.w, depth=B.y;
      if(dot(d,d)>pow(S*.75+depth*2.+.06,2.)) continue;
      float ca=cos(A.z), sa=sin(A.z); vec2 q=vec2(d.x*ca-d.y*sa,d.x*sa+d.y*ca);   /* x = across the line of travel, y = forward */
#ifdef GS_UNI
      if(type>=3){ vec2 sh3=shape(type,q,S,A.z,0.); float es3=max(C.y,tx*.6), m3=smoothstep(es3,-es3*.5,sh3.x), wv=B.z;   /* unified stamp map (groundstate/): sB.z = wetness it leaves (-1..0 = scorch) */
        if(type==3){ v.r=mix(v.r,min(v.r,-depth*sh3.y),m3); if(sh3.x>0.){ float x3=sh3.x/max(tx*1.5,.25*S); v.r+=C.x*depth*smoothstep(0.,.3,x3)*(1.-smoothstep(.3,1.3,x3)); } }
        if(type==4){ float l1=vnoise(p*min(40.,.25/tx)+A.z), l2=vnoise(p*min(110.,.6/tx)-A.z); v.r=mix(v.r,v.r*.3+((l1-.45)*1.6+(l2-.5)*.7)*depth,m3*.85); v.g*=1.-m3; }   /* churned, lumpy ground */
        if(type==5&&wv>0.) m3*=smoothstep(.3,.6,vnoise(p*min(45.,.5/tx)+A.z*7.));   /* spray lands in specks */
        if(wv>0.) v.b=max(v.b,wv*m3); else if(wv<0.) v.b=min(v.b,wv*m3*(.75+.5*vnoise(p*min(20.,.2/tx))));
        continue; }
#endif
      vec2 sh=shape(type,q,S,B.z,C.z); float es=max(C.y,tx*.6), mask=smoothstep(es,-es*.5,sh.x);
      v.r=mix(v.r,min(v.r,-depth*sh.y),mask);   /* a press never lifts ground that is already deeper */
      v.g=max(v.g,mask); v.a*=1.-mask;
#ifndef GS_UNI
      v.b*=1.-mask;
#endif
      if(sh.x>0.){ float wf=type==0?1.:(type==1?.38:.6), x=sh.x/max(tx*1.2,.9*depth+.06*S*wf), rp=smoothstep(0.,.3,x)*(1.-smoothstep(.3,1.3,x));   /* the ring of displaced ground */
        float lump=mix(1.,.5+vnoise(p*min(90.,.4/tx)),B.w), kick=type>0?1.+C.w*2.*smoothstep(.25*S,.55*S,q.y)*vnoise(p*min(150.,.6/tx)):1.;
        float rh=C.x*depth*rp*lump*kick*(1.-v.g);
#ifdef GS_UNI
        float add=max(0.,rh-max(v.r,0.)); v.r+=add; } }   /* unified map: b holds wetness, so a rim only tops up to its own height */
#else
        float add=max(0.,rh-v.b); v.r+=add; v.b+=add; } }   /* rims from overlapping prints do not stack */
#endif
    o=v; }`;
/* settling: walls steeper than the ground can hold slump onto their neighbours (material is conserved); water seeps into prints deeper than about a centimetre */
const GE_PRINT_RELAX = `out vec4 o; uniform sampler2D uPrev; uniform vec4 uRx;   /* steepest step between texels (m), rate, seep this pass, slump on/off */
  float ex(float hn,float h,float t){ float d=hn-h; return sign(d)*max(abs(d)-t,0.); }
  float F(ivec2 p){ return texelFetch(uPrev,clamp(p,ivec2(0),textureSize(uPrev,0)-1),0).r; }
  void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(uPrev,ip,0);
    if(uRx.w>.5){ float h=c.r, t=uRx.x, t2=t*1.41421;
      float s=ex(F(ip+ivec2(1,0)),h,t)+ex(F(ip-ivec2(1,0)),h,t)+ex(F(ip+ivec2(0,1)),h,t)+ex(F(ip-ivec2(0,1)),h,t);
      float sd=ex(F(ip+ivec2(1,1)),h,t2)+ex(F(ip-ivec2(1,1)),h,t2)+ex(F(ip+ivec2(1,-1)),h,t2)+ex(F(ip+ivec2(-1,1)),h,t2);
      c.r=h+uRx.y*(s+.5*sd); }
    if(uRx.z>0.) c.a=clamp(c.a+uRx.z*smoothstep(-.006,-.014,c.r),0.,1.);
    o=c; }`;
/* the terrain's part (ge_core.js): uniforms, and the march near the camera. uPrO = window origin x, z, size (m), texel (m) | uPrH = top and bottom of the print
   layer (m), most march steps, fade distance (m) | uPrM = 32 x 32 bits: cells that hold a print (one cell either side), so bare ground skips all of it */
const GE_PRINT_FS = `
#ifdef GE_PRINTS
uniform sampler2D uPr; uniform vec4 uPrO,uPrH; uniform uvec4 uPrM[8]; uniform float uPrU,uPrS; float prK=0.;   /* uPrU 1: the unified stamp map (b = wetness, below 0 scorch) */
float prH(vec2 xz){ return textureLod(uPr,(xz-uPrO.xy)/uPrO.z+.5,0.).r*prK; }
bool prOcc(vec2 xz){ vec2 q=((xz-uPrO.xy)/uPrO.z+.5)*32.; if(q.x<0.||q.y<0.||q.x>=32.||q.y>=32.) return false; ivec2 c=ivec2(q); uint w=uPrM[c.y>>2][c.y&3]; return ((w>>uint(c.x))&1u)!=0u; }
#endif
`;
/* in main, after the ground's colour, roughness, normal and wetness are known: find where the view ray meets the pressed ground (the local ground plane plus the
   map's height), then shade from there: the print's own normal, pressed and deep tints (damp sand, blue-grey snow, wet mud), the cavity shade, water seeped into
   deep prints, and a short march toward the sun so a low sun fills the hollow with shadow */
const GE_PRINT_MAIN = `
float prS=1., prW=0.;
#ifdef GE_PRINTS
if(dist<uPrH.w&&prOcc(vP.xz)){ vec2 pq=(vP.xz-uPrO.xy)/uPrO.z; prK=(1.-smoothstep(uPrH.w*.55,uPrH.w,dist))*(1.-smoothstep(.42,.49,max(abs(pq.x),abs(pq.y))));
  if(prK>.002){ vec2 g=-gN.xz/max(gN.y,.25); float vy=min(V.y-dot(g,V.xz),-.03), top=uPrH.x*prK, bot=uPrH.y*prK, px=max(length(gDx),length(gDy)), sl=max(uPrO.w*.7,px*.8);
    float t0=max(top/vy,-.97*dist), t1=bot/vy, ns=clamp(ceil(length(V.xz)*(t1-t0)/sl),3.,uPrH.z), st=(t1-t0)/ns, ta=t0, da=t0*vy-prH(vP.xz+V.xz*t0), tb=ta, db=da, th=t0;
    if(da>0.){ for(int i=0;i<48;i++){ if(float(i)>=ns) break; tb=ta+st; db=tb*vy-prH(vP.xz+V.xz*tb); if(db<=0.) break; ta=tb; da=db; }
      for(int k=0;k<4;k++){ float tm=mix(ta,tb,da/max(da-db,1e-7)), dm=tm*vy-prH(vP.xz+V.xz*tm); if(dm>0.){ ta=tm; da=dm; } else { tb=tm; db=dm; } }
      th=mix(ta,tb,da/max(da-db,1e-7)); }
    vec2 hx=vP.xz+V.xz*th, hu=(hx-uPrO.xy)/uPrO.z+.5; float tu=uPrO.w/uPrO.z; vec4 dv=textureLod(uPr,hu,0.); dv.r*=prK;
    vec2 dH=vec2(textureLod(uPr,hu+vec2(tu,0.),0.).r-textureLod(uPr,hu-vec2(tu,0.),0.).r,textureLod(uPr,hu+vec2(0.,tu),0.).r-textureLod(uPr,hu-vec2(0.,tu),0.).r)*prK/(2.*uPrO.w);
    float dc=(textureLod(uPr,hu+vec2(2.*tu,0.),0.).r+textureLod(uPr,hu-vec2(2.*tu,0.),0.).r+textureLod(uPr,hu+vec2(0.,2.*tu),0.).r+textureLod(uPr,hu-vec2(0.,2.*tu),0.).r)*.25*prK;
    n=normalize(n/max(n.y,.25)-vec3(dH.x,0.,dH.y)*(.5+.5*uPrS));
    float lum=dot(col,vec3(.2126,.7152,.0722)), cmx=max(col.r,max(col.g,col.b)), sat=(cmx-min(col.r,min(col.g,col.b)))/max(cmx,1e-4), snw=smoothstep(.22,.45,lum)*(1.-smoothstep(.12,.3,sat));
    float comp=clamp(dv.g,0.,1.)*prK, dp=smoothstep(0.,mix(.03,.09,snw),-dv.r);   /* pressed ground: packed (and on a wet shore, squeezed wet); deeper: damper sand, wetter mud, blue snow */
    col*=pow(mix(vec3(1.),mix(mix(vec3(.84,.8,.76),vec3(.72,.68,.64),wet),vec3(.8,.86,.97),snw),comp)*mix(vec3(1.),mix(vec3(.72,.65,.58),vec3(.6,.8,1.),snw),dp)*clamp(1.+9.*(dv.r-dc),.45,1.),vec3(uPrS));   /* uPrS (setting printShow): how strongly a print shows, 1 = as before v189 */
    ro=mix(ro,mix(mix(.85,.4,snw),.3,wet),comp);
    if(uPrU>.5){ float sw=clamp(dv.b,0.,1.)*prK*(1.-wet), sc=clamp(-dv.b,0.,1.)*prK; col*=(1.-.42*sw)*mix(vec3(1.),vec3(.2,.18,.17),sc); ro=mix(mix(ro,.12,sw),.95,sc); wet=max(wet,sw); }   /* stamped wetness (droplets, spray) and scorch */
    float wl=-.016+.01*dv.a; prW=smoothstep(.1,.5,dv.a)*smoothstep(0.,.002,wl-dv.r)*prK;
    if(prW>0.){ n=normalize(mix(n,gN,prW*.92)); ro=mix(ro,.03,prW); col=mix(col,col*.55,prW); }
    float hh=th*vy, Ln=uSunL.y-dot(g,uSunL.xz);
    if(Ln>.02&&top>hh){ float tm=(top-hh)/Ln, s=1., ts=.004; for(int i=0;i<10;i++){ if(ts>tm) break; float d=hh+Ln*ts-prH(hx+uSunL.xz*ts); if(d<0.){ s=0.; break; } s=min(s,12.*d/ts); ts+=max(.006,ts*.35); } prS=clamp(s,0.,1.); } } }
#endif
`;
