// Runs cut.js away from the page, so breaking a world up never holds a frame back. Each world has its own damage
// record here.
import { JOBS, useDamage } from './cut.js';
import { makeDeform, meltAt } from '../ground/deform.js';

const kept = new Map(),
  of = w => {
    let D = kept.get(w);
    if (!D) kept.set(w, (D = makeDeform()));
    return D;
  };

onmessage = e => {
  const { id, op, arg, world } = e.data,
    D = of(world);
  if (op === 'state') {
    D.clear();
    if (arg.shape) D.shape = arg.shape;
    arg.list.forEach(c => D.file(c));
    D.melted = arg.melted;
    D.extra = arg.melt ? (x, y, z) => meltAt(arg.melt, x, y, z) : null;
    return;
  } // the damage as it stands
  useDamage(D);
  try {
    postMessage({ id, res: JOBS[op](arg) });
  } catch (err) {
    postMessage({ id, err: String(err) });
  }
};

postMessage({ ready: true });
