/* =====================================================================
   Predator Engine · volcano · steam, gas and spatter (volcano/lava_steam.js): class VolcSteam. From the volcano-lavaflow-ocean demo. v198.
   Steam puffs rise where the simulation says hot rock meets the sea; gas drifts from the crater; glowing clots are thrown from the vent and, in bursts, from the
   shoreline (a wave shutting over hot lava). All of it is one particle list on the CPU (a few hundred), sent as one instanced buffer a frame.
   Puffs: soft discs broken up by the lava's noise texture, lit by the sun and sky, and from below by the lava they came from; faded where they meet the ground.
   Clots: short streaks along their path, cooling from yellow to black as they fly; the ones that reach the ground go out.
   ===================================================================== */
const VS_VS = () => `#version 300 es
  precision highp float; precision highp int; uniform mat4 uVP; uniform vec3 uCR,uCU,uCamF,uEye; uniform float uKind; ${GE_BEND}
  layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; layout(location=2) in vec4 aV; out vec2 vQ; out vec3 vP; out vec4 vA; flat out float vS;
  /* aP: position, size   aQ: opacity, heat, turn, seed   aV: velocity, kind */
  void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vQ=c; vA=aQ; vS=aP.w; vec3 w;
    if(uKind<.5){ float s=sin(aQ.z), k=cos(aQ.z); vec2 r=mat2(k,s,-s,k)*c; w=aP.xyz+(uCR*r.x+uCU*r.y)*aP.w; vQ=r; }
    else { vec3 d=aV.xyz-uCamF*dot(aV.xyz,uCamF); float l=length(d); d=l>.01?d/l:uCU; vec3 e=normalize(cross(d,uCamF)); float px=max(aP.w,.0011*distance(aP.xyz,uEye)); w=aP.xyz+d*c.y*(px+min(l,18.)*.022)+e*c.x*px; }
    vP=w; gl_Position=uVP*vec4(geBend(w),1.); }`;
const VS_FS = () => GE_HEAD + `in vec2 vQ; in vec3 vP; in vec4 vA; flat in float vS; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_LAVA_COL}
  uniform sampler2D uT1,uDep,uAirW; uniform vec4 uGrid; uniform float uKind,uGlow;
  void main(){ float r=length(vQ), dist=length(vP-uEye); vec3 V=(vP-uEye)/dist;
    if(uKind>.5){ if(r>1.) discard; float k=1.-smoothstep(.35,1.,r); o0=vec4(geFog(lavaCol(vA.y)*uGlow*1.3*uExp,V,dist)*k,k)*vA.x; return; }
    if(r>1.) discard;
    vec2 q=vQ*.16+vec2(vA.w*7.31,vA.w*3.7), dr=vec2(uTime*.012,-uTime*.02); float n=texture(uT1,q+dr).b, m=texture(uT1,q*2.7-dr*1.6).a;
    float d=1.-r+(n-.5)*1.15+(m-.5)*.5, a=smoothstep(.12,.75,d)*(1.-smoothstep(.72,1.,r))*vA.x; if(a<.004) discard;
    float sd=texelFetch(uDep,ivec2(gl_FragCoord.xy),0).a; a*=clamp((sd-dist)/(vS*.55),0.,1.)*smoothstep(-.1,.8+vS*.12,vP.y);
    vec3 N=normalize(uCR*(vQ.x+(n-.5)*1.4)+uCU*(vQ.y+(m-.5)*1.4)-uCamF*sqrt(max(1.05-r*r,.05)));
    float dl=dot(N,uSunL)*.5+.5, back=pow(max(dot(V,uSunL),0.),6.); vec3 c=uSunC*(.10+.42*dl*dl+.7*back*(1.-a))+mix(uAmbG,uAmbS,N.y*.5+.5)*.95;
    c*=mix(vec3(.93,.95,.97),vec3(.62,.56,.5),step(1.5,vA.w)); c+=vec3(1.,.27,.05)*vA.y*uGlow*(.55-.45*N.y);   /* lava light from below */
    vec2 g=(vP.xz-uGrid.xy)/uGrid.z; vec2 w=texture(uAirW,g).xy*uGrid.w; c+=vec3(1.,.25,.04)*uGlow*1.5*min(w.x,.8)*exp(-max(vP.y-w.y/max(w.x,1e-4),0.)/22.)*(.7-.5*N.y);   /* and from the flow it stands over */
    o0=vec4(geFog(c*uExp,V,dist)*a,a); }`;
class VolcSteam {
  constructor(max) {
    this.max = max;
    this.maxE = Math.round(max * .8);
    this.A = [];
    this.E = [];
    this.em = [];
    this.tot = 0;
    this.acc = [0, 0, 0];
    this.burst = 2;
    this.prog = geProgram(VS_FS(), VS_VS());
    this.vb = gl.createBuffer();
    this.buf = new Float32Array((this.max + this.maxE) * 12);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    this.ptr(0);
  }
  ptr(first) {
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    for (let i = 0; i < 3; i++)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, first * 48 + i * 16);
  }
  clear() {
    this.A = [];
    this.E = [];
    this.em = [];
    this.tot = 0;
  }
  /* list: [{x,y,z,w}] where it steams, w = how hard */
  sources(list) {
    this.em = list;
    this.tot = list.reduce((a, e) => a + e.w, 0);
  }
  pick() {
    let r = Math.random() * this.tot;
    for (const e of this.em)
      if ((r -= e.w) <= 0)
        return e;
    return this.em[0];
  }
  puff(x, y, z, o) {
    if (this.A.length < this.max)
      this.A.push({ x, y, z, vx: 0, vy: 0, vz: 0, age: 0, life: 7, s0: 1.6, s1: 13, a: .5, heat: .5, rot: Math.random() * 6.28, sp: (Math.random() - .5) * .25, seed: Math.random(), ...o });
  }
  clot(x, y, z, vx, vy, vz, s, life) {
    if (this.E.length < this.maxE)
      this.E.push({ x, y, z, vx, vy, vz, s, age: 0, life });
  }
  /* o: {wind:[x,z] m/s, vent:[x,y,z], power, steam, ground(x,z), eye} */
  step(dt, o) {
    if (!(dt > 0))
      return;
    const R = Math.random, rate = this.tot > .02 ? Math.min(this.max / 8, 4 + this.tot * 1.1) * o.steam : 0;
    for (this.acc[0] += rate * dt; this.acc[0] >= 1; this.acc[0]--) {
      const e = this.pick(), k = Math.min(1, .35 + e.w * .12);
      this.puff(e.x + (R() - .5) * 9, Math.max(e.y, 0) + .5 + R(), e.z + (R() - .5) * 9, { vx: (R() - .5) * 2, vy: 2.6 + R() * 2.6 + k * 1.5, vz: (R() - .5) * 2, life: 5.5 + R() * 4.5, s0: 1.3 + R() * 1.4, s1: 7 + 7 * k + R() * 4, a: .2 + .22 * k, heat: .5 * k + .1 });
    }
    /* gas from the crater */
    for (this.acc[1] += (o.power > .02 ? 3.2 : 1) * o.steam * dt; this.acc[1] >= 1; this.acc[1]--)
      this.puff(o.vent[0] + (R() - .5) * 18, o.vent[1] + 1.5, o.vent[2] + (R() - .5) * 18, { vx: 0, vy: 4 + R() * 3, vz: 0, life: 9 + R() * 5, s0: 4, s1: 22 + R() * 10, a: .2, heat: .85 * Math.min(o.power, 1.4), seed: 1.5 + R() * .49 });
    /* the fountain in the vent, pulsing */
    const pw = o.power * (.45 + .55 * Math.max(0, Math.sin(this.t = (this.t || 0) + dt * 1.7) * .6 + Math.sin(this.t * .37) * .6));
    for (this.acc[2] += 55 * pw * dt; this.acc[2] >= 1; this.acc[2]--) {
      const a = R() * 6.28, h = R() * R() * 4.6, v = 8 + R() * 11 * Math.min(2.4, .5 + pw);
      this.clot(o.vent[0] + Math.cos(a) * 2, o.vent[1] + .5, o.vent[2] + Math.sin(a) * 2, Math.cos(a) * h, v, Math.sin(a) * h, .14 + R() * R() * .42, 3.4 + R() * 2);
    }
    /* a wave shuts over hot rock: a burst */
    if ((this.burst -= dt) < 0 && this.tot > 1.5) {
      this.burst = .9 + R() * 3.4 / Math.min(2.5, .5 + this.tot * .08);
      const e = this.pick(), n = 10 + R() * 22 | 0, f = .6 + R() * .8;
      for (let i = 0; i < n; i++) {
        const a = R() * 6.28, h = 1 + R() * 5;
        this.clot(e.x, Math.max(e.y, 0) + .4, e.z, Math.cos(a) * h * f, (6 + R() * 9) * f, Math.sin(a) * h * f + 1.5, .08 + R() * R() * .26, 1.6 + R() * 1.5);
      }
      for (let i = 0; i < 5; i++)
        this.puff(e.x + (R() - .5) * 4, Math.max(e.y, 0) + 1, e.z + (R() - .5) * 4, { vx: (R() - .5) * 5, vy: 7 + R() * 5, vz: (R() - .5) * 5, life: 4 + R() * 3, s0: 2, s1: 13 + R() * 6, a: .5, heat: .8 });
    }
    const W = o.wind;
    for (const p of this.A) {
      const k = Math.min(1, dt * .55), up = Math.max(p.vy, .9 + 1.4 * (1 - p.age / p.life));
      p.age += dt;
      p.vx += (W[0] * Math.min(1, .35 + p.y * .03) - p.vx) * k;
      p.vz += (W[1] * Math.min(1, .35 + p.y * .03) - p.vz) * k;
      p.vy = up + (1.3 - up) * k * .8;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.sp * dt;
    }
    for (const p of this.E) {
      p.age += dt;
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.vy < 0 && p.y < Math.max(o.ground(p.x, p.z), 0))
        p.age = 1e9;
    }
    this.A = this.A.filter(p => p.age < p.life);
    this.E = this.E.filter(p => p.age < p.life);
  }
  draw(X, U, tex, glow) {
    const n = this.A.length, m = this.E.length, B = this.buf, e = X.eye;
    if (!n && !m)
      return;
    for (const p of this.A)
      p.d = (p.x - e[0]) * X.cam.f[0] + (p.y - e[1]) * X.cam.f[1] + (p.z - e[2]) * X.cam.f[2];
    this.A.sort((a, b) => b.d - a.d);
    let k = 0;
    for (const p of this.A) {
      const t = p.age / p.life, s = p.s0 + (p.s1 - p.s0) * (1 - Math.pow(1 - t, 1.8)), a = p.a * Math.min(1, t * 9) * Math.pow(1 - t, 1.25) * Math.min(1, Math.max(0, (p.d - 1) / 6));
      B.set([p.x, p.y, p.z, s, a, p.heat * Math.pow(1 - t, 3), p.rot, p.seed, p.vx, p.vy, p.vz, 0], k++ * 12);
    }
    for (const p of this.E)
      B.set([p.x, p.y, p.z, p.s, Math.min(1, (p.life - p.age) * 2.5), Math.max(.3, 1.02 - p.age / p.life * .72), 0, 0, p.vx, p.vy, p.vz, 1], k++ * 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.subarray(0, k * 12));
    const F = X.buf.fin;
    target(F);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); /* the distance kept in alpha stays */
    const u = { ...U, uT1: { tex }, uDep: { tex: X.buf.scene.T[0].tex }, uGlow: glow };
    for (const [kind, first, cnt] of [[1, n, m], [0, 0, n]]) {
      if (!cnt)
        continue;
      this.ptr(first);
      geUse(this.prog, { ...u, uKind: kind });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cnt);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(quadVAO);
  }
}
