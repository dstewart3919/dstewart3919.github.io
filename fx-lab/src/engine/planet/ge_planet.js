/* GAME ENGINE — planet: the world on a sphere, the sea to the horizon, and the view from space.
   ---------------------------------------------------------------------
   MODEL   The engine's world (terrain, water, plants, physics) stays a flat map. The map is a chart of a planet: a point at ground distance s from the island's centre sits on a
       sphere of radius R at arc distance s from the point where the map touches it (azimuthal-equidistant). Vertex shaders bend positions onto the sphere (GE_BEND);
       everything else (shadows, shading, map lookups, physics) keeps working in map coordinates.
   SEA     Beyond the island's square there is no mesh. One full-screen pass finds, per pixel, where the view ray meets the sea sphere and shades it there with the same waves,
       colours and haze as the island's own water. Nothing is stretched, at any distance: this replaces the old skirt of long triangles.
   PLANET  The same pass draws the rest of the planet: continents and their climates from a cube map baked once, two cloud layers that drift with the winds of their latitude
       and change shape (from a second cube map), sunlight reddened by the air it came through. A scattering pass adds the atmosphere (blue limb, red terminator, haze),
       stars, a galaxy and the sun's disc once the camera is high enough to need them. The island itself is painted from the baked ground texture when the camera is too far for its geometry to matter; closer in,
       the real geometry is drawn over it. So the whole planet is one lookup per pixel far away and full detail near the island.
   LIMIT   Only the island's square has real geometry, plants and simulated water. Other land is colour and shading on the sphere.
   ===================================================================== */
class PlanetSystem extends PESystem {
  static key = 'planet';
  static needs = ['terrain', 'water', 'player', 'camera', 'frame'];
  static uses = ['ocean']; /* asked for when they are there */
  constructor() {
    super('planet', { label: 'Planet and space', file: 'planet/ge_planet.js', groups: ['Planet'] });
    this.res = null;
    this.pcam = null;
    this.bendR = null;
    this.seaT = { sig: '', T: [1, 1, 1] };
  }
  isOn(P) {
    return P.planet !== false && P.onPlanet !== false;
  }
  /* the engine's old names go on working: they read and call through to this system */
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, { "pcam": "pcam", "bendR": "bendR", "pn": "res" }, { "planetCam": "cam", "planetInit": "build", "atmoParams": "atmoParams", "planetBake": "bake", "planetDraw": "draw", "atmoDraw": "atmoDraw" });
  }
  /* The frame's camera placed on the planet. Player and fly cameras are bent like everything else; the orbit camera circles its target in straight lines, and as it pulls
     back past about half a radius it turns to look at the planet's centre, so the whole globe comes into view. Returns null when the world is flat. */
  cam(P, eye, ta, a, el) {
    if (!P.planet) {
      if (this.bendR) {
        this.bendR = 0;
        this.R.terrain.bkDirty = true;
        this.R.player.obSig = '';
      }
      this.pcam = null;
      return null;
    }
    const R = P.planetR * 1000;
    if (R !== this.bendR) {
      this.bendR = R;
      this.R.terrain.bkDirty = true;
      this.R.player.obSig = '';
    }
    const Y = this.R.player.ply, free = (Y && (Y.on || Y.fly)) || this.R.camera.rigFree;
    let eyeB, taB, upB; /* rigFree: a car camera rig places the eye (ge_cams.js) */
    if (free) {
      eyeB = GPL.bend(eye, R);
      taB = GPL.bend(ta, R);
      upB = GPL.rot(eye, this.R.player.camUp || [0, 1, 0], R);
    }
    else {
      const tf = [P.tx, Math.max(this.R.terrain.heightAt(P.tx, P.tz), this.R.water.seaBase ? 0 : -1e4) + 2 + (P.ty || 0), P.tz], T = GPL.bend(tf, R), d = P.camDist, ob = GPL.rot(tf, [Math.sin(a) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(a) * Math.cos(el) * d], R);
      eyeB = [T[0] + ob[0], T[1] + ob[1], T[2] + ob[2]];
      const eF = GPL.unbend(eyeB, R), g = Math.max(this.R.terrain.heightAt(eF[0], eF[2]), this.R.water.seaBase ? 0 : -1e4) + 2.5;
      if (eF[1] < g) {
        eF[1] = g;
        eyeB = GPL.bend(eF, R);
      }
      const k = geSS(.4 * R, 2.5 * R, d);
      taB = [T[0] * (1 - k), T[1] + (-R - T[1]) * k, T[2] * (1 - k)];
      upB = GPL.rot(tf, [0, 1, 0], R);
      const f0 = V3.nrm(V3.sub(taB, eyeB));
      if (Math.abs(V3.dot(f0, upB)) > .995)
        upB = GPL.rot(tf, [-Math.sin(a), 0, -Math.cos(a)], R);
    }
    const f = V3.nrm(V3.sub(taB, eyeB)), r = V3.nrm(V3.crs(f, upB)), u = V3.crs(r, f), eF = GPL.unbend(eyeB, R);
    return this.pcam = { R, eyeB, taB, upB, camB: { ro: eyeB, f, r, u }, eye: eF, cam: { ro: eF, f: GPL.rotInv(eF, f, R), r: GPL.rotInv(eF, r, R), u: GPL.rotInv(eF, u, R) }, alt: Math.max(eF[1], 1), dist0: Math.hypot(eyeB[0], eyeB[1], eyeB[2]) };
  }
  build() {
    if (this.res)
      return;
    const cube8 = size => {
      const lv = Math.round(Math.log2(size)) + 1, tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
      gl.texStorage2D(gl.TEXTURE_CUBE_MAP, lv, gl.RGBA8, size, size);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const k of ['TEXTURE_WRAP_S', 'TEXTURE_WRAP_T', 'TEXTURE_WRAP_R'])
        gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl[k], gl.CLAMP_TO_EDGE);
      const faces = [0, 1, 2, 3, 4, 5].map(i => {
        const fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, tex, 0);
        return { fb, w: size, h: size };
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { tex, faces, size, mip() {
          gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
          gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
        } };
    };
    /* The planet's surface, baked once into a cube map: land colour by climate (colder toward the poles and with height, wet and dry regions) and, in alpha, how far each point
       stands above or below sea level. A second cube holds three cloud fields: two cumulus fields the clouds morph between (r, b) and stretched cirrus (g). Coverage is applied when read. */
    const gen = geProgram(GE_HEAD + `in vec2 vUv; out vec4 o; uniform vec3 uF,uR,uU,uIsl; uniform float uSeed,uNearR,uLandW,uMode;
      void main(){ vec3 d=normalize(uF+uR*(vUv.x*2.-1.)+uU*(vUv.y*2.-1.));
        if(uMode>.5){ vec3 q=d*5.5+uSeed*1.7, w=vec3(fbm(q*.6+1.3,3),fbm(q*.6+7.1,3),fbm(q*.6+4.4,3))/.875-.5; float lat=abs(d.y);
          float lb=.12*exp(-pow(lat/.16,2.))-.13*exp(-pow((lat-.42)/.13,2.))+.08*exp(-pow((lat-.78)/.17,2.));   /* wet tropics, dry subtropics, stormy higher latitudes */
          float cu=fbm(q+w*1.4,5)/.97+.22*fbm(q*4.+3.,2)/.75-.11+lb, cb=fbm(q*1.07+13.7+w*1.4,5)/.97+.22*fbm(q*4.3+9.,2)/.75-.11+lb, ci=fbm(vec3(d.x*4.,d.y*16.,d.z*4.)+uSeed+w*2.,4)/.94;
          o=vec4(cu,ci,cb,1.); return; }
        float cont=fbm(d*1.7+uSeed,5)/.97-.56+(fbm(d*6.+uSeed*2.,4)/.94-.5)*.09, near=exp(-pow(acos(clamp(dot(d,uIsl),-1.,1.))/uNearR,2.));
        cont=uLandW>.5?mix(cont,max(cont,.06),near):cont-.5*near;   /* the island's own square lies in open sea (or, for a land world, on a plain) */
        float lat=abs(d.y), elev=max(cont,0.)*4000., W=fbm(d*3.3+uSeed+11.,3)/.875, T=31.-52.*pow(lat,1.35)-elev*.0065+(fbm(d*9.+5.,2)/.75-.5)*5.;
        vec3 warm=mix(mix(vec3(.5,.38,.22),vec3(.3,.27,.12),smoothstep(.3,.42,W)),vec3(.035,.1,.03),smoothstep(.5,.62,W)), temp=mix(vec3(.16,.21,.07),vec3(.05,.11,.04),smoothstep(.4,.52,W));
        vec3 alb=mix(vec3(.75,.78,.82),vec3(.2,.19,.15),smoothstep(-8.,-3.,T)); alb=mix(alb,vec3(.045,.08,.045),smoothstep(0.,4.,T)); alb=mix(alb,temp,smoothstep(7.,11.,T)); alb=mix(alb,warm,smoothstep(17.,22.,T));
        alb=mix(alb,vec3(.24,.22,.2),smoothstep(.2,.3,cont)*smoothstep(-8.,-3.,T)); alb=mix(vec3(.55,.48,.33),alb,smoothstep(0.,.012,cont)); alb*=.82+.36*noise(d*70.);
        o=vec4(sqrt(clamp(alb,0.,1.)),clamp(cont+.5,0.,1.)); }`);
    /* Transmittance through the planet's air, baked into a small table: how much sunlight of each colour survives from a point at height h, looking at an angle mu above the
       horizon, out to space (0 where the ground is in the way). Read by the surface (reddened light at dawn and dusk), the clouds, and the scattering pass. */
    const lut = geProgram(GE_HEAD + `in vec2 vUv; out vec4 o; uniform vec4 uAtm; uniform vec3 uBR; uniform float uBM,uPR;
      void main(){ float Ht=uAtm.z, h=vUv.y*vUv.y*Ht, m=vUv.x*2.-1., mu=sign(m)*m*m, R=uPR, r=R+h, b=r*mu, cG=h*(h+2.*R);
        if(mu<0.&&b*b-cG>=0.){ o=vec4(0.,0.,0.,1.); return; }
        float cT=(h-Ht)*(2.*R+h+Ht), tT=-b+sqrt(max(b*b-cT,0.)), ds=tT/40., oR=0., oM=0.;
        for(int i=0;i<40;i++){ float t=(float(i)+.5)*ds, hh=sqrt(max(r*r+t*t+2.*r*t*mu,0.))-R; oR+=exp(-max(hh,0.)/uAtm.x); oM+=exp(-max(hh,0.)/uAtm.y); }
        o=vec4(exp(-(uBR*oR+uBM*1.11*oM)*ds),1.); }`);
    /* v217 (cloudCovers): where this frame's cloud lets nothing through, and this pixel lies behind where the final pass has the cloud fully in front (the same sums as there), what is under it is not
       worked out. uSol = on, the layer's bottom and top, planet radius; y = the eye's height, b = its distance from the planet's centre times the ray's climb, t = the pixel's distance */
    const SOLID = `uniform sampler2D uCl; uniform vec4 uSol;
      bool geSolid(vec2 uv,float y,float b,float t){
        if(uSol.x<.5||textureLod(uCl,uv,0.).a>.0016) return false;
        float a=uSol.w+y, t0=0.;
        if(y<uSol.y) t0=-b+sqrt(max(b*b-(y-uSol.y)*(a+uSol.w+uSol.y),0.));
        else if(y>uSol.z){ float q=b*b-(y-uSol.z)*(a+uSol.w+uSol.z); if(q<=0.||b>=0.) return false; t0=-b-sqrt(q); }
        if(t<t0*1.1+30.) return false;
        vec2 e=.75/vec2(textureSize(uCl,0));   /* and round it: the enlarging of the clouds reads its neighbours */
        return max(max(textureLod(uCl,uv+e,0.).a,textureLod(uCl,uv-e,0.).a),max(textureLod(uCl,uv+vec2(e.x,-e.y),0.).a,textureLod(uCl,uv+vec2(-e.x,e.y),0.).a))<.0016; }`;
    const ATM = `uniform sampler2D uTrans; uniform vec4 uAtm; uniform vec3 uSunSpace;
      vec3 transL(float h,float mu){ return texture(uTrans,vec2(.5+.5*sign(mu)*sqrt(abs(mu)),sqrt(clamp(h/uAtm.z,0.,1.)))).rgb; }
      float hash3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }`;
    const prog = geProgram(GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAVES} ${GE_SEASUN} ${ATM} ${SOLID}
      uniform vec3 uRoB0,uFB,uRB,uUB,uWCol,uRefD; uniform float uUnder,uPR,uH,uClK,uClFar,uGeo,uMacOn,uShellH,uBandK,uAtmK,uPlanar,uWindK,uDrift,uCT,uCSpan,uOcR,uClR,uSeaE,uNearR; uniform vec2 uRes;
      uniform samplerCube uSkyCube,uCubeA,uCubeB; uniform sampler2D uMac,uT,uW,uPlants,uPl; uniform mat4 uVP;
      /* a direction in the planet's frame -> the frame of the ground at the point whose up is n (so the sky, the sun and reflections are local to each place) */
      vec3 toLocal(vec3 v,vec3 n){ float sh=length(n.xz); if(sh<1e-7) return v; vec2 d=n.xz/sh; float a=dot(v.xz,d); vec2 t=v.xz-a*d; float a2=a*n.y-v.y*sh; return vec3(t.x+a2*d.x,a*sh+v.y*n.y,t.y+a2*d.y); }
      ${GE_RIM}
      vec2 chartQ(vec3 n){ float sh=length(n.xz); return sh<1e-9?vec2(0.):n.xz/sh*(atan(sh,n.y)*uPR); }
      /* nearest hit of a ray with a sphere, from the camera's height above it (kept as a separate number, so a camera a metre above a 100 km sphere still works in 32-bit) */
      float hitS(vec3 oc,vec3 rd,float Rr,float h){ float b=dot(oc,rd), c=h*(h+2.*Rr), dc=b*b-c; if(dc<0.) return -1.; float sq=sqrt(dc); if(c>0.) return b>0.?-1.:c/(-b+sq); return -b+sq; }
      float fogOD(float d,float y0,float y1){ float od=uFog*d; if(uFogH>0.){ y0=max(y0,0.); y1=max(y1,0.); float dy=y1-y0; od*=abs(dy)>1.?uFogH*(exp(-y0/uFogH)-exp(-y1/uFogH))/dy:exp(-y0/uFogH); } return od; }
      vec3 planetP(vec3 n){ return vec3(n.x,n.y*.342-n.z*.94,n.y*.94+n.z*.342); }   /* the island sits at 20 degrees north */
      vec3 rotA(vec3 p,float a){ float c=cos(a), s=sin(a); return vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c); }
      /* Clouds that drift and change shape: two cloud fields take turns. Each slides along the wind of its latitude (trade winds, westerlies, polar easterlies) for half a cycle
         and then hands over to the other, so the clouds keep moving and morphing without ever being smeared out. x = cumulus cover, y = cirrus. */
      vec2 cloudS(vec3 n,float lod){ vec3 p=planetP(n); float al=abs(p.y), u=-.6+1.6*smoothstep(.3,.62,al)-1.25*smoothstep(.85,.97,al), f0=fract(uCT), f1=fract(uCT+.5), bl=abs(.5-f0)*2.;
        vec4 a=textureLod(uCubeB,rotA(p,uDrift+u*(f0-.5)*uCSpan),lod), b=textureLod(uCubeB,rotA(p,uDrift+u*(f1-.5)*uCSpan+.9),lod);
        float cu=.5+(mix(a.r,b.b,bl)-.5)*inversesqrt(bl*bl+(1.-bl)*(1.-bl)), ci=.5+(mix(a.g,b.g,bl)-.5)*inversesqrt(bl*bl+(1.-bl)*(1.-bl));   /* the blend keeps the fields' contrast, so cover does not breathe */
        if(lod<2.5) cu+=(noise(p*95.+uCT*.7)-.5)*.1*(1.-lod/2.5);   /* finer edges when seen close */
        float th=.63-uCSp.z*.33; return vec2(smoothstep(th,th+.1,cu),smoothstep(.56,.8,ci)*.8); }
      vec3 sunAt(float h,float mu,float rel){ return mix(uSunC*rel,uSunSpace*transL(h,mu),uAtmK); }
      vec3 ambAt(float mu,float rel,float up){ return mix(mix(uAmbG,uAmbS,up)*rel,vec3(.16,.22,.34)*(.12+.88*smoothstep(-.25,.2,mu))*.75*(uSunSpace.g/2.78)+vec3(.003,.004,.008),uAtmK); }
      vec3 skyRefl(vec3 R){ vec3 c=textureLod(uSkyCube,R,0.).rgb; if(uSkyMode==0){
          if(uRefD.y>.05){ float a=dot(texture(uSkyF,vec2(.5,.85)).rgb,vec3(.3,.6,.1)), b=dot(textureLod(uSkyCube,uRefD,3.).rgb,vec3(.3,.6,.1)); c*=clamp((a+.02)/(b+.02),.5,1.8); }
          float z=dot(R,uCamF); if(z>.05){ vec2 uv=vec2(dot(R,uCR)/uAspect,dot(R,uCU))/z*uZoom*.5+.5, e=smoothstep(0.,.22,uv)*smoothstep(1.,.78,uv); c=mix(c,texture(uSkyF,clamp(uv,0.,1.)).rgb,e.x*e.y*uClK); } } return c; }
      /* open water, shaded as the island's own sea is: the same wave set, colour, sky reflection, sun glint and whitecaps, all fading with distance */
      vec3 ocean(vec2 q,vec3 V,vec3 Lc,float dist,vec3 sun,vec3 amb,float rel,float sh,float shallow,float deep){ vec3 nn=vec3(0.,1.,0.); float fade=1./(1.+dist*.006), cr=0.;
        if(dist<5000.){ vec2 g; geWave(q,uTime,g,cr); nn=normalize(vec3(-g.x*fade,1.,-g.y*fade)); }
        vec3 R=reflect(V,nn); R.y=abs(R.y)+.02; R=normalize(R); vec3 refl=mix(skyRefl(R)*mix(.25,1.,min(rel,1.)),amb*1.6+vec3(.01,.02,.04),uAtmK);
        if(uPlanar>.5&&dist<3000.){ vec4 pr=textureLod(uPl,gl_FragCoord.xy/uRes+nn.xz*.04*fade,0.); refl=mix(refl,pr.rgb,smoothstep(.15,.85,pr.a)); }
        float F=(.02+.98*pow(1.-max(dot(nn,-V),.06+.2*fade),5.))*.9; vec3 wc=mix(mix(uWCol,uWCol*.55,deep),uWCol*vec3(.7,1.7,1.5)+vec3(.01,.05,.05),shallow);
#ifdef GE_FFTSEA
        vec3 c=mix(wc*(sun*(.25+.75*sh)*max(Lc.y,0.)*.35+amb*.6)*uExp,refl,F)+geSeaSun(nn,V,q,Lc,sun)*uExp*sh*step(0.,Lc.y);   /* the FFT ocean's glitter, rougher with distance */
#else
        vec3 c=mix(wc*(sun*(.25+.75*sh)*max(Lc.y,0.)*.35+amb*.6)*uExp,refl,F)+sun*uExp*sh*pow(max(dot(R,Lc),0.),mix(40.,350.,fade))*mix(1.1,4.,fade)*step(0.,Lc.y);   /* far away the sea is rough: a broad sun glitter */
#endif
        if(dist<1000.){ float wk=min(uWindK,2.), gust=noise(vec3(q*.022+uTime*.03,5.))*.7+noise(vec3(q*.07-uTime*.04,8.))*.45, cap=smoothstep(.76-.16*min(wk,1.6),.97,cr*(.55+.6*gust))*wk*1.2/(1.+dist*.0012)*(1.-smoothstep(450.,1000.,dist));
          c=mix(c,(sun*(.25+.75*sh)*max(Lc.y*.8+.2,0.)*.32+amb*1.5)*uExp,clamp(cap*.75*(1.-shallow),0.,1.)); }
        return c; }
      /* a cloud layer seen from above: lit by sunlight that has come through the air (red at dawn and dusk), shaded where its own sun side is thicker, silver at thin edges against the sun */
      vec3 cloudLit(vec3 nS,float hS,float d,float lod,vec3 rd,float day0){ vec3 Ls=toLocal(uSunL,nS); float relS=clamp(smoothstep(-.12,.25,Ls.y)/day0,0.,1.6);
        vec3 tg=normalize(uSunL-nS*dot(uSunL,nS)+1e-5); float dS=cloudS(normalize(nS+tg*.006),lod+1.).x, self=mix(1.,.55,clamp(dS-d*.6,0.,1.)), fw=pow(max(dot(rd,uSunL),0.),6.)*(1.-d)*.8;
        return (sunAt(hS,Ls.y,relS)*(max(Ls.y,0.)*.8+.2)*.45*self*(1.+fw)+ambAt(Ls.y,relS,1.)*1.25)*uExp; }
      vec3 uRoB;   /* the camera for the sky, the air and the planet: lifted to 1 m above the sea when it dives (from below, the air would start inside the planet); the underwater composite covers the rest */
      void main(){ uRoB=uRoB0; { vec3 c0=vec3(0.,-uPR,0.), oc0=uRoB-c0; float l0=length(oc0); if(l0<uPR+.03) uRoB=c0+oc0*((uPR+.03)/l0); } vec2 sp=vUv*2.-1.; vec3 rd=normalize(uFB*uZoom+uRB*sp.x*uAspect+uUB*sp.y), C=vec3(0.,-uPR,0.), oc=uRoB-C; float dE=length(oc); vec3 rdE=toLocal(rd,oc/dE);
        gl_FragDepth=1.; float t=hitS(oc,rd,uPR,uH);
        if(t>=0.&&uGeo>.25&&uUW.x>1.5&&uEye.y-uUW.y+.9*rdE.y/max(dot(rd,uFB),.05)<0.){ o0=vec4(0.,0.,0.,6e4); return; }   /* v213: where the waterline crosses the lens, this part of the lens is in the water already, so there is no surface to see from above (as the water mesh has it) */
        if(t>=0.&&uGeo>.75&&uUnder<=.5){ vec2 q=chartQ(normalize(uRoB+rd*t-C)); if(max(abs(q.x),abs(q.y))<(.5-.5/256.)*uS-8.){ o0=vec4(0.,0.,0.,uOcR>0.||uSeaE>.5?4.9e4:min(t,4.9e4)); return; } }   /* v212: under the island this is all there is to it (as further down): known before the sky is read */
        if(uGeo<=.25||uUnder<=.5) if(geSolid(vUv,uH,(uPR+uH)*rdE.y,t<0.?1e12:t)){ o0=vec4(0.,0.,0.,t<0.?6e4:min(t,4.9e4)); return; }
        /* the sky, as the background pass drew it. From higher up, below the flat horizon, the cloud engine's flat world is not what is there: the sky dome's horizon is used instead */
        vec3 cube=textureLod(uSkyCube,normalize(vec3(rdE.x,max(rdE.y,.012),rdE.z)),0.).rgb, sky=cube; if(uSkyMode==0) if(rdE.y>0.||uClR>.5) sky=mix(cube,texture(uSkyF,vUv).rgb,uClK);
          else { vec3 hf=normalize(vec3(uCamF.x,.03,uCamF.z)); float hy=clamp(dot(hf,uCU)/max(dot(hf,uCamF),.05)*uZoom*.5+.5,.02,.98); vec3 hz=vec3(0.);
            for(int k=0;k<5;k++) hz+=texture(uSkyF,vec2(.1+.2*float(k),hy)).rgb; hz*=.2; vec3 ch=textureLod(uSkyCube,hf,0.).rgb; sky=mix(cube,cube*hz/max(ch,vec3(.02)),uClK); }   /* the sky's own gradient, matched in brightness to the cloud sky's horizon */
          if(uSkyMode==0&&uClR<.5&&rdE.y>0.&&rdE.y<.04){ vec3 hf2=normalize(vec3(uCamF.x,.03,uCamF.z)), ch2=textureLod(uSkyCube,hf2,0.).rgb; float hy2=clamp(dot(hf2,uCU)/max(dot(hf2,uCamF),.05)*uZoom*.5+.5,.02,.98); vec3 hz2=vec3(0.); for(int k=0;k<5;k++) hz2+=texture(uSkyF,vec2(.1+.2*float(k),hy2)).rgb; hz2*=.2;
            sky=mix(mix(cube,cube*hz2/max(ch2,vec3(.02)),uClK),sky,smoothstep(0.,.04,rdE.y)); }   /* and a soft hand-over just above the flat horizon */   /* between the flat horizon the cloud sky knows and the planet's lower one: the cloud sky's own horizon colour, averaged across the view (no dark band, no streaks) */
        float day0=max(smoothstep(-.12,.25,uSunL.y),.05), lodK=2./(uZoom*uRes.y*uPR*.00307); vec3 col; float outA=6e4; bool ocSkip=false; gl_FragDepth=1.;
        if(t<0.) col=mix(sky,vec3(.0004,.0005,.0011),uAtmK);   /* past the planet: the sky; from high up, the dark of space (the scattering pass adds the air, the stars and the sun) */
        else { vec3 X=uRoB+rd*t, n=normalize(X-C); vec2 q=chartQ(n); float hw=(.5-.5/256.)*uS; bool tile=abs(q.x)<hw&&abs(q.y)<hw, band=false;
          if(uUnder>.5&&(!tile||uGeo>.75)){ o0=vec4(0.,0.,0.,6e4); return; }   /* the camera is under the sea: this surface is where a ray from 1 m ABOVE the sea would meet it, which is not what the diver sees.
             Nothing is drawn here: the sea bed and the sea's underside carried on past the map (the skirt, see GE_GRID) cover it, and the underwater composite fogs the rest */
          if(tile&&uGeo>.75){ if(max(abs(q.x),abs(q.y))<hw-8.){ o0=vec4(0.,0.,0.,uOcR>0.||uSeaE>.5?4.9e4:min(t,4.9e4)); return; }   /* under the ocean surface's mesh a bed the terrain does not draw (too deep to matter) is deep water, not a floor at the surface */ tile=false; band=true; }   /* the island's own geometry is drawn over this. Its last 8 m are
             shaded as open sea at the far depth, so wherever the island's water mesh leaves a gap at the edge (its waves rise and fall, this surface does not) the sea shows, not a dotted black line */
          if(uGeo>.25&&!tile&&(!band||(uSeaE>.5&&hw-max(abs(q.x),abs(q.y))<.3+3.*t/(uZoom*uRes.y)/max(dot(-rd,n),.03)))){   /* v204: and the last pixels of the map, so no bed glints through the seam */ vec4 cp=uVP*vec4(X,1.); gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,1.); }   /* the sea outside the map has a depth, so the map's sea bed cannot be seen through its open side */
          vec3 V=toLocal(rd,n), Lc=toLocal(uSunL,n); float rel=clamp(smoothstep(-.12,.25,Lc.y)/day0,0.,1.6), lod=max(0.,log2(t*lodK/max(-V.y,.08))), hgt=0.;
          /* shadow of the clouds: near the island from the cloud engine's own map, further off from the planet's cloud layers */
          vec3 Xs=X+uSunL*(uShellH/max(dot(uSunL,n),.15)); vec2 cs=cloudS(normalize(Xs-C),lod+1.); float nearK=uClK*(1.-smoothstep(4000.,12000.,length(q)))*(uClR>.5?1.-smoothstep(.7,.98,max(abs(q.x),abs(q.y))*2.*uCsU.x):1.), sh=mix(mix(1.-.6*uCSp.y*min(cs.x+cs.y*.3,1.),1.-.36*uCSp.y*uCSp.z,uClR*uClK),geCloudSh(vec3(q.x,0.,q.y)),nearK);
          vec3 sun=sunAt(0.,Lc.y,rel);
          if(tile){ /* the island from far away: the baked ground texture, the height map for its relief, the water map for its lakes and sea, the plant maps for its forests */
            vec2 uv=q/uS+.5; vec4 tt=texture(uT,uv); float wd=texture(uW,uv).r, e=1./256., cl=uS*e; hgt=max(tt.r+wd,0.);
            if(wd>.05||(uSeaOn>.5&&tt.r<0.)) { float eK=uSeaE>.5?geRim(uv-.5,-tt.r):0.; col=ocean(q,V,Lc,t,sun,ambAt(Lc.y,rel,1.),rel,uSeaE>.5?mix(1.,sh,.55):sh,(1.-smoothstep(1.,9.,max(wd,-tt.r)))*(1.-eK),0.); }
            else { vec3 nn=normalize(vec3(texture(uT,uv-vec2(e,0.)).r-texture(uT,uv+vec2(e,0.)).r,2.*cl,texture(uT,uv-vec2(0.,e)).r-texture(uT,uv+vec2(0.,e)).r));
              vec4 mc=texture(uMac,uv), pl=texture(uPlants,uv); vec3 alb=uMacOn>.5?mc.rgb*mc.rgb:vec3(.2,.24,.13); alb=mix(alb,vec3(.025,.06,.022),clamp((pl.r+pl.g)*.9+pl.b*.35,0.,.8));
              col=alb*(sun*max(dot(nn,Lc),0.)*sh+ambAt(Lc.y,rel,nn.y*.5+.5))*uExp; } }
          else { vec3 Pp=planetP(n); vec4 la=textureLod(uCubeA,Pp,lod); float cont=la.a-.5;
            if(cont<0.){ float away=smoothstep(uS*.55,uS*4.,max(abs(q.x),abs(q.y))), shW=sh;   /* around the island the open sea starts as the same water the map's edge ends with, so no square shows */
              /* v204 (uSeaE): round, not square; the dip the planet's map has round the island (so no other land comes near) is no longer painted as a dark ring; and cloud shadows are as soft as on the island's own water, growing to full strength further out */
              if(uSeaE>.5){ float ql=length(q), nr=exp(-pow(ql/(uPR*uNearR),2.)); cont=min(cont+.5*nr,-.12*nr-.0001); away=smoothstep(uS*.6,uS*9.,ql); shW=mix(1.,sh,mix(.55,1.,smoothstep(uS*3.,uS*12.,ql))); }
              col=ocean(q,V,Lc,t,sun,ambAt(Lc.y,rel,1.),rel,shW,smoothstep(-.035,0.,cont)*away,smoothstep(-.04,-.3,cont)*away); float ice=smoothstep(.8,.86,abs(Pp.y)+noise(Pp*40.)*.04); col=mix(col,vec3(.7,.75,.8)*(sun*max(Lc.y,0.)*sh+ambAt(Lc.y,rel,1.))*uExp*.5,ice);
              float nearF=1.-smoothstep(uS*.55,uS*1.6,max(abs(q.x),abs(q.y)));   /* the sea floor carried on past the map (its nearest edge repeated), seen through the same water, so the map's square does not show */
              if(nearF>0.&&uSeaE<.5){ vec2 ue=clamp(q/uS+.5,.002,.998); float fd=max(-texture(uT,ue).r,.5), th=min(fd/max(-V.y,.06),60.); vec3 Tr=exp(-th*.2*vec3(1.,.22,.12)), mc=texture(uMac,ue).rgb;
                vec3 fl=(uMacOn>.5?mc*mc:vec3(.35,.3,.22))*(sun*max(Lc.y,0.)*sh+ambAt(Lc.y,rel,1.))*uExp; col+=fl*Tr*nearF*(1.-(.04+.96*pow(1.-max(-V.y,0.),5.)))*.9; }
              if(uOcR>0.&&t<uOcR&&ice<.01){ col=vec3(0.); outA=4.9e4; gl_FragDepth=1.; ocSkip=true; } }   /* the ocean surface's mesh draws the sea here (water/ocean_surface.js): deep water behind it, and no depth of its own */
            else { vec3 Ls=planetP(uSunL), tg=normalize(Ls-Pp*dot(Ls,Pp)+1e-5); float c2=textureLod(uCubeA,normalize(Pp+tg*.006),lod).a-.5, bump=clamp(1.-(c2-cont)*26.,.45,1.6);   /* relief: the land's height is read again a step toward the sun */
              vec3 alb=la.rgb*la.rgb; if(t<6000.) alb*=.8+.4*noise(vec3(q*.012,3.));
              col=alb*(sun*max(Lc.y,0.)*bump*sh+ambAt(Lc.y,rel,.85))*uExp; } }
          if(!ocSkip){ col=mix(col,uFogC*rel,1.-exp(-fogOD(t,uH,hgt))); outA=min(t,4.9e4); } }
        /* the planet's cloud layers, seen from above them: cumulus low, thin cirrus higher (further off than the cloud engine's own clouds reach, and everywhere once the camera is too high for those) */
        for(int L=0;L<2;L++){ float hs=L==0?uShellH:uShellH*2.6; if(uH<=hs) continue; float ts=hitS(oc,rd,uPR+hs,uH-hs); if(ts<=0.||(t>=0.&&ts>=t)) continue;
          vec3 nS=normalize(uRoB+rd*ts-C); float lodS=max(0.,log2(ts*lodK*.5)); vec2 cd=cloudS(nS,lodS); float d=L==0?cd.x:cd.y;
          float a=d*(L==0?.93:.45)*mix(1.,uClR>.5?0.:smoothstep(uClFar*.6,uClFar,ts),uClK)*smoothstep(hs,hs*2.5,uH); if(a<.002) continue;
          vec3 cc=cloudLit(nS,hs,d,lodS,rd,day0)*(L==0?1.:1.15); cc=mix(cc,uFogC*clamp(smoothstep(-.12,.25,dot(nS,uSunL))/day0,0.,1.6),1.-exp(-fogOD(ts,uH,hs)));
          col=mix(col,cc,a); if(a>.5) outA=min(ts,4.9e4); }
        o0=vec4(col,outA); }`);
    /* Scattering of sunlight in the air (single scattering, Rayleigh + Mie), marched along each view ray to whatever the ray hits: blue sky and limb, red sunsets along the
       terminator, haze over distant land, the Earth's shadow. Then stars (hidden by a bright sky), a faint galaxy and the sun's disc. Only drawn once the camera is high enough to
       need it; below that the sky dome and the haze do the job. */
    const atmo = geProgram(GE_HEAD + `in vec2 vUv; out vec4 o; ${ATM} ${SOLID} uniform float uAirN; uniform sampler2D uScene; uniform vec3 uRoB0,uFB,uRB,uUB,uSunL,uBR; uniform float uPR,uZoom,uAspect,uAtmK,uBM,uSeed; uniform vec2 uRes;
      vec3 stars(vec3 d,float px){ vec3 s=vec3(0.);
        for(int L=0;L<2;L++){ float sc=L==0?150.:380.; vec3 c=floor(d*sc); float h=hash3(c+uSeed); if(h<(L==0?.955:.965)) continue;
          vec3 sd=normalize((c+.2+.6*vec3(hash3(c+1.7),hash3(c+3.1),hash3(c+5.3)))/sc); float m=pow(hash3(c+9.1),L==0?8.:14.)*(L==0?18.:4.)+.08, k=hash3(c+11.7);
          s+=mix(vec3(1.,.72,.48),vec3(.72,.82,1.),k)*m*exp(-pow(length(d-sd)/(px*1.15),2.)); }   /* each star a soft point about a pixel wide, so they hold still as the view moves; a few are bright enough to bloom */
        float gb=dot(d,normalize(vec3(.31,.86,-.4))), band=exp(-gb*gb*22.); s+=vec3(.42,.46,.62)*band*(fbm(d*6.+3.,4)/.94)*.06*(.5+band);   /* the galaxy */
        return s; }
      vec3 uRoB;   /* the camera for the sky, the air and the planet: lifted to 1 m above the sea when it dives (from below, the air would start inside the planet); the underwater composite covers the rest */
      void main(){ uRoB=uRoB0; { vec3 c0=vec3(0.,-uPR,0.), oc0=uRoB-c0; float l0=length(oc0); if(l0<uPR+1.) uRoB=c0+oc0*((uPR+1.)/l0); } vec4 sc=texture(uScene,vUv); vec2 sp=vUv*2.-1.; vec3 rd=normalize(uFB*uZoom+uRB*sp.x*uAspect+uUB*sp.y), ro=uRoB+vec3(0.,uPR,0.);
        bool sky=sc.a>5.5e4; float dist=sky?1e12:sc.a, Ra=uPR+uAtm.z, r0=length(ro), b=dot(ro,rd), c=(r0-Ra)*(r0+Ra), dsc=b*b-c; if(geSolid(vUv,r0-uPR,b,dist)){ o=sc; return; } vec3 col=sc.rgb, Tt=vec3(1.), inS=vec3(0.);
        if(dsc>0.){ float sq=sqrt(dsc), tA=max(-b-sq,0.), tB=min(-b+sq,dist);
          if(tB>tA){ float ds=(tB-tA)/uAirN, jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), oR=0., oM=0.; vec3 aR=vec3(0.), aM=vec3(0.);
            for(int i=0;i<16;i++){ if(float(i)>=uAirN) break; vec3 p=ro+rd*(tA+(float(i)+jit)*ds); float rr=length(p), h=max(rr-uPR,0.), dR=exp(-h/uAtm.x)*ds, dM=exp(-h/uAtm.y)*ds;
              oR+=dR*.5; oM+=dM*.5; vec3 w=exp(-(uBR*oR+uBM*1.11*oM))*transL(h,dot(p,uSunL)/rr); aR+=dR*w; aM+=dM*w; oR+=dR*.5; oM+=dM*.5; }
            Tt=exp(-(uBR*oR+uBM*1.11*oM)); float mu=dot(rd,uSunL), g=.76, pR=.0596831*(1.+mu*mu), pM=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(max(1.+g*g-2.*g*mu,1e-4),1.5));
            inS=uSunSpace*uAtm.w*(aR*uBR*pR+aM*uBM*pM); } }
        if(sky){ float px=2./(uZoom*uRes.y), a=length(rd-uSunL), rs=.0085;
          float dark=1.-smoothstep(.012,.1,dot(inS,vec3(.3,.6,.1))); if(dark>0.) col+=stars(rd,px)*dark;   /* v217: none are looked for where the air outshines them */
          col+=uSunSpace*(smoothstep(rs+px,rs-px,a)*(1.-.55*(1.-sqrt(max(1.-a*a/(rs*rs),0.))))*24.+exp(-a/.01)*.5+exp(-a/.05)*.06);   /* the sun: a limb-darkened disc, very bright (it blooms), and a thin corona */ }
        o=vec4(mix(sc.rgb,col*Tt+inS,uAtmK),sc.a); }`);
    this.res = { gen, lut, prog, atmo, land: cube8(512), cloud: cube8(512), trans: fbo(256, 64, { fmt: FULL, filter: gl.LINEAR }), sig: '', lsig: '' };
  }
  /* the planet's air, in world units: Rayleigh scale height tied to the cloud layer's scale (Earth's 8 km in the cloud engine's metres), Mie 0.15 of that, the top at 8 heights.
     Scattering strengths are Earth's, scaled so that the air's total thickness (optical depth) is Earth's too: the colours come out the same at any size. */
  atmoParams(P) {
    const HR = 8000 / (P.cloudScale * 420 / this.R.terrain.size) * (P.atmoScale ?? 1), k = 8000 / HR;
    return { HR, HM: HR * .15, Ht: HR * 8, BR: [5.8e-6 * k, 13.5e-6 * k, 33.1e-6 * k], BM: 21e-6 * k, I: 8 };
  }
  bake(P, R) {
    const N = this.res, A = this.atmoParams(P), sig = [P.planetSeed, R, this.R.terrain.size, this.R.water.seaBase].join('|'), ls = [R, A.HR].join('|');
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    if (ls !== N.lsig) {
      N.lsig = ls;
      pass(N.lut, { uAtm: [A.HR, A.HM, A.Ht, A.I], uBR: A.BR, uBM: A.BM, uPR: R }, N.trans);
    }
    if (sig === N.sig)
      return;
    N.sig = sig;
    for (const [cube, mode] of [[N.land, 0], [N.cloud, 1]]) {
      for (let i = 0; i < 6; i++) {
        const b = FXR.refl.faceBasis(i);
        pass(N.gen, { uF: b.f, uR: b.r, uU: b.u, uIsl: [0, .342, .94], uSeed: P.planetSeed * 3.17, uNearR: 7 * this.R.terrain.size / R, uLandW: this.R.water.seaBase ? 0 : 1, uMode: mode }, cube.faces[i]);
      }
      cube.mip();
    }
    N.bakes = (N.bakes || 0) + 1;
  }
  /* the light the air and the planet are lit by: the sun, going down to moonlight (v200: at night the air high up was as bright as by day) */
  spaceSun() {
    const e = this.R.frame.sunEl ?? 1;
    if (e <= -.06)
      return [.15, .18, .27]; /* the light's direction is the moon's now (core/render.js) */
    const k = .06 + .94 * geSS(-.06, .03, e);
    return [2.85 * k, 2.78 * k, 2.62 * k];
  }
  /* v204: from high up the planet's sea turns from the ground's sunlight to the light seen from space (sunAt, ambAt in the shader: k = atmK). The map's own water asks here for
     the same light, else the map shows as a lighter square. The air's transmittance is the lut's integral, for the sun from sea level, kept until the sun or the air changes. */
  seaLight(P, sun, amb, k) {
    const A = this.atmoParams(P), mu = this.R.frame.sunL[1], R = P.planetR * 1000, sig = [mu.toFixed(4), R, A.HR].join('|');
    if (this.seaT.sig !== sig) {
      const b = R * mu, tT = -b + Math.sqrt(b * b + A.Ht * (2 * R + A.Ht)), ds = tT / 40;
      let r = 0, m = 0;
      for (let i = 0; i < 40; i++) {
        const t = (i + .5) * ds, h = Math.max(Math.sqrt(R * R + t * t + 2 * R * t * mu) - R, 0);
        r += Math.exp(-h / A.HR);
        m += Math.exp(-h / A.HM);
      }
      this.seaT = { sig, T: mu < 0 ? [0, 0, 0] : A.BR.map(c => Math.exp(-(c * r + A.BM * 1.11 * m) * ds)) };
    }
    const S = this.spaceSun(), d = (.12 + .88 * geSS(-.25, .2, mu)) * .75 * S[1] / 2.78, mix = (a, c) => a + (c - a) * k;
    return { uSunC: sun.map((c, i) => mix(c, S[i] * this.seaT.T[i])), uAmbS: amb.map((c, i) => mix(c, [.16, .22, .34][i] * d + [.003, .004, .008][i])), uAtmK: k };
  }
  /* v217: the clouds as the final pass will lay them over everything (only once they are laid over the sky too: cloudOver = 1) */
  solidU(P, X) {
    const on = P.cloudCovers !== false && X.csR && X.volK0 > .999 && X.cloudOver >= 1 && P.cloudRise;
    return { uCl: { tex: on ? CloudSurf.tHist[CloudSurf.hi] : FXR.refl.dummy2D().tex }, uSol: [on ? 1 : 0, 1340 / (X.ck || 1), 9340 / (X.ck || 1), X.R] };
  }
  /* the background of the frame: sky, the sea and the planet. X = this frame's planet camera and fades. */
  draw(P, U, X, g) {
    this.build();
    this.bake(P, X.R);
    const N = this.res, RF = FXR.refl, A = this.atmoParams(P), sp = P.cloudSpeedP ?? 1;
    geUse(N.prog, { ...U, uRoB0: X.eyeB, uFB: X.camB.f, uRB: X.camB.r, uUB: X.camB.u, uPR: X.R, uH: Math.max(X.eye ? X.eye[1] : X.alt, .03), uClK: X.volK, uClFar: X.clFar, uGeo: X.geo, uOcR: (this.R.ocean && X.geo > .75 && this.R.ocean.active(P)) ? this.R.ocean.reach : 0, uMacOn: this.R.terrain.mac && this.R.terrain.mac.ok ? 1 : 0, uShellH: X.shellH, uBandK: X.bandK, uAtmK: X.atmK,
      uPlanar: X.usePl ? 1 : 0, uPl: { tex: this.R.frame.pl.tex }, uRes: [g.w, g.h], uRefD: X.refD, uWCol: hex2lin(P.waterCol), uWindK: X.wk, uDrift: this.R.core.time * .0012 * sp, uCT: this.R.core.time * .025 * sp, uCSpan: .07, uTrans: N.trans, uClR: X.cloudR > 0 ? 1 : 0, uSeaE: P.seaEdge === false ? 0 : 1, uNearR: 7 * this.R.terrain.size / X.R, uAtm: [A.HR, A.HM, A.Ht, A.I], uSunSpace: this.spaceSun(), ...this.solidU(P, X) });
    RF.bindCube(N.prog, 'uSkyCube', this.R.core.skyState.tex, 24);
    RF.bindCube(N.prog, 'uCubeA', N.land.tex, 25);
    RF.bindCube(N.prog, 'uCubeB', N.cloud.tex, 26);
    gl.activeTexture(gl.TEXTURE0);
    target(g);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    gl.depthMask(true);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.DEPTH_TEST);
  }
  /* the air over everything already drawn (island geometry included, so it and the planet around it get the same haze); returns the texture that holds the result */
  atmoDraw(P, X, src, g) {
    const N = this.res, A = this.atmoParams(P);
    pass(N.atmo, { uScene: src, uTrans: N.trans, uAtm: [A.HR, A.HM, A.Ht, A.I], uBR: A.BR, uBM: A.BM, uSunSpace: this.spaceSun(), uRoB0: X.eyeB, uFB: X.camB.f, uRB: X.camB.r, uUB: X.camB.u, uSunL: this.R.frame.sunL, uPR: X.R, uZoom: X.zoom, uAspect: X.aspect, uAtmK: X.atmK, uSeed: P.planetSeed, uRes: [g.w, g.h], uAirN: P.airHalf === false ? 16 : 8, ...this.solidU(P, X) }, g);
    return g.T[0];
  }
}
Predator.forward('planet', { "planetCam": "cam", "planetInit": "build", "atmoParams": "atmoParams", "planetBake": "bake", "planetDraw": "draw", "atmoDraw": "atmoDraw" }); /* the engine's old method names, usable from load (see Predator.forward) */
CREDITS[0][1].push(['Game Engine planet', 'The flat world as a chart of a sphere (vertices bent in the vertex shader, shading kept in map coordinates), an analytic sea and planet drawn by ray and sphere per pixel, surface and clouds baked to cube maps, single-scattering atmosphere (Rayleigh and Mie, after Nishita et al. 1993, with a transmittance table after Bruneton and Neyret 2008). Written for FX Lab.', '', 'Game Engine']);
