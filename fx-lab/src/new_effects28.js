/* =====================================================================
   Portals — original FX Lab example built from the library's parts:
   ray-traced portal discs with the Vortex Portal flow-map swirl (two phase-shifted fbm samples advected
   along a spiral flow, cross-faded), a glowing energy sphere that oscillates THROUGH the portal seam —
   it is drawn twice, clipped at each portal plane, so it slides into one portal and out of the other —
   three-nebula emitters for the rim motes (Vortex behaviour around each portal's axis), the sphere's
   ribbon trail and sparks, death-free one-shot bursts on every crossing, and point lights from the sphere
   and portals on the ground. New quarksFX hook used: QKEXTRA → qkExtra(ro, rd, colour, depth).
   ===================================================================== */
const PORTAL_SHAPES=['Disc','Bubble (wobbly blob)','Rounded square','Hexagon','Star','Heart','Doorway arch','Sphere (faces the camera)'];
const PORTAL_GLSL=`#define QKGROUND
#define QKEXTRA
  uniform vec3 uSA,uSB,uCA,uCB,uCS; uniform float uSR,uPR,uPX,uPY,uGlowS,uSwirl,uRimI,uVisA,uVisB,uFlash; uniform int uPMode,uSkip,uShape,uRimSt; uniform float uWob,uWobS; uniform sampler2D uTexA,uTexB;
  float pH(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float pN(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f); return mix(mix(pH(i),pH(i+vec2(1,0)),u.x),mix(pH(i+vec2(0,1)),pH(i+1.),u.x),u.y); }
  float pF(vec2 p){ float v=0.,a=.5; for(int k=0;k<5;k++){ v+=a*pN(p); p*=2.03; a*=.5; } return v; }
  /* the Vortex Portal flow map: fbm advected along a spiral flow field, two phases cross-faded */
  float swirl(vec2 q,float spin){ float r=max(length(q),1e-3); vec2 fl=normalize(vec2(q.y-.35*q.x,-q.x-.35*q.y)*spin/r);
    float t=uT*.35*uSwirl, p0=fract(t), p1=fract(t+.5); vec2 b=q*3.; return mix(pF(b-fl*p0*1.6),pF(b-fl*p1*1.6),abs(p0-.5)*2.); }
  /* v42 portal outlines. Every shape returns a normalised radius: < 1 inside, 1 on the rim.
     1 Bubble: a blob whose lobes drift round the rim (after the "bubble portals" look) · 2 rounded square · 3 hexagon · 4 star · 5 heart · 6 doorway arch
     7 Sphere: a ball that is a portal from every side — its window is a disc that always faces the camera (a billboard) */
  float shapeR(vec2 q){ float r=length(q), a=atan(q.y,q.x);
    if(uShape==1){ float w=sin(a*2.+uT*uWobS*.9)*.5+sin(a*3.-uT*uWobS*1.3+1.7)*.36+sin(a*5.+uT*uWobS*.7+4.)*.18+(pN(vec2(cos(a),sin(a))*1.6+uT*uWobS*.35)-.5)*1.3; return r/(1.+uWob*.26*w); }
    if(uShape==2){ vec2 d=abs(q)-.7; return 1.+length(max(d,0.))+min(max(d.x,d.y),0.)-.14; }
    if(uShape==3){ float k=1.0472, aa=mod(a+.5236,k)-k*.5; return r*cos(aa)/.9; }
    if(uShape==4){ float k=1.25664, aa=abs(mod(a-1.5708+k*.5,k)-k*.5); vec2 P1=.46*vec2(cos(k*.5),sin(k*.5)), n=vec2(P1.y,1.-P1.x); return r*(n.x*cos(aa)+n.y*sin(aa))/n.x/1.05; }
    if(uShape==5){ vec2 h=q*2.45-vec2(0.,1.65); float t=atan(h.y,h.x), st=sin(t); return length(h)/max(2.-2.*st+st*sqrt(abs(cos(t)))/(st+1.4),1e-3); }
    if(uShape==6){ return 1.+(q.y>.3?length(vec2(q.x,q.y-.3))-.66:max(abs(q.x)-.66,-q.y-1.)); }
    return r; }
  /* portal in the plane x = px, facing +x (side 1) or −x (side −1); or the camera-facing sphere */
  void portal(vec3 ro,vec3 rd,float px,float side,vec3 pc,float flash,int idx,inout vec3 c,inout float dist){
    if(uSkip==idx) return; float t, r, facing; vec2 q; vec3 C=vec3(px,uPY,0.);
    if(uShape==7){ vec3 oc=ro-C; float b=dot(oc,rd), d2=dot(oc,oc)-b*b, h=uPR*uPR-d2; t=h>0.?-b-sqrt(h):-b; vec3 pp=ro-rd*b-C, fw=normalize(C-ro), rt=normalize(cross(fw,vec3(0.,1.,0.))), up=cross(rt,fw);
      q=vec2(dot(pp,rt),dot(pp,up))/uPR; r=length(q); facing=1.; }
    else { if(abs(rd.x)<1e-4) return; t=(px-ro.x)/rd.x; q=(ro.zy+rd.zy*t-vec2(0.,uPY))/uPR; r=shapeR(q); facing=step(0.,-rd.x*side); }
    if(t>max(QK_T0,0.)&&t<dist){ float n=swirl(q*1.3,side), ang=atan(q.y,q.x);
      vec3 iri=.5+.5*cos(6.2832*(ang*.24+n*.9+uT*.07+vec3(0.,.33,.67)));
      if(r<1.){ vec3 inner=mix(pc*.05,pc*1.4,pow(n,2.2))*(.5+.5*smoothstep(1.,.2,r))+pc*pow(max(1.-r,0.),3.)*.6*facing;
        if(uPMode==1&&facing>.5){ /* game-portal look: the other portal's camera view, sampled in screen space, with a tinted inner edge */
          vec3 v=idx==1?texture(uTexA,vUv).rgb:texture(uTexB,vUv).rgb; float e=uRimSt==1?smoothstep(.9,1.,r)*.5:smoothstep(.72,1.,r+(n-.5)*.12); inner=mix(v,(uRimSt==1?mix(iri,vec3(1.),.4):pc)*(.6+.8*n),e*.75)+pc*e*e*.5; c=inner; }
        else c=mix(c,inner,.92);
        if(uShape==7){ float z=sqrt(max(1.-r*r,0.)); c+=mix(pc,iri,uRimSt==1?.7:0.)*pow(r,5.)*.9+vec3(1.)*pow(max(dot(normalize(vec3(q,z)),normalize(vec3(-.45,.55,.7))),0.),60.)*1.5; }
        dist=t; }
      float rim;
      if(uRimSt==1){ /* soap-bubble rim: a thin iridescent line, a faint halo and twinkling specks */
        float tw=step(.972,pH(floor(q*34.)+floor(uT*7.)*.37))*exp(-pow((r-1.02)/.13,2.));
        rim=exp(-pow((r-1.)/.018,2.))*2.2+exp(-pow((r-1.)/.07,2.))*.35; c+=mix(iri,vec3(1.),.35)*rim*uRimI*(1.+flash*2.)+vec3(1.)*tw*2.5*uRimI; }
      else { rim=exp(-pow((r-1.)/.045,2.))*(1.2+.8*n)+exp(-pow((r-1.)/.16,2.))*.35; c+=pc*rim*uRimI*(1.+flash*2.); } }
    /* soft glow around the rim, no depth (camera-facing halo) */
    vec3 w=C-ro; float tp=dot(w,rd); if(tp>0.&&tp<dist){ float d=length(w-rd*tp); c+=pc*exp(-d*d/(uPR*uPR*1.6))*.12*uRimI*(1.+flash)*(uRimSt==1?.35:1.); } }
  /* one copy of the energy sphere, clipped to the half-space side·(x − plane) > 0 */
  void orb(vec3 ro,vec3 rd,vec3 C,float plane,float side,float vis,inout vec3 c,inout float dist){ if(vis<=0.) return;
    vec3 oc=ro-C; float b=dot(oc,rd), h=b*b-dot(oc,oc)+uSR*uSR;
    if(h>0.){ h=sqrt(h); float ts[2]; ts[0]=-b-h; ts[1]=-b+h;
      for(int i=0;i<2;i++){ float t=ts[i]; vec3 p=ro+rd*t; if(t>max(QK_T0,0.)&&t<dist&&side*(p.x-plane)>0.){ vec3 n=normalize(p-C)*(i==0?1.:-1.); float f=pow(1.-abs(dot(n,rd)),2.);
          float fil=pN(n.xy*6.+uT*2.)*pN(n.yz*5.-uT*1.7); c=uCS*(1.2+3.*f)+vec3(1.)*(1.-f)*1.6+uCS*fil*1.5; dist=t; break; } } }
    vec3 w=C-ro; float tp=dot(w,rd); if(tp>0.){ vec3 cp=ro+rd*tp; float d=length(cp-C), m=clamp((side*(C.x-plane)+uSR)/(2.*uSR),0.,1.);
      c+=uCS*uGlowS*(exp(-d*d/(uSR*uSR*5.))*.8+exp(-d*d/(uSR*uSR*40.))*.25)*m*(tp<dist?1.:.25); } }
  void qkExtra(vec3 ro,vec3 rd,inout vec3 c,inout float dist){
    portal(ro,rd,-uPX,1.,uCA,uFlash,1,c,dist); portal(ro,rd,uPX,-1.,uCB,uFlash,2,c,dist);
    orb(ro,rd,uSA,-uPX,1.,uVisA,c,dist); orb(ro,rd,uSB,uPX,-1.,uVisB,c,dist); }
  vec3 pl(vec3 p,vec3 L,vec3 col,float I){ vec3 d=L-p; return col*I*max(normalize(d).y,0.)/(1.+dot(d,d)*1.5); }
  vec3 qkGround(vec3 p,vec3 rd,vec3 alb,vec3 lit){ vec3 c=lit*.75;
    c+=(alb+.03)*(pl(p,uSA,uCS,uVisA*2.5*uGlowS)+pl(p,uSB,uCS,uVisB*2.5*uGlowS)+pl(p,vec3(-uPX,uPY,0.),uCA,1.2*uRimI)+pl(p,vec3(uPX,uPY,0.),uCB,1.2*uRimI));
    return c; }`;
const Portals=nebulaFX({ id:'portals', name:'Portals', tag:'original · portal pair + energy sphere · shapes, bubble and sphere portals',
  blurb:'Two linked portals and a glowing energy sphere that swings back and forth through them: it slides into the blue portal and out of the orange one, slows, falls back in and reappears from the blue side. The sphere is drawn as two clipped copies so it is split cleanly at each portal plane while crossing. Portals use the Vortex Portal flow-map swirl; rim motes spiral in on a three-nebula Vortex field, the sphere leaves a ribbon trail and sparks, every crossing fires a burst from the portal it exits, and the sphere and portals light the floor.',
  fieldName:'Portals', field:{ mode:{v:'Swirl',options:['Swirl','Camera view (Portal)'],label:'Portal mode'}, viewRes:[.5,.25,1,.05,'Portal camera resolution'], shape:{v:'Disc',options:['Disc','Bubble (wobbly blob)','Rounded square','Hexagon','Star','Heart','Doorway arch','Sphere (faces the camera)'],label:'Portal shape'}, rimStyle:{v:'Energy glow',options:['Energy glow','Soap bubble (iridescent + sparkles)'],label:'Rim style'}, wobble:[1,0,2.5,.01,'Bubble wobble'], wobbleS:[1,0,4,.01,'Wobble speed'], speed:[1,.1,3,.01,'Sphere speed'], reach:[1.5,.5,2.6,.01,'Distance out of portal'], sphereR:[.24,.08,.5,.005,'Sphere size'], glowS:[1,0,3,.01,'Sphere glow'],
    gap:[4,2.5,7,.05,'Portal spacing'], portalR:[.85,.4,1.4,.01,'Portal radius'], swirlS:[1,0,3,.01,'Swirl speed'], rimI:[1,0,3,.01,'Rim glow'], trail:{v:'On',options:['On','Off'],label:'Ribbon trail',rebuild:1},
    colA:'#2a8cff', colB:'#ff7a1a', colS:'#9ae8ff' },
  build:(P,self)=>{ const s=new NEB.System(), pc=[P.colA,P.colB]; self.side=null; self.flash=0; self.u=0; self.ph=0;
    /* rim motes spiralling into each portal (ring zone in the portal plane, Vortex about the x axis) */
    [-1,1].forEach((sd,i)=>{ const px=sd*P.gap*50, cy=110, R=P.portalR*100;
      const ring={pos:()=>{ const a=Math.random()*6.283, r=R*(1+Math.random()*.25); return [px,cy+r*Math.cos(a),r*Math.sin(a)]; }};
      s.add(nE([[3,5],[.02,.03]],[NI.Mass(1),NI.Life(1,1.6),NI.Radius(3,6),NI.Position(ring)],[NB.Vortex([px,cy,0],[1,0,0],260,90,1),NB.Color(pc[i],'#ffffff'),NB.Alpha(1,0),NB.Scale(1,.2)],{body:nbody('dot')}).emit()); });
    /* sphere sparks + ribbon trail follow the visible copy */
    const sp=nE([[2,3],[.015,.025]],[NI.Mass(1),NI.Life(.5,.9),NI.Radius(3,6),NI.Velocity(NS(15,40),[0,1,0],180)],[NB.Color(P.colS,'#ffffff'),NB.Alpha(1,0),NB.Scale(1,.1),NB.Gravity(.3)],{body:nbody('dot')});
    const tr=nE([[1,1],[.01,.012]],[NI.Mass(1),NI.Life(.45,.55),NI.Radius(2,3)],[NB.Color(P.colS,'#ffffff'),NB.Scale(1,0),NB.Alpha(.9,0)],{renderer:P.trail==='On'?'ribbon':'none',ribbonW:P.sphereR*85,ribbonGap:40});
    /* crossing bursts at each portal: sparks blown out of the face the sphere exits */
    const bursts=[-1,1].map((sd,i)=>{ const e=nE([[40,60],[.01,.01]],[NI.Mass(1),NI.Life(.5,1),NI.Radius(4,8),NI.Velocity(NS(120,260),[-sd,0,0],55)],[NB.Color('#ffffff',pc[i]),NB.Alpha(1,0),NB.Scale(1,.2),NB.Gravity(1)],{pos:[sd*P.gap*50,110,0],body:nbody('dot')}); return e; });
    s.add(sp.emit()).add(tr.emit()).add(bursts[0]).add(bursts[1]); self.sp=sp; self.tr=tr; self.bursts=bursts; return s; },
  anim:(self,P,h,T)=>{ const g=P.gap/2; /* unfolded coordinate u: the seam (both portals) sits at u = −g; A-side copy at x = u, B-side copy at x = u + 2g */
    self.ph=(self.ph||0)+h*P.speed*1.4; const u=-g+P.reach*Math.sin(self.ph), side=u>-g?0:1;
    if(side!==self.side){ if(self.side!=null){ self.bursts[side===0?0:1].emit(1); self.flash=1; } self.side=side; }
    self.flash=Math.max(0,self.flash-h*3); self.u=u;
    const visX=side===0?u:u+2*g, p=[visX*100,110,0]; self.sp.pos=p; self.tr.pos=p; },
  uniforms:(self,P)=>{ const g=P.gap/2, u=self.u??0; return {uSA:[u,1.1,0],uSB:[u+2*g,1.1,0],uVisA:u+P.sphereR>-g?1:0,uVisB:u-P.sphereR<-g?1:0,uSR:P.sphereR,uPR:P.portalR,uPX:g,uPY:1.1,
    uCA:hex2lin(P.colA),uCB:hex2lin(P.colB),uCS:hex2lin(P.colS),uGlowS:P.glowS,uSwirl:P.swirlS,uRimI:P.rimI,uFlash:self.flash||0,uPMode:{i:P.mode==='Camera view (Portal)'&&self.texA?1:0},uSkip:{i:0},uShape:{i:Math.max(0,PORTAL_SHAPES.indexOf(P.shape))},uRimSt:{i:P.rimStyle==='Energy glow'?0:1},uWob:P.wobble,uWobS:P.wobbleS,uTexA:self.texA||QKR.texOf('white'),uTexB:self.texB||QKR.texOf('white')}; },
  /* camera view mode: two extra cameras, each the main camera shifted by the portal offset, rendered (scene + particles) into textures.
     Each view starts its rays at the exit portal's plane (oblique near-plane clip) and leaves that portal out, so it sees only what lies beyond it;
     portals seen inside a view fall back to the swirl (one level of recursion). */
  views:(self,out,P,t)=>{ if(P.mode!=='Camera view (Portal)') return; const g=P.gap/2, sph=P.shape===PORTAL_SHAPES[7], w=Math.max(16,Math.round(out.w*P.viewRes)), h=Math.max(16,Math.round(out.h*P.viewRes));
    for(const k of ['A','B']){ const f=self['tex'+k]; if(!f||f.w!==w||f.h!==h){ if(f) f.dispose(); self['tex'+k]=fbo(w,h,{fmt:HALF}); } }
    self.view(self.texA,P,t,{key:'pA',off:[2*g,0,0],u:{uPMode:{i:0},uSkip:{i:2},uClipOn:{i:sph?0:1},uClipP:[-1,0,0,g]}});
    self.view(self.texB,P,t,{key:'pB',off:[-2*g,0,0],u:{uPMode:{i:0},uSkip:{i:1},uClipOn:{i:sph?0:1},uClipP:[1,0,0,g]}}); },
  ribbon:true, sceneGLSL:PORTAL_GLSL,
  camDist:6.6, camHeight:2.2, orbit:.62, autoOrbit:0, target:[0,1,0], groundY:0, bgTop:'#04050c', bgBottom:'#0e1120', ground:'#262a34', post:{bloom:1,bloomThresh:.8},
  presets:{ 'Portals':{}, 'Close pair':{gap:2.8,reach:1.1,speed:1.4}, 'Big slow orb':{sphereR:.42,speed:.5,portalR:1.2}, 'Green / purple':{colA:'#30ff80',colB:'#b040ff',colS:'#e0ffe8'}, 'Fast shuttle':{speed:2.6,reach:2.2,trail:'On'}, 'Game portals (camera view)':{mode:'Camera view (Portal)',gap:4.4,reach:1.8,swirlS:.6,orbit:0,camDist:5.6,camHeight:1.9,glowS:.6}, 'Bubble portals (window)':{mode:'Camera view (Portal)',gap:4.4,reach:1.8,orbit:.5,camDist:4.7,camHeight:1.6,glowS:.6,shape:PORTAL_SHAPES[1],rimStyle:'Soap bubble (iridescent + sparkles)',portalR:.95,wobble:1.2,swirlS:.5}, 'Bubble portals (swirl)':{shape:PORTAL_SHAPES[1],rimStyle:'Soap bubble (iridescent + sparkles)',portalR:1.05,wobble:1.4,wobbleS:1.5}, 'Sphere portals':{shape:PORTAL_SHAPES[7],portalR:.8,orbit:.9}, 'Sphere windows (bubble rim)':{mode:'Camera view (Portal)',gap:4.4,reach:1.8,orbit:0,camDist:5.6,camHeight:1.9,glowS:.6,shape:PORTAL_SHAPES[7],rimStyle:'Soap bubble (iridescent + sparkles)',portalR:.95,orbit:.5}, 'Hex gates':{shape:PORTAL_SHAPES[3],colA:'#30ffd0',colB:'#ff3a8c'}, 'Star gates':{shape:PORTAL_SHAPES[4],portalR:1.1,colA:'#ffd23a',colB:'#b040ff'}, 'Heart portals':{shape:PORTAL_SHAPES[5],portalR:1.05,colA:'#ff3a6a',colB:'#ff9ad0',colS:'#ffe0ea'}, 'Doorways':{mode:'Camera view (Portal)',gap:4.4,reach:1.8,orbit:.5,camDist:4.7,camHeight:1.6,glowS:.6,shape:PORTAL_SHAPES[6],portalR:1.1}, 'Square windows':{mode:'Camera view (Portal)',gap:4.4,reach:1.8,orbit:.5,camDist:4.7,camHeight:1.6,glowS:.6,shape:PORTAL_SHAPES[2]}, 'Portal window, full res':{mode:'Camera view (Portal)',viewRes:1,gap:4.4,reach:1.8,orbit:0,camDist:5.6,camHeight:1.9,glowS:.6} } });
Portals.hud=function(){ return this.side==null?'':'sphere is on the '+(this.side===0?'blue':'orange')+' side'; };
