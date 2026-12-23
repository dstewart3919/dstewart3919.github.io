/* =====================================================================
   Predator Engine · core · constants, shader text and helpers of pe_pool.js that other systems use (core/pe_pool_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_pool.js.
   ===================================================================== */
class PEPool {
  constructor(name, make, reset, cap) {
    this.name = name;
    this.make = make;
    this.reset = reset || null;
    this.cap = cap || 256;
    this.free = [];
    this.made = 0;
    this.reused = 0;
    this.live = 0;
    this.back = 0;
    this.lost = 0;
  }
  get() {
    let o;
    if (this.free.length && PEPool.on) {
      o = this.free.pop();
      o.__free = false;
      this.reused++;
    }
    else {
      o = this.make();
      this.made++;
    }
    this.live++;
    return o;
  }
  put(o) {
    if (!o || o.__free)
      return false;
    this.live = Math.max(0, this.live - 1);
    this.back++;
    if (!PEPool.on || this.free.length >= this.cap) {
      this.lost++;
      return false;
    }
    if (this.reset)
      this.reset(o);
    o.__free = true;
    this.free.push(o);
    return true;
  }
  stats() {
    return { made: this.made, reused: this.reused, live: this.live, spare: this.free.length, handedBack: this.back };
  }
}
