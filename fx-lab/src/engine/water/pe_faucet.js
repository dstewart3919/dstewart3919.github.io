/* =====================================================================
   Predator Engine · water system · taps and jets (water/pe_faucet.js): class FaucetSystem (Faucets). v197.  @after engine/water/pe_water_state.js
   A pipe that pours: the water leaves its mouth, falls in an arc (a mesh bent along the real path of falling water, thinning as it speeds up and breaking into drops low
   down) and lands. In water it pushes rings and makes foam (water/pe_water_push.js); on ground it wets it and splashes. Any number up to 16, drawn in two instanced calls.
   Faucets.add({at:[x,y,z], yaw, speed, r, flow, pipe}) -> id · Faucets.remove(id) · Faucets.clear() · Faucets.report()
     at the mouth · yaw where it points · speed m/s at the mouth · r radius of the mouth in m · flow 0..1 (it can be turned while it runs: Faucets.get(id).flow = .3) · pipe false hides it
   Settings (Water): faucetDemo (one tap pouring into the nearest lake). Commands: faucet [flow] puts one over the water in front of the camera, faucet off takes them all away.
   Budget: nothing without a tap. Each arc 24 x 8 cells, 40 drops.
   ===================================================================== */
const GE_FAUCET_MAX = 16;
const GE_FAUCET_VS = `#version 300 es
  precision highp float; precision highp int; uniform mat4 uVP; uniform vec4 uTA[${GE_FAUCET_MAX}],uTB[${GE_FAUCET_MAX}],uTC[${GE_FAUCET_MAX}]; uniform float uTime,uPart; uniform vec3 uEye; ${GE_BEND}
  /* A mouth xyz, yaw | B speed, radius, fall time, flow | C ground at the landing, pipe on, seed, landed in water */
  out vec3 vP,vN; out vec4 vT; flat out int vK;
  float h1(float n){ return fract(sin(n*91.17)*43758.5453); }
  void main(){ int i=gl_InstanceID; vK=0; vec4 A,B,C; vec3 d,s; vec2 q;
    if(uPart>.5){ int k=i/40, j=i-k*40; A=uTA[k]; B=uTB[k]; C=uTC[k]; d=vec3(sin(A.w),0.,cos(A.w)); s=vec3(d.z,0.,-d.x); q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;   /* drops: torn off the arc, and thrown up where it lands */
      float r=float(j)+C.z*41., a=h1(r), b=h1(r+3.1), c=h1(r+7.7), life=j<22?B.z*1.02:.55, t=fract(uTime/life+a), sz=.012+.02*b; vec3 p,v;
      if(j<22){ float T=t*life; p=A.xyz+d*B.x*T*(.93+.14*c)+s*(b-.5)*.10*T*B.x*.5+vec3(0.,-4.905*T*T,0.); v=d*B.x+vec3(0.,-9.81*T,0.); sz*=smoothstep(.35,.7,t)*B.w; }
      else { float T=t*life, g=6.2832*c; vec3 L=A.xyz+d*B.x*B.z+vec3(0.,-4.905*B.z*B.z,0.); v=vec3(cos(g)*(.4+b),1.2+1.5*a,sin(g)*(.4+b)); p=L+v*T+vec3(0.,-4.905*T*T,0.); v.y-=9.81*T; sz*=.8*B.w*(1.-t); }
      vec3 V=normalize(p-uEye), vy=normalize(v-V*dot(v,V)+1e-4), vx=normalize(cross(V,vy)); p+=vx*q.x*sz+vy*q.y*sz*1.8; vP=p; vN=-V; vT=vec4(q,0.,1.); vK=1; gl_Position=sz<.002?vec4(0.,0.,-2.,1.):uVP*vec4(geBend(p),1.); return; }
    int k=i/32, row=i-k*32; A=uTA[k]; B=uTB[k]; C=uTC[k]; d=vec3(sin(A.w),0.,cos(A.w)); s=vec3(d.z,0.,-d.x);
    float a=float(gl_VertexID>>1)/8.*6.2831853; int e=gl_VertexID&1; vec2 cs=vec2(cos(a),sin(a));
    if(row<8){   /* the pipe: up out of the ground, an elbow, the mouth, a lip round it */
      vK=2; float l=float(row+e)/8.; float up=.55, rr=B.y*1.35+.012+(l>.93?.012:0.); vec3 p, t; vec3 el=A.xyz-d*.42+vec3(0.,.0,0.);
      if(l<.375){ float u=l/.375; p=mix(el-vec3(0.,1.9,0.),el-vec3(0.,.16,0.),u); t=vec3(0.,1.,0.); } else if(l<.75){ float u=(l-.375)/.375*1.5708; p=el+vec3(0.,-.16,0.)+vec3(0.,sin(u)*.16,0.)+d*(1.-cos(u))*.16; t=normalize(vec3(0.,cos(u),0.)+d*sin(u)); } else { float u=(l-.75)/.25; p=el+d*(.16+u*.26); t=d; }
      vec3 nb=normalize(cross(s,t)); vN=s*cs.x+nb*cs.y; vP=p+vN*rr; vT=vec4(l,a,0.,1.); gl_Position=C.y<.5?vec4(0.,0.,-2.,1.):uVP*vec4(geBend(vP),1.); return; }
    float l=float(row-8+e)/24., T=l*B.z, sp0=max(B.x,.2), vy=9.81*T, sp=sqrt(sp0*sp0+vy*vy), r=B.y*sqrt(sp0/sp)*sqrt(max(B.w,.02));   /* the same water every second through a smaller hole: thinner as it speeds up */
    r*=1.+.10*sin(l*38.-uTime*21.+C.z*5.)*smoothstep(.2,1.,l)+.10*sin(a*3.+l*17.-uTime*9.); vec3 c=A.xyz+d*B.x*T+vec3(0.,-4.905*T*T,0.); c+=s*sin(l*9.-uTime*7.+C.z)*.012*l;
    vec3 t=normalize(d*sp0+vec3(0.,-vy,0.)), nb=normalize(cross(s,t)); vN=s*cs.x+nb*cs.y; vP=c+vN*r; vT=vec4(l,a,T,B.w); gl_Position=B.w<.02?vec4(0.,0.,-2.,1.):uVP*vec4(geBend(vP),1.); }`;
const GE_FAUCET_FS = () => GE_HEAD + `in vec3 vP,vN; in vec4 vT; flat in int vK; layout(location=0) out vec4 o0; ${GE_COMMON} uniform samplerCube uSkyCube; uniform sampler2D uScene; uniform vec2 uRes; uniform vec4 uWSt;
  void main(){ float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, n=normalize(vN); vec2 suv=gl_FragCoord.xy/uRes; int ci; float sh=geShadow(vP,n,ci); vec3 amb=mix(uAmbG,uAmbS,n.y*.5+.5), Hf=normalize(uSunL-V), c; float a=1.;
    if(vK==2){ float nl=max(dot(n,uSunL),0.); vec3 alb=vec3(.36,.25,.14)*(.75+.5*noise(vP*9.)); alb=mix(alb,vec3(.16,.33,.27),smoothstep(.52,.72,noise(vP*4.+3.))*.7); vec3 R=reflect(V,n); c=alb*(uSunC*nl*sh+amb+geSpot(vP,n))+textureLod(uSkyCube,R,3.5).rgb/max(uExp,.01)*alb*.7+uSunC*sh*nl*pow(max(dot(n,Hf),0.),60.)*1.2*alb*3.; c*=uExp; }
    else { vec3 w=uSunC*(.25+.5*sh)*.5+amb; float F=.03+.97*pow(1.-max(dot(n,-V),0.),4.); vec3 R=reflect(V,n); R.y=abs(R.y);
      if(vK==1){ a=(1.-smoothstep(.5,1.,length(vT.xy)))*.75; c=w*uExp*1.1; }
      else { float br=smoothstep(.35,1.,vT.x)*smoothstep(.35,.75,noise(vec3(vT.y*2.,vT.x*14.-uTime*16.,3.))); vec4 sc=texture(uScene,suv+n.xz*.035); c=mix(sc.rgb*vec3(.86,.96,.97),textureLod(uSkyCube,R,1.).rgb,F); c=mix(c,w*uExp*1.05,br*.8+.06); a=1.-.55*br*smoothstep(.75,1.,vT.x); }
      c+=uSunC*uExp*sh*pow(max(dot(n,Hf),0.),180.)*4.; }
    if(uWSt.x>1.5&&vK<2) c=vec3(1.,.32,.05)*3.*uExp; else if(uWSt.x>.5&&vK<2) c=mix(c,vec3(.75,.9,1.)*(uSunC*.4*sh+amb)*uExp,.6);
    c=geFog(c,V,dist); o0=vec4(c*a,a); }`;
class FaucetSystem extends PESystem {
  static key = 'faucets';
  static needs = ['water', 'terrain', 'frame'];
  static uses = ['commands', 'waterPush', 'waterState', 'groundstate', 'events', 'camera'];
  constructor() {
    super('water.faucets', { label: 'Water: taps and jets', file: 'water/pe_faucet.js', groups: ['Water'] });
    this.L = [];
    this.id = 0;
    this.demo = 0;
    this.gen = -1;
    this.A = new Float32Array(GE_FAUCET_MAX * 4);
    this.B = new Float32Array(GE_FAUCET_MAX * 4);
    this.C = new Float32Array(GE_FAUCET_MAX * 4);
  }
  init(R) {
    this.R = R;
    Predator.step('water.faucets', 'taps: where each one lands, and what that does', (dt, t, P) => this.step(dt, t, P), 97);
    Predator.define({ passFaucets(X) {
        const S = Predator.R.faucets;
        if (S && S.L.length && X.geoOn && X.fin)
          S.draw(X);
      } });
    Predator.pass({ fn: 'passFaucets', sys: 'water.faucets', label: 'taps', reads: 'P geoOn fin U', makes: '', at: 110.5 });
    if (R.commands)
      R.commands.on('faucet', a => {
        if (a === 'off')
          return this.clear();
        return this.here(a == null ? 1 : clamp(+a || 1, .05, 1));
      }, 'faucet [flow 0..1]: a tap pouring into the water in front of the camera; faucet off takes them away');
    Predator.freshIf('water.faucets', () => {
      this.clear();
      this.demo = 0;
    });
  }
  add(o) {
    if (this.L.length >= GE_FAUCET_MAX)
      return 0;
    const T = { id: ++this.id, at: o.at.slice(), yaw: o.yaw || 0, speed: o.speed ?? 1.8, r: o.r ?? .045, flow: o.flow ?? 1, pipe: o.pipe !== false, seed: this.id * .37 % 1, T: .5, wet: 0, next: 0, land: [0, 0, 0] };
    this.L.push(T);
    this.settle(T);
    return T.id;
  }
  get(id) {
    return this.L.find(t => t.id === id) || null;
  }
  remove(id) {
    this.L = this.L.filter(t => t.id !== id);
  }
  clear() {
    this.L.length = 0;
    return 'no taps';
  }
  /* the pipe stands at the bank and points at the water looked at */
  here(flow) {
    const Z = this.R.waterPush, c = Z ? Z.focus() : null, w = c ? this.R.water.stillWaterAt(c[0], c[1]) : -1e9;
    if (!(w > -1e6))
      return 'no water there';
    const e = this.R.frame.eye, yaw = Math.atan2(c[0] - e[0], c[1] - e[2]) + 1.2;
    return this.add({ at: [c[0], w + 1.15, c[1]], yaw, flow });
  }
  /* where the arc meets water or ground: the time it falls */
  settle(T) {
    const W = this.R.water, H = this.R.terrain, dx = Math.sin(T.yaw), dz = Math.cos(T.yaw);
    let t = .02;
    for (; t < 4; t += .02) {
      const x = T.at[0] + dx * T.speed * t, z = T.at[2] + dz * T.speed * t, y = T.at[1] - 4.905 * t * t, g = H.heightAt(x, z), w = W.stillWaterAt(x, z);
      if (y < Math.max(g, w)) {
        T.wet = w > g + .02 ? 1 : 0;
        T.land = [x, Math.max(g, w), z];
        break;
      }
    }
    T.T = t;
  }
  step(dt, t, P) {
    if (!!P.faucetDemo !== !!this.demo || (this.demo && this.gen !== this.R.terrain.genN)) {
      if (this.demo > 0)
        this.remove(this.demo);
      this.demo = 0;
      this.gen = this.R.terrain.genN;
      if (P.faucetDemo && this.R.terrain.heights)
        this.demo = this.atLake() || -1;
    }
    for (const T of this.L) {
      if (T.flow < .02 || (T.next -= dt) > 0)
        continue;
      T.next = .11;
      this.settle(T);
      const Z = this.R.waterPush, v = 9.81 * T.T;
      if (T.wet && Z)
        Z.hit(T.land[0] + (Math.sin(t * 37 + T.seed * 9) * .06), T.land[2] + Math.cos(t * 29 + T.seed * 5) * .06, { r: .3, push: Math.min(.05 * v * T.flow * (T.r / .045), .4), foam: Math.min(1.6 * v * T.flow, 9) });
      else if (this.R.groundstate && this.R.groundstate.wetBlob)
        this.R.groundstate.wetBlob(T.land, .9, .5 * T.flow);
    }
  }
  atLake() { /* the near bank of the deepest lake: walk from its middle until the water is shallow */
    const A = this.R.camera.bmAnchor('lake'), W = this.R.water, H = this.R.terrain;
    for (let k = 0; k < 12; k++) {
      const a = A.a + .7 + Math.PI + k * .5, x0 = Math.sin(a), z0 = Math.cos(a);
      for (let d = 1; d < 40; d += .5) {
        const x = A.x + x0 * d, z = A.z + z0 * d, w = W.stillWaterAt(x, z), dp = w - H.heightAt(x, z);
        if (!(w > -1e6))
          break;
        if (dp < .5)
          return this.add({ at: [x, w + 1.15, z], yaw: a + Math.PI });
      }
    }
    return 0;
  }
  draw(X) {
    const { P, U, RF } = X, g = X.g || this.R.frame.g, n = this.L.length;
    this.L.forEach((T, i) => {
      this.A.set([T.at[0], T.at[1], T.at[2], T.yaw], i * 4);
      this.B.set([T.speed, T.r, T.T, T.flow], i * 4);
      this.C.set([T.land[1], T.pipe ? 1 : 0, T.seed, T.wet], i * 4);
    });
    const p = this.p || (this.p = geProgramLater(GE_FAUCET_FS(), GE_FAUCET_VS, 'tap'));
    if (!geReady(p))
      return;
    target(X.buf.fin);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    geUse(p, { ...U, uScene: g.T[0], uRes: [X.w, X.h], uTime: this.R.core.time, uPart: 0 });
    gl.uniform4fv(p.u.uTA, this.A);
    gl.uniform4fv(p.u.uTB, this.B);
    gl.uniform4fv(p.u.uTC, this.C);
    (RF || FXR.refl).bindCube(p, 'uSkyCube', this.R.core.skyState.tex, 24);
    gl.bindVertexArray(emptyVAO);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 18, 32 * n);
    gl.depthMask(false);
    gl.uniform1f(p.u.uPart, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 40 * n);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(quadVAO);
  }
  report() {
    return { taps: this.L.length, list: this.L.map(T => ({ id: T.id, at: T.at.map(v => +v.toFixed(1)), lands: T.land.map(v => +v.toFixed(1)), inWater: !!T.wet, seconds: +T.T.toFixed(2) })) };
  }
  line() {
    return this.L.length ? `taps: ${this.L.length} running` : 'taps: none';
  }
}
GE_NOCACHE.uPart = 1;
Predator.auto(FaucetSystem, 'Faucets');
Object.assign(GameEngine.schema.Water, { faucetDemo: { v: false, label: 'A tap pouring into the lake' } });
