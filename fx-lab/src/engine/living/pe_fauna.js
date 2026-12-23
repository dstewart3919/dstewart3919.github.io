/* =====================================================================
   Predator Engine · living ecosystem (living/pe_fauna.js): class FaunaSystem (Fauna). One system for the life that moves around the world: gulls over the coast and
   the land by day (or paper planes), bats round the woods at dusk and at night, and schools of fish under the sea. Each flock follows a leader along a smooth,
   wandering loop; every animal trails the leader by its own delay and keeps its own offset, so the group streams and swirls like a real flock or school.
   All of it is worked out in the vertex shader from the time and the animal's number: no simulation on the CPU, one instanced draw per kind of animal.
   Spawned by time of day (birds by day, bats at dusk and at night), weather (fewer birds in rain, none in a storm), place (gulls over the coast, bats by the
   biggest forest, fish where the sea is deep enough, near the camera) and capped per tier. Settings: the Wildlife group.
   Fauna.report()   what is out now: kinds, counts, where
   Needs: tiers. Reaches the old engine object (R.engine) for the ground height, the bookmarks' named places and the frame. Draws into the scene before the water,
   so the sea refracts the fish and the under-water fog covers them. Cost: a few thousand small triangles; nothing when no animal is out.
   ===================================================================== */
const GEF_KINDS = { bird: 0, plane: 1, bat: 2, fish: 3 };
const GEF_VS = `#version 300 es
  precision highp float; precision highp int; uniform mat4 uVP; uniform float uTime; uniform vec4 uC,uP,uK;   /* uC = flock centre and loop radius; uP = loop speed, height range, spread, phase; uK = kind, count, size, wingbeats a second */
  ${GE_BEND} out vec3 vP; out vec3 vN; out float vShade, vTip;
  float fh(float n){ return fract(sin(n*12.9898+4.1414)*43758.5453); }
  /* the leader's loop round the centre: a wandering figure of eight that rises and dips */
  vec3 lead(float t){ float w=uP.x; return uC.xyz+vec3(cos(w*t)*uC.w+.35*uC.w*sin(w*t*2.3+uP.w), sin(w*t*1.7+uP.w)*uP.y, sin(w*t)*uC.w*.62+.3*uC.w*cos(w*t*1.4)); }
  void main(){ int id=gl_InstanceID, v=gl_VertexID; float s=float(id)+1., kind=uK.x, lag=fh(s)*2.6+fh(s+7.)*1.2, t=uTime-lag;
    vec3 p0=lead(t), p1=lead(t+.05), dir=normalize(p1-p0+1e-5);
    vec3 off=(vec3(fh(s+1.),fh(s+2.),fh(s+3.))-.5)*uP.z*vec3(1.,.5,1.); off+=vec3(sin(uTime*.7+s),sin(uTime*1.1+s*1.3)*.5,cos(uTime*.9+s*.7))*uP.z*.08;   /* its place in the group, drifting a little */
    if(kind>2.5) off.y=min(off.y,0.);
    vec3 pos=p0+off, rt=normalize(cross(dir,vec3(0.,1.,0.))+1e-5), up=cross(rt,dir); float sz=uK.z*(.8+.4*fh(s+5.));
    /* the body: 4 triangles. Birds and bats: a body and two flapping wings; paper planes: two folded wings, no flap; fish: a body and a tail that sways */
    float ph=uTime*uK.w*6.2832*(.9+.2*fh(s+9.))+s, fl=sin(ph); vec3 L;
    if(kind<2.5){ const vec3 B[12]=vec3[12](vec3(0.,0.,.6),vec3(-.08,0.,-.4),vec3(.08,0.,-.4), vec3(0.,0.,.6),vec3(.08,0.,-.4),vec3(0.,.02,-.3),
        vec3(-.08,0.,.15),vec3(-1.,0.,-.2),vec3(-.08,0.,-.25), vec3(.08,0.,.15),vec3(1.,0.,-.2),vec3(.08,0.,-.25));
      L=B[v]; if(v>=6){ float side=v<9?-1.:1., tip=abs(L.x)>.5?1.:0.; if(kind>.5&&kind<1.5){ L.y=abs(L.x)*.18; } else { float f=kind>1.5?fl*.9:fl*.7; L.y+=tip*f*.9; L.x*=1.-tip*abs(f)*.25; } } }
    else { const vec3 F[12]=vec3[12](vec3(0.,0.,.5),vec3(0.,.12,0.),vec3(0.,0.,-.35), vec3(0.,0.,.5),vec3(0.,0.,-.35),vec3(0.,-.1,0.),
        vec3(0.,0.,-.35),vec3(0.,.12,-.6),vec3(0.,-.12,-.6), vec3(0.,.05,.1),vec3(0.,0.,-.35),vec3(0.,-.05,.1));
      L=F[v]; L.x+=sin(ph*.5)*.12*(-L.z); }   /* the tail sways more than the head */
    vec3 wp=pos+(rt*L.x+up*L.y+dir*L.z)*sz; vP=wp; vN=normalize(up+rt*(L.x*.1)); vShade=fh(s+11.); vTip=kind<2.5?abs(L.x):0.;
    gl_Position=uVP*vec4(geBend(wp),1.); }`;
const GEF_FS = () => GE_HEAD + `in vec3 vP; in vec3 vN; in float vShade, vTip; layout(location=0) out vec4 o0; ${GE_COMMON} uniform vec4 uK; uniform vec3 uAlb;
  void main(){ float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, n=normalize(vN); if(dot(n,V)>0.) n=-n; int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.)*.8+.2;
    vec3 alb=uAlb*(.85+.3*vShade)*(uK.x<.5?1.-.7*smoothstep(.6,.95,vTip):1.), c=alb*(uSunC*nl*sh+mix(uAmbG,uAmbS,.6));
    if(uK.x>2.5){ vec3 H=normalize(uSunL-V); c+=uSunC*pow(max(dot(n,H),0.),40.)*.6*sh; }   /* fish: a silver glint */
    o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`;
/* animals out per kind, by tier */
const GEF_CAP = { 'Extra Low': [16, 12, 30], 'Low': [24, 16, 50], 'Medium': [36, 24, 80], 'High': [56, 32, 120], 'Extra High': [72, 40, 160], 'Super': [96, 48, 220] };
class FaunaSystem extends PESystem {
  static key = 'fauna';
  static needs = ['tiers', 'terrain', 'frame', 'water', 'lighting', 'camera'];
  static uses = ['log', 'commands']; /* asked for when they are there */
  constructor() {
    super('living.fauna', { label: 'Living ecosystem: birds, bats, fish', file: 'living/pe_fauna.js', groups: ['Wildlife'], isOn: P => (P.wildlife ?? 1) > 0 });
    this.prog = null;
    this.failed = '';
    this.out = [];
    this.drawn = 0;
  }
  init(R) {
    this.R = R;
    const F = this;
    Predator.define({ passFauna(X) {
        F.draw(this, X);
      } });
    Predator.pass({ fn: 'passFauna', sys: 'living.fauna', label: 'birds, bats, fish', reads: 'P g geoOn', makes: '', at: 105 });
    R.commands.on('fauna', () => this.report(), 'what animals are out');
    GE.fauna = () => this.report();
  }
  /* who is out this frame, and where */
  plan(G, P) {
    const k = P.wildlife ?? 1, out = [];
    if (!(k > 0) || !this.R.terrain.heights)
      return out;
    const cap = GEF_CAP[this.R.tiers.now] || GEF_CAP.Medium, se = this.R.frame.sunEl ?? .5, day = se > .02, dusk = se < .12;
    const wx = String(P.weather || 'Off'), storm = /Storm|Thunder|Hurricane/i.test(wx), rain = /Rain|Drizzle|Snow|Sleet|Monsoon/i.test(wx);
    const A = n => this.R.camera.bmAnchor ? this.R.camera.bmAnchor(n) : { x: 0, z: 0 }, gh = (x, z) => Math.max(this.R.terrain.heightAt(x, z), this.R.water.seaBase ? 0 : -1e9), eye = this.R.frame.eye || [0, 0, 0];
    if (day && !storm) {
      const n = Math.round(cap[0] * k * (rain ? .4 : 1)), kind = P.flock === GE_FLOCKS[1] ? GEF_KINDS.plane : GEF_KINDS.bird;
      const sh = A('shore');
      if (sh)
        out.push({ kind, n: Math.ceil(n * .6), c: [sh.x, gh(sh.x, sh.z) + 34, sh.z, 70], p: [.11, 9, 14, 1.3], size: kind === 1 ? .5 : .7, beat: kind === 1 ? 0 : 2.6, alb: kind === 1 ? [.9, .9, .86] : [.78, .78, .76] });
      const fx = Math.round(eye[0] / 120) * 120 + 60, fz = Math.round(eye[2] / 120) * 120 - 40;
      out.push({ kind, n: Math.floor(n * .4), c: [fx, gh(fx, fz) + 46, fz, 90], p: [.08, 12, 18, 4.1], size: kind === 1 ? .5 : .65, beat: kind === 1 ? 0 : 2.3, alb: kind === 1 ? [.9, .9, .86] : [.72, .72, .7] });
    }
    if (dusk && !storm) {
      const fo = A('forest');
      if (fo)
        out.push({ kind: GEF_KINDS.bat, n: Math.round(cap[1] * k), c: [fo.x, gh(fo.x, fo.z) + 18, fo.z, 28], p: [.42, 6, 10, 2.2], size: .32, beat: 9, alb: [.06, .05, .05] });
    }
    if (this.R.water.seaBase) {
      const cx = Math.round(eye[0] / 30) * 30, cz = Math.round(eye[2] / 30) * 30, bed = this.R.terrain.heightAt(cx, cz), wl = this.R.water.waterAt ? this.R.water.waterAt(cx, cz) : 0; /* a school round the nearest 30 m mark, where the sea is deep enough */
      if (bed < -5 && eye[1] < 12)
        out.push({ kind: GEF_KINDS.fish, n: Math.round(cap[2] * k), c: [cx, Math.max(bed + 2.5, Math.min(-2.5, bed * .4)), cz, 9], p: [.32, 1.2, 5, .7], size: .28, beat: 1.4, alb: [.55, .62, .7] });
    }
    return out;
  }
  draw(G, X) {
    const { P, g, geoOn, VP, U } = X;
    this.drawn = 0;
    if (!geoOn || !g || P.onWildlife === false)
      return;
    this.out = this.plan(G, P);
    if (!this.out.length)
      return;
    if (!this.prog && !this.failed) {
      try {
        this.prog = geProgram(GEF_FS(), GEF_VS);
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 500);
        if (this.R.log)
          this.R.log.add('wildlife shader', this.failed);
      }
    }
    if (!this.prog)
      return;
    target(g);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(emptyVAO);
    for (const f of this.out) {
      geUse(this.prog, { ...U, uVP: VP, uTime: this.R.core.time, uC: f.c, uP: f.p, uK: [f.kind, f.n, f.size, f.beat], uAlb: f.alb });
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, f.n);
      this.drawn += f.n;
    }
    gl.bindVertexArray(quadVAO);
    if (this.R.lighting.pm)
      this.R.lighting.pm('birds, bats, fish');
  }
  report() {
    return { out: this.out.map(f => ({ kind: Object.keys(GEF_KINDS)[f.kind], n: f.n, at: f.c.slice(0, 3).map(v => Math.round(v)) })), drawn: this.drawn, failed: this.failed };
  }
}
