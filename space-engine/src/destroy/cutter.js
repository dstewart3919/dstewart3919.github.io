// Hands cutting jobs to the worker and calls back with the result. If the worker cannot start (some hosts forbid it),
// the same code runs here instead, a job a frame. One worker serves every world; each world has its own Cutter.
import { JOBS, useDamage } from './cut.js';

let worker = null,
  up = false,
  n = 0;
const waiting = new Map(),
  info = { where: 'page' };

const giveUp = () => {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  up = false;
  info.where = 'page';
  for (const w of waiting.values()) w.by.local.push(w);
  waiting.clear();
};

try {
  worker = new Worker(new URL('./cut.worker.js', import.meta.url), { type: 'module' });
  worker.onerror = giveUp;
  worker.onmessage = e => {
    if (e.data.ready) {
      up = true;
      info.where = 'worker';
      return;
    }
    const w = waiting.get(e.data.id);
    if (!w) return;
    waiting.delete(e.data.id);
    if (e.data.err) w.by.local.push(w);
    else if (w.epoch === w.by.epoch) w.cb(e.data.res);
  };
} catch (e) {
  worker = null;
}

export const makeCutter = B => ({
  get where() {
    return info.where;
  },
  epoch: 0,
  sent: false, // the worker has the outline of a world that is no ball
  local: [],
  /** op: plan, build or split (cut.js) */
  run(op, arg, cb) {
    const w = { op, arg, cb, epoch: this.epoch, by: this };
    if (worker && up) {
      const id = ++n;
      waiting.set(id, w);
      worker.postMessage({ id, op, arg, world: B.name });
    } else this.local.push(w);
  },
  /** send the damage as it stands; the jobs after this use it */
  sync() {
    const { Deform, Fire } = B;
    if (worker && up)
      worker.postMessage({
        op: 'state',
        world: B.name,
        arg: {
          shape: this.sent ? null : Deform.shape || null,
          list: Deform.list.map(c => ({ ...c })),
          melted: Deform.melted,
          melt: Deform.melted ? Fire.shown.slice() : null,
        },
      });
    if (worker && up) this.sent = true;
  },
  cancel() {
    this.epoch++;
    for (const [id, w] of waiting) if (w.by === this) waiting.delete(id);
    this.local.length = 0;
  },
  /** without a worker: one job a frame */
  tick() {
    const w = this.local.shift();
    if (w && w.epoch === this.epoch) {
      useDamage(B.Deform);
      w.cb(JOBS[w.op](w.arg));
    }
  },
});
