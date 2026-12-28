// Works out ground away from the page: the meshes of terrain patches and the beds under lava. It keeps its own copy of
// each world's
// height map and damage record, and runs the same height.js as the page, so the ground comes out the same wherever it
// is made.
import { makeDeform, meltAt } from './deform.js';
import { makeHeight } from './height.js';

const worlds = new Map();

onmessage = e => {
  const { op, world, id, arg } = e.data;
  if (op === 'map') {
    const D = makeDeform(),
      H = makeHeight(arg.cfg, D);
    H.setMap(arg.E, arg.EW, arg.EH);
    worlds.set(world, { D, H });
    return;
  }
  const w = worlds.get(world);
  if (op === 'sea') {
    if (w) w.H.setSea(arg);
    return;
  }
  if (op === 'seabed') {
    if (w) w.H.setBed(arg.B, arg.BW, arg.BH);
    return;
  }
  if (op === 'state') {
    w.D.sync(arg.list);
    w.D.melted = arg.melted;
    if (arg.melt) w.melt = arg.melt;
    w.D.extra = arg.melted ? (x, y, z, lo, la) => meltAt(w.melt, x, y, z, lo, la) : null;
    return;
  }
  if (op === 'patch') {
    const p = w.H.patch(arg);
    postMessage({ id, res: p }, [p.pos.buffer, p.nor.buffer, p.uv.buffer, p.aH.buffer, p.aCut.buffer, p.aBurn.buffer]);
    return;
  }
  if (op === 'bed') {
    const out = w.H.bed(arg, arg.j0, arg.j1, new Float32Array((arg.j1 - arg.j0) * arg.N * 4));
    postMessage({ id, res: out }, [out.buffer]);
  }
};

postMessage({ ready: true });
