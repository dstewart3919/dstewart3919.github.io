/* Light from things that burn far away: a world that is on fire, breaking up or has just blown apart lights the
   worlds, moons, rings and ship around it in its own colour.
   One such light at a time, the strongest from where you are (Lamp slot 2, skyfall.js). It falls off with distance as
   light does, but is stronger than life: the true glow of a burning Earth on the Moon would hardly show. */
import * as THREE from 'three';
import { V3, eye, state, clamp } from '../engine/world.js';
import { up, hereabouts } from '../worlds/worlds.js';
import { Lamp } from '../air/skyfall.js';

export const since = new Map(); // seconds since each world blew apart
const _c = [1, 0.5, 0.2],
  _d = new V3();
export const Glare = { w: null, col: new V3(), at: new V3() };

export function update(dt) {
  Glare.w = null;
  for (const w of up()) {
    if (!hereabouts(w)) continue;
    const S = w.state;
    let g = since.get(w) || 0;
    g = S.phase === 'gone' ? g + dt : 0;
    since.set(w, g);
    const burn = S.phase === 'cut' ? 0.5 : Math.min(0.35, (w.Fire.burning || 0) * 0.7),
      k = S.phase === 'gone' ? 2.0 * Math.exp(-g / 5) + 0.55 * Math.exp(-g / 32) : S.phase === 'cracking' ? 0.35 + 0.75 * S.crack : burn;
    if (k < 0.02) continue;
    const d = eye.distanceTo(w.C);
    if (d < w.R * 1.5 || (S.phase === 'gone' && g > 150)) continue;
    const hot = S.phase === 'gone' ? Math.exp(-g / 6) : 0.2,
      fl = 0.93 + 0.07 * Math.sin(state.t * 7.3) * Math.sin(state.t * 4.1);
    _c[0] = 1;
    _c[1] = 0.4 + 0.32 * hot;
    _c[2] = 0.12 + 0.34 * hot;
    if (Lamp.far(w.C, k * fl * (55 * w.R) ** 2, w.R * 6, _c)) Glare.w = w;
  }
}

/** how much of it falls on a point (true km): the colour, and the way it comes from */
export function on(p, col, dir) {
  const P = Lamp.U.uLpP.value[2],
    C = Lamp.U.uLpC.value[2];
  if (C.z <= 0) {
    col.set(0, 0, 0);
    return 0;
  }
  dir.set(P.x + eye.x - p.x, P.y + eye.y - p.y, P.z + eye.z - p.z);
  const r2 = dir.lengthSq(),
    k = 1 / (r2 + P.w);
  dir.normalize();
  col.copy(C).multiplyScalar(k);
  const m = Math.max(col.x, col.y, col.z);
  if (m > 1.5) col.multiplyScalar(1.5 / m);
  return m;
}

void THREE;
void clamp;
void _d;
