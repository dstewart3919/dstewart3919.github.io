const __cvBase=d=>new URL("../".repeat(1)+d+"/",self.location.href).href; const __packs=new Map(); const fetch=async(u,o)=>{ let url=u instanceof URL?u.href:(u&&u.url)||u; if(typeof url==="string"){ const abs=new URL(url,self.location.href).href, m=new RegExp("/cv/(([^/?#]+)/[^?#]*)").exec(abs); if(m){ const base=abs.slice(0,m.index)+"/cv/"; let p=__packs.get(m[2]); if(!p){ p=self.fetch(base+m[2]+".pack.json").then(r=>r.ok?r.json():{}).catch(()=>({})); __packs.set(m[2],p); } const e=(await p)[decodeURIComponent(m[1])]; if(e){ const b=atob(e.slice(2)), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return e[0]==="z"?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))):new Response(a); } } } return self.fetch(u,o); };

// ../src_cv/cv/30/shapes.js
var SUZ_N = 96;
var SUZ_EXTENT = 1.12;
var SUZ_CELL = 2 * SUZ_EXTENT / SUZ_N;
var suzanneGrid = null;
function halfToFloat(u) {
  const sg = u & 32768 ? -1 : 1, e = u >> 10 & 31, m = u & 1023;
  if (e === 0) return sg * m * 5960464477539063e-23;
  if (e === 31) return sg * 1e3;
  return sg * (1 + m / 1024) * 2 ** (e - 15);
}
function loadSuzanne() {
  if (suzanneGrid) return suzanneGrid;
  const xhr = new XMLHttpRequest();
  xhr.open("GET", new URL("../assets/suzanne-sdf-96.bin", __cvBase("30")), false);
  xhr.overrideMimeType("text/plain; charset=x-user-defined");
  xhr.send();
  if (xhr.status !== 200 && xhr.status !== 0) throw new Error(`suzanne-sdf-96.bin: ${xhr.status}`);
  const t = xhr.responseText;
  suzanneGrid = new Float32Array(SUZ_N ** 3);
  for (let i = 0; i < suzanneGrid.length; i++) suzanneGrid[i] = halfToFloat(t.charCodeAt(2 * i) & 255 | (t.charCodeAt(2 * i + 1) & 255) << 8);
  return suzanneGrid;
}
function sampleSuzanne(g, x, y, z) {
  const fx = (x + SUZ_EXTENT) / SUZ_CELL - 0.5, fy = (y + SUZ_EXTENT) / SUZ_CELL - 0.5, fz = (z + SUZ_EXTENT) / SUZ_CELL - 0.5;
  const cx = Math.min(Math.max(fx, 0), SUZ_N - 1.001), cy = Math.min(Math.max(fy, 0), SUZ_N - 1.001), cz = Math.min(Math.max(fz, 0), SUZ_N - 1.001);
  const ix = cx | 0, iy = cy | 0, iz = cz | 0;
  const tx = cx - ix, ty = cy - iy, tz = cz - iz;
  const o = ix + SUZ_N * (iy + SUZ_N * iz), N = SUZ_N, NN = SUZ_N * SUZ_N;
  const a = g[o] + (g[o + 1] - g[o]) * tx;
  const b = g[o + N] + (g[o + N + 1] - g[o + N]) * tx;
  const c = g[o + NN] + (g[o + NN + 1] - g[o + NN]) * tx;
  const d = g[o + NN + N] + (g[o + NN + N + 1] - g[o + NN + N]) * tx;
  const ab = a + (b - a) * ty, cd = c + (d - c) * ty;
  const out = Math.hypot(fx - cx, fy - cy, fz - cz) * SUZ_CELL;
  return ab + (cd - ab) * tz + out;
}
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function smax(a, b, k) {
  return -smin(-a, -b, k);
}
function sdBox(x, y, z, bx, by, bz, r = 0) {
  const qx = Math.abs(x) - bx;
  const qy = Math.abs(y) - by;
  const qz = Math.abs(z) - bz;
  const ox2 = Math.max(qx, 0);
  const oy2 = Math.max(qy, 0);
  const oz2 = Math.max(qz, 0);
  return Math.hypot(ox2, oy2, oz2) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - r;
}
function sdBox2(u, v, bu, bv, r = 0) {
  const qu = Math.abs(u) - bu + r;
  const qv = Math.abs(v) - bv + r;
  return Math.hypot(Math.max(qu, 0), Math.max(qv, 0)) + Math.min(Math.max(qu, qv), 0) - r;
}
function sdRoundCone(x, y, z, a, b, ra, rb) {
  const pax = x - a[0], pay = y - a[1], paz = z - a[2];
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz + 1e-8)));
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - (ra + (rb - ra) * h);
}
function sinNoise(x, y, z) {
  return Math.sin(x * 1.7 + Math.sin(z * 1.3) * 1.1) * Math.cos(y * 1.9 + 0.7) * 0.5 + Math.sin(y * 2.3 + Math.cos(x * 1.1) * 0.9) * Math.cos(z * 2.1 + 1.3) * 0.3 + Math.sin(z * 3.7 + x * 1.9) * Math.cos(x * 3.1 - y * 2.7) * 0.2;
}
function makeShapeSDF(name, seedRng) {
  const twistVar = 0.85 + seedRng() * 0.35;
  const phase = seedRng() * Math.PI * 2;
  const freqVar = 0.9 + seedRng() * 0.25;
  if (name === "suzanne") {
    const g = loadSuzanne();
    const S = 1.18, c = Math.cos(-0.37), sn = Math.sin(-0.37);
    return (x, y, z) => {
      const px = x / S, py = y / S, pz = z / S;
      return sampleSuzanne(g, px, py * c + pz * sn, -py * sn + pz * c) * S;
    };
  }
  if (name === "gyroid") {
    const scale = 4.3 * (0.95 + (freqVar - 0.9) * 0.4);
    const half = 0.66;
    return (x, y, z) => {
      const sx = x * scale + phase;
      const sy = y * scale + phase * 0.5;
      const sz = z * scale;
      const g = Math.sin(sx) * Math.cos(sy) + Math.sin(sy) * Math.cos(sz) + Math.sin(sz) * Math.cos(sx);
      const sheet = (Math.abs(g) - half) / (scale * 1.3);
      const shell = Math.hypot(x, y * 0.9, z) - 1.05;
      return smax(sheet, shell, 0.12);
    };
  }
  if (name === "knot") {
    const segs = 72;
    const zAmp = 0.5 * (0.9 + (twistVar - 0.85) * 0.4);
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const t = i / segs * Math.PI * 2;
      pts.push([
        (Math.sin(t) + 2 * Math.sin(2 * t)) * 0.36,
        (Math.cos(t) - 2 * Math.cos(2 * t)) * 0.36,
        -Math.sin(3 * t) * zAmp,
        0.165 + 0.105 * (0.5 - 0.5 * Math.cos(3 * t))
      ]);
    }
    const S = 13;
    const caps = new Float64Array(segs * S);
    for (let i = 0; i < segs; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % segs];
      const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
      const l2 = bx * bx + by * by + bz * bz;
      const rMax = Math.max(a[3], b[3]);
      caps.set([a[0], a[1], a[2], bx, by, bz, 1 / l2, a[3], b[3], a[0] + bx * 0.5, a[1] + by * 0.5, a[2] + bz * 0.5, Math.sqrt(l2) * 0.5 + rMax], i * S);
    }
    let last = 0;
    return (x, y, z) => {
      let d = 1e9;
      let best = last;
      for (let k = 0; k < segs; k++) {
        const i = (last + k) % segs;
        const o = i * S;
        const mx = x - caps[o + 9], my = y - caps[o + 10], mz = z - caps[o + 11];
        const lim = d + caps[o + 12];
        if (mx * mx + my * my + mz * mz > lim * lim) continue;
        const px = x - caps[o], py = y - caps[o + 1], pz = z - caps[o + 2];
        const bx = caps[o + 3], by = caps[o + 4], bz = caps[o + 5];
        let h = (px * bx + py * by + pz * bz) * caps[o + 6];
        h = h < 0 ? 0 : h > 1 ? 1 : h;
        const qx = px - bx * h, qy = py - by * h, qz = pz - bz * h;
        const cd = Math.sqrt(qx * qx + qy * qy + qz * qz) - (caps[o + 7] + (caps[o + 8] - caps[o + 7]) * h);
        if (cd < d) {
          d = cd;
          best = i;
        }
      }
      last = best;
      return d;
    };
  }
  if (name === "arch") {
    const pointed = seedRng() < 0.65;
    const R = 0.36 + seedRng() * 0.05;
    const c = pointed ? 0.16 : 0;
    const rho = R + c;
    const spring = -0.08 + (seedRng() - 0.5) * 0.08;
    const vc = (-0.8 - spring) * 0.5;
    const vault = (u, v) => {
      const top = Math.max(Math.hypot(u - c, v) - rho, Math.hypot(u + c, v) - rho);
      return Math.min(top, sdBox2(u, v - vc, R, 0.01 - vc));
    };
    return (x, y, z) => {
      let d = sdBox(x, y + 0.05, z, 0.6, 0.77, 0.6, 0.035);
      const cornice = sdBox(x, y - 0.66, z, 0.67, 0.045, 0.67, 0.02);
      const cap = sdBox(x, y - 0.8, z, 0.5, 0.1, 0.5, 0.03);
      d = Math.min(Math.max(d, y - 0.7), cornice, cap);
      const plinth = sdBox(x, y + 0.9, z, 0.72, 0.1, 0.72, 0.025);
      d = Math.min(d, plinth);
      const cut = Math.min(vault(x, y - spring), vault(z, y - spring));
      d = smax(d, -cut, 0.06);
      const oculus = Math.hypot(x, z) - 0.15;
      return smax(d, -Math.max(oculus, -(y - spring)), 0.02);
    };
  }
  if (name === "vessel") {
    const ribs = 10 + Math.floor(seedRng() * 6) * 2;
    return (x, y, z) => {
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const yn = Math.max(-1, Math.min(1, y / 1.12));
      const belly = 0.44 + 0.36 * Math.sin((yn + 0.55) * 2.15) - 0.16 * Math.pow(yn - 0.55, 2);
      const lip = 0.09 * Math.exp(-Math.pow((yn - 0.96) * 9, 2));
      const base = 0.12 * Math.exp(-Math.pow((yn + 0.96) * 8, 2));
      const flute = Math.cos(ang * ribs + yn * 1.4) * 0.024 * Math.max(0, 1 - Math.abs(yn) * 1.05);
      const outerR = Math.max(0.22, belly + lip + base + flute);
      const dOuter = Math.max(r - outerR, Math.abs(y) - 1.12);
      const dInner = Math.max(r - Math.max(0.08, outerR - 0.28), -(y + 0.82));
      return smax(dOuter, -dInner, 0.04);
    };
  }
  if (name === "toroid") {
    const halfTurns = seedRng() < 0.7 ? 1 : 3;
    const swell = seedRng() * Math.PI * 2;
    return (x, y, z) => {
      const c = 0.8, s = 0.6;
      const ty = y * c - z * s;
      const theta = Math.atan2(ty, x);
      const tz = y * s + z * c - 0.2 * Math.cos(2 * theta + phase);
      const qx = Math.hypot(x, ty) - 0.76;
      const a = theta * halfTurns * 0.5 + phase;
      const ca = Math.cos(a), sa = Math.sin(a);
      const u = qx * ca + tz * sa;
      const v = -qx * sa + tz * ca;
      const w = 0.37 + 0.07 * Math.cos(theta + swell);
      return sdBox2(u, v, w, 0.125, 0.1) * 0.8;
    };
  }
  if (name === "coral") {
    const RADII = [0.23, 0.185, 0.155, 0.132, 0.118];
    const LENS = [0.34, 0.44, 0.38, 0.32, 0.26];
    const cones = [];
    const grow = (p, dir, level) => {
      const len = LENS[level] * (0.88 + seedRng() * 0.24);
      const end = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
      const r0 = RADII[level];
      const r1 = level === RADII.length - 1 ? r0 * 0.95 : RADII[level + 1];
      cones.push([p, end, r0, r1, Math.hypot(len, 0) * 0.5 + r0]);
      if (level === RADII.length - 1) return;
      const n = level === 0 ? 3 : 2;
      const ax = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let e1 = [dir[1] * ax[2] - dir[2] * ax[1], dir[2] * ax[0] - dir[0] * ax[2], dir[0] * ax[1] - dir[1] * ax[0]];
      const l1 = Math.hypot(...e1);
      e1 = e1.map((v) => v / l1);
      const e2 = [dir[1] * e1[2] - dir[2] * e1[1], dir[2] * e1[0] - dir[0] * e1[2], dir[0] * e1[1] - dir[1] * e1[0]];
      const az0 = seedRng() * Math.PI * 2;
      for (let k = 0; k < n; k++) {
        const az = az0 + k / n * Math.PI * 2 + (seedRng() - 0.5) * 0.5;
        const tilt = (level === 0 ? 0.85 : 0.5) + (seedRng() - 0.5) * 0.2;
        const ct = Math.cos(tilt), st = Math.sin(tilt);
        let nd = [0, 1, 2].map((j) => dir[j] * ct + (e1[j] * Math.cos(az) + e2[j] * Math.sin(az)) * st);
        nd[1] += 0.18;
        const nl = Math.hypot(...nd);
        grow(end, nd.map((v) => v / nl), level + 1);
      }
    };
    grow([0, -1, 0], [0, 1, 0], 0);
    for (const cn of cones) cn.push([0, 1, 2].map((j) => (cn[0][j] + cn[1][j]) * 0.5));
    return (x, y, z) => {
      let d = 1e9;
      for (let i = 0; i < cones.length; i++) {
        const cn = cones[i];
        const m = cn[5];
        const lim = d + cn[4] + 0.1;
        if ((x - m[0]) ** 2 + (y - m[1]) ** 2 + (z - m[2]) ** 2 > lim * lim) continue;
        const cd = sdRoundCone(x, y, z, cn[0], cn[1], cn[2], cn[3]);
        d = smin(d, cd, 0.06);
      }
      return d + Math.sin(x * 14 + y * 3) * Math.sin(z * 14 - y * 2) * 0.01;
    };
  }
  const count = 5 + Math.floor(seedRng() * 3);
  const spires = [];
  for (let i = 0; i < count; i++) {
    const main = i === 0;
    const az = i / (count - 1) * Math.PI * 2 + seedRng() * 0.5;
    const lean = main ? 0.06 : 0.32 + seedRng() * 0.3;
    const up = [Math.cos(az) * Math.sin(lean), Math.cos(lean), Math.sin(az) * Math.sin(lean)];
    const ref = Math.abs(up[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
    let e1 = [up[1] * ref[2] - up[2] * ref[1], up[2] * ref[0] - up[0] * ref[2], up[0] * ref[1] - up[1] * ref[0]];
    const l1 = Math.hypot(...e1);
    e1 = e1.map((v) => v / l1);
    const e2 = [up[1] * e1[2] - up[2] * e1[1], up[2] * e1[0] - up[0] * e1[2], up[0] * e1[1] - up[1] * e1[0]];
    const off = main ? 0 : 0.22 + seedRng() * 0.12;
    spires.push({
      o: [Math.cos(az) * off, -0.62, Math.sin(az) * off],
      up,
      e1,
      e2,
      r: main ? 0.3 : 0.15 + seedRng() * 0.08,
      h: main ? 1.42 : 0.62 + seedRng() * 0.4,
      spin: seedRng() * Math.PI
    });
  }
  for (const sp of spires) {
    sp.fc = [];
    sp.fs = [];
    for (let k = 0; k < 6; k++) {
      sp.fc.push(Math.cos(sp.spin + k * Math.PI / 3));
      sp.fs.push(Math.sin(sp.spin + k * Math.PI / 3));
    }
  }
  const tA = Math.cos(0.9), tB = Math.sin(0.9);
  return (x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < spires.length; i++) {
      const sp = spires[i];
      const px = x - sp.o[0], py = y - sp.o[1], pz = z - sp.o[2];
      const ly = px * sp.up[0] + py * sp.up[1] + pz * sp.up[2];
      const lx = px * sp.e1[0] + py * sp.e1[1] + pz * sp.e1[2];
      const lz = px * sp.e2[0] + py * sp.e2[1] + pz * sp.e2[2];
      let hex = -1e9;
      let cap = -1e9;
      for (let k = 0; k < 6; k++) {
        const f = lx * sp.fc[k] + lz * sp.fs[k];
        hex = Math.max(hex, f - sp.r);
        cap = Math.max(cap, f * tA + (ly - sp.h) * tB);
      }
      d = Math.min(d, Math.max(hex, cap, -ly - 0.3));
    }
    const rock = (Math.hypot(x / 0.78, (y + 0.78) / 0.26, z / 0.7) - 1) * 0.26 + sinNoise(x * 3, y * 3, z * 3) * 0.05;
    return smin(d, rock, 0.04);
  };
}
function seededRandom(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return function() {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function sampleGrid(sdf, N, o, step, offY, progress) {
  const vals = new Float32Array(N * N * N);
  let idx = 0;
  for (let z = 0; z < N; z++) {
    const pz = o[2] + z * step;
    for (let y = 0; y < N; y++) {
      const py = o[1] + y * step + offY;
      for (let x = 0; x < N; x++) vals[idx++] = sdf(o[0] + x * step, py, pz);
    }
    if (progress && (z & 3) === 3) progress((z + 1) / N);
  }
  return vals;
}
function gridBounds(vals, N, o, step) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const strides = [1, N, N * N];
  const c = [0, 0, 0];
  for (let z = 0; z < N; z++) {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = x + N * (y + N * z);
        const v = vals[i];
        c[0] = x;
        c[1] = y;
        c[2] = z;
        for (let k = 0; k < 3; k++) {
          if (c[k] === N - 1) continue;
          const w = vals[i + strides[k]];
          if (v < 0 === w < 0) continue;
          const t = v / (v - w);
          for (let j = 0; j < 3; j++) {
            const p = o[j] + (c[j] + (j === k ? t : 0)) * step;
            if (p < min[j]) min[j] = p;
            if (p > max[j]) max[j] = p;
          }
        }
      }
    }
  }
  return { min, max };
}
function dropSmallIslands(vals, G2, step) {
  const N3 = G2 * G2 * G2;
  const labels2 = new Int32Array(N3).fill(-1);
  const queue2 = new Int32Array(N3);
  const sizes = [];
  for (let s = 0; s < N3; s++) {
    if (vals[s] >= 0 || labels2[s] >= 0) continue;
    const id = sizes.length;
    let head = 0, tail = 0;
    queue2[tail++] = s;
    labels2[s] = id;
    while (head < tail) {
      const i = queue2[head++];
      const x = i % G2, y = (i / G2 | 0) % G2, z = i / (G2 * G2) | 0;
      const nb = [x > 0 ? i - 1 : -1, x < G2 - 1 ? i + 1 : -1, y > 0 ? i - G2 : -1, y < G2 - 1 ? i + G2 : -1, z > 0 ? i - G2 * G2 : -1, z < G2 - 1 ? i + G2 * G2 : -1];
      for (const j of nb) {
        if (j < 0 || vals[j] >= 0 || labels2[j] >= 0) continue;
        labels2[j] = id;
        queue2[tail++] = j;
      }
    }
    sizes.push(tail);
  }
  const biggest = Math.max(0, ...sizes);
  let dropped = null;
  for (let i = 0; i < N3; i++) {
    if (labels2[i] < 0 || sizes[labels2[i]] >= biggest * 0.2) continue;
    vals[i] = step * 0.5;
    (dropped ??= new Uint8Array(N3))[i] = 1;
  }
  return dropped;
}
function countBoundaryInside(vals, G2) {
  let n = 0;
  for (let z = 0; z < G2; z++) {
    for (let y = 0; y < G2; y++) {
      for (let x = 0; x < G2; x++) {
        if (x > 0 && x < G2 - 1 && y > 0 && y < G2 - 1 && z > 0 && z < G2 - 1) continue;
        if (vals[x + G2 * (y + G2 * z)] < 0) n++;
      }
    }
  }
  return n;
}
function trilinear(vals, N, fx, fy, fz, g) {
  const m = N - 1.0001;
  fx = fx < 0 ? 0 : fx > m ? m : fx;
  fy = fy < 0 ? 0 : fy > m ? m : fy;
  fz = fz < 0 ? 0 : fz > m ? m : fz;
  const x0 = fx | 0, y0 = fy | 0, z0 = fz | 0;
  const tx = fx - x0, ty = fy - y0, tz = fz - z0;
  const sY = N, sZ = N * N;
  const b = x0 + y0 * sY + z0 * sZ;
  const c000 = vals[b], c100 = vals[b + 1], c010 = vals[b + sY], c110 = vals[b + sY + 1];
  const c001 = vals[b + sZ], c101 = vals[b + sZ + 1], c011 = vals[b + sZ + sY], c111 = vals[b + sZ + sY + 1];
  const x00 = c000 + (c100 - c000) * tx, x10 = c010 + (c110 - c010) * tx;
  const x01 = c001 + (c101 - c001) * tx, x11 = c011 + (c111 - c011) * tx;
  const xy0 = x00 + (x10 - x00) * ty, xy1 = x01 + (x11 - x01) * ty;
  if (g) {
    const dx0 = c100 - c000 + (c110 - c010 - c100 + c000) * ty;
    const dx1 = c101 - c001 + (c111 - c011 - c101 + c001) * ty;
    g[0] = dx0 + (dx1 - dx0) * tz;
    g[1] = x10 - x00 + (x11 - x01 - x10 + x00) * tz;
    g[2] = xy1 - xy0;
  }
  return xy0 + (xy1 - xy0) * tz;
}
function sampleVolumeParticles(vals, G2, o, step, count, rng) {
  const insideCells = [];
  const surfaceCells = [];
  const sY = G2, sZ = G2 * G2;
  for (let z = 0; z < G2 - 1; z++) {
    for (let y = 0; y < G2 - 1; y++) {
      for (let x = 0; x < G2 - 1; x++) {
        const b = x + y * sY + z * sZ;
        let n = 0;
        if (vals[b] < 0) n++;
        if (vals[b + 1] < 0) n++;
        if (vals[b + sY] < 0) n++;
        if (vals[b + sY + 1] < 0) n++;
        if (vals[b + sZ] < 0) n++;
        if (vals[b + sZ + 1] < 0) n++;
        if (vals[b + sZ + sY] < 0) n++;
        if (vals[b + sZ + sY + 1] < 0) n++;
        if (n === 8) insideCells.push(b);
        else if (n > 0) surfaceCells.push(b);
      }
    }
  }
  const origins = new Float32Array(count * 4);
  const props = new Float32Array(count * 4);
  const hasInside = insideCells.length > 0;
  const hasSurface = surfaceCells.length > 0;
  const surfaceShare = hasInside ? 0.12 : 1;
  const inv = 1 / step;
  const g = [0, 0, 0];
  const kind = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const wantSurface = hasSurface && (rng() < surfaceShare || !hasInside);
    const cells = wantSurface ? surfaceCells : insideCells;
    let fx = 0, fy = 0, fz = 0, depth = 0;
    if (cells.length > 0) {
      const cell = cells[Math.floor(rng() * cells.length)];
      const cz = Math.floor(cell / sZ);
      const rem = cell - cz * sZ;
      const cy = Math.floor(rem / sY);
      const cx = rem - cy * sY;
      fx = cx + rng();
      fy = cy + rng();
      fz = cz + rng();
    }
    if (wantSurface) {
      const target = -Math.pow(rng(), 1.6) * 0.085;
      for (let it = 0; it < 2; it++) {
        const d = (trilinear(vals, G2, fx, fy, fz, g) - target) * inv;
        const gl = Math.hypot(g[0], g[1], g[2]) || 1;
        const k = d * 0.85 / gl;
        fx -= g[0] * k;
        fy -= g[1] * k;
        fz -= g[2] * k;
      }
      depth = Math.max(0, -trilinear(vals, G2, fx, fy, fz, null));
    } else {
      depth = Math.max(0.02, -trilinear(vals, G2, fx, fy, fz, null));
    }
    const i4 = i * 4;
    origins[i4] = o[0] + fx * step;
    origins[i4 + 1] = o[1] + fy * step;
    origins[i4 + 2] = o[2] + fz * step;
    origins[i4 + 3] = Math.min(1, depth * 3.5);
    const rClass = rng();
    let size, buoyancy;
    if (rClass < 0.72) {
      kind[i] = 2;
      size = 0.08 + Math.pow(rng(), 1.4) * 0.18;
      buoyancy = 0.95 + rng() * 0.4;
    } else if (rClass < 0.93) {
      kind[i] = 1;
      size = 0.24 + Math.pow(rng(), 1.3) * 0.27;
      buoyancy = 0.6 + rng() * 0.35;
    } else if (rClass < 0.99) {
      size = 0.5 + Math.pow(rng(), 1.4) * 0.5;
      buoyancy = 0.3 + rng() * 0.3;
    } else {
      size = 0.9 + rng() * 0.55;
      buoyancy = 0.15 + rng() * 0.15;
    }
    props[i4] = size;
    props[i4 + 1] = buoyancy;
    props[i4 + 2] = rng() * 6.2831853;
    props[i4 + 3] = rng();
  }
  const sortedOrigins = new Float32Array(count * 4);
  const sortedProps = new Float32Array(count * 4);
  const counts = [0, 0, 0];
  for (let i = 0; i < count; i++) counts[kind[i]]++;
  const crumbCount = counts[0];
  const bigCount = counts[0] + counts[1];
  const next = [0, crumbCount, bigCount];
  for (let i = 0; i < count; i++) {
    const to = next[kind[i]]++ * 4;
    sortedOrigins.set(origins.subarray(i * 4, i * 4 + 4), to);
    sortedProps.set(props.subarray(i * 4, i * 4 + 4), to);
  }
  return { origins: sortedOrigins, props: sortedProps, crumbCount, bigCount };
}
var FLOOR_REST = -0.64;
var PROBE_BOUND = 1.5;
function buildShapeData({ name, key, G: G2, count, probeRes = 48 }, progress = () => {
}) {
  const rng = seededRandom(`dissolve:${key}`);
  const seedOffset2 = rng() * 25;
  const sdf = makeShapeSDF(name, rng);
  const rotationY = rng() * Math.PI * 2;
  const pStep = PROBE_BOUND * 2 / (probeRes - 1);
  const pMin = [-PROBE_BOUND, -PROBE_BOUND, -PROBE_BOUND];
  const probe = sampleGrid(sdf, probeRes, pMin, pStep, 0, (f) => progress(f * 0.3));
  const bounds = gridBounds(probe, probeRes, pMin, pStep);
  const probeInside = countBoundaryInside(probe, probeRes);
  const yOffset = Number.isFinite(bounds.min[1]) ? FLOOR_REST - bounds.min[1] : 0;
  bounds.min[1] += yOffset;
  bounds.max[1] += yOffset;
  const center = [0, 1, 2].map((k) => (bounds.min[k] + bounds.max[k]) * 0.5);
  const half = Math.max(...[0, 1, 2].map((k) => (bounds.max[k] - bounds.min[k]) * 0.5));
  const bound2 = (half + 0.04) * (G2 - 1) / (G2 - 5);
  const step = bound2 * 2 / (G2 - 1);
  const o = center.map((c) => c - bound2);
  const vals = sampleGrid(sdf, G2, o, step, -yOffset, (f) => progress(0.3 + f * 0.45));
  const dropped = dropSmallIslands(vals, G2, step);
  const boundaryInside = probeInside + countBoundaryInside(vals, G2);
  progress(0.75);
  const { origins, props, crumbCount, bigCount } = sampleVolumeParticles(vals, G2, o, step, count, rng);
  progress(0.85);
  const surface = (x, y, z) => sdf(x, y - yOffset, z);
  return { vals, surface, dropped, o, center, bound: bound2, seedOffset: seedOffset2, rotationY, origins, props, crumbCount, bigCount, boundaryInside };
}

// ../src_cv/cv/30/volumeWorker.js
var G = 48;
var bound = 1.42;
var ox = -1.42;
var oy = -1.42;
var oz = -1.42;
var seedOffset = 0;
var origSdf = null;
var liveSdf = null;
var nextSdf = null;
var ashAmt = null;
var nextAsh = null;
var dustBurst = null;
var noiseMed = null;
var noiseFine = null;
var noiseGrit = null;
var noiseChunk = null;
var noiseJit = null;
var restLabel = null;
var restCoreLabel = null;
var doomAt = null;
var doomDist = null;
var igniteAt = null;
var spreadCost = null;
var relaxDirty = null;
var relaxNext = null;
var brickMinT = null;
var clock = 0;
var reach = null;
var labels = null;
var queue = null;
var nextDoom = 0;
var BRICK = 8;
var NB = 6;
var brickActive = null;
var brickDirty = null;
var brickLo = null;
var brickStat = null;
var touchedCount = -1;
var origSolid = 1;
var solidPts = null;
var solidY = [0, 1];
var solidCenter = [0, 0, 0];
var solidRadius = 1;
var noiseRange = [0, 1];
var solidNoise = null;
var CDF_BINS = 128;
var thresholdCdf = new Float32Array(CDF_BINS + 1);
var halfBase = new Uint32Array(512);
var halfShift = new Uint32Array(512);
for (let i = 0; i < 256; i++) {
  const e = i - 127;
  let base, shift;
  if (e < -27) [base, shift] = [0, 24];
  else if (e < -14) [base, shift] = [1024 >> -e - 14, -e - 1];
  else if (e <= 15) [base, shift] = [e + 15 << 10, 13];
  else if (e < 128) [base, shift] = [31744, 24];
  else [base, shift] = [31744, 13];
  halfBase[i] = base;
  halfBase[i | 256] = base | 32768;
  halfShift[i] = halfShift[i | 256] = shift;
}
var f32 = new Float32Array(1);
var u32 = new Uint32Array(f32.buffer);
function toHalf(v) {
  f32[0] = v;
  const f = u32[0];
  const e = f >> 23 & 511;
  return halfBase[e] + ((f & 8388607) >> halfShift[e]);
}
function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}
function hash3(ix, iy, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967295;
}
function valueNoise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);
  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;
  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}
function cellNoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let best = Infinity, v = 0;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx, cy = iy + dy, cz = iz + dz;
        const fx = cx + hash3(cx, cy, cz) - x;
        const fy = cy + hash3(cx + 71, cy, cz) - y;
        const fz = cz + hash3(cx, cy + 37, cz) - z;
        const d = fx * fx + fy * fy + fz * fz;
        if (d < best) {
          best = d;
          v = hash3(cx, cy, cz + 113);
        }
      }
    }
  }
  return v;
}
function fbm3(x, y, z) {
  let s = 0;
  let a = 0.52;
  for (let i = 0; i < 4; i++) {
    s += a * valueNoise3(x, y, z);
    x = x * 2.03 + 17.3;
    y = y * 2.03 + 31.7;
    z = z * 2.03 + 11.9;
    a *= 0.5;
  }
  return s;
}
function sampleField(field, px, py, pz) {
  const inv = (G - 1) / (2 * bound);
  const fx = clamp((px - ox) * inv, 0, G - 1.001);
  const fy = clamp((py - oy) * inv, 0, G - 1.001);
  const fz = clamp((pz - oz) * inv, 0, G - 1.001);
  const x0 = fx | 0;
  const y0 = fy | 0;
  const z0 = fz | 0;
  const tx = fx - x0;
  const ty = fy - y0;
  const tz = fz - z0;
  const sY = G;
  const sZ = G * G;
  const b = x0 + y0 * sY + z0 * sZ;
  const c000 = field[b];
  const c100 = field[b + 1];
  const c010 = field[b + sY];
  const c110 = field[b + sY + 1];
  const c001 = field[b + sZ];
  const c101 = field[b + sZ + 1];
  const c011 = field[b + sZ + sY];
  const c111 = field[b + sZ + sY + 1];
  const cx00 = c000 + (c100 - c000) * tx;
  const cx10 = c010 + (c110 - c010) * tx;
  const cx01 = c001 + (c101 - c001) * tx;
  const cx11 = c011 + (c111 - c011) * tx;
  const cxy0 = cx00 + (cx10 - cx00) * ty;
  const cxy1 = cx01 + (cx11 - cx01) * ty;
  return cxy0 + (cxy1 - cxy0) * tz;
}
function raycastLive(rox, roy, roz, rdx, rdy, rdz) {
  const len = Math.hypot(rdx, rdy, rdz) || 1;
  rdx /= len;
  rdy /= len;
  rdz /= len;
  const invX = 1 / (rdx || 1e-7);
  const invY = 1 / (rdy || 1e-7);
  const invZ = 1 / (rdz || 1e-7);
  const tx0 = (ox - rox) * invX;
  const tx1 = (ox + 2 * bound - rox) * invX;
  const ty0 = (oy - roy) * invY;
  const ty1 = (oy + 2 * bound - roy) * invY;
  const tz0 = (oz - roz) * invZ;
  const tz1 = (oz + 2 * bound - roz) * invZ;
  const tNear = Math.max(0, Math.min(tx0, tx1), Math.min(ty0, ty1), Math.min(tz0, tz1));
  const tFar = Math.min(Math.max(tx0, tx1), Math.max(ty0, ty1), Math.max(tz0, tz1));
  if (tNear >= tFar) return null;
  let t = tNear + 4e-3;
  for (let i = 0; i < 64; i++) {
    const px = rox + rdx * t;
    const py = roy + rdy * t;
    const pz = roz + rdz * t;
    const d = sampleField(liveSdf, px, py, pz);
    if (d < 0.015) return [px, py, pz];
    t += Math.max(0.015, d * 0.72);
    if (t > tFar) break;
  }
  return null;
}
function initVolume(msg, data, progress) {
  G = msg.G;
  bound = data.bound;
  ox = data.center[0] - bound;
  oy = data.center[1] - bound;
  oz = data.center[2] - bound;
  seedOffset = data.seedOffset;
  supportBias = SUPPORT_BIASES[msg.name] ?? 0.45;
  const N3 = G * G * G;
  origSdf = data.vals;
  liveSdf = new Float32Array(origSdf);
  origSolid = 0;
  for (let i = 0; i < N3; i++) if (origSdf[i] < 0) origSolid++;
  origSolid = Math.max(1, origSolid);
  nextSdf = new Float32Array(N3);
  ashAmt = new Float32Array(N3);
  nextAsh = new Float32Array(N3);
  dustBurst = new Float32Array(N3);
  noiseMed = new Float32Array(N3);
  noiseFine = new Float32Array(N3);
  noiseGrit = new Float32Array(N3);
  noiseChunk = new Float32Array(N3);
  noiseJit = new Float32Array(N3);
  labels = new Int32Array(N3);
  queue = new Int32Array(N3);
  doomAt = new Float32Array(N3).fill(Infinity);
  doomDist = new Int32Array(N3);
  igniteAt = new Float32Array(N3).fill(Infinity);
  spreadCost = new Float32Array(N3);
  clock = 0;
  restLabel = new Int32Array(N3);
  const rest = labelSolid(origSdf);
  restLabel.set(labels);
  reach = measureReach(rest.sizes.length);
  restCoreLabel = new Int32Array(N3);
  labelSolid(origSdf, coreThreshold());
  restCoreLabel.set(labels);
  nextDoom = 0;
  const step = 2 * bound / (G - 1);
  const chunkF = 1 / (CHUNK_VOXELS * step);
  let idx = 0;
  for (let z = 0; z < G; z++) {
    const pz = oz + z * step;
    for (let y = 0; y < G; y++) {
      const py = oy + y * step;
      for (let x = 0; x < G; x++) {
        const px = ox + x * step;
        noiseMed[idx] = fbm3(px * 2.4 + seedOffset, py * 2.4 + seedOffset * 0.7, pz * 2.4 - seedOffset * 0.4);
        noiseFine[idx] = valueNoise3(px * 7.5 + seedOffset * 2.1, py * 7.5 + seedOffset * 2.1, pz * 7.5 + seedOffset * 2.1);
        noiseGrit[idx] = valueNoise3(px * 13 - seedOffset * 1.3, py * 13 + 5.1, pz * 13 + seedOffset * 0.9);
        noiseChunk[idx] = cellNoise(px * chunkF + seedOffset * 3.1, py * chunkF - seedOffset * 1.7, pz * chunkF + 9.3);
        noiseJit[idx] = 0.3 * noiseFine[idx] + 0.7 * noiseChunk[idx];
        idx++;
      }
    }
    if ((z & 7) === 7) progress((z + 1) / G);
  }
  measureSolid(step);
  neighbourTable();
  const nInv = 1 / (noiseRange[1] - noiseRange[0]);
  for (let i = 0; i < N3; i++) {
    const m = clamp((noiseMed[i] - noiseRange[0]) * nInv, 0, 1);
    spreadCost[i] = step / (SPREAD * (0.35 + 1.3 * m * m) * (0.8 + 0.4 * noiseChunk[i]));
  }
  initBricks();
  progress(1);
  return bakeOrig(data.surface, msg.hiRes, data.dropped);
}
function bakeOrig(f, R, dropped) {
  const step = 2 * bound / (R - 1);
  const cInv = (G - 1) / (2 * bound);
  const band = 1.4 * 2 * bound / (G - 1);
  const out = new Uint16Array(R * R * R);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  const sY = G, sZ = G * G;
  let idx = 0;
  for (let z = 0; z < R; z++) {
    const pz = oz + z * step;
    const fz = Math.min(z * step * cInv, G - 1.0001);
    const z0 = fz | 0, tz = fz - z0;
    for (let y = 0; y < R; y++) {
      const py = oy + y * step;
      const fy = Math.min(y * step * cInv, G - 1.0001);
      const y0 = fy | 0, ty = fy - y0;
      for (let x = 0; x < R; x++, idx++) {
        const px = ox + x * step;
        const fx = Math.min(x * step * cInv, G - 1.0001);
        const x0 = fx | 0, tx = fx - x0;
        const b = x0 + y0 * sY + z0 * sZ;
        const c00 = origSdf[b] + (origSdf[b + 1] - origSdf[b]) * tx;
        const c10 = origSdf[b + sY] + (origSdf[b + sY + 1] - origSdf[b + sY]) * tx;
        const c01 = origSdf[b + sZ] + (origSdf[b + sZ + 1] - origSdf[b + sZ]) * tx;
        const c11 = origSdf[b + sZ + sY] + (origSdf[b + sZ + sY + 1] - origSdf[b + sZ + sY]) * tx;
        const c0 = c00 + (c10 - c00) * ty;
        const c = c0 + (c01 + (c11 - c01) * ty - c0) * tz;
        let v = c;
        if (c < band && c > -band) {
          if (dropped && dropped[b] | dropped[b + 1] | dropped[b + sY] | dropped[b + sY + 1] | dropped[b + sZ] | dropped[b + sZ + 1] | dropped[b + sZ + sY] | dropped[b + sZ + sY + 1]) v = band;
          else v = f(px, py, pz);
        }
        out[idx] = toHalf(v);
        if (v < 0) {
          if (px < lo[0]) lo[0] = px;
          if (py < lo[1]) lo[1] = py;
          if (pz < lo[2]) lo[2] = pz;
          if (px > hi[0]) hi[0] = px;
          if (py > hi[1]) hi[1] = py;
          if (pz > hi[2]) hi[2] = pz;
        }
      }
    }
  }
  const pad = step * 1.5;
  return { R, data: out, aabbMin: lo.map((v) => v - pad), aabbMax: hi.map((v) => v + pad) };
}
function measureSolid(step) {
  const N3 = G * G * G;
  const stride = Math.max(1, Math.floor(origSolid / 6e3));
  const pts = [];
  const noise = [];
  const fine = [];
  const tip = [];
  let yLo = Infinity, yHi = -Infinity, cx = 0, cy = 0, cz = 0, n = 0;
  for (let i = 0, k = 0; i < N3; i++) {
    if (origSdf[i] >= 0) continue;
    const x = i % G, y = (i / G | 0) % G, z = i / (G * G) | 0;
    const px = ox + x * step, py = oy + y * step, pz = oz + z * step;
    yLo = Math.min(yLo, py);
    yHi = Math.max(yHi, py);
    cx += px;
    cy += py;
    cz += pz;
    n++;
    if (k++ % stride === 0) {
      pts.push(px, py, pz);
      noise.push(noiseMed[i]);
      fine.push(noiseJit[i]);
      tip.push(reach[i]);
    }
  }
  n = Math.max(1, n);
  solidCenter = [cx / n, cy / n, cz / n];
  solidY = [yLo, Math.max(yHi, yLo + 0.01)];
  solidPts = new Float32Array(pts);
  let r = 0.01;
  for (let j = 0; j < pts.length; j += 3) {
    r = Math.max(r, Math.hypot(pts[j] - solidCenter[0], pts[j + 1] - solidCenter[1], pts[j + 2] - solidCenter[2]));
  }
  solidRadius = r;
  solidNoise = [new Float32Array(noise), new Float32Array(fine), new Float32Array(tip)];
  noise.sort((a, b) => a - b);
  const lo = noise[Math.floor(noise.length * 0.02)] ?? 0;
  const hi = noise[Math.floor(noise.length * 0.98)] ?? 1;
  noiseRange = [lo, Math.max(hi, lo + 0.01)];
}
function initBricks() {
  NB = Math.ceil(G / BRICK);
  const NB3 = NB * NB * NB;
  brickActive = new Uint8Array(NB3);
  brickDirty = new Uint8Array(NB3).fill(1);
  brickLo = new Int32Array(NB3 * 3);
  brickStat = new Float32Array(NB3 * 3);
  relaxDirty = new Uint8Array(NB3);
  relaxNext = new Uint8Array(NB3);
  brickMinT = new Float32Array(NB3).fill(Infinity);
  touchedCount = -1;
  thrKey.mode = -1;
  packOrig = true;
  for (let b = 0; b < NB3; b++) {
    const bx = b % NB, by = (b / NB | 0) % NB, bz = b / (NB * NB) | 0;
    brickLo.set([bx * BRICK, by * BRICK, bz * BRICK], b * 3);
    let nm = Infinity, nj = Infinity, rm = 0;
    for (let z = bz * BRICK; z < Math.min(G, bz * BRICK + BRICK); z++)
      for (let y = by * BRICK; y < Math.min(G, by * BRICK + BRICK); y++)
        for (let x = bx * BRICK; x < Math.min(G, bx * BRICK + BRICK); x++) {
          const i = x + G * (y + G * z);
          nm = Math.min(nm, noiseMed[i]);
          nj = Math.min(nj, noiseJit[i]);
          rm = Math.max(rm, reach[i]);
        }
    brickStat.set([nm, nj, rm], b * 3);
  }
}
var thrCache = null;
var thrKey = { mode: -1, wx: 0, wy: 0, wz: 0 };
var THR_COS = Math.cos(0.035);
function fillThresholdCache(step) {
  const N3 = G * G * G;
  if (!thrCache || thrCache.length !== N3) thrCache = new Float32Array(N3);
  for (let z = 0, i = 0; z < G; z++)
    for (let y = 0; y < G; y++)
      for (let x = 0; x < G; x++, i++) {
        if (liveSdf[i] > 0.45) continue;
        thrCache[i] = massThreshold(thresholdAt(ox + x * step, oy + y * step, oz + z * step, noiseMed[i], noiseJit[i], reach[i]));
      }
}
function brickFrontMax(b, dissolve, step) {
  const x0 = ox + brickLo[b * 3] * step, y0 = oy + brickLo[b * 3 + 1] * step, z0 = oz + brickLo[b * 3 + 2] * step;
  const e = (BRICK - 1) * step;
  const x1 = x0 + e, y1 = y0 + e, z1 = z0 + e;
  let dir = 0.5;
  if (thr.mode === 0) {
    const m = Math.min(x0 * thr.wx, x1 * thr.wx) + Math.min(y0 * thr.wy, y1 * thr.wy) + Math.min(z0 * thr.wz, z1 * thr.wz);
    dir = (m - thr.projLo) * thr.invProj;
  } else if (thr.mode === 1) dir = (y0 - solidY[0]) * thr.invY;
  else if (thr.mode === 2) dir = (solidY[1] - y1) * thr.invY;
  else if (thr.mode === 3) {
    const dx = Math.max(x0 - solidCenter[0], 0, solidCenter[0] - x1);
    const dy = Math.max(y0 - solidCenter[1], 0, solidCenter[1] - y1);
    const dz = Math.max(z0 - solidCenter[2], 0, solidCenter[2] - z1);
    dir = Math.hypot(dx, dy, dz) * thr.invR;
  }
  const nNorm = (brickStat[b * 3] - thr.nLo) * thr.invN;
  const t = clamp(dir, 0, 1) * (1 - thr.weight) + nNorm * thr.weight;
  const sMin = thr.mode === 3 ? t : t * (1 - supportBias) + (1 - brickStat[b * 3 + 2]) * supportBias;
  const thrMin = massThreshold(clamp(sMin + (brickStat[b * 3 + 1] - 0.5) * CHUNK_JITTER, 0, 1));
  return dissolve - (0.08 + 0.87 * thrMin);
}
var SPREAD = 0.12;
var spreadBand = () => 2 * bound / (G - 1);
function brickOf(i) {
  const x = i % G, y = (i / G | 0) % G, z = i / (G * G) | 0;
  return (x / BRICK | 0) + NB * ((y / BRICK | 0) + NB * (z / BRICK | 0));
}
function ignite(i, t) {
  if (t >= igniteAt[i]) return;
  igniteAt[i] = t;
  const b = brickOf(i);
  relaxDirty[b] = 1;
  if (t < brickMinT[b]) brickMinT[b] = t;
  brickActive[b] = 1;
}
var NB_OFF = [];
var NB_W = [];
function neighbourTable() {
  NB_OFF.length = NB_W.length = 0;
  for (let dz = -1; dz <= 1; dz++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const n = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
        if (n === 0 || n === 3) continue;
        NB_OFF.push(dx + G * (dy + G * dz));
        NB_W.push(n === 1 ? 1 : Math.SQRT2);
      }
}
function relaxSpread(passes) {
  const band = spreadBand();
  const nOff = NB_OFF.length;
  for (let pass = 0; pass < passes; pass++) {
    let any = false;
    for (let b = 0; b < relaxDirty.length; b++) {
      if (!relaxDirty[b]) continue;
      relaxDirty[b] = 0;
      any = true;
      const bx0 = Math.max(1, brickLo[b * 3]), by0 = Math.max(1, brickLo[b * 3 + 1]), bz0 = Math.max(1, brickLo[b * 3 + 2]);
      const bx1 = Math.min(G - 1, brickLo[b * 3] + BRICK), by1 = Math.min(G - 1, brickLo[b * 3 + 1] + BRICK), bz1 = Math.min(G - 1, brickLo[b * 3 + 2] + BRICK);
      let lowered = false;
      let minT = brickMinT[b];
      for (let z = bz0; z < bz1; z++)
        for (let y = by0; y < by1; y++)
          for (let x = bx0, i = bx0 + G * (y + G * z); x < bx1; x++, i++) {
            if (origSdf[i] >= band) continue;
            const t0 = igniteAt[i];
            if (t0 <= clock) continue;
            const c = spreadCost[i];
            let t = t0;
            for (let k = 0; k < nOff; k++) {
              const v = igniteAt[i + NB_OFF[k]] + NB_W[k] * c;
              if (v < t) t = v;
            }
            if (t < t0 - 1e-5) {
              igniteAt[i] = t;
              lowered = true;
              if (t < minT) minT = t;
            }
          }
      brickMinT[b] = minT;
      if (!lowered) continue;
      const cx = brickLo[b * 3] / BRICK | 0, cy = brickLo[b * 3 + 1] / BRICK | 0, cz = brickLo[b * 3 + 2] / BRICK | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = cx + dx, Y = cy + dy, Z = cz + dz;
        if (X >= 0 && X < NB && Y >= 0 && Y < NB && Z >= 0 && Z < NB) relaxNext[X + NB * (Y + NB * Z)] = 1;
      }
    }
    for (let b = 0; b < relaxNext.length; b++) if (relaxNext[b]) {
      relaxDirty[b] = 1;
      relaxNext[b] = 0;
    }
    if (!any) break;
  }
}
function markBrick(i) {
  const b = brickOf(i);
  brickActive[b] = 1;
  brickDirty[b] = 1;
}
var thr = { mode: 0, weight: 0.28, wx: 1, wy: 0, wz: 0, projLo: 0, invProj: 1, invY: 1, invR: 1, nLo: 0, invN: 1 };
var SUPPORT_BIASES = { coral: 0.8 };
var supportBias = 0.45;
var CHUNK_VOXELS = 2.6;
var CHUNK_JITTER = 0.16;
function thresholdAt(px, py, pz, nMed, nJit, tip) {
  let dir = 0.5;
  if (thr.mode === 0) dir = (px * thr.wx + py * thr.wy + pz * thr.wz - thr.projLo) * thr.invProj;
  else if (thr.mode === 1) dir = (py - solidY[0]) * thr.invY;
  else if (thr.mode === 2) dir = (solidY[1] - py) * thr.invY;
  else if (thr.mode === 3) dir = Math.hypot(px - solidCenter[0], py - solidCenter[1], pz - solidCenter[2]) * thr.invR;
  const nNorm = (nMed - thr.nLo) * thr.invN;
  const t = clamp(dir, 0, 1) * (1 - thr.weight) + nNorm * thr.weight;
  const s = thr.mode === 3 ? t : t + (1 - tip - t) * supportBias;
  return clamp(s + (nJit - 0.5) * CHUNK_JITTER, 0, 1);
}
function updateThresholdCdf() {
  const hist = new Float32Array(CDF_BINS);
  const n = solidPts.length / 3;
  for (let j = 0; j < n; j++) {
    const t = thresholdAt(solidPts[j * 3], solidPts[j * 3 + 1], solidPts[j * 3 + 2], solidNoise[0][j], solidNoise[1][j], solidNoise[2][j]);
    hist[Math.min(CDF_BINS - 1, t * CDF_BINS | 0)]++;
  }
  let acc = 0;
  thresholdCdf[0] = 0;
  for (let k = 0; k < CDF_BINS; k++) {
    acc += hist[k];
    thresholdCdf[k + 1] = acc / Math.max(1, n);
  }
}
function massThreshold(t) {
  const f = t * CDF_BINS;
  const k = Math.min(CDF_BINS - 1, f | 0);
  return thresholdCdf[k] + (thresholdCdf[k + 1] - thresholdCdf[k]) * (f - k);
}
function projectedRange(wx, wy, wz) {
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j < solidPts.length; j += 3) {
    const d = solidPts[j] * wx + solidPts[j + 1] * wy + solidPts[j + 2] * wz;
    if (d < lo) lo = d;
    if (d > hi) hi = d;
  }
  return lo < hi ? [lo, hi - lo] : [0, 1];
}
function resetVolume() {
  if (!origSdf) return;
  liveSdf.set(origSdf);
  ashAmt.fill(0);
  dustBurst.fill(0);
  doomAt.fill(Infinity);
  igniteAt.fill(Infinity);
  relaxDirty.fill(0);
  brickMinT.fill(Infinity);
  clock = 0;
  nextDoom = 0;
  brickActive.fill(0);
  brickDirty.fill(1);
  touchedCount = -1;
  thrKey.mode = -1;
  packOrig = true;
}
function measureReach(pieces) {
  const N3 = G * G * G;
  const sY = G, sZ = G * G;
  const deepest = new Float32Array(pieces);
  for (let i = 0; i < N3; i++) {
    const c = restLabel[i];
    if (c >= 0 && origSdf[i] < deepest[c]) deepest[c] = origSdf[i];
  }
  const dist = new Int32Array(N3).fill(-1);
  let tail = 0;
  for (let i = 0; i < N3; i++) {
    const c = restLabel[i];
    if (c >= 0 && origSdf[i] <= deepest[c] * 0.8) {
      dist[i] = 0;
      queue[tail++] = i;
    }
  }
  let head = 0;
  while (head < tail) {
    const i = queue[head++];
    const x = i % G, y = (i / G | 0) % G, z = i / sZ | 0;
    const d = dist[i] + 1;
    const visit = (j) => {
      if (dist[j] !== -1 || origSdf[j] >= 0) return;
      dist[j] = d;
      queue[tail++] = j;
    };
    if (x > 0) visit(i - 1);
    if (x < G - 1) visit(i + 1);
    if (y > 0) visit(i - sY);
    if (y < G - 1) visit(i + sY);
    if (z > 0) visit(i - sZ);
    if (z < G - 1) visit(i + sZ);
  }
  const far = new Float32Array(pieces).fill(1);
  for (let i = 0; i < N3; i++) if (restLabel[i] >= 0) far[restLabel[i]] = Math.max(far[restLabel[i]], dist[i]);
  const out = new Float32Array(N3);
  for (let i = 0; i < N3; i++) if (restLabel[i] >= 0) out[i] = Math.max(0, dist[i]) / far[restLabel[i]];
  return out;
}
function labelSolid(field, thr2 = 0) {
  const N3 = G * G * G;
  const sY = G;
  const sZ = G * G;
  labels.fill(-1);
  const sizes = [];
  const seeds = [];
  for (let s = 0; s < N3; s++) {
    if (field[s] >= thr2 || labels[s] >= 0) continue;
    const id = sizes.length;
    let head = 0;
    let tail = 0;
    queue[tail++] = s;
    labels[s] = id;
    while (head < tail) {
      const i = queue[head++];
      const x = i % G;
      const y = (i / G | 0) % G;
      const z = i / sZ | 0;
      if (x > 0 && field[i - 1] < thr2 && labels[i - 1] < 0) {
        labels[i - 1] = id;
        queue[tail++] = i - 1;
      }
      if (x < G - 1 && field[i + 1] < thr2 && labels[i + 1] < 0) {
        labels[i + 1] = id;
        queue[tail++] = i + 1;
      }
      if (y > 0 && field[i - sY] < thr2 && labels[i - sY] < 0) {
        labels[i - sY] = id;
        queue[tail++] = i - sY;
      }
      if (y < G - 1 && field[i + sY] < thr2 && labels[i + sY] < 0) {
        labels[i + sY] = id;
        queue[tail++] = i + sY;
      }
      if (z > 0 && field[i - sZ] < thr2 && labels[i - sZ] < 0) {
        labels[i - sZ] = id;
        queue[tail++] = i - sZ;
      }
      if (z < G - 1 && field[i + sZ] < thr2 && labels[i + sZ] < 0) {
        labels[i + sZ] = id;
        queue[tail++] = i + sZ;
      }
    }
    sizes.push(tail);
    seeds.push(s);
  }
  return { sizes, seeds };
}
function doomIslands() {
  const { sizes, seeds } = labelSolid(liveSdf);
  const N3 = G * G * G;
  if (sizes.reduce((a, b) => a + b, 0) < origSolid * FINAL_SHARE) {
    const list2 = [];
    for (let i = 0; i < N3; i++) if ((labels[i] >= 0 || Math.min(liveSdf[i], origSdf[i]) < OUTSIDE_FEATURE) && doomAt[i] === Infinity) list2.push(i);
    staggerDoom(list2);
    return;
  }
  const best = /* @__PURE__ */ new Map();
  for (let c = 0; c < sizes.length; c++) {
    const r = restLabel[seeds[c]];
    const b = best.get(r);
    if (b === void 0 || sizes[c] > sizes[b]) best.set(r, c);
  }
  const hasCore = new Uint8Array(sizes.length);
  for (let i = 0; i < N3; i++) if (labels[i] >= 0 && reach[i] < CORE_REACH) hasCore[labels[i]] = 1;
  const keep = new Uint8Array(sizes.length);
  for (const c of best.values()) keep[c] = hasCore[c] || sizes[c] > origSolid * REMNANT ? 1 : 0;
  const list = [];
  for (let i = 0; i < N3; i++) if (labels[i] >= 0 && !keep[labels[i]] && doomAt[i] === Infinity) list.push(i);
  staggerDoom(list);
}
var CORE_REACH = 0.12;
var REMNANT = 0.15;
var FINAL_SHARE = 0.04;
var OUTSIDE_FEATURE = 0.2;
var coreThreshold = () => -0.3 * (2 * bound) / (G - 1);
function doomSliverIslands() {
  const thr2 = coreThreshold();
  const { sizes, seeds } = labelSolid(liveSdf, thr2);
  if (sizes.length < 2) return;
  const best = /* @__PURE__ */ new Map();
  for (let c = 0; c < sizes.length; c++) {
    const r = restCoreLabel[seeds[c]];
    const b = best.get(r);
    if (b === void 0 || sizes[c] > sizes[b]) best.set(r, c);
  }
  const keep = new Uint8Array(sizes.length);
  for (const c of best.values()) keep[c] = 1;
  const N3 = G * G * G;
  const list = [];
  const take = (j) => {
    if (doomAt[j] !== Infinity || doomDist[j] === -2) return;
    doomDist[j] = -2;
    list.push(j);
  };
  for (let i = 0; i < N3; i++) {
    if (labels[i] < 0 || keep[labels[i]]) continue;
    take(i);
    const x = i % G, y = (i / G | 0) % G, z = i / (G * G) | 0;
    for (let dz = -2; dz <= 2; dz++) {
      const zz = z + dz;
      if (zz < 0 || zz >= G) continue;
      for (let dy = -2; dy <= 2; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= G) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= G) continue;
          const j = xx + yy * G + zz * G * G;
          if (liveSdf[j] < 0 && liveSdf[j] >= thr2) take(j);
        }
      }
    }
  }
  staggerDoom(list);
}
var DOOM_SPREAD = 0.8;
var DOOM_SPREAD_BIG = 0.8;
function staggerDoom(list) {
  const n = list.length;
  if (n === 0) return;
  const sY = G, sZ = G * G;
  const nbs = (i, fn) => {
    const x = i % G, y = (i / G | 0) % G, z = i / sZ | 0;
    if (x > 0) fn(i - 1);
    if (x < G - 1) fn(i + 1);
    if (y > 0) fn(i - sY);
    if (y < G - 1) fn(i + sY);
    if (z > 0) fn(i - sZ);
    if (z < G - 1) fn(i + sZ);
  };
  doomDist.fill(-1);
  for (let k = 0; k < n; k++) doomDist[list[k]] = -3;
  let tail = 0;
  for (let k = 0; k < n; k++) {
    const i = list[k];
    let open = false;
    nbs(i, (j) => open ||= liveSdf[j] >= 0 || doomDist[j] === -1);
    if (!open) continue;
    doomDist[i] = 0;
    queue[tail++] = i;
  }
  let head = 0;
  let hi = 0;
  while (head < tail) {
    const i = queue[head++];
    const d = doomDist[i] + 1;
    nbs(i, (j) => {
      if (doomDist[j] !== -3) return;
      doomDist[j] = d;
      hi = Math.max(hi, d);
      queue[tail++] = j;
    });
  }
  const big = Math.min(1, n / (origSolid * 0.2));
  const spread = DOOM_SPREAD + DOOM_SPREAD_BIG * big;
  const along = new Float32Array(n);
  let aLo = Infinity, aHi = -Infinity;
  if (big > 0.05) {
    const step = 2 * bound / (G - 1);
    for (let k = 0; k < n; k++) {
      const i = list[k];
      const x = i % G, y = (i / G | 0) % G, z = i / sZ | 0;
      along[k] = thresholdAt(ox + x * step, oy + y * step, oz + z * step, noiseMed[i], noiseJit[i], reach[i]);
      aLo = Math.min(aLo, along[k]);
      aHi = Math.max(aHi, along[k]);
    }
  }
  const alongShare = 0.75 * big;
  const invA = aHi > aLo ? 1 / (aHi - aLo) : 0;
  for (let k = 0; k < n; k++) {
    const d = doomDist[list[k]];
    const depth = hi > 0 && d > 0 ? d / hi : 0;
    const alongT = invA > 0 ? (along[k] - aLo) * invA : 0;
    doomAt[list[k]] = clock + spread * ((1 - alongShare) * depth + alongShare * alongT);
    markBrick(list[k]);
    ignite(list[k], doomAt[list[k]]);
  }
  for (let k = 0; k < n; k++) {
    const i = list[k];
    const x = i % G, y = (i / G | 0) % G, z = i / sZ | 0;
    for (let dz = -1; dz <= 1; dz++) {
      if (z + dz < 0 || z + dz >= G) continue;
      for (let dy = -1; dy <= 1; dy++) {
        if (y + dy < 0 || y + dy >= G) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (x + dx < 0 || x + dx >= G) continue;
          const j = i + dx + dy * sY + dz * sZ;
          if (liveSdf[j] >= 0 && doomAt[j] === Infinity) {
            doomAt[j] = doomAt[i];
            if (origSdf[j] < spreadBand()) ignite(j, doomAt[i]);
          }
        }
      }
    }
  }
  doomDist.fill(0);
}
var MAX_SUB_DT = 0.04;
var lastSubSteps = 1;
var DOOM_EVERY = 0.1;
var DRY_LEAD = 0.3;
var DRY_ASH = 0.34;
var MAX_SUBSTEPS = 12;
var ASH_LEAD = 0.35;
var ASH_BURN = 0.35;
var BURN_RATE = 0.45;
var BRUSH_SPOT = 0.4;
var BRUSH_DELAY = 0.6;
function stepAccumulated(p) {
  const total = Math.min(p.dt, MAX_SUB_DT * MAX_SUBSTEPS);
  const n = Math.max(1, Math.ceil(total / MAX_SUB_DT - 1e-6));
  lastSubSteps = n;
  const from = p.dissolveFrom ?? p.dissolve;
  let changed = false;
  for (let k = 1; k <= n; k++) {
    if (stepErosion(p, total / n, from + (p.dissolve - from) * (k / n))) changed = true;
  }
  return changed;
}
var SETTLED = 1e-5;
function stepErosion(p, subDt, dissolve) {
  const dt = clamp(subDt, 0, MAX_SUB_DT);
  const step = 2 * bound / (G - 1);
  const sY = G;
  const sZ = G * G;
  const decayBurst = Math.exp(-dt * 6);
  const eikonalBlend = clamp(dt * 9, 0, 0.32);
  const ashBlend = clamp(dt * 6.5, 0, 1);
  const finishPush = p.autoErode ? smoothstep(0.94, 1, dissolve) : 0;
  const band = spreadBand();
  const wLen = Math.hypot(p.bwX, p.bwY, p.bwZ) || 1;
  const wx = p.bwX / wLen;
  const wy = p.bwY / wLen;
  const wz = p.bwZ / wLen;
  const fresh = !thrCache || thrKey.mode !== p.igniteMode || wx * thrKey.wx + wy * thrKey.wy + wz * thrKey.wz < THR_COS;
  if (fresh) Object.assign(thrKey, { mode: p.igniteMode, wx, wy, wz });
  const [projLo, projSpan] = fresh ? projectedRange(wx, wy, wz) : [thr.projLo, 1 / thr.invProj];
  if (fresh) Object.assign(thr, {
    mode: p.igniteMode,
    weight: p.igniteMode === 4 ? 0.85 : 0.28,
    wx,
    wy,
    wz,
    projLo,
    invProj: 1 / projSpan,
    invY: 1 / (solidY[1] - solidY[0]),
    invR: 1 / solidRadius,
    nLo: noiseRange[0],
    invN: 1 / (noiseRange[1] - noiseRange[0])
  });
  if (fresh) {
    updateThresholdCdf();
    fillThresholdCache(step);
  }
  relaxSpread(3);
  let hit = null;
  if (p.rayActive && p.brushSpeed > 5e-3 && dt > 0) {
    hit = raycastLive(p.roX, p.roY, p.roZ, p.rdX, p.rdY, p.rdZ);
  }
  const brushLim = p.brushRadius * 1.45;
  const brushLim2 = brushLim * brushLim;
  let changed = false;
  const mayskip = dt > 0 && !hit && finishPush === 0 && dissolve < 0.94;
  const NB3 = NB * NB * NB;
  for (let bIdx = 0; bIdx < NB3; bIdx++) {
    const bx0 = brickLo[bIdx * 3], by0 = brickLo[bIdx * 3 + 1], bz0 = brickLo[bIdx * 3 + 2];
    const bx1 = Math.min(G, bx0 + BRICK), by1 = Math.min(G, by0 + BRICK), bz1 = Math.min(G, bz0 + BRICK);
    if (mayskip && brickMinT[bIdx] > clock + ASH_LEAD && brickFrontMax(bIdx, dissolve, step) < -DRY_LEAD - 5e-3) {
      let near = false;
      const cx = bx0 / BRICK, cy = by0 / BRICK, cz = bz0 / BRICK;
      for (let dz = -1; dz <= 1 && !near; dz++) for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) {
        const X = cx + dx, Y = cy + dy, Z = cz + dz;
        if (X >= 0 && X < NB && Y >= 0 && Y < NB && Z >= 0 && Z < NB) near = brickActive[X + NB * (Y + NB * Z)] === 1;
      }
      if (!near) {
        for (let z = bz0; z < bz1; z++) for (let y = by0; y < by1; y++) {
          const r = G * (y + G * z);
          nextSdf.set(liveSdf.subarray(r + bx0, r + bx1), r + bx0);
          nextAsh.set(ashAmt.subarray(r + bx0, r + bx1), r + bx0);
        }
        continue;
      }
    }
    let dirty = false;
    for (let z = bz0; z < bz1; z++) {
      const pz = oz + z * step;
      const zOff = z * sZ;
      const zLo = z > 0 ? -sZ : 0;
      const zHi = z < G - 1 ? sZ : 0;
      for (let y = by0; y < by1; y++) {
        const py = oy + y * step;
        const yOff = zOff + y * sY;
        const yLo = y > 0 ? -sY : 0;
        const yHi = y < G - 1 ? sY : 0;
        for (let x = bx0; x < bx1; x++) {
          const i = yOff + x;
          let d = liveSdf[i];
          let a = ashAmt[i];
          const burst0 = dustBurst[i];
          let burst = burst0 > 1e-4 ? burst0 * decayBurst : 0;
          const o = origSdf[i];
          if (d > 0.45) {
            nextSdf[i] = d;
            nextAsh[i] = a;
            dustBurst[i] = burst;
            if (burst !== burst0) changed = dirty = true;
            continue;
          }
          const xLo = x > 0 ? -1 : 0;
          const xHi = x < G - 1 ? 1 : 0;
          const n0 = liveSdf[i + xLo], n1 = liveSdf[i + xHi], n2 = liveSdf[i + yLo];
          const n3 = liveSdf[i + yHi], n4 = liveSdf[i + zLo], n5 = liveSdf[i + zHi];
          const maxNb = Math.max(n0, n1, n2, n3, n4, n5);
          const px = ox + x * step;
          const nMed = noiseMed[i];
          const nFine = noiseFine[i];
          const chunk = noiseChunk[i];
          const carveNoise = (0.48 + 0.82 * nMed * (0.72 + 0.55 * nFine)) * (0.6 + 0.8 * chunk) * (0.85 + 0.3 * noiseGrit[i]);
          const threshold = thrCache[i];
          const b = dissolve - (0.08 + 0.87 * threshold);
          if (p.autoErode) {
            if (b > 0 && igniteAt[i] > clock && o < band) ignite(i, clock);
          } else {
            const eikTarget = maxNb - step * 1.02;
            if (eikTarget > d && dt > 0 && (b > 0 || a > 0.5 || burst > 0.01)) d += (eikTarget - d) * eikonalBlend;
            const targetCut = o + Math.max(0, b - 0.012) * 3.6 + smoothstep(0.94, 1, dissolve) * 0.6;
            if (targetCut > d) d = targetCut;
            const surf = smoothstep(-0.28, 0.02, Math.max(d, maxNb));
            const dryManual = (DRY_ASH * smoothstep(-DRY_LEAD, 0, b) * smoothstep(0, 0.04, dissolve) + (1 - DRY_ASH) * smoothstep(0, 0.04, b)) * surf;
            if (dryManual > a) a = dryManual;
          }
          const lit = igniteAt[i];
          if (lit !== Infinity && dt > 0) {
            const since = clock - lit;
            if (since > -ASH_LEAD) {
              const target = DRY_ASH * smoothstep(-ASH_LEAD, 0, since) + (1 - DRY_ASH) * smoothstep(0, ASH_BURN, since);
              if (target > a) a += (target - a) * ashBlend;
            }
            if (since > 0) {
              const cut = Math.min(0.46, o + since * BURN_RATE * carveNoise);
              if (cut > d) d = cut;
            }
          }
          if (p.autoErode && finishPush > 0 && dt > 0) {
            d += finishPush * 0.55 * p.speed * dt;
            a = Math.min(1, a + finishPush * 1.8 * dt);
          }
          if (hit) {
            const dx = px - hit[0];
            const dy = py - hit[1];
            const dz = pz - hit[2];
            const dist2 = dx * dx + dy * dy + dz * dz;
            if (dist2 < brushLim2) {
              const dist = Math.sqrt(dist2);
              const spot = p.brushRadius * BRUSH_SPOT;
              if (dist < spot && o < band) ignite(i, clock + dist * BRUSH_DELAY);
              const falloff = smoothstep(p.brushRadius * 1.35, 0, dist);
              const bImp = falloff * Math.min(1.5, p.brushSpeed) * smoothstep(-0.12, 0.02, Math.max(d, maxNb));
              if (bImp > burst) burst = bImp;
            }
          }
          if (burst !== burst0 || d !== liveSdf[i] || a !== ashAmt[i]) {
            dirty = true;
            if (burst !== burst0 || Math.abs(d - liveSdf[i]) > SETTLED || Math.abs(a - ashAmt[i]) > SETTLED) changed = true;
          }
          nextSdf[i] = d;
          nextAsh[i] = a;
          dustBurst[i] = burst;
        }
      }
    }
    if (dirty) {
      brickActive[bIdx] = 1;
      brickDirty[bIdx] = 1;
    }
  }
  clock += dt * p.speed;
  let tmp = liveSdf;
  liveSdf = nextSdf;
  nextSdf = tmp;
  tmp = ashAmt;
  ashAmt = nextAsh;
  nextAsh = tmp;
  return changed;
}
var NEAR_REACH = 3;
var touchedMap = null;
var nearMask = null;
var packOrig = true;
function stampNear(i) {
  const x = i % G, y = (i / G | 0) % G, z = i / (G * G) | 0;
  const x0 = Math.max(0, x - NEAR_REACH), x1 = Math.min(G - 1, x + NEAR_REACH);
  for (let zz = Math.max(0, z - NEAR_REACH); zz <= Math.min(G - 1, z + NEAR_REACH); zz++)
    for (let yy = Math.max(0, y - NEAR_REACH); yy <= Math.min(G - 1, y + NEAR_REACH); yy++) nearMask.fill(255, x0 + G * (yy + G * zz), x1 + 1 + G * (yy + G * zz));
}
function packVolume(vol) {
  const N3 = G * G * G;
  let z0 = G, z1 = -1;
  for (let b = 0; b < brickDirty.length; b++) {
    if (!brickDirty[b]) continue;
    brickDirty[b] = 0;
    const bx0 = brickLo[b * 3], by0 = brickLo[b * 3 + 1], bz0 = brickLo[b * 3 + 2];
    const bx1 = Math.min(G, bx0 + BRICK), by1 = Math.min(G, by0 + BRICK), bz1 = Math.min(G, bz0 + BRICK);
    z0 = Math.min(z0, bz0);
    z1 = Math.max(z1, bz1 - 1);
    for (let z = bz0; z < bz1; z++)
      for (let y = by0; y < by1; y++)
        for (let x = bx0, i = bx0 + G * (y + G * z); x < bx1; x++, i++) {
          const a4 = i * 4;
          vol[a4] = toHalf(liveSdf[i]);
          vol[a4 + 1] = toHalf(ashAmt[i]);
          vol[a4 + 2] = toHalf(dustBurst[i]);
        }
  }
  if (packOrig) {
    packOrig = false;
    for (let i = 0; i < N3; i++) vol[i * 4 + 3] = toHalf(origSdf[i]);
    touchedMap = new Uint8Array(N3);
    nearMask = new Uint8Array(N3);
  }
  let solid = 0;
  let nearChanged = touchedCount < 0;
  touchedCount = 0;
  let dry = false;
  const reachLive = 0.17;
  let lx = G, ly = G, lz = G, hx = -1, hy = -1, hz = -1;
  for (let z = 0, i = 0; z < G; z++)
    for (let y = 0; y < G; y++)
      for (let x = 0; x < G; x++, i++) {
        const d = liveSdf[i];
        if (d < 0) solid++;
        if (d !== origSdf[i] && !touchedMap[i]) {
          touchedMap[i] = 1;
          stampNear(i);
          nearChanged = true;
        }
        if (!dry && ashAmt[i] > 0) dry = true;
        if (d < reachLive) {
          if (x < lx) lx = x;
          if (x > hx) hx = x;
          if (y < ly) ly = y;
          if (y > hy) hy = y;
          if (z < lz) lz = z;
          if (z > hz) hz = z;
        }
      }
  const step = 2 * bound / (G - 1);
  const liveBox = hx < 0 ? null : [ox + (lx - 1) * step, oy + (ly - 1) * step, oz + (lz - 1) * step, ox + (hx + 1) * step, oy + (hy + 1) * step, oz + (hz + 1) * step];
  return { solid: solid / origSolid, solidNodes: solid, dry, nearChanged, liveBox, zRange: z1 >= z0 ? [z0, z1] : null };
}
function boxInfo() {
  return { bound, center: [ox + bound, oy + bound, oz + bound] };
}
var bufferKeys = ["vol", "near"];
function giveBack(msg, type, extra = {}) {
  const out = { type, gen: msg.gen, ...extra };
  const transfer = [];
  for (const k of bufferKeys) {
    if (!msg[k]) continue;
    out[k] = msg[k];
    transfer.push(msg[k].buffer);
  }
  self.postMessage(out, transfer);
}
function reply(msg, extra = {}, transfer = []) {
  const t0 = performance.now();
  const { solid, solidNodes, dry, zRange, liveBox, nearChanged } = packVolume(msg.vol);
  if (nearChanged) msg.near.set(nearMask);
  const packMs = performance.now() - t0;
  self.postMessage(
    { type: "volume", gen: msg.gen, box: boxInfo(), solid, solidNodes, dry, packMs, zRange, nearChanged, liveBox, vol: msg.vol, near: msg.near, ...extra },
    [msg.vol.buffer, msg.near.buffer, ...transfer]
  );
}
function handle(msg) {
  if (msg.type === "build") {
    const progress = (f) => self.postMessage({ type: "progress", gen: msg.gen, f });
    const data = buildShapeData({ name: msg.name, key: msg.key, G: msg.G, count: msg.count }, progress);
    const t0 = performance.now();
    const orig = initVolume(msg, data, (f) => progress(0.85 + f * 0.05));
    const bakeMs = performance.now() - t0;
    const { seedOffset: so, rotationY, origins, props, crumbCount, bigCount, boundaryInside } = data;
    reply(msg, { build: { seedOffset: so, rotationY, origins, props, crumbCount, bigCount, boundaryInside, orig, bakeMs } }, [
      origins.buffer,
      props.buffer,
      orig.data.buffer
    ]);
    return;
  }
  if (msg.type === "reset") {
    if (!origSdf) return giveBack(msg, "idle");
    resetVolume();
    reply(msg, { changed: true });
    return;
  }
  if (msg.type === "step") {
    if (!liveSdf) return giveBack(msg, "idle");
    const t0 = performance.now();
    const changed = stepAccumulated(msg);
    if (changed && clock >= nextDoom) {
      nextDoom = clock + DOOM_EVERY;
      doomIslands();
      doomSliverIslands();
    }
    reply(msg, { changed, stepMs: performance.now() - t0, subSteps: lastSubSteps });
    return;
  }
  throw new Error(`unknown message type ${msg.type}`);
}
self.onmessage = (e) => {
  const msg = e.data;
  try {
    handle(msg);
  } catch (err) {
    giveBack(msg, "error", { message: String(err?.stack ?? err), build: msg.type === "build" ? null : void 0 });
  }
};
