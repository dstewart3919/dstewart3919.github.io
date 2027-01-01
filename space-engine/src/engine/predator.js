/* The core that runs the game's systems, in the form of the Predator Engine (fx-lab, engine/core/pe_core.js), so that
   Space Engine can be merged into it system by system (v116). The names and the meaning are the same there and here:

     class XSystem extends PESystem   one system: static key, static needs; super(name, { label, file, groups })
     init(R)                          called once. R holds every system by key, and R.core, this scheduler
     R.core.step(key, what, fn, at)   an update step fn(dt, t, P); the number is its place in the frame
     R.core.pass({ sys, label, run, at })   a pass of the picture: run(X)
     R.core.busyIf(key, fn)           what the system is still building, or nothing
     line()                           its line in the report
     Predator.auto(XSystem, 'X')      the last line of a system's file: that is all it takes to add one

   Loaded inside the Predator Engine's own page, its core is used and this one is not. src/SYSTEMS.md lists the systems
   (tools/map.mjs writes it). */
class System {
  constructor(name, def = {}) {
    Object.assign(this, { name, label: name, file: '', groups: [], tier: [], steps: [], jobs: [], passes: [] }, def);
  }
  isOn() {
    return true;
  }
}

class Core {
  systems = new Map();
  steps = [];
  passes = [];
  busyFns = [];
  waiting = [];
  R = null;
  auto(Cls, name) {
    this.waiting.push([Cls, name]);
  }
  /** make every system that has signed itself in, then hand each one the others */
  start(host) {
    for (const [Cls] of this.waiting) {
      const s = new Cls();
      this.systems.set(s.name, s);
    }
    this.waiting = [];
    const R = (this.R = { core: this, engine: host });
    for (const s of this.systems.values()) R[s.constructor.key || s.name] = s;
    for (const s of this.systems.values()) {
      for (const n of s.constructor.needs || []) if (!R[n]) throw new Error(`system ${s.name} needs ${n}, which is not there`);
      if (s.init) s.init(R);
    }
    return R;
  }
  add(list, e) {
    list.push(e);
    list.sort((a, b) => a.at - b.at);
  }
  step(sys, what, fn, at) {
    this.systems.get(sys).steps.push(what);
    this.add(this.steps, { sys, what, fn, at });
  }
  pass(def) {
    this.systems.get(def.sys).passes.push(def.label);
    this.add(this.passes, def);
  }
  busyIf(sys, fn) {
    this.busyFns.push({ sys, fn });
  }
  /** what is still being made, in words */
  busy(P) {
    return this.busyFns.map(b => b.fn(P)).filter(Boolean);
  }
  update(host, dt, t, P) {
    for (const e of this.steps) e.fn.call(host, dt, t, P);
  }
  render(host, X) {
    for (const p of this.passes) p.run.call(host, X);
  }
  /** every system in its own words */
  report(P) {
    return [...this.systems.values()].map(s => `${s.label}: ${s.line ? s.line(P) : s.isOn(P) ? 'on' : 'off'}`);
  }
}

export const PESystem = globalThis.PESystem || System;
export const Predator = globalThis.Predator || new Core();
