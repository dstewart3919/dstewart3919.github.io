/* One purse of work for every frame (v116). Ground coming back from the worker, map tiles, pictures arriving, the
   sea's film, burning ground, new shaders: each used to decide for itself how much to do in a frame, and now and then
   they all chose the same one. Now every such job has a price and asks here first. What does not fit waits for the
   next frame;
   nothing waits for ever (PATIENCE). After a frame that came late the purse is half as full.

   Prices, of 10 for a frame. Raise one if its job turns out to be dearer:
     ground 1.5    a new patch of ground (57 KB)
     sink   2      letting burning ground down
     dig    1      the pictures of dug earth
     tile   2      a tile of the satellite map (256 KB)
     sea    3      a piece of the sea's film (0.8 MB)
     layer  5      a layer of the ground's pictures (1 MB)
     strip  5      a strip of a large picture (up to 2 MB)
     mips   8      the smaller sizes of a picture
     shader 10     a new shader: a frame to itself */
const FULL = 10,
  PATIENCE = 14, // frames
  PRICE = { ground: 1.5, sink: 2, dig: 1, tile: 2, sea: 3, layer: 5, strip: 5, mips: 8, shader: 10 };

const line = []; // jobs that wait for their turn: { name, price, go, n }
const hungry = {}; // for how many frames a job has been sent away
let left = FULL,
  usual = 0.0167,
  at = -1e9;

export const Budget = {
  off: false, // every job when it likes, as up to v115
  spent: {}, // this frame, by name: for the recorder and tests
  refused: 0,
  get left() {
    return left;
  },
  /** at the start of a frame. raw: how long the last one took, s */
  begin(raw = 0.0167) {
    at = performance.now();
    const late = raw > usual * 1.6;
    if (raw < 0.2) usual += (raw - usual) * (raw < usual ? 0.1 : 0.01);
    left = late ? FULL / 2 : FULL;
    this.spent = {};
  },
  /** may this be done now? */
  take(name) {
    const p = PRICE[name];
    if (!this.off && left < p && !(left === FULL) && (hungry[name] = (hungry[name] || 0) + 1) < PATIENCE) {
      this.refused++;
      return false;
    }
    hungry[name] = 0;
    left -= p;
    this.spent[name] = (this.spent[name] || 0) + 1;
    return true;
  },
  /** the same for work that is waited for: comes back in a frame that has room */
  turn(name) {
    if (this.off || performance.now() - at > 1000) return Promise.resolve(); // no frames are being drawn (loading, a hidden page)
    return new Promise(go => {
      const o = { name, go, n: 0 };
      line.push(o);
      setTimeout(() => {
        const i = line.indexOf(o);
        if (i >= 0 && performance.now() - at > 1000) line.splice(i, 1)[0].go();
      }, 1100);
    });
  },
  /** at the end of a frame's own work: the first in the line, if there is room for it */
  serve() {
    const o = line[0];
    if (!o || (left < PRICE[o.name] && left !== FULL && ++o.n < PATIENCE)) return;
    line.shift();
    left -= PRICE[o.name];
    this.spent[o.name] = (this.spent[o.name] || 0) + 1;
    o.go();
  },
  /** one line for a report */
  line: () => `budget: ${left.toFixed(1)} of ${FULL} left, ${line.length} waiting, sent away ${Budget.refused} times`,
};
