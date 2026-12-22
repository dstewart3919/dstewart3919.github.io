/* Predator Engine · the effect object: controls (GE_ORBCTL) and the system part (effects/orbfx_system.js, split out of effects/ge_orbfx.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const GE_ORBCTL = {
  'Plasma lightning': { plRate: [1, 0, 4, .05, 'Lightning: strikes (\u00d7)'], plInt: [1, 0, 3, .05, 'Lightning: intensity (\u00d7)'], plWidth: [1, .3, 3, .05, 'Lightning: width (\u00d7)'] },
  'Vortex shield (ribbons)': { vsSpin: [1.1, -4, 4, .05, 'Vortex: spin'], vsTwist: [2.2, 0, 6, .05, 'Vortex: twist'], vsBands: [3, 1, 7, 1, 'Vortex: ribbons'], vsWarp: [1.2, 0, 3, .05, 'Vortex: turbulence'] },
  'Fire orb': { foSpeed: [1.5, 0, 5, .05, 'Fire orb: flame speed'], foHeat: [1.45, 0, 6, .05, 'Fire orb: fire intensity'] },
  'Energy shield (hex cells)': { esScale: [5, 1, 12, .1, 'Shield: pattern scale'], esRim: [1.2, 0, 6, .05, 'Shield: rim'], esScan: [.5, 0, 3, .05, 'Shield: scan band'], esRate: [1.5, 0, 8, .1, 'Shield: impacts per second'] },
  'Reflect (glossy gradient)': { rfCycle: [10, 2, 40, .5, 'Reflect: seconds per new mirror'], rfSpeed: [1, 0, 3, .05, 'Reflect: spin speed'], rfShadow: [1, 0, 1, .01, 'Reflect: self shadow'], rfGloss: [1, 0, 2, .05, 'Reflect: reflections'] }, /* v164 */
  'Magma (lit crust, glowing cracks)': { lvCrust: [1, 0, 2, .01, 'Lava: crust'], lvFlow: [1.4, 0, 4, .05, 'Lava: flow speed'], lvHeat: [.95, .3, 3, .01, 'Lava: heat / glow'], lvPlate: [4, 1, 12, .1, 'Lava: plate count'] }, /* v163: the Lava Flow port's own controls */
  'Magma (cracked plates)': { mpCrust: [.84, 0, 1, .01, 'Magma: crust'], mpFlow: [.35, 0, 2, .01, 'Magma: fluid flow'], mpHeat: [.78, 0, 1.5, .01, 'Magma: heat'], mpScale: [1.2, .7, 2.5, .01, 'Magma: scale'] }, /* v164: the Cracked Plates port */
  'Magma (simple, cracked plates)': { mgCrack: [.09, .02, .3, .005, 'Magma: crack width'], mgPulse: [1.6, 0, 6, .1, 'Magma: pulse speed'], mgGlow: [1.5, 0, 4, .05, 'Magma: crack glow'], mgSize: [3.2, 1, 8, .1, 'Magma: plate count'] },
  'Glitch art (torus knot)': { glShape: [0, 0, 3, 1, 'Glitch: shape (0-1 knots, 2 sphere, 3 torus)'], glSplit: [1, 0, 1, 1, 'Glitch: RGB split (0 = one pass)'], glSpread: [1, 0, 4, .05, 'Glitch: slice spread'], glBright: [1, 0, 2, .05, 'Glitch: brightness'] }, /* v165 */
  'Volumetric light (core through a cage)': { vlShape: [0, 0, 7, 1, 'Light: shape (0 torus, 1-7 knots)'], vlPow: [4, 2, 10, .1, 'Light: matcap power'], vlHalo: [1, 0, 3, .05, 'Light: glow in the air'], vlBright: [1, 0, 3, .05, 'Light: brightness'] }, /* v165: the sketch port */
  'Volumetric light (simple, core through a cage)': { vlGlow: [1.6, 0, 5, .05, 'Light: core brightness'], vlOpen: [.5, 0, 1, .01, 'Light: cage openness'], vlShaft: [.45, 0, 3, .05, 'Light: shaft strength'], vlLen: [.7, .1, 1.5, .05, 'Light: shaft length'] },
  'Dissolve (burn to ash)': { dsSpeed: [.6, .05, 3, .01, 'Dissolve: speed'], dsNoise: [2.5, .3, 10, .05, 'Dissolve: noise scale'], dsGlow: [1.8, 0, 12, .1, 'Dissolve: edge glow'], dsMode: [0, 0, 4, 1, 'Dissolve: from (0 top, 1 bottom, 2 centre, 3 windward, 4 organic)'] }, /* v166 */
  'Dissolve (simple, burn to ash)': { dsSpeed: [.06, .01, .3, .005, 'Dissolve: cycles per second'], dsEdge: [.06, .01, .2, .005, 'Dissolve: burning edge width'] },
  'Plasma globe': { plStorm: [.2, 0, 1, .01, 'Plasma: storm'], plHalo: [1, .2, 3, .01, 'Plasma: halo'], plCore: [1, .3, 3, .01, 'Plasma: core width'], plBright: [1, .2, 3, .01, 'Plasma: brightness'] }, /* v172 */
  'Plasma globe (simple)': { pgSharp: [1.8, .3, 5, .05, 'Plasma: filament sharpness'] },
  'Bolt (lightning in glass)': { btChange: [12, 5, 60, 1, 'Bolt: change every (s)'], btIor: [1.5, 1.1, 2, .01, 'Bolt: refraction'], btDens: [.5, 0, 1, .01, 'Bolt: figure density'], btLamp: [.6, 0, 1, .01, 'Bolt: lamp'] }, /* v172 */
  'Bolt (simple, lightning in glass)': { btEvery: [4, 1, 12, .5, 'Bolt: strike every (s)'] },
  'Glass caustics (morphing)': { gsCycle: [1, .1, 4, .05, 'Glass: morph speed'], gsIor: [1.45, 1, 2.2, .005, 'Glass: index of refraction'], gsDisp: [.03, 0, .12, .002, 'Glass: dispersion'], gsAbs: [2.2, 0, 8, .05, 'Glass: colour depth'] }, /* v167 */
  'Glow cube (popping tiles)': { gcThr: [.56, .3, .8, .005, 'Glow cube: threshold'], gcSpd: [.25, 0, 2, .01, 'Glow cube: drift speed'], gcGlow: [5, 0, 15, .1, 'Glow cube: glow'], gcFreq: [1.1, .2, 4, .01, 'Glow cube: cluster scale'] }, /* v167 */
  'Glow cube (simple, popping tiles)': { gcPop: [.6, .3, .9, .01, 'Glow cube: how few tiles pop'] },
  'Tesseract (infinity mirror)': { tsMirror: [.82, .6, .97, .01, 'Tesseract: inner mirror'], tsBounce: [8, 2, 16, 1, 'Tesseract: bounces'], tsSpin: [.3, 0, 1, .01, 'Tesseract: inside spin'], tsBright: [1, .3, 2, .01, 'Tesseract: brightness'] }, /* v168 */
  'Tesseract (simple, infinity mirror)': { tsFade: [.7, .3, .95, .01, 'Tesseract: mirror reflectivity'] },
  'Neural sphere (firing nodes)': { nsSparks: [2.2, 0, 12, .05, 'Neural: sparks a second'], nsSpread: [.45, 0, 1, .01, 'Neural: propagation'], nsBurst: [4, 0, 15, .1, 'Neural: burst every (s, 0 off)'], nsGlow: [4, 0, 12, .1, 'Neural: glow'] }, /* v171 */
  'Neural sphere (simple, firing nodes)': { nsRate: [.8, .1, 4, .05, 'Neural: firing rate'] },
  'Fire orb shield (flames in glass)': { fsSpeed: [1.5, 0, 5, .05, 'Fire shield: flame speed'], fsHeat: [1.45, 0, 6, .05, 'Fire shield: fire intensity'], fsSoot: [1, 0, 2, .01, 'Fire shield: soot pool'], fsRim: [1, 0, 3, .05, 'Fire shield: glass rim'] },
  'Shatter (high-speed burst)': { shLen: [6, 1, 20, .5, 'Shatter: burst length (s)'], shExp: [0, 0, 1, .01, 'Shatter: explosion (0 = play)'], shSpray: [.7, 0, 1, .01, 'Shatter: spray'], shSide: [1, 0, 1, .01, 'Shatter: side burst (0 radial)'] }, /* v173 */
  'Shatter (simple, high-speed burst)': { shRate: [1, .2, 3, .05, 'Shatter: bursts per cycle (\u00d7)'] },
  'Gravity well (lensing void)': { gwOrb: [1, .3, 2.5, .01, 'Gravity well: orb radius'], gwLens: [.6, 0, 2, .01, 'Gravity well: lensing'], gwSwirl: [2.5, 0, 8, .05, 'Gravity well: swirl'], gwPart: [1, 0, 3, .05, 'Gravity well: particles'] }, /* v173 */
  'Gravity well (simple, lensing void)': { gwMass: [1, .3, 2, .05, 'Gravity well: mass'] },
  'Stencil worlds cube': { swBright: [1, .2, 2, .05, 'Stencil cube: world brightness'], swFrame: [1, 0, 3, .01, 'Stencil cube: frame glow'], swSteps: [1, .25, 1.5, .05, 'Stencil cube: march steps (\u00d780)'], swMask: [0, 0, 1, 1, 'Stencil cube: show the stencil mask'] }, /* v173 */
  'Stencil worlds cube (simple)': { swBright: [1, .2, 2, .05, 'Stencil cube: world brightness'] },
  'Hollow (cut shells)': { hoTime: [12, 1, 30, .5, 'Hollow: hollow time (s)'], hoStrut: [.2, .06, .45, .01, 'Hollow: strut'], hoTrans: [.5, 0, 1, .01, 'Hollow: translucency'], hoLamp: [1, 0, 2, .01, 'Hollow: lamp'] }, /* v168 */
  'Hollow (simple, cut shells)': { hwGlow: [1, 0, 3, .05, 'Hollow: inner light'], hwCut: [.32, .1, .6, .01, 'Hollow: window size'] },
  'Fibonacci strands (torus)': { fbFreq: [1, 0, 3, .05, 'Fibonacci: winding (\u00d7)'], fbSlide: [1, 0, 3, .05, 'Fibonacci: slide speed'], fbLevels: [7, 1, 7, 1, 'Fibonacci: levels'], fbRough: [.1, 0, 1, .01, 'Fibonacci: roughness'] }, /* v169 */
  'Fibonacci strands (simple, torus)': { fbCount: [1, .5, 2, .05, 'Fibonacci: strand count (\u00d7)'] },
  'Mirage card (holographic foil)': { mgNm: [575, 500, 640, 1, 'Mirage: hologram colour (nm)'], mgBorder: [.06, .02, .2, .005, 'Mirage: border'], mgBright: [1, .2, 2, .05, 'Mirage: brightness'] }, /* v169: Bragg replay colour */
  'Mirage card (simple, holographic foil)': { mgNm: [575, 500, 640, 1, 'Mirage: hologram colour (nm)'], mgBorder: [.08, .02, .2, .005, 'Mirage: border'], mgBright: [1, .2, 2, .05, 'Mirage: brightness'] },
  'Melt (glossy drips)': { mlAmount: [.4, 0, 1, .01, 'Melt: amount'], mlVisc: [.5, 0, 1, .01, 'Melt: viscosity'], mlDrip: [.5, 0, 1, .01, 'Melt: drip length'], mlFinish: [0, 0, 4, 1, 'Melt: finish (0 lacquer, 1 blueberry, 2 candy, 3 mercury, 4 wax)'] }, /* v170 */
  'Melt (simple, glossy drips)': { mtSpeed: [1, 0, 4, .05, 'Melt: drip speed'] },
  'Tension (clinging water)': { tnDamp: [1, .2, 3, .05, 'Tension: how fast the ringing settles'], tnIor: [1.2, 1, 2, .01, 'Tension: water IOR'], tnTaps: [2.5, 0, 8, .1, 'Tension: random taps (per 10 s)'] }, /* v170 */
  'Tension (simple, clinging water)': { tnDamp: [1, .2, 3, .05, 'Tension: how fast the ringing settles'] },
  'Pigment clouds': { pgDens: [.5, 0, 1.5, .01, 'Pigment: density'], pgFlow: [1, 0, 4, .05, 'Pigment: flow speed'], pgShadow: [1, 0, 1, .01, 'Pigment: shadow'], pgBright: [1, 0, 3, .05, 'Pigment: brightness'] }, /* v166 */
  'Pigment clouds (simple)': { pcDens: [.28, 0, .6, .01, 'Pigment: thinness'] }
};
{
  const G = GameEngine.schema['Effect object'];
  G.orbColA = { type: 'color', v: '#ffffff', label: 'Glow colour (tints the light)' };
  G.orbColB = { type: 'color', v: '#ffffff', label: 'Surface colour (tints the material)' };
  G.orbSpeed = [1, 0, 4, .05, 'Effect speed (×)'];
  G.orbDay = [3, 0, 12, .1, 'Glow boost in daylight (the examples are lit for a dark scene)'];
  if (typeof GE_ORBFX_CTL !== 'undefined')
    Object.assign(GE_ORBCTL, GE_ORBFX_CTL); /* v188: the effects that live in their own files (effects/fx/) */
  for (const E of GE_ORBFX) {
    const C = GE_ORBCTL[E.name];
    if (!C)
      continue;
    E.ctl = Object.keys(C);
    for (const k of E.ctl) {
      const d = C[k];
      G[k] = { v: d[0], min: d[1], max: d[2], step: d[3], label: d[4], when: P => P.orbFx === E.name };
    }
  }
}
GameEngine.schema['Effect object'].orbFx.options = [GE_ORBFX_OFF, ...GE_ORBFX.map(e => e.name)];
/* the effect object, a system of its own (v130): its state is the system's; the engine's old names read and write through to it (Predator.part) */
Predator.part('effects', { fields: ['orbS', 'orbCT', 'orbG', 'orbLast', 'orbET', 'orbA', '_pm'], methods: {
    /* shared meshes, built once each and only when an effect needs them; all are in the shape's own frame, about one unit across */
    orbShape(k) {
      const G = this.orbG || (this.orbG = { sh: {}, progs: {} });
      if (G.sh[k])
        return G.sh[k];
      const P = [], N = [], I = [];
      const grid = (nu, nv, f) => {
        const b = P.length / 3;
        for (let j = 0; j <= nv; j++)
          for (let i = 0; i <= nu; i++) {
            const r = f(i / nu, j / nv);
            P.push(...r[0]);
            N.push(...r[1]);
          }
        for (let j = 0; j < nv; j++)
          for (let i = 0; i < nu; i++) {
            const a = b + j * (nu + 1) + i;
            I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1);
          }
      };
      const box = (hx, hy, hz, s) => {
        const H = [hx, hy, hz];
        for (let ax = 0; ax < 3; ax++)
          for (const sg of [-1, 1]) {
            const u = (ax + 1) % 3, v = (ax + 2) % 3;
            grid(s, s, (a, b) => {
              const q = [0, 0, 0], nn = [0, 0, 0];
              q[ax] = sg * H[ax];
              q[u] = (a * 2 - 1) * H[u] * sg;
              q[v] = (b * 2 - 1) * H[v];
              nn[ax] = sg;
              return [q, nn];
            });
          }
      };
      const tube = (c, nu, nv, r) => grid(nu, nv, (a, b) => {
        const t = a * Math.PI * 2, e = 1e-3, p0 = c(t), p1 = c(t + e), T = V3.nrm(V3.sub(p1, p0)), Nn = V3.nrm(V3.crs(T, Math.abs(T[1]) < .95 ? [0, 1, 0] : [1, 0, 0])), B = V3.crs(T, Nn), w = b * Math.PI * 2, d = [Nn[0] * Math.cos(w) + B[0] * Math.sin(w), Nn[1] * Math.cos(w) + B[1] * Math.sin(w), Nn[2] * Math.cos(w) + B[2] * Math.sin(w)];
        return [[p0[0] + d[0] * r, p0[1] + d[1] * r, p0[2] + d[2] * r], d];
      });
      if (k === 'cube')
        box(.78, .78, .78, 6);
      else if (k === 'card')
        box(.62, 1, .025, 4);
      else if (k === 'torus')
        tube(t => [Math.cos(t) * .68, 0, Math.sin(t) * .68], 128, 32, .3);
      else if (k === 'knot')
        tube(t => {
          const r = (Math.cos(3 * t) + 2) * .27;
          return [r * Math.cos(2 * t), -Math.sin(3 * t) * .27, r * Math.sin(2 * t)];
        }, 384, 20, .16);
      else {
        const g = FXR.geo.sph(128, 80);
        for (let i = 0; i < g.P.length; i += 3) {
          P.push(g.P[i] * 2, (g.P[i + 1] - .5) * 2, g.P[i + 2] * 2);
          N.push(g.N[i], g.N[i + 1], g.N[i + 2]);
        }
        I.push(...g.I);
      }
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const nv = P.length / 3, VB = new Float32Array(nv * 6);
      for (let i = 0; i < nv; i++) {
        VB.set(P.slice(i * 3, i * 3 + 3), i * 6);
        VB.set(N.slice(i * 3, i * 3 + 3), i * 6 + 3);
      }
      const vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, VB, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      const eb = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
      gl.bindVertexArray(quadVAO);
      return G.sh[k] = { vao, count: I.length };
    },
    orbProg(i) {
      const G = this.orbG;
      if (G.progs[i])
        return G.progs[i];
      return G.progs[i] = geProgram(GE_HEAD + `in vec3 vW,vN,vL; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_EMIT_GLSL} uniform samplerCube uSkyCube; uniform float uOrbT,uOpaque,uGlow,uSide,uAOnly,uAdd,uDayB,uPre,uRad,uPad; uniform vec3 uC; uniform vec4 uQ,uK; uniform vec3 uHalf,uCA,uCB;   /* uK: the effect's own controls; uCA / uCB: glow and surface colour */ vec3 gEm=vec3(0.); float gLit=0.;
      vec3 skyC(vec3 d,float lod){ return textureLod(uSkyCube,d,lod).rgb; }
      float fres(vec3 n,vec3 V,float p){ return pow(1.-max(dot(n,-V),0.),p); }
      vec3 tri(vec3 p){ vec3 w=pow(abs(p),vec3(6.)); return w/(w.x+w.y+w.z); }
      vec3 toL(vec3 v){ vec3 q=-uQ.xyz; return v+2.*cross(q,cross(q,v)+uQ.w*v); }
      vec3 orbEye(){ return toL(uEye-uC)/uRad; }   /* the camera in the object's own space (the object's radius = 1) */
      /* for effects that march their own ray: the ray in the object's own space. False on the wall that should draw nothing: the far wall while the camera is outside the
         (padded) mesh, the near wall while it is inside, so the whole ray is handled once. */
      bool orbRay(vec3 V,out vec3 ro,out vec3 rd){ ro=orbEye(); rd=normalize(toL(V)); bool inside=dot(ro,ro)<uPad*uPad; return (uSide>.5)!=inside; }
      float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }   /* no sine: the sine hash falls apart on many phone GPUs */
      vec3 vor(vec3 p){ vec3 i=floor(p), f=fract(p); float d1=8., d2=8., id=0.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z), r=g+vec3(h31(i+g),h31(i+g+17.3),h31(i+g+41.9))-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=h31(i+g+5.1); } else if(d<d2) d2=d; }
        return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id); }
      float hexEdge(vec2 uv){ vec2 r=vec2(1.,1.7320508), h=r*.5, a=mod(uv,r)-h, b=mod(uv-h,r)-h, g=dot(a,a)<dot(b,b)?a:b; g=abs(g); return .5-max(dot(g,normalize(r)),g.x); }
      ${GE_ORBFX[i].glsl}
      void main(){ vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; bool nearWall=dot(n,V)<0.;
        /* which wall this is comes from the shape's own outward normal, not from triangle winding: uSide 1 = the wall facing us, 0 = the far wall seen from inside (normal turned to face us) */
        if(nearWall!=(uSide>.5)) discard; if(!nearWall) n=-n; vec4 c=fx(vL,n,V,uOrbT); vec3 col=gEm*uGlow*uCA*(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))), emc=col;   /* glows are boosted by how bright the sky is: none at night */
        if(gLit>0.){ int ci; float sh=geShadow(vW,n,ci); col+=c.rgb*uCB*(uSunC*max(dot(n,uSunL),0.)*sh+geSpot(vW,n)+mix(uAmbG,uAmbS,n.y*.5+.5))*gLit; }
        if(uAOnly>.5){ geEm(vec3(0.),0.); o0=vec4(0.,0.,0.,c.a>.35?min(dist,4.9e4):6.5e4); return; }   /* distance-only pass for see-through effects */
        vec3 fc=geFog(col*uExp,V,dist); if(uAdd>.5) fc-=geFog(vec3(0.),V,dist); else if(uPre>.5) fc-=(1.-c.a)*geFog(vec3(0.),V,dist);   /* premultiplied: the light it adds, plus fog only over what it covers */   /* light that is added: only what the fog lets through, no second helping of fog */
        geEm(geFog(emc*uExp,V,dist)-geFog(vec3(0.),V,dist),uOpaque>.5?1.:c.a); o0=vec4(fc,uOpaque>.5?min(dist,4.9e4):c.a); }`, `#version 300 es
      precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform vec3 uC; uniform float uRad,uMorph,uPad; uniform vec4 uQ; ${GE_BEND} out vec3 vW,vN,vL;
      vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
      void main(){ vec3 l=aP, nn=aN;
        if(uMorph>0.){ vec3 a=abs(aP); float m=max(a.x,max(a.y,a.z)); l=mix(aP,aP/m*.8,uMorph); vec3 cn=a.x>=a.y&&a.x>=a.z?vec3(sign(aP.x),0.,0.):a.y>=a.z?vec3(0.,sign(aP.y),0.):vec3(0.,0.,sign(aP.z)); nn=normalize(mix(aN,cn,uMorph*uMorph)); }   /* the sphere eased into a cube */
        l*=uPad; vL=l; vW=uC+rot(uQ,l)*uRad;   /* uPad > 1: the mesh is drawn larger than the object, for halos and lensing outside its edge */ vN=rot(uQ,nn); gl_Position=uVP*vec4(geBend(vW),1.); }`);
    },
    /* drawn after the water, into the finished scene: see-through effects then sit over whatever is behind them, sea included */
    orbDraw(P, U) {
      const o = this.G.orb, i = GE_ORBFX.findIndex(e => e.name === P.orbFx);
      if (!o || i < 0)
        return;
      if (this.orbLast !== P.orbFx) {
        if (this.orbLast !== undefined && P.orbShape !== GE_ORB_SHAPES[0]) {
          P.orbShape = GE_ORB_SHAPES[0];
          if (typeof refresh === 'function') {
            refresh(['orbShape']);
            save();
          }
        }
        this.orbLast = P.orbFx;
      } /* a new effect starts on its own model */
      const E = GE_ORBFX[i], ET = (this.orbET = (this.orbET || 0) + (this.G.lastDt || .016) * (P.orbSpeed ?? 1)), sk = ['', 'sphere', 'cube', 'torus'][Math.max(0, GE_ORB_SHAPES.indexOf(P.orbShape))] || E.shape || 'sphere', G = this.G.orbShape(sk), pr = this.G.orbProg(i), sp = P.orbSpin ?? 1, T = this.R.core.time || 0;
      const a = (this.orbA = (this.orbA || 0) + (this.G.lastDt || .016) * .07 * sp) * 1, opq = E.blend === 'opaque', yaw = E.sway ? a * .3 + .7 * Math.sin(T * .4) : a, tl = E.sway ? .3 * Math.sin(T * .7) : 0, cy = Math.cos(yaw * .5), sy = Math.sin(yaw * .5), cx = Math.cos(tl * .5), sx = Math.sin(tl * .5), q = [cy * sx, sy * cx, -sy * sx, cy * cx]; /* turn about up, then (the card) a tilt about its own x */
      const K = (E.ctl || []).map(k => +(P[k] ?? GE_ORBCTL[E.name][k][0]));
      while (K.length < 4)
        K.push(1);
      const S = E.strips ? (this.orbS && this.orbS.E === E ? this.orbS : (this.orbS = { E, segs: [] })) : null; /* effects made of lines (bolts, strands): the entry makes segments in the object's own space each frame */
      if (S) {
        S.segs.length = 0;
        E.strips(S, Math.min(this.G.lastDt || .016, .1) * (P.orbSpeed ?? 1), P, K, (a, b, w, ca, cb, al, fl) => S.segs.push([a, b, w, ca, cb, al, fl]));
      }
      geUse(pr, { ...U, uC: o.c, uRad: o.s, uQ: q, uOrbT: ET, uK: K, uCA: hex2lin(P.orbColA || '#ffffff'), uCB: hex2lin(P.orbColB || '#ffffff'), uOpaque: opq ? 1 : 0, uAdd: E.blend === 'add' ? 1 : 0, uPre: E.blend === 'premul' ? 1 : 0, uPad: E.pad || 1, uDayB: P.orbDay ?? 3, uGlow: P.orbGlow ?? 1, uMorph: E.morph && sk === 'sphere' ? .5 - .5 * Math.cos(T * .35) : 0, uHalf: { cube: [.78, .78, .78], card: [.62, 1, .025], torus: [.98, .3, .98], knot: [.9, .3, .9] }[sk] || [1, 1, 1], ...(E.uni && S ? E.uni(S, P, K) : {}) }); /* uHalf: the model's half-size, for effects that need its box */
      FXR.refl.bindCube(pr, 'uSkyCube', this.G.sky.tex, 12);
      gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.bindVertexArray(G.vao);
      gl.disable(gl.CULL_FACE);
      const side = v => gl.uniform1f(pr.u.uSide, v);
      if (opq) {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        if (E.twoSided) {
          side(0);
          gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0);
        }
        side(1);
        gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0);
      } /* with holes, the inside wall first */
      else {
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(E.blend === 'add' || E.blend === 'premul' ? gl.ONE : gl.SRC_ALPHA, E.blend === 'add' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.uniform1f(pr.u.uAOnly, 0);
        side(0);
        gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0);
        side(1);
        gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0);
        gl.colorMask(false, false, false, true);
        gl.blendEquation(gl.MIN);
        gl.uniform1f(pr.u.uAOnly, 1);
        gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0);
        gl.uniform1f(pr.u.uAOnly, 0);
        gl.blendEquation(gl.FUNC_ADD);
        gl.colorMask(true, true, true, true);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      } /* inside of the far wall first, then the near wall; then, where the effect is dense, its distance (kept if nearer), so fog and light shafts treat it as the near object it is */
      if (S && S.segs.length)
        this.G.orbStrips(S.segs, o, q, U, P, E);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(quadVAO);
    },
    /* glowing strips, after Chroma Lightning's ribbons: each segment becomes a quad facing the camera, shaded with the example's core-and-halo profile and added to the scene
       through the fog. Segments [a, b, half-width, colour at a, colour at b, intensity, flare] are in the object's own space (radius 1) and turn with it. One draw. */
    orbStrips(segs, o, q, U, P, E) {
      const G = this.orbG, n = Math.min(segs.length, 4000);
      if (!G.st) {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const mk = (loc, size) => {
          const b = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
          return b;
        };
        G.st = { vao, pb: mk(0, 3), nb: mk(1, 3), cb: mk(2, 4), P: new Float32Array(24000 * 3), N: new Float32Array(24000 * 3), C: new Float32Array(24000 * 4),
          prog: geProgram(GE_HEAD + `in vec3 vN,vW; in vec4 vC; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_EMIT_GLSL} uniform float uCore,uHalo,uDayB,uGlow; uniform vec3 uCA;
          void main(){ float u=abs(vN.x), halo=(exp(-u*u*2.2)-.11)*uHalo*1.1, core=exp(-u*u*45.)*uCore; vec3 c=vC.rgb*max(halo,0.)+mix(vC.rgb,vec3(1.),.55)*core;
            c*=vC.a*(vN.z>1.5?exp(-vN.y*vN.y*3.):1.)*uGlow*uCA*(1.+uDayB*dot(uAmbS,vec3(.2126,.7152,.0722))); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist;
            o0=vec4(geFog(c*uExp,V,dist)-geFog(vec3(0.),V,dist),0.); geEm(o0.rgb,0.); }`, `#version 300 es
          precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP; ${GE_BEND} out vec3 vN,vW; out vec4 vC;
          void main(){ vN=aN; vC=aC; vW=aP; gl_Position=uVP*vec4(geBend(aP),1.); }`) };
        gl.bindVertexArray(quadVAO);
      }
      const T = G.st, Pa = T.P, Na = T.N, Ca = T.C, eye = U.uEye, R = o.s, c = o.c, x = q, w4 = q[3];
      const W = l => {
        const u = [x[1] * l[2] - x[2] * l[1] + w4 * l[0], x[2] * l[0] - x[0] * l[2] + w4 * l[1], x[0] * l[1] - x[1] * l[0] + w4 * l[2]];
        return [c[0] + (l[0] + 2 * (x[1] * u[2] - x[2] * u[1])) * R, c[1] + (l[1] + 2 * (x[2] * u[0] - x[0] * u[2])) * R, c[2] + (l[2] + 2 * (x[0] * u[1] - x[1] * u[0])) * R];
      };
      let k = 0;
      for (let i = 0; i < n; i++) {
        const sg = segs[i], a = W(sg[0]), b = W(sg[1]), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], m = [eye[0] - (a[0] + b[0]) * .5, eye[1] - (a[1] + b[1]) * .5, eye[2] - (a[2] + b[2]) * .5];
        let s = [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]];
        const f = sg[2] * R / (Math.hypot(s[0], s[1], s[2]) || 1);
        s = [s[0] * f, s[1] * f, s[2] * f];
        const A0 = [a[0] - s[0], a[1] - s[1], a[2] - s[2]], A1 = [a[0] + s[0], a[1] + s[1], a[2] + s[2]], B0 = [b[0] - s[0], b[1] - s[1], b[2] - s[2]], B1 = [b[0] + s[0], b[1] + s[1], b[2] + s[2]], ca = sg[3], cb = sg[4], al = sg[5], fl = sg[6] ? 2 : 1;
        for (const [pp, uu, cc, vv] of [[A0, -1, ca, -1], [A1, 1, ca, -1], [B1, 1, cb, 1], [A0, -1, ca, -1], [B1, 1, cb, 1], [B0, -1, cb, 1]]) {
          Pa.set(pp, k * 3);
          Na[k * 3] = uu;
          Na[k * 3 + 1] = vv;
          Na[k * 3 + 2] = fl;
          Ca[k * 4] = cc[0];
          Ca[k * 4 + 1] = cc[1];
          Ca[k * 4 + 2] = cc[2];
          Ca[k * 4 + 3] = al;
          k++;
        }
      }
      gl.bindVertexArray(T.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, T.pb);
      gl.bufferData(gl.ARRAY_BUFFER, Pa.subarray(0, k * 3), gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, T.nb);
      gl.bufferData(gl.ARRAY_BUFFER, Na.subarray(0, k * 3), gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, T.cb);
      gl.bufferData(gl.ARRAY_BUFFER, Ca.subarray(0, k * 4), gl.DYNAMIC_DRAW);
      geUse(T.prog, { ...U, uCore: E.core ?? 1.4, uHalo: E.halo ?? 1, uDayB: P.orbDay ?? 3, uGlow: P.orbGlow ?? 1, uCA: hex2lin(P.orbColA || '#ffffff') });
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.drawArrays(gl.TRIANGLES, 0, k);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    },
    orbNext(P, d) {
      const L = GE_ORBFX.map(e => e.name), i = L.indexOf(P.orbFx);
      P.orbFx = L[((i < 0 ? -1 : i) + d + L.length) % L.length];
      if (typeof refresh === 'function') {
        refresh(['orbFx']);
        save();
      }
    },
    orbTick(dt, P) {
      if (P.orbCycle > 0 && P.orbFx !== GE_ORBFX_OFF) {
        this.orbCT = (this.orbCT || 0) + dt;
        if (this.orbCT >= P.orbCycle) {
          this.orbCT = 0;
          this.G.orbNext(P, 1);
        }
      }
      /* once per browser: give saved settings the bloom and god rays the engine now ships with (new visitors get them from the defaults) */
      if (!this._pm) {
        this._pm = 1;
        try {
          if (!localStorage.getItem('ge_post_v63')) {
            localStorage.setItem('ge_post_v63', '1');
            const S = state.game_engine.post;
            S.bloom = Math.max(S.bloom, .5);
            S.bloomThresh = Math.min(S.bloomThresh, 1.35);
            if (!(S.rays > 0)) {
              S.rays = .15;
              S.raySamples = 40;
            }
            refresh(['bloom', 'bloomThresh', 'rays', 'raySamples'], 'post.');
            save();
          }
        }
        catch (e) { }
      }
    }
  } });
CREDITS[0][1].push(['Game Engine effect viewer', 'Surface versions of FX Lab effects (energy shield, Fire Orb Shield, Vortex Shield, Chroma Lightning, Lava Flow, Magma, Reflect, Volumetric Light, Glitch Art, Dissolve, Will-o\'-the-wisp, Pigment Clouds, Glow Cube, Glass Caustics, Tesseract, Hollow, Fibonacci Strands, the Mirage card, Melt, Tension, Neural Sphere, Bolt, Plasma Globe, Fire Orb Shield, Shatter, Gravity Well, Stencil Worlds Cube) and a static cube-map mirror, shown one at a time on shared floating shapes (sphere, cube, card, torus, knot). Written for FX Lab; inspired by the original examples, no code copied from the Codevember sources.', '', 'Game Engine']);
Predator.step('effects', 'effect object', function (dt, t, P) {
  this.orbTick(dt, P);
}, 90);
Predator.keep('effects', ['orbET', 'orbA', 'orbCT', 'orbS']);
Predator.freshIf('effects', function () {
  this.orbET = 0;
  this.orbA = 0;
  this.orbCT = 0;
  this.orbS = null;
});
