// Fire that spreads over the ground (the model from Worldshatter): a 256 x 128 grid over the planet, stepped
// 15 times a second. Hits ignite cells; burning cells light their neighbours, use up fuel and leave char.
// It is fed by attacks: once nothing has hit for a while it stops spreading, then goes out, leaving scorch.
// The grid is only the simulation. The flames you see are drawn per pixel in the terrain shader, with the
// grid looked up through noise, so fronts are ragged at any distance instead of following the cells.
import * as THREE from 'three';
import { clamp } from '../engine/world.js';
import { vn, meltAt } from './deform.js';

const W = 256,
  H = 128,
  N = W * H,
  STEP = 1 / 15,
  SPREAD = 0.13,
  CALM = 8,
  DIE_AFTER = 10;

const MELT_MAX = 110,
  MELT_RATE = 7,
  FLUSH = 12; // fire eats up to this many km of crust, at this many km a second at full burn; the ground is redrawn every FLUSH km

/** one fire model per world. airless: nothing spreads far or eats much ground, the rock only glows and cools */
export function makeFire(airless = false) {
  const data = new Uint8Array(N * 2);
  const tex = new THREE.DataTexture(data, W, H, THREE.RGFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const Fire = {
    tex,
    f: new Float32Array(N),
    nf: new Float32Array(N),
    fuel: new Float32Array(N),
    fuel0: new Float32Array(N),
    ch: new Float32Array(N),
    cw: new Float32Array(H),
    jump: new Int32Array(H),
    acc: 0,
    burning: 0,
    active: false,
    lastHit: -1e9,
    melt: new Float32Array(N),
    shown: new Float32Array(N),
    eat: true,
    onMelt: null,
    flushT: 0, // km of ground burnt away per cell (Worldshatter's fire ate the crust too)
    /** landAt(x, y, z) -> true where there is land to burn (z is north) */
    init(landAt) {
      for (let j = 0; j < H; j++) {
        const la = ((j + 0.5) / H - 0.5) * Math.PI,
          cl = Math.cos(la),
          sl = Math.sin(la);
        this.cw[j] = cl;
        this.jump[j] = Math.min(W >> 1, Math.max(1, Math.round(1 / cl)));
        for (let i = 0; i < W; i++) {
          const lo = ((i + 0.5) / W - 0.5) * 2 * Math.PI;
          this.fuel0[j * W + i] = landAt(cl * Math.cos(lo), cl * Math.sin(lo), sl) ? 1 : 0.04;
        }
      } // the sea does not burn (until the end, when everything does)
      // how readily each spot catches: big lumps and small ones, so a fire front runs out in tongues instead of a neat block
      this.grow = new Float32Array(N);
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const la = ((j + 0.5) / H - 0.5) * Math.PI,
            lo = ((i + 0.5) / W - 0.5) * 2 * Math.PI,
            x = Math.cos(la) * Math.cos(lo),
            y = Math.cos(la) * Math.sin(lo),
            z = Math.sin(la),
            n = 0.6 * vn(x * 7 + 20, y * 7 + 20, z * 7 + 20) + 0.4 * vn(x * 23 + 50, y * 23 + 50, z * 23 + 50);
          this.grow[j * W + i] = Math.max(0.02, (n - 0.3) * 3.2);
        }
      this.reset();
    },
    /** A hit melts its way outwards: the fire bleeds from the edge of the crater (r0) towards r1 (radians), quickly at
        first, slower and slower, and stops. It runs ahead in tongues where the ground catches easily. fuel: how long
        each spot burns. sea: hot enough to burn over water */
    fronts: [],
    thin: null,
    fed: -1e9,
    bleed(dir, r0, r1, now, { fuel = 1.8, sea = false, tau = 8 } = {}) {
      if (airless) {
        r1 = r0 + (r1 - r0) * 0.7;
        fuel *= 0.6;
      }
      for (const q of this.fronts)
        // one is already running from here
        if (Math.hypot(q.x - dir.x, q.y - dir.y, q.z - dir.z) < r0 * 0.6 && q.r1 > r1 * 0.8 && q.t < q.tau) return;
      const cells = [],
        cr = Math.cos(Math.min(Math.PI, r1 * 1.5));
      if (!this.thin) this.thin = new Float32Array(N).fill(1);
      for (let j = 0; j < H; j++) {
        const la = ((j + 0.5) / H - 0.5) * Math.PI,
          cl = Math.cos(la),
          sl = Math.sin(la);
        for (let i = 0; i < W; i++) {
          const lo = ((i + 0.5) / W - 0.5) * 2 * Math.PI,
            c = cl * Math.cos(lo) * dir.x + cl * Math.sin(lo) * dir.y + sl * dir.z;
          if (c < cr) continue;
          const k = j * W + i;
          if (!sea && this.fuel0[k] < 0.2) continue;
          const a = Math.acos(clamp(c, -1, 1)),
            g = clamp(this.grow[k] / 1.3, 0, 1.6),
            e = r0 + (a - r0) * (1.42 - 0.52 * g);
          if (e < r1) cells.push([a < r0 ? 0 : e, k]);
        }
      }
      cells.sort((p, q) => p[0] - q[0]);
      if (this.fronts.length >= 8) this.fronts.shift();
      this.any = true;
      this.fronts.push({ x: dir.x, y: dir.y, z: dir.z, r0, r1, t: 0, tau, fuel, cells, n: 0 });
      this.active = true;
      this.lastHit = now;
    },
    advance(dt, now) {
      for (let q = this.fronts.length - 1; q >= 0; q--) {
        const F = this.fronts[q];
        F.t += dt;
        const r = F.r0 + (F.r1 - F.r0) * Math.min(1, (1 - Math.exp(-F.t / F.tau)) * 1.04);
        this.fed = now;
        while (F.n < F.cells.length && F.cells[F.n][0] <= r) {
          const [e, k] = F.cells[F.n++],
            far = clamp((e - F.r0) / (F.r1 - F.r0), 0, 1);
          this.fuel[k] = Math.max(this.fuel[k], F.fuel * (1 - 0.35 * far));
          if (this.f[k] < 0.45) this.f[k] = 0.45;
          if (e > F.r0 * 1.5) this.thin[k] = Math.min(this.thin[k], 0.22);
        } // far out it burns the skin, it does not eat the ground away
        if (F.n >= F.cells.length || F.t > F.tau * 5) this.fronts.splice(q, 1);
      }
    },
    any: false, // has anything burned since the last reset? Until then the ground's shader can skip the fire altogether
    reset() {
      this.any = false;
      this.meltRev++;
      this.fronts.length = 0;
      this.order = null;
      if (this.thin) this.thin.fill(1);
      this.fed = -1e9;
      this.melt.fill(0);
      this.shown.fill(0);
      this.eat = true;
      this.f.fill(0);
      this.ch.fill(0);
      this.fuel.set(this.fuel0);
      this.active = false;
      this.burning = 0;
      this.upload();
    },
    ignite(dir, ang, amt, now) {
      const la = Math.asin(clamp(dir.z, -1, 1)),
        lo = Math.atan2(dir.y, dir.x),
        cr = Math.cos(ang);
      const j0 = Math.max(0, Math.floor(((la - ang) / Math.PI + 0.5) * H)),
        j1 = Math.min(H - 1, Math.floor(((la + ang) / Math.PI + 0.5) * H));
      for (let j = j0; j <= j1; j++) {
        const lat = ((j + 0.5) / H - 0.5) * Math.PI,
          cl = Math.cos(lat),
          sl = Math.sin(lat),
          span = cl > 0.02 ? Math.min(Math.PI, (ang / cl) * 1.05) : Math.PI;
        const i0 = Math.floor(((lo - span) / (2 * Math.PI) + 0.5) * W),
          i1 = Math.floor(((lo + span) / (2 * Math.PI) + 0.5) * W);
        for (let ii = i0; ii <= i1 && ii < i0 + W; ii++) {
          const i = ((ii % W) + W) % W,
            lon = ((i + 0.5) / W - 0.5) * 2 * Math.PI,
            c = cl * Math.cos(lon) * dir.x + cl * Math.sin(lon) * dir.y + sl * dir.z;
          if (c >= cr && this.fuel[j * W + i] > 0.05)
            this.f[j * W + i] = Math.min(1, this.f[j * W + i] + amt * (0.4 + 0.6 * (1 - (1 - c) / (1 - cr + 1e-6))));
        }
      }
      this.any = this.active = true;
      this.lastHit = now;
    },
    /** the end: fire takes the whole planet, sea and all. k runs 0..1 while the cracks open */
    /** after the break-up nothing spreads any more: what burns on the pieces dies down to embers */
    fade(dt) {
      this.fadeT = (this.fadeT || 0) + dt;
      if (this.fadeT < 0.25) return;
      const d = this.fadeT;
      this.fadeT = 0;
      for (let n = 0; n < N; n++) {
        this.f[n] *= Math.exp(-d / (7 + 20 * (this.rnd ? this.rnd[n] : 0.5)));
        this.ch[n] = Math.min(1, this.ch[n] + d * 0.05);
      }
      this.upload();
    }, // patch by patch, until only charred ground is left
    /** burning air runs over the ground (ruin.js): what lies between k0 and k1 of the way catches for a moment and is
        left charred */
    sweep(k0, k1, now, dir) {
      this.engulf(0, now, false, dir);
      for (let n = 0; n < N; n++)
        if (this.order[n] >= k0 && this.order[n] < k1) {
          this.f[n] = 1;
          this.fuel[n] = 0.05;
          this.ch[n] = Math.max(this.ch[n], 0.35 + 0.45 * this.rnd[n]);
        }
      this.upload();
    },
    /** the end begins: fire runs from dir (the last hit) round the whole world, sea and all. k: 0 nothing yet, 1 every
        cell alight */
    engulf(k, now, all = false, dir = null) {
      if (all) {
        this.any = true;
        this.f.fill(1);
        for (let n = 0; n < N; n++) if (this.ch[n] < 0.85) this.ch[n] = 0.85;
      } // by the burst the whole surface is alight and charred, however fast the end came
      if (!this.rnd) {
        const gw = 24,
          gh = 12,
          g = Float32Array.from({ length: (gw + 1) * (gh + 1) }, () => Math.random());
        this.rnd = new Float32Array(N); // patchy, so it sweeps across in tongues
        for (let j = 0; j < H; j++)
          for (let i = 0; i < W; i++) {
            const u = (i / W) * gw,
              v = (j / H) * gh,
              i0 = Math.floor(u),
              j0 = Math.floor(v),
              fu = u - i0,
              fv = v - j0,
              a = g[j0 * (gw + 1) + (i0 % gw)],
              b = g[j0 * (gw + 1) + ((i0 + 1) % gw)],
              c = g[(j0 + 1) * (gw + 1) + (i0 % gw)],
              d = g[(j0 + 1) * (gw + 1) + ((i0 + 1) % gw)];
            this.rnd[j * W + i] = 0.65 * ((a + (b - a) * fu) * (1 - fv) + (c + (d - c) * fu) * fv) + 0.35 * Math.random();
          }
      }
      if (!this.order) {
        this.order = new Float32Array(N);
        const d = dir || { x: 1, y: 0, z: 0 }; // when each cell catches: by its distance from the hit, in ragged tongues
        for (let j = 0; j < H; j++) {
          const la = ((j + 0.5) / H - 0.5) * Math.PI,
            cl = Math.cos(la),
            sl = Math.sin(la);
          for (let i = 0; i < W; i++) {
            const lo = ((i + 0.5) / W - 0.5) * 2 * Math.PI,
              n = j * W + i;
            this.order[n] =
              (Math.acos(clamp(cl * Math.cos(lo) * d.x + cl * Math.sin(lo) * d.y + sl * d.z, -1, 1)) / Math.PI) * 0.74 + this.rnd[n] * 0.24;
          }
        }
      }
      this.any = true;
      const lim = k;
      for (let n = 0; n < N; n++)
        if (this.order[n] < lim) {
          this.fuel[n] = 1;
          if (this.f[n] < 1) this.f[n] = Math.min(1, this.f[n] + 0.12);
        }
      this.active = true;
      this.lastHit = now;
    },
    update(dt, now) {
      if (!this.active) return;
      this.acc += dt;
      let n = 0;
      while (this.acc >= STEP && n < 2) {
        this.acc -= STEP;
        this.step(STEP, now);
        n++;
      }
      if (n) this.upload();
      // the ground under the fire sinks; tell the terrain where, a patch of sky at a time
      this.flushT += dt;
      if (this.eat && this.onMelt && this.flushT > 1.2) {
        this.flushT = 0;
        let sx = 0,
          sy = 0,
          sz = 0,
          cnt = 0;
        const ch = [];
        const mark = (this.mark ||= new Uint8Array(N)).fill(0);
        for (let k = 0; k < N; k++)
          if (this.melt[k] - this.shown[k] >= FLUSH || (this.melt[k] > this.shown[k] && this.f[k] < 0.05)) {
            this.shown[k] = this.melt[k];
            mark[k] = 1;
            const j = (k / W) | 0,
              i = k - j * W,
              la = ((j + 0.5) / H - 0.5) * Math.PI,
              lo = ((i + 0.5) / W - 0.5) * 2 * Math.PI,
              cl = Math.cos(la),
              x = cl * Math.cos(lo),
              y = cl * Math.sin(lo),
              z = Math.sin(la);
            sx += x;
            sy += y;
            sz += z;
            cnt++;
            ch.push(x, y, z);
          }
        if (cnt) {
          this.meltRev++;
          const l = Math.hypot(sx, sy, sz) || 1;
          sx /= l;
          sy /= l;
          sz /= l;
          let far = 1;
          for (let q = 0; q < ch.length; q += 3) far = Math.min(far, ch[q] * sx + ch[q + 1] * sy + ch[q + 2] * sz);
          this.onMelt({ x: sx, y: sy, z: sz }, Math.acos(clamp(far, -1, 1)) + 0.04, mark);
        }
      }
    },
    /** km of ground burnt away along a unit direction: the coarse grid, smoothed, then made lumpy so it reads as
        eroded rock */
    meltAt(x, y, z, lo, la) {
      return meltAt(this.shown, x, y, z, lo, la);
    },
    meltRev: 0, // goes up whenever `shown` changes
    /** put the fire out inside an angle, and give back the share k of the ground it ate */
    quench(dir, ang, k) {
      this.meltRev++;
      const cr = Math.cos(ang);
      for (let j = 0; j < H; j++) {
        const la = ((j + 0.5) / H - 0.5) * Math.PI,
          cl = Math.cos(la),
          sl = Math.sin(la);
        for (let i = 0; i < W; i++) {
          const lo = ((i + 0.5) / W - 0.5) * 2 * Math.PI;
          if (cl * Math.cos(lo) * dir.x + cl * Math.sin(lo) * dir.y + sl * dir.z < cr) continue;
          const n = j * W + i;
          this.f[n] = 0;
          this.ch[n] *= 1 - k;
          this.melt[n] *= 1 - k;
          this.shown[n] = this.melt[n];
          this.fuel[n] = Math.min(this.fuel0[n], this.fuel[n] + k * 0.5);
        }
      }
      this.upload();
    },
    step(dt, now) {
      this.advance(dt, now);
      const { f, nf, fuel, ch } = this,
        calm = Math.max(0, now - this.lastHit),
        rest = Math.max(0, now - Math.max(this.lastHit, this.fed) - 12),
        sp = (airless ? 0.02 : SPREAD) * dt * Math.exp(-calm / CALM),
        die = rest > DIE_AFTER ? Math.min(1, (rest - DIE_AFTER) / 14) : 0;
      nf.set(f);
      let burn = 0,
        tot = 0;
      for (let j = 0; j < H; j++) {
        const row = j * W,
          cw = this.cw[j],
          jm = this.jump[j];
        for (let i = 0; i < W; i++) {
          const k = row + i,
            fi = f[k];
          tot += cw;
          if (fi < 0.12) {
            if (fi > 0) nf[k] -= fi * 0.6 * dt + 0.002;
            continue;
          }
          burn += cw;
          fuel[k] = Math.max(0, fuel[k] - dt * 0.07 * fi);
          ch[k] = Math.min(1, ch[k] + dt * 0.9 * fi);
          if (this.eat) {
            const cap = (airless ? 14 : MELT_MAX) * (0.3 + 0.7 * this.fuel0[k]) * (this.thin ? this.thin[k] : 1);
            if (this.melt[k] < cap) this.melt[k] = Math.min(cap, this.melt[k] + dt * MELT_RATE * fi);
          }
          nf[k] += (fuel[k] > 0.22 ? dt * 0.8 * (1 - die) : -dt * 0.3) - dt * 0.45 * die;
          if (this.fuel0[k] < 0.2) continue; // burning sea does not spread
          const s = sp * fi,
            L = row + ((i - jm + W) % W),
            Rr = row + ((i + jm) % W);
          const G = this.grow,
            e = 0.7 * s;
          if (fuel[L] > 0.2) nf[L] += s * G[L];
          if (fuel[Rr] > 0.2) nf[Rr] += s * G[Rr];
          for (const d of [-W, W]) {
            if (d < 0 ? j === 0 : j === H - 1) continue;
            if (fuel[k + d] > 0.2) nf[k + d] += s * G[k + d];
            if (fuel[L + d] > 0.2) nf[L + d] += e * G[L + d];
            if (fuel[Rr + d] > 0.2) nf[Rr + d] += e * G[Rr + d];
          }
        }
      }
      for (let k = 0; k < N; k++) f[k] = nf[k] < 0 ? 0 : nf[k] > 1 ? 1 : nf[k];
      this.burning = burn / tot;
      if (burn === 0 && rest > DIE_AFTER + 8) this.active = false;
    },
    upload() {
      for (let k = 0; k < N; k++) {
        data[k * 2] = this.f[k] * 255;
        data[k * 2 + 1] = this.ch[k] * 255;
      }
      tex.needsUpdate = true;
    },
  };
  return Fire;
}
