/* What there is to hear, and what the worlds report: a sound, a line of text, or both. */
import { R, V3, sunPos, state, clamp, sstep } from '../engine/world.js';
import { EARTH, SUN, NEBULA, PULSAR, WORLDS } from '../worlds/worlds.js';
import * as Sun from '../sun/sun.js';
import { Post } from '../picture/post.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Orphans from '../worlds/orphans.js';
import * as Depths from '../ship/depths.js';
import * as SunDive from '../sun/sundive.js';
import * as Plunge from '../deep/plunge.js';
import * as Skip from '../ship/skip.js';
import * as Edge from '../deep/edge.js';
import { events as peelEvents } from '../destroy/peel.js';
import { events as antiEvents } from '../destroy/antipode.js';
import { events as iceEvents } from '../destroy/freeze.js';
import { events as vacEvents } from '../destroy/vacuum.js';
import * as Nav from '../ui/nav.js';
import * as Skyfall from '../air/skyfall.js';
import { Sound } from '../ui/sound.js';
import * as Storms from '../air/storms.js';
import * as Comet from '../worlds/comet.js';
import * as Star from '../sun/star.js';
import { Storm } from '../air/skyglow.js';
import * as Shed from '../ship/shed.js';
import * as Neb from '../deep/nebula.js';
import * as Pulsar from '../deep/pulsar.js';
import * as Wx from '../deep/spaceweather.js';
import { here, _up, _e2, renderer } from './stage.js';
import { tip } from './panels.js';
import { syncAuto } from './travel.js';
import { ENGINES_OLD } from '../engine/settings.js';

let lit = true; // the ship's engines burn
import { holding, pointerDir, HOLD } from './input.js';
import { play } from './play.js';

Star.events.fall = p => Sound.boom(0.35 + 0.45 * p, 3.5, 0.5, 0.1);

Star.events.burst = () => {
  for (const [l, q, d, t] of [
    [1, 7, 0.2, 0],
    [0.8, 6, 0.45, 0.7],
    [0.6, 7, 0.6, 1.8],
  ])
    Sound.boom(l, q, d, t);
  const w = here();
  w.Waves.pulse(w.toLocal(_up.copy(sunPos), _e2).clone(), 1.3);
};

Star.pair.events.touch = () => {
  Sound.boom(0.9, 5, 0.4, 0);
  Sound.boom(0.6, 6, 0.6, 0.6);
};

Star.events.fed = k => tip('It grows: ' + (k * 100).toFixed(k < 0.1 ? 1 : 0) + '% bigger than it was.');
Star.Front.events.reach = w => tip('The blast has reached ' + w.the + '. It is losing its air.');

Neb.Live.events.bang = (p, r) => {
  NEBULA.Waves.pulse(p.clone().multiplyScalar(R), 1.15);
  state.shake = Math.max(state.shake, 0.6);
  Sound.boom(0.7, 6, 0.55, 0.15);
};

Star.events.eat = w => tip(w.title + ' is gone.');
antiEvents.coming = w => tip('The shock is running through ' + w.the + '. Watch the far side.');

antiEvents.burst = w => {
  if (w === here()) {
    Sound.boom(1, 6, w.air || w.gas ? 0.25 : 0.95, 0);
    Sound.boom(0.7, 5, 0.6, 0.5);
  }
};

iceEvents.start = w => tip('The cold is spreading round ' + w.the + '.');
iceEvents.frozen = w => tip(w.title + ' is frozen to the core, and brittle as glass. Hit it.');

iceEvents.shatter = w => {
  if (w !== here()) return;
  Sound.boom(0.8, 1.2, 0.05);
  for (let i = 0; i < 46; i++) {
    const t = 2.9 * Math.pow(Math.random(), 0.6);
    setTimeout(() => Sound.tick(0.1 + 0.5 * Math.random(), 0.35 + 0.65 * Math.random()), t * 1000);
  }
};

vacEvents.boil = w => {
  if (w === here()) tip('With no air to hold it down, the sea is boiling away.');
};
vacEvents.still = w => {
  if (w === here()) tip('The sea has frozen over, under its own snow.');
};

peelEvents.layer = (w, l, name) => {
  if (w !== here()) return;
  tip(l < 4 ? 'A layer is gone. Under it: ' + name + '.' : 'Nothing is left of ' + w.the + ' but its core.');
  for (const [v, q, d, t] of [
    [1, 7, 0.2, 0],
    [0.8, 8, 0.5, 0.8],
  ])
    Sound.boom(v, q, d, t);
};

/** where it comes out is settled on the way to the hole, so that everything is built before you fall */
export const throat = () => {
  const w = Plunge.pick(WORLDS.filter(q => ['pillars', 'disc', 'jets', 'shells', 'out', 'wreck'].includes(q.deep))),
    t = renderer.getRenderTarget();
  Post.throatWarm(w, Post.probeRT);
  renderer.setRenderTarget(t);
};

Plunge.events.start = () => {
  if (!Plunge.Fall.fresh) throat();
  Plunge.Fall.fresh = false;
  tip('It has you. Pull out while you can.');
  syncAuto();
};

Plunge.events.held = () => {
  tip('Too late. From here every way leads down, even for light.');
  Sound.boom(0.8, 5, 0.9);
  syncAuto();
};

Plunge.events.creak = k => Sound.boom(0.15 + 0.4 * k, 1 + 1.6 * Math.random(), 0.95 - 0.15 * Math.random());

Plunge.events.through = () => {
  const w = Plunge.Fall.to;
  Jump.spot = Jump.next = Jump.aim = null;
  Jump.name = null;
  Jump.throat(w, Ship.at);
  Sound.boom(1, 7, 0.95);
  syncAuto();
  setTimeout(
    () => tip('Out again: ' + w.the + ', ' + w.where + ' away. Nobody knows what is inside a real one. This part is made up.'),
    7500,
  );
};

Skip.events.touch = (S, n) => {
  Shed.caught(0.55, S.f.clone().negate());
  Sound.boom(0.85, 2.6, 0.35);
  Sound.boom(0.5, 1.2, 0.12, 0.08);
  S.at.Waves.pulse(S.at.toLocal(S.pos, _up).clone(), 0.22);
  if (n === 1 && S.auto !== 'skip') tip('You are skipping off the air. Push the nose down to go in, or up to leave.');
};

Skip.events.over = () => {
  tip('That was the last one. The ship is yours.');
  syncAuto();
};

SunDive.events.layer = p =>
  tip(
    [
      'You are inside ' + Ship.at.the + '. Hot gas rises in columns, cools, and sinks again. Pull up to climb out.',
      'Here the inside and the outside of ' + Ship.at.the + ' turn at different speeds. The rubbing makes its magnetism.',
      'Nothing boils here. Light bounces from atom to atom for tens of thousands of years before it gets out.',
      'The core. Every spark is hydrogen turning into helium.',
    ][p],
  );

Depths.events.creak = k => Sound.boom(0.16 + 0.42 * k, 0.8 + 1.6 * Math.random(), 0.93 - 0.2 * Math.random());
Depths.events.thunder = r => Sound.boom(clamp(1.1 / r, 0.12, 0.6), 3.4, 0.55, r * 0.35);

Depths.events.metal = w =>
  tip(
    w.name === 'uranus' || w.name === 'neptune'
      ? 'Below you: a hot, dense ocean of water and ammonia. Nothing could go further.'
      : 'Below you: hydrogen squeezed until it is liquid metal. This is as deep as anything could go.',
  );

Edge.events.cross = side => {
  const w = here();
  w.Waves.pulse(w.toLocal(Ship.pos, _up).clone(), 1.0);
  Sound.boom(0.8, 6, 0.8, 0);
  state.shake = 1;
  tip(
    side > 0
      ? "You have left the sun's bubble. Only Voyager 1 and 2 have ever come this far and still told us about it."
      : "Back inside the sun's bubble.",
  );
};

Orphans.events.moon = () => tip('With nothing left to go round, the Moon is drifting off on its own.');
Orphans.events.planets = () => tip('Nothing holds the planets any more. Each goes on in a straight line.');

Comet.events.hit = (w, dir) => {
  if (w.star) {
    Sun.erupt(dir, 1.6);
    state.shake = 1;
    Sound.boom(0.9, 4, 0.6, 1);
  }
};

Nav.more.line = () =>
  Ship.under && Depths.now.k > 0.5
    ? Depths.line()
    : Comet.steering()
      ? Comet.steering().title + ' ' + Nav.fmtKm(Nav.far(Comet.steering()))
      : Comet.riding(Ship)
        ? Comet.line()
        : '';

/* what there is to hear right now (sound.js) */
let heard = 'alive',
  heardAt = null;

export function hear() {
  const w = here(),
    fl = state.mode === 'flight',
    a = fl && w.air && w.state.phase !== 'gone' ? Math.exp(-Math.max(0, Ship.alt) / (w === EARTH ? 14 : 9)) * (w === EARTH ? 1 : 0.55) : 0,
    ph = w.state.phase,
    B = { laser: 1, powerful: 0.8, mega: 0.6, cryo: 1.7, arc: 1.3 };
  if (w !== heardAt) {
    heardAt = w;
    heard = ph;
  }
  if (ph !== heard) {
    if (ph === 'gone' && !w.air && !w.gas && !w.star) Sound.boom(0.55, 6, 0.97, 0); /* no air: one dull blow through the hull */
    else if (ph === 'gone')
      for (const [l, s, d, t] of [
        [1, 5.5, 0.3, 0],
        [0.7, 4, 0.55, 0.5],
        [0.6, 5, 0.6, 1.3],
        [0.45, 5, 0.7, 2.6],
      ])
        Sound.boom(l, s, d, t);
    heard = ph;
  }
  if (fl && Ship.burn > 0.05 && !lit && !ENGINES_OLD) Sound.boom(0.14, 0.7, 0.2); // the engines catch
  lit = Ship.burn > 0.05;
  Sound.update({
    fly: fl ? 1 : 0,
    burn: Ship.burn,
    landed: Ship.landed,
    air: fl ? a : 0,
    wind: Math.max(
      Ship.under ? 0.3 + 0.25 * Math.sin(state.t * 0.7) ** 2 : a * clamp(Ship.speed / 1.2, 0, 1),
      fl ? Storms.now.wind * 1.3 : 0,
    ),
    heat: fl ? Math.max(Ship.heat, 0.4 * Shed.Shed.sun) : 0,
    beam: !fl && holding && pointerDir && HOLD(play.weapon) ? B[play.weapon] : null,
    fire: w.far
      ? 0
      : w.star && ph === 'gone'
        ? 0
        : w.star
          ? 0.75 * (1 - sstep(1e4, 2.5e6, Ship.alt))
          : ph === 'alive'
            ? clamp(w.Fire.burning * 2, 0, 0.5) * (fl ? 0.4 : 1)
            : ph === 'cracking'
              ? w.air || w.gas || w.star
                ? 0.6
                : 0.05
              : 0,
    crack: ph === 'cracking' ? (0.25 + 0.75 * w.state.crack) * (w.air || w.gas || w.star ? 1 : 0.22) : 0,
    jump: Jump.phase,
    push: Jump.push,
  });
}

/* what the worlds report: a sound for it, a line of text, or both */
Storm.tip = () => tip('A storm has left the sun. Watch the poles of the Earth when it arrives.');
Storm.erupt = d => Sun.erupt(SUN.inw ? SUN.inw(d.clone()) : d, 1.5);
PULSAR.lamp = new V3(1, 1, 1);
PULSAR.beat = 0;
Pulsar.events.beat = l => Sound.boom(l * 0.55, 0.5, 0.72);
Wx.events.tick = l => Sound.tick(l);

Wx.events.ping = l => {
  Sound.tick(0.35 * l, rand01());
  Ship.scuff = Math.min(1, Ship.scuff + 0.05 * l);
};

Wx.events.tip = s => tip(s);
const rand01 = () => 0.1 + 0.9 * Math.random();
Storms.events.thunder = d => Sound.boom(clamp(9 / d, 0.1, 0.6), 3.6, clamp(d / 90, 0.25, 0.75), Math.min(7, d / 12));
Skyfall.events.bang = d => Sound.boom(clamp(26 / d, 0.08, 0.6), 3.4, 0.6, Math.min(6, d / 22));
