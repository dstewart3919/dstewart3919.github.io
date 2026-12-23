/* Predator Engine · the effect object · any number of controls of any kind for one effect (effects/fx/_ctl_fxc.js). v188.
   The effect object's own table (GE_ORBCTL, effects/orbfx_system.js) holds sliders and hands the shader four numbers (uK). The examples the effects were ported
   from have many more controls, and lists, tick boxes and colours among them. This file gives an effect all of them without touching the system:
   geOrbFxC(entry, controls, o)   registers one effect through geOrbFx (effects/fx/_reg.js).
     controls   a list, in the example's own order, of [key, definition]:
          [default,min,max,step,'label']                 a slider
          {v:'A',options:['A','B'],label}                  a list: the shader gets the index of the chosen option
          {v:true,label}                                   a tick box: 1 or 0
          {type:'color',v:'#rrggbb',label}                 a colour: linear rgb
          Every control is written into the effect's shader as a name: its key (a float, or a vec3 for a colour). They travel in one array of vec4
          (uFc), packed here, so an effect is not held to four numbers. The settings show only while the effect is the chosen one.
     o.frame(X)   optional, once a frame before the draw: X = {P, dt, t, v(key) = the control as the shader gets it, opt(key) = a list's chosen text, orb, G,
          seg(a,b,halfWidth,colourA,colourB,intensity,flare) = add a glowing strip}; what it returns is added to the shader's uniforms
          (a texture as {tex}, a vec4 array as {v4:[...]}).
     o.light(X)   optional: the light the effect gives off, as light manager definitions (lighting/pe_lights.js): handed to LightMgr each frame while the
          effect shows, weak by day as the engine's other effect light is (setting orbLight turns it off), and taken back when the effect goes.
     o.sound(X)   optional, once a frame while the effect shows (X.on) and once when it goes (X.on false): the place to keep or stop a sound (sound/pe_sound.js).
   How it reaches the shader: the system calls entry.uni(S,P,K) for entries that have entry.strips, so each effect registered here gets a strips function (it
   adds no strips unless o.frame asks for them). Names end in C / FxC / _fxc / Fc so they cannot meet another file's. */
const GE_FXC = { fx: {}, lit: false, snd: null };
function geOrbFxC(entry, controls, o) {
  o = o || {};
  const name = entry.name, G = GE_SET_EFFECT_OBJECT, sliders = {}, pack = [], when = P => P.orbFx === name;
  let n = 0, decl = '';
  for (const [k, d] of controls) {
    const sl = Array.isArray(d), col = !sl && d.type === 'color';
    if (sl) {
      sliders[k] = d;
      G[k] = { v: d[0], min: d[1], max: d[2], step: d[3], label: d[4], when };
    }
    else
      G[k] = { ...d, when }; /* the system writes the sliders again, the same, in the same place */
    if (col) {
      n = Math.ceil(n / 4) * 4;
      decl += `\n#define ${k} (uFc[${n >> 2}].xyz)`;
      pack.push([k, d, n, 3]);
      n += 4;
    }
    else {
      decl += `\n#define ${k} (uFc[${n >> 2}].${'xyzw'[n & 3]})`;
      pack.push([k, d, n, sl ? 0 : d.options ? 1 : 2]);
      n++;
    }
  }
  const nv = Math.max(1, Math.ceil(n / 4)), F = new Float32Array(nv * 4), defs = Object.fromEntries(controls);
  const val = (P, k) => {
    const d = defs[k], x = P[k];
    if (Array.isArray(d))
      return +(x ?? d[0]);
    if (d.type === 'color')
      return hex2lin(x || d.v);
    if (d.options)
      return Math.max(0, d.options.indexOf(x ?? d.v));
    return (x ?? d.v) ? 1 : 0;
  };
  entry.glsl = `uniform vec4 uFc[${nv}];${decl}\n` + entry.glsl;
  const X = { P: null, dt: 0, t: 0, orb: null, G: null, seg: null, on: true, v: k => val(X.P, k), opt: k => X.P[k] ?? defs[k].v };
  let extra = null;
  entry.strips = function (S, dt, P, K, seg) {
    X.P = P;
    X.dt = dt;
    X.t = (typeof GameEngine !== 'undefined' && Predator.R.core.time) || 0;
    X.G = GameEngine;
    X.orb = Predator.R.entities.orb;
    X.seg = seg;
    X.S = S;
    extra = o.frame ? o.frame(X) : null;
  };
  entry.uni = function (S, P, K) {
    for (const [k, d, at, kind] of pack) {
      const v = val(P, k);
      if (kind === 3) {
        F[at] = v[0];
        F[at + 1] = v[1];
        F[at + 2] = v[2];
      }
      else
        F[at] = v;
    }
    return { uFc: { v4: F }, ...(extra || {}) };
  };
  GE_FXC.fx[name] = { o, X };
  return geOrbFx(entry, sliders);
}
/* how dark it is (0 day .. 1 night), as the light manager reckons it */
function geOrbDarkC(G) {
  return Math.max(0, Math.min(1, (.18 - (G.sunEl ?? 1)) / .22));
}
/* the lights and sounds of these effects: one owner each, handed over again every frame while such an effect shows and taken back when it does not */
Predator.step('effects', 'effect object: lights and sounds of its effects (effects/fx/_ctl_fxc.js)', function (dt, t, P) {
  const G = GameEngine, O = Predator.R.entities.orb, e = GE_FXC.fx[P.orbFx], live = !!(e && O && O.c && P.onEffect !== false);
  if (live) {
    const X = e.X;
    X.P = P;
    X.t = t;
    X.G = G;
    X.orb = O;
    X.on = true;
    if (X.dt === 0)
      X.dt = dt;
  }
  if (Predator.R.lights) {
    let L = live && e.o.light && P.orbLight !== false ? e.o.light(e.X) : null;
    if (L && L.length) {
      const k = (P.lampPower ?? 1) * (.3 + .7 * geOrbDarkC(G)) * (P.orbGlow ?? 1);
      L = L.map(l => ({ sprite: 0, ...l, c: [l.c[0] * k, l.c[1] * k, l.c[2] * k] }));
      Predator.R.lights.put('effects.fxc', L);
      GE_FXC.lit = true;
    }
    else if (GE_FXC.lit) {
      Predator.R.lights.put('effects.fxc', null);
      GE_FXC.lit = false;
    }
  }
  const s = live && e.o.sound ? e : null;
  if (GE_FXC.snd && GE_FXC.snd !== s) {
    const q = GE_FXC.snd;
    q.X.on = false;
    try {
      q.o.sound(q.X);
    }
    catch (err) { }
  }
  GE_FXC.snd = s;
  if (s && Predator.R.sound)
    s.o.sound(s.X);
}, 96);
/* a small table of numbers for a shader (float texture, read with texelFetch), made and counted by the texture manager (assets/pe_textures.js); put() sends new numbers.
   Made on first use and again if the engine was closed and its textures freed. */
function geOrbTexC(name, w, h) {
  const T = { t: null, data: new Float32Array(w * h * 4), w, h,
    put() {
      if (!T.t || !gl.isTexture(T.t.tex))
        T.t = Predator.R.textures ? Predator.R.textures.create(name, { w, h, internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: gl.NEAREST }) : null;
      if (!T.t) {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
        for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
          gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST);
        T.t = { tex: t };
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, T.t.tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, T.data);
      gl.bindTexture(gl.TEXTURE_2D, null);
      return { tex: T.t.tex };
    } };
  return T;
}
/* a named material of an effect (a palette entry, a finish): defined in the material manager (assets/pe_material_mgr.js) the first time it is asked for and read
   from it every frame after, so MatMgr.set('fx.melt.candy',{color:[...]}) recolours the effect while it runs. Returns {color, rough, metal, params}. */
function geOrbMatC(name, def) {
  if (!Predator.R.matMgr)
    return { color: [.5, .5, .5], rough: .6, metal: 0, params: {}, ...def };
  if (!Predator.R.matMgr.mats.has(name)) {
    Predator.R.matMgr.define(name, def, true);
    Predator.R.matMgr.use('effect object');
  }
  Predator.R.matMgr.reads++;
  return Predator.R.matMgr.mats.get(name);
}
