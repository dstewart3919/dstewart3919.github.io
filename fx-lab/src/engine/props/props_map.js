/* =====================================================================
   Predator Engine · props · the props map (props/props_map.js): class PropsMapSystem (PropsMap). v181.
   A painting map like the plant and climate maps: one byte per grid cell for each of four kinds of prop, painted with the terrain editor's brush
   (tools "Paint props: benches / lamps / guard rails / buildings" and "Erase props", added to the v43 editor's tool list). The value is how likely a prop of
   that kind is there (0 none, half or more: wherever it fits).
   A placement pass reads the map and places props by rules, and runs again a moment after the brush stops or the land, roads or pads change:
   benches    on a jittered grid (spacing setting), each spot taken with the painted chance; never in water, on steep ground, on a road or a building pad,
        nor closer than the spacing to another prop; each one faces the nearest road or path (within reach), or looks downhill
   lamps      the same rules; they join the street lamps along the roads (lighting/street_lamps.js), so they switch on at dusk and give light the same way
   rails      guard rails along the roads where the ground drops away steeply beside them (setting), and along any road edge painted with rails; painted
        ground away from roads gets a fence along the slope's contour
   buildings  a simple house or hut on each building pad (G.pads, the pad tool), and on painted spots: a painted spot is first levelled with the pad tool
        (setting), so it becomes a pad too; small ones are huts with a steep roof
   Placement Fixed keeps every prop where it is when nothing changes; Random draws again each time the world changes (as the rocks and plants).
   Every prop carries the shared object flags (core/pe_objects.js, ObjFlags: static or dynamic, collidable or not, casts a shadow or not; settings in Objects),
   and the collidable ones are filed in the spatial index, layer 'streetprop', as turned boxes; the player and shots are pushed out of them (GE_COLLIDERS).
   Drawing: one instanced draw per kind (benches, rails, buildings; lamps are drawn by the street lamps), the shapes built in the vertex shader from
   gl_VertexID, written to the deferred layers like the rest of the solid world, and into the sun's shadow cascades (casters only: they are sorted first, so a
   kind's shadow draw is one call over the first instances). Dynamic props have their instances sent again each frame (a script may move them).
   Calls: GE.propsMap() (report), PropsMap.paint(kind,x,z,r,amount), PropsMap.clear(kind), command propsmap [reroll|clear].
   ===================================================================== */
const GEPM_KINDS = ['bench', 'lamp', 'rail', 'building'];
const GEPM_TOOLS = ['Paint props: benches', 'Paint props: lamps', 'Paint props: guard rails', 'Paint props: buildings', 'Erase props'];
for (const t of GEPM_TOOLS)
  if (!GE_TOOLS.includes(t))
    GE_TOOLS.push(t); /* the terrain editor's brush tools (the tool list is shared, so they are added at the end) */
const GEPM_VERTS = [144, 72, 90]; /* vertices per instance: bench (4 boxes), rail piece (beam and post), building (body, roof, gables, door) */
const GEPM_VS = `#version 300 es
  precision highp float; precision highp int; uniform mat4 uVP; uniform int uKind; layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; ${GE_BEND}
  out vec3 vP; out vec3 vN; out vec3 vL; out vec3 vLN; out vec3 vAlb; out float vM;
  const vec3 C[8]=vec3[8](vec3(-1,-1,-1),vec3(1,-1,-1),vec3(1,1,-1),vec3(-1,1,-1),vec3(-1,-1,1),vec3(1,-1,1),vec3(1,1,1),vec3(-1,1,1));
  const int I[36]=int[36](0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 3,7,6,3,6,2, 0,4,7,0,7,3, 1,2,6,1,6,5);
  const vec3 N[6]=vec3[6](vec3(0,0,-1),vec3(0,0,1),vec3(0,-1,0),vec3(0,1,0),vec3(-1,0,0),vec3(1,0,0));
  const vec3 WALL[4]=vec3[4](vec3(.62,.58,.50),vec3(.55,.40,.30),vec3(.70,.68,.62),vec3(.42,.36,.28));
  const vec3 ROOF[3]=vec3[3](vec3(.35,.12,.08),vec3(.20,.20,.22),vec3(.42,.34,.18));
  void main(){ int v=gl_VertexID; vec3 l, n, alb=vec3(.3); float m=0.; vec3 w; vec3 wn;
    if(uKind==0){   /* bench: seat, back, two iron legs; local +z faces the road */
      int b=v/36, k=v-b*36; vec3 c, h;
      if(b==0){ c=vec3(0.,.45,0.); h=vec3(.8,.035,.22); alb=vec3(.36,.22,.12); } else if(b==1){ c=vec3(0.,.76,-.2); h=vec3(.8,.17,.025); alb=vec3(.36,.22,.12); }
      else { c=vec3(b==2?-.68:.68,.2,0.); h=vec3(.035,.26,.21); alb=vec3(.05,.055,.06); m=4.; }
      l=c+C[I[k]]*h; n=N[k/6]; float cy=cos(aA.w), sy=sin(aA.w); w=aA.xyz+vec3(cy*l.x+sy*l.z,l.y,-sy*l.x+cy*l.z); wn=vec3(cy*n.x+sy*n.z,n.y,-sy*n.x+cy*n.z); }
    else if(uKind==1){   /* guard rail piece from aA.xyz to aB.xyz: a steel beam and a post at the start */
      int b=v/36, k=v-b*36; vec3 A=aA.xyz, B=aB.xyz, d=B-A; float L=max(length(d.xz),.01); vec2 t=d.xz/L; vec3 X=vec3(t.x,0.,t.y), Z=vec3(-t.y,0.,t.x);
      if(b==0){ l=vec3(.5,.66,0.)+C[I[k]]*vec3(.5,.11,.04); n=N[k/6]; w=vec3(A.x+d.x*l.x,mix(A.y,B.y,l.x)+l.y,A.z+d.z*l.x)+Z*l.z; alb=vec3(.55,.56,.57); m=4.; }
      else { l=vec3(0.,.15,-.07)+C[I[k]]*vec3(.06,.75,.05); n=N[k/6]; w=A+X*l.x+vec3(0.,l.y,0.)+Z*l.z; alb=vec3(.3,.3,.31); m=4.; }
      wn=X*n.x+vec3(0.,n.y,0.)+Z*n.z; }
    else {   /* building: aB = width, depth, wall height, roof height; aC = wall colour, roof colour, hut */
      float W=aB.x*.5, D=aB.y*.5, H=aB.z, R=aB.w, o=aC.z>.5?.55:.35; vec3 wc=WALL[int(aC.x)&3], rc=ROOF[int(aC.y)%3];
      if(v<36){ l=vec3(0.,(H-2.5)*.5,0.)+C[I[v]]*vec3(W,(H+2.5)*.5,D); n=N[v/6]; alb=wc; m=1.; }   /* body, its foot 2.5 m into the ground */
      else if(v<48){ int q=v-36, s=q/6, r=q-s*6; float sg=s==0?-1.:1.; int cc=r==0?0:r==1?1:r==2?2:r==3?0:r==4?2:3;   /* the two roof slopes, ridge along x */
        vec3 P0=vec3(-W-o,H-o*R/D,sg*(D+o)), P1=vec3(W+o,H-o*R/D,sg*(D+o)), P2=vec3(W+o,H+R,0.), P3=vec3(-W-o,H+R,0.);
        l=cc==0?P0:cc==1?P1:cc==2?P2:P3; n=normalize(vec3(0.,D,sg*R)); alb=rc; m=2.; }
      else if(v<54){ int q=v-48, s=q/3, r=q-s*3; float sx=s==0?-1.:1.; l=r==0?vec3(sx*W,H,-D):r==1?vec3(sx*W,H,D):vec3(sx*W,H+R,0.); n=vec3(sx,0.,0.); alb=wc; m=1.; }   /* gables */
      else { int k=v-54; l=vec3(0.,1.,D+.03)+C[I[k]]*vec3(.48,1.,.06); n=N[k/6]; alb=vec3(.22,.13,.07); m=3.; }   /* the door */
      float cy=cos(aA.w), sy=sin(aA.w); w=aA.xyz+vec3(cy*l.x+sy*l.z,l.y,-sy*l.x+cy*l.z); wn=vec3(cy*n.x+sy*n.z,n.y,-sy*n.x+cy*n.z); vLN=n; }
    vL=l; if(uKind!=2) vLN=n; vP=w; vN=wn; vAlb=alb; vM=m; gl_Position=uVP*vec4(geBend(w),1.); }`;
const GEPM_FS = () => GE_HEAD + `in vec3 vP; in vec3 vN; in vec3 vL; in vec3 vLN; in vec3 vAlb; in float vM; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_CEL} uniform int uKind;
  void main(){ vec3 n=normalize(vN); if(dot(n,uEye-vP)<0.) n=-n; vec3 alb=vAlb; float spec=.04, pw=30.;
    if(vM>.5&&vM<1.5){ float yy=vL.y; if(yy<.35) alb*=.62;   /* a dark plinth */
      vec2 f=vec2(abs(vLN.x)>.5?vL.z:vL.x,yy); vec2 g=vec2(fract(f.x/2.6+.5),yy);   /* windows: one each 2.6 m along a wall, at sill height */
      if(yy>1.1&&yy<2.1&&abs(g.x-.5)<.2&&abs(vLN.y)<.5&&!(vLN.z>.5&&abs(vL.x)<1.)){ alb=vec3(.05,.07,.09); spec=.5; pw=90.; } }
    if(vM>1.5&&vM<2.5) alb*=.85+.15*step(.5,fract(vL.x*2.2+.02*vL.y));   /* roof tiles in rows */
    if(vM>3.5){ spec=.3; pw=60.; }
    float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, H=normalize(uSunL-V); int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.);
    vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*pow(max(dot(n,H),0.),pw)*spec*nl*sh; geGB(n,alb);
    if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
    o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`;
class PropsMapSystem extends PESystem {
  static key = 'propsMap';
  static needs = ['terrain', 'water', 'destruct', 'spatial'];
  static uses = ['streetLamps', 'log', 'commands']; /* asked for when they are there */
  constructor() {
    super('props.map', { label: 'Props map: benches, lamps, guard rails, buildings painted on the land', file: 'props/props_map.js', groups: ['Props map'], isOn: P => P.pmOn !== false });
    this.M = null;
    this.plRef = null;
    this.dirtyT = 0;
    this.sig = '';
    this.baseSig = '';
    this.reseed = 0;
    this.recs = [];
    this.lamps = [];
    this.lampSig = '';
    this.kinds = [null, null, null];
    this.colN = 0;
    this.ids = new Int32Array(64);
    this.stat = {};
    this.prog = null;
    this.progD = null;
    this.failed = '';
    this.levelled = new Set();
    this.ver = 0;
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    const S = this;
    Predator.expose(this.G, this, { PMAP: 'M' }, {});
    ObjFlags.kind('benches', { label: 'Benches', defaults: { static: true, collide: true, castShadow: true }, list: () => this.recs.filter(r => r.kind === 'bench') });
    ObjFlags.kind('rails', { label: 'Guard rails', defaults: { static: true, collide: true, castShadow: true }, list: () => this.recs.filter(r => r.kind === 'rail') });
    ObjFlags.kind('buildings', { label: 'Buildings', defaults: { static: true, collide: true, castShadow: true }, list: () => this.recs.filter(r => r.kind === 'building') });
    ObjFlags.kind('lamps', { label: 'Lamp posts', defaults: { static: true, collide: false, castShadow: false }, fixed: ['static', 'castShadow'], list: () => this.R.streetLamps ? this.R.streetLamps.list : [] });
    if (typeof GE_COLLIDERS !== 'undefined')
      GE_COLLIDERS.push(() => S); /* the player and shots are pushed out of the collidable props */
    Predator.step('props.map', 'props map: place benches, lamps, guard rails and buildings from the painted map', (dt, t, P) => S.update(P), 108);
    /* drawn with the sea props: in the world pass and in each sun shadow cascade (the engine calls propsDraw in both) */
    const prev = this.R.core.hook('propsDraw');
    this.R.core.hook('propsDraw', function (P, U, depth) {
      if (prev)
        prev.call(this, P, U, depth);
      S.draw(P, U, depth);
    });
    R.commands.on('propsmap', a => a === 'reroll' ? S.reroll() : a === 'clear' ? (S.clear(), 'props map cleared') : S.report(), 'propsmap [reroll|clear]: the painted props (benches, lamps, rails, buildings): how many, or draw them again (Random), or clear the map');
    GE.propsMap = () => S.report();
  }
  /* the map: one byte per cell for each kind, kept with the world (a new world, a new plant map, starts it empty) */
  ensureMap() {
    const N = GE_N;
    if (!this.R.terrain.PL)
      return null;
    if (!this.M || this.M.length !== N * N * 4 || this.plRef !== this.R.terrain.PL) {
      this.M = new Uint8Array(N * N * 4);
      this.plRef = this.R.terrain.PL;
      this.levelled.clear();
      this.dirtyT = 0;
    }
    return this.M;
  }
  /* the brush (the terrain editor calls this first for every dab): true when the tool is one of ours */
  dab(tool, hit, P, first) {
    const t = GEPM_TOOLS.indexOf(tool);
    if (t < 0)
      return false;
    this.paint(t < 4 ? GEPM_KINDS[t] : 'erase', hit.x, hit.z, P.brushR, P.brushS);
    return true;
  }
  paint(kind, x, z, r = 14, s = 1) {
    const M = this.ensureMap();
    if (!M)
      return 'no world yet';
    const N = GE_N, cell = this.R.terrain.size / N, R = Math.max(.6, r / cell), ci = (x / this.R.terrain.size + .5) * N - .5, cj = (z / this.R.terrain.size + .5) * N - .5, ch = GEPM_KINDS.indexOf(kind);
    let n = 0;
    for (let j = Math.max(0, Math.floor(cj - R)); j <= Math.min(N - 1, Math.ceil(cj + R)); j++)
      for (let i = Math.max(0, Math.floor(ci - R)); i <= Math.min(N - 1, Math.ceil(ci + R)); i++) {
        const d = Math.hypot(i - ci, j - cj) / R;
        if (d > 1)
          continue;
        const f = (1 - d * d) * (1 - d * d), c = (j * N + i) * 4;
        if (ch < 0) {
          for (let k = 0; k < 4; k++)
            M[c + k] = Math.max(0, M[c + k] - f * s * 120);
        }
        else
          M[c + ch] = Math.min(255, M[c + ch] + f * s * 70);
        n++;
      }
    this.ver++;
    this.dirtyT = performance.now() / 1000 + .35;
    return n;
  }
  clear(kind) {
    const M = this.ensureMap();
    if (!M)
      return;
    const ch = GEPM_KINDS.indexOf(kind);
    if (ch < 0)
      M.fill(0);
    else
      for (let i = ch; i < M.length; i += 4)
        M[i] = 0;
    this.ver++;
    this.dirtyT = 0;
  }
  reroll() {
    this.reseed++;
    this.sig = '';
    return 'props drawn again' + (this.P && this.P.pmPlacement !== 'Random' ? ' (Placement is Fixed: set it to Random to see a change)' : '');
  }
  val(x, z, ch) {
    const N = GE_N, i = clamp(Math.floor((x / this.R.terrain.size + .5) * N), 0, N - 1), j = clamp(Math.floor((z / this.R.terrain.size + .5) * N), 0, N - 1);
    return this.M[(j * N + i) * 4 + ch] / 255;
  }
  /* what the placement depends on: the land (a sample of heights), roads, pads, the map and the settings */
  signature(P) {
    const H = this.R.terrain.heights;
    if (!H)
      return '';
    let s = 0;
    for (let i = 0; i < 64; i++)
      s += H[(i * 1021) % H.length] * (i + 1);
    const rd = (this.R.terrain.roads || []).map(r => r.n + ':' + r.type + ':' + (r.pts[0] | 0)).join(','), pads = (this.R.terrain.pads || []).map(p => (p.x | 0) + ',' + (p.z | 0) + ',' + (p.r | 0)).join(';');
    return [this.R.terrain.size, H.length, s.toFixed(2), rd, pads, P.pmPlacement, P.pmSeed, P.pmBenchSpace, P.pmLampSpace, P.pmBuildSpace, P.pmMaxSlope, P.pmFaceReach, P.pmRails, P.pmRailDrop, P.pmPadBuildings, P.pmBuildLevel].join('|');
  }
  update(P) {
    this.P = P;
    ObjFlags.P = ObjFlags.P || P;
    if (P.pmOn === false || !this.R.terrain.heights || !this.R.terrain.PL) {
      if (this.recs.length) {
        this.recs = [];
        this.lamps = [];
        this.upload();
        this.fileIndex();
        this.lampsChanged();
      }
      return;
    }
    if (!this.ensureMap())
      return;
    if (performance.now() / 1000 < this.dirtyT)
      return; /* wait for the brush to rest */
    const base = this.signature(P);
    if (base !== this.baseSig) {
      if (this.baseSig && P.pmPlacement === 'Random')
        this.reseed++;
      this.baseSig = base;
    }
    const sig = base + '|' + this.ver + '|' + this.reseed + '|' + ['Static', 'Collide', 'Shadow'].map(f => ['Benches', 'Rails', 'Buildings', 'Lamps'].map(k => P['obj' + k + f]).join()).join();
    if (sig !== this.sig) {
      this.sig = sig;
      this.place(P);
    }
    else if (this.dyn)
      this.upload(true);
  }
  /* the roads as points every ~2 m (x, z, surface y, direction, half width, type), in 16 m buckets for nearest-road questions */
  roadIndex() {
    const B = new Map(), pts = [], key = (x, z) => (Math.floor(x / 16) + 512) * 4096 + Math.floor(z / 16) + 512;
    for (const r of this.R.terrain.roads || []) {
      const p = r.pts;
      for (let k = 0; k < r.n; k++) {
        const a = Math.max(0, k - 1), b = Math.min(r.n - 1, k + 1), dx = p[b * 3] - p[a * 3], dz = p[b * 3 + 1] - p[a * 3 + 1], L = Math.hypot(dx, dz) || 1;
        const q = { x: p[k * 3], z: p[k * 3 + 1], y: p[k * 3 + 2], tx: dx / L, tz: dz / L, hw: r.w / 2, type: r.type };
        pts.push(q);
        const kk = key(q.x, q.z);
        let l = B.get(kk);
        if (!l)
          B.set(kk, l = []);
        l.push(q);
      }
    }
    const near = (x, z, reach) => {
      let best = null, bd = reach;
      const c = Math.ceil(reach / 16);
      for (let a = -c; a <= c; a++)
        for (let b = -c; b <= c; b++) {
          const l = B.get(key(x + a * 16, z + b * 16));
          if (!l)
            continue;
          for (const q of l) {
            const d = Math.hypot(q.x - x, q.z - z) - q.hw;
            if (d < bd) {
              bd = d;
              best = q;
            }
          }
        }
      return best ? { q: best, d: bd } : null;
    };
    return { pts, near };
  }
  place(P) {
    const S = this.R.terrain.size, Hh = S * .5, N = GE_N, t0 = performance.now(), seed = (P.pmSeed ?? 1) * 131 + (P.pmPlacement === 'Random' ? this.reseed * 7919 : 0), rnd = (i, j, k) => gpHash3(i + seed, j - seed, k * 31 + 7);
    const e = S / N, grad = (x, z) => {
      const a = (this.R.terrain.heightAt(x + e, z) - this.R.terrain.heightAt(x - e, z)) / (2 * e), b = (this.R.terrain.heightAt(x, z + e) - this.R.terrain.heightAt(x, z - e)) / (2 * e);
      return [a, b];
    }, slope = (x, z) => Math.hypot(...grad(x, z));
    const wet = (x, z, h) => (this.R.water.seaBase && h < .5) || (this.R.water.WD && this.R.terrain.cellAt && this.R.water.WD[this.R.terrain.cellAt(x, z) * 4] > .05), pads = this.R.terrain.pads || [], onPad = (x, z, m) => pads.some(p => Math.hypot(p.x - x, p.z - z) < (p.r || 8) + m);
    const RI = this.roadIndex(), maxS = P.pmMaxSlope ?? .35, reach = P.pmFaceReach ?? 40, recs = [], lamps = [], taken = [], free = (x, z, r, kind) => taken.every(t => Math.hypot(t[0] - x, t[1] - z) >= (t[3] === kind ? Math.max(r, t[2]) : t[3] === 'building' ? t[2] : kind === 'building' ? r : 1.5)); /* the spacing holds within a kind; other props keep 1.5 m (buildings their size) */
    const face = (x, z, i, j) => {
      const n = RI.near(x, z, reach);
      if (n) {
        const dx = n.q.x - x, dz = n.q.z - z, L = Math.hypot(dx, dz) || 1;
        return { yaw: Math.atan2(dx / L, dz / L), d: [dx / L, dz / L], road: n };
      }
      const g = grad(x, z), gl = Math.hypot(g[0], g[1]);
      if (gl > .02)
        return { yaw: Math.atan2(-g[0] / gl, -g[1] / gl), d: [-g[0] / gl, -g[1] / gl], road: null };
      const a = rnd(i, j, 9) * 6.2832;
      return { yaw: a, d: [Math.sin(a), Math.cos(a)], road: null };
    };
    const any = [0, 0, 0, 0];
    for (let q = 0; q < this.M.length; q++)
      if (this.M[q] > 15)
        any[q & 3] = 1;
    const grid = (ch, sp, fn) => {
      if (!any[ch])
        return;
      for (let gx = -Hh + sp * .5; gx < Hh; gx += sp)
        for (let gz = -Hh + sp * .5; gz < Hh; gz += sp) {
          const i = Math.round(gx / sp), j = Math.round(gz / sp), x = gx + (rnd(i, j, ch * 5 + 1) - .5) * sp * .8, z = gz + (rnd(i, j, ch * 5 + 2) - .5) * sp * .8;
          if (Math.abs(x) > Hh * .97 || Math.abs(z) > Hh * .97)
            continue;
          const v = this.val(x, z, ch);
          if (v < .06 || rnd(i, j, ch * 5 + 3) > Math.min(1, v * 2))
            continue; /* half-painted is already full */
          fn(x, z, i, j);
        }
    };
    /* buildings first (they take the most room): the pads, then painted spots, levelled into pads */
    const bld = (x, z, y, r, i, j, pad) => {
      const f = face(x, z, i, j), hut = r < 5, w = Math.min(16, Math.max(3.2, r * 1.25 * (.85 + .25 * rnd(i, j, 21)))), d = Math.min(12, Math.max(3, w * (.65 + .25 * rnd(i, j, 22))));
      const rec = { kind: 'building', x, z, y, yaw: f.yaw, w, d, h: hut ? 2.2 : 2.8 + (w > 10 && rnd(i, j, 23) < .5 ? 2.6 : 0), rh: hut ? Math.min(w, d) * .55 : Math.min(w, d) * .32, wall: Math.floor(rnd(i, j, 24) * 4), roof: Math.floor(rnd(i, j, 25) * 3), hut, pad: !!pad };
      rec.hx = w / 2 + .1;
      rec.hz = d / 2 + .1;
      rec.y0 = y - 1;
      rec.y1 = y + rec.h + rec.rh * .6;
      recs.push(ObjFlags.apply('buildings', rec, P));
      taken.push([x, z, Math.hypot(w, d) * .5 + 1, 'building']);
    };
    if (P.pmPadBuildings !== false)
      pads.forEach((p, k) => {
        if ((p.r || 0) < 2.5)
          return;
        const x = p.x, z = p.z, y = p.y ?? this.R.terrain.heightAt(x, z);
        if (wet(x, z, y))
          return;
        bld(x, z, y, p.r, k, -k - 7, p);
      });
    let level = 0;
    const bs = Math.max(8, P.pmBuildSpace ?? 18);
    grid(3, bs, (x, z, i, j) => {
      const h = this.R.terrain.heightAt(x, z), r = Math.max(4, bs * .32);
      if (wet(x, z, h) || onPad(x, z, r * .5))
        return;
      const n = RI.near(x, z, r + 2);
      if (n && n.d < r + 1)
        return;
      if (!free(x, z, r + 1, 'building'))
        return;
      if (P.pmBuildLevel !== false && typeof this.R.terrain.pad === 'function') {
        const k = Math.round(x) + ',' + Math.round(z);
        if (this.levelled.has(k))
          return;
        this.levelled.add(k);
        const pd = this.R.terrain.pad(P, x, z, r);
        if (pd) {
          pd.byProps = true;
          level++;
          if (typeof this.R.destruct.terrainChanged === 'function')
            this.R.destruct.terrainChanged(x - r * 2, z - r * 2, x + r * 2, z + r * 2);
        }
        return;
      } /* levelled now: built on the pad next round */
      if (slope(x, z) > .6)
        return;
      let lo = h;
      for (const [a, b] of [[-r, -r], [r, -r], [-r, r], [r, r]])
        lo = Math.min(lo, this.R.terrain.heightAt(x + a * .6, z + b * .6));
      bld(x, z, lo, r, i, j, null);
    });
    if (level) {
      this.sig = "";
      this.dirtyT = performance.now() / 1000 + .2;
    } /* the land moved under the new pads: place again on it in a moment */
    /* benches and lamps */
    const why = { tried: 0, water: 0, steep: 0, pad: 0, road: 0, spacing: 0 }, spot = (kind, ch, sp, clear, fn) => grid(ch, sp, (x, z, i, j) => {
      const h = this.R.terrain.heightAt(x, z);
      why.tried++;
      if (wet(x, z, h)) {
        why.water++;
        return;
      }
      if (slope(x, z) > maxS) {
        why.steep++;
        return;
      }
      if (onPad(x, z, 1)) {
        why.pad++;
        return;
      }
      const n = RI.near(x, z, clear + 2);
      if (n && n.d < clear) {
        why.road++;
        return;
      }
      if (!free(x, z, sp * .6, kind)) {
        why.spacing++;
        return;
      }
      fn(x, z, h, i, j);
      taken.push([x, z, sp * .6, kind]);
    });
    spot('bench', 0, Math.max(3, P.pmBenchSpace ?? 8), .9, (x, z, h, i, j) => {
      const f = face(x, z, i, j), rec = { kind: 'bench', x, z, y: h - .03, yaw: f.yaw, hx: .85, hz: .3, y0: h, y1: h + .95 };
      recs.push(ObjFlags.apply('benches', rec, P));
    });
    spot('lamp', 1, Math.max(6, P.pmLampSpace ?? 22), .8, (x, z, h, i, j) => {
      const f = face(x, z, i, j);
      lamps.push({ p: [x, h - .05, z], d: f.d, th: .02 + .1 * rnd(i, j, 30), on: 0, map: true });
    });
    /* guard rails: along the roads where the ground falls away (or the edge is painted), 4 m pieces; painted ground away from roads gets a contour fence */
    const rm = P.pmRails || 'Steep drops and painted', drop = P.pmRailDrop ?? 2.5, piece = (ax, ay, az, bx, by, bz) => {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az) / 2;
      recs.push(ObjFlags.apply('rails', { kind: 'rail', x: mx, z: mz, a: [ax, ay, az], b: [bx, by, bz], yaw: Math.atan2(bx - ax, bz - az) - Math.PI / 2, hx: L, hz: .12, y0: Math.min(ay, by) - .3, y1: Math.max(ay, by) + .9 }, P));
    };
    if (rm !== 'Off')
      for (const r of this.R.terrain.roads || []) {
        const p = r.pts, off = r.w / 2 + .45;
        for (const sd of [-1, 1]) {
          let prev = null;
          for (let k = 0; k < r.n; k += 2) {
            const a = Math.max(0, k - 1), b = Math.min(r.n - 1, k + 1), dx = p[b * 3] - p[a * 3], dz = p[b * 3 + 1] - p[a * 3 + 1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * sd, nz = dx / L * sd;
            const ex = p[k * 3] + nx * off, ez = p[k * 3 + 1] + nz * off, ey = p[k * 3 + 2], out = this.R.terrain.heightAt(ex + nx * 3, ez + nz * 3), painted = this.val(ex, ez, 2) > .25;
            const want = (rm !== 'Painted only' && r.type !== 2 && ey - out > drop && !(this.R.water.seaBase && ey < 1)) || painted;
            const cur = want ? [ex, ey, ez] : null;
            if (cur && prev)
              piece(prev[0], prev[1], prev[2], cur[0], cur[1], cur[2]);
            prev = cur;
          }
        }
      }
    if (rm !== 'Off')
      grid(2, 4, (x, z, i, j) => {
        const n = RI.near(x, z, 8);
        if (n)
          return;
        const h = this.R.terrain.heightAt(x, z);
        if (wet(x, z, h) || onPad(x, z, 1))
          return;
        const g = grad(x, z), gl = Math.hypot(g[0], g[1]);
        let tx = 1, tz = 0;
        if (gl > .01) {
          tx = -g[1] / gl;
          tz = g[0] / gl;
        }
        else {
          const a = Math.round(rnd(i, j, 40) * 2) * Math.PI / 2;
          tx = Math.cos(a);
          tz = Math.sin(a);
        }
        const ax = x - tx * 2, az = z - tz * 2, bx = x + tx * 2, bz = z + tz * 2;
        piece(ax, this.R.terrain.heightAt(ax, az) - .02, az, bx, this.R.terrain.heightAt(bx, bz) - .02, bz);
      });
    /* lamps: every lamp post (road and painted) gets the flags; the street lamp system draws and lights them */
    this.recs = recs;
    this.lamps = lamps;
    this.upload();
    this.fileIndex();
    this.lampsChanged();
    const by = {};
    for (const r of recs)
      by[r.kind] = (by[r.kind] || 0) + 1;
    this.stat = { benches: by.bench || 0, lamps: lamps.length, rails: by.rail || 0, buildings: by.building || 0, onPads: recs.filter(r => r.pad).length, levelled: level, rejected: why, collidable: this.colN, ms: Math.round(performance.now() - t0) };
  }
  /* the street lamps place their posts along the roads, then add ours (lighting/street_lamps.js calls this); each post gets the object flags */
  addLamps(G, P, out) {
    for (const l of out) {
      l.x = l.p[0];
      l.z = l.p[2];
      ObjFlags.apply('lamps', l, P);
    }
    if (P.pmOn !== false)
      for (const l of this.lamps) {
        const c = { ...l, p: l.p.slice(), d: l.d.slice(), x: l.p[0], z: l.p[2], collide: true };
        out.push(ObjFlags.apply('lamps', c, P));
      }
    this.fileIndex();
  }
  lampsChanged() {
    const s = this.lamps.map(l => (l.p[0] | 0) + ',' + (l.p[2] | 0)).join(';');
    if (s !== this.lampSig) {
      this.lampSig = s;
      if (this.R.streetLamps)
        this.R.streetLamps.sig = '';
    }
  } /* the street lamps place again */
  /* the instances: one buffer per kind, shadow casters first */
  upload(onlyDyn) {
    const K = ['bench', 'rail', 'building'];
    this.dyn = false;
    K.forEach((kind, ki) => {
      const L = this.recs.filter(r => r.kind === kind), cast = L.filter(r => r.castShadow !== false), list = cast.concat(L.filter(r => r.castShadow === false));
      if (onlyDyn && !list.some(r => !r.static))
        return;
      if (list.some(r => !r.static))
        this.dyn = true;
      let k = this.kinds[ki];
      const D = new Float32Array(Math.max(1, list.length) * 12);
      list.forEach((r, i) => {
        const o = i * 12;
        if (kind === 'rail') {
          D.set([r.a[0], r.a[1], r.a[2], 0, r.b[0], r.b[1], r.b[2], 0, 0, 0, 0, 0], o);
        }
        else if (kind === 'bench')
          D.set([r.x, r.y, r.z, r.yaw], o);
        else
          D.set([r.x, r.y, r.z, r.yaw, r.w, r.d, r.h, r.rh, r.wall, r.roof, r.hut ? 1 : 0, 0], o);
      });
      if (!k) {
        k = this.kinds[ki] = { vao: gl.createVertexArray(), vb: gl.createBuffer(), n: 0, nc: 0 };
        gl.bindVertexArray(k.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, k.vb);
        for (let a = 0; a < 3; a++) {
          gl.enableVertexAttribArray(a);
          gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 48, a * 16);
          gl.vertexAttribDivisor(a, 1);
        }
        gl.bindVertexArray(null);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, k.vb);
      gl.bufferData(gl.ARRAY_BUFFER, D, list.some(r => !r.static) ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      k.n = list.length;
      k.nc = cast.length;
      k.list = list;
    });
    if (onlyDyn)
      this.fileIndex();
  }
  /* the collidable props (and lamp posts) in the spatial index, layer 'streetprop': a turned box each (the index holds its bounds) */
  fileIndex() {
    const L = this.recs.filter(r => r.collide), lp = (this.R.streetLamps ? this.R.streetLamps.list : []).filter(l => l.collide);
    for (const l of lp) {
      l.hx = l.hz = .12;
      l.y0 = l.p[1];
      l.y1 = l.p[1] + 5;
      l.yaw = 0;
    }
    const C = L.concat(lp), B = new Float32Array(Math.max(1, C.length) * 6);
    C.forEach((r, i) => {
      const c = Math.abs(Math.cos(r.yaw || 0)), s = Math.abs(Math.sin(r.yaw || 0)), ex = r.hx * c + r.hz * s, ez = r.hx * s + r.hz * c;
      B.set([r.x - ex, r.y0, r.z - ez, r.x + ex, r.y1, r.z + ez], i * 6);
    });
    this.R.spatial.set('streetprop', B, C.length, C);
    this.colN = C.length;
    if (this.ids.length < C.length + 2)
      this.ids = new Int32Array(C.length + 2);
  }
  /* push a sphere out of the collidable props: returns how deep it went in (0: clear) and the way out in N */
  collideSphere(x, y, z, rad, N) {
    if (!this.colN)
      return 0;
    const Ly = this.R.spatial.layer('streetprop'), k = this.R.spatial.box('streetprop', [x - rad, y - rad, z - rad], [x + rad, y + rad, z + rad], this.ids);
    let best = 0;
    for (let q = 0; q < k; q++) {
      const r = Ly.items[this.ids[q]], c = Math.cos(r.yaw || 0), s = Math.sin(r.yaw || 0), dx = x - r.x, dz = z - r.z, lx = c * dx - s * dz, lz = s * dx + c * dz, ym = (r.y0 + r.y1) / 2, hy = (r.y1 - r.y0) / 2, ly = y - ym;
      const px = clamp(lx, -r.hx, r.hx), py = clamp(ly, -hy, hy), pz = clamp(lz, -r.hz, r.hz);
      let ox = lx - px, oy = ly - py, oz = lz - pz, d = Math.hypot(ox, oy, oz), pen;
      if (d > 1e-5) {
        pen = rad - d;
        if (pen <= best)
          continue;
        ox /= d;
        oy /= d;
        oz /= d;
      }
      else {
        const ax = r.hx - Math.abs(lx), ay = hy - Math.abs(ly), az = r.hz - Math.abs(lz);
        if (ax <= ay && ax <= az) {
          pen = ax + rad;
          ox = Math.sign(lx) || 1;
          oy = 0;
          oz = 0;
        }
        else if (az <= ay) {
          pen = az + rad;
          ox = 0;
          oy = 0;
          oz = Math.sign(lz) || 1;
        }
        else {
          pen = ay + rad;
          ox = 0;
          oy = Math.sign(ly) || 1;
          oz = 0;
        }
        if (pen <= best)
          continue;
      }
      best = pen;
      N[0] = c * ox + s * oz;
      N[1] = oy;
      N[2] = -s * ox + c * oz;
    }
    return best;
  }
  draw(P, U, depth) {
    if (P.pmOn === false || P.onProps === false || !this.kinds.some(k => k && k.n))
      return;
    if (!this.prog && !this.failed) {
      try {
        this.prog = geProgram(GEPM_FS(), GEPM_VS);
        this.progD = geProgram(GE_HEAD + `out vec4 o; void main(){ o=vec4(0.); }`, GEPM_VS);
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 500);
        if (this.R.log)
          this.R.log.add('props map shader', this.failed);
      }
    }
    if (!this.prog)
      return;
    const pr = depth ? this.progD : this.prog;
    gl.disable(gl.CULL_FACE);
    geUse(pr, { ...U });
    let calls = 0;
    for (let ki = 0; ki < 3; ki++) {
      const k = this.kinds[ki];
      if (!k)
        continue;
      const n = depth ? k.nc : k.n;
      if (!n)
        continue;
      geUse(pr, { uKind: { i: ki } });
      gl.bindVertexArray(k.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, GEPM_VERTS[ki], n);
      calls++;
    }
    gl.bindVertexArray(quadVAO);
    if (!depth)
      this.calls = calls;
  }
  report() {
    const M = this.M;
    let painted = [0, 0, 0, 0];
    if (M)
      for (let i = 0; i < M.length; i += 4)
        for (let k = 0; k < 4; k++)
          if (M[i + k] > 15)
            painted[k]++;
    return { ...this.stat, roadLamps: this.R.streetLamps ? this.R.streetLamps.list.filter(l => !l.map).length : 0, paintedCells: { bench: painted[0], lamp: painted[1], rail: painted[2], building: painted[3] }, calls: this.calls || 0, placement: this.P && this.P.pmPlacement };
  }
  line() {
    const s = this.stat;
    return s.benches !== undefined ? `props map: ${s.benches} benches · ${s.lamps} painted lamps · ${s.rails} guard-rail pieces · ${s.buildings} buildings (${s.onPads} on pads, ${s.levelled} levelled this round) · ${s.collidable} collidable · ${this.calls || 0} draws · placed in ${s.ms} ms` : 'props map: nothing placed yet';
  }
}
GameEngine.schema['Props map'] = { pmOn: { v: true, label: 'Props from the props map (benches, lamps, guard rails, buildings)' },
  pmPlacement: { v: 'Fixed', options: ['Fixed', 'Random'], label: 'Placement (Fixed keeps them where they are)' }, pmSeed: [1, 1, 99, 1, 'Seed'],
  pmBenchSpace: [8, 3, 40, 1, 'Benches: spacing (m)'], pmLampSpace: [22, 6, 80, 1, 'Painted lamps: spacing (m)'], pmBuildSpace: [18, 8, 60, 1, 'Painted buildings: spacing (m)'],
  pmMaxSlope: [.35, .05, 1, .01, 'Benches and lamps: steepest ground (rise per metre)'], pmFaceReach: [40, 5, 150, 1, 'Face the nearest road or path within (m)'],
  pmRails: { v: 'Steep drops and painted', options: ['Steep drops and painted', 'Painted only', 'Off'], label: 'Guard rails along roads' }, pmRailDrop: [2.5, .5, 10, .1, 'Guard rails: drop beside the road (m)'],
  pmPadBuildings: { v: true, label: 'A building on every building pad' }, pmBuildLevel: { v: true, label: 'Painted buildings: level the spot with the pad tool first' },
  _note: 'Paint where props go with the tools "Paint props: ..." (brush radius and strength as for plants). Each kind is placed by rules: spacing, not in water, not on steep ground, roads or pads; benches and lamps face the nearest road or path. Lamps join the street lamps.' };
Object.assign(GameEngine.schema.Objects, { objBenchesStatic: { v: 'As placed', options: ['As placed', 'All static', 'All dynamic'], label: 'Benches: static or dynamic' }, objBenchesCollide: { v: 'As placed', options: ['As placed', 'On', 'Off'], label: 'Benches: collidable' }, objBenchesShadow: { v: 'As placed', options: ['As placed', 'On', 'Off'], label: 'Benches: cast shadows' },
  objRailsStatic: { v: 'As placed', options: ['As placed', 'All static', 'All dynamic'], label: 'Guard rails: static or dynamic' }, objRailsCollide: { v: 'As placed', options: ['As placed', 'On', 'Off'], label: 'Guard rails: collidable' }, objRailsShadow: { v: 'As placed', options: ['As placed', 'On', 'Off'], label: 'Guard rails: cast shadows' },
  objBuildingsStatic: { v: 'As placed', options: ['As placed', 'All static', 'All dynamic'], label: 'Buildings: static or dynamic' }, objBuildingsCollide: { v: 'As placed', options: ['As placed', 'On', 'Off'], label: 'Buildings: collidable' }, objBuildingsShadow: { v: 'As placed', options: ['As placed', 'On', 'Off'], label: 'Buildings: cast shadows' },
  objLampsCollide: { v: 'As placed', options: ['As placed', 'On', 'Off'], label: 'Lamp posts: collidable (road lamps: no, painted lamps: yes, as placed)' } });
