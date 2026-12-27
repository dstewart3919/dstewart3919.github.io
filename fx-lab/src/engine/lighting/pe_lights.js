/* =====================================================================
   Predator Engine · lighting · light manager (lighting/pe_lights.js): class LightManager (LightMgr). Every light that is not the sun, the moon or the flashlight.
   Systems make lights here and never touch a shader:
   const h=LightMgr.add({p:[x,y,z], c:[r,g,b], r:12})        a point light that stays until h.remove(); h.set({p:...}) moves or changes it
   LightMgr.add({type:'spot', p, d:[dx,dy,dz], cone:.9, c, r})   a spot light (cone = cos of the half angle)
   LightMgr.put('vehicles',[{...},{...}])                       lights that one system hands over again every frame (headlights)
   Each light also has:  mode 'auto' (default) | 'deferred' | 'forward'     sprite: glow size in metres (0 = none; default .25 for lamps)
   How a light is drawn (the hybrid):
   forward:  the GE_LAMP_MAX lights that matter most to the view go to every lit surface through the shared uniforms (geSpot() adds them; GE_LAMP_GLSL in
     core/core.js). Best for a few strong lights (headlights): exact on every surface, in reflections, under water.
   deferred: lights drawn as screen passes over the scene buffer, each paying only for the pixels it reaches — for many small lights. Until the deferred pass is
     in (next step on the checklist), 'deferred' and 'auto' lights share the forward slots, the strongest first.
   sprite:   every light can draw a small glow where it is. The glow is drawn into the scene before the water, so the water's reflections and refraction show
     it even for lights too many or too far to light the surfaces — the cheap way for thousands of lights to show in reflections.
   Light modes (v181): each light is also 'baked' | 'realtime' | 'both' (field bake; add() also takes it as mode:'baked'|'realtime'|'both'). A baked light is drawn once
   into the light map over the ground (lighting/pe_lightmap.js, with land shadows) and costs nothing a frame; a real-time one goes the forward / clustered /
   deferred way; 'both' is in the map for the ground, plants and rocks and real-time for everything else (the car, the player, objects). Lights made with add()
   are taken as not moving (static) unless they say moves:true; lights handed over each frame with put() move unless they say static:true. Setting lightModes
   forces every static light to one mode; with the light map off every light is real-time. Street lamps are 'both'; add() lights default to 'realtime'.
   Systems with many fixed lamps hand them to the map with bakeLights(owner,list) (every lamp, not only the nearest).
   Clustered (setting lightPath, lighting/pe_clusters.js): many small lights at a fixed cost in the forward shaders, each pixel looping only its cluster's lights.
   Lights given now: the car's headlights (vehicles), the buoys' blinking lamps (props), the effect object when its effect gives light (fire flickers; setting orbLight). Test: command "lights.test 40" scatters 40 coloured lamps round the camera,
   "lights.test 0" takes them away. Settings: lamps, lampPower, lampSprites. Command: lights.
   ===================================================================== */
const GEL_SPR_VS = `#version 300 es
  precision highp float; uniform mat4 uVP; uniform vec3 uCR,uCU; layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; ${GE_BEND} out vec2 vQ; out vec3 vC; out vec3 vW;
  void main(){ int v=gl_VertexID; vec2 q=vec2(v==1||v==4||v==5?1.:-1.,v==2||v==3||v==5?1.:-1.); vQ=q; vC=aC.rgb; vec3 w=aP.xyz+(uCR*q.x+uCU*q.y)*aP.w; vW=w; gl_Position=uVP*vec4(geBend(w),1.); }`;
const GEL_SPR_FS = () => GE_HEAD + `in vec2 vQ; in vec3 vC; in vec3 vW; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_EMIT_GLSL}
  void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard; float k=exp(-r2*5.)+.25*exp(-r2*1.6); float dist=length(vW-uEye); o0=vec4(vC*k*uExp*exp(-uFog*dist),1.); geEm(o0.rgb,1.); }`;
class LightManager extends PESystem {
  static key = 'lights';
  static needs = ['terrain', 'water', 'frame', 'entities'];
  static uses = ['lightMap', 'deferred', 'log', 'clusters', 'commands', 'vehicles', 'props']; /* asked for when they are there */
  constructor() {
    super('lighting.lights', { label: 'Light manager: point and spot lights, glows', file: 'lighting/pe_lights.js', groups: ['Light shafts and spot lights'], isOn: P => P.lamps !== false });
    this.by = new Map();
    this.kept = new Set();
    this.statics = new Map();
    this.P = null;
    this.arr = new Float32Array(GE_LAMP_MAX * 12);
    this.n = 0;
    this.cand = 0;
    this.sprN = 0;
    this.spr = null;
    this.prog = null;
    this.failed = '';
    this.test = [];
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.uniforms(this.name, 2, X => this.u(R.engine, X.P));
    Predator.flag(this.name, U => (U.uLampN && U.uLampN.i > 0) || S.awake() ? '' : 'NOLAMP');
    Predator.step('lighting.lights', 'lights from the car and the buoys', function (dt, t, P) {
      S.gather(this, P);
    }, 108);
    Predator.define({ passLightSprites(X) {
        S.drawSprites(this, X);
      } });
    Predator.pass({ fn: 'passLightSprites', sys: 'lighting.lights', label: 'light glows', reads: 'P g geoOn', makes: '', at: 106 });
    R.commands.on('lights', () => this.report(), 'the lights this frame: how many, which way drawn');
    R.commands.on('lights.test', (n, m) => this.testLights(+n || 0, m), 'lights.test <n> [baked|both|realtime]: scatter n coloured lamps round the camera (0 = take them away)');
    GE.lights = () => this.report();
  }
  add(def) {
    const L = { type: 'point', mode: 'auto', sprite: .25, ...def }, M = this;
    if (/^(baked|realtime|both)$/.test(L.mode)) {
      L.bake = L.mode;
      L.mode = 'auto';
    }
    if (L.static === undefined)
      L.static = !L.moves;
    this.kept.add(L);
    return { light: L, set(o) {
        Object.assign(L, o);
        return this;
      }, remove() {
        M.kept.delete(L);
      } };
  }
  put(owner, list) {
    if (list && list.length)
      this.by.set(owner, list);
    else
      this.by.delete(owner);
  }
  /* lights for the light map only (every lamp of a system, lit or not: c already scaled by how lit it is); the map rebakes when they change */
  bakeLights(owner, list) {
    if (list && list.length)
      this.statics.set(owner, list);
    else
      this.statics.delete(owner);
  }
  /* v215: while lamps that never move are lit anywhere on the map (street lamps from dusk on), every shader keeps its lamp code, near one or not. It went by distance: coming down to the first lamp
     at night had the ground's shader, and all the others, got ready again in the middle of the flight. Setting lampsReady (off = by distance) */
  awake() {
    return !!this.P && this.P.lamps !== false && this.P.lampsReady !== false && this.statics.size > 0;
  }
  /* a light's mode this frame: 'realtime' | 'baked' | 'both' (forced by setting lightModes for lights that do not move; all real-time while the light map is off) */
  bakeOf(l) {
    const P = this.P || {};
    if (!this.R.lightMap || !this.R.lightMap.on)
      return 'realtime';
    const b = l.bake || 'realtime';
    if (!l.static)
      return b;
    const m = GE_LIGHTMODES.indexOf(P.lightModes);
    return m === 1 ? 'realtime' : m === 2 ? 'baked' : m === 3 ? 'both' : b;
  }
  live(l) {
    return this.bakeOf(l) !== 'baked';
  } /* drawn in real time (forward slots, clusters, deferred) */
  both(l) {
    return this.bakeOf(l) === 'both';
  }
  testLights(n, mode) {
    for (const h of this.test)
      h.remove();
    this.test = [];
    const e = this.R.frame.eye || [0, 0, 0], bake = /^(baked|both|realtime)$/.test(mode) ? mode : 'realtime';
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, r = 6 + Math.sqrt(i) * 7, x = e[0] + Math.cos(a) * r, z = e[2] + Math.sin(a) * r, h = this.R.terrain.heightAt ? this.R.terrain.heightAt(x, z) : 0, hue = (i * .137) % 1, c = [0, 1, 2].map(j => .5 + .5 * Math.cos(6.2832 * (hue + j / 3)));
      this.test.push(this.add({ p: [x, Math.max(h, this.R.water.seaBase ? 0 : -1e9) + 1.2, z], c: c.map(v => v * 40), r: 10, sprite: .6, bake }));
    }
    return { made: n, mode: bake };
  }
  /* the lights the systems here give each frame (a system can also call put() or add() itself) */
  gather(G, P) {
    this.P = P;
    const dark = Math.max(0, Math.min(1, (.18 - (this.R.frame.sunEl ?? 1)) / .22)), k = P.lampPower ?? 1, t = this.R.core.time || 0;
    const V = this.R.vehicles, C = V && V.sim, car = V && V.car;
    if (C && car && C.f && V.isOn(P)) {
      const f = C.f, u = C.u, l = C.l, base = [0, 1, 2].map(i => C.pos[i] + f[i] * 2.1 + u[i] * .75), d = [0, 1, 2].map(i => f[i] - u[i] * .08), pw = 520 * k * (.15 + .85 * dark);
      this.put('vehicles', [-1, 1].map(s => ({ type: 'spot', mode: 'forward', p: [0, 1, 2].map(i => base[i] + l[i] * .72 * s), c: [pw, pw * .95, pw * .82], r: 45, d, cone: Math.cos(.42), sprite: .18 })));
    }
    else
      this.put('vehicles', null);
    const O = this.R.entities.orb, ofx = P.orbFx;
    if (O && O.c && ofx && ofx !== GE_ORBFX_OFF && P.orbLight !== false && P.onEffect !== false) {
      const E = GE_ORBFX.find(e => e.name === ofx), fiery = /fire|flame|lava|ember|plasma|torch|burn|inferno|magma|sun|spark|lightning|electric|arc/i.test(ofx);
      if (E && !E.ownLight && (E.blend === 'add' || fiery)) { /* ownLight: the effect gives its own lights */
        const c = hex2lin(P.orbColA || '#ffb070'), fl = fiery ? .78 + .22 * Math.sin(t * 17.3) * Math.sin(t * 7.1 + 1.3) + .08 * Math.sin(t * 31.7) : 1, s = O.s || 1, pw = 40 * s * (P.orbGlow ?? 1) * fl * k * (.3 + .7 * dark);
        this.put('effects', [{ p: O.c, c: [c[0] * pw, c[1] * pw, c[2] * pw], r: s * 9 + 6, sprite: 0 }]);
      }
      else
        this.put('effects', null);
    }
    else
      this.put('effects', null);
    const pr = this.R.props, st = pr && pr.st;
    if (st && st.buoys && st.buoys.length && this.R.water.seaBase && dark > 0 && t % 4 < .35)
      this.put('props', st.buoys.map(b => ({ p: [b[0], 3.4, b[1]], c: [22 * k * dark, 20 * k * dark, 15 * k * dark], r: 14, sprite: .22 })));
    else
      this.put('props', null);
  }
  each(f) {
    for (const L of this.by.values())
      for (const l of L)
        f(l);
    for (const l of this.kept)
      f(l);
  }
  /* the shared uniforms for this frame: the GE_LAMP_MAX lights that matter most to the camera (forward first, then the strongest of the rest) */
  u(G, P) {
    if (P.lamps === false)
      return { uLampN: { i: 0 } };
    const e = this.R.frame.eye || [0, 0, 0], all = [];
    const hyb = this.R.deferred && this.R.deferred.active;
    this.each(l => {
      if (hyb && l.mode !== 'forward' || !this.live(l))
        return;
      const dx = l.p[0] - e[0], dy = l.p[1] - e[1], dz = l.p[2] - e[2], dd = dx * dx + dy * dy + dz * dz, far = l.r + 250;
      if (dd > far * far)
        return;
      all.push([(l.mode === 'forward' ? 1e9 : 0) + (l.c[0] + l.c[1] + l.c[2]) / (dd + l.r * l.r), l]);
    });
    this.cand = all.length;
    if (!all.length) {
      this.n = 0;
      return { uLampN: { i: 0 } };
    }
    all.sort((a, b) => b[0] - a[0]);
    const n = this.n = Math.min(GE_LAMP_MAX, all.length), A = this.arr;
    A.fill(0);
    for (let i = 0; i < n; i++) {
      const l = all[i][1], o = i * 12;
      A[o] = l.p[0];
      A[o + 1] = l.p[1];
      A[o + 2] = l.p[2];
      A[o + 3] = l.r;
      A[o + 4] = l.c[0];
      A[o + 5] = l.c[1];
      A[o + 6] = l.c[2];
      A[o + 7] = this.both(l) ? 1 : 0;
      if (l.type === 'spot' && l.d) {
        const m = Math.hypot(l.d[0], l.d[1], l.d[2]) || 1;
        A[o + 8] = l.d[0] / m;
        A[o + 9] = l.d[1] / m;
        A[o + 10] = l.d[2] / m;
        A[o + 11] = l.cone ?? .9;
      }
      else
        A[o + 11] = -2;
    }
    return { uLamp: { v4: A }, uLampN: { i: n } };
  }
  /* every light's glow, one instanced draw, added into the scene before the water (so reflections show it); the scene's distance channel is left as it is */
  drawSprites(G, X) {
    const { P, g, geoOn, VP, U } = X;
    this.sprN = 0;
    if (!geoOn || !g || P.lamps === false || P.lampSprites === false)
      return;
    const L = [];
    this.each(l => {
      if (l.sprite > 0)
        L.push(l);
    });
    if (!L.length)
      return;
    if (!this.prog && !this.failed) {
      try {
        this.prog = geProgram(GEL_SPR_FS(), GEL_SPR_VS);
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 500);
        if (this.R.log)
          this.R.log.add('light glow shader', this.failed);
      }
    }
    if (!this.prog)
      return;
    if (!this.spr) {
      const vao = gl.createVertexArray(), b = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      for (const [i, o] of [[0, 0], [1, 16]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindVertexArray(null);
      this.spr = { vao, b, cap: 0, data: null };
    }
    const S = this.spr, n = L.length;
    if (n > S.cap) {
      S.cap = Math.max(64, n * 2);
      S.data = new Float32Array(S.cap * 8);
    }
    const D = S.data, sk = P.lampSprites === undefined ? 1 : +P.lampSprites || 1;
    for (let i = 0; i < n; i++) {
      const l = L[i], o = i * 8, m = Math.max(l.c[0], l.c[1], l.c[2], 1e-3), br = Math.min(4, Math.sqrt(m) * .12);
      D[o] = l.p[0];
      D[o + 1] = l.p[1];
      D[o + 2] = l.p[2];
      D[o + 3] = l.sprite * sk;
      D[o + 4] = l.c[0] / m * br;
      D[o + 5] = l.c[1] / m * br;
      D[o + 6] = l.c[2] / m * br;
      D[o + 7] = 1;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, S.b);
    gl.bufferData(gl.ARRAY_BUFFER, D.subarray(0, n * 8), gl.DYNAMIC_DRAW);
    target(g);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.colorMask(true, true, true, false);
    geUse(this.prog, { ...U, uVP: VP });
    gl.bindVertexArray(S.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(quadVAO);
    this.sprN = n;
  }
  report() {
    let kept = 0;
    this.each(() => kept++);
    return { owners: [...this.by.keys()], kept: this.kept.size, lights: kept, forward: this.n, candidates: this.cand, glows: this.sprN, baked: (() => {
        let b = 0, bo = 0;
        this.each(l => {
          const m = this.bakeOf(l);
          if (m === 'baked')
            b++;
          else if (m === 'both')
            bo++;
        });
        return { baked: b, both: bo };
      })(), clusters: this.R.clusters ? this.R.clusters.report() : null, lightMap: this.R.lightMap ? this.R.lightMap.report() : null, deferred: this.R.deferred ? this.R.deferred.report() : null };
  }
}
