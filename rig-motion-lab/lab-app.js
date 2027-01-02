'use strict';
/* Lab app: workspace UIs (Generate, Rig, Motion) wired to the algorithm modules through window.LabHost.
   The modules (LabMesh, LabGen, LabRig, LabMotion) hold no UI and can be merged into another app as is. */
(function () {
  const H = window.LabHost, S = H.S, gl = H.gl, M = window.LabMesh, G = window.LabGen, R = window.LabRig, Mo = window.LabMotion, v3 = M.v3, Q = M.q;
  const $ = id => document.getElementById(id);
  const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); } for (const c of kids) if (c != null) e.append(c); return e; };
  const sec = (title, ...kids) => el('div', { class: 'sec' }, title ? el('h3', { text: title }) : null, ...kids);
  const note = t => el('p', { class: 'note', text: t });
  let uid = 0;
  function slider(label, min, max, step, value, fmt, onInput) {
    const id = 'lab-s' + (++uid), out = el('output', { text: fmt(value) });
    const inp = el('input', { type: 'range', id, min, max, step, value, oninput: e => { const v = +e.target.value; out.textContent = fmt(v); onInput(v); } });
    return el('div', { class: 'row' }, el('label', { for: id, text: label }), inp, out);
  }
  function toggle(label, on, onChange) {
    const b = el('button', { class: 'chip', 'aria-pressed': String(!!on), onclick: () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); onChange(v); } }, el('span', { text: label }));
    return b;
  }
  function select(label, options, value, onChange) {
    const id = 'lab-sel' + (++uid), s = el('select', { class: 'lab-select', id, onchange: e => onChange(e.target.value) });
    for (const [v, t] of options) s.append(el('option', { value: v, text: t, selected: v === value }));
    return el('div', { class: 'row' }, el('label', { for: id, text: label }), s, el('span'));
  }
  const fmt2 = v => v.toFixed(2), fmtPct = v => Math.round(v * 100) + '%';
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ------------------------------------------------------------------ file saving (downloads capability, with a local fallback)
  let dlCap; (async () => { try { dlCap = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { dlCap = null; } })();
  async function saveFile(filename, bytes, mime = 'model/gltf-binary') {
    try {
      if (dlCap) { await dlCap.save({ filename, data: new Blob([bytes], { type: mime }) }); H.toast('Saved ' + filename, 2500); return; }
      const a = el('a', { href: URL.createObjectURL(new Blob([bytes], { type: mime })), download: filename }); document.body.append(a); a.click(); a.remove();
      H.toast('Downloading ' + filename, 2500);
    } catch (e) { H.toast(e && e.code === 'declined' ? 'Save cancelled.' : 'Could not save ' + filename + (e && e.message ? ': ' + e.message : ''), 5000); }
  }

  H.saveFile = saveFile;
  // ------------------------------------------------------------------ workspace switching
  const panes = { gen: $('w-gen'), rig: $('w-rig'), motion: $('w-motion') };
  function setMode(mode) {
    S.mode = mode; document.body.dataset.mode = mode; if (window.LabHost.placeRocks) window.LabHost.placeRocks();
    document.querySelectorAll('#modes [data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    for (const [k, p] of Object.entries(panes)) p.classList.toggle('on', k === mode);
    $('panel').classList.remove('closed');
    if (mode !== 'rig' && S.skin === 11) S.skin = 0;
    S.baseRest = mode === 'motion' ? Motion.baseRest : mode === 'rig'; // rigging edits the bind pose
    if (mode !== 'motion') Motion.leave(); else Motion.enter();
    if (mode === 'gen') Gen.enter(); if (mode === 'rig') Rig.enter();
    H.syncUI();
  }
  document.querySelectorAll('#modes [data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

  // ------------------------------------------------------------------ helpers on viewer models
  /** world-space bind mesh of a model: skinned prims are skinned at rest, others take their node transform */
  function bindMesh(m) {
    H.copyPose(m.poseA, m.rest); m.cur = m.poseA; H.updateWorld(m);
    const parts = [], P = [], Nn = [], I = []; let off = 0;
    for (const i of m.order) {
      const node = m.nodes[i]; if (node.mesh === undefined) continue;
      const skin = node.skin !== undefined ? m.skins[node.skin] : null;
      for (const p of m.meshes[node.mesh]) {
        const c = p.cpu, nv = c.pos.length / 3, pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3);
        for (let v = 0; v < nv; v++) {
          let mat;
          if (skin && p.skinned && c.joints) {
            mat = new Float32Array(16);
            for (let k = 0; k < 4; k++) { const w = c.weights[v * 4 + k]; if (!w) continue; const j = c.joints[v * 4 + k], d = skin.data; for (let e = 0; e < 16; e++) mat[e] += w * d[j * 16 + e]; }
          } else mat = node.world;
          const x = c.pos[v * 3], y = c.pos[v * 3 + 1], z = c.pos[v * 3 + 2];
          pos[v * 3] = mat[0] * x + mat[4] * y + mat[8] * z + mat[12]; pos[v * 3 + 1] = mat[1] * x + mat[5] * y + mat[9] * z + mat[13]; pos[v * 3 + 2] = mat[2] * x + mat[6] * y + mat[10] * z + mat[14];
          const a = c.nrm[v * 3], b = c.nrm[v * 3 + 1], cc = c.nrm[v * 3 + 2];
          const nx = mat[0] * a + mat[4] * b + mat[8] * cc, ny = mat[1] * a + mat[5] * b + mat[9] * cc, nz = mat[2] * a + mat[6] * b + mat[10] * cc, l = Math.hypot(nx, ny, nz) || 1;
          nrm[v * 3] = nx / l; nrm[v * 3 + 1] = ny / l; nrm[v * 3 + 2] = nz / l;
        }
        parts.push({ prim: p, off, nv, pos, nrm }); for (let k = 0; k < pos.length; k++) { P.push(pos[k]); Nn.push(nrm[k]); }
        for (let k = 0; k < p.idx.length; k++) I.push(p.idx[k] + off); off += nv;
      }
    }
    return { pos: new Float32Array(P), nrm: new Float32Array(Nn), idx: new Uint32Array(I), parts };
  }
  /** install a skeleton + weights on a viewer model in place (positions become world bind space) */
  function applyRig(m, skel, mesh, W, clips) {
    const J = skel.joints, nj = J.length, meshNodes = [];
    const nodes = J.map((j, i) => ({ name: j.name, children: [], parent: j.parent, mesh: undefined, skin: undefined, t: j.parent >= 0 ? v3.sub(j.pos, J[j.parent].pos) : j.pos.slice(), r: [0, 0, 0, 1], s: [1, 1, 1], world: H.m4.create(), local: H.m4.create() }));
    nodes.forEach((n, i) => { if (n.parent >= 0) nodes[n.parent].children.push(i); });
    const prims = mesh.parts.map(pt => pt.prim);
    const meshNode = { name: m.name + ' mesh', children: [], parent: -1, mesh: 0, skin: 0, t: [0, 0, 0], r: [0, 0, 0, 1], s: [1, 1, 1], world: H.m4.create(), local: H.m4.create() };
    nodes.push(meshNode); meshNodes.push(nodes.length - 1);
    // upload bind-space geometry and weights
    for (const pt of mesh.parts) {
      const p = pt.prim, jj = W.joints.subarray(pt.off * 4, (pt.off + pt.nv) * 4), ww = W.weights.subarray(pt.off * 4, (pt.off + pt.nv) * 4);
      p.cpu.pos = pt.pos; p.cpu.nrm = pt.nrm; p.cpu.joints = Float32Array.from(jj); p.cpu.weights = Float32Array.from(ww);
      gl.bindVertexArray(p.vao);
      const put = (loc, data, n) => { let b = p.bufs[loc]; if (!b) { b = gl.createBuffer(); p.bufs[loc] = b; } gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); };
      put(0, p.cpu.pos, 3); put(1, p.cpu.nrm, 3); put(4, p.cpu.joints, 4); put(5, p.cpu.weights, 4);
      gl.bindVertexArray(null);
      p.skinned = true; p.wire = null;
      const b = M.bounds(p.cpu.pos); p.min = b.min; p.max = b.max;
    }
    const ibm = new Float32Array(nj * 16); J.forEach((j, i) => { const o = i * 16; ibm[o] = ibm[o + 5] = ibm[o + 10] = ibm[o + 15] = 1; ibm[o + 12] = -j.pos[0]; ibm[o + 13] = -j.pos[1]; ibm[o + 14] = -j.pos[2]; });
    const data = new Float32Array(nj * 16);
    const tex = H.tex2D(4, nj, data, { internal: gl.RGBA32F, type: gl.FLOAT, min: gl.NEAREST, mag: gl.NEAREST, wrap: gl.CLAMP_TO_EDGE });
    m.nodes = nodes; m.meshes = [prims]; m.lods = null; m.skins = [{ joints: J.map((_, i) => i), ibm, data, tex }];
    const roots = [...nodes.keys()].filter(i => nodes[i].parent < 0);
    m.order = []; (function walk(list) { for (const i of list) { m.order.push(i); walk(nodes[i].children); } })(roots);
    const N = nodes.length, mk = () => ({ t: new Float32Array(N * 3), r: new Float32Array(N * 4), s: new Float32Array(N * 3) });
    m.rest = mk(); nodes.forEach((n, i) => { m.rest.t.set(n.t, i * 3); m.rest.r.set(n.r, i * 4); m.rest.s.set(n.s, i * 3); });
    m.poseA = mk(); m.poseB = mk(); m.cur = m.rest;
    m.anims = (clips || []).map(c => toViewerClip(c));
    m.bones = nj; m.lab = Object.assign(m.lab || {}, { skel, mesh, radii: R.boneRadii(mesh, skel, W), weights: W });
    m.cur = m.rest; H.updateWorld(m); H.computeBounds(m);
  }
  function toViewerClip(c) {
    let dur = 0; const channels = c.tracks.map(tr => { const times = tr.times || c.times; dur = Math.max(dur, times[times.length - 1]); return { node: tr.joint, path: tr.path, times, values: tr.values, interp: 'LINEAR', n: tr.path === 'rotation' ? 4 : 3 }; });
    const ex = c.extras || {};
    return { name: c.name, dur: dur || 1e-3, channels, loop: ex.loop !== undefined ? !!ex.loop : true, speed: ex.speed || 0, src: c };
  }
  /** model -> GLB bytes (skinned meshes keep their bind pose; textures re-encoded as PNG) */
  async function exportGLB(m) {
    const skinned = m.skins.length > 0, sk = skinned ? m.skins[0] : null;
    let skeleton = null;
    if (sk) {
      const jset = sk.joints, idxOf = new Map(jset.map((n, i) => [n, i]));
      for (let i = 0; i < jset.length; i++) { const o = i * 16; if (Math.abs(sk.ibm[o] - 1) > 1e-4 || Math.abs(sk.ibm[o + 5] - 1) > 1e-4 || Math.abs(sk.ibm[o + 1]) > 1e-4) throw new Error('this skeleton has rotated bind matrices; rig it in the lab first to export'); }
      skeleton = { names: jset.map(n => m.nodes[n].name), parents: jset.map(n => idxOf.has(m.nodes[n].parent) ? idxOf.get(m.nodes[n].parent) : -1), world: jset.map((_, i) => [-sk.ibm[i * 16 + 12], -sk.ibm[i * 16 + 13], -sk.ibm[i * 16 + 14]]), extras: { labRoles: rolesOf(m) } };
      var jIdx = new Map(jset.map((n, i) => [n, i]));
    }
    const png = async tex => { const bmp = tex && H.TEXSRC.get(tex); if (!bmp) return null; const c = el('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0); const b = await new Promise(r => c.toBlob(r, 'image/png')); return new Uint8Array(await b.arrayBuffer()); };
    const meshes = [];
    for (const i of m.order) {
      const node = m.nodes[i]; if (node.mesh === undefined) continue;
      for (const p of m.meshes[node.mesh]) {
        const c = p.cpu, mat = p.mat;
        const extras = Object.assign({}, mat.proc ? { procedural: ['', 'scales', 'bone', 'eye', 'shark', 'mech', 'hull'][mat.proc] } : {});
        let pos = c.pos, nrm = c.nrm;
        if (!(sk && p.skinned)) { // bake the node transform
          const w = node.world, n0 = pos.length / 3; pos = new Float32Array(pos.length); nrm = new Float32Array(nrm.length);
          for (let v = 0; v < n0; v++) { const x = c.pos[v * 3], y = c.pos[v * 3 + 1], z = c.pos[v * 3 + 2]; pos[v * 3] = w[0] * x + w[4] * y + w[8] * z + w[12]; pos[v * 3 + 1] = w[1] * x + w[5] * y + w[9] * z + w[13]; pos[v * 3 + 2] = w[2] * x + w[6] * y + w[10] * z + w[14]; const a = c.nrm[v * 3], b = c.nrm[v * 3 + 1], d = c.nrm[v * 3 + 2]; const nx = w[0] * a + w[4] * b + w[8] * d, ny = w[1] * a + w[5] * b + w[9] * d, nz = w[2] * a + w[6] * b + w[10] * d, l = Math.hypot(nx, ny, nz) || 1; nrm[v * 3] = nx / l; nrm[v * 3 + 1] = ny / l; nrm[v * 3 + 2] = nz / l; }
        }
        meshes.push({
          pos, nrm, uv: c.uv, col: c.col, idx: p.idx,
          joints: sk ? (p.skinned && c.joints ? c.joints : new Float32Array(c.pos.length / 3 * 4)) : null,
          weights: sk ? (p.skinned && c.weights ? c.weights : Float32Array.from({ length: c.pos.length / 3 * 4 }, (_, k) => k % 4 === 0 ? 1 : 0)) : null,
          attrs: c.attrs,
          material: { name: mat.name, base: mat.base, metal: mat.metal, rough: mat.rough, doubleSided: mat.doubleSided, extras, emissive: mat.emissive, textures: { base: await png(mat.tBase), normal: await png(mat.tNormal), mr: await png(mat.tMR), occ: await png(mat.tOcc), emis: await png(mat.tEmis) } },
        });
      }
    }
    const anims = sk ? m.anims.map(a => ({ name: a.name, tracks: a.channels.filter(ch => jIdx.has(ch.node) && ch.path !== 'scale').map(ch => ({ joint: jIdx.get(ch.node), path: ch.path, times: ch.times, values: ch.values })), extras: { loop: a.loop, speed: a.speed } })).filter(a => a.tracks.length) : [];
    return M.writeGLB({ generator: 'rig-motion-lab', name: m.name, meshes, skeleton, anims, extras: { lab: { motion: Motion.paramsFor(m) } } });
  }
  function rolesOf(m) {
    const ctl = Motion.controllerFor(m, true); if (!ctl) return null;
    const A = ctl.analysis, nm = j => m.nodes[j].name;
    return { body: nm(A.body), forward: A.forward, legs: A.legs.map(l => ({ side: l.side, joints: l.joints.map(nm) })), tails: A.tails.map(t => t.joints.map(nm)), necks: A.necks.map(n => n.joints.map(nm)), arms: A.arms.map(a => a.joints.map(nm)) };
  }
  const safeName = s => (s || 'model').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'model';

  // ================================================================== GENERATE
  const Gen = (() => {
    const pane = panes.gen, slots = {}, opt = { height: 2.0, res: 112, round: 0.5, thick: 0.75, depth: 0.35, symmetric: false, tol: 0.16, useHeight: true };
    let entered = false, lastResult = null;
    const MAXPX = 384;
    pane.append(
      sec('', note('Build a 3D model from flat views. Give each slot an orthographic picture (front, side, top…) on a plain or transparent background. Optional height maps add depth: white is nearest the camera. One side view alone is inflated into a rounded body.')),
    );
    const grid = el('div', { class: 'slots' });
    for (const name of G.ORDER) {
      const cv = el('canvas', { width: 160, height: 160, 'aria-label': G.VIEWS[name].label + ' view; tap to load an image' });
      const s = { name, cv, img: null, mask: null, height: null, heightMode: 'symmetric', pxWorld: null, depthExtent: null };
      const lbl = el('div', { class: 'lbl' }, el('span', { text: G.VIEWS[name].label }), el('span', { class: 'flag', text: '' }));
      const acts = el('div', { class: 'acts' },
        el('button', { class: 'chip mini', text: 'Image', onclick: () => pick(s, 'img') }),
        el('button', { class: 'chip mini', text: 'Height', onclick: () => pick(s, 'height') }),
        el('button', { class: 'chip mini', text: 'Flip', 'aria-label': 'Mirror the ' + G.VIEWS[name].label + ' view left to right', onclick: () => flip(s) }),
        el('button', { class: 'chip mini', text: '×', 'aria-label': 'Clear the ' + G.VIEWS[name].label + ' view', onclick: () => clear(s) }));
      s.box = el('div', { class: 'slot' }, lbl, cv, acts); s.flag = lbl.querySelector('.flag');
      cv.addEventListener('click', () => pick(s, 'img'));
      slots[name] = s; grid.append(s.box);
    }
    const genBtn = el('button', { class: 'btn primary', text: 'Generate model', onclick: () => run() });
    const prog = el('div', { class: 'prog' }, el('i')), stats = el('div', { class: 'kv' });
    const after = el('div', { class: 'inline', hidden: true },
      el('button', { class: 'btn', text: 'Rig this model →', onclick: () => { setMode('rig'); Rig.autoRig(); } }),
      el('button', { class: 'btn', text: 'Export .glb', onclick: async () => { if (S.model) saveFile(safeName(S.model.entry ? S.model.entry.name : S.model.name) + '.glb', await exportGLB(S.model)); } }));
    pane.append(
      sec('Views', grid, el('div', { class: 'inline' },
        el('button', { class: 'btn', text: 'Capture views from the current model', onclick: () => capture() }),
        el('button', { class: 'chip', text: 'Clear all', onclick: () => G.ORDER.forEach(n => clear(slots[n])) }))),
      sec('Shape',
        slider('Height', 0.2, 20, 0.1, opt.height, v => v.toFixed(1) + ' m', v => opt.height = v),
        slider('Detail', 48, 176, 8, opt.res, v => v + ' vox', v => opt.res = v),
        slider('Roundness', 0, 1, 0.05, opt.round, fmtPct, v => opt.round = v),
        slider('Inflation', 0.2, 1.5, 0.05, opt.thick, fmt2, v => opt.thick = v),
        slider('Relief depth', 0.05, 1, 0.05, opt.depth, fmtPct, v => opt.depth = v),
        slider('Key tolerance', 0.03, 0.5, 0.01, opt.tol, fmt2, v => { opt.tol = v; G.ORDER.forEach(n => { const s = slots[n]; if (s.img && !s.captured) { s.mask = G.extractMask(s.img, { tol: opt.tol }).mask; draw(s); } }); }),
        el('div', { class: 'inline' }, toggle('Mirror left–right', opt.symmetric, v => opt.symmetric = v), toggle('Use height maps', opt.useHeight, v => opt.useHeight = v)),
        select('Height mode', [['symmetric', 'Symmetric (mirror)'], ['relief', 'Relief (flat back)'], ['carve', 'Carve near side']], 'symmetric', v => G.ORDER.forEach(n => { if (!slots[n].captured) slots[n].heightMode = v; }))),
      sec('', genBtn, prog, stats, after));

    async function loadImage(file) {
      const bmp = await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      const k = Math.min(1, MAXPX / Math.max(bmp.width, bmp.height)), w = Math.max(8, Math.round(bmp.width * k)), h = Math.max(8, Math.round(bmp.height * k));
      const c = el('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0, w, h);
      return { w, h, data: cx.getImageData(0, 0, w, h).data };
    }
    function pick(s, kind) {
      const inp = el('input', { type: 'file', accept: 'image/*' });
      inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        try {
          const img = await loadImage(f);
          if (kind === 'img') { s.img = img; s.captured = false; s.pxWorld = null; s.depthExtent = null; const r = G.extractMask(img, { tol: opt.tol }); s.mask = r.mask; s.height = null; if (r.keyed) H.toast('No transparency in that image: the background colour was keyed out. Adjust Key tolerance if the silhouette looks wrong.', 5000); }
          else {
            if (!s.img) { H.toast('Load the view image first, then its height map.', 4000); return; }
            const hm = new Float32Array(s.img.w * s.img.h), c = el('canvas'); c.width = s.img.w; c.height = s.img.h; const cx = c.getContext('2d', { willReadFrequently: true });
            const bmp = await createImageBitmap(f); cx.drawImage(bmp, 0, 0, s.img.w, s.img.h); const d = cx.getImageData(0, 0, s.img.w, s.img.h).data;
            for (let i = 0; i < hm.length; i++) hm[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
            s.height = hm; s.heightMode = s.heightMode || 'symmetric';
          }
          draw(s);
        } catch (e) { console.error(e); H.toast('That image could not be read. Try a PNG or JPEG.', 4000); }
      };
      inp.click();
    }
    function flip(s) {
      if (!s.img) return; const { w, h } = s.img;
      const fl = (arr, k) => { const o = new arr.constructor(arr.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < k; c++) o[(y * w + x) * k + c] = arr[(y * w + (w - 1 - x)) * k + c]; return o; };
      s.img = { w, h, data: fl(s.img.data, 4) }; s.mask = fl(s.mask, 1); if (s.height) s.height = fl(s.height, 1); draw(s);
    }
    function clear(s) { s.img = s.mask = s.height = null; s.captured = false; s.pxWorld = s.depthExtent = null; draw(s); }
    function draw(s) {
      const cx = s.cv.getContext('2d'); cx.clearRect(0, 0, 160, 160);
      s.box.classList.toggle('has', !!s.img);
      s.flag.textContent = s.img ? (s.height ? '+ depth' : '') : '';
      if (!s.img) { cx.fillStyle = '#8f957f'; cx.font = '12px IBM Plex Sans Condensed, sans-serif'; cx.textAlign = 'center'; cx.fillText('Tap to load', 80, 84); return; }
      const { w, h, data } = s.img, k = 160 / Math.max(w, h), ow = Math.round(w * k), oh = Math.round(h * k), ox = (160 - ow) >> 1, oy = (160 - oh) >> 1;
      const c = el('canvas'); c.width = w; c.height = h; const id = c.getContext('2d').createImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        const m = s.mask && s.mask[i];
        id.data[i * 4] = data[i * 4]; id.data[i * 4 + 1] = data[i * 4 + 1]; id.data[i * 4 + 2] = data[i * 4 + 2]; id.data[i * 4 + 3] = m ? 255 : 40;
      }
      c.getContext('2d').putImageData(id, 0, 0);
      cx.imageSmoothingEnabled = true; cx.drawImage(c, ox, oy, ow, oh);
    }
    function capture() {
      const m = S.model; if (!m) return;
      H.copyPose(m.poseA, m.rest); m.cur = m.poseA; H.updateWorld(m);
      for (const n of G.ORDER) {
        const v = G.VIEWS[n], out = H.renderOrtho(m, v, MAXPX);
        const cd = out.color.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, MAXPX, MAXPX).data;
        const dd = out.depth.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, MAXPX, MAXPX).data;
        const s = slots[n]; s.img = { w: MAXPX, h: MAXPX, data: cd }; s.mask = G.extractMask(s.img, { mode: 'alpha' }).mask;
        s.height = new Float32Array(MAXPX * MAXPX); for (let i = 0; i < s.height.length; i++) s.height[i] = s.mask[i] ? dd[i * 4] / 255 : 0;
        s.heightMode = 'carve'; s.captured = true; s.pxWorld = out.worldSize / MAXPX; s.depthExtent = out.depthExtent; draw(s);
      }
      H.toast('Captured six views and depth maps of the ' + ((m.entry && m.entry.name) || m.name) + '. Press Generate model.', 4000);
    }
    async function run() {
      const views = {};
      for (const n of G.ORDER) { const s = slots[n]; if (!s.img || !s.mask) continue; views[n] = { w: s.img.w, h: s.img.h, mask: s.mask, color: s.img.data, height: opt.useHeight ? s.height : null, heightMode: s.heightMode, pxWorld: s.pxWorld, depthExtent: s.depthExtent }; }
      if (!Object.keys(views).length) { H.toast('Load at least one view image first.', 4000); return; }
      genBtn.disabled = true; genBtn.textContent = 'Generating…'; prog.firstChild.style.width = '5%'; await sleep(30);
      try {
        const t0 = performance.now();
        const r = G.generate(views, Object.assign({}, opt, { onProgress: f => { prog.firstChild.style.width = Math.round(f * 100) + '%'; } }));
        const glb = M.writeGLB({ generator: 'lab-gen', name: 'Generated', meshes: [{ pos: r.pos, nrm: r.nrm, col: r.col, idx: r.idx, material: { name: 'generated', rough: 0.72 } }] });
        const model = await H.loadGLTF(glb, 'Generated');
        const name = 'Generated ' + (++genCount);
        await H.addModel(model, name, 'Generated in the lab from ' + r.info.views.join(', ') + ' view' + (r.info.views.length > 1 ? 's' : '') + (r.info.free.length ? '; ' + r.info.free.join('/') + ' depth inflated' : '') + '.');
        lastResult = r;
        stats.textContent = '';
        for (const [k, v] of [['Views', r.info.views.length], ['Size', r.dims.map(d => d.toFixed(2)).join(' × ') + ' m'], ['Grid', r.info.grid.join('×')], ['Triangles', r.info.tris.toLocaleString()], ['Time', Math.round(performance.now() - t0) + ' ms']]) stats.append(el('span', { text: k }), el('b', { text: String(v) }));
        after.hidden = false;
      } catch (e) { console.error(e); H.toast(e.message, 6000); }
      genBtn.disabled = false; genBtn.textContent = 'Generate model'; prog.firstChild.style.width = '0';
    }
    let genCount = 0;
    function enter() { G.ORDER.forEach(n => draw(slots[n])); if (!entered) { entered = true; if (!G.ORDER.some(n => slots[n].img) && S.model) capture(); } }
    return { enter, capture, run, slots, opt };
  })();

  // ================================================================== RIG
  const Rig = (() => {
    const pane = panes.rig, opt = { res: 80, boneLen: 0.09, prune: 0.5, symmetric: true, falloff: 3, smooth: 6, mirror: true };
    let skel = null, sel = -1, stale = false, busy = false, showHeat = false;
    const info = el('div', { class: 'kv' }), prog = el('div', { class: 'prog' }, el('i'));
    const rigBtn = el('button', { class: 'btn primary', text: 'Auto-rig', onclick: () => autoRig() });
    const solveBtn = el('button', { class: 'btn', text: 'Re-solve weights', onclick: () => solve() });
    const selName = el('b', { text: '—' }), renameIn = el('input', { class: 'lab-select', type: 'text', placeholder: 'joint name', 'aria-label': 'Joint name', onchange: e => { if (skel && sel >= 0 && e.target.value.trim()) { skel.joints[sel].name = e.target.value.trim(); stale = true; refresh(); } } });
    const heatBtn = toggle('Show weights', false, v => { showHeat = v; syncHeat(); });
    pane.append(
      sec('', note('Auto-rig builds a skeleton inside any mesh and binds the skin to it. Then tap a joint to select it and drag to move it in the view plane; Re-solve weights applies the edits.')),
      sec('Model', info),
      sec('Skeleton',
        slider('Voxels', 48, 120, 8, opt.res, v => v + '', v => opt.res = v),
        slider('Bone length', 0.04, 0.2, 0.01, opt.boneLen, fmtPct, v => opt.boneLen = v),
        slider('Prune twigs', 0, 1, 0.05, opt.prune, fmtPct, v => opt.prune = v),
        el('div', { class: 'inline' }, toggle('Symmetric', opt.symmetric, v => opt.symmetric = v), toggle('Mirror edits L↔R', opt.mirror, v => opt.mirror = v))),
      sec('Skin weights',
        slider('Falloff', 1, 6, 0.25, opt.falloff, v => v.toFixed(2), v => opt.falloff = v),
        slider('Smoothing', 0, 14, 1, opt.smooth, v => v + '', v => opt.smooth = v)),
      sec('', el('div', { class: 'inline' }, rigBtn, solveBtn), prog),
      sec('Selected joint', el('div', { class: 'kv' }, el('span', { text: 'Joint' }), selName), renameIn,
        el('div', { class: 'inline' },
          el('button', { class: 'chip', text: 'Insert above', onclick: () => insertJoint() }),
          el('button', { class: 'chip', text: 'Delete', onclick: () => deleteJoint() }),
          heatBtn)),
      sec('Test and export', el('div', { class: 'inline' },
        el('button', { class: 'btn', text: 'Play range of motion', onclick: () => { const m = S.model; if (!m || !m.anims.length) { H.toast('Rig the model first.', 3000); return; } setMode('view'); const i = m.anims.findIndex(a => /range of motion/i.test(a.name)); H.playClip(i < 0 ? 0 : i, { restart: true }); } }),
        el('button', { class: 'btn', text: 'Export rigged .glb', onclick: async () => { const m = S.model; if (!m) return; try { saveFile(safeName(m.entry ? m.entry.name : m.name) + '_rigged.glb', await exportGLB(m)); } catch (e) { H.toast(e.message, 5000); } } }),
        el('button', { class: 'chip', text: 'Strip rig', onclick: () => strip() })),
        note('Strip rig turns a rigged model back into a static mesh in its rest pose, so you can try the auto-rigger on the built-in animals.')));

    function refresh() {
      const m = S.model; info.textContent = '';
      if (!m) return;
      const rows = [['Model', (m.entry && m.entry.name) || m.name], ['Triangles', m.tris.toLocaleString()], ['Bones', m.skins.length ? m.skins[0].joints.length : 'none (static)'], ['Clips', m.anims.length]];
      if (skel) rows.push(['Lab skeleton', skel.joints.length + ' joints' + (stale ? ' · edited' : '')]);
      for (const [k, v] of rows) info.append(el('span', { text: k }), el('b', { text: String(v) }));
      selName.textContent = skel && sel >= 0 ? skel.joints[sel].name : '—'; renameIn.value = skel && sel >= 0 ? skel.joints[sel].name : '';
      solveBtn.classList.toggle('primary', stale);
    }
    function syncHeat() {
      const m = S.model;
      if (showHeat && m && m.skins.length && sel >= 0 && !stale) { S.skin = 11; S.selJoint = sel; } else { if (S.skin === 11) S.skin = 0; S.selJoint = -1; }
      H.syncUI();
    }
    async function autoRig() {
      const m = S.model; if (!m || busy) return;
      busy = true; S.busy = true; rigBtn.disabled = true; rigBtn.textContent = 'Rigging…'; prog.firstChild.style.width = '8%'; await sleep(30);
      try {
        const t0 = performance.now();
        const mesh = bindMesh(m);
        if (mesh.pos.length / 3 > 400000) throw new Error('This mesh is too dense to rig here (over 400k vertices).');
        skel = R.autoSkeleton(mesh, { res: opt.res, boneLen: opt.boneLen, prune: opt.prune, symmetric: opt.symmetric });
        skel.mesh = mesh; sel = -1; prog.firstChild.style.width = '25%'; await sleep(20);
        await solve(true);
        H.toast('Rigged with ' + skel.joints.length + ' joints in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s. Tap a joint to edit, or open Motion.', 4500);
      } catch (e) { console.error(e); H.toast('Auto-rig failed: ' + e.message, 6000); }
      busy = false; S.busy = false; rigBtn.disabled = false; rigBtn.textContent = 'Auto-rig'; prog.firstChild.style.width = '0'; refresh();
    }
    async function solve(fromAuto) {
      const m = S.model; if (!m || !skel) { H.toast('Run Auto-rig first.', 3000); return; }
      if (!fromAuto) { busy = true; S.busy = true; solveBtn.disabled = true; }
      try {
        const W = await R.solveWeights(skel.mesh, skel, { vox: skel.vox, falloff: opt.falloff, smooth: opt.smooth, onProgress: f => { prog.firstChild.style.width = Math.round(25 + 75 * f) + '%'; } });
        applyRig(m, skel, skel.mesh, W, [R.romClip(skel)]);
        Motion.invalidate(m);
        H.setModelClips(m); H.updateStats(); stale = false; syncHeat();
      } catch (e) { console.error(e); H.toast('Weight solve failed: ' + e.message, 6000); }
      if (!fromAuto) { busy = false; S.busy = false; solveBtn.disabled = false; prog.firstChild.style.width = '0'; }
      refresh();
    }
    function strip() {
      const m = S.model; if (!m || !m.skins.length) { H.toast('This model has no rig.', 3000); return; }
      const mesh = bindMesh(m);
      for (const pt of mesh.parts) { const p = pt.prim; p.cpu.pos = pt.pos; p.cpu.nrm = pt.nrm; delete p.cpu.joints; delete p.cpu.weights; gl.bindVertexArray(p.vao); for (const [loc, d] of [[0, pt.pos], [1, pt.nrm]]) { gl.bindBuffer(gl.ARRAY_BUFFER, p.bufs[loc]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); } gl.disableVertexAttribArray(4); gl.disableVertexAttribArray(5); gl.bindVertexArray(null); p.skinned = false; }
      const node = { name: m.name, children: [], parent: -1, mesh: 0, skin: undefined, t: [0, 0, 0], r: [0, 0, 0, 1], s: [1, 1, 1], world: H.m4.create(), local: H.m4.create() };
      m.nodes = [node]; m.meshes = [mesh.parts.map(p => p.prim)]; m.skins = []; m.order = [0]; m.anims = []; m.bones = 0;
      const mk = () => ({ t: new Float32Array(3), r: new Float32Array([0, 0, 0, 1]), s: new Float32Array([1, 1, 1]) });
      m.rest = mk(); m.poseA = mk(); m.poseB = mk(); m.cur = m.rest; m.lab = {}; skel = null; sel = -1;
      H.updateWorld(m); H.computeBounds(m); Motion.invalidate(m); H.setModelClips(m); H.updateStats(); refresh();
      H.toast('Rig removed. Press Auto-rig to rig it again.', 3500);
    }
    function insertJoint() {
      if (!skel || sel <= 0) return; const j = skel.joints[sel], p = skel.joints[j.parent];
      skel.joints.push({ name: j.name + '_mid', pos: v3.lerp(p.pos, j.pos, 0.5), parent: j.parent, radius: j.radius });
      const ni = skel.joints.length - 1; j.parent = ni; sel = ni; stale = true; refresh(); syncHeat();
    }
    function deleteJoint() {
      if (!skel || sel <= 0) { if (sel === 0) H.toast('The root joint stays.', 2500); return; }
      const J = skel.joints, gone = sel, par = J[gone].parent;
      J.forEach(j => { if (j.parent === gone) j.parent = par; });
      J.splice(gone, 1); J.forEach(j => { if (j.parent > gone) j.parent--; });
      sel = -1; stale = true; refresh(); syncHeat();
    }
    // --- joint picking and dragging
    const jointsWorld = () => skel ? skel.joints.map(j => j.pos) : null;
    let drag = null;
    H.HOOKS.pointer.push({
      down(ray) {
        if (S.mode !== 'rig' || !skel) return false;
        let best = -1, bd = 18; skel.joints.forEach((j, i) => { const p = H.project(j.pos); if (!p) return; const d = Math.hypot(p[0] - ray.sx, p[1] - ray.sy); if (d < bd) { bd = d; best = i; } });
        if (best < 0) return false;
        sel = best; refresh(); syncHeat();
        const c = H.camPos(), n = v3.norm(v3.sub(skel.joints[sel].pos, c));
        drag = { n, d: v3.dot(n, skel.joints[sel].pos), moved: false };
        return true;
      },
      move(ray) {
        if (!drag || sel < 0) return;
        const den = v3.dot(drag.n, ray.d); if (Math.abs(den) < 1e-6) return;
        const t = (drag.d - v3.dot(drag.n, ray.o)) / den, p = v3.add(ray.o, v3.scale(ray.d, t));
        const J = skel.joints[sel], delta = v3.sub(p, J.pos); J.pos = p; drag.moved = true;
        if (opt.mirror) { const m = J.name.match(/^(.*)\.(L|R)(.*)$/); if (m) { const o = skel.joints.find(q => q.name === m[1] + '.' + (m[2] === 'L' ? 'R' : 'L') + m[3]); const cx = skel.joints[0].pos[0]; if (o) o.pos = [2 * cx - p[0], p[1], p[2]]; } }
        void delta;
      },
      up() { if (drag && drag.moved) { stale = true; refresh(); syncHeat(); } drag = null; },
    });
    H.HOOKS.draw.push(() => {
      if (S.mode !== 'rig' || !skel) return;
      const J = skel.joints, seg = [], pts = [];
      J.forEach((j, i) => { pts.push(...j.pos); if (j.parent >= 0) seg.push(...J[j.parent].pos, ...j.pos); });
      H.drawLines(seg, [0.35, 0.95, 1, 0.95], { noDepth: true });
      H.drawPoints(pts, [1, 1, 1, 1], 7);
      if (sel >= 0 && J[sel]) H.drawPoints(J[sel].pos, [0.94, 0.63, 0.13, 1], 13);
    });
    function enter() {
      const m = S.model; if (m && m.lab && m.lab.skel) { skel = m.lab.skel; } else if (skel && (!m || !m.lab || m.lab.skel !== skel)) { skel = null; sel = -1; }
      refresh(); syncHeat();
    }
    H.HOOKS.model.push(m => { if (!m.lab || m.lab.skel !== skel) { skel = m.lab && m.lab.skel || null; sel = -1; stale = false; } if (S.mode === 'rig') { refresh(); syncHeat(); } });
    return { enter, autoRig, refresh };
  })();

  // ================================================================== MOTION
  const Motion = (() => {
    const pane = panes.motion;
    const st = { speed: 0, terrain: 'hills', amp: 0.18, debug: true, lookCam: true, hitsOn: true };
    let ctl = null, ctlModel = null, scroll = 0, prop = null, propKey = '', ter = null, flash = null;
    const ctlCache = new WeakMap();
    const status = el('div', { class: 'kv' }), chains = el('div', { class: 'chains' });
    const needRig = el('div', { class: 'sec', hidden: true }, note('This model has no skeleton yet. Rig it first; the motion engine then finds its legs, tail, neck and arms by itself.'), el('button', { class: 'btn primary', text: 'Rig this model →', onclick: () => { setMode('rig'); Rig.autoRig(); } }));
    const params = {};
    const body = el('div', { style: 'display:flex;flex-direction:column;gap:14px' });
    pane.append(sec('', note('Procedural motion runs live on top of the rest pose or the current clip: a step planner with foot IK on uneven ground, spring chains, look-at and hit reactions. Tap the model to hit it.')), needRig, body);
    const speedRow = slider('Speed', 0, 3, 0.05, 0, v => v.toFixed(2) + '×', v => { st.speed = v; });
    body.append(
      sec('Locomotion', speedRow,
        slider('Step height', 0.05, 0.5, 0.01, 0.22, fmt2, v => set('stepHeight', v)),
        slider('Stride', 0.6, 1.6, 0.05, 1, fmt2, v => set('stride', v)),
        el('div', { class: 'inline' }, toggle('Locomotion', true, v => set('locomotion', v)), toggle('Foot IK', true, v => set('ik', v)), toggle('Layer over clip', false, v => { Motion.baseRest = !v; S.baseRest = !v; }))),
      sec('Terrain',
        select('Ground', [['flat', 'Flat'], ['hills', 'Hills'], ['steps', 'Steps'], ['rubble', 'Rubble']], st.terrain, v => { st.terrain = v; propKey = ''; }),
        slider('Roughness', 0, 0.5, 0.01, st.amp, fmtPct, v => { st.amp = v; propKey = ''; })),
      sec('Secondary motion',
        slider('Stiffness', 0.02, 0.6, 0.01, 0.18, fmt2, v => set('stiffness', v)),
        slider('Damping', 0.02, 0.5, 0.01, 0.18, fmt2, v => set('damping', v)),
        slider('Gravity', 0, 1, 0.05, 0.35, fmt2, v => set('gravity', v)),
        el('div', { class: 'inline' }, toggle('Springs', true, v => set('springs', v)), toggle('Breathing', true, v => set('breathe', v)), toggle('Look at camera', true, v => { st.lookCam = v; set('look', v); }))),
      sec('Hit reactions', slider('Strength', 0.2, 3, 0.1, 1, fmt2, v => set('hitStrength', v)), el('div', { class: 'inline' }, toggle('Tap to hit', true, v => { st.hitsOn = v; set('hits', v); }), toggle('Debug overlay', true, v => st.debug = v))),
      sec('Detected chains', chains),
      sec('Status', status),
      sec('Bake and export', el('div', { class: 'inline' },
        el('button', { class: 'btn', text: 'Bake to clip', onclick: () => bake() }),
        el('button', { class: 'btn', text: 'Export .glb with clips', onclick: async () => { const m = S.model; if (!m) return; try { saveFile(safeName(m.entry ? m.entry.name : m.name) + '_motion.glb', await exportGLB(m)); } catch (e) { H.toast(e.message, 5000); } } }),
        el('button', { class: 'chip', text: 'Reset', onclick: () => { if (ctl) ctl.reset(); scroll = 0; } })),
        note('Bake records the live motion into an animation clip (two gait cycles when walking, four seconds otherwise) that plays in View and exports with the rig. Controller settings and detected roles travel in the file as extras.')));
    function set(k, v) { params[k] = v; if (ctl) ctl.params[k] = v; }
    function rigOf(m) {
      if (!m.skins.length) return null;
      return { names: m.nodes.map(n => n.name), parents: m.nodes.map(n => n.parent), order: m.order.slice(), joints: m.skins[0].joints.slice(), rest: { t: m.rest.t, r: m.rest.r, s: m.rest.s } };
    }
    function controllerFor(m, quiet) {
      if (!m || !m.skins.length) return null;
      let c = ctlCache.get(m);
      if (!c) {
        const rig = rigOf(m), lift = (m.entry && m.entry.lift) || 0;
        c = Mo.create(rig, { groundY: m.min[1] - lift, params: Object.assign({ look: true }, params) });
        c.rig = rig; ctlCache.set(m, c);
      }
      if (!quiet) Object.assign(c.params, params);
      return c;
    }
    function invalidate(m) { ctlCache.delete(m); if (ctlModel === m) { ctl = null; ctlModel = null; } propKey = ''; }
    function enter() {
      const m = S.model; ctl = controllerFor(m); ctlModel = m;
      needRig.hidden = !!ctl; body.hidden = !ctl;
      S.baseRest = Motion.baseRest;
      renderChains(); buildProp();
    }
    function leave() { S.hideGround = false; S.props = S.props.filter(p => p !== prop); }
    function renderChains() {
      chains.textContent = ''; if (!ctl) return;
      const A = ctl.analysis, m = S.model, nm = j => m.nodes[j].name;
      const rows = [['Body', nm(A.body)]].concat(A.legs.map(l => ['Leg ' + (l.side || ''), l.joints.map(nm).join(' › ')]), A.tails.map(t => ['Tail', t.joints.length + ' joints']), A.necks.map(n => ['Neck → head', n.joints.map(nm).join(' › ')]), A.arms.map(a => ['Arm / spring', a.joints.map(nm).join(' › ')]));
      for (const [k, v] of rows) chains.append(el('div', { class: 'chainrow' }, el('span', { text: k }), el('span', { class: 'note', text: v, style: 'font-size:12px' })));
      if (!A.legs.length) chains.append(note('No legs found: the body swims with a travelling wave along its tail and spine when Speed is above zero.'));
    }
    // --- terrain prop (moves with the treadmill)
    async function buildProp() {
      const m = S.model; if (!m || !ctl) return;
      const key = st.terrain + ':' + st.amp + ':' + m.radius.toFixed(3);
      if (key === propKey && prop) { if (!S.props.includes(prop)) S.props.push(prop); S.hideGround = st.terrain !== 'flat'; return; }
      propKey = key; S.props = S.props.filter(p => p !== prop); prop = null;
      const legLen = ctl.legLen, scale = Math.max(legLen, m.radius * 0.3);
      ter = Mo.terrain(st.terrain, st.amp * legLen * 2.2, scale / 3, Math.max(8, scale * 7));
      if (st.terrain === 'flat') { S.hideGround = false; return; }
      const fwd = ctl.forward, left = v3.cross([0, 1, 0], fwd), gy = m.min[1] - ((m.entry && m.entry.lift) || 0), c = m.center;
      const half = m.radius * 3.2, L = half + ter.period, nx = 120, nz = Math.round(120 * L * 2 / (half * 2)), step = half * 2 / nx;
      const pos = [], col = [], idx = [];
      for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) {
        const a = -L + k * (2 * L / nz), l = -half + i * step, hgt = ter.height(l, a);
        const p = v3.add(v3.add([c[0], 0, c[2]], v3.scale(left, l)), v3.scale(fwd, a)); p[1] = gy + hgt;
        pos.push(...p);
        const n = ter.normal(l, a), slope = 1 - n[1], g = 0.55 + 0.45 * Math.sin(l * 1.7 / scale) * Math.sin(a * 1.3 / scale);
        const r = 0.085 + 0.05 * g + 0.1 * slope, gg = 0.075 + 0.045 * g + 0.04 * slope, b = 0.055 + 0.03 * g + 0.05 * slope;
        const fade = Math.max(0, Math.min(1, (half - Math.abs(l)) / (half * 0.25)));
        col.push(r, gg, b, fade);
      }
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const a = k * (nx + 1) + i, b = a + 1, cc = a + nx + 1, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
      const P = new Float32Array(pos), I = new Uint32Array(idx);
      const glb = M.writeGLB({ generator: 'lab-terrain', meshes: [{ pos: P, nrm: M.normals(P, I), col: new Float32Array(col), idx: I, material: { name: 'terrain', rough: 0.9 } }] });
      prop = await H.loadGLTF(glb, 'terrain'); prop.isProp = true;
      if (S.mode === 'motion') { S.props.push(prop); S.hideGround = true; }
    }
    // --- per-frame driving
    H.HOOKS.pose.push((m, dt) => {
      if (S.mode !== 'motion') return;
      if (!ctl || ctlModel !== m) { enter(); if (!ctl) return; }
      const speed = st.speed * ctl.legLen;
      scroll += speed * dt;
      const fwd = ctl.forward, left = v3.cross([0, 1, 0], fwd), gy = m.min[1] - ((m.entry && m.entry.lift) || 0), c = m.center;
      const flat = !ter || st.terrain === 'flat';
      const loc = (x, z) => [(x - c[0]) * left[0] + (z - c[2]) * left[2], (x - c[0]) * fwd[0] + (z - c[2]) * fwd[2] + scroll];
      const ground = flat ? () => gy : (x, z) => { const [l, a] = loc(x, z); return gy + ter.height(l, a); };
      const normal = flat ? () => [0, 1, 0] : (x, z) => { const [l, a] = loc(x, z), n = ter.normal(l, a); return v3.norm([n[0] * left[0] + n[2] * fwd[0], n[1], n[0] * left[2] + n[2] * fwd[2]]); };
      const lookTarget = st.lookCam ? H.camPos() : null;
      ctl.update(m.cur, dt, { speed, ground, normal, scrollAxis: fwd, lookTarget });
      H.updateWorld(m);
      // move the flat ground texture and the terrain mesh with the treadmill
      if (Math.abs(fwd[2]) > 0.5) S.scroll = scroll * Math.sign(fwd[2]);
      if (prop && ter) { const sh = scroll % ter.period; const r0 = prop.order[0]; prop.rest.t.set(v3.scale(fwd, -sh), r0 * 3); prop.cur = prop.rest; H.updateWorld(prop); }
      if (flash) { flash.t -= dt; if (flash.t <= 0) flash = null; }
      renderStatus(m, speed);
    });
    let lastStatus = 0;
    function renderStatus(m, speed) {
      const now = performance.now(); if (now - lastStatus < 400) return; lastStatus = now;
      status.textContent = '';
      const planted = ctl.legs.filter(l => l.planted && !l.settle).length;
      for (const [k, v] of [['Speed', speed.toFixed(2) + ' m/s'], ['Leg length', ctl.legLen.toFixed(2) + ' m'], ['Gait phase', ctl.legs.length ? ctl.phase.toFixed(2) : '—'], ['Feet planted', ctl.legs.length ? planted + ' / ' + ctl.legs.length : '—']]) status.append(el('span', { text: k }), el('b', { text: v }));
    }
    H.HOOKS.draw.push(() => {
      if (S.mode !== 'motion' || !ctl) return;
      if (st.debug) {
        const d = ctl.debug();
        H.drawPoints(d.feet, [0.35, 0.95, 1, 1], 9);
        if (d.targets.length) H.drawPoints(d.targets, [0.94, 0.63, 0.13, 1], 9);
        if (d.chains.length) H.drawLines(d.chains, [1, 0.45, 0.8, 0.85], { noDepth: true });
      }
      if (flash) H.drawPoints(flash.p, [1, 0.3, 0.2, Math.min(1, flash.t * 3)], 10 + 30 * (0.4 - flash.t));
    });
    H.HOOKS.tap.push((ray) => {
      if (S.mode !== 'motion' || !ctl || !st.hitsOn) return false;
      const m = S.model, hit = ctl.pick(ray, (m.lab && m.lab.radii) ? remapRadii(m) : null);
      if (!hit) return false;
      ctl.hit(hit.joint, hit.point, ray.d, 1);
      flash = { p: hit.point, t: 0.4 };
      return true;
    });
    function remapRadii(m) { const r = new Array(m.nodes.length).fill(0); m.skins[0].joints.forEach((n, i) => { r[n] = m.lab.radii[i] * 1.6; }); return r; }
    H.HOOKS.model.push(m => { if (S.mode === 'motion') enter(); });
    // --- bake: run the controller offline at 30 fps and record every joint
    function bake() {
      const m = S.model; if (!ctl || !m) return;
      const speed = st.speed * ctl.legLen, fps = 30;
      const freq = speed > 1e-3 ? speed / Math.max(0.2, ctl.legLen * (0.9 + 0.45 * Math.min(speed / ctl.legLen, 3)) * ctl.params.stride) : 0;
      const dur = freq > 0 ? Math.min(8, 2 / freq) : 4, n = Math.round(dur * fps) + 1;
      const joints = m.skins[0].joints, times = new Float32Array(n), R = joints.map(() => new Float32Array(n * 4)), T = new Float32Array(n * 3);
      const pose = { t: m.rest.t.slice(), r: m.rest.r.slice(), s: m.rest.s.slice() }, body = ctl.analysis.body;
      // warm up one second so springs and feet settle into the cycle
      let sc = scroll; const gy = m.min[1] - ((m.entry && m.entry.lift) || 0), fwd = ctl.forward, left = v3.cross([0, 1, 0], fwd), c = m.center;
      const env = () => { const flat = !ter || st.terrain === 'flat'; const loc = (x, z) => [(x - c[0]) * left[0] + (z - c[2]) * left[2], (x - c[0]) * fwd[0] + (z - c[2]) * fwd[2] + sc]; return { speed, scrollAxis: fwd, ground: flat ? () => gy : (x, z) => { const [l, a] = loc(x, z); return gy + ter.height(l, a); } }; };
      for (let f = 0; f < fps; f++) { pose.t.set(m.rest.t); pose.r.set(m.rest.r); sc += speed / fps; ctl.update(pose, 1 / fps, env()); }
      for (let f = 0; f < n; f++) {
        pose.t.set(m.rest.t); pose.r.set(m.rest.r); sc += speed / fps; ctl.update(pose, 1 / fps, env());
        times[f] = f / fps; joints.forEach((j, k) => R[k].set(pose.r.subarray(j * 4, j * 4 + 4), f * 4)); T.set(pose.t.subarray(body * 3, body * 3 + 3), f * 3);
      }
      // seamless loop: blend the last frames into the first
      for (let k = 0; k < joints.length; k++) for (let f = 1; f < n; f++) { const a = R[k].subarray((f - 1) * 4, f * 4), b = R[k].subarray(f * 4, f * 4 + 4); if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0) for (let e = 0; e < 4; e++) b[e] = -b[e]; }
      const channels = joints.map((j, k) => ({ node: j, path: 'rotation', times, values: R[k], interp: 'LINEAR', n: 4 }));
      channels.push({ node: body, path: 'translation', times, values: T, interp: 'LINEAR', n: 3 });
      const name = (speed > 1e-3 ? 'Proc walk ' + st.speed.toFixed(2) + '×' : 'Proc idle') + (st.terrain !== 'flat' ? ' · ' + st.terrain : '');
      m.anims.push({ name, dur: times[n - 1], channels, loop: true, speed: speed });
      H.setModelClips(m);
      H.toast('Baked "' + name + '" (' + times[n - 1].toFixed(1) + ' s). It plays in View and exports with the model.', 4000);
    }
    function paramsFor(m) { const c = controllerFor(m, true); return c ? Object.assign({}, c.params, { terrain: st.terrain }) : null; }
    return { enter, leave, invalidate, controllerFor, paramsFor, baseRest: true };
  })();

  // start in View; workspaces build lazily
  window.Lab = { setMode, Gen, Rig, Motion, exportGLB, bindMesh, applyRig, saveFile };
})();
