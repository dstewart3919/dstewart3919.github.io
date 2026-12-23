/* =====================================================================
   Predator Engine · core · game states (core/pe_gamestate.js): class GameStateSystem (GameStates), made from the shared state machine (core/pe_fsm.js).
   The game is always in one of four states: loading (the world is being built), menu, play and pause. Each has enter / exit / update hooks; moves are only
   along the allowed lines (loading > menu or play, menu > play, play > pause or menu, pause > play or menu; anything may go back to loading).
   Pause and menu hold the simulation and keep drawing: the clock, time of day, player and moving objects, shots and debris, the car, the boat and its wake,
   the water simulation and waterfalls, spray and other particles, rock pieces, falling leaves, trampled grass, the wind, the effect object and path following
   all stop where they are (the camera's slow auto-orbit too, unless the setting says it goes on); the camera stays free (orbit, the player's chase camera turned round the frozen player, the fly camera, car camera rigs), and
   everything else that keeps the picture right (plants, streaming, lights, bakes, settings) goes on. Resuming carries on from the same moment, so the scene
   is the same picture before and after. Frames drawn by hand (bookmark shots, the render farm) are never held.
   GameEngine.state.go('pause') · .pause() · .resume() · .toggle() · .is('play') · .current · .report()      (GE.state(name) and the commands do the same)
   keys: P pauses and resumes; Escape resumes, and pauses in the orbit camera (in player or fly mode Escape still goes back to the orbit camera, as before,
   unless the setting says Always pause); Enter plays from the menu. A small badge at the top shows the state (setting) and resumes when tapped.
   GameEngine.state was the water read-out's text field: as text it still reads the water state (WaterSys.state), so old read-outs are unchanged.
   Says on the event bus: state.change {machine:'game', from, to}. Commands: state [name], pause, resume, menu. Cost: one check per update step while held.
   ===================================================================== */
const GE_GSTATE_STOP = ['player', 'vehicles', 'water', 'water.boat', 'water.wake', 'water.spray', 'water.ocean', 'terrain.rocks', 'terrain.destruct', 'vegetation.leaves', 'vegetation.grass', 'core.wind', 'effects', 'sound.steps', 'ai.nav', 'ai.navDyn']; /* the update steps that are simulation: held while paused */
GameEngine.schema.GameStates = {
  gsStart: { v: 'Play', options: ['Play', 'Menu'], label: 'When the world is ready, start in' },
  gsEsc: { v: 'Pause in the orbit camera', options: ['Pause in the orbit camera', 'Always pause'], label: 'Escape key (player and fly mode: back to the orbit camera, as before, or pause)' },
  gsBadge: { v: 'Paused and menu', options: ['Paused and menu', 'Always', 'Off'], label: 'State badge at the top of the view' },
  gsOrbit: { v: 'Stops', options: ['Stops', 'Goes on'], label: 'Auto-orbit of the camera while paused' },
  gsHold: { v: 'Simulation', options: ['Simulation', 'Everything but drawing'], label: 'Pause holds (Everything also stops sound, lights and bakes)' },
  _note: 'Game states: loading, menu, play, pause. Pause holds the simulation and keeps drawing, with the camera free. Keys: P, Escape, Enter. GameEngine.state.go(\'pause\').'
};
class GameStateSystem extends PESystem {
  static key = 'gamestate';
  static needs = ['events', 'terrain', 'player'];
  static uses = ['water', 'commands']; /* asked for when they are there */
  constructor() {
    super('core.gamestate', { label: 'Game states: loading, menu, play, pause', file: 'core/pe_gamestate.js', groups: ['GameStates'] });
    this.hold = false;
    this.frozenT = 0;
    this.stopped = 0;
    this.badge = null;
    this.badgeTxt = '';
    this.readyT = 0;
    const self = this;
    this.fsm = new PEStateMachine('game', { ctx: this, initial: 'loading', states: {
        loading: { to: ['menu', 'play'], update(dt, m, P) {
            return self.ready(P) ? (P.gsStart === 'Menu' ? 'menu' : 'play') : null;
          } },
        menu: { to: ['play', 'loading'], enter() {
            self.holdOn();
          }, exit() {
            self.holdOff();
          } },
        play: { to: ['pause', 'menu', 'loading'] },
        pause: { to: ['play', 'menu', 'loading'], enter() {
            self.holdOn();
          }, exit() {
            self.holdOff();
          } }
      } });
    for (const s of Object.values(this.fsm.states))
      if (s.to && !s.to.includes('loading'))
        s.to.push('loading');
  }
  get current() {
    return this.fsm.cur;
  } /* (this.name is the system's name, 'core.gamestate') */
  /* the old engine field GameEngine.state was the water read-out's text; as text this object still gives it */
  toString() {
    return this.legacy || '';
  }
  is(...n) {
    return this.fsm.is(...n);
  }
  go(to, data) {
    const ok = this.fsm.go(to, data);
    return ok ? to : false;
  }
  pause() {
    return this.go('pause');
  }
  resume() {
    return this.is('pause', 'menu') ? this.go('play') : false;
  }
  toggle() {
    return this.is('play') ? this.pause() : this.resume();
  }
  holdOn() {
    if (this.hold)
      return;
    this.hold = true;
    this.frozenT = typeof FXHost !== 'undefined' ? FXHost.clock() : 0;
  }
  holdOff() {
    this.hold = false;
  }
  /* the world is built and nothing is still being made (or 12 s have passed since it was built) */
  ready(P) {
    const G = this.G;
    if (!G || !this.R.terrain.H || !this.R.terrain.heights)
      return false;
    const now = performance.now();
    if (!this.readyT)
      this.readyT = now;
    if (now - this.readyT > 12000)
      return true;
    try {
      return (this.R.core.busyNow ? this.R.core.busyNow(P) : []).length === 0;
    }
    catch (e) {
      return true;
    }
  }
  /* is this update step held while paused? */
  stops(e, P) {
    if (P && P.gsHold === 'Everything but drawing')
      return !/^(camera|gui|events|tiers|renderer|core\.gamestate)/.test(e.sys.name) || (e.sys.name === 'core' && e.name === 'clock');
    return GE_GSTATE_STOP.includes(e.sys.name) || (e.sys.name === 'core' && e.name === 'clock');
  }
  init(R) {
    this.R = R;
    const G = this.G = R.engine, self = this, core = R.core;
    /* the one hook into the scheduler: while held, simulation steps are skipped (the core's own per-system switches still apply) */
    const orig = core.paused.bind(core);
    core.paused = (e, P) => (self.hold && !this.R.core.capture && self.stops(e, P)) || orig(e, P);
    /* GameEngine.state: this system (go, pause, resume ...); written as text (the old field) it is kept as the fallback text */
    Object.defineProperty(G, 'state', { get() {
        return self;
      }, set(v) {
        if (typeof v === 'string')
          self.legacy = v;
      }, configurable: true, enumerable: false });
    this.fsm.onChange((to, from) => {
      if (R.events)
        R.events.emit('state.change', { machine: 'game', from, to });
      this.paint();
    });
    core.step('core.gamestate', 'game state: hold the clock while paused', function (dt, t, P) {
      if (self.hold && !this.cap && typeof FXHost !== 'undefined')
        FXHost.clock(self.frozenT);
    }, 1);
    core.step('core.gamestate', 'game state: the frame counts on while paused (time stands)', function (dt, t, P) {
      if (!self.hold || this.cap)
        return;
      if (!this.H)
        this.build(P);
      if (P.gsOrbit === 'Goes on')
        this.ot += dt * P.autoOrbit;
      this.frameN++;
      this.lastDt = 1e-6;
    }, 20.5);
    core.step('core.gamestate', 'game state: the fly camera moves while paused', function (dt, t, P) {
      if (!self.hold || this.cap)
        return;
      const Y = this.ply;
      if (Y && Y.fly && this.fly && this.flyStep)
        this.flyStep(dt, P);
    }, 100.5);
    core.step('core.gamestate', 'game state: update, badge', function (dt, t, P) {
      self.P = P;
      self.fsm.update(dt, P);
      self.paint(P);
    }, 119);
    R.commands.on('state', (to) => to ? (this.go(String(to)) || { refused: to, state: this.current, allowed: this.fsm.states[this.current].to }) : this.report(), 'state [loading|menu|play|pause]: the game state, or move to one');
    R.commands.on('pause', () => this.pause() || this.report(), 'pause: hold the simulation, keep drawing, camera free');
    R.commands.on('resume', () => this.resume() || this.report(), 'resume: play on from the same moment');
    R.commands.on('menu', () => this.go('menu') || this.report(), 'menu: the menu state (simulation held)');
    if (typeof GE !== 'undefined') {
      GE.state = (to) => to ? this.go(to) : this.report();
      GE.fsm = this.R.core.fsm;
    }
    this.keys();
  }
  keys() {
    if (typeof window === 'undefined' || window.__geStateKeys)
      return;
    window.__geStateKeys = 1;
    const self = this;
    window.addEventListener('keydown', e => {
      if (typeof cur === 'undefined' || cur !== GameEngine || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '') || e.repeat)
        return;
      const Y = this.R.player.ply, player = !!(Y && (Y.on || Y.fly)), P = self.P || (typeof state !== 'undefined' && state.game_engine ? state.game_engine.fx : {});
      let done = false;
      if (e.code === 'KeyP')
        done = !!self.toggle();
      else if (e.code === 'Escape') {
        if (self.is('pause', 'menu'))
          done = !!self.resume();
        else if (self.is('play') && (!player || P.gsEsc === 'Always pause'))
          done = !!self.pause();
      } /* player mode: the old Escape (back to the orbit camera) unless Always pause */
      else if (e.code === 'Enter' && self.is('menu'))
        done = !!self.go('play');
      if (done) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);
  }
  /* the badge: shown for pause and menu (or always, or never: setting) */
  paint(P) {
    if (typeof document === 'undefined')
      return;
    P = P || this.P || {};
    const mode = P.gsBadge || 'Paused and menu', s = this.current, onTab = typeof cur === 'undefined' || cur === GameEngine;
    const show = onTab && mode !== 'Off' && (mode === 'Always' || s === 'pause' || s === 'menu');
    const txt = !show ? '' : s === 'pause' ? '\u275a\u275a  Paused \u00b7 P or Esc to resume' : s === 'menu' ? 'Menu \u00b7 Enter or tap to play' : s === 'loading' ? 'Loading\u2026' : '\u25b6 Playing \u00b7 P to pause';
    if (txt === this.badgeTxt)
      return;
    this.badgeTxt = txt;
    let b = this.badge;
    if (!b && show) {
      b = this.badge = document.createElement('div');
      b.style.cssText = 'position:fixed;left:50%;top:96px;transform:translateX(-50%);z-index:40;padding:5px 14px;border-radius:999px;border:1px solid rgba(255,122,26,.9);background:rgba(18,20,26,.62);color:#fff;font:600 12px system-ui,sans-serif;letter-spacing:.02em;cursor:pointer;user-select:none;white-space:nowrap';
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        this.toggle();
      });
      document.body.appendChild(b);
    }
    if (b) {
      b.textContent = txt;
      b.style.display = show ? 'block' : 'none';
    }
  }
  report() {
    const core = this.R ? this.R.core : null, P = this.P;
    let held = 0;
    if (core && this.hold)
      for (const e of core.steps)
        if (this.stops(e, P))
          held++;
    return { ...this.fsm.report(), simulationHeld: this.hold, stepsHeld: held, frozenClock: this.hold ? +this.frozenT.toFixed(3) : null };
  }
  line() {
    const r = this.report();
    return `game state: ${r.state} (${r.seconds} s, ${r.changes} changes${r.prev ? ', from ' + r.prev : ''}) · simulation ${r.simulationHeld ? 'HELD (' + r.stepsHeld + ' steps stopped)' : 'running'} · keys P, Esc, Enter`;
  }
}
