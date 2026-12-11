'use strict';
/* LabGen: 3D model generation from 2D views.
   Input: up to six orthographic views (front, back, left, right, top, bottom), each with a silhouette
   mask, optional colour and an optional height map. Output: a watertight, vertex-coloured triangle mesh.

   Method
   - Every view's silhouette becomes a 2D signed distance field, extruded through the view (visual hull).
     Constraints are intersected with a smooth maximum, which rounds the boxy corners a plain hull has.
   - A height map (1 = nearest the camera) can carve the near surface ('carve'), mirror about the centre
     plane ('symmetric') or extrude from a flat back ('relief').
   - An axis that no view covers is filled by inflating the silhouette: half-thickness follows a sphere
     profile sqrt(d * (2R - d)) of the medial distance d, so one side drawing still gives a rounded body.
   - Colours are projected from the views whose direction best matches each vertex normal.
   DOM-free: images arrive as {w, h, data (RGBA bytes)}. */
(function (root) {
  const M = root.LabMesh;
  // u = image right, v = image up, d = toward the camera (the camera looks along -d)
  const VIEWS = {
    front: { u: [1, 0, 0], v: [0, 1, 0], d: [0, 0, 1], label: 'Front' },
    back: { u: [-1, 0, 0], v: [0, 1, 0], d: [0, 0, -1], label: 'Back' },
    left: { u: [0, 0, -1], v: [0, 1, 0], d: [1, 0, 0], label: 'Left' },
    right: { u: [0, 0, 1], v: [0, 1, 0], d: [-1, 0, 0], label: 'Right' },
    top: { u: [-1, 0, 0], v: [0, 0, 1], d: [0, 1, 0], label: 'Top' },
    bottom: { u: [1, 0, 0], v: [0, 0, 1], d: [0, -1, 0], label: 'Bottom' },
  };
  const ORDER = ['left', 'front', 'top', 'right', 'back', 'bottom'];
  const axisOf = a => (a[0] ? 0 : a[1] ? 1 : 2), signOf = a => a[0] + a[1] + a[2];

  // ---------------------------------------------------------------- image -> mask
  /** Silhouette mask from alpha, or from a keyed background colour (median of the border). */
  function extractMask(img, opt = {}) {
    const { w, h, data } = img, N = w * h, mask = new Uint8Array(N);
    let transparent = 0; for (let i = 0; i < N; i++) if (data[i * 4 + 3] < 128) transparent++;
    const useAlpha = opt.mode === 'alpha' || (opt.mode !== 'key' && transparent > N * 0.005);
    let bg = null;
    if (useAlpha) for (let i = 0; i < N; i++) mask[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
    else {
      const rs = [], gs = [], bs = [], push = i => { rs.push(data[i * 4]); gs.push(data[i * 4 + 1]); bs.push(data[i * 4 + 2]); };
      for (let x = 0; x < w; x++) { push(x); push(x + (h - 1) * w); }
      for (let y = 0; y < h; y++) { push(y * w); push(w - 1 + y * w); }
      const med = a => a.sort((p, q) => p - q)[a.length >> 1];
      bg = opt.bg || [med(rs), med(gs), med(bs)];
      const tol = (opt.tol ?? 0.16) * 441.7;
      for (let i = 0; i < N; i++) mask[i] = Math.hypot(data[i * 4] - bg[0], data[i * 4 + 1] - bg[1], data[i * 4 + 2] - bg[2]) > tol ? 1 : 0;
    }
    if (opt.invert) for (let i = 0; i < N; i++) mask[i] ^= 1;
    cleanMask(mask, w, h);
    return { mask, keyed: !useAlpha, bg };
  }
  /** keep the largest 4-connected blob and fill its holes */
  function cleanMask(mask, w, h) {
    const N = w * h, lab = new Int32Array(N), st = new Int32Array(N); let L = 0, best = 0, bestN = 0;
    for (let s = 0; s < N; s++) {
      if (!mask[s] || lab[s]) continue; L++; let sp = 0, n = 0; st[sp++] = s; lab[s] = L;
      while (sp) { const i = st[--sp]; n++; const x = i % w, y = (i / w) | 0; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && mask[j] && !lab[j]) { lab[j] = L; st[sp++] = j; } }
      if (n > bestN) { bestN = n; best = L; }
    }
    for (let i = 0; i < N; i++) mask[i] = lab[i] === best && best ? 1 : 0;
    // holes: background not reachable from the border
    const out = new Uint8Array(N); let sp = 0;
    const seed = i => { if (!mask[i] && !out[i]) { out[i] = 1; st[sp++] = i; } };
    for (let x = 0; x < w; x++) { seed(x); seed(x + (h - 1) * w); } for (let y = 0; y < h; y++) { seed(y * w); seed(w - 1 + y * w); }
    while (sp) { const i = st[--sp], x = i % w, y = (i / w) | 0; if (x > 0) seed(i - 1); if (x < w - 1) seed(i + 1); if (y > 0) seed(i - w); if (y < h - 1) seed(i + w); }
    for (let i = 0; i < N; i++) if (!out[i]) mask[i] = 1;
    return mask;
  }
  function bbox(mask, w, h) {
    let u0 = w, u1 = -1, v0 = h, v1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[x + y * w]) { if (x < u0) u0 = x; if (x > u1) u1 = x; if (y < v0) v0 = y; if (y > v1) v1 = y; }
    return u1 < 0 ? null : { u0, u1: u1 + 1, v0, v1: v1 + 1 };
  }
  /** grayscale max filter (separable square window) */
  function maxFilter(a, w, h, r) {
    const t = new Float32Array(a.length), o = new Float32Array(a.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = -1e9; for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) m = Math.max(m, a[k + y * w]); t[x + y * w] = m; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = -1e9; for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) m = Math.max(m, t[x + k * w]); o[x + y * w] = m; }
    return o;
  }
  function sample(img, w, h, x, y, fill) { // bilinear, pixel centres at +0.5
    x -= 0.5; y -= 0.5; if (x < -1 || y < -1 || x > w || y > h) return fill;
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const g = (i, j) => (i < 0 || j < 0 || i >= w || j >= h) ? fill : img[i + j * w];
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
  }
  const smax = (a, b, k) => { if (k <= 0) return Math.max(a, b); const hh = Math.max(0, Math.min(1, 0.5 - 0.5 * (b - a) / k)); return b * (1 - hh) + a * hh + k * hh * (1 - hh); };

  // ---------------------------------------------------------------- main
  /**
   * generate(views, opt) -> { pos, nrm, col, idx, dims, info }
   * views: { [name]: { w, h, mask, color?: RGBA bytes, height?: Float32Array 0..1, heightMode?: 'carve'|'symmetric'|'relief', pxWorld?, depthExtent? } }
   * opt: { height (m, used when views carry no pxWorld), res, round (0..1), thick (inflation 0.2..1.5), depth (relief depth as a fraction of width), symmetric (bool), smooth (iters), onProgress }
   */
  function generate(views, opt = {}) {
    const names = ORDER.filter(n => views[n] && views[n].mask);
    if (!names.length) throw new Error('Add at least one view with a visible silhouette.');
    const V = {};
    for (const n of names) {
      const s = views[n], bb = bbox(s.mask, s.w, s.h);
      if (!bb) throw new Error('The ' + VIEWS[n].label.toLowerCase() + ' view has an empty silhouette.');
      const sdf = M.sdf2(s.mask, s.w, s.h);
      const inside = new Float32Array(s.w * s.h); for (let i = 0; i < inside.length; i++) inside[i] = Math.max(0, -sdf[i]);
      V[n] = Object.assign({}, VIEWS[n], s, { bb, sdf, inside, ua: axisOf(VIEWS[n].u), va: axisOf(VIEWS[n].v), da: axisOf(VIEWS[n].d) });
    }
    // --- world size of each axis
    const est = [[], [], []];
    const absolute = names.every(n => V[n].pxWorld);
    if (absolute) for (const n of names) { const v = V[n]; est[v.ua].push((v.bb.u1 - v.bb.u0) * v.pxWorld); est[v.va].push((v.bb.v1 - v.bb.v0) * v.pxWorld); }
    else {
      const H = opt.height || 2;
      const known = [null, null, null];
      if (names.some(n => V[n].va === 1 || V[n].ua === 1)) known[1] = H; else known[V[names[0]].va] = H;
      for (let pass = 0; pass < 3; pass++) for (const n of names) {
        const v = V[n], pu = v.bb.u1 - v.bb.u0, pv = v.bb.v1 - v.bb.v0;
        if (known[v.va] != null && known[v.ua] == null) known[v.ua] = known[v.va] / pv * pu;
        else if (known[v.ua] != null && known[v.va] == null) known[v.va] = known[v.ua] / pu * pv;
      }
      for (const n of names) { const v = V[n], pu = v.bb.u1 - v.bb.u0, pv = v.bb.v1 - v.bb.v0, s = known[v.va] / pv; est[v.ua].push(pu * s); est[v.va].push(pv * s); }
    }
    const covered = [0, 1, 2].map(a => est[a].length > 0);
    const dims = [0, 1, 2].map(a => covered[a] ? est[a].reduce((p, q) => p + q, 0) / est[a].length : 0);
    // per-view world-per-pixel along u and v (stretch each view onto the shared box)
    for (const n of names) { const v = V[n]; v.su = dims[v.ua] / (v.bb.u1 - v.bb.u0); v.sv = dims[v.va] / (v.bb.v1 - v.bb.v0); v.s = (v.su + v.sv) / 2; }
    // --- unconstrained axis: inflation or height-map depth from a view looking along it
    const free = [0, 1, 2].filter(a => !covered[a]);
    const thick = opt.thick ?? 0.75;
    const freeSrc = {};
    for (const a of free) {
      const cand = names.filter(n => V[n].da === a), src = cand.find(n => V[n].height) || cand[0];
      const v = V[src]; freeSrc[a] = src;
      if (v.height) {
        // relief/symmetric depth: thickness from the height map
        const D = v.depthExtent || (opt.depth ?? 0.35) * Math.max(dims[v.ua], dims[v.va]);
        dims[a] = v.heightMode === 'relief' ? D : D;
        v.freeDepth = D;
      } else {
        // inflation: half-thickness from the medial distance with a sphere profile
        const R = maxFilter(v.inside, v.w, v.h, Math.max(2, Math.round(Math.max(...v.inside) * 0.9)));
        const hw = new Float32Array(v.w * v.h); let mx = 0;
        for (let i = 0; i < hw.length; i++) { const d = v.inside[i]; hw[i] = d > 0 ? thick * Math.sqrt(Math.max(0, d * (2 * R[i] - d))) * v.s : 0; if (hw[i] > mx) mx = hw[i]; }
        v.halfw = hw; dims[a] = 2 * mx * 1.02;
      }
    }
    // --- grid around the box: x,z centred on 0, y from 0
    const lo = [-dims[0] / 2, 0, -dims[2] / 2], hi = [dims[0] / 2, dims[1], dims[2] / 2];
    const res = opt.res || 112, maxD = Math.max(...dims), h = maxD / res, pad = 3;
    const nx = Math.ceil(dims[0] / h) + 2 * pad + 1, ny = Math.ceil(dims[1] / h) + 2 * pad + 1, nz = Math.ceil(dims[2] / h) + 2 * pad + 1;
    const g0 = [lo[0] - pad * h, lo[1] - pad * h, lo[2] - pad * h];
    const ctr = [0, dims[1] / 2, 0];
    const k = (opt.round ?? 0.5) * 0.12 * Math.min(...dims.filter(d => d > 0));
    // projection helpers
    const coord = (p, a) => p[a];
    const proj = (v, p) => {
      const cu = signOf(v.u) * p[v.ua], cv = signOf(v.v) * p[v.va];
      const lu = signOf(v.u) > 0 ? lo[v.ua] : -hi[v.ua], lv = signOf(v.v) > 0 ? lo[v.va] : -hi[v.va];
      return [v.bb.u0 + (cu - lu) / v.su, v.bb.v1 - (cv - lv) / v.sv];
    };
    const F = new Float32Array(nx * ny * nz), p = [0, 0, 0];
    for (let iz = 0; iz < nz; iz++) {
      p[2] = g0[2] + iz * h;
      for (let iy = 0; iy < ny; iy++) {
        p[1] = g0[1] + iy * h;
        for (let ix = 0; ix < nx; ix++) {
          p[0] = g0[0] + ix * h;
          let f = -1e9;
          for (const n of names) {
            const v = V[n], [px, py] = proj(v, p);
            const sd = sample(v.sdf, v.w, v.h, px, py, 1e4) * v.s;
            f = f === -1e9 ? sd : smax(f, sd, k);
            if (v.height && !(v.da in freeSrc && freeSrc[v.da] === n)) {
              // carve the side nearest this camera down to the height map
              const hv = sample(v.height, v.w, v.h, px, py, 0), sg = signOf(v.d), c = sg * (p[v.da] - ctr[v.da]);
              const ext = v.depthExtent ? v.depthExtent / 2 : (hi[v.da] - lo[v.da]) / 2;
              const surf = (hv * 2 - 1) * ext;
              if (hv > 0.002) f = smax(f, c - surf, k * 0.5);
            }
          }
          for (const a of free) {
            const v = V[freeSrc[a]], [px, py] = proj(v, p), c = p[a] - ctr[a];
            let cf;
            if (v.height) {
              const hv = sample(v.height, v.w, v.h, px, py, 0), D = v.freeDepth;
              if (v.heightMode === 'relief') { const sg = signOf(v.d), cc = sg * c + D / 2; cf = Math.max(-cc, cc - Math.max(hv, 0.001) * D); }
              else if (v.heightMode === 'carve' && v.depthExtent) { const sg = signOf(v.d); cf = sg * c - (hv * 2 - 1) * D / 2; }
              else cf = Math.abs(c) - Math.max(hv, 0.001) * D / 2;
            } else cf = Math.abs(c) - sample(v.halfw, v.w, v.h, px, py, 0);
            f = smax(f, cf, k);
          }
          F[ix + nx * (iy + ny * iz)] = f;
        }
      }
      if (opt.onProgress && iz % 8 === 0) opt.onProgress(0.7 * iz / nz);
    }
    if (opt.symmetric) for (let iz = 0; iz < nz; iz++) for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < (nx >> 1); ix++) {
      const a = ix + nx * (iy + ny * iz), b = (nx - 1 - ix) + nx * (iy + ny * iz), m = (F[a] + F[b]) / 2; F[a] = F[b] = m;
    }
    // --- mesh
    const net = M.surfaceNets(F, nx, ny, nz, 0);
    if (!net.idx.length) throw new Error('The views do not overlap: no solid was left after carving. Check the view assignments and flips.');
    const pos = net.pos; for (let i = 0; i < pos.length; i += 3) { pos[i] = g0[0] + pos[i] * h; pos[i + 1] = g0[1] + pos[i + 1] * h; pos[i + 2] = g0[2] + pos[i + 2] * h; }
    const comp = keepLargestMesh(pos, net.idx);
    M.smooth(comp.pos, comp.idx, opt.smooth ?? 3);
    const nrm = M.normals(comp.pos, comp.idx);
    if (opt.onProgress) opt.onProgress(0.85);
    // --- colour projection
    const nv = comp.pos.length / 3, col = new Float32Array(nv * 4);
    const colorViews = names.filter(n => V[n].color);
    const lin = new Float32Array(256); for (let i = 0; i < 256; i++) lin[i] = Math.pow(i / 255, 2.2);
    const fallback = opt.tint || [0.45, 0.42, 0.36];
    for (let i = 0; i < nv; i++) {
      const P3 = [comp.pos[i * 3], comp.pos[i * 3 + 1], comp.pos[i * 3 + 2]], N3 = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]];
      let r = 0, gg = 0, b = 0, wsum = 0;
      for (const n of colorViews) {
        const v = V[n], opp = names.includes(oppositeOf(n)) && V[oppositeOf(n)].color;
        let dn = M.v3.dot(N3, v.d); if (!opp) dn = Math.abs(dn);
        if (dn <= 0.02) continue;
        let w = dn * dn * dn * dn;
        const [px, py] = proj(v, P3);
        if (v.height) { // occlusion test against the near surface
          const hv = sample(v.height, v.w, v.h, px, py, 0), sg = signOf(v.d), c = sg * (P3[v.da] - ctr[v.da]);
          const ext = v.depthExtent ? v.depthExtent / 2 : (hi[v.da] - lo[v.da]) / 2;
          if (c < (hv * 2 - 1) * ext - 4 * h) w *= 0.03;
        }
        const x = Math.max(0, Math.min(v.w - 1, Math.round(px - 0.5))), y = Math.max(0, Math.min(v.h - 1, Math.round(py - 0.5)));
        let j = x + y * v.w;
        if (!v.mask[j]) { // step inward to the nearest silhouette pixel so edges do not pick up background
          let best = -1, bd = 1e9; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= v.w || yy >= v.h) continue; const jj = xx + yy * v.w; if (v.mask[jj] && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = jj; } }
          if (best < 0) continue; j = best;
        }
        r += w * lin[v.color[j * 4]]; gg += w * lin[v.color[j * 4 + 1]]; b += w * lin[v.color[j * 4 + 2]]; wsum += w;
      }
      if (wsum > 0) { col[i * 4] = r / wsum; col[i * 4 + 1] = gg / wsum; col[i * 4 + 2] = b / wsum; }
      else { col[i * 4] = fallback[0]; col[i * 4 + 1] = fallback[1]; col[i * 4 + 2] = fallback[2]; }
      col[i * 4 + 3] = 1;
    }
    if (opt.onProgress) opt.onProgress(1);
    return { pos: comp.pos, nrm, col, idx: comp.idx, dims, info: { views: names, free: free.map(a => 'xyz'[a]), grid: [nx, ny, nz], cell: h, verts: nv, tris: comp.idx.length / 3 } };
  }
  const oppositeOf = n => ({ front: 'back', back: 'front', left: 'right', right: 'left', top: 'bottom', bottom: 'top' }[n]);

  /** drop floating crumbs: keep the largest connected set of triangles */
  function keepLargestMesh(pos, idx) {
    const nv = pos.length / 3, par = new Int32Array(nv); for (let i = 0; i < nv; i++) par[i] = i;
    const f = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    for (let t = 0; t < idx.length; t += 3) { const a = f(idx[t]), b = f(idx[t + 1]), c = f(idx[t + 2]); par[b] = a; par[f(c)] = a; }
    const cnt = new Map(); for (let t = 0; t < idx.length; t += 3) { const r = f(idx[t]); cnt.set(r, (cnt.get(r) || 0) + 1); }
    let best = -1, bn = -1; for (const [r, n] of cnt) if (n > bn) { bn = n; best = r; }
    const remap = new Int32Array(nv).fill(-1), P = [], I = [];
    for (let t = 0; t < idx.length; t += 3) {
      if (f(idx[t]) !== best) continue;
      for (let k = 0; k < 3; k++) { const v = idx[t + k]; if (remap[v] < 0) { remap[v] = P.length / 3; P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } I.push(remap[v]); }
    }
    return { pos: new Float32Array(P), idx: new Uint32Array(I) };
  }

  root.LabGen = { VIEWS, ORDER, extractMask, cleanMask, bbox, generate, oppositeOf };
})(typeof self !== 'undefined' ? self : this);
