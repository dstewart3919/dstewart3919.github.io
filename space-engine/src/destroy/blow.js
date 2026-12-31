/* One blast by a small craft: a crater in columns of earth, fire, thrown dirt, stones, dust. The recipe is the user's
   Terrain Destruction System's (js/fx.js, explode), with fewer parts, since a held trigger does this six times a
   second.
   Sizes are in units of the square of ground it lands on (ground/fields.js), where the hole is always 4 to 9 across
   its radius, so it looks as good from two kilometres up as from two hundred metres. */
import { MOBILE, V3, rand as rr } from '../engine/world.js';
import { Light, sunShare } from '../engine/light.js';
import { clamp, mix, smooth } from '../ground/cells.js';
import { Dirt } from './dirt.js';

const TAU = 6.28318,
  mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)],
  mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  jets = [],
  _p = new V3();

let glow = 0;

/** B: the world. Earth: its ground. dir, r: where and how big (km of the world's own). first: a new hole */
export function blow(B, Earth, group, dir, r, first) {
  const F = Earth.Fields,
    at = F.square(dir, r),
    { f, x, z } = at,
    C = f.cells,
    soil = f.soil,
    air = soil.air > 0,
    R = r / f.km,
    y = C.height(x, z),
    [top, clay, rubble, rock] = soil.lay,
    g = Dirt.make(Earth.U.tGround, Earth.U.tWn);
  if (g.parent !== group) group.add(g);
  Dirt.move({ f, B, soil });
  jets.length = Math.min(jets.length, MOBILE ? 8 : 16);
  const dep = smooth(f.strata[0], f.strata[2] + 1, Math.max(0, C.depth(x, z)) + R * 0.3), // how much of what flies is rock
    q = (first ? 1 : 0.5) * (MOBILE ? 0.55 : 1),
    n = c => Math.ceil(c * q),
    ts = Math.sqrt(R / 6),
    spd = h => Math.sqrt(2 * 9.81 * R * h), // speeds are picked for the Earth, so on the Moon the same blast flies further
    earth0 = mul(mixc(top, clay, clamp(dep * 0.9 + 0.1, 0, 1)), 1.1),
    land = Earth.landAt && Earth.landAt(dir), // dust takes after the land it comes from
    dust = mixc(land ? mixc(soil.dust, mul(land, 1.25), 0.55) : soil.dust, mul(rock, 1.1), dep * 0.3);
  const earth = land ? mixc(earth0, land, 0.35) : earth0;
  // off the Earth the soil's own colour is what the map's is set against. Over New York the map is a photo of streets:
  // not used
  const city = !land && B.name === 'earth';
  Dirt.U.uLand.value.set(...(land || soil.dust), city ? 0 : Earth.U.uTone.value);
  F.crater(at, r, 0.48, 1.5);
  Dirt.shove(x, y, z, R, spd(1.1));
  Dirt.U.uL.value.set(x, y + R * 0.55, z, 0);
  glow = 1;
  if (air) {
    // the fireball: white hot, then it boils into soot
    for (let i = n(12); i--;) {
      const a = rr(0, TAU),
        e = rr(0.05, 1.45),
        v = spd(0.8) * rr(0.4, 1.25),
        s = R * rr(0.24, 0.42);
      Dirt.puff({
        x: x + Math.cos(a) * R * 0.16,
        y: y + R * rr(0, 0.3),
        z: z + Math.sin(a) * R * 0.16,
        vx: Math.cos(a) * Math.cos(e) * v,
        vy: Math.sin(e) * v * 1.05 + 1,
        vz: Math.sin(a) * Math.cos(e) * v,
        size: s,
        grow: (s * 3.2) / ts,
        life: rr(1.4, 2.8) * ts,
        heat: rr(1.25, 2.1),
        cool: rr(0.2, 0.36) * ts,
        drag: 2.9 / ts,
        lift: 2.4,
        c: mixc([0.05, 0.045, 0.042], dust, rr(0.1, 0.55)),
        alpha: 0.96,
      });
    }
    // sheets of thrown earth, the dark spray right behind the flash
    const N = n(22);
    for (let i = 0; i < N; i++) {
      const thin = i % 5 > 1,
        a = (i / N) * TAU * 3 + rr(-0.3, 0.3),
        t = thin ? rr(0.02, 0.62) : rr(0.05, 0.85),
        v = spd(thin ? rr(1.7, 4.4) : rr(0.8, 1.9)) * (1 - 0.25 * t),
        s = R * (thin ? rr(0.26, 0.5) : rr(0.5, 0.85)),
        vx = Math.cos(a) * v * t * 0.7,
        vz = Math.sin(a) * v * t * 0.7,
        vy = v * (1.05 - 0.4 * t);
      Dirt.puff({
        x: x + Math.cos(a) * R * 0.35 * t,
        y: y + s * 0.55,
        z: z + Math.sin(a) * R * 0.35 * t,
        vx,
        vy: vy * (thin ? 0.72 : 0.55),
        vz,
        size: s,
        grow: (s * (thin ? 3.1 : 2.6)) / ts,
        life: (thin ? rr(1.3, 2.4) : rr(0.9, 1.7)) * ts,
        kind: 2,
        rot: -Math.atan2(vx * right.x + vz * right.z, vy) * 0.8 + rr(-0.12, 0.12),
        spin: rr(-0.15, 0.15),
        drag: 1.5 / ts,
        lift: -9.81 * 0.62,
        c: mul(earth, rr(0.7, 1.25)),
        wait: rr(0, 0.07) * ts,
      });
    }
    // pale dust rolling outward, then hanging in the air
    for (let i = n(15); i--;) {
      const a = rr(0, TAU),
        low = i % 5 < 3,
        v = spd(low ? 0.75 : 1.05) * rr(0.55, 1.2),
        e = low ? rr(0.02, 0.22) : rr(0.6, 1.35),
        s = R * (low ? rr(0.2, 0.36) : rr(0.24, 0.42));
      Dirt.puff({
        x: x + Math.cos(a) * R * 0.65,
        y: y + s * 0.5,
        z: z + Math.sin(a) * R * 0.65,
        vx: Math.cos(a) * Math.cos(e) * v,
        vy: Math.sin(e) * v,
        vz: Math.sin(a) * Math.cos(e) * v,
        size: s,
        grow: (s * 1.9) / ts,
        life: rr(2.4, 5.2) * Math.sqrt(ts),
        kind: Math.random() < 0.3 ? 1 : 0,
        drag: (low ? 1.9 : 2.3) / ts,
        lift: low ? 0 : 0.12,
        c: mul(mixc(dust, earth, rr(0, 0.45)), rr(0.6, 0.95)),
        alpha: low ? 0.46 : 0.6,
        wait: (low ? rr(0.02, 0.16) : rr(0.1, 0.4)) * ts,
      });
    }
  }
  // heavy lumps that drag streamers of dirt up and out
  const nj = n(8);
  for (let i = 0; i < nj; i++) {
    const a = (i / nj) * TAU + rr(-0.35, 0.35),
      e = rr(0.75, 1.42),
      v = spd(rr(1.1, 3));
    jets.push({
      x: x + Math.cos(a) * R * 0.4,
      y: y + 0.2,
      z: z + Math.sin(a) * R * 0.4,
      vx: Math.cos(a) * Math.cos(e) * v,
      vy: Math.sin(e) * v,
      vz: Math.sin(a) * Math.cos(e) * v,
      t: 0,
      acc: 0,
      life: rr(0.55, 1.15) * ts,
      s: R * rr(0.05, 0.11),
      c: mixc(earth, dust, rr(0, 0.4)),
      f,
    });
  }
  // solid pieces. Those from the middle leave fastest and steepest
  const V = (rq, k = 1) => {
    const a = rr(0, TAU),
      v = spd(rr(0.5, 2.4)) * (1.15 - 0.55 * rq) * k,
      e = rr(0.72, 1.4) - 0.22 * rq;
    return [Math.cos(a) * R * rq, Math.sin(a) * R * rq, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v];
  };
  for (let i = n(26 + 24 * dep); i--;) {
    const p = V(rr(0.1, 0.8)),
      t = Math.random(),
      s = (t < 0.05 ? rr(0.075, 0.13) : t < 0.2 ? rr(0.038, 0.072) : rr(0.012, 0.034)) * (3 + R * 0.8) * (0.7 + 0.5 * dep),
      hv = 1 / (1 + Math.max(0, s - 0.35) * 0.45);
    Dirt.body('rock', x + p[0], y + 0.3, z + p[1], p[2] * hv, p[3] * hv, p[4] * hv, clamp(s, 0.06, 1.9), {
      dirt: rr(0, 0.75) * (1.1 - dep * 0.5),
      burn: Math.random() < 0.25 ? 0.5 : 0,
      heat: Math.random() < 0.18 ? rr(0.5, 1.1) : 0,
    });
  }
  for (let i = n(34); i--;) {
    const p = V(rr(0.2, 0.95)),
      s = rr(0.04, 0.11) * (1.2 + Math.sqrt(R) * 0.75) * (Math.random() < 0.12 ? 1.8 : 1);
    Dirt.body('clod', x + p[0], y + 0.3, z + p[1], p[2], p[3], p[4], clamp(s, 0.06, 0.8), { dirt: clamp(dep + rr(-0.35, 0.3), 0, 1) });
  }
  if (first && air)
    for (let i = n(9); i--;) {
      const a = rr(0, TAU),
        rq = rr(0.8, 1.12),
        v = spd(rr(0.1, 0.55)),
        e = rr(0.9, 1.35);
      Dirt.body(
        'slab',
        x + Math.cos(a) * R * rq,
        y + 0.4,
        z + Math.sin(a) * R * rq,
        Math.cos(a) * Math.cos(e) * v,
        Math.sin(e) * v,
        Math.sin(a) * Math.cos(e) * v,
        clamp(rr(0.09, 0.2) * (2 + R * 0.6), 0.3, 1.7),
      );
    }
  for (let i = n(320); i--;) {
    const p = V(rr(0, 0.9), rr(0.7, 1.35));
    Dirt.grit(
      x + p[0],
      y + 0.2,
      z + p[1],
      p[2],
      p[3],
      p[4],
      rr(0.018, 0.06) * (1 + R * 0.06) * (Math.random() < 0.1 ? 2 : 1),
      clamp(dep * 0.5 + rr(-0.3, 0.5), 0, 1),
    );
  }
  Dirt.group.visible = true;
  return f;
}

const right = new V3(1, 0, 0);

/** once a frame, by the world it is on. The bigger the square, the more slowly things seem to go, as they would */
export function blowing(B, dt, camera) {
  const S = Dirt.site;
  if (!S || S.B !== B || !Dirt.group.visible) return;
  if (!S.f.home.ground.Fields.list.includes(S.f)) {
    // its square is gone (Rebuild)
    Dirt.clear();
    jets.length = 0;
    Dirt.site = null;
    Dirt.group.visible = false;
    return;
  }
  const { f, soil } = S,
    U = Dirt.U,
    C = f.cells,
    metres = f.km * B.s * 1000,
    t = Math.min(dt, 0.05) * clamp(Math.pow(metres, -0.25), 0.42, 1),
    eye = B.eye;
  Dirt.now += t;
  U.uNow.value = Dirt.now;
  U.uG.value = soil.g;
  U.uLay.value = f.layer;
  U.uPx.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / innerHeight;
  soil.lay.forEach((c, i) => {
    const { layer, mean: m } = soil.pics[i];
    U.uEarth.value[i].set(...c);
    U.uTint.value[i].set(c[0] / m[0], c[1] / m[1], c[2] / m[2]);
    U.uPics.value.setComponent(i, layer);
  });
  Dirt.group.matrix.makeBasis(_a.copy(f.X).multiplyScalar(f.km), _b.copy(f.Y).multiplyScalar(f.km), _c.copy(f.Z).multiplyScalar(f.km));
  Dirt.group.matrix.setPosition(f.at.x - eye.x, f.at.y - eye.y, f.at.z - eye.z);
  Dirt.group.matrixWorldNeedsUpdate = true;
  const local = (v, o) => o.set(v.dot(f.X), v.dot(f.Y), v.dot(f.Z));
  local(_p.subVectors(eye, f.at), U.uEye.value).divideScalar(f.km);
  local(B.sun, U.uSun.value);
  const day = smooth(-0.1, 0.2, U.uSun.value.y) * sunShare(B, f.at, B.sun);
  // a low sun is red, for the dust as for the ground (terrain_shader.js)
  const low = soil.air ? smooth(0, 0.35, U.uSun.value.y) : 1;
  if (B.name === 'venus') U.uSunC.value.set(1, 0.6, 0.32);
  else if (B.name === 'mars') U.uSunC.value.set(1, mix(0.7, 0.93, low), mix(0.55, 0.84, low));
  else U.uSunC.value.set(1, mix(0.42, 0.96, low), mix(0.18, 0.9, low));
  U.uSunC.value.multiply(Light.col).multiplyScalar(day);
  const G = S.f.home.ground.U;
  U.tDay.value = G.tDay.value;
  U.tSharp.value = G.tSharp.value;
  U.uShC.value.copy(G.uShC.value);
  U.uAt.value[0].copy(f.at).normalize();
  U.uAt.value[1].copy(f.X).multiplyScalar(f.km / 6371);
  U.uAt.value[2].copy(f.Z).multiplyScalar(f.km / 6371);
  U.uAmb.value.set(0.17, 0.21, 0.27).multiplyScalar(soil.air ? 0.06 + day : 0.03 + 0.1 * day);
  local(_p.set(1, 0, 0).applyQuaternion(camera.quaternion), right);
  glow = Math.max(0, glow - dt * 4.5);
  U.uL.value.w = 9 * glow * glow;

  for (let i = jets.length - 1; i >= 0; i--) {
    const j = jets[i];
    j.t += t;
    j.vy -= soil.g * t;
    const dr = Math.exp(-t * 0.35 * soil.air);
    j.vx *= dr;
    j.vy *= dr;
    j.vz *= dr;
    j.x += j.vx * t;
    j.y += j.vy * t;
    j.z += j.vz * t;
    if (j.f !== f || j.t > j.life || (C.inside(j.x, j.z) && j.y < C.height(j.x, j.z) - 0.3)) {
      jets.splice(i, 1);
      continue;
    }
    j.acc += t;
    const gap = MOBILE ? 0.07 : 0.042,
      k = 1 - j.t / j.life;
    while (j.acc > gap) {
      j.acc -= gap;
      const u = Math.random() * gap;
      if (soil.air)
        Dirt.puff({
          x: j.x - j.vx * u,
          y: j.y - j.vy * u,
          z: j.z - j.vz * u,
          vx: j.vx * 0.22 + rr(-0.6, 0.6),
          vy: j.vy * 0.22 + rr(-0.4, 0.6),
          vz: j.vz * 0.22 + rr(-0.6, 0.6),
          size: j.s * (0.7 + 1.2 * k) + 0.1,
          grow: j.s * 4.6,
          life: rr(0.9, 1.9) * (0.6 + 0.5 * k),
          kind: Math.random() < 0.35 ? 1 : 0,
          drag: 1.6,
          lift: -1.1,
          c: mul(j.c, rr(0.8, 1.1)),
          alpha: 0.3 + 0.62 * k,
        });
      for (let q = 0; q < 2; q++)
        Dirt.grit(
          j.x,
          j.y,
          j.z,
          j.vx * rr(0.4, 0.95) + rr(-1, 1),
          j.vy * rr(0.4, 0.95),
          j.vz * rr(0.4, 0.95) + rr(-1, 1),
          rr(0.02, 0.07) + j.s * 0.04,
          Math.random() * 0.7,
        );
    }
  }
  // slopes giving way: dust and pebbles where the ground is really moving
  let n = 0;
  for (const o of C.falls) {
    if (n++ > 3) break;
    const k = Math.min(1, o.m / 70),
      y = C.height(o.x, o.z);
    if (Math.random() < k * 0.35)
      Dirt.dust(o.x + rr(-2, 2), y + 0.3, o.z + rr(-2, 2), 0.35 + k * 1.3, 0.7 + k, 1.4 + k * 1.6, 0.14 + k * 0.3);
    if (Math.random() < 0.08 + k * 0.25) Dirt.crumbs(o.x, y + 0.15, o.z, 4, 1.2, 0.7, 0.05);
  }
  Dirt.step(t, soil.g, soil.air);
  Dirt.puffsStep(t);
  Dirt.send(U.uEye.value);
}

const _a = new V3(),
  _b = new V3(),
  _c = new V3();
