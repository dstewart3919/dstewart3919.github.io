// Merged drawing. Everything in a scene that is drawn the same way (solid, deep, leaves, lit, glass, liquid) becomes one mesh
// holding two detail levels of every object, whatever its materials: those come from the material pages. The index list picks
// which level of each object is drawn, with what the camera can see first, so hidden things cost nothing but still cast their
// shadows and show in mirrors. Shapes that appear many times are stored once and drawn as a group. Placements live in a
// texture, so moving an object costs a few numbers. Close objects step out and are drawn on their own, in full detail.
// An object that changes level dissolves from one to the other: for a moment both are drawn, each in the pixels the other leaves.
import * as THREE from 'three';
import { matOf } from '../core/materials.js';
import { markRow } from '../core/marks.js';
import { shared, posedDepth, spanOf, pack, layout, gridOf, bare, STEP } from './shading.js';

const MANY = 5, WIDE = 32, FADE = .24;   // copies of a shape before it is drawn as a group; numbers per object in the texture; seconds to dissolve
export class Batches {
  constructor(scene, lib) { this.lib = lib; this.root = new THREE.Group(); scene.add(this.root); this.groups = []; this.items = []; this.cap = 0; this.tris = 0; this.pics = null; this.bytes = 0; this.fades = new Set(); this.soft = false; this.onPlace = () => {}; this.onFade = () => {}; }
  clear() { for (const it of [...this.fades]) this.end(it); for (const g of this.groups) { if (g.melt) { this.root.remove(g.melt); bare(g.melt.geometry, g.crowd); } this.root.remove(g.mesh); g.mesh.geometry.dispose(); } this.groups = []; for (const it of this.items) { it.slot = undefined; it.segs = null; } this.items = []; this.tris = 0; this.bytes = 0; }
  /** Merge these items. Each has it.geo.near and it.geo.far: meshes per material for the two levels, in the object's own space. */
  build(items) {
    this.clear(); this.items = items; const by = new Map(), uses = new Map(), lib = this.lib; for (const it of items) uses.set(it.geo, (uses.get(it.geo) || 0) + 1);
    if (items.length > this.cap) { this.cap = Math.max(64, items.length * 2); shared.tPose.value?.dispose(); this.pose = new Float32Array(this.cap * WIDE); const t = new THREE.DataTexture(this.pose, WIDE / 4, this.cap, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; shared.tPose.value = t; }
    const add = (key, kind, x, L) => { let q = by.get(key); if (!q) by.set(key, (q = { kind, L: [], ...x })); q.L.push(L); }, done = new Set();
    items.forEach((it, i) => { it.slot = i; it.segs = []; it.lv = 1; it.vis = true; it.dist ||= 0; it.geo.span ||= spanOf([...it.geo.near, ...it.geo.far]); it.group.updateMatrix(); this.place(it); const crowd = uses.get(it.geo) >= MANY; if (crowd && done.has(it.geo)) return; done.add(it.geo); [it.geo.near, it.geo.far].forEach((M, l) => { for (const m of M) { const s = matOf(m.spec); if (s.mirror) continue; const kind = lib.kindOf(s); if (crowd) { const id = it.geo.gid ||= Batches.ids = (Batches.ids || 0) + 1; add(`${kind}#${id}#${l}`, kind, { crowd: it.geo, l: l + 1 }, [it, l + 1, m]); } else add(kind, kind, {}, [it, l + 1, m]); } }); });
    for (const q of by.values()) {
      const { L, crowd } = q; let nv = 0, ni = 0; for (const [, , m] of L) { nv += m.inner.length; ni += m.index.length; } const A = new Int16Array(nv * STEP), C = new Uint8Array(nv * 4), all = new Uint32Array(ni); let v = 0, w = 0; const g = { kind: q.kind, all, dirty: true, segs: [], crowd, l: q.l };
      for (const [it, l, m] of L) { const n = m.inner.length; pack(m, it.geo.span, A, C, v, lib.pages.row(m.spec), crowd ? 0 : it.slot * 4 + l); const x = m.index; for (let k = 0; k < x.length; k++) all[w + k] = x[k] + v; if (!crowd) { const s = { g, it, l, at: w, n: x.length }; g.segs.push(s); it.segs.push(s); } v += n; w += x.length; }
      const geo = crowd ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), I = layout(geo, A, C, crowd ? '' : 'bid'), free = function () { this.array = null; }; I.onUpload(free); geo.attributes.tcol.onUpload(free); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); this.bytes += A.byteLength + C.byteLength;
      if (crowd) { g.users = items.filter((i) => i.geo === crowd); for (const it of g.users) it.segs.push({ g, it }); this.ids(geo, g.users.length); geo.setIndex(new THREE.BufferAttribute(nv < 65536 ? Uint16Array.from(all) : all, 1)); g.all = null; }
      else { const big = new Map(); for (const s of g.segs) { const a = big.get(s.it) || big.set(s.it, [0, 0, 0]).get(s.it); a[s.l] += s.n; } this.list(geo, [...big.values()].reduce((a, b) => a + Math.max(b[1], b[2]), 0)); }
      this.bytes += geo.index.array.byteLength; const mat = lib.many(q.kind, 'batch'), o = new THREE.Mesh(geo, mat); o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = !mat.transparent && q.kind !== 'glow'; o.receiveShadow = true; o.customDepthMaterial = posedDepth; o.userData.batch = 1; g.mesh = o; g.n = ni;
      const range = (n) => { if (crowd) geo.instanceCount = n; else geo.setDrawRange(0, n); }; o.onBeforeRender = () => range(shared.uPass.value ? g.w : g.see); o.onBeforeShadow = () => range(g.w); this.root.add(o); this.groups.push(g);
    }
    this.flush();
  }
  ids(geo, n) { const b = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); b.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('bid', b); }
  list(geo, n) { const ix = new THREE.BufferAttribute(new Uint32Array(n), 1); ix.setUsage(THREE.DynamicDrawUsage); geo.setIndex(ix); }
  /** Copy an item's placement (its group's matrix), its scale, its marks and its place in the wear grids to the texture; a hidden item shrinks to nothing. */
  place(it) { if (it.slot === undefined) return; const g = it.group, o = it.slot * WIDE, p = this.pose; if (!g.visible) p.fill(0, o, o + 16); else { g.updateMatrix(); const e = g.matrix.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) p[o + r * 4 + c] = e[c * 4 + r]; p.set(markRow(it.cfg.marks, it.b.size), o + 12); } p.set(it.geo.span.dq, o + 16); p.set(it.geo.span.du, o + 20); p.set(gridOf(it.geo.field), o + 24); shared.tPose.value.needsUpdate = true; this.onPlace(it); }
  touch(it) { for (const s of it.segs || []) s.g.dirty = true; if (this.pics) this.pics.dirty = true; }
  /** Which level of an item is drawn: 0 none (it is drawn on its own), 1 near, 2 far, 3 a flat picture. soft: dissolve into it. */
  level(it, l, soft = this.soft) { if (it.slot === undefined || it.lv === l) return; const a = it.lv; if (it.fade) this.end(it); it.lv = l; if (soft && it.vis && this.canFade(it)) this.begin(it, a, l); this.touch(it); }
  canFade(it) { return it.segs.every((s) => this.lib.ready(this.lib.fading(s.g.mesh.material))); }
  begin(it, a, b) { it.fade = { a, b, t: 0 }; this.fades.add(it); this.mark(it); }
  mark(it) { const f = it.fade; this.pose[it.slot * WIDE + 31] = f ? f.a * 4 + f.b + Math.min(.998, f.t) : 0; shared.tPose.value.needsUpdate = true; }
  end(it) { if (!it.fade) return; it.fade = null; this.fades.delete(it); if (it.slot !== undefined) { this.mark(it); this.touch(it); } this.onFade(it, 1); }
  /** Move every change along. Returns true while there are any. */
  step(dt) { if (!this.fades.size) return false; for (const it of [...this.fades]) { it.fade.t += dt / FADE; if (it.fade.t >= 1) this.end(it); else { this.mark(it); this.onFade(it, it.fade.t); } } return true; }
  /** Whether the camera can see it. */
  sight(it, on) { if (it.slot === undefined || it.vis === on) return; it.vis = on; if (!on && it.fade) this.end(it); this.touch(it); }
  flush() {
    let any = false; for (const g of this.groups) { if (!g.dirty) continue; g.dirty = false; any = true; const geo = g.mesh.geometry, both = (it, l) => it.fade && it.vis && (it.fade.a === l || it.fade.b === l);
      if (g.crowd) { const a = geo.attributes.bid, id = (it) => it.slot * 4 + g.l; let w = 0; for (const it of g.users) if (it.vis && it.lv === g.l && !it.fade) a.array[w++] = id(it); g.see = w; for (const it of g.users) if (it.vis ? it.lv === g.l ? it.fade : it.lv === 3 && g.l === 2 : Math.min(it.lv, 2) === g.l) a.array[w++] = id(it); g.w = w; a.needsUpdate = true; g.tris = g.see * g.n / 3; const L = g.users.filter((it) => both(it, g.l)); if (L.length || g.melt) { const m = g.melt || this.melt(g), b = m.geometry.attributes.bid; L.forEach((it, i) => { b.array[i] = id(it); }); b.needsUpdate = true; m.userData.n = L.length; m.visible = L.length > 0; } }
      else { const ix = geo.index, a = ix.array; let w = 0; g.segs.sort((p, q) => p.it.dist - q.it.dist); const put = (s) => { a.set(g.all.subarray(s.at, s.at + s.n), w); w += s.n; }; for (const s of g.segs) if (s.it.vis && s.it.lv === s.l && !s.it.fade) put(s); g.see = w; for (const s of g.segs) if (s.it.vis ? s.it.lv === s.l ? s.it.fade : s.it.lv === 3 && s.l === 2 : Math.min(s.it.lv, 2) === s.l) put(s); g.w = w; ix.needsUpdate = true; g.tris = g.see / 3;
        const L = g.segs.filter((s) => both(s.it, s.l)); if (L.length || g.melt?.visible) { const n = L.reduce((k, s) => k + s.n, 0), m = g.melt || this.melt(g); if (m.geometry.index.count < n) { const old = m.geometry; m.geometry = this.twin(g, n * 2); bare(old); } const x = m.geometry.index; let k = 0; for (const s of L) { x.array.set(g.all.subarray(s.at, s.at + s.n), k); k += s.n; } x.needsUpdate = true; m.userData.n = n; m.visible = n > 0; } }
      g.mesh.visible = g.w > 0;
    }
    if (this.pics?.dirty) any = this.pics.flush(this.items) || any; if (any) this.tris = this.groups.reduce((s, g) => s + g.tris, 0); return any;
  }
  /* the mesh that draws a group's dissolving objects: the same corners, a list of its own, and a material that can let pixels go */
  twin(g, n) { const a = g.mesh.geometry, b = g.crowd ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); for (const k in a.attributes) if (k !== 'bid' || !g.crowd) b.setAttribute(k, a.attributes[k]); b.boundingSphere = a.boundingSphere; if (g.crowd) { this.ids(b, g.users.length); b.setIndex(a.index); } else this.list(b, n); return b; }
  /* helper pictures leave it out: they use the settled level */
  melt(g) { const m = new THREE.Mesh(this.twin(g, 3), this.lib.fading(g.mesh.material)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.visible = false; m.userData.batch = 1; m.userData.n = 0; m.onBeforeRender = () => { const n = shared.uPass.value ? 0 : m.userData.n; if (g.crowd) m.geometry.instanceCount = n; else m.geometry.setDrawRange(0, n); }; this.root.add(m); return (g.melt = m); }
}
