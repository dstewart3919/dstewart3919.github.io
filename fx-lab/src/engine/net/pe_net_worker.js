/* =====================================================================
   Predator Engine · network · the network worker (net/pe_net_worker.js): function peNetWorkerMain, run in its own thread.
   The page's NetSystem (net/pe_net.js) starts one dedicated worker from this function's text (a blob, the way core/pe_workers.js starts the pool; the pool
   itself is not used or changed). The worker owns the connection and all the wire work, so none of it costs the frame:
   transports   loop  an echo inside the worker: what is sent comes back as if from another player (to test with one page)
          bc    BroadcastChannel 'pe-net-<room>': every tab of the same site in the same browser
          ws    WebSocket to a relay that passes each binary message to the other clients of the room: tools/net_relay.cjs (the room is the address's path)
          Every send goes through a line conditioner: added latency, jitter and loss (settings), so any transport can be tested on a bad line.
   messages     binary, little-endian, versioned. Every message starts: 0x50, version (1), type, sender id (u32). A message with another version is counted
          and dropped.
          1 HELLO  flags u8 (1 host, 2 this is a reply); sent on opening and again every second to a peer that has not said hello yet
          2 INPUT  seq u32 (of the newest frame), count u8, then count frames, oldest first: tick u32, move x i8, move z i8, yaw u16, pitch i8, bits u16.
               The frames not yet acknowledged are sent again (at most 6), so a lost message loses nothing.
          3 SNAP   seq u32, base u32 (0 = whole state; else the differences from the sender's snapshot `base`), tick u32, time u32 (ms, sender's clock),
               acks u8 x { peer u32, last snapshot seq received from it u32, last input seq received from it u32, flags u8 (1 send me a whole one) },
               players u8 x { id u32, mask u8, then by mask: 1 position as three i16 differences in mm, 2 position as three i32 mm,
               4 velocity three i16 cm/s, 8 yaw u16, 16 pitch i8, 32 flags u8 }
          4 PING   time u32         5 PONG  the ping's time u32, to u32         6 BYE
   delta        a snapshot is written against the newest snapshot every peer has acknowledged (kept 64 back); a peer that does not hold that base says so in
          its next acks and gets a whole one; a whole one goes out anyway every 60 snapshots and when a peer says hello.
   buffer       each remote player's snapshots are kept in time order. The sender's clock is followed by the smallest transit seen (drifting up slowly), and
          the player is shown at now - that - the interpolation delay: between the two snapshots round that moment (straight, or a Hermite curve
          through the velocities), carried on along the velocity for at most the extrapolation limit when the buffer runs dry.
   stats        ping (round trip) and jitter (RFC 3550 style), loss from gaps in the snapshot numbers, bytes and messages a second each way, inputs sent and
          acknowledged, how much smaller the deltas are, the buffer depth.
   Talks to the page with: in {cfg} {open:{role,kind,room,url,id}} {close} {tick:{t,n,p,v,yaw,pit,f,i}} {sample} {stats}; out {ev} {sample} {stats}.
   ===================================================================== */
function peNetWorkerMain() {
  'use strict';
  const VER = 1, MAGIC = 0x50, HELLO = 1, INPUT = 2, SNAP = 3, PING = 4, PONG = 5, BYE = 6, M_PS = 1, M_PF = 2, M_V = 4, M_YAW = 8, M_PIT = 16, M_FL = 32, TAU = 6.283185307179586, FULL = 27;
  const now = () => performance.timeOrigin + performance.now(); /* ms on the wall clock: the same line in every thread and tab of one machine */
  const u32 = t => Math.floor(t) % 4294967296;
  const wrap = (a, b) => {
    let d = (a - b) % 4294967296;
    if (d > 2147483648)
      d -= 4294967296;
    else if (d < -2147483648)
      d += 4294967296;
    return d;
  }; /* a - b on the 32-bit clock */
  const cl = (v, a, b) => v < a ? a : v > b ? b : v, ci8 = v => cl(Math.round(v), -127, 127), ci16 = v => cl(Math.round(v), -32767, 32767), ci32 = v => cl(Math.round(v), -2147483647, 2147483647), q16 = a => ((Math.round(a / TAU * 65536) % 65536) + 65536) % 65536;
  const cfg = { snapHz: 20, inputHz: 30, delay: 100, extrap: 250, lag: 0, jitter: 0, loss: 0, delta: true, hermite: false, keyEvery: 60, timeout: 4000 };
  let me = 0, echoId = 0, role = '', kind = '', room = '', tr = null, open = false, why = '', timers = [];
  const peers = new Map(), players = new Map(), hist = new Map(), line = [];
  let nextSnap = 0, nextIn = 0, cur = null, snapSeq = 0, lastSnapAt = 0, forceFull = true, sinceKey = 0, inputSeq = 0, lastInputAt = 0, pend = [], ackedInput = 0;
  let C = null, last = null, rate = { outBps: 0, inBps: 0, snapOut: 0, snapIn: 0, inputOut: 0, msgOut: 0, msgIn: 0 };
  const zero = () => ({ outB: 0, inB: 0, outN: 0, inN: 0, snapOut: 0, snapIn: 0, inOut: 0, inIn: 0, simDrop: 0, fullB: 0, deltaB: 0, full: 0, deltaN: 0, bad: 0, badVer: 0, undec: 0 });
  /* ---------- packing ---------- */
  class W {
    constructor() {
      this.b = new ArrayBuffer(256);
      this.v = new DataView(this.b);
      this.n = 0;
    }
    need(k) {
      if (this.n + k > this.b.byteLength) {
        const b = new ArrayBuffer(Math.max(this.b.byteLength * 2, this.n + k));
        new Uint8Array(b).set(new Uint8Array(this.b));
        this.b = b;
        this.v = new DataView(b);
      }
    }
    u8(x) {
      this.need(1);
      this.v.setUint8(this.n, x);
      this.n += 1;
      return this;
    }
    i8(x) {
      this.need(1);
      this.v.setInt8(this.n, x);
      this.n += 1;
      return this;
    }
    u16(x) {
      this.need(2);
      this.v.setUint16(this.n, x, true);
      this.n += 2;
      return this;
    }
    i16(x) {
      this.need(2);
      this.v.setInt16(this.n, x, true);
      this.n += 2;
      return this;
    }
    u32(x) {
      this.need(4);
      this.v.setUint32(this.n, x >>> 0, true);
      this.n += 4;
      return this;
    }
    i32(x) {
      this.need(4);
      this.v.setInt32(this.n, x, true);
      this.n += 4;
      return this;
    }
    head(type) {
      this.n = 0;
      return this.u8(MAGIC).u8(VER).u8(type).u32(me);
    }
    out() {
      return this.b.slice(0, this.n);
    }
  }
  class Rd {
    constructor(buf) {
      this.v = new DataView(buf);
      this.n = 0;
    } /* reading past the end throws: the message is counted as bad */
    u8() {
      return this.v.getUint8(this.n++);
    }
    i8() {
      return this.v.getInt8(this.n++);
    }
    u16() {
      const x = this.v.getUint16(this.n, true);
      this.n += 2;
      return x;
    }
    i16() {
      const x = this.v.getInt16(this.n, true);
      this.n += 2;
      return x;
    }
    u32() {
      const x = this.v.getUint32(this.n, true);
      this.n += 4;
      return x;
    }
    i32() {
      const x = this.v.getInt32(this.n, true);
      this.n += 4;
      return x;
    }
  }
  const w = new W();
  const quant = s => ({ id: me, x: ci32(s.p[0] * 1000), y: ci32(s.p[1] * 1000), z: ci32(s.p[2] * 1000), vx: ci16(s.v[0] * 100), vy: ci16(s.v[1] * 100), vz: ci16(s.v[2] * 100), yaw: q16(s.yaw || 0), pit: ci8((s.pit || 0) * 80), fl: s.f & 255 });
  function writePlayer(q, b) {
    w.u32(q.id);
    const mi = w.n;
    w.u8(0);
    let m = 0, dx = 0, dy = 0, dz = 0;
    if (!b)
      m = M_PF | M_V | M_YAW | M_PIT | M_FL;
    else {
      dx = q.x - b.x;
      dy = q.y - b.y;
      dz = q.z - b.z;
      if (dx || dy || dz)
        m |= (Math.abs(dx) < 32768 && Math.abs(dy) < 32768 && Math.abs(dz) < 32768) ? M_PS : M_PF;
      if (q.vx !== b.vx || q.vy !== b.vy || q.vz !== b.vz)
        m |= M_V;
      if (q.yaw !== b.yaw)
        m |= M_YAW;
      if (q.pit !== b.pit)
        m |= M_PIT;
      if (q.fl !== b.fl)
        m |= M_FL;
    }
    if (m & M_PS)
      w.i16(dx).i16(dy).i16(dz);
    if (m & M_PF)
      w.i32(q.x).i32(q.y).i32(q.z);
    if (m & M_V)
      w.i16(q.vx).i16(q.vy).i16(q.vz);
    if (m & M_YAW)
      w.u16(q.yaw);
    if (m & M_PIT)
      w.i8(q.pit);
    if (m & M_FL)
      w.u8(q.fl);
    w.v.setUint8(mi, m);
  }
  function readPlayer(r, base) {
    const id = r.u32(), m = r.u8(), b = base ? base.get(id) : null;
    if ((m & M_PS) && !b)
      throw new Error('no base');
    const q = b ? { ...b } : { id, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pit: 0, fl: 0 };
    if (m & M_PS) {
      q.x = b.x + r.i16();
      q.y = b.y + r.i16();
      q.z = b.z + r.i16();
    }
    if (m & M_PF) {
      q.x = r.i32();
      q.y = r.i32();
      q.z = r.i32();
    }
    if (m & M_V) {
      q.vx = r.i16();
      q.vy = r.i16();
      q.vz = r.i16();
    }
    if (m & M_YAW)
      q.yaw = r.u16();
    if (m & M_PIT)
      q.pit = r.i8();
    if (m & M_FL)
      q.fl = r.u8();
    return q;
  }
  /* ---------- the line: latency, jitter, loss, then the transport ---------- */
  function raw(buf) {
    try {
      if (kind === 'loop')
        recv(buf, true);
      else if (kind === 'bc') {
        if (tr)
          tr.postMessage(buf);
      }
      else if (kind === 'ws') {
        if (tr && tr.readyState === 1)
          tr.send(buf);
      }
    }
    catch (e) {
      why = String(e && e.message || e);
    }
  }
  function send(buf) {
    C.outB += buf.byteLength;
    C.outN++;
    if (cfg.loss > 0 && Math.random() * 100 < cfg.loss) {
      C.simDrop++;
      return;
    }
    const d = cfg.lag + (cfg.jitter > 0 ? Math.random() * cfg.jitter : 0);
    if (d <= 0 && kind !== 'loop') {
      raw(buf);
      return;
    }
    line.push({ at: now() + d, buf });
  }
  function pump() {
    if (!line.length)
      return;
    const t = now();
    let k = 0;
    for (let i = 0; i < line.length; i++) {
      const m = line[i];
      if (m.at <= t)
        raw(m.buf);
      else
        line[k++] = m;
    }
    line.length = k;
  }
  /* ---------- sending ---------- */
  function hello(reply) {
    send(w.head(HELLO).u8((role === 'host' ? 1 : 0) | (reply ? 2 : 0)).out());
  }
  function sendSnap(keep) {
    if (!cur || !open)
      return;
    const t = now(), q = quant(cur);
    if (keep) {
      q.vx = q.vy = q.vz = 0;
    }
    let base = 0, bq = null;
    if (cfg.delta && !forceFull && sinceKey < cfg.keyEvery && peers.size) {
      let mn = Infinity;
      for (const p of peers.values())
        mn = Math.min(mn, p.ackedSnap || 0);
      if (mn > 0 && hist.has(mn)) {
        base = mn;
        bq = hist.get(mn);
      }
    }
    if (!base) {
      sinceKey = 0;
      forceFull = false;
      C.full++;
    }
    else {
      sinceKey++;
      C.deltaN++;
    }
    const seq = ++snapSeq;
    hist.set(seq, q);
    hist.delete(seq - 64);
    w.head(SNAP).u32(seq).u32(base).u32(cur.n >>> 0).u32(u32(keep ? t : cur.t));
    const n = Math.min(peers.size, 255);
    w.u8(n);
    let k = 0;
    for (const p of peers.values()) {
      if (k++ >= n)
        break;
      w.u32(p.id).u32(p.lastSnapSeq).u32(p.lastInputSeq).u8(p.needFull ? 1 : 0);
    }
    w.u8(1);
    const a = w.n;
    writePlayer(q, bq);
    C.fullB += FULL;
    C.deltaB += w.n - a;
    send(w.out());
    C.snapOut++;
    lastSnapAt = t;
  }
  function sendInput() {
    if (!pend.length || !open)
      return;
    const k = Math.min(pend.length, 6), fr = pend.slice(-k);
    w.head(INPUT).u32(fr[k - 1].seq).u8(k);
    for (const f of fr)
      w.u32(f.n).i8(f.x).i8(f.z).u16(f.yaw).i8(f.pit).u16(f.b);
    send(w.out());
    C.inOut++;
    lastInputAt = now();
  }
  /* ---------- receiving ---------- */
  function peer(id) {
    let p = peers.get(id);
    if (!p) {
      p = { id, host: false, seen: 0, snaps: new Map(), lastSnapSeq: 0, lastInputSeq: 0, lastInput: null, needFull: false, ackedSnap: 0, ackedInput: 0, rtt: null, off: null, jit: 0, lastD: null, gotC: 0, lostC: 0, win: [], loss: 0 };
      peers.set(id, p);
      forceFull = true;
      postMessage({ ev: 'peer', id, peers: peers.size });
    }
    return p;
  }
  function drop(p) {
    peers.delete(p.id);
    for (const [id, pl] of players)
      if (pl.peer === p.id)
        players.delete(id);
    postMessage({ ev: 'bye', id: p.id, peers: peers.size });
  }
  function recv(buf, echo) {
    if (!C || !(buf instanceof ArrayBuffer) || buf.byteLength < 7) {
      if (C)
        C.bad++;
      return;
    }
    C.inB += buf.byteLength;
    C.inN++;
    try {
      const r = new Rd(buf);
      if (r.u8() !== MAGIC) {
        C.bad++;
        return;
      }
      if (r.u8() !== VER) {
        C.badVer++;
        return;
      }
      const type = r.u8();
      let from = r.u32();
      if (echo)
        from = echoId;
      else if (from === me || !from)
        return;
      const tN = now(), mine = id => id === me || (echo && id === echoId), p = peer(from);
      p.seen = tN;
      if (type === HELLO) {
        const fl = r.u8();
        p.host = !!(fl & 1);
        p.hi = true;
        forceFull = true;
        if (!(fl & 2))
          hello(true);
      }
      else if (type === BYE)
        drop(p);
      else if (type === PING) {
        const t = r.u32();
        send(w.head(PONG).u32(t).u32(from).out());
      }
      else if (type === PONG) {
        const t = r.u32(), to = r.u32();
        if (mine(to)) {
          const rtt = wrap(u32(tN), t);
          if (rtt >= 0 && rtt < 60000)
            p.rtt = p.rtt == null ? rtt : p.rtt + (rtt - p.rtt) * .25;
        }
      }
      else if (type === INPUT) {
        const seq = r.u32(), k = r.u8();
        let f = null;
        for (let i = 0; i < k; i++)
          f = { n: r.u32(), x: r.i8(), z: r.i8(), yaw: r.u16(), pit: r.i8(), b: r.u16() };
        if (seq > p.lastInputSeq) {
          C.inIn += Math.min(k, seq - p.lastInputSeq);
          p.lastInputSeq = seq;
          p.lastInput = f;
        }
      }
      else if (type === SNAP) {
        const seq = r.u32(), base = r.u32(), tick = r.u32(), time = r.u32(), nA = r.u8();
        for (let i = 0; i < nA; i++) {
          const id = r.u32(), s = r.u32(), ii = r.u32(), fl = r.u8();
          if (mine(id)) {
            if (s > p.ackedSnap)
              p.ackedSnap = s;
            if (ii > p.ackedInput)
              p.ackedInput = ii;
            if (fl & 1)
              forceFull = true;
          }
        }
        {
          let a = 0, host = false;
          for (const q of peers.values())
            if (q.host)
              host = true;
          for (const q of peers.values())
            if (!host || q.host)
              a = Math.max(a, q.ackedInput);
          if (a > ackedInput) {
            ackedInput = a;
            pend = pend.filter(f => f.seq > a);
          }
        } /* the host's word counts; without a host, anyone's */
        if (seq > p.lastSnapSeq) {
          if (p.lastSnapSeq)
            p.lostC += seq - p.lastSnapSeq - 1;
        }
        else
          p.lostC = Math.max(0, p.lostC - 1);
        p.gotC++;
        const bm = base ? p.snaps.get(base) : null;
        if (base && !bm) {
          p.needFull = true;
          C.undec++;
          if (seq > p.lastSnapSeq)
            p.lastSnapSeq = seq;
          return;
        }
        const nP = r.u8(), st = new Map();
        for (let i = 0; i < nP; i++) {
          const q = readPlayer(r, bm);
          st.set(q.id, q);
        }
        p.snaps.set(seq, st);
        for (const k of p.snaps.keys())
          if (k < seq - 64)
            p.snaps.delete(k);
        if (!base)
          p.needFull = false;
        const fresh = seq > p.lastSnapSeq;
        if (fresh)
          p.lastSnapSeq = seq;
        C.snapIn++;
        const d = wrap(u32(tN), time), tS = tN - d;
        p.off = p.off == null ? d : d < p.off ? d : p.off + (d - p.off) * .002;
        if (fresh) {
          if (p.lastD != null)
            p.jit += (Math.abs(d - p.lastD) - p.jit) / 16;
          p.lastD = d;
        }
        for (const q of st.values()) {
          const pid = echo ? echoId : q.id;
          if (pid === me)
            continue;
          let pl = players.get(pid);
          if (!pl)
            players.set(pid, pl = { id: pid, peer: from, buf: [] });
          const e = { t: tS, tick, p: [q.x / 1000, q.y / 1000, q.z / 1000], v: [q.vx / 100, q.vy / 100, q.vz / 100], yaw: q.yaw / 65536 * TAU, pit: q.pit / 80, f: q.fl }, B = pl.buf;
          let i = B.length;
          while (i > 0 && B[i - 1].t > e.t)
            i--;
          if (i > 0 && B[i - 1].t === e.t)
            B[i - 1] = e;
          else
            B.splice(i, 0, e);
          if (B.length > 128)
            B.shift();
        }
      }
    }
    catch (e) {
      C.bad++;
    }
  }
  /* ---------- the snapshot buffer: where each remote player is, the interpolation delay ago ---------- */
  function sample() {
    const t = now(), out = [];
    for (const pl of players.values()) {
      const p = peers.get(pl.peer), B = pl.buf;
      if (!p || p.off == null || !B.length)
        continue;
      const rt = t - p.off - cfg.delay;
      let i = B.length - 1;
      while (i > 0 && B[i].t > rt)
        i--;
      const a = B[i];
      let P3, yaw = a.yaw, pit = a.pit, mode = 0, V = a.v;
      if (a.t > rt) {
        P3 = a.p.slice();
        mode = 2;
      } /* nothing that old yet: the first one */
      else if (i === B.length - 1) {
        const dt = Math.min(rt - a.t, cfg.extrap) / 1000;
        P3 = [a.p[0] + a.v[0] * dt, a.p[1] + a.v[1] * dt, a.p[2] + a.v[2] * dt];
        mode = rt - a.t > 1 ? 1 : 0;
      } /* the buffer ran dry: on along the velocity, for a while */
      else {
        const b = B[i + 1], T = (b.t - a.t) / 1000, u = cl((rt - a.t) / (b.t - a.t), 0, 1);
        if (cfg.hermite && T < .5) {
          const u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
          P3 = [0, 1, 2].map(k => h00 * a.p[k] + h10 * T * a.v[k] + h01 * b.p[k] + h11 * T * b.v[k]);
        }
        else
          P3 = [a.p[0] + (b.p[0] - a.p[0]) * u, a.p[1] + (b.p[1] - a.p[1]) * u, a.p[2] + (b.p[2] - a.p[2]) * u];
        let dy = (b.yaw - a.yaw) % TAU;
        if (dy > Math.PI)
          dy -= TAU;
        else if (dy < -Math.PI)
          dy += TAU;
        yaw = a.yaw + dy * u;
        pit = a.pit + (b.pit - a.pit) * u;
        V = [a.v[0] + (b.v[0] - a.v[0]) * u, a.v[1] + (b.v[1] - a.v[1]) * u, a.v[2] + (b.v[2] - a.v[2]) * u];
      }
      const ahead = B.length - 1 - i;
      if (i > 1)
        B.splice(0, i - 1);
      out.push({ id: pl.id, rt, p: P3, v: V, yaw, pit, f: a.f, mode, ahead, host: p.host, input: p.lastInput });
    }
    postMessage({ sample: out, t });
  }
  /* ---------- stats ---------- */
  function second() {
    const t = now(), dt = Math.max(.001, (t - last.t) / 1000), d = k => (C[k] - last[k]) / dt;
    rate = { outBps: d('outB'), inBps: d('inB'), snapOut: d('snapOut'), snapIn: d('snapIn'), inputOut: d('inOut'), msgOut: d('outN'), msgIn: d('inN') };
    last = { ...C, t };
    for (const p of peers.values()) {
      p.win.push([p.gotC, p.lostC]);
      p.gotC = 0;
      p.lostC = 0;
      if (p.win.length > 5)
        p.win.shift();
      let g = 0, l = 0;
      for (const x of p.win) {
        g += x[0];
        l += x[1];
      }
      p.loss = g + l ? l / (g + l) : 0;
      if (t - p.seen > cfg.timeout)
        drop(p);
    }
    if (open) {
      send(w.head(PING).u32(u32(t)).out());
    }
    postMessage({ stats: stats() });
  }
  function stats() {
    const ps = [...peers.values()], n = ps.length || 1, avg = f => ps.reduce((s, p) => s + (f(p) || 0), 0) / n;
    let depth = 0, np = 0;
    for (const pl of players.values()) {
      depth += pl.buf.length;
      np++;
    }
    return { open, role, kind, room, why, id: me, peers: ps.map(p => ({ id: p.id, host: p.host, ping: p.rtt == null ? null : Math.round(p.rtt), jitter: +p.jit.toFixed(1), loss: +(p.loss * 100).toFixed(1), acked: p.ackedSnap, got: p.lastSnapSeq, inputsFrom: p.lastInputSeq })),
      hostSeen: role === 'host' || ps.some(p => p.host), players: np, ping: ps.some(p => p.rtt != null) ? Math.round(avg(p => p.rtt)) : null, jitter: +avg(p => p.jit).toFixed(1), loss: +(avg(p => p.loss) * 100).toFixed(1),
      outBps: Math.round(rate.outBps), inBps: Math.round(rate.inBps), snapOut: +rate.snapOut.toFixed(1), snapIn: +rate.snapIn.toFixed(1), inputOut: +rate.inputOut.toFixed(1), msgOut: +rate.msgOut.toFixed(1), msgIn: +rate.msgIn.toFixed(1),
      inputsSent: inputSeq, inputsAcked: ackedInput, inputsWaiting: pend.length, snapshotsSent: snapSeq, whole: C ? C.full : 0, deltas: C ? C.deltaN : 0, deltaSaved: C && C.fullB ? +(1 - C.deltaB / C.fullB).toFixed(3) : 0,
      bytesOut: C ? C.outB : 0, bytesIn: C ? C.inB : 0, lineDropped: C ? C.simDrop : 0, bad: C ? C.bad : 0, otherVersion: C ? C.badVer : 0, noBase: C ? C.undec : 0, bufferDepth: np ? +(depth / np).toFixed(1) : 0, delay: cfg.delay, version: VER };
  }
  /* ---------- open, close ---------- */
  function shut() {
    if (open && C) {
      try {
        raw(w.head(BYE).out());
      }
      catch (e) { }
    }
    for (const t of timers)
      clearInterval(t);
    timers = [];
    if (tr && tr.close) {
      try {
        tr.close();
      }
      catch (e) { }
    }
    tr = null;
    open = false;
    peers.clear();
    players.clear();
    hist.clear();
    line.length = 0;
    pend = [];
    cur = null;
  }
  function start(o) {
    shut();
    me = (o.id >>> 0) || 1;
    echoId = ((me ^ 0x5a5a5a5a) >>> 0) || 2;
    role = o.role || 'host';
    kind = o.kind || 'loop';
    room = String(o.room || 'predator');
    why = '';
    C = zero();
    last = { ...C, t: now() };
    snapSeq = 0;
    lastSnapAt = 0;
    nextSnap = 0;
    nextIn = 0;
    forceFull = true;
    sinceKey = 0;
    inputSeq = 0;
    lastInputAt = 0;
    ackedInput = 0;
    try {
      if (kind === 'loop') {
        tr = {};
        open = true;
      }
      else if (kind === 'bc') {
        tr = new BroadcastChannel('pe-net-' + room);
        tr.onmessage = e => recv(e.data, false);
        open = true;
      }
      else if (kind === 'ws') {
        if (!o.url)
          throw new Error('no WebSocket address (net url ws://...)');
        const wu = /^wss?:\/\/[^\/?#]+\/?$/.test(o.url) ? o.url.replace(/\/?$/, '/') + encodeURIComponent(room) : o.url; /* the room is the address's path (tools/net_relay.cjs); an address that already has a path is used as it is */
        tr = new WebSocket(wu);
        tr.binaryType = 'arraybuffer';
        tr.onopen = () => {
          open = true;
          why = '';
          hello(false);
          postMessage({ ev: 'open', kind });
        };
        tr.onmessage = e => {
          if (e.data instanceof ArrayBuffer)
            recv(e.data, false);
        };
        tr.onerror = () => {
          why = 'WebSocket error (' + o.url + ')';
          postMessage({ ev: 'error', why });
        };
        tr.onclose = () => {
          open = false;
          if (!why)
            why = 'WebSocket closed';
          postMessage({ ev: 'closed', why });
        };
        why = 'connecting';
      }
      else
        throw new Error('no transport ' + kind);
    }
    catch (e) {
      why = String(e && e.message || e);
      open = false;
      postMessage({ ev: 'error', why });
      return;
    }
    timers.push(setInterval(() => {
      if (open && kind !== 'loop')
        for (const p of peers.values())
          if (!p.hi) {
            hello(false);
            break;
          }
    }, 1000)); /* v187: a peer known only from its snapshots (its hello or ours was lost on the line): ask again until it answers, so who the host is always arrives */
    timers.push(setInterval(pump, 4), setInterval(second, 1000), setInterval(() => {
      if (open && cur && now() - lastSnapAt > 500)
        sendSnap(true);
    }, 250)); /* a still or hidden page still says it is there */
    if (open) {
      hello(false);
      postMessage({ ev: 'open', kind });
    }
  }
  onmessage = e => {
    const m = e.data;
    if (m.tick) {
      if (!open)
        return;
      const s = m.tick;
      cur = s;
      pend.push({ seq: ++inputSeq, n: s.n >>> 0, x: ci8(s.i[0] * 127), z: ci8(s.i[1] * 127), yaw: q16(s.yaw || 0), pit: ci8((s.pit || 0) * 80), b: s.i[2] & 65535 });
      if (pend.length > 64)
        pend.shift();
      const t = now(), ii = 1000 / cfg.inputHz, si = 1000 / cfg.snapHz;
      if (t >= nextIn - 1) {
        sendInput();
        nextIn = Math.max(nextIn + ii, t - ii);
      }
      if (t >= nextSnap - 1) {
        sendSnap(false);
        nextSnap = Math.max(nextSnap + si, t - si);
      }
    } /* due times move on by whole intervals, so the rates hold on average whatever the tick timing */
    else if (m.sample)
      sample();
    else if (m.cfg)
      Object.assign(cfg, m.cfg);
    else if (m.open)
      start(m.open);
    else if (m.close) {
      shut();
      postMessage({ ev: 'closed', why: 'left' });
    }
    else if (m.stats)
      postMessage({ stats: stats() });
  };
}
