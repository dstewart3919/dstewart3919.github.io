/* Predator Engine · car camera rigs: the camera system part, its steps and the car pass (camera/rigs_system.js, split out of camera/ge_cams.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
/* the car camera rigs (v131): a part of the camera system; its own state (rigCur, rigs, rigEl, rigLabel, rigCtx, rigsReady, _rigSub, _joltSub) lives in the system, everything else is reached through the engine (this.G) */
Predator.part("camera", { fields: ["rigCur", "rigs", "rigEl", "rigLabel", "rigCtx", "rigsReady", "_rigSub", "_joltSub"], methods: {
    rigsBuild() {
      const K = this.R.vehicles.car.K, list = [];
      for (const m of grMountDefs(K))
        list.push(new GRMount(m));
      list.push(new GRChase('chase', 'Chase', 'The standard third-person spring arm', { dist: 6.2, h: 1.9, lag: 4.2, yawLag: 3.5, ahead: 3, fov: 62, sf: 9, shake: .4 }), new GRChase('chaseFar', 'Far chase', 'Further back and higher, steadier', { dist: 12.5, h: 3.8, lag: 2.6, yawLag: 2.2, ahead: 6, fov: 52, sf: 5, shake: .25 }));
      list.push(new GRLoose(), new GRLeft(), new GRDrone(), new GRHeli(), new GROrbit(), new GRRail(), new GRTV(), new GRDolly(), new GRTop(), new GRFallsTV(), new GRFlyby());
      const by = {};
      list.forEach(r => by[r.id] = r);
      const d = new GRDirector(by);
      list.unshift(d);
      by.director = d;
      this.rigs = { list, by };
      const E = this.R.events;
      if (!this._rigSub) {
        this._rigSub = true;
        for (const [n, t] of [['vehicle.jump', 'jump'], ['vehicle.land', 'land'], ['vehicle.spin', 'spin'], ['vehicle.spinEnd', 'spinEnd']])
          E.on(n, () => {
            if (!this.rigs)
              return;
            for (const r of this.rigs.list)
              r.event(t);
          });
      }
      this.G.rigsTrack();
      this.rigCur = null;
    },
    rigsRemount() {
      if (!this.rigs)
        return;
      for (const m of grMountDefs(this.R.vehicles.car.K)) {
        const r = this.rigs.by[m[0]], fresh = new GRMount(m);
        r.def = fresh.def;
        r.params = fresh.params;
        Object.assign(r.v, fresh.def);
      }
    },
    /* the track furniture: the flying camera's rail, TV towers on the outside of the bends, the dolly beside the longest straight, and for each fall the road's closest point */
    rigsTrack() {
      const T = this.R.vehicles.trk;
      if (!T || !this.rigs)
        return;
      const n = T.n, w = k => (k % n + n) % n;
      let cx = 0, cz = 0;
      for (let k = 0; k < n; k++) {
        cx += T.X[k];
        cz += T.Z[k];
      }
      cx /= n;
      cz /= n;
      const side = k => {
        const a = T.yaw[k], lx = Math.cos(a), lz = -Math.sin(a);
        return (T.X[k] - cx) * lx + (T.Z[k] - cz) * lz > 0 ? 1 : -1;
      }; /* +1: the car's left is the outside of the loop */
      T.railAt = s => {
        const k = w(Math.round(s / T.DS)), a = this.R.vehicles.tYaw(s), sg = side(k), lx = Math.cos(a) * sg, lz = -Math.sin(a) * sg, x = this.R.vehicles.tf(T.X, s) + lx * 15, z = this.R.vehicles.tf(T.Z, s) + lz * 15, y = this.R.vehicles.tf(T.Y, s) + 7 + 4 * Math.sin(s / 95);
        return [x, Math.max(y, this.G.camGround([x, 0, z]) + 4), z];
      };
      T.tv = [];
      const cnt = Math.max(5, Math.round(T.L / 230));
      for (let i = 0; i < cnt; i++) {
        let k = Math.round(i * n / cnt);
        let bk = k, bv = 0;
        for (let d = -25; d <= 25; d++) {
          const q = w(k + d), c = Math.abs(T.kD[q]);
          if (c > bv) {
            bv = c;
            bk = q;
          }
        } /* the tightest bend nearby */
        const a = T.yaw[bk], sg = -(Math.sign(T.kD[bk]) || 1), lx = Math.cos(a) * sg, lz = -Math.sin(a) * sg;
        let x = T.X[bk] + lx * 24, z = T.Z[bk] + lz * 24;
        if (this.R.water.waterAt(x, z) > this.R.terrain.heightAt(x, z)) {
          x = T.X[bk] - lx * 20;
          z = T.Z[bk] - lz * 20;
        }
        T.tv.push({ s: bk * T.DS, eye: [x, this.G.camGround([x, 0, z]) + 9, z] });
      }
      T.tv.sort((a, b) => a.s - b.s);
      let bs = -1, bl = 0;
      for (let k = 0; k < n; k++) {
        let L = 0;
        while (L < n && Math.abs(T.kD[w(k + L)]) < .004)
          L++;
        if (L > bl) {
          bl = L;
          bs = k;
        }
      }
      if (bl > 30) {
        const k0 = w(bs + 4), k1 = w(bs + bl - 4), sg = -side(k0), a = T.yaw[k0], lx = Math.cos(a) * sg * 5.6, lz = -Math.sin(a) * sg * 5.6; /* on the shoulder, clear of the plants */
        T.dolly = { s0: k0 * T.DS, s1: (bs + bl - 4) * T.DS, a: [T.X[k0] + lx, T.Y[k0], T.Z[k0] + lz], b: [T.X[k1] + lx, T.Y[k1], T.Z[k1] + lz] };
      }
      else
        T.dolly = null;
      this.G.rigsFalls();
    },
    rigsFalls() {
      const T = this.R.vehicles.trk;
      if (!T || !this.R.water.falls)
        return;
      for (const F of this.R.water.falls) {
        let bd = 1e18, bk = 0;
        for (let k = 0; k < T.n; k++) {
          const d = (T.X[k] - F.base[0]) ** 2 + (T.Z[k] - F.base[2]) ** 2;
          if (d < bd) {
            bd = d;
            bk = k;
          }
        }
        const away = [T.X[bk] - F.base[0], T.Z[bk] - F.base[2]], l = Math.hypot(away[0], away[1]) || 1;
        F.road = Math.sqrt(bd) < 420 ? { s: bk * T.DS, p: [T.X[bk], T.Y[bk], T.Z[bk]], away: [away[0] / l, away[1] / l] } : null;
      }
    },
    camGround(p) {
      return Math.max(this.R.terrain.heightAt(p[0], p[2]), this.R.water.waterAt(p[0], p[2]), this.R.water.seaBase ? 0 : -1e9);
    },
    rigsUpdate(dt, P) {
      if (!this.R.vehicles.carOn) {
        this.rigCur = null;
        return;
      }
      if (!this.rigs)
        this.G.rigsBuild();
      const C = this.rigCtx || (this.rigCtx = {}), S = this.R.vehicles.carSim;
      Object.assign(C, { rnd: () => geRnd(), sim: S, T: this.R.vehicles.trk, t: this.R.core.time, falls: this.R.water.falls, shakeK: P.rigShake ?? 1, jolt: Math.max(0, (C.jolt || 0) - dt * 2.5), rail: s => this.R.vehicles.trk.railAt(s), ground: p => this.G.camGround(p), floor: (p, h) => {
          const g = this.G.camGround(p) + h;
          if (p[1] < g)
            p[1] = g;
          return p;
        } });
      if (!this._joltSub) {
        this._joltSub = true;
        this.R.events.on('vehicle.land', d => {
          if (this.rigCtx)
            this.rigCtx.jolt = Math.min(1.5, (d.impact || 0) * .12);
        });
      }
      this.R.vehicles.carMats();
      C.body = this.R.vehicles.car.body;
      this.rigs.by.director.v.shot = P.shotLen ?? 4.6;
      if (!this.rigsReady) {
        this.rigsReady = true;
        for (const r of this.rigs.list)
          if (r.kind !== 'director')
            r.reset(C);
      }
      for (const r of this.rigs.list)
        if (r.kind !== 'director')
          r.update(dt, C);
      const d = this.rigs.by.director;
      d.update(dt, C);
      const R = this.rigs.list[Math.max(0, GE_RIG_NAMES.indexOf(P.carRig))] || d;
      if (R !== this.rigCur) {
        if (R.kind !== 'mount' && R.kind !== 'director')
          R.reset(C);
        this.rigCur = R;
        this.G.rigCutNow(R);
      }
      if (R.cutNow || (R === d && d.cutNow)) {
        R.cutNow = false;
        d.cutNow = false;
        this.G.rigCutNow(R);
      }
      this.rigLabel = R.label || R.name;
      if (this.rigEl)
        this.G.rigUI(P);
    },
    rigCutNow(R) {
      this.R.renderer.taaCut = true;
      this.R.events.emit('camera.cut', { rig: R.id, label: R.label || R.name });
    },
    rigNext(P, d) {
      const i = GE_RIG_NAMES.indexOf(P.carRig);
      P.carRig = GE_RIG_NAMES[((i < 0 ? 0 : i) + d + GE_RIG_NAMES.length) % GE_RIG_NAMES.length];
      if (typeof refresh === 'function') {
        refresh(['carRig']);
        save();
      }
    },
    /* the on-screen switcher in the car cameras mode: tally, camera number and name, hint; previous, next, director, spin out, back to orbit */
    rigOverlay(on) {
      const old = document.getElementById('geRigUI');
      if (old)
        old.remove();
      this.rigEl = null;
      if (!on)
        return;
      const P = state.game_engine.fx;
      const root = document.createElement('div');
      root.id = 'geRigUI';
      root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:30;font:600 13px system-ui,-apple-system,sans-serif;color:#fff;user-select:none;-webkit-user-select:none';
      const pill = 'position:absolute;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:999px;background:rgba(14,15,18,.62);border:1px solid rgba(255,255,255,.2);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);';
      const head = document.createElement('div');
      head.style.cssText = pill + 'left:50%;top:58px;transform:translateX(-50%);padding:6px 14px 6px 10px;max-width:calc(100vw - 24px);pointer-events:none;white-space:nowrap';
      head.innerHTML = '<span style="width:10px;height:10px;border-radius:50%;background:#ff3b30;box-shadow:0 0 8px #ff3b30;flex:none"></span><span data-n style="background:#ff3b30;border-radius:3px;padding:0 5px;font-variant-numeric:tabular-nums"></span><span data-t style="overflow:hidden;text-overflow:ellipsis"></span>';
      root.appendChild(head);
      const hint = document.createElement('div');
      hint.style.cssText = 'position:absolute;left:50%;top:94px;transform:translateX(-50%);font:500 12px system-ui,sans-serif;color:rgba(255,255,255,.85);text-shadow:0 1px 3px rgba(0,0,0,.7);white-space:nowrap;max-width:calc(100vw - 24px);overflow:hidden;text-overflow:ellipsis';
      root.appendChild(hint);
      const btn = (css, label, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.style.cssText = pill + 'color:#fff;font:600 13px system-ui,sans-serif;' + css;
        b.addEventListener('pointerdown', e => {
          e.preventDefault();
          e.stopPropagation();
          fn();
        });
        root.appendChild(b);
        return b;
      };
      btn('left:14px;bottom:118px;width:52px;height:52px;', '◀', () => this.G.rigNext(P, -1));
      btn('left:74px;bottom:118px;width:52px;height:52px;', '▶', () => this.G.rigNext(P, 1));
      const dir = btn('right:14px;bottom:118px;height:46px;padding:0 16px;', 'Director', () => {
        P.carRig = GE_RIG_NAMES[0];
        if (typeof refresh === 'function') {
          refresh(['carRig']);
          save();
        }
      });
      btn('right:14px;bottom:172px;height:46px;padding:0 16px;', 'Spin out', () => this.R.vehicles.carSpin());
      btn('left:50%;top:14px;transform:translateX(-50%);padding:7px 14px;display:none;', 'Orbit camera', () => {
        P.camMode = GE_CAM[0];
        this.R.player.sync(P);
        if (typeof refresh === 'function') {
          refresh(['camMode']);
          save();
        }
      });
      this.rigEl = { root, n: head.querySelector('[data-n]'), t: head.querySelector('[data-t]'), hint, dir, key: '' };
      document.body.appendChild(root);
    },
    rigUI(P) {
      const E = this.rigEl, i = Math.max(0, GE_RIG_NAMES.indexOf(P.carRig)), R = this.rigCur, D = R && R.kind === 'director' ? R.sub : R, k = i + '|' + (R ? this.rigLabel : '') + '|' + (D ? D.id : '');
      if (!R || k === E.key)
        return;
      E.key = k;
      E.n.textContent = 'CAM ' + String(i + 1).padStart(2, '0');
      E.t.textContent = R.kind === 'director' ? 'Director · ' + this.rigLabel : this.rigLabel;
      E.hint.textContent = (D && D.hint) || '';
      E.dir.style.background = R.kind === 'director' ? 'rgba(255,59,48,.75)' : 'rgba(14,15,18,.62)';
    },
    rigHud() {
      const R = this.rigCur;
      return R ? 'car camera: ' + (R.kind === 'director' ? 'director → ' : '') + this.rigLabel + ' · ' + Math.round(R.fov) + '°' : '';
    },
  } });
/* the engine's camera follows the live rig: playView reports a short camera distance round the car (detail levels, depth range); playCam places the eye, the aim and the roll */
{
  const pv = Predator.hook('playView'), pc = Predator.hook('playCam'), ps = Predator.hook('playSync'), zm = Predator.hook('zoom'), ptr = Predator.hook('pointer');
  Predator.hook('playView', function (P) {
    if (P.camMode === GE_CAM[4] && this.rigCur && this.carOn) {
      const Q = Object.create(P), R = this.rigCur, C = this.carSim;
      Q.camDist = clamp(gr.len(gr.sub(R.pos, C.pos)), 3, 4000);
      Q.tx = C.pos[0];
      Q.tz = C.pos[2];
      Q.pitch = clamp(-Math.asin(clamp(R.f[1], -1, 1)) / GR_D2R, 4, 80);
      Q.fov = clamp(R.fov, 3, 120);
      this.zNear = R.kind === 'mount' || R.interior ? (R.interior ? .06 : .1) : R.kind === 'chase' || R.kind === 'orbit' || R.kind === 'game' ? .25 : null;
      return Q;
    }
    this.zNear = null;
    return pv.call(this, P);
  }, 'camera');
  Predator.hook('playCam', function (P, eye, ta) {
    if (P.camMode === GE_CAM[4] && this.rigCur && this.carOn) {
      const R = this.rigCur;
      eye[0] = R.pos[0];
      eye[1] = R.pos[1];
      eye[2] = R.pos[2];
      ta[0] = R.pos[0] + R.f[0];
      ta[1] = R.pos[1] + R.f[1];
      ta[2] = R.pos[2] + R.f[2];
      this.camUp = R.u.slice();
      this.rigFree = true;
      return;
    }
    this.rigFree = false;
    return pc.call(this, P, eye, ta);
  }, 'camera');
  Predator.hook('playSync', function (P) {
    const car = P.camMode === GE_CAM[4];
    if (car) {
      const Y = this.playInit();
      if (Y.on) {
        Y.on = false;
      }
      if (Y.fly) {
        Y.fly = false;
        this.camUp = null;
      }
      if (Y.ui) {
        Y.ui = '';
        this.playUI('');
      }
      if (!this.rigEl)
        this.rigOverlay(true);
      return;
    }
    if (this.rigEl)
      this.rigOverlay(false);
    this.camUp = null;
    return ps.call(this, P);
  }, 'camera');
  Predator.hook('zoom', function (f, P) {
    if (P && P.camMode === GE_CAM[4] && this.rigCur && this.rigCur.id === 'orbit') {
      this.rigCur.input(0, 0, Math.log(1 / f));
      return null;
    }
    return zm.call(this, f, P);
  }, 'camera');
  Predator.hook('pointer', function (e, P) {
    if (P && P.camMode === GE_CAM[4]) {
      if (this.rigCur && this.rigCur.id === 'orbit' && !e.first)
        this.rigCur.input(e.dx * 900, -e.dy * 400, 0);
      return;
    }
    return ptr.call(this, e, P);
  }, 'camera');
}
/* signed in with the core: the car drives after the effects and before the player step; the rigs run after the player step; the car is its own pass after the
   world (into the scene buffer, with depth), its shadow goes into the near cascades from the shadow pass */
Predator.system('camera', { file: 'ge_cams.js' });
Predator.step('vehicles', 'drive the car', function (dt, t, P) {
  this.carUpdate(dt, P);
}, 95);
Predator.step('camera', 'car camera rigs', function (dt, t, P) {
  const on = P.camMode === GE_CAM[4];
  if (on && !this.rigEl)
    this.playSync(P);
  if (!on && this.rigEl)
    this.rigOverlay(false);
  if (on)
    this.rigsUpdate(dt, P);
  else
    this.rigCur = null;
}, 105);
Predator.busyIf('vehicles', function (P) {
  return this.carLoading ? 'loading the car' : '';
});
Predator.freshIf('vehicles', function () {
  this.carSim = null;
  this.rigsReady = false;
  this.rigCur = null;
});
Predator.define({ passVehicles(X) {
    const { P, geoOn, fin, U, g } = X;
    if (!geoOn || !fin || !this.carOn)
      return;
    target(g);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    this.vehDraw(P, U, false);
    this.pm('car');
  },
  passRigStat(X) {
    if (this.stat && this.stat !== this._statX) {
      const ex = [this.carHud(), this.rigHud(), this.fallsHud(), this.seaHud ? this.seaHud() : '', this.boatHud ? this.boatHud() : ''].filter(Boolean);
      if (ex.length)
        this.stat += ' || ' + ex.join(' \u00b7 ');
      this._statX = this.stat;
    }
  } });
Predator.pass({ fn: 'passVehicles', sys: 'vehicles', label: 'car', reads: 'P geoOn fin U g', makes: '', at: 101 });
Predator.pass({ fn: 'passRigStat', sys: 'gui', label: null, reads: '', makes: '', at: 165 });
