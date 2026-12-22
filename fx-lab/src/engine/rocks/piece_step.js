/* =====================================================================
   Predator Engine · rocks · the pieces' step without garbage (rocks/piece_step.js): GE_PIECE_STEP. v185.
   The pieces of a smashed rock fall as rigid bodies (rock-smasher's stepBodies, rocks/rock_core.js). That step makes new arrays for every body on every
   sub-step: every support point turned into the world, the contact list, the new quaternion, the destructured vectors, a map of frames for pairs it never
   has (the engine steps one body at a time, each against the ground under it). With a few dozen pieces moving that was the largest source of garbage in a
   frame (about 0.9 MB a frame in the test view).
   This is the same step for ONE body against the plane y = 0: the same numbers in the same order, so a piece falls exactly as before, but the turned
   support points and the contact list are kept on the body and written over, and the quaternion and the velocities are written in place.
   Setting "pooling" (group Performance) off: rock-smasher's own stepBodies is called, as before v185.
   GE_PIECE_STEP.step(body,dt,g)     one sub-step        GE_PIECE_STEP.on(P)        GE_PIECE_STEP.stat {steps, bodiesPrepared}
   ===================================================================== */
const GE_PIECE_STEP = { stat: { steps: 0, prepared: 0 },
  on(P) {
    return !P || P.pooling !== false;
  },
  step(b, dt, g) {
    if (b.asleep)
      return;
    const S = this.stat;
    S.steps++;
    const sup = b.supports, n = sup.length;
    let rw = b._rw, ct = b._ct;
    if (!rw || rw.length !== n * 3) {
      rw = b._rw = new Float64Array(n * 3);
      ct = b._ct = new Int32Array(n);
      S.prepared++;
    }
    b.vel[1] -= g * dt;
    let touching = false, pen = 0, nc = 0;
    const q = b.q, qx = q[0], qy = q[1], qz = q[2], qw = q[3], vel = b.vel, om = b.om, pos = b.pos, invM = b.invM, invI = b.invI;
    for (let i = 0; i < n; i++) {
      const v = sup[i], tx = 2 * (qy * v[2] - qz * v[1]), ty = 2 * (qz * v[0] - qx * v[2]), tz = 2 * (qx * v[1] - qy * v[0]), o = i * 3;
      rw[o] = v[0] + qw * tx + qy * tz - qz * ty;
      rw[o + 1] = v[1] + qw * ty + qz * tx - qx * tz;
      rw[o + 2] = v[2] + qw * tz + qx * ty - qy * tx;
      const y = pos[1] + rw[o + 1];
      if (y < .004)
        touching = true;
      if (y < .002)
        ct[nc++] = o;
      if (y < 0 && -y > pen)
        pen = -y;
    }
    /* ground contacts: friction on every contact, limited by the rock's weight shared over them */
    const support = nc ? g * dt / (invM * nc) : 0, MU = .8;
    for (let pass = 0; pass < 2; pass++)
      for (let c = 0; c < nc; c++) {
        const o = ct[c], r0 = rw[o], r1 = rw[o + 1], r2 = rw[o + 2];
        const vx = vel[0] + om[1] * r2 - om[2] * r1, vy = vel[1] + om[2] * r0 - om[0] * r2, vz = vel[2] + om[0] * r1 - om[1] * r0;
        let jn = 0;
        if (vy < 0 && pos[1] + r1 < 0) {
          jn = -(1 + (vy < -1.2 ? .22 : 0)) * vy / (invM + invI * (r0 * r0 + r2 * r2));
          vel[1] += jn * invM;
          om[0] += -r2 * jn * invI;
          om[2] += r0 * jn * invI;
        }
        const vt = Math.hypot(vx, vz);
        if (vt < 1e-6)
          continue;
        const tx = vx / vt, tz = vz / vt, c0 = r1 * tz, c1 = r2 * tx - r0 * tz, c2 = -r1 * tx;
        const jt = Math.min(MU * Math.max(jn, support) / (pass + 1), vt / (invM + invI * (c0 * c0 + c1 * c1 + c2 * c2)));
        vel[0] -= tx * jt * invM;
        vel[2] -= tz * jt * invM;
        om[0] -= c0 * jt * invI;
        om[1] -= c1 * jt * invI;
        om[2] -= c2 * jt * invI;
      }
    if (b.touched) {
      touching = true;
      b.touched = false;
    } /* resting on another piece counts as support */
    pos[0] += vel[0] * dt;
    pos[1] += vel[1] * dt + pen * .4;
    pos[2] += vel[2] * dt;
    const ox = om[0], oy = om[1], oz = om[2], h = .5 * dt, a0 = qx + h * (ox * qw + oy * qz - oz * qy), a1 = qy + h * (oy * qw + oz * qx - ox * qz), a2 = qz + h * (oz * qw + ox * qy - oy * qx), a3 = qw - h * (ox * qx + oy * qy + oz * qz), l = Math.hypot(a0, a1, a2, a3) || 1;
    q[0] = a0 / l;
    q[1] = a1 / l;
    q[2] = a2 / l;
    q[3] = a3 / l;
    /* slow pieces in contact lose energy fast, so small nudges die out */
    const sv0 = Math.hypot(vel[0], vel[1], vel[2]), settle = touching && sv0 < .6 ? 1 - Math.min(.5, (4 + 6 * (b.age > 3)) * dt) : 1, kd = (1 - .15 * dt) * settle, ka = (1 - (touching ? 5 : .4) * dt) * settle;
    vel[0] *= kd;
    vel[2] *= kd;
    if (settle < 1 && vel[1] > 0)
      vel[1] *= settle;
    om[0] *= ka;
    om[1] *= ka;
    om[2] *= ka;
    const sv = Math.hypot(vel[0], vel[1], vel[2]), so = Math.hypot(om[0], om[1], om[2]);
    b.age = (b.age || 0) + dt;
    if ((b.age > 6 && sv < .8 && pos[1] < b.rad * 2) || (b.age > 3.5 && touching && sv < .4 && so < 2.5)) {
      b.asleep = true;
      vel[0] = vel[1] = vel[2] = 0;
      om[0] = om[1] = om[2] = 0;
      return;
    } /* stop endless jitter */
    if (touching && ((sv < .3 && so < 1.5) || (sv < .5 && so < 2.5 && (b.slow = (b.slow || 0) + dt) > 1.2))) {
      b.still += dt;
      if (b.still > .35) {
        b.slow = 0;
        b.asleep = true;
        vel[0] = vel[1] = vel[2] = 0;
        om[0] = om[1] = om[2] = 0;
      }
    }
    else if (sv > .3 || so > 1.5)
      b.still = 0;
  } };
