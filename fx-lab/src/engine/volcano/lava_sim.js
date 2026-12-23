/* =====================================================================
   Predator Engine · volcano · the lava (volcano/lava_sim.js): class LavaSim. From the user's volcano-lavaflow-ocean demo (src/volcano/lava_sim.js). v198.
   Changed here: any square of any island (cells: how many terrain cells it covers), and lakes and rivers quench it too (the bed's second channel holds the water's level).
   A height-field flow of molten rock on the GPU, over a square of the island.
   Each cell holds: molten thickness (m), core temperature, solid rock laid down (m), age of the skin; and: velocity, skin temperature, steam.
   Temperature runs 0..1: 1 = fresh from the vent (about 1150 C), .62 = it stops flowing, 0 = cold.
   A step is two passes:
   flux     how much runs to each of the four neighbours, with momentum. Lava is a Bingham fluid: it moves only where thickness x slope beats its yield
        strength, then as thickness squared x slope / viscosity. Both rise steeply as it cools, so edges stall first and build levees, and the middle keeps its channel.
   update   sums what came and went (thickness and heat are carried together, so none is lost), then cools it: the skin fast, the core slowly and the slower the
        thicker; under water both are quenched and give off steam. Below the freezing point molten turns to solid and the ground is that much higher:
        the flow blocks itself, spills over and finds new ways, and in the sea it builds new land.
   Extra passes: display (smoothed copies the surface is drawn from), probe (32 x 32 sums read back without stalling: where it steams and glows),
   land (the new rock on the terrain grid, read back for the engine's own ground).
   The rock itself crumbles where it gets too steep, so it builds a cone and a delta, not towers.
   Cost: 384 x 384 cells (256 x 256 on low tiers), two steps a frame.
   ===================================================================== */
const LAVA_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uB,uS,uV,uF; uniform float uDt,uDx;
vec4 T4(sampler2D t,ivec2 p){ return texelFetch(t,p,0); }`;
/* flow through the four sides of a cell, with momentum: each side keeps last step's flow, the slope of the surface speeds it up, thickness and heat decide the
   drag. The drag is solved implicitly, so deep fast lava stays stable and settles at the same speed as slow viscous flow (thickness squared x slope / viscosity) */
const LAVA_FLUX = LAVA_HEAD + `
layout(location=0) out vec4 o0; uniform float uRun;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), n=textureSize(uS,0); vec4 s=T4(uS,p), was=T4(uF,p); float h=s.x;
  if(h<1e-4){ o0=vec4(0.); return; }
  float z=T4(uB,p).x+s.z+h, T=s.y;
  float mu=exp(-5.5*max(1.-T,0.))*uRun, ty=mix(.75,.006,smoothstep(.6,.9,T));
  float drag=9.8/(8.*max(mu,1e-4)*h*h)+.8, push=9.8*uDt*uDt/uDx, cap=min(14.*uDt/uDx,.3)*h;
  vec4 f; const ivec2 D[4]=ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1));
  for(int i=0;i<4;i++){ ivec2 q=p+D[i]; f[i]=0.; if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,n))) continue;
    vec4 a=T4(uS,q); float hs=h*(z-(T4(uB,q).x+a.z+a.x))/uDx; hs=hs>0.?max(hs-ty,0.):hs;
    f[i]=clamp((was[i]+push*hs)/(1.+drag*uDt),0.,cap); }
  float sum=f.x+f.y+f.z+f.w; if(sum>.9*h) f*=.9*h/sum; o0=f;
}`;
const LAVA_UPD = LAVA_HEAD + `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform vec4 uVent; uniform vec2 uOrg; uniform float uRate,uCool,uTime,uTide,uFill,uLake;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); vec4 s=T4(uS,p), v=T4(uV,p), f=T4(uF,p);
  ivec2 X=ivec2(1,0), Z=ivec2(0,1), n=textureSize(uS,0)-1;
  ivec2 a=max(p-X,ivec2(0)), b=min(p+X,n), c=max(p-Z,ivec2(0)), d=min(p+Z,n);
  vec4 in4=vec4(p.x>0?T4(uF,a).x:0.,p.x<n.x?T4(uF,b).y:0.,p.y>0?T4(uF,c).z:0.,p.y<n.y?T4(uF,d).w:0.);
  vec4 sa=T4(uS,a), sb=T4(uS,b), sc=T4(uS,c), sd=T4(uS,d);
  float keep=max(s.x-(f.x+f.y+f.z+f.w),0.), inn=in4.x+in4.y+in4.z+in4.w, h=keep+inn, T=s.y, K=v.z, age=s.w, y0=T4(uB,p).x;
  if(inn>1e-6){ float base=keep;
    T=(T*base+dot(in4,vec4(sa.y,sb.y,sc.y,sd.y)))/max(base+inn,1e-5);
    K=(K*base+dot(in4,vec4(T4(uV,a).z,T4(uV,b).z,T4(uV,c).z,T4(uV,d).z)))/max(base+inn,1e-5);
    age*=max(1.-inn/max(h,.02)*2.,0.); }
  vec2 vel=vec2(f.x-f.y+in4.x-in4.y,f.z-f.w+in4.z-in4.w)*.5/uDt*uDx/max(h,.2); vel=mix(v.xy,vel,.12); if(h<.02) vel*=.9;
  /* the vent */
  vec2 w=uOrg+(vec2(p)+.5)*uDx; float dv=distance(w,uVent.xy);
  if(uFill>0.&&dv<uVent.w){ float want=max(uFill-(y0+s.z),0.); if(want>h){ h=want; T=1.; K=.9; } }
  if(dv<uVent.z){ /* the vent pushes against the lava on top of it: it holds back when that stands well above the lava round it */
    int r=int(18./uDx); float lv=0.; for(int i=0;i<4;i++){ ivec2 q=clamp(p+(i<2?X:Z)*(i%2==0?r:-r),ivec2(0),n); vec4 e=T4(uS,q); lv+=.25*(T4(uB,q).x+e.x+e.z); }
    h+=uRate*uDt*(1.-smoothstep(3.,7.,y0+s.z+h-max(lv,uLake))); T=mix(T,1.,.2); K=mix(K,1.,.05); age=0.; }
  float sp=length(vel), top=y0+s.z+h, cool=uCool*uDt;
  /* skin: loses heat fast, is torn open and renewed from below where it moves */
  if(h>.005){ K-=cool*(.085*K*K*K*K+.06*K); K+=(T-K)*uDt*(.011+.065*min(sp,4.5)); T-=cool*.0042*(.25+.75*K)/max(h,.22); }
  else { K-=cool*.05*K; T=min(T,K+.25); T-=cool*.03*T; }
  /* the sea: a wave line that comes and goes */
  float wl=T4(uB,p).y, open=step(abs(wl),.01), sea=wl+(uTide+.28*sin(uTime*1.1+w.x*.09+w.y*.05)+.16*sin(uTime*1.9-w.x*.17))*open;
  float under=smoothstep(.35,-.35,top-sea);
  float low=min(min(T4(uB,a).x+sa.z+sa.x,T4(uB,b).x+sb.z+sb.x),min(T4(uB,c).x+sc.z+sc.x,T4(uB,d).x+sd.z+sd.x));
  float edge=(1.-under)*smoothstep(.15,-.3,low-sea)*smoothstep(2.2,.2,top-sea), hot=K*smoothstep(.12,.4,K);
  float st=(under*1.+edge*.8)*hot*(.35+min(h,1.2)); K=mix(K,min(K,.04),1.-exp(-uDt*(2.6*under+.55*edge)));
  T-=uDt*(under*.075+edge*.012)/max(h,.3);
  T=clamp(T,0.,1.); K=clamp(K,0.,T+.02);
  /* a deep hot pool keeps its edge hot and melts back the rock there. Without this the thin edge chills and freezes as fast as the pool rises, and the pool
     dams itself in instead of running over */
  vec4 pool=smoothstep(vec4(.7),vec4(2.4),vec4(sa.x,sb.x,sc.x,sd.x))*vec4(sa.y,sb.y,sc.y,sd.y); float warm=max(max(pool.x,pool.y),max(pool.z,pool.w))*(1.-under);
  if(h>.0&&warm>T) T+=(warm-T)*min(uDt*2.5,1.);
  float melt=smoothstep(.8,.95,warm)*.12*uDt;
  /* freezing; a hot fast channel wears its bed a little, so it does not choke */
  float so=max(s.z-melt,0.), r=smoothstep(.72,.56,T)*(.35+1.6*under)+(h<.05&&T<.7?.2:0.), ds=min(h,r*uDt); h-=ds; so+=ds;
  if(h>.5&&T>.9&&so>0.) so=max(so-.006*uDt*min(sp,4.),0.);
  if(h<.004&&T<.72){ so+=h; h=0.; }   /* a thin film turns to rock only once it is cold: frozen while hot, the films at a lake's edge stacked up into a wall as high as the lake */
  /* rock does not stand in walls: a face steeper than about 50 degrees crumbles onto its neighbour. Both cells work out the same exchange, so none is lost */
  vec4 so4=vec4(sa.z,sb.z,sc.z,sd.z), df=vec4(T4(uB,a).x,T4(uB,b).x,T4(uB,c).x,T4(uB,d).x)+so4-(y0+s.z); vec4 st4=vec4(uDx*1.2);
  vec4 gain=min(max(df-st4,0.)*.08,so4*.05), loss=min(max(-df-st4,0.)*.08,vec4(s.z*.05)); so=max(so+dot(gain-loss,vec4(1.)),0.);
  if(any(lessThan(p,ivec2(2)))||any(greaterThan(p,n-2))) h=0.;   /* the edge of the square is open sea: what gets there is gone */
  age=min(age+uDt*(h>.05?.004+.02*(1.-K):.012),1.);
  o0=vec4(h,T,so,age); o1=vec4(vel,K,mix(v.w,st,.15));
}`;
const LAVA_DISP = LAVA_HEAD + `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec2 H(ivec2 p,ivec2 n){ p=clamp(p,ivec2(0),n); vec4 s=T4(uS,p); float o=s.x+s.z; return vec2(o,T4(uB,p).x+o); }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), n=textureSize(uS,0)-1; vec4 s=T4(uS,p), v=T4(uV,p);
  vec2 c=H(p,n), l=H(p+ivec2(-1,0),n), r=H(p+ivec2(1,0),n), d=H(p+ivec2(0,-1),n), u=H(p+ivec2(0,1),n), a=H(p+ivec2(-1,-1),n), b=H(p+ivec2(1,-1),n), e=H(p+ivec2(-1,1),n), g=H(p+ivec2(1,1),n);
  float off=c.x*.25+(l.x+r.x+d.x+u.x)*.125+(a.x+b.x+e.x+g.x)*.0625;
  vec2 gr=vec2((r.y-l.y)*2.+b.y+g.y-a.y-e.y,(u.y-d.y)*2.+e.y+g.y-a.y-b.y)/(8.*uDx);
  float hot=s.x>.01?s.y:s.y*.9;
  o0=vec4(off,v.z,hot,s.w); o1=vec4(gr,v.xy); }`;
const LAVA_PROBE = LAVA_HEAD + `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform float uK;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy)*int(uK); vec4 a=vec4(0.), b=vec4(0.);
  for(int j=0;j<int(uK);j++) for(int i=0;i<int(uK);i++){ ivec2 p=q+ivec2(i,j); vec4 s=T4(uS,p), v=T4(uV,p); float y=T4(uB,p).x+s.x+s.z; vec2 c=vec2(i,j)+.5;
    a+=vec4(1.,c,y)*vec4(v.w); float g=v.z*v.z*v.z*v.z*smoothstep(.005,.1,s.x)*step(-.2,y); b+=vec4(1.,c,y)*vec4(g); }
  o0=vec4(a.x,a.yzw/max(a.x,1e-5)); o1=vec4(b.x,b.yzw/max(b.x,1e-5)); }`;
const LAVA_LAND = LAVA_HEAD + `
layout(location=0) out vec4 o0; uniform float uK;
void main(){ vec2 c=(gl_FragCoord.xy)*uK; float so=0., mo=0., w=0.; ivec2 n=textureSize(uS,0)-1;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec4 s=T4(uS,clamp(ivec2(floor(c+vec2(i,j)*uK*.33)),ivec2(0),n)); so+=s.z; mo+=s.x; w+=1.; }
  o0=vec4(so/w,mo/w,0.,1.); }`;
class LavaSim {
  constructor(n, size, x0, z0, cells) {
    Object.assign(this, { n, size, cells, x0, z0, dx: size / n, cur: 0, time: 0, steps: 0, acc: 0, fill: 0 });
    const S = [LAVA_FLUX, LAVA_UPD, LAVA_DISP, LAVA_PROBE, LAVA_LAND].map(f => geProgram(f));
    [this.pF, this.pU, this.pD, this.pP, this.pL] = S;
    this.bed = this.tex(n, n, FULL, gl.NEAREST);
    this.A = [0, 1].map(() => this.mrt(n, n, [FULL, FULL], gl.NEAREST));
    this.Fl = [0, 1].map(() => this.mrt(n, n, [FULL], gl.NEAREST));
    this.F = this.Fl[0];
    this.D = this.mrt(n, n, [HALF, HALF], gl.LINEAR);
    this.P = this.mrt(32, 32, [FULL, FULL], gl.NEAREST);
    this.L = this.mrt(cells, cells, [FULL], gl.NEAREST);
    this.rb = [];
  }
  tex(w, h, f, filt, data) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filt], [gl.TEXTURE_MAG_FILTER, filt], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, f.internal, w, h, 0, gl.RGBA, f.type, data || null);
    return t;
  }
  mrt(w, h, fm, filt) {
    const T = fm.map(f => this.tex(w, h, f, filt)), fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    T.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(T.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, w, h, T };
  }
  /* the ground under the flow, sampled from the engine's terrain grid the way the terrain mesh joins it up */
  /* first(x,z): lava already standing there at the start, [thickness, temperature, skin temperature] or null */
  reset(at, first, wet) {
    const n = this.n, B = new Float32Array(n * n * 4), h = this.h0 = new Float32Array(n * n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = this.x0 + (i + .5) * this.dx, z = this.z0 + (j + .5) * this.dx, c = j * n + i;
        B[c * 4] = h[c] = at(x, z);
        B[c * 4 + 1] = wet(x, z, h[c]);
      }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.bed);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, FULL.type, FULL.type === gl.FLOAT ? B : GP.toHalf(B));
    for (const a of [...this.A, ...this.Fl]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb);
      gl.viewport(0, 0, n, n);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    if (first) {
      const A = new Float32Array(n * n * 4), C = new Float32Array(n * n * 4);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const f = first(this.x0 + (i + .5) * this.dx, this.z0 + (j + .5) * this.dx), c = (j * n + i) * 4;
          if (f) {
            A[c] = f[0];
            A[c + 1] = f[1];
            C[c + 2] = f[2];
          }
        }
      [A, C].forEach((d, k) => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.A[this.cur].T[k]);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, FULL.type, FULL.type === gl.FLOAT ? d : GP.toHalf(d));
      });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.time = this.acc = this.steps = 0;
    this.rb.forEach(r => r.dead = true);
  }
  free() {
    for (const f of [...this.A, ...this.Fl, this.D, this.P, this.L]) {
      f.T.forEach(t => gl.deleteTexture(t));
      gl.deleteFramebuffer(f.fb);
    }
    gl.deleteTexture(this.bed);
    this.rb.forEach(r => {
      gl.deleteBuffer(r.pb);
      gl.deleteSync(r.s);
    });
    this.rb = [];
  }
  pass(P, uni, t) {
    geUse(P, uni);
    target(t);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  begin() {
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
  }
  /* o: {rate m/s over the vent disc, vent:[x,z,r], run, cool, tide} */
  step(k, dt, o) {
    this.begin();
    for (let i = 0; i < k; i++) {
      const a = this.A[this.cur], b = this.A[1 - this.cur], u = { uB: { tex: this.bed }, uS: { tex: a.T[0] }, uV: { tex: a.T[1] }, uDt: dt, uDx: this.dx };
      this.time += dt;
      const was = this.F;
      this.F = this.Fl[was === this.Fl[0] ? 1 : 0];
      this.pass(this.pF, { ...u, uF: { tex: was.T[0] }, uRun: o.run }, this.F);
      this.pass(this.pU, { ...u, uF: { tex: this.F.T[0] }, uVent: [o.vent[0], o.vent[1], o.vent[2], o.lakeR || 0], uLake: o.rim || 0, uFill: this.steps < 2 ? o.fill || 0 : 0, uOrg: [this.x0, this.z0], uRate: o.rate, uCool: o.cool, uTime: this.time, uTide: o.tide || 0 }, b);
      this.cur = 1 - this.cur;
      this.steps++;
    }
  }
  state() {
    return this.A[this.cur];
  }
  display() {
    this.begin();
    const a = this.state();
    this.pass(this.pD, { uB: { tex: this.bed }, uS: { tex: a.T[0] }, uV: { tex: a.T[1] }, uDx: this.dx }, this.D);
  }
  /* small results read back a frame or two later: no stall. cb(Float32Array[, second]) */
  read(kind, cb) {
    const a = this.state(), T = kind === 'land' ? this.L : this.P, k = this.n / T.w;
    if (this.rb.some(r => r.kind === kind && !r.done))
      return;
    this.begin();
    this.pass(kind === 'land' ? this.pL : this.pP, { uB: { tex: this.bed }, uS: { tex: a.T[0] }, uV: { tex: a.T[1] }, uDx: this.dx, uK: k }, T);
    const n = T.w * T.h * 4, by = n * 4, full = FULL.type === gl.FLOAT, pb = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, by * T.T.length, gl.STREAM_READ);
    T.T.forEach((_, i) => {
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
      gl.readPixels(0, 0, T.w, T.h, gl.RGBA, gl.FLOAT, by * i);
    });
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.rb.push({ kind, pb, n, m: T.T.length, cb, s: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), full });
    gl.flush();
  }
  poll() {
    for (const r of this.rb) {
      const st = gl.clientWaitSync(r.s, 0, 0);
      if (st !== gl.ALREADY_SIGNALED && st !== gl.CONDITION_SATISFIED)
        continue;
      const d = new Float32Array(r.n * r.m);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pb);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(r.pb);
      gl.deleteSync(r.s);
      r.done = true;
      if (!r.dead)
        r.cb(d.subarray(0, r.n), r.m > 1 ? d.subarray(r.n) : null);
    }
    this.rb = this.rb.filter(r => !r.done);
  }
}
