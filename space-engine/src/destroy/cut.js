/* Cutting the planet up. Nothing here touches the page or three.js, so it runs in a worker (cut.worker.js), and on
   the main thread where workers are not allowed. The same input always gives the same pieces either way. */
import { R } from '../engine/num.js';

let Deform = null; // the damage record of the world being cut
export const useDamage = D => {
  Deform = D;
};
import { real } from './jag.js';
import { STRIDE, makeShape, fracture, pickSites } from '../vendor/rock-smasher/js/rock.js';

const AMP = 0.085,
  FREQ = 2.2,
  RIM = 0.032;
const rough = [3, 57, 211].map(
  seed => makeShape({ form: 'boulder', seed, facets: 0, cut: 0, sharp: 1, lumps: 1, rough: 1, elong: 0, flat: 0 }).radius,
);

const OFF = [
  [0, 0, 0],
  [7.3, 1.9, 4.4],
  [2.6, 8.1, 5.7],
];

const _s = { cut: 0, rim: 0, burn: 0, r: 0 },
  _g = [0, 0, 0];

/** how far the ground stands out over the ball in a direction, as a share of the radius: 0 for every world but the
    comet */
function stands(x, y, z) {
  const S = Deform.shape;
  if (!S) return 0;
  const u = (Math.atan2(y, x) / (2 * Math.PI) + 0.5) * S.w - 0.5,
    v = Math.min(S.h - 1.001, Math.max(0, (0.5 - Math.asin(Math.max(-1, Math.min(1, z))) / Math.PI) * S.h - 0.5)),
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j,
    p = (((i % S.w) + S.w) % S.w) + j * S.w,
    q = ((((i + 1) % S.w) + S.w) % S.w) + j * S.w,
    g = S.g;
  return (g[p] * (1 - a) + g[q] * a) * (1 - b) + (g[p + S.w] * (1 - a) + g[q + S.w] * a) * b;
}

/** which way that ground faces */
function facing(n, tall) {
  const [x, y, z] = n,
    l = Math.hypot(x, y) || 1e-6,
    e = 0.012,
    ax = -y / l,
    ay = x / l,
    bx = -z * ay,
    by = z * ax,
    bz = x * ay - y * ax,
    at = (p, q) => {
      const X = x + ax * p + bx * q,
        Y = y + ay * p + by * q,
        Z = z + bz * q,
        m = Math.hypot(X, Y, Z);
      return stands(X / m, Y / m, Z / m);
    },
    k = 1 / (2 * e * tall),
    da = (at(e, 0) - at(-e, 0)) * k,
    db = (at(0, e) - at(0, -e)) * k,
    N = [x - ax * da - bx * db, y - ay * da - by * db, z - bz * db],
    m = Math.hypot(N[0], N[1], N[2]);
  return [N[0] / m, N[1] / m, N[2] / m];
}

/* One point of the planet, as it is at the end. A point is known by where it sat in the whole planet (x,y,z, in planet
   radii); everything else follows from that alone, so faces that share a point share its position:
   - the break lines are bent (jag.js): x,y,z is where it sits in the straight-edged space the cuts are made in, g
     where it really is
   - ground that was dug away is gone: the point is lowered to the floor of the hole (the same record the terrain uses)
   - inside the planet, and on dug ground, the rock generator's surface field pushes it about. */
function makePoint(x, y, z) {
  let l = Math.hypot(x, y, z) || 1e-6;
  let ux = x / l,
    uy = y / l,
    uz = z / l;
  if (l > 0.99) l = 1; // on the surface: round, not the flat facets of the ball it was cut from
  const px = ux * l,
    py = uy * l,
    pz = uz * l;
  real(ux, uy, uz, l, _g);
  ux = _g[0];
  uy = _g[1];
  uz = _g[2];
  Deform.sample(ux, uy, uz, _s);
  const tall = 1 + stands(ux, uy, uz), // the comet: drawn out from the ball to its true outline
    cut = _s.cut / R,
    floor = Math.max(0.03, 1 + (_s.rim / R - cut) / tall),
    top = l >= floor,
    r = l === 1 ? floor : Math.min(l, floor);
  const qx = ux * r,
    qy = uy * r,
    qz = uz * r,
    d = 1 - l;
  let w = Math.min(1, Math.max(0, d / 0.07));
  w = w * w * (3 - 2 * w);
  let g = Math.min(1, cut / 0.06);
  w = Math.max(w * (1 - g), top ? g * 0.35 : w);
  const p = { x: px, y: py, z: pz, g: [ux, uy, uz], rim: false, l, cut, burn: _s.burn, top, tall, q: [qx, qy, qz], v: [qx, qy, qz] };
  if (w > 0)
    for (let i = 0; i < 3; i++) p.v[i] += AMP * w * (rough[i](qx * FREQ + OFF[i][0], qy * FREQ + OFF[i][1], qz * FREQ + OFF[i][2]) - 1);
  if (tall !== 1) for (let i = 0; i < 3; i++) p.v[i] *= tall;
  return p;
}

/** rock-smasher soup -> render arrays, positions in km about the piece's middle. Null if nothing is left of it. */
export function jagged(part, EDGE, FINE) {
  const S = part.soup,
    seen = new Map(),
    key = v => Math.round(v * 8192);
  const point = (x, y, z) => {
    const k = key(x) + ',' + key(y) + ',' + key(z);
    let p = seen.get(k);
    if (!p) {
      p = makePoint(x, y, z);
      p.id = seen.size;
      seen.set(k, p);
    }
    return p;
  };
  const mids = new Map(),
    split = (a, b) => {
      // the middle of an edge if it needs one, else null. Decided by the edge alone, so both faces on it agree
      const k = a.id < b.id ? a.id * 1048576 + b.id : b.id * 1048576 + a.id;
      let m = mids.get(k);
      if (m !== undefined) return m;
      const L = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      m = null;
      if (a.rim && b.rim) {
        if (L > RIM) {
          const x = a.x + b.x,
            y = a.y + b.y,
            z = a.z + b.z,
            n = Math.hypot(x, y, z);
          m = point(x / n, y / n, z / n);
          m.rim = true;
        }
      } // the edge of a break needs enough points to show its teeth; the rest of the piece does not
      else if (L > FINE) {
        const c = point((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        if (L > EDGE) m = c;
        else if (a.l > 0.9 || b.l > 0.9) {
          const hi = Math.max(a.cut, b.cut, c.cut),
            lo = Math.min(a.cut, b.cut, c.cut);
          if (hi - lo > 0.02 || Math.abs(c.tall * 2 - a.tall - b.tall) > 0.1) m = c;
        }
      }
      if (m && (m === a || m === b)) m = null;
      mids.set(k, m);
      return m;
    };
  for (let t = 0; t < part.nTri; t++) {
    const o = t * 3 * STRIDE;
    if (S[o + 8] >= 0.5 && S[o + STRIDE + 8] >= 0.5 && S[o + 2 * STRIDE + 8] >= 0.5)
      for (let k = 0; k < 3; k++) {
        const p = o + k * STRIDE,
          q = point(S[p + 9], S[p + 10], S[p + 11]);
        if (q.l === 1) q.rim = true;
      }
  } // where a cut face meets the ground
  const out = [],
    len = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
  const divide = (a, b, c, skin, depth) => {
    const ab = depth > 14 ? null : split(a, b),
      bc = depth > 14 ? null : split(b, c),
      ca = depth > 14 ? null : split(c, a),
      l1 = ab ? len(a, b) : -1,
      l2 = bc ? len(b, c) : -1,
      l3 = ca ? len(c, a) : -1,
      m = Math.max(l1, l2, l3);
    if (m < 0) {
      out.push(a, b, c, skin);
      return;
    }
    if (m === l1) {
      divide(a, ab, c, skin, depth + 1);
      divide(ab, b, c, skin, depth + 1);
    } else if (m === l2) {
      divide(a, b, bc, skin, depth + 1);
      divide(a, bc, c, skin, depth + 1);
    } else {
      divide(a, b, ca, skin, depth + 1);
      divide(ca, b, c, skin, depth + 1);
    }
  };
  for (let t = 0; t < part.nTri; t++) {
    const o = t * 3 * STRIDE,
      v = k => {
        const p = o + k * STRIDE;
        return point(S[p + 9], S[p + 10], S[p + 11]);
      },
      skin = !(S[o + 8] >= 0.5 && S[o + STRIDE + 8] >= 0.5 && S[o + 2 * STRIDE + 8] >= 0.5);
    divide(v(0), v(1), v(2), skin, 0);
  }
  const n0 = (out.length / 4) * 3;
  let pos = new Float32Array(n0 * 3),
    nrm = new Float32Array(n0 * 3),
    q = new Float32Array(n0 * 3),
    skin = new Float32Array(n0),
    burn = new Float32Array(n0),
    tall = new Float32Array(n0),
    n = 0,
    vol = 0;
  for (let i = 0; i < out.length; i += 4) {
    const T = [out[i], out[i + 1], out[i + 2]],
      isSkin = out[i + 3],
      [a, b, d] = [T[0].v, T[1].v, T[2].v];
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = d[0] - a[0],
      vy = d[1] - a[1],
      vz = d[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-8) continue; // flattened away when the ground above it went
    vol += (a[0] * nx + a[1] * ny + a[2] * nz) / 6;
    nx /= l;
    ny /= l;
    nz /= l;
    for (const p of T) {
      pos.set(p.v, n * 3);
      q.set(p.q, n * 3);
      const smooth = isSkin && p.cut < 0.0008;
      if (smooth) nrm.set(p.tall === 1 ? p.g : (p.n = p.n || facing(p.g, p.tall)), n * 3);
      else nrm.set([nx, ny, nz], n * 3);
      skin[n] = isSkin ? 1 + p.cut : 0;
      burn[n] = p.burn;
      tall[n] = p.tall;
      n++;
    }
  }
  if (n < 12 || Math.abs(vol) < 2e-5) return null;
  pos = pos.slice(0, n * 3);
  nrm = nrm.slice(0, n * 3);
  q = q.slice(0, n * 3);
  skin = skin.slice(0, n);
  burn = burn.slice(0, n);
  tall = tall.slice(0, n);
  const c = { x: 0, y: 0, z: 0 },
    rest = { x: 0, y: 0, z: 0 };
  for (let v = 0; v < n; v++) {
    c.x += pos[v * 3] / n;
    c.y += pos[v * 3 + 1] / n;
    c.z += pos[v * 3 + 2] / n;
    rest.x += q[v * 3] / n;
    rest.y += q[v * 3 + 1] / n;
    rest.z += q[v * 3 + 2] / n;
  }
  const uv = new Float32Array(n * 2),
    uC = Math.atan2(q[1], q[0]) / (2 * Math.PI) + 0.5;
  for (let v = 0; v < n; v++) {
    const x = q[v * 3],
      y = q[v * 3 + 1],
      z = q[v * 3 + 2];
    let u = Math.atan2(y, x) / (2 * Math.PI) + 0.5;
    if (u - uC > 0.5) u -= 1;
    else if (uC - u > 0.5) u += 1;
    uv[v * 2] = u;
    uv[v * 2 + 1] = Math.asin(Math.max(-1, Math.min(1, z / (Math.hypot(x, y, z) || 1)))) / Math.PI + 0.5;
  }
  let rad = 0;
  for (let v = 0; v < n; v++) {
    const x = (pos[v * 3] - c.x) * R,
      y = (pos[v * 3 + 1] - c.y) * R,
      z = (pos[v * 3 + 2] - c.z) * R;
    pos[v * 3] = x;
    pos[v * 3 + 1] = y;
    pos[v * 3 + 2] = z;
    rad = Math.max(rad, x * x + y * y + z * z);
  }
  return { nv: n, pos, nrm, q, skin, burn, tall, uv, c, rest, rad: Math.sqrt(rad) };
}

/** the first break: which sites, which pieces, and where each piece will break again. o: { soup, nTri, hit, seed, n1,
    n2, per } */
export function plan(o) {
  const whole = { soup: o.soup, nTri: o.nTri },
    sites = pickSites(whole, [0, 0, 0], o.hit, o.n1, o.seed, 0.55),
    kids = [];
  const parts = fracture(whole, sites).map((part, i) => {
    const c = [0, 0, 0],
      nv = part.nTri * 3;
    for (let v = 0; v < nv; v++) for (let k = 0; k < 3; k++) c[k] += part.soup[v * STRIDE + k] / nv;
    let own = 0,
      best = 1e9;
    sites.forEach((q, j) => {
      const d = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]);
      if (d < best) {
        best = d;
        own = j;
      }
    }); // a cell's middle is nearest its own site
    const kidSites = part.nTri > 30 ? pickSites(part, c, [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5], o.per, o.seed + 17 * (i + 1), 0.5) : [];
    kidSites.forEach(q => {
      if (kids.length < o.n2) kids.push([q[0], q[1], q[2], own]);
    });
    return { soup: part.soup, nTri: part.nTri, kidSites };
  });
  return { sites, kids, parts };
}

/** break one piece: its parts, ready to draw. It cracks from the side that faced the blast. o: { soup, nTri, c,
    kidSites, edge, fine } */
export function split(o) {
  const part = { soup: o.soup, nTri: o.nTri },
    sites =
      o.kidSites && o.kidSites.length > 1
        ? o.kidSites
        : pickSites(
            part,
            o.c,
            o.c.map(v => v * 0.5),
            4,
            7 + o.nTri,
            0.5,
          );
  const parts = fracture(part, sites);
  if (parts.length < 2) return [];
  return parts.map(p => ({ soup: p.soup, nTri: p.nTri, jag: jagged(p, o.edge, o.fine) })).filter(p => p.jag);
}

/** draw-ready arrays for a list of pieces */
export const build = o => o.parts.map(p => jagged(p, o.edge, o.fine));
export const JOBS = { plan, split, build };
