/* =====================================================================
   Predator Engine · core · state machines (core/pe_fsm.js): class PEStateMachine and class PEAnimStates. Plain classes, not systems.
   A state machine is a set of named states with one current state. Each state may have enter / exit / update hooks and a list of the states it may go to.
   The game's own states (loading, menu, play, pause: core/pe_gamestate.js) are one machine; a character's animation states are another, the same class.
   const m=new PEStateMachine('door',{initial:'shut',ctx:obj,states:{
    shut:{to:['open'],enter(from,data,m){..},exit(to,data,m){..},update(dt,m,...a){ return 'open'; }   (a state name returned moves there),on:{knock:'open'}},
    open:{to:['shut']}}});
   m.go('open',data)   move now (false when the current state does not list it in `to`, or the state does not exist); {force:true} skips the check
   m.send('knock')     move by the current state's `on` table (a name or a function returning one)
   m.update(dt,...a)   time in the state goes on and the state's update runs; a state name returned from it moves there
   m.is('open') · m.state · m.prev · m.t (seconds in the state) · m.onChange(fn(to,from,data)) -> unsubscribe · m.report()
   PEAnimStates drives model animation with the same machinery: entering a state calls target.play(clip, fade) when the target has a play function (an animated
   model from the resource system; nothing happens when it has none, so it is safe to set up before animation exists). Each state may name its clip, its fade,
   `when(input,m)` (checked every update: a state name moves there), and `dur` + `next` (move on after that many seconds, for one-shot clips).
   const a=new PEAnimStates(model,{fade:.25,initial:'idle',states:{idle:{clip:'Idle',when:i=>i.speed>.2?'walk':null},walk:{clip:'Walk',when:i=>i.speed<.1?'idle':null},
    jump:{clip:'Jump',fade:.1,dur:.6,next:'idle'}}});   a.update(dt,{speed});  a.go('jump');
   The target may be a function that returns the object to play on (looked up on each play). GameEngine.fsm(name,def) and GameEngine.animStates(target,def) make them.
   Cost: nothing unless used; one function call per update.
   ===================================================================== */
class PEStateMachine {
  constructor(name, def = {}) {
    this.name = name || 'fsm';
    this.states = {};
    this.cur = null;
    this.prev = null;
    this.t = 0;
    this.n = 0;
    this.hist = [];
    this.subs = [];
    this.ctx = def.ctx || null;
    this.busy = 0;
    for (const [k, s] of Object.entries(def.states || {}))
      this.add(k, s);
    if (def.initial)
      this.go(def.initial, null, { force: true });
  }
  add(name, s = {}) {
    this.states[name] = { ...s, name, on: s.on || {}, to: s.to || null };
    return this;
  }
  has(name) {
    return !!this.states[name];
  }
  get state() {
    return this.cur;
  }
  is(...names) {
    return names.includes(this.cur);
  }
  /* may the machine move from the current state to `to`? (a state without a `to` list may go anywhere; '*' in the list means anywhere too) */
  can(to) {
    if (!this.states[to])
      return false;
    const c = this.states[this.cur];
    if (!c || !c.to)
      return true;
    return c.to.includes(to) || c.to.includes('*');
  }
  go(to, data, o = {}) {
    if (!this.states[to])
      return false;
    if (to === this.cur && !o.re)
      return false;
    if (!o.force && !this.can(to))
      return false;
    const from = this.cur, a = this.states[from], b = this.states[to], c = this.ctx || this;
    this.busy++;
    try {
      if (a && a.exit)
        a.exit.call(c, to, data, this);
      this.prev = from;
      this.cur = to;
      this.t = 0;
      this.n++;
      this.hist.push({ from, to, at: typeof performance !== 'undefined' ? Math.round(performance.now()) : 0 });
      if (this.hist.length > 32)
        this.hist.shift();
      if (b.enter)
        b.enter.call(c, from, data, this);
      for (const fn of this.subs.slice()) {
        try {
          fn(to, from, data, this);
        }
        catch (e) {
          console.error('state machine ' + this.name, e);
        }
      }
    }
    finally {
      this.busy--;
    }
    return true;
  }
  send(ev, data) {
    const s = this.states[this.cur], r = s && s.on[ev];
    if (r == null)
      return false;
    const to = typeof r === 'function' ? r.call(this.ctx || this, data, this) : r;
    return to ? this.go(to, data) : false;
  }
  update(dt, ...a) {
    this.t += dt || 0;
    const s = this.states[this.cur];
    if (!s || !s.update)
      return this.cur;
    const r = s.update.call(this.ctx || this, dt, this, ...a);
    if (typeof r === 'string' && r !== this.cur)
      this.go(r);
    return this.cur;
  }
  onChange(fn) {
    this.subs.push(fn);
    return () => {
      const i = this.subs.indexOf(fn);
      if (i >= 0)
        this.subs.splice(i, 1);
    };
  }
  report() {
    return { name: this.name, state: this.cur, prev: this.prev, seconds: +this.t.toFixed(2), changes: this.n, states: Object.keys(this.states), history: this.hist.slice(-8).map(h => h.from + ' > ' + h.to) };
  }
}
class PEAnimStates extends PEStateMachine {
  constructor(target, def = {}) {
    const states = {};
    for (const [k, s] of Object.entries(def.states || {}))
      states[k] = s;
    super(def.name || 'anim', { states, ctx: def.ctx });
    this.target = target;
    this.fade = def.fade ?? .2;
    this.played = 0;
    this.missed = 0;
    this.clip = null;
    if (def.initial)
      this.go(def.initial, null, { force: true });
  }
  add(name, s = {}) {
    const own = s.enter;
    return super.add(name, { ...s, enter(from, data, m) {
        m.play(s.clip || name, s.fade ?? m.fade);
        if (own)
          own.call(this, from, data, m);
      } });
  }
  /* the adapter: call play(clip,fade) on the target if it has one (guarded, so a model without animation is fine) */
  play(clip, fade) {
    const T = typeof this.target === 'function' ? this.target() : this.target;
    this.clip = clip;
    if (T && typeof T.play === 'function') {
      try {
        T.play(clip, fade);
        this.played++;
        return true;
      }
      catch (e) {
        console.error('animation states ' + this.name, e);
      }
    }
    this.missed++;
    return false;
  }
  update(dt, input) {
    this.t += dt || 0;
    const s = this.states[this.cur];
    if (!s)
      return this.cur;
    let to = null;
    if (s.when)
      to = s.when.call(this.ctx || this, input || {}, this);
    if (!to && s.dur != null && this.t >= s.dur && s.next)
      to = s.next;
    if (!to && s.update)
      to = s.update.call(this.ctx || this, dt, this, input);
    if (typeof to === 'string' && to !== this.cur)
      this.go(to, input);
    return this.cur;
  }
  report() {
    return { ...super.report(), clip: this.clip, played: this.played, noPlayFunction: this.missed };
  }
}
GameEngine.fsm = (name, def) => new PEStateMachine(name, def);
GameEngine.animStates = (target, def) => new PEAnimStates(target, def);
