/* =====================================================================
   Predator Engine · core · constants, shader text and helpers of pe_fsm.js that other systems use (core/pe_fsm_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_fsm.js.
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
