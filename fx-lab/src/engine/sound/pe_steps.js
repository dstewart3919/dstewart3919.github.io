/* =====================================================================
   Predator Engine · sound · footsteps and impacts by material (sound/pe_steps.js): class StepSoundSystem (StepSnd). v180.
   Each footstep (the 'footstep' event: the footprint system finds the strides and says the terrain's material id under the foot and what a print there
   is made of) picks a step sound by material: dirt, grass, sand, pavement, snow, mud, water, rock, gravel, wood, ice, metal.
   a road        the road mask under the foot and the nearest road's surface (asphalt = pavement, dirt track, boardwalk = wood, gravel)
   the ground    the material id (GE_LAYERS) under the foot -> a kind (GE_STEP_LAYER); on Auto ground (id 0) the print ground decides (sand, snow, mud, grass,
           none = bare rock); a soft ground turned to mud (rain, a river bank) sounds as mud; water over the foot (a stream, the swash) as water
   an object     standing on a placed object: its material id (the same layer ids: GE.addObject material) picks it; on a rock-smasher rock: rock
   strides       the footprint system's strides, as before; when footprints are off, or the player walks on an object or a rock (no print there), this
           system finds the strides itself, the same way, and says the same 'footstep' event (so the head bob follows it too)
   impacts       the 'impact' event (a ball hitting something): the material under or near it picks a layer played over the old thump or knock
   Sounds are made in code like the rest of the bank (added to SND_LIB here: step_dirt, step_pavement, step_mud, step_gravel, step_wood, step_ice,
   step_metal; grass, sand, snow, water and hard (rock) were there). The mixer muffles them behind the ground and walls (Sound: occlusion), as every sound.
   Settings (Footsteps): footsteps by material, by ground name (the old five) or off; impacts by material or the old thump/knock; loudness.
   Command: steps (counts by kind, the last steps with what decided each). Report line: StepSnd.line().
   ===================================================================== */
const GE_STEP_KINDS = ['dirt', 'grass', 'sand', 'pavement', 'snow', 'mud', 'water', 'rock', 'gravel', 'wood', 'ice', 'metal'];
/* material id (GE_LAYERS order) -> step kind; null = decided by the print ground (Auto) */
const GE_STEP_LAYER = [null, 'sand', 'grass', 'dirt', 'rock', 'snow', 'dirt', 'sand', 'grass', 'grass', 'grass', 'mud', 'dirt', 'dirt', 'sand', 'ice', 'sand', 'gravel', 'gravel', 'dirt', 'pavement', 'dirt', 'wood', 'gravel', 'sand', 'rock'];
const GE_STEP_GROUND = { sand: 'sand', dune: 'sand', wetSand: 'sand', shore: 'sand', seabed: 'sand', snow: 'snow', mud: 'mud', swamp: 'mud', dirt: 'dirt', grass: 'grass', wetGrass: 'grass', litter: 'dirt' };
const GE_STEP_SND = { rock: 'step_hard' }; /* kinds that play a sound under another name */
/* the new step sounds, made like the bank's own (noise, filtered, a short envelope; a few with a ring or a squelch) */
(() => {
  if (typeof SND_LIB === 'undefined')
    return;
  const TAU = Math.PI * 2;
  const lp = (d, r, hz) => {
    const a = 1 - Math.exp(-TAU * hz / r);
    let y = 0;
    for (let i = 0; i < d.length; i++) {
      y += a * (d[i] - y);
      d[i] = y;
    }
  }, hp = (d, r, hz) => {
    const a = Math.exp(-TAU * hz / r);
    let y = 0, x0 = 0;
    for (let i = 0; i < d.length; i++) {
      const x = d[i];
      y = a * (y + x - x0);
      x0 = x;
      d[i] = y;
    }
  };
  const norm = (d, pk) => {
    let m = 0;
    for (const v of d)
      m = Math.max(m, Math.abs(v));
    if (m > 0)
      for (let i = 0; i < d.length; i++)
        d[i] *= pk / m;
    return d;
  };
  const base = (d, r, rnd, lo, hi, a, dcy, crunch) => {
    for (let i = 0; i < d.length; i++)
      d[i] = (rnd() * 2 - 1) * (crunch && rnd() < crunch ? 2.5 : crunch ? .4 : 1);
    lp(d, r, hi);
    hp(d, r, lo);
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      d[i] *= Math.min(1, t / a) * Math.exp(-t / dcy);
    }
  };
  const tone = (d, r, f0, f1, dcy, g) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / r;
      d[i] += Math.sin(TAU * (f0 + (f1 - f0) * Math.min(1, t * 8)) * t) * Math.exp(-t / dcy) * g;
    }
  };
  Object.assign(SND_LIB, {
    step_dirt: { s: .2, make(d, r, rnd) {
        base(d, r, rnd, 180, 2200, .005, .045, .2);
        tone(d, r, 110, 70, .03, .35);
        return norm(d, .8);
      } }, /* a soft thud with a little grit */
    step_pavement: { s: .16, make(d, r, rnd) {
        base(d, r, rnd, 1200, 8000, .002, .018, 0);
        tone(d, r, 180, 120, .015, .25);
        return norm(d, .8);
      } }, /* a sharp heel click */
    step_mud: { s: .34, make(d, r, rnd) {
        base(d, r, rnd, 120, 1200, .012, .08, 0);
        for (let i = 0; i < d.length; i++) {
          const t = i / r;
          d[i] += Math.sin(TAU * (260 - 500 * t) * t) * Math.exp(-Math.pow((t - .12) / .05, 2)) * .6;
        }
        return norm(d, .8);
      } }, /* a squelch: the foot pulled out */
    step_gravel: { s: .26, make(d, r, rnd) {
        base(d, r, rnd, 700, 6500, .004, .07, .45);
        return norm(d, .8);
      } }, /* many small stones */
    step_wood: { s: .22, make(d, r, rnd) {
        base(d, r, rnd, 300, 3500, .002, .03, 0);
        tone(d, r, 190, 170, .06, .7);
        tone(d, r, 420, 400, .03, .3);
        return norm(d, .8);
      } }, /* a hollow board */
    step_ice: { s: .2, make(d, r, rnd) {
        base(d, r, rnd, 1500, 9000, .001, .02, .1);
        tone(d, r, 2400, 2100, .04, .25);
        return norm(d, .75);
      } }, /* a hard, glassy tick */
    step_metal: { s: .4, make(d, r, rnd) {
        base(d, r, rnd, 600, 7000, .001, .015, 0);
        for (const [f, g, k] of [[523, .6, .25], [1290, .4, .12], [2170, .25, .07]])
          tone(d, r, f, f, k, g);
        return norm(d, .75);
      } }
  }); /* a ringing plate */
})();
class StepSoundSystem extends PESystem {
  static key = 'steps';
  static needs = ['sound', 'events', 'terrain', 'water', 'prints', 'roads', 'player'];
  static uses = ['commands', 'spatial', 'rocks']; /* asked for when they are there */
  constructor() {
    super('sound.steps', { label: 'Footsteps and impacts by material', file: 'sound/pe_steps.js', groups: ['Footsteps'], isOn: P => P.sound !== false && P.stepSound !== 'Off' });
    this.n = {};
    this.log = [];
    this.own = { lx: null, acc: 0, side: 1, air: false, vy: 0 };
    this.made = 0;
    this.impacts = 0;
    this.from = { prints: 0, own: 0 };
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    const E = R.events;
    E.on('footstep', e => this.step(e));
    E.on('impact', e => this.impact(e));
    Predator.step('sound.steps', 'footsteps where the footprint system makes none (prints off, on objects and rocks)', (dt, t, P) => this.stride(dt, P), 101);
    R.commands.on('steps', () => this.report(), 'footsteps by material: counts by kind and the last steps (what decided each)');
    if (typeof GE !== 'undefined')
      GE.steps = () => this.report();
  }
  P() {
    return typeof state !== 'undefined' && state.game_engine ? state.game_engine.fx : {};
  }
  /* whether this system plays the footsteps (and impacts) instead of the old rules in sound/pe_sound_world.js */
  owns(what) {
    const P = this.P();
    return what === 'impact' ? P.impactSound !== 'Thump or knock (old)' : P.stepSound !== 'By ground name (old)';
  }
  /* the kind for a spot: the object under the foot first, then water over the ground, then the ground's material id, then its print ground */
  kindAt(x, y, z, code, ground, obj) {
    if (obj)
      return { kind: obj.kind, by: obj.by };
    const ws = this.R.water.stillWaterAt ? this.R.water.stillWaterAt(x, z) : -1e9, h = this.R.terrain.heightAt(x, z);
    if (ws - h > .05 || (this.R.water.seaBase && h < -.05))
      return { kind: 'water', by: 'water over the ground' };
    const rd = this.roadAt(x, z);
    if (rd)
      return rd;
    if (code == null && this.R.terrain.ID && this.R.terrain.cellAt)
      code = this.R.terrain.ID[this.R.terrain.cellAt(x, z)];
    if (ground === undefined && this.R.prints.prGround)
      try {
        const m = this.R.prints.prGround(this.P(), x, z);
        ground = m ? m.name : null;
      }
      catch (e) {
        ground = null;
      }
    let k = GE_STEP_LAYER[code | 0];
    const gk = ground ? GE_STEP_GROUND[ground] : null;
    if (!k)
      return { kind: gk || 'rock', by: gk ? 'Auto ground: ' + ground : 'Auto ground: bare rock' };
    if (gk === 'mud' && (k === 'dirt' || k === 'grass'))
      return { kind: 'mud', by: 'material ' + code + ' turned to mud' };
    return { kind: k, by: 'material ' + code + ' (' + (GE_MATS[code] || '?') + ')' };
  }
  /* a road under the foot: the road mask (the ground under a road mesh is painted dirt or scree), then the nearest road's surface: asphalt, dirt track, boardwalk, gravel */
  roadAt(x, z) {
    const RM = this.R.roads.RM;
    if (!RM || !this.R.terrain.cellAt || !RM[this.R.terrain.cellAt(x, z)] || !this.R.terrain.roads)
      return null;
    let best = null, bd = 1e9;
    for (const r of this.R.terrain.roads) {
      const p = r.pts;
      if (!p)
        continue;
      for (let k = 0; k < r.n; k++) {
        const d = Math.hypot(p[k * 3] - x, p[k * 3 + 1] - z) - r.w / 2;
        if (d < bd) {
          bd = d;
          best = r;
        }
      }
    }
    if (!best || bd > this.R.terrain.size / GE_N * 2)
      return null;
    const kind = ['pavement', 'dirt', 'wood', 'gravel'][best.type] || 'pavement';
    return { kind, by: 'road: ' + (GE_ROADS[best.type] || '?') };
  }
  /* what solid thing is right under a point: a placed object (its material id) or a rock-smasher rock */
  objUnder(x, y, z) {
    const SP = this.R.spatial, L = SP && SP.L.get('object');
    if (L && L.n && L.tree) {
      if (L.ids.length < L.n)
        L.ids = new Int32Array(L.n);
      const k = SP.box('object', [x - .3, y - 1.2, z - .3], [x + .3, y + .2, z + .3], L.ids);
      for (let q = 0; q < k; q++) {
        const o = L.items && L.items[L.ids[q]];
        if (!o)
          continue;
        const m = o.mat;
        const kind = m >= 0 && GE_STEP_LAYER[m] ? GE_STEP_LAYER[m] : 'metal';
        return { kind, by: 'object, material ' + (m >= 0 ? m : 'plain colour') };
      }
    }
    const Rk = this.R.rocks;
    if (Rk && Rk.list)
      for (const r of Rk.list) {
        if (Math.abs(r.x - x) < r.size && Math.abs(r.z - z) < r.size && Math.hypot(r.x - x, r.z - z) < r.size * .6)
          return { kind: 'rock', by: 'rock-smasher ' + r.kind };
      }
    return null;
  }
  step(e) {
    if (!e || !e.at)
      return;
    const P = this.P();
    if (P.sound === false || P.stepSound === 'Off' || !this.owns('step'))
      return;
    const [x, y, z] = e.at, r = e.obj ? { kind: e.obj.kind, by: e.obj.by } : this.kindAt(x, y, z, e.code, e.ground === undefined ? undefined : e.ground, null);
    const k = r.kind;
    this.n[k] = (this.n[k] || 0) + 1;
    this.made++;
    if (e.own)
      this.from.own++;
    else
      this.from.prints++;
    this.log.push({ t: +(this.R.core.time || 0).toFixed(2), kind: k, by: r.by, code: e.code, ground: e.ground, at: [Math.round(x), Math.round(z)] });
    if (this.log.length > 64)
      this.log.shift();
    const S = this.R.sound, nm = GE_STEP_SND[k] || 'step_' + k;
    S.play(nm, { at: e.at, r: 30, gain: (P.stepVol ?? 1) * (.55 + Math.min(.4, (e.speed || 0) * .05)), rate: .9 + Math.random() * .2 });
  }
  impact(e) {
    if (!e || !e.at)
      return;
    const P = this.P();
    if (P.sound === false || !this.owns('impact'))
      return;
    const [x, y, z] = e.at, nearG = this.R.terrain.heightAt && y - this.R.terrain.heightAt(x, z) < .8;
    const o = nearG ? null : this.objUnder(x, y + .6, z), r = o ? { kind: o.kind, by: o.by } : nearG ? this.kindAt(x, y, z) : { kind: 'rock', by: 'in the air' };
    this.impacts++;
    this.n['impact:' + r.kind] = (this.n['impact:' + r.kind] || 0) + 1;
    const S = this.R.sound, sp = +e.speed || 1, g = Math.min(1, .2 + sp * .06);
    S.play(GE_STEP_SND[r.kind] || 'step_' + r.kind, { at: e.at, r: 60, gain: g, rate: .65 + Math.random() * .15 });
    S.play(nearG ? 'thump' : 'knock', { at: e.at, r: 60, gain: g * .6, rate: nearG ? 1.4 : 1 });
  }
  /* strides where the footprint system makes none: footprints off, or the player stands on something that is not the ground */
  stride(dt, P) {
    const Y = this.R.player.ply, O = this.own;
    if (!Y || !Y.on || P.stepSound === 'Off' || typeof GP_HALF === 'undefined') {
      O.lx = null;
      return;
    }
    const p = Y.pos, foot = p[1] - GP_HALF - GP_R, h = this.R.terrain.heightAt(p[0], p[2]), prints = P.prints !== false && P.onPrints !== false && (typeof EXT_CBF === 'undefined' || !!EXT_CBF), onTop = foot - h >= .15;
    const down = !!(Y.ms && Y.ms.grounded) && !Y.swim && (onTop || !prints);
    if (!down) {
      if (O.lx != null)
        O.air = true;
      O.lx = null;
      O.vy = Y.vel[1];
      return;
    }
    const obj = onTop ? this.objUnder(p[0], foot, p[2]) || { kind: 'rock', by: 'on something solid' } : null, fx = -Math.sin(Y.yaw), fz = -Math.cos(Y.yaw);
    const say = (x, z, side) => {
      const g = .06 * side, px = x + fz * g, pz = z - fx * g, id = this.R.terrain.ID && this.R.terrain.cellAt ? this.R.terrain.ID[this.R.terrain.cellAt(px, pz)] : 0;
      this.R.events.emit('footstep', { at: [+px.toFixed(2), +(onTop ? foot : this.R.terrain.heightAt(px, pz)).toFixed(2), +pz.toFixed(2)], code: onTop ? (obj.mat ?? id) : id, layer: GE_MATS[id] || 'Auto', ground: onTop ? null : undefined, obj, own: true, speed: +Math.hypot(Y.vel[0], Y.vel[2]).toFixed(2) });
    };
    if (O.lx == null) {
      O.lx = p[0];
      O.lz = p[2];
      O.acc = .3;
      if (O.air && O.vy < -4) {
        say(p[0], p[2], 1);
        say(p[0], p[2], -1);
      }
      O.air = false;
      return;
    }
    const dx = p[0] - O.lx, dz = p[2] - O.lz, d = Math.hypot(dx, dz);
    if (d < 1e-4)
      return;
    if (d > 4) {
      O.lx = p[0];
      O.lz = p[2];
      return;
    }
    const sp = Math.hypot(Y.vel[0], Y.vel[2]), step = clamp(.62 + (sp - 1.4) * .09, .62, 1.05), ux = dx / d, uz = dz / d;
    let x = O.lx, z = O.lz, rem = d;
    while (O.acc + rem >= step) {
      const need = step - O.acc;
      x += ux * need;
      z += uz * need;
      rem -= need;
      O.acc = 0;
      say(x, z, O.side);
      O.side = -O.side;
    }
    O.acc += rem;
    O.lx = p[0];
    O.lz = p[2];
  }
  report() {
    return { mode: this.P().stepSound || 'By material', impacts: this.P().impactSound || 'By material', steps: this.made, from: this.from, byKind: this.n, last: this.log.slice(-12) };
  }
  line() {
    const k = Object.entries(this.n).filter(([a]) => !a.startsWith('impact')).map(([a, b]) => a + ' ' + b).join(', ');
    return `footsteps: ${this.made} by material (${k || 'none yet'}) · ${this.from.prints} strides from footprints, ${this.from.own} found here · ${this.impacts} impacts`;
  }
}
GameEngine.schema.Footsteps = { stepSound: { v: 'By material', options: ['By material', 'By ground name (old)', 'Off'], label: 'Footsteps: sound by material (12 kinds), by ground name (the old 5), or off' },
  impactSound: { v: 'By material', options: ['By material', 'Thump or knock (old)'], label: 'Impacts: a material layer over the thump, or the old thump/knock' }, stepVol: [1, 0, 2, .05, 'Footsteps: loudness (\u00d7)'],
  _note: 'Footsteps and impacts pick their sound from the material id under the foot (dirt, grass, sand, pavement, snow, mud, water, rock, gravel, wood, ice, metal) or the object stood on. Command: steps.' };
