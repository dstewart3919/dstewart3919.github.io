/* Predator Engine · car camera rigs: the director, who cuts between them (camera/rigs_director.js, split out of camera/ge_cams.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
/* ---------- the director ---------- */
class GRDirector extends GRRig {
  constructor(by) {
    super('director', 'Director', 'Auto', 'Cuts between all the cameras on its own: dolly on the straight, left behind for the jump, the falls backdrop near the falls', [GRP('shot', 'Shot length', 2, 12, .5, 4.6, 's'), GRP('variety', 'Variety', 0, 1, .05, .7)]);
    this.by = by;
    this.sub = null;
    this.t = 0;
    this.len = 4;
    this.kind = 'director';
    this.last = [];
  }
  near(C, s0, a, b) {
    const T = C.T;
    let d = s0 - C.sim.s;
    d = ((d % T.L) + T.L) % T.L;
    if (d > T.L / 2)
      d -= T.L;
    return d > a && d < b;
  }
  choose(C, force) {
    const pool = [['chase', 1], ['loose', 1.6], ['sideF', .7], ['sideB', .6], ['mirror', .6], ['wheel', .7], ['hood', .5], ['cockpit', .8], ['bumper', .6], ['nosePole', .5], ['rail', 1.3], ['tv', 1.2], ['heli', .7], ['drone', 1], ['splitter', .4], ['wing', .4], ['chaseFar', .5], ...(this.extra || [])]; /* extra: the cinematic moves (ge_gamecams.js) */
    let id = force;
    const D = C.T.dolly, onD = D && this.near(C, D.s1, 10, 9999) && this.near(C, D.s0, -9999, -10);
    if (!id && onD && C.rnd() < .6)
      id = C.rnd() < .6 ? 'dolly' : 'tv';
    if (!id && (C.falls || []).some(F => F.road && this.near(C, F.road.s, -20, 160)) && !this.last.includes('fallsTV'))
      id = 'fallsTV';
    if (!id) {
      const cand = pool.filter(([k]) => !this.last.includes(k)), tot = cand.reduce((a, b) => a + b[1], 0);
      let r = C.rnd() * tot;
      for (const [k, w] of cand) {
        r -= w;
        if (r <= 0) {
          id = k;
          break;
        }
      }
      id = id || 'chase';
    }
    this.last.push(id);
    if (this.last.length > 4)
      this.last.shift();
    const R = this.by[id];
    if (R.kind !== 'mount' && R.kind !== 'director' && !(id === 'left' && R.state !== 'follow'))
      R.reset(C);
    this.sub = R;
    this.t = 0;
    this.len = this.v.shot * (1 + (C.rnd() - .5) * this.v.variety) * (id === 'fallsTV' ? 1.6 : 1);
    this.cutNow = true;
  }
  event(t) {
    if (t === 'spin')
      this.pending = 'left';
  }
  update(dt, C) {
    this.t += dt;
    const T = C.T, nearJump = T.lip >= 0 && this.near(C, T.lip, 25, 130);
    if (this.pending) {
      this.choose(C, this.pending);
      this.pending = null;
      this.len = 5;
    }
    else if (!this.sub)
      this.choose(C);
    else if (nearJump && this.sub.id !== 'left') {
      if (this.by.left.state !== 'dropped')
        this.by.left.reset(C);
      this.choose(C, 'left');
      this.len = 6.5;
    }
    else if (this.t > this.len && !(this.sub.id === 'left' && this.by.left.state !== 'follow'))
      this.choose(C);
    const r = this.sub;
    this.pos = r.pos;
    this.f = r.f;
    this.u = r.u;
    this.fov = r.fov;
    this.interior = r.interior;
    this.label = r.name + (r.label ? ' · ' + r.label : '');
  }
}
