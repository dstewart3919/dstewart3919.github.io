/* What is written on the screen: the readout, tips, the time and terraform panels, and going between flight and strike
   view. */
import { R, MOBILE, V3, state } from '../engine/world.js';
import { EARTH, SUN, NEBULA, up as made } from '../worlds/worlds.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import * as Nav from '../ui/nav.js';
import * as Comet from '../worlds/comet.js';
import * as Terra from '../worlds/terra.js';
import * as Star from '../sun/star.js';
import { Clock, nextEclipse, nextSun, runTo, hour, date, nowT } from '../worlds/clock.js';
import { Scope } from '../ui/scope.js';
import * as Wx from '../deep/spaceweather.js';
import { play } from './play.js';
import { $, here } from './stage.js';
import { STARONLY } from './input.js';
import { syncAuto, clear } from './travel.js';

/* ----- making worlds over ----- */
export function terraShow() {
  const w = play.aim,
    T = w.want;
  $('terraName').textContent = 'Terraform ' + w.title;
  for (const i of $('terra').querySelectorAll('input')) i.value = Math.round(T[i.dataset.k] * 100);
  $('terra').querySelector('[data-m=live]').textContent = w === EARTH ? 'Heal it' : 'Bring it to life';
  $('lifeRow').hidden = w === EARTH;
  $('seaName').textContent = w === EARTH ? 'Sea rise' : 'Sea';
}

/* ----- time ----- */
export function timeText() {
  const w = here(),
    up = w.eye.clone().normalize(),
    h = hour(w, up),
    m = Math.floor(h * 60);
  $('tNow').textContent = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  $('tDay').textContent =
    date().toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: w === EARTH ? 'America/New_York' : 'UTC',
    }) +
    ', ' +
    (state.mode === 'flight' ? 'where you are' : 'below you');
  for (const b of $('tRate').children) b.classList.toggle('on', +b.dataset.r === Clock.rate);
}

export function timeTo(what) {
  if (Clock.to) return;
  const w = here(),
    up = w.eye.clone().normalize();
  if (w.far) {
    tip('The sun is too far away to tell the time by here.');
    return;
  }
  if (what === 'now') {
    Clock.nod = 0;
    Clock.rate = 1;
    runTo(nowT(), 3, null);
    tip('This is the sky as it is right now.');
    timeText();
    return;
  }
  if (what === 'eclipse') {
    if (w !== EARTH) {
      tip('Eclipses are seen from the Earth. Go back there and try again.');
      return;
    }
    const e = nextEclipse(up);
    if (!e) {
      tip('The sun never gets high enough here for an eclipse. Try nearer the equator.');
      return;
    }
    const lead = 0.03;
    Clock.rate = 1;
    runTo(e.t - lead, 5, () => {
      Clock.show = true;
      if (state.mode === 'flight') Scope.at('sun', 24);
      timeText();
    });
    Clock.to.nod = e.nod;
    Clock.to.nod0 = Clock.nod;
    tip(
      (state.mode === 'flight'
        ? 'Here it comes: the Moon will slide across the sun. '
        : 'Watch the shadow of the Moon cross the ground. ') + 'A true new moon, its path nudged so that the shadow passes over you.',
    );
  } else {
    runTo(nextSun(w, up, what === 'noon' ? 2 : what === 'night' ? -2 : 0.02, what === 'rise'), 4, null);
    if (Clock.rate > 1) Clock.rate = 1;
  }
  timeText();
}

export function setMode(m) {
  if (Jump.on) return;
  state.mode = m;
  const fl = m === 'flight';
  for (const id of ['bView', 'auto', 'stick', 'thr', 'boost', 'read', 'bFire', 'bBlast']) $(id).hidden = !fl;
  $('weap').hidden = $('integ').hidden = fl;
  if (!fl) {
    const b = $('wrow').querySelector('.on'),
      w = $('wrow');
    w.scrollLeft = b.offsetLeft - w.offsetLeft - (w.clientWidth - b.offsetWidth) / 2;
  }
  $('bMode').textContent = fl ? 'Strike view' : 'Flight view';
  if (!fl) {
    look(Ship.at.far ? EARTH : Ship.at);
  }
  $('dest').hidden = $('time').hidden = $('terra').hidden = true;
  $('bTime').classList.toggle('low', !fl);
  $('hud').classList.toggle('strike', !fl);
  names();
  tip(
    fl
      ? MOBILE
        ? 'Left stick steers. Slide the throttle up to take off, or tap Launch to orbit. Hold Blasters to shoot, Meteor drops a rock where you point. Drag to look around.'
        : 'W/S pitch, A/D turn, Shift/Ctrl throttle, Space boost, E blasters, F meteor, C cockpit, drag to look around. L launches to orbit, R returns and lands.'
      : 'Same world, seen from orbit. Drag to turn, pinch to zoom, tap ' + play.aim.the + ' to fire. The green dot is your ship.',
  );
}

/** point strike view at a world, from over the ship if the ship is there */
export async function look(w) {
  if (!w.awake) {
    tip('Loading ' + w.the + '…');
    try {
      await w.raise();
    } catch (e) {
      tip('Could not load ' + w.the + '. Check the connection and try again.');
      return;
    }
    if (state.mode === 'flight') return;
    w.ground.settle();
  }
  made().forEach(q => q.end.Weapons.laser(null));
  SUN.end.Weapons.laser(null);
  play.aim = w;
  for (const b of $('wrow').children)
    b.hidden = w.star
      ? !Star.works(b.dataset.w)
      : STARONLY.includes(b.dataset.w) || (b.dataset.w === 'burnsky' && !w.air) || (b.dataset.w === 'peel' && !w.gas);
  if (play.weapon === 'peel' && !w.gas) {
    play.weapon = 'asteroid';
    for (const b of $('wrow').children) b.classList.toggle('on', b.dataset.w === play.weapon);
  }
  if (play.weapon === 'burnsky' && !w.star && !w.air) {
    play.weapon = 'asteroid';
    for (const b of $('wrow').children) b.classList.toggle('on', b.dataset.w === play.weapon);
  }
  if (!w.star && STARONLY.includes(play.weapon)) {
    play.weapon = 'asteroid';
    for (const b of $('wrow').children) b.classList.toggle('on', b.dataset.w === play.weapon);
  }
  if (w.star && !Star.works(play.weapon)) {
    play.weapon = 'asteroid';
    for (const b of $('wrow').children) b.classList.toggle('on', b.dataset.w === play.weapon);
  }
  if (Ship.at === w) w.end.startOrbitFrom(w.toLocal(Ship.pos, new V3()));
  else if (!w.seen) {
    w.end.startOrbitFrom(w.first ? EARTH.home : w.star ? w.C.clone().negate() : w.sun.clone().applyAxisAngle(new V3(0, 0, 1), -1.1));
    if (!w.star) w.end.orbit.dist = R * 3.4;
  }
  w.seen = true;
  $('terra').hidden = true;
  names();
}

function names() {
  const w = here();
  $('bWorld').textContent = state.mode === 'flight' ? 'Fly to…' : 'Other worlds';
  $('bWorld').classList.toggle('low', state.mode !== 'flight');
  $('integ').firstChild.nodeValue = w.title + ' integrity';
  $('bRebuild').textContent = 'Rebuild ' + w.title;
  $('bTerra').hidden = state.mode === 'flight' || !Terra.can(w);
}

let tipT = 0;

export function tip(s) {
  const t = $('tip');
  t.textContent = s;
  t.style.opacity = 1;
  clearTimeout(tipT);
  tipT = setTimeout(() => (t.style.opacity = 0), 9000);
}

export function fmtAlt(a) {
  if (a >= 1e6) return (a / 1e6).toFixed(a < 1e7 ? 2 : 1) + 'M km';
  if (a < -0.5) return '−' + Math.round(-a).toLocaleString() + ' km'; // under the cloud tops
  return a < 1 ? Math.max(0, Math.round(a * 1000)) + ' m' : a < 100 ? a.toFixed(1) + ' km' : Math.round(a).toLocaleString() + ' km';
}

export function fmtSpd(v) {
  if (v > 30000) return ((v / 299792) * 100).toFixed(0) + '% light speed';
  return v < 1
    ? Math.round(v * 3600).toLocaleString() + ' km/h'
    : v < 1000
      ? v.toFixed(1) + ' km/s'
      : Math.round(v).toLocaleString() + ' km/s';
}

let hudAcc = 0,
  shown = null;

export function hud(dt) {
  hudAcc += dt;
  if (hudAcc < 0.1) return;
  hudAcc = 0;
  syncAuto();
  if (!$('time').hidden) timeText();
  const w = here();
  if (w !== shown) {
    shown = w;
    names();
  }
  $('integ').firstElementChild.firstElementChild.style.width = w.state.integ * 100 + '%';
  $('bRebuild').hidden = w.state.phase === 'alive' && !w.Deform.list.length;
  if (state.mode === 'flight') {
    $('read').classList.toggle('long', Ship.alt > 99999 || Ship.speed > 9999);
    $('alt').textContent =
      Ship.sh && Ship.sh.inside
        ? '-' + fmtAlt(-Ship.sh.x * Ship.at.s)
        : Ship.sub
          ? '-' + fmtAlt(Math.max(0, R - Ship.pos.length()))
          : fmtAlt(Ship.alt); // in a shaft: how deep
    $('spd').textContent = fmtSpd(Ship.speed);
    $('far').textContent = Nav.line();
    if (Jump.phase === 'tunnel' || Ship.at === NEBULA) $('alt').textContent = '–';
    if (Jump.on)
      $('spd').textContent = Jump.phase === 'charge' ? fmtSpd(Ship.speed) : Jump.phase === 'tunnel' ? 'Hyperspace' : fmtSpd(Ship.speed);
    $('regime').textContent = Jump.on
      ? Jump.phase === 'charge'
        ? 'Jump drive: charging'
        : Jump.phase === 'tunnel'
          ? 'Jumping to ' + (Jump.name || Jump.to.the)
          : 'Arriving at ' + Jump.to.the
      : Jump.wait
        ? Ship.alt < clear(Ship.at)
          ? 'Climbing, then jumping'
          : 'Plotting the jump to ' + (Jump.name || Jump.wait.the)
        : Ship.goal()
          ? 'Autopilot: flying to ' + Ship.goal().the
          : Comet.steering()
            ? 'On the way to ' + Comet.steering().the
            : Ship.auto
              ? Ship.auto === 'launch'
                ? 'Autopilot: climbing to orbit'
                : Ship.auto === 'land'
                  ? 'Autopilot: landing'
                  : Ship.auto === 'place'
                    ? 'Autopilot: flying to ' + Ship.dest.name
                    : Ship.auto === 'dive' || Ship.under
                      ? Ship.regime()
                      : 'Autopilot: returning home'
              : Wx.now.note && !Ship.landed
                ? Wx.now.note
                : Ship.regime();
    $('thr').lastElementChild.style.height = Ship.throttle * 100 + '%';
  }
}
