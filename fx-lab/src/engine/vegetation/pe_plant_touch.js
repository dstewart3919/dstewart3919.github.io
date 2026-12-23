/* =====================================================================
   Predator Engine · vegetation system · plants give way, kelp under water (vegetation/pe_plant_touch.js): class PlantTouchSystem (PlantTouch). v197.
   Grass and flowers already lie down where something walks (the trample map, ge_grass_gpu.js). This does the same for bushes, low branches and kelp: the player, the car, the
   boat, shots and loose rocks push them aside and they swing back. Only the near meshes near those bodies are moved, in the vertex shader; the rest cost one test a vertex.
   Kelp also rides the swell close to the eye, and is drawn only while the eye is in the water (setting kelpWhen).
   PlantTouch.skips(set) (asked by vegetation/render.js) · PlantTouch.report()
   Settings (Plants): plantTouch, plantTouchK, kelpWhen, kelpSway.
   ===================================================================== */
const GE_KELP_WHEN = ['Only under water', 'Always'];
class PlantTouchSystem extends PESystem {
  static key = 'plantTouch';
  static needs = ['frame', 'player', 'water', 'terrain'];
  static uses = ['vehicles', 'boat', 'rocks'];
  constructor() {
    super('vegetation.touch', { label: 'Plants give way to what touches them; kelp', file: 'vegetation/pe_plant_touch.js', groups: ['Plants'] });
    this.A = new Float32Array(24);
    this.S = new Float32Array(8);
    this.n = 0;
    this.B = [0, 0, 0, 0];
    this.tr = []; /* where the player and the car have just been: x y z r age */
    this.lastAt = null;
    this.wet = true;
  }
  isOn(P) {
    return P.plants !== false && (P.plantTouch !== false || P.kelpWhen !== GE_KELP_WHEN[1]);
  }
  init(R) {
    this.R = R;
    Predator.step('vegetation.touch', 'what touches the plants', (dt, t, P) => this.step(dt, P), 60);
    Predator.uniforms('vegetation.touch', 2, X => ({ uTch: { v4: this.A }, uTchB: this.B, uSwl: X.P.kelpSway > 0 || X.P.kelpSway == null ? [(X.P.kelpSway ?? 1) * .22 * clamp(.5 + (X.P.waveH ?? .5) * .5, .4, 1.4), .75, X.eye[0], X.eye[2]] : [0, 0, 0, 0], uTchS: { v4: this.S } }));
    Predator.freshIf('vegetation.touch', () => {
      this.tr.length = 0;
      this.lastAt = null;
      this.n = 0;
      this.B[3] = 0;
    });
  }
  step(dt, P) {
    const e = this.R.frame.eye;
    this.B[3] = 0;
    this.n = 0;
    if (!e)
      return;
    const w = this.R.water.uw ? this.R.water.uw.mode : null; /* 1 under, 2 at the surface */
    this.wet = P.kelpWhen === GE_KELP_WHEN[1] || (w == null ? e[1] < 1 : w > 0);
    if (P.plantTouch === false || P.plants === false)
      return;
    const L = [], Y = this.R.player.ply, V = this.R.vehicles, add = (x, y, z, r, s) => {
      const d = Math.hypot(x - e[0], y - e[1], z - e[2]);
      if (d < 45)
        L.push([x, y, z, r, s, d]);
    };
    let me = null, r = .6;
    if (Y && Y.on)
      me = [Y.pos[0], Y.pos[1], Y.pos[2]];
    if (V && V.carOn && V.carSim && V.carSim.pos) {
      const p = V.carSim.pos;
      me = [p[0], p[1] + .4, p[2]];
      r = 1.7;
    }
    if (!me && e[1] < 0 && this.R.water.seaBase)
      me = [e[0], e[1], e[2]]; /* a diver's own camera parts the kelp */
    for (const T of this.tr)
      T[4] += dt;
    this.tr = this.tr.filter(T => T[4] < 1.6);
    if (me) {
      add(me[0], me[1], me[2], r, 1);
      const l = this.lastAt;
      if (!l || Math.hypot(me[0] - l[0], me[1] - l[1], me[2] - l[2]) > r * 1.3) {
        if (l && Math.hypot(me[0] - l[0], me[2] - l[2]) < 6)
          this.tr.push([l[0], l[1], l[2], r, 0]);
        this.lastAt = me;
      }
      /* they swing past upright and settle */
      for (const T of this.tr)
        add(T[0], T[1], T[2], T[3], Math.exp(-2.6 * T[4]) * Math.cos(7.5 * T[4]));
    }
    const B = this.R.boat;
    if (B && B.on && B.pos)
      add(B.pos[0], B.pos[1], B.pos[2], 2.2, 1);
    if (this.R.player.balls)
      for (const b of this.R.player.balls)
        if (b.p)
          add(b.p[0], b.p[1], b.p[2], Math.max(.3, (b.r || .2) * 1.4), 1);
    if (this.R.rocks && this.R.rocks.pieces)
      for (const pc of this.R.rocks.pieces)
        if (pc.body)
          add(pc.body.pos[0], pc.body.pos[1], pc.body.pos[2], Math.max(.3, pc.body.rad || .4), 1);
    if (!L.length)
      return;
    L.sort((a, b) => a[5] - b[5]);
    L.length = Math.min(L.length, 6);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    const k = P.plantTouchK ?? 1;
    this.S.fill(0);
    L.forEach((t, i) => {
      this.A.set([t[0], t[1], t[2], t[3]], i * 4);
      this.S[i] = t[4] * k;
      const m = t[3] * 2.2 + 6; /* a plant's root may stand this far from the branch that is touched */
      x0 = Math.min(x0, t[0] - m);
      x1 = Math.max(x1, t[0] + m);
      z0 = Math.min(z0, t[2] - m);
      z1 = Math.max(z1, t[2] + m);
    });
    this.n = L.length;
    this.B = [(x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2, this.n];
  }
  skips(s) {
    return s.key === 'sea' && !this.wet;
  }
  report() {
    return { touching: this.n, kelpDrawn: this.wet, trail: this.tr.length };
  }
  line() {
    return `plants: ${this.n} bodies push them, kelp ${this.wet ? 'drawn' : 'left out (the eye is above the water)'}`;
  }
}
Predator.auto(PlantTouchSystem, 'PlantTouch');
{
  const G = GameEngine.schema.Plants || (GameEngine.schema.Plants = {});
  Object.assign(G, { plantTouch: { v: true, label: 'Bushes, branches and kelp give way to what touches them' }, plantTouchK: { v: 1, min: 0, max: 2, step: .05, label: 'How far they give way', when: P => P.plantTouch !== false },
    kelpWhen: { v: GE_KELP_WHEN[0], options: GE_KELP_WHEN, label: 'Kelp is drawn' }, kelpSway: { v: 1, min: 0, max: 3, step: .05, label: 'Kelp: sway in the swell' } });
}
