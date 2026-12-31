/* Finding your way: the panel that lists the other worlds, the readout of how far the target is and how long it will
   take, the tags on worlds in the sky, and how big a far world is drawn (seen from the ground they are drawn larger
   than life, easing to true size as you near them). */
import { V3, eye, state, sstep } from '../engine/world.js';
import { meeting } from '../worlds/clock.js';
import { WORLDS, EARTH, MOON, Sys, hereabouts, sunSwell, sunView } from '../worlds/worlds.js';
import { Ship } from '../ship/ship.js';
import { Jump } from '../jump/jump.js';
import { placesOf } from '../worlds/places.js';

const $ = id => document.getElementById(id),
  _p = new V3(),
  _q = new V3(),
  _r = new V3();

export const fmtKm = d =>
  d < 1000
    ? Math.round(d) + ' km'
    : d < 1e6
      ? Math.round(d).toLocaleString('en-US') + ' km'
      : d < 1e9
        ? (d / 1e6).toFixed(d < 1e8 ? 2 : 1) + ' million km'
        : (d / 1e9).toFixed(2) + ' billion km';

const fmtSecs = s =>
  !isFinite(s) || s > 86400 * 3
    ? ''
    : s < 90
      ? Math.max(1, Math.round(s)) + ' s'
      : s < 5400
        ? Math.round(s / 60) + ' min'
        : (s / 3600).toFixed(1) + ' h';

/** true km from a point to a world's surface */
export const far = (w, p = Ship.pos) => Math.max(0, p.distanceTo(w.C) - w.R);

/* ----- worlds in the sky ----- */
const inner = w => w === EARTH || w === MOON;

/** how much larger than life to draw a world from here (1 near it) */
export function swell(w, d = eye.distanceTo(w.C)) {
  if (w.star) return sunSwell(d);
  if (!state.big) return 1;
  const out = sstep(2e6, 3e7, eye.distanceTo(EARTH.C)),
    least = w === MOON ? w.sky * (1 - out) + 0.0012 * out : inner(w) ? w.sky * (1 - out) + 0.0085 * out : w.sky;
  return Math.max(1, (least * d) / w.R);
}

/** draw it that much larger, about its own middle */
export function place(w) {
  let g = swell(w),
    k = 1 - g;
  const x = w.ground.extra,
    m = w === MOON && state.mode === 'flight' ? meeting(sunView.size, (w.R * g) / w.C.distanceTo(eye)) : null;
  if (m && m.k > 0.002) {
    g *= m.grow;
    k = 1 - g;
  } else if (m) m.k = 0;
  if (x) x.userData.place();
  for (const o of x ? [w.ground.group, w.end.group, x] : [w.ground.group, w.end.group]) {
    o.scale.setScalar(w.s * g);
    if (g > 1) o.position.subVectors(w.C, eye).multiplyScalar(k);
    else o.position.set(0, 0, 0);
    if (!w.first) o.quaternion.copy(w.Q);
    if (m && m.k) o.position.add(m.dir);
  }
}

/* ----- the readout and the tags ----- */
const tags = new Map();

let acc = 0,
  eta = 0,
  lastD = 0,
  lastT = 0,
  lastW = null,
  run = null;

export function target() {
  return Jump.to || Jump.wait || Ship.goal() || null;
}
/** the line under the speed: how far, how long */
export const more = { line: () => '' }; // what to say when there is no target

export function line() {
  const w = target();
  if (!w) return more.line();
  if (w.far || Ship.at.far || !hereabouts(w)) return Jump.name || w.title;
  const d = far(w),
    now = state.t;
  if (w !== lastW || now - lastT > 4) {
    lastW = w;
    lastD = d;
    lastT = now;
    eta = 0;
  } else if (now - lastT > 0.6) {
    const v = (lastD - d) / (now - lastT);
    eta = v > 1 ? d / v : 0;
    lastD = d;
    lastT = now;
  }
  if (Jump.phase === 'tunnel') {
    if (!run) run = { d: Math.max(d, 1000) };
    if (!Jump.moved) run.d = d;
    const q = Math.min(1, Jump.t / 5.6);
    return w.title + ' ' + fmtKm(run.d * Math.pow(1 - q, 2.2) + (Jump.moved ? d : 0));
  }
  run = null; // the count runs down through the tunnel
  return w.title + ' ' + fmtKm(d) + (eta && !Jump.on && Ship.auto === w.name ? ', ' + fmtSecs(eta) : '');
}

export function draw(camera, dt) {
  const fl = state.mode === 'flight' && !Jump.on,
    box = $('tags');
  acc += dt;
  const text = acc > 0.25;
  if (text) acc = 0;
  const aim = target(),
    at = Ship.at;
  for (const w of WORLDS) {
    let t = tags.get(w);
    if (!t) {
      t = document.createElement('div');
      t.className = 'tag';
      t.append(document.createElement('b'), document.createElement('span'));
      t.firstChild.textContent = t.dataset.w = w.title;
      box.append(t);
      tags.set(w, t);
    }
    const d = eye.distanceTo(w.C),
      size = (w.R * swell(w, d)) / d;
    let show =
      fl && !at.far && hereabouts(w) && w !== at && w.state.phase !== 'gone' && size < 0.2 && !(w === MOON && at !== EARTH && w !== aim);
    if (show) {
      _p.subVectors(w.C, eye);
      const dir = _q.copy(_p).normalize();
      if (at.state.phase !== 'gone') {
        const o = at.eye,
          b = o.dot(at.inw(dir, _r)),
          c = o.lengthSq() - 6371 * 6371;
        show = !(b < 0 && b * b - c > 0) && c > -1e7;
      } // hidden behind the world you are at
      if (show || w === aim) {
        _p.multiplyScalar(1 / d).applyQuaternion(_c.copy(camera.quaternion).invert());
        const f = 1 / Math.tan((camera.fov * Math.PI) / 360),
          z = -_p.z;
        let x = (_p.x * f) / camera.aspect / Math.abs(z || 1e-6),
          y = (_p.y * f) / Math.abs(z || 1e-6);
        const off = z <= 0 || Math.abs(x) > 0.97 || Math.abs(y) > 0.97;
        if (off && w !== aim) show = false;
        else {
          show = fl;
          if (off) {
            if (z <= 0 && Math.abs(x) < 1 && Math.abs(y) < 1) y = -1;
            const m = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.42);
            x /= m;
            y /= m;
          }
          const X = (x * 0.5 + 0.5) * innerWidth,
            Y = (0.5 - y * 0.5) * innerHeight + (off ? 0 : Math.min(60, size * f * innerHeight * 0.5) + 6);
          t.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,0)`;
          t.classList.toggle('aim', w === aim);
          t.classList.toggle('off', off);
        }
      }
    }
    if (t.dataset.w !== w.title) t.firstChild.textContent = t.dataset.w = w.title;
    if (t.hidden === show) t.hidden = !show;
    if (show && (text || !t.lastChild.textContent)) t.lastChild.textContent = w === aim || (at !== w && Ship.alt > 20) ? fmtKm(far(w)) : '';
  }
}

let _c = null;
export function init(Q) {
  _c = new Q();
}

/* ----- the panel ----- */
export function panel(open, go, from = null, fly = true, steer = false) {
  const p = $('dest');
  p.hidden = !open;
  if (!open) return;
  const box = $('destRows');
  box.textContent = '';
  $('destTitle').textContent = steer ? 'Hit which world?' : fly ? 'Where to?' : 'Which world?';
  p.classList.toggle('pick', !fly || steer);
  for (const [d, w] of WORLDS.filter(
    w =>
      w !== from &&
      (w.far ? fly && !steer : (from && from.far) || (fly && !steer && Sys.star && !w.sys && !w.star && w === EARTH) || hereabouts(w)) &&
      !(w.sys && !Sys.star),
  )
    .map(w => [w.far ? 1e18 : hereabouts(w) || !Sys.star ? far(w) : 1e17, w])
    .sort((a, b) => a[0] - b[0])) {
    const row = document.createElement('div');
    row.className = 'drow';
    const n = document.createElement('div'),
      b = document.createElement('b'),
      s = document.createElement('span');
    b.textContent = w.title;
    s.textContent = w.far ? w.where : (from && from.far) || !hereabouts(w) ? 'back in the solar system' : fmtKm(d);
    n.append(b, s);
    row.append(n);
    for (const [k, label, note] of steer
      ? [['steer', 'Hit it', '']]
      : fly
        ? w.far || (from && from.far)
          ? [
              ['', '', ''],
              ['jump', 'Jump', 'seconds'],
            ]
          : !hereabouts(w)
            ? [
                ['', '', ''],
                ['jump', 'Jump', 'seconds'],
              ]
            : [
                ['fly', 'Fly', cruise(d)],
                ['jump', 'Jump', 'seconds'],
              ]
        : [['look', 'View', '']]) {
      if (!k) {
        row.append(document.createElement('span'));
        continue;
      }
      const q = document.createElement('button');
      q.dataset.go = k;
      q.append(label);
      if (note) {
        const i = document.createElement('i');
        i.textContent = note;
        q.append(i);
      }
      if (k !== 'fly') q.className = 'hot';
      q.onclick = () => {
        p.hidden = true;
        go(k, w);
      };
      row.append(q);
    }
    box.append(row);
    if (fly && !steer && (w.rings || w.belt)) box.append(ringRow(w, p, go));
  }
  if (fly && !steer && from && (from.rings || from.belt)) box.prepend(ringRow(from, p, go));
  if (fly && !steer && from && placesOf(from) && from.state.phase === 'alive') box.prepend(...placeRows(from, p, go));
}

/** places on the world one is at: one row that opens the list */
function placeRows(w, p, go) {
  const L = placesOf(w),
    rows = [],
    row = (title, note, label, hot, act) => {
      const r = document.createElement('div');
      r.className = 'drow';
      const n = document.createElement('div'),
        b = document.createElement('b'),
        s = document.createElement('span'),
        q = document.createElement('button');
      b.textContent = title;
      s.textContent = note;
      n.append(b, s);
      q.append(label);
      if (hot) q.className = 'hot';
      q.onclick = act;
      r.append(n, document.createElement('span'), q);
      return r;
    };
  const head = row(
    'Places on ' + w.the.replace('The', 'the'),
    w.name === 'earth'
      ? 'volcanoes, canyons, deserts, reefs'
      : L.slice(0, 3)
          .map(q => q.name)
          .join(', '),
    'Show',
    true,
    () => {
      const open = rows[0].hidden;
      for (const r of rows) r.hidden = !open;
      head.lastChild.textContent = open ? 'Hide' : 'Show';
    },
  );
  for (const q of L) {
    const r = row(q.name, (q.fire ? 'volcano: ' : '') + q.note, 'Fly', false, () => {
      p.hidden = true;
      go('place', w, q);
    });
    r.hidden = true;
    r.style.paddingLeft = '10px';
    rows.push(r);
  }
  return [head, ...rows];
}

function ringRow(w, p, go) {
  const row = document.createElement('div');
  row.className = 'drow';
  const n = document.createElement('div'),
    b = document.createElement('b'),
    s = document.createElement('span'),
    q = document.createElement('button'),
    i = document.createElement('i');
  b.textContent = w.belt ? 'Asteroid belt' : w.title + "'s rings";
  s.textContent = w.belt ? 'weave through, land, blast, throw' : 'fly among the ice';
  n.append(b, s);
  i.textContent = 'seconds';
  q.append('Jump', i);
  q.className = 'hot';
  q.onclick = () => {
    p.hidden = true;
    go('jump', w, w.belt ? 'belt' : 'rings');
  };
  row.append(n, document.createElement('span'), q);
  return row;
}

/** roughly how long the autopilot takes over a distance */
const cruise = d => {
  const v = d > 5e6 ? 270000 : 60000;
  return 'about ' + fmtSecs(d / v + (d > 5e6 ? 90 : 25));
};
