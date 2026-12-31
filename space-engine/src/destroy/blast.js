/* What a bolt from the ship's blasters does to a world (the bolts themselves: ship/blaster.js). The same things a big
   hit does (impactAt in destroy.js), in the same order and with the same parts, at a tiny scale: a hole in the one
   record of damage with a ragged edge, broken steps, a raised rim and scorched ground round it; a flash; sparks;
   blocks of crust that fly out and fall back; the fireball. Left out: what is counted in hundreds of km (weather,
   far-side quakes, spreading fire), and the shock that bends the whole picture: six of those a second and there is
   nothing left to see.
   Hits on one spot run together into one wider hole and never into a neat shaft. */
import { R, MOBILE, V3, eye, state as game, clamp, rand } from '../engine/world.js';
import { STRIKE_OLD, CELLS_OFF, SPLASH_OLD } from '../engine/settings.js';
import { Lamp } from '../air/skyfall.js';
import { makeBlastFx } from './blastfx.js';
import { blow, blowing } from './blow.js';

const MOST = 110; // small holes kept in one world. Past that the oldest closes again, far behind you

export function makeBlast(hub) {
  const { B, Earth, Deform, Energy, Billow, state, items, gnd, shielded, shieldHit, hurt, rubble } = hub,
    _p = new V3(),
    _d = new V3(),
    _v = new V3(),
    _w = new V3(),
    _last = new V3();
  let mine = [],
    rang = -9,
    last = -9,
    n = 0;

  const put = (c, r) => {
    c.r = r;
    c.a = r / R;
  };

  /** a hole of radius r (the world's own km), or the one that is there already grows. Returns it, and if it is new */
  function dig(dir, r, sea) {
    if (mine.length) mine = mine.filter(c => !c.dead && Deform.list.includes(c)); // Rebuild takes them all away
    let c = mine.find(q => Math.hypot(q.x - dir.x, q.y - dir.y, q.z - dir.z) < q.a * 0.85);
    if (c) {
      const wide = Math.min(c.r * 1.06, c.r0 * 2.6);
      put(c, wide);
      Deform.dig(c, c.depth < wide * 0.5 ? r * 0.12 : 0, state.t);
      c.rim = wide * 0.07;
      return [c, false];
    }
    if (Deform.list.length > 420) return [null, false];
    if (mine.length >= MOST) {
      const old = mine.shift();
      Deform.drop(old);
      Earth.invalidate(_w.set(old.x, old.y, old.z), old.a * 5);
    }
    c = Deform.add(dir, r, r * 0.36, state.t, false, true); // a bite of its own: it never deepens a big crater it lands in
    c.r0 = r;
    c.tiny = true;
    c.rim = r * 0.07;
    c.sea = sea;
    mine.push(c);
    Deform.small = mine.slice(-14);
    return [c, true];
  }

  /** the ground there is made again: at once for a new hole, a few times a second while it grows, and once more at the
      end. Asked for at every hit, the patches never came back before they were out of date */
  function redraw(c, now) {
    if (now) {
      c.drawn = state.t;
      Earth.invalidate(_w.set(c.x, c.y, c.z), c.a * 2.6, true);
      return;
    }
    if (c.due) return;
    c.due = true;
    items.push({
      update() {
        if (state.t - c.drawn < 0.35 && state.t >= c.drawn) return;
        c.due = false;
        c.drawn = state.t;
        if (!c.dead) Earth.invalidate(_w.set(c.x, c.y, c.z), c.a * 2.6, true);
        return false;
      },
    });
  }

  const Fx = makeBlastFx({ B, Energy, Puff: hub.Puff, items, rubble });

  /** the instant of the hit: the same ragged star of white heat a big one has, and it lights the ground */
  function flash(p, r, k0 = 1) {
    const seed = Math.random(),
      at = p.clone(),
      km = r * B.s,
      true_ = B.toWorld(at, new V3());
    let t = 0;
    items.push({
      update(dt) {
        t += dt / 0.2;
        if (t >= 1) return false;
        const k = (1 - t) * (1 - t) * k0;
        Energy.flare(0, at, r * 2.4 * (0.45 + 0.55 * Math.sqrt(t)), [1, 0.42, 0.08], k, 0, seed);
        Energy.flare(0, at, r * 1.2 * (0.5 + 0.5 * t), [1, 0.75, 0.35], k, 0, seed + 0.4);
        Lamp.sky(true_, km * km * 9 * k, km * 1.2, [1, 0.5, 0.2]);
      },
    });
  }

  /** the hit as it was up to v102 (?strike=old) */
  function before(p, at, r, sea, fresh) {
    flash(p, r);
    if (sea) Energy.spark(p, at, 12, r * 10, { col: [0.3, 0.38, 0.46], cold: true, size: r * 0.1, life: 1.6, wide: 0.5, g: r * 11 });
    if (!B.gas) {
      // white-hot drops, flung out in curves that fall back round the hole
      Energy.spark(p, at, sea ? 5 : 13, r * 9, { size: r * 0.085, life: 1.5, wide: 1.05, g: r * 8 });
      if (!sea) {
        // blocks of crust thrown out of the hole
        const D = rubble();
        for (let k = 0; k < (fresh ? 7 : 3); k++) {
          _v.randomDirection().addScaledVector(at, 1.1).normalize();
          D.spawn(
            _p.copy(p).addScaledVector(_v, r * 0.3),
            _w.copy(_v).multiplyScalar(r * rand(2.2, 6)),
            r * rand(0.05, 0.17),
            1,
            rand(2, 5),
            r * 5,
          );
        }
      }
    }
    Billow.hit(gnd(at), at, r * 0.95, MOBILE ? 0.4 : 0.45); // the fireball: a skirt that runs out, a column that climbs
  }

  /* Holes up to this wide (own km) are dug in columns of earth (ground/cells.js); from there on they are the planet's
     own kind. A square of columns that has to go leaves its holes behind as those */
  const FINE = 4,
    F = !CELLS_OFF && !STRIKE_OLD && Earth.Fields;
  if (F)
    F.onDrop = f => {
      if (state.phase !== 'alive') return;
      for (const q of f.craters)
        if (!mine.some(c => Math.hypot(c.x - q.x, c.y - q.y, c.z - q.z) < c.a * 0.8)) dig(_v.set(q.x, q.y, q.z), q.r, false);
      Earth.invalidate(f.dir, (f.km * 60) / R, true);
    };

  return {
    /** once a frame: what flies (blow.js) */
    update(dt, camera) {
      if (F) blowing(B, dt, camera);
    },
    fine: !!F,
    /** dir: where it lands. km: how wide a hole it makes, true km. Returns what it hit */
    ground(dir, km) {
      if (state.phase === 'gone' || state.phase === 'cut') return null;
      if (shielded(dir)) {
        if (state.t - rang > 0.4 || state.t < rang) {
          shieldHit(dir);
          rang = state.t;
        }
        return 'shield';
      }
      // a little to one side each time, so that a held trigger tears the ground open and does not drill it
      const r = Math.min(km / B.s, 60) * rand(0.8, 1.15),
        at = _d
          .randomDirection()
          .multiplyScalar((r * 0.45) / R)
          .add(dir)
          .normalize()
          .clone(),
        sea = !B.gas && (Earth.isWater || Earth.isSea)(at),
        cells = F && !B.gas && !sea && state.phase === 'alive' && r <= FINE,
        [c, fresh] = cells || B.gas || (sea && !STRIKE_OLD) || state.phase !== 'alive' ? [null, false] : dig(at, r, sea),
        p = gnd(at).addScaledVector(at, r * 0.35);
      n++;
      if (c) redraw(c, fresh);
      if (cells) {
        const first = state.t - last > 0.5 || state.t < last || at.distanceTo(_last) > (r * 2) / R;
        last = state.t;
        _last.copy(at);
        blow(B, Earth, hub.group, at, r, first);
        Fx.flash(p, r * 0.8, [1, 0.55, 0.24]);
      } else if (STRIKE_OLD) before(p, at, r, sea, fresh);
      else if (B.gas) {
        flash(p, r);
        Billow.hit(gnd(at), at, r * 0.95, MOBILE ? 0.4 : 0.45);
      } else if (sea && !SPLASH_OLD && B.Surf && B.Surf.near > 0.3 && r < 3 && Earth.calmSea()) {
        // the sea near by: a crown, a column, waves; or, fired under water, a dome that bursts (ship/seafx.js)
        const deep = B.Surf.deep > 0 ? -Earth.floorAt(at) * 1000 : 0,
          k = state.t - last > 0.5 || state.t < last ? 1 : 0.5;
        last = state.t;
        Fx.flash(p, r * (deep ? 1.1 : 0.7), deep ? [0.5, 0.85, 1] : [1, 0.7, 0.5]);
        if (deep) B.Surf.fx.charge(at, r * 1100, deep, k);
        else B.Surf.fx.blast(at, r * 1100, k);
      } else if (sea) Fx.water(gnd(at), at, r, n % 5 === 1);
      else Fx.land(gnd(at), at, r, fresh);
      if (r > 4 && n % 4 === 0) Earth.scarAt(at, r * 1.5, 0.6, 0.8);
      game.shake = Math.max(game.shake, 0.3 * clamp(1 - (eye.distanceTo(B.toWorld(p, _w)) - km) / (km * 40), 0, 1));
      // a small world gives way sooner than a big one
      hub.aim(at);
      hurt(0.0021 * Math.sqrt(clamp(km / 30, 0.004, 1)) * Math.pow(clamp(6371 / B.R, 0.6, 14), 0.7));
      return sea ? 'sea' : B.gas ? 'gas' : 'ground';
    },
    /** a piece of a broken world: hit is what pickPiece gives */
    piece(hit) {
      hub.burnPiece(hit, 0.13);
      flash(hit.at, 130);
    },
    get count() {
      return mine.length;
    },
  };
}
