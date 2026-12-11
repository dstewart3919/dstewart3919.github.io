
/* =====================================================================
   v39 — Plasma Globe (acher249/codevember-2026 #21 "Bolt", plasma version — MIT © 2026 Adam Chernick): its
   discharge model ported from plasma/filaments.ts. Each filament is a lasting channel from the electrode to the glass:
   its foot slides over the inner surface (its own lazy push, a rise with the hot gas, kept apart from its neighbours),
   lives seconds, dies near the top and strikes again lower down; its line leaves the ball along the normal, slerps over
   to the foot and undulates (two broad sines and a faint third, a writhe at middling length, a shimmer), drawn as a rope
   of three strands with forked tips. A touch locks the nearest filament and swings up to six neighbours over into a fan
   pinched at both ends, while the rest go thin and dim and the glass under the finger warms. Its four gases.
   Drawn here as camera-facing ribbons (white-hot core + gas halo) over an analytic glass, electrode and dark room.
   ===================================================================== */
const PG_GASES={ Classic:{inner:'#7488ff',outer:'#ff38b4',core:'#eceeff'}, Neon:{inner:'#ff6a3a',outer:'#ff2a1a',core:'#ffe0c0'},
  Argon:{inner:'#9466ff',outer:'#d26cff',core:'#f2e6ff'}, Xenon:{inner:'#4f86ff',outer:'#58d6ff',core:'#e4f6ff'} };
const PG={ GLASS:1, INNER:.972, CORE:.085, MAX:40, MAIN:36, STRANDS:3, FOLLOWERS:6 };
const PlasmaGlobe={
  id:'plasma_globe', name:'Plasma Globe', tag:'acher249/codevember-2026 #21 Bolt · plasma (MIT)',
  blurb:'A plasma globe in a dark room it lights itself: filaments writhe from the electrode to the glass, drift up and die near the top, and strike again lower down. Touch the glass and the nearest filament locks to your finger, swinging its neighbours over into a fan while the rest go thin and dim. Drag off the globe to orbit.',
  schema:{
    Discharge:{ gas:{v:'Classic',options:Object.keys(PG_GASES),label:'Gas'}, storm:[.2,0,1,.01,'Storm'], glow:[1,.2,3,.01,'Halo'], core:[1,.3,3,.01,'Core width'], brightness:[1,.2,3,.01,'Brightness'] },
    Scene:{ room:[.35,0,1.5,.01,'Room light'], glass:[1,0,2,.01,'Glass reflection'], orbit:[.04,0,.4,.005,'Auto orbit'], dist:[3.2,2,6,.01,'Camera distance'] }
  },
  postDefaults:{bloom:.5,bloomThresh:1,vignette:.6,grain:.016,exposure:1.05},
  presets:{ 'Plasma globe':{}, 'Storm':{storm:1}, 'Calm':{storm:0}, 'Neon':{gas:'Neon'}, 'Argon':{gas:'Argon',storm:.5}, 'Xenon':{gas:'Xenon',storm:.6}, 'Close up':{dist:2.2,orbit:.02} },
  init(){
    this.bg=frag(`uniform vec3 uRo,uF,uR,uU,uInner,uOuter,uCore; uniform float uZoom,uAspect,uRoom,uGlass,uPower,uT; uniform vec4 uTips[40]; uniform vec4 uTouch;
      float sphere(vec3 ro,vec3 rd,vec3 c,float r){ vec3 oc=ro-c; float b=dot(oc,rd), h=b*b-dot(oc,oc)+r*r; return h<0.?-1.:-b-sqrt(h); }
      void main(){ vec2 s=(vUv*2.-1.)*vec2(uAspect,1.); vec3 rd=normalize(uF*uZoom+uR*s.x+uU*s.y), ro=uRo; vec3 col=vec3(0.);
        vec3 tint=mix(uInner,uOuter,.5)*uPower;
        // the dark room, lit by the globe: a floor and a back wall
        float tf=rd.y<0.?(-1.75-ro.y)/rd.y:1e9; if(tf<1e8){ vec3 p=ro+rd*tf; float d=length(p.xz); col=tint*uRoom*.25/(1.+d*d*.6)*(.6+.4*fract(sin(floor(p.x*3.)+floor(p.z*3.)*7.)*43758.)*.2); col+=vec3(.012,.01,.012)*uRoom; }
        else col=tint*uRoom*.05*exp(-abs(rd.y)*2.)+vec3(.006,.005,.008)*uRoom;
        // the base: a black cylinder under the globe
        { float t=1e9; vec3 oc=ro; float a=dot(rd.xz,rd.xz), b=dot(oc.xz,rd.xz), c=dot(oc.xz,oc.xz)-.3*.3, h=b*b-a*c; if(h>0.){ float tc=(-b-sqrt(h))/a; float y=ro.y+rd.y*tc; if(y<-.9&&y>-1.75) t=tc; }
          float tt=rd.y<0.?(-.9-ro.y)/rd.y:1e9; vec3 pt=ro+rd*tt; if(length(pt.xz)<.3&&tt<t) t=tt;
          if(t<1e8&&t<tf){ vec3 p=ro+rd*t; vec3 n=abs(p.y+.9)<1e-3?vec3(0,1,0):normalize(vec3(p.x,0,p.z)); col=vec3(.02)+tint*.15*max(dot(n,normalize(-p)),0.)+vec3(.05)*pow(max(dot(reflect(rd,n),normalize(vec3(-.4,.8,.3))),0.),30.)*uRoom; } }
        // the electrode
        float te=sphere(ro,rd,vec3(0),${PG.CORE.toFixed(3)});
        if(te>0.){ vec3 n=normalize(ro+rd*te); float m=.6+.4*sin(n.x*23.+uT*3.)*sin(n.y*19.-uT*2.)*sin(n.z*21.); col=uCore*(1.5+m)*uPower*1.4+uInner*.8; }
        // the glass: a thin shell, added light only (Fresnel reflection of the room, tip splashes, warm spots under fingers)
        float tg=sphere(ro,rd,vec3(0),1.);
        if(tg>0.){ vec3 p=ro+rd*tg, n=normalize(p); float fr=.04+.96*pow(1.-max(dot(n,-rd),0.),5.);
          vec3 refl=vec3(.03,.028,.035)*uRoom+tint*.08; refl+=vec3(.5,.45,.4)*smoothstep(.97,1.,dot(reflect(rd,n),normalize(vec3(-.5,.7,.5))))*uRoom;
          col+=refl*fr*uGlass*2.;
          vec3 sp=vec3(0.); for(int i=0;i<40;i++){ vec4 tp=uTips[i]; if(tp.w<=0.) continue; float c=dot(n,tp.xyz); sp+=mix(uOuter,uCore,.3)*tp.w*(exp((c-1.)*600.)*1.4+exp((c-1.)*60.)*.12); }
          col+=sp; if(uTouch.w>0.){ float c=dot(n,uTouch.xyz); col+=mix(uOuter,vec3(1,.85,.95),.3)*uTouch.w*(exp((c-1.)*900.)*3.+exp((c-1.)*90.)*.3); }
          // the gas glowing along the ray through the globe (closed-form 1/r² line integral toward the middle)
          float tc=-dot(ro,rd); vec3 pc=ro+rd*tc; float dc=length(pc); col+=mix(uInner,uOuter,.4)*uPower*.035/(dc*dc+.02)*smoothstep(1.,.2,dc);
          col+=tint*.05*fr; }
        o=vec4(col,1.); }`);
    this.rib=program(`#version 300 es
      precision highp float; in vec2 vE; in float vB,vU,vH; uniform vec3 uInner,uOuter,uCore; uniform float uHalo; out vec4 o;
      void main(){ float x=abs(vE.x); vec3 c;
        if(uHalo>.5){ float g=exp(-x*x*3.5); c=mix(uInner,uOuter,smoothstep(.3,1.,vU))*g*vB*.35; }
        else { float k=exp(-x*x*6.); c=mix(mix(uCore,mix(uInner,uOuter,smoothstep(.6,1.,vU)),.25),vec3(1,.97,1),vH*.6)*k*vB*2.2; }
        o=vec4(c,1.); }`,`#version 300 es
      precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aS; layout(location=2) in vec4 aD; uniform mat4 uVP; uniform float uW;
      out vec2 vE; out float vB,vU,vH;
      void main(){ vec3 p=aP+aS*aD.x*aD.y*uW; vE=vec2(aD.x,0.); vB=aD.z; vU=fract(aD.w); vH=floor(aD.w)/8.; gl_Position=uVP*vec4(p,1.); }`);
    this.vao=gl.createVertexArray(); this.vbo=gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,40,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,40,12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,4,gl.FLOAT,false,40,24);
    gl.bindVertexArray(quadVAO); this.buf=new Float32Array(PG.MAX*(PG.STRANDS+3)*PG.MAIN*6*10);
    // the filaments, spread over the whole globe to begin with as if it had been running a while
    let sd=2111; this.rnd=()=>{ sd=sd*16807%2147483647; return (sd-1)/2147483646; };
    this.F=[]; for(let i=0;i<PG.MAX;i++){ const y=1-(i+.5)/PG.MAX*1.8, a=i*2.39996, r=Math.sqrt(1-y*y), e=[Math.cos(a)*r,y,Math.sin(a)*r];
      this.F.push({end:e,vel:[0,0,0],root:e.slice(),side:V3.nrm([this.rnd()-.5,this.rnd()-.5,this.rnd()-.5]),s:Array.from({length:16},()=>this.rnd()),life:this.rnd()*8,span:2.5+this.rnd()*8,shown:1,strike:0,dying:false,lock:0,gather:0,gv:0,slot:0,line:Array.from({length:PG.MAIN},()=>[0,0,0])}); }
    this.t=0; this.touch={at:[0,0,1],want:0,str:0,held:0,warm:0,bolt:-1,fan:[]}; this.lastPtr=-9; this.camA=.6; this.camE=.12; this.frame=0; },
  build(){}, dispose(){},
  wave(s,o,x,t){ return Math.sin(x*(2+s[o]*1.6)+t*(.45+s[o+1]*.5)+s[o+2]*6.28)*.65+Math.sin(x*(4.4+s[o+1]*2.2)-t*(.8+s[o+2]*.6)+s[o]*6.28)*.28+Math.sin(x*(8+s[o+2]*3)+t*(1.6+s[o])+s[o+1]*6.28)*.05; },
  update(dt,t,P){ dt=Math.min(dt,.05); this.t+=dt; this.frame++; const T=this.t, F=this.F, R=this.rnd, storm=P.storm, w=this.wave;
    this.camA+=dt*P.orbit;
    const count=Math.min(PG.MAX,Math.round(PG.MAX*.62*(.5+storm*.5)*(.88+.12*Math.sin(T*.11+1.3)*Math.sin(T*.07)))), speed=.35+storm*.7, sway=.055+storm*.05;
    const c=this.touch; c.want=this.t-this.lastPtr<.15?1:0; c.str+=(c.want-c.str)*(1-Math.exp(-dt*(c.want>c.str?16:6))); c.held=c.want?c.held+dt:0; c.warm+=((c.want?1:0)-c.warm)*(1-Math.exp(-dt*(c.want?1.5:.4)));
    // the touch takes the nearest live filament as its bolt and the nearest others as its fan
    if(c.str>.05){ if(c.bolt<0||F[c.bolt].shown<=0){ let best=-1,bd=-2; for(let i=0;i<count;i++){ const d=V3.dot(F[i].end,c.at); if(F[i].shown>0&&d>bd){ bd=d; best=i; } } c.bolt=best; }
      if(this.frame%10===0){ const cand=[]; for(let i=0;i<count;i++) if(i!==c.bolt&&F[i].shown>0) cand.push([V3.dot(F[i].end,c.at),i]); cand.sort((a,b)=>b[0]-a[0]); c.fan=cand.slice(0,Math.round(PG.FOLLOWERS*Math.min(1,.4+c.held))).map(x=>x[1]); } }
    else { c.bolt=-1; c.fan=[]; }
    const pressing=c.str;
    for(let i=0;i<PG.MAX;i++){ const f=F[i], s=f.s, isBolt=i===c.bolt&&c.str>.05, fanIx=c.fan.indexOf(i), inFan=fanIx>=0&&c.str>.05;
      f.lock+=((isBolt?1:0)-f.lock)*(1-Math.exp(-dt*10));
      // the fan swings over on a spring, overshooting a little and settling
      const want=inFan?1:0; f.gv+=((want-f.gather)*60-f.gv*9)*dt; f.gather=Math.max(0,f.gather+f.gv*dt); if(inFan) f.slot=fanIx;
      // life: drifts up and dies near the top, strikes again lower down
      if(i>=count&&!isBolt&&!inFan){ f.shown=Math.max(0,f.shown-dt*2); }
      else { f.life+=dt; if(!f.dying&&!isBolt&&!inFan&&(f.life>f.span||f.end[1]>.85)) f.dying=true;
        if(f.dying){ f.shown-=dt*1.6; if(f.shown<=0){ f.dying=false; f.life=0; f.span=2.5+R()*8; const y=-.85+R()*1.2, a=R()*Math.PI*2, r=Math.sqrt(1-y*y); f.end=[Math.cos(a)*r,y,Math.sin(a)*r]; f.root=f.end.slice(); f.vel=[0,0,0]; f.strike=1; } }
        else f.shown=Math.min(1,f.shown+dt*14); }
      f.strike*=Math.exp(-dt*9); if(f.shown<=0) continue;
      // the foot slides over the glass
      const e=f.end, v=f.vel; let a=[w(s,0,.3,T*.3*speed),w(s,3,.7,T*.3*speed),w(s,6,1.1,T*.3*speed)].map(x=>x*.6*speed); a[1]+=.16*speed;
      for(let j=0;j<count;j++){ if(j===i||F[j].shown<=0) continue; const b=V3.sub(e,F[j].end), d2=V3.dot(b,b); if(d2>.5) continue; const k=.012*F[j].shown*(1-Math.min(1,f.gather))/(d2*d2+.002); for(let q=0;q<3;q++) a[q]+=b[q]*k; }
      if(isBolt||inFan){ const pull=isBolt?1:Math.min(1,f.gather), b=V3.sub(c.at,e); for(let q=0;q<3;q++){ a[q]=a[q]*(1-pull*.9)+b[q]*(isBolt?60:30)*pull; v[q]*=Math.exp(-dt*12*pull); } }
      for(let q=0;q<3;q++){ v[q]+=a[q]*dt; v[q]*=Math.exp(-dt*2.2); } const most=(isBolt||inFan)?6:.35+storm*.25, vl=Math.hypot(...v); if(vl>most) for(let q=0;q<3;q++) v[q]*=most/vl;
      for(let q=0;q<3;q++) e[q]+=v[q]*dt; const en=V3.nrm(e); e[0]=en[0]; e[1]=en[1]; e[2]=en[2]; const vd=V3.dot(v,e); for(let q=0;q<3;q++) v[q]-=e[q]*vd;
      // the root on the electrode trails the foot, so the line leaves at a slant and curves
      let rb=[w(s,9,.2,T*.35),w(s,12,.5,T*.35),w(s,1,.9,T*.35)].map((x,q)=>x*.45*(1-f.lock*.8)+e[q]); rb=V3.nrm(rb); const lk=1-Math.exp(-dt*(1.2+f.lock*8+f.gather*6));
      f.root=V3.nrm(f.root.map((x,q)=>x+(rb[q]-x)*lk));
      const flicker=.93+.07*(Math.sin(this.frame*12.9898+i*78.233)*43758.5453%1)+.05*Math.sin(T*(1.7+s[14])+s[13]*40), steal=(isBolt||inFan)?0:pressing, gat=Math.min(1,f.gather);
      f.bright=f.shown*Math.abs(flicker)*(1+f.lock*.9+gat*.8+f.strike*1.4)*(1-steal*.8); f.width=(.85+s[15]*.3)*(1+f.lock*1.1+gat)*(1-steal*.45); f.heat=Math.min(1,Math.max(f.lock,gat)*.45+f.strike*.5);
      // its line: out of the ball, slerping over onto the glass, undulating
      const u0=V3.nrm(V3.crs(e,f.side)), w0=V3.crs(e,u0), calm=1-f.lock*.6-gat*.4;
      const cosA=Math.max(-1,Math.min(1,V3.dot(f.root,e))), ang=Math.acos(cosA), sn=Math.sin(ang);
      for(let n=0;n<PG.MAIN;n++){ const u=n/(PG.MAIN-1), x=Math.pow(u,1.35)*.65+u*u*(3-2*u)*.35, fr=x*.35+x*x*(3-2*x)*.65;
        let d; if(ang<1e-4) d=e.slice(); else { const A=Math.sin((1-fr)*ang)/sn, B=Math.sin(fr*ang)/sn; d=[f.root[0]*A+e[0]*B,f.root[1]*A+e[1]*B,f.root[2]*A+e[2]*B]; }
        const r=PG.CORE*.8+(PG.INNER-PG.CORE*.8)*x, env=Math.pow(Math.sin(Math.PI*Math.min(1,x*1.02)),.8), amt=sway*env*calm*(.5+r);
        const writhe=amt*.45*(.35+.65*Math.pow(.5+.5*Math.sin(T*(.25+s[9]*.3)+s[10]*20),2));
        let ku=w(s,2,x*1.6,T*speed*.45)*amt*1.25+Math.sin(x*(7+s[11]*4)-T*(1.4+s[12])+s[13]*9)*writhe, kw=w(s,5,x*1.6,T*speed*.42)*amt*1.25+Math.sin(x*(6+s[12]*4)+T*(1.2+s[11])+s[14]*9)*writhe+.0012*env*Math.sin(x*23+T*11+s[7]*30);
        if(f.lock>.01){ const pin=Math.sin(Math.PI*x)*f.lock*.035; ku+=Math.sin(x*5.5-T*3.1+s[2]*9)*pin; kw+=Math.sin(x*3.4-T*2.2+s[3]*9)*pin*.8; }
        const L=f.line[n]; for(let q=0;q<3;q++) L[q]=d[q]*r+u0[q]*ku+w0[q]*kw; }
      f.fanAngle=((f.slot+.5)/PG.FOLLOWERS-.5)*1.8+(s[4]-.5)*.3; }
    // a fan strand runs beside the bolt, pinched to it at the electrode and the glass, fanned apart between
    if(c.bolt>=0&&c.str>.05){ const sp=F[c.bolt].line, eye=this.eye||[0,0,3];
      for(const i of c.fan){ const f=F[i], g=Math.min(1,f.gather); if(g<.002) continue; const bulge=1+Math.max(0,f.gather-1)*3;
        for(let n=0;n<PG.MAIN;n++){ const u=n/(PG.MAIN-1), x=Math.pow(u,1.35)*.65+u*u*(3-2*u)*.35; const tg=V3.nrm(V3.sub(sp[Math.min(PG.MAIN-1,n+1)],sp[Math.max(0,n-1)]));
          const fu=V3.nrm(V3.crs(tg,V3.nrm(V3.sub(eye,sp[n])))), fw=V3.crs(tg,fu), an=f.fanAngle+x*.5+Math.sin(T*(.6+f.s[5]*.5)+f.s[6]*9)*.25;
          const spread=(.05+.07*f.s[7])*bulge*Math.pow(Math.sin(Math.PI*Math.pow(x,.75)),1.3), rip=Math.sin(Math.PI*x)*.022, w1=Math.sin(x*4.2-T*(2.4+f.s[9])+f.s[10]*12)*rip;
          const L=f.line[n]; for(let q=0;q<3;q++){ const pv=sp[n][q]+fu[q]*(Math.cos(an)*spread+w1)+fw[q]*(Math.sin(an)*spread+w1*.7); L[q]+=(pv-L[q])*g; } } } }
  },
  pushRibbon(pts,bright,width,heat,eye,k0){ // camera-facing strip, 6 vertices per segment: pos, side, (edge, width, bright, u+heat*8)
    const B=this.buf; let k=k0; const n=pts.length;
    for(let i=0;i<n-1;i++){ for(const [j,e] of [[i,-1],[i,1],[i+1,1],[i,-1],[i+1,1],[i+1,-1]]){ const p=pts[j], tg=V3.sub(pts[Math.min(n-1,j+1)],pts[Math.max(0,j-1)]);
        const sd=V3.nrm(V3.crs(tg,V3.sub(eye,p))), u=j/(n-1), taper=Math.min(1,u*8)*(1-.5*u*u);
        B[k++]=p[0]; B[k++]=p[1]; B[k++]=p[2]; B[k++]=sd[0]; B[k++]=sd[1]; B[k++]=sd[2]; B[k++]=e; B[k++]=width*taper; B[k++]=bright*(u>.97?.6:1); B[k++]=Math.min(.999,u)+Math.round(heat*7); } }
    return k; },
  render(out,P,t){ const g=PG_GASES[P.gas]||PG_GASES.Classic, inner=hex2lin(g.inner), outer=hex2lin(g.outer), core=hex2lin(g.core);
    const eye=this.eye=[Math.sin(this.camA)*Math.cos(this.camE)*P.dist,Math.sin(this.camE)*P.dist,Math.cos(this.camA)*Math.cos(this.camE)*P.dist], ta=[0,-.05,0], c=camBasis(eye,ta), fov=38*Math.PI/180, zoom=1/Math.tan(fov/2);
    this.cam={c,zoom}; const V=M4.look(eye,ta,[0,1,0]), Pm=M4.persp(fov,rw/rh,.05,50), VP=M4.mul(Pm,V);
    const tips=[]; let power=0; for(let i=0;i<PG.MAX;i++){ const f=this.F[i]; const b=f.shown>0?f.bright*.5:0; power+=b; tips.push(f.end[0],f.end[1],f.end[2],b); } power=.6+Math.min(power/12,1.4);
    pass(this.bg,{uRo:eye,uF:c.f,uR:c.r,uU:c.u,uZoom:zoom,uAspect:rw/rh,uInner:inner,uOuter:outer,uCore:core,uRoom:P.room,uGlass:P.glass,uPower:power*P.brightness,uT:this.t,uTips:{v4:tips},uTouch:[...this.touch.at,this.touch.warm*this.touch.str+this.touch.warm*.3]},out);
    // the ribbons: each filament a rope of strands with a forked tip
    let k=0; const eyeV=eye;
    for(let i=0;i<PG.MAX;i++){ const f=this.F[i]; if(f.shown<=0||!f.bright) continue; const L=f.line, e=f.end, u0=V3.nrm(V3.crs(e,f.side)), w0=V3.crs(e,u0);
      for(let s=0;s<PG.STRANDS;s++){ const ph=s*2.094+this.t*.7*(1+f.s[8]), pts=L.map((p,n)=>{ const x=n/(PG.MAIN-1), rr=.006*Math.sin(Math.PI*x)*(1+f.lock); const a=ph+x*9; return [p[0]+(u0[0]*Math.cos(a)+w0[0]*Math.sin(a))*rr,p[1]+(u0[1]*Math.cos(a)+w0[1]*Math.sin(a))*rr,p[2]+(u0[2]*Math.cos(a)+w0[2]*Math.sin(a))*rr]; });
        k=this.pushRibbon(pts,f.bright*P.brightness/PG.STRANDS*1.6,f.width,f.heat,eyeV,k); }
      // a forked twig at the tip, fizzing and re-forming
      for(let b=0;b<2;b++){ const seed=Math.floor(this.t*6+i*3+b)*1.7, st=L[Math.floor(PG.MAIN*(.72+.1*b))], dir=V3.nrm(V3.sub(e,st)), off=[Math.sin(seed*12.9),Math.sin(seed*78.2),Math.sin(seed*37.7)];
        const to=V3.nrm(e.map((x,q)=>x+off[q]*.12)); const pts=[]; for(let n=0;n<8;n++){ const x=n/7; pts.push(st.map((v0,q)=>v0+(to[q]*PG.INNER-v0)*x+dir[q]*Math.sin(Math.PI*x)*.02)); }
        k=this.pushRibbon(pts,f.bright*P.brightness*.35,f.width*.45,f.heat,eyeV,k); } }
    const n=k/10; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo); gl.bufferData(gl.ARRAY_BUFFER,this.buf.subarray(0,k),gl.DYNAMIC_DRAW);
    target(out); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
    const D=Math.hypot(...eye), px=2*Math.tan(fov/2)/rh*D;
    use(this.rib,{uVP:VP,uInner:inner,uOuter:outer,uCore:core,uHalo:1,uW:px*28*P.glow}); gl.drawArrays(gl.TRIANGLES,0,n);
    use(this.rib,{uVP:VP,uInner:inner,uOuter:outer,uCore:core,uHalo:0,uW:Math.max(px*1.6,.0035)*P.core}); gl.drawArrays(gl.TRIANGLES,0,n);
    gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); },
  pointer(e,P){ if(!this.cam) return []; const {c,zoom}=this.cam, s=[(e.x*2-1)*rw/rh,e.y*2-1], rd=V3.nrm([0,1,2].map(q=>c.f[q]*zoom+c.r[q]*s[0]+c.u[q]*s[1])), ro=c.ro;
    const b=V3.dot(ro,rd), h=b*b-V3.dot(ro,ro)+1;
    if(h>0){ const t=-b-Math.sqrt(h); this.touch.at=V3.nrm([ro[0]+rd[0]*t,ro[1]+rd[1]*t,ro[2]+rd[2]*t]); this.lastPtr=this.t; return []; }   // on the glass: touch it
    this.camA-=e.dx*4; this.camE=clamp(this.camE-e.dy*2,-.5,1); return []; },   // off it: orbit
  hud(){ return this.F?this.F.filter(f=>f.shown>0).length+' filaments'+(this.touch.str>.1?' · touched':''):''; }
};
CREDITS[0][1].push(["Plasma Globe (Codevember 2026 #21 Bolt) by Adam Chernick",'MIT © 2026 Adam Chernick — the discharge model ported from plasma/filaments.ts (filament life, foot drift and repulsion, undulation, touch lock and fan) and its four gases onto FX Lab\'s renderer','https://github.com/acher249/codevember-2026/tree/main/21-bolt/plasma','Plasma Globe']);

/* =====================================================================
   Dust Dissolve (acher249/codevember-2026 #30 "Dissolve", dust version — MIT © 2026 Adam Chernick): a picture turned to
   sand, after dust/sand.ts. A front spreads from where you click, ragged with fixed fractal noise, a white-hot core and an
   amber glow on the sand about to go; each grain it reaches is freed, lifted toward the eye and thrown outward from where
   it broke, then rides its slow swirling wind (the curl of crossed sine fields, three octaves), fine grains floating and
   crumbs falling. The pointer stirs the air along its line of sight with two eddies in its wake. Then the front runs
   backward and every grain flies home on an arc, landing as the front returns. One GPGPU pass a frame on FX Lab's renderer.
   ===================================================================== */
const DD_CURL=`vec3 oct3(vec3 p,float a,float b,float t){ return vec3(sin(p.x*a+t)*sin(p.y*b)*-b-cos(p.z*a+t)*cos(p.x*b)*a, sin(p.y*a+t)*sin(p.z*b)*-b-cos(p.x*a+t)*cos(p.y*b)*a, sin(p.z*a+t)*sin(p.x*b)*-b-cos(p.y*a+t)*cos(p.z*b)*a)/(a+b); }
  vec3 curlW(vec3 p,float t){ return oct3(p,.42,.31,t*.19)+oct3(p+vec3(3.1,7.7,1.3),1.05,.83,t*-.31)*.45+oct3(p+vec3(-5.3,2.2,9.1),2.6,1.9,t*.53)*.18; }
  float dh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float dn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(dh(i),dh(i+vec2(1,0)),f.x),mix(dh(i+vec2(0,1)),dh(i+vec2(1,1)),f.x),f.y); }
  float crumble(vec2 p){ return (dn(p*2.1)*.55+dn(p*5.3)*.3+dn(p*13.)*.15)*.9; }   // fixed fractal noise: the ragged front
  uniform vec2 uOrigin; uniform float uFront,uW,uH;
  vec3 homeOf(vec2 uv){ return vec3((uv.x-.5)*uW,(uv.y-.5)*uH,0.); }
  float standing(vec2 xy){ return length(xy-uOrigin)+crumble(xy)-uFront; }   // > 0: still standing
`;
const DustDissolve={
  id:'dust_dissolve', name:'Dust Dissolve', tag:'acher249/codevember-2026 #30 Dissolve · dust (MIT)',
  blurb:'A picture crumbles to sand: a ragged front spreads from where you click, a white-hot edge with an amber glow ahead of it, and every grain it reaches lifts off and drifts away on a slow swirling wind. Move the pointer to stir the dust. Then it all flies home and the picture is laid down again.',
  schema:{
    Dust:{ size:{v:'384',options:['256','384','512'],rebuild:1,label:'Grains (N×N)'}, speed:[1.2,.2,4,.01,'Front speed (m/s)'], ragged:[1,0,2,.01,'Raggedness'], swirl:[1,0,3,.01,'Wind swirl'],
      gust:[1,0,3,.01,'Break-off gust'], grain:[1,.3,3,.01,'Grain size'], stir:[1,0,3,.01,'Pointer stir'], cycle:{v:true,label:'Rebuild and repeat'} },
    Picture:{ picture:{v:'Poster',options:['Poster','Text','Portrait','Sunset'],rebuild:1,label:'Picture'}, text:{v:'FX LAB',options:['FX LAB','GOODBYE','GAME OVER','THANK YOU','LEVEL UP'],label:'Text',rebuild:1}, edge:'#ffb347', back:'#0b0a10' }
  },
  postDefaults:{bloom:.35,bloomThresh:1.1,vignette:.4},
  presets:{ 'Dust dissolve':{}, 'Gentle drift':{speed:.6,swirl:.6,gust:.4}, 'Blown away':{speed:2.5,gust:2.5,swirl:1.8}, 'Text to dust':{picture:'Text',text:'GOODBYE'}, 'Portrait':{picture:'Portrait'}, 'Sunset card':{picture:'Sunset',edge:'#ff7a3a'} },
  init(){
    this.sim=program(`#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUv; layout(location=0) out vec4 o;
`+DD_CURL+`uniform sampler2D uPos,uVel; uniform float uT,uDt,uSwirl,uGust,uStir,uRebuild,uLand; uniform vec3 uEye,uPtr,uPtrV;
      layout(location=1) out vec4 o2;
      void main(){ vec4 p=texture(uPos,vUv), v=texture(uVel,vUv); vec3 H=homeOf(vUv)+vec3((dh(vUv*917.)-.5)*.004,(dh(vUv*533.)-.5)*.004,0.);
        float r1=dh(vUv*91.7), r2=dh(vUv*57.3), st=standing(H.xy);
        if(uRebuild>.5){ // flown home on an arc, landing as the front coming back reaches its spot
          if(p.w>.5){ float t=clamp(v.w/max(uLand,.4),0.,1.), e=t*t*(3.-2.*t), arc=sin(e*3.14159); vec3 from=v.xyz;
            p.xyz=mix(from,H,e)+curlW(from*.7+r1*9.,r2*20.)*arc*.25+vec3(0,0,1)*arc*.4; v.w+=uDt; if(st>0.&&e>.98) p.w=0.; }
          o=p; o2=v; return; }
        if(p.w<.5){ if(st<=0.){ // freed as the front passes: lifted toward the eye, thrown outward from where it broke
            vec2 out2=normalize(H.xy-uOrigin+1e-4); vec3 kick=(vec3(out2,0.)*.6+vec3(0,0,1)*mix(.3,1.5,r1)+vec3(0,.35,0)+curlW(H*2.3,uT)*.6)*mix(.5,1.25,r2)*uGust;
            p=vec4(H,1.); v=vec4(kick,uT); } else { p=vec4(H,0.); v=vec4(0); } o=p; o2=v; return; }
        vec3 q=p.xyz; float age=uT-v.w;
        vec3 wind=curlW(q*.9,uT)*uSwirl+vec3(0,.2,.3)*uGust*exp(-age/2.4)*mix(.6,1.3,r2);
        // the pointer stirs whatever lies along its line of sight, with two eddies in its wake
        vec3 toG=q-uEye, sight=normalize(uPtr-uEye); float al=dot(toG,sight), off=dot(toG,toG)-al*al, near=exp(-off/.12);
        vec3 aside=normalize(toG-sight*al+vec3(0,1e-4,0)); float sp=length(uPtrV); vec3 acr=cross(sight,uPtrV+vec3(1e-4,0,0));
        vec3 eddy=cross(sight,aside)*sign(dot(aside,acr))*exp(-off/.2)*sp*.6, stir=(uPtrV*near*3.+aside*near*(sp*1.6+.3)+eddy)*.67*uStir;
        float drag=mix(.7,2.2,r1), fall=step(.95,r2)*exp(-age/1.5)*1.2-(1.-r1)*.12;
        vec3 acc=(wind-v.xyz)*drag+stir*3.-vec3(0,fall,0); acc-=q*max(length(q/vec3(5.,3.2,3.))-1.,0.)*1.4;   // kept in the air round the picture
        v.xyz+=acc*uDt; q+=v.xyz*uDt; o=vec4(q,1.); o2=v; }`);
    this.pts=program(`#version 300 es
      precision highp float; in vec3 vC; in float vA; out vec4 o; void main(){ vec2 d=gl_PointCoord-.5; float r=dot(d,d); if(r>.25) discard; o=vec4(vC*(1.-r*1.6),vA); }`,`#version 300 es
      precision highp float; precision highp sampler2D; uniform sampler2D uPos,uPic; uniform mat4 uVP; uniform float uN,uSize,uH; uniform vec3 uEdge; out vec3 vC; out float vA;
      void main(){ int n=int(uN); ivec2 tc=ivec2(gl_VertexID%n,gl_VertexID/n); vec4 p=texelFetch(uPos,tc,0); vec2 uv=(vec2(tc)+.5)/uN;
        if(p.w<.5){ gl_Position=vec4(2,2,2,1); gl_PointSize=0.; return; }
        vec4 c=uVP*vec4(p.xyz,1.); gl_Position=c; gl_PointSize=uSize*uH/(c.w*900.)*(.7+.6*fract(sin(float(gl_VertexID)*12.9898)*43758.5)); vC=texture(uPic,uv).rgb*(.88+.2*fract(float(gl_VertexID)*.618)); vA=1.; }`);
    this.plane=program(`#version 300 es
      precision highp float; in vec2 vUv2; uniform sampler2D uPic; uniform vec3 uEdge; out vec4 o;
      `+DD_CURL+`
      void main(){ vec3 H=homeOf(vUv2); float st=standing(H.xy); if(st<=0.) discard; vec3 c=texture(uPic,vUv2).rgb;
        // the breaking edge: a white-hot core, a wider amber glow on the sand about to go, a little charring
        float core=exp(-st*st*4000.), glowA=exp(-st*14.)*step(-1e3,uFront); c=mix(c,c*.5,exp(-st*30.)*.6*step(.01,uFront)); c+=uEdge*glowA*1.6*step(.01,uFront)+vec3(1,.95,.85)*core*5.*step(.01,uFront);
        o=vec4(c,1.); }`,`#version 300 es
      precision highp float; uniform mat4 uVP; uniform float uW,uH; out vec2 vUv2;
      void main(){ vec2 q=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1))[gl_VertexID]; vUv2=q; gl_Position=uVP*vec4((q.x-.5)*uW,(q.y-.5)*uH,0.,1.); }`);
    this.t=0; this.ptr=[0,0,3]; this.ptrV=[0,0,0]; this.lastPtrT=-9; },
  makePicture(P){ const cv=document.createElement('canvas'); cv.width=512; cv.height=384; const g=cv.getContext('2d');
    if(P.picture==='Sunset'){ const gr=g.createLinearGradient(0,0,0,384); gr.addColorStop(0,'#2a2f6a'); gr.addColorStop(.55,'#ff8a5a'); gr.addColorStop(.6,'#ffd27a'); gr.addColorStop(1,'#3a1f2a'); g.fillStyle=gr; g.fillRect(0,0,512,384);
      g.fillStyle='#fff3c0'; g.beginPath(); g.arc(256,215,52,0,7); g.fill(); g.fillStyle='#1a1020'; for(let i=0;i<12;i++){ g.beginPath(); g.moveTo(i*48-20,384); g.lineTo(i*48+20,280+Math.sin(i*2.1)*30); g.lineTo(i*48+60,384); g.fill(); } }
    else if(P.picture==='Portrait'){ g.fillStyle='#d8c8b0'; g.fillRect(0,0,512,384); const gr=g.createRadialGradient(256,170,20,256,190,260); gr.addColorStop(0,'#f0e2c8'); gr.addColorStop(1,'#8a7a66'); g.fillStyle=gr; g.fillRect(0,0,512,384);
      g.fillStyle='#2a2430'; g.beginPath(); g.ellipse(256,160,70,88,0,0,7); g.fill(); g.beginPath(); g.ellipse(256,380,150,120,0,0,7); g.fill(); g.strokeStyle='#5a4a3a'; g.lineWidth=14; g.strokeRect(7,7,498,370); }
    else if(P.picture==='Text'){ g.fillStyle='#101018'; g.fillRect(0,0,512,384); g.fillStyle='#f2efe8'; g.font='bold 96px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(P.text||'FX LAB',256,192,480); }
    else { const gr=g.createLinearGradient(0,0,512,384); gr.addColorStop(0,'#1f6feb'); gr.addColorStop(1,'#a83cff'); g.fillStyle=gr; g.fillRect(0,0,512,384);
      for(let i=0;i<9;i++){ g.fillStyle=`hsla(${(i*47)%360},85%,${55+i%3*8}%,.85)`; g.beginPath(); g.arc(60+i*50,120+Math.sin(i*1.7)*90,26+i%4*12,0,7); g.fill(); }
      g.fillStyle='#fff'; g.font='bold 62px sans-serif'; g.textAlign='center'; g.fillText(P.text||'FX LAB',256,320,480); }
    const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true); gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); return {tex:t,dispose(){ gl.deleteTexture(t); }}; },
  build(P){ this.dispose(); const N=this.N=parseInt(P.size)||384;
    this.pos=fbo(N,N,{fmt:FULL,filter:gl.NEAREST}); this.vel=fbo(N,N,{fmt:FULL,filter:gl.NEAREST}); this.pos2=fbo(N,N,{fmt:FULL,filter:gl.NEAREST}); this.vel2=fbo(N,N,{fmt:FULL,filter:gl.NEAREST});
    // one framebuffer per ping-pong side writing both targets (MRT)
    this.mrt=[[this.pos2,this.vel2],[this.pos,this.vel]].map(([a,b])=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,a.tex,0); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,b.tex,0); gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]); return f; });
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); this.side=0; this.pic=this.makePicture(P);
    this.phase='burn'; this.front=-1.5; this.origin=[(Math.random()-.5)*2,(Math.random()-.5)*1.2]; this.wait=0; },
  dispose(){ ['pos','vel','pos2','vel2','pic'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } }); if(this.mrt){ this.mrt.forEach(f=>gl.deleteFramebuffer(f)); this.mrt=null; } },
  update(dt,t,P){ if(!this.pos) return; dt=Math.min(dt,.05); this.t+=dt; const W=4, H=3, far=Math.hypot(W,H)+1.5;
    // the cycle: burn across, drift, then rebuild as the front runs backward
    if(this.phase==='burn'){ this.front+=P.speed*dt; if(this.front>far){ this.phase='drift'; this.wait=0; } }
    else if(this.phase==='drift'){ this.wait+=dt; if(this.wait>4&&P.cycle){ this.phase='rebuild'; this.land=0; } }
    else { this.land+=dt; this.front=Math.max(-.5,this.front-P.speed*1.4*dt); if(this.front<=-.5&&this.land>3){ this.phase='burn'; this.front=-.5; this.origin=[(Math.random()-.5)*2,(Math.random()-.5)*1.2]; } }
    this.ptrV=this.ptrV.map(v=>v*Math.exp(-dt*6)); if(this.t-this.lastPtrT>.2) this.ptrV=[0,0,0];
    const [rp,rv]=this.side?[this.pos2,this.vel2]:[this.pos,this.vel]; gl.disable(gl.BLEND);
    use(this.sim,{uPos:rp,uVel:rv,uT:this.t,uDt:dt,uSwirl:P.swirl,uGust:P.gust,uStir:P.stir,uRebuild:this.phase==='rebuild'?1:0,uLand:2.5,uEye:this.eye||[0,0,6],uPtr:this.ptr,uPtrV:this.ptrV,
      uOrigin:this.origin,uFront:this.front,uW:W*P.ragged/P.ragged,uH:H});
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.mrt[this.side]); gl.viewport(0,0,this.N,this.N); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); this.side^=1; },
  render(out,P,t){ if(!this.pos) this.build(P); const W=4, H=3; this.eye=[Math.sin(t*.07)*.8,.3,6.2]; const ta=[0,0,0], V=M4.look(this.eye,ta,[0,1,0]), fov=45*Math.PI/180, Pm=M4.persp(fov,rw/rh,.1,60), VP=M4.mul(Pm,V);
    this.VP=VP; this.cb=camBasis(this.eye,ta); this.zoom=1/Math.tan(fov/2);
    const bc=hex2lin(P.back); target(out); gl.clearColor(bc[0],bc[1],bc[2],1); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0,0,0,1);
    gl.bindVertexArray(emptyVAO); gl.disable(gl.BLEND);
    use(this.plane,{uVP:VP,uPic:this.pic,uEdge:hex2lin(P.edge),uOrigin:this.origin,uFront:this.front*(1)+0,uW:W,uH:H}); gl.drawArrays(gl.TRIANGLES,0,6);
    const cur2=this.side?this.pos2:this.pos; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    use(this.pts,{uPos:cur2,uPic:this.pic,uVP:VP,uN:this.N,uSize:P.grain*3.2*(384/this.N),uH:rh,uEdge:hex2lin(P.edge)}); gl.drawArrays(gl.POINTS,0,this.N*this.N);
    gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO); },
  pointer(e,P){ if(!this.cb) return []; const c=this.cb, s=[(e.x*2-1)*rw/rh,e.y*2-1], rd=V3.nrm([0,1,2].map(q=>c.f[q]*this.zoom+c.r[q]*s[0]+c.u[q]*s[1]));
    const k=-c.ro[2]/rd[2], hit=[c.ro[0]+rd[0]*k,c.ro[1]+rd[1]*k,0];
    if(e.first&&(this.phase!=='burn'||this.front<=-.4)&&Math.abs(hit[0])<2&&Math.abs(hit[1])<1.5){ this.origin=[hit[0],hit[1]]; this.front=-.2; this.phase='burn'; }   // click the picture: set it crumbling there
    const nv=[(hit[0]-this.ptr[0])*8,(hit[1]-this.ptr[1])*8,0]; if(!e.first) this.ptrV=this.ptrV.map((v,i)=>v*.5+nv[i]*.5); this.ptr=hit; this.lastPtrT=this.t; return []; },
  hud(){ return this.N?`${(this.N*this.N/1000)|0}k grains · ${this.phase}`:''; }
};
CREDITS[0][1].push(["Dust Dissolve (Codevember 2026 #30 Dissolve) by Adam Chernick",'MIT © 2026 Adam Chernick — the sand model ported from dust/sand.ts (ragged noise front, freeing kick, curl-of-sines wind, pointer stir with eddies, fly-home arc) onto FX Lab\'s renderer','https://github.com/acher249/codevember-2026/tree/main/30-dissolve/dust','Dust Dissolve']);
