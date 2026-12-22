/* Predator Engine · the effect object · Tesseract (infinity mirror) (effects/fx/tesseract.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Tesseract (Codevember #8, example id cv_tesseract): a box of two-way mirrors with light tubes along the edges of every window; the ray is
   followed inside, mirror to mirror, so the windows repeat into the distance; a second solid (a mirror too, with its own tubes) sits inside.
   Controls: the example's own, by its names, ranges and defaults (Rim, Nodes, Inside, Inside size, Inside spin, Brightness, Lights, Tubes, Pattern, Segments, Gaps,
   Dark windows, Animation, Speed, Glass, Amount, Inner mirror, See-through, Warp, Ripple, Tilt, Uneven, Bounces, Room light).
   Engine systems: the frame and the glass's outside reflection are lit by the engine (sun through the shadow map, lamps, spot light, light probes, sky cube;
   effects/fx/_glsl_fxc.js), fog and the emissive layer through the system's wrapper (only the tubes' light goes to the bloom), the deferred layers get the frame's
   normal and colour (geGB2), the light the tubes spill into the room is a light manager light (Room light), the inside solid's tubes and mirror planes live in a
   texture made by the texture manager (the example keeps them in data textures too). */
const GE_TS_LIGHTS = { white: [[1, 1.06, 1.02]], 'warm white': [[1.15, .98, .78]], 'cool white': [[.9, 1.02, 1.15]], rgb: [[1.5, .2, .2], [.25, 1.15, .3], [.3, .45, 1.7]], sunset: [[1.5, .25, .6], [1.4, .6, .15], [1.2, .9, .4]],
  ocean: [[.2, .9, 1.3], [.3, .45, 1.6], [.7, 1, 1.1]], neon: [[1.4, .2, 1.1], [.2, 1.1, 1.2]], aurora: [[.3, 1.2, .6], [.2, .9, 1.1], [.9, .35, 1.3]], fire: [[1.6, .25, .08], [1.4, .6, .12], [1.2, 1, .45]], 'white & red': [[1, 1.06, 1.02], [1.6, .15, .12]] };
const GE_TS_INNERS = ['none', 'tesseract', 'same', 'tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron', 'cuboctahedron'];
const GE_TS_ANIMS = ['none', 'breathe', 'wave', 'scan', 'sequence', 'flicker', 'chase'];
/* a regular solid by name: corners on the unit sphere, its edges (pairs of corners) and its faces as planes [nx,ny,nz,d] (found from the corners) */
function geTsSolid(name) {
  const C = geTsSolid.c || (geTsSolid.c = {});
  if (C[name])
    return C[name];
  const f = (1 + Math.sqrt(5)) / 2, V = [], pm = [-1, 1];
  const cyc = (a, b, c) => {
    V.push([a, b, c], [c, a, b], [b, c, a]);
  };
  if (name === 'tetrahedron')
    V.push([1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]);
  else if (name === 'octahedron')
    for (const s of pm)
      V.push([s, 0, 0], [0, s, 0], [0, 0, s]);
  else if (name === 'dodecahedron') {
    for (const x of pm)
      for (const y of pm)
        for (const z of pm)
          V.push([x, y, z]);
    for (const a of pm)
      for (const b of pm)
        cyc(0, a / f, b * f);
  }
  else if (name === 'icosahedron') {
    for (const a of pm)
      for (const b of pm)
        cyc(0, a, b * f);
  }
  else if (name === 'cuboctahedron') {
    for (const a of pm)
      for (const b of pm)
        cyc(a, b, 0);
  }
  else
    for (const x of pm)
      for (const y of pm)
        for (const z of pm)
          V.push([x, y, z]);
  const v = V.map(p => V3.nrm(p)), n = v.length, E = [], Pl = [];
  let dm = 9;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      dm = Math.min(dm, Math.hypot(...V3.sub(v[i], v[j])));
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      if (Math.hypot(...V3.sub(v[i], v[j])) < dm * 1.01)
        E.push([i, j]);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        let N = V3.crs(V3.sub(v[j], v[i]), V3.sub(v[k], v[i]));
        const l = Math.hypot(...N);
        if (l < 1e-6)
          continue;
        N = [N[0] / l, N[1] / l, N[2] / l];
        let d = V3.dot(N, v[i]);
        if (d < 0) {
          N = [-N[0], -N[1], -N[2]];
          d = -d;
        }
        if (v.every(q => V3.dot(N, q) <= d + 1e-5) && !Pl.some(q => q[0] * N[0] + q[1] * N[1] + q[2] * N[2] > 1 - 1e-5))
          Pl.push([N[0], N[1], N[2], d]);
      }
  return C[name] = { v, E, Pl };
}
geOrbFxC({ name: 'Tesseract (infinity mirror)', from: 'Tesseract (Codevember #8)', blend: 'opaque', shape: 'cube', glsl: `${GE_FXC_GLSL}
      /* ported from Tesseract (new_effects50, its traceSculpture): the ray enters a window of the box (a two-way mirror: reflects outerReflect of the world, lets
         See-through in), then runs from pane to pane; on each leg the nearest light tube it passes (four round every window, set back behind the glass, corner nodes
         where they meet; the inside solid's tubes) adds its light by how much of the ray's footprint it covers; each pane sends back Inner mirror times the glass's
         green tint; panes bow, sit askew and ripple (Warp, Tilt, Ripple); Glass: dichroic film, smoked, cracked into shards, open panels. What the bounces not
         followed would add is the example's tail estimate. Lengths are in the example's unit: the box's corner radius. */
      uniform highp sampler2D uTsD; uniform vec4 uTsN,uTsB,uTsG,uTsT,uTsO,uTsTint; uniform vec4 uTsL[2]; uniform vec4 uTsPal[4];
      float tqSc;
      vec4 tqH41(float p){ vec4 p4=fract(vec4(p)*vec4(.1031,.1030,.0973,.1099)); p4+=dot(p4,p4.wzxy+33.33); return fract((p4.xxyz+p4.yzzw)*p4.zywx); }
      vec3 tqH33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
      vec3 tqN3(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f);
        return mix(mix(mix(tqH33(i),tqH33(i+vec3(1,0,0)),f.x),mix(tqH33(i+vec3(0,1,0)),tqH33(i+vec3(1,1,0)),f.x),f.y),mix(mix(tqH33(i+vec3(0,0,1)),tqH33(i+vec3(1,0,1)),f.x),mix(tqH33(i+vec3(0,1,1)),tqH33(i+vec3(1,1,1)),f.x),f.y),f.z); }
      vec3 tqFN(int f){ vec3 n=vec3(0.); n[f>>1]=(f&1)==0?1.:-1.; return n; }
      float tqSeed(int f){ return float(f)*37.+11.; }
      float tqOn(int f){ return f<4?uTsL[0][f]:uTsL[1][f-4]; }
      /* leaving the box from inside: distance and the face crossed (face = axis * 2, + 1 for the negative side) */
      float tqExit(vec3 o,vec3 d,out int face){ d=mix(d,vec3(1e-6),lessThan(abs(d),vec3(1e-6))); vec3 tx=(sign(d)*uHalf-o)/d; int ax=tx.x<tx.y?(tx.x<tx.z?0:2):(tx.y<tx.z?1:2); face=ax*2+(d[ax]<0.?1:0); return max(tx[ax],0.); }
      /* p on face f: in its window (true) or behind the frame's band */
      bool tqWin(vec3 p,int f){ int a=f>>1; vec3 e=uHalf-abs(p); float w=uTsG.x*tqSc; return (a==0||e.x>w)&&(a==1||e.y>w)&&(a==2||e.z>w); }
      /* the faces whose tubes are within reach of p, as bits */
      int tqNear(vec3 p){ float r=uTsB.z*tqSc; vec3 e=uHalf-abs(p); int m=0; for(int a=0;a<3;a++) if(e[a]<r) m|=1<<(a*2+(p[a]<0.?1:0)); return m; }
      /* tube k (0..3) of face f: its two ends (shortened by its radius) and the corner it starts from */
      void tqTube(int f,int k,out vec3 a,out vec3 b,out vec3 cn){ int ax=f>>1, u=(ax+1)%3, v=(ax+2)%3; float s=(f&1)==0?1.:-1., off=uTsG.y*tqSc, r=uTsG.w*tqSc; vec2 c=vec2(uHalf[u]-off,uHalf[v]-off);
        vec2 p0=k==0?vec2(-c.x,-c.y):k==1?vec2(c.x,-c.y):k==2?c:vec2(-c.x,c.y), p1=k==0?vec2(c.x,-c.y):k==1?c:k==2?vec2(-c.x,c.y):vec2(-c.x,-c.y), dr=normalize(p1-p0), q0=p0+dr*r, q1=p1-dr*r;
        a=vec3(0.); a[ax]=s*(uHalf[ax]-uTsG.z*tqSc); b=a; cn=a; a[u]=q0.x; a[v]=q0.y; b[u]=q1.x; b[v]=q1.y; cn[u]=p0.x; cn[v]=p0.y; }
      /* closest approach of the ray o + d t to the piece a-b: (t, distance, place along a-b) */
      vec3 tqSeg(vec3 o,vec3 d,vec3 a,vec3 b){ vec3 ba=b-a, oa=o-a; float baba=dot(ba,ba), bad=dot(ba,d), baoa=dot(ba,oa), doa=dot(d,oa), den=baba-bad*bad;
        float s=den>1e-9?clamp((baoa-bad*doa)/den,0.,1.):0., t=max(bad*s-doa,0.); s=clamp((baoa+bad*t)/baba,0.,1.); return vec3(t,length(oa+d*t-ba*s),s); }
      vec3 tqPal(int k){ int c=max(int(uTsPal[0].w+.5),1); return uTsPal[k%c].rgb; }
      vec3 tqCol(int i,int f,float s,float w){ int pat=int(tsPattern+.5), pc=max(int(uTsPal[0].w+.5),1); s=fract(s+uTsO.w);
        if(pat==1) return tqPal(f); if(pat==2) return tqPal(i);
        if(pat==4){ float x=s*float(pc); return mix(tqPal(int(x)+i),tqPal(int(x)+i+1),smoothstep(0.,1.,fract(x))); }
        if(pat==3){ float sg=floor(tsSegs+.5), x=s*sg, e=abs(fract(x)-.5)*2., k=max(w*sg,1e-3), lit=tsGap>0.?smoothstep(tsGap-k,tsGap+k,1.-e):1.; return tqPal(int(x)+i)*lit; }
        return uTsPal[0].rgb; }
      bool tqOpen(int f){ return int(tsGlass+.5)==4&&tqH41(tqSeed(f)+11.).y<tsAmount; }
      /* the glass of face f at p as built: bowed, askew, rippled; a cracked pane breaks into shards (crack: how much the seams let through) */
      vec3 tqPane(int f,vec3 p,out float crack,out vec4 shard){ vec3 n=tqFN(f), q=p/tqSc; float seed=tqSeed(f); vec4 h=tqH41(seed+7.); vec3 r=q-n*dot(q,n), b=r*tsWarp*(h.x*2.-1.)*.35; b+=(h.yzw-.5)*tsTilt*.08;
        if(tsRipple>0.) b+=(tqN3(q*4.+seed*3.1)-.5)*tsRipple*.05; crack=1.; shard=vec4(0.);
        if(int(tsGlass+.5)==3&&tqH41(seed+3.).x<tsAmount){ vec3 ax=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))); vec2 g2=vec2(dot(q,ax),dot(q,cross(n,ax)))*5.+seed*7.3, i=floor(g2), fr=g2-i; float d1=8., d2=8.; vec2 cell2=vec2(0.);
          for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), v=g+tqH33(vec3(i+g,seed)).xy-fr; float dd=dot(v,v); if(dd<d1){ d2=d1; d1=dd; cell2=i+g; } else if(dd<d2) d2=dd; }
          shard=vec4(tqH33(vec3(cell2,seed)+5.)-.5,1.); b+=shard.xyz*.3; crack=smoothstep(0.,.06,sqrt(d2)-sqrt(d1)); }
        return normalize(n+b-n*dot(b,n)); }
      /* dichroic coating: thin-film colour, shifting with the angle and a little across the pane */
      vec3 tqFilm(int f,vec3 p,float cosi){ if(int(tsGlass+.5)!=1) return vec3(1.); float th=.32+.22*tqH41(tqSeed(f)+5.).x+.04*tqN3(p/tqSc*2.).x, cost=sqrt(1.-(1.-cosi*cosi)/(1.45*1.45));
        vec3 c=.5+.5*cos(4.*3.14159265*1.45*th*cost/vec3(.65,.53,.45)); return c/max(dot(c,vec3(.3,.59,.11)),.05)*.5; }
      /* entry into the inside solid (a mirror): distance and its outward normal, or -1 */
      float tqInner(vec3 o,vec3 d,out vec3 nIn){ float tIn=-1e9, tOut=1e9; nIn=vec3(0.,1.,0.); int np=int(uTsN.z+.5);
        for(int i=0;i<32;i++){ if(i>=np) break; vec4 pl=texelFetch(uTsD,ivec2(96+i,0),0); pl.w*=tqSc; float dn=dot(pl.xyz,d), dist=pl.w-dot(pl.xyz,o); if(abs(dn)<1e-9){ if(dist<0.) tIn=1e9; continue; }
          float t=dist/dn; if(dn<0.){ if(t>tIn){ tIn=t; nIn=pl.xyz; } } else tOut=min(tOut,t); }
        return tIn<=tOut&&tIn>1e-5?tIn:-1.; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float T){ tqSc=length(uHalf); vec3 o=orbEye(), d=normalize(toL(V)); float pixA=clamp(length(fwidth(p))/max(length(p-o),1e-3),2e-4,.02);
        /* where the ray meets the box */
        vec3 dd=mix(d,vec3(1e-6),lessThan(abs(d),vec3(1e-6))), t0=(-sign(dd)*uHalf-o)/dd; int ax=t0.x>t0.y?(t0.x>t0.z?0:2):(t0.y>t0.z?1:2), face=ax*2+(dd[ax]>0.?1:0); float tin=t0[ax]; vec3 e0=o+d*tin;
        vec3 lit=vec3(0.), color=vec3(0.); float tubeR=uTsG.w*tqSc, nodeR=tsNodes>.5?1.7*tubeR:0., maxFoot=3.*tubeR; int glass=int(tsGlass+.5), tubeType=int(tsTubes+.5);
        if(tin<=0.||any(greaterThan(abs(e0),uHalf*1.003))||!tqWin(e0,face)){   /* the frame: dark painted metal (#1c1d1e, roughness .42), its ridge rounded */
          vec3 e=uHalf-abs(p); float rd=1.-smoothstep(0.,uTsG.x*tqSc*.6+1e-4,min(e.x+e.y,min(e.y+e.z,e.x+e.z))*.7), rg=mix(.42,.3,rd); vec3 nn=normalize(mix(n,normalize(fcW(p)),.65*rd));
          fcDone(vec3(0.),fcPbr(vW,nn,V,vec3(.0116,.0123,.013),rg,0.,1.)); return vec4(0.,0.,0.,1.); }
        geGB2(n,vec3(.02),.05); o=e0; int nearO=tqNear(o); float crack; vec4 shard; vec3 nrm=tqPane(face,o,crack,shard); bool openIn=tqOpen(face); float cosIn=abs(dot(d,nrm)), F=openIn?0.:pow(1.-cosIn,5.); vec3 film=tqFilm(face,o,cosIn);
        if(!openIn) lit+=mix(uTsO.x,1.,F)*crack*mix(vec3(1.),film,tsAmount)*fcEnv(fcW(reflect(d,nrm)),.4);   /* the outside of a two-way mirror: the world, more at grazing angles */
        vec3 thr=openIn?vec3(1.):uTsO.y*(1.-F)*crack*(glass==1?mix(vec3(1.),1.-.5*film,tsAmount):vec3(1.)); bool remask=false;
        if(shard.w>0.){ vec3 side=shard.xyz-nrm*dot(shard.xyz,nrm), nf=tqFN(face), shift=(side-nf*dot(side,nf))*.07*tqSc; vec3 eo=uHalf-abs(o)-uTsG.x*tqSc; float k=1.;
          for(int a=0;a<3;a++){ if(a==(face>>1)||abs(shift[a])<1e-7) continue; float room=shift[a]*o[a]>0.?max(eo[a],0.):1e9; k=min(k,room/abs(shift[a])); }
          o+=shift*k; d=normalize(d+side*.25); remask=true; }
        float travelled=tin/tqSc; bool alive=true, straight=!remask; int nb=int(clamp(tsBounce,2.,48.)+.5), ntube=int(uTsN.x+.5), nedge=int(uTsN.y+.5); float tubeMax=uTsT.w; vec3 tail=uTsT.rgb, haze=tail*.03;
        float aberr=.4*tsWarp+1.2*tsRipple, inR=uTsN.w*tqSc;
        for(int b=0;b<48;b++){ if(b>=nb) break; if(remask){ nearO=tqNear(o); remask=false; }
          int exitFace; float tExit=tqExit(o,d,exitFace); vec3 innerN=vec3(0.); float ib=dot(o,d), oo=dot(o,o), cdisc=ib*ib-oo+uTsB.y*uTsB.y*tqSc*tqSc, ldisc=ib*ib-oo+uTsB.x*uTsB.x*tqSc*tqSc;
          bool nearCore=uTsN.z>.5&&cdisc>0.&&-ib+sqrt(cdisc)>0.&&-ib-sqrt(cdisc)<tExit, nearLinks=ntube>nedge&&ldisc>0.&&-ib+sqrt(ldisc)>0.&&-ib-sqrt(ldisc)<tExit;
          float tInner=nearCore?tqInner(o,d,innerN):-1.; bool atInner=tInner>0.&&tInner<tExit; float tEnd=atInner?tInner:tExit; vec3 e=o+d*tEnd; int nearE=tqNear(e); bool open=atInner||tqWin(e,exitFace);
          float cone=pixA*(1.+float(b)*aberr), w0=cone*travelled*tqSc, dw=cone, tHit=tEnd, hitH=0., hitW=1., hitS=0., hitL=1., hitR=1.; int hit=-1, hitFace=0, hitKind=0, mask=nearO|nearE;
          for(int f=0;f<6;f++){ if(((mask>>f)&1)==0) continue;
            for(int k=0;k<4;k++){ vec3 a,c,cn; tqTube(f,k,a,c,cn); vec3 q=tqSeg(o,d,a,c); float w=max(min(w0+dw*q.x,maxFoot),1e-5);
              if(q.x>1e-4&&q.x<tHit&&q.y<tubeR+.5*w){ tHit=q.x; hit=f*4+k; hitH=q.y; hitW=w; hitS=q.z; hitFace=f; hitL=length(c-a); hitKind=0; hitR=tubeR; }
              if(nodeR>0.){ float tq=dot(cn-o,d), dist=length(o+d*tq-cn), wn=max(min(w0+dw*tq,maxFoot),1e-5); if(tq>1e-4&&tq<tHit&&dist<nodeR+.5*wn){ tHit=tq; hit=f*4+k; hitH=dist; hitW=wn; hitS=0.; hitFace=f; hitL=1.; hitKind=1; hitR=nodeR; } } } }
          int iFirst=nearCore?0:nedge, iLast=nearLinks?ntube:nearCore?nedge:0;
          for(int i=0;i<48;i++){ if(i<iFirst) continue; if(i>=iLast) break; vec4 aL=texelFetch(uTsD,ivec2(2*i,0),0); vec3 c=texelFetch(uTsD,ivec2(2*i+1,0),0).xyz*tqSc, q=tqSeg(o,d,aL.xyz*tqSc,c); float w=max(min(w0+dw*q.x,maxFoot),1e-5);
            if(q.x>1e-4&&q.x<tHit&&q.y<inR+.5*w){ tHit=q.x; hit=i; hitH=q.y; hitW=w; hitS=q.z; hitFace=-1; hitL=aL.w*tqSc; hitKind=2; hitR=inR; } }
          if(hit>=0){ float cov=clamp((min(hitH+.5*hitW,hitR)-max(hitH-.5*hitW,-hitR))/hitW,0.,1.), x=min(hitH/hitR,1.), profile=mix(.3,1.2,sqrt(sqrt(1.-x*x))), core=0.;   /* frosted: a bright core, dimmer toward the silhouette */
            if(tubeType==1&&hitKind!=1){ float pitch=.035*tqSc, fw=hitW/pitch, dts=mix(1.-smoothstep(.3-fw,.3+fw,abs(fract(hitS*hitL/pitch)-.5)),.6,smoothstep(.25,.45,fw)); profile=mix(.05,2.4,dts)*mix(.5,1.,sqrt(1.-x*x)); }   /* LED pixels */
            else if(tubeType==2){ core=pow(max(1.-x*x,0.),8.); profile=.6+.9*core; }   /* neon: a white-hot core in a saturated glow */
            else if(tubeType==3&&hitKind!=1){ float fw=hitW/hitR; profile=mix(.04,3.2,1.-smoothstep(.25-fw,.25+fw,x)); }   /* a filament in clear glass */
            int tubeId=hitKind==2?hit+1000:int(tqSeed(hitFace))*16+(hit&3); vec4 h=tqH41(float(tubeId)+.5); vec3 led=mix(vec3(1.),(.55+.9*h.x)*mix(vec3(1.,.94,.86),vec3(.88,.97,1.),h.y),tsUneven);
            float on=hitKind==2?1.:tqOn(hitFace), kind=hitKind==1?.55:1.; vec3 lc=tqCol(tubeId+(hitKind==2?7:0),hitKind==2?0:int(tqSeed(hitFace)),hitS,hitW/hitL);
            if(tubeType==2) lc=mix(lc,vec3(max(lc.r,max(lc.g,lc.b))),.8*core); if(tubeType==3) lc*=vec3(1.,.72,.42);
            color+=thr*cov*uTsO.z*led*lc*profile*kind*on; thr*=1.-cov; if(cov>.99){ alive=false; break; } }
          travelled+=tEnd/tqSc; o=e; vec3 tint=tsMirror*uTsTint.rgb;
          if(atInner){ d=reflect(d,innerN); o+=innerN*1e-4; }
          else { if(!open){ lit+=thr*.02*uAmbS; alive=false; break; }   /* the back of the frame */
            if(tqOpen(exitFace)){ lit+=thr*(straight?fcEnv(fcW(d),0.):fcEnv(fcW(d),2.4)*.5); alive=false; break; }   /* out through an open panel: the sky beyond (this pass has no copy of the scene behind) */
            float crackE; vec4 shardE; vec3 m=tqPane(exitFace,o,crackE,shardE), N=tqFN(exitFace), din=d; d=reflect(din,m); if(dot(d,N)>-1e-3) d=reflect(din,N); o-=N*1e-4;
            if(shardE.w>0.){ vec3 so=o-(N*(.015+.05*abs(shardE.x))+(shardE.xyz-N*dot(shardE.xyz,N))*.04)*tqSc; o=clamp(so,-uHalf*.999,uHalf*.999); remask=true; }   /* each shard's mirror sits at its own depth */
            vec3 fc=tqFilm(exitFace,o,abs(dot(din,m)))*1.4; fc/=max(1.,max(fc.r,max(fc.g,fc.b))); tint*=crackE*mix(vec3(1.),fc,glass==1?tsAmount:0.); }
          straight=false; nearO=nearE; thr*=tint; color+=thr*haze; if(max(thr.r,max(thr.g,thr.b))*tubeMax<.02) break; }
        if(alive) color+=thr*tail;
        fcDone(color,lit); return vec4(0.,0.,0.,1.); }` }, [['tsRim', [.005, .005, .2, .005, 'Tesseract: Rim']], ['tsNodes', { v: true, label: 'Tesseract: Nodes' }],
  ['tsInner', { v: 'tesseract', options: GE_TS_INNERS, label: 'Tesseract: Inside' }], ['tsInSize', [.5, .25, .6, .01, 'Tesseract: Inside size']], ['tsSpin', [.3, 0, 1, .01, 'Tesseract: Inside spin']],
  ['tsBright', [1, .3, 2, .01, 'Tesseract: Brightness']], ['tsLights', { v: 'white', options: Object.keys(GE_TS_LIGHTS), label: 'Tesseract: Lights' }], ['tsTubes', { v: 'frosted', options: ['frosted', 'LED pixels', 'neon', 'filament'], label: 'Tesseract: Tubes' }],
  ['tsPattern', { v: 'solid', options: ['solid', 'per window', 'per tube', 'segments', 'gradient'], label: 'Tesseract: Pattern' }], ['tsSegs', [4, 2, 12, 1, 'Tesseract: Segments']], ['tsGap', [.1, 0, .5, .01, 'Tesseract: Gaps']],
  ['tsDark', [0, 0, .8, .01, 'Tesseract: Dark windows']], ['tsAnim', { v: 'none', options: GE_TS_ANIMS, label: 'Tesseract: Animation' }], ['tsSpeed', [.5, .05, 2, .01, 'Tesseract: Speed']],
  ['tsGlass', { v: 'mirror', options: ['mirror', 'dichroic', 'smoked', 'cracked', 'open'], label: 'Tesseract: Glass' }], ['tsAmount', [.4, 0, 1, .01, 'Tesseract: Amount']],
  ['tsMirror', [.82, .6, .97, .01, 'Tesseract: Inner mirror']], ['tsWindow', [.25, .1, .8, .01, 'Tesseract: See-through']], ['tsWarp', [.2, 0, 1, .01, 'Tesseract: Warp']], ['tsRipple', [.1, 0, 1, .01, 'Tesseract: Ripple']],
  ['tsTilt', [.15, 0, 1, .01, 'Tesseract: Tilt']], ['tsUneven', [.25, 0, 1, .01, 'Tesseract: Uneven']], ['tsBounce', [14, 2, 48, 1, 'Tesseract: Bounces']], ['tsSpill', [1, 0, 3, .01, 'Tesseract: Room light']]], { st: { ang: 0, ph: 0, tex: null, L: new Float32Array(8), avg: [1, 1, 1], share: 1 },
  frame(X) {
    const st = this.st, P = X.P, dt = X.dt, hash = x => {
      const h = Math.sin(x) * 43758.5453;
      return h - Math.floor(h);
    };
    /* the frame's measures, in the example's unit (corner radius 1; a cube's edge is 2/sqrt 3) */
    const edge = 2 / Math.sqrt(3), inr = edge / 2, rim = X.v('tsRim'), r = Math.min(.011, .0105 * edge), w = Math.min(rim * edge, Math.min(3.5 * rim, .35) * inr), off = Math.max(w - .35 * r, r), dep = Math.min(.025, 2.4 * r), nodeR = X.v('tsNodes') ? 1.7 * r : 0, maxFoot = 3 * r;
    /* lights: palette, which windows are lit (Dark windows), the animation */
    const pal = GE_TS_LIGHTS[X.opt('tsLights')] || GE_TS_LIGHTS.white, pat = X.v('tsPattern'), used = pat === 0 ? 1 : pal.length, b = X.v('tsBright'), K = 3 * b;
    let avg = [0, 0, 0], peak = 0;
    for (let i = 0; i < used; i++)
      for (let j = 0; j < 3; j++)
        avg[j] += pal[i][j] / used * (pat === 3 ? 1 - X.v('tsGap') : 1);
    for (const c of pal)
      peak = Math.max(peak, ...c);
    const mode = X.opt('tsAnim');
    st.ph += dt * X.v('tsSpeed');
    const t = st.ph, dark = X.v('tsDark');
    let share = 0;
    for (let f = 0; f < 6; f++) {
      const ax = f >> 1, sg = f & 1 ? -1 : 1, nx = ax === 0 ? sg : 0, ny = ax === 1 ? sg : 0, nz = ax === 2 ? sg : 0, key = Math.round(nx * 1e3) * .0731 + Math.round(ny * 1e3) * .0517 + Math.round(nz * 1e3) * .0389, y = ny * inr, rk = hash(key * 91.17);
      let a = 1;
      if (mode === 'breathe')
        a = .55 + .45 * Math.sin(t * 1.5);
      else if (mode === 'wave')
        a = .5 + .5 * Math.sin(y * 3 - t * 3);
      else if (mode === 'scan') {
        const pos = Math.sin(t * 1.2) * 1.1;
        a = .08 + .92 * Math.exp(-(((y - pos) / .4) ** 2));
      }
      else if (mode === 'sequence') {
        const x = t * 3 % 2;
        a = x < 1 ? Math.min(1, Math.max(0, (x - rk) * 12)) : 1 - Math.min(1, Math.max(0, (x - 1 - rk) * 12));
      }
      else if (mode === 'flicker') {
        if (rk < .36) { /* two of a box's six windows (the example's limit, .25, leaves a box with none) */
          const nn = Math.sin(Math.floor(t * 14 + rk * 50) * 12.9898 + key) * 43758.5453;
          a = nn - Math.floor(nn) < .35 ? .1 : 1;
        }
      }
      st.L[f] = (hash(key * 12.9898) < dark ? 0 : 1) * a;
      share += st.L[f] / 6;
    }
    /* the glass */
    const glass = X.v('tsGlass'), amount = X.v('tsAmount'), smoke = glass === 2 ? amount : 0, tint = [.86, .96, .91].map((v, i) => v + ([.62, .63, .64][i] - v) * smoke), win = X.v('tsWindow'), mir = X.v('tsMirror');
    /* what the bounces not followed add on average (the example's tail): from how much of a face its tubes cover and how much is open mirror */
    const tubeLen = edge - 2 * off - 2 * r, cover = 4 * tubeLen * 2 * r / (edge * edge), open = Math.max((edge - 2 * w) * (edge - 2 * w) - 4 * tubeLen * 2 * r, 0) / (edge * edge), Rm = mir * (tint[0] + tint[1] + tint[2]) / 3, mean = .8 * cover / (1 - open * Rm);
    st.avg = avg;
    st.share = share;
    const tail = avg.map((v, i) => K * v * tint[i] * mean * share);
    /* the solid inside: its tubes (edges, and for the tesseract the links to the box's corners) and its mirror planes, into the texture */
    const T = st.tex || (st.tex = geOrbTexC('effect object: tesseract inside solid', 128, 1)), D = T.data, inner = X.opt('tsInner'), sk = ['', 'sphere', 'cube', 'torus'][Math.max(0, GE_ORB_SHAPES.indexOf(P.orbShape))] || 'cube', H = { cube: [.78, .78, .78], torus: [.98, .3, .98], card: [.62, 1, .025], sphere: [1, 1, 1] }[sk] || [1, 1, 1], sc = Math.hypot(...H), hm = Math.min(...H);
    let nt = 0, ne = 0, np = 0, core = 0, reach = 0;
    const tube = (a, c) => {
      if (nt >= 48)
        return;
      D.set([a[0], a[1], a[2], Math.max(Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), 1e-6), c[0], c[1], c[2], 1], nt * 8);
      nt++;
    };
    if (inner !== 'none') {
      const aligned = inner === 'tesseract', boxy = aligned || inner === 'same' || inner === 'cube', S = geTsSolid(boxy ? 'cube' : inner), s = aligned ? X.v('tsInSize') : Math.min(X.v('tsInSize'), .85 * hm / sc);
      if (inner !== 'tesseract')
        st.ang += dt * X.v('tsSpin') * .5;
      const an = inner === 'tesseract' ? 0 : st.ang, axq = V3.nrm([.3, 1, .2]), sn = Math.sin(an), cs = Math.cos(an);
      /* stand a free solid on a corner, as the example does, then turn it about the example's axis (Rodrigues) */
      const down = boxy ? null : S.v[0], rot = v => {
        let q = v;
        if (down) {
          const c = -down[1], k = V3.crs(down, [0, -1, 0]), kl = Math.hypot(...k);
          if (kl > 1e-6) {
            const u = [k[0] / kl, k[1] / kl, k[2] / kl], si = kl, kx = V3.crs(u, q), kd = V3.dot(u, q);
            q = [q[0] * c + kx[0] * si + u[0] * kd * (1 - c), q[1] * c + kx[1] * si + u[1] * kd * (1 - c), q[2] * c + kx[2] * si + u[2] * kd * (1 - c)];
          }
          else if (c < 0)
            q = [q[0], -q[1], -q[2]];
        }
        const kx = V3.crs(axq, q), kd = V3.dot(axq, q);
        return [q[0] * cs + kx[0] * sn + axq[0] * kd * (1 - cs), q[1] * cs + kx[1] * sn + axq[1] * kd * (1 - cs), q[2] * cs + kx[2] * sn + axq[2] * kd * (1 - cs)];
      };
      /* an aligned solid takes the box's own proportions (a cube inside a cube; on the card, a card inside the card) */
      const place = v => {
        const q = rot(v);
        return aligned ? [q[0] * Math.sqrt(3) * H[0] / sc * s, q[1] * Math.sqrt(3) * H[1] / sc * s, q[2] * Math.sqrt(3) * H[2] / sc * s] : [q[0] * s, q[1] * s, q[2] * s];
      }, pv = S.v.map(place);
      for (const [i, j] of S.E) {
        tube(pv[i], pv[j]);
        core = Math.max(core, Math.hypot(...pv[i]), Math.hypot(...pv[j]));
      }
      ne = nt;
      reach = core;
      if (inner === 'tesseract') {
        const inset = 2.5 * r;
        for (let i = 0; i < S.v.length; i++) {
          const o = [0, 1, 2].map(j => S.v[i][j] * Math.sqrt(3) * H[j] / sc), l = Math.hypot(...o), e = o.map(x => x * (1 - inset / l));
          tube(pv[i], e);
          reach = Math.max(reach, Math.hypot(...e));
        }
      }
      for (const pl of S.Pl) {
        if (np >= 32)
          break;
        const q = rot([pl[0], pl[1], pl[2]]);
        let nrm = q, d = pl[3] * s;
        if (aligned) {
          const a = Math.abs(q[0]) > .5 ? 0 : Math.abs(q[1]) > .5 ? 1 : 2;
          d = H[a] / sc * s;
        }
        D.set([nrm[0], nrm[1], nrm[2], d], (96 + np) * 4);
        np++;
      }
    }
    const tex = T.put();
    return { uTsD: tex, uTsN: [nt, ne, np, 1.2 * r], uTsB: [reach + 1.2 * r + .5 * maxFoot + 1e-3, core + 1.2 * r + .5 * maxFoot + 1e-3, dep + nodeR + .5 * maxFoot + 1e-3, 0], uTsG: [w, off, dep, r], uTsT: [tail[0], tail[1], tail[2], K * peak],
      uTsO: [Math.min(.85 - win, .6), win * (1 - .6 * smoke), K, mode === 'chase' ? t * .25 : 0], uTsTint: [tint[0], tint[1], tint[2], 0], uTsL: { v4: st.L }, uTsPal: { v4: [0, 1, 2, 3].flatMap(i => {
          const c = pal[i % pal.length];
          return [c[0], c[1], c[2], pal.length];
        }) } };
  },
  /* Room light: what the tubes spill into the room, as one light at the box (the example's glow: the tail colour times See-through times Room light) */
  light(X) {
    const st = this.st, O = X.orb, s = O.s || 1, k = 40 * s * X.v('tsBright') * X.v('tsSpill') * X.v('tsWindow') * 4 * st.share;
    if (k <= 0)
      return null;
    return [{ p: O.c, c: [st.avg[0] * k, st.avg[1] * k, st.avg[2] * k], r: s * 9 + 6 }];
  } });
