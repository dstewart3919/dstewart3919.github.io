/* =====================================================================
   Predator Engine · lighting · street lamps along the roads (lighting/street_lamps.js): class StreetLamps (Lamps). v144.
   A light defined by its model: each lamp post knows its own light (colour, reach, height), so placing the post places the light. Posts stand along the
   asphalt roads every streetLampSpace metres, on alternate sides, facing the road. At dusk they switch on one by one (each has its own threshold), with a
   short warm-up; by day they are dark. Only the lamps nearest the camera give light (the light manager, lighting/pe_lights.js, decides forward or deferred
   and adds their glows to the reflections); every post is drawn.
   v181: the lamps never move, so they are 'both' by default: every lit lamp is baked into the light map (lighting/pe_lightmap.js; ground, plants, rocks,
   with the land's shadows) and the nearest 16 stay real-time for the car, the player and objects (setting lightModes can force baked or real-time).
   The posts are one instanced draw of three boxes (pole, arm, head) built in the vertex shader from gl_VertexID, written into the deferred layers like the
   rest of the solid world. Settings: streetLamps, streetLampSpace, streetLampPower. Debug box: the light shafts and spot lights box does not touch them;
   the Rocks and props box does.
   ===================================================================== */
const GESL_VS = `#version 300 es
  precision highp float; precision highp int; uniform mat4 uVP; layout(location=0) in vec4 aP; layout(location=1) in vec4 aD; ${GE_BEND}
  out vec3 vP; out vec3 vN; out float vE;
  const vec3 C[8]=vec3[8](vec3(-1,-1,-1),vec3(1,-1,-1),vec3(1,1,-1),vec3(-1,1,-1),vec3(-1,-1,1),vec3(1,-1,1),vec3(1,1,1),vec3(-1,1,1));
  const int I[36]=int[36](0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 3,7,6,3,6,2, 0,4,7,0,7,3, 1,2,6,1,6,5);
  const vec3 N[6]=vec3[6](vec3(0,0,-1),vec3(0,0,1),vec3(0,-1,0),vec3(0,1,0),vec3(-1,0,0),vec3(1,0,0));
  void main(){ int b=gl_VertexID/36, k=gl_VertexID-b*36; vec3 c, h;
    if(b==0){ c=vec3(0.,2.5,0.); h=vec3(.07,2.5,.07); } else if(b==1){ c=vec3(.75,4.95,0.); h=vec3(.75,.045,.045); } else { c=vec3(1.4,4.86,0.); h=vec3(.3,.08,.15); }
    vec3 l=c+C[I[k]]*h, n=N[k/6], d=vec3(aD.x,0.,aD.y), s=vec3(-aD.y,0.,aD.x);
    vec3 w=aP.xyz+d*l.x+vec3(0.,l.y,0.)+s*l.z; vP=w; vN=d*n.x+vec3(0.,n.y,0.)+s*n.z; vE=b==2&&n.y<-.5?aP.w:0.;   /* the head's underside is the bulb */
    gl_Position=uVP*vec4(geBend(w),1.); }`;
const GESL_FS = () => GE_HEAD + `in vec3 vP; in vec3 vN; in float vE; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_EMIT_GLSL} uniform vec3 uLampC;
  void main(){ float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist, n=normalize(vN); int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.);
    vec3 alb=vec3(.06,.065,.07); vec3 H=normalize(uSunL-V); vec3 c=alb*(uSunC*nl*sh+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*pow(max(dot(n,H),0.),60.)*.15*sh+uLampC*vE;
    geGB(n,alb); o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); geEm(geFog(uLampC*vE*uExp,V,dist)-geFog(vec3(0.),V,dist),1.); }`;
class StreetLamps extends PESystem {
  static key = 'streetLamps';
  static needs = ['lights', 'terrain', 'water', 'frame', 'lighting'];
  static uses = ['propsMap', 'log', 'commands']; /* asked for when they are there */
  constructor() {
    super('lighting.streetLamps', { label: 'Street lamps along the roads (switch on at dusk)', file: 'lighting/street_lamps.js', groups: ['Light shafts and spot lights'], isOn: P => P.streetLamps !== false });
    this.list = [];
    this.sig = '';
    this.vb = null;
    this.vao = null;
    this.n = 0;
    this.prog = null;
    this.failed = '';
    this.data = null;
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.step('lighting.streetLamps', 'street lamps: place along the roads, switch on at dusk', function (dt, t, P) {
      S.update(this, P, dt);
    }, 107);
    Predator.define({ passStreetLamps(X) {
        S.draw(this, X);
      } });
    Predator.pass({ fn: 'passStreetLamps', sys: 'lighting.streetLamps', label: 'street lamps', reads: 'P g geoOn VP U', makes: '', at: 100.6 });
    R.commands.on('streetLamps', () => ({ posts: this.list.length, lit: this.list.filter(l => l.on > .5).length }), 'how many street lamps stand and how many are lit');
  }
  /* posts every `space` metres along each asphalt road and paved path (types 0 and 2), alternate sides, facing the road */
  place(G, P) {
    const out = [], sp = Math.max(12, P.streetLampSpace ?? 35);
    let side = 1, i = 0;
    for (const r of this.R.terrain.roads || []) {
      if (r.type !== 0 && r.type !== 2)
        continue; /* asphalt roads and paved paths */
      const p = r.pts, n = r.n, off = r.w / 2 + 1.1;
      let acc = sp * .5;
      for (let k = 1; k < n; k++) {
        const ax = p[k * 3 - 3], az = p[k * 3 - 2], bx = p[k * 3], bz = p[k * 3 + 1], L = Math.hypot(bx - ax, bz - az);
        if (L < 1e-3)
          continue;
        const tx = (bx - ax) / L, tz = (bz - az) / L;
        while (acc <= L) {
          const x = ax + tx * acc + (-tz) * off * side, z = az + tz * acc + tx * off * side, h = this.R.terrain.heightAt(x, z);
          if (!(this.R.water.seaBase && h < .4))
            out.push({ p: [x, h - .05, z], d: [tz * side, -tx * side], th: .02 + .1 * ((Math.sin(++i * 12.9898) * 43758.5453) % 1 + 1) % 1, on: 0 }); /* d points from the post over the road */
          side = -side;
          acc += sp;
        }
        acc -= L;
      }
    }
    if (this.R.propsMap)
      this.R.propsMap.addLamps(G, P, out); /* v181: lamps painted on the props map, and the object flags of every post (props/props_map.js) */
    return out;
  }
  update(G, P, dt) {
    const on = P.streetLamps !== false && P.onProps !== false && !!this.R.terrain.roads;
    if (!on) {
      if (this.list.length) {
        this.list = [];
        this.n = 0;
      }
      this.R.lights.put('streetLamps', null);
      this.R.lights.bakeLights('streetLamps', null);
      return;
    }
    const sig = (this.R.terrain.roads.length) + '|' + this.R.terrain.roads.map(r => r.n + ':' + r.type + ':' + (r.pts[0] | 0)).join(',') + '|' + (P.streetLampSpace ?? 35) + '|' + (this.R.terrain.heightAt(0, 0) | 0);
    if (sig !== this.sig) {
      this.sig = sig;
      this.list = this.place(G, P);
      this.upload();
    }
    const el = this.R.frame.sunEl ?? 1, k = Math.min(1, (dt || .016) * 1.5);
    for (const l of this.list)
      l.on += ((el < l.th ? 1 : 0) - l.on) * k;
    /* the nearest lit lamps give light */
    const e = this.R.frame.eye || [0, 0, 0], pw = (P.streetLampPower ?? 1) * (P.lampPower ?? 1) * 70, lit = [];
    for (const l of this.list) {
      if (l.on < .02)
        continue;
      const d = Math.hypot(l.p[0] - e[0], l.p[2] - e[2]);
      if (d < 260)
        lit.push([d, l]);
    }
    lit.sort((a, b) => a[0] - b[0]);
    const M = this.R.lights, bake = M.bakeOf({ static: true, bake: 'both' });
    M.bakeLights('streetLamps', bake === 'realtime' ? null : this.list.filter(l => l.on >= .03).map(l => {
      const o = l.on > .97 ? 1 : Math.round(l.on * 8) / 8;
      return { p: [l.p[0] + l.d[0] * 1.4, l.p[1] + 4.6, l.p[2] + l.d[1] * 1.4], c: [pw * o, pw * .78 * o, pw * .5 * o], r: 20 };
    })); /* warm-up in eighths, so the map rebakes a few times per lamp, not every frame */
    this.R.lights.put('streetLamps', lit.slice(0, 16).map(([, l]) => ({ type: 'point', mode: 'auto', static: true, bake: 'both', p: [l.p[0] + l.d[0] * 1.4, l.p[1] + 4.6, l.p[2] + l.d[1] * 1.4], c: [pw * l.on, pw * .78 * l.on, pw * .5 * l.on], r: 20, sprite: .4 })));
    if (this.data) {
      for (let i = 0; i < this.list.length; i++)
        this.data[i * 8 + 3] = this.list[i].on;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data);
    }
  }
  upload() {
    const n = this.list.length;
    this.n = n;
    if (!n)
      return;
    const D = this.data = new Float32Array(n * 8);
    this.list.forEach((l, i) => D.set([l.p[0], l.p[1], l.p[2], l.on, l.d[0], l.d[1], 0, 0], i * 8));
    if (!this.vao) {
      this.vao = gl.createVertexArray();
      this.vb = gl.createBuffer();
    }
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferData(gl.ARRAY_BUFFER, D, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
  }
  draw(G, X) {
    const { P, g, geoOn, VP, U } = X;
    if (!this.n || !geoOn || !g || P.streetLamps === false || P.onProps === false)
      return;
    if (!this.prog && !this.failed) {
      try {
        this.prog = geProgram(GESL_FS(), GESL_VS);
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 500);
        if (this.R.log)
          this.R.log.add('street lamp shader', this.failed);
      }
    }
    if (!this.prog)
      return;
    const pw = (P.streetLampPower ?? 1) * 6;
    target(g);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    geUse(this.prog, { ...U, uVP: VP, uLampC: [pw, pw * .8, pw * .52] });
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 108, this.n);
    gl.bindVertexArray(quadVAO);
    if (this.R.lighting.pm)
      this.R.lighting.pm('street lamps');
  }
}
