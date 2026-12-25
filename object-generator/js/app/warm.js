// Gets drawing programs ready ahead of time. The first use of a program can stop the page for a good part of a second while the
// graphics driver builds it, so every one that a view is going to need is asked for here and the wait goes on in the background.
import * as THREE from 'three';
import { copy, fading } from './shading.js';

export function makeWarm(renderer, scene, cam, lib, target) {
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)), keep = new Map(), going = new Map(), st = { made: 0, ms: 0 }; let line = Promise.resolve();
  /* ask the driver for these; done when all are built. A stand-in of each is kept, so a program outlives the materials that use it */
  const start = (mats) => { const S = new THREE.Scene(), L = []; for (const [k, m] of mats) { const c = copy(m); keep.set(k, c); L.push(c); const o = new THREE.Mesh(geo, c); o.receiveShadow = true; S.add(o); } const was = renderer.getRenderTarget(); renderer.setRenderTarget(target());
    const see = L.filter((m) => m.userData.see); if (see.length) { for (const m of see) m.side = THREE.BackSide; renderer.compile(S, cam, scene); for (const m of see) { m.side = THREE.FrontSide; m.needsUpdate = true; } } renderer.compile(S, cam, scene); renderer.setRenderTarget(was); const t0 = performance.now(), P = renderer.properties;
    return new Promise((ok) => { const look = () => { const slow = L.some((m) => { const p = P.get(m).currentProgram; return p && !p.isReady(); }); if (slow && performance.now() - t0 < 15e3) { setTimeout(look, 12); return; } for (const [k] of mats) { lib.warm.add(k); going.delete(k); } st.made += L.length; st.ms += performance.now() - t0; ok(); }; setTimeout(look, 0); }); };
  /** Ready these materials. Resolves when drawing with them will not wait. */
  const warm = (list) => { const need = new Map(), wait = []; for (const m of list) { const k = m.customProgramCacheKey(); if (lib.warm.has(k)) continue; if (going.has(k)) wait.push(going.get(k)); else need.set(k, m); } if (need.size) { const p = start([...need]); for (const k of need.keys()) going.set(k, p); wait.push(p); } return wait.length ? Promise.all(wait) : null; };
  /** The same, one at a time and behind everything else, for what may be wanted later. */
  const later = (list) => { for (const f of list) line = line.then(() => new Promise((ok) => { const go = () => { const m = f(); const p = m && warm([m]); if (p) p.then(ok); else ok(); }; (globalThis.requestIdleCallback || ((q) => setTimeout(q, 60)))(go, { timeout: 900 }); })); return line; };
  return { warm, later, st, fading };
}
