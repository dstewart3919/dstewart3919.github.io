/* Rig & Motion Lab — particle effects: thrusters, exhaust smoke, muzzle bursts.
   ---------------------------------------------------------------------
   Stateless, like the FX Lab Game Engine's weather and waterfall particles: nothing is simulated or stored. Every frame each
   particle's place, size and colour are worked out from its number, a seed and the time, so effects scrub with the timeline,
   freeze when a clip is paused and cost nothing when off. One instanced draw of camera-facing quads, sorted back to front,
   premultiplied alpha: glow particles add light, smoke particles cover.
   EMITTERS (an entry's fx: [...], fx.json for models built by the pipelines, or found automatically)
     { type: 'thruster', node, at, dir, r, len, color, core }   flame cone and hot core at a nozzle; knots and embers at full thrust; follows the clip's power curve, nothing at 0
     { type: 'smoke', node, at, dir, r, color, rate }          exhaust puffs that rise, grow and fade
     { type: 'muzzle', ... }                                    a burst on Fire: flash, sparks streaking out, a smoke puff
   at/dir are in the node's frame (default 'root'), r and len in metres. A model with a 'flash' bone (every weapon, the tank)
   gets a muzzle burst automatically when that bone pops out during a clip; its colour comes from entry.fxColor or the
   glow named in the model's description. Light > Effects switches all of it.
   BLOOM: a halo round every emissive light (emissive maps, glow parts, procedural glows). Light > Bloom. */
(() => {
  const H = window.LabHost; if (!H) return; const S = H.S, gl = H.gl; S.fx = S.fx ?? true;
  const VS = `#version 300 es
layout(location=0) in vec2 a_c; layout(location=1) in vec4 a_p; layout(location=2) in vec4 a_col; layout(location=3) in vec4 a_k;
uniform mat4 u_vp; uniform vec3 u_right, u_up, u_cam;
out vec2 v_uv; out vec4 v_col; flat out float v_kind; out float v_seed;
void main(){
  float c=cos(a_k.x), s=sin(a_k.x); vec2 q=vec2(c*a_c.x-s*a_c.y, s*a_c.x+c*a_c.y); vec3 w=a_p.xyz+(u_right*q.x+u_up*q.y)*a_p.w;
  v_uv=a_c; v_col=a_col; v_kind=a_k.y; v_seed=a_k.z; gl_Position=u_vp*vec4(w,1.0); }`;
  const FS = `#version 300 es
precision highp float; in vec2 v_uv; in vec4 v_col; flat in float v_kind; in float v_seed; out vec4 o;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
void main(){
  float r=length(v_uv); if(r>1.0) discard;
  if(v_kind<0.5){ float f=exp(-r*r*3.5)+exp(-r*r*28.0)*0.8; o=vec4(v_col.rgb*f*v_col.a,0.0); }
  else if(v_kind<1.5){ float n=vn(v_uv*2.6+v_seed*17.0)*0.6+vn(v_uv*5.3-v_seed*9.0)*0.4; float a=smoothstep(1.0,0.15,r+0.35*(n-0.5))*v_col.a; o=vec4(v_col.rgb*a,a); }
  else { float f=(1.0-smoothstep(0.0,1.0,abs(v_uv.x)))*(1.0-smoothstep(0.2,1.0,abs(v_uv.y))); o=vec4(v_col.rgb*f*v_col.a,0.0); }
}`;
  const prog = program(VS, FS);
  const quad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
  const vao = gl.createVertexArray(), qb = gl.createBuffer(), ib = gl.createBuffer(); const MAXP = 6000, STR = 12; let inst = new Float32Array(MAXP * STR);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  for (let a = 1; a <= 3; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, STR * 4, (a - 1) * 16); gl.vertexAttribDivisor(a, 1); }
  gl.bindVertexArray(null);
  // ---- helpers
  const fr = x => x - Math.floor(x), h1 = (i, k) => fr(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
  const xf = (M, p, w) => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12] * w, M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13] * w, M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14] * w];
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const COLORS = { cyan: [0.3, 0.9, 1], teal: [0.25, 1, 0.85], green: [0.35, 1, 0.4], 'toxic green': [0.6, 1, 0.2], lime: [0.6, 1, 0.2], red: [1, 0.2, 0.12], crimson: [1, 0.15, 0.2],
    orange: [1, 0.5, 0.12], amber: [1, 0.66, 0.2], yellow: [1, 0.85, 0.3], gold: [1, 0.75, 0.3], blue: [0.3, 0.55, 1], violet: [0.65, 0.35, 1], purple: [0.7, 0.3, 1], magenta: [1, 0.3, 0.9], pink: [1, 0.45, 0.7], white: [0.9, 0.95, 1] };
  const GUNFIRE = [1, 0.62, 0.25];
  function glowColor(e) {
    if (e.fxColor) return e.fxColor; const a = (e.about || '').toLowerCase(); const m = a.match(/([a-z]+(?: [a-z]+)?) glow/);
    if (m && !/\bno glow/.test(a)) { for (const k of Object.keys(COLORS).sort((x, y) => y.length - x.length)) if (m[1].includes(k)) return COLORS[k]; }
    return GUNFIRE;
  }
  // ---- emitters
  let FXJSON = {}; fetch('fx.json').then(r => r.ok ? r.json() : {}).then(j => { FXJSON = j || {}; }).catch(() => {});
  function setup(m) {
    const e = m.entry || {}, L = [];
    for (const f of (e.fx || FXJSON[e.id] || [])) L.push({ ...f });
    // one burst emitter per muzzle: bones flash, flash2, flash3 ...
    m.nodes.forEach((n, fl) => { if (!/^flash\d*$/.test(n.name || '') || e.muzzle === false) return; L.push({ type: 'muzzle', flash: fl, t0: Float32Array.from(m.nodes[fl].t), color: glowColor(e), bursts: [], lit: false, energy: !!(e.fxColor || /glow/.test(e.about || '') && !/no glow/.test(e.about || '')) }); });
    for (const f of L) { f.ni = Math.max(0, m.nodes.findIndex(n => n.name === (f.node || 'root'))); }
    m._fx = L; m._fxR = m.radius || 1;
  }
  function intensity(m) {
    const a = m.anims[S.anim.cur]; const n = a ? a.name : ''; if (a && a.power !== undefined) return H.clipCurve('power', 1);
    if (/cruise|launch|thrust|boost|climb|soar|fly|drive|barrel|bank|corner|stoop|dash/i.test(n)) return 1.6;
    if (/park|brake|power ?down|collapse/i.test(n)) return 0.35; return 0.85;
  }
  let N = 0; const parts = [];
  function put(p, size, col, a, kind, rot, seed) { if (N >= MAXP) return; parts.push([p[0], p[1], p[2], size, col[0], col[1], col[2], a, rot, kind, seed, 0]); N++; }
  function emit(m, f, eye) {
    const n = m.nodes[f.ni], W = n ? n.world : null, t = S.time, R = m._fxR;
    if (f.type === 'muzzle') {
      const fn = m.nodes[f.flash], A = S.anim, c0 = m.cur ? m.cur.t : null, k0 = f.flash * 3, d = c0 ? Math.hypot(c0[k0] - f.t0[0], c0[k0 + 1] - f.t0[1], c0[k0 + 2] - f.t0[2]) : 0, lit = d > 1e-4;
      if (lit && !f.lit) { const at = [fn.world[12], fn.world[13], fn.world[14]];
        const c = m.center || [0, 0, 0], ext = m.ext, ax = ext.indexOf(Math.max(...ext)); const dir = [0, 0, 0]; dir[ax] = Math.sign(at[ax] - c[ax]) || 1;
        const q = c0 && m.cur.r, i4 = f.flash * 4, r0 = m.rest && m.rest.r, moved = q && r0 && Math.abs(q[i4] * r0[i4] + q[i4 + 1] * r0[i4 + 1] + q[i4 + 2] * r0[i4 + 2] + q[i4 + 3] * r0[i4 + 3]) < 0.99999; if (moved) { const w = nrm([fn.world[8], fn.world[9], fn.world[10]]); dir[0] = w[0]; dir[1] = w[1]; dir[2] = w[2]; }   // a clip that turns the flash bone aims the burst along its +Z
        const sc = c0 ? m.cur.s[k0] : 1;   // and its scale sizes it
        const on = m.live && m.live.top, kc = on ? 'top' + on.k : A.cur, tc = on ? on.t : A.t; f.bursts.push({ clip: kc, t0: tc, at, dir, sc }); if (f.bursts.length > 8) f.bursts.shift(); const ac = m.anims[on ? on.k : A.cur]; if (ac && A.playing && H.playSound && /^(shot|zap|boom)$/.test(ac.sound || '') && tc > ac.soundAt + 0.05) H.playSound(ac.sound); }   // a burst: every round is heard
      f.lit = lit;
      for (const b of f.bursts) {
        const on = m.live && m.live.top, top = on && b.clip === 'top' + on.k; if (!top && b.clip !== S.anim.cur) continue; const age = (top ? on.t : S.anim.t) - b.t0; if (age < 0 || age > 1.4) continue;
        const r = R * 0.05 * (b.sc || 1), dir = b.dir, up = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s1 = nrm(crs(dir, up)), s2 = crs(s1, dir), col = f.color, hot = lerp3(col, [1, 1, 1], 0.55);
        if (age < 0.09) { const k = 1 - age / 0.09;                                    // flash: a bright core and petals along the bore
          put(b.at, r * 2.2 * (0.6 + k), hot, 1.6 * k, 0, 0, 1); for (let i = 0; i < 5; i++) { const g = (i + 1) / 5; put([b.at[0] + dir[0] * r * 2.4 * g, b.at[1] + dir[1] * r * 2.4 * g, b.at[2] + dir[2] * r * 2.4 * g], r * (1.5 - g) * (0.7 + k), col, 1.1 * k, 0, h1(i, 3) * 6, i); }
          for (let i = 0; i < 4; i++) { const a = i * 1.5708 + h1(i, 9); const p = [b.at[0] + (s1[0] * Math.cos(a) + s2[0] * Math.sin(a)) * r * 1.4 + dir[0] * r * 0.5, b.at[1] + (s1[1] * Math.cos(a) + s2[1] * Math.sin(a)) * r * 1.4 + dir[1] * r * 0.5, b.at[2] + (s1[2] * Math.cos(a) + s2[2] * Math.sin(a)) * r * 1.4 + dir[2] * r * 0.5]; put(p, r * 0.9 * k, col, 0.9 * k, 0, 0, i); } }
        for (let i = 0; i < 16; i++) { const life = 0.18 + 0.2 * h1(i, 1); if (age > life) continue; const g = age / life, sp = R * (b.sc || 1) * (1.2 + 1.6 * h1(i, 2)), a = h1(i, 4) * 6.283, cone = 0.35 * h1(i, 5);   // sparks
          const v = nrm([dir[0] + (s1[0] * Math.cos(a) + s2[0] * Math.sin(a)) * cone, dir[1] + (s1[1] * Math.cos(a) + s2[1] * Math.sin(a)) * cone, dir[2] + (s1[2] * Math.cos(a) + s2[2] * Math.sin(a)) * cone]);
          put([b.at[0] + v[0] * sp * age, b.at[1] + v[1] * sp * age - 2 * age * age, b.at[2] + v[2] * sp * age], r * 0.22 * (1 - g), f.energy ? hot : [1, 0.75, 0.35], 1.2 * (1 - g), 0, 0, i); }
        for (let i = 0; i < 7; i++) { const life = 0.8 + 0.5 * h1(i, 6), g = age / life; if (g > 1 || age < 0.03) continue;                                                           // smoke puff
          const sp = R * (b.sc || 1) * 0.35 * (0.4 + h1(i, 7)), a = h1(i, 8) * 6.283, k = 1 - Math.exp(-age * 4);
          const p = [b.at[0] + dir[0] * sp * k * 1.4 + (s1[0] * Math.cos(a) + s2[0] * Math.sin(a)) * r * 0.8 * k, b.at[1] + dir[1] * sp * k + r * 0.9 * age + (s1[1] * Math.cos(a) + s2[1] * Math.sin(a)) * r * 0.8 * k, b.at[2] + dir[2] * sp * k * 1.4 + (s1[2] * Math.cos(a) + s2[2] * Math.sin(a)) * r * 0.8 * k];
          const gr = f.energy ? lerp3(f.color, [0.5, 0.5, 0.55], 0.6) : [0.55, 0.53, 0.5]; put(p, r * (0.8 + 2.6 * g), gr, 0.38 * (1 - g) * Math.min(1, age * 20), f.energy ? 0 : 1, h1(i, 9) * 6, i * 0.37 + b.t0); }
      }
      return;
    }
    if (!W) return; const at = xf(W, f.at || [0, 0, 0], 1), dir = nrm(xf(W, f.dir || [0, 0, -1], 0));
    if (f.type === 'thruster') {
      const k = intensity(m) * (f.gain || 1), r = f.r || R * 0.05, len = (f.len || r * 6) * (0.55 + 0.45 * k), col = f.color || [1, 0.55, 0.18], core = f.core || lerp3(col, [1, 1, 1], 0.6);
      const up = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s1 = nrm(crs(dir, up)), s2 = crs(s1, dir), fl = 0.85 + 0.15 * Math.sin(t * 47 + at[0] * 13) * Math.sin(t * 31 + at[2] * 7);
      if (k < 0.03) return;                                                                                 // engines off
      put(at, r * 1.15 * fl, core, 0.95 * Math.min(k, 1.2), 0, 0, 0); put(at, r * 2.7, col, 0.22 * Math.min(k, 1.5), 0, 0, 0);
      const n = Math.round((14 + 10 * Math.min(k, 1.6)) * Math.min(3, Math.max(1, len / (r * 4))));        // long plumes get more particles so they stay continuous
      for (let i = 0; i < n; i++) { const life = 0.16 + 0.1 * h1(i, 1), g = fr(t / life + h1(i, 2)), a = h1(i, 3) * 6.283 + t * 3, j = r * 0.35 * h1(i, 4) * (1 - g);
        const p = [at[0] + dir[0] * len * g + (s1[0] * Math.cos(a) + s2[0] * Math.sin(a)) * j, at[1] + dir[1] * len * g + (s1[1] * Math.cos(a) + s2[1] * Math.sin(a)) * j, at[2] + dir[2] * len * g + (s1[2] * Math.cos(a) + s2[2] * Math.sin(a)) * j];
        put(p, r * (1.05 - 0.75 * g) * fl, g < 0.25 ? lerp3(core, col, g / 0.25) : lerp3(col, [col[0] * 0.5, col[1] * 0.25, col[2] * 0.4], (g - 0.25) / 0.75), 0.55 * (1 - g) * Math.min(k, 1.4), 0, a, i); }
      // full thrust: a train of bright knots standing in the plume, and embers thrown out of it that drift and die behind the ship
      const hot = Math.min(1, Math.max(0, (k - 0.75) / 0.7)); if (hot > 0) {
        for (let j = 0; j < 5; j++) { const d = len * (0.10 + 0.155 * j), q = (1 - j / 6) * hot * (0.85 + 0.15 * Math.sin(t * 63 + j * 2.1)); put([at[0] + dir[0] * d, at[1] + dir[1] * d, at[2] + dir[2] * d], r * (0.62 - 0.075 * j), lerp3(core, [1, 1, 1], 0.4), 0.75 * q, 0, 0, j); }
        const e = Math.round(16 * hot); for (let i = 0; i < e; i++) { const life = 0.45 + 0.5 * h1(i, 11), u = t / life + h1(i, 12), g = fr(u), s = Math.floor(u), a = h1(i, 13 + s % 7) * 6.283, out = r * (0.25 + 1.5 * h1(i, 14 + s % 5)) * g, d = len * (0.15 + (1.5 + h1(i, 15)) * g), w = r * 0.25 * Math.sin(t * 9 + i * 1.7) * g;
          put([at[0] + dir[0] * d + s1[0] * (Math.cos(a) * out + w) + s2[0] * Math.sin(a) * out, at[1] + dir[1] * d + s1[1] * (Math.cos(a) * out + w) + s2[1] * Math.sin(a) * out, at[2] + dir[2] * d + s1[2] * (Math.cos(a) * out + w) + s2[2] * Math.sin(a) * out], r * (0.10 + 0.09 * h1(i, 16)) * (1 - 0.6 * g), g < 0.35 ? core : col, 1.1 * (1 - g) * hot, 0, 0, i); } }
      return;
    }
    if (f.type === 'smoke') {
      const r = f.r || R * 0.03, col = f.color || [0.35, 0.34, 0.33], k = intensity(m), n = f.n || 12;
      for (let i = 0; i < n; i++) { const life = 1.6 + 1.2 * h1(i, 1), g = fr(t / life + h1(i, 2)), age = g * life, a = h1(i, 3) * 6.283;
        const v = R * 0.08 * (0.6 + k), p = [at[0] + dir[0] * v * age + Math.cos(a) * r * 1.5 * g, at[1] + dir[1] * v * age + R * 0.06 * age * age + r * 0.5 * g, at[2] + dir[2] * v * age + Math.sin(a) * r * 1.5 * g];
        put(p, r * (1 + 4 * g), col, 0.32 * (1 - g) * Math.min(1, g * 8) * Math.min(k, 1.2), 1, a, i * 0.71); }
    }
  }
  H.HOOKS.model.push(setup);
  H.HOOKS.draw.push(({ vp, eye, m }) => {
    if (!S.fx || !m || S.mode !== 'view') return; if (!m._fx) setup(m); if (!m._fx.length) return;
    if (!m.ext) m.ext = m.min && m.max ? [m.max[0] - m.min[0], m.max[1] - m.min[1], m.max[2] - m.min[2]] : [1, 1, 1];
    N = 0; parts.length = 0; for (const f of m._fx) emit(m, f, eye); if (!N) return;
    parts.sort((a, b) => ((b[0] - eye[0]) ** 2 + (b[1] - eye[1]) ** 2 + (b[2] - eye[2]) ** 2) - ((a[0] - eye[0]) ** 2 + (a[1] - eye[1]) ** 2 + (a[2] - eye[2]) ** 2));
    for (let i = 0; i < N; i++) inst.set(parts[i], i * STR);
    const c = S.cam, tg = c.target || m.center || [0, 0, 0], fwd = nrm([tg[0] - eye[0], tg[1] - eye[1], tg[2] - eye[2]]), right = nrm(crs(fwd, [0, 1, 0])), up = crs(right, fwd);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    prog.use(); prog.m('u_vp', vp); prog.v3('u_right', right); prog.v3('u_up', up); prog.v3('u_cam', eye);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, N * STR); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, N);
    gl.bindVertexArray(null); gl.depthMask(true); gl.disable(gl.BLEND);
  });
  // ---- bloom on emissive light: the model is drawn once more at half size with only its emissive term (everything else black,
  // so unlit parts still hide glow behind them), blurred twice at quarter size (narrow, then wide) and added over the frame.
  S.bloom = S.bloom ?? true; S.bloomK = S.bloomK ?? 1;
  const VQ = `#version 300 es
out vec2 v; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); v=p; gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;
  const FB = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D u_t; uniform vec2 u_d; uniform float u_k;
void main(){ vec3 c=texture(u_t,v).rgb*0.227; c+=(texture(u_t,v+u_d*1.385).rgb+texture(u_t,v-u_d*1.385).rgb)*0.316; c+=(texture(u_t,v+u_d*3.231).rgb+texture(u_t,v-u_d*3.231).rgb)*0.0703; o=vec4(c*u_k,1.0); }`;
  const blur = program(VQ, FB); const B = { w: 0, h: 0 };
  function target(w, h, depth) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let rb = null;
    if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
    return { t, f, rb, w, h }; }
  function sizeTargets() { const cv = gl.canvas, w = Math.max(2, cv.width >> 1), h = Math.max(2, cv.height >> 1); if (B.w === w && B.h === h) return;
    for (const k of ['a', 'b', 'c']) if (B[k]) { gl.deleteTexture(B[k].t); gl.deleteFramebuffer(B[k].f); if (B[k].rb) gl.deleteRenderbuffer(B[k].rb); }
    B.w = w; B.h = h; B.a = target(w, h, true); B.b = target(Math.max(1, w >> 1), Math.max(1, h >> 1)); B.c = target(Math.max(1, w >> 1), Math.max(1, h >> 1)); }
  function pass(src, dst, dx, dy, k) { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); const cv = gl.canvas; gl.viewport(0, 0, dst ? dst.w : cv.width, dst ? dst.h : cv.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); blur.i('u_t', 0); blur.v2('u_d', [dx / src.w, dy / src.h]); blur.f('u_k', k); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  H.HOOKS.draw.unshift(({ m }) => {
    if (!S.bloom || !m || S.mode !== 'view' || S.skin >= 5 || !(S.maps.emis > 0)) return;
    sizeTargets(); const M = P.main;
    gl.bindFramebuffer(gl.FRAMEBUFFER, B.a.f); gl.viewport(0, 0, B.a.w, B.a.h); gl.depthMask(true); gl.clearDepth(1); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    M.use(); M.f('u_emisOnly', 1); drawModel(M, 'opaque');
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); drawModel(M, 'blend'); gl.depthMask(true); gl.disable(gl.BLEND); M.f('u_emisOnly', 0);     // a pane adds its own light and lets the halo of a light behind it through
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(null); blur.use();
    pass(B.a, B.b, 1, 0, 1.6); pass(B.b, B.c, 0, 1, 1.6); pass(B.c, B.b, 2.2, 0, 1.3); pass(B.b, B.c, 0, 2.2, 1.3);      // thin light strips thin out when blurred, so each stage lifts them
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); pass(B.c, null, 0.6, 0, 0.75 * S.bloomK); pass(B.a, null, 1.2, 1.2, 0.3 * S.bloomK);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  });
  // ---- chips in Light, next to Reflections
  const refl = document.getElementById('refl');
  if (refl) for (const [id, label, key, tip] of [['bloomchip', 'Bloom', 'bloom', 'Glow halo round emissive lights'], ['fxchip', 'Effects', 'fx', 'Thrusters, exhaust and muzzle bursts']]) {
    const b = document.createElement('button'); b.className = 'chip'; b.id = id; b.textContent = label; b.title = tip; b.setAttribute('aria-pressed', String(!!S[key]));
    b.addEventListener('click', () => { S[key] = !S[key]; b.setAttribute('aria-pressed', String(!!S[key])); }); refl.after(b); }
  H.fx = { setup, COLORS, B };
})();
