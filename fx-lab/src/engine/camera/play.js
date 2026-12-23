/* Predator Engine · camera · from new_effects67.js (split by system in v99) */
/* camera modes and the free-flight camera (v131): a part of the camera system; its own state (fly, _n3) lives in the system, everything else is reached through the engine (this.G) */
Predator.part("camera", { fields: ["fly", "_n3"], methods: {
    /* camera modes: 0 orbit, 1 pill from behind, 2 through the pill's eyes, 3 flight (always forward), 4 car, 5 boat, 6 free fly (camera/free_fly.js). A double tap (camera/pe_taps.js) steps to the next one in GE_CAM_ORDER. */
    playCycle(P) {
      P.camMode = GE_CAM_ORDER[(GE_CAM_ORDER.indexOf(P.camMode) + 1) % GE_CAM_ORDER.length];
      this.R.player.sync(P);
      if (typeof refresh === 'function') {
        refresh(['camMode']);
        save();
      }
    },
    playToggle(P) {
      P.camMode = P.camMode === GE_CAM[0] ? GE_CAM[1] : GE_CAM[0];
      this.R.player.sync(P);
      if (typeof refresh === 'function') {
        refresh(['camMode']);
        save();
      }
    },
    /* Free flight, as in Cloud Lab 3D (after Cloud Surfing): always moving forward, a drag or the stick steers, pitch climbs and dives, the view banks into a turn.
       It starts from wherever the camera was looking. Speeds are in this world's metres, so the island is about half a minute across at the starting speed. */
    flyStart() {
      const e = this.R.frame.eye || [0, 80, this.R.terrain.size * .6], f = this.R.frame.cam ? this.R.frame.cam.f : [0, -.2, -1], g = Math.max(this.R.terrain.heightAt(e[0], e[2]), this.R.water.seaBase ? 0 : -1e9) + 3, o = this.fly;
      const low = e[1] < g + 8; /* leaving the pill: take off from just above the grass, nose a little up */
      this.fly = { x: e[0], y: low ? g + 8 : e[1], z: e[2], yaw: Math.atan2(f[0], f[2]), pitch: low ? Math.max(.12, Math.asin(clamp(f[1], -1, 1))) : clamp(Math.asin(clamp(f[1], -1, 1)), -1.2, 1.2), roll: 0, yawV: 0, pitchV: 0, speed: o ? Math.min(o.speed, 60) : 30 };
    },
    flyStep(dt, P) {
      const F = this.fly, Y = this.R.player.ply, K = Y.keys;
      if (!F)
        return;
      dt = Math.min(dt, .05);
      const kx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0) + Y.stick[0], ky = (K.has('ArrowUp') ? 1 : 0) - (K.has('ArrowDown') ? 1 : 0) + Y.stick[1];
      F.yawV -= kx * dt * 2.4;
      F.pitchV += ky * dt * 1.6;
      const thr = (Y.fast || K.has('KeyW') ? 1 : 0) - (Y.slow || K.has('KeyS') ? 1 : 0);
      if (thr)
        F.speed = clamp((F.speed + 4) * Math.exp(thr * dt * 1.2) - 4, 0, 400);
      F.yaw += F.yawV * dt;
      F.pitch = clamp(F.pitch + F.pitchV * dt, -1.45, 1.45);
      F.roll += ((-F.yawV * .42) - F.roll) * Math.min(1, dt * 2.5);
      const damp = Math.exp(-dt * 3.2);
      F.yawV *= damp;
      F.pitchV *= damp;
      const cp = Math.cos(F.pitch), lim = this.R.terrain.size * Math.max(12, this.R.terrain.streamLim || 0);
      F.x = clamp(F.x + Math.sin(F.yaw) * cp * F.speed * dt, -lim, lim);
      F.y += Math.sin(F.pitch) * F.speed * dt;
      F.z = clamp(F.z + Math.cos(F.yaw) * cp * F.speed * dt, -lim, lim);
      /* a floating camera (the waterline view): it rides the water at a set height above it, as the sea demo's waterline view does, until it is flown away */
      if (F.float != null) {
        if (F.speed > .5 || Math.abs(ky) > .2)
          F.float = null;
        else {
          const lv = this.R.water.waterAt(F.x, F.z);
          if (lv > -1e6) {
            const snap = !!this.R.core.capture || (typeof FXHost !== 'undefined' && FXHost.held && FXHost.held());
            F.y = snap ? lv + F.float : F.y + (lv + F.float - F.y) * (1 - Math.exp(-dt * 12));
          }
        }
      } /* a repeatable shot sits exactly at the float height (the eased height would depend on when earlier sea reads came back) */
      const g = P.flyDive !== false ? (this.R.holes ? this.R.holes.ground(F.x, F.y, F.z, this.R.terrain.heightAt(F.x, F.z)) : this.R.terrain.heightAt(F.x, F.z)) + 1.5 : Math.max(this.R.terrain.heightAt(F.x, F.z), this.R.water.waterAt(F.x, F.z), this.R.water.seaBase ? 0 : -1e9) + 2;
      if (F.y < g) {
        F.y = g;
        if (F.pitch < 0)
          F.pitch *= Math.exp(-dt * 5);
      } /* skims the ground and the sea instead of passing through */
      F.y = Math.min(F.y, P.planet ? P.planetR * 3000 : 9000);
    },
    /* in player mode the rest of the engine sees a short camera distance, so detail levels, depth range and mesh density follow the pill, not the orbit sliders */
    playView(P) {
      const Y = this.R.player.ply;
      if (!Y || !(Y.on || Y.fly))
        return P;
      const Q = Object.create(P);
      if (Y.fly && this.fly) {
        const F = this.fly, agl = F.y - Math.max(this.R.terrain.heightAt(F.x, F.z), this.R.water.seaBase ? 0 : -1e9);
        Q.camDist = clamp(agl * 1.3 + 4, 6, 1e6);
        Q.pitch = clamp(-F.pitch * 57.3, 4, 80);
        Q.tx = F.x;
        Q.tz = F.z;
        return Q;
      }
      Q.camDist = Y.fp ? 3 : Y.camD + 1;
      Q.pitch = Y.fp ? clamp(-Y.fpPitch * 57.3, 4, 80) : clamp(Y.pitch * 57.3, 4, 80);
      Q.tx = Y.pos[0];
      Q.tz = Y.pos[2];
      return Q;
    },
    playCam(P, eye, ta) {
      const Y = this.R.player.ply;
      this.R.player.camUp = null;
      if (Y && Y.fly && this.fly) {
        const F = this.fly, cp = Math.cos(F.pitch), f = [Math.sin(F.yaw) * cp, Math.sin(F.pitch), Math.cos(F.yaw) * cp], rl = Math.hypot(f[0], f[2]) || 1e-6, r = [-f[2] / rl, 0, f[0] / rl], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], cb = Math.cos(F.roll), sb = Math.sin(F.roll);
        eye[0] = F.x;
        eye[1] = F.y;
        eye[2] = F.z;
        ta[0] = F.x + f[0];
        ta[1] = F.y + f[1];
        ta[2] = F.z + f[2];
        this.R.player.camUp = [u[0] * cb + r[0] * sb, u[1] * cb + r[1] * sb, u[2] * cb + r[2] * sb];
        return;
      } /* the up direction leans into the turn */
      if (!Y || !Y.on)
        return;
      const p = Y.pos, fx = -Math.sin(Y.yaw), fz = -Math.cos(Y.yaw);
      if (Y.fp) {
        const ce = Math.cos(Y.fpPitch);
        eye[0] = p[0] + fx * .05;
        eye[1] = p[1] + GP_HALF + GP_R * .35;
        eye[2] = p[2] + fz * .05;
        ta[0] = eye[0] + fx * ce;
        ta[1] = eye[1] + Math.sin(Y.fpPitch);
        ta[2] = eye[2] + fz * ce;
        return;
      }
      const sp = Math.sin(Y.pitch), cp = Math.cos(Y.pitch), fy = p[1] + .55, N3 = this._n3 || (this._n3 = [0, 0, 0]);
      let d = Y.camD;
      ta[0] = p[0];
      ta[1] = fy;
      ta[2] = p[2];
      for (let it = 0; it < 10 && d > .8; it++) {
        const ex = p[0] - fx * d * cp, ey = fy + d * sp, ez = p[2] - fz * d * cp;
        let ok = ey > Math.max(this.R.holes ? this.R.holes.ground(ex, ey, ez, this.R.terrain.heightAt(ex, ez)) : this.R.terrain.heightAt(ex, ez), Y.swim && Y.depth > .3 ? -1e9 : this.R.water.waterAt(ex, ez)) + .3; /* pull in until the camera clears the ground, the water (unless the pill has dived: then it follows it under) and any object */
        if (ok && this.R.entities.ob) {
          const O = this.R.entities.ob, m = this.R.spatial.box('object', [ex - .3, ey - .3, ez - .3], [ex + .3, ey + .3, ez + .3], O.ids);
          for (let q = 0; q < m; q++)
            if (this.R.entities.objSdf(O.list[O.ids[q]], ex, ey, ez, N3) < .3) {
              ok = false;
              break;
            }
        }
        if (ok)
          break;
        d *= .8;
      }
      eye[0] = p[0] - fx * d * cp;
      eye[1] = fy + d * sp;
      eye[2] = p[2] - fz * d * cp;
      if (Y.swim && Y.depth > .3) {
        const w = this.R.water.waterAt(eye[0], eye[2]);
        if (p[1] + GP_HALF + GP_R < w - .25 && eye[1] > w - .45)
          eye[1] = Math.max(w - .45, this.R.terrain.heightAt(eye[0], eye[2]) + .3);
      }
    }
  } });
