/* Getting about: the autopilot's orders, jumps, steering the comet, throwing rocks, and the way out to the star map
   and back in. */
import { R, V3, eye, state, clamp } from '../engine/world.js';
import { COMET, SUN, NEBULA, EXO, EXOG, Sys, hereabouts, setWorlds, WORLDS } from '../worlds/worlds.js';
import { Post } from '../picture/post.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Plunge from '../deep/plunge.js';
import * as Skip from '../ship/skip.js';
import { Sound } from '../ui/sound.js';
import * as Belt from '../worlds/belt.js';
import * as Comet from '../worlds/comet.js';
import { Zoom, hand as handOf, toMap, fromMap, bind as bindZoom, MIN as NEAREST } from '../map/zoom.js';
import * as Neb from '../deep/nebula.js';
import { Clock } from '../worlds/clock.js';
import { Scope } from '../ui/scope.js';
import * as Exo from '../worlds/exo.js';
import * as Galaxy from '../map/galaxy.js';
import { tip, setMode, look } from './panels.js';
import { _up, renderer, $, camera } from './stage.js';
import { play } from './play.js';
import { throat } from './events.js';

/** the panel's two ways of getting to a world: fly there on the autopilot, or jump. From low down it climbs clear of
    the air first */
export const clear = w => (w.air ? 130 : 25);

/** the comet, sent into a world: make that world first, then let go */
export async function steer(w) {
  if (!w.awake) {
    tip('Setting course for ' + w.the + '…');
    try {
      await w.raise();
    } catch (e) {
      tip('Could not load ' + w.the + '. Check the connection and try again.');
      return;
    }
  }
  if (state.mode !== 'flight' || Jump.on) return;
  Jump.wait = null;
  if (Comet.steer(w, Ship)) {
    syncAuto();
    tip('The comet is on course for ' + w.the + '. You let go just before it hits.');
  } else tip('There is nothing left of ' + w.the + ' to hit.');
}

/** an asteroid sent at a world: push it off, jump after it, and be there when it lands */
let thrown = null;

export async function hurl(w) {
  const on = Ship.rock,
    r = on || Belt.pick(Ship.pos, Ship.f, 8, 40);
  if (!r || state.mode !== 'flight' || Jump.on || thrown) {
    tip('No rock near enough. Fly in among the bigger ones.');
    return;
  }
  const km = r.P.S[r.i * 4 + 3] * 2;
  if (on) {
    Belt.leave();
    Ship.rock = null;
    Ship.landed = false;
    Ship.pos.addScaledVector(Ship.u, 0.02);
  }
  Ship.auto = null;
  Ship.throttle = 0;
  tip('A rock ' + Math.round(km) + ' km across is on its way to ' + w.the + '. Jumping after it.');
  thrown = { w, r, km, t: 0, off: on ? 2.6 : 0, up: Ship.u.clone(), went: false };
  try {
    if (!w.awake) await w.raise();
  } catch (e) {
    thrown = null;
    tip('Could not load ' + w.the + '. Check the connection and try again.');
  }
}

export function follow(dt) {
  const T = thrown;
  if (!T) return;
  if (T.off > 0) {
    T.off -= dt;
    Ship.speed = 0;
    Ship.pos.addScaledVector(T.up, T.km * 0.62 * dt * Math.sin(Math.PI * clamp(T.off / 2.6, 0, 1)) * 1.4);
    Ship.turnTo(Belt.placeOf(T.r, _up), dt, 1.6, false);
    return;
  } // get clear of it first
  if (!T.sent) {
    T.sent = true;
    const p = Belt.placeOf(T.r, new V3());
    if (!Belt.throwOne(T.r, T.w.C.clone().sub(p).normalize())) {
      thrown = null;
      return;
    }
  }
  T.t += dt;
  if (!T.went) {
    if (T.t < 4.2 || !T.w.awake) {
      const p = Belt.sentAt(_up);
      if (p && T.t < 4.2) Ship.turnTo(p, dt, 1.6, false);
      return;
    }
    T.went = true;
    Jump.spot = 'day';
    Jump.start(T.w, Ship.at);
    return;
  }
  if (Jump.on) return;
  if (Ship.at !== T.w) {
    thrown = null;
    return;
  }
  if (T.hit === undefined) {
    T.hit = 0;
    const w = T.w,
      d = w.toLocal(Ship.pos, new V3()).normalize(),
      side = w.inw(Ship.r).addScaledVector(d, -w.inw(Ship.r).dot(d)).normalize(),
      at = d.clone().addScaledVector(side, 0.34).normalize(),
      kms = T.km / w.s;
    if (w.state.phase === 'alive' || w.state.phase === 'cracking')
      w.end.Weapons.asteroid(
        at,
        w.star
          ? undefined
          : at
              .clone()
              .multiplyScalar(6371 * 2.4)
              .addScaledVector(side, 6371 * 1.2),
        w.star ? undefined : clamp(kms, 3, 420),
        clamp(0.05 * Math.pow(kms / 30, 1.3), 0.004, 0.9),
      );
    Sound.whoosh(0.2, 2.2);
  }
  thrown = null;
}

/** to another star. to: 'rock', 'gas' or 'star' */
export function goStar(star, to) {
  if (state.mode !== 'flight' || Jump.on) return;
  const P = Exo.plan(star);
  if (Sys.star === star) {
    leap('jump', to === 'gas' ? EXOG : to === 'star' ? SUN : EXO, null);
    return;
  }
  Exo.prepare(P);
  const w = to === 'gas' ? EXOG : to === 'star' ? SUN : EXO;
  leap('jump', w, null, P);
}

/** in the middle of the tunnel: the scene is moved to where the ship comes out */
export function landfall(w, spot) {
  if (Jump.next) {
    Exo.enter(Jump.next, renderer);
    setWorlds(Clock.jd, Clock.nod);
  } else if (Sys.star && !hereabouts(w)) {
    Exo.leave();
    setWorlds(Clock.jd, Clock.nod);
  }
  Jump.next = Jump.aim = null;
  for (const q of WORLDS) q.track();
  Ship.arrive(w, spot);
  state.shake = 0;
}

bindZoom(Ship);
export const odd = w => !!w.far || !!Sys.star; // places that are not on the map as worlds: there the map simply opens

const mapHooks = {
  plan: Exo.plan,
  go(t, to) {
    play.swap = null;
    Galaxy.close();
    Zoom.reset();
    wasOut = false;
    if (state.mode !== 'flight') setMode('flight');
    $('hud').hidden = false;
    if (t.kind === 'star') goStar(t.s, to || 'rock');
    else go('jump', t.w);
  },
};

export function openMap() {
  if (Jump.on || state.mode !== 'flight') return;
  $('dest').hidden = true;
  Scope.close();
  Zoom.reset();
  Galaxy.open(Ship.at, play.milky, mapHooks);
  $('map').classList.remove('near');
  wasOut = false;
  Galaxy.Map.from = null;
  Galaxy.Map.home = false;
  $('hud').hidden = true;
  hush();
}

const hush = () =>
  Sound.update({ fly: 0, burn: 0, landed: true, air: 0, wind: 0, heat: 0, beam: null, fire: 0, crack: 0, jump: null, push: 0 });

/** the button: pull back from the ship until the planets are in view */
export function pullBack() {
  if (Jump.on || state.mode !== 'flight') return;
  $('dest').hidden = true;
  Scope.close();
  if (odd(Ship.at)) {
    play.swap = openMap;
    return;
  }
  Zoom.hand = false;
  Zoom.start(9.75);
}

/** from the real thing to the map, from the same place and looking the same way. strike: you came from strike view */
export function toTheMap(w, strike) {
  const M = Galaxy.Map,
    to = strike ? Math.max(handOf(w) + 0.35, M.next || 0) : Zoom.to,
    hand = strike || Zoom.hand,
    v = eye.clone().sub(w.C),
    S = Math.log10(v.length());
  if (odd(w)) {
    if (!strike) openMap();
    else {
      Galaxy.open(w, play.milky, mapHooks);
      M.from = 'strike';
      $('hud').hidden = true;
    }
    return;
  }
  $('dest').hidden = true;
  Galaxy.open(w, play.milky, mapHooks);
  M.from = strike ? 'strike' : null;
  M.home = false;
  M.S = S;
  M.to = Math.max(to, S + 0.02);
  M.hand = hand;
  Galaxy.lookFrom(toMap(v.normalize()));
  if (!strike) {
    Zoom.S = S;
  }
  $('hud').hidden = true;
  $('map').classList.remove('near');
  wasOut = false;
  hush();
}

/** on the map, closing in on a world: near enough, it becomes the real one. Your own from the ship's view, any other
    from strike view */
let wanted = null;

export function inwards() {
  const M = Galaxy.Map,
    f = M.focus;
  if (!M.on || !f || (f.kind !== 'world' && !f.comet) || play.swap) return;
  const w = f.w,
    H = handOf(w) - 0.02;
  if (M.to > H) return;
  const mineToo = w === Ship.at && M.from !== 'strike';
  if (Sys.star && !(mineToo && odd(w))) {
    M.to = Math.max(M.to, 9.3);
    return;
  }
  if (!w.awake) {
    M.S = Math.max(M.S, H);
    if (wanted !== w) {
      wanted = w;
      tip('Loading ' + w.the + '…');
      w.raise().catch(() => {
        wanted = null;
        M.to = H + 0.6;
        tip('Could not load ' + w.the + '. Check the connection and try again.');
      });
    }
    return;
  }
  wanted = null;
  if (M.S > H || M.C.distanceTo(f.p) > w.R * 0.5) {
    if (M.S < H) M.S = H;
    return;
  }
  const S = M.S,
    to = M.to,
    dir = fromMap(Galaxy.from(new V3()));
  play.swap = () => {
    Galaxy.close();
    if (mineToo) {
      Zoom.to = to;
      Zoom.hand = !M.home;
      Zoom.back(S, dir);
      pulled();
      return;
    }
    Zoom.reset();
    if (state.mode !== 'strike') setMode('strike');
    look(w);
    const o = w.end.orbit,
      l = w.inw(dir.clone());
    o.yaw = Math.atan2(l.y, l.x);
    o.pitch = clamp(Math.asin(clamp(l.z, -1, 1)), -1.4, 1.4);
    o.dist = Math.pow(10, S) / w.s;
    play.dive = { w, to: R * clamp(Math.pow(10, to) / w.R, 3.4, 60) };
    wasOut = false;
    $('hud').hidden = false;
    tip('Drag to turn, tap ' + w.the + ' to fire. Pull back out for the map.');
  };
}

export function homewards() {
  const M = Galaxy.Map;
  if (!M.on) {
    Zoom.hand = false;
    Zoom.to = NEAREST;
    return;
  }
  const at = M.from === 'strike' ? play.aim : Ship.at;
  if (odd(at) || M.home) {
    M.home = false;
    play.swap = () => {
      Galaxy.close();
      Zoom.reset();
      wasOut = false;
      $('hud').hidden = false;
    };
    return;
  }
  Galaxy.choose(null);
  M.home = true;
  M.focus = Galaxy.debug.things.find(t => t.w === at) || Galaxy.mineNow();
  M.want.copy(M.focus.p);
  M.to = M.from === 'strike' ? Math.log10(at.R * 3.4) : NEAREST;
  M.hand = true;
}

/** the map's buttons are there as soon as you pull back; the ship's go */
let wasOut = false;

export function pulled() {
  const out = Zoom.on && Zoom.S > -0.1;
  if (out) {
    Galaxy.across(2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * Math.pow(10, Zoom.S));
    const r = $('mapZoom');
    if (document.activeElement !== r) r.value = String(Math.round(((Zoom.to - NEAREST) / 19.07) * 1000));
  }
  if (out === wasOut) return;
  wasOut = out;
  $('map').hidden = !out;
  $('map').classList.toggle('near', out);
  $('hud').hidden = out;
  if (out) $('mapCard').hidden = true;
}

export const zoomBy = f => {
    if (Galaxy.Map.on) {
      Galaxy.Map.home = false;
      Galaxy.zoom(f);
    } else Zoom.pinch(f);
  },
  dragBy = (x, y) => {
    if (Galaxy.Map.on) Galaxy.drag(x, y);
    else Zoom.drag(x, y);
  };

export function go(kind, w, spot = null) {
  if (state.mode !== 'flight' || Jump.on) return;
  if (kind === 'place') {
    Jump.wait = null;
    Ship.dest = spot;
    if (spot && spot.above !== undefined) spot.high = w.groundAt(spot.up) + spot.above;
    Ship.auto = 'place';
    Ship.landed = false;
    syncAuto();
    return;
  }
  if (w.far) {
    tip('Setting course for ' + w.the + '…');
    (w === NEBULA ? Neb.load() : Promise.resolve()).then(
      () => {
        if (state.mode === 'flight' && !Jump.on) leap(kind, w, spot);
      },
      () => tip('Could not load ' + w.the + '. Check the connection and try again.'),
    );
    return;
  }
  leap(kind, w, spot);
}

function leap(kind, w, spot, next = null) {
  if (w && w.deep === 'hole') {
    const t = renderer.getRenderTarget();
    Post.holeWarm(Post.probeRT);
    renderer.setRenderTarget(t);
    if (!Plunge.OFF && !Plunge.Fall.fresh) throat();
  }
  Jump.spot = spot;
  Jump.next = next;
  Jump.name = next ? next.star.name : null;
  Jump.aim = next
    ? next.star.dir
        .clone()
        .applyAxisAngle(new V3(0, 0, 1), Clock.skyAngle)
        .multiplyScalar(1e13)
    : null;
  if (kind === 'fly') {
    Jump.wait = null;
    if (Ship.auto !== w.name) auto(w.name);
    return;
  }
  if (Ship.landed || Ship.alt < clear(Ship.at)) {
    Jump.wait = w;
    Jump.held = 0;
    if (Ship.auto !== 'launch') auto('launch');
    tip('Climbing clear of ' + Ship.at.the + ', then jumping to ' + (Jump.name || w.the) + '.');
  } else if (fit(w)) Jump.start(w, Ship.at);
  else {
    Ship.auto = null;
    Jump.wait = w;
    Jump.held = 0;
    tip('Plotting the jump to ' + (Jump.name || w.the) + '. Tap Fly to… to call it off.');
    syncAuto();
  }
}

/** is a world ready to be jumped to: its maps on the graphics chip, its ground's shaders built? The drive is not
    started until it is, so nothing has to be loaded while you watch it charge */
// its ground can be drawn (fit) and everything else it can do is built (kitted)
export const fit = w => w.star || w.far || (w.awake && !!w.fit && !!w.kitted);

export function auto(kind) {
  if (state.mode !== 'flight' || Jump.on) return;
  if (Ship.at.far) {
    tip('There is nothing to land on here. Jump back from the Fly to… panel.');
    return;
  }
  if (kind !== 'launch') Jump.wait = null;
  Ship.auto = Ship.auto === kind ? null : kind;
  if (Ship.auto) Ship.landed = false;
  syncAuto();
}

let toldStar = false;

export function syncAuto() {
  if (
    !toldStar &&
    state.mode === 'flight' &&
    Ship.at.star &&
    !Jump.on &&
    !Ship.auto &&
    !Ship.under &&
    Ship.alt < 40000 &&
    Ship.soft(Ship.at)
  ) {
    toldStar = true;
    tip('Fly straight down and you go in, all the way to the core.');
  }
  {
    const fly = state.mode === 'flight' && !Jump.on && !Jump.wait,
      hole = Ship.at.deep === 'hole' && !Plunge.OFF,
      air = !hole && (Ship.auto === 'skip' || (!Ship.auto && Skip.can(Ship))),
      g =
        fly &&
        (hole
          ? !Plunge.Fall.held
          : air || (Ship.soft(Ship.at) && !Ship.at.star && /* into a star you just fly (ship.js) */ (Ship.under || Ship.alt < 900))),
      b = $('bDive');
    if (b.hidden === g) b.hidden = !g;
    const t = hole
      ? Plunge.Fall.on
        ? 'Pull out'
        : 'Fall in'
      : air
        ? Ship.auto === 'skip'
          ? 'Stop skipping'
          : 'Skip the air'
        : Ship.under || Ship.auto === 'dive'
          ? 'Climb out'
          : 'Dive in';
    if (b.textContent !== t) b.textContent = t;
  }
  const nearIt =
    state.mode === 'flight' &&
    Ship.at === COMET &&
    COMET.state.phase === 'alive' &&
    !Jump.on &&
    !Jump.wait &&
    !Comet.steering() &&
    Ship.alt < 5000;
  if ($('bSteer').hidden === nearIt) $('bSteer').hidden = !nearIt;
  {
    const no = state.mode !== 'flight' || !!Ship.at.star || (!!Ship.at.far && Ship.at !== NEBULA);
    if ($('bFire').hidden !== no) $('bFire').hidden = no;
    const nt = !!Sys.star || (state.mode === 'flight' && !!Ship.at.far);
    if ($('bTime').hidden !== nt) {
      $('bTime').hidden = nt;
      if (nt) $('time').hidden = true;
    }
    if (Ship.at.star && !Ship.auto) Ship.at.home.copy(Ship.pos).sub(Ship.at.C).normalize(); /* over the sun it comes down where it is */
  }
  $('bWorld').classList.toggle('on', state.mode === 'flight' && !!(Ship.goal() || Jump.wait || Jump.on));
  $('hud').classList.toggle('jumping', Jump.on);
  {
    const b = state.mode === 'flight' && !!Ship.belt && Belt.thick(Ship.pos) > 0.2 && !Jump.on && !Jump.wait && !Ship.goal();
    if ($('bRocks').hidden === b) $('bRocks').hidden = !b;
    $('bRock').textContent = Ship.auto === 'rock' ? 'Never mind' : Ship.rock ? 'Lift off' : 'Land on a rock';
  }
  $('bLaunch').classList.toggle('on', Ship.auto === 'launch');
  $('bReturn').classList.toggle('on', Ship.auto === 'return' || Ship.auto === 'land');
}
