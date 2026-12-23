/* =====================================================================
   Predator Engine · worldgen system · winter (worldgen/pe_winter.js): class WinterSystem (Winter). v198.
   When the season is Winter (or the slow cycle comes round to it) winter sets in over winterTime seconds and leaves the same way:
   snow     lies on the ground as deep as winterSnow, less on slopes, none on rock faces. It is the ground-state map's snow (groundstate/gs_system.js), so roads and rocks carry it,
      feet and wheels press prints into it, and it wets the ground when it goes. The terrain shows the snow material with its own relief, drifts along the wind and glints.
      Grass and flowers sink into it; leaves, needles and branches carry some.
   ice      lakes, rivers and waterfalls freeze from the banks inward (water/pe_water_state.js); the sea freezes in floes along the coast. See winterFreeze.
   Winter.amount() 0..1 now · Winter.depth(P) snow on level ground (m) · Winter.freeze(P) {inland, coast, reach} · Winter.report()
   Settings (Winter): winterOn, winterTime, winterSnow, winterPlants, winterGlint, winterFreeze, winterReach. Commands: winter on|off|auto.
   Cost: nothing outside winter.
   ===================================================================== */
const GE_WINTER_WHEN = ['With the season', 'Now', 'Never'], GE_WINTER_FREEZE = ['Lakes, rivers, falls and the coast', 'Lakes, rivers and falls', 'All water, the whole sea too', 'Nothing freezes'];
class WinterSystem extends PESystem {
  static key = 'winter';
  static needs = ['frame'];
  static uses = ['worldRules', 'commands'];
  static persist = ['a'];
  constructor() {
    super('worldgen.winter', { label: 'Winter: snow on the ground, frozen water', file: 'worldgen/pe_winter.js', groups: ['Winter'] });
    this.a = 0;
    this.first = true;
  }
  isOn(P) {
    return P.winterOn !== GE_WINTER_WHEN[2];
  }
  init(R) {
    this.R = R;
    Predator.step('worldgen.winter', 'winter sets in and leaves', (dt, t, P) => this.step(dt, P), 34);
    Predator.uniforms('worldgen.winter', 2, X => this.uniforms(X.P));
    if (R.commands)
      R.commands.on('winter', s => GE.set({ winterOn: s === 'off' ? GE_WINTER_WHEN[2] : s === 'auto' ? GE_WINTER_WHEN[0] : GE_WINTER_WHEN[1] }), 'winter on|off|auto: snow and ice now, never, or with the season');
    Predator.freshIf('worldgen.winter', () => {
      this.first = true;
    });
  }
  /* what winter is heading for */
  goal(P) {
    if (P.winterOn === GE_WINTER_WHEN[2])
      return 0;
    if (P.winterOn === GE_WINTER_WHEN[1])
      return 1;
    if (P.season === 'Winter')
      return 1;
    if (P.season !== 'Cycle (slow)' || !this.R.worldRules)
      return 0;
    const d = Math.abs(this.R.worldRules.phase() - .78);
    return clamp((.17 - d) / .07, 0, 1);
  }
  step(dt, P) {
    const g = this.goal(P), k = dt / Math.max(.05, P.winterTime ?? 14);
    if (this.first || this.R.core.capture) { /* a page that opens in winter, or a repeatable shot, starts with it settled */
      this.a = g;
      this.first = false;
      return;
    }
    this.a = g > this.a ? Math.min(g, this.a + k) : Math.max(g, this.a - k);
  }
  amount() {
    return this.a;
  }
  /* snow starts first, the ice follows it */
  depth(P) {
    const x = clamp(this.a * 1.6, 0, 1);
    return (P.winterSnow ?? .22) * x * x * (3 - 2 * x);
  }
  freeze(P) {
    const i = GE_WINTER_FREEZE.indexOf(P.winterFreeze), x = i === 3 ? 0 : clamp(this.a * 1.35 - .35, 0, 1);
    return { inland: x, coast: i === 1 ? 0 : x, reach: i === 2 ? 1e3 : P.winterReach ?? 5 };
  }
  uniforms(P) {
    const d = this.a > 0 ? this.depth(P) : 0;
    return { uWinP: [this.a, d, P.winterGlint ?? 1, this.a > 0 ? clamp(this.a * 1.6, 0, 1) * (P.winterPlants ?? .55) : 0] };
  }
  report() {
    const P = state.game_engine.fx, f = this.freeze(P);
    return { winter: +this.a.toFixed(2), snow_cm: +(this.depth(P) * 100).toFixed(1), ice: +f.inland.toFixed(2), coastIce: +f.coast.toFixed(2) };
  }
  line() {
    const r = this.report();
    return r.winter ? `winter: ${Math.round(r.winter * 100)}% in, ${r.snow_cm} cm of snow, ice ${Math.round(r.ice * 100)}%` : 'winter: not now';
  }
}
Predator.auto(WinterSystem, 'Winter');
GameEngine.schema.Winter = { winterOn: { v: GE_WINTER_WHEN[0], options: GE_WINTER_WHEN, label: 'Winter: snow and ice come' }, winterTime: { v: 14, min: 0, max: 120, step: 1, label: 'Sets in over (seconds)' },
  winterSnow: { v: .22, min: 0, max: .5, step: .01, label: 'Snow on the ground (m)' }, winterPlants: { v: .55, min: 0, max: 1, step: .05, label: 'Snow on trees and bushes' }, winterGlint: { v: 1, min: 0, max: 3, step: .1, label: 'Glints in the snow' },
  winterFreeze: { v: GE_WINTER_FREEZE[0], options: GE_WINTER_FREEZE, label: 'What freezes' }, winterReach: { v: 5, min: 1, max: 30, step: .5, label: 'Coast ice reaches water this deep (m)' },
  _note: 'Winter comes when Season (Terrain rules) is Winter, or now if you choose so here. How the ice looks is under Water.' };
