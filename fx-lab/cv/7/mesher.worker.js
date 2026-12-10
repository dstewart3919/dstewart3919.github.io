const __cvBase=d=>new URL("../".repeat(1)+d+"/",self.location.href).href; const __packs=new Map(); const fetch=async(u,o)=>{ let url=u instanceof URL?u.href:(u&&u.url)||u; if(typeof url==="string"){ const abs=new URL(url,self.location.href).href, m=new RegExp("/cv/(([^/?#]+)/[^?#]*)").exec(abs); if(m){ const base=abs.slice(0,m.index)+"/cv/"; let p=__packs.get(m[2]); if(!p){ p=self.fetch(base+m[2]+".pack.json").then(r=>r.ok?r.json():{}).catch(()=>({})); __packs.set(m[2],p); } const e=(await p)[decodeURIComponent(m[1])]; if(e){ const b=atob(e.slice(2)), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return e[0]==="z"?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))):new Response(a); } } } return self.fetch(u,o); };

// ../src_cv/cv/7/shapes/parametric.js
var TAU = Math.PI * 2;
var FIT = 0.9;
var lerp = (a, b, t) => a + (b - a) * t;
var pick = (rand, list) => list[Math.floor(rand() * list.length) % list.length];
var range = (rand, a, b) => a + (b - a) * rand();
function paramExtent(fn, [u0, u1], [v0, v1], clip = null) {
  let r = 0;
  const pts = [];
  for (let j = 0; j <= 40; j++)
    for (let i = 0; i <= 40; i++) {
      const u = lerp(u0, u1, i / 40), v = lerp(v0, v1, j / 40);
      const p = clip && clip(u, v) >= 0 ? null : fn(u, v);
      if (p && isFinite(p[0] + p[1] + p[2])) pts.push(p);
    }
  const c = [0, 1, 2].map((k) => (Math.min(...pts.map((p) => p[k])) + Math.max(...pts.map((p) => p[k]))) / 2);
  for (const p of pts) r = Math.max(r, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]));
  return r || 1;
}
function randomWarp(rand, strength = 1) {
  const w = { twist: 0, bend: 0, wave: 0, freq: 0, phase: [0, 0, 0], axis: [0, 0, 1] };
  if (rand() < 0.6) w.twist = range(rand, -1.6, 1.6) * strength;
  if (rand() < 0.45) w.bend = range(rand, -0.8, 0.8) * strength;
  if (rand() < 0.5) {
    w.wave = range(rand, 0.03, 0.07) * strength;
    w.freq = range(rand, 2.5, 4.5);
    w.phase = [rand() * TAU, rand() * TAU, rand() * TAU];
  }
  const th = rand() * TAU, ph = Math.acos(range(rand, -1, 1));
  w.axis = [Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), Math.cos(ph)];
  return w;
}
function warp(T, w) {
  if (!w || !w.twist && !w.bend && !w.wave) return T;
  const [ax, ay, az] = w.axis;
  let e1 = Math.abs(ax) < 0.9 ? [0, az, -ay] : [-az, 0, ax];
  const l1 = Math.hypot(...e1);
  e1 = e1.map((v) => v / l1);
  const e2 = [ay * e1[2] - az * e1[1], az * e1[0] - ax * e1[2], ax * e1[1] - ay * e1[0]];
  for (let i = 0; i < T.length; i += 3) {
    const x = T[i], y = T[i + 1], z = T[i + 2];
    let p = x * e1[0] + y * e1[1] + z * e1[2], q = x * e2[0] + y * e2[1] + z * e2[2], h = x * ax + y * ay + z * az;
    if (w.twist) {
      const a = w.twist * h, c = Math.cos(a), s = Math.sin(a);
      [p, q] = [c * p - s * q, s * p + c * q];
    }
    if (w.bend) {
      const k = w.bend, a = k * h, c = Math.cos(a), s = Math.sin(a);
      const r = 1 / k - p;
      [p, h] = [1 / k - r * c, r * s];
    }
    if (w.wave) {
      const f = w.freq, [a, b, d] = w.phase;
      const dp = Math.sin(f * q + a) * Math.cos(f * h + b), dq = Math.sin(f * h + b) * Math.cos(f * p + d), dh = Math.sin(f * p + d) * Math.cos(f * q + a);
      p += w.wave * dp;
      q += w.wave * dq;
      h += w.wave * dh;
    }
    T[i] = p * e1[0] + q * e2[0] + h * ax;
    T[i + 1] = p * e1[1] + q * e2[1] + h * ay;
    T[i + 2] = p * e1[2] + q * e2[2] + h * az;
  }
  return T;
}
function boyPt(phi, rho) {
  const wr = rho * Math.cos(phi), wi = rho * Math.sin(phi);
  const mul = (ar, ai, br, bi) => [ar * br - ai * bi, ar * bi + ai * br];
  const div = (ar, ai, br, bi) => {
    const d = br * br + bi * bi;
    return [(ar * br + ai * bi) / d, (ai * br - ar * bi) / d];
  };
  const [w2r, w2i] = mul(wr, wi, wr, wi);
  const [w3r, w3i] = mul(w2r, w2i, wr, wi);
  const [w4r, w4i] = mul(w3r, w3i, wr, wi);
  const [w6r, w6i] = mul(w3r, w3i, w3r, w3i);
  const S5 = Math.sqrt(5);
  const Dr = w6r + S5 * w3r - 1, Di = w6i + S5 * w3i;
  const [n1r, n1i] = mul(wr, wi, 1 - w4r, -w4i);
  const [n2r, n2i] = mul(wr, wi, 1 + w4r, w4i);
  const g1 = -1.5 * div(n1r, n1i, Dr, Di)[1];
  const g2 = -1.5 * div(n2r, n2i, Dr, Di)[0];
  const g3 = div(1 + w6r, w6i, Dr, Di)[1] - 0.5;
  const g = g1 * g1 + g2 * g2 + g3 * g3;
  return [g1 / g, g2 / g, g3 / g];
}
function kleinBottle(u, v, neck, fat) {
  const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v);
  const c2 = cu * cu, c3 = c2 * cu, c4 = c2 * c2, c5 = c4 * cu, c6 = c4 * c2, c7 = c6 * cu;
  const k = (3 + fat + 5 * cu * su) / (3 + 5 * cu * su);
  const x = -2 / 15 * cu * (3 * cv * k - 30 * su + 90 * c4 * su - 60 * c6 * su + 5 * cu * cv * su * k);
  const y = -1 / 15 * su * ((3 * cv - 3 * c2 * cv - 48 * c4 * cv + 48 * c6 * cv + 5 * cu * cv * su - 5 * c3 * cv * su - 80 * c5 * cv * su + 80 * c7 * cv * su) * k - 60 * su);
  const z = 2 / 15 * (3 + fat + 5 * cu * su) * sv * neck;
  return [x, y, z];
}
function romanPt(u, v) {
  const sx = Math.cos(u) * Math.sin(v), sy = Math.sin(u) * Math.sin(v), sz = Math.cos(v);
  return [sy * sz, sz * sx, sx * sy];
}
function crosscapPt(u, v) {
  const s2 = Math.sin(2 * v);
  return [Math.cos(u) * s2, Math.sin(u) * s2, Math.cos(v) ** 2 - Math.cos(u) ** 2 * Math.sin(v) ** 2];
}
function enneperN(r, t, n) {
  const m = 2 * n + 1;
  const zr = r * Math.cos(t), zi = r * Math.sin(t);
  const rm = Math.pow(r, m), am = m * t, rn = Math.pow(r, n + 1), an = (n + 1) * t;
  const wr = rm * Math.cos(am) / m, wi = rm * Math.sin(am) / m;
  return [zr - wr, -(zi + wi), 2 * rn / (n + 1) * Math.cos(an)];
}
function associatePt(u, v, th) {
  const c = Math.cos(th), s = Math.sin(th);
  return [c * Math.cosh(v) * Math.cos(u) + s * Math.sinh(v) * Math.sin(u), c * Math.cosh(v) * Math.sin(u) - s * Math.sinh(v) * Math.cos(u), c * v + s * u];
}
var G2 = 189.072772;
var E1 = 6.87519;
var NTERM = 42;
var COSTA_A = (() => {
  const a = new Array(NTERM + 1).fill(0);
  a[1] = G2 / 20;
  for (let k = 3; k <= NTERM; k++) {
    let s = 0;
    for (let m = 1; m <= k - 2; m++) s += a[m] * a[k - 1 - m];
    a[k] = 3 / ((2 * k + 3) * (k - 2)) * s;
  }
  return a;
})();
function weier(zr, zi) {
  const m = Math.round(zr), n = Math.round(zi);
  const x = zr - m, y = zi - n;
  const z2r = x * x - y * y, z2i = 2 * x * y;
  const d2 = z2r * z2r + z2i * z2i;
  let pr = z2r / d2, pi = -z2i / d2;
  const d1 = x * x + y * y;
  let zetR = x / d1, zetI = -y / d1;
  let pwr = 1, pwi = 0;
  for (let k = 1; k <= NTERM; k++) {
    const nr = pwr * z2r - pwi * z2i, ni = pwr * z2i + pwi * z2r;
    pwr = nr;
    pwi = ni;
    const ak = COSTA_A[k];
    if (ak !== 0) {
      pr += ak * pwr;
      pi += ak * pwi;
      const f = ak / (2 * k + 1);
      zetR -= f * (pwr * x - pwi * y);
      zetI -= f * (pwr * y + pwi * x);
    }
  }
  return [pr, pi, zetR + m * Math.PI, zetI - n * Math.PI];
}
function costaPt(u, v) {
  const pi = Math.PI, pe = pi / (2 * E1), c0 = pi * pi / (4 * E1);
  const a = weier(u, v), b = weier(u - 0.5, v), c = weier(u, v - 0.5);
  const x = 0.5 * (-a[2] + pi * u + c0 + pe * (b[2] - c[2]));
  const y = 0.5 * (a[3] + pi * v + c0 + pe * (b[3] - c[3]));
  const num = Math.hypot(a[0] - E1, a[1]), den = Math.hypot(a[0] + E1, a[1]);
  return [x, y, 0.25 * Math.sqrt(2 * pi) * Math.log(num / (den || 1e-9))];
}
function costaClip(clip, planarClip) {
  const planar = [[0, 0], [1, 0], [0, 1], [1, 1]], catenoidal = [[0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5]];
  const near = (u, v, ends) => Math.min(...ends.map(([a, b]) => Math.hypot(u - a, v - b)));
  return (u, v) => Math.max(planarClip - near(u, v, planar), clip - near(u, v, catenoidal));
}
function seashellPt(t, u, p) {
  const g = Math.exp(p.growth * t);
  const ct = Math.cos(t), st = Math.sin(t);
  const rib = 1 + p.rib * Math.pow(Math.abs(Math.sin(p.ribs * t * 0.5)), 6);
  const rad = p.tube * g * rib * (1 + p.flare * Math.cos(u) ** 2);
  const cu = Math.cos(u);
  return [g * ct + rad * cu * ct, g * st + rad * cu * st, -p.cone * g + rad * p.ell * Math.sin(u)];
}
function superFormula(phi, a, b, m, n1, n2, n3) {
  const s = Math.pow(Math.abs(Math.cos(m * phi / 4) / a), n2) + Math.pow(Math.abs(Math.sin(m * phi / 4) / b), n3);
  return s === 0 ? 0 : Math.pow(s, -1 / n1);
}
function supershapePt(theta, phi, A, B) {
  const r1 = superFormula(theta, 1, 1, A.m, A.n1, A.n2, A.n3);
  const r2 = superFormula(phi, 1, 1, B.m, B.n1, B.n2, B.n3);
  return [r1 * Math.cos(theta) * r2 * Math.cos(phi), r1 * Math.sin(theta) * r2 * Math.cos(phi), r2 * Math.sin(phi)];
}
var reSqrt = (a, b) => Math.sqrt(Math.max(0, (Math.hypot(a, b) + a) * 0.5));
var W = (rand, s = 1) => rand() < 0.75 ? randomWarp(rand, s) : null;
var sheet = (parts, w, rails = null) => ({ kind: "sheet", parts, rails, deform: w ? (T) => warp(T, w) : null });
var patch = (fn, u, v, clip = null, split = null) => ({ fn, u, v, clip, split });
var CATALOGUE = [
  {
    id: "boy",
    name: "Boy's surface",
    family: "parametric",
    kind: "sheet",
    random: (rand) => ({ rho: range(rand, 0.92, 1), warp: W(rand, 0.8) }),
    build: (p) => sheet([patch(boyPt, [0, TAU], [0, p.rho])], p.warp)
  },
  {
    id: "klein-bottle",
    name: "Klein bottle",
    family: "parametric",
    kind: "sheet",
    cells: 0.8,
    random: (rand) => ({ neck: range(rand, 0.85, 1.2), fat: range(rand, 0.8, 1.6), warp: W(rand, 0.6) }),
    build: (p) => sheet([patch((u, v) => kleinBottle(u, v, p.neck, p.fat), [0, Math.PI], [0, TAU])], p.warp)
  },
  {
    id: "roman",
    name: "Roman surface",
    family: "parametric",
    kind: "sheet",
    cells: 0.8,
    random: (rand) => ({ squash: range(rand, 0.75, 1.25), warp: W(rand, 1) }),
    build: (p) => sheet([patch((u, v) => romanPt(u, v).map((c, i) => i === 2 ? c * p.squash : c), [0, TAU], [0, Math.PI / 2])], p.warp)
  },
  {
    id: "crosscap",
    name: "Cross-cap",
    family: "parametric",
    kind: "sheet",
    random: (rand) => ({ height: range(rand, 0.8, 1.4), warp: W(rand, 1) }),
    build: (p) => sheet([patch((u, v) => crosscapPt(u, v).map((c, i) => i === 2 ? c * p.height : c), [0, TAU], [0, Math.PI / 2])], p.warp)
  },
  {
    id: "enneper",
    name: "Enneper surface",
    family: "parametric",
    kind: "sheet",
    random: (rand) => {
      const n = pick(rand, [1, 2, 2, 3, 3, 4]);
      return { n, R: range(rand, 1.05, 1.3) * [0, 1.5, 1.22, 1.13, 1.09][n], warp: W(rand, 0.7) };
    },
    build: (p) => sheet([patch((r, t) => enneperN(r, t, p.n), [0, p.R], [0, TAU])], p.warp)
  },
  {
    id: "costa",
    name: "Costa surface",
    family: "parametric",
    kind: "sheet",
    random: (rand) => ({ clip: range(rand, 0.05, 0.09), planar: range(rand, 0.13, 0.2), warp: W(rand, 0.6) }),
    build: (p) => sheet([patch(costaPt, [0, 1], [0, 1], costaClip(p.clip, p.planar))], p.warp)
  },
  {
    id: "scherk-saddles",
    name: "Scherk saddles",
    family: "parametric",
    kind: "sheet",
    random: (rand) => ({ cells: range(rand, 1.3, 1.7), height: range(rand, 2.5, 3.5), warp: W(rand, 0.8) }),
    build: (p) => {
      const R = p.cells * Math.PI, H = p.height;
      const f = (x, y, z) => Math.exp(z / 2) * Math.cos(x) - Math.exp(-z / 2) * Math.cos(y);
      const clip = (x, y, z) => Math.max(x * x + y * y + z * z * 1.6 - R * R, (Math.abs(z) - H) * 2 * R);
      return { kind: "sheet", implicit: { f, lo: [-R, -R, -H], hi: [R, R, H], clip }, deform: p.warp ? (T) => warp(T, p.warp) : null };
    }
  },
  {
    id: "associate",
    name: "Catenoid–helicoid",
    family: "parametric",
    kind: "sheet",
    random: (rand) => ({ theta: range(rand, 0.35, 1.25), turns: range(rand, 1.2, 2), v: range(rand, 1.1, 1.5), warp: W(rand, 0.6) }),
    build: (p) => sheet([patch((u, v) => associatePt(u, v, p.theta), [0, TAU * p.turns], [-p.v, p.v])], p.warp)
  },
  {
    id: "seashell",
    name: "Seashell",
    family: "parametric",
    kind: "sheet",
    random: (rand) => ({
      turns: range(rand, 2.6, 4.2),
      growth: range(rand, 0.16, 0.28),
      tube: range(rand, 0.35, 0.6),
      cone: rand() < 0.35 ? range(rand, 0, 0.25) : range(rand, 0.6, 1.6),
      ell: range(rand, 0.8, 1.4),
      rib: rand() < 0.6 ? range(rand, 0.06, 0.16) : 0,
      ribs: Math.round(range(rand, 6, 14)),
      flare: range(rand, 0, 0.25),
      warp: rand() < 0.4 ? randomWarp(rand, 0.4) : null
    }),
    build: (p) => {
      const T1 = p.turns * TAU, fn = (t, u) => seashellPt(t, u, p);
      const s = FIT / paramExtent(fn, [T1 - TAU, T1], [0, TAU]);
      const t0 = Math.max(0, Math.log(0.06 / (p.tube * s)) / p.growth);
      return sheet([patch(fn, [t0, T1], [0, TAU])], p.warp);
    }
  },
  {
    id: "supershape",
    name: "Supershape",
    family: "parametric",
    kind: "sheet",
    random: (rand) => {
      const A = { m: pick(rand, [5, 6, 7, 8, 9]), n1: range(rand, 0.32, 0.6), n2: range(rand, 0.6, 1.8), n3: range(rand, 0.6, 1.8) };
      const B = { m: pick(rand, [3, 4, 5, 6]), n1: range(rand, 0.35, 0.9), n2: range(rand, 0.5, 2.2), n3: range(rand, 0.5, 2.2) };
      return { A, B, warp: W(rand, 0.6) };
    },
    // Fewer cells, so the spikes still read once it has opened.
    cells: 0.7,
    build: (p) => sheet([patch((t, f) => supershapePt(t, f, p.A, p.B), [-Math.PI, Math.PI], [-Math.PI / 2, Math.PI / 2])], p.warp)
  },
  {
    id: "riemann",
    name: "Riemann surface",
    family: "parametric",
    kind: "sheet",
    random: (rand) => ({ n: pick(rand, [2, 3, 3, 4]), R: range(rand, 1, 1.4), ht: range(rand, 0.7, 1.1), warp: W(rand, 0.7) }),
    build: (p) => {
      const fn = (r, th) => [r * Math.cos(th), r * Math.sin(th), p.ht * 1.1 * Math.pow(Math.max(r, 0), 1 / p.n) * Math.cos(th / p.n) * p.R];
      return sheet([patch(fn, [0, p.R], [0, TAU * p.n])], p.warp);
    }
  },
  {
    id: "riemann-elliptic",
    name: "Two-sheeted Riemann surface",
    family: "parametric",
    kind: "sheet",
    random: (rand) => ({ P: pick(rand, ["z3-z", "z3-1", "z4-1", "z2-1"]), ht: range(rand, 0.6, 1), warp: W(rand, 0.7) }),
    build: (p) => {
      const evalP = (x, y) => {
        const z2 = [x * x - y * y, 2 * x * y];
        const z3 = [z2[0] * x - z2[1] * y, z2[0] * y + z2[1] * x];
        const z4 = [z2[0] * z2[0] - z2[1] * z2[1], 2 * z2[0] * z2[1]];
        return { "z2-1": [z2[0] - 1, z2[1]], "z3-z": [z3[0] - x, z3[1] - y], "z3-1": [z3[0] - 1, z3[1]], "z4-1": [z4[0] - 1, z4[1]] }[p.P];
      };
      const E = 1.6;
      let peak = 0;
      for (let i = 0; i <= 32; i++) for (let j = 0; j <= 32; j++) {
        const x = -E + 2 * E * i / 32, y = -E + 2 * E * j / 32;
        if (x * x + y * y > E * E) continue;
        const P = evalP(x, y);
        peak = Math.max(peak, reSqrt(P[0], P[1]));
      }
      const hs = p.ht * 0.8 * E / peak;
      const part = (s) => patch((r, th) => {
        const x = r * Math.cos(th), y = r * Math.sin(th), P = evalP(x, y);
        return [x, y, s * reSqrt(P[0], P[1]) * hs];
      }, [0, E], [0.3, 0.3 + TAU], null, (r, th) => evalP(r * Math.cos(th), r * Math.sin(th))[1]);
      return sheet([part(1), part(-1)], p.warp);
    }
  }
];
var SHAPES = CATALOGUE;

// ../src_cv/cv/7/shapes/warped.js
var TAU2 = Math.PI * 2;
var range2 = (rand, a, b) => a + (b - a) * rand();
var pick2 = (rand, list) => list[Math.floor(rand() * list.length) % list.length];
var chance = (rand, p) => rand() < p;
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * h * k * (1 / 6);
}
function randomWarp2(rand, { twist = 1, bend = 0.5, noise = 1 } = {}) {
  const waves = [];
  const amp = chance(rand, 0.5 * noise) ? range2(rand, 0.03, 0.07) : 0;
  if (amp) {
    for (let i = 0; i < 6; i++) {
      const u = range2(rand, -1, 1), t = range2(rand, 0, TAU2), s = Math.sqrt(1 - u * u);
      waves.push({ d: [s * Math.cos(t), s * Math.sin(t), u], axis: i % 3, f: range2(rand, 1.4, 3.2), ph: range2(rand, 0, TAU2), a: amp * range2(rand, 0.6, 1) / (1 + (i >> 2)) });
    }
  }
  return {
    twist: chance(rand, 0.6 * twist) ? range2(rand, -1.6, 1.6) : 0,
    bend: chance(rand, 0.5 * bend) ? range2(rand, -0.7, 0.7) : 0,
    waves
  };
}
var isWarped = (w) => w && (w.twist || w.bend || w.waves.length);
function warpPoint(w, x, y, z) {
  const { twist, bend, waves } = w;
  if (twist) {
    const a = twist * y, c = Math.cos(a), s = Math.sin(a);
    const nx = c * x - s * z;
    z = s * x + c * z;
    x = nx;
  }
  if (bend) {
    const a = bend * x, c = Math.cos(a), s = Math.sin(a);
    const nx = c * x - s * y;
    y = s * x + c * y;
    x = nx;
  }
  if (waves.length) {
    const q = [x, y, z];
    for (const v of waves) q[v.axis] += v.a * Math.sin(v.f * (v.d[0] * x + v.d[1] * y + v.d[2] * z) + v.ph);
    [x, y, z] = q;
  }
  return [x, y, z];
}
function applyWarp(w, f) {
  if (!isWarped(w)) return f;
  return (x, y, z) => f(...warpPoint(w, x, y, z));
}
function unwarp(w, q) {
  if (!isWarped(w)) return q;
  const a = -w.twist * q[1], c = Math.cos(a), s = Math.sin(a);
  let p = [c * q[0] - s * q[2], q[1], s * q[0] + c * q[2]];
  const e = 1e-4;
  for (let it = 0; it < 12; it++) {
    const f = warpPoint(w, ...p), r = [q[0] - f[0], q[1] - f[1], q[2] - f[2]];
    if (Math.hypot(...r) < 1e-6) break;
    const J = [0, 1, 2].map((k) => {
      const d = p.slice();
      d[k] += e;
      const g = warpPoint(w, ...d);
      return [(g[0] - f[0]) / e, (g[1] - f[1]) / e, (g[2] - f[2]) / e];
    });
    const det = (A, B, C) => A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0]);
    const D = det(J[0], J[1], J[2]);
    if (Math.abs(D) < 1e-9) break;
    p = [p[0] + det(r, J[1], J[2]) / D, p[1] + det(J[0], r, J[2]) / D, p[2] + det(J[0], J[1], r) / D];
  }
  return p;
}
function catmull(V, s, k, out2, d1, d2) {
  const n = V.length, i = Math.floor(s), t = s - i;
  const a = V[((i - 1) % n + n) % n], b = V[(i % n + n) % n], c = V[((i + 1) % n + n) % n], d = V[((i + 2) % n + n) % n];
  const t2 = t * t, t3 = t2 * t;
  for (let j = 0; j < k; j++) {
    const p0 = a[j], p1 = b[j], p2 = c[j], p3 = d[j];
    const A = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3, B = p0 - 2.5 * p1 + 2 * p2 - 0.5 * p3, C = -0.5 * p0 + 0.5 * p2;
    out2[j] = A * t3 + B * t2 + C * t + p1;
    if (d1) d1[j] = 3 * A * t2 + 2 * B * t + C;
    if (d2) d2[j] = 6 * A * t + 2 * B;
  }
}
function closestParam(pts, s0, x, y, z, C, D1, D2) {
  let s = s0;
  for (let it = 0; it < 4; it++) {
    catmull(pts, s, 3, C, D1, D2);
    const ex = C[0] - x, ey = C[1] - y, ez = C[2] - z;
    const f = ex * D1[0] + ey * D1[1] + ez * D1[2];
    const fp = D1[0] * D1[0] + D1[1] * D1[1] + D1[2] * D1[2] + ex * D2[0] + ey * D2[1] + ez * D2[2];
    let ds = fp > 1e-12 ? -f / fp : 0;
    if (ds > 0.75) ds = 0.75;
    else if (ds < -0.75) ds = -0.75;
    s += ds;
    if (Math.abs(ds) < 1e-7) break;
  }
  catmull(pts, s, 3, C, D1, null);
  return s;
}
function segmentHash(lines, reach2) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const pts of lines) for (const q of pts) for (let a = 0; a < 3; a++) {
    lo[a] = Math.min(lo[a], q[a]);
    hi[a] = Math.max(hi[a], q[a]);
  }
  const cell = 0.1;
  for (let a = 0; a < 3; a++) {
    lo[a] -= reach2 + cell;
    hi[a] += reach2 + cell;
  }
  const dim = [0, 1, 2].map((a) => Math.max(1, Math.ceil((hi[a] - lo[a]) / cell)));
  const segs = [], cells = /* @__PURE__ */ new Map();
  lines.forEach((pts, li) => {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const A = pts[i], B = pts[(i + 1) % n];
      const s = { ax: A[0], ay: A[1], az: A[2], bx: B[0] - A[0], by: B[1] - A[1], bz: B[2] - A[2], line: li, i };
      s.ll = Math.max(s.bx * s.bx + s.by * s.by + s.bz * s.bz, 1e-12);
      segs.push(s);
      const c0 = [0, 1, 2].map((a) => Math.floor((Math.min(A[a], B[a]) - reach2 - lo[a]) / cell));
      const c1 = [0, 1, 2].map((a) => Math.floor((Math.max(A[a], B[a]) + reach2 - lo[a]) / cell));
      for (let x = c0[0]; x <= c1[0]; x++) for (let y = c0[1]; y <= c1[1]; y++) for (let z = c0[2]; z <= c1[2]; z++) {
        const key = (x * dim[1] + y) * dim[2] + z;
        let list = cells.get(key);
        if (!list) cells.set(key, list = []);
        list.push(s);
      }
    }
  });
  return (x, y, z) => {
    const cx = Math.floor((x - lo[0]) / cell), cy = Math.floor((y - lo[1]) / cell), cz = Math.floor((z - lo[2]) / cell);
    if (cx < 0 || cy < 0 || cz < 0 || cx >= dim[0] || cy >= dim[1] || cz >= dim[2]) return null;
    return cells.get((cx * dim[1] + cy) * dim[2] + cz) ?? null;
  };
}
function tubes(groups, k = 0) {
  let maxR = 0;
  for (const g of groups) for (const r of g.r) maxR = Math.max(maxR, r);
  const reach2 = maxR + k + 0.02;
  const lookup = segmentHash(groups.map((g) => g.pts), reach2);
  const G = groups.length, best = new Float64Array(G), bs = new Float64Array(G);
  const R = groups.map((g) => g.r.map((r) => [r]));
  const C = [0, 0, 0], D1 = [0, 0, 0], D2 = [0, 0, 0], rr = [0];
  return (x, y, z) => {
    const list = lookup(x, y, z);
    if (!list) return reach2;
    best.fill(Infinity);
    for (const s of list) {
      const px = x - s.ax, py = y - s.ay, pz = z - s.az;
      let t = (px * s.bx + py * s.by + pz * s.bz) / s.ll;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = px - s.bx * t, dy = py - s.by * t, dz = pz - s.bz * t;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < best[s.line]) {
        best[s.line] = d2;
        bs[s.line] = s.i + t;
      }
    }
    let d = reach2;
    for (let g = 0; g < G; g++) {
      if (best[g] === Infinity) continue;
      const sp = closestParam(groups[g].pts, bs[g], x, y, z, C, D1, D2);
      catmull(R[g], sp, 1, rr, null, null);
      const dg = Math.hypot(x - C[0], y - C[1], z - C[2]) - rr[0];
      d = d === reach2 ? dg : k > 0 ? smin(d, dg, k) : Math.min(d, dg);
    }
    return d;
  };
}
function sweep(pts, profile, size, turn) {
  const n = pts.length;
  const T = pts.map((_, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...v);
    return v.map((c) => c / l);
  });
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm2 = (a) => {
    const l = Math.hypot(...a);
    return a.map((c) => c / l);
  };
  const up = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const Nf = [norm2(cross(cross(T[0], up), T[0]))];
  for (let i = 1; i <= n; i++) {
    const t = T[i % n], p = Nf[i - 1];
    Nf.push(norm2(p.map((c, a) => c - dot(p, t) * t[a])));
  }
  const end = Nf[n], B0 = cross(T[0], Nf[0]);
  const gap = Math.atan2(dot(end, B0), dot(end, Nf[0]));
  const cum = [0];
  for (let i = 1; i <= n; i++) {
    const a = pts[i - 1], b = pts[i % n];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const L = cum[n];
  const U = [], V = [];
  for (let i = 0; i <= n; i++) {
    const ang = (-gap + turn) * (cum[i] / L), c = Math.cos(ang), s = Math.sin(ang);
    const N0 = Nf[i], B = cross(T[i % n], N0);
    U.push(N0.map((v, a) => c * v + s * B[a]));
    V.push(B.map((v, a) => c * v - s * N0[a]));
  }
  const reach2 = size + 0.05;
  const lookup = segmentHash([pts], reach2);
  const line = (u, v) => pts.map((p, i) => [0, 1, 2].map((a) => p[a] + U[i][a] * u + V[i][a] * v));
  const C = [0, 0, 0], D1 = [0, 0, 0], D2 = [0, 0, 0], Fu = [0, 0, 0], Fv = [0, 0, 0];
  const f = (x, y, z) => {
    const list = lookup(x, y, z);
    if (!list) return reach2;
    let best = Infinity, bs = 0;
    for (const s of list) {
      const px = x - s.ax, py = y - s.ay, pz = z - s.az;
      let t = (px * s.bx + py * s.by + pz * s.bz) / s.ll;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = px - s.bx * t, dy = py - s.by * t, dz = pz - s.bz * t, e = dx * dx + dy * dy + dz * dz;
      if (e < best) {
        best = e;
        bs = s.i + t;
      }
    }
    if (best > reach2 * reach2) return reach2;
    const sp = closestParam(pts, bs, x, y, z, C, D1, D2);
    frameAt(sp, Fu, Fv);
    const tl = Math.hypot(D1[0], D1[1], D1[2]) || 1, tx = D1[0] / tl, ty = D1[1] / tl, tz = D1[2] / tl;
    let du = Fu[0] * tx + Fu[1] * ty + Fu[2] * tz;
    let ux = Fu[0] - du * tx, uy = Fu[1] - du * ty, uz = Fu[2] - du * tz;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
    const sv = Fv[0] * vx + Fv[1] * vy + Fv[2] * vz < 0 ? -1 : 1;
    const ex = x - C[0], ey = y - C[1], ez = z - C[2];
    return profile(ex * ux + ey * uy + ez * uz, sv * (ex * vx + ey * vy + ez * vz));
  };
  const alpha = Math.atan2(dot(U[n], V[0]), dot(U[n], U[0]));
  const frameJ = (j, ang) => {
    const c = Math.cos(ang), s2 = Math.sin(ang);
    return [U[j].map((x, k) => c * x + s2 * V[j][k]), V[j].map((x, k) => c * x - s2 * U[j][k])];
  };
  const fwd = Array.from({ length: 3 }, (_, j) => frameJ(j, alpha)), back = Array.from({ length: 2 }, (_, j) => frameJ(n - 1 - j, -alpha));
  const frame = (j) => j < 0 ? back[-j - 1] : j >= n ? fwd[j - n] : [U[j], V[j]];
  const frameAt = (s, ou, ov) => {
    const m = (s % n + n) % n, i = Math.floor(m), t = m - i;
    const q = [frame(i - 1), frame(i), frame(i + 1), frame(i + 2)];
    const t2 = t * t, t3 = t2 * t;
    for (let w = 0; w < 2; w++) {
      const o = w ? ov : ou;
      for (let a = 0; a < 3; a++) {
        const p0 = q[0][w][a], p1 = q[1][w][a], p2 = q[2][w][a], p3 = q[3][w][a];
        o[a] = (-0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3) * t3 + (p0 - 2.5 * p1 + 2 * p2 - 0.5 * p3) * t2 + (-0.5 * p0 + 0.5 * p2) * t + p1;
      }
    }
  };
  f.ribbon = (sp, u) => {
    catmull(pts, sp, 3, C, D1, null);
    frameAt(sp, Fu, Fv);
    const tl = Math.hypot(D1[0], D1[1], D1[2]) || 1, tx = D1[0] / tl, ty = D1[1] / tl, tz = D1[2] / tl;
    const du = Fu[0] * tx + Fu[1] * ty + Fu[2] * tz;
    let ux = Fu[0] - du * tx, uy = Fu[1] - du * ty, uz = Fu[2] - du * tz;
    const ul = Math.hypot(ux, uy, uz) || 1;
    return [C[0] + u * ux / ul, C[1] + u * uy / ul, C[2] + u * uz / ul];
  };
  f.segments = n;
  f.line = line;
  return f;
}
var bandProfile = (w, t, round) => (u, v) => {
  const qx = Math.abs(u) - w + round, qy = Math.abs(v) - t + round;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - round;
};
var polygonProfile = (sides, r, round) => {
  const ap = Math.PI / sides, edge = Math.tan(ap);
  return (u, v) => {
    const ang = Math.atan2(v, u), rr = Math.hypot(u, v);
    const sec = ang - 2 * ap * Math.round(ang / (2 * ap));
    const px = rr * Math.cos(sec), py = Math.abs(rr * Math.sin(sec));
    const a = r - round, dx = px - a, dy = Math.max(py - a * edge, 0);
    return (dx > 0 ? Math.hypot(dx, dy) : dx) - round;
  };
};
function minClearance(pts, skip) {
  const n = pts.length, cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const L = cum[n - 1] + Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1], pts[0][2] - pts[n - 1][2]);
  let m = Infinity;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const s = Math.abs(cum[j] - cum[i]);
    if (Math.min(s, L - s) < skip) continue;
    m = Math.min(m, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]));
  }
  return m;
}
function knotCurve(P, Q, a, h, M) {
  const pts = [];
  for (let i = 0; i < M; i++) {
    const t = TAU2 * i / M, r = 1 + a * Math.cos(Q * t);
    pts.push([r * Math.cos(P * t), h * a * Math.sin(Q * t), r * Math.sin(P * t)]);
  }
  return pts;
}
function knotField(p) {
  const M = 50 * (p.P + p.Q);
  const pts = knotCurve(p.P, p.Q, p.a, p.h, M);
  const clear = minClearance(pts, 0.9);
  const base2 = Math.min(p.tube, 0.47 * clear / (1 + p.swell));
  const r = pts.map((_, i) => base2 * (1 + p.swell * Math.sin(TAU2 * p.lobes * i / M + p.phase)));
  return tubes([{ pts, r }]);
}
function path(p) {
  if (p.P) return knotCurve(p.P, p.Q, p.a, p.h, 80 * (p.P + p.Q));
  const pts = [], M = 360;
  for (let i = 0; i < M; i++) {
    const t = TAU2 * i / M, r = 1 + p.wobble * Math.cos(p.wobK * t);
    pts.push([r * Math.cos(t), p.lift * Math.sin(p.wobK * t + 0.7), r * Math.sin(t)]);
  }
  return pts;
}
function mobiusSheet(p) {
  const pts = path(p.path), clear = p.path.P ? minClearance(pts, 1.2) : 1.4;
  const w = Math.min(p.width, 0.47 * clear);
  const f = sweep(pts, bandProfile(w, w * p.aspect, p.round * w), w * Math.hypot(1, p.aspect), p.halfTwists * Math.PI);
  const fn = isWarped(p.warp) ? (t, u) => unwarp(p.warp, f.ribbon(t, u * w)) : (t, u) => f.ribbon(t, u * w);
  return { kind: "sheet", parts: [{ fn, u: [0, f.segments], v: [-1, 1] }] };
}
function twistedField(p) {
  const pts = path(p.path), clear = p.path.P ? minClearance(pts, 1.2) : 1.4;
  const R = Math.min(p.size, 0.47 * clear), r = R * Math.cos(Math.PI / p.sides);
  const f = sweep(pts, polygonProfile(p.sides, r, p.round * r), R, p.turns * TAU2 / p.sides);
  const ap = Math.PI / p.sides, rc = (r - p.round * r) / Math.cos(ap) + p.round * r;
  f.rails = Array.from({ length: p.sides }, (_, k) => f.line(rc * Math.cos((2 * k + 1) * ap), rc * Math.sin((2 * k + 1) * ap)));
  return f;
}
function goursatField(p) {
  const { a, b, c, s } = p;
  return (x, y, z) => {
    x *= s;
    y *= s;
    z *= s;
    const x2 = x * x, y2 = y * y, z2 = z * z, r2 = x2 + y2 + z2;
    return x2 * x2 + y2 * y2 + z2 * z2 + a * r2 * r2 + b * r2 + c;
  };
}
var cheb = {
  4: (x) => {
    const x2 = x * x;
    return 8 * x2 * x2 - 8 * x2 + 1;
  },
  6: (x) => {
    const x2 = x * x;
    return ((32 * x2 - 48) * x2 + 18) * x2 - 1;
  },
  8: (x) => {
    const x2 = x * x;
    return (((128 * x2 - 256) * x2 + 160) * x2 - 32) * x2 + 1;
  }
};
function chmutovField(p) {
  const T = cheb[p.n], s = p.s, c = p.c;
  return (x, y, z) => T(x * s) + T(y * s) + T(z * s) + c;
}
function superFormula2(phi, a, b, m, n1, n2, n3) {
  const t1 = Math.pow(Math.abs(Math.cos(m * phi / 4) / a), n2);
  const t2 = Math.pow(Math.abs(Math.sin(m * phi / 4) / b), n3);
  return Math.pow(t1 + t2 + 1e-12, -1 / n1);
}
function supershapeField(p) {
  const A = p.A, B = p.B;
  return (x, y, z) => {
    const d = Math.hypot(x, y, z);
    if (d < 1e-9) return -1;
    const th = Math.atan2(z, x), r1 = superFormula2(th, A.a, A.b, A.m, A.n1, A.n2, A.n3);
    const ph = Math.atan2(y * r1, Math.hypot(x, z));
    const r2 = superFormula2(ph, B.a, B.b, B.m, B.n1, B.n2, B.n3);
    return d - p.scale * r2 * Math.hypot(r1 * Math.cos(ph), Math.sin(ph));
  };
}
function borromeanField(p) {
  const M = 120, groups = [], rails = [];
  for (let k = 0; k < 3; k++) {
    const pts = [], r = [], nrm = [];
    for (let i = 0; i < M; i++) {
      const t = TAU2 * i / M, e = [p.a * Math.cos(t), p.b * Math.sin(t), p.bow * Math.sin(2 * t + k)];
      const q = [0, 0, 0], n = [0, 0, 0];
      q[k] = e[0];
      q[(k + 1) % 3] = e[1];
      q[(k + 2) % 3] = e[2];
      n[k] = p.b * Math.cos(t);
      n[(k + 1) % 3] = p.a * Math.sin(t);
      pts.push(q);
      nrm.push(n);
      r.push(p.tube * (1 + p.swell * Math.cos(2 * t + p.phase)));
    }
    groups.push({ pts, r });
  }
  return tubes(groups, p.k);
}
function rosetteField(p) {
  const { count, R, ring, tube, tilt, k, hub } = p;
  const sector = TAU2 / count, ct = Math.cos(tilt), st = Math.sin(tilt);
  const torus2 = (x, y, z) => {
    x -= R;
    const yy = ct * y - st * z, zz = st * y + ct * z;
    return Math.hypot(Math.hypot(x, yy) - ring, zz) - tube;
  };
  return (x, y, z) => {
    const a = Math.atan2(z, x), r = Math.hypot(x, z);
    const i = Math.round(a / sector);
    let d = Infinity;
    for (let j = -1; j <= 1; j++) {
      const b = a - (i + j) * sector;
      d = smin(d, torus2(r * Math.cos(b), y, r * Math.sin(b)), k);
    }
    if (hub) d = smin(d, Math.hypot(r - R, y) - hub, k);
    return d;
  };
}
function knotCoreField(p) {
  const knot = knotField(p.knot), core = supershapeField(p.core);
  return (x, y, z) => smin(knot(x, y, z), core(x, y, z), p.k);
}
function make(kind, raw, warp2, keep) {
  const out2 = { kind, f: applyWarp(warp2, raw), extent: 2.2, keep: keep ?? Infinity };
  if (raw.rails) out2.rails = raw.rails.map((line) => line.map((p) => unwarp(warp2, p)));
  return out2;
}
var KNOTS = [[2, 3], [2, 5], [3, 4], [3, 5], [2, 7], [3, 7], [4, 5], [5, 3], [5, 2], [3, 2], [7, 3]];
function randomKnot(rand, tubeScale = 1) {
  const [P, Q] = pick2(rand, KNOTS);
  return {
    P,
    Q,
    a: range2(rand, 0.42, 0.62),
    h: range2(rand, 0.8, 1.5),
    tube: range2(rand, 0.17, 0.26) * tubeScale,
    swell: chance(rand, 0.7) ? range2(rand, 0.15, 0.4) : 0,
    lobes: Math.floor(range2(rand, 1, 7)),
    phase: range2(rand, 0, TAU2)
  };
}
function randomPath(rand, knotChance) {
  if (chance(rand, knotChance)) {
    const [P, Q] = pick2(rand, [[2, 3], [3, 2], [2, 5], [3, 4], [3, 5], [5, 2]]);
    return { P, Q, a: range2(rand, 0.45, 0.6), h: range2(rand, 0.8, 1.3) };
  }
  return { wobble: range2(rand, 0, 0.18), wobK: Math.floor(range2(rand, 2, 6)), lift: range2(rand, 0, 0.35) };
}
var solid = (id, name, random, field, extra = {}) => ({
  id,
  name,
  family: "warped",
  kind: "solid",
  random,
  ...extra,
  build: (p) => make("solid", field(p), p.warp, extra.keepParts)
});
var SHAPES2 = [
  solid(
    "torus-knot",
    "Torus knot",
    (rand) => ({ knot: randomKnot(rand), warp: randomWarp2(rand, { twist: 0.6, bend: 0.4, noise: 0 }) }),
    (p) => knotField(p.knot),
    { cells: 1.1 }
  ),
  solid(
    "goursat",
    "Goursat tangle",
    (rand) => {
      const g = pick2(rand, [[0, -5, 11.8], [0, -5, 10.5], [0.1, -5.5, 11], [-0.15, -4, 9], [0.25, -7, 15], [-0.2, -3, 6]]);
      return { a: g[0], b: g[1], c: g[2] * range2(rand, 0.97, 1.03), s: 2.6, warp: randomWarp2(rand, { twist: 1.4 }) };
    },
    goursatField
  ),
  solid(
    "chmutov",
    "Chmutov chambers",
    (rand) => {
      const n = pick2(rand, [6, 8, 8]);
      return { n, s: 1, c: n === 6 ? range2(rand, -0.3, -0.05) : range2(rand, -0.5, 0.05), warp: randomWarp2(rand, { twist: 0, bend: 0, noise: 0 }) };
    },
    chmutovField,
    { cellFloor: 1, cells: 0.4, strut: 1.8 }
  ),
  {
    id: "mobius",
    name: "Möbius band",
    family: "warped",
    kind: "sheet",
    random: (rand) => ({
      path: randomPath(rand, 0.4),
      halfTwists: pick2(rand, [1, 1, 3, 3, 5, 2]) * pick2(rand, [1, -1]),
      width: range2(rand, 0.3, 0.42),
      aspect: range2(rand, 0.32, 0.48),
      round: range2(rand, 0.15, 0.3),
      warp: randomWarp2(rand, { twist: 0.4, bend: 0.4 })
    }),
    build: mobiusSheet
  },
  solid(
    "twisted",
    "Twisted prism",
    (rand) => {
      const sides = pick2(rand, [3, 3, 4, 5]);
      const path2 = randomPath(rand, 0);
      path2.wobble *= 0.5;
      path2.lift *= 0.4;
      return {
        // A plain ring rather than a knot or a warp: a fat prism folds over itself in tight bends.
        path: path2,
        sides,
        turns: pick2(rand, [1, 2, 3, -1, -2]) * (sides === 3 ? 2 : 1),
        size: range2(rand, 0.26, 0.38),
        // Round edges: a sharp one creases the skin's inner wall, which tears as the cells open.
        round: range2(rand, 0.35, 0.5),
        warp: randomWarp2(rand, { twist: 0, bend: 0, noise: 0 })
      };
    },
    twistedField,
    { cellFloor: 1, cells: 0.55 }
  ),
  solid(
    "borromean",
    "Borromean rings",
    (rand) => ({
      a: 1,
      b: range2(rand, 0.5, 0.62),
      bow: chance(rand, 0.5) ? range2(rand, 0.05, 0.15) : 0,
      tube: range2(rand, 0.11, 0.14),
      swell: chance(rand, 0.6) ? range2(rand, 0.1, 0.25) : 0,
      phase: range2(rand, 0, TAU2),
      k: range2(rand, 0.06, 0.12),
      warp: randomWarp2(rand, { twist: 0.6, bend: 0.3, noise: 0 })
    }),
    borromeanField,
    { cellFloor: 1, cells: 0.5, keepParts: 0.5 }
  ),
  solid(
    "crown",
    "Ring crown",
    (rand) => {
      const count = Math.floor(range2(rand, 5, 10)), R = 0.75;
      return {
        count,
        R,
        ring: R * range2(rand, 0.9, 1.2),
        tube: range2(rand, 0.13, 0.18),
        tilt: range2(rand, 0, 0.5),
        k: range2(rand, 0.1, 0.18),
        hub: chance(rand, 0.4) ? range2(rand, 0.12, 0.16) : 0,
        warp: randomWarp2(rand, { twist: 0.6, bend: 0.3, noise: 0.6 })
      };
    },
    rosetteField
  ),
  solid(
    "knot-core",
    "Knotted core",
    (rand) => {
      const core = {
        scale: range2(rand, 0.5, 0.62),
        A: { a: 1, b: 1, m: pick2(rand, [4, 6, 8]), n1: range2(rand, 2, 4), n2: range2(rand, 1.5, 3), n3: range2(rand, 1.5, 3) },
        B: { a: 1, b: 1, m: pick2(rand, [2, 4]), n1: range2(rand, 2, 4), n2: range2(rand, 1.5, 3), n3: range2(rand, 1.5, 3) }
      };
      return { knot: randomKnot(rand, 0.8), core, k: range2(rand, 0.1, 0.2), warp: randomWarp2(rand, { twist: 0.5, bend: 0.3, noise: 0.3 }) };
    },
    knotCoreField,
    { cellFloor: 0.25 }
  )
];

// ../src_cv/cv/7/shapes/fractal.js
var SQ3 = Math.sqrt(3);
var sabs = (t, k) => Math.sqrt(t * t + k * k);
function smin2(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
var smax = (a, b, k) => -smin2(-a, -b, k);
function roundBox(x, y, z, b, r) {
  const dx = Math.abs(x) - b + r, dy = Math.abs(y) - b + r, dz = Math.abs(z) - b + r;
  const mx = Math.max(dx, 0), my = Math.max(dy, 0), mz = Math.max(dz, 0);
  return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0) - r;
}
function rotation(ax, ay, az) {
  const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay), cc = Math.cos(az), sc = Math.sin(az);
  return [
    cb * cc,
    -cb * sc,
    sb,
    sa * sb * cc + ca * sc,
    -sa * sb * sc + ca * cc,
    -sa * cb,
    -ca * sb * cc + sa * sc,
    ca * sb * sc + sa * cc,
    ca * cb
  ];
}
var lerp2 = (a, b, t) => a + (b - a) * t;
var pick3 = (rand, list) => list[Math.floor(rand() * list.length) % list.length];
function twisted(f, rate) {
  if (!rate) return f;
  return (x, y, z) => {
    const a = rate * z, c = Math.cos(a), s = Math.sin(a);
    const d = f(c * x - s * y, s * x + c * y, z);
    return d / Math.sqrt(1 + rate * rate * (x * x + y * y));
  };
}
var mod2 = (t) => t - 2 * Math.floor(t / 2) - 1;
function menger(p) {
  const { level, hole, round, blend, frame } = p;
  return (x, y, z) => {
    let d = roundBox(x, y, z, 1, frame);
    let s = 1;
    for (let i = 0; i < level; i++) {
      const ax = mod2(x * s), ay = mod2(y * s), az = mod2(z * s);
      s *= 3;
      const rx = 1 - 3 * Math.abs(ax), ry = 1 - 3 * Math.abs(ay), rz = 1 - 3 * Math.abs(az);
      const ux = Math.abs(rx), uy = Math.abs(ry), uz = Math.abs(rz);
      const c = (Math.min(Math.max(ux, uy), Math.max(uy, uz), Math.max(uz, ux)) - hole) / s;
      d = smax(d, c, blend / s);
    }
    return d - round;
  };
}
function octa(p) {
  const { iter, scale, k, round, base: base2, soft = 0.2 } = p;
  const n = 1 / Math.SQRT2;
  const off = scale - 1;
  return (x, y, z) => {
    let m = 1;
    for (let i = 0; i < iter; i++) {
      x = sabs(x, k);
      y = sabs(y, k);
      z = sabs(z, k);
      let t = (x - y) * n, f = (sabs(t, k) - t) * n;
      x += f;
      y -= f;
      t = (x - z) * n;
      f = (sabs(t, k) - t) * n;
      x += f;
      z -= f;
      x = scale * x - off;
      y *= scale;
      z *= scale;
      m *= scale;
    }
    let d;
    if (base2 === "sphere") d = Math.sqrt(x * x + y * y + z * z) - 0.75;
    else {
      const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
      d = smax(smax((ax + ay + az - 1) / SQ3, ax - 0.98, soft), smax(ay - 0.98, az - 0.98, soft), soft);
    }
    return d / m - round;
  };
}
function flake(p) {
  const { iter, ratio, k, dir, rot, base: base2, blend } = p;
  const R = rotation(rot[0], rot[1], rot[2]);
  const n = 1 / Math.SQRT2;
  const dl = Math.hypot(dir[0], dir[1], dir[2]);
  const ox = dir[0] / dl * (1 + ratio * 0.85), oy = dir[1] / dl * (1 + ratio * 0.85), oz = dir[2] / dl * (1 + ratio * 0.85);
  return (x, y, z) => {
    let m = 1, d = 1e9;
    for (let i = 0; i <= iter; i++) {
      const prim2 = base2 === "cube" ? roundBox(x, y, z, 0.8, 0.25) : Math.sqrt(x * x + y * y + z * z) - 1;
      d = smin2(d, prim2 * m, blend * m);
      if (i === iter) break;
      x = sabs(x, k);
      y = sabs(y, k);
      z = sabs(z, k);
      let t = (x - y) * n, g = (sabs(t, k) - t) * n;
      x += g;
      y -= g;
      t = (x - z) * n;
      g = (sabs(t, k) - t) * n;
      x += g;
      z -= g;
      t = (y - z) * n;
      g = (sabs(t, k) - t) * n;
      y += g;
      z -= g;
      x -= ox;
      y -= oy;
      z -= oz;
      const rx = R[0] * x + R[1] * y + R[2] * z, ry = R[3] * x + R[4] * y + R[5] * z, rz = R[6] * x + R[7] * y + R[8] * z;
      x = rx / ratio;
      y = ry / ratio;
      z = rz / ratio;
      m *= ratio;
    }
    return d;
  };
}
function bulb(p) {
  const { power, iter, core, round } = p;
  return (cx, cy, cz) => {
    let zx = cx, zy = cy, zz = cz, r = 0;
    for (let i = 0; i < iter; i++) {
      r = Math.sqrt(zx * zx + zy * zy + zz * zz);
      if (r > 4) break;
      const rho = Math.sqrt(zx * zx + zy * zy);
      const tr = r > 1e-12 ? zz / r : 1, ti = r > 1e-12 ? rho / r : 0;
      const pr = rho > 1e-12 ? zx / rho : 1, pi = rho > 1e-12 ? zy / rho : 0;
      let ctr = 1, cti = 0, cpr = 1, cpi = 0, ar = tr, ai = ti, br = pr, bi = pi;
      for (let e = power; e > 0; e >>= 1) {
        if (e & 1) {
          let t2 = ctr * ar - cti * ai;
          cti = ctr * ai + cti * ar;
          ctr = t2;
          t2 = cpr * br - cpi * bi;
          cpi = cpr * bi + cpi * br;
          cpr = t2;
        }
        let t = ar * ar - ai * ai;
        ai = 2 * ar * ai;
        ar = t;
        t = br * br - bi * bi;
        bi = 2 * br * bi;
        br = t;
      }
      const zr = Math.pow(r, power);
      zx = zr * cti * cpr + cx;
      zy = zr * cti * cpi + cy;
      zz = zr * ctr + cz;
    }
    r = Math.sqrt(zx * zx + zy * zy + zz * zz);
    const d = Math.log(Math.max(r, 1e-6));
    const inner = Math.sqrt(cx * cx + cy * cy + cz * cz) - core;
    return Math.max(-3, Math.min(d, inner)) - round;
  };
}
function normalise(raw, extent, { twist = 0, sites = null, siteKeep = null, siteSpacing = 0 } = {}) {
  const G = 36;
  let rMax = 0;
  const cell = 2 * extent / G;
  for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) for (let l = 0; l <= G; l++) {
    const x = -extent + i * cell, y = -extent + j * cell, z = -extent + l * cell;
    if (raw(x, y, z) < 0.5 * cell) rMax = Math.max(rMax, Math.hypot(x, y, z));
  }
  const fit = 1 / Math.max(rMax, 1e-3);
  const scaled2 = (x, y, z) => raw(x / fit, y / fit, z / fit) * fit;
  const out2 = { kind: "solid", f: twisted(scaled2, twist), extent: 1.25, keep: Infinity };
  if (sites) {
    out2.sites = new Float32Array(sites.length);
    for (let o = 0; o < sites.length; o += 3) {
      const x = sites[o] * fit, y = sites[o + 1] * fit, z = sites[o + 2] * fit;
      const a = -twist * z, c = Math.cos(a), s = Math.sin(a);
      out2.sites.set([c * x - s * y, s * x + c * y, z], o);
    }
    out2.siteSpacing = siteSpacing * fit;
    out2.siteKeep = siteKeep;
  }
  return out2;
}
var sign = (rand) => rand() < 0.5 ? -1 : 1;
var SHAPES3 = [
  {
    id: "menger",
    name: "Menger sponge",
    family: "fractal",
    kind: "solid",
    albedo: 0.8,
    cellFloor: 0.5,
    cells: 0.6,
    random(rand) {
      return {
        level: 1,
        hole: lerp2(0.9, 1.2, rand()),
        frame: lerp2(0.05, 0.16, rand()),
        blend: lerp2(0.25, 0.5, rand()),
        round: lerp2(0.01, 0.03, rand()),
        twist: rand() < 0.6 ? 0 : sign(rand) * lerp2(0.3, 0.6, rand())
      };
    },
    build(p) {
      return normalise(menger(p), 1.3, { twist: p.twist });
    }
  },
  {
    id: "octahedron",
    name: "Sierpinski octahedron",
    family: "fractal",
    kind: "solid",
    cellFloor: 0.5,
    random(rand) {
      const sphere2 = rand() < 0.2;
      return {
        base: sphere2 ? "sphere" : "octa",
        iter: sphere2 ? 2 : rand() < 0.5 ? 2 : 3,
        scale: sphere2 ? lerp2(1.8, 1.95, rand()) : lerp2(1.85, 2, rand()),
        k: lerp2(0.02, 0.05, rand()),
        soft: lerp2(0.2, 0.3, rand()),
        round: lerp2(0.015, 0.03, rand()),
        twist: rand() < 0.7 ? 0 : sign(rand) * lerp2(0.3, 0.6, rand())
      };
    },
    build(p) {
      return normalise(octa(p), 1.6, { twist: p.twist });
    }
  },
  {
    id: "sphereflake",
    name: "Sphereflake",
    family: "fractal",
    kind: "solid",
    cellFloor: 0.5,
    // Few, big cells, so the small spheres open into calm rings rather than a froth.
    cells: 0.55,
    random(rand) {
      const dir = pick3(rand, [[1, 0, 0], [1, 0, 0], [1, 1, 1], [1, 1, 0]]);
      const a = () => (rand() - 0.5) * 0.8;
      const p = {
        base: "sphere",
        dir,
        ratio: lerp2(0.38, 0.5, rand()),
        k: lerp2(0.01, 0.03, rand()),
        rot: rand() < 0.5 ? [0, 0, 0] : [a(), a(), a()],
        blend: lerp2(0.08, 0.2, rand())
      };
      p.iter = dir[1] === 0 && p.ratio > 0.45 && !p.rot[0] && rand() < 0.6 ? 3 : 2;
      return p;
    },
    build(p) {
      return normalise(flake(p), 3);
    }
  },
  {
    id: "mandelbulb",
    name: "Mandelbulb",
    family: "fractal",
    kind: "solid",
    cellFloor: 0.5,
    random(rand) {
      return { power: 6 + Math.floor(rand() * 4), iter: 5, core: 0.25, round: 0.01 };
    },
    build(p) {
      return normalise(bulb(p), 1.6);
    }
  }
];

// ../src_cv/cv/7/shapes/volumes.js
var TAU3 = Math.PI * 2;
var PHI = (1 + Math.sqrt(5)) / 2;
var range3 = (rand, a, b) => a + (b - a) * rand();
var pick4 = (rand, list) => list[Math.floor(rand() * list.length) % list.length];
function smin3(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function randomRotation(rand) {
  const u1 = rand(), u2 = rand() * TAU3, u3 = rand() * TAU3;
  const a = Math.sqrt(1 - u1), b = Math.sqrt(u1);
  const x = a * Math.sin(u2), y = a * Math.cos(u2), z = b * Math.sin(u3), w = b * Math.cos(u3);
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y - z * w),
    2 * (x * z + y * w),
    2 * (x * y + z * w),
    1 - 2 * (x * x + z * z),
    2 * (y * z - x * w),
    2 * (x * z - y * w),
    2 * (y * z + x * w),
    1 - 2 * (x * x + y * y)
  ];
}
var rotated = (f, R) => (x, y, z) => f(R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z);
function lipschitz(f, extent) {
  const rand = mulberry(7), e = 1e-3;
  let L = 1;
  for (let n = 0; n < 4e3; n++) {
    const x = (rand() * 2 - 1) * extent, y = (rand() * 2 - 1) * extent, z = (rand() * 2 - 1) * extent;
    const f0 = f(x, y, z);
    L = Math.max(L, Math.hypot(f(x + e, y, z) - f0, f(x, y + e, z) - f0, f(x, y, z + e) - f0) / e);
  }
  return scaled(f, L);
}
var scaled = (f, L) => L <= 1 ? f : (x, y, z) => f(x, y, z) / (L * 1.03);
function mulberry(a) {
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function trefoilField(p) {
  const { a, h, tube, swell, phase } = p;
  const M = 120;
  const S = new Float64Array(M * 3);
  const curve = (t, out2, d1, d22) => {
    const c2 = Math.cos(2 * t), s2 = Math.sin(2 * t), c3 = Math.cos(3 * t), s3 = Math.sin(3 * t);
    const r = 1 + a * c3, r1 = -3 * a * s3, r2 = -9 * a * c3;
    out2[0] = r * c2;
    out2[1] = h * a * s3;
    out2[2] = r * s2;
    if (!d1) return;
    d1[0] = r1 * c2 - 2 * r * s2;
    d1[1] = 3 * h * a * c3;
    d1[2] = r1 * s2 + 2 * r * c2;
    d22[0] = r2 * c2 - 4 * r1 * s2 - 4 * r * c2;
    d22[1] = -9 * h * a * s3;
    d22[2] = r2 * s2 + 4 * r1 * c2 - 4 * r * s2;
  };
  const C = [0, 0, 0], D1 = [0, 0, 0], D2 = [0, 0, 0];
  for (let i = 0; i < M; i++) {
    curve(TAU3 * i / M, C);
    S.set(C, i * 3);
  }
  const radius = (t) => tube * (1 + swell * Math.sin(3 * t + phase));
  const newton = (t, x, y, z) => {
    for (let it = 0; it < 6; it++) {
      curve(t, C, D1, D2);
      const ex = C[0] - x, ey = C[1] - y, ez = C[2] - z;
      const g = ex * D1[0] + ey * D1[1] + ez * D1[2];
      const gp = D1[0] * D1[0] + D1[1] * D1[1] + D1[2] * D1[2] + ex * D2[0] + ey * D2[1] + ez * D2[2];
      let dt = gp > 1e-9 ? -g / gp : 0;
      dt = Math.max(-0.03, Math.min(0.03, dt));
      t += dt;
      if (Math.abs(dt) < 1e-7) break;
    }
    curve(t, C);
    return Math.hypot(x - C[0], y - C[1], z - C[2]) - radius(t);
  };
  const d2 = (i, x, y, z) => {
    const dx = x - S[i * 3], dy = y - S[i * 3 + 1], dz = z - S[i * 3 + 2];
    return dx * dx + dy * dy + dz * dz;
  };
  const B = 1.9, G = 20, cs = 2 * B / G, rc = cs * 0.8661;
  const cand = [];
  const dist = new Float64Array(M), pick16 = new Int16Array(M);
  for (let k = 0; k < G; k++)
    for (let j = 0; j < G; j++)
      for (let i = 0; i < G; i++) {
        const x = -B + (i + 0.5) * cs, y = -B + (j + 0.5) * cs, z = -B + (k + 0.5) * cs;
        let dmin = Infinity;
        for (let s = 0; s < M; s++) {
          dist[s] = Math.sqrt(d2(s, x, y, z));
          if (dist[s] < dmin) dmin = dist[s];
        }
        const lim = dmin + 2 * rc + 0.12;
        let n = 0;
        for (let s = 0; s < M; s++) if (dist[s] <= lim) pick16[n++] = s;
        cand.push(pick16.slice(0, n));
      }
  const all = Int16Array.from({ length: M }, (_, s) => s);
  return (x, y, z) => {
    const i = Math.floor((x + B) / cs), j = Math.floor((y + B) / cs), k = Math.floor((z + B) / cs);
    const list = i < 0 || j < 0 || k < 0 || i >= G || j >= G || k >= G ? all : cand[i + G * (j + G * k)];
    let best = Infinity;
    for (let n = 0; n < list.length; n++) best = Math.min(best, d2(list[n], x, y, z));
    const cut = (Math.sqrt(best) + 0.12) ** 2;
    let d = Infinity, runBest = Infinity, runAt = -1;
    for (let n = 0; n <= list.length; n++) {
      if (n === list.length || n > 0 && list[n] !== list[n - 1] + 1) {
        if (runBest <= cut) d = Math.min(d, newton(TAU3 * runAt / M, x, y, z));
        runBest = Infinity;
        if (n === list.length) break;
      }
      const v = d2(list[n], x, y, z);
      if (v < runBest) {
        runBest = v;
        runAt = list[n];
      }
    }
    return d;
  };
}
var SUZ_N = 96;
var SUZ_EXTENT = 1.12;
var suzanneRaw = null;
function halfToFloat(u) {
  const s = u & 32768 ? -1 : 1, e = u >> 10 & 31, m = u & 1023;
  if (e === 0) return s * m * 5960464477539063e-23;
  if (e === 31) return s * 1e3;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}
function loadSuzanne() {
  if (suzanneRaw) return suzanneRaw;
  const url = new URL("../../assets/suzanne-sdf-96.bin", __cvBase("7/shapes"));
  let buffer;
  if (typeof XMLHttpRequest !== "undefined") {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", url.href, false);
    xhr.responseType = "arraybuffer";
    xhr.send();
    if (xhr.status !== 200 && xhr.status !== 0) throw new Error(`suzanne-sdf-96.bin: ${xhr.status}`);
    buffer = xhr.response;
  } else {
    const fs = globalThis.process.getBuiltinModule("node:fs");
    const b = fs.readFileSync(url);
    buffer = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  }
  const h = new Uint16Array(buffer);
  suzanneRaw = Float32Array.from(h, halfToFloat);
  return suzanneRaw;
}
function maxFilter(A, N, stride, r) {
  const out2 = new Float32Array(A.length);
  for (let idx = 0; idx < A.length; idx++) {
    const g = Math.floor(idx / stride) % N;
    let m = -Infinity;
    for (let d = Math.max(-r, -g); d <= Math.min(r, N - 1 - g); d++) m = Math.max(m, A[idx + d * stride]);
    out2[idx] = m;
  }
  return out2;
}
function blur(A, N, sigma) {
  const R = Math.ceil(sigma * 3), kern = [];
  for (let x = -R; x <= R; x++) kern.push(Math.exp(-(x * x) / (2 * sigma * sigma)));
  let a = Float32Array.from(A), b = new Float32Array(A.length);
  for (const stride of [1, N, N * N]) {
    for (let idx = 0; idx < a.length; idx++) {
      const g = Math.floor(idx / stride) % N;
      let sum = 0, ws = 0;
      for (let x = Math.max(-R, -g); x <= Math.min(R, N - 1 - g); x++) {
        sum += a[idx + x * stride] * kern[x + R];
        ws += kern[x + R];
      }
      b[idx] = sum / ws;
    }
    [a, b] = [b, a];
  }
  return a;
}
var suzanneDepth = null;
function suzanneGrid(minHalf, puff) {
  const F = loadSuzanne(), N = SUZ_N, vox = 2 * SUZ_EXTENT / N;
  if (!suzanneDepth) {
    const D = F.map((v) => Math.max(-v, 0));
    const r = Math.round(0.1 / vox);
    suzanneDepth = maxFilter(maxFilter(maxFilter(D, N, 1, r), N, N, r), N, N * N, r);
  }
  const M = suzanneDepth;
  const O = blur(M.map((m) => Math.max(0, minHalf - m)), N, 1.5);
  return F.map((v, i) => v - O[i] - puff);
}
function gridField(G, N, extent) {
  const inv = N / (2 * extent);
  const wx = [0, 0, 0, 0], wy = [0, 0, 0, 0], wz = [0, 0, 0, 0];
  const weights = (t, w) => {
    const t2 = t * t, t3 = t2 * t, u = 1 - t;
    w[0] = u * u * u / 6;
    w[1] = (3 * t3 - 6 * t2 + 4) / 6;
    w[2] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
    w[3] = t3 / 6;
  };
  const lim = extent * (1 - 1.5 / N);
  return (x, y, z) => {
    const cx = Math.max(-lim, Math.min(lim, x)), cy = Math.max(-lim, Math.min(lim, y)), cz = Math.max(-lim, Math.min(lim, z));
    const out2 = Math.hypot(x - cx, y - cy, z - cz);
    const gx = (cx + extent) * inv - 0.5, gy = (cy + extent) * inv - 0.5, gz = (cz + extent) * inv - 0.5;
    const ix = Math.floor(gx), iy = Math.floor(gy), iz = Math.floor(gz);
    weights(gx - ix, wx);
    weights(gy - iy, wy);
    weights(gz - iz, wz);
    let sum = 0;
    for (let c = 0; c < 4; c++) {
      const k = Math.min(N - 1, Math.max(0, iz - 1 + c));
      let sy = 0;
      for (let b = 0; b < 4; b++) {
        const j = Math.min(N - 1, Math.max(0, iy - 1 + b)), o = N * (j + N * k);
        const i0 = Math.max(0, ix - 1), i1 = ix, i2 = Math.min(N - 1, ix + 1), i3 = Math.min(N - 1, ix + 2);
        sy += wy[b] * (wx[0] * G[o + i0] + wx[1] * G[o + i1] + wx[2] * G[o + i2] + wx[3] * G[o + i3]);
      }
      sum += wz[c] * sy;
    }
    return sum + out2;
  };
}
function suzanneField(p) {
  const G = suzanneGrid(p.minHalf, p.puff), N = SUZ_N, vox = 2 * SUZ_EXTENT / N;
  let L = 0;
  for (let k = 0; k < N - 1; k++)
    for (let j = 0; j < N - 1; j++)
      for (let i = 0, o = N * (j + N * k); i < N - 1; i++, o++) {
        const g = G[o];
        L = Math.max(L, Math.hypot(G[o + 1] - g, G[o + N] - g, G[o + N * N] - g));
      }
  return scaled(gridField(G, N, SUZ_EXTENT), L / vox);
}
var sphere = (r) => (x, y, z) => Math.hypot(x, y, z) - r;
function ellipsoid(rx, ry, rz, taper = 0) {
  const m = Math.min(rx, ry, rz);
  return (x, y, z) => {
    const w = 1 + taper * Math.tanh(y / ry);
    return (Math.hypot(x / (rx * w), y / ry, z / (rz * w)) - 1) * m;
  };
}
function torus(R, r) {
  return (x, y, z) => Math.hypot(Math.hypot(x, z) - R, y) - r;
}
function roundBox2(b, r) {
  return (x, y, z) => {
    const dx = Math.abs(x) - b + r, dy = Math.abs(y) - b + r, dz = Math.abs(z) - b + r;
    const mx = Math.max(dx, 0), my = Math.max(dy, 0), mz = Math.max(dz, 0);
    return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(dx, dy, dz), 0) - r;
  };
}
function capsule(half, r) {
  return (x, y, z) => Math.hypot(x, y - Math.max(-half, Math.min(half, y)), z) - r;
}
var norm = (v) => {
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
};
var cyclic = (list) => list.flatMap(([a, b, c]) => [[a, b, c], [b, c, a], [c, a, b]]);
var signs = (v) => {
  const out2 = [];
  for (let m = 0; m < 8; m++) {
    const s = v.map((c, i) => m >> i & 1 ? -c : c);
    if (!out2.some((o) => o.every((c, i) => c === s[i]))) out2.push(s);
  }
  return out2;
};
var PLATONIC = {
  4: { normals: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(norm), ratio: 3 },
  6: { normals: cyclic([[1, 0, 0], [-1, 0, 0]]), ratio: Math.sqrt(3) },
  8: { normals: signs([1, 1, 1]).map(norm), ratio: Math.sqrt(3) },
  12: { normals: cyclic(signs([0, 1, PHI])).map(norm), ratio: 1.2584 },
  20: { normals: [...signs([1, 1, 1]), ...cyclic(signs([0, 1 / PHI, PHI]))].map(norm), ratio: 1.2584 }
};
function platonic(faces, round) {
  const { normals, ratio } = PLATONIC[faces];
  const rho = 1 / ratio, k = round * rho;
  const n = normals.flat(), F = normals.length;
  return (x, y, z) => {
    let m = -Infinity;
    const d = new Array(F);
    for (let i = 0; i < F; i++) {
      d[i] = n[i * 3] * x + n[i * 3 + 1] * y + n[i * 3 + 2] * z - rho;
      if (d[i] > m) m = d[i];
    }
    let s = 0;
    for (let i = 0; i < F; i++) s += Math.exp((d[i] - m) / k);
    return m + k * Math.log(s);
  };
}
var PRIMS = {
  sphere: () => sphere(1),
  egg: (q) => ellipsoid(q.r, 1.4 * q.r, q.r, q.taper),
  pebble: (q) => ellipsoid(1, q.ry, q.rz),
  torus: (q) => torus(0.7, q.tube),
  box: (q) => roundBox2(0.62, q.round * 0.62),
  capsule: (q) => capsule(q.half, q.r),
  platonic: (q) => platonic(q.faces, q.round)
};
var platonicRound = (rand, faces) => range3(rand, ...{ 4: [0.1, 0.14], 6: [0.08, 0.12], 8: [0.07, 0.1], 12: [0.045, 0.07], 20: [0.04, 0.06] }[faces]);
function randomPrim(rand, kind) {
  switch (kind) {
    case "egg":
      return { kind, r: 0.72, taper: range3(rand, 0.15, 0.25) };
    case "pebble":
      return { kind, ry: range3(rand, 0.55, 0.7), rz: range3(rand, 0.75, 0.9) };
    case "torus":
      return { kind, tube: range3(rand, 0.28, 0.4) };
    case "box":
      return { kind, round: range3(rand, 0.18, 0.35) };
    case "capsule":
      return { kind, half: range3(rand, 0.35, 0.55), r: range3(rand, 0.4, 0.5) };
    case "platonic": {
      const faces = pick4(rand, [4, 6, 8, 12, 20]);
      return { kind, faces, round: platonicRound(rand, faces) };
    }
    default:
      return { kind };
  }
}
function blendField(p) {
  const at = (q) => {
    const f = rotated(PRIMS[q.kind](q), q.R);
    const s = q.size, [ox, oy, oz] = q.pos;
    return (x, y, z) => f((x - ox) / s, (y - oy) / s, (z - oz) / s) * s;
  };
  const a = at(p.a), b = at(p.b);
  return lipschitz((x, y, z) => smin3(a(x, y, z), b(x, y, z), p.k), 1.35);
}
var out = (f, extent = 1.35) => ({ kind: "solid", f, extent, keep: Infinity });
var prim = (id, name, random, field, extra = {}) => ({
  id,
  name,
  family: "volumes",
  kind: "solid",
  random,
  ...extra,
  build: (p) => out(p.R ? rotated(field(p), p.R) : field(p))
});
var SHAPES4 = [
  {
    id: "trefoil",
    name: "Trefoil",
    family: "volumes",
    kind: "solid",
    cells: 1.1,
    random: (rand) => {
      const a = range3(rand, 0.42, 0.5);
      return { a, h: range3(rand, 1, 1.4), tube: range3(rand, 0.28, 0.34), swell: rand() < 0.6 ? range3(rand, 0.04, 0.1) : 0, phase: range3(rand, 0, TAU3) };
    },
    sliders: [
      { key: "width", name: "Knot width", min: 0.3, max: 0.6, value: 0.46, tip: "How far the knot's loops reach out from its centre." },
      { key: "height", name: "Knot height", min: 0.6, max: 1.6, value: 1.2, tip: "How much the knot rises and falls as it winds: low is flat, high is tall." },
      { key: "tube", name: "Tube", min: 0.22, max: 0.4, value: 0.31, tip: "Thickness of the knot's tube." },
      { key: "swell", name: "Swell", min: 0, max: 0.12, value: 0.06, tip: "Gentle bulges along the tube: 0 keeps it even." }
    ],
    fromSliders: (v) => ({ a: v.width, h: v.height, tube: v.tube, swell: v.swell, phase: 0.7 }),
    build: (p) => out(trefoilField(p), 1.9)
  },
  {
    // upright: the rotation (rows) that stands her up facing the camera, used instead of her principal axes. Her field
    // is turned so her eyes sit above her snout and she looks at the default camera, which is a little below her.
    id: "suzanne",
    name: "Suzanne",
    family: "volumes",
    kind: "solid",
    upright: [1, 0, 0, 0, 0.866, 0.5, 0, -0.5, 0.866],
    random: (rand) => ({ minHalf: range3(rand, 0.055, 0.07), puff: range3(rand, 0, 0.012) }),
    sliders: [
      { key: "thicken", name: "Thicken", min: 0.04, max: 0.09, value: 0.062, tip: "How much her thin parts (ears, brow) are thickened, so the lattice holds together there." },
      { key: "swell", name: "Swell", min: 0, max: 0.02, value: 6e-3, tip: "Swells her whole head slightly." }
    ],
    fromSliders: (v) => ({ minHalf: v.thicken, puff: v.swell }),
    build: (p) => out(suzanneField(p), 1.1)
  },
  prim("sphere", "Sphere", () => ({}), () => sphere(1), { sliders: [], fromSliders: () => ({}) }),
  prim("egg", "Egg", (rand) => randomPrim(rand, "egg"), (p) => lipschitz(PRIMS.egg(p), 1.35), {
    sliders: [{ key: "taper", name: "Taper", min: 0, max: 0.35, value: 0.2, tip: "How much narrower the top is than the bottom: 0 is an ellipsoid." }],
    fromSliders: (v) => ({ kind: "egg", r: 0.72, taper: v.taper })
  }),
  prim("torus", "Torus", (rand) => randomPrim(rand, "torus"), PRIMS.torus, {
    sliders: [{ key: "tube", name: "Tube", min: 0.2, max: 0.45, value: 0.34, tip: "Thickness of the ring's tube, against the size of the ring." }],
    fromSliders: (v) => ({ tube: v.tube })
  }),
  prim("rounded-cube", "Rounded cube", (rand) => randomPrim(rand, "box"), PRIMS.box, {
    sliders: [{ key: "round", name: "Edges", min: 0.08, max: 0.45, value: 0.26, tip: "How rounded the cube's edges and corners are." }],
    fromSliders: (v) => ({ round: v.round })
  }),
  ...[[4, "tetrahedron", "Tetrahedron", 0.12], [8, "octahedron-solid", "Octahedron", 0.085], [12, "dodecahedron", "Dodecahedron", 0.058], [20, "icosahedron", "Icosahedron", 0.05]].map(([faces, id, name, round]) => prim(id, name, (rand) => ({ kind: "platonic", faces, round: platonicRound(rand, faces) }), PRIMS.platonic, {
    sliders: [{ key: "round", name: "Edges", min: round * 0.6, max: round * 2.5, value: round, tip: "How rounded the edges and corners are." }],
    fromSliders: (v) => ({ kind: "platonic", faces, round: v.round })
  })),
  prim("capsule", "Capsule", (rand) => randomPrim(rand, "capsule"), PRIMS.capsule, {
    sliders: [
      { key: "length", name: "Length", min: 0.15, max: 0.7, value: 0.45, tip: "Length of the capsule's straight middle." },
      { key: "radius", name: "Radius", min: 0.3, max: 0.55, value: 0.45, tip: "Thickness of the capsule." }
    ],
    fromSliders: (v) => ({ half: v.length, r: v.radius })
  }),
  prim(
    "blend",
    "Blend",
    (rand) => {
      const kinds = ["sphere", "egg", "torus", "box", "capsule", "platonic"];
      const ka = pick4(rand, kinds);
      const kb = pick4(rand, kinds.filter((k) => k !== ka));
      const dir = norm([range3(rand, -1, 1), range3(rand, -0.6, 0.6), range3(rand, -1, 1)]);
      const o = range3(rand, 0.32, 0.45);
      const part = (kind, s) => ({ ...randomPrim(rand, kind), R: randomRotation(rand), size: range3(rand, 0.55, 0.7), pos: dir.map((c) => c * o * s) });
      return { a: part(ka, -1), b: part(kb, 1), k: range3(rand, 0.2, 0.35) };
    },
    blendField,
    {
      sliders: [{ key: "variant", name: "Variant", min: 0, max: 99, step: 1, value: 0, tip: "Which two solids are joined, their sizes and how they meet: each number is a different pair." }],
      fromSliders: null
    }
  )
];

// ../src_cv/cv/7/shapes/index.js
var SHAPES5 = [...SHAPES, ...SHAPES2, ...SHAPES3, ...SHAPES4];
function mulberry32(a) {
  return function() {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
var shapeById = (id) => SHAPES5.find((s) => s.id === id);
var shapeParams = (id, form) => shapeById(id).random(mulberry32(hashString(`${id}:${form}`)));
function shapeConfig(id, values, form = 0) {
  const def = shapeById(id);
  if (def.fromSliders && values) return def.fromSliders(values);
  if (def.sliders?.length && values) return shapeParams(id, Object.values(values).join(","));
  return shapeParams(id, form);
}

// ../src_cv/cv/7/surface.js
var lerp3 = (a, b, t) => a + (b - a) * t;
var Buf = class {
  constructor(Type, n = 1 << 14) {
    this.T = Type;
    this.a = new Type(n);
    this.n = 0;
  }
  reserve(k) {
    if (this.n + k <= this.a.length) return;
    let m = this.a.length * 2;
    while (m < this.n + k) m *= 2;
    const b = new this.T(m);
    b.set(this.a.subarray(0, this.n));
    this.a = b;
  }
  push(x) {
    if (this.n >= this.a.length) this.reserve(1);
    this.a[this.n++] = x;
  }
  push3(x, y, z) {
    this.reserve(3);
    const a = this.a, n = this.n;
    a[n] = x;
    a[n + 1] = y;
    a[n + 2] = z;
    this.n = n + 3;
  }
  get view() {
    return this.a.subarray(0, this.n);
  }
  slice() {
    return this.a.slice(0, this.n);
  }
};
var Heap = class {
  constructor(n = 1024) {
    this.k = new Float64Array(n);
    this.v = new Int32Array(n);
    this.n = 0;
  }
  push(key, val) {
    if (this.n >= this.k.length) {
      const k = new Float64Array(this.k.length * 2), v = new Int32Array(this.k.length * 2);
      k.set(this.k);
      v.set(this.v);
      this.k = k;
      this.v = v;
    }
    let i = this.n++;
    const K = this.k, V = this.v;
    while (i > 0) {
      const p = i - 1 >> 1;
      if (K[p] <= key) break;
      K[i] = K[p];
      V[i] = V[p];
      i = p;
    }
    K[i] = key;
    V[i] = val;
  }
  pop() {
    const K = this.k, V = this.v;
    const val = V[0];
    this.key = K[0];
    const n = --this.n;
    if (n > 0) {
      const key = K[n], v = V[n];
      let i = 0;
      for (; ; ) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && K[c + 1] < K[c]) c++;
        if (K[c] >= key) break;
        K[i] = K[c];
        V[i] = V[c];
        i = c;
      }
      K[i] = key;
      V[i] = v;
    }
    return val;
  }
};
function spacing(d, h, maxN, a0, a1) {
  const C = d.length;
  let total = 0;
  for (let i2 = 0; i2 < C; i2++) total += d[i2];
  const floor = 0.03 * total / C;
  const c = new Float64Array(C + 1);
  for (let i2 = 0; i2 < C; i2++) c[i2 + 1] = c[i2] + Math.max(d[i2], floor);
  total = c[C];
  const n = Math.max(8, Math.min(maxN, Math.ceil(total / h)));
  const out2 = new Float64Array(n + 1);
  let i = 0;
  for (let k = 0; k <= n; k++) {
    const target = total * k / n;
    while (i < C - 1 && c[i + 1] < target) i++;
    const f = (target - c[i]) / Math.max(c[i + 1] - c[i], 1e-12);
    out2[k] = a0 + (a1 - a0) * (i + Math.min(1, Math.max(0, f))) / C;
  }
  out2[0] = a0;
  out2[n] = a1;
  return out2;
}
var finite = (p) => p && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]);
function paramPatch(part0, h, out2, maxN = 1e3) {
  const C = 64;
  const sampleCoarse = (part2) => {
    const { fn: fn2, clip: clip2 } = part2, [u02, u12] = part2.u, [v02, v12] = part2.v;
    const g = new Array((C + 1) * (C + 1));
    for (let j = 0; j <= C; j++)
      for (let i = 0; i <= C; i++) {
        const u = lerp3(u02, u12, i / C), v = lerp3(v02, v12, j / C);
        const p = clip2 && clip2(u, v) >= 0 ? null : fn2(u, v);
        g[j * (C + 1) + i] = finite(p) ? p : null;
      }
    return g;
  };
  const dist = (a, b) => a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : 0;
  let part = part0, coarse = sampleCoarse(part);
  const lengths = (g) => {
    const rowLen2 = new Float64Array(C + 1), colLen2 = new Float64Array(C + 1);
    for (let j = 0; j <= C; j++) for (let i = 0; i < C; i++) rowLen2[j] += dist(g[j * (C + 1) + i], g[j * (C + 1) + i + 1]);
    for (let i = 0; i <= C; i++) for (let j = 0; j < C; j++) colLen2[i] += dist(g[j * (C + 1) + i], g[(j + 1) * (C + 1) + i]);
    return { rowLen: rowLen2, colLen: colLen2 };
  };
  let { rowLen, colLen } = lengths(coarse);
  const spread = (L) => {
    let mx = 0, mn = Infinity;
    for (const x of L) if (x > 0) {
      mx = Math.max(mx, x);
      mn = Math.min(mn, x);
    }
    return mx / Math.max(mn, mx * 1e-3);
  };
  if (spread(colLen) > 1.5 * spread(rowLen)) {
    const { fn: fn2, clip: clip2 } = part0;
    part = { fn: (u, v) => fn2(v, u), clip: clip2 ? (u, v) => clip2(v, u) : null, split: part0.split ? (u, v) => part0.split(v, u) : null, u: part0.v, v: part0.u };
    coarse = sampleCoarse(part);
    ({ rowLen, colLen } = lengths(coarse));
  }
  const { fn, clip, split } = part;
  const [u0, u1] = part.u, [v0, v1] = part.v;
  const du = new Float64Array(C), dv = new Float64Array(C);
  for (let j = 0; j <= C; j++) {
    if (!(rowLen[j] > 0)) continue;
    for (let i = 0; i < C; i++) du[i] = Math.max(du[i], dist(coarse[j * (C + 1) + i], coarse[j * (C + 1) + i + 1]) / rowLen[j]);
  }
  for (let j = 0; j < C; j++)
    for (let i = 0; i <= C; i++) dv[j] = Math.max(dv[j], dist(coarse[j * (C + 1) + i], coarse[(j + 1) * (C + 1) + i]));
  const vs = spacing(dv, h, maxN, v0, v1);
  const nv = vs.length - 1;
  const cu = new Float64Array(C + 1);
  {
    let tot = 0;
    for (let i = 0; i < C; i++) tot += du[i];
    const floor = 0.03 * tot / C;
    for (let i = 0; i < C; i++) cu[i + 1] = cu[i] + Math.max(du[i], floor);
  }
  const uAt = (n) => {
    const outU = new Float64Array(n + 1);
    let i = 0;
    for (let k = 0; k <= n; k++) {
      const target = cu[C] * k / n;
      while (i < C - 1 && cu[i + 1] < target) i++;
      const f = (target - cu[i]) / Math.max(cu[i + 1] - cu[i], 1e-12);
      outU[k] = u0 + (u1 - u0) * (i + Math.min(1, Math.max(0, f))) / C;
    }
    outU[0] = u0;
    outU[n] = u1;
    return outU;
  };
  const rows = [];
  let M = 0;
  for (let j = 0; j <= nv; j++) {
    const v = vs[j];
    let len = 0, prev = null, frac = 0;
    for (let i = 0; i <= C; i++) {
      const u = lerp3(u0, u1, i / C);
      const p = clip && clip(u, v) >= 0 ? null : fn(u, v);
      const q = finite(p) ? p : null;
      if (prev && q) {
        len += dist(prev, q);
        frac += (cu[i] - cu[i - 1]) / cu[C];
      }
      prev = q;
    }
    const n = Math.max(4, Math.min(maxN, Math.ceil(len * 1.03 / (h * Math.max(frac, 0.02)))));
    rows.push({ us: uAt(n), start: M });
    M += n + 1;
  }
  const U = new Float64Array(M), Vv = new Float64Array(M), G = new Float64Array(M * 3), Q = new Float64Array(M), ok = new Uint8Array(M), edge = new Uint8Array(M);
  for (let j = 0; j <= nv; j++) {
    const { us, start } = rows[j], n = us.length - 1;
    for (let i = 0; i <= n; i++) {
      const k = start + i, u = us[i], v = vs[j];
      U[k] = u;
      Vv[k] = v;
      edge[k] = i === 0 || i === n || j === 0 || j === nv ? 1 : 0;
      Q[k] = clip ? clip(u, v) : -1;
      if (Q[k] >= 0) continue;
      const p = fn(u, v);
      if (!finite(p)) continue;
      G[k * 3] = p[0];
      G[k * 3 + 1] = p[1];
      G[k * 3 + 2] = p[2];
      ok[k] = 1;
    }
  }
  const eu = (u1 - u0) * 2e-5, ev = (v1 - v0) * 2e-5;
  const ids = new Int32Array(M).fill(-1);
  const P = out2.P, S = out2.S;
  const UV = /* @__PURE__ */ new Map();
  const addVertex = (u, v, p, isEdge) => {
    const id = P.n / 3;
    if (split) UV.set(id, [u, v]);
    P.push3(p[0], p[1], p[2]);
    const ub = u + eu <= u1 ? u + eu : u - eu, vb = v + ev <= v1 ? v + ev : v - ev;
    for (const q of [fn(ub, v), fn(u, vb)]) {
      if (finite(q)) S.push3(q[0], q[1], q[2]);
      else S.push3(NaN, NaN, NaN);
    }
    out2.cand.push(isEdge ? 1 : 0);
    return id;
  };
  const gridVertex = (k) => {
    if (ids[k] < 0) ids[k] = addVertex(U[k], Vv[k], [G[k * 3], G[k * 3 + 1], G[k * 3 + 2]], edge[k]);
    return ids[k];
  };
  const cuts = /* @__PURE__ */ new Map();
  const cutVertex = (ka, kb) => {
    const key = ka < kb ? ka * M + kb : kb * M + ka;
    if (cuts.has(key)) return cuts.get(key);
    const kin = Q[ka] < 0 ? ka : kb, kout = kin === ka ? kb : ka;
    if (Q[kin] / (Q[kin] - Q[kout]) < 0.2 && ok[kin]) {
      const id2 = gridVertex(kin);
      cuts.set(key, id2);
      return id2;
    }
    const ua = U[ka], va = Vv[ka], ub = U[kb], vb = Vv[kb];
    let t0 = 0, t1 = 1, q0 = Q[ka], q1 = Q[kb];
    let t = q0 / (q0 - q1);
    for (let it = 0; it < 3; it++) {
      const q = clip(lerp3(ua, ub, t), lerp3(va, vb, t));
      if (q < 0 === q0 < 0) {
        t0 = t;
        q0 = q;
      } else {
        t1 = t;
        q1 = q;
      }
      t = t0 + (t1 - t0) * q0 / (q0 - q1);
    }
    const u = lerp3(ua, ub, t), v = lerp3(va, vb, t), p = fn(u, v);
    const id = finite(p) ? addVertex(u, v, p, false) : -1;
    cuts.set(key, id);
    return id;
  };
  const T = out2.T;
  const fan = (pv) => {
    for (let m = 1; m + 1 < pv.length; m++) T.push3(pv[0], pv[m], pv[m + 1]);
  };
  const splits = /* @__PURE__ */ new Map();
  const splitVertex = (a, b) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (splits.has(key)) return splits.get(key);
    const [ua, va] = UV.get(a), [ub, vb] = UV.get(b);
    let t0 = 0, t1 = 1, q0 = split(ua, va), q1 = split(ub, vb);
    let t = q0 / (q0 - q1);
    for (let it = 0; it < 8; it++) {
      const q = split(lerp3(ua, ub, t), lerp3(va, vb, t));
      if (q < 0 === q0 < 0) {
        t0 = t;
        q0 = q;
      } else {
        t1 = t;
        q1 = q;
      }
      t = t0 + (t1 - t0) * q0 / (q0 - q1);
    }
    const u = lerp3(ua, ub, t), v = lerp3(va, vb, t), p = fn(u, v);
    const id = finite(p) ? addVertex(u, v, p, true) : -1;
    splits.set(key, id);
    return id;
  };
  const face = (pv) => {
    if (!split) return fan(pv);
    const q = pv.map((id) => {
      const [u, v] = UV.get(id);
      return split(u, v);
    });
    if (q.every((x) => x < 0) || q.every((x) => x >= 0)) return fan(pv);
    const lo = [], hi = [];
    for (let m = 0; m < pv.length; m++) {
      const n = (m + 1) % pv.length;
      (q[m] < 0 ? lo : hi).push(pv[m]);
      if (q[m] < 0 !== q[n] < 0) {
        const c = splitVertex(pv[m], pv[n]);
        if (c < 0) return;
        lo.push(c);
        hi.push(c);
      }
    }
    fan(lo);
    fan(hi);
  };
  const tri = (ka, kb, kc) => {
    const ia = Q[ka] < 0, ib = Q[kb] < 0, ic = Q[kc] < 0;
    if (ia && ib && ic) {
      if (ok[ka] && ok[kb] && ok[kc]) face([gridVertex(ka), gridVertex(kb), gridVertex(kc)]);
      return;
    }
    if (!ia && !ib && !ic) return;
    const ks = [ka, kb, kc], poly = [];
    for (let m = 0; m < 3; m++) {
      const k1 = ks[m], k2 = ks[(m + 1) % 3], in1 = Q[k1] < 0, in2 = Q[k2] < 0;
      if (in1) {
        if (!ok[k1]) return;
        poly.push(gridVertex(k1));
      }
      if (in1 !== in2) {
        const c = cutVertex(k1, k2);
        if (c < 0) return;
        poly.push(c);
      }
    }
    const pv = poly.filter((x, i) => x !== poly[(i + 1) % poly.length]);
    face(pv);
  };
  const d2 = (a, b) => ok[a] && ok[b] ? (G[a * 3] - G[b * 3]) ** 2 + (G[a * 3 + 1] - G[b * 3 + 1]) ** 2 + (G[a * 3 + 2] - G[b * 3 + 2]) ** 2 : Infinity;
  for (let j = 0; j < nv; j++) {
    const A = rows[j], B = rows[j + 1];
    const na = A.us.length - 1, nb = B.us.length - 1;
    let i = 0, k = 0;
    while (i < na || k < nb) {
      const a = A.start + i, b = B.start + k;
      let stepA;
      if (i >= na) stepA = false;
      else if (k >= nb) stepA = true;
      else {
        const ta = A.us[i + 1], tb = B.us[k + 1];
        const da = d2(a + 1, b), db = d2(a, b + 1);
        stepA = da === db ? ta <= tb : da < db;
      }
      if (stepA) {
        tri(a, a + 1, b);
        i++;
      } else {
        tri(a, b + 1, b);
        k++;
      }
    }
  }
}
function paramMesh(parts, h) {
  const out2 = { P: new Buf(Float64Array), S: new Buf(Float64Array), T: new Buf(Uint32Array), cand: new Buf(Uint8Array) };
  for (const part of parts) paramPatch(part, h, out2);
  const P = out2.P.slice(), S = out2.S.slice(), T = out2.T.slice(), cand = out2.cand.slice();
  const nv = P.length / 3;
  let ext = 0;
  for (let i = 0; i < P.length; i++) ext = Math.max(ext, Math.abs(P[i]));
  const w = weld(P, T, cand, ext * 2e-5);
  const m = manifold(w.P, w.T);
  return { P: m.P, S: compactStencil(compactStencil(S, w.keep), m.keep), T: m.T };
}
function manifold(P, T) {
  const nv = P.length / 3;
  const E = edgesOf(T, nv);
  const rep = new Int32Array(T.length).map((_, i) => i);
  const find = (x) => {
    while (rep[x] !== x) x = rep[x] = rep[rep[x]];
    return x;
  };
  const corner = (t, v) => t * 3 + (T[t * 3] === v ? 0 : T[t * 3 + 1] === v ? 1 : 2);
  const join = (t, u, a, b) => {
    for (const v of [a, b]) {
      const x = find(corner(t, v)), y = find(corner(u, v));
      if (x !== y) rep[x] = y;
    }
  };
  const many = /* @__PURE__ */ new Map();
  for (let h = 0; h < T.length; h++) {
    const id = E.triEdge[h];
    if (E.nt[id] <= 2) continue;
    if (!many.has(id)) many.set(id, []);
    many.get(id).push(h / 3 | 0);
  }
  for (let id = 0; id < E.count; id++) if (E.nt[id] === 2) join(E.t0[id], E.t1[id], E.a[id], E.b[id]);
  for (const [id, tris] of many) {
    if (tris.length % 2) continue;
    const a = E.a[id], b = E.b[id];
    const dx = P[b * 3] - P[a * 3], dy = P[b * 3 + 1] - P[a * 3 + 1], dz = P[b * 3 + 2] - P[a * 3 + 2];
    const dl = Math.hypot(dx, dy, dz) || 1;
    const d = [dx / dl, dy / dl, dz / dl];
    const e1 = Math.abs(d[0]) < 0.9 ? [0, -d[2], d[1]] : [-d[2], 0, d[0]];
    const l1 = Math.hypot(...e1);
    for (let k = 0; k < 3; k++) e1[k] /= l1;
    const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
    const ang = tris.map((t) => {
      const c = T[t * 3] !== a && T[t * 3] !== b ? T[t * 3] : T[t * 3 + 1] !== a && T[t * 3 + 1] !== b ? T[t * 3 + 1] : T[t * 3 + 2];
      const wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2];
      return { t, a: Math.atan2(wx * e2[0] + wy * e2[1] + wz * e2[2], wx * e1[0] + wy * e1[1] + wz * e1[2]) };
    }).sort((x, y) => x.a - y.a);
    const half = ang.length / 2;
    for (let i = 0; i < half; i++) join(ang[i].t, ang[i + half].t, a, b);
  }
  const copy = new Int32Array(T.length).fill(-1);
  const keep = [];
  const Tn = new Uint32Array(T.length);
  for (let h = 0; h < T.length; h++) {
    const r = find(h);
    if (copy[r] < 0) {
      copy[r] = keep.length;
      keep.push(T[h]);
    }
    Tn[h] = copy[r];
  }
  const Pn = new Float64Array(keep.length * 3);
  keep.forEach((v, i) => {
    Pn[i * 3] = P[v * 3];
    Pn[i * 3 + 1] = P[v * 3 + 1];
    Pn[i * 3 + 2] = P[v * 3 + 2];
  });
  return { P: Pn, T: Tn, keep: Int32Array.from(keep) };
}
function compactStencil(S, keep) {
  const out2 = new Float64Array(keep.length * 6);
  for (let i = 0; i < keep.length; i++) out2.set(S.subarray(keep[i] * 6, keep[i] * 6 + 6), i * 6);
  return out2;
}
function weld(P, T, cand, tol) {
  const nv = P.length / 3;
  const rep = new Int32Array(nv).map((_, i) => i);
  const find = (x) => {
    while (rep[x] !== x) x = rep[x] = rep[rep[x]];
    return x;
  };
  const list = [];
  for (let i = 0; i < nv; i++) if (cand[i]) list.push(i);
  list.sort((a, b) => P[a * 3] - P[b * 3]);
  for (let m = 0; m < list.length; m++) {
    const a = list[m];
    for (let q = m + 1; q < list.length; q++) {
      const b = list[q];
      if (P[b * 3] - P[a * 3] > tol) break;
      if (Math.abs(P[a * 3 + 1] - P[b * 3 + 1]) <= tol && Math.abs(P[a * 3 + 2] - P[b * 3 + 2]) <= tol) {
        const ra = find(a), rb = find(b);
        if (ra !== rb) rep[Math.max(ra, rb)] = Math.min(ra, rb);
      }
    }
  }
  const Tn = new Buf(Uint32Array, T.length);
  for (let t = 0; t < T.length; t += 3) {
    const a = find(T[t]), b = find(T[t + 1]), c = find(T[t + 2]);
    if (a === b || b === c || a === c) continue;
    Tn.push3(a, b, c);
  }
  return compact(P, Tn.slice());
}
function compact(P, T) {
  const nv = P.length / 3;
  const map = new Int32Array(nv).fill(-1);
  const keep = [];
  for (let t = 0; t < T.length; t++) {
    const v = T[t];
    if (map[v] < 0) {
      map[v] = keep.length;
      keep.push(v);
    }
  }
  const Pn = new Float64Array(keep.length * 3);
  keep.forEach((v, i) => {
    Pn[i * 3] = P[v * 3];
    Pn[i * 3 + 1] = P[v * 3 + 1];
    Pn[i * 3 + 2] = P[v * 3 + 2];
  });
  const Tn = new Uint32Array(T.length);
  for (let t = 0; t < T.length; t++) Tn[t] = map[T[t]];
  return { P: Pn, T: Tn, keep: Int32Array.from(keep) };
}
function decimate(P, T, short, long, passes = 3) {
  const nv = P.length / 3;
  let Tc = T.slice();
  const fn = (t, out2, moved = -1, to = -1) => {
    const a = (Tc[t * 3] === moved ? to : Tc[t * 3]) * 3, b = (Tc[t * 3 + 1] === moved ? to : Tc[t * 3 + 1]) * 3, c = (Tc[t * 3 + 2] === moved ? to : Tc[t * 3 + 2]) * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    out2[0] = uy * vz - uz * vy;
    out2[1] = uz * vx - ux * vz;
    out2[2] = ux * vy - uy * vx;
    return out2;
  };
  const n0 = new Float64Array(3), n1 = new Float64Array(3);
  const mark = new Int32Array(nv), ringA = new Int32Array(4096), ringB = new Int32Array(4096);
  let stamp = 0;
  const short2 = short * short, long2 = long * long;
  for (let pass = 0; pass < passes; pass++) {
    const E = edgesOf(Tc, nv);
    const vs = new Uint32Array(nv + 1);
    for (let i = 0; i < Tc.length; i++) vs[Tc[i] + 1]++;
    for (let v = 0; v < nv; v++) vs[v + 1] += vs[v];
    const vt = new Uint32Array(Tc.length), fill = vs.slice(0, nv);
    for (let i = 0; i < Tc.length; i++) vt[fill[Tc[i]]++] = i / 3 | 0;
    const onBnd = new Uint8Array(nv);
    for (let e = 0; e < E.count; e++) if (E.nt[e] !== 2) onBnd[E.a[e]] = onBnd[E.b[e]] = 1;
    const NB = 32, bucket = new Uint8Array(E.count), cnt = new Uint32Array(NB + 1);
    let nShort = 0;
    for (let e = 0; e < E.count; e++) {
      const a = E.a[e] * 3, b = E.b[e] * 3;
      const l2 = (P[a] - P[b]) ** 2 + (P[a + 1] - P[b + 1]) ** 2 + (P[a + 2] - P[b + 2]) ** 2;
      if (l2 >= short2) {
        bucket[e] = 255;
        continue;
      }
      bucket[e] = Math.min(NB - 1, Math.floor(Math.sqrt(l2 / short2) * NB));
      cnt[bucket[e] + 1]++;
      nShort++;
    }
    if (!nShort) break;
    for (let k = 0; k < NB; k++) cnt[k + 1] += cnt[k];
    const order = new Uint32Array(nShort);
    for (let e = 0; e < E.count; e++) if (bucket[e] !== 255) order[cnt[bucket[e]]++] = e;
    const lock = new Uint8Array(nv);
    const ringOf = (v, buf) => {
      stamp++;
      let n = 0;
      for (let i = vs[v]; i < vs[v + 1]; i++) {
        const t = vt[i] * 3;
        for (let k = 0; k < 3; k++) {
          const x = Tc[t + k];
          if (x !== v && mark[x] !== stamp) {
            mark[x] = stamp;
            buf[n++] = x;
          }
        }
      }
      return n;
    };
    let done = 0;
    const tryCollapse = (from, to, e) => {
      if (onBnd[from] && (!onBnd[to] || E.nt[e] !== 1)) return false;
      const nb = ringOf(to, ringB);
      const sb = stamp;
      const na = ringOf(from, ringA);
      let common = 0;
      for (let i = 0; i < nb; i++) if (mark[ringB[i]] === stamp) common++;
      if (common !== E.nt[e]) return false;
      const tx = P[to * 3], ty = P[to * 3 + 1], tz = P[to * 3 + 2];
      for (let i = 0; i < na; i++) {
        const x = ringA[i] * 3;
        if ((P[x] - tx) ** 2 + (P[x + 1] - ty) ** 2 + (P[x + 2] - tz) ** 2 > long2) return false;
      }
      for (let i = vs[from]; i < vs[from + 1]; i++) {
        const t = vt[i];
        if (Tc[t * 3] === to || Tc[t * 3 + 1] === to || Tc[t * 3 + 2] === to) continue;
        fn(t, n0);
        fn(t, n1, from, to);
        const l0 = Math.hypot(n0[0], n0[1], n0[2]), l1 = Math.hypot(n1[0], n1[1], n1[2]);
        if (!(l1 > 0) || n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < 0.5 * l0 * l1) return false;
      }
      return sb >= 0;
    };
    for (const e of order) {
      const a = E.a[e], b = E.b[e];
      if (lock[a] || lock[b]) continue;
      let from = -1, to = -1;
      if (tryCollapse(b, a, e)) {
        from = b;
        to = a;
      } else if (tryCollapse(a, b, e)) {
        from = a;
        to = b;
      }
      if (from < 0) continue;
      lock[from] = lock[to] = 1;
      const na = ringOf(from, ringA);
      for (let i = 0; i < na; i++) lock[ringA[i]] = 1;
      const nb = ringOf(to, ringB);
      for (let i = 0; i < nb; i++) lock[ringB[i]] = 1;
      done++;
      for (let i = vs[from]; i < vs[from + 1]; i++) {
        const t = vt[i];
        for (let k = 0; k < 3; k++) if (Tc[t * 3 + k] === from) Tc[t * 3 + k] = to;
      }
    }
    const Tn = new Buf(Uint32Array, Tc.length);
    for (let t = 0; t < Tc.length; t += 3) {
      const a = Tc[t], b = Tc[t + 1], c = Tc[t + 2];
      if (a !== b && b !== c && a !== c) Tn.push3(a, b, c);
    }
    Tc = Tn.slice();
    if (done < nv * 2e-3) break;
  }
  return compact(P, Tc);
}
function gradient(f, x, y, z, f0, e, out2) {
  out2[0] = (f(x + e, y, z) - f0) / e;
  out2[1] = (f(x, y + e, z) - f0) / e;
  out2[2] = (f(x, y, z + e) - f0) / e;
  return out2;
}
function implicitMesh(f, lo, hi, h, { keep = Infinity, relax = 2, onProgress = null, offset = null } = {}) {
  const SC = 4;
  const nc = [0, 1, 2].map((a) => Math.max(2, Math.ceil((hi[a] - lo[a]) / (h * SC))));
  const [nx, ny, nz] = nc.map((c) => c * SC + 1);
  const NXY = nx * ny;
  const [cx, cy, cz] = nc, cnx = cx + 1, cny = cy + 1;
  const Cv = new Float32Array(cnx * cny * (cz + 1));
  for (let k = 0, o = 0; k <= cz; k++)
    for (let j = 0; j <= cy; j++)
      for (let i = 0; i <= cx; i++, o++) {
        const v = f(lo[0] + i * SC * h, lo[1] + j * SC * h, lo[2] + k * SC * h);
        Cv[o] = Number.isFinite(v) ? v : 1e3;
      }
  if (offset !== null) normalise2(Cv, cnx, cny, cz + 1, SC * h, offset);
  const act = new Uint8Array(cx * cy * cz);
  const reach2 = SC * h * 1.8;
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) {
        const o = i + cnx * (j + cny * k);
        const c = [Cv[o], Cv[o + 1], Cv[o + cnx], Cv[o + cnx + 1], Cv[o + cnx * cny], Cv[o + cnx * cny + 1], Cv[o + cnx * cny + cnx], Cv[o + cnx * cny + cnx + 1]];
        let neg = 0, mn = Infinity, slope = 0;
        for (let m = 0; m < 8; m++) {
          if (c[m] < 0) neg++;
          mn = Math.min(mn, Math.abs(c[m]));
          for (let b = 1; b <= 4; b <<= 1) if (!(m & b)) slope = Math.max(slope, Math.abs(c[m] - c[m | b]));
        }
        if (neg > 0 && neg < 8 || mn < slope / (SC * h) * reach2) act[i + cx * (j + cy * k)] = 1;
      }
  const act2 = new Uint8Array(act.length);
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) {
        if (!act[i + cx * (j + cy * k)]) continue;
        for (let c = Math.max(0, k - 1); c <= Math.min(cz - 1, k + 1); c++)
          for (let b = Math.max(0, j - 1); b <= Math.min(cy - 1, j + 1); b++)
            for (let a = Math.max(0, i - 1); a <= Math.min(cx - 1, i + 1); a++) act2[a + cx * (b + cy * c)] = 1;
      }
  const F = new Float32Array(NXY * nz).fill(NaN);
  const blocks = [];
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) if (act2[i + cx * (j + cy * k)]) blocks.push(i, j, k);
  for (let b = 0; b < blocks.length; b += 3) {
    const i0 = blocks[b] * SC, j0 = blocks[b + 1] * SC, k0 = blocks[b + 2] * SC;
    for (let k = k0; k <= k0 + SC; k++)
      for (let j = j0; j <= j0 + SC; j++)
        for (let i = i0; i <= i0 + SC; i++) {
          const o = i + nx * j + NXY * k;
          if (F[o] === F[o]) continue;
          const v = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
          F[o] = Number.isFinite(v) ? v : 1e3;
        }
  }
  if (offset !== null) normalise2(F, nx, ny, nz, h, offset);
  onProgress?.(0.5);
  const CX = nx - 1, CXY = (nx - 1) * (ny - 1);
  const cellVert = new Int32Array(CXY * (nz - 1)).fill(-1);
  const P = new Buf(Float64Array);
  const corner = [0, 1, nx, nx + 1, NXY, NXY + 1, NXY + nx, NXY + nx + 1];
  const c8 = new Float64Array(8);
  for (let b = 0; b < blocks.length; b += 3) {
    const i0 = blocks[b] * SC, j0 = blocks[b + 1] * SC, k0 = blocks[b + 2] * SC;
    for (let k = k0; k < k0 + SC; k++)
      for (let j = j0; j < j0 + SC; j++)
        for (let i = i0; i < i0 + SC; i++) {
          const o = i + nx * j + NXY * k;
          let neg = 0, bad = false;
          for (let m = 0; m < 8; m++) {
            const v = F[o + corner[m]];
            if (v !== v) {
              bad = true;
              break;
            }
            c8[m] = v;
            if (v < 0) neg++;
          }
          if (bad || neg === 0 || neg === 8) continue;
          let x = 0, y = 0, z = 0, n = 0;
          for (let m = 0; m < 8; m++)
            for (let bit = 1; bit <= 4; bit <<= 1) {
              if (m & bit || c8[m] < 0 === c8[m | bit] < 0) continue;
              const t = c8[m] / (c8[m] - c8[m | bit]);
              x += (m & 1) + (bit === 1 ? t : 0);
              y += (m >> 1 & 1) + (bit === 2 ? t : 0);
              z += (m >> 2) + (bit === 4 ? t : 0);
              n++;
            }
          cellVert[i + CX * j + CXY * k] = P.n / 3;
          P.push3(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
        }
  }
  const T = new Buf(Uint32Array);
  const Pv = P.view;
  const dd = (a, b) => (Pv[a * 3] - Pv[b * 3]) ** 2 + (Pv[a * 3 + 1] - Pv[b * 3 + 1]) ** 2 + (Pv[a * 3 + 2] - Pv[b * 3 + 2]) ** 2;
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) {
      const t = b;
      b = d;
      d = t;
    }
    if (dd(a, c) <= dd(b, d)) {
      T.push3(a, b, c);
      T.push3(a, c, d);
    } else {
      T.push3(a, b, d);
      T.push3(b, c, d);
    }
  };
  for (let b = 0; b < blocks.length; b += 3) {
    const i0 = blocks[b] * SC, j0 = blocks[b + 1] * SC, k0 = blocks[b + 2] * SC;
    for (let k = k0; k < k0 + SC; k++)
      for (let j = j0; j < j0 + SC; j++)
        for (let i = i0; i < i0 + SC; i++) {
          if (i < 1 || j < 1 || k < 1) continue;
          const o = i + nx * j + NXY * k;
          const v0 = F[o];
          if (v0 !== v0) continue;
          const c0 = i + CX * j + CXY * k;
          const s0 = v0 < 0;
          const fx = F[o + 1], fy = F[o + nx], fz = F[o + NXY];
          if (fx === fx && fx < 0 !== s0) quad(cellVert[c0 - CX - CXY], cellVert[c0 - CXY], cellVert[c0], cellVert[c0 - CX], !s0);
          if (fy === fy && fy < 0 !== s0) quad(cellVert[c0 - 1 - CXY], cellVert[c0 - 1], cellVert[c0], cellVert[c0 - CXY], !s0);
          if (fz === fz && fz < 0 !== s0) quad(cellVert[c0 - 1 - CX], cellVert[c0 - CX], cellVert[c0], cellVert[c0 - 1], !s0);
        }
  }
  let mesh2 = keepComponents(P.slice(), T.slice(), keep);
  onProgress?.(0.7);
  const sample = (x, y, z) => {
    let fx = (x - lo[0]) / h, fy = (y - lo[1]) / h, fz = (z - lo[2]) / h;
    fx = Math.min(nx - 1.001, Math.max(0, fx));
    fy = Math.min(ny - 1.001, Math.max(0, fy));
    fz = Math.min(nz - 1.001, Math.max(0, fz));
    const i = fx | 0, j = fy | 0, k = fz | 0, tx = fx - i, ty = fy - j, tz = fz - k;
    const o = i + nx * j + NXY * k;
    const a = F[o], b = F[o + 1], c = F[o + nx], d = F[o + nx + 1], e2 = F[o + NXY], g2 = F[o + NXY + 1], q = F[o + NXY + nx], r = F[o + NXY + nx + 1];
    const a0 = a + (b - a) * tx, a1 = c + (d - c) * tx, a2 = e2 + (g2 - e2) * tx, a3 = q + (r - q) * tx;
    const b0 = a0 + (a1 - a0) * ty, b1 = a2 + (a3 - a2) * ty;
    return b0 + (b1 - b0) * tz;
  };
  const { P: MP, T: MT } = mesh2;
  const nv = MP.length / 3;
  const adj = adjacency(MT, nv);
  const g = new Float64Array(3);
  const next = new Float64Array(MP.length);
  for (let r = 0; r < relax; r++) {
    for (let v = 0; v < nv; v++) {
      const x = MP[v * 3], y = MP[v * 3 + 1], z = MP[v * 3 + 2];
      let sx = 0, sy = 0, sz = 0;
      const e0 = adj.start[v], e1 = adj.start[v + 1];
      for (let e2 = e0; e2 < e1; e2++) {
        const u = adj.list[e2] * 3;
        sx += MP[u];
        sy += MP[u + 1];
        sz += MP[u + 2];
      }
      const n = e1 - e0;
      const f0 = sample(x, y, z);
      const ex = 0.5 * h;
      g[0] = sample(x + ex, y, z) - sample(x - ex, y, z);
      g[1] = sample(x, y + ex, z) - sample(x, y - ex, z);
      g[2] = sample(x, y, z + ex) - sample(x, y, z - ex);
      const gl = Math.hypot(g[0], g[1], g[2]);
      if (!n || !(gl > 0) || f0 !== f0) {
        next[v * 3] = x;
        next[v * 3 + 1] = y;
        next[v * 3 + 2] = z;
        continue;
      }
      g[0] /= gl;
      g[1] /= gl;
      g[2] /= gl;
      let dx = sx / n - x, dy = sy / n - y, dz = sz / n - z;
      const dn = dx * g[0] + dy * g[1] + dz * g[2];
      dx = (dx - dn * g[0]) * 0.5;
      dy = (dy - dn * g[1]) * 0.5;
      dz = (dz - dn * g[2]) * 0.5;
      const px = x + dx, py = y + dy, pz = z + dz;
      const f1 = sample(px, py, pz);
      const step = Math.max(-0.5 * h, Math.min(0.5 * h, f1 / (gl / h)));
      next[v * 3] = px - step * g[0];
      next[v * 3 + 1] = py - step * g[1];
      next[v * 3 + 2] = pz - step * g[2];
    }
    MP.set(next);
  }
  const N = new Float64Array(MP.length);
  const e = h * 0.01;
  for (let v = 0; v < nv; v++) {
    let x = MP[v * 3], y = MP[v * 3 + 1], z = MP[v * 3 + 2];
    for (let it = 0; it < 2; it++) {
      const f0 = f(x, y, z);
      gradient(f, x, y, z, f0, e, g);
      const gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2];
      if (!(gg > 1e-20)) break;
      let k = offset === null ? f0 / gg : (f0 / Math.sqrt(gg) + offset) / Math.sqrt(gg);
      const len = Math.abs(k) * Math.sqrt(gg);
      if (len > 0.6 * h) k *= 0.6 * h / len;
      x -= k * g[0];
      y -= k * g[1];
      z -= k * g[2];
    }
    const gl = Math.hypot(g[0], g[1], g[2]) || 1;
    MP[v * 3] = x;
    MP[v * 3 + 1] = y;
    MP[v * 3 + 2] = z;
    N[v * 3] = g[0] / gl;
    N[v * 3 + 1] = g[1] / gl;
    N[v * 3 + 2] = g[2] / gl;
  }
  return { P: MP, T: MT, N };
}
function normalise2(F, nx, ny, nz, h, offset) {
  const NXY = nx * ny, out2 = new Float32Array(F.length);
  for (let k = 0, o = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++, o++) {
        const v = F[o];
        if (v !== v) {
          out2[o] = NaN;
          continue;
        }
        const d = (a, b, step) => {
          const p = b ? F[o + step] : NaN, m = a ? F[o - step] : NaN;
          if (p === p && m === m) return (p - m) / (2 * h);
          if (p === p) return (p - v) / h;
          if (m === m) return (v - m) / h;
          return 0;
        };
        const gx = d(i > 0, i < nx - 1, 1), gy = d(j > 0, j < ny - 1, nx), gz = d(k > 0, k < nz - 1, NXY);
        const gl = Math.hypot(gx, gy, gz);
        out2[o] = gl > 1e-12 ? v / gl + offset : v > 0 ? 1e3 : -1e3;
      }
  F.set(out2);
}
function keepComponents(P, T, keep = Infinity) {
  const nv = P.length / 3;
  const rep = new Int32Array(nv).map((_, i) => i);
  const find = (x) => {
    while (rep[x] !== x) x = rep[x] = rep[rep[x]];
    return x;
  };
  for (let t = 0; t < T.length; t += 3) {
    const a = find(T[t]), b = find(T[t + 1]), c = find(T[t + 2]);
    rep[b] = a;
    rep[find(c)] = a;
  }
  const size = new Uint32Array(nv);
  for (let t = 0; t < T.length; t += 3) size[find(T[t])]++;
  let max = 0;
  for (let v = 0; v < nv; v++) max = Math.max(max, size[v]);
  const Tn = new Buf(Uint32Array, T.length);
  for (let t = 0; t < T.length; t += 3) {
    const s = size[find(T[t])];
    if (s === max || s >= keep * max) Tn.push3(T[t], T[t + 1], T[t + 2]);
  }
  return compact(P, Tn.slice());
}
function adjacency(T, nv) {
  const edges = edgesOf(T, nv);
  const cnt = new Uint32Array(nv + 1);
  for (let e = 0; e < edges.count; e++) {
    cnt[edges.a[e] + 1]++;
    cnt[edges.b[e] + 1]++;
  }
  for (let v = 0; v < nv; v++) cnt[v + 1] += cnt[v];
  const list = new Uint32Array(cnt[nv]);
  const fill = cnt.slice(0, nv);
  for (let e = 0; e < edges.count; e++) {
    list[fill[edges.a[e]]++] = edges.b[e];
    list[fill[edges.b[e]]++] = edges.a[e];
  }
  return { start: cnt, list, edges };
}
function edgesOf(T, nv) {
  const nt = T.length / 3;
  const cnt = new Uint32Array(nv + 1);
  for (let h = 0; h < T.length; h++) {
    const a = T[h], b = T[h % 3 === 2 ? h - 2 : h + 1];
    cnt[Math.min(a, b) + 1]++;
  }
  for (let v = 0; v < nv; v++) cnt[v + 1] += cnt[v];
  const hb = new Uint32Array(T.length), hh = new Uint32Array(T.length);
  const fill = cnt.slice(0, nv);
  for (let h = 0; h < T.length; h++) {
    const a = T[h], b = T[h % 3 === 2 ? h - 2 : h + 1];
    const lo = Math.min(a, b), p = fill[lo]++;
    hb[p] = Math.max(a, b);
    hh[p] = h;
  }
  const triEdge = new Int32Array(T.length);
  const A = new Buf(Uint32Array, T.length / 2 + 16), B = new Buf(Uint32Array, T.length / 2 + 16);
  const T0 = new Buf(Int32Array, T.length / 2 + 16), T1 = new Buf(Int32Array, T.length / 2 + 16), NT = new Buf(Uint8Array, T.length / 2 + 16);
  for (let v = 0; v < nv; v++) {
    const s = cnt[v], e = cnt[v + 1];
    for (let p = s; p < e; p++) {
      if (hb[p] === 4294967295) continue;
      const b = hb[p], id = A.n;
      A.push(v);
      B.push(b);
      T0.push(hh[p] / 3 | 0);
      T1.push(-1);
      let n = 1;
      triEdge[hh[p]] = id;
      for (let q = p + 1; q < e; q++) {
        if (hb[q] !== b) continue;
        hb[q] = 4294967295;
        triEdge[hh[q]] = id;
        if (n === 1) T1.a[id] = hh[q] / 3 | 0;
        n++;
      }
      NT.push(Math.min(n, 255));
    }
  }
  return { count: A.n, a: A.slice(), b: B.slice(), t0: T0.slice(), t1: T1.slice(), nt: NT.slice(), triEdge, nTri: nt };
}
function orient(T, nv) {
  const nt = T.length / 3;
  const E = edgesOf(T, nv);
  const flip = new Uint8Array(nt), seen = new Uint8Array(nt), seam = new Uint8Array(E.count);
  const dir = (t, a) => {
    const c = T[t * 3] === a ? 0 : T[t * 3 + 1] === a ? 1 : 2;
    return c;
  };
  const sameDir = (t, u, a, b) => {
    const ca = dir(t, a), cb = dir(t, b);
    let ft = (cb - ca + 3) % 3 === 1;
    if (flip[t]) ft = !ft;
    const ua = dir(u, a), ub = dir(u, b);
    let fu = (ub - ua + 3) % 3 === 1;
    if (flip[u]) fu = !fu;
    return ft === fu;
  };
  const stack = new Int32Array(nt);
  for (let s = 0; s < nt; s++) {
    if (seen[s]) continue;
    seen[s] = 1;
    let top = 0;
    stack[top++] = s;
    while (top) {
      const t = stack[--top];
      for (let e = 0; e < 3; e++) {
        const id = E.triEdge[t * 3 + e];
        if (E.nt[id] !== 2) continue;
        const u = E.t0[id] === t ? E.t1[id] : E.t0[id];
        if (u === t) continue;
        const a = E.a[id], b = E.b[id];
        if (!seen[u]) {
          seen[u] = 1;
          if (sameDir(t, u, a, b)) flip[u] = 1;
          stack[top++] = u;
        } else if (sameDir(t, u, a, b)) seam[id] = 1;
      }
    }
  }
  const rep = new Int32Array(T.length).map((_, i) => i);
  const find = (x) => {
    while (rep[x] !== x) x = rep[x] = rep[rep[x]];
    return x;
  };
  const cornerOf = (t, v) => t * 3 + dir(t, v);
  for (let id = 0; id < E.count; id++) {
    if (E.nt[id] !== 2 || seam[id]) continue;
    const t = E.t0[id], u = E.t1[id];
    for (const v of [E.a[id], E.b[id]]) {
      const x = find(cornerOf(t, v)), y = find(cornerOf(u, v));
      if (x !== y) rep[x] = y;
    }
  }
  const copy = new Int32Array(T.length).fill(-1);
  const canon = new Buf(Int32Array, nv + 16);
  const Tn = new Uint32Array(T.length);
  for (let h = 0; h < T.length; h++) {
    const r = find(h);
    if (copy[r] < 0) {
      copy[r] = canon.n;
      canon.push(T[h]);
    }
    Tn[h] = copy[r];
  }
  for (let t = 0; t < nt; t++) {
    if (!flip[t]) continue;
    const x = Tn[t * 3 + 1];
    Tn[t * 3 + 1] = Tn[t * 3 + 2];
    Tn[t * 3 + 2] = x;
  }
  const bnd = new Buf(Uint32Array);
  for (let id = 0; id < E.count; id++) if (E.nt[id] === 1) {
    bnd.push(E.a[id]);
    bnd.push(E.b[id]);
  }
  return { T: Tn, canon: canon.slice(), seams: seam.reduce((s, x) => s + x, 0), boundary: bnd.slice(), welded: E };
}

// ../src_cv/cv/7/hollow.js
var REF_T = 0.028;
var LAYER_GAP = 0.03;
var LIGHT_CLEAR = 0.04;
var LIP_STEPS = 4;
var LIP_STEPS_LITE = 3;
var BEAD_STEPS = 6;
var MODES = {
  single: [{ thick: 1, cell: 1, kind: 0 }]
};
function hash(x, y, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(s | 0, 1013904223);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
function vnoise(x, y, z, s) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(hash(ix, iy, iz, s), hash(ix + 1, iy, iz, s), fx), l(hash(ix, iy + 1, iz, s), hash(ix + 1, iy + 1, iz, s), fx), fy),
    l(l(hash(ix, iy, iz + 1, s), hash(ix + 1, iy, iz + 1, s), fx), l(hash(ix, iy + 1, iz + 1, s), hash(ix + 1, iy + 1, iz + 1, s), fx), fy),
    fz
  );
}
var smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function boxOf(P) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3)
    for (let a = 0; a < 3; a++) {
      const v = P[i + a];
      if (v < lo[a]) lo[a] = v;
      if (v > hi[a]) hi[a] = v;
    }
  return { lo, hi };
}
function fitInto(P, also) {
  const { lo, hi } = boxOf(P);
  const c = [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2);
  let r = 0;
  for (let i = 0; i < P.length; i += 3) r = Math.max(r, Math.hypot(P[i] - c[0], P[i + 1] - c[1], P[i + 2] - c[2]));
  const f = FIT / (r || 1);
  for (const A of [P, ...also]) if (A) for (let i = 0; i < A.length; i += 3) for (let a = 0; a < 3; a++) A[i + a] = (A[i + a] - c[a]) * f;
}
function stencilFrom(P, N, e) {
  const S = new Float64Array(P.length / 3 * 6);
  for (let v = 0; v < P.length / 3; v++) {
    const nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
    const ax = Math.abs(nx) < 0.9 ? 1 : 0, ay = ax ? 0 : 1;
    let t1x = -ay * nz, t1y = ax * nz, t1z = ay * nx - ax * ny;
    const l = Math.hypot(t1x, t1y, t1z) || 1;
    t1x /= l;
    t1y /= l;
    t1z /= l;
    const t2x = ny * t1z - nz * t1y, t2y = nz * t1x - nx * t1z, t2z = nx * t1y - ny * t1x;
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], o = v * 6;
    S[o] = x + e * t1x;
    S[o + 1] = y + e * t1y;
    S[o + 2] = z + e * t1z;
    S[o + 3] = x + e * t2x;
    S[o + 4] = y + e * t2y;
    S[o + 5] = z + e * t2z;
  }
  return S;
}
function clipMesh(P, N, T, Q) {
  const nv = P.length / 3;
  const Pn = new Buf(Float64Array), Nn = new Buf(Float64Array), Tn = new Buf(Uint32Array);
  const map = new Int32Array(nv).fill(-1);
  const keepV = (v) => {
    if (map[v] < 0) {
      map[v] = Pn.n / 3;
      Pn.push3(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      Nn.push3(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]);
    }
    return map[v];
  };
  const cuts = /* @__PURE__ */ new Map();
  const cut = (a, b) => {
    const key = a < b ? a * nv + b : b * nv + a;
    let id = cuts.get(key);
    if (id !== void 0) return id;
    const t = Q[a] / (Q[a] - Q[b]);
    id = Pn.n / 3;
    Pn.push3(P[a * 3] + (P[b * 3] - P[a * 3]) * t, P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * t, P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * t);
    Nn.push3(N[a * 3] + (N[b * 3] - N[a * 3]) * t, N[a * 3 + 1] + (N[b * 3 + 1] - N[a * 3 + 1]) * t, N[a * 3 + 2] + (N[b * 3 + 2] - N[a * 3 + 2]) * t);
    cuts.set(key, id);
    return id;
  };
  for (let t = 0; t < T.length; t += 3) {
    const k = [T[t], T[t + 1], T[t + 2]];
    const inn = k.map((v) => Q[v] < 0);
    if (inn[0] && inn[1] && inn[2]) {
      Tn.push3(keepV(k[0]), keepV(k[1]), keepV(k[2]));
      continue;
    }
    if (!inn[0] && !inn[1] && !inn[2]) continue;
    const poly = [];
    for (let m = 0; m < 3; m++) {
      const a = k[m], b = k[(m + 1) % 3];
      if (inn[m]) poly.push(keepV(a));
      if (inn[m] !== inn[(m + 1) % 3]) poly.push(cut(a, b));
    }
    for (let m = 1; m + 1 < poly.length; m++) Tn.push3(poly[0], poly[m], poly[m + 1]);
  }
  return { P: Pn.slice(), N: Nn.slice(), T: Tn.slice() };
}
function sheetBase(shape, hs, areaRef) {
  let ext = 0;
  const pts = [];
  for (const part of shape.parts) {
    for (let j = 0; j <= 24; j++)
      for (let i = 0; i <= 24; i++) {
        const u = part.u[0] + (part.u[1] - part.u[0]) * i / 24, v = part.v[0] + (part.v[1] - part.v[0]) * j / 24;
        if (part.clip && part.clip(u, v) >= 0) continue;
        const p = part.fn(u, v);
        if (p && Number.isFinite(p[0] + p[1] + p[2])) pts.push(p);
      }
  }
  const c = [0, 1, 2].map((k) => (Math.min(...pts.map((p) => p[k])) + Math.max(...pts.map((p) => p[k]))) / 2);
  for (const p of pts) ext = Math.max(ext, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]));
  let area = 0;
  for (const part of shape.parts) {
    const n = 24, g = [];
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const u = part.u[0] + (part.u[1] - part.u[0]) * i / n, v = part.v[0] + (part.v[1] - part.v[0]) * j / n;
        const p = part.clip && part.clip(u, v) >= 0 ? null : part.fn(u, v);
        g.push(p && Number.isFinite(p[0] + p[1] + p[2]) ? p : null);
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = g[j * (n + 1) + i], b = g[j * (n + 1) + i + 1], c2 = g[(j + 1) * (n + 1) + i];
        if (!a || !b || !c2) continue;
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c2[0] - a[0], vy = c2[1] - a[1], vz = c2[2] - a[2];
        area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      }
  }
  area *= (FIT / ext) ** 2;
  const coarsen = Math.max(0.75, Math.sqrt(area / areaRef));
  const m = paramMesh(shape.parts, hs * ext / FIT * coarsen);
  const rails = shape.rails?.length ? Float64Array.from(shape.rails) : null;
  fitInto(m.P, [m.S, rails]);
  if (shape.deform) {
    shape.deform(m.P);
    shape.deform(m.S);
    if (rails) shape.deform(rails);
    fitInto(m.P, [m.S, rails]);
  }
  return { P: m.P, S: m.S, T: m.T, rails, coarsen };
}
function implicitSheetBase(shape, hs) {
  const { f, lo, hi, clip } = shape.implicit;
  const ext = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
  const h = hs * ext / FIT;
  const pad = 4 * h;
  const m = implicitMesh(f, lo.map((v) => v - pad), hi.map((v) => v + pad), h, { keep: 0.05 });
  const Q = new Float64Array(m.P.length / 3);
  for (let v = 0; v < Q.length; v++) Q[v] = clip(m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]);
  const c = clipMesh(m.P, m.N, m.T, Q);
  const g = new Float64Array(3);
  for (let v = 0; v < c.P.length / 3; v++) {
    let x = c.P[v * 3], y = c.P[v * 3 + 1], z = c.P[v * 3 + 2];
    for (let it = 0; it < 2; it++) {
      const f0 = f(x, y, z);
      gradient(f, x, y, z, f0, h * 0.01, g);
      const gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2];
      if (!(gg > 1e-20)) break;
      x -= f0 * g[0] / gg;
      y -= f0 * g[1] / gg;
      z -= f0 * g[2] / gg;
    }
    const gl = Math.hypot(g[0], g[1], g[2]) || 1;
    c.P[v * 3] = x;
    c.P[v * 3 + 1] = y;
    c.P[v * 3 + 2] = z;
    c.N[v * 3] = g[0] / gl;
    c.N[v * 3 + 1] = g[1] / gl;
    c.N[v * 3 + 2] = g[2] / gl;
  }
  const S = stencilFrom(c.P, c.N, h * 0.02);
  fitInto(c.P, [S]);
  if (shape.deform) {
    shape.deform(c.P);
    shape.deform(S);
    fitInto(c.P, [S]);
  }
  return { P: c.P, S, T: c.T, rails: null, coarsen: 1 };
}
function solidBase(shape, hs, progress, areaRef) {
  const { f, extent } = shape;
  const C = 40, ch = 2 * extent / C;
  let reach2 = 0, crossings = 0;
  const inside = new Uint8Array((C + 1) ** 3);
  for (let k = 0, o = 0; k <= C; k++)
    for (let j = 0; j <= C; j++)
      for (let i = 0; i <= C; i++, o++) {
        const x = -extent + i * ch, y = -extent + j * ch, z = -extent + k * ch;
        if (f(x, y, z) < 0) {
          reach2 = Math.max(reach2, Math.hypot(x, y, z));
          inside[o] = 1;
        }
        if (i && inside[o] !== inside[o - 1]) crossings++;
        if (j && inside[o] !== inside[o - C - 1]) crossings++;
        if (k && inside[o] !== inside[o - (C + 1) ** 2]) crossings++;
      }
  reach2 = Math.max(reach2 + ch, 0.2);
  const scale = reach2 / 0.95;
  const area = crossings * ch * ch / 1.5 / (scale * scale);
  const coarsen = Math.max(1, Math.sqrt(area / areaRef));
  const h = hs * scale * coarsen;
  const B = Math.min(extent, reach2 + 4 * h);
  const m = implicitMesh(f, [-B, -B, -B], [B, B, B], h, { keep: shape.keep, onProgress: (x) => progress(0.1 + 0.3 * x) });
  for (let i = 0; i < m.P.length; i++) m.P[i] /= scale;
  const S = stencilFrom(m.P, m.N, h / scale * 0.02);
  let rails = null;
  if (shape.rails?.length) {
    const segs = [];
    for (const line of shape.rails) for (let i = 0; i < line.length; i++) segs.push(...line[i].map((c) => c / scale), ...line[(i + 1) % line.length].map((c) => c / scale));
    rails = Float64Array.from(segs);
  }
  const sites = shape.sites ? Float64Array.from(shape.sites, (c) => c / scale) : null;
  const inner = (inset, coarse) => {
    const mi = implicitMesh(f, [-B, -B, -B], [B, B, B], h * coarse, { keep: 0.12, offset: inset * scale });
    for (let i = 0; i < mi.P.length; i++) mi.P[i] /= scale;
    return { P: mi.P, S: stencilFrom(mi.P, mi.N, h * coarse / scale * 0.02), T: mi.T };
  };
  return { P: m.P, S, T: m.T, rails, sites, siteKeep: shape.siteKeep, siteSpacing: shape.siteSpacing ? shape.siteSpacing / scale : 0, inner, coarsen, scale };
}
function principalAxes(P, T) {
  const C = [0, 0, 0, 0, 0, 0];
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const w = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    const x = (P[a] + P[b] + P[c]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
    C[0] += w * x * x;
    C[1] += w * y * y;
    C[2] += w * z * z;
    C[3] += w * x * y;
    C[4] += w * y * z;
    C[5] += w * x * z;
  }
  return axesFrom(C);
}
function axesFrom(C) {
  const A = [[C[0], C[3], C[5]], [C[3], C[1], C[4]], [C[5], C[4], C[2]]];
  const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 30; it++) {
    let p = 0, q = 1;
    if (Math.abs(A[0][2]) > Math.abs(A[p][q])) p = 0, q = 2;
    if (Math.abs(A[1][2]) > Math.abs(A[p][q])) p = 1, q = 2;
    if (Math.abs(A[p][q]) < 1e-12) break;
    const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), c = Math.cos(th), s = Math.sin(th);
    for (let r = 0; r < 3; r++) {
      const a2 = A[r][p], b2 = A[r][q];
      A[r][p] = c * a2 - s * b2;
      A[r][q] = s * a2 + c * b2;
    }
    for (let r = 0; r < 3; r++) {
      const a2 = A[p][r], b2 = A[q][r];
      A[p][r] = c * a2 - s * b2;
      A[q][r] = s * a2 + c * b2;
    }
    for (let r = 0; r < 3; r++) {
      const a2 = V[r][p], b2 = V[r][q];
      V[r][p] = c * a2 - s * b2;
      V[r][q] = s * a2 + c * b2;
    }
  }
  const ev = [0, 1, 2].sort((a2, b2) => A[b2][b2] - A[a2][a2]);
  if (A[ev[0]][ev[0]] < 1.25 * A[ev[2]][ev[2]]) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const axis = (e) => {
    const v = [V[0][e], V[1][e], V[2][e]];
    const big = v.reduce((m, c, i) => Math.abs(c) > Math.abs(v[m]) ? i : m, 0);
    return v[big] < 0 ? v.map((c) => -c) : v;
  };
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const across = (n, w) => {
    const d = w[0] * n[0] + w[1] * n[1] + w[2] * n[2], v = [w[0] - d * n[0], w[1] - d * n[1], w[2] - d * n[2]];
    const l = Math.hypot(...v);
    return l > 0.3 ? v.map((c) => c / l) : null;
  };
  const e0 = A[ev[0]][ev[0]], e1 = A[ev[1]][ev[1]], e2 = A[ev[2]][ev[2]];
  if (e0 < 1.15 * e1) {
    const z = axis(ev[2]);
    const x = across(z, [1, 0, 0]) ?? across(z, [0, 1, 0]);
    const y = cross(z, x);
    return [...x, ...y, ...z];
  }
  if (e1 < 1.15 * e2) {
    const x = axis(ev[0]);
    const z = across(x, [0, 0, 1]) ?? across(x, [0, 1, 0]);
    const y = cross(z, x);
    return [...x, ...y, ...z];
  }
  const a = axis(ev[0]), b = axis(ev[1]);
  return [...a, ...b, ...cross(a, b)];
}
function distanceGrid(P, g, box = boxOf(P)) {
  const nv = P.length / 3;
  const { lo, hi } = box;
  const o = lo.map((v) => v - 3 * g);
  const n = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / g) + 7);
  const [nx, ny, nz] = n, NXY = nx * ny, N = NXY * nz;
  const idx = new Int32Array(N).fill(-1), D = new Float32Array(N).fill(Infinity);
  const d2 = (node, v) => {
    const k = node / NXY | 0, r = node - k * NXY, j = r / nx | 0, i = r - j * nx;
    return (o[0] + i * g - P[v * 3]) ** 2 + (o[1] + j * g - P[v * 3 + 1]) ** 2 + (o[2] + k * g - P[v * 3 + 2]) ** 2;
  };
  for (let v = 0; v < nv; v++) {
    const i0 = Math.round((P[v * 3] - o[0]) / g), j0 = Math.round((P[v * 3 + 1] - o[1]) / g), k0 = Math.round((P[v * 3 + 2] - o[2]) / g);
    for (let k = k0 - 1; k <= k0 + 1; k++)
      for (let j = j0 - 1; j <= j0 + 1; j++)
        for (let i = i0 - 1; i <= i0 + 1; i++) {
          const node = i + nx * j + NXY * k, d = d2(node, v);
          if (d < D[node]) {
            D[node] = d;
            idx[node] = v;
          }
        }
  }
  const offs = [];
  for (let c = -1; c <= 0; c++)
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) if (c < 0 || b < 0 || b === 0 && a < 0) offs.push(a + nx * b + NXY * c);
  const no = offs.length;
  for (const s of [1, -1]) {
    for (let kk = 1; kk < nz - 1; kk++) {
      const k = s > 0 ? kk : nz - 1 - kk, z = o[2] + k * g;
      for (let jj = 1; jj < ny - 1; jj++) {
        const j = s > 0 ? jj : ny - 1 - jj, y = o[1] + j * g;
        for (let ii = 1; ii < nx - 1; ii++) {
          const i = s > 0 ? ii : nx - 1 - ii, node = i + nx * j + NXY * k, x = o[0] + i * g;
          let best = D[node], bv = idx[node];
          for (let m = 0; m < no; m++) {
            const v = idx[node + s * offs[m]];
            if (v < 0 || v === bv) continue;
            const d = (x - P[v * 3]) ** 2 + (y - P[v * 3 + 1]) ** 2 + (z - P[v * 3 + 2]) ** 2;
            if (d < best) {
              best = d;
              bv = v;
            }
          }
          D[node] = best;
          idx[node] = bv;
        }
      }
    }
  }
  for (let i = 0; i < N; i++) D[i] = Math.sqrt(D[i]);
  const data = { D, lo: o, n, g };
  const nearest = (x, y, z) => {
    const i = Math.min(nx - 1, Math.max(0, Math.round((x - o[0]) / g))), j = Math.min(ny - 1, Math.max(0, Math.round((y - o[1]) / g))), k = Math.min(nz - 1, Math.max(0, Math.round((z - o[2]) / g)));
    return idx[i + nx * j + NXY * k];
  };
  return { at: gridSampler(data), nearest, data, lo: o, n, g, box: [o, [o[0] + (nx - 1) * g, o[1] + (ny - 1) * g, o[2] + (nz - 1) * g]] };
}
function gridSampler({ D, lo: o, n, g }) {
  const [nx, ny, nz] = n, NXY = nx * ny;
  return (x, y, z) => {
    let fx = (x - o[0]) / g, fy = (y - o[1]) / g, fz = (z - o[2]) / g;
    const out2 = Math.hypot(Math.max(0, -fx, fx - (nx - 1.001)), Math.max(0, -fy, fy - (ny - 1.001)), Math.max(0, -fz, fz - (nz - 1.001))) * g;
    fx = Math.min(nx - 1.001, Math.max(0, fx));
    fy = Math.min(ny - 1.001, Math.max(0, fy));
    fz = Math.min(nz - 1.001, Math.max(0, fz));
    const i = fx | 0, j = fy | 0, k = fz | 0, tx = fx - i, ty = fy - j, tz = fz - k;
    const q = i + nx * j + NXY * k;
    const a0 = D[q] + (D[q + 1] - D[q]) * tx, a1 = D[q + nx] + (D[q + nx + 1] - D[q + nx]) * tx;
    const a2 = D[q + NXY] + (D[q + NXY + 1] - D[q + NXY]) * tx, a3 = D[q + NXY + nx] + (D[q + NXY + nx + 1] - D[q + NXY + nx]) * tx;
    const b0 = a0 + (a1 - a0) * ty, b1 = a2 + (a3 - a2) * ty;
    return b0 + (b1 - b0) * tz + out2;
  };
}
function edgeLengths(P, adj) {
  const nv = adj.start.length - 1;
  const len = new Float32Array(adj.list.length);
  for (let v = 0; v < nv; v++)
    for (let e = adj.start[v]; e < adj.start[v + 1]; e++) {
      const u = adj.list[e];
      len[e] = Math.hypot(P[u * 3] - P[v * 3], P[u * 3 + 1] - P[v * 3 + 1], P[u * 3 + 2] - P[v * 3 + 2]);
    }
  return len;
}
function smoothScalar(X, adj, passes) {
  const nv = X.length, tmp = new Float32Array(nv);
  for (let p = 0; p < passes; p++) {
    for (let v = 0; v < nv; v++) {
      let s = X[v], n = 1;
      for (let e = adj.start[v]; e < adj.start[v + 1]; e++) {
        s += X[adj.list[e]];
        n++;
      }
      tmp[v] = s / n;
    }
    X.set(tmp);
  }
}
function segmentDistance(P, adj, segs, seeds, reach2) {
  const nv = P.length / 3;
  const D = new Float64Array(nv).fill(reach2), seg = new Int32Array(nv).fill(-1);
  const dist = (v, s) => {
    const o = s * 6, ax = segs[o], ay = segs[o + 1], az = segs[o + 2];
    const dx = segs[o + 3] - ax, dy = segs[o + 4] - ay, dz = segs[o + 5] - az;
    const px = P[v * 3] - ax, py = P[v * 3 + 1] - ay, pz = P[v * 3 + 2] - az;
    const ll = dx * dx + dy * dy + dz * dz;
    let t = ll > 0 ? (px * dx + py * dy + pz * dz) / ll : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - dx * t, py - dy * t, pz - dz * t);
  };
  const heap = new Heap();
  for (let i = 0; i < seeds.length; i += 2) {
    const v = seeds[i], s = seeds[i + 1], d = dist(v, s);
    if (d < D[v]) {
      D[v] = d;
      seg[v] = s;
      heap.push(d, v);
    }
  }
  while (heap.n) {
    const v = heap.pop();
    if (heap.key > D[v]) continue;
    const s = seg[v];
    for (let e = adj.start[v]; e < adj.start[v + 1]; e++) {
      const u = adj.list[e];
      const d = dist(u, s);
      if (d < D[u] && d < reach2) {
        D[u] = d;
        seg[u] = s;
        heap.push(d, u);
      }
    }
  }
  const Gd = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) {
    const s = seg[v];
    if (s < 0) continue;
    const o = s * 6, ax = segs[o], ay = segs[o + 1], az = segs[o + 2];
    const dx = segs[o + 3] - ax, dy = segs[o + 4] - ay, dz = segs[o + 5] - az;
    const px = P[v * 3] - ax, py = P[v * 3 + 1] - ay, pz = P[v * 3 + 2] - az;
    const ll = dx * dx + dy * dy + dz * dz;
    let t = ll > 0 ? (px * dx + py * dy + pz * dz) / ll : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t, l = Math.hypot(qx, qy, qz);
    if (l > 1e-9) {
      Gd[v * 3] = qx / l;
      Gd[v * 3 + 1] = qy / l;
      Gd[v * 3 + 2] = qz / l;
    }
  }
  return { D, G: Gd };
}
function prepare(desc, progress = () => {
}) {
  const t0 = performance.now();
  const times = {};
  const mark = (name) => times[name] = Math.round(performance.now() - t0);
  const rand = mulberry32(desc.seed >>> 0);
  const def = shapeById(desc.shape);
  const shape = def.build(shapeConfig(desc.shape, desc.values, desc.form));
  const sheet2 = shape.kind === "sheet";
  let L = desc.h;
  const hs = L * (sheet2 ? FIT : 0.95) / desc.size;
  const areaRef = 5 * ((sheet2 ? FIT : 0.95) / desc.size) ** 2;
  const base2 = sheet2 ? shape.parts ? sheetBase(shape, hs, areaRef) : implicitSheetBase(shape, hs) : solidBase(shape, hs, progress, areaRef);
  L *= base2.coarsen;
  mark("surface");
  progress(0.45);
  let ext = 0;
  for (let i = 0; i < base2.P.length; i += 3) ext = Math.max(ext, Math.hypot(base2.P[i], base2.P[i + 1], base2.P[i + 2]));
  const K = desc.size / ext;
  const R = def.upright ?? principalAxes(base2.P, base2.T);
  const toFrame = (A) => {
    if (!A) return;
    for (let i = 0; i < A.length; i += 3) {
      const x0 = A[i], y0 = A[i + 1], z0 = A[i + 2];
      const x = R[0] * x0 + R[1] * y0 + R[2] * z0, y = R[3] * x0 + R[4] * y0 + R[5] * z0, z = R[6] * x0 + R[7] * y0 + R[8] * z0;
      A[i] = x * K;
      A[i + 1] = y * K;
      A[i + 2] = z * K;
    }
  };
  let recipes = sheet2 || !base2.inner ? MODES.single : MODES[desc.mode].slice(0, desc.mode === "nested" ? desc.count : void 0);
  const parts = [{ P: base2.P, S: base2.S, T: base2.T }];
  if (recipes.length > 1) {
    let inset = 0;
    for (let l = 1; l < recipes.length; l++) {
      inset += 0.5 * REF_T * (recipes[l - 1].thick + recipes[l].thick) + LAYER_GAP;
      const m = base2.inner(inset / K, 1.15);
      if (m.T.length / 3 < 0.12 * (parts[0].T.length / 3) * (1 / 1.15) ** 2) break;
      parts.push(m);
      progress(0.45 + 0.05 * l);
    }
    recipes = recipes.slice(0, parts.length);
  }
  mark("layers");
  const layerOf = [];
  for (const part of parts) {
    for (const A of [part.P, part.S]) toFrame(A);
    const d = decimate(part.P, part.T, 0.62 * L, 1.4 * L);
    const S = new Float64Array(d.keep.length * 6);
    for (let i = 0; i < d.keep.length; i++) S.set(part.S.subarray(d.keep[i] * 6, d.keep[i] * 6 + 6), i * 6);
    part.P = d.P;
    part.T = d.T;
    part.S = S;
  }
  for (const A of [base2.rails, base2.sites]) toFrame(A);
  {
    const nP = parts.reduce((n, p) => n + p.P.length, 0), nT = parts.reduce((n, p) => n + p.T.length, 0);
    const P = new Float64Array(nP), S = new Float64Array(nP * 2), T2 = new Uint32Array(nT);
    let op = 0, ot = 0;
    parts.forEach((part, l) => {
      P.set(part.P, op);
      S.set(part.S, op * 2);
      for (let i = 0; i < part.T.length; i++) T2[ot + i] = part.T[i] + op / 3;
      for (let i = 0; i < part.P.length / 3; i++) layerOf.push(l);
      op += part.P.length;
      ot += part.T.length;
    });
    base2.P = P;
    base2.S = S;
    base2.T = T2;
  }
  const layerW = Uint8Array.from(layerOf);
  mark("decimate");
  const or = orient(base2.T, base2.P.length / 3);
  const canon = or.canon, T = or.T;
  const nw = base2.P.length / 3, ns = canon.length;
  const Ps = new Float64Array(ns * 3);
  for (let v = 0; v < ns; v++) for (let a = 0; a < 3; a++) Ps[v * 3 + a] = base2.P[canon[v] * 3 + a];
  const face = new Float64Array(ns * 3);
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
    const ux = Ps[b] - Ps[a], uy = Ps[b + 1] - Ps[a + 1], uz = Ps[b + 2] - Ps[a + 2];
    const vx = Ps[c] - Ps[a], vy = Ps[c + 1] - Ps[a + 1], vz = Ps[c + 2] - Ps[a + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    for (const o of [a, b, c]) {
      face[o] += cx;
      face[o + 1] += cy;
      face[o + 2] += cz;
    }
  }
  const Ns = new Float32Array(ns * 3);
  for (let v = 0; v < ns; v++) {
    const o = canon[v] * 6, S = base2.S, q = canon[v] * 3, BP = base2.P;
    const ax = S[o] - BP[q], ay = S[o + 1] - BP[q + 1], az = S[o + 2] - BP[q + 2];
    const bx = S[o + 3] - BP[q], by = S[o + 4] - BP[q + 1], bz = S[o + 5] - BP[q + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    let l = Math.hypot(nx, ny, nz);
    const fx = face[v * 3], fy = face[v * 3 + 1], fz = face[v * 3 + 2], fl = Math.hypot(fx, fy, fz) || 1;
    let ok = l > 0 && Number.isFinite(l);
    if (ok) {
      nx /= l;
      ny /= l;
      nz /= l;
      const d = (nx * fx + ny * fy + nz * fz) / fl;
      if (Math.abs(d) < 0.7) ok = false;
      else if (d < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
    }
    if (!ok) {
      nx = fx / fl;
      ny = fy / fl;
      nz = fz / fl;
    }
    Ns[v * 3] = nx;
    Ns[v * 3 + 1] = ny;
    Ns[v * 3 + 2] = nz;
  }
  const Nw = new Float32Array(nw * 3);
  for (let v = ns - 1; v >= 0; v--) for (let a = 0; a < 3; a++) Nw[canon[v] * 3 + a] = Ns[v * 3 + a];
  const Pw = base2.P, Tw = base2.T;
  mark("orient");
  const adj = adjacency(Tw, nw);
  const elen = edgeLengths(Pw, adj);
  let area = 0;
  for (let t = 0; t < Tw.length; t += 3) {
    if (layerW[Tw[t]]) continue;
    const a = Tw[t] * 3, b = Tw[t + 1] * 3, c = Tw[t + 2] * 3;
    const ux = Pw[b] - Pw[a], uy = Pw[b + 1] - Pw[a + 1], uz = Pw[b + 2] - Pw[a + 2];
    const vx = Pw[c] - Pw[a], vy = Pw[c + 1] - Pw[a + 1], vz = Pw[c + 2] - Pw[a + 2];
    area += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
  }
  const grid = distanceGrid(Pw, Math.max(0.02, 1.8 * L));
  mark("grid");
  const sampled = (v) => v % 3 === 0;
  const fill = (X) => {
    const known = new Uint8Array(nw);
    for (let v = 0; v < nw; v++) known[v] = sampled(v) ? 1 : 0;
    for (let pass = 0; pass < 8; pass++) {
      let missing = 0;
      for (let v = 0; v < nw; v++) {
        if (known[v]) continue;
        let sum = 0, n = 0;
        for (let e = adj.start[v]; e < adj.start[v + 1]; e++) if (known[adj.list[e]] === 1) {
          sum += X[adj.list[e]];
          n++;
        }
        if (n) {
          X[v] = sum / n;
          known[v] = 2;
        } else missing++;
      }
      for (let v = 0; v < nw; v++) if (known[v] === 2) known[v] = 1;
      if (!missing) break;
    }
  };
  const clear = new Float32Array(nw).fill(0.6), clearIn = new Float32Array(nw).fill(0.6);
  const thr = 0.6 * L + 0.25 * grid.g;
  for (let v = 0; v < nw; v++) {
    if (!sampled(v)) continue;
    const px = Pw[v * 3], py = Pw[v * 3 + 1], pz = Pw[v * 3 + 2], nx = Nw[v * 3], ny = Nw[v * 3 + 1], nz = Nw[v * 3 + 2];
    let best = 0.6;
    for (const sgn of [-1, 1]) {
      let t = 1.5 * grid.g;
      for (let it = 0; it < 48 && t < best; it++) {
        const qx = px + sgn * nx * t, qy = py + sgn * ny * t, qz = pz + sgn * nz * t;
        const d = grid.at(qx, qy, qz);
        if (d < thr) {
          const u = grid.nearest(qx, qy, qz);
          if (u < 0 || Math.abs(nx * Nw[u * 3] + ny * Nw[u * 3 + 1] + nz * Nw[u * 3 + 2]) > 0.6) best = t;
          break;
        }
        t += Math.max(0.9 * (d - thr), 0.3 * grid.g);
      }
      if (sgn < 0) clearIn[v] = best;
    }
    clear[v] = best;
  }
  fill(clear);
  fill(clearIn);
  smoothScalar(clear, adj, 2);
  smoothScalar(clearIn, adj, 2);
  const aoTop = new Float32Array(nw), aoBot = new Float32Array(nw);
  {
    const R2 = 0.16, dirs = [[0, 0, 1], [0.6, 0, 0.8], [-0.3, 0.52, 0.8], [-0.3, -0.52, 0.8], [0.86, 0.5, 0.1], [-0.86, 0.5, 0.1], [0, -1, 0.1]];
    for (let v = 0; v < nw; v++) {
      if (!sampled(v)) continue;
      const px = Pw[v * 3], py = Pw[v * 3 + 1], pz = Pw[v * 3 + 2], nx = Nw[v * 3], ny = Nw[v * 3 + 1], nz = Nw[v * 3 + 2];
      const ax = Math.abs(nx) < 0.9 ? 1 : 0, ay = ax ? 0 : 1;
      let t1x = -ay * nz, t1y = ax * nz, t1z = ay * nx - ax * ny;
      const l = Math.hypot(t1x, t1y, t1z) || 1;
      t1x /= l;
      t1y /= l;
      t1z /= l;
      const t2x = ny * t1z - nz * t1y, t2y = nz * t1x - nx * t1z, t2z = nx * t1y - ny * t1x;
      for (const sgn of [1, -1]) {
        let open = 0;
        for (const [a, b, c] of dirs) {
          const dx = t1x * a + t2x * b + sgn * nx * c, dy = t1y * a + t2y * b + sgn * ny * c, dz = t1z * a + t2z * b + sgn * nz * c;
          let t = 1.4 * grid.g, vis = 1;
          while (t < R2) {
            const d = grid.at(px + dx * t, py + dy * t, pz + dz * t);
            if (d < thr) {
              vis = 0.15 + 0.85 * (t / R2) ** 2;
              break;
            }
            t += Math.max(0.8 * (d - thr), 0.5 * grid.g);
          }
          open += vis;
        }
        (sgn > 0 ? aoTop : aoBot)[v] = open / dirs.length;
      }
    }
    fill(aoTop);
    fill(aoBot);
  }
  const kappa = new Float32Array(nw);
  for (let v = 0; v < nw; v++) {
    let s = 0, n = 0;
    for (let e = adj.start[v]; e < adj.start[v + 1]; e++) {
      const u = adj.list[e];
      const d = Nw[v * 3] * Nw[u * 3] + Nw[v * 3 + 1] * Nw[u * 3 + 1] + Nw[v * 3 + 2] * Nw[u * 3 + 2];
      s += Math.sqrt(Math.max(0, 2 - 2 * Math.abs(d))) / Math.max(elen[e], 1e-6);
      n++;
    }
    kappa[v] = n ? s / n : 0;
  }
  smoothScalar(kappa, adj, 4);
  mark("fields");
  const nCells = desc.cells * (def.cells ?? 1) * Math.min(1.5, Math.max(0.7, Math.sqrt(area / 3.5)));
  const rho0 = Math.sqrt(area / (1.25 * nCells));
  const seedN = desc.seed | 0;
  const rho = new Float32Array(nw);
  const rhoMin = Math.max(7 * L, 0.3 * rho0);
  for (let v = 0; v < nw; v++) {
    const x = Pw[v * 3], y = Pw[v * 3 + 1], z = Pw[v * 3 + 2];
    const nz = vnoise(x * 2.4 + 11, y * 2.4, z * 2.4 - 5, seedN) * 0.65 + vnoise(x * 5.5, y * 5.5 + 7, z * 5.5, seedN + 1) * 0.35;
    const vary = Math.min(1.8, Math.max(0.55, 1 + desc.variation * 1.5 * (nz - 0.5)));
    const r0 = rho0 * recipes[layerW[v]].cell;
    let r = r0 * vary / (1 + (sheet2 ? 0.5 : 0.12) * r0 * kappa[v]);
    r = Math.min(r, 1.2 * (sheet2 ? clear[v] : clearIn[v]));
    rho[v] = Math.max(rhoMin * Math.min(1, recipes[layerW[v]].cell * 1.4), r);
  }
  smoothScalar(rho, adj, 3);
  {
    const va = new Float64Array(nw);
    for (let t = 0; t < Tw.length; t += 3) {
      const a = Tw[t] * 3, b = Tw[t + 1] * 3, c = Tw[t + 2] * 3;
      const ux = Pw[b] - Pw[a], uy = Pw[b + 1] - Pw[a + 1], uz = Pw[b + 2] - Pw[a + 2];
      const vx = Pw[c] - Pw[a], vy = Pw[c + 1] - Pw[a + 1], vz = Pw[c + 2] - Pw[a + 2];
      const ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 6;
      va[Tw[t]] += ar;
      va[Tw[t + 1]] += ar;
      va[Tw[t + 2]] += ar;
    }
    for (let l = 0; l < recipes.length; l++) {
      let expect = 0, ideal = 0;
      for (let v = 0; v < nw; v++) {
        if (layerW[v] !== l) continue;
        expect += va[v] / (1.25 * rho[v] * rho[v]);
        ideal += va[v] / (1.25 * (rho0 * recipes[l].cell) ** 2);
      }
      const k = Math.sqrt(expect / (1.15 * ideal));
      if (k > 1) {
        for (let v = 0; v < nw; v++) if (layerW[v] === l) rho[v] *= k;
      }
    }
    if (!sheet2) for (let v = 0; v < nw; v++) rho[v] = Math.min(rho[v], Math.max(rhoMin * 0.5, 1.8 * clearIn[v]));
  }
  let rhoMax = 0;
  for (let v = 0; v < nw; v++) rhoMax = Math.max(rhoMax, rho[v]);
  const reach2 = Math.max(0.12, 0.8 * rhoMax);
  const segs = [], seeds = [];
  for (let i = 0; i < or.boundary.length; i += 2) {
    const a = or.boundary[i], b = or.boundary[i + 1], s = segs.length / 6;
    segs.push(Pw[a * 3], Pw[a * 3 + 1], Pw[a * 3 + 2], Pw[b * 3], Pw[b * 3 + 1], Pw[b * 3 + 2]);
    seeds.push(a, s, b, s);
  }
  if (base2.rails) {
    const r0 = segs.length / 6;
    for (let i = 0; i < base2.rails.length; i++) segs.push(base2.rails[i]);
    const hashCell = 0.05, map = /* @__PURE__ */ new Map();
    const key = (x, y, z) => `${Math.floor(x / hashCell)},${Math.floor(y / hashCell)},${Math.floor(z / hashCell)}`;
    for (let s = r0; s < segs.length / 6; s++) {
      const o = s * 6;
      for (let t = 0; t <= 1; t += 0.5) {
        const k = key(segs[o] + (segs[o + 3] - segs[o]) * t, segs[o + 1] + (segs[o + 4] - segs[o + 1]) * t, segs[o + 2] + (segs[o + 5] - segs[o + 2]) * t);
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(s);
      }
    }
    for (let v = 0; v < nw; v++) {
      const x = Pw[v * 3], y = Pw[v * 3 + 1], z = Pw[v * 3 + 2];
      const i0 = Math.floor(x / hashCell), j0 = Math.floor(y / hashCell), k0 = Math.floor(z / hashCell);
      let best = 2.5 * L, bs = -1;
      for (let k = k0 - 1; k <= k0 + 1; k++)
        for (let j = j0 - 1; j <= j0 + 1; j++)
          for (let i = i0 - 1; i <= i0 + 1; i++) {
            const list = map.get(`${i},${j},${k}`);
            if (!list) continue;
            for (const s of list) {
              const o = s * 6, dx = segs[o + 3] - segs[o], dy = segs[o + 4] - segs[o + 1], dz = segs[o + 5] - segs[o + 2];
              const px = x - segs[o], py = y - segs[o + 1], pz = z - segs[o + 2], ll = dx * dx + dy * dy + dz * dz;
              let t = ll > 0 ? (px * dx + py * dy + pz * dz) / ll : 0;
              t = t < 0 ? 0 : t > 1 ? 1 : t;
              const d = Math.hypot(px - dx * t, py - dy * t, pz - dz * t);
              if (d < best) {
                best = d;
                bs = s;
              }
            }
          }
      if (bs >= 0) seeds.push(v, bs);
    }
  }
  const rail = seeds.length ? segmentDistance(Pw, adj, Float64Array.from(segs), seeds, reach2) : null;
  const heap = new Heap(1 << 12);
  const cover = new Float32Array(nw).fill(Infinity);
  const sites = [];
  const siteKeep = [];
  const distTo = new Float64Array(nw).fill(Infinity);
  const touched = new Int32Array(nw);
  const reachFrom = (v, R2, visit) => {
    let nt = 0;
    distTo[v] = 0;
    touched[nt++] = v;
    heap.n = 0;
    heap.push(0, v);
    while (heap.n) {
      const x = heap.pop();
      const d = heap.key;
      if (d > distTo[x]) continue;
      visit(x, d);
      for (let e = adj.start[x]; e < adj.start[x + 1]; e++) {
        const u = adj.list[e], du = d + elen[e];
        if (du < distTo[u] && du < R2) {
          if (distTo[u] === Infinity) touched[nt++] = u;
          distTo[u] = du;
          heap.push(du, u);
        }
      }
    }
    for (let i = 0; i < nt; i++) distTo[touched[i]] = Infinity;
  };
  if (base2.sites) {
    for (let o = 0; o < base2.sites.length; o += 3) {
      const v = grid.nearest(base2.sites[o], base2.sites[o + 1], base2.sites[o + 2]);
      if (v < 0) continue;
      const d = Math.hypot(Pw[v * 3] - base2.sites[o], Pw[v * 3 + 1] - base2.sites[o + 1], Pw[v * 3 + 2] - base2.sites[o + 2]);
      if (d > 0.25 * base2.siteSpacing * K || sites.includes(v)) continue;
      sites.push(v);
      siteKeep.push(base2.siteKeep?.[o / 3] ? 1 : 0);
    }
  } else {
    const order = Uint32Array.from({ length: nw }, (_, i) => i);
    for (let i = nw - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = order[i];
      order[i] = order[j];
      order[j] = t;
    }
    for (const v of order) {
      if (cover[v] < 0.5 * rho[v] || rail && rail.D[v] < 0.6 * rho[v]) continue;
      sites.push(v);
      siteKeep.push(0);
      const rv = 0.5 * rho[v];
      reachFrom(v, rv + 0.5 * rhoMax, (x, d) => {
        if (d - rv < cover[x]) cover[x] = d - rv;
      });
    }
  }
  mark("sites");
  progress(0.6);
  const nc = sites.length;
  const cell = new Int32Array(nw).fill(-1);
  {
    const D = new Float64Array(nw).fill(Infinity);
    heap.n = 0;
    sites.forEach((v, c) => {
      D[v] = 0;
      cell[v] = c;
      heap.push(0, v);
    });
    while (heap.n) {
      const x = heap.pop();
      if (heap.key > D[x]) continue;
      for (let e = adj.start[x]; e < adj.start[x + 1]; e++) {
        const u = adj.list[e], du = heap.key + elen[e];
        if (du < D[u]) {
          D[u] = du;
          cell[u] = cell[x];
          heap.push(du, u);
        }
      }
    }
  }
  const SX = new Float64Array(nc * 3);
  sites.forEach((v, c) => {
    SX[c * 3] = Pw[v * 3];
    SX[c * 3 + 1] = Pw[v * 3 + 1];
    SX[c * 3 + 2] = Pw[v * 3 + 2];
  });
  const sd2 = (v, c) => (Pw[v * 3] - SX[c * 3]) ** 2 + (Pw[v * 3 + 1] - SX[c * 3 + 1]) ** 2 + (Pw[v * 3 + 2] - SX[c * 3 + 2]) ** 2;
  for (let pass = 0; pass < 2; pass++) {
    const next = cell.slice();
    for (let v = 0; v < nw; v++) {
      let best = cell[v];
      if (best < 0) continue;
      let bd = sd2(v, best);
      for (let e = adj.start[v]; e < adj.start[v + 1]; e++) {
        const c = cell[adj.list[e]];
        if (c === best || c < 0) continue;
        const d = sd2(v, c);
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
      next[v] = best;
    }
    cell.set(next);
  }
  const nbSets = Array.from({ length: nc }, () => /* @__PURE__ */ new Set());
  for (let v = 0; v < nw; v++)
    for (let e = adj.start[v]; e < adj.start[v + 1]; e++) {
      const a = cell[v], b = cell[adj.list[e]];
      if (a !== b && a >= 0 && b >= 0) {
        nbSets[a].add(b);
        nbSets[b].add(a);
      }
    }
  const nbOff = new Int32Array(nc + 1);
  for (let c = 0; c < nc; c++) nbOff[c + 1] = nbOff[c] + nbSets[c].size;
  const nbList = new Int32Array(nbOff[nc]);
  for (let c = 0; c < nc; c++) [...nbSets[c]].forEach((q, i) => nbList[nbOff[c] + i] = q);
  const B = new Float32Array(nw), G = new Float32Array(nw * 3);
  let maxNb = 0;
  for (let c = 0; c < nc; c++) maxNb = Math.max(maxNb, nbOff[c + 1] - nbOff[c]);
  const es = new Float64Array(maxNb * 4 + 4);
  const crho = new Float32Array(nc);
  sites.forEach((v, c) => crho[c] = rho[v]);
  for (let v = 0; v < nw; v++) {
    const c = cell[v];
    if (c < 0) {
      B[v] = 1;
      continue;
    }
    const k = Math.max(1e-4, desc.roundness * 0.22 * crho[c]);
    const px = Pw[v * 3], py = Pw[v * 3 + 1], pz = Pw[v * 3 + 2];
    const cx = px - SX[c * 3], cy = py - SX[c * 3 + 1], cz = pz - SX[c * 3 + 2];
    const dc = Math.hypot(cx, cy, cz), ic = dc > 1e-9 ? 1 / dc : 0;
    let ne = 0, eMin = Infinity;
    for (let i = nbOff[c]; i < nbOff[c + 1]; i++) {
      const q = nbList[i];
      const qx = px - SX[q * 3], qy = py - SX[q * 3 + 1], qz = pz - SX[q * 3 + 2];
      const dq = Math.hypot(qx, qy, qz) || 1e-9;
      const e = dq - dc;
      es[ne++] = e;
      es[ne++] = qx / dq - cx * ic;
      es[ne++] = qy / dq - cy * ic;
      es[ne++] = qz / dq - cz * ic;
      if (e < eMin) eMin = e;
    }
    if (rail && rail.D[v] < reach2) {
      const e = rail.D[v];
      es[ne++] = e;
      es[ne++] = rail.G[v * 3];
      es[ne++] = rail.G[v * 3 + 1];
      es[ne++] = rail.G[v * 3 + 2];
      if (e < eMin) eMin = e;
    }
    if (!ne) {
      B[v] = 1;
      continue;
    }
    let sum = 0, gx = 0, gy = 0, gz = 0;
    for (let i = 0; i < ne; i += 4) {
      const wgt = Math.exp(-(es[i] - eMin) / k);
      sum += wgt;
      gx += wgt * es[i + 1];
      gy += wgt * es[i + 2];
      gz += wgt * es[i + 3];
    }
    B[v] = 0.5 * (eMin - k * Math.log(sum));
    gx *= 0.5 / sum;
    gy *= 0.5 / sum;
    gz *= 0.5 / sum;
    const nx = Nw[v * 3], ny = Nw[v * 3 + 1], nz = Nw[v * 3 + 2], dn = gx * nx + gy * ny + gz * nz;
    G[v * 3] = gx - dn * nx;
    G[v * 3 + 1] = gy - dn * ny;
    G[v * 3 + 2] = gz - dn * nz;
  }
  const bMax = new Float32Array(nc);
  for (let v = 0; v < nw; v++) if (cell[v] >= 0 && B[v] > bMax[cell[v]]) bMax[cell[v]] = B[v];
  mark("cells");
  progress(0.75);
  const view = desc.view ?? [0, 0, 1];
  const ov = [view[0] + (rand() - 0.5) * 0.9, view[1] + (rand() - 0.5) * 0.6, view[2] + (rand() - 0.5) * 0.9];
  const ol = Math.hypot(...ov) || 1;
  const origin = ov.map((v) => v / ol * desc.size);
  const delay = new Float32Array(nc), widthJitter = new Float32Array(nc);
  let maxDist = 0;
  const cdist = new Float32Array(nc);
  for (let c = 0; c < nc; c++) {
    cdist[c] = Math.hypot(SX[c * 3] - origin[0], SX[c * 3 + 1] - origin[1], SX[c * 3 + 2] - origin[2]);
    maxDist = Math.max(maxDist, cdist[c]);
  }
  const cellLayer = new Uint8Array(nc);
  sites.forEach((v, c) => cellLayer[c] = layerW[v]);
  let rhoMean = 0;
  for (let c = 0; c < nc; c++) {
    delay[c] = Math.min(1, 0.45 * (cdist[c] / maxDist) + 0.5 * rand());
    widthJitter[c] = 0.88 + 0.24 * rand();
    rhoMean += crho[c] / recipes[cellLayer[c]].cell / nc;
  }
  const E = edgesOf(T, ns);
  const bnd = new Buf(Uint32Array);
  const outward = new Float32Array(ns * 3);
  const isBnd = /* @__PURE__ */ new Set();
  for (let i = 0; i < or.boundary.length; i += 2) isBnd.add(Math.min(or.boundary[i], or.boundary[i + 1]) * nw + Math.max(or.boundary[i], or.boundary[i + 1]));
  for (let e = 0; e < E.count; e++) {
    if (E.nt[e] !== 1) continue;
    const ca = canon[E.a[e]], cb = canon[E.b[e]];
    if (!isBnd.has(Math.min(ca, cb) * nw + Math.max(ca, cb))) continue;
    const t = E.t0[e];
    let a = E.a[e], b = E.b[e];
    const ia = [0, 1, 2].find((k) => T[t * 3 + k] === a);
    if (T[t * 3 + (ia + 1) % 3] !== b) {
      const x = a;
      a = b;
      b = x;
    }
    bnd.push(a);
    bnd.push(b);
    const dx = Ps[b * 3] - Ps[a * 3], dy = Ps[b * 3 + 1] - Ps[a * 3 + 1], dz = Ps[b * 3 + 2] - Ps[a * 3 + 2];
    for (const v of [a, b]) {
      const nx = Ns[v * 3], ny = Ns[v * 3 + 1], nz = Ns[v * 3 + 2];
      outward[v * 3] += dy * nz - dz * ny;
      outward[v * 3 + 1] += dz * nx - dx * nz;
      outward[v * 3 + 2] += dx * ny - dy * nx;
    }
  }
  for (let v = 0; v < ns; v++) {
    const nx = Ns[v * 3], ny = Ns[v * 3 + 1], nz = Ns[v * 3 + 2];
    let x = outward[v * 3], y = outward[v * 3 + 1], z = outward[v * 3 + 2];
    const d = x * nx + y * ny + z * nz;
    x -= d * nx;
    y -= d * ny;
    z -= d * nz;
    const l = Math.hypot(x, y, z);
    if (l > 0) {
      outward[v * 3] = x / l;
      outward[v * 3 + 1] = y / l;
      outward[v * 3 + 2] = z / l;
    }
  }
  const V = {
    P: new Float32Array(ns * 3),
    N: Ns,
    G: new Float32Array(ns * 3),
    B: new Float32Array(ns),
    cell: new Int32Array(ns),
    clear: new Float32Array(ns),
    layer: new Uint8Array(ns),
    ao: new Float32Array(ns * 2),
    rho: new Float32Array(ns),
    kappa: new Float32Array(ns),
    canon
  };
  for (let v = 0; v < ns; v++) {
    const w = canon[v];
    for (let a = 0; a < 3; a++) {
      V.P[v * 3 + a] = Pw[w * 3 + a];
      V.G[v * 3 + a] = G[w * 3 + a];
    }
    V.B[v] = B[w];
    V.cell[v] = cell[w];
    V.clear[v] = clear[w];
    V.rho[v] = rho[w];
    V.kappa[v] = kappa[w];
    V.layer[v] = layerW[w];
    const same = Ns[v * 3] * Nw[w * 3] + Ns[v * 3 + 1] * Nw[w * 3 + 1] + Ns[v * 3 + 2] * Nw[w * 3 + 2] > 0;
    V.ao[v * 2] = same ? aoTop[w] : aoBot[w];
    V.ao[v * 2 + 1] = same ? aoBot[w] : aoTop[w];
  }
  let radius = 0, radiusX = 0;
  for (let v = 0; v < nw; v++) {
    radius = Math.max(radius, Math.hypot(Pw[v * 3], Pw[v * 3 + 1], Pw[v * 3 + 2]));
    radiusX = Math.max(radiusX, Math.hypot(Pw[v * 3 + 1], Pw[v * 3 + 2]));
  }
  const st = {
    key: desc.key,
    sheet: sheet2,
    L,
    lip: desc.lite ? LIP_STEPS_LITE : LIP_STEPS,
    nv: ns,
    V,
    T,
    E,
    bnd: bnd.slice(),
    outward,
    cells: { n: nc, bMax, rho: crho, rhoMean, delay, widthJitter, keep: Uint8Array.from(siteKeep), layer: cellLayer },
    layers: recipes.map((r) => ({ T: r.thick, kind: r.kind, puff: r.puff ?? 0, strut: r.strut ?? 1, cell: r.cell })),
    grid,
    scratch: {},
    times
  };
  mark("split");
  st.meta = { frame: base2.scale ? { R, F: K / base2.scale } : null, ...light(grid, desc.size), radius: radius + 0.02, radiusX: radiusX + 0.02, kind: shape.kind, layers: recipes.length, kinds: recipes.map((r) => r.kind), area, cells: nc, vertices: ns, triangles: T.length / 3, times };
  mark("light");
  progress(0.95);
  return st;
}
function light(grid, size) {
  const [o, box] = grid.box;
  const wall = (x, y, z) => grid.at(x, y, z) - LIGHT_CLEAR;
  const dirs = [];
  const nd = 40;
  for (let i = 0; i < nd; i++) {
    const ph = Math.acos(1 - 2 * (i + 0.5) / nd), th = i * 2.399963;
    dirs.push([Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), Math.cos(ph)]);
  }
  const march = marcher(grid.at, grid.g, size);
  const score = (p) => {
    const c = wall(...p);
    if (c < 0.03) return -Infinity;
    let hits = 0;
    for (const d of dirs) if (march(p[0], p[1], p[2], d) >= 0) hits++;
    return hits / nd - 0.45 * Math.hypot(...p) / size + 0.6 * Math.min(c, 0.12);
  };
  let best = null, bestScore = -Infinity;
  const M = 9;
  for (let k = 0; k < M; k++)
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const p = [0, 1, 2].map((a) => o[a] + (box[a] - o[a]) * (0.1 + 0.8 * [i, j, k][a] / (M - 1)));
        const s = score(p);
        if (s > bestScore) {
          bestScore = s;
          best = p;
        }
      }
  if (!best) best = [0, 0, 0];
  let step = Math.max(...[0, 1, 2].map((a) => (box[a] - o[a]) * 0.1));
  for (let r = 0; r < 3; r++, step *= 0.5) {
    const c = best;
    for (let k = -1; k <= 1; k++)
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          if (!i && !j && !k) continue;
          const p = [c[0] + i * step, c[1] + j * step, c[2] + k * step];
          const s = score(p);
          if (s > bestScore) {
            bestScore = s;
            best = p;
          }
        }
  }
  const t = lightTables(grid.at, grid.g, size, best);
  return { interior: best, ...t, bulbRadius: Math.min(0.07, Math.max(0.015, 0.35 * t.clearance)) };
}
function marcher(at, g, size) {
  const reach2 = 2.4 * size;
  return (x, y, z, d, last = false) => {
    let t = 0, hit = -1;
    for (let s = 0; s < 300 && t < reach2; s++) {
      const w = at(x + d[0] * t, y + d[1] * t, z + d[2] * t) - LIGHT_CLEAR;
      if (w < 4e-3) {
        if (!last) return t;
        hit = t;
      }
      t += Math.max(Math.abs(w) * 0.9, 0.5 * g);
    }
    return hit;
  };
}
function lightTables(at, g, size, p, axis = [0, 1, 0]) {
  const march = marcher(at, g, size);
  const clearance = Math.max(at(...p) - LIGHT_CLEAR, 0.02);
  const r = Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
  const k = r[0] * axis[0] + r[1] * axis[1] + r[2] * axis[2];
  const u = [r[0] - k * axis[0], r[1] - k * axis[1], r[2] - k * axis[2]];
  const ul = Math.hypot(...u);
  for (let a = 0; a < 3; a++) u[a] /= ul;
  const v = [u[1] * axis[2] - u[2] * axis[1], u[2] * axis[0] - u[0] * axis[2], u[0] * axis[1] - u[1] * axis[0]];
  const occ = [];
  let miss = 0;
  for (let b = 0; b <= 16; b++) {
    const cyv = Math.max(-0.995, Math.min(0.995, -1 + b / 8)), sy = Math.sqrt(1 - cyv * cyv);
    let sum = 0, n = 0;
    for (let a = 0; a < 12; a++) {
      const th = a / 12 * Math.PI * 2, c = sy * Math.cos(th), s = sy * Math.sin(th);
      const d = [0, 1, 2].map((i) => axis[i] * cyv + u[i] * c + v[i] * s);
      const t = march(p[0], p[1], p[2], d, true);
      if (t >= 0) {
        sum += t;
        n++;
      }
    }
    occ.push(n ? sum / n : -1);
    miss += 12 - n;
  }
  const far = Math.max(clearance + 0.05, ...occ);
  return {
    clearance,
    shell: clearance + LIGHT_CLEAR,
    occ: occ.map((v2) => v2 < 0 ? far : Math.max(v2, clearance)),
    open: miss / (17 * 12)
  };
}
var BREAK = 0.3;
function cellState(st, E, look, out2) {
  const C = st.cells;
  const grow = smoothstep(0.45, 1, E);
  for (let c = 0; c < C.n; c++) {
    const lay = st.layers[C.layer[c]];
    const bMax = C.bMax[c];
    const wNom = Math.max(1.1 * st.L, look.strut * 0.5 * lay.strut * Math.sqrt(C.rho[c] * C.rhoMean) * C.widthJitter[c]);
    const wF = Math.min(wNom, 0.62 * bMax);
    const r = Math.max(0.1, look.fillet) * wF;
    out2.r[c] = r;
    out2.wF[c] = wF;
    if (C.keep[c] || bMax < 1.5 * wNom) {
      out2.w[c] = bMax + 2 * r;
      out2.open[c] = -1;
      continue;
    }
    const d = C.delay[c];
    const e = Math.min(1, Math.max(0, (E - 0.55 * d) / 0.45));
    if (e < BREAK) {
      const dim = Math.max(smoothstep(0, BREAK, e), 0.5 * smoothstep(0, 0.2, E - 0.25 * d));
      out2.w[c] = bMax + 1.05 * r * (1 - dim);
      out2.open[c] = -1;
    } else {
      const open = 1 - (1 - (e - BREAK) / (1 - BREAK)) ** 2.2;
      out2.w[c] = bMax - (bMax - wF) * open;
      out2.open[c] = open;
    }
  }
  out2.grow = grow;
  return out2;
}
var DT = 0.02;
function mesh(st, E, look, { ao = true } = {}) {
  const t0 = performance.now();
  const V = st.V, nv = st.nv, C = st.cells, nc = C.n;
  const KL = st.lip, KL1 = KL + 1;
  const sc = st.scratch;
  if (!sc.w) {
    for (const k of ["w", "r", "open", "wF"]) {
      sc[k] = new Float32Array(nc);
      sc[k + "N"] = new Float32Array(nc);
    }
    sc.s = new Float32Array(nv);
    sc.sN = new Float32Array(nv);
    sc.top = new Int32Array(nv).fill(-1);
    sc.bot = new Int32Array(nv).fill(-1);
    sc.iso = new Int32Array(st.E.count * KL1 * 2).fill(-1);
    sc.isoTouched = new Buf(Int32Array);
    sc.bead = new Int32Array(nv * (BEAD_STEPS - 1)).fill(-1);
    sc.sig = new Float64Array(KL1);
    for (let k = 0; k <= KL; k++) sc.sig[k] = 1 - Math.cos(k / KL * Math.PI * 0.5);
    sc.sig[KL] = 1;
  }
  const now = cellState(st, E, look, { w: sc.w, r: sc.r, open: sc.open, wF: sc.wF });
  cellState(st, Math.min(1, E + DT), look, { w: sc.wN, r: sc.rN, open: sc.openN, wF: sc.wFN });
  const sig = sc.sig;
  const s = sc.s, sN = sc.sN;
  const { P, N, G, B, cell, clear, canon } = V;
  for (let v = 0; v < nv; v++) {
    const c = cell[v];
    if (c < 0) {
      s[v] = sN[v] = 9;
      continue;
    }
    s[v] = (sc.w[c] - B[v]) / sc.r[c];
    sN[v] = (sc.wN[c] - B[v]) / sc.r[c];
  }
  const half = 0.5 * look.thickness, wMin = 1.1 * st.L;
  const puff = look.puff * 0.6 * now.grow;
  const pos = sc.pos ??= new Buf(Float32Array, 1 << 20), nrm = sc.nrm ??= new Buf(Float32Array, 1 << 20);
  const vel = sc.vel ??= new Buf(Float32Array, 1 << 20), dat = sc.dat ??= new Buf(Float32Array, 1 << 20);
  const idx = sc.idx ??= new Buf(Uint32Array, 1 << 21);
  pos.n = nrm.n = vel.n = dat.n = idx.n = 0;
  sc.top.fill(-1);
  sc.bot.fill(-1);
  sc.bead.fill(-1);
  const iso = sc.iso;
  const touched = sc.isoTouched;
  for (let i = 0; i < touched.n; i++) iso[touched.a[i]] = -1;
  touched.n = 0;
  let nOut = 0;
  const out2 = (px, py, pz, nx, ny, nz, gx, gy, gz, b, sv, w, r, tv, c, side, qx, qy, qz, svN, wN, bN, aoT, aoB) => {
    const cs = 1 - Math.min(1, Math.max(0, sv)), sn = Math.sqrt(Math.max(0, 1 - cs * cs));
    const u = Math.max(0, b) / w, crown = u < 1 ? puff * (1 - u * u) : 0, cp = u < 1 ? -2 * puff * u / w : 0;
    const h = tv * (1 + crown) * sn;
    const k1 = side * r * sn, k2 = -tv * (cp * r * sn * sn - (1 + crown) * cs);
    let mx = k1 * nx + k2 * gx, my = k1 * ny + k2 * gy, mz = k1 * nz + k2 * gz;
    let ml = Math.hypot(mx, my, mz);
    if (ml < 1e-9) {
      mx = side * nx;
      my = side * ny;
      mz = side * nz;
      ml = 1;
    }
    const x = px + side * nx * h, y = py + side * ny * h, z = pz + side * nz * h;
    const csN = 1 - Math.min(1, Math.max(0, svN)), snN = Math.sqrt(Math.max(0, 1 - csN * csN));
    const uN = Math.max(0, bN) / wN, crownN = uN < 1 ? puff * (1 - uN * uN) : 0;
    const hN = tv * (1 + crownN) * snN;
    pos.push3(x, y, z);
    nrm.push3(mx / ml, my / ml, mz / ml);
    vel.push3((qx + side * nx * hN - x) / DT, (qy + side * ny * hN - y) / DT, (qz + side * nz * hN - z) / DT);
    dat.reserve(4);
    const aoS = side > 0 ? aoT : aoB;
    dat.a[dat.n++] = aoS + (0.5 * (aoT + aoB) - aoS) * cs;
    dat.a[dat.n++] = c >= 0 ? C.layer[c] : 0;
    dat.a[dat.n++] = side * h;
    dat.a[dat.n++] = 0;
    return nOut++;
  };
  const thick = (v) => {
    const lay = st.layers[V.layer[v]];
    return Math.min(half * lay.T, Math.max(wMin, look.strut * 0.5 * lay.strut * Math.sqrt(V.rho[v] * C.rhoMean)), 0.42 * clear[v], 0.6 / V.kappa[v]);
  };
  const baseVertex = (v, side) => {
    const arr = side > 0 ? sc.top : sc.bot;
    if (arr[v] >= 0) return arr[v];
    const c = cell[v], o = v * 3;
    const w = c >= 0 ? sc.w[c] : 1, r = c >= 0 ? sc.r[c] : 1, wN = c >= 0 ? sc.wN[c] : 1;
    const id = out2(P[o], P[o + 1], P[o + 2], N[o], N[o + 1], N[o + 2], G[o], G[o + 1], G[o + 2], B[v], s[v], w, r, thick(v), c, side, P[o], P[o + 1], P[o + 2], sN[v], wN, B[v], V.ao[v * 2], V.ao[v * 2 + 1]);
    arr[v] = id;
    return id;
  };
  const Ea = st.E.a, Eb = st.E.b;
  const isoVertex = (e, k, side) => {
    const slot = (e * KL1 + k) * 2 + (k === 0 || side > 0 ? 0 : 1);
    if (iso[slot] >= 0) return iso[slot];
    let a = Ea[e], b = Eb[e];
    if (canon[a] > canon[b]) {
      const x = a;
      a = b;
      b = x;
    }
    const sa = s[a], sb = s[b];
    const t = Math.min(1, Math.max(0, (sig[k] - sa) / (sb - sa)));
    const tN = Math.min(1, Math.max(0, (sig[k] - sN[a]) / (sN[b] - sN[a] || 1e-9)));
    const ia = a * 3, ib = b * 3;
    const L = (arr, o) => arr[ia + o] + (arr[ib + o] - arr[ia + o]) * t;
    const LN = (arr, o) => arr[ia + o] + (arr[ib + o] - arr[ia + o]) * tN;
    let nx = L(N, 0), ny = L(N, 1), nz = L(N, 2);
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    let gx = L(G, 0), gy = L(G, 1), gz = L(G, 2);
    const gd = gx * nx + gy * ny + gz * nz;
    gx -= gd * nx;
    gy -= gd * ny;
    gz -= gd * nz;
    const ca = cell[a], cb = cell[b];
    const wa = ca >= 0 ? sc.w[ca] : 1, wb = cb >= 0 ? sc.w[cb] : 1, ra = ca >= 0 ? sc.r[ca] : 1, rb = cb >= 0 ? sc.r[cb] : 1;
    const wna = ca >= 0 ? sc.wN[ca] : 1, wnb = cb >= 0 ? sc.wN[cb] : 1;
    const bb = B[a] + (B[b] - B[a]) * t, bN = B[a] + (B[b] - B[a]) * tN;
    const tv = thick(a) + (thick(b) - thick(a)) * t;
    const id = out2(
      L(P, 0),
      L(P, 1),
      L(P, 2),
      nx,
      ny,
      nz,
      gx,
      gy,
      gz,
      bb,
      sig[k],
      wa + (wb - wa) * t,
      ra + (rb - ra) * t,
      tv,
      ca >= 0 ? ca : cb,
      side,
      LN(P, 0),
      LN(P, 1),
      LN(P, 2),
      sig[k],
      wna + (wnb - wna) * tN,
      bN,
      V.ao[a * 2] + (V.ao[b * 2] - V.ao[a * 2]) * t,
      V.ao[a * 2 + 1] + (V.ao[b * 2 + 1] - V.ao[a * 2 + 1]) * t
    );
    iso[slot] = id;
    touched.push(slot);
    return id;
  };
  const top = (p) => p >= 0 ? baseVertex(p, 1) : isoVertex((-p - 1) / KL1 | 0, (-p - 1) % KL1, 1);
  const bot = (p) => p >= 0 ? baseVertex(p, -1) : isoVertex((-p - 1) / KL1 | 0, (-p - 1) % KL1, -1);
  const sOf = (p) => p >= 0 ? s[p] : sig[(-p - 1) % KL1];
  const emit = (poly, n) => {
    const t02 = top(poly[0]), b0 = bot(poly[0]);
    for (let m = 1; m + 1 < n; m++) {
      const t1 = top(poly[m]), t2 = top(poly[m + 1]);
      const b1 = bot(poly[m]), b2 = bot(poly[m + 1]);
      idx.reserve(6);
      const I = idx.a;
      let q = idx.n;
      I[q++] = t02;
      I[q++] = t1;
      I[q++] = t2;
      I[q++] = b0;
      I[q++] = b2;
      I[q++] = b1;
      idx.n = q;
    }
  };
  const T = st.T, triEdge = st.E.triEdge, nt = T.length / 3;
  const polyA = new Int32Array(12), polyB = new Int32Array(12), lower = new Int32Array(12);
  for (let t = 0; t < nt; t++) {
    const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2];
    const sa = s[a], sb = s[b], sc2 = s[c];
    if (sa >= 1 && sb >= 1 && sc2 >= 1) {
      const ta = baseVertex(a, 1), tb = baseVertex(b, 1), tc = baseVertex(c, 1);
      const ba = baseVertex(a, -1), bb = baseVertex(b, -1), bc = baseVertex(c, -1);
      idx.reserve(6);
      const I = idx.a;
      let q = idx.n;
      I[q++] = ta;
      I[q++] = tb;
      I[q++] = tc;
      I[q++] = ba;
      I[q++] = bc;
      I[q++] = bb;
      idx.n = q;
      continue;
    }
    if (sa < 0 && sb < 0 && sc2 < 0) continue;
    let poly = polyA, other = polyB, n = 3;
    poly[0] = a;
    poly[1] = b;
    poly[2] = c;
    for (let k = 0; k <= KL && n >= 3; k++) {
      const sk = sig[k];
      let nu = 0, nl = 0;
      for (let m = 0; m < n; m++) {
        const X = poly[m], Y = poly[(m + 1) % n];
        const sX = sOf(X), sY = sOf(Y);
        if (sX < sk) lower[nl++] = X;
        else other[nu++] = X;
        if (sX < sk !== sY < sk) {
          let e;
          if (X < 0) e = (-X - 1) / KL1 | 0;
          else if (Y < 0) e = (-Y - 1) / KL1 | 0;
          else {
            const side = X === a && Y === b || X === b && Y === a ? 0 : X === b && Y === c || X === c && Y === b ? 1 : 2;
            e = triEdge[t * 3 + side];
          }
          const p = -(1 + e * KL1 + k);
          lower[nl++] = p;
          other[nu++] = p;
        }
      }
      if (k > 0 && nl >= 3) emit(lower, nl);
      const sw = poly;
      poly = other;
      other = sw;
      n = nu;
    }
    if (n >= 3) emit(poly, n);
  }
  const bnd = st.bnd, M = BEAD_STEPS;
  const beadVertex = (v, i) => {
    const slot = v * (M - 1) + i - 1;
    if (sc.bead[slot] >= 0) return sc.bead[slot];
    const o = v * 3, c = cell[v];
    const w = c >= 0 ? sc.w[c] : 1, wN = c >= 0 ? sc.wN[c] : 1;
    const sv = Math.min(1, Math.max(0, s[v])), svN = Math.min(1, Math.max(0, sN[v]));
    const u = Math.max(0, B[v]) / w, crown = u < 1 ? puff * (1 - u * u) : 0;
    const uN = Math.max(0, B[v]) / wN, crownN = uN < 1 ? puff * (1 - uN * uN) : 0;
    const tv = thick(v);
    const h = tv * (1 + crown) * Math.sqrt(Math.max(0, 1 - (1 - sv) ** 2));
    const hN = tv * (1 + crownN) * Math.sqrt(Math.max(0, 1 - (1 - svN) ** 2));
    const ph = Math.PI * i / M, cp = Math.cos(ph), sp = Math.sin(ph);
    const m = st.outward;
    const dx = N[o] * cp + m[o] * sp, dy = N[o + 1] * cp + m[o + 1] * sp, dz = N[o + 2] * cp + m[o + 2] * sp;
    pos.push3(P[o] + dx * h, P[o + 1] + dy * h, P[o + 2] + dz * h);
    nrm.push3(dx, dy, dz);
    vel.push3(dx * (hN - h) / DT, dy * (hN - h) / DT, dz * (hN - h) / DT);
    dat.reserve(4);
    dat.a[dat.n++] = V.ao[v * 2] + (V.ao[v * 2 + 1] - V.ao[v * 2]) * (0.5 - 0.5 * cp);
    dat.a[dat.n++] = c >= 0 ? C.layer[c] : 0;
    dat.a[dat.n++] = h * cp;
    dat.a[dat.n++] = 0;
    sc.bead[slot] = nOut;
    return nOut++;
  };
  for (let i = 0; i < bnd.length; i += 2) {
    const a = bnd[i], b = bnd[i + 1];
    if (s[a] <= 0 || s[b] <= 0) continue;
    let pa = baseVertex(a, 1), pb = baseVertex(b, 1);
    for (let k = 1; k <= M; k++) {
      const na = k === M ? baseVertex(a, -1) : beadVertex(a, k), nb = k === M ? baseVertex(b, -1) : beadVertex(b, k);
      idx.reserve(6);
      const I = idx.a;
      let q = idx.n;
      I[q++] = pa;
      I[q++] = na;
      I[q++] = pb;
      I[q++] = pb;
      I[q++] = na;
      I[q++] = nb;
      idx.n = q;
      pa = na;
      pb = nb;
    }
  }
  const res = {
    position: pos.slice(),
    normal: nrm.slice(),
    vel: vel.slice(),
    data: dat.slice(),
    index: idx.slice(),
    E,
    meta: st.meta
  };
  if (E === 0) res.lightGrid = st.grid.data;
  res.cutMs = performance.now() - t0;
  return res;
}

// ../src_cv/cv/7/previz.js
var caches = { true: null, false: null };
function base(desc, coarse) {
  const def = shapeById(desc.shape);
  const shape = def.build(shapeConfig(desc.shape, desc.values, desc.form), { h: desc.h });
  const { f, extent } = shape;
  const C = 24, ch = 2 * extent / C;
  let reach2 = 0;
  for (let k = 0; k <= C; k++)
    for (let j = 0; j <= C; j++)
      for (let i = 0; i <= C; i++) {
        const x = -extent + i * ch, y = -extent + j * ch, z = -extent + k * ch;
        if (f(x, y, z) < 0) reach2 = Math.max(reach2, Math.hypot(x, y, z));
      }
  reach2 = Math.max(reach2 + ch, 0.2);
  const scale = reach2 / 0.95;
  const B = Math.min(extent, reach2 + 0.1 * scale);
  const m = implicitMesh(f, [-B, -B, -B], [B, B, B], (coarse ? 0.06 : 0.034) * scale, { relax: 1 });
  const n = m.P.length / 3;
  return { key: `${desc.shape}:${desc.form}:${coarse}`, P: m.P, N: m.N, T: m.T, n, adj: adjacency(m.T, n), cells: def.cells ?? 1, upright: def.upright };
}
function place(c, desc) {
  const { P: U, n } = c;
  let ext = 0;
  for (let i = 0; i < U.length; i += 3) ext = Math.max(ext, Math.hypot(U[i], U[i + 1], U[i + 2]));
  const R = desc.frame?.R ?? c.upright ?? principalAxes(U, c.T), K = desc.frame?.F ?? desc.size / ext;
  const W2 = new Float64Array(n * 3), N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = U[i * 3], y = U[i * 3 + 1], z = U[i * 3 + 2];
    W2[i * 3] = (R[0] * x + R[1] * y + R[2] * z) * K;
    W2[i * 3 + 1] = (R[3] * x + R[4] * y + R[5] * z) * K;
    W2[i * 3 + 2] = (R[6] * x + R[7] * y + R[8] * z) * K;
    const a = c.N[i * 3], b = c.N[i * 3 + 1], d = c.N[i * 3 + 2];
    N[i * 3] = R[0] * a + R[1] * b + R[2] * d;
    N[i * 3 + 1] = R[3] * a + R[4] * b + R[5] * d;
    N[i * 3 + 2] = R[6] * a + R[7] * b + R[8] * d;
  }
  return { W: W2, N };
}
function hashOf(cell) {
  const map = /* @__PURE__ */ new Map(), inv = 1 / cell;
  const key = (i, j, k) => ((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512);
  const add = (q, x, y, z) => {
    const k = key(Math.floor(x * inv), Math.floor(y * inv), Math.floor(z * inv));
    let l = map.get(k);
    if (!l) map.set(k, l = []);
    l.push(q);
  };
  const near = (x, y, z, fn) => {
    const i0 = Math.floor(x * inv), j0 = Math.floor(y * inv), k0 = Math.floor(z * inv);
    for (let c = -1; c <= 1; c++)
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const l = map.get(key(i0 + a, j0 + b, k0 + c));
          if (l) for (let m = 0; m < l.length; m++) fn(l[m]);
        }
  };
  return { add, near };
}
function sketch(desc, look) {
  const coarse = !!desc.noLines;
  if (caches[coarse]?.key !== `${desc.shape}:${desc.form}:${coarse}`) caches[coarse] = base(desc, coarse);
  const cache = caches[coarse];
  const { T, n, adj } = cache;
  const { W: W2, N } = place(cache, desc);
  const out2 = 0.38 * (look.thickness ?? 0);
  for (let i = 0; i < W2.length; i++) W2[i] += N[i] * out2;
  const surface = { surface: Float32Array.from(W2), normal: N, index: T.slice(), shape: desc.shape, form: desc.form, ...reach(W2) };
  if (desc.noLines) return { lines: new Float32Array(0), sites: new Float32Array(0), ...surface };
  let area = 0;
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
    const ux = W2[b] - W2[a], uy = W2[b + 1] - W2[a + 1], uz = W2[b + 2] - W2[a + 2];
    const vx = W2[c] - W2[a], vy = W2[c + 1] - W2[a + 1], vz = W2[c + 2] - W2[a + 2];
    area += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
  }
  const nCells = desc.cells * cache.cells * Math.min(1.5, Math.max(0.7, Math.sqrt(area / 3.5)));
  const rho0 = Math.sqrt(area / (1.25 * nCells));
  const seedN = desc.seed | 0;
  const rho = new Float32Array(n);
  let rhoMax = 0;
  for (let v = 0; v < n; v++) {
    const x = W2[v * 3], y = W2[v * 3 + 1], z = W2[v * 3 + 2];
    const nz = vnoise(x * 2.4 + 11, y * 2.4, z * 2.4 - 5, seedN) * 0.65 + vnoise(x * 5.5, y * 5.5 + 7, z * 5.5, seedN + 1) * 0.35;
    rho[v] = rho0 * Math.min(1.8, Math.max(0.55, 1 + desc.variation * 1.5 * (nz - 0.5)));
    rhoMax = Math.max(rhoMax, rho[v]);
  }
  const rand = mulberry32(desc.seed >>> 0);
  const order = Uint32Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = order[i];
    order[i] = order[j];
    order[j] = t;
  }
  const S = [], srho = [];
  const sh = hashOf(rhoMax);
  for (const v of order) {
    const x = W2[v * 3], y = W2[v * 3 + 1], z = W2[v * 3 + 2], r = rho[v];
    let ok = true;
    sh.near(x, y, z, (q) => {
      if (ok && (S[q * 3] - x) ** 2 + (S[q * 3 + 1] - y) ** 2 + (S[q * 3 + 2] - z) ** 2 < (0.5 * (r + srho[q])) ** 2) ok = false;
    });
    if (!ok) continue;
    sh.add(srho.length, x, y, z);
    S.push(x, y, z);
    srho.push(r);
  }
  const nc = srho.length;
  const cell = new Int32Array(n);
  for (let v = 0; v < n; v++) {
    const x = W2[v * 3], y = W2[v * 3 + 1], z = W2[v * 3 + 2];
    let best = Infinity, bc = 0;
    sh.near(x, y, z, (q) => {
      const d = (S[q * 3] - x) ** 2 + (S[q * 3 + 1] - y) ** 2 + (S[q * 3 + 2] - z) ** 2;
      if (d < best) {
        best = d;
        bc = q;
      }
    });
    cell[v] = bc;
  }
  const nb = Array.from({ length: nc }, () => /* @__PURE__ */ new Set());
  for (let v = 0; v < n; v++)
    for (let e = adj.start[v]; e < adj.start[v + 1]; e++) {
      const a = cell[v], b = cell[adj.list[e]];
      if (a !== b) {
        nb[a].add(b);
        nb[b].add(a);
      }
    }
  const nbl = nb.map((s2) => [...s2]);
  const Bd = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    const c = cell[v], l = nbl[c];
    if (!l.length) {
      Bd[v] = 1;
      continue;
    }
    const k = Math.max(1e-4, desc.roundness * 0.22 * srho[c]);
    const px = W2[v * 3], py = W2[v * 3 + 1], pz = W2[v * 3 + 2];
    const dc = Math.hypot(px - S[c * 3], py - S[c * 3 + 1], pz - S[c * 3 + 2]);
    let eMin = Infinity;
    for (const q of l) eMin = Math.min(eMin, Math.hypot(px - S[q * 3], py - S[q * 3 + 1], pz - S[q * 3 + 2]) - dc);
    let sum = 0;
    for (const q of l) sum += Math.exp(-(Math.hypot(px - S[q * 3], py - S[q * 3 + 1], pz - S[q * 3 + 2]) - dc - eMin) / k);
    Bd[v] = 0.5 * (eMin - k * Math.log(sum));
  }
  const rhoMean = Math.sqrt(area / Math.max(1, nc));
  const s = new Float32Array(n);
  for (let v = 0; v < n; v++) s[v] = Bd[v] - look.strut * 0.5 * Math.sqrt(srho[cell[v]] * rhoMean);
  const lines = [];
  const cut = (a, b) => {
    const t = s[a] / (s[a] - s[b]);
    lines.push(W2[a * 3] + (W2[b * 3] - W2[a * 3]) * t, W2[a * 3 + 1] + (W2[b * 3 + 1] - W2[a * 3 + 1]) * t, W2[a * 3 + 2] + (W2[b * 3 + 2] - W2[a * 3 + 2]) * t);
  };
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t], b = T[t + 1], c = T[t + 2];
    const ia = s[a] > 0, ib = s[b] > 0, ic = s[c] > 0;
    if (ia === ib && ib === ic) continue;
    if (ia !== ib) cut(a, b);
    if (ib !== ic) cut(b, c);
    if (ic !== ia) cut(c, a);
  }
  return { lines: Float32Array.from(lines), sites: Float32Array.from(S), ...surface };
}
function reach(W2) {
  let radius = 0, radiusX = 0;
  for (let i = 0; i < W2.length; i += 3) {
    radius = Math.max(radius, Math.hypot(W2[i], W2[i + 1], W2[i + 2]));
    radiusX = Math.max(radiusX, Math.hypot(W2[i + 1], W2[i + 2]));
  }
  return { radius: radius + 0.02, radiusX: radiusX + 0.02 };
}

// ../src_cv/cv/7/mesher.worker.js
var state = null;
self.onmessage = (e) => {
  const { id, desc, E, look } = e.data;
  try {
    if (desc.sketch) {
      const out3 = sketch(desc, look);
      self.postMessage({ id, key: desc.key, ...out3 }, [out3.lines.buffer, out3.sites.buffer, out3.surface.buffer, out3.normal.buffer, out3.index.buffer]);
      return;
    }
    if (!state || state.key !== desc.key) {
      state = null;
      state = prepare(desc, (f) => self.postMessage({ id, progress: f }));
    }
    const t0 = performance.now();
    const out2 = mesh(state, E, look);
    out2.ms = performance.now() - t0;
    const transfer = [out2.position.buffer, out2.normal.buffer, out2.vel.buffer, out2.data.buffer, out2.index.buffer];
    if (E >= 1) {
      const R = 1.35 * state.meta.radius;
      out2.passGrid = distanceGrid(out2.position, desc.lite ? 0.022 : 0.015, { lo: [-R, -R, -R], hi: [R, R, R] }).data;
      transfer.push(out2.passGrid.D.buffer);
    }
    self.postMessage({ id, key: desc.key, ...out2 }, transfer);
  } catch (err) {
    self.postMessage({ id, key: desc.key, error: String(err?.stack ?? err) });
  }
};
