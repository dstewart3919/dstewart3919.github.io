/* Predator Engine · player · from new_effects67.js (split by system in v99) */
/* ground grip by texture layer: glacier ice slides, snow and swamp drag a little */
Predator.part('player', { fields: ["_md", "balls", "camUp", "gIdx", "obSig", "ply", "ptime", "rt"], methods: {
    /* index buffers for the grid, one per spacing (1, 2, 4, 8, 16 cells): each bucket's (16/s + 1)^2 points are numbered in turn, the same way GE_GRID reads gl_VertexID */
    gridIdx() {
      if (this.gIdx)
        return this.gIdx;
      const out = [];
      for (let L = 0; L < 5; L++) {
        const CS = 16 >> L, V = CS + 1, per = CS * CS * 6, I = new Uint32Array(256 * per);
        let k = 0;
        for (let b = 0; b < 256; b++) {
          const o = b * V * V;
          for (let j = 0; j < CS; j++)
            for (let i = 0; i < CS; i++) {
              const a = o + j * V + i;
              I[k++] = a;
              I[k++] = a + 1;
              I[k++] = a + V + 1;
              I[k++] = a;
              I[k++] = a + V + 1;
              I[k++] = a + V;
            }
        }
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
        out.push({ vao, per });
      }
      gl.bindVertexArray(emptyVAO);
      return this.gIdx = out;
    },
    /* draw the grid for the flagged buckets: runs of visible buckets go out as one call each, and a run carries on over a gap of a few hidden buckets (their triangles are
       clipped away, which costs less than another call). With detail levels (lv, and the program P whose uStride is set per level) each level is its own set of runs,
       and a run never spans a visible bucket of another level. Returns the triangles sent. */
    gridDraw(stride, vis, wetOnly, P, lv) {
      const K = this.R.terrain.bk, wet = K.wet, all = !wetOnly || this.R.water.live, gap = wetOnly ? 1 : 3, F = K.rf || (K.rf = new Int32Array(256)), C = K.rc || (K.rc = new Int32Array(256)), G = this.G.gridIdx();
      const md = this._md === undefined ? (this._md = gl.getExtension('WEBGL_multi_draw') || null) : this._md, L0 = Math.round(Math.log2(stride)), on = c => vis[c] && (all || wet[c]);
      let n = 0, tris = 0;
      for (let L = 0; L < 5; L++) {
        if (lv ? false : L !== L0)
          continue;
        const per = G[L].per;
        let a = -1, last = -1, nr = 0;
        for (let c = 0; c < 256; c++) {
          if (!on(c) || (lv && lv[c] !== L))
            continue;
          n++;
          if (a >= 0) {
            let br = c - last - 1 > gap;
            if (!br && lv)
              for (let q = last + 1; q < c; q++)
                if (on(q)) {
                  br = true;
                  break;
                }
            if (br) {
              F[nr] = a * per * 4;
              C[nr++] = (last + 1 - a) * per;
              a = -1;
            }
          }
          if (a < 0)
            a = c;
          last = c;
        }
        if (a >= 0) {
          F[nr] = a * per * 4;
          C[nr++] = (last + 1 - a) * per;
        }
        if (!nr)
          continue;
        if (lv && P) {
          const s = 1 << L, u = P.u;
          gl.uniform1i(u.uStride, s);
          if (u.__c)
            u.__c.uStride = s;
        }
        gl.bindVertexArray(G[L].vao);
        for (let r = 0; r < nr; r++)
          tris += C[r] / 3;
        if (md && nr > 1) {
          md.multiDrawElementsWEBGL(gl.TRIANGLES, C, 0, gl.UNSIGNED_INT, F, 0, nr);
          K.draws++;
          if (gl.__ge) {
            gl.__ge.c++;
            for (let r = 0; r < nr; r++)
              gl.__ge.t += C[r] / 3;
          }
        }
        else
          for (let r = 0; r < nr; r++) {
            gl.drawElements(gl.TRIANGLES, C[r], gl.UNSIGNED_INT, F[r]);
            K.draws++;
          }
      }
      gl.bindVertexArray(emptyVAO);
      if (wetOnly)
        K.nWet = n;
      return tris;
    },
    /* terrain detail level per bucket: the coarsest spacing whose largest height error (worked out in bucketsBuild) stays under meshErr pixels at the bucket's nearest
       distance from the eye. Flat ground and far ground get few triangles; slopes near the camera keep every one. The outer ring (the skirt) stays at the base level. */
    meshLod(P, eye, fov, base) {
      const K = this.R.terrain.bk;
      if (!K || !K.err)
        return null;
      const lv = K.lv || (K.lv = new Uint8Array(256)), U4 = K.lvU || (K.lvU = new Uint32Array(64)), N = GE_N, S = this.R.terrain.size, cs = S / N, pxA = 2 * Math.tan(fov * .5) / Math.max(1, gl.drawingBufferHeight), tau = P.meshErr ?? 1;
      U4.fill(0);
      for (let b = 0; b < 256; b++) {
        const bx = b & 15, bz = b >> 4;
        let L = base;
        if (bx > 0 && bx < 15 && bz > 0 && bz < 15) {
          const x0 = ((bx * 16 + .5) / N - .5) * S, z0 = ((bz * 16 + .5) / N - .5) * S, x1 = x0 + 16 * cs, z1 = z0 + 16 * cs, y0 = K.lo[b], y1 = K.hi[b];
          const dx = Math.max(x0 - eye[0], 0, eye[0] - x1), dy = Math.max(y0 - eye[1], 0, eye[1] - y1), dz = Math.max(z0 - eye[2], 0, eye[2] - z1), lim = tau * Math.max(Math.hypot(dx, dy, dz), 1) * pxA;
          while (L < 4 && K.err[b * 5 + L + 1] <= lim)
            L++;
        }
        lv[b] = L;
        U4[b >> 2] |= L << (8 * (b & 3));
      }
      K.lvBase = base;
      return lv;
    },
    /* ---------- world queries for physics ---------- */
    nAt(x, z, o) {
      const d = this.R.terrain.size / GE_N, nx = this.R.terrain.heightAt(x - d, z) - this.R.terrain.heightAt(x + d, z), nz = this.R.terrain.heightAt(x, z - d) - this.R.terrain.heightAt(x, z + d), l = Math.hypot(nx, 2 * d, nz);
      o[0] = nx / l;
      o[1] = 2 * d / l;
      o[2] = nz / l;
      return o;
    },
    gripAt(x, z) {
      const g = GP_GRIP[this.R.terrain.ID[this.R.terrain.cellAt(x, z)]];
      return g === undefined ? .9 : g;
    },
    /* ---------- root flares ---------- */
    /* Four generated root patterns (height, root mask, crease shade, cover) in one texture. Every near tree and bush gets one, turned and sized to the plant, laid on the ground
       as a quad that takes the terrain's height at its corners. The lookup slides toward the eye by the root's height (parallax) and the slope of that height lights it,
       so roots stand up off the soil. Soil colour comes from the baked ground texture. All of them go out in ONE instanced call. */
    rootsInit() {
      const R = 256, W = R * 2, A = new Uint8Array(W * W * 4);
      for (let v = 0; v < 4; v++) {
        const ox = (v & 1) * R, oy = (v >> 1) * R, nr = 5 + (v % 3) + Math.floor(geH(v, 3, 91) * 2), roots = [];
        for (let k = 0; k < nr; k++)
          roots.push({ a: (k + geH(v, k, 92) * .7) / nr * 6.2832, len: .55 + .42 * geH(v, k, 93), w: .085 + .06 * geH(v, k, 94), wig: (geH(v, k, 95) - .5) * 1.6, f: 2 + 3 * geH(v, k, 96) });
        for (let y = 0; y < R; y++)
          for (let x = 0; x < R; x++) {
            const px = (x + .5) / R * 2 - 1, py = (y + .5) / R * 2 - 1, r = Math.hypot(px, py), ph = Math.atan2(py, px);
            let H = Math.max(0, 1 - r / .2); /* the foot of the trunk */
            for (const q of roots) {
              if (r > q.len)
                continue;
              let da = ph - (q.a + q.wig * r * Math.sin(r * q.f));
              da = Math.atan2(Math.sin(da), Math.cos(da));
              if (Math.abs(da) > 1.2)
                continue;
              const d = Math.abs(Math.sin(da)) * r, t = 1 - r / q.len, w = q.w * (.25 + .75 * t), hh = 1 - (d / w) * (d / w);
              if (hh > 0)
                H = Math.max(H, hh * Math.pow(t, .6) * (.6 + .4 * geVN(px * 9 + v * 7, py * 9, 5)));
            }
            const o = ((oy + y) * W + ox + x) * 4, soil = (1 - geSS(.3, .98, r)) * .8;
            A[o] = H * 255;
            A[o + 1] = geSS(.06, .3, H) * 255;
            A[o + 2] = (.5 + .5 * geSS(0, .25, H)) * 255 * (.8 + .2 * geVN(px * 14, py * 14 + v, 9));
            A[o + 3] = Math.max(geSS(.04, .22, H), soil) * 255;
          }
      }
      gl.activeTexture(gl.TEXTURE0);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, W, 0, gl.RGBA, gl.UNSIGNED_BYTE, A);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const cap = 1024, vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      const ia = new Float32Array(cap * 8), ib = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, ib);
      gl.bufferData(gl.ARRAY_BUFFER, ia.byteLength, gl.DYNAMIC_DRAW);
      for (let q = 0; q < 2; q++) {
        gl.enableVertexAttribArray(1 + q);
        gl.vertexAttribPointer(1 + q, 4, gl.FLOAT, false, 32, q * 16);
        gl.vertexAttribDivisor(1 + q, 1);
      }
      const eb = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
      gl.bindVertexArray(quadVAO);
      const prog = geProgram(GE_HEAD + `in vec3 vW; in vec2 vUv,vT; in vec4 vI; layout(location=0) out vec4 o0; uniform sampler2D uRoot,uMac; uniform vec2 uGB; uniform float uFade; ${GE_COMMON}
      float rh(vec2 tile,vec2 uv){ return texture(uRoot,tile+clamp(uv,.004,.996)*.5).r; }
      void main(){ float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; vec2 tile=vec2(mod(vI.x,2.),floor(vI.x*.5))*.5, vl=vec2(V.x*vT.x-V.z*vT.y,V.x*vT.y+V.z*vT.x);
        vec2 uv=vUv-vl/max(-V.y,.3)*rh(tile,vUv)*.08;   /* parallax */
        vec4 t=texture(uRoot,tile+clamp(uv,.004,.996)*.5); float e=.012; vec2 gq=vec2(rh(tile,uv+vec2(e,0.))-t.r,rh(tile,uv+vec2(0.,e))-t.r)*(.08/e), gw=vec2(gq.x*vT.x+gq.y*vT.y,-gq.x*vT.y+gq.y*vT.x); vec3 n=normalize(vec3(-gw.x,1.,-gw.y));
        vec3 g=uGB.y>0.?texture(uMac,vW.xz/uS+.5).rgb:vec3(.45,.4,.32); g*=g; float rootK=t.g*(vI.y>.5?.35:1.);   /* bushes: mostly soil and litter */
        vec3 alb=mix(g*.55,mix(vec3(.05,.034,.022),vec3(.13,.09,.06),t.r),rootK)*t.b; int ci; float sh=geShadow(vW,n,ci), nl=max(dot(n,uSunL),0.);
        vec3 c=alb*(uSunC*nl*sh+geSpot(vW,n)+mix(uAmbG,uAmbS,n.y*.5+.5)); geGB(n,alb); o0=vec4(geFog(c*uExp,V,dist),t.a*(1.-smoothstep(uFade*.75,uFade,dist))); }`, `#version 300 es
      precision highp float; precision highp sampler2D; layout(location=0) in vec2 aP; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; uniform mat4 uVP; uniform sampler2D uT; uniform float uS; ${GE_BEND} out vec3 vW; out vec2 vUv,vT; out vec4 vI;
      void main(){ float c=cos(i0.w), s=sin(i0.w); vec2 xz=i0.xy+vec2(c*aP.x+s*aP.y,-s*aP.x+c*aP.y)*i0.z; vW=vec3(xz.x,texture(uT,xz/uS+.5).r+.05,xz.y); vUv=aP*.5+.5; vT=vec2(c,s); vI=i1; gl_Position=uVP*vec4(geBend(vW),1.); }`);
      this.rt = { tex, vao, ib, ia, cap, prog, n: 0 };
    },
    rootsDraw(P, U) {
      const V = this.R.vegetation.veg;
      if (!P.roots || !P.plants || !V || !V.sets.length || V.queue.length || !this.R.frame.eye)
        return;
      if (!this.rt)
        this.G.rootsInit();
      const R = this.rt, A = R.ia, eye = this.R.frame.eye, far = 95, rs = P.rootSize || 1;
      let n = 0;
      for (let k = 0; k < 3 && k < V.sets.length; k++)
        for (const va of V.sets[k].vars) {
          const b = va.bk && va.bk[0];
          if (!b || !b.n)
            continue;
          const a = b.arr;
          for (let q = 0; q < b.n && n < R.cap; q++) {
            const o = q * 8, x = a[o], z = a[o + 2];
            if (Math.hypot(x - eye[0], z - eye[2]) > far)
              continue;
            const hg = a[o + 6], i = n++ * 8;
            A[i] = x;
            A[i + 1] = z;
            A[i + 2] = (k < 2 ? clamp(hg * .17, .7, 2.2) : clamp(hg * .5, .4, 1.1)) * rs;
            A[i + 3] = a[o + 3];
            A[i + 4] = Math.floor(a[o + 7] * 3.999);
            A[i + 5] = k < 2 ? 0 : 1;
            A[i + 6] = 0;
            A[i + 7] = 0;
          }
        }
      R.n = n;
      if (!n)
        return;
      geUse(R.prog, { ...U, uRoot: { tex: R.tex }, uFade: far });
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2, -8);
      gl.bindBuffer(gl.ARRAY_BUFFER, R.ib);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, n * 8);
      gl.bindVertexArray(R.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, n);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.bindVertexArray(quadVAO);
    },
    /* ---------- player ---------- */
    playInit() {
      if (!this.ply)
        this.ply = { on: false, fp: false, pos: [0, 0, 0], vel: [0, 0, 0], yaw: 0, pitch: .42, fpPitch: 0, camD: 5.2, ms: RP.createMotorState(), cfg: { ...RP.DEFAULT_MOTOR }, inp: { moveX: 0, moveZ: 0, yaw: 0, sprint: false, jump: false }, keys: new Set(), stick: [0, 0], run: false, jump: false, fire: false, acc: 0, shootT: 0, shots: 0, swim: false, depth: 0 };
      if (!this.balls)
        this.balls = [];
      return this.ply;
    },
    /* where the player starts: on the ring road, facing the mountain; without a road, the nearest dry land to the middle */
    playSpawnAt() {
      const r = this.R.terrain.roads && this.R.terrain.roads[0];
      let x = 0, z = 0;
      if (r) {
        x = r.pts[0];
        z = r.pts[1];
      }
      else {
        const N = GE_N;
        let best = 1e9;
        for (let j = 8; j < N - 8; j += 4)
          for (let i = 8; i < N - 8; i += 4) {
            const h = this.R.terrain.heights[j * N + i];
            if (h > 1.5 && h < 60) {
              const px = ((i + .5) / N - .5) * this.R.terrain.size, pz = ((j + .5) / N - .5) * this.R.terrain.size, d = Math.hypot(px, pz);
              if (d < best) {
                best = d;
                x = px;
                z = pz;
              }
            }
          }
      }
      return [x, Math.max(this.R.terrain.heightAt(x, z), this.R.water.seaBase ? 0 : -1e9) + GP_HALF + GP_R + .3, z, Math.atan2(x, z)];
    },
    playRespawn() {
      const Y = this.G.playInit(), s = this.G.playSpawnAt();
      Y.pos = [s[0], s[1], s[2]];
      Y.yaw = s[3];
      Y.ms = RP.createMotorState();
      Y.vel = [0, 0, 0];
    },
    playSync(P) {
      const Y = this.G.playInit(), mi = GE_CAM.indexOf(P.camMode), player = mi === 1 || mi === 2, fly = mi === 3;
      if (fly && !Y.fly) {
        this.R.camera.flyStart();
        Y.fly = true;
      }
      else if (!fly && Y.fly) {
        Y.fly = false;
        this.camUp = null;
      }
      if (player && !Y.on) {
        Y.on = true;
        if (!Y.spawned || Y.genN !== this.R.terrain.genN || Y.pos[1] < -50) {
          this.G.playRespawn();
          Y.genN = this.R.terrain.genN;
          Y.spawned = true;
        }
        Y.fp = mi === 2;
      }
      else if (!player && Y.on)
        Y.on = false;
      else if (Y.on) {
        const fp = mi === 2;
        if (fp !== Y.fp) {
          Y.fp = fp;
          if (!fp && Y.camD < 1.2)
            Y.camD = 5.2;
        }
      }
      const ui = player ? 'play' : fly ? 'fly' : '';
      if (ui !== (Y.ui || '')) {
        Y.ui = ui;
        this.R.gui.playUI(ui);
      }
    }, /* the pill is under: keep the camera under the surface with it, not skimming the waves */
    /* push the pill (three spheres up its axis) out of the ground and out of any object it touches; what it touched goes to the motor as contacts */
    /* the deepest the swim level may go here: the bottom of the pill stays just above the bed */
    diveMax(x, z) {
      return Math.max(0, this.R.water.stillWaterAt(x, z) - 1.1 - this.R.terrain.heightAt(x, z) - .05);
    },
    /* one fixed step of the Roll Pit motor: input and gravity in, move and slide here, contact rules out, then ride whatever floor is moving */
    playStep(P, dt) {
      const Y = this.ply, ms = Y.ms, cfg = Y.cfg, K = Y.keys, inp = Y.inp;
      cfg.gravity = P.gravity;
      cfg.walkSpeed = Y.swim ? 3.2 : 6.4;
      cfg.runSpeed = Y.swim ? 4.6 : 10;
      inp.moveX = clamp(Y.stick[0] + (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0), -1, 1);
      inp.moveZ = clamp(Y.stick[1] + (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0), -1, 1);
      inp.yaw = Y.yaw;
      inp.sprint = Y.run || K.has('ShiftLeft') || K.has('ShiftRight');
      inp.jump = Y.jump || K.has('Space');
      if (this.R.physics.inBush(Y.pos[0], Y.pos[2])) {
        inp.moveX *= .45;
        inp.moveZ *= .45;
        inp.sprint = false;
      } /* bushes slow you down, they do not stop you */
      /* swimming: look down and swim forward to dive along the view (less forward speed the steeper); look up to swim up; jump under water swims straight up.
         Otherwise the pill floats slowly back up to the surface and stays held there, as before. Y.depth = how far below the surface float level it is. */
      if (Y.swim) {
        const el = Y.fp ? Y.fpPitch : clamp(.45 - Y.pitch * 1.05, -1, .9), sp = inp.sprint ? cfg.runSpeed : cfg.walkSpeed, f = inp.moveZ, d0 = Y.depth || 0;
        let vy = .6;
        if (f > .1 && el < -.2) {
          vy = sp * f * Math.sin(el + .2);
          const c = Math.cos(el);
          inp.moveX *= c;
          inp.moveZ *= c;
        } /* past about 11 degrees down, so a glance at the water does not dive */
        else if (f > .1 && el > .2 && d0 > 0)
          vy = Math.max(vy, sp * f * Math.sin(el - .2));
        if (inp.jump && d0 > .05) {
          vy = Math.max(vy, sp);
          inp.jump = false;
        }
        Y.depth = clamp(d0 - vy * dt, 0, this.G.diveMax(Y.pos[0], Y.pos[2]));
      }
      else
        Y.depth = 0;
      const pre = RP.motorPreStep(ms, inp, cfg, dt), d = pre.desired, p = Y.pos, x0 = p[0], y0 = p[1], z0 = p[2], C = [], n = Math.max(1, Math.ceil(Math.hypot(d.x, d.y, d.z) / (GP_R * .5)));
      for (let k = 0; k < n; k++) {
        p[0] += d.x / n;
        p[1] += d.y / n;
        p[2] += d.z / n;
        this.R.physics.playCollide(p, C);
      }
      if (pre.snap && ms.grounded && !Y.swim) {
        const foot = p[1] - GP_HALF - GP_R, h = this.R.terrain.heightAt(p[0], p[2]), gap = foot - h;
        if (gap > 0 && gap < .28) {
          p[1] -= gap;
          const N3 = this.G.nAt(p[0], p[2], this.R.physics._n3);
          C.push({ normal: { x: N3[0], y: N3[1], z: N3[2] }, friction: this.G.gripAt(p[0], p[2]), restitution: 0 });
        }
      } /* stay on the ground going downhill */
      const out = RP.motorPostStep(ms, C, d, { x: p[0] - x0, y: p[1] - y0, z: p[2] - z0 }, cfg, dt);
      p[0] = x0 + out.x + pre.carry.x;
      p[1] = y0 + out.y + pre.carry.y;
      p[2] = z0 + out.z + pre.carry.z;
      this.R.physics.playCollide(p, null);
      const lim = this.R.terrain.size * (this.R.terrain.streamLim || .75);
      p[0] = clamp(p[0], -lim, lim);
      p[2] = clamp(p[2], -lim, lim);
      Y.vel[0] = (p[0] - x0) / dt;
      Y.vel[1] = (p[1] - y0) / dt;
      Y.vel[2] = (p[2] - z0) / dt;
      if (p[1] < -120)
        this.G.playRespawn();
      Y.shootT -= dt;
      if ((Y.fire || K.has('KeyF') || K.has('KeyE')) && Y.shootT <= 0) {
        this.R.physics.playShoot(P);
        Y.shootT = .22;
      }
    },
    playUpdate(dt, P) {
      const Y = this.G.playInit();
      this.G.playSync(P);
      const sig = (P.floaters ? 1 : 0) + '|' + this.R.terrain.genN + '|' + (this.R.planet.bendR || 0) + '|' + P.objFloatingStatic + P.objFloatingCollide + P.objFloatingShadow; /* v180: the object-flag settings rebuild them too */
      if (sig !== this.obSig && this.R.terrain.heights) {
        this.obSig = sig;
        this.R.entities.objBuild(P);
      }
      if (Y.fly)
        this.R.camera.flyStep(dt, P);
      Y.acc = Math.min(Y.acc + dt, 4 * GP_H);
      while (Y.acc >= GP_H) {
        Y.acc -= GP_H;
        this.R.entities.objUpdate((this.ptime = (this.ptime || 0) + GP_H));
        if (Y.on)
          this.G.playStep(P, GP_H);
        this.R.physics.ballsStep(P, GP_H);
      }
    },
    /* pinch or wheel: in player mode it moves the chase camera in and out, and all the way in is first person */
    zoom(f, P) {
      const Y = this.ply;
      if (Y && Y.fly && this.R.camera.fly) {
        this.R.camera.fly.speed = clamp((this.R.camera.fly.speed + 4) / f - 4, 0, 400);
        return null;
      }
      if (Y && Y.on) {
        if (Y.fp) {
          if (f > 1.02) {
            Y.fp = false;
            Y.camD = 1.6;
            P.camMode = GE_CAM[1];
            return ['camMode'];
          }
          return null;
        }
        Y.camD = clamp(Y.camD * f, .9, 16);
        if (Y.camD <= .95) {
          Y.fp = true;
          P.camMode = GE_CAM[2];
          return ['camMode'];
        }
        return null;
      }
      P.camDist = clamp(P.camDist * f, 15, P.planet ? P.planetR * 6000 : 4000);
      return ['camDist'];
    }
  } });
