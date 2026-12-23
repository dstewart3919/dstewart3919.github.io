/* =====================================================================
   Predator Engine · network · the page's side of networking (net/pe_net.js): class NetSystem (Net).
   Off by default: until the Network setting or a `net` command turns it on, no worker is made, nothing is sent and nothing is drawn.
   What it does when on:
   the worker   one dedicated worker made from net/pe_net_worker.js (not the job pool) owns the connection, the packing, the deltas, the snapshot buffer and
          the statistics. This side only hands it the player's state and takes back where the other players are.
   state out    every simulation tick (sim/pe_fixedstep.js: the fixed step, or its tick clock when the simulation runs per frame) the player's true state
          goes to the worker: position, velocity, yaw, pitch and flags (1 in player mode, 2 on the ground, 4 swimming, 8 running, 16 jumping,
          32 shooting, 64 first person), with the tick's input frame. Out of player mode the camera's place is sent, so others see where you look from.
          The time stamp is the moment that state belongs to (the frame's time less what is left in the accumulator), not the moment it was posted.
   players in   once a frame the worker is asked where each remote player is (the interpolation delay ago, from its snapshot buffer); each one is an entity
          in the entity manager (kind 'remote player', dynamic, not collidable) and is drawn as a capsule the size of the player's pill with a visor
          for its facing, in its own colour, lit and shadowed like the other objects (drawn with them: the object switch and the shadow passes apply).
          The answer for a frame is used on the next one, so a remote player is seen one frame later than the delay says.
   roles        host or join. Every peer sends its own player and its inputs (numbered, re-sent until acknowledged); the host's acknowledgements are the
          ones that count. Each player's position is its owner's word: the host does not yet run remote players from their inputs (no prediction or
          correction yet), the inputs arrive and are acknowledged ready for that.
   transports   Loopback: the worker echoes you back to yourself as a second player (with the latency, jitter and loss settings), to test with one page.
          Tab to tab: BroadcastChannel; two tabs or windows of the same page in the same browser see each other. A tab in the background is not
          drawn by the browser, so its player stands still for the others until it is shown again.
          WebSocket: `net url ws://host:port/path` then host or join; it needs a relay that passes each binary message to the room's other clients:
          tools/net_relay.cjs (NODE_PATH=/opt/npm-tools/node_modules node tools/net_relay.cjs [port]). Run against it in v187.
   Commands: net host [room] · net join [room] · net leave · net stats · net url <address> · net room <name>      GE.net('host'), GE.net('stats')
   Report line: ping, jitter, loss, bytes a second, snapshots a second. Loopback also measures how far the echoed player is from where you were at that moment.
   Cost when on: a few small messages a tick to the worker, one draw call per remote player per pass. WebGL engine only (the WebGPU engine does not draw them yet).
   ===================================================================== */
const PE_NET_TR = ['Loopback (echo of yourself)', 'Tab to tab (same browser)', 'WebSocket (net url ...)'];
GameEngine.schema.Network = {
  netMode: { v: 'Off', options: ['Off', 'Host', 'Join'], label: 'Network' },
  netTransport: { v: PE_NET_TR[0], options: PE_NET_TR, label: 'Transport' },
  netSnapHz: [20, 5, 60, 1, 'Snapshots sent a second'],
  netDelay: [100, 0, 500, 10, 'Interpolation delay (ms): remote players are shown this far in the past'],
  netInterp: { v: 'Straight', options: ['Straight', 'Curve through the velocities (Hermite)'], label: 'Between two snapshots' },
  netExtrap: [250, 0, 1000, 10, 'Carry on along the velocity when snapshots are late, at most (ms)'],
  netDelta: { v: true, label: 'Send only what changed since the last acknowledged snapshot' },
  netAvatars: { v: true, label: 'Draw remote players' },
  netLag: [0, 0, 500, 5, 'Test line: added latency each way (ms)'],
  netJitter: [0, 0, 200, 5, 'Test line: jitter (ms)'],
  netLoss: [0, 0, 50, 1, 'Test line: loss (%)'],
  _note: 'Off: nothing runs. Host or Join starts the network worker. Loopback echoes you back as a second player; Tab to tab links tabs of this page. Commands: net host|join|leave|stats.'
};
const PE_NET_VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP, uM; ${GE_BEND} out vec3 vP,vN;
  void main(){ vP=(uM*vec4(aP,1.)).xyz; vN=mat3(uM)*aN; gl_Position=uVP*vec4(geBend(vP),1.); }`;
class NetSystem extends PESystem {
  static key = 'net';
  static needs = ['simstep', 'entityMgr', 'commands', 'player', 'frame'];
  static uses = ['events']; /* asked for when they are there */
  static programs = ['netAv', 'netAvD'];
  constructor() {
    super('net', { label: 'Network: worker, snapshots, remote players', file: 'net/pe_net.js, net/pe_net_worker.js', groups: ['Network'] });
    this.w = null;
    this.broken = '';
    this.sig = '';
    this.cfgSig = '';
    this.room = 'predator';
    this.url = '';
    this.id = 0;
    this.st = null;
    this.state = 'off';
    this.why = '';
    this.remote = new Map();
    this.asked = 0;
    this.answered = 0;
    this.mesh = null;
    this.M = new Float32Array(16);
    this.P = null;
    this.truth = [];
    this.err = { n: 0, sum: 0, max: 0, list: [], interp: 0, extrap: 0, hold: 0 };
    this.posted = 0;
    this.echo = 0;
  }
  isOn(P) {
    return P.netMode !== 'Off' && P.netMode !== undefined;
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, self = this;
    Predator.step('net', 'network: start and stop, ask the worker where the remote players are', function (dt, t, P) {
      self.frame(this, P);
    }, 117);
    /* remote players are drawn with the other objects, in the main pass and the shadow passes */
    const od = this.R.core.hook('objDraw');
    this.R.core.hook('objDraw', function (depth, U, pl) {
      od.call(this, depth, U, pl);
      if (self.remote.size)
        self.draw(depth, U);
    });
    R.commands.on('net', (what, arg) => this.cmd(what, arg), 'net host [room] | join [room] | leave | stats | url <ws://...> | room <name>: networking (settings group Network)');
    if (typeof GE !== 'undefined')
      GE.net = (what, arg) => this.cmd(what, arg);
  }
  cmd(what, arg) {
    const P = this.P;
    what = String(what || 'stats');
    if (!P)
      return { refused: 'the engine has not drawn a frame yet' };
    if (what === 'host' || what === 'join') {
      if (arg)
        this.room = String(arg);
      P.netMode = what === 'host' ? 'Host' : 'Join';
      this.frame(this.G, P);
      return { net: P.netMode, transport: P.netTransport, room: this.room, id: this.id, state: this.state, why: this.why || undefined };
    }
    if (what === 'leave') {
      P.netMode = 'Off';
      this.frame(this.G, P);
      return { net: 'Off' };
    }
    if (what === 'url') {
      this.url = String(arg || '');
      return { url: this.url };
    }
    if (what === 'room') {
      this.room = String(arg || 'predator');
      return { room: this.room };
    }
    return this.report();
  }
  ok() {
    return typeof Worker !== 'undefined' && !this.broken;
  }
  worker() {
    if (this.w || !this.ok())
      return this.w;
    try {
      const url = URL.createObjectURL(new Blob(['(' + peNetWorkerMain.toString() + ')();'], { type: 'text/javascript' }));
      const w = new Worker(url);
      w.onmessage = e => this.back(e.data);
      w.onerror = e => {
        this.broken = 'network worker error: ' + (e.message || '?');
        this.state = 'failed';
        this.why = this.broken;
      };
      this.w = w;
    }
    catch (e) {
      this.broken = String(e && e.message || e);
    }
    return this.w;
  }
  /* once a frame: follow the settings, ask for the remote players */
  frame(host, P) {
    this.P = P;
    const want = P.netMode === 'Host' || P.netMode === 'Join', kind = ['loop', 'bc', 'ws'][Math.max(0, PE_NET_TR.indexOf(P.netTransport))], sig = want ? [P.netMode, kind, this.room, this.url].join('|') : '';
    if (sig !== this.sig) {
      this.sig = sig;
      this.clear();
      if (this.offTick) {
        this.offTick();
        this.offTick = null;
      }
      if (want)
        this.offTick = this.R.simstep.onTick((tick, h, fr, P2, host2) => {
          if (this.state === 'on')
            this.tick(tick, fr, P2, host2);
        }); /* the tick listener only while the network is on */
      if (this.w && !want) {
        this.w.postMessage({ close: 1 });
        this.state = 'off';
        this.why = '';
      }
      if (want) {
        const w = this.worker();
        if (!w) {
          this.state = 'failed';
          this.why = this.broken || 'no workers here';
        }
        else {
          this.id = this.id || ((Math.random() * 4294967295) >>> 0) || 1;
          this.cfgSig = '';
          this.config(P);
          this.st = null;
          this.state = 'opening';
          this.why = '';
          w.postMessage({ open: { role: P.netMode === 'Host' ? 'host' : 'join', kind, room: this.room, url: this.url, id: this.id } });
        }
      }
    }
    if (!want || !this.w || this.state === 'failed')
      return;
    this.config(P);
    if (this.state === 'on' && this.asked - this.answered < 3) {
      this.asked++;
      this.w.postMessage({ sample: 1 });
    }
  }
  config(P) {
    const c = { snapHz: P.netSnapHz || 20, delay: P.netDelay ?? 100, extrap: P.netExtrap ?? 250, lag: P.netLag || 0, jitter: P.netJitter || 0, loss: P.netLoss || 0, delta: P.netDelta !== false, hermite: P.netInterp !== 'Straight' && P.netInterp !== undefined }, s = JSON.stringify(c);
    if (s !== this.cfgSig && this.w) {
      this.cfgSig = s;
      this.w.postMessage({ cfg: c });
    }
  }
  /* a simulation tick: the player's true state to the worker */
  tick(tick, fr, P, host) {
    if (!this.w)
      return;
    const Y = this.R.player.ply, S = this.R.simstep, t = performance.timeOrigin + performance.now() - (S.behind || 0) * 1000;
    let p, v, yaw = 0, pit = 0, f = 0;
    if (Y && Y.on) {
      p = [Y.pos[0], Y.pos[1], Y.pos[2]];
      v = [Y.vel[0], Y.vel[1], Y.vel[2]];
      yaw = Y.yaw;
      pit = Y.fp ? Y.fpPitch : Y.pitch;
      f = 1 | (Y.ms && Y.ms.grounded ? 2 : 0) | (Y.swim ? 4 : 0) | ((fr.b & 1) ? 8 : 0) | ((fr.b & 2) ? 16 : 0) | ((fr.b & 4) ? 32 : 0) | (Y.fp ? 64 : 0);
    }
    else {
      const e = this.R.frame.eye || [0, 0, 0];
      p = [e[0], e[1], e[2]];
      v = [0, 0, 0];
    }
    this.w.postMessage({ tick: { t, n: tick, p, v, yaw, pit, f, i: [fr.x, fr.z, fr.b] } });
    this.posted++;
    if (this.sig.indexOf('|loop|') > 0) {
      const T = this.truth;
      T.push(t, p[0], p[1], p[2]);
      if (T.length > 4 * 600)
        T.splice(0, 4 * 100);
    }
  }
  back(m) {
    if (m.sample) {
      this.answered = this.asked;
      this.apply(m.sample);
    }
    else if (m.stats)
      this.st = m.stats;
    else if (m.ev) {
      if (m.ev === 'open') {
        this.state = 'on';
        this.why = '';
      }
      else if (m.ev === 'error') {
        this.state = this.state === 'opening' ? 'opening' : this.state;
        this.why = m.why;
      }
      else if (m.ev === 'closed') {
        if (this.sig) {
          this.state = 'closed';
          this.why = m.why;
        }
      }
      if (this.R.events && (m.ev === 'peer' || m.ev === 'bye'))
        this.R.events.emit(m.ev === 'peer' ? 'net.peer' : 'net.bye', { id: m.id, peers: m.peers });
    }
  }
  /* where the remote players are: entities made, moved and removed */
  apply(list) {
    const E = this.R.entityMgr, seen = new Set();
    for (const s of list) {
      seen.add(s.id);
      let a = this.remote.get(s.id);
      if (!a) {
        a = { id: s.id, p: s.p.slice(), yaw: s.yaw, pit: s.pit, f: s.f, mode: s.mode, rt: s.rt, col: this.colour(s.id), ent: null };
        this.remote.set(s.id, a);
        a.ent = E.add('remote player', { pos: a.p, r: 1, static: false, collide: false, castShadow: true, comps: { model: 'avatar capsule', net: 'snapshot buffer' }, data: { net: s.id }, update: (dt, e) => {
            e.pos[0] = a.p[0];
            e.pos[1] = a.p[1];
            e.pos[2] = a.p[2];
          } });
      }
      a.p[0] = s.p[0];
      a.p[1] = s.p[1];
      a.p[2] = s.p[2];
      a.yaw = s.yaw;
      a.pit = s.pit;
      a.f = s.f;
      a.mode = s.mode;
      a.rt = s.rt;
      a.ahead = s.ahead;
      a.input = s.input;
      a.age = performance.timeOrigin + performance.now() - s.rt;
      if (this.truth.length)
        this.measure(s);
    }
    for (const [id, a] of this.remote)
      if (!seen.has(id)) {
        if (a.ent)
          E.remove(a.ent.id);
        this.remote.delete(id);
      }
  }
  clear() {
    const E = this.R.entityMgr;
    for (const a of this.remote.values())
      if (a.ent)
        E.remove(a.ent.id);
    this.remote.clear();
    this.truth.length = 0;
    this.err = { n: 0, sum: 0, max: 0, list: [], interp: 0, extrap: 0, hold: 0 };
    this.asked = this.answered = 0;
  }
  /* loopback: how far the echoed player is from where the player really was at the moment it is shown for */
  measure(s) {
    const T = this.truth, n = T.length / 4, E = this.err;
    if (n < 2)
      return;
    if (s.mode === 2) {
      E.hold++;
      return;
    }
    let i = n - 1;
    while (i > 0 && T[i * 4] > s.rt)
      i--;
    if (T[i * 4] > s.rt || i >= n - 1)
      return;
    const a = i * 4, b = a + 4, u = clamp((s.rt - T[a]) / Math.max(1e-6, T[b] - T[a]), 0, 1), x = T[a + 1] + (T[b + 1] - T[a + 1]) * u, y = T[a + 2] + (T[b + 2] - T[a + 2]) * u, z = T[a + 3] + (T[b + 3] - T[a + 3]) * u, d = Math.hypot(s.p[0] - x, s.p[1] - y, s.p[2] - z);
    E.n++;
    E.sum += d;
    if (d > E.max)
      E.max = d;
    E.list.push(d);
    if (E.list.length > 1200)
      E.list.shift();
    if (s.mode === 1)
      E.extrap++;
    else
      E.interp++;
  }
  errors() {
    const E = this.err, L = E.list.slice().sort((a, b) => a - b), q = f => L.length ? +L[Math.min(L.length - 1, Math.floor(L.length * f))].toFixed(4) : null;
    return { samples: E.n, mean: E.n ? +(E.sum / E.n).toFixed(4) : null, median: q(.5), p95: q(.95), max: +E.max.toFixed(4), between: E.interp, carriedOn: E.extrap, waiting: E.hold };
  }
  colour(id) {
    const h = ((id >>> 0) * 2654435761 >>> 0) / 4294967296, k = x => {
      const t = ((h + x) % 1) * 6;
      return clamp(Math.abs(t - 3) - 1, 0, 1) * .75 + .12;
    };
    return [k(0), k(1 / 3), k(2 / 3)];
  }
  /* ---------- drawing: a capsule with a visor per remote player ---------- */
  build() {
    const R = .34, H = .48, seg = 16, rings = 6, P = [], N = [], I = []; /* the player's pill: radius .34, half length .48 */
    for (let j = 0; j <= rings * 2 + 1; j++) {
      const top = j > rings, k = top ? j - 1 : j, a = -Math.PI / 2 + Math.PI * k / (rings * 2), cy = top ? H : -H, sy = Math.sin(a), cr = Math.cos(a);
      for (let i = 0; i <= seg; i++) {
        const b = i / seg * 6.2831853, x = Math.cos(b) * cr, z = Math.sin(b) * cr;
        P.push(x * R, cy + sy * R, z * R);
        N.push(x, sy, z);
      }
    }
    const row = seg + 1;
    for (let j = 0; j < rings * 2 + 1; j++)
      for (let i = 0; i < seg; i++) {
        const a = j * row + i, b = a + row;
        I.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const nCap = I.length;
    const bx = (cx, cy, cz, hx, hy, hz) => {
      const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      for (const n of F) {
        const o = P.length / 3, u = [n[1], n[2], n[0]], v = [n[2], n[0], n[1]];
        for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          P.push(cx + (n[0] + u[0] * su + v[0] * sv) * hx, cy + (n[1] + u[1] * su + v[1] * sv) * hy, cz + (n[2] + u[2] * su + v[2] * sv) * hz);
          N.push(n[0], n[1], n[2]);
        }
        I.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    };
    bx(0, .22, -(R - .02), .2, .08, .05); /* the visor, on the side the player faces */
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const mk = (loc, A) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(A), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
      return b;
    };
    const bufs = [mk(0, P), mk(1, N)], ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    gl.bindVertexArray(quadVAO);
    return this.mesh = { vao, bufs: [...bufs, ib], nCap, nAll: I.length };
  }
  disposeGL() {
    const m = this.mesh;
    if (m) {
      gl.deleteVertexArray(m.vao);
      for (const b of m.bufs)
        gl.deleteBuffer(b);
      this.mesh = null;
    }
  }
  draw(depth, U) {
    const P = this.P;
    if (!P || P.netAvatars === false || !this.remote.size)
      return;
    const m = this.mesh || this.build();
    const pr = depth ? (this.R.core.programs.netAvD || (this.R.core.programs.netAvD = geProgram(GE_HEAD + `out vec4 o; void main(){ o=vec4(0.); }`, PE_NET_VS))) : (this.R.core.programs.netAv || (this.R.core.programs.netAv = geProgram(GE_HEAD + `in vec3 vP,vN; layout(location=0) out vec4 o0; uniform vec4 uTint; ${GE_COMMON} ${GE_CEL}
        void main(){ vec3 n=normalize(vN), alb=uTint.rgb; float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, H=normalize(uSunL-V); int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.), sp=pow(max(dot(n,H),0.),48.)*.25*uTint.a;
          vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*sp*nl*sh; geGB(n,alb);
          if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(c,max(W.r,max(W.g,W.b)),5.),uAnime); }
          o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`, PE_NET_VS)));
    geUse(pr, { ...U });
    const M = this.M, uM = pr.u.uM, uT = pr.u.uTint;
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(m.vao);
    for (const a of this.remote.values()) {
      const c = Math.cos(a.yaw), s = Math.sin(a.yaw), on = a.f & 1, k = on ? 1 : .6; /* out of player mode: a smaller, grey marker where the camera is */
      M[0] = c * k;
      M[1] = 0;
      M[2] = -s * k;
      M[3] = 0;
      M[4] = 0;
      M[5] = k;
      M[6] = 0;
      M[7] = 0;
      M[8] = s * k;
      M[9] = 0;
      M[10] = c * k;
      M[11] = 0;
      M[12] = a.p[0];
      M[13] = a.p[1];
      M[14] = a.p[2];
      M[15] = 1;
      gl.uniformMatrix4fv(uM, false, M);
      if (depth) {
        gl.drawElements(gl.TRIANGLES, m.nAll, gl.UNSIGNED_SHORT, 0);
        continue;
      }
      const col = on ? a.col : [.45, .47, .5];
      gl.uniform4f(uT, col[0], col[1], col[2], 1);
      gl.drawElements(gl.TRIANGLES, m.nCap, gl.UNSIGNED_SHORT, 0);
      gl.uniform4f(uT, .05, .06, .08, 3);
      gl.drawElements(gl.TRIANGLES, m.nAll - m.nCap, gl.UNSIGNED_SHORT, m.nCap * 2);
    }
    gl.bindVertexArray(quadVAO);
  }
  report() {
    const s = this.st || {}, P = this.P || {};
    return { mode: P.netMode || 'Off', state: this.state, why: this.why || s.why || undefined, transport: P.netTransport, room: this.room, url: this.url || undefined, id: this.id || undefined, worker: !!this.w,
      remotePlayers: [...this.remote.values()].map(a => ({ id: a.id, pos: a.p.map(v => +v.toFixed(3)), yaw: +a.yaw.toFixed(3), flags: a.f, from: ['between snapshots', 'carried on along the velocity', 'waiting for the buffer'][a.mode], snapshotsAhead: a.ahead, shownMsBack: Math.round(a.age || 0), entity: a.ent ? a.ent.id : null })) /* shownMsBack: true between pages of one machine (it compares their clocks) */,
      ticksPosted: this.posted, asked: this.asked, stats: this.st, echoError: this.truth.length ? this.errors() : undefined };
  }
  line() {
    const P = this.P || {}, s = this.st;
    if (!P.netMode || P.netMode === 'Off')
      return 'network: off (settings group Network, or net host | join)';
    if (this.state !== 'on' || !s)
      return `network: ${P.netMode.toLowerCase()} · ${P.netTransport} · ${this.state}${this.why ? ' (' + this.why + ')' : ''}`;
    const kb = v => v >= 1000 ? (v / 1000).toFixed(1) + ' kB/s' : v + ' B/s', e = this.truth.length ? this.errors() : null;
    return `network: ${P.netMode.toLowerCase()} · ${P.netTransport} · room ${this.room} · ${s.peers.length} peer${s.peers.length === 1 ? '' : 's'}, ${this.remote.size} remote player${this.remote.size === 1 ? '' : 's'}${s.hostSeen ? '' : ' · NO HOST SEEN'} · ping ${s.ping == null ? '?' : s.ping + ' ms'} (jitter ${s.jitter} ms) · loss ${s.loss}% · out ${kb(s.outBps)}, in ${kb(s.inBps)} · snapshots ${s.snapOut}/s out, ${s.snapIn}/s in (deltas ${Math.round(s.deltaSaved * 100)}% smaller, ${s.whole} whole) · inputs ${s.inputsSent} sent, ${s.inputsAcked} acknowledged · shown ${s.delay} ms back, buffer ${s.bufferDepth}`
      + (e && e.samples ? ` · echo off by ${e.mean} m on average (95%: ${e.p95}, most ${e.max})` : '') + (s.bad || s.otherVersion ? ` · ${s.bad} bad, ${s.otherVersion} other-version messages` : '');
  }
}
