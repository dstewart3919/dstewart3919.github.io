/* Every weapon that can be used on a world. destroy.js makes one set for each world and hands over what they work with
   (hub): the world, its ground and fire, the way a hit lands (impactAt), and so on. What changes while the game runs,
   or is made after the weapons are, is read through hub each time. */
import { SUNW, glow, rockGeo } from './looks.js';
import { RAYS, makeRay, setRay, layRay } from './beams.js';
import { STRIKE_OLD, DRILL_TUBE } from '../engine/settings.js';
import { makeDig } from './drill.js';
import * as THREE from 'three';
import { R, MOBILE, V3, clamp, rand } from '../engine/world.js';
import { makeEntry } from '../ship/entry.js';
import { Lamp } from '../air/skyfall.js';
import * as Trails from '../air/trails.js';
import { tRock } from '../ground/pom.js';

export function makeWeapons(hub) {
  const {
    rockMat,
    group,
    B,
    Earth,
    items,
    _a,
    rel,
    _b,
    ablaze,
    eye,
    struck,
    state,
    touch,
    impactAt,
    BEAMS,
    shielded,
    gnd,
    _bf,
    camQ,
    orbit,
    clearWay,
    SHIELD_R,
    beamEnd,
    shieldHit,
    HOMEW,
    shock,
    Deform,
    Lava,
    Fire,
    Weather,
    hurt,
    later,
    fireball,
    diskMat,
    _hs,
    rubble,
    boom,
    side,
    Billow,
    bolt,
    craft,
    _be,
    shields,
    raiseShield,
    Core,
    planFracture,
    crackCrust,
    Energy,
    bite2,
  } = hub;
  const NEW = !STRIKE_OLD,
    WIDE = { laser: 1.9, powerful: 1.7, mega: 1.35, cryo: 1.8, arc: 1 }; // the new beams have room round the core for their strands
  // in the beams, B is the beam
  let lift = 1; // how far below the eye a held beam starts: closer in when the rim of a deep hole is in the way
  const _m4 = new THREE.Matrix4(),
    sst = x => x * x * (3 - 2 * x);
  /** where a beam along d meets the ground as it is now, near `way`: the wall or the floor of what it has dug */
  const beamFoot = (from, d, way) => {
    const p = way.clone().multiplyScalar(R * 1.01),
      n = new V3();
    for (let i = 0; i < 90; i++) {
      const l = p.length();
      if (l < R + Earth.groundAt(n.copy(p).divideScalar(l))) break;
      if (l < R * 0.5 || p.dot(d) > R * 0.6) break;
      p.addScaledVector(d, 45);
    }
    return p;
  };
  const jitter = (dir, ang) =>
    new V3()
      .randomDirection()
      .multiplyScalar(ang * Math.random())
      .add(dir)
      .normalize();
  const Weapons = {
    /** a small rock, for craters you can fly down and look at (about 8 km across) */
    meteor(dir, from) {
      this.asteroid(dir, from, rand(1.2, 2), 0.004);
    },
    asteroid(dir, fromPoint, sizeKm, damage = 0.07) {
      const m = new THREE.Mesh(rockGeo(), rockMat.clone());
      m.material.uniforms.tRock = tRock;
      m.material.uniforms.uSun = SUNW;
      m.material.uniforms.uKind.value = [5, 5, 7, 6, 4, 1, 2, 0][(Math.random() * 8) | 0];
      m.frustumCulled = false;
      const size = sizeKm || rand(160, 260),
        vis = size < 10 ? 0.08 : size;
      m.scale.setScalar(vis);
      group.add(m); // a meteor is drawn bigger than life so it can be seen
      const fire = makeEntry('ball');
      group.add(fire.mesh);
      const km = size * B.s,
        trail = B.air
          ? Trails.open(size < 10 ? { w: 0.05, grow: 0.04, life: 30, step: 0.04 } : { w: km * 0.3, grow: km * 0.05, life: 14, step: 0.04 })
          : null,
        wp = new V3();
      const side = new V3().randomDirection().cross(dir).normalize(),
        from = fromPoint
          ? fromPoint.clone()
          : dir
              .clone()
              .multiplyScalar(R * 2.6)
              .addScaledVector(side, R * 1.4),
        to = dir.clone().multiplyScalar(R + Earth.groundAt(dir));
      let t = 0;
      const spin = new V3().randomDirection();
      items.push({
        update(dt) {
          t += dt / 2.4;
          const p = _a.copy(from).lerp(to, t * t);
          rel(m, p);
          m.rotateOnAxis(spin, dt * 2);
          const v = _b.copy(to).sub(from).normalize();
          // the air is drawn thicker than life, so the fire has time to build
          const hot = clamp((1.75 - p.length() / R) * 2.1, sizeKm && sizeKm < 10 ? 0.8 : 0, 1) * (B.air ? 1 : 0);
          m.material.uniforms.uHot.value = hot;
          m.material.uniforms.uVel.value.copy(v);
          ablaze(fire, p, v, Math.max(vis * 1.05, p.distanceTo(eye) * 0.004), hot);
          if (hot > 0.02) {
            B.toWorld(p, wp);
            if (trail) trail.add(wp, hot * 1.2);
            Lamp.sky(wp, (size < 10 ? 260 : 100 * km * km) * hot, size < 10 ? 2.5 : km * 1.5);
          }
          const H =
            // it lands where it meets the ground, not where it was aimed
            struck(p, size < 10 ? size : size * 0.9, v, size) || (state.phase !== 'gone' && touch(p, size < 10 ? size * 0.3 : size));
          if (H || t > 1.7) {
            group.remove(m);
            m.material.dispose();
            fire.free();
            if (trail) trail.end();
            if (H === true) return false;
            impactAt(H || dir, size * (size > 30 ? 3.0 : 2.2), damage, size > 30 ? size * 0.85 : undefined);
            return false;
          }
        },
      });
    },
    /** hold to burn, drag to carve: call every frame with the point under the finger */
    laser(dir, dt, camera, kind = 'laser') {
      if (!this.beam) {
        this.beam = makeRay(kind);
        group.add(this.beam);
      }
      const B = this.beam;
      B.visible = !!dir;
      if (!dir) return;
      const K = BEAMS[kind] || BEAMS.laser;
      if (K.jag) dir = jitter(dir, K.jag);
      const stopped = shielded(dir),
        floor = gnd(dir),
        start = k =>
          _bf
            .copy(eye)
            .addScaledVector(_a.set(0, -1, 0).applyQuaternion(camQ), orbit.dist * 0.25 * k)
            .addScaledVector(_b.set(0.25, 0, -1).applyQuaternion(camQ), orbit.dist * 0.05);
      let want = 1;
      if (!stopped && floor.length() < R - 40)
        for (const k of [1, 0.7, 0.45, 0.25, 0.12]) {
          want = k;
          if (clearWay(start(k), floor)) break;
        }
      lift += (want - lift) * Math.min(1, dt * 8);
      const from = start(lift).clone(),
        hit = stopped ? dir.clone().multiplyScalar(SHIELD_R) : beamEnd(from, dir);
      const bw = (30 + 8 * Math.sin(state.t * 50)) * K.w;
      if (!stopped) hit.addScaledVector(_a.copy(hit).sub(from).normalize(), bw * 4);
      // it runs on a little under the ground, so the ground itself cuts it off
      if (NEW && kind === 'arc') {
        // no beam at all: lightning, two or three strokes at a time, that forks and gropes about over the ground
        B.visible = false;
        if ((this.arcT = (this.arcT || 0) - dt) < 0) {
          this.arcT = 0.075;
          bolt(from, hit, 15, [1.8, 3, 6], 0.17, { forks: 5, deep: 6, jag: 0.06 });
          if (!stopped) Energy.crawl(dir, floor.length() + 12, 0.16, 11, [0.45, 0.62, 1], 0.24);
        }
      } else layRay(setRay(B, kind), from, hit, NEW ? bw * WIDE[kind] : bw, 1, eye, state.t);
      if (state.phase === 'gone') return;
      if (!stopped) bite2(floor, dir, kind, dt);
      if (stopped) {
        if (Math.random() < dt * 8) shieldHit(dir);
        return;
      }
      {
        const s = 420 * HOMEW.s * K.w,
          c = K.col,
          m = Math.max(...c);
        Lamp.sky(
          HOMEW.toWorld(_a.copy(dir).multiplyScalar(floor.length() + 260 * K.w), new V3()),
          1.5 * s * s * (0.85 + 0.15 * Math.sin(state.t * 47)),
          s * 0.55,
          [c[0] / m, c[1] / m, c[2] / m],
        );
      } // it lights the land in its own colour
      hub.hitDir.copy(dir);
      if (Math.random() < dt * 5)
        shock(
          dir,
          K.r * 3.3,
          K.col.map(v => v / 7),
          0.35,
        );
      if (K.dig) {
        const c = Deform.bore(dir, K.r, K.dig * dt, state.t);
        if (c.through && !c.tube) {
          c.tube = true;
          Earth.addTunnel(c);
        }
      }
      if (!K.cold && (this.meltT = (this.meltT || 0) - dt) < 0) {
        this.meltT = 0.4;
        Lava.hit(dir, K.r * 1.6, 0.8);
        Fire.bleed(dir, K.fire, K.fire * 2.4, state.t, { fuel: 1.6, tau: 6 });
      }
      Deform.mold(dir, K.r * 2.6, K.mold * dt, K.cold && NEW ? state.t - 900 : state.t);
      if (K.cold && NEW) Earth.iceAt(dir, (K.r * 5.5) / R);
      Earth.invalidate(dir, (K.r * 4.4) / R); // dragged, it cuts a trench
      if (K.cold) Fire.quench(dir, 0.12, Math.min(1, dt * 0.4));
      else {
        Fire.ignite(dir, K.fire, 3 * dt, state.t);
        Earth.scarAt(dir, K.r * 1.1, 0.5, 0.25);
      }
      Weather.hit(dir, K.r * 1.3, 1, true);
      hurt(K.hurt * dt);
      state.shake = Math.max(state.shake, 0.08);
    },
    /* ----- the rest of Worldshatter's arsenal, on the one Earth ----- */
    missile(dir, o = {}) {
      const m = new THREE.Mesh(hub.ball, glow(...(o.col || [5, 2.2, 0.6])));
      m.frustumCulled = false;
      group.add(m);
      m.material.uniforms.uK.value = 1;
      const top = Math.max(...(o.col || [5, 2.2, 0.6])),
        hue = (o.col || [5, 2.2, 0.6]).map(v => v / top),
        trail = Energy.trail((o.size || 40) * 1.4, hue, 18),
        seed = Math.random();
      const fire = makeEntry('ball');
      group.add(fire.mesh);
      const side = new V3().randomDirection().cross(dir).normalize(),
        from = eye
          .clone()
          .multiplyScalar(0.92)
          .addScaledVector(side, R * 0.5),
        to = dir.clone().multiplyScalar(R + Earth.groundAt(dir));
      let t = -(o.delay || 0);
      items.push({
        update(dt) {
          t += dt / 1.3;
          m.visible = t > 0;
          if (t <= 0) return;
          const p = _a.copy(from).lerp(to, t * t),
            sz = o.size || 40;
          rel(m, p);
          m.scale.setScalar(Math.max(o.size || 40, p.distanceTo(eye) * 0.006));
          if (NEW) {
            m.visible = false;
            trail(p, 0.9);
            if (o.orb) {
              // a ball of plasma: threads wind over it, and it throws small lightning as it comes
              Energy.flare(1, p, m.scale.x * 3.4, hue, 1, 0, seed);
              if (Math.random() < dt * 22)
                Energy.bolt(
                  p,
                  _b
                    .randomDirection()
                    .multiplyScalar(m.scale.x * 3.6)
                    .add(p),
                  7,
                  hue,
                  0.16,
                  { forks: 1, deep: 3, jag: 0.16 },
                );
            } else Energy.flare(3, p, m.scale.x * 5, hue, 1, 0, seed);
          }
          ablaze(
            fire,
            p,
            _b.copy(to).sub(from).normalize(),
            m.scale.x * 0.85,
            clamp((1.75 - p.length() / R) * 2.1, 0, 1) * (B.air ? 1 : 0),
          );
          const H = struck(p, sz, _b.copy(to).sub(from).normalize(), (o.r || 260) * 0.5) || (state.phase !== 'gone' && touch(p, sz * 0.5));
          if (H || t > 1.7) {
            group.remove(m);
            fire.free();
            if (H !== true) (o.hit || (d => impactAt(d, o.r || 260, o.dmg || 0.04, o.depth || 90)))(H || dir);
            return false;
          }
        },
      });
    },
    warhead(dir) {
      this.missile(dir, {
        r: 330,
        dmg: 0.06,
        depth: 130,
        hit: dir => {
          impactAt(dir, 330, 0.06, 130);
          Fire.ignite(dir, 0.16, 1, state.t);
        },
      });
    },
    cluster(dir) {
      for (let i = 0; i < 8; i++) this.missile(jitter(dir, 0.085), { r: 110, dmg: 0.012, depth: 45, delay: i * 0.07, size: 24 });
    },
    barrage(dir) {
      for (let i = 0; i < 12; i++) this.missile(jitter(dir, 0.2), { r: 150, dmg: 0.015, depth: 60, delay: i * 0.16, size: 28 });
    },
    storm(dir) {
      for (let i = 0; i < 14; i++) later(i * 0.22, () => this.asteroid(jitter(dir, 0.3), null, rand(35, 80), 0.012));
    },
    /** another world, thrown at this one (collide.js). Thrown at itself, it would be its own twin */
    throwmoon(dir) {
      if (state.phase === 'alive') hub.smash(dir, { map: 'assets/moon_color.webp', r: 1737.4 });
    },
    throwmars(dir) {
      if (state.phase === 'alive') hub.smash(dir, { map: 'assets/mars_color.webp', r: 3389.5 });
    },
    throwvenus(dir) {
      if (state.phase === 'alive') hub.smash(dir, { map: 'assets/venus_color.webp', r: 6051.8 });
    },
    comet(dir) {
      this.asteroid(dir, null, 330, 0.12);
    },
    moon(dir) {
      this.asteroid(dir, null, 900, 0.5);
    },
    /** cold enough to stop everything: frost runs round the world and down to its core (freeze.js). What hits it next
        breaks it */
    deepfreeze(dir) {
      if (hub.Freeze.on || state.phase !== 'alive') return;
      this.missile(dir, {
        col: [1.2, 3.4, 6],
        size: 90,
        hit: d => {
          if (shielded(d)) return shieldHit(d);
          shock(d, 3200, [0.4, 0.8, 1.2], 0.7);
          B.Waves.pulse(gnd(d), 0.7);
          hub.Freeze.start(d.clone());
        },
      });
    },
    /** one layer of a giant at a time (peel.js); with none left, the core itself */
    peel(dir) {
      if (!hub.Peel || hub.Peel.busy || state.phase !== 'alive') return;
      this.missile(dir, {
        col: [3.4, 2.6, 5],
        size: 150,
        hit: d => {
          if (shielded(d)) return shieldHit(d);
          if (hub.Freeze.brittle) {
            hub.Freeze.hit(d, 1);
            return;
          }
          if (!hub.Peel.hit(d)) {
            hub.hitDir.copy(d);
            fireball(d, 1500);
            state.integ = 1e-6;
            hurt(1);
          }
        },
      });
    },
    burnsky(dir) {
      if (!hub.Ruin.can) {
        impactAt(dir, 330, 0.06, 130);
        return;
      }
      this.missile(dir, {
        col: [5, 2.4, 1.2],
        size: 80,
        hit: d => {
          impactAt(d, 420, 0.05, 220);
          hub.Ruin.ignite(d.clone());
        },
      });
    },
    spinapart(dir) {
      hub.Ruin.spin(dir.clone());
    },
    /** for a moment nothing: the light and the air are drawn in. Then all of it at once */
    antimatter(dir) {
      this.missile(dir, {
        col: [3.4, 1.7, 5],
        size: 70,
        hit: dir => {
          if (!NEW || shielded(dir)) return impactAt(dir, 750, 0.3, 650);
          const at = gnd(dir).addScaledVector(dir, 260),
            col = [0.72, 0.4, 1],
            seed = Math.random();
          let t = 0;
          items.push({
            update(dt) {
              t += dt;
              const h = Math.min(1, t / 0.62);
              Energy.flare(2, at, 1500, col, 1, h, seed);
              if (Math.random() < dt * 40)
                Energy.bolt(_a.copy(at).addScaledVector(_b.randomDirection(), 1300), at, 9, col, 0.13, { forks: 1, deep: 4, jag: 0.12 });
              state.shake = Math.max(state.shake, 0.25 * h);
              if (h < 1) return;
              impactAt(dir, 750, 0.3, 650);
              Energy.spark(at, dir, 130, 2300, { col: [0.75, 0.5, 1], cold: true, size: 26, life: 1.5, wide: 2, drag: 1.1 });
              for (let i = 0; i < 7; i++) Energy.crawl(dir, R * 1.01, 0.5, 20, col, rand(0.5, 1.1));
              return false;
            },
          });
        },
      });
    },
    /** it sits on the surface and swallows the ground round it for seven seconds */
    blackhole(dir) {
      const hole = new THREE.Mesh(hub.ball, new THREE.MeshBasicMaterial({ color: 0, transparent: true })),
        ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 1, 72, 1), diskMat);
      ring.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3().randomDirection().multiplyScalar(0.7).add(dir).normalize());
      hole.frustumCulled = ring.frustumCulled = false;
      hole.renderOrder = 6;
      group.add(ring, hole);
      let t = 0,
        acc = 0;
      const at = new V3();
      items.push({
        update(dt) {
          t += dt;
          const k = Math.min(1, t / 1.2) * Math.min(1, (7.6 - t) / 0.6),
            g = Deform.sample(dir.x, dir.y, dir.z, _hs).cut;
          at.copy(dir).multiplyScalar(R - g * 0.85 + 80);
          rel(hole, at);
          hole.scale.setScalar(Math.max(1, 300 * k));
          rel(ring, at);
          ring.scale.setScalar(Math.max(1, 900 * k));
          diskMat.uniforms.uT.value = t;
          if (!shielded(dir)) {
            Deform.mold(dir, 900, 340 * dt, state.t);
            hurt(0.05 * dt);
            Weather.hit(dir, 1100, -1, true);
          }
          if (NEW) {
            // what it tears off the ground winds in: bright threads, round and down
            const up = new V3().copy(dir).multiplyScalar(R + 700); // over the ground, however deep the hole has eaten
            Energy.flare(0, up, 2300 * k, [1, 0.4, 0.08], 0.75 * k, 0, 0.4);
            Energy.flare(2, up, 1500 * k, [1, 0.52, 0.16], k, 0.55 + 0.05 * Math.sin(t * 5), 0.4);
            for (let i = 0; i < 5; i++) {
              _b.randomDirection().cross(dir).normalize();
              const v = hub._e.copy(_b).cross(dir).multiplyScalar(0.55).sub(_b).normalize();
              Energy.spark(_a.copy(up).addScaledVector(_b, rand(900, 2100)).addScaledVector(dir, rand(0, 260)), v, 1, 2300, {
                col: [1, 0.6, 0.22],
                size: 15,
                life: 0.75,
                wide: 0.05,
                g: 0,
                drag: 0.2,
              });
            }
          }
          state.shake = Math.max(state.shake, 0.06);
          acc += dt;
          if (acc > 0.2) {
            acc = 0;
            Earth.invalidate(dir, (900 * 1.7) / R);
            Earth.scarAt(dir, 700, 0.3, 0.6);
            if (Math.random() < 0.6)
              rubble().spawn(
                _a
                  .copy(dir)
                  .multiplyScalar(R + 500)
                  .addScaledVector(_b.randomDirection(), 900),
                hub._e.copy(dir).multiplyScalar(-260),
                rand(40, 110),
                0.6,
              );
          }
          if (t > 7.6) {
            group.remove(hole, ring);
            shock(dir, 2600, [1, 0.6, 0.3]);
            boom(dir, 1000);
            return false;
          }
        },
      });
    },
    /** a healing missile: for eight seconds the ground round it closes up, fires go out and the planet gets a little
        strength back */
    heal(dir) {
      this.missile(dir, {
        col: [0.5, 4, 1.6],
        hit: dir => {
          let t = 0,
            acc = 0,
            mt = 0;
          const mv = new V3();
          items.push({
            update(dt) {
              t += dt;
              mt -= dt;
              if (mt < 0 && t < 7) {
                mt = 0.11;
                const n = side(dir, rand(0, 0.26));
                Billow.add(
                  gnd(n).addScaledVector(n, rand(220, 480)),
                  mv.copy(n).multiplyScalar(rand(10, 50)).addScaledVector(_b.randomDirection(), 50),
                  260,
                  rand(560, 900),
                  rand(2.2, 3.6),
                  -1,
                  0,
                  0.6,
                );
              }
              acc += dt;
              if (acc > 0.4 && state.phase === 'alive') {
                acc = 0;
                Deform.heal(dir, 0.3, 0.2);
                Fire.quench(dir, 0.3, 0.2);
                Earth.invalidate(dir, 0.42);
                state.integ = Math.min(1, state.integ + 0.004);
              }
              if (t > 8) return false;
            },
          });
        },
      });
    },
    /** a small sun: it melts its way in, so it leaves a wide smooth basin and a continent on fire */
    star(dir) {
      const m = new THREE.Mesh(hub.ball, glow(5, 3.4, 1.4)),
        fv = new V3();
      let ft = 0;
      m.frustumCulled = false;
      group.add(m);
      const side = new V3().randomDirection().cross(dir).normalize(),
        from = dir
          .clone()
          .multiplyScalar(R * 3)
          .addScaledVector(side, R * 1.2),
        to = gnd(dir).addScaledVector(dir, -R * 0.06);
      let t = 0,
        acc = 0,
        lit = false;
      items.push({
        update(dt) {
          t += dt;
          const k = Math.min(1, t / 3.2);
          to.copy(dir).multiplyScalar(R * 0.94 + Earth.groundAt(dir));
          const p = _a.copy(from).lerp(to, k * k),
            sink = Math.max(0, 1 - Math.max(0, t - 3.2) / 4);
          rel(m, p);
          m.scale.setScalar(Math.max(1, 520 * sink));
          if (NEW) {
            m.visible = false;
            Energy.flare(1, p, 900 * sink, [1, 0.42, 0.06], 1, 0, 0.6);
            Energy.flare(0, p, 1900 * sink, [1, 0.36, 0.05], 0.85, 0, 0.2);
          }
          ft -= dt;
          if (ft < 0 && sink > 0.1) {
            ft = 0.05;
            Billow.add(
              _b
                .randomDirection()
                .multiplyScalar(380 * sink)
                .add(p),
              fv.randomDirection().multiplyScalar(520 * sink),
              160 * sink,
              480 * sink,
              rand(0.7, 1.4),
              1,
              1.0,
            );
          } // flames torn off it
          if (t > 2.6) {
            acc += dt;
            const ok = !shielded(dir);
            if (ok) {
              Deform.mold(dir, 1000, 330 * dt, state.t);
              hurt(0.09 * dt);
              if (!lit) {
                lit = true;
                Weather.hit(dir, 1000);
              }
            }
            state.shake = Math.max(state.shake, 0.08);
            if (acc > 0.2) {
              acc = 0;
              if (ok) {
                Earth.invalidate(dir, (1000 * 1.7) / R);
                Fire.ignite(dir, 0.3, 0.5, state.t);
                Earth.scarAt(dir, 900, 0.5, 0.4);
              } else shieldHit(dir);
            }
          }
          if (t > 7.2) {
            group.remove(m);
            shock(dir, 3000);
            boom(dir, 1000);
            return false;
          }
        },
      });
    },
    /** plasma: no crater, a smooth round scoop */
    plasma(dir) {
      this.missile(dir, {
        col: [0.5, 1.9, 6],
        size: 170,
        orb: true,
        hit: dir => {
          if (state.phase === 'gone') return;
          if (shielded(dir)) return shieldHit(dir);
          Deform.mold(dir, 620, 420, state.t);
          Weather.hit(dir, 620);
          boom(dir, 500);
          Earth.invalidate(dir, (620 * 1.8) / R);
          Fire.ignite(dir, 0.1, 1, state.t);
          hurt(0.09);
          shock(dir, 2200, [0.3, 0.7, 1]);
          if (NEW) {
            // the ball bursts and spreads over the ground, tearing as it goes
            const at = gnd(dir).addScaledVector(dir, 200),
              col = [0.06, 0.3, 1],
              seed = Math.random();
            let t = 0;
            Energy.spark(at, dir, 90, 1500, { col: [0.4, 0.75, 1], cold: true, size: 17, life: 1.3, wide: 1.3 });
            items.push({
              update(dt) {
                t += dt;
                const h = t / 1.25;
                if (h >= 1) return false;
                Energy.flare(1, at, 700 + 1500 * Math.pow(h, 0.55), col, 1, Math.pow(h, 0.8), seed);
                if (Math.random() < dt * 18) Energy.crawl(dir, R * 1.01, 0.3, 13, [0.4, 0.7, 1], 0.35);
              },
            });
          } else for (let i = 0; i < 6; i++) bolt(gnd(dir), gnd(jitter(dir, 0.25)), 14, [1, 2.4, 6], 0.7);
        },
      });
    },
    /** ten seconds of lightning over a region; each strike bites out a small hollow */
    ion(dir) {
      for (let i = 0; i < 34; i++)
        later(i * 0.3 * rand(0.8, 1.1), () => {
          const d = jitter(dir, 0.24),
            stop = shielded(d);
          bolt(
            NEW ? jitter(d, 0.5).multiplyScalar(R * 1.13) : jitter(d, 0.05).multiplyScalar(R * 1.17),
            stop ? d.clone().multiplyScalar(SHIELD_R) : gnd(d),
            11,
            [2.6, 1.6, 6],
            0.45,
            {
              forks: 5,
              deep: 5,
              jag: 0.08,
            },
          );
          if (stop) return shieldHit(d);
          if (NEW) {
            const p = gnd(d),
              seed = Math.random();
            let t = 0;
            items.push({
              update(dt) {
                t += dt / 0.4;
                if (t >= 1) return false;
                const k = (1 - t) * (0.55 + 0.45 * Math.random());
                Energy.flare(0, p, 820, [0.55, 0.32, 1], k, 0, seed);
                Energy.flare(3, p, 560, [0.8, 0.7, 1], k, 0, seed);
              },
            });
            Energy.spark(p, d, 14, 760, { col: [0.72, 0.6, 1], cold: true, size: 11, life: 0.8, wide: 1.2 });
            for (let i = 0; i < 2; i++) Energy.crawl(d, p.length() + 10, 0.13, 8, [0.6, 0.45, 1], 0.35);
          }
          Deform.mold(d, 190, 75, state.t);
          if (!NEW || i % 4 === 0) Weather.hit(d, 190); // a ring of cloud for every stroke would hide the lightning
          Earth.invalidate(d, 340 / R);
          Fire.ignite(d, 0.04, 0.8, state.t);
          hurt(0.004);
        });
    },
    /** five Daggers in a V run across the target, bombing as they go */
    wing(dir) {
      const ax = new V3().randomDirection().cross(dir).normalize();
      for (let i = 0; i < 5; i++) {
        const n = craft(260);
        if (!n) return;
        const off = (i - 2) * 0.055,
          lag = Math.abs(i - 2) * 0.05,
          base = dir.clone().addScaledVector(ax, off).normalize();
        let t = 0,
          next = -0.32;
        items.push({
          update(dt) {
            t += dt;
            const a = -0.95 + t * 0.27 - lag,
              d = _a.copy(base).applyAxisAngle(ax, a),
              p = _b.copy(d).multiplyScalar(R * 1.09),
              v = hub._c.copy(ax).cross(d).normalize();
            rel(n, p);
            n.quaternion.setFromRotationMatrix(_m4.lookAt(hub._d.set(0, 0, 0), v, d));
            if (a > next && a < 0.32) {
              next = a + 0.105;
              const g = d.clone(),
                up = p.clone();
              if (NEW) {
                const to = gnd(g);
                let s = 0;
                items.push({
                  update(dt) {
                    s += dt / 0.25;
                    if (s >= 1) return false;
                    Energy.line(_a.copy(up).lerp(to, Math.max(0, s - 0.4)), _b.copy(up).lerp(to, s), 10, 38, [1, 0.32, 0.06], 1);
                  },
                });
              } else bolt(up, gnd(g), 9, [6, 2, 0.6], 0.35);
              later(0.25, () => impactAt(g, 95, 0.006, 42));
            }
            if (a > 0.95) {
              group.remove(n);
              return false;
            }
          },
        });
      }
    },
    /** a warship comes in over the target, charges, and burns a hole for six seconds */
    dread(dir) {
      const n = craft(1500);
      if (!n) return;
      const ax = new V3().randomDirection().cross(dir).normalize(),
        // it stands off to the upper side of the picture, so that you see the beam and not only its back
        aside = new V3(0.5, 0.85, 0).applyQuaternion(camQ).addScaledVector(dir, 0),
        nose = new V3(),
        foot = new V3(),
        beam = makeRay('dread');
      beam.visible = false;
      group.add(beam);
      let t = 0;
      items.push({
        update(dt) {
          t += dt;
          const a = t < 3 ? -1.1 * (1 - sst(t / 3)) : t > 10 ? 1.1 * Math.pow((t - 10) / 3, 2) : 0,
            d = _a.copy(dir).applyAxisAngle(ax, a),
            p = _b
              .copy(d)
              .multiplyScalar(R * 1.42)
              .addScaledVector(aside, NEW ? R * 0.42 : 0),
            v = hub._c.copy(ax).cross(d).normalize();
          rel(n, p);
          n.quaternion.setFromRotationMatrix(_m4.lookAt(hub._d.set(0, 0, 0), v, d));
          nose.copy(p).addScaledVector(dir, -260);
          if (NEW && t > 1.9 && t < 9.8) {
            // it gathers its charge under the bow
            const c = clamp((t - 1.9) / 1.7, 0, 1);
            Energy.flare(1, nose, 520 * c, RAYS.dread.col, c, 0, 0.3);
            if (t < 3.6 && Math.random() < dt * 26)
              Energy.bolt(_a.copy(nose).addScaledVector(new V3().randomDirection(), 620), nose, 7, [0.4, 0.9, 1], 0.14, {
                forks: 0,
                deep: 3,
                jag: 0.14,
              });
          }
          beam.visible = t > 3.6 && t < 9.8;
          if (beam.visible) {
            const stop = shielded(dir),
              lo = stop ? SHIELD_R : _be.copy(beamEnd(hub._e.copy(dir).multiplyScalar(R * 1.4), dir)).dot(dir) - 200,
              w = 60 + 10 * Math.sin(t * 40);
            foot.copy(dir).multiplyScalar(lo);
            layRay(beam, nose, foot, w * Math.min(1, (t - 3.6) * 5) * Math.min(1, (9.8 - t) * 5), 1, eye, t, 0.55);
            if (!stop && NEW) {
              foot.addScaledVector(dir, 260);
              Energy.flare(0, foot, 950, RAYS.dread.col, 1, 0, 0.2);
              Energy.flare(0, foot, 520, RAYS.dread.col2, 1, 0, 0.7);
              Energy.spark(foot, dir, 5, 1500, { col: [0.6, 0.95, 1], size: 20, life: 1.6, wide: 0.8 });
              if (Math.random() < dt * 7) Energy.crawl(dir, lo + 200, 0.26, 13, [0.3, 0.8, 1], 0.4);
            }
            if (stop) {
              if (Math.random() < dt * 6) shieldHit(dir);
            } else {
              const c = Deform.bore(dir, 260, 900 * dt, state.t);
              if (c.through && !c.tube) {
                c.tube = true;
                Earth.addTunnel(c);
              }
              Deform.mold(dir, 650, 170 * dt, state.t);
              Weather.hit(dir, 480, 1, true);
              Earth.invalidate(dir, 1150 / R);
              Fire.ignite(dir, 0.11, 3 * dt, state.t);
              hurt(0.05 * dt);
              state.shake = Math.max(state.shake, 0.06);
            }
          }
          if (t > 13) {
            group.remove(n, beam);
            return false;
          }
        },
      });
    },
    shield() {
      if (!shields.some(s => !s.dir)) raiseShield(null, Math.PI, 25, [0.5, 1.5, 2.4]);
    },
    dome(dir) {
      raiseShield(dir, 0.42, 30, [2.4, 0.8, 1.9]);
    },
    /* Drill beam: the cracker's beam in purple. It digs along your line of sight, into the ground itself (drill.js):
       down to the core if it meets it, otherwise out of the far side. */
    drill(dir) {
      if (DRILL_TUBE) return this.drillTube(dir);
      const RHO = 300,
        hit = gnd(dir),
        d = hit.clone().sub(eye).normalize(),
        o = hit.clone().addScaledVector(d, -hit.dot(d)),
        lim = R - RHO * 1.5;
      if (o.length() > lim) o.setLength(lim); // never just a scrape along the edge
      const b2 = o.lengthSq(),
        core = !B.solid && b2 < (Core.CORE_R * 0.96) ** 2,
        s0 = -Math.sqrt(R * R - b2),
        s1 = core ? -Math.sqrt(Core.CORE_R ** 2 - b2) : -s0,
        at = s => o.clone().addScaledVector(d, s),
        way = at(s0).normalize(), // where it goes in
        out = at(-s0).normalize();
      const from = eye
        .clone()
        .addScaledVector(_a.set(0, -1, 0).applyQuaternion(camQ), orbit.dist * 0.16)
        // where the beam comes from: just out of view, so it does not cover the picture
        .addScaledVector(_b.set(1, 0, 0).applyQuaternion(camQ), orbit.dist * 0.08);
      const beams = [0, 1].map(() => {
        const m = makeRay('drill');
        m.visible = false;
        group.add(m);
        return m;
      });
      const CHARGE = 0.9,
        CUT = 1.7,
        END = CHARGE + CUT + 0.35;
      let t = 0,
        dig = null,
        k0 = -1,
        fed = 0,
        done = false,
        came = false;
      const burst = (n, r, far) => {
        // the ground gives way: fire, dust and blocks, as with any other big hit
        const sea = Earth.isSea(n);
        if (sea) B.Sea.hit(n, r);
        Earth.scarAt(n, r * 1.3, 0.8, 0.8);
        Fire.ignite(n, (r * 0.9) / R, 1, state.t); // a drill, not a bomb: it burns round the rim only
        Fire.bleed(n, (r * 0.9) / R, (r * 1.45) / R, state.t, { fuel: 1.1, tau: 4 });
        shock(n, r * 6, [0.6, 0.12, 1.1]);
        Weather.hit(n, r);
        boom(n, r);
        if (far) fireball(n, r * 0.9);
        const D = state.phase === 'alive' && !B.gas ? rubble() : null;
        if (D)
          for (let k = 0; k < (MOBILE ? 9 : 16); k++) {
            const q = new V3().randomDirection().addScaledVector(n, 1.2).normalize();
            D.spawn(
              _a
                .copy(gnd(n))
                .addScaledVector(n, 30)
                .addScaledVector(q, r * 0.5),
              hub._e.copy(q).multiplyScalar(rand(far ? 160 : 90, far ? 460 : 300)),
              rand(25, 95),
              1,
            );
          }
      };
      items.push({
        update: dt => {
          t += dt;
          const cut = clamp((t - CHARGE) / CUT, 0, 1),
            fade = 1 - clamp((t - END) / 0.6, 0, 1);
          if (fade <= 0 || (state.phase === 'gone' && !dig)) {
            beams.forEach(m => {
              group.remove(m);
              m.material.dispose();
            });
            return false;
          }
          if (t < CHARGE) {
            layRay(beams[0], from, hit, 10 + 22 * t, 0.5 + 0.35 * Math.sin(t * 45), eye, t, 0.3);
            beams[0].visible = true;
            Energy.flare(0, hit, 260 + 420 * t, RAYS.drill.col, 0.5 + 0.5 * (t / CHARGE), 0, 0.5);
            if (Math.random() < dt * 24) Energy.crawl(dir, hit.length() + 10, 0.12 + 0.14 * t, 9, [0.7, 0.3, 1], 0.25);
            return;
          }
          if (!dig && !done) {
            if (shielded(dir)) {
              shieldHit(dir);
              done = true;
              t = END;
            } // a shield stops it at the ground
            else {
              hub.hitDir.copy(way);
              dig = B.gas ? { step() {} } : makeDig({ Deform, Earth }, o, d, s0, s1, RHO, core);
              if (B.gas) B.Gas.hit(way, RHO * 1.8, 900);
              burst(way, RHO * 1.7, false);
              state.shake = Math.max(state.shake, 0.6);
              hurt(0.5);
            }
          }
          const w = RHO * 0.5 * fade * (1 + 0.1 * Math.sin(t * 60)),
            foot = dig ? beamFoot(from, d, way) : hit;
          layRay(beams[0], from, foot, w, 1.6 * fade, eye, t, 0.3);
          if (!dig) return;
          // about fifteen steps, not one a frame
          if (state.phase === 'alive' && (cut - k0 > 0.07 || (cut === 1 && k0 < 1))) dig.step((k0 = cut), state.t);
          if ((fed -= dt) < 0 && !done) {
            fed = 0.4;
            Lava.hit(way, RHO * 1.7, 0.6);
          }
          if (!done) state.shake = Math.max(state.shake, 0.3);
          if (fade > 0.02 && NEW) {
            // it screws itself in: rock comes up out of the hole in a wide fountain
            Energy.flare(0, foot, 1300 * fade, RAYS.drill.col, fade, 0, 0.5);
            Energy.flare(0, foot, 700 * fade, RAYS.drill.col2, fade, 0, 0.9);
            Energy.spark(gnd(way), way, 6, 2100, { col: [1, 0.55, 0.9], size: 22, life: 1.8, wide: 0.55 });
          }
          if (!core && cut > 0.85) {
            const q = gnd(out);
            if (!came) {
              came = true;
              if (B.gas) B.Gas.hit(out, RHO * 1.8, 900);
              burst(out, RHO * 2, true);
              Lava.hit(out, RHO * 1.8, 0.6);
            }
            beams[1].visible = true;
            layRay(
              beams[1],
              q,
              _bf.copy(q).addScaledVector(d, R * 5 * clamp((t - CHARGE - CUT * 0.85) * 4, 0, 1)),
              w * 0.8,
              1.6 * fade,
              eye,
              t,
              1,
            );
          }
          if (cut >= 1) done = true;
        },
      });
    },
    /* The drill beam up to v103. It cuts a straight shaft along your line of sight, through every
       layer. A line that meets the core stops there, and nothing behind the core is touched; any other line comes out
       the far side. */
    drillTube(dir) {
      const RHO = 300,
        hit = gnd(dir),
        d = hit.clone().sub(eye).normalize(),
        o = hit.clone().addScaledVector(d, -hit.dot(d)),
        lim = R - RHO * 1.5;
      if (o.length() > lim) o.setLength(lim); // never just a scrape along the edge
      const b2 = o.lengthSq(),
        core = !B.solid && b2 < Core.CORE_R ** 2,
        s0 = -Math.sqrt(R * R - b2),
        s1 = core ? -Math.sqrt(Core.CORE_R ** 2 - b2) : -s0,
        at = s => o.clone().addScaledVector(d, s);
      const from = eye
        .clone()
        .addScaledVector(_a.set(0, -1, 0).applyQuaternion(camQ), orbit.dist * 0.16)
        // where the beam comes from: just out of view, so it does not cover the picture
        .addScaledVector(_b.set(1, 0, 0).applyQuaternion(camQ), orbit.dist * 0.08);
      const beams = [0, 1].map(() => {
        const m = makeRay('drill');
        group.add(m);
        return m;
      });
      const lay = (m, p, q, w, k) => layRay(m, p, q, w, k, eye, t, m === beams[1] ? 1 : 0.3);
      const entry = at(s0),
        CHARGE = 0.9,
        CUT = 0.8;
      let t = 0,
        tube = null,
        done = false;
      const mouth = (n, out) => {
        // the ground breaks away round each end
        const sea = Earth.isSea(n);
        tube.userData.c.mouths.push({ x: n.x, y: n.y, z: n.z, a: RHO / R, r: RHO, sea });
        if (sea) B.Sea.hit(n, RHO);
        else {
          Deform.add(n, RHO * 1.7, RHO * 0.4, state.t, false, true).clear = true;
          Lava.hit(n, RHO * 1.7, 0.5);
        }
        Earth.invalidate(n, (RHO * 6) / R);
        Earth.scarAt(n, RHO * 1.7, 0.8, 0.8);
        Fire.ignite(n, 0.075, 1, state.t);
        Fire.bleed(n, 0.07, 0.24, state.t, { fuel: 2 });
        shock(n, RHO * 11, [0.6, 0.12, 1.1]);
        Weather.hit(n, RHO * 1.3);
        boom(n, RHO);
        const D = state.phase === 'alive' ? rubble() : null;
        if (D)
          for (let k = 0; k < (MOBILE ? 9 : 16); k++) {
            const q = new V3().randomDirection().addScaledVector(n, 1.2).normalize();
            D.spawn(
              _a
                .copy(gnd(n))
                .addScaledVector(n, 30)
                .addScaledVector(q, RHO * 0.7),
              hub._e.copy(q).multiplyScalar(rand(out ? 160 : 90, out ? 460 : 300)),
              rand(25, 95),
              1,
            );
          }
      };
      items.push({
        update: dt => {
          t += dt;
          if (state.phase === 'gone' && !tube) {
            beams.forEach(m => group.remove(m));
            return false;
          }
          if (t < CHARGE) {
            lay(beams[0], from, hit, 10 + 22 * t, 0.5 + 0.35 * Math.sin(t * 45));
            Energy.flare(0, hit, 260 + 420 * t, RAYS.drill.col, 0.5 + 0.5 * (t / CHARGE), 0, 0.5);
            if (Math.random() < dt * 24) Energy.crawl(dir, hit.length() + 10, 0.12 + 0.14 * t, 9, [0.7, 0.3, 1], 0.25);
            beams[1].visible = false;
            return;
          }
          const cut = clamp((t - CHARGE) / CUT, 0, 1),
            fade = Math.max(0, 1 - Math.max(0, t - CHARGE - CUT - 0.5) / 0.7),
            w = RHO * 0.5 * fade * (1 + 0.1 * Math.sin(t * 60)),
            front = s0 + (s1 - s0) * cut;
          if (!tube && !done) {
            if (shielded(dir)) {
              shieldHit(dir);
              done = true;
              t = Math.max(t, CHARGE + CUT + 0.5);
            } // a shield stops it at the ground
            else {
              hub.hitDir.copy(dir);
              const c = Deform.drill(o, d, RHO, s1, state.t);
              c.core = core ? Core.CORE_R : 0;
              tube = Earth.addTunnel(c);
              if (core) Earth.capTunnel(tube, Core.view());
              Earth.reachTunnel(tube, s0);
              mouth(entry.clone().normalize(), false);
              state.shake = Math.max(state.shake, 0.6);
              hurt(0.5);
            }
          }
          lay(beams[0], from, tube ? entry : hit, w, 1.6 * fade);
          if (tube && fade > 0.02 && NEW) {
            // it screws itself in: rock comes up out of the hole in a wide fountain
            Energy.flare(0, entry, 1500 * fade, RAYS.drill.col, fade, 0, 0.5);
            Energy.flare(0, entry, 800 * fade, RAYS.drill.col2, fade, 0, 0.9);
            Energy.spark(entry, _a.copy(entry).normalize(), 6, 2100, { col: [1, 0.55, 0.9], size: 22, life: 1.8, wide: 0.55 });
            if (cut >= 1 && !core && Math.random() < 0.7)
              Energy.spark(_b.copy(at(-s0)), _a.copy(_b).normalize(), 6, 2400, { col: [1, 0.6, 0.9], size: 24, life: 1.8, wide: 0.4 });
          }
          if (tube) {
            if (!done) {
              Earth.reachTunnel(tube, front);
              state.shake = Math.max(state.shake, 0.3);
            }
            lay(beams[1], entry, at(cut < 1 ? front : core ? s1 : -s0 + R * 5 * Math.min(1, (t - CHARGE - CUT) * 4)), w * 0.8, 1.6 * fade);
            if (cut >= 1 && !done) {
              done = true;
              if (B.gas) {
                const T = tube,
                  m0 = entry.clone().normalize(),
                  m1 = at(-s0).clone().normalize();
                later(6, () => {
                  Earth.closeTunnel(T);
                  B.Gas.hit(m0, RHO * 1.6, 700);
                  if (!core) B.Gas.hit(m1, RHO * 1.6, 700);
                });
              }
              Earth.reachTunnel(tube, core ? s1 : 1e8);
              if (!core) mouth(at(-s0).normalize(), true);
            }
          }
          if (fade <= 0) {
            beams.forEach(m => {
              group.remove(m);
              m.material.dispose();
            });
            return false;
          }
        },
      });
    },
    /** the planet cracker: a two-second charge, then everything goes */
    cracker(dir) {
      if (state.phase === 'alive' && !hub.plan && !shielded(dir)) {
        hub.hitDir.copy(dir);
        planFracture();
      } // the lines it will split along are worked out while it charges
      const m = makeRay('cracker');
      group.add(m);
      const hit = shielded(dir) ? dir.clone().multiplyScalar(SHIELD_R) : gnd(dir),
        way = dir.clone(),
        cam = eye.clone().sub(hit).normalize(),
        gap = way.angleTo(cam);
      if (gap < 0.6) {
        const ax = _a.set(0, 1, 0).applyQuaternion(camQ).clone();
        way.copy(cam).applyAxisAngle(ax, -0.6);
        if (way.dot(dir) < 0.3) way.copy(cam).applyAxisAngle(ax, 0.6);
      }
      if (hit.length() < R - 40 && !clearWay(hub._e.copy(hit).addScaledVector(way, R * 8), hit)) {
        const best = way.clone();
        search: for (const off of [0.42, 0.3])
          for (let k = 0; k < 8; k++) {
            best.copy(cam).applyAxisAngle(
              _a
                .set(0, 1, 0)
                .applyQuaternion(camQ)
                .applyAxisAngle(cam, (k * Math.PI) / 4),
              off,
            );
            if (clearWay(hub._e.copy(hit).addScaledVector(best, R * 8), hit)) {
              way.copy(best);
              break search;
            }
          }
      } // into a deep hole: come in on a line that clears the rim
      // never down the camera's own line: that would fill the screen with light
      const from = hit.clone().addScaledVector(way, R * 8),
        bv = new V3(),
        blocked = shielded(dir);
      let t = 0,
        fired = false;
      items.push({
        update(dt) {
          t += dt;
          const w = t < 2 ? 12 + t * 20 : 420 * Math.max(0, 1 - (t - 2) / 1.6);
          if (fired && !blocked) hit.lerp(beamEnd(from, dir), Math.min(1, dt * 9)); // it follows the ground down as the crater opens
          const tip = hub._e.copy(hit);
          if (!blocked) tip.addScaledVector(bv.copy(hit).sub(from).normalize(), w * 2.5);
          layRay(m, from, tip, w, t < 2 ? 0.55 + 0.35 * Math.sin(t * 30) : 2, eye, t, 1);
          if (NEW && !blocked) {
            const c = RAYS.cracker;
            if (t < 2) {
              // it charges: a star grows on the ground, lightning creeps out from it further and further, light is drawn in
              const f = t / 2;
              Energy.flare(0, hit, 300 + 900 * f * f, c.col, 0.4 + 0.6 * f, 0, 0.3);
              Energy.flare(1, hit, 90 + 420 * f * f, c.col, f, 0, 0.8);
              if (Math.random() < dt * (8 + 34 * f)) Energy.crawl(dir, hit.length() + 20, 0.1 + 0.42 * f, 9 + 9 * f, [0.35, 1, 0.6], 0.3);
              for (let i = 0; i < 2; i++) {
                bv.randomDirection().cross(dir).normalize();
                Energy.spark(_a.copy(hit).addScaledVector(bv, 1500).addScaledVector(dir, rand(60, 700)), bv.negate(), 1, 2300, {
                  col: c.col2,
                  cold: true,
                  size: 13,
                  life: 0.8,
                  wide: 0.1,
                  g: 0,
                  drag: 0.1,
                });
              }
              state.shake = Math.max(state.shake, 0.12 * f * f);
            } else {
              const f = clamp(1 - (t - 2) / 1.6, 0, 1);
              Energy.flare(0, hit, 2300 * Math.sqrt(f), c.col, f, 0, 0.3);
              if (Math.random() < dt * 22 * f) Energy.crawl(dir, R * 1.01, 0.75, 22, [0.35, 1, 0.6], 0.5);
            }
          }
          if (t >= 2 && !fired) {
            fired = true;
            crackCrust(dir);
            if (!blocked) Energy.spark(hit, dir, 190, 2900, { col: [1, 0.72, 0.3], size: 34, life: 2.4, wide: 0.9 });
          }
          if (t > 3.6) {
            group.remove(m);
            return false;
          }
        },
      });
    },
  };
  return Weapons;
}
