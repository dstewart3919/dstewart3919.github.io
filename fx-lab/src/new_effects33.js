/* =====================================================================
   Active Camouflage (cloak) — full-body Object FX. A dissolve front (noise-threshold, as in Dissolve & Burn)
   sweeps over the subject; behind it the body becomes a refracting shell: the view ray is bent on the way in
   and out (with an animated ripple and a per-channel split) and the backdrop — sky and ground grid — is
   re-traced along the bent ray, so the background shows through, warped around the silhouette. A glowing
   electric hex band rides the front, and a faint hex shimmer flickers over the cloaked skin when it catches
   the light. Loops cloak → hold → decloak, or scrub it manually.
   ===================================================================== */
const Cloak = objectFX({ id:'cloak', name:'Active Camouflage (Cloak)', tag:'refraction + dissolve · full-body cloak',
  blurb:'A cloaking effect: a dissolve front sweeps over the subject and everything behind it turns into a refracting shell — the background is re-traced through the bent view ray, so you see the sky and floor grid warped around the silhouette with a slight colour split and a living ripple. An electric hex band burns along the front, and a faint hex shimmer gives the cloaked body away when it moves. Loops cloak → hold → decloak. Drag to orbit.',
  fieldName:'Cloak',
  field:{ anim:{v:'Loop',options:['Loop','Manual'],label:'Animation'}, animSpeed:[.6,.05,3,.01,'Speed'], progress:[.6,0,1,.005,'Cloak (manual)'],
    direction:{v:'Splotchy dissolve',options:['Splotchy dissolve','Bottom → top','Top → bottom','Noise (all over)'],label:'Sweep'}, splotchSweep:[.25,0,1,.01,'Splotch height bias'], refrMode:{v:'3D (traced)',options:['3D (traced)','2D (screen)'],label:'Refraction mode'}, transp:[1,0,1,.01,'Transparency'], refractK:[1,0,3,.01,'Refraction'], ripple:[1,0,3,.01,'Ripple'], chroma:[1,0,3,.01,'Colour split'],
    shimmer:[.5,0,2,.01,'Hex shimmer'], edgeI:[1.4,0,4,.05,'Edge glow'], edgeW:[.05,.01,.15,.005,'Edge width'], noiseScale:[2.5,.5,10,.05,'Breakup scale'], edgeCol:'#40e0ff' },
  glsl:`uniform float uP,uRK,uRip,uCh,uShim,uEI,uEW,uNS,uSS,uTr; uniform int uDir,uRM; uniform vec3 uEC,uBase;
    /* the backdrop of the object scene (sky gradient + ground grid), re-traced along any ray */
    vec3 bgAt(vec3 ro,vec3 rd){ vec3 col=mix(uBgBot,uBgTop,clamp(rd.y*1.5+.5,0.,1.)); if(rd.y<0.){ float tg=-ro.y/rd.y; vec3 g=ro+rd*tg; vec2 gg=abs(fract(g.xz*.5)-.5);
        vec3 gc=uGround*(1.+smoothstep(.47,.5,max(gg.x,gg.y))*.5)*(.4+.6*smoothstep(0.,1.4,length(g.xz))); col=mix(gc,col,1.-exp(-tg*.03)); } return col; }
    float hexD(vec2 p){ p*=vec2(1.,1.1547); p.x+=mod(floor(p.y),2.)*.5; vec2 f=fract(p)-.5; f=abs(f); return max(f.x*1.5+f.y*.866*0.,max(f.x,f.y*1.15+f.x*.5)); }
    /* how cloaked a body point is: >0 cloaked, <0 visible; the front is where it crosses 0 */
    float cloakF(vec3 q){ if(uDir==0){ float n=fbm(q*uNS+vec3(0.,uTime*.05,0.),4); n=clamp((n-.5)*1.8+.5,0.,1.); return (uP*1.3-.15)-mix(n,clamp(wy(q),0.,1.),uSS); }
      float h=uDir==1?wy(q):uDir==2?1.-wy(q):.5; float n=fbm(q*uNS+vec3(0.,uTime*.15,0.),4); return (uP*1.5-.25)-(uDir==3?n*1.2:h+(n-.5)*.35); }
    bool keep(vec3 q){ return true; }
    vec4 shadeHit(vec3 p,vec3 q,vec3 n,vec3 rd){ float f=cloakF(q), cl=smoothstep(0.,uEW*.6,f), edge=exp(-pow(f/uEW,2.));
      float dif=max(dot(n,uLight),0.)*.8+.15; vec3 visible=uBase*dif+vec3(1.)*pow(max(dot(reflect(rd,n),uLight),0.),40.)*.3;
      /* refracting shell: bend in, travel through, bend out (+ animated ripple), re-trace the backdrop per colour channel */
      vec3 w=vec3(sin(q.y*18.+uTime*4.),sin(q.x*15.-uTime*3.3),sin(q.z*17.+uTime*3.7))*.04*uRip;
      vec3 nn=normalize(n+w); vec3 r1=refract(rd,nn,1./(1.+.18*uRK)); if(dot(r1,r1)<.5) r1=rd; vec3 pe=p+r1*.28*uScale;
      vec3 r2=refract(r1,-nn,1.+.18*uRK); if(dot(r2,r2)<.5) r2=reflect(r1,nn); r2=normalize(rd+(r2-rd)*(.35+.45*uRK));
      /* 2D mode: no thickness — just push the view ray by the normal's screen-plane component (classic screen-space invisibility) */
      if(uRM==1){ vec3 ns=nn-rd*dot(nn,rd); r2=normalize(rd-ns*.12*uRK); pe=uRo; }
      vec3 dc=(r2-rd)*.06*uCh; vec3 bg=vec3(bgAt(pe,normalize(r2+dc)).r,bgAt(pe,r2).g,bgAt(pe,normalize(r2-dc)).b);
      float fr=pow(1.-abs(dot(n,rd)),3.); vec2 hp=vec2(atan(q.z,q.x)*3.,q.y*9.); float hx=smoothstep(.42,.5,hexD(hp*1.4));
      float flick=.5+.5*sin(uTime*7.+floor(hp.x*1.4)*3.1+floor(hp.y*1.4)*1.7);
      vec3 cloaked=bg*(.97+.03*fr)+uEC*(fr*.3+hx*flick*fr*.5)*uShim+uEC*pow(max(dot(reflect(rd,n),uLight),0.),60.)*.25*uShim;
      cloaked=mix(visible*.6,cloaked,uTr);
      vec3 col=mix(visible,cloaked,cl);
      /* electric hex band along the dissolve front */
      float bandHex=smoothstep(.35,.5,hexD(hp*2.6)); float spark=step(.93,fract(sin(dot(floor(hp*6.),vec2(12.9,78.2))+floor(uTime*18.))*43758.5));
      col+=uEC*edge*uEI*(.6+1.4*bandHex+spark*2.)+vec3(1.)*pow(edge,6.)*uEI*.6;
      return vec4(col,1.); }
    #define GROUND
    vec3 ground(vec3 c,vec3 g){ float r=length(g.xz); return c+uEC*.05*uEI*exp(-r*r*.8)*smoothstep(.0,.3,uP)*smoothstep(1.,.7,uP); }
    vec3 postFX(vec3 c,vec3 ro,vec3 rd,float tH,vec2 uv){ return c; }`,
  uniforms:(P,t)=>{ let s; if(P.anim==='Loop'){ const ph=(t*P.animSpeed*.18)%1; s=ph<.35?ph/.35:ph<.6?1:ph<.95?1-(ph-.6)/.35:0; s=s*s*(3-2*s); } else s=P.progress;
    return {uP:s,uRK:P.refractK,uRip:P.ripple,uCh:P.chroma,uShim:P.shimmer,uEI:P.edgeI,uEW:P.edgeW,uNS:P.noiseScale,uDir:{i:['Splotchy dissolve','Bottom → top','Top → bottom','Noise (all over)'].indexOf(P.direction)},uSS:P.splotchSweep,uRM:{i:P.refrMode==='2D (screen)'?1:0},uTr:P.transp,uEC:hex2lin(P.edgeCol)}; },
  defaults:{base:'#5a6270',spin:.25,ground:'#2a3040',bgTop:'#2c3a5a',bgBottom:'#8a93a6',camDist:4.6,camHeight:1.5},
  postDefaults:{bloom:.7,bloomThresh:1},
  presets:{ 'Active camouflage':{}, 'Predator shimmer':{edgeCol:'#a0ff60',shimmer:1.2,ripple:1.8,direction:'Noise (all over)'}, 'Top-down cloak':{direction:'Top → bottom'}, 'Glass ghost (manual)':{anim:'Manual',progress:1,refractK:2,chroma:2},
    'Cloaked orb':{shape:'Orb',refractK:1.6}, 'Stealth crate':{shape:'Crate',edgeCol:'#ff4060'}, '2D screen refraction':{refrMode:'2D (screen)',refractK:1.4}, 'Half-visible ghost':{transp:.55}, 'Clean sweep':{direction:'Bottom → top'} } });

/* =====================================================================
   Neon Camo — the Active Camouflage cloak on the Screen-Space Pack's wet neon street. The street renders
   through its full pipeline (G-buffer, HBAO, SSR + temporal, Fresnel) into a texture; a composite pass then
   ray-marches a walking figure (depth-tested against the G-buffer), lights its visible part with the
   moon and the two neon signs, and makes the cloaked part refract the REAL rendered street: the bent
   view ray is projected back to the screen and the neon frame is sampled there (per-channel split),
   with the dissolve front's electric hex band and the giveaway shimmer. Being added after SSR, the cloaked
   figure leaves no reflection in the puddles.
   ===================================================================== */
const NeonCamo={...ScreenSpace, id:'neon_camo', name:'Neon Camo (cloak on the street)', tag:'active camouflage · screen-space refraction of the neon scene',
  blurb:'Active camouflage on the wet neon street: a figure walks across the street while a dissolve front sweeps over it; the cloaked part refracts the real rendered scene behind it — neon signs, pillars, puddle reflections — bent around its silhouette with a colour split and a living ripple, while an electric hex band burns along the front. Loops cloak → hold → decloak. The cloaked figure casts no reflection in the puddles.',
  schema:{ Cloak:{ anim:{v:'Loop',options:['Loop','Manual'],label:'Animation'}, animSpeed:[.6,.05,3,.01,'Speed'], progress:[.6,0,1,.005,'Cloak (manual)'], walk:[.35,0,1.5,.01,'Walk speed'],
      direction:{v:'Splotchy dissolve',options:['Splotchy dissolve','Bottom → top','Top → bottom','Noise (all over)'],label:'Sweep'}, splotchSweep:[.25,0,1,.01,'Splotch height bias'], refrMode:{v:'3D (traced)',options:['3D (traced)','2D (screen)'],label:'Refraction mode'}, transp:[1,0,1,.01,'Transparency'], refractK:[1,0,3,.01,'Refraction'], ripple:[1,0,3,.01,'Ripple'], chroma:[1,0,3,.01,'Colour split'],
      shimmer:[.5,0,2,.01,'Hex shimmer'], edgeI:[1.4,0,4,.05,'Edge glow'], edgeW:[.05,.01,.15,.005,'Edge width'], noiseScale:[2.5,.5,10,.05,'Breakup scale'], edgeCol:'#40e0ff', armor:'#3a3f4a' },
    ...ScreenSpace.schema },
  postDefaults:{...ScreenSpace.postDefaults},
  presets:{ 'Neon camo':{}, 'Predator shimmer':{edgeCol:'#a0ff60',shimmer:1.2,ripple:1.8,direction:'Noise (all over)'}, 'Fully cloaked (manual)':{anim:'Manual',progress:1}, 'Standing still':{walk:0}, 'Strong lens':{refractK:2.2,chroma:2}, '2D screen refraction':{refrMode:'2D (screen)',refractK:1.4}, 'Half-visible ghost':{transp:.55}, 'Clean sweep':{direction:'Bottom → top'} },
  init(){ ScreenSpace.init.call(this);
    this.p.camo=frag(`uniform sampler2D uBase,uG0; uniform vec3 uRo,uF,uR,uU,uFP,uEC,uArm,uNA,uNB; uniform float uAspect,uZoom,uT,uYaw,uStep,uP,uRK,uRip,uCh,uShim,uEI,uEW,uNS,uSS,uTr; uniform int uDir,uRM;
      vec3 rdir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(uAspect,1.); return normalize(uF*uZoom+q.x*uR+q.y*uU); }
      vec2 toUV(vec3 p){ vec3 v=p-uRo; float z=max(dot(v,uF),1e-3); vec2 q=vec2(dot(v,uR),dot(v,uU))/z*uZoom; return vec2(q.x/uAspect,q.y)*.5+.5; }
      float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
      float smn(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
      vec3 loc(vec3 p){ vec3 q=p-uFP; float c=cos(uYaw),s=sin(uYaw); return vec3(c*q.x-s*q.z,q.y,s*q.x+c*q.z); }
      float fig(vec3 q){ float sw=sin(uStep)*.16, sa=sin(uStep)*.12; q.y-=.035;
        float d=cap(q,vec3(0,.62,0),vec3(0,1.22,0),.2); d=smn(d,length(q-vec3(0,1.56,0))-.14,.05);
        d=smn(d,cap(q,vec3(-.1,.62,0),vec3(-.1,.05,sw),.085),.04); d=smn(d,cap(q,vec3(.1,.62,0),vec3(.1,.05,-sw),.085),.04);
        d=smn(d,cap(q,vec3(-.29,1.18,0),vec3(-.27,.72,-sa),.07),.04); return smn(d,cap(q,vec3(.29,1.18,0),vec3(.27,.72,sa),.07),.04); }
      float F(vec3 p){ return fig(loc(p)); }
      vec3 Nf(vec3 p){ vec2 e=vec2(.002,-.002); return normalize(e.xyy*F(p+e.xyy)+e.yyx*F(p+e.yyx)+e.yxy*F(p+e.yxy)+e.xxx*F(p+e.xxx)); }
      float hexD(vec2 p){ p*=vec2(1.,1.1547); p.x+=mod(floor(p.y),2.)*.5; vec2 f=abs(fract(p)-.5); return max(f.x,f.y*1.15+f.x*.5); }
      float cloakF(vec3 q){ float h=clamp(q.y/1.75,0.,1.); if(uDir==0){ float n=fbm(q*uNS+vec3(0.,uT*.05,0.),4); n=clamp((n-.5)*1.8+.5,0.,1.); return (uP*1.3-.15)-mix(n,h,uSS); }
        h=uDir==2?1.-h:h; float n=fbm(q*uNS+vec3(0.,uT*.15,0.),4); return (uP*1.5-.25)-(uDir==3?n*1.2:h+(n-.5)*.35); }
      void main(){ vec2 uv=vUv; vec3 col=texture(uBase,uv).rgb; vec3 ro=uRo, rd=rdir(uv); float D=texture(uG0,uv).a; if(D<=0.) D=1e4;
        vec3 oc=ro-(uFP+vec3(0.,.9,0.)); float b=dot(oc,rd), h=b*b-dot(oc,oc)+1.1; 
        if(h>0.){ float t=max(-b-sqrt(h),0.), tE=min(-b+sqrt(h),D); bool hit=false; for(int i=0;i<64;i++){ float d=F(ro+rd*t); if(d<.002){ hit=true; break; } t+=d; if(t>tE) break; }
          if(hit){ vec3 p=ro+rd*t, n=Nf(p), q=loc(p); float f=cloakF(q), cl=smoothstep(0.,uEW*.6,f), edge=exp(-pow(f/uEW,2.)), fr=pow(1.-abs(dot(n,rd)),3.);
            /* visible armour: moonlight + the two neon signs */
            vec3 lA=vec3(-1.2,2.5,-3.9)-p, lB=vec3(1.4,2.5,-3.9)-p; vec3 vis=uArm*(.15+.55*max(n.y,0.)*vec3(.55,.62,.85))+uNA*uArm*max(dot(n,normalize(lA)),0.)*3./(1.+dot(lA,lA)*.3)+uNB*uArm*max(dot(n,normalize(lB)),0.)*3./(1.+dot(lB,lB)*.3);
            vis+=mix(uNA,uNB,.5)*fr*.25+vec3(1.)*pow(max(dot(reflect(rd,n),normalize(lB)),0.),50.)*.4;
            /* cloaked: bend the ray through the body and look the bent ray up in the rendered street (screen-space refraction) */
            vec3 w=vec3(sin(q.y*18.+uT*4.),sin(q.x*15.-uT*3.3),sin(q.z*17.+uT*3.7))*.05*uRip; vec3 nn=normalize(n+w);
            vec3 r1=refract(rd,nn,1./(1.+.18*uRK)); if(dot(r1,r1)<.5) r1=rd; vec3 r2=refract(r1,-nn,1.+.18*uRK); if(dot(r2,r2)<.5) r2=r1; r2=normalize(rd+(r2-rd)*(.6+.8*uRK));
            float far=max(D-t,1.5); vec2 u0=toUV(p+rd*far), u1=toUV(p+r2*far); vec2 off=u1-u0;
            if(uRM==1){ off=-vec2(dot(nn,uR)/uAspect,dot(nn,uU))*.045*uRK; } /* 2D: offset by the view-space normal only */ vec2 dc=off*.25*uCh;
            vec3 bg=vec3(texture(uBase,uv+off+dc).r,texture(uBase,uv+off).g,texture(uBase,uv+off-dc).b);
            vec2 hp=vec2(atan(q.z,q.x)*3.,q.y*9.); float hx=smoothstep(.42,.5,hexD(hp*1.4)), flick=.5+.5*sin(uT*7.+floor(hp.x*1.4)*3.1+floor(hp.y*1.4)*1.7);
            vec3 cloaked=bg*(.97+.03*fr)+uEC*(fr*.3+hx*flick*fr*.5)*uShim;
            cloaked=mix(vis*.6,cloaked,uTr); vec3 c=mix(vis,cloaked,cl); float bandHex=smoothstep(.35,.5,hexD(hp*2.6)); float spark=step(.93,fract(sin(dot(floor(hp*6.),vec2(12.9,78.2))+floor(uT*18.))*43758.5));
            c+=uEC*edge*uEI*(.6+1.4*bandHex+spark*2.)+vec3(1.)*pow(edge,6.)*uEI*.6; col=c; } }
        o=vec4(col,1.); }`); },
  update(dt,t,P){ this.wt=(this.wt||0)+Math.min(dt,.05); },
  render(out,P,t){ if(!this.base||this.base.w!==out.w||this.base.h!==out.h){ if(this.base) this.base.dispose(); this.base=fbo(out.w,out.h,{fmt:HALF}); }
    ScreenSpace.render.call(this,this.base,P,t); const T=this.g.T, cam=this.cam, z=1.7, wt=this.wt||0;
    const ph=wt*P.walk*.5, x=Math.sin(ph)*1.4, vx=Math.cos(ph), yaw=P.walk>0?(vx>=0?-Math.PI/2:Math.PI/2):0;
    let s; if(P.anim==='Loop'){ const k=(wt*P.animSpeed*.18)%1; s=k<.35?k/.35:k<.6?1:k<.95?1-(k-.6)/.35:0; s=s*s*(3-2*s); } else s=P.progress;
    pass(this.p.camo,{uBase:this.base,uG0:T[0],uRo:cam.ro,uF:cam.f,uR:cam.r,uU:cam.u,uAspect:out.w/out.h,uZoom:z,uT:t,uFP:[x,0,1.1],uYaw:yaw,uStep:wt*P.walk*6.5,uP:s,uRK:P.refractK,uRip:P.ripple,uCh:P.chroma,
      uShim:P.shimmer,uEI:P.edgeI,uEW:P.edgeW,uNS:P.noiseScale,uDir:{i:['Splotchy dissolve','Bottom → top','Top → bottom','Noise (all over)'].indexOf(P.direction)},uSS:P.splotchSweep,uRM:{i:P.refrMode==='2D (screen)'?1:0},uTr:P.transp,uEC:hex2lin(P.edgeCol),uArm:hex2lin(P.armor),uNA:hex2lin(P.neonA),uNB:hex2lin(P.neonB)},out); },
  hud(){ return 'active camouflage on the neon street'; } };
