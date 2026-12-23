/* Predator Engine · physics · from new_effects67.js (split by system in v99). v180: objects whose collide flag is off are passed through; rocks and sea stacks
   that are collidable push the player and shots out (GE_COLLIDERS: each returns a system with colN and collideSphere(x,y,z,r,N)). */
Predator.part('physics', { fields: ["_bb", "_bi", "_c3", "_f3", "_fl", "_n3", "_v3"], methods: {
    playCollide(pos, C) {
      const O = this.R.entities.ob, N3 = this._n3 || (this._n3 = [0, 0, 0]), Y = this.R.player.ply;
      Y.swim = false;
      this.G.trunkCollide(pos, C);
      for (let it = 0; it < 3; it++) {
        let any = false;
        for (let s = 0; s < 3; s++) {
          const oy = (s - 1) * GP_HALF;
          let x = pos[0], y = pos[1] + oy, z = pos[2];
          let h = this.R.holes ? this.R.holes.ground(x, y, z, this.R.terrain.heightAt(x, z)) : this.R.terrain.heightAt(x, z), ws = this.R.water.waterAt(x, z);
          const ice = this.R.waterState ? this.R.waterState.solidAt(x, z) : -1e9; /* frozen water bears weight (water/pe_water_state.js) */
          if (ice > h && y > ice - 1) {
            h = ice;
            ws = -1e9;
          }
          if (s === 0 && ws - 1.1 > h) {
            const dp = Y.depth || 0, st = dp > 0 ? this.R.water.stillWaterAt(x, z) : ws, gap = y - GP_R - (st + (ws - st) * Math.exp(-dp * .7) - 1.1 - dp);
            Y.swim = true; /* deep water carries the pill chest-deep: it swims; diving lowers that level (and the waves fade with depth) */
            if (gap < 0 || (dp > 0 && gap < .3 && Y.vel[1] < .5)) {
              pos[1] -= gap;
              if (gap < 0)
                any = true;
              if (C)
                C.push({ normal: { x: 0, y: 1, z: 0 }, friction: .6, restitution: 0 });
            }
          } /* held to the level as it sinks while diving */
          else if (y - GP_R < h + .05) {
            if (h === ice) {
              N3[0] = N3[2] = 0;
              N3[1] = 1;
            }
            else
              this.R.player.nAt(x, z, N3);
            const pen = GP_R - (y - h) * N3[1];
            if (pen > 0) {
              pos[0] += N3[0] * pen;
              pos[1] += N3[1] * pen;
              pos[2] += N3[2] * pen;
              any = true;
              if (C)
                C.push({ normal: { x: N3[0], y: N3[1], z: N3[2] }, friction: this.R.player.gripAt(x, z), restitution: 0 });
            }
          }
          if (O && O.list.length) {
            x = pos[0];
            y = pos[1] + oy;
            z = pos[2];
            const m = this.R.spatial.box('object', [x - GP_R, y - GP_R, z - GP_R], [x + GP_R, y + GP_R, z + GP_R], O.ids);
            for (let q = 0; q < m; q++) {
              const o = O.list[O.ids[q]];
              if (o.collide === false)
                continue;
              const d = this.R.entities.objSdf(o, pos[0], pos[1] + oy, pos[2], N3) - GP_R;
              if (d < 0) {
                pos[0] -= N3[0] * d;
                pos[1] -= N3[1] * d;
                pos[2] -= N3[2] * d;
                any = true;
                if (C) {
                  const rx = pos[0] - o.c[0], rz = pos[2] - o.c[2];
                  C.push({ normal: { x: N3[0], y: N3[1], z: N3[2] }, friction: o.mu, restitution: o.e, surfaceVelocity: { x: o.w * rz, y: o.vb, z: -o.w * rx } });
                }
              }
            }
          }
          /* collidable rocks and sea stacks (their flag, core/pe_objects.js): pushed out of each one's shape */
          const IO = this.R.interiors && this.R.interiors.only ? this.R.interiors.only(pos[0], pos[1] + oy, pos[2]) : null; /* v184: deep inside a room only the room collides */
          for (const K of GE_COLLIDERS) {
            const S = K();
            if (!S || !S.colN || (IO && S !== IO))
              continue;
            const pen = S.collideSphere(pos[0], pos[1] + oy, pos[2], GP_R, N3);
            if (pen > 0) {
              pos[0] += N3[0] * pen;
              pos[1] += N3[1] * pen;
              pos[2] += N3[2] * pen;
              any = true;
              if (C)
                C.push({ normal: { x: N3[0], y: N3[1], z: N3[2] }, friction: .7, restitution: 0 });
            }
          }
        }
        if (!any)
          break;
      }
    },
    /* a shot leaves the pill along the view; the twenty-first shot replaces the oldest */
    playShoot(P) {
      const Y = this.R.player.playInit(), el = Y.fp ? Y.fpPitch : clamp(.42 - Y.pitch * .75, -.5, .75), ce = Math.cos(el), dx = -Math.sin(Y.yaw) * ce, dy = Math.sin(el), dz = -Math.cos(Y.yaw) * ce, r = P.shotSize, m = RP.massOf(300, RP.sphereVolume(r)), o = GP_R + r + .25;
      const b = { ...geBallBody(Y.pos[0] + dx * o, Y.pos[1] + .3 + dy * o, Y.pos[2] + dz * o, dx * P.shotSpeed + Y.vel[0] * .5, dy * P.shotSpeed + Math.max(0, Y.vel[1]) * .5, dz * P.shotSpeed + Y.vel[2] * .5, 0, 0, 0), r, m, col: GP_COL[Y.shots % GP_COL.length].concat(GP_MATS[Y.shots % GP_MATS.length] + .05), air: true };
      Y.shots++;
      this.R.player.balls.push(b);
      while (this.R.player.balls.filter(o => !o.debris).length > GP_MAX)
        geBallFree(this.R.player.balls.splice(this.R.player.balls.findIndex(o => !o.debris), 1)[0]); /* v185: its arrays go back to the pool (collision/ball_pool.js) */
      this.R.events.emit('shot', { origin: b.p.slice(), dir: [dx, dy, dz], speed: P.shotSpeed, n: Y.shots });
    },
    /* rigid spheres: gravity, air drag, buoyancy and water drag from physics-core; impulses with restitution and Coulomb friction against the ground, the objects, each other and the pill */
    ballsStep(P, dt) {
      const A = this.R.player.balls, n = A.length;
      if (!n)
        return;
      const O = this.R.entities.ob, Y = this.R.player.ply, g = { x: 0, y: -P.gravity, z: 0 }, F = this._f3 || (this._f3 = { x: 0, y: 0, z: 0 }), Cc = this._c3 || (this._c3 = { x: 0, y: 0, z: 0 }), Vv = this._v3 || (this._v3 = { x: 0, y: 0, z: 0 }), N3 = this._n3 || (this._n3 = [0, 0, 0]), fluid = this._fl || (this._fl = { surfaceY: 0, density: RP.RHO_WATER, linearDamping: 1.4, dragCd: RP.CD.sphere }), STILL = { mass: Infinity, v: { x: 0, y: 0, z: 0 } };
      const hit = (b, nx, ny, nz, e, mu, sv) => {
        const other = sv ? geTmpBody(Infinity, sv) : STILL, rv = (b.v[0] - (sv ? sv.x : 0)) * nx + (b.v[1] - (sv ? sv.y : 0)) * ny + (b.v[2] - (sv ? sv.z : 0)) * nz, res = RP.resolveContact(geTmpBody(b.m, geTmpXyz(b.v[0], b.v[1], b.v[2])), other, geTmpXyz(-nx, -ny, -nz), rv > -1.2 ? 0 : e, mu);
        b.v[0] = res.va.x;
        b.v[1] = res.va.y;
        b.v[2] = res.va.z;
        if (rv < -2.5) {
          const t = this.R.core.time || 0;
          if (!(b.lastHit > t - .12)) {
            b.lastHit = t;
            this.R.events.emit('impact', { at: b.p.slice(), speed: +(-rv).toFixed(1), moving: !!sv, debris: !!b.debris });
          }
        }
      }; /* sounds (sound/pe_sound_world.js) and effects follow it */
      for (let i = n - 1; i >= 0; i--) {
        const b = A[i], p = b.p, v = b.v, r = b.r;
        let gx = 0, gy = 0, gz = 0;
        /* forces */
        RP.quadraticDragInto(F, geTmpXyz(v[0], v[1], v[2]), RP.RHO_AIR, RP.CD.sphere, Math.PI * r * r);
        let ax = F.x / b.m, ay = F.y / b.m - P.gravity, az = F.z / b.m;
        const ice = this.R.waterState ? this.R.waterState.solidAt(p[0], p[2]) : -1e9, frozen = ice > -1e6 && p[1] > ice - 1, ws = frozen ? -1e9 : this.R.water.waterAt(p[0], p[2]);
        if (ws > p[1] - r) {
          fluid.surfaceY = ws;
          Cc.x = p[0];
          Cc.y = p[1];
          Cc.z = p[2];
          Vv.x = v[0];
          Vv.y = v[1];
          Vv.z = v[2];
          RP.fluidForceOnSphereInto(F, Cc, Vv, r, b.m, fluid, g);
          ax += F.x / b.m;
          ay += F.y / b.m;
          az += F.z / b.m;
        }
        v[0] += ax * dt;
        v[1] += ay * dt;
        v[2] += az * dt;
        const sp = Math.hypot(v[0], v[1], v[2]), cap = r * .9 / dt;
        if (sp > cap) {
          const k = cap / sp;
          v[0] *= k;
          v[1] *= k;
          v[2] *= k;
        } /* never more than a radius a step, so nothing is tunnelled */
        p[0] += v[0] * dt;
        p[1] += v[1] * dt;
        p[2] += v[2] * dt;
        /* ground */
        const h = frozen ? ice : this.R.holes ? this.R.holes.ground(p[0], p[1], p[2], this.R.terrain.heightAt(p[0], p[2])) : this.R.terrain.heightAt(p[0], p[2]);
        if (p[1] - r < h + .02) {
          if (frozen) {
            this.R.waterState.struck(p[0], p[2], r, -v[1], dt); /* it cracks */
            N3[0] = N3[2] = 0;
            N3[1] = 1;
          }
          else
            this.R.player.nAt(p[0], p[2], N3);
          const pen = r - (p[1] - h) * N3[1];
          if (pen > 0) {
            p[0] += N3[0] * pen;
            p[1] += N3[1] * pen;
            p[2] += N3[2] * pen;
            const id = this.R.terrain.ID[this.R.terrain.cellAt(p[0], p[2])];
            hit(b, N3[0], N3[1], N3[2], P.shotBounce * (id === 0 || id === 1 || id === 24 || id === 5 ? .35 : 1), id === 15 ? .03 : .6);
            gx = N3[0];
            gy = N3[1];
            gz = N3[2];
          }
        }
        /* trees: a trunk bounces the ball; the leafy crown and bushes take its speed */
        this.G.colNear(p[0], p[2], (t, x, z, rr, th) => {
          const gy = this.R.terrain.heightAt(x, z);
          if (p[1] < gy - r || p[1] > gy + th)
            return;
          const dx = p[0] - x, dz = p[2] - z, d = Math.hypot(dx, dz);
          if (t === 0) {
            if (p[1] < gy + th * .45) {
              const R = rr + r;
              if (d < R && d > 1e-4) {
                const nx = dx / d, nz = dz / d;
                p[0] = x + nx * R;
                p[2] = z + nz * R;
                hit(b, nx, 0, nz, P.shotBounce * .6, .5);
              }
            }
            else if (d < th * .32) {
              v[0] *= .92;
              v[1] *= .95;
              v[2] *= .92;
            }
          }
          else if (d < rr + r) {
            v[0] *= .9;
            v[1] *= .93;
            v[2] *= .9;
          }
        });
        /* floating objects, found through their tree */
        if (O && O.list.length) {
          const m = this.R.spatial.box('object', geTmpV3(p[0] - r, p[1] - r, p[2] - r), geTmpV3(p[0] + r, p[1] + r, p[2] + r), O.ids);
          for (let q = 0; q < m; q++) {
            const o = O.list[O.ids[q]];
            if (o.collide === false)
              continue;
            const d = this.R.entities.objSdf(o, p[0], p[1], p[2], N3) - r;
            if (d < 0) {
              p[0] -= N3[0] * d;
              p[1] -= N3[1] * d;
              p[2] -= N3[2] * d;
              const rx = p[0] - o.c[0], rz = p[2] - o.c[2];
              hit(b, N3[0], N3[1], N3[2], Math.max(P.shotBounce, o.e), o.mu, geTmpXyz(o.w * rz, o.vb, -o.w * rx));
              if (N3[1] > .5) {
                gx = N3[0];
                gy = N3[1];
                gz = N3[2];
              }
            }
          }
        }
        /* collidable rocks and sea stacks */
        const IO = this.R.interiors && this.R.interiors.only ? this.R.interiors.only(p[0], p[1], p[2]) : null;
        for (const K of GE_COLLIDERS) {
          const S = K();
          if (!S || !S.colN || (IO && S !== IO))
            continue;
          const pen = S.collideSphere(p[0], p[1], p[2], r, N3);
          if (pen > 0) {
            p[0] += N3[0] * pen;
            p[1] += N3[1] * pen;
            p[2] += N3[2] * pen;
            hit(b, N3[0], N3[1], N3[2], P.shotBounce * .7, .6);
            if (N3[1] > .5) {
              gx = N3[0];
              gy = N3[1];
              gz = N3[2];
            }
          }
        }
        /* the pill kicks shots out of its way */
        if (Y && Y.on) {
          const cy = clamp(p[1], Y.pos[1] - GP_HALF, Y.pos[1] + GP_HALF), dx = p[0] - Y.pos[0], dy = p[1] - cy, dz = p[2] - Y.pos[2], l = Math.hypot(dx, dy, dz), d = l - r - GP_R;
          if (d < 0 && l > 1e-6) {
            const nx = dx / l, ny = dy / l, nz = dz / l;
            p[0] -= nx * d;
            p[1] -= ny * d;
            p[2] -= nz * d;
            hit(b, nx, ny, nz, .3, .4, geTmpXyz(Y.vel[0], Y.vel[1], Y.vel[2]));
          }
        }
        /* rolling: on a surface the spin follows the slide-free rule, and rolling resistance slows it */
        if (gy > 0) {
          const k = Math.exp(-.35 * dt);
          v[0] *= k;
          v[2] *= k;
          const w = RP.rollingAngularVelocity(geTmpXyz(v[0], v[1], v[2]), r, geTmpXyz(gx, gy, gz));
          b.w[0] = w.x;
          b.w[1] = w.y;
          b.w[2] = w.z;
        }
        const q = b.q, wx = b.w[0] * dt * .5, wy = b.w[1] * dt * .5, wz = b.w[2] * dt * .5, qx = q[0] + wx * q[3] + wy * q[2] - wz * q[1], qy = q[1] + wy * q[3] + wz * q[0] - wx * q[2], qz = q[2] + wz * q[3] + wx * q[1] - wy * q[0], qw = q[3] - wx * q[0] - wy * q[1] - wz * q[2], ql = Math.hypot(qx, qy, qz, qw) || 1;
        q[0] = qx / ql;
        q[1] = qy / ql;
        q[2] = qz / ql;
        q[3] = qw / ql;
        if (p[1] < -150 || Math.abs(p[0]) > this.R.terrain.size * (2 + (this.R.terrain.streamLim || 0)) || Math.abs(p[2]) > this.R.terrain.size * (2 + (this.R.terrain.streamLim || 0)))
          geBallFree(A.splice(i, 1)[0]);
      }
      /* shot against shot: pairs come from a small tree rebuilt each step */
      const m = A.length;
      if (m || this.R.spatial.layer('shot').n) {
        const B = this._bb && this._bb.length >= m * 6 ? this._bb : (this._bb = new Float32Array((GP_MAX + GP_DEBRIS_MAX) * 6)), ids = this._bi || (this._bi = new Int32Array(GP_MAX + GP_DEBRIS_MAX + 2));
        for (let i = 0; i < m; i++) {
          const b = A[i];
          B[i * 6] = b.p[0] - b.r;
          B[i * 6 + 1] = b.p[1] - b.r;
          B[i * 6 + 2] = b.p[2] - b.r;
          B[i * 6 + 3] = b.p[0] + b.r;
          B[i * 6 + 4] = b.p[1] + b.r;
          B[i * 6 + 5] = b.p[2] + b.r;
        }
        this.R.spatial.set('shot', B, m, A); /* the moving layer of the spatial index: anything may ask what shots are near */
        if (m > 1)
          for (let i = 0; i < m; i++) {
            const a = A[i], k = this.R.spatial.box('shot', geTmpV3(B[i * 6], B[i * 6 + 1], B[i * 6 + 2]), geTmpV3(B[i * 6 + 3], B[i * 6 + 4], B[i * 6 + 5]), ids);
            for (let q = 0; q < k; q++) {
              const j = ids[q];
              if (j <= i)
                continue;
              const b = A[j], dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], dz = b.p[2] - a.p[2], l = Math.hypot(dx, dy, dz), d = l - a.r - b.r;
              if (d >= 0 || l < 1e-6)
                continue;
              const nx = dx / l, ny = dy / l, nz = dz / l, ka = b.m / (a.m + b.m), kb = 1 - ka;
              a.p[0] += nx * d * ka;
              a.p[1] += ny * d * ka;
              a.p[2] += nz * d * ka;
              b.p[0] -= nx * d * kb;
              b.p[1] -= ny * d * kb;
              b.p[2] -= nz * d * kb;
              const res = RP.resolveContact(geTmpBody(a.m, geTmpXyz(a.v[0], a.v[1], a.v[2])), geTmpBody(b.m, geTmpXyz(b.v[0], b.v[1], b.v[2])), geTmpXyz(nx, ny, nz), P.shotBounce, .4);
              a.v[0] = res.va.x;
              a.v[1] = res.va.y;
              a.v[2] = res.va.z;
              b.v[0] = res.vb.x;
              b.v[1] = res.vb.y;
              b.v[2] = res.vb.z;
            }
          }
      }
      for (const b of A) {
        const q = b.q, x = q[0], y = q[1], z = q[2], w = q[3], R = b.R;
        R[0] = 1 - 2 * (y * y + z * z);
        R[1] = 2 * (x * y - z * w);
        R[2] = 2 * (x * z + y * w);
        R[3] = 2 * (x * y + z * w);
        R[4] = 1 - 2 * (x * x + z * z);
        R[5] = 2 * (y * z - x * w);
        R[6] = 2 * (x * z - y * w);
        R[7] = 2 * (y * z + x * w);
        R[8] = 1 - 2 * (x * x + y * y);
      }
    }
  } });
