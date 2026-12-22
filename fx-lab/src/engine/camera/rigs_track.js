/* Predator Engine · car camera rigs: the track rigs (rail, trackside TV, dolly, top down, falls backdrop, waterfall flyby) (camera/rigs_track.js, split out of camera/ge_cams.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
/* ---------- track ---------- */
class GRRail extends GRRig {
  constructor() {
    super('rail', 'Fly on rail', 'Track', 'A flying camera on a rail round the circuit: leads, trails and swoops', [GRP('lead', 'Lead / trail swing', 0, 120, 1, 42, 'm'), GRP('period', 'Swing period', 4, 40, .5, 15, 's'), GRP('bias', 'Offset along rail', -80, 80, 1, 6, 'm'), GRP('frame', 'Car size in frame', .08, .9, .01, .3), GRP('lag', 'Smoothing', .5, 8, .1, 2.6)]);
    this.a = new GRFollow();
    this.aim = [0, 0, 0];
    this.fovS = 40;
    this.du = 0;
    this.duV = 0;
  }
  reset(C) {
    this.du = this.v.bias;
    this.duV = 0;
    this.pos = C.rail(C.sim.s + this.du);
    this.aim = C.sim.pos.slice();
    this.a.snap(C.sim.pos, this.aim);
  }
  update(dt, C) {
    const v = this.v, s = C.sim;
    grSpring1(this, 'du', v.bias + v.lead * Math.sin(2 * Math.PI * C.t / v.period), v.lag, 1, dt);
    this.pos = C.rail(s.s + this.du);
    this.aim = this.a.go(C, s.pos, 9, .9, 7, .9, dt);
    grLook(this, this.pos, this.aim);
    grShake(this, .15 * C.shakeK, C.t, 1.6, 6.1);
    this.fovS += (grFrame(gr.len(gr.sub(this.pos, s.pos)), 5, v.frame) - this.fovS) * Math.min(1, dt * 3);
    this.fov = clamp(this.fovS, 8, 95);
  }
}
class GRTV extends GRRig {
  constructor() {
    super('tv', 'Trackside TV', 'Track', 'Broadcast towers round the circuit: auto-cut to the next one, operator pan and zoom', [GRP('frame', 'Car size in frame', .08, .9, .01, .33), GRP('pan', 'Operator speed', 1, 12, .1, 4.5), GRP('reach', 'Cut ahead', 60, 300, 5, 170, 'm'), GRP('shake', 'Handheld', 0, 2, .05, .35)]);
    this.cur = -1;
    this.a = new GRFollow();
    this.aim = [0, 0, 0];
    this.fovS = 30;
    this.held = 0;
  }
  ds(C, i) {
    const T = C.T;
    let d = T.tv[i].s - C.sim.s;
    d = ((d % T.L) + T.L) % T.L;
    if (d > T.L - 70)
      d -= T.L;
    return d;
  }
  pick(C) {
    const T = C.T;
    let best = -1, bd = 1e9;
    for (let i = 0; i < T.tv.length; i++) {
      const d = this.ds(C, i);
      if (d > -40 && d < this.v.reach && d < bd) {
        bd = d;
        best = i;
      }
    }
    if (best < 0) {
      let dm = 1e9;
      T.tv.forEach((c, i) => {
        const d = gr.len(gr.sub(c.eye, C.sim.pos));
        if (d < dm) {
          dm = d;
          best = i;
        }
      });
    }
    return best;
  }
  reset(C) {
    this.cur = this.pick(C);
    this.held = 0;
    this.pos = C.T.tv[this.cur].eye.slice();
    this.aim = C.sim.pos.slice();
    this.a.snap(C.sim.pos, this.aim);
  }
  update(dt, C) {
    const T = C.T, s = C.sim;
    if (!T.tv.length)
      return;
    this.held += dt;
    const d = this.cur >= 0 ? this.ds(C, this.cur) : -999;
    if (this.cur < 0 || (d < -45 && this.held > 1.2) || d > this.v.reach + 80) {
      const n = this.pick(C);
      if (n !== this.cur) {
        this.cur = n;
        this.held = 0;
        this.a.snap(s.pos, s.pos);
        this.cutNow = true;
      }
    }
    this.pos = T.tv[this.cur].eye.slice();
    const t = gr.ad(s.pos, s.vel, -.05);
    t[1] += .5;
    this.aim = this.a.go(C, t, this.v.pan, .8, this.v.pan, .8, dt);
    grLook(this, this.pos, this.aim);
    grShake(this, this.v.shake * .3 * C.shakeK, C.t, 2.2, this.cur * 1.7);
    const f = grFrame(gr.len(gr.sub(this.pos, this.aim)), 5, this.v.frame);
    this.fovS += (f - this.fovS) * Math.min(1, dt * (this.cutNow ? 99 : 2.5));
    this.cutNow = false;
    this.fov = clamp(this.fovS, 3, 80);
    this.label = 'Tower ' + (this.cur + 1);
  }
}
class GRDolly extends GRRig {
  constructor() {
    super('dolly', 'Dolly rail', 'Track', 'A camera cart on rails beside the longest straight, racing the car', [GRP('lead', 'Lead', -1, 1.5, .05, .25, 's'), GRP('lag', 'Cart smoothing', .5, 8, .1, 2.2), GRP('frame', 'Car size in frame', .1, 1, .01, .42), GRP('h', 'Camera height', .5, 4, .05, 1.8, 'm')]);
    this.t = 0;
    this.dd = 0;
    this.ddV = 0;
    this.a = new GRFollow();
    this.aim = [0, 0, 0];
    this.fovS = 40;
  }
  carT(C) {
    const D = C.T.dolly, e = gr.sub(D.b, D.a);
    return gr.dot(gr.sub(C.sim.pos, D.a), e) / gr.dot(e, e);
  }
  reset(C) {
    this.dd = 0;
    this.ddV = 0;
    this.aim = C.sim.pos.slice();
    this.a.snap(C.sim.pos, this.aim);
  }
  update(dt, C) {
    const D = C.T.dolly;
    if (!D)
      return;
    const len = gr.len(gr.sub(D.b, D.a));
    grSpring1(this, 'dd', C.sim.v * this.v.lead / len, this.v.lag, .95, dt);
    this.t = clamp(this.carT(C) + this.dd, 0, 1);
    this.pos = gr.lerp(D.a, D.b, this.t);
    this.pos[1] = Math.max(this.pos[1], C.ground(this.pos)) + this.v.h;
    this.aim = this.a.go(C, C.sim.pos, 10, .9, 8, .9, dt);
    grLook(this, this.pos, this.aim);
    grShake(this, (.12 + C.sim.v / 56 * .12) * C.shakeK, C.t, 9, 1.4);
    this.fovS += (grFrame(gr.len(gr.sub(this.pos, C.sim.pos)), 5, this.v.frame) - this.fovS) * Math.min(1, dt * 3);
    this.fov = clamp(this.fovS, 6, 80);
  }
}
class GRTop extends GRRig {
  constructor() {
    super('top', 'Top down', 'Track', 'Straight down from above, turning with the car', [GRP('h', 'Height', 8, 300, 1, 55, 'm'), GRP('turn', 'Turn with car', 0, 1, 1, 1), GRP('fov', 'Field of view', 10, 90, 1, 40, '°')]);
    this.fl = new GRFollow();
  }
  reset(C) {
    this.pos = gr.add(C.sim.pos, [0, this.v.h, 0]);
    this.fl.snap(C.sim.pos, this.pos);
  }
  update(dt, C) {
    const w = gr.ad(C.sim.pos, C.sim.vel, .2);
    w[1] += this.v.h;
    this.pos = this.fl.go(C, w, 3.5, 1, 3, 1, dt);
    this.f = [0, -1, 0];
    this.u = this.v.turn ? grYaw(C.sim.heading) : [0, 0, -1];
    this.fov = this.v.fov;
  }
}
/* a tower that frames the car against the nearest waterfall: it stands beyond the road from the fall, at the point where the road passes closest to it */
class GRFallsTV extends GRRig {
  constructor() {
    super('fallsTV', 'Falls backdrop', 'Track', 'A tower beyond the road frames the car against the nearest waterfall as it passes', [GRP('back', 'Distance beyond the road', 8, 80, 1, 30, 'm'), GRP('h', 'Tower height', 1, 30, .5, 4, 'm'), GRP('frame', 'Car size in frame', .05, .6, .01, .16), GRP('pan', 'Operator speed', 1, 12, .1, 3.5)]);
    this.a = new GRFollow();
    this.aim = [0, 0, 0];
    this.fovS = 30;
    this.cur = -1;
  }
  pick(C) {
    const T = C.T;
    let best = -1, bd = 1e9;
    (C.falls || []).forEach((F, i) => {
      if (!F.road)
        return;
      let d = F.road.s - C.sim.s;
      d = ((d % T.L) + T.L) % T.L;
      if (d > T.L - 120)
        d -= T.L;
      if (d > -90 && d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }
  reset(C) {
    this.cur = this.pick(C);
    this.place(C);
    this.aim = C.sim.pos.slice();
    this.a.snap(C.sim.pos, this.aim);
  }
  place(C) {
    const F = this.cur >= 0 ? C.falls[this.cur] : null;
    if (!F) {
      this.pos = gr.ad(C.sim.pos, GR_UP, 30);
      return;
    }
    const R = F.road, n = R.away, p = gr.ad(R.p, [n[0], 0, n[1]], this.v.back);
    p[1] = C.ground(p) + this.v.h;
    this.pos = p;
  }
  update(dt, C) {
    const n = this.pick(C);
    if (n !== this.cur) {
      this.cur = n;
      this.a.snap(C.sim.pos, C.sim.pos);
      this.cutNow = true;
    }
    this.place(C);
    const t = gr.ad(C.sim.pos, GR_UP, .6);
    this.aim = this.a.go(C, t, this.v.pan, .85, this.v.pan, .85, dt);
    grLook(this, this.pos, this.aim);
    grShake(this, .2 * C.shakeK, C.t, 2, 3.3);
    const f = grFrame(gr.len(gr.sub(this.pos, C.sim.pos)), 5, this.v.frame);
    this.fovS += (f - this.fovS) * Math.min(1, dt * (this.cutNow ? 99 : 2));
    this.cutNow = false;
    this.fov = clamp(this.fovS, 6, 75);
    this.label = this.cur >= 0 ? 'Fall ' + (this.cur + 1) : '';
  }
}
/* the waterfall flyby: three shots per fall (push in, rise past the lip, cross the face), as the Waterfalls demo flies; without falls it circles the car high up */
class GRFlyby extends GRRig {
  constructor() {
    super('flyby', 'Waterfall flyby', 'Auto', 'Flies its own shots past every waterfall: push in, rise past the lip, cross the face', [GRP('shot', 'Shot length', 3, 16, .5, 7, 's'), GRP('dist', 'Distance (× fall height)', .6, 3, .05, 1.4), GRP('fov', 'Field of view', 25, 90, 1, 52, '°')]);
    this.t = 0;
    this.k = 0;
    this.aim = [0, 0, 0];
  }
  reset() {
    this.t = 0;
  }
  update(dt, C) {
    const L = C.falls || [], v = this.v;
    this.t += dt;
    if (!L.length) {
      const a = C.t * .08;
      this.pos = C.floor(gr.add(C.sim.pos, [Math.cos(a) * 90, 45, Math.sin(a) * 90]), 20);
      grLook(this, this.pos, C.sim.pos);
      this.fov = v.fov;
      this.label = '';
      return;
    }
    if (this.t > v.shot) {
      this.t = 0;
      this.k++;
      this.cutNow = true;
    }
    const n = L.length * 3, i = this.k % n, F = L[Math.floor(i / 3)], sh = i % 3, u = this.t / v.shot, e = u * u * (3 - 2 * u), H = Math.max(F.h, 12), D = H * v.dist;
    const o = [F.dir[0], 0, F.dir[1]], sd = [-F.dir[1], 0, F.dir[0]], mid = gr.ad(F.lip, GR_UP, -H * .45), base = F.base;
    let a, b, ta;
    if (sh === 0) {
      a = gr.ad(gr.ad(base, o, D * 1.9), GR_UP, H * .28);
      b = gr.ad(gr.ad(base, o, D * .95), GR_UP, H * .42);
      ta = mid;
    }
    else if (sh === 1) {
      a = gr.ad(gr.ad(base, o, D * .8), GR_UP, 3);
      b = gr.ad(gr.ad(F.lip, o, D * .55), GR_UP, H * .35);
      ta = gr.lerp(mid, F.lip, e);
    }
    else {
      const c = gr.ad(gr.ad(base, o, D * 1.05), GR_UP, H * .5);
      a = gr.ad(c, sd, -H * .9);
      b = gr.ad(c, sd, H * .9);
      ta = mid;
    }
    this.pos = C.floor(gr.lerp(a, b, e), 2.5);
    grLook(this, this.pos, ta);
    grShake(this, .12 * C.shakeK, C.t, 1.3, 2.7);
    this.fov = v.fov;
    this.label = ['Push in', 'Rise past the lip', 'Across the face'][sh] + ' · fall ' + (Math.floor(i / 3) + 1);
  }
}
