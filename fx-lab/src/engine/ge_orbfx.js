/* GAME ENGINE — effect sphere: FX Lab's object effects, shown one at a time on a large floating sphere.
   ---------------------------------------------------------------------
   HOW TO ADD AN EFFECT   Push one entry onto GE_ORBFX:
       { name, from, blend, glsl }
     name   what the dropdown shows
     from   the FX Lab effect it comes from (for the credits and the index)
     blend  'opaque' (writes depth), 'alpha' (see-through, back faces drawn first), 'add' (pure light)
     glsl   one function:  vec4 fx(vec3 p, vec3 n, vec3 V, float t)
              p = the point on the unit sphere in the sphere's own (turning) space      n = world normal      V = view direction (eye to point)      t = seconds
            Return rgb = surface colour that the sun and sky light (only used when gLit > 0) and a = opacity.
            Set  gEm  to the light the surface gives off (HDR: above about 1.4 it blooms)  and  gLit  to how much of the returned colour is lit (0..1).
            Helpers: noise(vec3), fbm(vec3,int), skyC(dir,lod) = the static sky cube map, fres(n,V,power), hexEdge(vec2) = distance to the nearest hexagon edge,
                     tri(p) weights for laying a 2D pattern on from three sides, uSunL, uSunC.
   RULES   No latitude / longitude textures (they pinch at the poles): use 3D patterns in p, or a 2D pattern laid on from three sides. An angle round the axis is fine when the
           pattern repeats a whole number of times. One mesh, one call per pass. A program is compiled the first time its effect is shown, so unused effects cost nothing.
   ===================================================================== */
const GE_ORBFX_OFF='Off (plain material)';
const GE_ORBFX=[
  { name:'Chrome mirror (static cube map)', from:'FXR reflections (static cube map)', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 R=reflect(V,n); gEm=(R.y>0.?skyC(R,0.):skyC(vec3(R.x,-R.y,R.z),1.)*vec3(.3,.45,.55))*vec3(.94,.96,1.)+uSunC*pow(max(dot(R,uSunL),0.),700.)*10.;   /* below the horizon it sees the sea, which mirrors the sky */ return vec4(0.,0.,0.,1.); }` },
  { name:'Energy shield (hex cells)', from:'Rune Shield / shield studies', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 w=tri(p); float sc=4.5, d=hexEdge(p.zy*sc)*w.x+hexEdge(p.xz*sc)*w.y+hexEdge(p.xy*sc)*w.z, edge=1.-smoothstep(0.,.035,d), f=fres(n,V,2.5);
        float sweep=smoothstep(.93,1.,.5+.5*sin(dot(p,normalize(vec3(.3,1.,.2)))*5.-t*2.2)), cell=noise(floor(p*sc*.6)+floor(t*1.5)*7.3);   /* a band of light sweeps over the cells; single cells flicker */
        vec3 c=mix(vec3(.08,.45,1.),vec3(.5,.9,1.),f); gEm=c*(edge*(.9+2.5*sweep)+f*1.1+.2*step(.86,cell)*(1.-edge))*.7; return vec4(0.,0.,0.,clamp(edge*.6+f*.55+.03+.22*step(.86,cell),0.,1.)); }` },
  { name:'Fire orb', from:'Fire Orb Shield', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*2.4; q.y-=t*1.25; float f1=fbm(q+vec3(0.,0.,t*.2),4)/.94, f2=fbm(q*2.3+7.,3)/.875, h=p.y*.5+.5;
        float fl=smoothstep(.38+.3*h,.86,f1*.75+f2*.35+(1.-h)*.22), fr=fres(n,V,3.);   /* tongues of flame climb the shell: thick at the foot, breaking up toward the top */
        gEm=mix(vec3(1.7,.22,.02),vec3(3.,1.5,.3),fl)*fl*2.+vec3(1.5,.5,.12)*fr*1.3+vec3(.06,.012,0.); return vec4(0.,0.,0.,1.); }` },
  { name:'Vortex shield (ribbons)', from:'Vortex Shield', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float az=atan(p.z,p.x), el=asin(clamp(p.y,-1.,1.)), wp=fbm(p*2.2+vec3(0.,-t*.3,0.),3)/.875-.5, a=0., cr=0.;
        for(int i=0;i<2;i++){ float k=float(i), s=.5+.5*sin(3.*(az-el*(2.2+k*.8)-t*(1.1-k*.5))+wp*5.+k*2.1); a+=pow(s,3.)*(.7-.25*k); cr+=pow(s,24.); }   /* ribbons on helices that climb the ball: three to a turn, so there is no seam */
        float f=fres(n,V,2.); gEm=(mix(vec3(.12,.3,1.),vec3(.25,.7,1.),a)+vec3(.9,1.,1.)*cr*1.5)*(a*1.3+f*1.2+cr); return vec4(0.,0.,0.,clamp(a*.75+f*.6+cr,0.,1.)); }` },
  { name:'Magma (lit crust, glowing cracks)', from:'Lava Flow', blend:'opaque', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ vec3 q=p*3.; float cr=abs(fbm(q+fbm(q*1.7+t*.03,3),4)/.94-.5)*2., crack=1.-smoothstep(0.,.13+.05*sin(t*.7),cr);
        gLit=1.; gEm=mix(vec3(2.4,.5,.05),vec3(3.4,1.7,.4),crack)*crack*(1.4+.5*sin(t*1.3+q.x*2.)); return vec4(vec3(.05,.045,.04)*(.6+.8*fbm(q*5.,3)),1.); }` },
  { name:'Plasma lightning', from:'Chroma Lightning', blend:'alpha', glsl:`
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ float a=0.; vec3 q=p*2.; for(int i=0;i<3;i++){ float k=float(i), nz=fbm(q*(1.5+k)+vec3(0.,t*(.6+.3*k),k*7.),4)/.94; a+=.006/(abs(nz-.5)+.006)*(.6-.15*k); }   /* arcs run where a moving noise field crosses its middle value */
        a=min(a,3.); float f=fres(n,V,3.); gEm=mix(vec3(.5,.3,1.),vec3(.8,.9,1.2),min(a*.4,1.))*(a*1.1+f*.6)+vec3(.02,.01,.06); return vec4(0.,0.,0.,clamp(a*.5+f*.45+.04,0.,1.)); }` },
];
GameEngine.schema['Effect sphere'].orbFx.options=[GE_ORBFX_OFF,...GE_ORBFX.map(e=>e.name)];
Object.assign(GameEngine,{
  orbInit(){ const g=FXR.geo.sph(128,80), vao=gl.createVertexArray(); gl.bindVertexArray(vao); const nv=g.P.length/3, V=new Float32Array(nv*6); for(let i=0;i<nv;i++){ V[i*6]=g.P[i*3]; V[i*6+1]=g.P[i*3+1]; V[i*6+2]=g.P[i*3+2]; V[i*6+3]=g.N[i*3]; V[i*6+4]=g.N[i*3+1]; V[i*6+5]=g.N[i*3+2]; }
    const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,V,gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    const eb=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.I),gl.STATIC_DRAW); gl.bindVertexArray(quadVAO); this.orbG={vao,count:g.I.length,progs:{}}; },
  orbProg(i){ const G=this.orbG; if(G.progs[i]) return G.progs[i];
    return G.progs[i]=program(GE_HEAD+`in vec3 vW,vN,vL; layout(location=0) out vec4 o0; ${GE_COMMON} uniform samplerCube uSkyCube; uniform float uOrbT,uOpaque,uGlow,uSide; vec3 gEm=vec3(0.); float gLit=0.;
      vec3 skyC(vec3 d,float lod){ return textureLod(uSkyCube,d,lod).rgb; }
      float fres(vec3 n,vec3 V,float p){ return pow(1.-max(dot(n,-V),0.),p); }
      vec3 tri(vec3 p){ vec3 w=pow(abs(p),vec3(6.)); return w/(w.x+w.y+w.z); }
      float hexEdge(vec2 uv){ vec2 r=vec2(1.,1.7320508), h=r*.5, a=mod(uv,r)-h, b=mod(uv-h,r)-h, g=dot(a,a)<dot(b,b)?a:b; g=abs(g); return .5-max(dot(g,normalize(r)),g.x); }
      ${GE_ORBFX[i].glsl}
      void main(){ vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; bool nearWall=dot(n,V)<0.;
        /* which wall this is comes from the sphere's own outward normal, not from triangle winding: uSide 1 = the wall facing us, 0 = the far wall seen from inside (normal turned to face us) */
        if(nearWall!=(uSide>.5)) discard; if(!nearWall) n=-n; vec4 c=fx(normalize(vL),n,V,uOrbT); vec3 col=gEm*uGlow;
        if(gLit>0.){ int ci; float sh=geShadow(vW,n,ci); col+=c.rgb*(uSunC*max(dot(n,uSunL),0.)*sh+mix(uAmbG,uAmbS,n.y*.5+.5))*gLit; }
        o0=vec4(geFog(col*uExp,V,dist),uOpaque>.5?min(dist,4.9e4):c.a); }`,`#version 300 es
      precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform vec3 uC; uniform float uRad; uniform vec4 uQ; ${GE_BEND} out vec3 vW,vN,vL;
      vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
      void main(){ vec3 l=(aP-vec3(0.,.5,0.))*2.; vL=l; vW=uC+rot(uQ,l)*uRad; vN=rot(uQ,aN); gl_Position=uVP*vec4(geBend(vW),1.); }`); },
  /* drawn after the water, into the finished scene: see-through effects then sit over whatever is behind them, sea included */
  orbDraw(P,U){ const o=this.orb, i=GE_ORBFX.findIndex(e=>e.name===P.orbFx); if(!o||i<0) return; if(!this.orbG) this.orbInit(); const E=GE_ORBFX[i], pr=this.orbProg(i), G=this.orbG, sp=P.orbSpin??1;
    const a=(this.orbA=(this.orbA||0)+(this.lastDt||.016)*.07*sp)*1, q=[0,Math.sin(a*.5),0,Math.cos(a*.5)], opq=E.blend==='opaque';
    use(pr,{...U,uC:o.c,uRad:o.s,uQ:q,uOrbT:this.time,uOpaque:opq?1:0,uGlow:P.orbGlow??1}); FXR.refl.bindCube(pr,'uSkyCube',this.sky.tex,12); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(G.vao);
    gl.disable(gl.CULL_FACE); const side=v=>gl.uniform1f(pr.u.uSide,v);
    if(opq){ gl.disable(gl.BLEND); gl.depthMask(true); side(1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); }
    else { gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,E.blend==='add'?gl.ONE:gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
      side(0); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); side(1); gl.drawElements(gl.TRIANGLES,G.count,gl.UNSIGNED_SHORT,0); gl.disable(gl.BLEND); gl.depthMask(true); }   /* inside of the far wall first, then the near wall */
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(quadVAO); },
  orbNext(P,d){ const L=GE_ORBFX.map(e=>e.name), i=L.indexOf(P.orbFx); P.orbFx=L[((i<0?-1:i)+d+L.length)%L.length]; if(typeof refresh==='function'){ refresh(['orbFx']); save(); } },
  orbTick(dt,P){ if(P.orbCycle>0&&P.orbFx!==GE_ORBFX_OFF){ this.orbCT=(this.orbCT||0)+dt; if(this.orbCT>=P.orbCycle){ this.orbCT=0; this.orbNext(P,1); } }
    /* once per browser: give saved settings the bloom and god rays the engine now ships with (new visitors get them from the defaults) */
    if(!this._pm){ this._pm=1; try{ if(!localStorage.getItem('ge_post_v63')){ localStorage.setItem('ge_post_v63','1'); const S=state.game_engine.post; S.bloom=Math.max(S.bloom,.5); S.bloomThresh=Math.min(S.bloomThresh,1.35); if(!(S.rays>0)){ S.rays=.15; S.raySamples=40; } refresh(['bloom','bloomThresh','rays','raySamples'],'post.'); save(); } }catch(e){} } }
});
CREDITS[0][1].push(['Game Engine effect sphere','Surface versions of FX Lab object effects (energy shield, Fire Orb Shield, Vortex Shield, Lava Flow, Chroma Lightning) and a static cube-map mirror, shown one at a time on a floating sphere. Written for FX Lab.','','Game Engine']);
