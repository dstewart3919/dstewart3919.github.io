'use strict';
/* =====================================================================
   FX LAB — core (WebGL2 helpers, post chain, UI)
   Effects are self-contained modules registered in EFFECTS (bottom).
   ===================================================================== */
const $ = s => document.querySelector(s);
const canvas = $('#c'), errBox = $('#err');
function showErr(m){ errBox.style.display='block'; errBox.textContent=String(m); console.error(m); }
window.addEventListener('error', e => showErr(e.message));

const gl = canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,premultipliedAlpha:false,powerPreference:'high-performance'});
if(!gl){ showErr('WebGL2 is not available in this browser.'); throw new Error('no webgl2'); }
const EXT_CBF = gl.getExtension('EXT_color_buffer_float');
gl.getExtension('EXT_color_buffer_half_float');
const EXT_TFL = gl.getExtension('OES_texture_float_linear');   /* can this GPU smooth 32-bit float textures? Many phones and tablets cannot. */
gl.getExtension('EXT_float_blend');
const HALF = {internal:gl.RGBA16F, type:gl.HALF_FLOAT};
const FULL = EXT_CBF ? {internal:gl.RGBA32F, type:gl.FLOAT} : HALF;

/* ---------- fullscreen triangle ---------- */
const quadVAO = gl.createVertexArray(); gl.bindVertexArray(quadVAO);
const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,qb);
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
const emptyVAO = gl.createVertexArray();

const VS = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main(){ vUv=aPos*.5+.5; gl_Position=vec4(aPos,0.,1.); }`;

/* shared GLSL library: noise, fbm, blackbody, tonemap */
const NOISE = `float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p,int oc){ float a=.5,s=0.; for(int i=0;i<8;i++){ if(i>=oc)break; s+=a*noise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
`;
const LIB = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vUv; out vec4 o;
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p,int oc){ float a=.5,s=0.; for(int i=0;i<8;i++){ if(i>=oc)break; s+=a*noise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
// Approximate blackbody colour (Kelvin -> sRGB-ish), after Tanner Helland
vec3 blackbody(float K){ float x=clamp(K,1000.,40000.)/100.; vec3 c;
 c.r = x<=66. ? 1. : clamp(1.292936*pow(max(x-60.,1e-3),-.1332047592),0.,1.);
 c.g = x<=66. ? clamp(.3900815788*log(x)-.6318414438,0.,1.) : clamp(1.129890861*pow(max(x-60.,1e-3),-.0755148492),0.,1.);
 c.b = x>=66. ? 1. : (x<=19. ? 0. : clamp(.5432067891*log(max(x-10.,1e-3))-1.19625408914,0.,1.));
 return c; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 fireColor(float t,float K,float mode,vec3 hot,vec3 mid,vec3 cool){ if(mode<.5) return lin(blackbody(K)); t=clamp(t,0.,1.); return t<.5?mix(cool,mid,t*2.):mix(mid,hot,t*2.-1.); }
vec3 hueShift(vec3 c,float a){ const vec3 k=vec3(.57735); float ca=cos(a); return c*ca+cross(k,c)*sin(a)+k*dot(k,c)*(1.-ca); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
/* Khronos PBR Neutral tone mapping (keeps hue & saturation of product colours) */
vec3 pbrNeutral(vec3 c){ const float sc=.76, ds=.15; float x=min(c.r,min(c.g,c.b)), off=x<.08?x-6.25*x*x:.04; c-=off; float pk=max(c.r,max(c.g,c.b)); if(pk<sc) return c; float d=1.-sc, np=1.-d*d/(pk+d-sc); c*=np/pk; float g=1.-1./(ds*(pk-np)+1.); return mix(c,vec3(np),g); }
`;

function compile(type,src){
  const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
    const log=gl.getShaderInfoLog(s);
    throw new Error('Shader error:\n'+log+'\n'+src.split('\n').map((l,i)=>(i+1)+': '+l).join('\n'));
  }
  return s;
}
function program(fs,vs=VS){
  const p=gl.createProgram();
  gl.attachShader(p,compile(gl.VERTEX_SHADER,vs)); gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fs));
  gl.bindAttribLocation(p,0,'aPos'); gl.bindAttribLocation(p,1,'aData'); gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error('Link error: '+gl.getProgramInfoLog(p));
  const u={}, n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<n;i++){ const inf=gl.getActiveUniform(p,i); u[inf.name.replace('[0]','')]=gl.getUniformLocation(p,inf.name); }
  return {p,u};
}
const frag = src => program(LIB+src);

function use(P,uni){
  gl.useProgram(P.p); let unit=0;
  for(const k in uni){
    const loc=P.u[k]; if(loc==null) continue; const v=uni[k];
    if(v && v.tex){ gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,v.tex); gl.uniform1i(loc,unit++); }
    else if(typeof v==='number') gl.uniform1f(loc,v);
    else if(v && v.v4) gl.uniform4fv(loc,v.v4);
    else if(v && v.i!==undefined) gl.uniform1i(loc,v.i);
    else if(v.length===2) gl.uniform2fv(loc,v);
    else if(v.length===3) gl.uniform3fv(loc,v);
    else if(v.length===4) gl.uniform4fv(loc,v);
    else if(v.length===16) gl.uniformMatrix4fv(loc,false,v);
  }
}
function fbo(w,h,o={}){
  let f=o.fmt||HALF; const filter=o.filter??gl.LINEAR;
  if(f.type===gl.FLOAT&&filter!==gl.NEAREST&&!EXT_TFL) f=HALF;   /* a 32-bit float texture read with smoothing comes back BLACK on a GPU that cannot smooth it; 16-bit float is smoothed by every WebGL2 GPU */
  const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,f.internal,w,h,0,gl.RGBA,f.type,null);
  const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  const st=gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if(st!==gl.FRAMEBUFFER_COMPLETE) showErr('Float render targets are not supported on this device (status '+st+').');
  gl.viewport(0,0,w,h); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
  return {tex,fb,w,h,texel:[1/w,1/h],dispose(){gl.deleteTexture(tex);gl.deleteFramebuffer(fb);}};
}
function dfbo(w,h,o){
  let a=fbo(w,h,o), b=fbo(w,h,o);
  return {w,h,texel:[1/w,1/h],get read(){return a},get write(){return b},swap(){const t=a;a=b;b=t;},dispose(){a.dispose();b.dispose();}};
}
function target(t){
  if(t){ gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb); gl.viewport(0,0,t.w,t.h); }
  else { gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight); }
}
function pass(P,uni,t){ use(P,uni); target(t); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); }
function hex2rgb(h){ const n=parseInt(h.slice(1),16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; }
function hex2lin(h){ const n=parseInt(h.slice(1),16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255].map(c=>Math.pow(c,2.2)); }
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

/* tiny mat4 (column-major) */
const V3={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  crs:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm:a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);}};
const M4={
  persp(fy,a,n,f){const t=1/Math.tan(fy/2),nf=1/(n-f);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(f+n)*nf,-1,0,0,2*f*n*nf,0]);},
  look(e,c,up){const z=V3.nrm(V3.sub(e,c)),x=V3.nrm(V3.crs(up,z)),y=V3.crs(z,x);
    return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V3.dot(x,e),-V3.dot(y,e),-V3.dot(z,e),1]);},
  mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;},
  xf(m,v){const o=[0,0,0,0];for(let r=0;r<4;r++)o[r]=m[r]*v[0]+m[4+r]*v[1]+m[8+r]*v[2]+m[12+r]*v[3];return o;}
};

/* pinhole camera shared by ray-marched effects: rd = normalize(f*zoom + uv.x*r + uv.y*u) */
function camBasis(ro,ta){ const f=V3.nrm(V3.sub(ta,ro)), r=V3.nrm(V3.crs(f,[0,1,0])), u=V3.crs(r,f); return {ro,f,r,u}; } // matches M4.look so shader scenes and particles agree
function camProject(c,p,zoom){ const v=V3.sub(p,c.ro), z=V3.dot(v,c.f); if(z<=1e-3) return [.5,-4]; return [V3.dot(v,c.r)*zoom/z/(rw/rh)+.5, V3.dot(v,c.u)*zoom/z+.5]; }
const COLOR_SCHEMA = { colorMode:{v:'Blackbody',options:['Blackbody','Gradient'],label:'Color mode'}, hotColor:'#fff6dc', midColor:'#ff8a1f', coolColor:'#6e1204' };
const colorUni = P => ({uMode:P.colorMode==='Gradient'?1:0, uHot:hex2lin(P.hotColor), uMid:hex2lin(P.midColor), uCool:hex2lin(P.coolColor)});

/* =====================================================================
   POST CHAIN — shared by every effect
   bright-pass -> god rays (GPU Gems 3 ch.13) -> dual bloom -> heat haze
   -> ACES tonemap -> vignette / grain
   ===================================================================== */
const POST_SCHEMA = {'Post · Lens':{
  renderScale:{v:.75,min:.35,max:1,step:.05,rebuild:1,label:'Render scale'},
  exposure:[1,0,4,.01,'Exposure'],
  bloom:[.8,0,4,.01,'Bloom'], bloomThresh:[1,0,4,.05,'Bloom threshold'], bloomRadius:[1,.2,3,.05,'Bloom radius'],
  rays:[0,0,4,.05,'God rays'], rayDensity:[.9,.1,1.5,.01,'Ray length'], rayDecay:[.965,.85,1,.001,'Ray decay'], raySamples:[64,16,128,1,'Ray samples'], rayColor:'#ffe7c7',
  haze:[0,0,.03,.0005,'Heat haze'], hazeScale:[18,2,60,.5,'Haze scale'], hazeSpeed:[1.5,0,6,.05,'Haze speed'],
  vignette:[.35,0,1.5,.01,'Vignette'], grain:[.03,0,.2,.005,'Grain']
},'Post · Color':{
  tonemap:{v:'ACES',options:['ACES','PBR Neutral','None','AgX'],label:'Tone map',title:'ACES: punchy filmic. PBR Neutral: keeps product colours. AgX: soft highlight roll-off that keeps hot colours (fire, embers) from going to flat yellow/white.'}, hue:[0,-180,180,1,'Hue shift°'], saturation:[1,0,2,.01,'Saturation'], vibrance:[0,-1,1,.01,'Vibrance'], contrast:[1,.5,1.6,.01,'Contrast'], sharpen:[0,0,1,.01,'Sharpen (CAS)'], tint:'#ffffff'
}};
let PP=null, scene=null, raysF=null, lowF=null, bloomL=[], rw=2, rh=2;
function initPost(){
  PP={
    pre:frag(`uniform sampler2D uSrc;uniform vec2 uTexel;uniform float uThresh,uKnee;
      void main(){vec2 d=uTexel;vec3 c=(texture(uSrc,vUv-d).rgb+texture(uSrc,vUv+d).rgb+texture(uSrc,vUv+vec2(d.x,-d.y)).rgb+texture(uSrc,vUv+vec2(-d.x,d.y)).rgb)*.25;
      float br=max(c.r,max(c.g,c.b));float s=clamp(br-uThresh+uKnee,0.,2.*uKnee);s=s*s/(4.*uKnee+1e-4);
      o=vec4(c*max(s,br-uThresh)/max(br,1e-4),1);}`),
    down:frag(`uniform sampler2D uSrc;uniform vec2 uTexel;
      void main(){vec2 d=uTexel;o=vec4((texture(uSrc,vUv-d).rgb+texture(uSrc,vUv+d).rgb+texture(uSrc,vUv+vec2(d.x,-d.y)).rgb+texture(uSrc,vUv+vec2(-d.x,d.y)).rgb)*.25,1);}`),
    up:frag(`uniform sampler2D uSrc;uniform vec2 uTexel;uniform float uR;
      void main(){vec2 d=uTexel*uR;vec3 c=texture(uSrc,vUv).rgb*4.;
      c+=(texture(uSrc,vUv+vec2(-d.x,0)).rgb+texture(uSrc,vUv+vec2(d.x,0)).rgb+texture(uSrc,vUv+vec2(0,-d.y)).rgb+texture(uSrc,vUv+vec2(0,d.y)).rgb)*2.;
      c+=texture(uSrc,vUv-d).rgb+texture(uSrc,vUv+d).rgb+texture(uSrc,vUv+vec2(d.x,-d.y)).rgb+texture(uSrc,vUv+vec2(-d.x,d.y)).rgb;
      o=vec4(c/16.,1);}`),
    // GPU Gems 3, ch.13 — Volumetric Light Scattering as a Post-Process (Mitchell)
    rays:frag(`uniform sampler2D uSrc;uniform vec2 uLight;uniform float uDensity,uDecay,uN,uFade;
      /* uFade (an effect asks with rayFade): the march is never longer than 0.42 of the screen, so its steps stay close together; each pixel starts at its own
         offset; and the rays fade out as the light leaves the frame. Without these a small bright highlight with the light far off screen was copied a few times in a row
         towards the light (stepped ghost copies) instead of being smeared into a ray. */
      void main(){vec2 uv=vUv;vec2 d=(uv-uLight)*uDensity;float k=1.;
      if(uFade>.5){ d*=min(1.,.42/max(length(d),1e-4)); vec2 q=abs(uLight-.5); k=1.-smoothstep(.55,1.3,max(q.x,q.y)); if(k<=0.){ o=vec4(0.,0.,0.,1.); return; } }
      vec2 dl=d/uN;float il=1.,sum=0.;vec3 acc=vec3(0);
      if(uFade>.5) uv-=dl*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<128;i++){if(float(i)>=uN)break;uv-=dl;acc+=texture(uSrc,uv).rgb*il;sum+=il;il*=uDecay;}
      o=vec4(acc/max(sum,1.)*2.*k,1);}`),
    blit:frag(`uniform sampler2D uSrc;void main(){o=texture(uSrc,vUv);}`),
    comp:frag(`vec3 agxTM(vec3 c){ const mat3 toR=mat3(vec3(.6274,.0691,.0164),vec3(.3293,.9195,.088),vec3(.0433,.0113,.8956)); const mat3 fromR=mat3(vec3(1.6605,-.1246,-.0182),vec3(-.5876,1.1329,-.1006),vec3(-.0728,-.0083,1.1187));
 const mat3 ins=mat3(vec3(.856627153315983,.137318972929847,.11189821299995),vec3(.0951212405381588,.761241990602591,.0767994186031903),vec3(.0482516061458583,.101439036467562,.811302368396859));
 const mat3 outs=mat3(vec3(1.1271005818144368,-.1413297634984383,-.14132976349843826),vec3(-.11060664309660323,1.157823702216272,-.11060664309660294),vec3(-.016493938717834573,-.016493938717834257,1.2519364065950405));
 c=ins*(toR*c); c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=c*c, x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
 c=pow(max(outs*c,0.),vec3(2.2)); return clamp(fromR*c,0.,1.); }
uniform sampler2D uScene,uBloom,uRays;uniform int uTM;uniform float uExposure,uBloomI,uRaysI,uHaze,uHazeScale,uHazeSpeed,uTime,uVig,uGrain,uAspect,uHue,uSat,uCon,uVib,uSharp;uniform vec2 uTx;uniform vec3 uRayCol,uTint;uniform vec4 uCamFx,uCamFx2;uniform vec3 uFlashC; uniform sampler2D uLut; uniform float uLutK;
      void main(){vec2 uv=vUv;
       if(uHaze>0.){float m=clamp(dot(texture(uBloom,uv-vec2(0.,.05)).rgb,vec3(.3,.5,.2))*1.5,0.,1.);
        vec3 q=vec3(uv.x*uAspect*uHazeScale,uv.y*uHazeScale-uTime*uHazeSpeed*2.,uTime*uHazeSpeed);
        uv+=(vec2(noise(q),noise(q+vec3(13.1,7.7,3.3)))-.5)*uHaze*m;}
       /* a camera's screen effects (an effect asks with cur.camFx; all zero otherwise): uCamFx = speed blur, colour fringe, vignette, grain; uCamFx2 = letterbox, hit flash */
       vec2 cd=vUv-.5; float cr=length(cd*vec2(uAspect,1.)); vec3 c;
       if(uCamFx.x+uCamFx.y>0.){ float k=uCamFx.x*.035*smoothstep(.05,.6,cr), ca=uCamFx.y*.006*cr; c=vec3(0.);
        for(int i=0;i<10;i++){ vec2 o2=-cd*k*float(i)/9.; c+=vec3(texture(uScene,uv+o2+cd*ca).r,texture(uScene,uv+o2).g,texture(uScene,uv+o2-cd*ca).b); } c/=10.; }
       else c=texture(uScene,uv).rgb;
       c=(any(isnan(c))||any(isinf(c)))?vec3(0):min(c,vec3(1e3));
       if(uCamFx.z+uCamFx.w+uCamFx2.y>0.){ c*=1.-uCamFx.z*smoothstep(.25,.95,cr); c=mix(c,uFlashC*1.4,uCamFx2.y*smoothstep(.15,.85,cr)*.8);
        c+=(hash(vec3(gl_FragCoord.xy*1.37,fract(uTime*7.1)*100.+17.))-.5)*uCamFx.w*.06*(c+.05); c=max(c,0.); }
       if(uSharp>0.){ // contrast-adaptive sharpening (CAS-style): cross taps, amount backs off near high local contrast
        vec3 a=min(texture(uScene,uv-vec2(uTx.x,0)).rgb,vec3(1e3)), b=min(texture(uScene,uv+vec2(uTx.x,0)).rgb,vec3(1e3)), d=min(texture(uScene,uv-vec2(0,uTx.y)).rgb,vec3(1e3)), e=min(texture(uScene,uv+vec2(0,uTx.y)).rgb,vec3(1e3));
        vec3 L=vec3(.299,.587,.114); float lc=dot(c,L), la=dot(a,L), lb=dot(b,L), ld=dot(d,L), le=dot(e,L);
        float mn=min(lc,min(min(la,lb),min(ld,le))), mx=max(lc,max(max(la,lb),max(ld,le))); mn/=1.+mn; mx/=1.+mx;
        float amp=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-4),0.,1.)), w=-amp/mix(8.,4.,uSharp);
        c=max((c+(a+b+d+e)*w)/(1.+4.*w),0.); } c+=texture(uBloom,uv).rgb*uBloomI+texture(uRays,vUv).rgb*uRaysI*uRayCol;
       c=uTM==1?clamp(pbrNeutral(max(c*uExposure,0.)),0.,1.):uTM==2?clamp(c*uExposure,0.,1.):uTM==3?agxTM(max(c*uExposure,0.)):aces(c*uExposure);c=pow(c,vec3(1./2.2));
       c=(c-.5)*uCon+.5; c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,uSat);
       if(uVib!=0.){ float s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.+uVib*(1.-s)*(uVib>0.?1.5:1.)); } if(uHue!=0.) c=hueShift(c,uHue); c*=uTint;
       if(uLutK>0.){ vec3 g=clamp(c,0.,1.)*31.; float b=floor(g.b); vec2 o=vec2((g.r+.5)/1024.,(g.g+.5)/32.); c=mix(c,mix(texture(uLut,o+vec2(b/32.,0.)).rgb,texture(uLut,o+vec2(min(b+1.,31.)/32.,0.)).rgb,g.b-b),uLutK); }   /* a colour grade (GameEngine.grade, renderer/pe_grade.js) */
       vec2 d=vUv-.5;c*=1.-uVig*dot(d,d)*2.;
       c+=(hash(vec3(gl_FragCoord.xy,fract(uTime*7.)*100.))-.5)*uGrain;
       if(abs(cd.y)>.5-uCamFx2.x) c=vec3(0.);
       o=vec4(c,1);}`)
  };
}
function resizeTargets(){
  const S=state[cur.id];
  const dpr=Math.min(window.devicePixelRatio||1,2)*S.post.renderScale;
  rw=Math.max(16,Math.round(canvas.clientWidth*dpr)); rh=Math.max(16,Math.round(canvas.clientHeight*dpr));
  canvas.width=rw; canvas.height=rh;
  scene&&scene.dispose(); scene=fbo(rw,rh);
  raysF&&raysF.dispose(); raysF=fbo(Math.max(8,rw>>1),Math.max(8,rh>>1));
  bloomL.forEach(f=>f.dispose()); bloomL=[];
  let w=rw>>1,h=rh>>1; for(let i=0;i<6&&w>=8&&h>=8;i++){ bloomL.push(fbo(w,h)); w>>=1; h>>=1; }
  cur.build(S.fx);
}
function runPost(P,t,light){
  pass(PP.pre,{uSrc:scene,uTexel:scene.texel,uThresh:P.bloomThresh,uKnee:.5},bloomL[0]);
  if(P.rays>0) pass(PP.rays,{uSrc:bloomL[0],uLight:light||[.5,.5],uDensity:P.rayDensity,uDecay:P.rayDecay,uN:P.raySamples,uFade:cur.rayFade?1:0},raysF);
  else { target(raysF); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT); }
  for(let i=1;i<bloomL.length;i++) pass(PP.down,{uSrc:bloomL[i-1],uTexel:bloomL[i-1].texel},bloomL[i]);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
  for(let i=bloomL.length-2;i>=0;i--) pass(PP.up,{uSrc:bloomL[i+1],uTexel:bloomL[i+1].texel,uR:P.bloomRadius},bloomL[i]);
  gl.disable(gl.BLEND);
  pass(PP.comp,{uScene:scene,uBloom:bloomL[0],uRays:raysF,uTM:{i:Math.max(0,['ACES','PBR Neutral','None','AgX'].indexOf(P.tonemap||'ACES'))},uExposure:P.exposure,uBloomI:P.bloom/bloomL.length,uRaysI:P.rays,uRayCol:hex2lin(P.rayColor),
    uHaze:P.haze,uHazeScale:P.hazeScale,uHazeSpeed:P.hazeSpeed,uTime:t,uVig:P.vignette,uGrain:P.grain,uAspect:rw/rh,
    uHue:P.hue*Math.PI/180,uSat:P.saturation,uCon:P.contrast,uTint:hex2rgb(P.tint),uVib:P.vibrance||0,uSharp:P.sharpen||0,uTx:[1/rw,1/rh],
    ...(cf=>({uCamFx:cf?[cf.blur||0,cf.ca||0,cf.vig||0,cf.grain||0]:[0,0,0,0],uCamFx2:cf?[cf.bars||0,cf.flash||0,0,0]:[0,0,0,0],uFlashC:cf&&cf.flashC||[1,1,1]}))(cur.camFx),...(g=>g&&g.tex?{uLut:{tex:g.tex},uLutK:g.k}:{uLutK:0})(cur.grade)},null);
}

/* =====================================================================
   FXR — shared render library. ONE implementation of each engine technique,
   used by Render Lab and by any example that opts in. Examples stay
   self-contained; they just call FXR the way they'd call a library.
   Contents
     FXR.glsl.cam          rayDir() for full-screen passes (uRo,uF,uR,uU,uAspect,uZoom)
     FXR.glsl.csm          cascaded-shadow lookup: fxrCSM(p,n,eye,camF,out ci)
     FXR.glsl.forwardPlus  tiled point lights: fxrPoints(p,n,v,alb,rough,out cnt)
     FXR.camU()            camera uniforms for FXR.glsl.cam
     FXR.hbao.run()        HBAO + depth-aware bilateral blur from any normal/distance textures
     FXR.planes/boxVisible/segHitsBox   frustum + occluder culling
     FXR.cascades()        practical-split CSM matrices with sphere fit + texel snapping
     FXR.shadowAtlas()     2048 depth atlas (4 × 1024 tiles, hardware PCF compare)
     FXR.tiler()           Forward+ light binning into 32-px tiles (≤15 lights / tile)
     FXR.lightTex()        light list texture (row 0 pos+radius, row 1 colour+intensity)
     FXR.gbuffer()         MRT G-buffer with depth
     FXR.geo / mesh()      box · cylinder · sphere geometry; instanced mesh helpers
     FXR.rawTex()          float data texture
   ===================================================================== */
const FXR={
  glsl:{
    cam:`uniform vec3 uRo,uF,uR,uU; uniform float uAspect,uZoom;
      vec3 rayDir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(uAspect,1.); return normalize(uF*uZoom+q.x*uR+q.y*uU); }`,
    csm:`
      uniform highp sampler2DShadow uShadow; uniform mat4 uC0,uC1,uC2,uC3; uniform vec4 uSplit; uniform int uNC; uniform float uPCF;
      float fxrCSM(vec3 p,vec3 n,vec3 eye,vec3 camF,out int ci){ ci=-1; if(uNC<=0) return 1.; float vd=dot(p-eye,camF);
        for(int i=0;i<4;i++){ if(i>=uNC) break; if(vd<uSplit[i]){ ci=i; break; } } if(ci<0) return 1.;
        mat4 M=ci==0?uC0:ci==1?uC1:ci==2?uC2:uC3; vec4 l=M*vec4(p+n*(.04+.04*float(ci)),1.); vec3 q=l.xyz/l.w*.5+.5;
        if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1)))) return 1.;
        vec2 off=vec2(float(ci%2),float(ci/2))*.5; float s=0.; vec2 tx=vec2(1./2048.)*uPCF;
        if(ci>0){ for(int k=0;k<4;k++){ vec2 o=vec2(float(k%2),float(k/2))*2.-1.; s+=texture(uShadow,vec3(clamp(q.xy*.5+off+o*tx*.75,off+.0005,off+.4995),q.z-.0012)); } return s*.25; }   /* farther cascades: 4 filtered taps cover the same 3x3 footprint (each tap is itself a 2x2 filter) at less than half the cost */
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) s+=texture(uShadow,vec3(clamp(q.xy*.5+off+vec2(x,y)*tx,off+.0005,off+.4995),q.z-.0012));
        return s/9.; }`,
    forwardPlus:`
      uniform sampler2D uLights,uTiles; uniform int uNL,uTiled,uTilesX,uTileSz;
      vec3 fxrOnePL(int i,vec3 p,vec3 n,vec3 v,vec3 alb,float ro){ vec4 a=texelFetch(uLights,ivec2(i,0),0), c=texelFetch(uLights,ivec2(i,1),0);
        vec3 L=a.xyz-p; float d=length(L); if(d>a.w) return vec3(0.); L/=d; float x=d/a.w, win=pow(clamp(1.-x*x*x*x,0.,1.),2.), att=win/(1.+d*d*.6);
        vec3 h=normalize(L+v); float nl=max(dot(n,L),0.), sp=pow(max(dot(n,h),0.),mix(16.,96.,1.-ro))*(1.-ro)*.6;
        return c.rgb*c.a*att*(alb+sp)*nl; }
      vec3 fxrPoints(vec3 p,vec3 n,vec3 v,vec3 alb,float ro,out float cnt){ vec3 acc=vec3(0.); cnt=0.;
        if(uTiled==0){ for(int i=0;i<256;i++){ if(i>=uNL) break; acc+=fxrOnePL(i,p,n,v,alb,ro); } cnt=float(uNL); return acc; }
        ivec2 t=ivec2(gl_FragCoord.xy)/uTileSz; int bx=t.x*4; int k=int(texelFetch(uTiles,ivec2(bx,t.y),0).x+.5); cnt=float(k);
        for(int j=0;j<15;j++){ if(j>=k) break; int q=j+1; vec4 hv=texelFetch(uTiles,ivec2(bx+q/4,t.y),0); acc+=fxrOnePL(int(hv[q%4]+.5),p,n,v,alb,ro); }
        return acc; }`
  },
  camU(eye,cam,zoom,aspect){ return {uRo:eye,uF:cam.f,uR:cam.r,uU:cam.u,uAspect:aspect,uZoom:zoom}; },

  /* ---- HBAO (after NVIDIA HBAO+): normal from nTex.xyz, linear distance from dTex.a ---- */
  hbao:{ P:null,
    init(){ if(this.P) return; this.P={
      ao:frag(FXR.glsl.cam+`uniform sampler2D uN,uD; uniform float uRad,uStr,uBias,uDirs,uSteps;
        void main(){ float t=texture(uD,vUv).a; if(t<=0.||t>5e4){ o=vec4(1.); return; } vec3 P=uRo+rayDir(vUv)*t, N=texture(uN,vUv).xyz;
          float ruv=min(uRad*uZoom/t*.5,.12), rot=hash(vec3(gl_FragCoord.xy,1.))*6.2832, jit=hash(vec3(gl_FragCoord.yx,2.)), occ=0.;
          for(int i=0;i<12;i++){ if(float(i)>=uDirs) break; float a=rot+float(i)*6.2832/uDirs; vec2 dv=vec2(cos(a)/uAspect,sin(a)); float hm=0.;
            for(int s=0;s<8;s++){ if(float(s)>=uSteps) break; vec2 uv2=vUv+dv*ruv*(float(s)+jit)/uSteps; if(any(lessThan(uv2,vec2(0)))||any(greaterThan(uv2,vec2(1)))) break;
              float t2=texture(uD,uv2).a; if(t2<=0.||t2>5e4) continue; vec3 V=uRo+rayDir(uv2)*t2-P; float l=length(V); if(l<1e-4) continue;
              hm=max(hm,(dot(N,V/l)-uBias)*clamp(1.-l*l/(uRad*uRad),0.,1.)); }
            occ+=hm; }
          o=vec4(vec3(pow(clamp(1.-uStr*occ/uDirs,0.,1.),1.5)),1.); }`),
      blur:frag(`uniform sampler2D uSrc,uD; uniform vec2 uDir;
        void main(){ float t0=texture(uD,vUv).a, s=0., w=0.; for(int i=-4;i<=4;i++){ vec2 uv=vUv+uDir*float(i); float t=texture(uD,uv).a, k=exp(-float(i*i)*.12)*exp(-abs(t-t0)/max(t0,.1)*28.); s+=texture(uSrc,uv).r*k; w+=k; }
          o=vec4(vec3(s/max(w,1e-5)),1.); }`) }; },
    /* o: {nTex,dTex,camU,dst,tmp,radius,strength,bias,dirs,steps,blur} — result in dst.r */
    run(o){ this.init();
      pass(this.P.ao,{...o.camU,uN:o.nTex,uD:o.dTex,uRad:o.radius,uStr:o.strength,uBias:o.bias??.1,uDirs:o.dirs??6,uSteps:o.steps??4},o.dst);
      if(o.blur!==false){ pass(this.P.blur,{uSrc:o.dst,uD:o.dTex,uDir:[1.4/o.dst.w,0]},o.tmp); pass(this.P.blur,{uSrc:o.tmp,uD:o.dTex,uDir:[0,1.4/o.dst.h]},o.dst); } }
  },

  /* ---- culling ---- */
  planes(VP){ const m=VP, r=k=>[m[k],m[4+k],m[8+k],m[12+k]], r0=r(0),r1=r(1),r2=r(2),r3=r(3), pl=[];
    for(const [a,s] of [[r0,1],[r0,-1],[r1,1],[r1,-1],[r2,1],[r2,-1]]) pl.push([r3[0]+s*a[0],r3[1]+s*a[1],r3[2]+s*a[2],r3[3]+s*a[3]]); return pl; },
  boxVisible(pl,mn,mx){ for(const p of pl){ const x=p[0]>0?mx[0]:mn[0], y=p[1]>0?mx[1]:mn[1], z=p[2]>0?mx[2]:mn[2]; if(p[0]*x+p[1]*y+p[2]*z+p[3]<0) return false; } return true; },
  segHitsBox(o,p,mn,mx){ let t0=0,t1=1; for(let k=0;k<3;k++){ const d=p[k]-o[k]; if(Math.abs(d)<1e-9){ if(o[k]<mn[k]||o[k]>mx[k]) return false; continue; }
      let a=(mn[k]-o[k])/d, b=(mx[k]-o[k])/d; if(a>b){ const s=a;a=b;b=s; } t0=Math.max(t0,a); t1=Math.min(t1,b); if(t0>t1) return false; } return t1>0&&t0<1; },
  /* box mn..mx is hidden if every corner + centre is behind one of the occluder boxes */
  occluded(eye,mn,mx,occMin,occMax){ const pts=[]; for(let i=0;i<8;i++) pts.push([i&1?mx[0]:mn[0],i&2?mx[1]:mn[1],i&4?mx[2]:mn[2]]); pts.push([(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2]);
    const dd=Math.hypot((mn[0]+mx[0])/2-eye[0],(mn[2]+mx[2])/2-eye[2]), cand=[];
    for(let i=0;i<occMin.length;i++){ if(Math.hypot((occMin[i][0]+occMax[i][0])/2-eye[0],(occMin[i][2]+occMax[i][2])/2-eye[2])<dd+2) cand.push(i); }
    for(const p of pts){ let hid=false; for(const i of cand) if(FXR.segHitsBox(eye,p,occMin[i],occMax[i])){ hid=true; break; } if(!hid) return false; } return true; },

  /* ---- cascaded shadow maps: o {eye,cam,fov,aspect,near,far,count,sunL,res} → {mats,splits} ---- */
  cascades(o){ const mats=[], splits=[0,0,0,0], n=o.near, f=o.far, lam=.75, res=o.res||1024;
    const up=Math.abs(o.sunL[1])>.97?[1,0,0]:[0,1,0], LV=M4.look([o.sunL[0]*200,o.sunL[1]*200,o.sunL[2]*200],[0,0,0],up);
    let prev=n;
    for(let i=0;i<o.count;i++){ const fr=(i+1)/o.count, s=lam*n*Math.pow(f/n,fr)+(1-lam)*(n+(f-n)*fr); splits[i]=s;
      const tn=Math.tan(o.fov/2), mid=(prev+s)/2, hh=s*tn, ww=hh*o.aspect, R=Math.hypot(ww,hh,(s-prev)/2)*1.02;
      const c=[o.eye[0]+o.cam.f[0]*mid,o.eye[1]+o.cam.f[1]*mid,o.eye[2]+o.cam.f[2]*mid], lc=M4.xf(LV,[...c,1]), tex=2*R/res;
      const cx=Math.round(lc[0]/tex)*tex, cy=Math.round(lc[1]/tex)*tex, zn=-lc[2]-250, zf=-lc[2]+250;
      const O=new Float32Array([1/R,0,0,0, 0,1/R,0,0, 0,0,-2/(zf-zn),0, -cx/R,-cy/R,-(zf+zn)/(zf-zn),1]);
      mats.push(M4.mul(O,LV)); prev=s; }
    return {mats,splits}; },
  shadowAtlas(size=2048){ const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    [['TEXTURE_MIN_FILTER',gl.LINEAR],['TEXTURE_MAG_FILTER',gl.LINEAR],['TEXTURE_WRAP_S',gl.CLAMP_TO_EDGE],['TEXTURE_WRAP_T',gl.CLAMP_TO_EDGE],['TEXTURE_COMPARE_MODE',gl.COMPARE_REF_TO_TEXTURE],['TEXTURE_COMPARE_FUNC',gl.LEQUAL]].forEach(([k,v])=>gl.texParameteri(gl.TEXTURE_2D,gl[k],v));
    const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return {tex,fb,w:size,h:size,size,tile(i){ gl.viewport((i%2)*size/2,(i>>1)*size/2,size/2,size/2); },dispose(){ gl.deleteTexture(tex); gl.deleteFramebuffer(fb); }}; },
  /* uniforms for FXR.glsl.csm */
  csmU(atlas,cs,count,pcf,fallback){ return {uShadow:{tex:atlas.tex},uC0:cs.mats[0]||fallback,uC1:cs.mats[1]||fallback,uC2:cs.mats[2]||fallback,uC3:cs.mats[3]||fallback,
    uSplit:[cs.splits[0]||1e9,cs.splits[1]||1e9,cs.splits[2]||1e9,cs.splits[3]||1e9],uNC:{i:count},uPCF:pcf}; },

  /* ---- Forward+ ---- */
  rawTex(w,h){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); ['TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER'].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,gl[k],gl.NEAREST));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null);
    return {tex:t,w,h,dispose(){ gl.deleteTexture(t); }}; },
  lightTex(max=256){ const T=FXR.rawTex(max,2), buf=new Float32Array(max*8); let n=0;
    return {tex:T.tex,max,get n(){ return n; },buf,list:[],
      clear(){ n=0; this.list.length=0; },
      add(p,r,col,I){ if(n>=max) return; buf.set([p[0],p[1],p[2],r],n*4); buf.set([col[0],col[1],col[2],I],(max+n)*4); this.list.push({p,r}); n++; },
      upload(){ gl.bindTexture(gl.TEXTURE_2D,T.tex); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,max,2,gl.RGBA,gl.FLOAT,buf); },
      dispose(){ T.dispose(); }}; },
  tiler(w,h,TS=32){ const tx=Math.ceil(w/TS), ty=Math.ceil(h/TS), T=FXR.rawTex(tx*4,ty), buf=new Float32Array(tx*4*ty*4);
    return {tex:T.tex,tx,ty,TS,sum:0,
      /* lights: [{p,r}], view {eye,cam,zoom,aspect,near} */
      bin(lights,v){ buf.fill(0); let sum=0;
        lights.forEach((l,i)=>{ const d=[l.p[0]-v.eye[0],l.p[1]-v.eye[1],l.p[2]-v.eye[2]], vz=V3.dot(d,v.cam.f), r=l.r; if(vz<-r) return;
          let x0=0,x1=tx-1,y0=0,y1=ty-1;
          if(vz-r>v.near){ const sx=(V3.dot(d,v.cam.r)/vz*v.zoom/v.aspect*.5+.5)*w, sy=(V3.dot(d,v.cam.u)/vz*v.zoom*.5+.5)*h, sr=r/(vz-r)*v.zoom*.5*h;
            x0=Math.max(0,Math.floor((sx-sr)/TS)); x1=Math.min(tx-1,Math.floor((sx+sr)/TS)); y0=Math.max(0,Math.floor((sy-sr)/TS)); y1=Math.min(ty-1,Math.floor((sy+sr)/TS)); if(x0>x1||y0>y1) return; }
          for(let yy=y0;yy<=y1;yy++) for(let xx=x0;xx<=x1;xx++){ const b=(yy*tx*4+xx*4)*4, k=buf[b]; if(k>=15) continue; const q=k+1; buf[b+(q>>2)*4+(q&3)]=i; buf[b]=k+1; sum++; } });
        gl.bindTexture(gl.TEXTURE_2D,T.tex); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,tx*4,ty,gl.RGBA,gl.FLOAT,buf); this.sum=sum; return sum; },
      dispose(){ T.dispose(); }}; },
  /* uniforms for FXR.glsl.forwardPlus */
  fplusU(lt,tl,tiled){ return {uLights:{tex:lt.tex},uTiles:{tex:tl.tex},uNL:{i:lt.n},uTiled:{i:tiled?1:0},uTilesX:{i:tl.tx},uTileSz:{i:tl.TS}}; },

  /* ---- G-buffer: fmts e.g. [{},{fmt:FULL,filter:gl.NEAREST},{}] ---- */
  gbuffer(w,h,fmts){ const T=fmts.map(f=>fbo(w,h,f)), fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    T.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t.tex,0)); gl.drawBuffers(T.map((t,i)=>gl.COLOR_ATTACHMENT0+i));
    const db=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,db); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,db);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); return {T,fb,db,w,h,dispose(){ T.forEach(t=>t.dispose()); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(db); }}; },

  /* ---- geometry (base on y=0, unit size) + instanced meshes (per-instance: vec4 pos+rotY, vec4 scale+seed at locations 2,3) ---- */
  geo:{
    box(){ const P=[],N=[],I=[]; for(const [ax,u,v,s] of [[0,1,2,1],[0,2,1,-1],[1,2,0,1],[1,0,2,-1],[2,0,1,1],[2,1,0,-1]]){ const b=P.length/3;
        for(const [a,c] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ const p=[0,0,0],n=[0,0,0]; p[ax]=.5*s; n[ax]=s; p[u]=.5*a; p[v]=.5*c; p[1]+=.5; P.push(...p); N.push(...n); } I.push(b,b+1,b+2,b,b+2,b+3); } return {P,N,I}; },
    cyl(seg){ const P=[],N=[],I=[]; for(let i=0;i<=seg;i++){ const a=i/seg*Math.PI*2, c=Math.cos(a), s=Math.sin(a); P.push(c*.5,0,s*.5, c*.5,1,s*.5); N.push(c,0,s, c,0,s); }
      for(let i=0;i<seg;i++){ const k=i*2; I.push(k,k+1,k+2,k+1,k+3,k+2); }
      for(const [y,ny] of [[1,1],[0,-1]]){ const c0=P.length/3; P.push(0,y,0); N.push(0,ny,0); for(let i=0;i<=seg;i++){ const a=i/seg*Math.PI*2; P.push(Math.cos(a)*.5,y,Math.sin(a)*.5); N.push(0,ny,0); } for(let i=0;i<seg;i++) I.push(c0,c0+1+i,c0+2+i); }
      return {P,N,I}; },
    sph(nu,nv){ const P=[],N=[],I=[]; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const t=j/nv*Math.PI, a=i/nu*Math.PI*2, n=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)]; N.push(...n); P.push(n[0]*.5,n[1]*.5+.5,n[2]*.5); }
      for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+nu+1; I.push(a,b,a+1,a+1,b,b+1); } return {P,N,I}; }
  },
  /* GLSL vertex shader for FXR meshes: provides vW, vN, vL (local scaled pos), vSeed */
  meshVS:`#version 300 es
    precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aI0; layout(location=3) in vec4 aI1;
    uniform mat4 uVP; out vec3 vW,vN,vL; out float vSeed;
    void main(){ float c=cos(aI0.w), s=sin(aI0.w); mat3 R=mat3(c,0,-s, 0,1,0, s,0,c); vec3 lp=aP*aI1.xyz; vW=R*lp+aI0.xyz; vN=normalize(R*(aN/aI1.xyz)); vL=lp; vSeed=aI1.w; gl_Position=uVP*vec4(vW,1.); }`,
  mesh(g){ const vao=gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); const V=new Float32Array(g.P.length*2);
    for(let i=0;i<g.P.length/3;i++){ V.set(g.P.slice(i*3,i*3+3),i*6); V.set(g.N.slice(i*3,i*3+3),i*6+3); }
    gl.bufferData(gl.ARRAY_BUFFER,V,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    const ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.I),gl.STATIC_DRAW);
    const inst=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,inst);
    for(const [loc,off] of [[2,0],[3,16]]){ gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,4,gl.FLOAT,false,32,off); gl.vertexAttribDivisor(loc,1); }
    gl.bindVertexArray(quadVAO);
    return {vao,inst,n:g.I.length,cap:0,
      upload(d){ gl.bindBuffer(gl.ARRAY_BUFFER,inst); if(d.length>this.cap){ gl.bufferData(gl.ARRAY_BUFFER,d,gl.DYNAMIC_DRAW); this.cap=d.length; } else gl.bufferSubData(gl.ARRAY_BUFFER,0,d); },
      at(firstInstance){ gl.bindBuffer(gl.ARRAY_BUFFER,inst); gl.vertexAttribPointer(2,4,gl.FLOAT,false,32,firstInstance*32); gl.vertexAttribPointer(3,4,gl.FLOAT,false,32,firstInstance*32+16); },
      draw(count,first=0){ gl.bindVertexArray(vao); this.at(first); gl.drawElementsInstanced(gl.TRIANGLES,this.n,gl.UNSIGNED_SHORT,0,count); },
      drawData(d,count){ this.upload(d); this.draw(count); gl.bindVertexArray(quadVAO); }}; }
};

/* ---- torus geometry (ring in the XZ plane, axis Y) ---- */
FXR.geo.torus=function(R,r,nu=48,nv=16){ const P=[],N=[],I=[]; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const u=i/nu*Math.PI*2, v=j/nv*Math.PI*2, cu=Math.cos(u), su=Math.sin(u), cv=Math.cos(v), sv=Math.sin(v);
    P.push((R+r*cv)*cu,r*sv,(R+r*cv)*su); N.push(cv*cu,sv,cv*su); }
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+nu+1; I.push(a,a+1,b,a+1,b+1,b); } return {P,N,I}; };

/* =====================================================================
   FXR.refl — reflections (v41, first used by Reflection Lab). One implementation of each piece:
     mirror(n,d)          4×4 mirror matrix for the plane n·x = d (n unit)
     planeView(VR,n,p0)   that plane seen from a (mirrored) view matrix, ready for oblique()
     oblique(proj,C)      Lengyel's oblique near-plane clipping: plane C (view space, camera on its negative side)
                          becomes the near plane, so the mirrored camera never draws what is behind the mirror
     ortho(...)           orthographic projection (shadow maps)
     planar(w,h)          mip-mapped HDR colour + depth target for a mirrored-camera pass (mips = roughness blur)
     cube(size)           mip-mapped HDR cubemap target: six face framebuffers + one depth buffer
     FACES / faceView(e,i) / faceBasis(i)   the six 90° cube cameras (standard OpenGL orientation)
     bindCube(P,name,tex,unit) · dummy2D() · dummyCube()
     glsl.boxProject      parallax-corrected (box-projected) cubemap direction (after Lagarde / Bjorke)
     glsl.isect           analytic ray hits: sphere, oriented box, capped cylinder, torus (sphere-traced)
     glsl.ssr             screen-space reflection march, after David Lettier's "3D Game Shaders For Beginners"
                          (BSD-3): pixel-stride march with perspective-correct depth, binary refinement,
                          visibility fades (facing camera, depth error, distance, screen edge)
   ===================================================================== */
FXR.refl={
  mirror(n,d){ const M=new Float32Array(16); for(let c=0;c<3;c++) for(let r=0;r<3;r++) M[c*4+r]=(r===c?1:0)-2*n[r]*n[c]; for(let r=0;r<3;r++) M[12+r]=2*d*n[r]; M[15]=1; return M; },
  mirrorPoint(p,n,d){ const s=2*(V3.dot(n,p)-d); return [p[0]-s*n[0],p[1]-s*n[1],p[2]-s*n[2]]; },
  planeView(VR,n,p0){ const nv=[0,1,2].map(r=>VR[r]*n[0]+VR[4+r]*n[1]+VR[8+r]*n[2]), pv=M4.xf(VR,[p0[0],p0[1],p0[2],1]); return [nv[0],nv[1],nv[2],-(nv[0]*pv[0]+nv[1]*pv[1]+nv[2]*pv[2])]; },
  oblique(Pm,C){ const m=new Float32Array(Pm), sg=x=>x>0?1:x<0?-1:0, q=[(sg(C[0])+m[8])/m[0],(sg(C[1])+m[9])/m[5],-1,(1+m[10])/m[14]];
    const k=2/(C[0]*q[0]+C[1]*q[1]+C[2]*q[2]+C[3]*q[3]); m[2]=C[0]*k; m[6]=C[1]*k; m[10]=C[2]*k+1; m[14]=C[3]*k; return m; },
  ortho(l,r,b,t,n,f){ return new Float32Array([2/(r-l),0,0,0, 0,2/(t-b),0,0, 0,0,-2/(f-n),0, -(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]); },
  planar(w,h){ const lv=Math.floor(Math.log2(Math.max(w,h)))+1, tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex); gl.texStorage2D(gl.TEXTURE_2D,lv,gl.RGBA16F,w,h);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    const db=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,db); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,db);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return {tex,fb,db,w,h,levels:lv,mip(){ gl.bindTexture(gl.TEXTURE_2D,tex); gl.generateMipmap(gl.TEXTURE_2D); },dispose(){ gl.deleteTexture(tex); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(db); }}; },
  cube(size){ const lv=Math.floor(Math.log2(size))+1, tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP,tex); gl.texStorage2D(gl.TEXTURE_CUBE_MAP,lv,gl.RGBA16F,size,size);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    ['TEXTURE_WRAP_S','TEXTURE_WRAP_T','TEXTURE_WRAP_R'].forEach(k=>gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl[k],gl.CLAMP_TO_EDGE));
    const db=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,db); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,size,size);
    const faces=[0,1,2,3,4,5].map(i=>{ const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,tex,0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,db); return {fb,w:size,h:size}; });
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return {tex,db,faces,size,levels:lv,mip(){ gl.bindTexture(gl.TEXTURE_CUBE_MAP,tex); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); },dispose(){ gl.deleteTexture(tex); gl.deleteRenderbuffer(db); faces.forEach(f=>gl.deleteFramebuffer(f.fb)); }}; },
  FACES:[[[1,0,0],[0,-1,0]],[[-1,0,0],[0,-1,0]],[[0,1,0],[0,0,1]],[[0,-1,0],[0,0,-1]],[[0,0,1],[0,-1,0]],[[0,0,-1],[0,-1,0]]],
  faceView(e,i){ const [f,u]=FXR.refl.FACES[i]; return M4.look(e,[e[0]+f[0],e[1]+f[1],e[2]+f[2]],u); },
  faceBasis(i){ const [f,up]=FXR.refl.FACES[i], z=[-f[0],-f[1],-f[2]], x=V3.nrm(V3.crs(up,z)), y=V3.crs(z,x); return {f,r:x,u:y}; },
  bindCube(P,name,tex,unit){ const l=P.u[name]; if(l==null) return; gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_CUBE_MAP,tex); gl.uniform1i(l,unit); },
  dummy2D(){ if(this._d2) return this._d2; const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4)); return this._d2={tex:t,w:1,h:1}; },
  dummyCube(){ if(this._dc) return this._dc; const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP,t); for(let i=0;i<6;i++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4)); return this._dc=t; },
  glsl:{
    boxProject:`
      vec3 fxrBoxProject(vec3 p,vec3 R,vec3 bmin,vec3 bmax,vec3 c){ vec3 Rs=R+vec3(equal(R,vec3(0.)))*1e-5; vec3 tf=max((bmax-p)/Rs,(bmin-p)/Rs); float t=min(min(tf.x,tf.y),tf.z); return p+R*max(t,0.)-c; }`,
    isect:`
      mat3 fxrRotYX(float y,float p){ float cy=cos(y),sy=sin(y),cp=cos(p),sp=sin(p); return mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy)*mat3(1.,0.,0., 0.,cp,sp, 0.,-sp,cp); }
      float fxrSph(vec3 ro,vec3 rd,float r,out vec3 n){ float b=dot(ro,rd), c=dot(ro,ro)-r*r, h=b*b-c; if(h<0.) return -1.; float t=-b-sqrt(h); if(t<0.) return -1.; n=(ro+rd*t)/r; return t; }
      float fxrBox(vec3 ro,vec3 rd,vec3 b,out vec3 n){ vec3 sd=rd+vec3(lessThan(abs(rd),vec3(1e-7)))*1e-7; vec3 m=1./sd, k=abs(m)*b, t1=-m*ro-k, t2=-m*ro+k;
        float tN=max(max(t1.x,t1.y),t1.z), tF=min(min(t2.x,t2.y),t2.z); if(tN>tF||tN<0.) return -1.; n=-sign(sd)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz); if(dot(n,n)>1.5) n=t1.x>=t1.y&&t1.x>=t1.z?vec3(-sign(sd.x),0.,0.):t1.y>=t1.z?vec3(0.,-sign(sd.y),0.):vec3(0.,0.,-sign(sd.z)); return tN; }
      float fxrCyl(vec3 ro,vec3 rd,float r,float h,out vec3 n){ float t=1e20; float a=dot(rd.xz,rd.xz), b=dot(ro.xz,rd.xz), c=dot(ro.xz,ro.xz)-r*r;
        if(a>1e-9){ float d=b*b-a*c; if(d>=0.){ float s=(-b-sqrt(d))/a; float y=ro.y+rd.y*s; if(s>0.&&abs(y)<=h){ t=s; vec2 q=(ro.xz+rd.xz*s)/r; n=vec3(q.x,0.,q.y); } } }
        if(abs(rd.y)>1e-9){ for(int k=0;k<2;k++){ float sg=k==0?1.:-1.; float s=(sg*h-ro.y)/rd.y; vec2 q=ro.xz+rd.xz*s; if(s>0.&&s<t&&dot(q,q)<=r*r){ t=s; n=vec3(0.,sg,0.); } } }
        return t<1e19?t:-1.; }
      float fxrTor(vec3 ro,vec3 rd,float R,float r,out vec3 n){ float B=R+r, b=dot(ro,rd), c=dot(ro,ro)-B*B, h=b*b-c; if(h<0.) return -1.; h=sqrt(h);
        float t=max(-b-h,0.), t1=-b+h; if(t1<0.) return -1.;
        for(int i=0;i<56;i++){ vec3 p=ro+rd*t; float d=length(vec2(length(p.xz)-R,p.y))-r; if(d<1e-4*(1.+t)){ float l=max(length(p.xz),1e-5); n=normalize(vec3(p.x*(1.-R/l),p.y,p.z*(1.-R/l))); return t; } t+=d; if(t>t1) break; }
        return -1.; }`,
    ssr:`
      vec2 fxrToUV(vec3 p,out float z){ vec3 v=p-uRo; z=dot(v,uF); vec2 q=vec2(dot(v,uR),dot(v,uU))/max(z,1e-4)*uZoom; return vec2(q.x/uAspect,q.y)*.5+.5; }
      float fxrSceneZ(sampler2D D,vec2 uv){ float t=texture(D,uv).a; return t<=0.?-1.:t*dot(rayDir(uv),uF); }
      /* returns visibility 0..1 and the hit uv. D.a = distance along the view ray. */
      float fxrSSR(sampler2D D,vec3 P,vec3 R,float maxDist,float stride,float maxSteps,float refine,float thick,float jit,out vec2 huv){
        vec2 size=vec2(textureSize(D,0)); vec3 A=P, B=P+R*maxDist; float za,zb; vec2 ua=fxrToUV(A,za), ub=fxrToUV(B,zb); huv=ua;
        if(zb<.05){ float s=(za-.05)/max(za-zb,1e-5); B=A+(B-A)*s; ub=fxrToUV(B,zb); }
        vec2 fa=ua*size, fb=ub*size, d=fb-fa; bool useX=abs(d.x)>=abs(d.y);
        float delta=min((useX?abs(d.x):abs(d.y))*stride,maxSteps); vec2 inc=d/max(delta,.001);
        float s0=0., s1=0., depth=thick; bool hit=false; vec2 fr=fa+inc*jit;
        for(int i=0;i<1024;i++){ if(float(i)>=delta) break; fr+=inc; huv=fr/size; if(huv.x<0.||huv.x>1.||huv.y<0.||huv.y>1.) break;
          s1=clamp(useX?(fr.x-fa.x)/d.x:(fr.y-fa.y)/d.y,0.,1.); float vz=(za*zb)/mix(zb,za,s1), sz=fxrSceneZ(D,huv); depth=vz-sz;
          if(sz>0.&&depth>0.&&depth<thick){ hit=true; break; } s0=s1; }
        if(!hit) return 0.;
        s1=s0+(s1-s0)*.5; bool h2=refine<.5;
        for(int i=0;i<16;i++){ if(float(i)>=refine) break; huv=mix(fa,fb,s1)/size; float vz=(za*zb)/mix(zb,za,s1), sz=fxrSceneZ(D,huv); depth=vz-sz;
          if(sz>0.&&depth>0.&&depth<thick){ h2=true; s1=s0+(s1-s0)*.5; } else { float tmp=s1; s1=s1+(s1-s0)*.5; s0=tmp; } }
        if(!h2) return 0.;
        float zh=(za*zb)/mix(zb,za,s1), u=abs(zb-za)>1e-4?(zh-za)/(zb-za):s1, hd=u*length(B-A); vec3 V=normalize(P-uRo);
        vec2 e=smoothstep(0.,.06,huv)*smoothstep(1.,.94,huv);
        return (1.-max(dot(-V,R),0.))*(1.-clamp(depth/thick,0.,1.))*(1.-clamp(hd/maxDist,0.,1.))*e.x*e.y; }`
  }
};

/* ---- FXR.bvh: a static bounding-volume tree over boxes (median split, two boxes to a leaf) ----
   One structure answers both questions a world asks every frame: "what is in view?" (a whole branch is accepted or thrown out with one box test, and a branch
   that lies fully inside the view skips every further test) and "what could touch this?" (box and ray queries for collision).
   boxes: n x 6 floats (min xyz, max xyz). Queries write the ids they find into an Int32Array and return how many. */
FXR.bvh={
  build(B,n){ const idx=new Int32Array(n), cap=Math.max(1,2*n), nb=new Float32Array(cap*6), L=new Int32Array(cap), R=new Int32Array(cap), F=new Int32Array(cap), C=new Int32Array(cap); for(let i=0;i<n;i++) idx[i]=i; let nn=0;
    const mk=(lo,hi)=>{ const k=nn++, o=k*6; let x0=1e30,y0=1e30,z0=1e30,x1=-1e30,y1=-1e30,z1=-1e30, c0=[1e30,1e30,1e30], c1=[-1e30,-1e30,-1e30];
      for(let q=lo;q<hi;q++){ const i=idx[q]*6; x0=Math.min(x0,B[i]); y0=Math.min(y0,B[i+1]); z0=Math.min(z0,B[i+2]); x1=Math.max(x1,B[i+3]); y1=Math.max(y1,B[i+4]); z1=Math.max(z1,B[i+5]);
        for(let a=0;a<3;a++){ const c=B[i+a]+B[i+3+a]; if(c<c0[a]) c0[a]=c; if(c>c1[a]) c1[a]=c; } }
      nb[o]=x0; nb[o+1]=y0; nb[o+2]=z0; nb[o+3]=x1; nb[o+4]=y1; nb[o+5]=z1;
      if(hi-lo<=2){ L[k]=-1; F[k]=lo; C[k]=hi-lo; return k; }
      let ax=0; if(c1[1]-c0[1]>c1[ax]-c0[ax]) ax=1; if(c1[2]-c0[2]>c1[ax]-c0[ax]) ax=2;
      const sub=Array.from(idx.subarray(lo,hi)).sort((p,q)=>(B[p*6+ax]+B[p*6+3+ax])-(B[q*6+ax]+B[q*6+3+ax])); idx.set(sub,lo); const mid=(lo+hi)>>1; L[k]=mk(lo,mid); R[k]=mk(mid,hi); return k; };
    if(n) mk(0,n); return {B,n,idx,nb,L,R,F,C,nn,st:new Int32Array(256),tests:0}; },
  /* ids whose box touches the view (six planes from FXR.planes, inside >= 0) */
  frustum(T,pl,out){ if(!T.nn) return 0; const {B,nb,L,R,F,C,idx,st}=T; let sp=0, m=0, tests=0; st[sp++]=0; st[sp++]=0;
    const cls=(A,o)=>{ let all=1; for(let q=0;q<6;q++){ const p=pl[q], a=p[0], b=p[1], c=p[2]; tests++;
        if(a*(a>0?A[o+3]:A[o])+b*(b>0?A[o+4]:A[o+1])+c*(c>0?A[o+5]:A[o+2])+p[3]<0) return -1; if(a*(a>0?A[o]:A[o+3])+b*(b>0?A[o+1]:A[o+4])+c*(c>0?A[o+2]:A[o+5])+p[3]<0) all=0; } return all; };
    while(sp){ let ins=st[--sp]; const k=st[--sp]; if(!ins){ const r=cls(nb,k*6); if(r<0) continue; ins=r; }
      if(L[k]<0){ for(let q=F[k];q<F[k]+C[k];q++){ const id=idx[q]; if(ins||C[k]===1||cls(B,id*6)>=0) out[m++]=id; } }
      else { st[sp++]=L[k]; st[sp++]=ins; st[sp++]=R[k]; st[sp++]=ins; } }
    T.tests=tests; return m; },
  /* ids whose box overlaps the box mn..mx */
  overlap(T,mn,mx,out){ if(!T.nn) return 0; const {B,nb,L,R,F,C,idx,st}=T; let sp=0, m=0; st[sp++]=0;
    const hit=(A,o)=>A[o]<=mx[0]&&A[o+3]>=mn[0]&&A[o+1]<=mx[1]&&A[o+4]>=mn[1]&&A[o+2]<=mx[2]&&A[o+5]>=mn[2];
    while(sp){ const k=st[--sp]; if(!hit(nb,k*6)) continue; if(L[k]<0){ for(let q=F[k];q<F[k]+C[k];q++){ const id=idx[q]; if(hit(B,id*6)) out[m++]=id; } } else { st[sp++]=L[k]; st[sp++]=R[k]; } }
    return m; },
  /* ids whose box the ray o + d t (0..tmax) passes through */
  ray(T,o,d,tmax,out){ if(!T.nn) return 0; const {B,nb,L,R,F,C,idx,st}=T; let sp=0, m=0; st[sp++]=0; const inv=[1/(d[0]||1e-12),1/(d[1]||1e-12),1/(d[2]||1e-12)];
    const hit=(A,b)=>{ let t0=0, t1=tmax; for(let a=0;a<3;a++){ let u=(A[b+a]-o[a])*inv[a], v=(A[b+3+a]-o[a])*inv[a]; if(u>v){ const w=u; u=v; v=w; } if(u>t0) t0=u; if(v<t1) t1=v; if(t0>t1) return false; } return true; };
    while(sp){ const k=st[--sp]; if(!hit(nb,k*6)) continue; if(L[k]<0){ for(let q=F[k];q<F[k]+C[k];q++){ const id=idx[q]; if(hit(B,id*6)) out[m++]=id; } } else { st[sp++]=L[k]; st[sp++]=R[k]; } }
    return m; }
};

