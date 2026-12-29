/* =====================================================================
   Predator Engine · water system · the look of still and running water, and a finer mesh near the camera (water/pe_water_near.js): class WaterNear (WaterNear). v197.  @after engine/water/pe_water_push.js
   field      hands every shader the shared wave field's settings (water/water_field_shared.js): caustics that are strong near the eye and cost nothing far off,
    ripples on lakes and rivers from the same waves as the sea (masked by depth, wind and flow), rain rings.
   near mesh  the lakes', rivers' and old sea's mesh has the height map's 3.5 m cells: too coarse for a ring from a stone. Within nearSize metres of the camera a
    grid of 0.3 to 0.6 m cells is drawn instead. It lies on exactly the same triangles, so there is no crack, and adds what the push map
    (water/pe_water_push.js) and the short waves do; at its rim that fades to nothing. The FFT ocean has its own detail levels and does not use it.
   Settings (Water): waterField, causNear, causFar, waterNear, rainRings, riverStyle. Uses no texture of its own.
   ===================================================================== */
const GE_WVS_NEAR = () => `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D uT,uW; uniform mat4 uVP; uniform float uTime,uS,uSeaE; uniform int uN; uniform vec4 uWNr,uWSt; uniform float uWCells; ${GE_FRZ_VS}
  ${GE_WAVES} ${GE_WAKE} ${GE_BEND} out vec3 vP; out vec2 vQ;
#if defined(GE_FIELD)&&!defined(GE_FFTSEA)
  uniform highp sampler2DArray uFG; uniform vec4 uFL,uFSV;
#endif
  vec4 cornerY(ivec2 c){ c=clamp(c,ivec2(0),ivec2(uN-1)); vec4 t=texelFetch(uT,c,0); float d=texelFetch(uW,c,0).r, y; if(d>.01) y=t.r+d; else if(t.a>.5&&t.r<-.5) y=0.; else { float s=0., k=0.;
      for(int i=0;i<4;i++){ ivec2 q=clamp(c+(i==0?ivec2(-1,0):i==1?ivec2(1,0):i==2?ivec2(0,-1):ivec2(0,1)),ivec2(0),ivec2(uN-1)); float dn=texelFetch(uW,q,0).r; if(dn>.01){ s+=texelFetch(uT,q,0).r+dn; k+=1.; } } y=k>0.?min(s/k,t.r):t.r-7.; }
    vec2 xz=((vec2(c)+.5)/float(uN)-.5)*uS, g; float cr, w=0., k=t.a*smoothstep(.3,4.,d)*frzK(-t.r)*(1.-uSeaE*smoothstep(.465,.497,max(abs(xz.x),abs(xz.y))/uS));
#ifndef GE_FFTSEA
    if(k>0.) w=geWave(xz,uTime,g,cr)*k*uWSt.w;
#endif
    return vec4(y,w,k,d); }
  void main(){ float M=uWCells; vec2 q=vec2(float(gl_VertexID>>1),float(gl_InstanceID+(gl_VertexID&1))); vec2 xz=uWNr.xy+(q/M*2.-1.)*uWNr.z;
    vec2 u=(xz/uS+.5)*float(uN)-.5, i0=floor(u), f=u-i0; ivec2 c=ivec2(i0); vec4 a=cornerY(c), d=cornerY(c+ivec2(1,1)), m=f.x>=f.y?cornerY(c+ivec2(1,0)):cornerY(c+ivec2(0,1));
    vec4 v=f.x>=f.y?a+(m-a)*f.x+(d-m)*f.y:a+(m-a)*f.y+(d-m)*f.x; vec2 e=abs(q/M*2.-1.); float k=1.-smoothstep(.78,.98,max(e.x,e.y)), coarse=v.y, fine=v.y;
#ifndef GE_FFTSEA
    vec2 g; float cr; if(v.z>0.&&k>0.) fine=geWave(xz,uTime,g,cr)*v.z*uWSt.w;
#endif
    vQ=xz; float wk=geWk(xz).x*smoothstep(0.,.2,v.w+v.z)*uWSt.z; vP=vec3(xz.x,v.x+mix(coarse,fine,k)+wk*k,xz.y); gl_Position=uVP*vec4(geBend(vP),1.); }`;
class WaterNearSystem extends PESystem {
  static key = 'waterNear';
  static needs = ['water', 'terrain', 'frame', 'tiers'];
  static uses = ['sea', 'waterState', 'commands'];
  constructor() {
    super('water.near', { label: 'Water: still-water look, caustics, finer mesh near the camera', file: 'water/pe_water_near.js', groups: ['Water'] });
    this.u = [0, 0, 0, 0];
    this.progs = new WeakMap();
    this.drawn = 0;
  }
  isOn(P) {
    return P.waterField !== false;
  }
  init(R) {
    this.R = R;
    Predator.uniforms('water.near', 2, X => this.shared(X.P));
  }
  shared(P) {
    const ice = this.R.waterState ? this.R.waterState.inland() : 0; /* no waves above, so the light under the ice hardly moves */
    const on = P.waterField !== false, S = this.R.sea ? this.R.sea.rippleVar() : 0, wet = P.rainRings === false ? 0 : { Rain: .8, Storm: 1, Hail: .55 }[P.weather] || 0;
    /* the ripples' height: the field's own slopes brought to the same steepness whatever the sea is doing */
    return { uCN: [on ? 1 : 0, (P.causNear ?? 2.1) * (1 - .8 * ice), 70, P.causFar ?? 150], uCNd: on ? (P.causDeep ?? 1) * (1 - .8 * ice) : 0, uW2: [on ? 1 : 0, wet, P.riverStyle === GE_RIVER_STYLES[1] ? 1 : 0, S ? .075 / Math.max(Math.sqrt(S), .004) : 0], uWNr: this.u };
  }
  /* where the patch is: x, z, half its size (0 = none this frame). For the waterline on the lens and the sea's height for the physics */
  patch() {
    return this.u;
  }
  /* before the water is drawn: where the patch is this frame (the big mesh leaves it out) */
  place(P, X) {
    const e = X.eye, T = this.R.terrain, U = this.u, W = this.R.water;
    U[2] = 0;
    const wp = this.R.core.programs.water, st = this.R.waterState ? this.R.waterState.prog() : null;
    if (!wp || !geReady(this.prog(wp)) || (st && !geReady(this.prog(st))))
      return false; /* the wide mesh covers it until then */
    if (P.waterNear === false || !X.geoOn || (X.PN && X.alt > 400))
      return false;
    const q = GE_TIERS.indexOf(this.R.tiers.now), M = this.M = q <= 1 ? 96 : q === 2 ? 128 : 192, half = (P.nearSize ?? 44) * .5, hl = Math.hypot(X.cam.f[0], X.cam.f[2]) || 1;
    let gy = 0, x = e[0], z = e[2];
    for (let t = 1; t < 60; t *= 1.3) { /* round the place looked at, when that is close; else under the camera */
      x = e[0] + X.cam.f[0] * t;
      z = e[2] + X.cam.f[2] * t;
      const w = W.stillWaterAt(x, z);
      gy = Math.max(T.heightAt(x, z), w);
      if (e[1] + X.cam.f[1] * t < gy)
        break;
    }
    /* v213: skimming the water and looking level, nothing near is looked at: the patch lies in front of the camera then. (It went, and the waterline jumped by the 10 to 20 cm the two meshes differ) */
    const at = W.stillWaterAt(e[0], e[2]), skim = P.nearSkim !== false && at > -1e6 && Math.abs(e[1] - at) < 4;
    if (Math.hypot(x - e[0], z - e[2]) > half * 1.5 && skim) {
      x = e[0] + X.cam.f[0] / hl * half;
      z = e[2] + X.cam.f[2] / hl * half;
      gy = at;
    }
    if (Math.hypot(x - e[0], z - e[2]) > half * 1.5 || Math.abs(e[1] - gy) > 45)
      return false;
    const cell = half * 2 / M, lim = Math.floor((T.size * .5 - half - 8) / cell) * cell, keep = v => skim && Math.abs(v) < lim + half ? Math.max(-lim, Math.min(lim, v)) : v; /* at the map's rim it stops there and stays, instead of going */
    const cx = keep(Math.round((e[0] + x) / 2 / cell) * cell), cz = keep(Math.round((e[2] + z) / 2 / cell) * cell);
    if (Math.abs(cx) > lim || Math.abs(cz) > lim)
      return false;
    let wet = false;
    for (let j = -2; j <= 2 && !wet; j++)
      for (let i = -2; i <= 2 && !wet; i++)
        wet = W.stillWaterAt(cx + i * half * .45, cz + j * half * .45) > -1e6;
    if (!wet)
      return false;
    U[0] = cx;
    U[1] = cz;
    U[2] = half;
    return true;
  }
  /* the patch's own copy of a water shader, built in the background the first time it is asked for */
  prog(P0) {
    let p = this.progs.get(P0);
    if (!p)
      this.progs.set(P0, p = geProgramLater(P0._src[0], GE_WVS_NEAR(), 'water near'));
    return p;
  }
  /* no water near the camera yet: as soon as the shader is ready it is drawn once, one pixel, so the card has it finished before anyone comes to the water */
  first(P0, uni, bind) {
    const p = this.prog(P0);
    if (p.drawnOnce || !geReady(p))
      return;
    p.drawnOnce = true;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, 1, 1);
    geUse(p, { ...uni, uWNr: [0, 0, .01, 1], uWCells: 2 });
    bind(p);
    gl.bindVertexArray(emptyVAO);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, 2);
    gl.disable(gl.SCISSOR_TEST);
  }
  /* the patch with the same shading program (P0) and uniforms the big mesh was just drawn with */
  draw(P0, uni, bind) {
    this.drawn = 0;
    if (!this.u[2])
      return this.first(P0, uni, bind);
    const U = this.u, p = this.prog(P0);
    geUse(p, { ...uni, uWNr: [U[0], U[1], U[2], 1], uWCells: this.M });
    bind(p);
    gl.bindVertexArray(emptyVAO);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (this.M + 1), this.M);
    this.drawn = this.M * this.M * 2;
  }
  line() {
    return this.drawn ? `water near the camera: ${this.M} x ${this.M} cells of ${(this.u[2] * 2 / this.M).toFixed(2)} m` : 'water near the camera: none in view';
  }
}
const GE_RIVER_STYLES = ['Natural', 'Stylized (cell foam)'];
Predator.auto(WaterNearSystem, 'WaterNear');
Object.assign(GameEngine.schema.Water, { waterField: { v: true, label: 'One wave field for all water: ripples and caustics of lakes, rivers and sea from the same waves (off = each its own noise, as before)' },
  causNear: { v: 2.1, min: 0, max: 8, step: .05, label: 'Caustics close up: how strong', when: P => P.waterField !== false }, causDeep: { v: 1, min: 0, max: 5, step: .1, label: 'Caustics on deep floors: how strong', when: P => P.waterField !== false }, causFar: { v: 150, min: 20, max: 400, step: 5, label: 'Caustics end at (m)', when: P => P.waterField !== false },
  waterNear: { v: true, label: 'Finer water mesh near the camera (rings and wakes in lakes and rivers)' }, nearSize: { v: 44, min: 20, max: 90, step: 2, label: 'Finer water mesh: size (m)', when: P => P.waterNear !== false },
  nearSkim: { v: true, label: 'Finer water mesh: also when skimming the water and looking level, and up to the map\'s edge', when: P => P.waterNear !== false },
  rainRings: { v: true, label: 'Rain makes rings on the water' }, riverStyle: { v: GE_RIVER_STYLES[0], options: GE_RIVER_STYLES, label: 'Rivers and falls look' } });
/* the FFT ocean's own shader: its waves lie down where it is frozen, and it stops where the ice starts */
function geOceanVs(src) {
  return src.replace('out float vK;', 'out float vK; out float vDp; ' + GE_FRZ_VS).replace('vK = oc_ocShore(pos); d *= vK;', 'vK = oc_ocShore(pos); d *= vK; { vec2 oe = abs(pos / ocS); vDp = max(oe.x, oe.y) > 0.499 ? 1e4 : -textureLod(ocT, pos / ocS + 0.5, 0.0).r; d *= frzK(vDp); }');
}
/* rain rings on it too */
function geOceanFs(src) {
  src = src.replace('in float vK;', 'in float vK; in float vDp; uniform vec4 uWSt; ' + GE_SHORE_W + GE_FRZ_GLSL).replace('void main(){', 'void main(){ if (uWSt.x > 0.5 && uWSt.x < 1.5 && vDp < 1e3 && geFrz(vXZ, 1.0, vDp, 1.0) > 0.02) discard; if (vDp < 2.2 && geShCut(vXZ, vDp)) discard;');
  const a = 'vec2(0.2)) + wk.yz;';
  return src.includes(a) ? src.replace('void main(', 'uniform vec4 uW2; ' + GE_RAIN_GLSL + '\nvoid main(').replace(a, a + ' if(uW2.y > 0.0 && dist < 60.0) sA += geRain(wp, uTime) * 0.16 * (1.0 - smoothstep(20.0, 60.0, dist));') : src;
}
