/* Making worlds over. Five things can be changed on any rocky world, from strike view's Terraform panel: air, clouds,
   sea, ice and life. They are eased towards what was asked, so you watch it happen: seas rise over the real ground
   (height.js: a lake bed is a lake bed, and the ship floats on the water), green spreads from the shores, caps grow
   from the poles.
   B.terra = { air, cloud, sea (share of the world under water), ice, life }: now. B.want: where it is going. On the
   Earth 1 air, 1 cloud, 0 extra sea is how it is.
   The ground's shader gets uTe = (sea level in the world's own units, ice, life, air). Freezing is also what happens
   to every wet world once the sun is dead (star.js). */
import { R, clamp } from '../engine/num.js';
import { WORLDS, EARTH, up } from './worlds.js';
import { W } from '../air/weather.js';

const KEYS = ['air', 'cloud', 'sea', 'ice', 'life'],
  NOSEA = -1e4,
  lerp = (a, b, t) => a + (b - a) * t;
export const can = w => !w.gas && !w.small && !w.star && !w.far;

const born = w =>
  w.born
    ? { ...w.born }
    : w === EARTH
      ? { air: 1, cloud: 1, sea: 0, ice: 0, life: 0 }
      : w.name === 'mars'
        ? { air: 0.12, cloud: 0, sea: 0, ice: 0, life: 0 }
        : w.name === 'venus'
          ? { air: 1, cloud: 1, sea: 0, ice: 0, life: 0 }
          : { air: 0, cloud: 0, sea: 0, ice: 0, life: 0 };

for (const w of WORLDS)
  if (can(w)) {
    w.terra = born(w);
    w.want = born(w);
    w.air0 = w.air ? { ...w.air } : null;
    w.airK = 1;
  }

/** what a full, Earth-like air is in this world's own units (they shrink with the world) */
const good = w => {
  const H = Math.min(15, 8 / w.s),
    q = 8 / H;
  return {
    R: [5.8e-3 * q, 13.5e-3 * q, 33.1e-3 * q],
    M: [4.0e-3 * q, 4.0e-3 * q, 4.0e-3 * q],
    Mc: [1, 1, 1],
    H: [H, H * 0.15],
    ms: [0.055, 0.085, 0.14],
  };
};

const recipes = {
  live: {
    name: 'Bring it to life',
    set: w => (w === EARTH ? { air: 1, cloud: 1, sea: 0, ice: 0, life: 0 } : { air: 1, cloud: 0.85, sea: 0.46, ice: 0.3, life: 1 }),
  },
  freeze: { name: 'Freeze it', set: w => ({ ...w.want, ice: 1, life: 0, cloud: Math.min(w.want.cloud, 0.35) }) },
  drown: {
    name: 'Drown it',
    set: w => ({ ...w.want, sea: 1, ice: Math.min(w.want.ice, 0.2), air: Math.max(0.6, w.want.air), cloud: 1.25 }),
  },
  strip: { name: 'Strip the air', set: () => ({ air: 0, cloud: 0, sea: 0, ice: 0, life: 0 }) },
  undo: { name: 'As it was', set: w => born(w) },
};

export const make = (w, k) => {
  Object.assign(w.want, recipes[k].set(w));
};

/** the sea level that puts a share of the world under water: from its height map, once */
function level(w, share) {
  if (share <= 0.004) return NOSEA;
  const g = w.ground;
  if (w === EARTH) return 0.004 + Math.pow(share, 1.6) * 7.5; /* on the Earth: how far the sea has risen, up to about 5 km */
  if (!g.levels) {
    const a = [];
    for (let i = 0; i < 4000; i++) {
      const z = 1 - (2 * (i + 0.5)) / 4000,
        r = Math.sqrt(1 - z * z),
        p = i * 2.399963;
      a.push(g.natural(Math.cos(p) * r, Math.sin(p) * r, z));
    }
    a.sort((p, q) => p - q);
    g.levels = a;
  }
  const i = clamp(share, 0, 1) * 0.86 * (g.levels.length - 1),
    j = Math.floor(i);
  return lerp(g.levels[j], g.levels[Math.min(j + 1, g.levels.length - 1)], i - j);
}

export let cold = 0;
export const setCold = v => {
  cold = v;
}; // how far everything has frozen for want of a sun

/** ease every world towards what was asked. here: the world in view, ship: to keep it on the water */
export function update(dt, here, onRise) {
  for (const w of up()) {
    if (!w.terra || !w.ground.setSea) continue;
    const T = w.terra,
      G = w.want;
    let moved = false;
    for (const k of KEYS) {
      let g = G[k];
      if (cold > 0) {
        if (k === 'ice') g = Math.max(g, cold);
        if (k === 'life') g *= 1 - cold;
        if (k === 'cloud') g *= 1 - 0.8 * cold;
      }
      const d = g - T[k];
      if (!d) continue;
      moved = true;
      const v =
        (k === 'air' || k === 'cloud' ? 0.14 : k === 'life' ? 0.075 : 0.085) * dt * (w === EARTH && k === 'ice' && cold > 0 ? 0.4 : 1);
      T[k] = Math.abs(d) <= v ? g : T[k] + Math.sign(d) * v;
    }
    if (moved || w.fresh !== T.sea) {
      w.fresh = T.sea;
      const u = w.ground.U.uTe.value,
        lv = level(w, T.sea);
      u.set(
        lv,
        T.ice,
        T.life,
        w === EARTH
          ? 1
          : w.name === 'venus'
            ? clamp(
                Math.max(T.life * 1.1, T.sea * 1.5),
                0,
                1,
              ) /* its own air is thick from the start: it clears as the world comes to life */
            : clamp((T.air - (w.air0 ? 0.12 : 0)) / 0.88, 0, 1),
      );
      w.wet = lv > NOSEA;
      if (w !== EARTH) breathe(w, u.w);
      if (w === EARTH || w.name === 'venus') w.airK = T.air;
    }
    const u = w.ground.U.uTe.value,
      b = w.ground.sea;
    if (
      w.state.phase === 'alive' &&
      Math.abs(u.x - b) > (T.sea === G.sea || u.x < -9e3 ? 1e-4 : 0.16) &&
      (!w.ground.stats.building || w !== here || u.x < -9e3)
    ) {
      w.ground.setSea(u.x);
      onRise(w);
    }
  } // the ground is remade as the water climbs, one step at a time
  const v = here.air ? here : EARTH;
  W.uCov.value = v.terra ? v.terra.cloud : 1;
}

/** the air of a world that was not born with an Earth-like one. k: 0 as it was, 1 like the Earth's */
function breathe(w, k) {
  const o = w.air0,
    g = good(w),
    T = w.terra;
  if (!o && T.air < 0.004) {
    w.air = null;
    w.airK = 1;
    return;
  }
  const a = w.air || (w.air = { low: 'Thin air' }),
    thin = o ? 1 : T.air,
    mix3 = (p, q) => q.map((v, i) => (o ? lerp(p[i], v, k) : v * thin));
  a.R = mix3(o && o.R, g.R);
  a.M = mix3(o && o.M, g.M);
  a.Mc = g.Mc.map((v, i) => (o ? lerp(o.Mc[i], v, k) : v));
  a.ms = g.ms.map((v, i) => (o ? lerp(o.ms[i], v, k) : v));
  a.H = g.H.map((v, i) => (o ? lerp(o.H[i], v, Math.sqrt(k)) : v));
  const lv = w.ground.U.uTe.value.x;
  a.base = Math.max(lerp(o ? o.base : (-10 * 1.5) / w.s, Math.max(lv, -40) - 1.5, k), -60);
  a.km = o ? lerp(o.km, 100, k) : 90;
  a.clouds = T.cloud > 0.03 && k > 0.2 ? 1 : 0;
  a.ozone = k > 0.4 ? 1 : 0;
  a.lift = lv > NOSEA ? Math.max(0, lv) : 0;
  if (o && o.shell) {
    a.shell = k > 0.001 ? { ...o.shell, k: o.shell.k * (1 - clamp(k * 1.6, 0, 1)) } : o.shell;
  }
  w.airK = 1;
}

/** back to how it was, at once (Rebuild) */
export function reset(w) {
  if (!w.terra) return;
  Object.assign(w.want, born(w));
}

void R;
