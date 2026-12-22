/* =====================================================================
   Predator Engine · water · shadows on the sea bed past the map (water/ge_bedshadow.js): class SeaBedShadowSystem (BedShadow).
   What it does: the sea bed beyond the island's height map (drawn by water/ocean_surface.js, a full-screen pass) used to be lit by the sun alone, while the
   map's own bed (the terrain) takes the sun's shadow cascades and the cloud shadows: at the map's edge the shading changed. With this on, the outer bed asks
   geShadow() like every other lit surface (the cascades with the chosen filter, the cloud shadows, the horizon-map blend), and, past the cascades, marches
   the height map toward the sun so the island's own shadow still falls across the bed at a low sun (the horizon map stops at the map's edge).
   Off (as before)                       sun only
   Sun and cloud shadows (default)       cascades and clouds; the island march too while horizon-map shadows are on (the same reach as the map's own bed)
   Sun, clouds and island march          the march always (16-24 height reads a bed pixel)
   Setting bedShadow, bedSteps; command bedshadow; a line in the Report.
   ===================================================================== */
const GE_BEDSH = ['Off (as before)', 'Sun and cloud shadows', 'Sun, clouds and island march'];
/* put into the bed's shader (OCEAN_BED_FS) after its uniforms: uT is the height map (r = height in metres, sea level 0) */
const GE_BEDSH_GLSL = `
#ifdef GE_BEDSH
  uniform vec4 uBedK;   /* march on, steps, highest land (m), edge softness per metre */
  float geBedSh(vec3 p,vec3 n){ int ci; float s=geShadow(p,n,ci);
    if(uBedK.x>.5&&uSunL.y>.005&&s>.01){ float tm=min(max(uBedK.z-p.y,1.)/max(uSunL.y,.02),uS*1.6), r=1., j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<24;i++){ if(float(i)>=uBedK.y) break; float u=(float(i)+j)/uBedK.y, t=2.+tm*u*u; vec3 q=p+uSunL*t; vec2 uv=q.xz/uS+.5;
        if(any(lessThan(uv,vec2(.001)))||any(greaterThan(uv,vec2(.999)))) continue; float h=textureLod(uT,uv,0.).r; r=min(r,clamp((q.y-h)/(.6+t*uBedK.w)+.5,0.,1.)); if(r<=0.) break; }
      s=min(s,r); }
    return s; }
#endif
`;
class SeaBedShadowSystem extends PESystem {
  static key = 'bedShadow';
  static needs = ['terrain'];
  constructor() {
    super('water.bedShadow', { label: 'Shadows on the sea bed past the map', file: 'water/ge_bedshadow.js', groups: ['Sea bed shadows'] });
    this.on = false;
    this.march = false;
  }
  isOn(P) {
    return this.mode(P) > 0;
  }
  mode(P) {
    const i = GE_BEDSH.indexOf(P && P.bedShadow);
    return i < 0 ? 1 : i;
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.flag('water.bedShadow', (U, X) => this.active(X && X.P || state.game_engine.fx) ? 'BEDSH' : '');
    Predator.uniforms('water.bedShadow', 2, X => this.uniforms(X));
    R.commands.on('bedshadow', () => ({ mode: GE_BEDSH[this.mode(state.game_engine.fx)], on: this.on, march: this.march }), 'sea bed past the map: shadow mode, island march');
  }
  active(P) {
    const m = this.mode(P);
    this.on = m > 0 && P.onShadows !== false;
    this.march = this.on && (m === 2 || (typeof Horizon !== 'undefined' && Horizon.mode(P) !== 'Off'));
    return this.on;
  }
  uniforms(X) {
    const P = X.P;
    if (!this.active(P))
      return null;
    let hm = 60;
    const H = this.R.terrain.heights;
    if (H) {
      if (this.hSrc !== H || !this.hMax || (this.R.core.frameN | 0) % 300 === 0) {
        let m = 0;
        for (let i = 0; i < H.length; i += 7)
          if (H[i] > m)
            m = H[i];
        this.hMax = m;
        this.hSrc = H;
      }
      hm = this.hMax;
    }
    return { uBedK: [this.march ? 1 : 0, P.bedSteps ?? 16, hm + 2, .012] };
  }
  line() {
    const P = state.game_engine.fx;
    return `sea bed shadows: ${GE_BEDSH[this.mode(P)]}${this.on ? (this.march ? ' · island march on' : ' · cascades and clouds') : ' · off'}`;
  }
}
GameEngine.schema['Sea bed shadows'] = { bedShadow: { v: GE_BEDSH[0], options: GE_BEDSH, label: 'Sea bed past the map: sun and cloud shadows (as the map\'s own bed)' },
  bedSteps: { v: 16, min: 6, max: 24, step: 1, label: 'Island march: steps', when: P => P.bedShadow !== GE_BEDSH[0] },
  _note: 'The sea bed beyond the height map takes the same shadows as the bed inside it: the sun\'s cascades, the cloud shadows and, at a low sun, the island\'s own shadow (a short march over the height map).' };
