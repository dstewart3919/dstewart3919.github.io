/* GAME ENGINE — planet: the world on a sphere, the sea to the horizon, and the view from space.
   ---------------------------------------------------------------------
   MODEL   The engine's world (terrain, water, plants, physics) stays a flat map. The map is a chart of a planet: a point at ground distance s from the island's centre sits on a
           sphere of radius R at arc distance s from the point where the map touches it (azimuthal-equidistant). Vertex shaders bend positions onto the sphere (GE_BEND);
           everything else (shadows, shading, map lookups, physics) keeps working in map coordinates.
   SEA     Beyond the island's square there is no mesh. One full-screen pass finds, per pixel, where the view ray meets the sea sphere and shades it there with the same waves,
           colours and haze as the island's own water. Nothing is stretched, at any distance: this replaces the old skirt of long triangles.
   PLANET  The same pass draws the rest of the planet: continents and their climates from a cube map baked once, a cloud layer from a second cube map, the atmosphere at the limb,
           space and stars from high up. The island itself is painted from the baked ground texture when the camera is too far for its geometry to matter; closer in,
           the real geometry is drawn over it. So the whole planet is one lookup per pixel far away and full detail near the island.
   LIMIT   Only the island's square has real geometry, plants and simulated water. Other land is colour and shading on the sphere.
   ===================================================================== */
const GPL={
  /* map coordinates (x, height, z) -> position on the planet */
  bend(p,R){ const s=Math.hypot(p[0],p[2]); if(!R||s<1e-9) return [p[0],p[1],p[2]]; const th=s/R, hf=Math.sin(th/2), k=(R+p[1])*Math.sin(th)/s; return [p[0]*k,p[1]*Math.cos(th)-2*R*hf*hf,p[2]*k]; },
  /* position on the planet -> map coordinates */
  unbend(q,R){ const y=q[1]+R, hz=Math.hypot(q[0],q[2]), r=Math.hypot(hz,y), s=Math.atan2(hz,y)*R, k=hz>1e-9?s/hz:1; return [q[0]*k,r-R,q[2]*k]; },
  /* a direction given in the map's frame at map point q -> the planet's frame (sg = -1: the other way) */
  rot(q,v,R,sg=1){ const s=Math.hypot(q[0],q[2]); if(!R||s<1e-9) return [v[0],v[1],v[2]]; const th=sg*s/R, c=Math.cos(th), sn=Math.sin(th), dx=q[0]/s, dz=q[2]/s, a=v[0]*dx+v[2]*dz, b=v[1], a2=a*c+b*sn, b2=-a*sn+b*c; return [v[0]+(a2-a)*dx,b2,v[2]+(a2-a)*dz]; },
  rotInv(q,v,R){ return GPL.rot(q,v,R,-1); }
};
Object.assign(GameEngine,{
  /* The frame's camera placed on the planet. Player and fly cameras are bent like everything else; the orbit camera circles its target in straight lines, and as it pulls
     back past about half a radius it turns to look at the planet's centre, so the whole globe comes into view. Returns null when the world is flat. */
  planetCam(P,eye,ta,a,el){ if(!P.planet){ if(this.bendR){ this.bendR=0; this.bkDirty=true; this.obSig=''; } this.pcam=null; return null; }
    const R=P.planetR*1000; if(R!==this.bendR){ this.bendR=R; this.bkDirty=true; this.obSig=''; }
    const Y=this.ply, free=Y&&(Y.on||Y.fly); let eyeB, taB, upB;
    if(free){ eyeB=GPL.bend(eye,R); taB=GPL.bend(ta,R); upB=GPL.rot(eye,this.camUp||[0,1,0],R); }
    else { const tf=[P.tx,Math.max(this.hAt(P.tx,P.tz),this.baseWater?0:-1e4)+2,P.tz], T=GPL.bend(tf,R), d=P.camDist, ob=GPL.rot(tf,[Math.sin(a)*Math.cos(el)*d,Math.sin(el)*d,Math.cos(a)*Math.cos(el)*d],R); eyeB=[T[0]+ob[0],T[1]+ob[1],T[2]+ob[2]];
      const eF=GPL.unbend(eyeB,R), g=Math.max(this.hAt(eF[0],eF[2]),this.baseWater?0:-1e4)+2.5; if(eF[1]<g){ eF[1]=g; eyeB=GPL.bend(eF,R); }
      const k=geSS(.4*R,2.5*R,d); taB=[T[0]*(1-k),T[1]+(-R-T[1])*k,T[2]*(1-k)]; upB=GPL.rot(tf,[0,1,0],R);
      const f0=V3.nrm(V3.sub(taB,eyeB)); if(Math.abs(V3.dot(f0,upB))>.995) upB=GPL.rot(tf,[-Math.sin(a),0,-Math.cos(a)],R); }
    const f=V3.nrm(V3.sub(taB,eyeB)), r=V3.nrm(V3.crs(f,upB)), u=V3.crs(r,f), eF=GPL.unbend(eyeB,R);
    return this.pcam={R,eyeB,taB,upB,camB:{ro:eyeB,f,r,u},eye:eF,cam:{ro:eF,f:GPL.rotInv(eF,f,R),r:GPL.rotInv(eF,r,R),u:GPL.rotInv(eF,u,R)},alt:eF[1],dist0:Math.hypot(eyeB[0],eyeB[1],eyeB[2])}; },

  planetInit(){ if(this.pn) return;
    const cube8=size=>{ const lv=Math.round(Math.log2(size))+1, tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP,tex); gl.texStorage2D(gl.TEXTURE_CUBE_MAP,lv,gl.RGBA8,size,size);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR); for(const k of ['TEXTURE_WRAP_S','TEXTURE_WRAP_T','TEXTURE_WRAP_R']) gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl[k],gl.CLAMP_TO_EDGE);
      const faces=[0,1,2,3,4,5].map(i=>{ const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,tex,0); return {fb,w:size,h:size}; });
      gl.bindFramebuffer(gl.FRAMEBUFFER,null); return {tex,faces,size,mip(){ gl.bindTexture(gl.TEXTURE_CUBE_MAP,tex); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); }}; };
    /* the planet's surface, baked once into a cube map: land colour by climate (colder toward the poles and with height, wet and dry regions) and, in alpha, how far each
       point stands above or below sea level. A second, smaller cube holds the raw cloud pattern; the coverage setting is applied when it is read. */
    const gen=program(GE_HEAD+`in vec2 vUv; out vec4 o; uniform vec3 uF,uR,uU,uIsl; uniform float uSeed,uNearR,uLandW,uMode;
      void main(){ vec3 d=normalize(uF+uR*(vUv.x*2.-1.)+uU*(vUv.y*2.-1.));
        if(uMode>.5){ vec3 q=d*5.5+uSeed*1.7; o=vec4(fbm(q,5)/.97+.25*fbm(q*4.+3.,2)/.75-.12,0.,0.,1.); return; }
        float cont=fbm(d*1.7+uSeed,5)/.97-.56+(fbm(d*6.+uSeed*2.,4)/.94-.5)*.09, near=exp(-pow(acos(clamp(dot(d,uIsl),-1.,1.))/uNearR,2.));
        cont=uLandW>.5?mix(cont,max(cont,.06),near):cont-.5*near;   /* the island's own square lies in open sea (or, for a land world, on a plain) */
        float lat=abs(d.y), elev=max(cont,0.)*4000., W=fbm(d*3.3+uSeed+11.,3)/.875, T=31.-52.*pow(lat,1.35)-elev*.0065+(fbm(d*9.+5.,2)/.75-.5)*5.;
        vec3 warm=mix(mix(vec3(.5,.38,.22),vec3(.3,.27,.12),smoothstep(.3,.42,W)),vec3(.035,.1,.03),smoothstep(.5,.62,W)), temp=mix(vec3(.16,.21,.07),vec3(.05,.11,.04),smoothstep(.4,.52,W));
        vec3 alb=mix(vec3(.75,.78,.82),vec3(.2,.19,.15),smoothstep(-8.,-3.,T)); alb=mix(alb,vec3(.045,.08,.045),smoothstep(0.,4.,T)); alb=mix(alb,temp,smoothstep(7.,11.,T)); alb=mix(alb,warm,smoothstep(17.,22.,T));
        alb=mix(alb,vec3(.24,.22,.2),smoothstep(.2,.3,cont)*smoothstep(-8.,-3.,T)); alb=mix(vec3(.55,.48,.33),alb,smoothstep(0.,.012,cont)); alb*=.82+.36*noise(d*70.);
        o=vec4(sqrt(clamp(alb,0.,1.)),clamp(cont+.5,0.,1.)); }`);
    const prog=program(GE_HEAD+`in vec2 vUv; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAVES}
      uniform vec3 uRoB,uFB,uRB,uUB,uWCol,uRefD; uniform float uPR,uH,uSpace,uClK,uClFar,uGeo,uMacOn,uShellH,uBandK,uGlowK,uPlanar,uWindK,uDrift; uniform vec2 uRes;
      uniform samplerCube uSkyCube,uCubeA,uCubeB; uniform sampler2D uMac,uT,uW,uPlants,uPl; uniform mat4 uVP;
      /* a direction in the planet's frame -> the frame of the ground at the point whose up is n (so the sky, the sun and reflections are local to each place) */
      vec3 toLocal(vec3 v,vec3 n){ float sh=length(n.xz); if(sh<1e-7) return v; vec2 d=n.xz/sh; float a=dot(v.xz,d); vec2 t=v.xz-a*d; float a2=a*n.y-v.y*sh; return vec3(t.x+a2*d.x,a*sh+v.y*n.y,t.y+a2*d.y); }
      vec2 chartQ(vec3 n){ float sh=length(n.xz); return sh<1e-9?vec2(0.):n.xz/sh*(atan(sh,n.y)*uPR); }
      /* nearest hit of a ray with a sphere, from the camera's height above it (kept as a separate number, so a camera a metre above a 100 km sphere still works in 32-bit) */
      float hitS(vec3 oc,vec3 rd,float Rr,float h){ float b=dot(oc,rd), c=h*(h+2.*Rr), dc=b*b-c; if(dc<0.) return -1.; float sq=sqrt(dc); if(c>0.) return b>0.?-1.:c/(-b+sq); return -b+sq; }
      float hash3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      float fogOD(float d,float y0,float y1){ float od=uFog*d; if(uFogH>0.){ y0=max(y0,0.); y1=max(y1,0.); float dy=y1-y0; od*=abs(dy)>1.?uFogH*(exp(-y0/uFogH)-exp(-y1/uFogH))/dy:exp(-y0/uFogH); } return od; }
      vec3 planetP(vec3 n){ return vec3(n.x,n.y*.342-n.z*.94,n.y*.94+n.z*.342); }   /* the island sits at 20 degrees north */
      float cloudD(vec3 n,float lod){ vec3 p=planetP(n); float c=cos(uDrift), s=sin(uDrift); p=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c); float th=.63-uCSp.z*.33; return smoothstep(th,th+.1,textureLod(uCubeB,p,lod).r); }
      vec3 skyRefl(vec3 R){ vec3 c=textureLod(uSkyCube,R,0.).rgb; if(uSkyMode==0){
          if(uRefD.y>.05){ float a=dot(texture(uSkyF,vec2(.5,.85)).rgb,vec3(.3,.6,.1)), b=dot(textureLod(uSkyCube,uRefD,3.).rgb,vec3(.3,.6,.1)); c*=clamp((a+.02)/(b+.02),.5,1.8); }
          float z=dot(R,uCamF); if(z>.05){ vec2 uv=vec2(dot(R,uCR)/uAspect,dot(R,uCU))/z*uZoom*.5+.5, e=smoothstep(0.,.22,uv)*smoothstep(1.,.78,uv); c=mix(c,texture(uSkyF,clamp(uv,0.,1.)).rgb,e.x*e.y*uClK); } } return c; }
      /* open water, shaded as the island's own sea is: the same wave set, colour, sky reflection, sun glint and whitecaps, all fading with distance */
      vec3 ocean(vec2 q,vec3 V,vec3 Lc,float dist,float rel,float sh,float shallow){ vec3 nn=vec3(0.,1.,0.); float fade=1./(1.+dist*.006), cr=0.;
        if(dist<5000.){ vec2 g; geWave(q,uTime,g,cr); nn=normalize(vec3(-g.x*fade,1.,-g.y*fade)); }
        vec3 R=reflect(V,nn); R.y=abs(R.y)+.02; R=normalize(R); vec3 refl=skyRefl(R)*mix(.25,1.,min(rel,1.));
        if(uPlanar>.5&&dist<3000.){ vec4 pr=textureLod(uPl,gl_FragCoord.xy/uRes+nn.xz*.04*fade,0.); refl=mix(refl,pr.rgb,smoothstep(.15,.85,pr.a)); }
        float F=(.02+.98*pow(1.-max(dot(nn,-V),.06+.2*fade),5.))*.9; vec3 wc=mix(uWCol,uWCol*vec3(.7,1.7,1.5)+vec3(.01,.05,.05),shallow);
        vec3 c=mix(wc*(uSunC*(.25+.75*sh)*max(Lc.y,0.)*.35+uAmbS*.6)*rel*uExp,refl,F)+uSunC*uExp*sh*rel*pow(max(dot(R,Lc),0.),mix(60.,350.,fade))*mix(.7,4.,fade)*step(0.,Lc.y);
        if(dist<1000.){ float wk=min(uWindK,2.), gust=noise(vec3(q*.022+uTime*.03,5.))*.7+noise(vec3(q*.07-uTime*.04,8.))*.45, cap=smoothstep(.76-.16*min(wk,1.6),.97,cr*(.55+.6*gust))*wk*1.2/(1.+dist*.0012)*(1.-smoothstep(450.,1000.,dist));
          c=mix(c,(uSunC*(.25+.75*sh)*max(Lc.y*.8+.2,0.)*.32+uAmbS*.9)*uExp*rel,clamp(cap*.75*(1.-shallow),0.,1.)); }
        return c; }
      void main(){ vec2 sp=vUv*2.-1.; vec3 rd=normalize(uFB*uZoom+uRB*sp.x*uAspect+uUB*sp.y), C=vec3(0.,-uPR,0.), oc=uRoB-C; float dE=length(oc); vec3 rdE=toLocal(rd,oc/dE);
        /* the sky, as the background pass drew it. From higher up, below the flat horizon, the cloud engine's flat world is not what is there: the sky dome's horizon is used instead */
        vec3 cube=textureLod(uSkyCube,normalize(vec3(rdE.x,max(rdE.y,.012),rdE.z)),0.).rgb, sky=cube; if(uSkyMode==0) sky=mix(cube,texture(uSkyF,vUv).rgb,uClK*(rdE.y>0.?1.:1.-uBandK));
        float b=dot(oc,rd), day0=max(smoothstep(-.12,.25,uSunL.y),.05), t=hitS(oc,rd,uPR,uH), lodK=2./(uZoom*uRes.y*uPR*.00307), tA=t; vec3 col; float outA=6e4; gl_FragDepth=1.;
        if(t<0.){ /* past the planet: sky, then space and stars, with the atmosphere glowing along the limb */
          float hmin=b<0.?sqrt(max(dE*dE-b*b,0.))-uPR:uH, HH=max(uFogH,1.), od=uFog*exp(-max(hmin,0.)/HH)*sqrt(6.2832*(uPR+max(hmin,0.))*HH)*(b<0.?1.:.5);
          float dayT=smoothstep(-.18,.25,dot(normalize(oc+rd*max(-b,0.)),uSunL));
          vec3 space=vec3(.0012,.0016,.003)+vec3(step(.9972,hash3(floor(rd*260.)))*(.25+hash3(floor(rd*260.)+7.)*1.1))+uSunC*pow(max(dot(rd,uSunL),0.),900.)*6.;
          col=mix(sky,space,uSpace); col=mix(col,col*exp(-od*.6)+uFogC*(1.-exp(-od))*mix(.03,1.2,dayT)/day0*.8,uGlowK); }
        else { vec3 X=uRoB+rd*t, n=normalize(X-C); vec2 q=chartQ(n); float hw=(.5-.5/256.)*uS; bool tile=abs(q.x)<hw&&abs(q.y)<hw;
          if(tile&&uGeo>.5){ o0=vec4(0.,0.,0.,min(t,4.9e4)); return; }   /* the island's own geometry is drawn over this */
          if(uGeo>.5){ vec4 cp=uVP*vec4(X,1.); gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,1.); }   /* the sea outside the map has a depth, so the map's sea bed cannot be seen through its open side */
          vec3 V=toLocal(rd,n), Lc=toLocal(uSunL,n); float rel=clamp(smoothstep(-.12,.25,Lc.y)/day0,0.,1.6), lod=max(0.,log2(t*lodK/max(-V.y,.08))), hgt=0.;
          /* shadow of the clouds: near the island from the cloud engine's own map, further off from the planet's cloud layer */
          vec3 Xs=X+uSunL*(uShellH/max(dot(uSunL,n),.15)); float nearK=uClK*(1.-smoothstep(4000.,12000.,length(q))), sh=mix(1.-.6*uCSp.y*cloudD(normalize(Xs-C),lod+1.),geCloudSh(vec3(q.x,0.,q.y)),nearK);
          if(tile){ /* the island from far away: the baked ground texture, the height map for its relief, the water map for its lakes and sea, the plant maps for its forests */
            vec2 uv=q/uS+.5; vec4 tt=texture(uT,uv); float wd=texture(uW,uv).r, e=1./256., cl=uS*e; hgt=max(tt.r+wd,0.);
            if(wd>.05||(uSeaOn>.5&&tt.r<0.)) col=ocean(q,V,Lc,t,rel,sh,1.-smoothstep(1.,9.,max(wd,-tt.r)));
            else { vec3 nn=normalize(vec3(texture(uT,uv-vec2(e,0.)).r-texture(uT,uv+vec2(e,0.)).r,2.*cl,texture(uT,uv-vec2(0.,e)).r-texture(uT,uv+vec2(0.,e)).r));
              vec4 mc=texture(uMac,uv), pl=texture(uPlants,uv); vec3 alb=uMacOn>.5?mc.rgb*mc.rgb:vec3(.2,.24,.13); alb=mix(alb,vec3(.025,.06,.022),clamp((pl.r+pl.g)*.9+pl.b*.35,0.,.8));
              col=alb*(uSunC*rel*max(dot(nn,Lc),0.)*sh+mix(uAmbG,uAmbS,nn.y*.5+.5)*rel)*uExp; } }
          else { vec3 Pp=planetP(n); vec4 la=textureLod(uCubeA,Pp,lod); float cont=la.a-.5;
            if(cont<0.){ col=ocean(q,V,Lc,t,rel,sh,smoothstep(-.035,0.,cont)); float ice=smoothstep(.8,.86,abs(Pp.y)+noise(Pp*40.)*.04); col=mix(col,vec3(.7,.75,.8)*(uSunC*rel*max(Lc.y,0.)*sh+uAmbS*rel)*uExp*.5,ice); }
            else { vec3 Ls=planetP(uSunL), tg=normalize(Ls-Pp*dot(Ls,Pp)+1e-5); float c2=textureLod(uCubeA,normalize(Pp+tg*.006),lod).a-.5, bump=clamp(1.-(c2-cont)*26.,.45,1.6);   /* relief: the land's height is read again a step toward the sun */
              vec3 alb=la.rgb*la.rgb; if(t<6000.) alb*=.8+.4*noise(vec3(q*.012,3.));
              col=alb*(uSunC*rel*max(Lc.y,0.)*bump*sh+mix(uAmbG,uAmbS,.85)*rel)*uExp; } }
          col=mix(col,uFogC*rel,1.-exp(-fogOD(t,uH,hgt))); outA=min(t,4.9e4); }
        /* the planet's cloud layer, seen from above it: further off than the cloud engine's own clouds reach, and everywhere once the camera is too high for those */
        if(uH>uShellH){ float ts=hitS(oc,rd,uPR+uShellH,uH-uShellH); if(ts>0.&&(tA<0.||ts<tA)){ vec3 nS=normalize(uRoB+rd*ts-C), Ls=toLocal(uSunL,nS);
            float a=cloudD(nS,max(0.,log2(ts*lodK*.5)))*.93*mix(1.,smoothstep(uClFar*.6,uClFar,ts),uClK)*smoothstep(uShellH,uShellH*2.5,uH), relS=clamp(smoothstep(-.12,.25,Ls.y)/day0,0.,1.6);
            vec3 cc=(uSunC*(max(Ls.y,0.)*.8+.2)*.42+uAmbS)*relS*uExp; cc=mix(cc,uFogC*relS,1.-exp(-fogOD(ts,uH,uShellH))); col=mix(col,cc,a); } }
        o0=vec4(col,outA); }`);
    this.pn={gen,prog,land:cube8(512),cloud:cube8(512),sig:''}; },
  planetBake(P,R){ const N=this.pn, sig=[P.planetSeed,R,this.S,this.baseWater].join('|'); if(sig===N.sig) return; N.sig=sig; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    for(const [cube,mode] of [[N.land,0],[N.cloud,1]]){ for(let i=0;i<6;i++){ const b=FXR.refl.faceBasis(i); pass(N.gen,{uF:b.f,uR:b.r,uU:b.u,uIsl:[0,.342,.94],uSeed:P.planetSeed*3.17,uNearR:7*this.S/R,uLandW:this.baseWater?0:1,uMode:mode},cube.faces[i]); } cube.mip(); }
    N.bakes=(N.bakes||0)+1; },
  /* the background of the frame: sky, space, the sea and the planet. X = this frame's planet camera and fades. */
  planetDraw(P,U,X,g){ this.planetInit(); this.planetBake(P,X.R); const N=this.pn, RF=FXR.refl;
    use(N.prog,{...U,uRoB:X.eyeB,uFB:X.camB.f,uRB:X.camB.r,uUB:X.camB.u,uPR:X.R,uH:X.alt,uSpace:X.space,uClK:X.volK,uClFar:X.clFar,uGeo:X.geo?1:0,uMacOn:this.mac&&this.mac.ok?1:0,uShellH:X.shellH,uBandK:X.bandK,uGlowK:X.glowK,
      uPlanar:0,uPl:{tex:this.pl.tex},uRes:[g.w,g.h],uRefD:X.refD,uWCol:hex2lin(P.waterCol),uWindK:X.wk,uDrift:this.time*.0012});
    RF.bindCube(N.prog,'uSkyCube',this.sky.tex,12); RF.bindCube(N.prog,'uCubeA',N.land.tex,10); RF.bindCube(N.prog,'uCubeB',N.cloud.tex,11); gl.activeTexture(gl.TEXTURE0);
    target(g); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3); gl.depthFunc(gl.LEQUAL); gl.disable(gl.DEPTH_TEST); }
});
CREDITS[0][1].push(['Game Engine planet','The flat world as a chart of a sphere (vertices bent in the vertex shader, shading kept in map coordinates), an analytic sea and planet drawn by ray and sphere per pixel, surface and clouds baked to cube maps. Written for FX Lab.','','Game Engine']);
