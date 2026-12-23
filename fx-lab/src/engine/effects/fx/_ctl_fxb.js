/* Predator Engine · the effect object · more than four controls, and controls that are not sliders (effects/fx/_ctl_fxb.js). v188.
   The effect object's own table (GE_ORBCTL, effects/orbfx_system.js) holds sliders only and hands the shader four of them (uK). The examples the effects come from
   have more controls than that, and lists, colours and tick boxes. This file adds them without touching the system:
   geOrbFxB(entry, sliders, extra, o)   registers one effect through geOrbFx (effects/fx/_reg.js) and gives it
     sliders   the example's sliders, in the GE_ORBCTL form key:[default,min,max,step,'label']  (any number; the system makes the settings)
     extra     the controls that are not sliders: key:{v:'A',options:['A','B'],label} (a list), key:{v:true,label} (a tick box), key:{type:'color',v:'#rrggbb',label}
     o.uni(P,S)        the effect's own uniforms from the settings, each frame (declared by the effect's GLSL; a float array goes in as {v4:[...]} for a vec4 array)
     o.tick(S,dt,P,seg)  optional, each frame before the draw: CPU work, and seg(a,b,halfWidth,colourA,colourB,intensity,flare) adds a glowing strip (sparks)
     o.light(P,t,orb,G)  optional: the light the effect gives off, as light manager definitions (lighting/pe_lights.js); handed over each frame by the step below
   How it reaches the shader: the system calls entry.uni(S,P,K) for entries that have entry.strips, so every effect registered here gets a strips function
   (it adds no strips unless o.tick asks). Names end in B / FxB / _fxb so they cannot meet another file's. */
const GE_FXB = { P: null, fx: {}, lit: false };
function geOrbOptB(P, key, list) {
  return Math.max(0, list.indexOf(P[key]));
} /* a list setting as a number for the shader */
function geOrbFxB(entry, sliders, extra, o) {
  o = o || {};
  const name = entry.name, G = GE_SET_EFFECT_OBJECT;
  for (const k in (extra || {}))
    G[k] = { ...extra[k], when: P => P.orbFx === name };
  entry.strips = function (S, dt, P, K, seg) {
    GE_FXB.P = P;
    if (o.tick)
      o.tick(S, dt, P, seg);
  };
  entry.uni = function (S, P, K) {
    return o.uni ? o.uni(P, S) : {};
  };
  GE_FXB.fx[name] = o;
  return geOrbFx(entry, sliders || {});
}
/* the lights of these effects, through the light manager: one owner, handed over again every frame while such an effect shows and taken back when it does not */
Predator.step('lighting.lights', 'effect object: lights of its effects (fx files)', function (dt, t, P) {
  if (!Predator.R.lights)
    return;
  GE_FXB.P = P;
  const G = GameEngine, O = Predator.R.entities.orb, o = GE_FXB.fx[P.orbFx];
  const L = o && o.light && O && O.c && P.orbLight !== false && P.onEffect !== false ? o.light(P, t, O, G) : null;
  if (L && L.length) {
    Predator.R.lights.put('effects.fxb', L);
    GE_FXB.lit = true;
  }
  else if (GE_FXB.lit) {
    Predator.R.lights.put('effects.fxb', null);
    GE_FXB.lit = false;
  }
}, 95);
/* how dark it is (0 day .. 1 night), as the light manager reckons it: lights of effects are weak by day */
function geOrbDarkB(G) {
  return Math.max(0, Math.min(1, (.18 - (G.sunEl ?? 1)) / .22));
}
