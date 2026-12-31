// Sends ground work to the worker and hands back the results. If the worker cannot start, `on` stays false and the
// page does the work itself, as it always could.
let worker = null,
  up = false,
  n = 0;
const waiting = new Map(),
  later = [];

export const jobs = {
  get on() {
    return up;
  },
  get open() {
    return waiting.size;
  },
  off: false,
}; // off: for tests, keeps the work on the page

const lost = () => {
  if (worker) worker.terminate();
  worker = null;
  up = false;
  for (const w of waiting.values()) w.fail();
  waiting.clear();
};

try {
  worker = new Worker(new URL('./ground.worker.js', import.meta.url), { type: 'module' });
  worker.onerror = lost;
  worker.onmessage = e => {
    if (e.data.ready) {
      up = true;
      later.splice(0).forEach(m => worker.postMessage(m));
      return;
    }
    const w = waiting.get(e.data.id);
    if (!w) return;
    waiting.delete(e.data.id);
    w.done(e.data.res);
  };
} catch (e) {
  worker = null;
}

/** one per world. B: the world. The height map is sent once, the damage only when it has changed since the last job */
export const makeJobs = B => {
  let mapped = false,
    ver = -1,
    melt = -1;
  return {
    get on() {
      return up && mapped && !jobs.off;
    },
    get busy() {
      return waiting.size > 0;
    },
    map(cfg, m) {
      if (!worker) return;
      const msg = {
        op: 'map',
        world: B.name,
        arg: { cfg: { airless: !!cfg.airless, s: cfg.s, relief: cfg.relief }, E: m.E, EW: m.EW, EH: m.EH, fine: m.fine },
      };
      if (up) worker.postMessage(msg);
      else later.push(msg);
      mapped = true;
    },
    seabed(B_, BW, BH) {
      if (!worker) return;
      const msg = { op: 'seabed', world: B.name, arg: { B: B_, BW, BH } };
      if (up) worker.postMessage(msg);
      else later.push(msg);
    },
    land(m, c, r) {
      if (!worker) return;
      const msg = { op: 'land', world: B.name, arg: { m, c, r } };
      if (up) worker.postMessage(msg);
      else later.push(msg);
    },
    sea(v) {
      if (!worker) return;
      const msg = { op: 'sea', world: B.name, arg: v };
      if (up) worker.postMessage(msg);
      else later.push(msg);
    },
    run(op, arg, done, fail) {
      const { Deform, Fire } = B;
      if (ver !== Deform.version || melt !== Fire.meltRev) {
        const fresh = Deform.melted && melt !== Fire.meltRev;
        worker.postMessage({
          op: 'state',
          world: B.name,
          arg: { list: Deform.list.map(c => ({ ...c })), melted: Deform.melted, melt: fresh ? Fire.shown.slice() : null },
        });
        ver = Deform.version;
        if (fresh || !Deform.melted) melt = Fire.meltRev;
      }
      const id = ++n;
      waiting.set(id, { done, fail });
      worker.postMessage({ id, op, arg, world: B.name });
    },
  };
};
