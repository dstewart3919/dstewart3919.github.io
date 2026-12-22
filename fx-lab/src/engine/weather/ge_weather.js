/* =====================================================================
   Game Engine · weather (after the Blizzard & Storms example): rain, storm, hail, snow, blizzard, sandstorm, ash and fire.
   Global: everywhere, with its haze and dimmed sun. Regional: falls only under the clouds (read from the cloud-shadow map), so it follows them.
   Cheap by design: nothing is simulated or stored. Each particle's place is worked out in the vertex shader from its number, the wind and the time,
   wrapped into a box that travels with the camera; one instanced draw, capped count, nothing at all when the weather is Off.
   ===================================================================== */
/* kind: 0 streak (rain), 1 flake (snow, ash), 2 pellet (hail), 3 grain (sand) | n: particles | box: metres around the camera | fall, wind: m/s |
   size, len: metres | col: rgb, a | haze: extra fog | sun: how much sunlight is left | glow: share of embers (ash) */
const GE_WX = {
  'Rain': { kind: 0, n: 7000, box: 16, fall: 9, wind: 2, size: .02, len: .55, col: [.8, .86, .95, .5], haze: 3, sun: .55 },
  'Storm': { kind: 0, n: 11000, box: 16, fall: 12, wind: 7, size: .024, len: .75, col: [.78, .84, .94, .55], haze: 6, sun: .3, flash: 1 },
  'Hail': { kind: 2, n: 3000, box: 16, fall: 14, wind: 3, size: .03, len: 0, col: [.92, .95, 1, .9], haze: 3, sun: .5 },
  'Snow': { kind: 1, n: 7000, box: 22, fall: 1.1, wind: .8, size: .035, len: 0, col: [1, 1, 1, .85], haze: 3, sun: .75 },
  'Blizzard': { kind: 1, n: 12000, box: 18, fall: 2.2, wind: 9, size: .03, len: 0, col: [.95, .97, 1, .8], haze: 9, sun: .45 },
  'Sandstorm': { kind: 3, n: 12000, box: 20, fall: .4, wind: 11, size: .018, len: .1, col: [.78, .6, .38, .6], haze: 11, sun: .5, fog: [.75, .58, .38] },
  'Ash and fire': { kind: 1, n: 6000, box: 22, fall: .7, wind: 1.5, size: .03, len: 0, col: [.25, .22, .2, .8], haze: 5, sun: .55, fog: [.45, .3, .22], glow: .12 }
};
const GE_WX_LIST = ['Off', ...Object.keys(GE_WX)], GE_WX_MODE = ['Global', 'Regional (follows the clouds)'];
GameEngine.schema.Weather = { weather: { v: 'Off', options: GE_WX_LIST, label: 'Weather' }, wxMode: { v: GE_WX_MODE[0], options: GE_WX_MODE, label: 'Where it falls' },
  wxDensity: [1, 0, 2.5, .05, 'Amount (×)'], wxWind: [1, 0, 3, .05, 'Wind (×)'], wxWindSrc: { v: 'Global wind', options: ['Global wind', 'Own (Wind from angle)'], label: 'Blows with' }, wxDir: [30, 0, 360, 5, 'Wind from (°)'], wxHaze: [1, 0, 3, .05, 'Haze (×)'],
  _note: 'After the Blizzard & Storms example. Global weather covers the world and dims the sun; Regional only falls under clouds and moves with them (use the volumetric cloud sky).' };
class WeatherSystem extends PESystem {
  static key = 'weather';
  static needs = [];
  constructor() {
    super('weather', { label: 'Weather', file: 'weather/ge_weather.js', groups: ['Weather'] });
    this.prog = null;
    this.flash = 0;
    this.n = 0;
  }
  isOn(P) {
    return !!GE_WX[P.weather];
  }
  /* the old engine names go on working (render2 calls wxApply, the water pass calls wxDraw); the flash is kept and cleared for repeatable shots */
  init(R) {
    this.R = R;
    const G = R.engine;
    Predator.expose(G, this, { wxFlash: 'flash', wxN: 'n' }, { wxApply: 'apply', wxDraw: 'draw' });
    Predator.keep('weather', ['wxFlash']);
    Predator.freshIf('weather', () => {
      this.flash = 0;
    });
  }
  program() {
    if (this.prog)
      return this.prog;
    const prog = geProgram(GE_HEAD + `in vec2 vQ; in float vA, vG; in vec3 vW; layout(location=0) out vec4 o0; ${GE_COMMON} uniform vec4 uWCol; uniform int uKind; uniform float uReg;
      void main(){ float a;
        if(uKind==0) a=(1.-abs(vQ.x))*smoothstep(1.,.3,abs(vQ.y));                        /* a thin streak */
        else if(uKind==2) a=smoothstep(1.,.55,length(vQ));                                  /* a hard pellet */
        else a=smoothstep(1.,.2,length(vQ));                                               /* a soft flake or grain */
        a*=vA*uWCol.a; if(uReg>.5) a*=clamp((1.-geCloudSh(vW))/max(uCSp.y,.05),0.,1.);     /* regional: only under the clouds */
        if(a<.004) discard; vec3 c=uWCol.rgb*(uSunC*.35*max(uSunL.y,0.)+mix(uAmbG,uAmbS,.7))*1.4+vec3(4.,1.5,.4)*vG;   /* lit by the sky; embers glow */
        o0=vec4(c*uExp,max(a,vG*vA)); }`, `#version 300 es
      precision highp float; uniform mat4 uVP; uniform vec3 uEye; uniform float uT,uBox,uFall,uSize,uLen,uGlow; uniform vec3 uWv; ${GE_BEND} out vec2 vQ; out float vA, vG; out vec3 vW;
      float h(float n){ vec3 p=fract(vec3(n)*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
      void main(){ float s=float(gl_InstanceID); vec3 r=vec3(h(s),h(s+17.3),h(s+41.9)); int v=gl_VertexID; vec2 c=vec2(v==1||v==4||v==5?1.:-1.,v==2||v==3||v==5?1.:-1.); vQ=c;
        vec3 vel=uWv*(.8+.4*r.z)+vec3(0.,-uFall*(.75+.5*r.y),0.), g=vec3(sin(uT*.9+s*.7),sin(uT*1.3+s)*.3,cos(uT*.8+s*1.3))*length(uWv)*.12;   /* gusts */
        vec3 p=r*uBox+vel*uT+g; p=mod(p-uEye+uBox*.5,uBox)+uEye-uBox*.5;   /* wrapped into a box that moves with the camera */
        vec3 V=normalize(p-uEye), rt=normalize(cross(V,vec3(0.,1.,0.))), up=cross(rt,V), w;
        if(uLen>0.){ vec3 d=normalize(vel), sd=normalize(cross(d,V)); w=p+sd*c.x*uSize+d*c.y*uLen; } else w=p+(rt*c.x+up*c.y)*uSize*(.7+.6*r.x);
        float dc=length(p-uEye); vA=smoothstep(uBox*.5,uBox*.3,dc)*smoothstep(1.,3.,dc)*(uLen>0.?.55:1.);   /* none right at the lens: near streaks would be huge */ vG=step(1.-uGlow,r.z)*(.6+.4*sin(uT*6.+s)); vW=p;
        gl_Position=uVP*vec4(geBend(w),1.); }`);
    return this.prog = prog;
  }
  /* the weather's haze and dimmed sun, applied to every lit surface (regional weather: half, since it is patchy) */
  apply(P, U) {
    const W = GE_WX[P.weather];
    if (!W)
      return;
    const k = (P.wxMode === GE_WX_MODE[1] ? .5 : 1) * (P.wxHaze ?? 1);
    U.uFog = (U.uFog || 0) + W.haze * .0012 * k;
    const sk = 1 - (1 - W.sun) * Math.min(k, 1);
    if (U.uSunC)
      U.uSunC = U.uSunC.map(x => x * sk);
    if (W.fog && U.uFogC)
      U.uFogC = U.uFogC.map((x, i) => x + (W.fog[i] * (U.uSunC ? 1 : 1) - x) * Math.min(.6 * k, 1));
    if (W.flash) {
      const dt = this.R.engine.lastDt || .016, f = this.flash = Math.max(0, this.flash - dt * 4);
      if (geRnd() < dt * .15)
        this.flash = 1; /* storms: now and then the whole sky flashes */
      if (f > 0 && U.uAmbS) {
        U.uAmbS = U.uAmbS.map(x => x + f * 1.5);
        U.uAmbG = U.uAmbG.map(x => x + f * .8);
      }
    }
  }
  draw(P, U, VP) {
    const W = GE_WX[P.weather];
    if (!W)
      return;
    const prog = this.program(), n = Math.min(14000, Math.round(W.n * (P.wxDensity ?? 1)));
    if (n < 1)
      return;
    const own = P.wxWindSrc === 'Own (Wind from angle)', a = (P.wxDir ?? 30) * Math.PI / 180, ws = W.wind * (P.wxWind ?? 1) * (own ? 1 : Wind.now.gust); /* v175: the global wind's direction and gusts, or its own angle */
    geUse(prog, { ...U, uVP: VP, uT: this.R.core.time || 0, uBox: W.box, uFall: W.fall, uSize: W.size, uLen: W.len, uGlow: W.glow || 0, uWv: own ? [-Math.sin(a) * ws, 0, -Math.cos(a) * ws] : [Wind.now.x * ws, 0, Wind.now.z * ws], uWCol: W.col, uKind: { i: W.kind }, uReg: P.wxMode === GE_WX_MODE[1] ? 1 : 0 });
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.bindVertexArray(emptyVAO);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindVertexArray(quadVAO);
    this.n = n;
  }
}
Predator.forward('weather', { wxApply: 'apply', wxDraw: 'draw' }); /* the engine's old method names, usable from load (see Predator.forward) */
