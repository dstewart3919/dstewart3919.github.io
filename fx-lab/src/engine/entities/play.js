/* Predator Engine · entities · from new_effects67.js (split by system in v99).
   v180: every floating object carries the shared object flags (core/pe_objects.js): static if it neither turns nor bobs (then it is never updated again), else
   dynamic; collidable (physics passes through it when off); casts a shadow (the shadow passes skip it when off). The Floating objects settings can force them. */
class EntitySystem extends PESystem {
  static key = 'entities';
  static needs = ['terrain', 'water', 'player', 'planet', 'spatial', 'texcomp'];
  static uses = ['drawSort', 'groundContact', 'meshlets']; /* asked for when they are there */
  constructor() {
    super('entities', { label: 'Entities and scenes', file: 'entities/play.js', groups: [] });
    this.gm = null;
    this.ob = null;
    this.orb = null;
  }
  isOn(P) {
    return P.onObjects !== false;
  }
  /* the engine's old names go on working: they read and call through to this system */
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, { "gm": "gm", "ob": "ob", "orb": "orb" }, { "objSdf": "objSdf", "objBuild": "objBuild", "objUpdate": "objUpdate", "objDraw": "objDraw" });
    ObjFlags.kind('floating', { label: 'Floating objects', defaults: { static: false, collide: true, castShadow: true }, list: () => this.ob ? this.ob.list : [] });
  }
  /* signed distance from a point to a floating object; the outward normal is written to n */
  objSdf(o, x, y, z, n) {
    const dx = x - o.c[0], dy = y - o.c[1], dz = z - o.c[2], R = o.R, lx = R[0] * dx + R[3] * dy + R[6] * dz, ly = R[1] * dx + R[4] * dy + R[7] * dz, lz = R[2] * dx + R[5] * dy + R[8] * dz;
    let d, nx = 0, ny = 0, nz = 0;
    if (o.k === 0) {
      const l = Math.hypot(lx, ly, lz) || 1e-9;
      d = l - o.s;
      nx = lx / l;
      ny = ly / l;
      nz = lz / l;
    }
    else if (o.k === 1) {
      const qx = Math.abs(lx) - o.h[0], qy = Math.abs(ly) - o.h[1], qz = Math.abs(lz) - o.h[2], ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0), ol = Math.hypot(ox, oy, oz);
      if (ol > 0) {
        d = ol;
        nx = ox / ol * (lx < 0 ? -1 : 1);
        ny = oy / ol * (ly < 0 ? -1 : 1);
        nz = oz / ol * (lz < 0 ? -1 : 1);
      }
      else {
        d = Math.max(qx, qy, qz);
        if (qx >= qy && qx >= qz)
          nx = lx < 0 ? -1 : 1;
        else if (qy >= qz)
          ny = ly < 0 ? -1 : 1;
        else
          nz = lz < 0 ? -1 : 1;
      }
    }
    else {
      const rr = Math.hypot(lx, lz) || 1e-9, qx = rr - o.s, ql = Math.hypot(qx, ly) || 1e-9;
      d = ql - o.r;
      nx = lx / rr * qx / ql;
      ny = ly / ql;
      nz = lz / rr * qx / ql;
    }
    n[0] = R[0] * nx + R[1] * ny + R[2] * nz;
    n[1] = R[3] * nx + R[4] * ny + R[5] * nz;
    n[2] = R[6] * nx + R[7] * ny + R[8] * nz;
    return d;
  }
  /* ---------- floating objects ---------- */
  objBuild(P) {
    const S = this.R.terrain.size, k = S / 900, L = [], sp = this.R.player.playSpawnAt(), fx = -Math.sin(sp[3]), fz = -Math.cos(sp[3]), rx = Math.cos(sp[3]), rz = -Math.sin(sp[3]), gy = (x, z) => Math.max(this.R.terrain.heightAt(x, z), this.R.water.seaBase ? 0 : -1e9);
    const add = (kind, x, y, z, s, o = {}) => {
      const h = kind === 1 ? (o.h || [s, s, s]) : null, r = kind === 2 ? s * .22 : 0, br = kind === 0 ? s : kind === 1 ? Math.hypot(h[0], h[1], h[2]) : s + r;
      const mat = o.mat ?? GP_MATS[L.length % GP_MATS.length], c3 = o.col || GP_COL[L.length % GP_COL.length];
      L.push({ k: kind, x, y0: y, z, s, r, h, br, tilt: o.tilt || 0, w: o.w || 0, ph: o.ph || 0, bob: o.bob || 0, bw: o.bw || .5, col: [c3[0], c3[1], c3[2], mat + (o.glow || 0)], grid: o.tile || clamp(s * .9, 1.4, 34), mu: o.mu ?? .8, e: o.e ?? .2, c: [x, y, z], R: new Float32Array(9), vb: 0, mir: o.mir || 0, fx: !!o.fx });
      const rec = L[L.length - 1];
      rec.static = !(rec.w || rec.bob);
      ObjFlags.apply('floating', rec, P);
    }; /* the object flags: one that neither turns nor bobs is static */
    if (P.floaters) {
      /* three giants, each about a third of the island across */
      add(2, 600 * k, 186 * k, 40 * k, 150 * k, { tilt: Math.PI / 2, w: .05, col: [.95, .6, .3], mat: 18, tile: 30 * k });
      add(0, -170 * k, 330 * k, -540 * k, 120 * k, { w: .03, bob: 8 * k, bw: .15, col: [.55, .75, 1], mat: 15, tile: 34 * k, mir: .6 });
      add(1, -590 * k, 250 * k, 380 * k, 105 * k, { tilt: .62, w: .035, ph: .6, col: [.8, .6, .55], mat: 25, tile: 30 * k });
      /* a flight of slabs up from the start to a ring you can walk round as it turns */
      for (let i = 0; i < 6; i++) {
        const x = sp[0] + fx * (5 + i * 2.7) + rx * 2.2, z = sp[2] + fz * (5 + i * 2.7) + rz * 2.2;
        add(1, x, gy(x, z) + .7 + i * 1.05, z, 1.3, { h: [1.3, .18, 1.3], col: GP_COL[5], mat: 22, tile: 1.6 });
      }
      {
        const x = sp[0] + fx * 31 + rx * 2.2, z = sp[2] + fz * 31 + rz * 2.2;
        add(2, x, gy(sp[0] + fx * 18, sp[2] + fz * 18) + 6.6, z, 8, { w: .22, col: [.95, .85, .5], mat: 14, tile: 4, mir: .45 });
      }
      /* a bounce pad and a sheet of ice beside the start */
      {
        const x = sp[0] + rx * -7 + fx * 6, z = sp[2] + rz * -7 + fz * 6;
        add(1, x, gy(x, z) + .25, z, 2, { h: [2, .2, 2], col: [.95, .3, .6], mat: 20, tile: 2, e: .96 });
      }
      {
        const x = sp[0] + rx * -9 + fx * 16, z = sp[2] + rz * -9 + fz * 16;
        add(1, x, gy(x, z) + .2, z, 5, { h: [5, .15, 5], col: [.7, .9, 1], mat: 15, tile: 4, mu: .02, mir: .7 });
      }
      /* small things hanging in the air round the start and further off: targets to shoot, things to jump on */
      for (let q = 0; q < 14; q++) {
        const a = q * 2.399 + sp[3], d = 14 + q * 11, x = sp[0] + Math.cos(a) * d, z = sp[2] + Math.sin(a) * d, s = 1.1 + geH(q, 3, 11) * 2.6, kind = q % 3, y = gy(x, z) + s + 1.5 + geH(q, 5, 12) * 6;
        add(kind, x, y, z, s, { tilt: kind ? geH(q, 7, 13) * 1.4 : 0, w: (geH(q, 9, 14) - .5) * 1.2, ph: q, bob: .4 + geH(q, 2, 15) * .8, bw: .5 + geH(q, 4, 16), tile: clamp(s * .9, 1.4, 4) });
      }
      /* the effect sphere: a large ball that shows one surface effect at a time (see GE_ORBFX) */
      add(0, 150 * k, 150 * k, 235 * k, 52 * k, { w: .07, col: [.8, .85, .9], mat: 15, tile: 20 * k, mir: .5, fx: true });
      /* two of middle size, high over the island */
      add(0, sp[0] * .35, gy(sp[0] * .35, sp[2] * .35) + 46, sp[2] * .35, 13, { w: .1, bob: 2, bw: .3, col: GP_COL[3], mat: 4, tile: 9 });
      add(1, -sp[0] * .3, gy(-sp[0] * .3, 60 * k) + 60, 60 * k, 10, { tilt: .7, w: .15, ph: 1, col: GP_COL[4], mat: 18, tile: 8 });
    }
    for (const u of (this.G.userObjs || []))
      add(u.kind, u.x, gy(u.x, u.z) + u.height, u.z, u.s, u.o || {}); /* objects added through GE.addObject */
    this.orb = L.find(o => o.fx) || null;
    const n = L.length, B = new Float32Array(Math.max(1, n) * 6);
    const BR = this.R.planet.bendR || 0;
    L.forEach((o, i) => {
      const b = o.br + .5, rm = Math.hypot(o.x, o.z) + b, dp = BR ? rm * rm / (2 * BR) * 1.1 : 0;
      B.set([o.x - b, o.y0 - b - o.bob - dp, o.z - b, o.x + b, o.y0 + b + o.bob, o.z + b], i * 6);
    });
    this.R.spatial.set('object', B, n, L);
    this.ob = { list: L, B, ids: new Int32Array(n + 2) };
    this.objUpdate(this.R.core.time || 0);
    if (!this.gm) {
      /* One vertex buffer per shape, shared by every copy of it. Each copy is 16 floats in an instance buffer (centre + grid size, rotation as a quaternion, scale + lift, colour + glow),
         so all the spheres go out in one draw call, all the boxes in one, all the rings in one, all the shots in one. */
      const mk = (g, cap) => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const nv = g.P.length / 3, V = new Float32Array(nv * 6);
        for (let i = 0; i < nv; i++) {
          V[i * 6] = g.P[i * 3];
          V[i * 6 + 1] = g.P[i * 3 + 1];
          V[i * 6 + 2] = g.P[i * 3 + 2];
          V[i * 6 + 3] = g.N[i * 3];
          V[i * 6 + 4] = g.N[i * 3 + 1];
          V[i * 6 + 5] = g.N[i * 3 + 2];
        }
        const vb = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vb);
        gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
        const ia = new Float32Array(cap * 20), ib = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, ib);
        gl.bufferData(gl.ARRAY_BUFFER, ia.byteLength, gl.DYNAMIC_DRAW);
        for (let q = 0; q < 5; q++) {
          gl.enableVertexAttribArray(2 + q);
          gl.vertexAttribPointer(2 + q, 4, gl.FLOAT, false, 80, q * 16);
          gl.vertexAttribDivisor(2 + q, 1);
        }
        const big = nv > 65535, eb = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(g.I) : new Uint16Array(g.I), gl.STATIC_DRAW);
        gl.bindVertexArray(quadVAO);
        const ml = this.R.meshlets && g.I.length > 6000 ? this.R.meshlets.make({ name: 'object shape', pos: g.P, idx: g.I, ib: eb, short: !big }) : null; /* spheres and rings: only the side that faces the view */
        return { ml, vao, ib, ia, cap, n: 0, count: g.I.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
      };
      const cap = (() => {
        const P_ = [], N_ = [], I = [], nu = 24, nv = 8;
        for (let half = 0; half < 2; half++)
          for (let j = 0; j <= nv; j++)
            for (let i = 0; i <= nu; i++) {
              const t = (half + j / nv) * Math.PI / 2, a = i / nu * Math.PI * 2, n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
              N_.push(...n);
              P_.push(n[0] * GP_R, n[1] * GP_R + (half ? -GP_HALF : GP_HALF), n[2] * GP_R);
            }
        const rows = 2 * (nv + 1);
        for (let j = 0; j < rows - 1; j++)
          for (let i = 0; i < nu; i++) {
            const a = j * (nu + 1) + i, b = a + nu + 1;
            I.push(a, b, a + 1, a + 1, b, b + 1);
          }
        return { P: P_, N: N_, I };
      })();
      this.gm = { sph: mk(FXR.geo.sph(96, 64), 48), ball: mk(FXR.geo.sph(24, 16), GP_MAX + GP_DEBRIS_MAX), box: mk(FXR.geo.box(), 64), tor: mk(FXR.geo.torus(1, .22, 96, 28), 48), cap: mk(cap, 2) };
      const VS = `#version 300 es
        precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 iC; layout(location=3) in vec4 iQ; layout(location=4) in vec4 iS; layout(location=5) in vec4 iK; layout(location=6) in vec4 iE;
        uniform mat4 uVP; ${GE_BEND} out vec3 vW,vN,vL,vM; out vec4 vK; flat out vec4 vQ,vE; out float vG; vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
        void main(){ vec3 l=(aP+vec3(0.,iS.w,0.))*iS.xyz; vL=l; vM=normalize(aN/iS.xyz); vW=iC.xyz+rot(iQ,l); vN=rot(iQ,vM); vK=iK; vQ=iQ; vE=iE; vG=iC.w; gl_Position=uVP*vec4(geBend(vW),1.); }`;
      /* RULE FOR ROUND AND FREE-STANDING SHAPES: never wrap a texture round a sphere with latitude / longitude coordinates (it pinches at the poles and leaves a seam).
         A tileable material is laid on from three sides in the object's own space and the three are blended by which way the surface faces, so there is no seam, no pinch,
         and the texture turns with the object. Each side gets parallax (the lookup slides toward the eye by the material's height) and the material's normal map.
         vK.a = material layer + glow; a layer below zero keeps the plain measured grid (the pill). */
      this.R.core.programs.obj = geProgram(GE_HEAD + `in vec3 vW,vN,vL,vM; in vec4 vK; flat in vec4 vQ,vE; in float vG; layout(location=0) out vec4 o0; uniform sampler2DArray uMat,uMat2; uniform samplerCube uSkyCube; uniform float uPar,uNrm,uTexOn; uniform vec4 uLw; ${GE_COMMON} ${GE_GC_GLSL}
        vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
        vec3 gA; vec2 gNm; float gRo;
        void side(vec2 st,vec2 ve,float L,float w,float par){ vec2 dx=dFdx(st), dy=dFdy(st); if(par>0.) st+=ve*(textureGrad(uMat,vec3(st,L),dx,dy).a-.5)*par; vec4 a=textureGrad(uMat,vec3(st,L),dx,dy), m=textureGrad(uMat2,vec3(st,L),dx,dy); gA+=w*pow(a.rgb,vec3(2.2))*mix(1.,m.a,.6); gNm=(m.xy*2.-1.); gRo+=w*m.b; }
        void main(){ geGcDither(vW); vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; float lay=floor(vK.a+.001), glow=vK.a-lay; vec3 alb; float ro=.6;
          if(lay>=0.&&uTexOn>.5){ vec3 nl_=normalize(vM), w=pow(abs(nl_),vec3(5.)); w/=w.x+w.y+w.z; w=max(w-uLw.z,0.); w/=w.x+w.y+w.z; vec3 q=vL/vG, ve=rot(vec4(-vQ.xyz,vQ.w),-V), nn=nl_;   /* ve = direction to the eye in the object's space */
            float par=uPar*.035*(1.-smoothstep(30.,90.,dist/max(vG*.4,1.))); gA=vec3(0.); gRo=0.;
            if(w.x>0.){ side(q.zy,ve.zy/max(abs(ve.x),.35),lay,w.x,par); nn+=w.x*uNrm*vec3(0.,gNm.y,gNm.x); }
            if(w.y>0.){ side(q.xz,ve.xz/max(abs(ve.y),.35),lay,w.y,par); nn+=w.y*uNrm*vec3(gNm.x,0.,gNm.y); }
            if(w.z>0.){ side(q.xy,ve.xy/max(abs(ve.z),.35),lay,w.z,par); nn+=w.z*uNrm*vec3(gNm.x,gNm.y,0.); }
            alb=gA*mix(vec3(1.),vK.rgb*1.5,.5); ro=gRo; n=normalize(rot(vQ,normalize(nn))); }
          else { vec3 q=vL/vG, fw=fwidth(q), g=abs(fract(q)-.5); float far=clamp(max(fw.x,max(fw.y,fw.z))*2.,0.,1.), line=(1.-smoothstep(.0,1.5*max(fw.x,max(fw.y,fw.z))+.02,.5-max(g.x,max(g.y,g.z))))*(1.-far);
            float chk=mix(mod(floor(q.x)+floor(q.y)+floor(q.z),2.),.5,far); alb=vK.rgb*(.8+.2*chk)*(1.-.4*line); }
          alb=geGround(alb,vW);   /* v181: near the ground the object takes the ground's colour (rocks/ground_contact.js) */
          int ci; float sh=geShadow(vW,n,ci), nl=max(dot(n,uSunL),0.), spec=pow(max(dot(n,normalize(uSunL-V)),0.),mix(12.,120.,1.-ro))*(1.-ro)*.5*nl*sh, rim=pow(1.-max(dot(n,-V),0.),3.)*.12;
          vec3 c=alb*(uSunC*nl*sh+geSpot(vW,n)+mix(mix(uAmbG,uAmbS,n.y*.5+.5),textureLod(uSkyCube,n,6.).rgb*.9,.6))+uSunC*spec+uAmbS*rim*alb*2.+alb*glow; geGB(n,alb);   /* light from the whole sky (its blurriest cube level), so objects are not black against a dusk sky */
          /* mirror layer: the static sky cube map laid over the material. A rougher material reads a blurrier level of the cube; the layer is strongest at grazing angles */
          if(vE.x>0.){ vec3 R=reflect(V,n); float fr=.25+.75*pow(1.-max(dot(n,-V),0.),4.); c=mix(c,textureLod(uSkyCube,R,ro*5.).rgb*mix(vec3(1.),alb*3.,.35)+uSunC*pow(max(dot(R,uSunL),0.),300.)*4.*sh,clamp(vE.x*fr,0.,1.)); }
          o0=vec4(geFog(c*uExp,V,dist),min(dist,4.9e4)); }`, VS);
      this.R.core.programs.objD = geProgram(`#version 300 es
        precision highp float; out vec4 o; void main(){ o=vec4(0.); }`, VS);
    }
  }
  objUpdate(t) {
    const O = this.ob;
    if (!O)
      return;
    for (const o of O.list) {
      if (o.static && o.q)
        continue; /* static: placed once, never moved again */
      const a = o.ph + o.w * t, c = Math.cos(a), s = Math.sin(a), ct = Math.cos(o.tilt), st = Math.sin(o.tilt), R = o.R;
      R[0] = c;
      R[1] = s * st;
      R[2] = s * ct;
      R[3] = 0;
      R[4] = ct;
      R[5] = -st;
      R[6] = -s;
      R[7] = c * st;
      R[8] = c * ct;
      o.c[1] = o.y0 + o.bob * Math.sin(o.bw * t + o.ph);
      o.vb = o.bob * o.bw * Math.cos(o.bw * t + o.ph);
      const ch = Math.cos(a * .5), sh = Math.sin(a * .5), cx = Math.cos(o.tilt * .5), sx = Math.sin(o.tilt * .5), Q = o.q || (o.q = [0, 0, 0, 1]);
      Q[0] = ch * sx;
      Q[1] = sh * cx;
      Q[2] = -sh * sx;
      Q[3] = ch * cx;
    }
  }
  /* a big shape's copies one by one, each in clusters (renderer/pe_meshlets.js); false = not ready, too many copies or switched off: the instanced draw does it */
  objClusters(m, U, depth) {
    const Z = this.R.meshlets, A = m.ia, M = this.obM || (this.obM = new Float32Array(16)), bendR = depth ? 0 : this.R.planet && this.R.planet.bendR || 0;
    if (!Z || !m.ml || !m.ml.ready || m.n > 24)
      return false;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.ib);
    let ok = true;
    for (let i = 0; i < m.n && ok; i++) {
      const o = i * 20, x = A[o + 4], y = A[o + 5], z = A[o + 6], w = A[o + 7], sx = A[o + 8], sy = A[o + 9], sz = A[o + 10], up = A[o + 11] * sy;
      M[0] = (1 - 2 * (y * y + z * z)) * sx;
      M[1] = 2 * (x * y + w * z) * sx;
      M[2] = 2 * (x * z - w * y) * sx;
      M[4] = 2 * (x * y - w * z) * sy;
      M[5] = (1 - 2 * (x * x + z * z)) * sy;
      M[6] = 2 * (y * z + w * x) * sy;
      M[8] = 2 * (x * z + w * y) * sz;
      M[9] = 2 * (y * z - w * x) * sz;
      M[10] = (1 - 2 * (x * x + y * y)) * sz;
      M[12] = A[o] + (sy ? M[4] / sy : 0) * up;
      M[13] = A[o + 1] + (sy ? M[5] / sy : 0) * up;
      M[14] = A[o + 2] + (sy ? M[6] / sy : 0) * up;
      M[15] = 1;
      for (let q = 0; q < 5; q++)
        gl.vertexAttribPointer(2 + q, 4, gl.FLOAT, false, 80, i * 80 + q * 16);
      ok = Z.draw(m.ml, U.uVP, { M, bendR }) >= 0;
    }
    for (let q = 0; q < 5; q++)
      gl.vertexAttribPointer(2 + q, 4, gl.FLOAT, false, 80, q * 16);
    return ok;
  }
  objDraw(depth, U, pl) {
    const O = this.ob, Y = this.R.player.ply, G = this.gm;
    if (!O || !G)
      return;
    const balls = this.R.player.balls || [], pill = Y && Y.on && (depth || !Y.fp), n = this.R.spatial.frustum('object', pl, O.ids);
    if (!n && !balls.length && !pill)
      return;
    if (!depth && this.R.drawSort)
      this.R.drawSort.objects(O.ids, n, O.list); /* v185: each shape's instances near to far */
    for (const k in G)
      G[k].n = 0;
    const add = (m, c, q, sx, sy, sz, off, col, grid, mir) => {
      if (m.n >= m.cap)
        return;
      const A = m.ia, o = m.n++ * 20;
      A[o + 16] = mir || 0;
      A[o + 17] = A[o + 18] = A[o + 19] = 0;
      A[o] = c[0];
      A[o + 1] = c[1];
      A[o + 2] = c[2];
      A[o + 3] = grid;
      A[o + 4] = q[0];
      A[o + 5] = q[1];
      A[o + 6] = q[2];
      A[o + 7] = q[3];
      A[o + 8] = sx;
      A[o + 9] = sy;
      A[o + 10] = sz;
      A[o + 11] = off;
      A[o + 12] = col[0];
      A[o + 13] = col[1];
      A[o + 14] = col[2];
      A[o + 15] = col[3] ?? -1;
    };
    for (let q = 0; q < n; q++) {
      const o = O.list[O.ids[q]];
      if (o.fx && !depth && P_orbOn(this.G))
        continue;
      if (depth && o.castShadow === false)
        continue; /* the shadow passes skip non-casters */ /* the effect sphere is drawn by its own pass */
      if (o.k === 0)
        add(G.sph, o.c, o.q, 2 * o.s, 2 * o.s, 2 * o.s, -.5, o.col, o.grid, o.mir);
      else if (o.k === 1)
        add(G.box, o.c, o.q, 2 * o.h[0], 2 * o.h[1], 2 * o.h[2], -.5, o.col, o.grid, o.mir);
      else
        add(G.tor, o.c, o.q, o.s, o.s, o.s, 0, o.col, o.grid, o.mir);
    }
    for (const b of balls)
      if (b.hs)
        add(G.box, b.p, b.q, 2 * b.hs[0], 2 * b.hs[1], 2 * b.hs[2], -.5, b.col, Math.max(b.r * 1.6, .5));
      else
        add(G.ball, b.p, b.q, 2 * b.r, 2 * b.r, 2 * b.r, -.5, b.col, Math.max(b.r * 1.6, .5)); /* crater debris: boxes */
    if (pill) {
      const s = Math.sin(Y.yaw), c = Math.cos(Y.yaw), Q = Y.Q || (Y.Q = [0, 0, 0, 1]);
      Q[1] = Math.sin(Y.yaw * .5);
      Q[3] = Math.cos(Y.yaw * .5);
      add(G.cap, Y.pos, Q, 1, 1, 1, 0, [1, .48, .1, -1], .4);
      if (!depth)
        add(G.box, [Y.pos[0] - s * (GP_R - .02), Y.pos[1] + .22, Y.pos[2] - c * (GP_R - .02)], Q, .4, .16, .1, -.5, [.05, .06, .08, -1], 9);
    } /* a dark visor shows which way the pill faces */
    const pr = depth ? this.R.core.programs.objD : this.R.core.programs.obj;
    geUse(pr, depth || !this.R.groundContact ? U : { ...U, ...this.R.groundContact.u(U, 'objects') });
    if (!depth) {
      const on = !!(this.R.texcomp.matT && this.R.texcomp.matT2);
      if (on) {
        gl.activeTexture(gl.TEXTURE14);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.R.texcomp.matT);
        gl.uniform1i(pr.u.uMat, 14);
        gl.activeTexture(gl.TEXTURE13);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.R.texcomp.matT2);
        gl.uniform1i(pr.u.uMat2, 13);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.uniform1f(pr.u.uTexOn, on ? 1 : 0);
      FXR.refl.bindCube(pr, 'uSkyCube', this.R.core.skyState.tex, 24);
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    let calls = 0;
    for (const k in G) {
      const m = G[k];
      if (!m.n)
        continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.ib);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.ia, 0, m.n * 20);
      gl.bindVertexArray(m.vao);
      if (!this.objClusters(m, U, depth))
        gl.drawElementsInstanced(gl.TRIANGLES, m.count, m.type, 0, m.n);
      calls++;
    }
    gl.bindVertexArray(quadVAO);
    if (!depth) {
      O.drawn = n;
      O.calls = calls;
      O.inst = n + balls.length + (pill ? 2 : 0);
    }
  }
}
Predator.forward('entities', { "objSdf": "objSdf", "objBuild": "objBuild", "objUpdate": "objUpdate", "objDraw": "objDraw" }); /* the engine's old method names, usable from load (see Predator.forward) */
