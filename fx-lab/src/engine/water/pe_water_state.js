/* =====================================================================
   Predator Engine · water system · ice and lava (water/pe_water_state.js): class WaterStateSystem (WaterState). v197.  @after engine/water/pe_water_near.js
   The same water mesh with another shader: lakes and rivers (and, if asked, the sea) freeze over or turn to lava.
   Ice     clear to milky by depth, cracks at three depths inside it, frost and blown snow, a broken white rim along the banks. What lands on it (stones, shots, rocks) cracks
       it: the push map (water/pe_water_push.js) keeps the damage, plates loosen round a hard hit and dark water shows between them. The player and balls stand on it.
   Lava    the skin of the volcano demo (repo volcano-lavaflow-ocean, src/volcano/lava_draw.js): plates and ropes carried by the flow, glow by temperature, brighter in the
       cracks; crusted at the banks, torn open where something lands. Its light goes to the emissive layer. Waterfalls turn with it: frozen, or molten.
   WaterState.mode(P) -> 0 water, 1 ice, 2 lava · WaterState.solidAt(x,z) the height to stand on, or -1e9 · WaterState.report()
   Settings (Water): waterState, waterStateSea, iceClear, iceSnow, lavaGlow. Command: state water|ice|lava.
   Budget: two 512 x 512 tiling textures made once, when first used; nothing while the water is water. With the sea included the mesh is drawn once, else twice.
   ===================================================================== */
const GE_WSTATES = ['Water', 'Ice', 'Lava'];
/* the skin's two textures (from the lava demo): r distance to the nearest crack, g height, b fine noise, a small cracks | rg slopes, b a, more noise */
const GE_SKIN_TILE = `#version 300 es
precision highp float; precision highp int; in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uT; uniform float uPass;
vec2 h2(ivec2 p,int P){ p=((p%P)+P)%P; uvec2 q=uvec2(p)*uvec2(1597334673u,3812015801u)+uint(P)*2798796415u; uint n=(q.x^q.y)*1597334673u; return vec2(n&65535u,(n>>16u)&65535u)/65535.; }
float vn(vec2 u,int P){ u*=float(P); ivec2 i=ivec2(floor(u)); vec2 f=fract(u); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h2(i,P).x,h2(i+ivec2(1,0),P).x,f.x),mix(h2(i+ivec2(0,1),P).x,h2(i+ivec2(1,1),P).x,f.x),f.y); }
float fb(vec2 u,int P,int n){ float a=.5,s=0.; for(int k=0;k<n;k++){ s+=a*vn(u,P); P*=2; a*=.5; } return s/(1.-pow(.5,float(n))); }
vec3 vor(vec2 u,int P){ u*=float(P); ivec2 i=ivec2(floor(u)); vec2 f=fract(u), mr=vec2(0.); float md=8.,e=8.,id=0.; ivec2 mg=ivec2(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 g=ivec2(x,y); vec2 r=vec2(g)+h2(i+g,P)*.86+.07-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; id=h2(i+g,P).y; } }
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ ivec2 g=mg+ivec2(x,y); vec2 r=vec2(g)+h2(i+g,P)*.86+.07-f; if(dot(mr-r,mr-r)>1e-5) e=min(e,dot(.5*(mr+r),normalize(r-mr))); } return vec3(sqrt(md),e,id); }
void main(){
  if(uPass<.5){ vec2 w=vec2(fb(vUv,6,4),fb(vUv+.37,6,4))-.5; vec3 v=vor(vUv+w*.12,9), v2=vor(vUv+w*.05+.5,26);
    float edge=clamp(v.y*2.2,0.,1.), rope=.5+.5*sin((vUv.y*14.+w.x*7.+w.y*4.)*6.2831853+v.z*20.), f=fb(vUv,16,5);
    float hgt=smoothstep(0.,.35,edge)*(.55+.25*v.z)+.16*rope*smoothstep(.1,.5,edge)+.3*(f-.5)+.10*smoothstep(0.,.3,v2.y);
    o0=vec4(edge,hgt,f,clamp(v2.y*2.4,0.,1.)); }
  else { vec2 e=1./vec2(textureSize(uT,0)); float l=texture(uT,vUv-vec2(e.x,0)).g,r=texture(uT,vUv+vec2(e.x,0)).g,d=texture(uT,vUv-vec2(0,e.y)).g,u=texture(uT,vUv+vec2(0,e.y)).g; o0=vec4(vec2(r-l,u-d)*2.+.5,fb(vUv+.2,5,5),fb(vUv+.7,12,5)); }
}`;
const GE_LAVA_COL = `
  /* glow by temperature: dull red, orange, yellow; the strength climbs far faster than the colour turns */
  vec3 lavaCol(float t){ float k=clamp(t,0.,1.1), k2=k*k; return vec3(1.,.02+.45*k2*k,.004+.16*k2*k2*k2)*(k2*k2*k*7.5)*smoothstep(.2,.42,k); }`;
/* what both start with: the water's own cut-outs (the near mesh's hole, falls, steep films), then the state's share of the water */
const GE_WST_HEAD = () => GE_HEAD + `in vec3 vP; in vec2 vQ; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_WAKE} ${GE_EMIT_GLSL} ${GE_LAVA_COL}
  uniform sampler2D uT,uW,uSh,uScene,uFallM,uSkA,uSkB; uniform samplerCube uSkyCube; uniform vec2 uRes; uniform vec4 uWNr,uWSt,uWSp; uniform float uWSteep; uniform vec3 uWCol;`;
const GE_WST_CUT = `if(dot(vP-uEye,uCamF)<.9) discard; vec3 gWn=cross(dFdx(vP),dFdy(vP)); vec2 uv=clamp(vP.xz/uS+.5,0.,1.); vec4 t=texture(uT,uv), w=texture(uW,uv), sh=texture(uSh,uv); float dW=vP.y-t.r; if(dW<0.) discard;
    if(uWNr.z>0.&&uWNr.w<.5){ vec2 nd=abs(vQ-uWNr.xy); if(max(nd.x,nd.y)<uWNr.z) discard; } if(texture(uFallM,uv).r>.5) discard; if(uWSteep>0.&&abs(gWn.y)<uWSteep*length(gWn)) discard; if(uWSt.y<.5&&t.a>.5) discard;
    float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist; vec2 suv=gl_FragCoord.xy/uRes; vec3 ng=normalize(gWn); if(ng.y<0.) ng=-ng; float hurt=geWk(vQ).w; bool und=uEye.y<vP.y-.01;`;
const GE_ICE_FS = () => GE_WST_HEAD() + `
  /* a crack at a depth inside the ice: seen through the surface, so it slides as the eye moves; few and long, not a net */
  float crk(vec2 p,float w,float few){ vec4 s=texture(uSkA,p*.021), k=texture(uSkA,p*.0067+.31); return (1.-smoothstep(0.,w,s.r))*smoothstep(few,few+.16,k.b); }
  void main(){ ${GE_WST_CUT}
    vec4 a=texture(uSkA,vP.xz*.11), b=texture(uSkB,vP.xz*.11), A=texture(uSkA,vP.xz*.017), B=texture(uSkB,vP.xz*.017); float near=1.-smoothstep(30.,140.,dist);
    /* what has hit it: plates of about a metre come loose, cracks run out from there */
    float hit=clamp(hurt,0.,2.); vec4 pl=texture(uSkA,vP.xz*.075+.2); float loose=smoothstep(.55,1.1,hit), gap=(1.-smoothstep(0.,.03+.16*loose,pl.r))*smoothstep(.12,.4,hit), rimH=(1.-smoothstep(.05,.3,pl.r))*smoothstep(.3,.7,hit), fine=(1.-smoothstep(0.,.10,texture(uSkA,vP.xz*.19).r))*smoothstep(.04,.25,hit);
    vec2 bump=(b.xy-.5)*.35*near+(B.xy-.5)*.5; vec3 n=normalize(mix(vec3(0.,1.,0.),ng,.6)+vec3(-bump.x*.35,0.,-bump.y*.35)); n=normalize(n+vec3(texture(uSkB,vP.xz*.075+.2).x-.5,0.,texture(uSkB,vP.xz*.075+.2).y-.5)*loose*1.1);
    vec3 rv=refract(V,vec3(0.,1.,0.),.76); vec2 sl=rv.xz/max(-rv.y,.25); float th=min(dW,.9);
    float c0=crk(vP.xz,.05,.40), c1=crk(vP.xz*1.3+sl*.14*step(.14,dW)+7.,.07,.42), c2=crk(vP.xz*1.7+sl*min(th,.4)+19.,.10,.38), c3=crk(vP.xz*.8+sl*th+31.,.16,.42);
    float bub=smoothstep(.62,.8,texture(uSkB,(vP.xz+sl*th*.6)*.23).a)*near;
    vec4 sc=texture(uScene,suv+n.xz*.03); if(sc.a<dist) sc=texture(uScene,suv); float thick=clamp(sc.a-dist,0.,30.); vec3 T=exp(-thick*vec3(.9,.28,.2)*(1.4-.9*uWSp.x));
    int ci; float shd=geShadow(vP,vec3(0.,1.,0.),ci), nl=max(dot(n,uSunL),0.); vec3 Li=uSunC*(.12+.5*nl)*shd+mix(uAmbG,uAmbS,.9), Lw=uSunC*nl*shd+mix(uAmbG,uAmbS,n.y*.5+.5);
    float milk=clamp((1.-uWSp.x)*(.22+1.3*(A.b-.42))+.05+.24*c3+.24*c2+.35*bub,0.,1.);
    vec3 deep=sc.rgb*T+vec3(.018,.085,.12)*Li*uExp*(1.-T.g), ice=vec3(.52,.74,.84)*Li*uExp*.62, col=mix(deep,ice,milk);
    col=mix(col,vec3(.86,.95,1.)*Li*uExp*.95,clamp(c1*.55+c0*.85,0.,1.));
    /* the rim: the ice breaks against the bank into white, upended pieces */
    float rw=.12+.5*texture(uSkA,vP.xz*.045+.4).b, rim=(1.-smoothstep(rw*.35,rw,dW))*(1.-smoothstep(.70,.93,sh.r-.25*(a.b-.5))), rp=1.-smoothstep(0.,.22,a.r);
    vec3 wht=vec3(.84,.90,.95)*Lw*uExp*.8*(.72+.4*a.g); col=mix(col,wht*(1.-.45*rp),rim*.9);
    /* snow blown over it, lying in drifts; none where it is smashed */
    float sn=smoothstep(.70-.42*uWSp.y,.80-.42*uWSp.y,A.b*.6+B.b*.35+a.b*.14)*(1.-smoothstep(.1,.4,hit))*step(.01,uWSp.y); col=mix(col,vec3(.86,.89,.94)*Lw*uExp*.85*(.86+.28*a.b),sn*.95);
    col=mix(col,vec3(.90,.96,1.)*Li*uExp,clamp(fine*.8+rimH*.75,0.,1.)); col=mix(col,vec3(.012,.05,.07)*Li*uExp,gap*smoothstep(.35,.8,hit));
    float gls=(1.-sn)*(1.-rim*.8)*(1.-.7*rimH), F=(.03+.97*pow(1.-max(dot(n,-V),0.),5.))*gls; vec3 R=reflect(V,n); R.y=abs(R.y)+.02; R=normalize(R);
    col=mix(col,textureLod(uSkyCube,R,1.+2.*A.b).rgb,F*.85); vec3 Hf=normalize(uSunL-V); float gg=pow(max(dot(n,Hf),0.),420.)*9.*gls*shd*max(uSunL.y*4.,0.)/(1.+4.*max(uSunL.y,0.)); vec3 gl=uSunC*uExp*gg; col+=gl+geSpot(vP,n)*uExp*mix(ice/max(Li*uExp,vec3(1e-3)),vec3(.8),sn)*.6;
    if(und){ float c=clamp(milk+c0*.6+c1*.5,0.,1.); col=uSunC*uExp*max(uSunL.y,0.)*shd*mix(vec3(.10,.34,.42),vec3(.35,.62,.70),1.-c)*.55+uAmbS*uExp*.2; col=mix(col,uSunC*uExp*max(uSunL.y,0.)*.9,gap*smoothstep(.35,.8,hit)); }
    geEm(und?vec3(0.):gl*.35,1.);
    o0=vec4(mix(texture(uScene,suv).rgb,und?col:geFog(col,V,dist),smoothstep(0.,.06,dW)),min(dist,4.9e4)); }`;
const GE_WLAVA_FS = () => GE_WST_HEAD() + `
  void main(){ ${GE_WST_CUT}
    /* the skin, carried by the flow: two samples take turns, so it never stretches. Rock flows far slower than water */
    vec2 vel=w.gb*.35*(1.-t.a)+vec2(.10,.06)*t.a; float sp=length(vel); vel*=min(1.,3./max(sp,1e-3)); const float TP=3.4; float f0=fract(uWSp.w/TP), f1=fract(uWSp.w/TP+.5), wm=abs(f0*2.-1.), mv=smoothstep(.02,.2,sp); vec2 s0=vel*(f0-.5)*TP*mv, s1=vel*(f1-.5)*TP*mv;
    vec2 u0=(vP.xz-s0)*.085, u1=(vP.xz-s1)*.085+vec2(.37,.61)*mv; wm*=mv; vec4 p=mix(texture(uSkA,u0),texture(uSkA,u1),wm), g=mix(texture(uSkB,u0),texture(uSkB,u1),wm);
    vec2 v0=(vP.xz-s0)*.021+.13, v1=(vP.xz-s1)*.021+vec2(.71,.23)*mv; vec4 P=mix(texture(uSkA,v0),texture(uSkA,v1),wm); vec2 G=mix(texture(uSkB,v0).xy,texture(uSkB,v1).xy,wm)-.5; float near=1.-smoothstep(60.,260.,dist);
    float drop=smoothstep(.12,.5,1.-ng.y), bank=1.-smoothstep(.05,1.1,dW+(P.b-.5)*.8), hit=clamp(hurt,0.,1.4), slow=.5+.5*sin(uTime*.07+P.b*9.);
    float skin=clamp(.36+.42*smoothstep(.1,1.4,sp)+.3*drop+.10*slow-.26*bank+.55*smoothstep(.1,.9,hit),0.,1.), age=clamp(.55*bank+.25*(1.-slow)-hit,0.,1.);
    float un=(p.b-.5)*.34+(P.b-.5)*.42, K=skin+un*smoothstep(.05,.5,skin)*(1.25-skin), open=(1.-.7*age);
    float c1=1.-smoothstep(.02,.10+.26*open,P.r), c2=(1.-smoothstep(0.,.08+.22*open,p.r))*(.45+.55*near), crack=max(c1,c2*.85)*open; K=max(K,crack*.97*(1.-.5*bank)); K-=.10*smoothstep(.3,.9,p.g)*(1.-smoothstep(.75,.95,skin));
    vec3 em=lavaCol(K)*uWSp.z; float rock=1.-smoothstep(.5,.85,K); vec2 bump=((g.xy-.5)*2.4*near+G*3.6)*(.35+.65*rock); vec3 n=normalize(mix(vec3(0.,1.,0.),ng,.8)+vec3(-bump.x,0.,-bump.y));
    float ao=mix(1.,.45+.55*smoothstep(.05,.7,p.g),.8)*mix(1.,.6+.4*smoothstep(0.,.5,P.g),.7); vec3 alb=mix(vec3(.030,.027,.027),vec3(.085,.078,.074),age*(.4+.6*g.b))*(.65+.7*p.b); alb=mix(alb,vec3(.05,.022,.012),smoothstep(.2,.45,skin)*.6);
    int ci; float sh1=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.), nv=max(dot(n,-V),0.); vec3 Hf=normalize(uSunL-V), amb=mix(uAmbG,uAmbS,n.y*.5+.5); float gl=mix(18.,60.,1.-age);
    vec3 c=alb*(uSunC*nl*sh1+amb*ao+geSpot(vP,n))+uSunC*sh1*nl*pow(max(dot(n,Hf),0.),gl)*(gl+8.)*.003*rock+amb*(.04+.5*pow(1.-nv,5.))*.4*ao*rock;
    if(und){ c=vec3(0.); em=lavaCol(.7)*uWSp.z; } vec3 L=(c+em)*uExp; float ed=smoothstep(0.,.05,dW); o0=vec4(mix(texture(uScene,suv).rgb,geFog(L,V,dist),ed),min(dist,4.9e4)); geEm(max(geFog(em*uExp,V,dist)-geFog(vec3(0.),V,dist),0.)*ed,1.); }`;
class WaterStateSystem extends PESystem {
  static key = 'waterState';
  static needs = ['water', 'terrain'];
  static uses = ['commands', 'waterNear', 'waterPush'];
  constructor() {
    super('water.state', { label: 'Water: frozen, or lava', file: 'water/pe_water_state.js', groups: ['Water'] });
    this.p = {};
    this.T = null;
    this.m = 0;
    this.sea = 0;
    this.flowT = 0;
  }
  init(R) {
    this.R = R;
    Predator.uniforms('water.state', 2, X => this.uniforms(X.P));
    if (R.commands)
      R.commands.on('state', s => GE.set({ waterState: GE_WSTATES.find(v => v.toLowerCase() === String(s).toLowerCase()) || GE_WSTATES[0] }), 'state water|ice|lava: what the lakes and rivers are');
    Predator.freshIf('water.state', () => {
      this.flowT = 0;
    });
  }
  /* 0 water, 1 ice, 2 lava: this frame */
  now() {
    return this.m;
  }
  mode(P) {
    return Math.max(0, GE_WSTATES.indexOf(P.waterState));
  }
  uniforms(P) {
    this.m = this.mode(P);
    this.sea = this.m && P.waterStateSea ? 1 : 0;
    if (this.m && !this.T)
      this.tiles();
    this.flowT += Math.min(this.R.core.lastDt || .016, .1);
    /* uWSt: the state, the sea too, how much the surface may heave (ice lies flat; lava swells a little) | uWSp: ice clear, snow, lava glow, the lava's clock */
    const U = { uWSt: [this.m, this.sea, this.m === 1 ? 0 : 1, this.m && this.sea ? (this.m === 1 ? 0 : .3) : 1], uWSp: [P.iceClear ?? .55, P.iceSnow ?? .2, P.lavaGlow ?? 1, this.flowT] };
    if (this.m)
      Object.assign(U, { uSkA: { tex: this.T[0] }, uSkB: { tex: this.T[1] } });
    return U;
  }
  tiles() {
    const n = 512, fb = gl.createFramebuffer(), af = gl.getExtension('EXT_texture_filter_anisotropic'), p = geProgram(GE_SKIN_TILE), was = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT), mk = () => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, n, n);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    const T = this.T = [mk(), mk()];
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    T.forEach((t, i) => {
      geUse(p, { uT: { tex: T[0] }, uPass: i });
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (!i) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, null); /* not read while it is drawn into */
      }
      gl.viewport(0, 0, n, n);
      gl.bindVertexArray(quadVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (af)
        gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, was);
    gl.viewport(vp[0], vp[1], vp[2], vp[3]);
    gl.deleteFramebuffer(fb);
  }
  /* the frozen or molten part of the water, right after the mesh was drawn for the part that is still water (render.js) */
  draw(P, uni, grid, near, bind) {
    if (!this.m)
      return;
    let p = this.p[this.m];
    if (!p) {
      p = this.p[this.m] = geProgram(this.m === 1 ? GE_ICE_FS() : GE_WLAVA_FS(), GE_WVS);
      p._tag = 'water ' + GE_WSTATES[this.m].toLowerCase();
    }
    geUse(p, uni);
    bind(p);
    gl.bindVertexArray(emptyVAO);
    grid();
    if (near)
      this.R.waterNear.draw(p, uni, bind);
  }
  /* ice bears weight: the height to stand on at a place, or -1e9 */
  solidAt(x, z) {
    if (this.m !== 1)
      return -1e9;
    const w = this.R.water.stillWaterAt(x, z), h = this.R.terrain.heightAt(x, z);
    return w > h + .03 && (this.sea || w > .02 || !this.R.water.seaBase) ? w : -1e9;
  }
  /* something hard lands on the ice: the push map keeps the damage */
  struck(x, z, r, v, dt) {
    const Z = this.R.waterPush;
    if (Z && v > 1.5)
      Z.hit(x, z, { r: Math.max(.5, r * 2 + v * .07), foam: Math.min(v * 1.6 * (.4 + r), 22) });
  }
  report() {
    return { state: GE_WSTATES[this.m], sea: !!this.sea };
  }
  line() {
    return this.m ? `water state: ${GE_WSTATES[this.m].toLowerCase()}${this.sea ? ', the sea too' : ', lakes and rivers'}` : 'water state: water';
  }
}
Predator.auto(WaterStateSystem, 'WaterState');
Object.assign(GameEngine.schema.Water, { waterState: { v: GE_WSTATES[0], options: GE_WSTATES, label: 'Lakes and rivers are' }, waterStateSea: { v: false, label: 'The sea too (with the old sea surface)', when: P => P.waterState && P.waterState !== GE_WSTATES[0] },
  iceClear: { v: .55, min: 0, max: 1, step: .05, label: 'Ice: how clear', when: P => P.waterState === GE_WSTATES[1] }, iceSnow: { v: .2, min: 0, max: 1, step: .05, label: 'Ice: snow on it', when: P => P.waterState === GE_WSTATES[1] },
  lavaGlow: { v: 1, min: .2, max: 3, step: .1, label: 'Lava: glow', when: P => P.waterState === GE_WSTATES[2] } });
