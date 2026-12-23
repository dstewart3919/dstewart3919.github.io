/* =====================================================================
   Predator Engine · interiors · rooms you can walk into, with portal culling (interiors/ge_interiors.js): class InteriorSystem (Interiors). v182.
   What it does, in plain words:
   rooms      a test room with a door, placed by the command `interior x z [yaw]` (or in front of the camera): a floor, four thick walls with a doorway,
        a flat roof, a table, a cabinet and a ceiling lamp. The ground under it is levelled first with the pad tool (setting), the pad is kept out of
        the props map (so no house is put on it) and rocks are cleared from it. Walls, roof, floor and furniture collide (one of GE_COLLIDERS).
   faces      every face of the room's boxes is filed as inner (seen from inside), jamb (the doorway's sides, seen from both) or outer (the shell), in one
        buffer in that order, so each case is a single draw: inside = inner + jamb, outside = jamb + outer, the inside seen through the door = inner.
   portals    the doorway is a portal (a quad). Each frame its four corners are projected (clipped at the near plane) to a rectangle on screen.
     inside   the camera in the room: the outside is culled except what is seen through the door. No door on screen: the clouds (last ones kept), the sky,
        the terrain, plants, roads, objects, rocks, the streamed chunks, street lamps, the car, the boat, birds, water, falls, spray, light shafts and
        the planar reflection are all skipped, and the sun's shadow cascades stay as baked (setting). Door on screen: the culling frustum is narrowed
        to the door's rectangle (fewer terrain pieces and plants pass), and the sky and the world pass are scissored to it.
     outside  the room's inside is culled unless the door faces the camera and is on screen; then it is drawn scissored to the door's rectangle.
     doorway  standing in the doorway both are drawn in full, so walking through the door never pops.
   light      the inner faces are lit by the interior, not the sky: the ceiling lamp (colour, brightness), the fill light of the light probes' interior hand-off
        (Light probes settings: interior colour x brightness, dimmed at night), the sky seen through the doorway (its size and angle), the sun only where its
        ray passes through the doorway (worked out exactly, times the shadow cascades, into which the shell is drawn), the flashlight and the lamps.
        The shell outside is lit like the other buildings. While inside, auto exposure may open up further (setting), easing in and out as you walk through.
   Commands: interior [x z [yaw]] | interior clear | interior cam x y z yaw pitch | interior cam off | interior walk [seconds] | interior measure (one frame's draw
   calls and triangles per pass) | interior (report).
   GE.interiors(); a line in the Report. Settings group Interiors. With no room placed nothing here runs (every wrapper passes straight through).
   ===================================================================== */
const GE_INT_CULL = ['Portal culling (outside seen only through the door)', 'Draw everything (no culling)'];
const GE_INT_SH = ['Keep the sun shadows baked while inside', 'Draw the sun shadows as usual'];
/* the passes that draw the outside world and make nothing later passes need: skipped inside when no door is on screen */
const GE_INT_OUT = ['passSky', 'passPlanar', 'passStream', 'passStreetLamps', 'passVehicles', 'passBoat', 'passFauna', 'passLightSprites', 'passWater', 'passFalls', 'passSpray', 'passShafts'];
const GE_INT_VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aM; uniform mat4 uVP; ${GE_BEND}
  out vec3 vP; out vec3 vN; out float vM; void main(){ vP=aP; vN=aN; vM=aM; gl_Position=uVP*vec4(geBend(aP),1.); }`;
const GE_INT_FS = () => GE_HEAD + `in vec3 vP; in vec3 vN; in float vM; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_CEL} ${GE_EMIT_GLSL}
  uniform vec4 uIrL,uIrDc,uIrDr,uIrDn,uIrK; uniform vec3 uIrLC,uIrFill,uIrX,uIrZ;
  float irH(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  void main(){ vec3 n=normalize(vN); int m=int(vM+.5); vec3 alb=vec3(.6); float spec=.03, pw=20.; vec2 lp=vec2(dot(vP,uIrX),dot(vP,uIrZ));   /* lp: the room's own x and z */
    if(m==0) alb=vec3(.74,.70,.62)*(.96+.04*irH(floor(vP.xz*9.)+floor(vP.y*9.)));                       /* plaster */
    else if(m==1){ float row=floor(vP.y*3.3), b=max(step(.93,fract(vP.y*3.3)),step(.95,fract((lp.x+lp.y)*1.2+row*.5))); alb=vec3(.56,.50,.42)*(.9+.2*irH(vec2(row,floor((lp.x+lp.y)*1.2+row*.5))))*(1.-.3*b); }   /* stone blocks */
    else if(m==2){ float pl=floor(lp.y*5.), g=fract(lp.y*5.); alb=vec3(.42,.27,.15)*(.75+.4*irH(vec2(pl,floor(lp.x*.8+irH(vec2(pl,3.))*5.))))*(1.-.5*step(.95,g)); spec=.12; pw=40.; }   /* wooden floor boards */
    else if(m==3) alb=vec3(.80,.78,.74);                                                                   /* ceiling */
    else if(m==4) alb=vec3(.24,.22,.21)*(.9+.1*irH(floor(vP.xz*2.)));                                     /* roof */
    else if(m==5){ alb=vec3(.36,.22,.12)*(.85+.15*sin(lp.x*40.+sin(lp.y*7.)*2.)); spec=.15; pw=50.; }       /* furniture wood */
    else if(m==6) alb=vec3(1.);                                                                            /* the lamp's shade */
    else if(m==7) alb=vec3(.30,.20,.12);                                                                   /* door frame */
    float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, H=normalize(uSunL-V); int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.); vec3 c, em=vec3(0.);
    if(m==1||m==4){ c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*pow(max(dot(n,H),0.),pw)*spec*nl*sh; }   /* the shell: lit like the other buildings */
    else {
      vec3 D=uIrDc.xyz, Dn=uIrDn.xyz, Dr=uIrDr.xyz; float out_=step(-.02,dot(vP-D,Dn));   /* in front of the doorway's middle plane: outside light */
      float pass=m==7?1.:out_; if(pass<.5){ float dn=dot(uSunL,Dn); if(dn>1e-3){ vec3 q=vP+uSunL*(dot(D-vP,Dn)/dn); float u=abs(dot(q-D,Dr));   /* the sun's ray through the doorway */
          pass=(1.-smoothstep(uIrDc.w-.04,uIrDc.w+.04,u))*smoothstep(uIrDr.w-.04,uIrDr.w+.04,q.y)*(1.-smoothstep(uIrDn.w-.04,uIrDn.w+.04,q.y)); } }
      vec3 dv=D-vP; float l=max(length(dv),.05); dv/=l; float A=uIrDc.w*2.*(uIrDn.w-uIrDr.w);
      float ff=mix(A*max(dot(n,dv),0.)*max(dot(dv,Dn),0.)/(3.1416*l*l+A),.5+.5*n.y,out_);   /* how much of the sky the doorway shows this point */
      vec3 skyL=mix(uAmbG,uAmbS,.7)*ff*uIrK.y*2.2, bounce=(uSunC*max(dot(uSunL,Dn),0.)*max(uSunL.y,0.)*.025+mix(uAmbG,uAmbS,.6)*.03)*A*uIrK.y;   /* the sky through the door; light bounced in off the sunny ground */
      vec3 Lv=uIrL.xyz-vP; float l2=dot(Lv,Lv), lk=uIrL.w*uIrK.x; vec3 lamp=uIrLC*lk*(max(dot(n,Lv*inversesqrt(l2)),0.)/(l2+.3)+.02+.03*step(2.5,float(m))*step(float(m),3.5));
      vec3 fill=uIrFill*uIrK.z*(.7+.3*(n.y*.5+.5)), loc=geSpot(vP,n)-geAmbD(vP,n);   /* the probes' interior light as fill; the flashlight and lamps without the probes' sky change */
      c=alb*(uSunC*nl*sh*pass+skyL+bounce+lamp+fill+loc)+uSunC*pow(max(dot(n,H),0.),pw)*spec*nl*sh*pass+uIrLC*lk*pow(max(dot(reflect(V,n),normalize(Lv)),0.),pw)*spec*.3/(l2+.3);
      if(m==6){ em=uIrLC*lk*.9; c=em; } }
    geGB(n,alb);
    if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
    geEm(geFog(em*uExp,V,dist)-geFog(vec3(0.),V,dist),m==6?1.:0.);
    o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`;
class InteriorSystem extends PESystem {
  static key = 'interiors';
  static needs = ['terrain', 'frame', 'destruct', 'player', 'wind', 'renderer'];
  static uses = ['rocks', 'log', 'commands', 'sky']; /* asked for when they are there */
  constructor() {
    super('world.interiors', { label: 'Interiors: rooms with doorways, portal culling, interior light', file: 'interiors/ge_interiors.js', groups: ['Interiors'] });
    this.rooms = [];
    this.colN = 0;
    this.prg = null;
    this.prgD = null;
    this.failed = '';
    this.wrapped = false;
    this.st = this.fresh();
    this.k = 0;
    this.cam = null;
    this.walk = null;
    this.stat = { placed: 0 };
    this.hist = [];
  }
  fresh() {
    return { room: null, mode: 'outside', portal: null, rect: null, cull: false, skipped: 0, innerDrawn: 0, innerCulled: 0, calls: 0 };
  }
  isOn(P) {
    return this.rooms.length > 0 && P.intOn !== false;
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, S = this;
    if (typeof GE_COLLIDERS !== 'undefined')
      GE_COLLIDERS.push(() => S.rooms.length ? S : null); /* walls, roof, floor and furniture push the player and shots out */
    const prev = this.R.core.hook('propsDraw');
    this.R.core.hook('propsDraw', function (P, U, depth) {
      if (prev)
        prev.call(this, P, U, depth);
      if (depth)
        S.drawDepth(P, U);
    }); /* the shell into the sun's cascades */
    Predator.define({ passInteriorState(X) {
        S.frame(X);
      } });
    Predator.pass({ fn: 'passInteriorState', sys: this.name, label: 'interiors: inside or out, the doorway on screen', reads: 'P eye VP w h PN geoOn', makes: '', at: 15 });
    Predator.step(this.name, 'interiors: the test camera, the walk, the floor height after levelling', (dt, t, P) => S.update(dt, P), 109);
    R.commands.on('interior', (a, b, c, d, e, f) => S.command(a, b, c, d, e, f), 'interior [x z [yaw]] | clear | cam x y z yaw pitch | cam off | walk [s] | measure: a test room with a door; inside, the outside is drawn only through the door');
    GE.interiors = () => S.report();
  }
  P() {
    return typeof state !== 'undefined' && state.game_engine && state.game_engine.fx || {};
  }
  command(a, b, c, d, e, f) {
    if (a === 'clear') {
      for (const r of this.rooms)
        this.free(r);
      this.rooms = [];
      this.colN = 0;
      this.st = this.fresh();
      return 'rooms cleared';
    }
    if (a === 'cam') {
      if (b === 'off' || b == null) {
        this.cam = null;
        return 'test camera off';
      }
      this.cam = { x: +b, y: +c, z: +d, yaw: (+e || 0) * Math.PI / 180, pitch: (+f || 0) * Math.PI / 180 };
      this.walk = null;
      return this.cam;
    }
    if (a === 'measure')
      return this.measure();
    if (a === 'walk') {
      const r = this.rooms[this.rooms.length - 1];
      if (!r)
        return 'no room: interior x z first';
      this.walk = { r, t: 0, t0: performance.now(), dur: Math.max(2, +b || 8) };
      return 'walking through the door of room ' + r.id + ' (' + this.walk.dur + ' s)';
    }
    if (a == null || a === '') {
      if (!this.rooms.length && this.R.frame.eye && this.R.frame.cam) {
        const f = this.R.frame.cam.f, l = Math.hypot(f[0], f[2]) || 1;
        return this.place(this.R.frame.eye[0] + f[0] / l * 12, this.R.frame.eye[2] + f[2] / l * 12, Math.atan2(-f[0], -f[2]) * 180 / Math.PI);
      }
      return this.report();
    }
    return this.place(+a, +b, c == null ? 0 : +c);
  }
  /* a room: boxes in its own frame (x across, z from back to the door, y up from the floor), turned by yaw and moved to x, z */
  place(x, z, yawDeg = 0) {
    const P = this.P();
    if (!this.R.terrain.heights)
      return 'no world yet';
    if (!Number.isFinite(x) || !Number.isFinite(z))
      return 'interior x z [yaw]';
    const W = P.intW ?? 6, Dp = P.intD ?? 5, Hh = P.intH ?? 2.8, t = .25, dw = 1.1, dh = 2.15, yaw = yawDeg * Math.PI / 180, r = { id: this.rooms.length + 1, x, z, yaw, W, D: Dp, H: Hh, t, dw, dh, dx: -W * .18, y: 0, ver: 0, vao: null };
    const R0 = Math.hypot(W, Dp) * .5 + t + 1;
    if (P.intLevel !== false && typeof this.R.terrain.pad === 'function') {
      const n0 = (this.R.terrain.pads || []).length, pd = this.R.terrain.pad(P, x, z, R0);
      if (pd && this.R.terrain.pads && this.R.terrain.pads.length > n0)
        this.R.terrain.pads.splice(this.R.terrain.pads.indexOf(pd), 1); /* levelled, but kept out of the props map (no house on it) */
      if (typeof this.R.destruct.terrainChanged === 'function')
        this.R.destruct.terrainChanged(x - R0 * 2, z - R0 * 2, x + R0 * 2, z + R0 * 2);
    }
    this.R.terrain.terrainClear = this.R.terrain.terrainClear || [];
    this.R.terrain.terrainClear.push({ x, z, r: R0 });
    if (this.R.rocks)
      this.R.rocks.sig = ''; /* no rocks inside */
    r.floorT = performance.now() + 400;
    r.floorN = 0;
    this.rooms.push(r);
    this.floor(r);
    this.build(r);
    return { room: r.id, at: [+x.toFixed(1), +r.y.toFixed(2), +z.toFixed(1)], yaw: yawDeg, size: [W, Dp, Hh], door: 'on the +z side (local), ' + dw + ' x ' + dh + ' m' };
  }
  /* the floor sits just above the highest ground under the room (checked again once the levelled ground has settled) */
  floor(r) {
    let hi = -1e9;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const w = this.toW(r, i / 2 * (r.W / 2 + r.t), j / 2 * (r.D / 2 + r.t));
        hi = Math.max(hi, this.R.terrain.heightAt(w[0], w[2]));
      }
    const y = hi + .12, ch = Math.abs(y - r.y) > .02;
    r.y = y;
    return ch;
  }
  toW(r, lx, lz, ly = 0) {
    const c = Math.cos(r.yaw), s = Math.sin(r.yaw);
    return [r.x + c * lx + s * lz, r.y + ly, r.z - s * lx + c * lz];
  }
  toL(r, x, y, z) {
    const c = Math.cos(r.yaw), s = Math.sin(r.yaw), dx = x - r.x, dz = z - r.z;
    return [c * dx - s * dz, y - r.y, s * dx + c * dz];
  }
  boxes(r) {
    const { W, D, H, t, dw, dh, dx } = r, w = W / 2, d = D / 2, B = [], add = (a, b, kind, col = true) => B.push({ a, b, kind, col });
    add([-w - t, -.7, -d - t], [w + t, 0, d + t], 'floor');
    add([-w - t, H, -d - t], [w + t, H + t, d + t], 'roof');
    add([-w - t, -.7, -d - t], [w + t, H, -d], 'wall');
    add([-w - t, -.7, -d], [-w, H, d], 'wall');
    add([w, -.7, -d], [w + t, H, d], 'wall');
    add([-w - t, -.7, d], [dx - dw / 2, H, d + t], 'wall');
    add([dx + dw / 2, -.7, d], [w + t, H, d + t], 'wall');
    add([dx - dw / 2, dh, d], [dx + dw / 2, H, d + t], 'wall');
    const tx = w * .25, tz = -d * .15;
    add([tx - .8, .72, tz - .45], [tx + .8, .78, tz + .45], 'wood'); /* the table, its legs, a cabinet against the back wall, the lamp */
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      add([tx + sx * .72 - .04, 0, tz + sz * .38 - .04], [tx + sx * .72 + .04, .72, tz + sz * .38 + .04], 'wood', false);
    add([-w + .05, 0, -d + .05], [-w + 1.45, 1.9, -d + .55], 'wood');
    add([-.22, H - .14, -.22], [.22, H, .22], 'lamp', false);
    return B;
  }
  /* the mesh: each box face filed as inner, jamb or outer (in that order in one buffer) */
  build(r) {
    const B = r.boxes = this.boxes(r), { W, D, H, t, dw, dh, dx } = r, w = W / 2, d = D / 2, G3 = [[], [], []], c = Math.cos(r.yaw), s = Math.sin(r.yaw);
    const inRoom = p => p[0] > -w && p[0] < w && p[2] > -d && p[2] < d && p[1] > 0 && p[1] < H, inDoor = p => p[0] > dx - dw / 2 - 1e-3 && p[0] < dx + dw / 2 + 1e-3 && p[2] >= d - 1e-3 && p[2] <= d + t + 1e-3 && p[1] > -1e-3 && p[1] < dh;
    const F = [[0, -1, [1, 2]], [0, 1, [2, 1]], [1, -1, [2, 0]], [1, 1, [0, 2]], [2, -1, [0, 1]], [2, 1, [1, 0]]]; /* axis, side, the two other axes in winding order */
    for (const b of B)
      for (const [ax, sd, [u, v]] of F) {
        const n = [0, 0, 0];
        n[ax] = sd;
        const q = [0, 0, 0];
        q[ax] = sd > 0 ? b.b[ax] : b.a[ax];
        const ctr = [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2, (b.a[2] + b.b[2]) / 2];
        ctr[ax] = q[ax];
        const pt = [ctr[0] + n[0] * .02, ctr[1] + n[1] * .02, ctr[2] + n[2] * .02];
        const grp = b.kind === 'wood' || b.kind === 'lamp' || inRoom(pt) ? 0 : inDoor(pt) ? 1 : 2;
        const mat = b.kind === 'lamp' ? 6 : b.kind === 'wood' ? 5 : grp === 1 ? 7 : grp === 0 ? (b.kind === 'floor' ? 2 : b.kind === 'roof' ? 3 : 0) : (b.kind === 'roof' ? 4 : 1);
        if (grp === 2 && b.kind === 'floor' && sd < 0)
          continue; /* under the ground */
        const corner = (cu, cv) => {
          const p = [0, 0, 0];
          p[ax] = q[ax];
          p[u] = cu ? b.b[u] : b.a[u];
          p[v] = cv ? b.b[v] : b.a[v];
          return p;
        }, quad = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
        const wn = [c * n[0] + s * n[2], n[1], -s * n[0] + c * n[2]];
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const p = quad[k], wp = this.toW(r, p[0], p[2], p[1]);
          G3[grp].push(wp[0], wp[1], wp[2], wn[0], wn[1], wn[2], mat);
        }
      }
    const all = new Float32Array(G3[0].length + G3[1].length + G3[2].length);
    all.set(G3[0], 0);
    all.set(G3[1], G3[0].length);
    all.set(G3[2], G3[0].length + G3[1].length);
    r.nI = G3[0].length / 7;
    r.nJ = G3[1].length / 7;
    r.nO = G3[2].length / 7;
    r.ver++;
    if (!r.vao) {
      r.vao = gl.createVertexArray();
      r.vb = gl.createBuffer();
      gl.bindVertexArray(r.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, r.vb);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
      gl.bindVertexArray(quadVAO);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, r.vb);
    gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW);
    /* the portal: the doorway's quad on the middle plane of the wall, and its frame for the light */
    const pz = d + t / 2;
    r.portals = [{ pts: [[dx - dw / 2, 0, pz], [dx + dw / 2, 0, pz], [dx + dw / 2, dh, pz], [dx - dw / 2, dh, pz]].map(p => this.toW(r, p[0], p[2], p[1])), c: this.toW(r, dx, pz, dh / 2), n: [s, 0, c], rt: [c, 0, -s], hw: dw / 2, y0: r.y, y1: r.y + dh, lc: [dx, pz] }];
    r.lamp = this.toW(r, 0, 0, H - .2);
    this.colN = this.rooms.reduce((a, q) => a + (q.boxes ? q.boxes.filter(b => b.col).length : 0), 0);
    r.tris = (r.nI + r.nJ + r.nO) / 3;
  }
  free(r) {
    if (r.vao) {
      gl.deleteVertexArray(r.vao);
      gl.deleteBuffer(r.vb);
      r.vao = null;
    }
  }
  update(dt, P) {
    if (!this.rooms.length)
      return;
    const now = performance.now();
    for (const r of this.rooms)
      if (r.floorT && now > r.floorT) {
        r.floorN++;
        r.floorT = r.floorN < 4 ? now + 1200 * r.floorN : 0;
        if (this.floor(r))
          this.build(r);
      } /* again as the levelled ground settles */
    if (this.walk) {
      const W = this.walk, r = W.r;
      W.t = (now - W.t0) / 1000;
      const k = Math.min(1, W.t / W.dur), p = r.portals[0], lx = p.lc[0]; /* from 7 m in front of the door, through it, to the back of the room, then a turn */
      const lz = k < .8 ? r.D / 2 + 7 - (7 + r.D * .75) * (k / .8) : r.D / 2 - r.D * .75, yaw0 = r.yaw + Math.PI, yaw = k < .8 ? yaw0 : yaw0 + Math.PI * ((k - .8) / .2), w = this.toW(r, lx, lz, 1.6);
      this.cam = { x: w[0], y: w[1], z: w[2], yaw, pitch: -.05, walk: true };
      if (k >= 1) {
        this.walk = null;
      }
    } /* by the clock, not the frame count */
    this.k += ((this.st.mode === 'inside' ? 1 : 0) - this.k) * (1 - Math.exp(-Math.min(dt, .2) * 3));
  }
  /* the test camera: after the engine's own camera (playCam), so it wins */
  wrapCam() {
    const S = this, pc = this.R.core.hook('playCam');
    this.R.core.hook('playCam', function (P, eye, ta) {
      pc.call(this, P, eye, ta);
      const C = S.cam;
      if (!C) {
        if (S.camFree) {
          S.camFree = false;
          this.rigFree = false;
        }
        return;
      }
      this.rigFree = S.camFree = true; /* rigFree: the planet places this eye as given */
      const cp = Math.cos(C.pitch), f = [Math.sin(C.yaw) * cp, Math.sin(C.pitch), Math.cos(C.yaw) * cp];
      eye[0] = C.x;
      eye[1] = C.y;
      eye[2] = C.z;
      ta[0] = C.x + f[0];
      ta[1] = C.y + f[1];
      ta[2] = C.z + f[2];
      S.R.player.camUp = null;
    });
  }
  /* the outside passes wrapped once, on the first frame (every system's init has run by then, so each pass is the one the engine calls) */
  wrap() {
    if (this.wrapped)
      return;
    this.wrapped = true;
    const S = this;
    this.wrapCam();
    for (const fn of GE_INT_OUT) {
      const f = this.R.core.hook(fn);
      if (typeof f !== 'function')
        continue;
      this.R.core.hook(fn, function (X) {
        const s = S.st;
        if (s.cull && s.mode === 'inside' && !s.rect) {
          s.skipped++;
          if (fn === 'passPlanar')
            X.usePl = false;
          if (fn === 'passSky')
            S.clearScene(X);
          return;
        }
        if (fn === 'passSky' && s.cull && s.mode === 'inside' && s.rect && S.P().intScissor !== false) {
          S.scissor(X, s.rect);
          try {
            f.call(this, X);
          }
          finally {
            gl.disable(gl.SCISSOR_TEST);
          }
          return;
        }
        return f.call(this, X);
      }, this.name);
    }
    const fw = this.R.core.hook('passWorld');
    this.R.core.hook('passWorld', function (X) {
      const s = S.st;
      if (!S.rooms.length || X.P.intOn === false)
        return fw.call(this, X);
      if (s.cull && s.mode === 'inside') {
        target(X.g);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        if (s.rect) {
          if (X.P.intScissor !== false)
            S.scissor(X, s.rect);
          try {
            fw.call(this, X);
          }
          finally {
            gl.disable(gl.SCISSOR_TEST);
          }
        }
        else
          s.skipped++;
        target(X.g);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        S.draw(X, 'inside');
        this.pm('interiors');
        return;
      }
      fw.call(this, X);
      target(X.g);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      S.draw(X, s.mode);
      this.pm('interiors');
    });
    const fc = this.R.core.hook('passClouds');
    this.R.core.hook('passClouds', function (X) {
      const s = S.st;
      if (!(s.cull && s.mode === 'inside' && !s.rect))
        return fc.call(this, X);
      const P = X.P, Sy = S.R.sky, own = P.cloudWindSrc === 'Own (old fixed drift)', csR = Sy && Sy.csR && P.sky === GE_SKY[0] && P.onClouds !== false ? Sy.csR : null;
      s.skipped++; /* the last clouds kept, nothing marched */
      Object.assign(X, { skyMode: csR ? 0 : 1, csR, HW2: Math.max(1800, this.S * 2.5), ck: P.cloudScale * 420 / this.S, cwind: own ? S.R.wind.cloudOwn(this.time) : S.R.wind.cloudX, wk: S.R.wind.now.speed / 10 });
    });
    const fu = this.R.core.hook('passCull');
    this.R.core.hook('passCull', function (X) {
      const s = S.st;
      if (!(s.cull && s.mode === 'inside' && S.P().intNarrow !== false))
        return fu.call(this, X);
      const VP = X.VP;
      X.VP = S.narrow(VP, s.rect || [-.0005, -.0005, .0005, .0005]);
      try {
        fu.call(this, X);
      }
      finally {
        X.VP = VP;
      }
    }); /* the culling frustum narrowed to the doorway */
    const fs = this.R.core.hook('passShadows');
    this.R.core.hook('passShadows', function (X) {
      const s = S.st;
      if (s.cull && s.mode === 'inside' && !s.rect && X.P.intShadows !== GE_INT_SH[1] && this.shC && this.shC.length) {
        s.skipped++;
        X.SM = null;
        return;
      }
      return fs.call(this, X);
    });
    const fa = this.R.core.hook('aeStep');
    if (typeof fa === 'function')
      this.R.core.hook('aeStep', function (P, src, dt) {
        const k = S.k;
        if (k < .002)
          return fa.call(this, P, src, dt);
        const m0 = P.autoExpMax ?? 1.3; /* inside, the exposure may open further */
        return fa.call(this, { ...P, autoExpMax: m0 + ((P.intExpMax ?? 3) - m0) * k }, src, dt);
      });
  }
  clearScene(X) {
    target(X.g);
    const cc = gl.getParameter(gl.COLOR_CLEAR_VALUE);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(cc[0], cc[1], cc[2], cc[3]);
  }
  scissor(X, R) {
    const w = X.w, h = X.h, x0 = Math.max(0, Math.floor((R[0] * .5 + .5) * w) - 2), y0 = Math.max(0, Math.floor((R[1] * .5 + .5) * h) - 2), x1 = Math.min(w, Math.ceil((R[2] * .5 + .5) * w) + 2), y1 = Math.min(h, Math.ceil((R[3] * .5 + .5) * h) + 2);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
  }
  /* VP narrowed to a rectangle of the screen (an off-centre frustum through the doorway): clip x' = sx (x - cx w), the same for y */
  narrow(VP, R) {
    const M = new Float32Array(VP), sx = 2 / Math.max(R[2] - R[0], 1e-4), sy = 2 / Math.max(R[3] - R[1], 1e-4), cx = (R[0] + R[2]) / 2, cy = (R[1] + R[3]) / 2;
    for (let c = 0; c < 4; c++) {
      M[c * 4] = sx * (VP[c * 4] - cx * VP[c * 4 + 3]);
      M[c * 4 + 1] = sy * (VP[c * 4 + 1] - cy * VP[c * 4 + 3]);
    }
    return M;
  }
  /* the doorway on screen: its corners through VP, clipped at the near plane (z + w >= 0), as a rectangle in -1..1; null when it is not on screen */
  rect(VP, pts) {
    const C = pts.map(p => [VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13], VP[2] * p[0] + VP[6] * p[1] + VP[10] * p[2] + VP[14], VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]]), out = [];
    for (let i = 0; i < C.length; i++) {
      const a = C[i], b = C[(i + 1) % C.length], da = a[2] + a[3], db = b[2] + b[3];
      if (da >= 0)
        out.push(a);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        out.push(a.map((v, k) => v + (b[k] - v) * t));
      }
    }
    if (!out.length)
      return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const c of out) {
      const w = Math.max(c[3], 1e-6), x = c[0] / w, y = c[1] / w;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    x0 = Math.max(x0, -1);
    y0 = Math.max(y0, -1);
    x1 = Math.min(x1, 1);
    y1 = Math.min(y1, 1);
    return x0 < x1 && y0 < y1 ? [x0, y0, x1, y1] : null;
  }
  /* on the planet (world envelope Planet) VP is in the bent space: the doorway's corners are bent the same way (as geBend does in the shaders) */
  bent(X, pts) {
    return X.PN && typeof GPL !== 'undefined' ? pts.map(p => GPL.bend(p, X.PN.R)) : pts;
  }
  /* each frame, before the clouds: which room the camera is in, and where its door is on screen */
  frame(X) {
    const s = this.st = this.fresh();
    if (!this.rooms.length)
      return;
    this.wrap();
    const P = X.P;
    if (P.intOn === false || !X.geoOn)
      return;
    const e = X.eye, VP = X.VP;
    s.cull = P.intCull !== GE_INT_CULL[1];
    for (const r of this.rooms) {
      const L = this.toL(r, e[0], e[1], e[2]), p = r.portals[0];
      const inside = Math.abs(L[0]) < r.W / 2 && Math.abs(L[2]) < r.D / 2 && L[1] > -.5 && L[1] < r.H, door = Math.abs(L[0] - r.dx) < r.dw / 2 + .15 && L[2] > r.D / 2 - .35 && L[2] < r.D / 2 + r.t + .35 && L[1] > -.5 && L[1] < r.dh + .2;
      if (inside || door) {
        s.room = r;
        s.mode = inside ? 'inside' : 'doorway';
        s.rect = door ? [-1, -1, 1, 1] : this.rect(VP, this.bent(X, p.pts));
        break;
      }
    }
    for (const r of this.rooms) {
      let R = null;
      if (s.room === r && s.mode !== 'outside')
        R = s.mode === 'doorway' ? [-1, -1, 1, 1] : null;
      else {
        const p = r.portals[0], front = (e[0] - p.c[0]) * p.n[0] + (e[2] - p.c[2]) * p.n[2] > 0;
        R = front ? this.rect(VP, this.bent(X, p.pts)) : null;
      } /* outside: the inside only through a door facing the camera */
      r.view = R;
    }
    s.portal = s.rect ? 'on screen' : 'off screen';
  }
  uniforms(X, r) {
    const P = X.P, U = X.U, p = r.portals[0], ic = hex2lin(/^#[0-9a-f]{6}$/i.test(P.indoorCol || '') ? P.indoorCol : '#ffe0b8'), as = X.ambS || [.3, .3, .3], day = (P.indoorDay ?? true) ? Math.min(1, (as[0] * .2126 + as[1] * .7152 + as[2] * .0722) / .42) : 1;
    const lc = hex2lin(/^#[0-9a-f]{6}$/i.test(P.intLampCol || '') ? P.intLampCol : '#ffd6a0'), c = Math.cos(r.yaw), s = Math.sin(r.yaw);
    return { ...U, uIrL: [r.lamp[0], r.lamp[1], r.lamp[2], P.intLampK ?? 2.5], uIrLC: lc, uIrDc: [p.c[0], p.c[1], p.c[2], p.hw], uIrDr: [p.rt[0], p.rt[1], p.rt[2], p.y0], uIrDn: [p.n[0], p.n[1], p.n[2], p.y1],
      uIrK: [P.intLamp === false ? 0 : 1, P.intDoorLight ?? 1, P.intFill ?? 1, 0], uIrFill: ic.map(v => v * (P.indoorK ?? .25) * day), uIrX: [c, 0, -s], uIrZ: [s, 0, c] };
  }
  prog() {
    if (!this.prg && !this.failed) {
      try {
        this.prg = geProgram(GE_INT_FS(), GE_INT_VS);
        this.prgD = geProgram(GE_HEAD + `out vec4 o; void main(){ o=vec4(0.); }`, GE_INT_VS);
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 500);
        if (this.R.log)
          this.R.log.add('interiors shader', this.failed);
      }
    }
    return this.prg;
  }
  /* the rooms in the world pass: inside = inner + jamb; doorway = everything; outside = jamb + shell, and the inside only through the door (scissored) */
  draw(X, mode) {
    const P = X.P;
    if (P.intOn === false || !X.geoOn || !this.prog())
      return;
    const s = this.st;
    gl.disable(gl.CULL_FACE);
    let calls = 0, inD = 0, inC = 0;
    for (const r of this.rooms) {
      if (!r.vao)
        continue;
      geUse(this.prg, this.uniforms(X, r));
      gl.bindVertexArray(r.vao);
      const here = s.room === r;
      if (here && s.mode === 'inside' && s.cull) {
        gl.drawArrays(gl.TRIANGLES, 0, r.nI + r.nJ);
        calls++;
        inD++;
        continue;
      }
      if ((here && s.mode === 'doorway') || !s.cull) {
        gl.drawArrays(gl.TRIANGLES, 0, r.nI + r.nJ + r.nO);
        calls++;
        inD++;
        continue;
      }
      gl.drawArrays(gl.TRIANGLES, r.nI, r.nJ + r.nO);
      calls++;
      if (r.view) {
        const sc = P.intScissor !== false && !(r.view[0] <= -1 && r.view[1] <= -1 && r.view[2] >= 1 && r.view[3] >= 1);
        if (sc)
          this.scissor(X, r.view);
        gl.drawArrays(gl.TRIANGLES, 0, r.nI);
        if (sc)
          gl.disable(gl.SCISSOR_TEST);
        calls++;
        inD++;
      }
      else
        inC++;
    }
    gl.bindVertexArray(quadVAO);
    s.calls = calls;
    s.innerDrawn = inD;
    s.innerCulled = inC;
  }
  /* the shell (every face: the walls and roof stop the sun, the doorway lets it in) into each sun cascade */
  drawDepth(P, U) {
    if (!this.rooms.length || P.intOn === false || !this.prog())
      return;
    geUse(this.prgD, { ...U });
    gl.disable(gl.CULL_FACE);
    for (const r of this.rooms) {
      if (!r.vao)
        continue;
      gl.bindVertexArray(r.vao);
      gl.drawArrays(gl.TRIANGLES, 0, r.nI + r.nJ + r.nO);
    }
    gl.bindVertexArray(quadVAO);
  }
  /* push a sphere out of the rooms' solid boxes (in each room's own frame): how deep it went in, and the way out in N */
  /* v184: a body deep inside a room (inside its walls and more than a step from the doorway) collides with the room alone: the rocks, props, caves and streamed
     chunks outside are not tested at all (setting intCollide). Returns this system then, else null. */
  only(x, y, z) {
    if (!this.rooms.length || this.P().intCollide === false)
      return null;
    for (const r of this.rooms) {
      const L = this.toL(r, x, y, z), lx = L[0], ly = L[1], lz = L[2];
      if (Math.abs(lx) < r.W / 2 - .05 && Math.abs(lz) < r.D / 2 - .05 && ly > -.5 && ly < r.H) {
        if (Math.abs(lx - r.dx) < r.dw / 2 + .6 && lz > r.D / 2 - 1.2)
          return null; /* by the doorway: the outside still counts */
        this.colSkip = (this.colSkip || 0) + 1;
        return this;
      }
    }
    return null;
  }
  collideSphere(x, y, z, rad, N) {
    let best = 0;
    for (const r of this.rooms) {
      if (!r.boxes)
        continue;
      const L = this.toL(r, x, y, z);
      if (Math.abs(L[0]) > r.W / 2 + r.t + rad + 1 || Math.abs(L[2]) > r.D / 2 + r.t + rad + 1 || L[1] < -1 - rad || L[1] > r.H + r.t + rad)
        continue;
      const c = Math.cos(r.yaw), s = Math.sin(r.yaw);
      for (const b of r.boxes) {
        if (!b.col)
          continue;
        const px = clamp(L[0], b.a[0], b.b[0]), py = clamp(L[1], b.a[1], b.b[1]), pz = clamp(L[2], b.a[2], b.b[2]);
        let ox = L[0] - px, oy = L[1] - py, oz = L[2] - pz, d = Math.hypot(ox, oy, oz), pen;
        if (d > 1e-5) {
          pen = rad - d;
          if (pen <= best)
            continue;
          ox /= d;
          oy /= d;
          oz /= d;
        }
        else {
          const m = [[L[0] - b.a[0], -1, 0], [b.b[0] - L[0], 1, 0], [L[1] - b.a[1], -1, 1], [b.b[1] - L[1], 1, 1], [L[2] - b.a[2], -1, 2], [b.b[2] - L[2], 1, 2]].sort((p, q) => p[0] - q[0])[0];
          pen = m[0] + rad;
          if (pen <= best)
            continue;
          ox = oy = oz = 0;
          if (m[2] === 0)
            ox = m[1];
          else if (m[2] === 1)
            oy = m[1];
          else
            oz = m[1];
        }
        best = pen;
        N[0] = c * ox + s * oz;
        N[1] = oy;
        N[2] = -s * ox + c * oz;
      }
    }
    return best;
  }
  /* one frame's draw calls and triangles per pass (the core's GL check), with where the camera is: run it inside and outside to compare */
  measure() {
    Predator.passLog = null;
    Predator.glCheck = 1;
    const t0 = performance.now();
    return new Promise(done => {
      const poll = () => {
        const L = Predator.passLog;
        if (!L && performance.now() - t0 < 8000)
          return setTimeout(poll, 50);
        const ps = (L || []).filter(q => q.calls > 0);
        done({ mode: this.st.mode, portal: this.st.portal, skipped: this.st.skipped, calls: ps.reduce((a, q) => a + q.calls, 0), tris: ps.reduce((a, q) => a + q.tris, 0), passes: Object.fromEntries(ps.map(q => [q.name, q.calls + ' / ' + q.tris])) });
      };
      poll();
    });
  }
  report() {
    const s = this.st, P = this.P();
    return { rooms: this.rooms.map(r => ({ id: r.id, at: [+r.x.toFixed(1), +r.y.toFixed(2), +r.z.toFixed(1)], yaw: +(r.yaw * 180 / Math.PI).toFixed(1), size: [r.W, r.D, r.H], tris: r.tris, faces: { inner: r.nI / 6, jamb: r.nJ / 6, outer: r.nO / 6 }, insideSeen: this.st.room === r && this.st.mode !== 'outside' ? 'camera in it' : r.view ? 'through the door' : 'culled' })),
      mode: s.mode, room: s.room ? s.room.id : null, portal: s.portal, rect: s.rect ? s.rect.map(v => +v.toFixed(3)) : null, culling: P.intCull || GE_INT_CULL[0], passesSkipped: s.skipped, roomDraws: s.calls, insideK: +this.k.toFixed(3), exposure: +(this.R.renderer.ae ?? 1).toFixed(3), colliders: this.colN, camera: this.cam ? (this.cam.walk ? 'walk' : 'test') : 'engine' };
  }
  line() {
    const s = this.st;
    if (!this.rooms.length)
      return 'interiors: no room (command interior x z)';
    return `interiors: ${this.rooms.length} room(s) · ${this.colSkip || 0} outside collision tests skipped · camera ${s.mode}${s.room ? ' room ' + s.room.id : ''} · door ${s.portal || '-'}${s.rect ? ' [' + s.rect.map(v => v.toFixed(2)).join(',') + ']' : ''} · ${s.skipped} outside passes skipped · ${s.calls} room draws (${s.innerDrawn} insides drawn, ${s.innerCulled} culled) · exposure ${(this.R.renderer.ae ?? 1).toFixed(2)}`;
  }
}
GameEngine.schema.Interiors = { intCollide: { v: true, label: 'Deep inside a room: collide with the room only (nothing outside is tested)' }, intOn: { v: true, label: 'Interiors: draw the rooms (command interior x z places a test room with a door)' },
  intCull: { v: GE_INT_CULL[0], options: GE_INT_CULL, label: 'Culling: inside, the outside only through the door; outside, the inside only through the door' },
  intScissor: { v: true, label: 'Portal culling: scissor the outside (inside) or the inside (outside) to the doorway\'s rectangle on screen' },
  intNarrow: { v: true, label: 'Portal culling: narrow the culling frustum to the doorway (fewer terrain pieces and plants)' },
  intShadows: { v: GE_INT_SH[0], options: GE_INT_SH, label: 'Sun shadows while inside with no door on screen' },
  intLamp: { v: true, label: 'Ceiling lamp on' }, intLampCol: '#ffd6a0', intLampK: [2.5, 0, 20, .1, 'Ceiling lamp: brightness'],
  intDoorLight: [1, 0, 4, .05, 'Light through the doorway (sky, sun, bounce)'], intFill: [1, 0, 4, .05, 'Interior fill (the light probes\' interior light: its colour and brightness)'],
  intExpMax: [3, 1, 8, .1, 'Auto exposure: how far it may open while inside'],
  intLevel: { v: true, label: 'Level the ground under a new room (pad tool)' }, intW: [6, 3, 16, .1, 'New room: width (m)'], intD: [5, 3, 16, .1, 'New room: depth (m)'], intH: [2.8, 2.3, 6, .05, 'New room: height (m)'],
  _note: 'Rooms you can walk into. The doorway is a portal: from inside, the outside is drawn only through it (sky, terrain, plants, water and clouds skipped when it is off screen); from outside, the inside only through it. Inside, the lamp, the light probes\' interior light and the light through the door take over, and the exposure adapts.' };
