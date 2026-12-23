/* =====================================================================
   Predator Engine · water · water running over the lens at a waterfall (water/fall_lens.js): class FallLens (FallLensFx). v143.
   When the camera goes into a waterfall's curtain, water runs down the whole screen: columns of water slide down at their own speeds, bending the picture
   behind them, with bright streaks where the sheet is thick and a cool tint over everything. Near the foot of the fall, in the mist, a lighter version
   shows. It is one full-screen pass in the engine's post chain (renderer/pe_post.js asks GameEngine.screenFx), drawn before the bloom, and costs nothing
   while the camera is away from the falls (the pass is skipped when its strength is 0).
   Where: each fall's curtain leaves its lip moving forward at v0 and falls freely, so at a drop d below the lip the sheet is about v0*sqrt(2d/g) out from it.
   The camera is "in the curtain" when it is within the fall's width of its centre line, between its lip and its foot, and within a couple of metres of that
   sheet. The strength eases in and out over about half a second, so passing through gives a short wash, not a flicker.
   Settings: fallLens (on/off), fallLensK (strength). The Post effects and Waterfalls boxes switch it off too.
   ===================================================================== */
const GE_FALL_LENS = `uniform sampler2D uSrc; uniform float uT,uK,uA,uSheet;
  float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float n1(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec2 uv=vUv; float x=uv.x*uA*7.;
    float rate=1.2+n1(vec2(x*.6,3.))*1.4;                       /* each column of water runs at its own speed */
    vec2 q=vec2(x,uv.y*2.6+uT*rate*2.4);
    float s=n1(q)*.6+n1(q*vec2(2.3,1.7)+5.)*.4, s2=n1(vec2(x*3.1,uv.y*6.+uT*rate*4.5)), dr=n1(vec2(uv.x*uA*18.,uv.y*18.+uT*.6));
    vec2 off=vec2((s-.5)*.07+(s2-.5)*.025,(s-.5)*.035)*uK*uSheet;
    float drop=smoothstep(.82,.93,dr)*(1.-uSheet)*uK;            /* in the mist: beads on the lens instead of a running sheet */
    off+=vec2(dFdx(dr),dFdy(dr))*drop*6.;
    float b=.012*uK*uSheet; vec3 c=(texture(uSrc,uv+off).rgb*2.+texture(uSrc,uv+off+vec2(0.,b)).rgb+texture(uSrc,uv+off-vec2(0.,b)).rgb)*.25;   /* smeared down the run */
    float streak=smoothstep(.6,.9,s2)*uK*uSheet, lum=dot(c,vec3(.3,.5,.2));
    c=mix(c,c*1.12+vec3(.07,.09,.1)*(lum+.15),streak*.7);
    c=mix(c,c*vec3(.84,.94,1.)+vec3(.02,.03,.04)*(lum+.2),uK*.4*uSheet);
    o=vec4(c,1.); }`;
class FallLens extends PESystem {
  static key = 'fallLens';
  static needs = ['renderer', 'water', 'frame'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('water.fallLens', { label: 'Water running over the lens at a waterfall', file: 'water/fall_lens.js', groups: ['Water'] });
    this.k = 0;
    this.sheet = 1;
    this.p = null;
    this.f = null;
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.step('water.fallLens', 'how far the camera is inside a waterfall', function (dt, t, P) {
      S.update(this, P, dt);
    }, 99);
    (this.R.renderer.screenFx || (this.R.renderer.screenFx = [])).push({ name: 'water on the lens', on: () => this.k > .01, apply: (src, t) => this.apply(src, t) });
    R.commands.on('fallLens', () => ({ k: +this.k.toFixed(2), sheet: +this.sheet.toFixed(2) }), 'how much water is running over the lens');
  }
  /* target strength: inside a curtain 1, in the mist at its foot up to .45 (beads, no sheet) */
  aim(G, P) {
    const L = this.R.water.falls, e = this.R.frame.eye;
    if (!L || !L.length || !e || P.falls === false || P.onFalls === false || P.fallLens === false)
      return [0, 1];
    let best = 0, sheet = 1;
    for (const F of L) {
      const [dx, dz] = F.dir, px = -dz, pz = dx, rx = e[0] - F.lip[0], rz = e[2] - F.lip[2], side = Math.abs(rx * px + rz * pz), along = rx * dx + rz * dz, drop = F.lip[1] - e[1];
      if (side > F.w * .62 + 1.2)
        continue;
      if (drop > -.5 && drop < F.h + 1.5) {
        const out = F.v0 * Math.sqrt(2 * Math.max(drop, 0) / 9.81), k = (1 - geSS(1.2, 3.2, Math.abs(along - out))) * (1 - geSS(F.w * .5, F.w * .62 + 1.2, side));
        if (k > best) {
          best = k;
          sheet = 1;
        }
      }
      const b = F.base, dB = Math.hypot(e[0] - b[0], e[1] - b[1], e[2] - b[2]), m = .45 * (1 - geSS(F.w * .4 + 3, F.w * .8 + 10, dB));
      if (m > best) {
        best = m;
        sheet = 0;
      }
    }
    return [best * (P.fallLensK ?? 1), sheet];
  }
  update(G, P, dt) {
    const [a, s] = this.aim(G, P), r = Math.min(1, (dt || .016) * (a > this.k ? 5 : 2.2));
    this.k += (a - this.k) * r;
    this.sheet += (s - this.sheet) * Math.min(1, (dt || .016) * 3);
    if (this.k < .004)
      this.k = 0;
  }
  apply(src, t) {
    if (!this.p)
      this.p = frag(GE_FALL_LENS);
    if (!this.f || this.f.w !== src.w || this.f.h !== src.h) {
      this.f && this.f.dispose();
      this.f = geRT(src.w, src.h);
    }
    pass(this.p, { uSrc: src, uT: t, uK: Math.min(this.k, 1.2), uA: src.w / src.h, uSheet: this.sheet }, this.f);
    return this.f;
  }
}
