/* =====================================================================
   Predator Engine · assets · how much memory there is to spend (assets/pe_memory.js): class MemorySystem (Memory). v199.
   The rule: speed first. What has been made is kept, so nothing has to be made again when the camera comes back; only when the device is running low are things handed back
   that no pass is using. Memory.tight() answers that for every system: true once the textures and buffers on the GPU pass the room this device has (setting memRoom, 0 = by
   device: phones and tablets 700 MB, computers by their own memory, 1,500 to 4,000), or after the browser took the GPU away for lack of it (then half that, for this visit and the next).
   Who asks: the render-target pool (pe_targets.js), the water's push window and the boat's wake, the velocity buffer, streamed chunks (terrain/stream.js).
   Memory.report() / command memory.
   ===================================================================== */
class MemorySystem extends PESystem {
  static key = 'memory';
  static needs = [];
  static uses = ['textures', 'tiers', 'commands'];
  constructor() {
    super('assets.memory', { label: 'Memory: keep everything ready until the device runs low', file: 'assets/pe_memory.js', groups: ['Resources'] });
    this.low = false;
    this.used = 0;
    this.t = 0;
    this.lost = 0;
  }
  init(R) {
    this.R = R;
    try {
      this.lost = +localStorage.getItem('pe_gpu_lost') || 0;
    }
    catch (e) { }
    if (typeof canvas !== 'undefined' && canvas.addEventListener)
      canvas.addEventListener('webglcontextlost', () => {
        this.lost = 2;
        try {
          localStorage.setItem('pe_gpu_lost', '2');
        }
        catch (e) { }
      });
    if (this.lost)
      try {
        localStorage.setItem('pe_gpu_lost', String(this.lost - 1)); /* careful for two visits, then try again */
      }
      catch (e) { }
    Predator.step('assets.memory', 'how much GPU memory is in use', (dt, t, P) => {
      const now = performance.now();
      if (now < this.t)
        return;
      this.t = now + 2000;
      this.used = this.R.textures ? this.R.textures.total / 1048576 : 0;
      this.low = this.used > this.room(P) * (this.low ? .9 : 1);
    }, 5);
    if (R.commands)
      R.commands.on('memory', () => this.report(), 'memory: GPU memory in use, the room there is, whether things are being handed back');
  }
  room(P) {
    if (P.memRoom > 0)
      return P.memRoom;
    const d = this.R.tiers && this.R.tiers.device || {}, r = d.mobile ? 700 : clamp((d.mem || 8) * 400, 1500, 4000);
    return this.lost ? r / 2 : r;
  }
  tight() {
    return this.low;
  }
  report() {
    return { usedMB: Math.round(this.used), roomMB: Math.round(this.room(state.game_engine.fx)), low: this.low, lostBefore: this.lost > 0 };
  }
  line() {
    const r = this.report();
    return `memory: ${r.usedMB} of ${r.roomMB} MB, ${r.low ? 'running low: unused things are handed back' : 'plenty: everything made is kept'}`;
  }
}
Predator.auto(MemorySystem, 'Memory');
GameEngine.schema.Resources = Object.assign(GameEngine.schema.Resources || {}, { memRoom: { v: 0, min: 0, max: 8000, step: 50, label: 'GPU memory to use before unused things are handed back (MB, 0 = by device)' } });
