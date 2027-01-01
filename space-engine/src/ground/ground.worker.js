// Works out ground away from the page: the meshes of terrain patches and the beds under lava. It keeps its own copy of
// each world's
// height map and damage record, and runs the same height.js as the page, so the ground comes out the same wherever it
// is made.
import { makeDeform, meltAt } from './deform.js';
import { makeHeight } from './height.js';
import { film } from './swell.js';

const worlds = new Map();

onmessage = e => {
  const { op, world, id, arg } = e.data;
  if (op === 'map') {
    const D = makeDeform(),
      H = makeHeight(arg.cfg, D);
    H.setMap(arg.E, arg.EW, arg.EH, arg.fine);
    worlds.set(world, { D, H });
    return;
  }
  const w = worlds.get(world);
  if (op === 'sea') {
    if (w) w.H.setSea(arg);
    return;
  }
  if (op === 'land') {
    if (w) w.H.setLand(arg.m, arg.c, arg.r);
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
  if (op === 'film') {
    const f = film(arg);
    postMessage({ id, res: f }, [f.a.buffer, f.b.buffer]);
    return;
  }
  if (op === 'patch') {
    const p = w.H.patch(arg);
    postMessage({ id, res: p }, [
      p.pos.buffer,
      p.nor.buffer,
      p.uv.buffer,
      p.aH.buffer,
      p.aCut.buffer,
      p.aBurn.buffer,
      p.aS.buffer,
      ...(p.tile ? [p.tile.buffer, p.aMo.buffer, ...(p.deep ? [p.deep.buffer] : [])] : []),
    ]);
    return;
  }
  if (op === 'rivers') {
    const g = w.H.rivers(arg);
    postMessage({ id, res: g }, g ? [g.pos.buffer, g.riv.buffer, g.show.buffer, g.idx.buffer] : []);
    return;
  }
  if (op === 'lava') {
    const g = w.H.lava(arg);
    postMessage({ id, res: g }, [g.pos.buffer, g.lav.buffer, g.kin.buffer, g.idx.buffer]);
    return;
  }
  if (op === 'bed') {
    const out = w.H.bed(arg, arg.j0, arg.j1, new Float32Array((arg.j1 - arg.j0) * arg.N * 4));
    postMessage({ id, res: out }, [out.buffer]);
  }
};

postMessage({ ready: true });
