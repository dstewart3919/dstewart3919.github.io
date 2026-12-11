/* =====================================================================
   129 — Wind Map: port of mapbox/webgl-wind (ISC © 2016 Mapbox), the technique behind
   Kanahiro/three-gpu-particle. 65k particles advected on the GPU through real NOAA GFS
   surface wind (4 time steps, blended), drawn as fading trails into a map-space texture,
   shown flat or wrapped on a globe.
   130 — Particle Liquid: a WebGL2 rewrite of what dgreenheck/threejs-particle-fluids
   (MIT © 2026 Daniel Greenheck) does with WebGPU compute. Simulation: GPU PIC/FLIP on a
   staggered (MAC) grid — particle→grid splat with additive point blending (27-node tent
   kernel, MRT), gravity + walls + moving paddle, divergence (with a density term against
   volume loss), Jacobi pressure, projection, grid→particle FLIP/PIC blend, RK2 advection.
   Surface: the library's renderer recipe — particles splatted (CIC) into a density field,
   blurred, sphere-traced in the container box; refraction of the scene behind, Beer–Lambert
   absorption along the refracted path, Fresnel reflection and a sharp key-light highlight;
   its default water appearance (#2a8fb0, attenuation 0.6, IOR 1.333).
   ===================================================================== */
const GPX={
  img(key,url,o={}){ GPX.cache=GPX.cache||{}; if(GPX.cache[key]) return GPX.cache[key]; const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,0,255]));
    const im=new Image(); im.onload=()=>{ gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,o.wrap??gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); }; im.src=url;
    return GPX.cache[key]={tex:t}; },
  mrt(w,h,n,f=FULL,filter=gl.NEAREST){ const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); const T=[];
    for(let i=0;i<n;i++){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D,0,f.internal,w,h,0,gl.RGBA,f.type,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0); T.push({tex:t}); }
    gl.drawBuffers(T.map((_,i)=>gl.COLOR_ATTACHMENT0+i)); gl.viewport(0,0,w,h); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
    return {fb,T,w,h,dispose(){ T.forEach(t=>gl.deleteTexture(t.tex)); gl.deleteFramebuffer(fb); }}; },
  upload(tex,w,h,arr){ gl.bindTexture(gl.TEXTURE_2D,tex); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,FULL.type,FULL.type===gl.FLOAT?arr:GP.toHalf(arr)); }
};
const MRT_HEAD=`${GP_HEAD}
  in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
  float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }`;

/* 129 — Wind Map */
const RGBA8={internal:gl.RGBA8,type:gl.UNSIGNED_BYTE};
const GpWind={ id:'gp_wind', name:'Wind Map', tag:'mapbox/webgl-wind port · GPU particle advection',
  blurb:'Real global surface wind (NOAA GFS, 20–22 Nov 2016) drives 65k GPU particles: each frame they are advected through the wind texture (bilinear, with the map\'s latitude distortion), randomly re-seeded so they never clump, and drawn as fading trails coloured by speed. The four 6-hour forecasts blend into each other so the weather evolves. Shown on a spinning globe or as the flat map; drag to turn the globe.',
  schema:{ Wind:{ count:{v:'65536',options:['16384','65536','262144'],label:'Particles',rebuild:1}, speedFactor:[.25,.05,1,.01,'Speed factor'], fade:[.996,.95,.999,.001,'Trail fade'], dropRate:[.003,0,.1,.001,'Drop rate'], dropBump:[.01,0,.2,.001,'Drop rate bump'], cycle:[24,0,120,1,'Weather cycle (s, 0=hold)'] },
    View:{ view:{v:'Globe',options:['Globe','Flat map'],label:'View'}, spin:[.08,-1,1,.01,'Globe spin'], tilt:[.35,-1.4,1.4,.01,'Globe tilt'], zoom:[1,.5,3,.01,'Zoom'], grid:[.35,0,1,.01,'Graticule'], speedTint:[.25,0,1,.01,'Speed underlay'], ocean:'#05080f', atmo:'#3a7aff' } },
  postDefaults:{bloom:.5,bloomThresh:.6,vignette:.35}, presets:{ 'Earth wind (original)':{}, 'Flat map':{view:'Flat map'}, 'Long trails':{fade:.999,speedFactor:.15}, 'Dense':{count:'262144',fade:.99}, 'Frozen time':{cycle:0} },
  init(){ this.upd=program(LIB+`uniform sampler2D uP,uW0,uW1; uniform vec4 uR0,uR1; uniform float uMix,uSeed,uSpeed,uDrop,uBump;
      float rand(vec2 co){ float t=dot(vec2(12.9898,78.233),co); return fract(sin(t)*(4375.85453+t)); }
      vec2 wind(vec2 uv){ return mix(mix(uR0.xz,uR0.yw,texture(uW0,uv).rg),mix(uR1.xz,uR1.yw,texture(uW1,uv).rg),uMix); }
      void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec2 pos=texelFetch(uP,c,0).xy, v=wind(pos); float sp=length(v)/length(max(uR0.yw,uR1.yw)), dist=cos(radians(pos.y*180.-90.));
        pos=fract(1.+pos+vec2(v.x/max(dist,.05),-v.y)*.0001*uSpeed); vec2 seed=(pos+vUv)*uSeed; float drop=step(1.-(uDrop+sp*uBump),rand(seed)); pos=mix(pos,vec2(rand(seed+1.3),rand(seed+2.1)),drop); o=vec4(pos,0,1); }`);
    this.fadeP=frag(`uniform sampler2D uS; uniform float uF; void main(){ vec4 c=texture(uS,vUv); o=vec4(floor(255.*c*uF)/255.); }`);
    this.pts=program(`${GP_HEAD}
      in float vS; out vec4 o; vec3 ramp(float t){ vec3 c[8]=vec3[8](vec3(.196,.533,.741),vec3(.4,.761,.647),vec3(.671,.867,.643),vec3(.902,.961,.596),vec3(.996,.878,.545),vec3(.992,.682,.38),vec3(.957,.427,.263),vec3(.835,.243,.31));
        float p[8]=float[8](0.,.1,.2,.3,.4,.5,.6,1.); for(int i=1;i<8;i++) if(t<=p[i]) return mix(c[i-1],c[i],(t-p[i-1])/(p[i]-p[i-1])); return c[7]; }
      void main(){ o=vec4(ramp(clamp(vS,0.,1.)),1.); }`,`${GP_HEAD}
      uniform sampler2D uP,uW0,uW1; uniform vec4 uR0,uR1; uniform float uMix; uniform int PW; out float vS;
      void main(){ vec2 pos=texelFetch(uP,ivec2(gl_VertexID%PW,gl_VertexID/PW),0).xy; vec2 v=mix(mix(uR0.xz,uR0.yw,texture(uW0,pos).rg),mix(uR1.xz,uR1.yw,texture(uW1,pos).rg),uMix);
        vS=length(v)/length(max(uR0.yw,uR1.yw)); gl_PointSize=1.; gl_Position=vec4(2.*pos.x-1.,1.-2.*pos.y,0,1); }`);
    this.show=frag(`uniform sampler2D uS,uW0,uW1; uniform vec4 uR0,uR1; uniform float uMix,uAspect,uGlobe,uRot,uTilt,uZoom,uGrid,uTint; uniform vec3 uOcean,uAtmo;
      vec3 ramp(float t){ return mix(vec3(.05,.15,.35),vec3(.6,.15,.1),smoothstep(0.,.6,t)); }
      vec3 shade(vec2 uv,float lit){ vec2 v=mix(mix(uR0.xz,uR0.yw,texture(uW0,uv).rg),mix(uR1.xz,uR1.yw,texture(uW1,uv).rg),uMix); float sp=length(v)/length(max(uR0.yw,uR1.yw));
        vec3 c=uOcean+ramp(sp)*sp*uTint; vec2 g=abs(fract(uv*vec2(36.,18.))-.5); c+=vec3(.2,.3,.5)*uGrid*.15*(smoothstep(.47,.5,max(g.x,g.y)));
        return c*lit+texture(uS,uv).rgb; }
      void main(){ vec2 q=(vUv-.5)*vec2(uAspect,1.)/uZoom;
        if(uGlobe<.5){ vec2 uv=vec2(q.x/2.+.5+uRot*.05,.5-q.y); if(abs(q.y)>.5){ o=vec4(0.,0.,0.,1.); return; } uv.x=fract(uv.x); o=vec4(shade(uv,1.),1.); return; }
        float R=.42, r2=dot(q,q); vec3 col=vec3(0.); float edge=sqrt(r2)/R;
        if(r2<R*R){ vec3 n=vec3(q,sqrt(R*R-r2))/R; float ct=cos(uTilt), st=sin(uTilt); n=vec3(n.x,ct*n.y-st*n.z,st*n.y+ct*n.z);
          float lon=atan(n.x,n.z)+uRot, lat=asin(clamp(n.y,-1.,1.)); vec2 uv=vec2(fract(lon/6.2831853+.5),.5-lat/3.1415927);
          float lit=.45+.55*max(dot(vec3(q,sqrt(R*R-r2))/R,normalize(vec3(-.4,.4,.8))),0.); col=shade(uv,lit); col+=uAtmo*pow(edge,6.)*.5; }
        col+=uAtmo*exp(-max(edge-1.,0.)*25.)*step(1.,edge)*.4; o=vec4(col,1.); }`); },
  build(P){ const N=+P.count, W=Math.round(Math.sqrt(N)), a=new Float32Array(W*W*4); for(let i=0;i<W*W;i++) a.set([Math.random(),Math.random(),0,1],i*4);
    if(this.Pd) this.Pd.dispose(); this.Pd=GP.ddata(W,W,a); this.W=W; if(!this.S){ this.S=dfbo(2048,1024,{fmt:RGBA8,filter:gl.LINEAR}); } this.T=0; },
  dispose(){ if(this.Pd){ this.Pd.dispose(); this.Pd=null; } if(this.S){ this.S.dispose(); this.S=null; } },
  frames(P){ const n=WIND_DATA.length, ph=P.cycle>0?(this.T/P.cycle)%1*n:0, i=Math.floor(ph)%n, j=(i+1)%n, f=ph-Math.floor(ph), r=k=>[WIND_DATA[k].uMin,WIND_DATA[k].uMax,WIND_DATA[k].vMin,WIND_DATA[k].vMax];
    return {W0:GPX.img('wind'+i,WIND_DATA[i].img,{wrap:gl.REPEAT}),W1:GPX.img('wind'+j,WIND_DATA[j].img,{wrap:gl.REPEAT}),R0:r(i),R1:r(j),mix:f*f*(3-2*f),label:WIND_DATA[i].date}; },
  update(dt,t,P){ if(!this.Pd) this.build(P); this.T+=dt; const F=this.frames(P); this.F=F;
    pass(this.upd,{uP:{tex:this.Pd.read.tex},uW0:F.W0,uW1:F.W1,uR0:F.R0,uR1:F.R1,uMix:F.mix,uSeed:Math.random(),uSpeed:P.speedFactor,uDrop:P.dropRate,uBump:P.dropBump},this.Pd.write); this.Pd.swap();
    pass(this.fadeP,{uS:{tex:this.S.read.tex},uF:P.fade},this.S.write);
    use(this.pts,{uP:{tex:this.Pd.read.tex},uW0:F.W0,uW1:F.W1,uR0:F.R0,uR1:F.R1,uMix:F.mix,PW:{i:this.W}}); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.POINTS,0,this.W*this.W); this.S.swap(); },
  render(out,P,t){ if(!this.Pd) this.build(P); const F=this.F||this.frames(P);
    pass(this.show,{uS:{tex:this.S.read.tex},uW0:F.W0,uW1:F.W1,uR0:F.R0,uR1:F.R1,uMix:F.mix,uAspect:rw/rh,uGlobe:P.view==='Globe'?1:0,uRot:(this.rot||0)+this.T*P.spin,uTilt:P.tilt,uZoom:P.zoom,uGrid:P.grid,uTint:P.speedTint,uOcean:hex2lin(P.ocean),uAtmo:hex2lin(P.atmo)},out); },
  hud(){ return `particles ${this.W*this.W} · ${this.F?this.F.label:''}`; },
  light(){ return [.5,.5]; },
  pointer(e,P){ if(e.first) return; this.rot=(this.rot||0)-e.dx*4; P.tilt=clamp(P.tilt-e.dy*3,-1.4,1.4); return ['tilt']; } };

/* 130 — Particle Liquid (GPU FLIP + ray-marched surface) */
const GpFluid={ id:'gp_fluid', name:'Particle Liquid (GPU FLIP)', tag:'threejs-particle-fluids → WebGL2 · FLIP + surface ray-march',
  blurb:'Up to 64k liquid particles simulated on the GPU every frame (PIC/FLIP on a staggered grid: splat to grid, gravity, walls and a wave paddle, pressure projection, back to particles) and drawn the way threejs-particle-fluids draws its liquid: the particles are splatted into a density field, blurred, and sphere-traced — refracting the floor behind, absorbing light along the way (Beer–Lambert), with Fresnel reflections and a sharp highlight. Tap the tank to splash.',
  schema:{ Liquid:{ scene:{v:'Wave chamber',options:['Wave chamber','Dam break','Double dam','Drop'],label:'Scene',rebuild:1}, count:{v:'32768',options:['16384','32768','65536'],label:'Particles',rebuild:1},
      flip:[.95,0,1,.01,'FLIP (vs PIC)'], iters:[30,5,80,1,'Pressure iterations'], gravity:[9.8,0,30,.1,'Gravity'], densityFix:[.5,0,3,.01,'Volume correction'], paddle:[1,0,3,.01,'Paddle strength'], paddleRate:[.45,.05,2,.01,'Paddle rate (Hz)'], substeps:[2,1,4,1,'Substeps'] },
    Surface:{ view:{v:'Surface',options:['Surface','Particles'],label:'View'}, color:'#2a8fb0', atten:[.6,.05,5,.01,'Attenuation distance'], scatter:[.08,0,1,.01,'Scattering'], ior:[1.333,1,2,.001,'IOR'], env:[1,0,2,.01,'Reflections'], iso:[.42,.1,1.5,.01,'Iso level'],
      quality:{v:.75,min:.3,max:1,step:.05,label:'Resolution'}, sky:{v:'Gradient',options:['Gradient','Bridge photo'],label:'Sky'}, ...GP.look({d:3.4,dMax:12,h:1.6,o:.55,a:.02,top:'#2a3a52',bot:'#a8b4c4',gc:'#6a6660'}) } },
  postDefaults:{bloom:.35,bloomThresh:1.1,vignette:.3}, presets:{ 'Wave chamber':{}, 'Dam break':{scene:'Dam break'}, 'Honey':{color:'#d08a10',atten:.25,scatter:.6,flip:.6}, 'Ink':{color:'#202838',atten:.15,scatter:.1},
    'Photo sky':{sky:'Bridge photo'}, 'Particles view':{view:'Particles'}, 'Big (65k)':{count:'65536'} },
  BOX:[2,1.2,1], G:[32,20,16],
  init(){ GP.init(); const G=this.G, L=this.BOX, h=L[0]/G[0];
    const COM=`const ivec3 uG=ivec3(${G[0]},${G[1]},${G[2]}); const float H=${h.toFixed(6)}; const vec3 L=vec3(${L.join(',')});
      ivec2 nt(ivec3 n){ return ivec2(n.x+n.z*(uG.x+1),n.y); } ivec3 tn(ivec2 t){ return ivec3(t.x%(uG.x+1),t.y,t.x/(uG.x+1)); }
      float tent(float d){ return max(0.,1.-abs(d)); }
      float sampC(sampler2D T,vec3 g,int c){ ivec3 i=ivec3(floor(g)); vec3 f=g-vec3(i); float s=0.;
        for(int k=0;k<8;k++){ ivec3 d=ivec3(k&1,(k>>1)&1,k>>2); ivec3 n=clamp(i+d,ivec3(0),uG); vec3 w=mix(1.-f,f,vec3(d)); s+=w.x*w.y*w.z*texelFetch(T,nt(n),0)[c]; } return s; }
      vec3 sampV(sampler2D T,vec3 x){ vec3 g=x/H; return vec3(sampC(T,g-vec3(0.,.5,.5),0),sampC(T,g-vec3(.5,0.,.5),1),sampC(T,g-vec3(.5,.5,0.),2)); }`;
    this.COM=COM;
    /* P2G: 27 instanced points per particle, tent weights per staggered component + cell centre */
    this.p2g=program(`${GP_HEAD}
      flat in vec4 vA,vB; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; void main(){ o0=vA; o1=vB; }`,`${GP_HEAD}
      uniform sampler2D uPos,uVel; uniform int PW; ${COM} flat out vec4 vA,vB;
      void main(){ ivec2 pc=ivec2(gl_VertexID%PW,gl_VertexID/PW); vec3 p=texelFetch(uPos,pc,0).xyz/H, v=texelFetch(uVel,pc,0).xyz; int o=gl_InstanceID; ivec3 n=ivec3(floor(p))+ivec3(o%3,(o/3)%3,o/9)-1;
        if(any(lessThan(n,ivec3(0)))||any(greaterThan(n,uG))){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; return; } vec3 N=vec3(n);
        float wu=tent(p.x-N.x)*tent(p.y-N.y-.5)*tent(p.z-N.z-.5), wv=tent(p.x-N.x-.5)*tent(p.y-N.y)*tent(p.z-N.z-.5), ww=tent(p.x-N.x-.5)*tent(p.y-N.y-.5)*tent(p.z-N.z), wc=tent(p.x-N.x-.5)*tent(p.y-N.y-.5)*tent(p.z-N.z-.5);
        vA=vec4(v.x*wu,v.y*wv,v.z*ww,wc); vB=vec4(wu,wv,ww,0.); vec2 A=vec2((uG.x+1)*(uG.z+1),uG.y+1); gl_Position=vec4((vec2(nt(n))+.5)/A*2.-1.,0.,1.); gl_PointSize=1.; }`);
    /* normalise + forces + walls/paddle → (vel, velOld) */
    this.norm=program(`${MRT_HEAD} uniform sampler2D uA,uB; uniform float uDt,uGrav,uPad,uPadV; ${COM}
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); ivec3 n=tn(t); vec4 A=texelFetch(uA,t,0), B=texelFetch(uB,t,0);
        vec3 v=vec3(B.x>1e-4?A.x/B.x:0.,B.y>1e-4?A.y/B.y:0.,B.z>1e-4?A.z/B.z:0.); float fl=(all(lessThan(n,uG))&&A.w>.05)?1.:0.;
        if(float(n.x)*H<=uPad+1e-4) v.x=uPadV; if(n.x==0||n.x==uG.x) v.x=n.x==0?uPadV*step(.001,uPad):0.; if(n.y==0||n.y==uG.y) v.y=0.; if(n.z==0||n.z==uG.z) v.z=0.;
        o1=vec4(v,fl); if(B.y>1e-4) v.y-=uGrav*uDt; if(n.y==0||n.y==uG.y) v.y=0.; o0=vec4(v,fl); }`);
    this.div=program(LIB+`uniform sampler2D uV,uA; uniform float uDK,uRest; ${COM}
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); ivec3 n=tn(t); vec4 c=texelFetch(uV,t,0); if(c.w<.5||any(greaterThanEqual(n,uG))){ o=vec4(0.); return; }
        float d=texelFetch(uV,nt(n+ivec3(1,0,0)),0).x-c.x+texelFetch(uV,nt(n+ivec3(0,1,0)),0).y-c.y+texelFetch(uV,nt(n+ivec3(0,0,1)),0).z-c.z;
        d-=uDK*max(0.,texelFetch(uA,t,0).w-uRest)/uRest; o=vec4(d,0,0,0); }`);
    this.jac=program(LIB+`uniform sampler2D uP,uD,uV; ${COM}
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); ivec3 n=tn(t); if(texelFetch(uV,t,0).w<.5||any(greaterThanEqual(n,uG))){ o=vec4(0.); return; } float s=0., k=0.;
        for(int i=0;i<6;i++){ ivec3 d=i<2?ivec3(i*2-1,0,0):i<4?ivec3(0,i*2-5,0):ivec3(0,0,i*2-9); ivec3 m=n+d; if(any(lessThan(m,ivec3(0)))||any(greaterThanEqual(m,uG))) continue; k+=1.; s+=texelFetch(uP,nt(m),0).x; }
        o=vec4((s-texelFetch(uD,t,0).x)/max(k,1.),0,0,0); }`);
    this.proj=program(LIB+`uniform sampler2D uP,uV; ${COM}
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); ivec3 n=tn(t); vec4 v=texelFetch(uV,t,0); float p=all(lessThan(n,uG))?texelFetch(uP,t,0).x:0.;
        if(n.x>0&&n.x<uG.x&&n.y<uG.y&&n.z<uG.z){ float fa=texelFetch(uV,nt(n-ivec3(1,0,0)),0).w; if(v.w>.5||fa>.5) v.x-=p-texelFetch(uP,nt(n-ivec3(1,0,0)),0).x; }
        if(n.y>0&&n.y<uG.y&&n.x<uG.x&&n.z<uG.z){ float fa=texelFetch(uV,nt(n-ivec3(0,1,0)),0).w; if(v.w>.5||fa>.5) v.y-=p-texelFetch(uP,nt(n-ivec3(0,1,0)),0).x; }
        if(n.z>0&&n.z<uG.z&&n.x<uG.x&&n.y<uG.y){ float fa=texelFetch(uV,nt(n-ivec3(0,0,1)),0).w; if(v.w>.5||fa>.5) v.z-=p-texelFetch(uP,nt(n-ivec3(0,0,1)),0).x; }
        o=v; }`);
    /* G2P + advection */
    this.g2p=program(`${MRT_HEAD} uniform sampler2D uPos,uVel,uGV,uGO; uniform float uDt,uFlip,uPad,uPadV; uniform vec4 uImp; ${COM}
      void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec3 x=texelFetch(uPos,c,0).xyz, vp=texelFetch(uVel,c,0).xyz, vg=sampV(uGV,x), vo=sampV(uGO,x), v=mix(vg,vp+vg-vo,uFlip);
        if(uImp.w>0.){ vec3 d=x-uImp.xyz; float r=length(d); v+=(normalize(d+vec3(0.,.3,0.))*uImp.w)*exp(-r*r/.03); }
        vec3 mid=x+.5*uDt*vg; x+=uDt*sampV(uGV,mid); vec3 lo=vec3(H*.51)+vec3(uPad,0.,0.), hi=L-vec3(H*.51);
        if(x.x<lo.x){ x.x=lo.x+hash(x*91.)*H*.1; v.x=max(v.x,uPadV); } for(int k=0;k<3;k++){ if(x[k]<lo[k]){ x[k]=lo[k]+hash(x*37.+float(k))*H*.1; v[k]=max(v[k],0.); } if(x[k]>hi[k]){ x[k]=hi[k]-hash(x*53.+float(k))*H*.1; v[k]=min(v[k],0.); } }
        o0=vec4(x,1.); o1=vec4(v,0.); }`);
    /* surface: density field 2× grid, CIC splat, 3-axis blur, ray-march */
    const F=[G[0]*2,G[1]*2,G[2]*2], hf=L[0]/F[0]; this.F=F;
    const FCOM=`const ivec3 FR=ivec3(${F.join(',')}); const float HF=${hf.toFixed(6)}; const vec3 L=vec3(${L.join(',')}); ivec2 ft(ivec3 n){ return ivec2(n.x+n.z*FR.x,n.y); }`;
    this.splat=program(`${GP_HEAD} flat in float vW; out vec4 o; void main(){ o=vec4(vW); }`,`${GP_HEAD}
      uniform sampler2D uPos; uniform int PW; ${FCOM} flat out float vW;
      void main(){ ivec2 pc=ivec2(gl_VertexID%PW,gl_VertexID/PW); vec3 g=texelFetch(uPos,pc,0).xyz/HF-.5; ivec3 i=ivec3(floor(g)); vec3 f=g-vec3(i); int k=gl_InstanceID; ivec3 d=ivec3(k&1,(k>>1)&1,k>>2), n=i+d;
        vec3 w=mix(1.-f,f,vec3(d)); vW=w.x*w.y*w.z; if(any(lessThan(n,ivec3(0)))||any(greaterThanEqual(n,FR))){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; return; }
        vec2 A=vec2(FR.x*FR.z,FR.y); gl_Position=vec4((vec2(ft(n))+.5)/A*2.-1.,0.,1.); gl_PointSize=1.; }`);
    this.blur=program(LIB+`uniform sampler2D uS; uniform vec3 uDf; ${FCOM}
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); ivec3 n=ivec3(t.x%FR.x,t.y,t.x/FR.x); float s=0.; float w[5]=float[5](1.,4.,6.,4.,1.);
        ivec3 uD=ivec3(uDf); for(int k=-2;k<=2;k++){ ivec3 m=clamp(n+uD*k,ivec3(0),FR-1); s+=w[k+2]*texelFetch(uS,ft(m),0).x; } o=vec4(s/16.); }`);
    this.surf=frag(`uniform sampler2D uF,uBg,uSky; uniform vec3 uRo,uFw,uRr,uUu,uCol,uTop,uBot; uniform float uAspect,uZoom,uIso,uAtt,uScat,uIor,uEnv,uPhoto; uniform mat4 uVP; ${FCOM}
      float fld(vec3 x){ vec3 g=x/HF-.5; float z=clamp(g.z,0.,float(FR.z-1)); int z0=int(floor(z)); int z1=min(z0+1,FR.z-1); vec2 A=vec2(FR.x*FR.z,FR.y), xy=clamp(g.xy,vec2(0.),vec2(FR.xy-1))+.5;
        return mix(texture(uF,(xy+vec2(float(z0*FR.x),0.))/A).x,texture(uF,(xy+vec2(float(z1*FR.x),0.))/A).x,z-float(z0)); }
      vec3 env(vec3 r){ return uPhoto>.5?pow(textureLod(uSky,vec2(atan(r.z,r.x)/6.2831853+.5,acos(clamp(r.y,-1.,1.))/3.1415927),0.).rgb,vec3(2.2)):mix(uBot,uTop,smoothstep(-.1,.6,r.y)); }
      vec2 box(vec3 ro,vec3 rd){ vec3 a=(vec3(0.)-ro)/rd, b=(L-ro)/rd; vec3 lo=min(a,b), hi=max(a,b); return vec2(max(max(lo.x,lo.y),lo.z),min(min(hi.x,hi.y),hi.z)); }
      void main(){ vec2 q=(vUv*2.-1.)*vec2(uAspect,1.); vec3 rd=normalize(uFw*uZoom+q.x*uRr+q.y*uUu), ro=uRo; vec3 bg=texture(uBg,vUv).rgb; vec2 tb=box(ro,rd);
        if(tb.x>tb.y||tb.y<0.){ o=vec4(bg,1.); return; } float t=max(tb.x,0.)+1e-4, dt=HF*.55; bool hit=false;
        for(int i=0;i<220;i++){ if(t>tb.y) break; if(fld(ro+rd*t)>uIso){ hit=true; break; } t+=dt; }
        if(!hit){ o=vec4(bg,1.); return; } bool wall=t<=max(tb.x,0.)+2e-4; if(!wall){ float a=t-dt, b=t; for(int i=0;i<6;i++){ float m=(a+b)*.5; if(fld(ro+rd*m)>uIso) b=m; else a=m; } t=b; } vec3 p=ro+rd*t; float e=HF*.7;
        vec3 n=-normalize(vec3(fld(p+vec3(e,0,0))-fld(p-vec3(e,0,0)),fld(p+vec3(0,e,0))-fld(p-vec3(0,e,0)),fld(p+vec3(0,0,e))-fld(p-vec3(0,0,e)))+1e-6);
        if(wall){ vec3 d=min(abs(p),abs(L-p)); n=d.x<d.y&&d.x<d.z?vec3(p.x<L.x*.5?-1.:1.,0,0):d.y<d.z?vec3(0,p.y<L.y*.5?-1.:1.,0):vec3(0,0,p.z<L.z*.5?-1.:1.); }
        vec3 tr=refract(rd,n,1./uIor); if(dot(tr,tr)<1e-6) tr=reflect(rd,n); float th=0., s=HF*1.2; vec3 x=p+tr*s; vec2 tb2=box(p,tr);
        for(int i=0;i<64;i++){ if(th>tb2.y) break; if(fld(x)<uIso*.6) break; x+=tr*s; th+=s; }
        vec4 cl=uVP*vec4(x+tr*.05,1.); vec2 suv=clamp(cl.xy/cl.w*.5+.5,vec2(.002),vec2(.998)); vec3 behind=texture(uBg,suv).rgb;
        vec3 T=pow(uCol,vec3(th/uAtt)); vec3 L0=normalize(vec3(.4,.8,.45)); vec3 body=behind*T+uCol*uScat*(1.-T.g)*(.4+.6*max(dot(n,L0),0.));
        vec3 r=reflect(rd,n); float f0=pow((uIor-1.)/(uIor+1.),2.), fr=f0+(1.-f0)*pow(1.-max(dot(-rd,n),0.),5.); vec3 refl=env(r)*uEnv;
        float sp=pow(max(dot(r,L0),0.),600.)*30.+pow(max(dot(r,L0),0.),60.)*.6; o=vec4(mix(body,refl,fr)+vec3(1.,.97,.92)*sp*fr*2.,1.); }`);
    this.pts=program(`${GP_HEAD} in float vS; uniform vec3 uCol; out vec4 o; void main(){ if(length(gl_PointCoord-.5)>.5) discard; o=vec4(mix(uCol*1.6,vec3(1.),clamp(vS*.25,0.,1.)),1.); }`,`${GP_HEAD}
      uniform sampler2D uPos,uVel; uniform mat4 uVP; uniform int PW; uniform float uPs; out float vS;
      void main(){ ivec2 pc=ivec2(gl_VertexID%PW,gl_VertexID/PW); vec4 c=uVP*vec4(texelFetch(uPos,pc,0).xyz,1.); vS=length(texelFetch(uVel,pc,0).xyz); gl_Position=c; gl_PointSize=uPs/c.w; }`); },
  build(P){ const N=+P.count, PW=256, PH=N/PW, L=this.BOX, G=this.G, h=L[0]/G[0], pos=new Float32Array(N*4), vel=new Float32Array(N*4);
    const regions={ 'Wave chamber':[[.02,0,0,1.98,.45,1]], 'Dam break':[[0,0,0,.75,1.05,1]], 'Double dam':[[0,0,0,.55,1,1],[1.45,0,0,2,1,1]], 'Drop':[[0,0,0,2,.3,1],[.8,.62,.3,1.2,1.02,.7]] }[P.scene]||[[0,0,0,1,1,1]];
    let vol=0; regions.forEach(r=>vol+=(r[3]-r[0])*(r[4]-r[1])*(r[5]-r[2]));
    for(let i=0;i<N;i++){ let u=Math.random()*vol, R=regions[0]; for(const r of regions){ const v=(r[3]-r[0])*(r[4]-r[1])*(r[5]-r[2]); if(u<v){ R=r; break; } u-=v; }
      pos.set([R[0]+Math.random()*(R[3]-R[0]),Math.max(h*.6,R[1]+Math.random()*(R[4]-R[1])),Math.max(h*.6,Math.min(L[2]-h*.6,R[2]+Math.random()*(R[5]-R[2]))),1],i*4); }
    this.dispose(); this.PW=PW; this.PH=PH; this.N=N; this.rest=N/(vol/(h*h*h))*.9;
    this.A=GPX.mrt(PW,PH,2); this.B=GPX.mrt(PW,PH,2); GPX.upload(this.A.T[0].tex,PW,PH,pos); GPX.upload(this.A.T[1].tex,PW,PH,vel);
    const AW=(G[0]+1)*(G[2]+1), AH=G[1]+1; this.split=GPX.mrt(AW,AH,2,HALF); this.vel=GPX.mrt(AW,AH,2); this.V2=fbo(AW,AH,{fmt:FULL,filter:gl.NEAREST}); this.Dv=fbo(AW,AH,{fmt:FULL,filter:gl.NEAREST}); this.Pr=dfbo(AW,AH,{fmt:FULL,filter:gl.NEAREST});
    const F=this.F; this.Fd=dfbo(F[0]*F[2],F[1],{fmt:HALF,filter:gl.LINEAR}); this.T=0; this.imp=null; },
  dispose(){ for(const k of ['A','B','split','vel','V2','Dv','Pr','Fd','_rt','_bg']) if(this[k]){ this[k].dispose(); this[k]=null; } },
  step(P,dt){ const h=this.BOX[0]/this.G[0], pad=P.scene==='Wave chamber'?Math.max(0,.18*P.paddle*(.5-.5*Math.cos(this.T*6.2832*P.paddleRate))):0, padV=P.scene==='Wave chamber'?.18*P.paddle*Math.PI*P.paddleRate*Math.sin(this.T*6.2832*P.paddleRate):0;
    gl.disable(gl.DEPTH_TEST); target(this.split); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
    use(this.p2g,{uPos:this.A.T[0],uVel:this.A.T[1],PW:{i:this.PW}}); gl.bindVertexArray(emptyVAO); gl.drawArraysInstanced(gl.POINTS,0,this.N,27); gl.disable(gl.BLEND);
    pass(this.norm,{uA:this.split.T[0],uB:this.split.T[1],uDt:dt,uGrav:P.gravity,uPad:pad,uPadV:padV},this.vel);
    pass(this.div,{uV:this.vel.T[0],uA:this.split.T[0],uDK:P.densityFix,uRest:this.rest/1.1},this.Dv);
    target(this.Pr.read); gl.clear(gl.COLOR_BUFFER_BIT); for(let i=0;i<P.iters;i++){ pass(this.jac,{uP:{tex:this.Pr.read.tex},uD:{tex:this.Dv.tex},uV:this.vel.T[0]},this.Pr.write); this.Pr.swap(); }
    pass(this.proj,{uP:{tex:this.Pr.read.tex},uV:this.vel.T[0]},this.V2);
    const imp=this.imp&&this.imp.t>0?[...this.imp.p,this.imp.s]:[0,0,0,0]; if(this.imp) this.imp.t-=dt;
    pass(this.g2p,{uPos:this.A.T[0],uVel:this.A.T[1],uGV:{tex:this.V2.tex},uGO:this.vel.T[1],uDt:dt,uFlip:P.flip,uPad:pad,uPadV:padV,uImp:imp},this.B); const t=this.A; this.A=this.B; this.B=t; this.pad=pad; },
  update(dt,t,P){ if(!this.A) this.build(P); const n=P.substeps|0, d=Math.min(dt,1/30)/n; for(let i=0;i<n;i++){ this.T+=d; this.step(P,d); } },
  render(out,P,t){ if(!this.A) this.build(P); const L=this.BOX, C=GP.camera(P,t,[L[0]/2,.35,L[2]/2],.8,out.w/out.h,.02,100); this.C=C;
    if(!this._bg||this._bg.w!==out.w||this._bg.h!==out.h){ if(this._bg) this._bg.dispose(); this._bg=FXR.gbuffer(out.w,out.h,[{}]); }
    target(this._bg); GP.bg(C,P,{grid:.25,fog:.02});
    /* tank edges + paddle */
    QKR.init(); const v=[], ec=[.9,.95,1,.55], c=[[0,0,0],[L[0],0,0],[L[0],0,L[2]],[0,0,L[2]],[0,L[1],0],[L[0],L[1],0],[L[0],L[1],L[2]],[0,L[1],L[2]]], ctx={VP:C.VP,cam:C.cam,eye:C.eye,scn:QKR.texOf('white'),soft:1e-4,pk:2*Math.tan(.4)/out.h};
    for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]) QKR.seg(v,c[a],c[b],.006,.006,ec,ec,ctx);
    if(P.scene==='Wave chamber'){ const x=this.pad||0, pc=[.95,.6,.25,1]; for(let k=0;k<=6;k++){ const z=k/6*L[2]; QKR.seg(v,[x,0,z],[x,L[1]*.8,z],.012,.012,pc,pc,ctx); } QKR.seg(v,[x,L[1]*.8,0],[x,L[1]*.8,L[2]],.02,.02,pc,pc,ctx); }
    QKR.tris(v,ctx,{tex:'line',blend:1,decal:true});
    if(P.view==='Particles'){ use(this.pts,{uPos:this.A.T[0],uVel:this.A.T[1],uVP:C.VP,PW:{i:this.PW},uPs:out.h*.012,uCol:hex2lin(P.color)}); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.POINTS,0,this.N);
      gl.disable(gl.DEPTH_TEST); pass(PP.blit,{uSrc:this._bg.T[0]},out); return; }
    gl.disable(gl.DEPTH_TEST); const F=this.F; target(this.Fd.read); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
    use(this.splat,{uPos:this.A.T[0],PW:{i:this.PW}}); gl.bindVertexArray(emptyVAO); gl.drawArraysInstanced(gl.POINTS,0,this.N,8); gl.disable(gl.BLEND);
    for(const D of [[1,0,0],[0,1,0],[0,0,1]]){ pass(this.blur,{uS:{tex:this.Fd.read.tex},uDf:D},this.Fd.write); this.Fd.swap(); }
    pass(this.surf,{uF:{tex:this.Fd.read.tex},uBg:this._bg.T[0],uSky:QKR.texOf(P.sky==='Bridge photo'?'sky':'white'),uPhoto:P.sky==='Bridge photo'?1:0,uRo:C.eye,uFw:C.cam.f,uRr:C.cam.r,uUu:C.cam.u,uAspect:C.aspect,uZoom:C.zoom,
      uCol:hex2lin(P.color),uTop:hex2lin(P.bgTop),uBot:hex2lin(P.bgBottom),uIso:P.iso*this.rest/8,uAtt:P.atten,uScat:P.scatter,uIor:P.ior,uEnv:P.env,uVP:C.VP},out); },
  hud(){ return `particles ${this.N} · grid ${this.G.join('×')} · field ${this.F.join('×')}`; },
  light(){ return [.5,.6]; },
  pointer(e,P){ if(!e.first||!this.C) return GP.orbitPointer(e,P); const c=this.C.cam, x=(e.x*2-1)*this.C.aspect, y=e.y*2-1, rd=V3.nrm([c.f[0]*this.C.zoom+c.r[0]*x+c.u[0]*y,c.f[1]*this.C.zoom+c.r[1]*x+c.u[1]*y,c.f[2]*this.C.zoom+c.r[2]*x+c.u[2]*y]);
    const L=this.BOX, ro=this.C.eye; let t0=-1e9,t1=1e9; for(let k=0;k<3;k++){ const a=(0-ro[k])/rd[k], b=(L[k]-ro[k])/rd[k]; t0=Math.max(t0,Math.min(a,b)); t1=Math.min(t1,Math.max(a,b)); }
    if(t0<t1&&t1>0){ const tt=(Math.max(t0,0)+t1)/2; this.imp={p:[ro[0]+rd[0]*tt,Math.min(.35,ro[1]+rd[1]*tt),ro[2]+rd[2]*tt],s:4,t:.06}; return []; } }
};
