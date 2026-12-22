/* Predator Engine · the effect object · controls of any number and kind for one effect (effects/fx/_ctl_fxd.js). v188.
   The effect object's own table (GE_ORBCTL) gives an effect up to four sliders, handed to its shader as uK. The examples the effects come from have more than
   four controls, and option lists and colours among them. geOrbFxD(entry, controls, hooks) registers an effect as geOrbFx() does (effects/fx/_reg.js) and gives it:
   controls   in the example's order, each one of
          key:[default,min,max,step,'label']          a slider            -> shader: uniform float u_<key>
          key:{v:'A',options:['A','B'],label:'..'}    an option list      -> shader: uniform float u_<key> (the option's index)
          key:{color:'#rrggbb',label:'..'}            a colour            -> shader: uniform vec3  u_<key> (linear)
        The uniform declarations are written in front of the entry's glsl here, so the effect's file only uses them. Each control is a setting of the
        "Effect object" group, shown only while its effect is the one on the object (the same `when` the four-slider table uses).
   entry.ownLight   the effect gives its own lights (S.lights below), so the light manager's general lamp for fiery effects is not added as well
   hooks      frame(S,dt,V,P,push)  once a frame while the effect is shown (dt in effect seconds, V = the controls' values by key, push = add a glowing strip
                    segment [a,b,half width,colour a,colour b,intensity,flare] in the object's own space). S is the effect's own state (kept while
                    it is shown; S.yaw is the object's turn about up). It may set S.lights = [{p,c,r,...}] (light manager form, p in the object's own space, r in object radii): the
                    lights are handed to the light manager each frame and taken away when the effect is not shown.
        uni(S,V,P)            more uniforms for the shader (an object), each frame
   It uses only what the system offers: the entry's `strips` (the per-frame call) and `uni` (the uniforms), so effects/orbfx_system.js is not touched.
   Guards: a control key already taken by another effect's setting is reported in the console and left alone; this file can be loaded beside other agents'
   _ctl_ files (its names end in FXD / fxd). */
const GE_FXD = { own: {}, by: {}, lightsOn: false };
function geOrbFxD(entry, controls, hooks) {
  hooks = hooks || {};
  const G = GameEngine.schema['Effect object'], name = entry.name, keys = [], kind = {}, def = {}, opts = {};
  let decl = '';
  for (const k of Object.keys(controls || {})) {
    const d = controls[k], when = P => P.orbFx === name;
    if ((G[k] || GE_FXD.own[k]) && GE_FXD.own[k] !== name) {
      console.warn('effect object: control key "' + k + '" of "' + name + '" is already a setting; left out');
      continue;
    }
    if (Array.isArray(d)) {
      G[k] = { v: d[0], min: d[1], max: d[2], step: d[3], label: d[4], when };
      kind[k] = 'f';
      def[k] = d[0];
      decl += `uniform float u_${k}; `;
    }
    else if (d.options) {
      G[k] = { v: d.v, options: d.options, label: d.label, when };
      kind[k] = 'o';
      def[k] = d.v;
      opts[k] = d.options;
      decl += `uniform float u_${k}; `;
    }
    else {
      G[k] = { type: 'color', v: d.color, label: d.label, when };
      kind[k] = 'c';
      def[k] = d.color;
      decl += `uniform vec3 u_${k}; `;
    }
    GE_FXD.own[k] = name;
    keys.push(k);
  }
  entry.glsl = decl + '\n' + entry.glsl;
  const vals = P => {
    const V = {};
    for (const k of keys) {
      const v = P[k];
      V[k] = v === undefined || v === null ? def[k] : kind[k] === 'f' ? +v : v;
    }
    return V;
  };
  const s0 = entry.strips, u0 = entry.uni;
  entry.strips = function (S, dt, P, K, push) {
    if (s0)
      s0.call(this, S, dt, P, K, push);
    S.V = vals(P);
    {
      const yaw = GameEngine.orbA || 0;
      S.yaw = this.sway ? 0 : yaw;
      S.q = [0, Math.sin(S.yaw * .5), 0, Math.cos(S.yaw * .5)];
    } /* the object's turn about up, for hooks that need the world's directions */
    if (hooks.frame)
      hooks.frame(S, dt, S.V, P, push);
  };
  entry.uni = function (S, P, K) {
    const U = u0 ? u0.call(this, S, P, K) : {}, V = S.V || vals(P);
    for (const k of keys)
      U['u_' + k] = kind[k] === 'f' ? V[k] : kind[k] === 'o' ? Math.max(0, opts[k].indexOf(V[k])) : hex2lin(V[k]);
    return hooks.uni ? Object.assign(U, hooks.uni(S, V, P)) : U;
  };
  GE_FXD.by[name] = { entry, keys, kind, def, opts };
  return geOrbFx(entry, {});
}
/* the shown effect's lights go to the light manager; nothing is left behind when the effect changes or the effect object is switched off */
Predator.step('effects', 'effect object: lights of the effects that have their own (fx/_ctl_fxd.js)', function (dt, t, P) {
  if (typeof LightMgr === 'undefined')
    return;
  /* an effect with its own lights (entry.ownLight) does not also get the light manager's general "fiery effect" lamp. Done here, around put(), until
     lighting/pe_lights.js asks the entry itself (the one-line hook: skip its 'effects' lamp when the entry has ownLight). */
  if (!LightMgr.__fxdPut) {
    const p0 = LightMgr.put;
    LightMgr.__fxdPut = p0;
    LightMgr.put = function (owner, list) {
      if (owner === 'effects' && list && list.length) {
        const X = GE_FXD.by[(LightMgr.P || {}).orbFx];
        if (X && X.entry.ownLight)
          list = null;
      }
      return p0.call(this, owner, list);
    };
  }
  const o = this.orb, S = this.orbS, on = !!(o && o.c && S && S.E && GE_FXD.by[S.E.name] && S.E.name === P.orbFx && P.onEffect !== false && P.orbLight !== false && S.lights && S.lights.length);
  if (!on) {
    if (GE_FXD.lightsOn) {
      LightMgr.put('effects.fxd', null);
      GE_FXD.lightsOn = false;
    }
    return;
  }
  const q = S.q || [0, 0, 0, 1], R = o.s || 1, k = (P.lampPower ?? 1) * (P.orbGlow ?? 1), w = l => {
    const x = q, u = [x[1] * l[2] - x[2] * l[1] + x[3] * l[0], x[2] * l[0] - x[0] * l[2] + x[3] * l[1], x[0] * l[1] - x[1] * l[0] + x[3] * l[2]];
    return [o.c[0] + (l[0] + 2 * (x[1] * u[2] - x[2] * u[1])) * R, o.c[1] + (l[1] + 2 * (x[2] * u[0] - x[0] * u[2])) * R, o.c[2] + (l[2] + 2 * (x[0] * u[1] - x[1] * u[0])) * R];
  };
  LightMgr.put('effects.fxd', S.lights.map(l => ({ sprite: 0, ...l, p: w(l.p || [0, 0, 0]), c: [l.c[0] * k * R, l.c[1] * k * R, l.c[2] * k * R], r: (l.r || 8) * R })));
  GE_FXD.lightsOn = true;
}, 91);
/* a one-shot sound from the engine's bank at the effect object (nothing when the sound system is absent or off) */
function geFxdSound(name, o) {
  const G = GameEngine.orb;
  if (typeof Sound === 'undefined' || !G || !G.c)
    return 0;
  try {
    return Sound.play(name, { at: G.c, r: Math.min(400, (G.s || 1) * 6 + 60), noOcc: true, ...o });
  }
  catch (e) {
    return 0;
  }
}
/* how dark it is (0 by day .. 1 at night), as the light manager works it out for its lamps: lights of effects are turned down by day */
function geFxdDark() {
  const G = GameEngine;
  return Math.max(0, Math.min(1, (.18 - (G.sunEl ?? 1)) / .22));
}
