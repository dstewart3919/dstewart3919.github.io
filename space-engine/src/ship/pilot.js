/* Where the ship goes by itself: coming out of a jump (arrive, comeIn, comingIn), being thrown by a blast (blast),
   and the autopilot (turnTo, goal, autopilot). A part of Ship (ship.js): 'this' is the ship. */
import * as THREE from 'three';
import { V3, sunDir as sunNow, clamp, lerp, sstep } from '../engine/world.js';
import { EARTH, WORLDS } from '../worlds/worlds.js';
import * as Belt from '../worlds/belt.js';
import * as Shed from './shed.js';
import * as Depths from './depths.js';

const _Z = new V3(0, 0, 1),
  _a = new V3(),
  _b = new V3(),
  _c = new V3(),
  _d = new V3(),
  _e = new V3(),
  _q = new THREE.Quaternion(),
  _q2 = new THREE.Quaternion(),
  _m = new THREE.Matrix4();

/** where to land: somewhere in daylight. The Earth keeps New York, whatever the hour; the others have a few places
    worth seeing, and if none of them has the sun up, a spot that does */
function lightHome(w) {
  if (w === EARTH || w.star || w.far || w.small) return;
  let best = null,
    bh = 0.22;
  for (const p of w.pads) {
    const h = Math.min(0.8, p.dot(w.sun));
    if (h > bh) {
      bh = h;
      best = p;
    }
  }
  if (w.sys && w.awake && !w.gas) {
    let bl = null,
      bs = -9;
    for (let i = 0; i < 90; i++) {
      const d = _e.randomDirection(),
        h = d.dot(w.sun);
      if (h < 0.35 || Math.abs(d.z) > 0.75 || w.ground.isSea(d)) continue;
      const s = -Math.abs(h - 0.65) - (w.ground.isSea(_d.copy(d).addScaledVector(_c.randomDirection(), 0.01).normalize()) ? 0 : 0.2);
      if (s > bs) {
        bs = s;
        bl = d.clone();
      }
    }
    if (bl) {
      w.home.copy(bl);
      return;
    }
  }
  if (best && !w.sys) w.home.copy(best);
  else {
    w.home.copy(w.sun).applyAxisAngle(_Z, 0.75);
    w.home.z = clamp(w.home.z, -0.8, 0.8);
    w.home.normalize();
  }
}

export const Pilot = {
  /** come out of a jump: over the sunlit side, with the world ahead and a little below */
  arrive(w, spot) {
    this.lane = null;
    const sunDir = w.star || w.far ? sunNow : w.outw(w.sun, new V3()); // towards the sun from there, not from here
    if (spot === 'rings') {
      // among the ice, over the bright middle ring, on the sunlit side, with the planet off to one side
      const n = w.pole,
        side = Math.sign(sunDir.dot(n)) || 1,
        o = _a.copy(sunDir).addScaledVector(n, -sunDir.dot(n)).normalize().applyAxisAngle(n, 0.9),
        r = w.R0 * 1.8,
        along = _b.crossVectors(n, o).normalize(),
        ahead = _d
          .copy(along)
          .addScaledVector(o, -2.0)
          .addScaledVector(n, -0.05 * side)
          .normalize();
      this.pos
        .copy(w.C)
        .addScaledVector(o, r)
        .addScaledVector(n, 2.4 * side);
      this.q.setFromRotationMatrix(_m.lookAt(new V3(), ahead, _c.copy(n).multiplyScalar(side)));
      this.axes();
      this.at = w;
      this.sh = null;
      this.auto = null;
      this.landed = false;
      this.throttle = 0.25;
      this.speed = w.R * 0.25;
      this.pos.addScaledVector(ahead, -this.speed * 1.015);
      this.drift = 0.002;
      this.heat = this.glow = 0;
      this.alt = w.altitude(this.pos);
      this.lookX = this.lookY = 0;
      this.snapCamera();
      return;
    }
    this.rock = null;
    Belt.leave();
    if (spot === 'belt') {
      const n = w.outw(_a.copy(w.sun).applyAxisAngle(_Z, 1.15).normalize(), new V3()),
        along = new V3().crossVectors(w.pole, n).normalize(),
        ahead = _d.copy(along).addScaledVector(n, -0.55).normalize();
      this.pos
        .copy(w.C)
        .addScaledVector(n, w.R * 7)
        .addScaledVector(along, -w.R * 3);
      this.q.setFromRotationMatrix(_m.lookAt(new V3(), ahead, w.pole));
      this.axes();
      this.at = w;
      this.sh = null;
      this.auto = null;
      this.landed = false;
      this.throttle = 0.35;
      this.speed = 1.5;
      this.heat = this.glow = 0;
      this.alt = w.altitude(this.pos);
      this.lookX = this.lookY = 0;
      this.snapCamera();
      return;
    }
    lightHome(w);
    const n = _a.copy(w.star || w.far || w.small ? w.outw(w.from || w.home, _b) : w.home).normalize(),
      pole = w.pole,
      north = _c;
    if (w === EARTH) {
      n.multiplyScalar(0.75).addScaledVector(sunDir, 0.75).normalize();
      n.z += 0.14;
      n.normalize();
    } else if (!w.star && !w.far && !w.small) {
      n.copy(w.sun).applyAxisAngle(_Z, w.gas ? 1.05 : 0.95);
      n.z = clamp(n.z * 0.7, -0.7, 0.7) + (w.rings ? 0.24 * (Math.sign(w.sun.z) || 1) : 0.14);
      w.outw(n.normalize(), n);
    } // over the lit side, a little round from noon
    north.copy(pole).addScaledVector(n, -pole.dot(n));
    if (north.lengthSq() < 1e-4) north.set(1, 0, 0).addScaledVector(n, -n.x);
    north.normalize(); // north is up, so the bands of a giant lie level
    this.pos
      .copy(w.C)
      .addScaledVector(n, w.R * (w.small ? 7.2 : w.far ? w.out || 1.12 : w.star ? 3.3 * Math.max(w.G0 || 1, w.G) : w.rings ? 4.4 : 2.5));
    const ahead = _d
      .copy(n)
      .negate()
      .addScaledVector(north, w.rings ? 0.1 : 0.24)
      .normalize();
    this.q.setFromRotationMatrix(_m.lookAt(new V3(), ahead, north));
    this.axes();
    this.at = w;
    this.sh = null;
    this.auto = null;
    this.landed = false;
    this.throttle = w.far ? 0.35 : 0;
    this.speed = w.far ? w.pace || 9e4 : w.R * 0.16;
    if (!w.far) this.comeIn(w, spot, sunDir, n, north);
    this.heat = this.glow = 0;
    this.alt = w.altitude(this.pos);
    this.lookX = this.lookY = 0;
    this.snapCamera();
  },
  /* The way in. A jump ends in motion: the ship comes out far back, still going fast, brakes, and is left drifting.
     Each jump to a world picks the next of its views:
       rise    the night side ahead, the sun (at the Moon: the Earth) coming up over its edge skim fast and low along
               the edge of day, the world filling one side
       night   low over the dark side, towards the dawn rings just over the rings of a world that has them, straight at
               it
       day     over the lit side, as it always was. Asked for by name, or with no choice at all (undefined), it is
               always this one */
  comeIn(w, spot, sun, n, north) {
    const o = w.R,
      plain = w.star || w.small || w.state.phase === 'gone' || spot !== null,
      rim = new V3(),
      to = new V3().copy(sun),
      P = new V3();
    let way = 'day',
      go = w.small ? 3 : 1.7;
    if (!plain) {
      const L =
          w.name === 'moon'
            ? ['rise', 'skim', 'night', 'day']
            : w.rings
              ? ['rings', 'rise', 'day', 'skim']
              : w.name === 'earth'
                ? ['rise', 'night', 'day', 'skim']
                : w.gas
                  ? ['skim', 'rise', 'day', 'night']
                  : ['rise', 'skim', 'day', 'night'],
        c = this.came[w.name] || 0;
      this.came[w.name] = c + 1;
      way = L[c % 4];
    }
    if (way === 'rise') {
      // round the side of the edge where a little daylight still shows
      if (w.name === 'moon' && EARTH.state.phase !== 'gone') to.copy(EARTH.C).sub(w.C).normalize();
      rim.copy(w.pole).addScaledVector(to, -w.pole.dot(to));
      if (w.name === 'moon') rim.copy(sun).addScaledVector(to, -sun.dot(to));
      if (rim.lengthSq() < 0.02) rim.copy(north);
      rim.normalize();
      go = 2.3;
      P.copy(w.C)
        .addScaledVector(to, -1.55 * o)
        .addScaledVector(rim, 1.19 * o);
      const f = _d.copy(to).addScaledVector(rim, 0.075).normalize();
      this.q.setFromRotationMatrix(_m.lookAt(new V3(), f, rim));
    } else if (way === 'night' || way === 'skim') {
      const a = way === 'night' ? 2.1 : 1.25,
        h = way === 'night' ? 1.3 : 1.42;
      rim.copy(w.pole).addScaledVector(sun, -w.pole.dot(sun)).normalize();
      const side = new V3().crossVectors(rim, sun).normalize(),
        out = side.clone().multiplyScalar(Math.sin(a)).addScaledVector(sun, Math.cos(a)).addScaledVector(rim, 0.22).normalize(),
        f = new V3()
          .copy(way === 'night' ? sun : rim)
          .addScaledVector(out, -(way === 'night' ? sun : rim).dot(out))
          .normalize();
      go = 1.5;
      P.copy(w.C).addScaledVector(out, h * o);
      f.addScaledVector(out, -0.16).normalize();
      this.q.setFromRotationMatrix(_m.lookAt(new V3(), f, out));
    } else if (way === 'rings') {
      const up = Math.sign(sun.dot(w.pole)) || 1,
        out = new V3().copy(sun).addScaledVector(w.pole, -sun.dot(w.pole)).normalize().applyAxisAngle(w.pole, 0.75);
      go = 1.6;
      P.copy(w.C)
        .addScaledVector(out, 2.75 * o)
        .addScaledVector(w.pole, 0.2 * up * o);
      const f = out
        .clone()
        .negate()
        .addScaledVector(w.pole, 0.02 * up)
        .addScaledVector(new V3().crossVectors(w.pole, out), 0.16)
        .normalize();
      this.q.setFromRotationMatrix(_m.lookAt(new V3(), f, w.pole.clone().multiplyScalar(up)));
    } else P.copy(this.pos);
    this.way = way;
    this.axes();
    this.pos.copy(P);
    this.alt = w.altitude(P);
    this.drift = clamp((0.012 * o) / this.vmax(Math.max(1, this.alt)), 0.002, 0.3);
    this.throttle = this.drift;
    const v = Math.min(go * o, 2.6e5);
    this.speed = v;
    this.pos.addScaledVector(this.f, -v * 1.015);
  },
  /** the way in, before the tunnel has let go: t seconds to go, below zero. The ship is far back on the line it will
      come out on, at the speed that brings it there just as the tunnel ends. The world is dead ahead from there, a
      small thing in the middle, and slides to its place in the view as it grows */
  comingIn(t) {
    const L = this.lane;
    if (!L || L.w !== this.at) this.lane = this.setLane();
    const N = this.lane,
      D = N.d * Math.exp(-t / 1.1 + N.q * t * t);
    this.pos.copy(N.P).addScaledVector(this.f, -(D - N.d));
    this.speed = D / 1.1;
  },
  lane: null,
  setLane() {
    const w = this.at,
      d = Math.max(this.speed * 1.1, 1e-3),
      far = w.far ? (w.out ? 40 : 2.6) : w.star ? 14 : 30;
    return { w, P: this.pos.clone(), d, q: clamp((Math.log((far * w.R) / d) - 3 / 1.1) / 9, 0, 0.4) };
  },
  /** the front of an exploding world has reached the ship. k 0..1: how hard. away: from it. push: how fast it is
      flung, km/s */
  blast(k, away, push) {
    if (!this.inside)
      this.toss = {
        t: 0,
        T: 2.2 + 3.2 * k,
        k,
        turns: Math.sign(this.r.dot(away) || 1) * Math.max(1, Math.round(2.4 * k)),
        away: away.clone(),
        push,
      };
    else this.toss = { t: 0, T: 2.2 + 2.4 * k, k: k * 0.5, turns: Math.sign(this.r.dot(away) || 1), away: away.clone(), push };
    this.landed = false;
    this.glow = Math.max(this.glow, 0.45 + 0.5 * k);
    this.soot = Math.max(this.soot, 0.35 + 0.65 * k);
    this.scuff = Math.min(1, this.scuff + 0.7 * k);
    Shed.caught(0.4 + 0.6 * k, away);
  },
  /** turn towards a point, for the jump */
  turnTo(p, dt, rate = 2.2, clear = true) {
    const d = _a.copy(p).sub(this.pos).normalize(),
      rel = _b.copy(this.at.C).sub(this.pos),
      along = rel.dot(d);
    if (clear && along > 0 && rel.lengthSq() - along * along < (this.at.R * 1.02) ** 2)
      d.addScaledVector(rel.normalize(), -1.2).normalize();
    const a = Math.acos(clamp(this.f.dot(d), -1, 1));
    if (a > 1e-4) {
      if (a > 3.1) _q.setFromAxisAngle(this.u, 1);
      else _q.setFromUnitVectors(this.f, d);
      _q2.identity().slerp(_q, Math.min(1, (dt * rate) / a));
      this.q.premultiply(_q2).normalize();
      this.axes();
    }
    return a;
  },
  /** the world the autopilot is making for, if it is flying between them */
  goal() {
    return this.auto ? WORLDS.find(w => w.name === this.auto) : undefined;
  },
  autopilot(up, dt) {
    const alt = this.alt,
      elev = Math.asin(clamp(this.f.dot(up), -1, 1)),
      sh = this.sh;
    if (sh && (sh.inside || sh.x < 60)) {
      // first get out of the hole, by the nearer end
      const d = _a.copy(sh.ax).multiplyScalar(sh.core || sh.k < 0 ? -1 : 1),
        a = Math.acos(clamp(this.f.dot(d), -1, 1));
      if (a > 3) _b.copy(this.u);
      else _b.copy(d);
      _q.setFromUnitVectors(this.f, _b);
      _q2.identity().slerp(_q, Math.min(1, (dt * 1.5) / Math.max(a, 1e-3)));
      this.q.premultiply(_q2).normalize();
      this.axes();
      this.throttle = a < 0.5 ? 1 : 0;
      return { yaw: 0, pitch: 0, thr: this.throttle, boost: false };
    }
    let wantElev = 0,
      thr = 1,
      boost = true,
      yaw = 0;
    if (this.auto === 'dive' || this.under) {
      const star = this.at.star,
        deep = Depths.depthOf(this.at, this.pos),
        left = Depths.seaOf(this.at) - deep;
      if (this.auto === 'dive') {
        boost = this.alt > 1.5;
        wantElev = star ? (this.under ? -1.22 : -0.9) : this.alt > 6 ? -0.5 : -0.4;
        thr = 1;
        if (this.under && left < (star ? 4000 : 30)) {
          this.auto = null;
          this.throttle = star ? 0.05 : 0.25;
          return { yaw: 0, pitch: star ? 0 : clamp(-elev * 3, -1, 1), thr: this.throttle, boost: false };
        }
      } else wantElev = 0.85;
      this.throttle = thr;
      return { yaw: 0, pitch: clamp((wantElev - elev) * 3, -1, 1), thr, boost };
    } // down to the metal, or up out of it before anything else
    if (this.auto === 'launch') {
      const o = Math.max(1, this.at.s * 0.8);
      wantElev = alt < 0.3 ? 0.2 : alt < 120 * o ? 0.6 : lerp(0.6, 0.0, sstep(120 * o, 400 * o, alt));
      if (alt > 420 * o) {
        this.auto = null;
        this.throttle = 0;
        thr = 0;
        boost = false;
      }
    } else if (this.goal()) {
      // to another world: climb clear, turn to it, slow down as it nears
      const T = this.goal(),
        w = this.at,
        to = _a.copy(T.C).sub(this.pos),
        near = T.altitude(this.pos);
      boost = false;
      if (w !== T && alt < 250) {
        wantElev = alt < 0.3 ? 0.2 : 0.7;
        boost = true;
      } else {
        const d = to.normalize(),
          c = _b.copy(w.C).sub(this.pos),
          along = c.dot(d);
        // the world being left is in the way: go round
        if (w !== T && along > 0 && c.lengthSq() - along * along < (w.R * 1.15) ** 2) d.addScaledVector(up, 1.4).normalize();
        const a = Math.acos(clamp(this.f.dot(d), -1, 1));
        if (a > 1e-4) {
          _q.setFromUnitVectors(this.f, d);
          _q2.identity().slerp(_q, Math.min(1, (dt * 0.9) / a));
          this.q.premultiply(_q2).normalize();
          this.axes();
        }
        const v = this.vmax(alt);
        boost = a < 0.5 && near > T.R * 8;
        thr = a > 0.5 ? 0.15 : clamp((near * 0.45) / v / (boost ? 3 : 1), 0, 1);
        this.throttle = thr;
        if (near < T.R * 0.8) {
          this.auto = null;
          this.throttle = 0;
          this.speed = Math.min(this.speed, 60);
          return { yaw: 0, pitch: 0, thr: 0, boost: false };
        }
        return { yaw: 0, pitch: 0, thr, boost };
      }
    } else {
      const spot = this.auto === 'place' ? this.dest : null,
        home = this.at.outw(spot ? spot.up : this.at.home),
        ang = Math.acos(clamp(up.dot(home), -1, 1)),
        arc = ang * this.at.R;
      // heading: turn toward home along the ground
      const flat = _b.copy(home).addScaledVector(up, -home.dot(up));
      const fl = _c.copy(this.f).addScaledVector(up, -this.f.dot(up));
      if (flat.lengthSq() > 1e-10 && fl.lengthSq() > 1e-6) {
        flat.normalize();
        fl.normalize();
        yaw = clamp(Math.atan2(_d.crossVectors(fl, flat).dot(up), fl.dot(flat)) * 2.5, -1, 1);
      }
      // glide slope: hold a height that shrinks with the distance left
      let wantAlt = clamp(arc * 0.22, 0.05, 1200 * Math.max(1, this.at.s)) + (arc < 3 ? 0 : 0.15);
      // to a place: never below the height it is best seen from
      if (spot) wantAlt = Math.max(arc * 0.22, spot.high - (this.pos.distanceTo(this.at.C) - this.at.R - alt), 0.35);
      wantElev = clamp((wantAlt - alt) / Math.max(alt * 0.9, 0.4), -1.0, 0.6);
      if (Math.abs(yaw) > 0.6 && alt < 2) wantElev = Math.max(wantElev, 0.05);
      boost = arc > 6;
      thr = arc < 2 ? clamp(arc / 2, 0.15, 1) : 1;
      {
        const far = Math.hypot(arc, alt),
          top = this.vmax(alt) * (boost ? 3 : 1);
        if (far > 3) thr = Math.min(thr, Math.max(0.12, far * 0.11) / top);
      } // on a giant it would otherwise be past the place before it had turned
      if (spot) {
        if (arc < spot.off) {
          this.auto = null;
          this.throttle = 0.06;
          thr = 0.06;
          boost = false;
        }
      } else if (arc < 0.4 + alt * (this.at.small || this.at.star ? 0.6 : 0.15) && alt < (this.at.star ? 1e7 : this.at.small ? 4000 : 45))
        this.auto = 'land';
    }
    if (this.auto) this.throttle = thr;
    return { yaw, pitch: clamp((wantElev - elev) * 3, -1, 1), thr, boost };
  },
};
