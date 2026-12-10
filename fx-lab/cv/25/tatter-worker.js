const __cvBase=d=>new URL("../".repeat(1)+d+"/",self.location.href).href; const __packs=new Map(); const fetch=async(u,o)=>{ let url=u instanceof URL?u.href:(u&&u.url)||u; if(typeof url==="string"){ const abs=new URL(url,self.location.href).href, m=new RegExp("/cv/(([^/?#]+)/[^?#]*)").exec(abs); if(m){ const base=abs.slice(0,m.index)+"/cv/"; let p=__packs.get(m[2]); if(!p){ p=self.fetch(base+m[2]+".pack.json").then(r=>r.ok?r.json():{}).catch(()=>({})); __packs.set(m[2],p); } const e=(await p)[decodeURIComponent(m[1])]; if(e){ const b=atob(e.slice(2)), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return e[0]==="z"?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))):new Response(a); } } } return self.fetch(u,o); };
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../src_cv/cv/25/veil-sim.js
function notchesFor(seed) {
  if (tatterNotches.has(seed)) return tatterNotches.get(seed);
  let state = 2024 + seed * 7919;
  const random = () => {
    state = Math.imul(state, 1664525) + 1013904223 >>> 0;
    return state / 4294967296;
  };
  const edges = [];
  for (let edge = 0; edge < 4; edge++) {
    const notches = [];
    let at = random() * 2;
    while (at < CELLS_SIDE) {
      const middle = edge === 0 ? Math.max(0, 1 - Math.abs(at + 1.5 - CELLS_SIDE / 2) / 16) : 0;
      const width = (3 + random() * 3.5) * (1 - 0.5 * middle);
      const reach = edge === 0 ? 6 + 5 * middle : 5;
      notches.push({ center: at + width / 2, depth: reach * (0.5 + 0.5 * random()), halfWidth: width * 0.55 });
      at += width;
    }
    edges.push(notches);
  }
  tatterNotches.set(seed, edges);
  return edges;
}
function tatteredCloth(x, y, seed = 0) {
  const C = CELLS_SIDE;
  const notches = notchesFor(seed);
  let inside = Infinity;
  const sides = [
    [C - y, x],
    [y, x],
    [x, y],
    [C - x, y]
  ];
  for (let edge = 0; edge < 4; edge++) {
    const [depth, along] = sides[edge];
    let cut = 0;
    for (const notch of notches[edge]) {
      cut = Math.max(cut, notch.depth * (1 - Math.abs(along - notch.center) / notch.halfWidth));
    }
    inside = Math.min(inside, depth - cut);
  }
  return inside;
}
var N, SIZE, STEP, SELF_DISTANCE, SURFACE_SIDE, CELLS_SIDE, tatterNotches;
var init_veil_sim = __esm({
  "../src_cv/cv/25/veil-sim.js"() {
    N = 64;
    SIZE = 0.52;
    STEP = 1 / 90;
    SELF_DISTANCE = SIZE / (N - 1);
    SURFACE_SIDE = 2 * N - 1;
    CELLS_SIDE = N - 1;
    tatterNotches = /* @__PURE__ */ new Map();
  }
});

// ../src_cv/cv/25/tatter.js
var tatter_exports = {};
__export(tatter_exports, {
  createTatterData: () => createTatterData
});
function hasher(seed) {
  const s = Math.imul(seed + 1, 2654435761);
  return (x, y) => {
    let h = Math.imul(x, 668265261) ^ Math.imul(y, 374761393) ^ s;
    h = Math.imul(h ^ h >>> 15, 2246822507);
    h = Math.imul(h ^ h >>> 13, 3266489909);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };
}
function noiseFn(hash) {
  return (x, y, wrap = 0) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const x0 = wrap ? (ix % wrap + wrap) % wrap : ix;
    const x1 = wrap ? (x0 + 1) % wrap : ix + 1;
    const a = hash(x0, iy);
    const b = hash(x1, iy);
    const c = hash(x0, iy + 1);
    const d = hash(x1, iy + 1);
    return (a + (b - a) * u + (c - a + (d - c - b + a) * u) * v) * 2 - 1;
  };
}
function createTatterData(seed) {
  const T = TATTER_TEXELS;
  const size = CELLS_SIDE * T;
  const n = size * size;
  const noise = noiseFn(hasher(seed));
  const noise2 = noiseFn(hasher(seed + 101));
  const threadHash = hasher(seed + 7);
  const hanging = (turn, along, count, period, layer) => noise(turn * count + layer * 7.3, along / period + layer * 31.7, count + 0);
  const fbm = (x, y) => 0.55 * noise2(x, y) + 0.3 * noise2(x * 2.1 + 5.2, y * 2.1 + 1.3) + 0.15 * noise2(x * 4.3 + 9.1, y * 4.3 + 4.7);
  const edge = new Float32Array(n);
  const turnOf = new Float32Array(n);
  const downX = new Float32Array(n);
  const downY = new Float32Array(n);
  const hemOf = new Float32Array(n);
  const insideOf = new Float32Array(n);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const cx = (x + 0.5) / T;
      const cy = (y + 0.5) / T;
      const dx = cx - CROWN[0];
      const dy = cy - CROWN[1];
      const along = Math.hypot(dx, dy) || 1e-3;
      const turn = Math.atan2(dx, dy) / (2 * Math.PI) + 0.5;
      turnOf[i] = turn;
      downX[i] = dx / along;
      downY[i] = dy / along;
      const outlineInside = tatteredCloth(cx, cy, seed);
      insideOf[i] = outlineInside;
      const inside = outlineInside - 0.25 * noise(cx * 1.3, cy * 1.3) - 0.12 * noise(cx * 4.1, cy * 4.1);
      const hem = smooth(HOLE_REACH, 0, inside);
      hemOf[i] = hem;
      const warp = 0.35 * noise2(cx * 0.35, cy * 0.35);
      const eaten = 0.55 * hanging(turn + 0.01 * warp, along, 64, 9, 1) + 0.28 * hanging(turn, along + 2 * warp, 131, 3.5, 2) + 0.17 * hanging(turn, along, 211, 1.1, 3);
      const rip = hanging(turn, along, 23, 12, 4);
      const level = Math.max(eaten - (0.9 - 0.72 * hem), rip - (1.05 - 0.45 * hem));
      edge[i] = Math.min(inside, -level * 7);
    }
  }
  const joined = new Uint8Array(n);
  const stack = [Math.floor(CROWN[1] * T) * size + Math.floor(CROWN[0] * T)];
  joined[stack[0]] = 1;
  while (stack.length) {
    const i = stack.pop();
    const x = i % size;
    const y = (i - x) / size;
    for (const j of [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, y > 0 ? i - size : -1, y < size - 1 ? i + size : -1]) {
      if (j < 0 || joined[j] || edge[j] < 0) continue;
      joined[j] = 1;
      stack.push(j);
    }
  }
  const dist = new Float32Array(n);
  for (let i = 0; i < n; i++) dist[i] = joined[i] ? 0 : 1e9;
  const D = Math.SQRT2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      let d = dist[i];
      if (x > 0) d = Math.min(d, dist[i - 1] + 1);
      if (y > 0) {
        d = Math.min(d, dist[i - size] + 1);
        if (x > 0) d = Math.min(d, dist[i - size - 1] + D);
        if (x < size - 1) d = Math.min(d, dist[i - size + 1] + D);
      }
      dist[i] = d;
    }
  }
  for (let y = size - 1; y >= 0; y--) {
    for (let x = size - 1; x >= 0; x--) {
      const i = y * size + x;
      let d = dist[i];
      if (x < size - 1) d = Math.min(d, dist[i + 1] + 1);
      if (y < size - 1) {
        d = Math.min(d, dist[i + size] + 1);
        if (x < size - 1) d = Math.min(d, dist[i + size + 1] + D);
        if (x > 0) d = Math.min(d, dist[i + size - 1] + D);
      }
      dist[i] = d;
    }
  }
  for (let i = 0; i < n; i++) if (!joined[i] && edge[i] >= 0) edge[i] = -Math.max(dist[i], 1) / T;
  const outline = new Uint8Array(n * 4);
  const dirt = new Uint8Array(n * 4);
  const at = (x, y) => edge[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const e = edge[i];
      const cx = (x + 0.5) / T;
      const cy = (y + 0.5) / T;
      let d = e * T;
      const out = joined[i] ? 0 : dist[i] / T;
      if (e < 0 && out < FRINGE) {
        const dd = (xx, yy) => dist[Math.min(size - 1, Math.max(0, yy)) * size + Math.min(size - 1, Math.max(0, xx))];
        const gx = dd(x + 1, y) - dd(x - 1, y);
        const gy = dd(x, y + 1) - dd(x, y - 1);
        const l = Math.hypot(gx, gy) || 1;
        const facing = Math.max(0, (gx * downX[i] + gy * downY[i]) / l);
        const along = Math.hypot(cx - CROWN[0], cy - CROWN[1]);
        const across = turnOf[i] * THREADS + 0.6 * noise(cx * 1.7, cy * 1.7);
        const thread = Math.floor(across);
        const h = threadHash(thread, 0);
        const width = Math.abs(across - thread - 0.5) * 2;
        const length = FRINGE * smooth(0.05, 0.5, facing) * (0.25 + 0.75 * ((h - 0.5) / 0.5) ** 2) * (0.6 + 0.4 * noise(thread * 0.37, along * 0.2));
        if (h > 0.5 && length > 0.4) {
          const unit = 2 * Math.PI * along * T / THREADS;
          const half = Math.max((0.35 + 0.25 * threadHash(thread, 1)) / 2, 1.1 / unit);
          d = Math.max(d, Math.min((half - width / 2) * unit, (length - out) * T));
        }
      }
      const cloth = d > 0 ? 1 : 0;
      const patches = Math.max(0, fbm(cx * 0.45, cy * 0.45) - 0.15) * hemOf[i] * hemOf[i];
      const thin = e < 0 ? 0.15 * cloth : Math.max(0.45 * (1 - smooth(0, WEAR_REACH, e)), Math.min(0.8, patches * 1.6));
      const o = i * 4;
      outline[o] = Math.round(255 * thin);
      outline[o + 1] = outline[o + 2] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + d / (2 * EDGE_RANGE))));
      outline[o + 3] = 255;
      const grimeReach = smooth(GRIME_REACH, 0, Math.max(0, insideOf[i]));
      const fromCrown = Math.hypot(cx - CROWN[0], cy - CROWN[1]);
      const nearEdge = 0.5 * (1 - smooth(0, 2.5, Math.max(0, e)));
      const blotch = fbm(cx * 0.22 + 3.1, cy * 0.22 + 7.4);
      const streak = noise(turnOf[i] * 260, fromCrown / 6, 260) * smooth(6, 14, fromCrown);
      const grime = e < 0 ? 0.7 : Math.min(1, Math.max(0, 0.75 * grimeReach + 0.45 * nearEdge + 0.35 * blotch + 0.08 * streak * grimeReach - 0.18));
      const s = fbm(cx * 0.13 + 11.3, cy * 0.13 + 2.9) + 0.06 * noise(cx * 0.8, cy * 0.8) + 0.25 * grimeReach;
      const stain = smooth(0.42, 0.5, s);
      const tide = Math.exp(-(((s - 0.46) / 0.025) ** 2));
      const speck = Math.max(0, noise(cx * 9, cy * 9) - 0.72) * 4 * grime;
      for (let k = 0; k < 3; k++) {
        let c = AGED[k] + 6 * blotch;
        c += (STAIN[k] - c) * 0.25 * stain;
        c += (TIDE[k] - c) * 0.4 * tide;
        c += (GRIME[k] - c) * 0.85 * grime;
        c *= 1 - 0.6 * Math.min(1, speck);
        dirt[o + k] = Math.round(Math.min(255, Math.max(0, c)));
      }
      dirt[o + 3] = 255;
    }
  }
  const kept = new Uint8Array(n);
  const start = Math.floor(CROWN[1] * T) * size + Math.floor(CROWN[0] * T);
  const queue = [start];
  kept[start] = 1;
  while (queue.length) {
    const i = queue.pop();
    const x = i % size;
    for (let dy = -size; dy <= size; dy += size) {
      for (let dx = -1; dx <= 1; dx++) {
        const j = i + dy + dx;
        if (j < 0 || j >= n || x + dx < 0 || x + dx >= size || kept[j] || outline[j * 4 + 1] < 128) continue;
        kept[j] = 1;
        queue.push(j);
      }
    }
  }
  for (let i = 0; i < n; i++) if (!kept[i]) outline[i * 4] = outline[i * 4 + 1] = outline[i * 4 + 2] = 0;
  return { size, outline, dirt };
}
var TATTER_TEXELS, CROWN, HOLE_REACH, WEAR_REACH, GRIME_REACH, FRINGE, EDGE_RANGE, THREADS, GRIME, STAIN, TIDE, AGED, smooth;
var init_tatter = __esm({
  "../src_cv/cv/25/tatter.js"() {
    init_veil_sim();
    TATTER_TEXELS = 16;
    CROWN = [CELLS_SIDE / 2, CELLS_SIDE / 2 - 6];
    HOLE_REACH = 13;
    WEAR_REACH = 0.9;
    GRIME_REACH = 16;
    FRINGE = 3.2;
    EDGE_RANGE = 4;
    THREADS = 520;
    GRIME = [92, 84, 72];
    STAIN = [150, 118, 76];
    TIDE = [96, 70, 44];
    AGED = [246, 238, 222];
    smooth = (a, b, x) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
  }
});

// ../src_cv/cv/25/tatter-worker.js
var module = Promise.resolve().then(() => (init_tatter(), tatter_exports));
onmessage = async ({ data }) => {
  const { createTatterData: createTatterData2 } = await module;
  const maps = createTatterData2(data.seed);
  postMessage({ seed: data.seed, ...maps }, [maps.outline.buffer, maps.dirt.buffer]);
};
