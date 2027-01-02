// The Draco decoder is 250 KB and few files need it, so it sits in its own file (lab-draco.js) and is fetched the first time one does.
let mod = null; const G = globalThis;
export function draco(base) {
  return mod || (mod = (async () => {
    if (!G.LabDraco) { const src = (base || '') + 'lab-draco.js'; if (typeof document === 'undefined') G.importScripts(src); else await new Promise((a, b) => { const s = document.createElement('script'); s.src = src; s.onload = a; s.onerror = () => b(new Error('could not fetch ' + src)); document.head.append(s); }); }
    return G.LabDraco();
  })().catch(e => { mod = null; throw e; }));
}
