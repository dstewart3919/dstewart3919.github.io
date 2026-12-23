/* =====================================================================
   Predator Engine · sound · what the world sounds like (sound/pe_sound_world.js): class SoundWorld (SndWorld). Decides which sounds play; the mixer
   (sound/pe_sound.js) places, pans, shifts and muffles them.
   ambience   wind (no place; louder with the wind setting, storms and height), rain (no place; with rain and storms), surf at the nearest shore point (found by
    a ring of height samples round the ears every half second; louder with the sea state)
   engines    the car (pitch with its speed, a place and a velocity, so it Doppler-shifts as it passes) and the boat's jet (pitch with the throttle)
   events     footsteps by ground (footstep: sand, grass, hard, snow, water; the old rules, a setting: by material is sound/pe_steps.js), a car landing (vehicle.land), the boat hitting a rock (boat.hit), shots (shot)
   effects    the effect object: fire crackles, electricity hums; shots knock on what they hit (impact)
   life       chirps from the bird flocks by day (living/pe_fauna.js), a bell now and then from the buoys
   weather    thunder after each lightning flash, late by its distance (343 m/s)
   ===================================================================== */
const GE_SND_STEPS = [[/sand|beach|dune/i, 'step_sand'], [/snow|ice|glacier/i, 'step_snow'], [/rock|stone|cliff|road|asphalt|paved|board|gravel|concrete|lava|basalt/i, 'step_hard'], [/water|shallow|mud|swamp|marsh/i, 'step_water']];
class SoundWorld extends PESystem {
  static key = 'soundworld';
  static needs = ['sound', 'events', 'water', 'terrain', 'frame', 'entities'];
  static uses = ['steps', 'commands', 'vehicles', 'boat', 'fauna', 'props', 'weather']; /* asked for when they are there */
  constructor() {
    super('sound.world', { label: 'Sounds of the world: ambience, engines, footsteps, life, thunder', file: 'sound/pe_sound_world.js', groups: ['Sound'], isOn: P => P.sound !== false });
    this.loops = {};
    this.shore = null;
    this.shoreT = 0;
    this.chirpT = 0;
    this.bellT = 4;
    this.flash0 = 0;
    this.n = { steps: 0, thunder: 0, chirps: 0, impacts: 0 };
  }
  init(R) {
    this.R = R;
    const S = R.sound, W = this, E = R.events;
    E.on('footstep', e => {
      if (!e || !e.at)
        return;
      if (this.R.steps && this.R.steps.owns('step'))
        return; /* footsteps by material (sound/pe_steps.js) unless set to the old rules */
      const nm = String(e.layer || e.ground || '');
      let k = 'step_grass';
      for (const [re, s] of GE_SND_STEPS)
        if (re.test(nm)) {
          k = s;
          break;
        }
      if (this.R.water.seaBase && e.at[1] < .05)
        k = 'step_water';
      W.n.steps++;
      S.play(k, { at: e.at, r: 30, gain: .55 + Math.min(.4, (e.speed || 0) * .05), rate: .9 + Math.random() * .2 });
    });
    E.on('vehicle.land', e => {
      W.n.impacts++;
      S.play('thump', { at: e.at, r: 120, gain: Math.min(1, .3 + (e.impact || 1) * .08) });
    });
    E.on('boat.hit', e => {
      W.n.impacts++;
      S.play('splash', { at: e.at, r: 140, gain: Math.min(1, .3 + (e.speed || 1) * .15) });
      S.play('thump', { at: e.at, r: 120, gain: .5, rate: .8 });
    });
    E.on('impact', e => {
      if (!e || !e.at)
        return;
      if (this.R.steps && this.R.steps.owns('impact'))
        return;
      W.n.impacts++;
      const gnd = this.R.terrain.heightAt && e.at[1] - this.R.terrain.heightAt(e.at[0], e.at[2]) < .6;
      S.play(gnd ? 'thump' : 'knock', { at: e.at, r: 60, gain: Math.min(.9, .15 + e.speed * .05), rate: gnd ? 1.4 + Math.random() * .3 : .9 + Math.random() * .3 });
    });
    E.on('shot', e => {
      S.play('shot', { at: e.origin, r: 90, gain: .6, rate: .9 + Math.random() * .2 });
    });
    Predator.step('sound.world', 'sounds of the world: ambience, engines, life, thunder', function (dt, t, P) {
      W.frame(this, P, dt);
    }, 151);
    R.commands.on('sound.world', () => this.report(), 'which world sounds are on');
  }
  /* a loop that one owner keeps: started once, moved each frame, stopped when its reason goes */
  keep(key, on, name, o) {
    const S = this.R.sound, id = this.loops[key];
    if (!on) {
      if (id) {
        S.stop(id);
        delete this.loops[key];
      }
      return;
    }
    if (!id || !S.v.has(id))
      this.loops[key] = S.play(name, { ...o, loop: true });
    else
      S.set(this.loops[key], o);
  }
  findShore(G) {
    const e = this.R.frame.eye || [0, 0, 0];
    if (!this.R.water.seaBase || !this.R.terrain.heightAt)
      return null;
    const inSea = this.R.terrain.heightAt(e[0], e[2]) < 0;
    let best = null;
    for (const r of [8, 18, 36, 70, 130, 220]) {
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2, x = e[0] + Math.cos(a) * r, z = e[2] + Math.sin(a) * r;
        if ((this.R.terrain.heightAt(x, z) < 0) !== inSea) {
          best = [x, 0, z];
          break;
        }
      }
      if (best)
        break;
    }
    return best;
  }
  frame(G, P, dt) {
    const S = this.R.sound;
    if (!S.ctx || P.sound === false)
      return;
    const e = this.R.frame.eye || [0, 0, 0], wx = String(P.weather || 'Off'), storm = /Storm|Thunder|Hurricane/i.test(wx), rain = /Rain|Drizzle|Monsoon|Storm/i.test(wx);
    /* ambience */
    const wind = Math.min(1.2, ((P.windSpeed ?? 10) / 25) + (storm ? .5 : 0) + Math.max(0, e[1] - 30) / 400);
    this.keep('wind', wind > .03, 'wind', { global: true, gain: wind * .5, bus: 'ambience', rate: .85 + wind * .25 });
    this.keep('rain', rain, 'rain', { global: true, gain: storm ? .8 : .5, bus: 'ambience' });
    this.shoreT -= dt;
    if (this.shoreT <= 0) {
      this.shoreT = .5;
      this.shore = this.findShore(G);
    }
    const sea = P.seaForce >= 0 ? Math.min(1, .25 + P.seaForce / 10) : Math.min(1, .3 + (P.waveH ?? .3));
    this.keep('surf', !!this.shore, 'surf', { at: this.shore || [0, 0, 0], r: 240, gain: .9 * sea, bus: 'ambience' });
    /* engines */
    const V = this.R.vehicles, C = V && V.sim;
    const carOn = !!(C && V.car && C.pos && V.isOn(P));
    this.keep('car', carOn, 'engine', carOn ? { at: C.pos, vel: C.vel || [0, 0, 0], r: 160, gain: .75, rate: .55 + Math.min(1.6, Math.abs(C.v || 0) / 38) } : {});
    const Bs = this.R.boat, B = Bs;
    const boatOn = !!(Bs && Bs.on && B && B.pos);
    this.keep('boat', boatOn, 'jet', boatOn ? { at: B.pos, vel: B.v || [0, 0, 0], r: 150, gain: .25 + Math.min(.65, Math.abs(B.throttle || 0) * .6), rate: .7 + Math.min(.9, Math.abs(B.throttle || 0) * .6 + Math.hypot(...(B.v || [0, 0, 0])) / 40) } : {});
    /* the effect object: fire crackles, electricity hums */
    const O = this.R.entities.orb, ofx = P.orbFx, live = !!(O && O.c && ofx && ofx !== GE_ORBFX_OFF && P.onEffect !== false && !(GE_ORBFX.find(e => e.name === ofx) || {}).ownSound); /* ownSound: the effect plays its own */
    const fire = live && /fire|flame|lava|ember|torch|burn|inferno|magma/i.test(ofx), zap = live && !fire && /plasma|lightning|electric|arc|spark|tesla|energy/i.test(ofx), sz = O && O.s || 1;
    this.keep('fx_fire', fire, 'crackle', fire ? { at: O.c, r: Math.min(220, sz * 6 + 40), gain: .8, noOcc: true } : {});
    this.keep('fx_zap', zap, 'hum', zap ? { at: O.c, r: Math.min(180, sz * 5 + 30), gain: .5, noOcc: true, rate: .95 + .05 * Math.sin(this.R.core.time || 0) } : {});
    /* life: chirps near the bird flocks, a buoy bell now and then */
    const F = this.R.fauna;
    this.chirpT -= dt;
    if (F && F.out && this.chirpT <= 0) {
      this.chirpT = .6 + Math.random() * 1.4;
      const birds = F.out.filter(f => f.kind === 0);
      if (birds.length) {
        const f = birds[(Math.random() * birds.length) | 0];
        this.n.chirps++;
        S.play('chirp', { at: [f.c[0] + (Math.random() - .5) * f.c[3], f.c[1], f.c[2] + (Math.random() - .5) * f.c[3]], r: 150, gain: .5, rate: .85 + Math.random() * .35, bus: 'ambience' });
      }
    }
    const pr = this.R.props, st = pr && pr.st;
    this.bellT -= dt;
    if (st && st.buoys && this.bellT <= 0) {
      this.bellT = 6 + Math.random() * 6;
      let nb = null, nd = 1e9;
      for (const b of st.buoys) {
        const d = Math.hypot(b[0] - e[0], b[1] - e[2]);
        if (d < nd) {
          nd = d;
          nb = b;
        }
      }
      if (nb && nd < 140)
        S.play('bell', { at: [nb[0], 3, nb[1]], r: 140, gain: .4, rate: .95 + Math.random() * .1, bus: 'ambience' });
    }
    /* thunder: each new flash, from somewhere 0.3 to 3 km off, late by its distance */
    const Wx = this.R.weather, fl = Wx ? Wx.flash || 0 : 0;
    if (fl > .95 && this.flash0 < .95) {
      const d = 300 + Math.random() * 2700, a = Math.random() * Math.PI * 2;
      this.n.thunder++;
      S.play('thunder', { at: [e[0] + Math.cos(a) * d, e[1] + 600, e[2] + Math.sin(a) * d], r: 6000, gain: Math.min(1, 1200 / d), delay: d / 343, rate: .8 + Math.random() * .3, bus: 'ambience' });
    }
    this.flash0 = fl;
  }
  report() {
    return { loops: Object.keys(this.loops), shore: this.shore ? this.shore.map(Math.round) : null, ...this.n };
  }
}
