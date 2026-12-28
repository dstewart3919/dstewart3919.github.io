/* Predator Engine · waterfalls: the water system part, its steps and pass (water/falls_system.js, split out of water/ge_falls.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
Predator.part('water', { fields: ["fWD", "fallMT", "falls", "fallsKey", "fallsR", "fallsSig", "fallsT"], methods: {
    /* ---------- finding the falls in the baked water ---------- */
    fallsFind(P) {
      const N = GE_N, S = this.R.terrain.size, cs = S / N, HW = this.R.terrain.heights, WD = this.fWD || this.WD, OC = this.R.terrain.OC;
      if (!WD || !HW)
        return [];
      const M = new Uint8Array(N * N), DX = new Float32Array(N * N), DZ = new Float32Array(N * N), nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let j = 2; j < N - 2; j++)
        for (let i = 2; i < N - 2; i++) {
          const c = j * N + i, d = WD[c * 4];
          if (d < .02 || (this.baseWater && OC[c]))
            continue;
          let dx = 0, dz = 0, best = 0;
          for (const [a, b] of nb) {
            const n = c + b * N + a, gd = HW[c] - HW[n];
            if (gd > 4.5 && HW[c] + d > HW[n] + WD[n * 4] + 3) {
              dx += a * gd;
              dz += b * gd;
              best = Math.max(best, gd);
            }
          }
          if (best > 0) {
            const l = Math.hypot(dx, dz) || 1;
            M[c] = 1;
            DX[c] = dx / l;
            DZ[c] = dz / l;
          }
        }
      /* group touching fall cells (8 neighbours) */
      const lab = new Int32Array(N * N).fill(-1), groups = [];
      for (let c = 0; c < N * N; c++) {
        if (!M[c] || lab[c] >= 0)
          continue;
        const g = [], st = [c];
        lab[c] = groups.length;
        while (st.length) {
          const q = st.pop();
          g.push(q);
          const qi = q % N, qj = (q / N) | 0;
          for (let b = -1; b <= 1; b++)
            for (let a = -1; a <= 1; a++) {
              const n = (qj + b) * N + qi + a;
              if ((a || b) && M[n] && lab[n] < 0) {
                lab[n] = groups.length;
                st.push(n);
              }
            }
        }
        groups.push(g);
      }
      const X = i => ((i + .5) / N - .5) * S, falls = [];
      for (const g of groups) {
        let dx = 0, dz = 0, top = -1e9, flow = 0, sp = 0;
        for (const c of g) {
          dx += DX[c];
          dz += DZ[c];
          top = Math.max(top, HW[c] + WD[c * 4]);
        }
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl;
        dz /= dl;
        const tops = g.filter(c => HW[c] + WD[c * 4] > top - 3);
        let lx = 0, lz = 0;
        for (const c of tops) {
          lx += X(c % N);
          lz += X((c / N) | 0);
          flow += WD[c * 4] * Math.min(12, Math.hypot(WD[c * 4 + 1], WD[c * 4 + 2])) * cs;
          sp += Math.hypot(WD[c * 4 + 1], WD[c * 4 + 2]);
        }
        lx /= tops.length;
        lz /= tops.length;
        sp /= tops.length;
        let p0 = 1e9, p1 = -1e9;
        for (const c of g) {
          const pp = (X(c % N) - lx) * -dz + (X((c / N) | 0) - lz) * dx;
          p0 = Math.min(p0, pp);
          p1 = Math.max(p1, pp);
        }
        let w = Math.max(4, p1 - p0 + cs * .9), mid = (p0 + p1) / 2;
        lx += -dz * mid;
        lz += dx * mid;
        /* the lip: walk back upstream to the last point still near the top, then downstream to where the ground stops falling (the pool) */
        let ax = lx, az = lz;
        for (let k = 0; k < 12; k++) {
          const h = this.R.terrain.heightAt(ax + dx * .5, az + dz * .5);
          if (h < top - 1.2)
            break;
          ax += dx * .5;
          az += dz * .5;
        }
        let bx = ax, bz = az, bh = this.R.terrain.heightAt(ax, az);
        for (let k = 0; k < 160; k++) {
          const nx = bx + dx * .5, nz = bz + dz * .5, nh = this.R.terrain.heightAt(nx, nz);
          bx = nx;
          bz = nz;
          if (bh - nh < .18 && bh < top - 4)
            break;
          bh = nh;
        }
        const base = [bx, Math.max(bh, this.G.waterAt(bx, bz)), bz], H = top - base[1];
        if (H < 6)
          continue;
        falls.push({ lip: [ax, top, az], base, dir: [dx, dz], w, h: H, flow, v0: clamp(sp * .45, 1.6, 5.5), cells: g });
      }
      /* one fall per cliff: merge falls whose lips are close */
      for (let i = 0; i < falls.length; i++)
        for (let j = falls.length - 1; j > i; j--) {
          const a = falls[i], b = falls[j];
          if (Math.hypot(a.lip[0] - b.lip[0], a.lip[2] - b.lip[2]) < Math.max(10, (a.w + b.w) * .5)) {
            if (b.h * b.w > a.h * a.w)
              falls[i] = b;
            falls[i].cells = a.cells.concat(b.cells);
            falls.splice(j, 1);
          }
        }
      falls.sort((a, b) => b.h * b.w - a.h * a.w);
      return falls.slice(0, 24);
    },
    /* ---------- the curtain mesh: every fall in one buffer ---------- */
    fallsMesh(L) {
      const V = [], I = [];
      let base = 0;
      L.forEach((F, fi) => {
        const [dx, dz] = F.dir, px = -dz, pz = dx, K = Math.max(6, Math.round(F.w / 1.1)), MR = 30, g = 9.81, tEnd = Math.sqrt(2 * (F.h + 2) / g);
        for (let i = 0; i <= K; i++) {
          const u = i / K;
          let push = 0;
          const rows = [];
          for (let r = 0; r <= MR; r++) {
            const t = tEnd * Math.pow(r / MR, 1.35), fall = .5 * g * t * t;
            const fl = 1 + .18 * Math.min(1, fall / F.h), ox = px * (u - .5) * F.w * fl, oz = pz * (u - .5) * F.w * fl;
            let out = F.v0 * t + push, x = F.lip[0] + dx * out + ox, z = F.lip[2] + dz * out + oz, y = F.lip[1] + .05 - fall;
            for (let s = 0; s < 80; s++) {
              const gh = this.R.terrain.heightAt(x, z);
              if (y >= gh + .5 + .03 * fall)
                break;
              push += .4;
              out += .4;
              x += dx * .4;
              z += dz * .4;
            }
            const gy = Math.max(this.R.terrain.heightAt(x, z), this.G.waterAt(x, z));
            if (y < gy - .6 && r > 2) {
              rows.push([x, gy - .6, z, fall]);
              break;
            }
            rows.push([x, y, z, fall]);
          }
          rows.forEach((q, r) => {
            const a = rows[Math.max(0, r - 1)], b = rows[Math.min(rows.length - 1, r + 1)], tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], n = gr.nrm(gr.crs([px, 0, pz], [tx, ty, tz])); /* outward, away from the rock */
            V.push(q[0], q[1], q[2], n[0], n[1], n[2], u, r / MR, q[3], (u - .5) * F.w, fi, F.h, F.w, clamp(F.flow / 6, .45, 1));
          });
          F._cols = F._cols || [];
          F._cols[i] = rows.length;
        }
        for (let i = 0; i < K; i++) {
          const a0 = base + F._cols.slice(0, i).reduce((s, v) => s + v, 0), b0 = a0 + F._cols[i], n = Math.min(F._cols[i], F._cols[i + 1]);
          for (let r = 0; r < n - 1; r++)
            I.push(a0 + r, b0 + r, a0 + r + 1, a0 + r + 1, b0 + r, b0 + r + 1);
        }
        base += F._cols.reduce((s, v) => s + v, 0);
        delete F._cols;
      });
      return { V: new Float32Array(V), I: new Uint32Array(I) };
    },
    fallsBuild(P) {
      const R = this.fallsR || (this.fallsR = {});
      for (const k of ['vao', 'pvao'])
        if (R[k]) {
          gl.deleteVertexArray(R[k]);
          R[k] = null;
        }
      for (const b of R.bufs || [])
        gl.deleteBuffer(b);
      R.bufs = [];
      const L = this.falls = this.G.fallsFind(P);
      this.fallsSig = this.R.terrain.genN + '|' + (this.bakedWhy || '') + '|' + this.R.core.frameN;
      /* the mask: the water shader hides its film on these cells (the curtain is drawn there) */
      const N = GE_N, MK = new Uint8Array(N * N), HW = this.R.terrain.heights;
      for (const F of L)
        for (const c of F.cells) {
          MK[c] = 255;
        }
      /* and the steep cells round them (a cell on either side of each fall), where the film would show as a sliver beside the curtain */
      for (const F of L)
        for (const c of F.cells) {
          const i = c % N, j = (c / N) | 0;
          for (let b = -2; b <= 2; b++)
            for (let a = -2; a <= 2; a++) {
              const n = (j + b) * N + i + a;
              if (n < 0 || n >= N * N || MK[n])
                continue;
              const g = Math.max(Math.abs(HW[n] - HW[n + 1] || 0), Math.abs(HW[n] - HW[n - 1] || 0), Math.abs(HW[n] - HW[n + N] || 0), Math.abs(HW[n] - HW[n - N] || 0));
              if (g > 2.5)
                MK[n] = 255;
            }
        }
      if (!this.fallMT) {
        this.fallMT = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.fallMT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      gl.bindTexture(gl.TEXTURE_2D, this.fallMT);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, MK);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.bindTexture(gl.TEXTURE_2D, null);
      if (!L.length) {
        R.n = 0;
        return;
      }
      const { V, I } = (this.G.fallsMeshAlt && this.G.fallsMeshAlt(P, L)) || this.G.fallsMesh(L);
      R.n = I.length;
      R.tris = I.length / 3;
      R.vao = gl.createVertexArray();
      gl.bindVertexArray(R.vao);
      const vb = gl.createBuffer(), ib = gl.createBuffer();
      R.bufs.push(vb, ib);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW);
      const ST = 56;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, ST, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, ST, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, ST, 24);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 4, gl.FLOAT, false, ST, 40);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
      /* particles: one unit quad, one random vec4 per instance */
      R.np = 4800;
      R.pvao = gl.createVertexArray();
      gl.bindVertexArray(R.pvao);
      const qb = gl.createBuffer(), rb = gl.createBuffer(), qi = gl.createBuffer();
      R.bufs.push(qb, rb, qi);
      gl.bindBuffer(gl.ARRAY_BUFFER, qb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const rnd = new Float32Array(R.np * 4);
      let sd = 1234567;
      for (let i = 0; i < rnd.length; i++) {
        sd = (Math.imul(sd, 1103515245) + 12345) >>> 0;
        rnd[i] = sd / 4294967296;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, rb);
      gl.bufferData(gl.ARRAY_BUFFER, rnd, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(1, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, qi);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
      gl.bindVertexArray(quadVAO);
      R.emit = new Float32Array(96);
      R.lipE = new Float32Array(96);
      L.forEach((F, i) => {
        const a = Math.atan2(F.dir[1], F.dir[0]);
        R.emit.set([F.base[0] + F.dir[0] * 1.5, F.base[1], F.base[2] + F.dir[1] * 1.5, a], i * 4);
        R.lipE.set([F.lip[0] + F.dir[0] * .6, F.lip[1], F.lip[2] + F.dir[1] * .6, a], i * 4);
      });
      if (this.R.camera.rigs)
        this.R.camera.rigsFalls();
    },
    /* per frame (from update): rebuild after the water bakes, or every 4 s while it always simulates */
    fallsUpdate(P) {
      if (P.falls === false) {
        if (this.falls && this.falls.length) {
          this.falls = [];
          this.fallsR && (this.fallsR.n = 0);
          this.fallsKey = '';
        }
        return;
      }
      if (!this.R.terrain.H)
        return;
      const live = GE_WMODE.indexOf(P.waterMode) === 1, key = this.R.terrain.genN + '|' + (this.bakedWhy || '') + '|' + (this.G.bakeN || 0) + '|' + (this.live ? 'L' : 'B');
      if (live) {
        if (this.R.core.time - (this.fallsT || -99) > 4) {
          this.fallsT = this.R.core.time;
          const N = GE_N;
          if (!this.fWD)
            this.fWD = new Float32Array(N * N * 4);
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.R.vegetation.W.read.fb);
          gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, this.fWD);
          this.G.fallsBuild(P);
        }
        return;
      }
      this.fWD = null;
      if (this.live || !this.WD)
        return;
      if (key !== this.fallsKey) {
        this.fallsKey = key;
        this.G.fallsBuild(P);
      }
    },
    fallsDraw(P, U) {
      const R = this.fallsR;
      if (P.falls === false || !R || !R.n)
        return;
      const L = this.falls, st = Math.max(0, GF_STYLES.indexOf(P.fallStyle)), D = Math.PI / 180;
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.disable(gl.CULL_FACE); /* premultiplied colour; the distance in alpha is kept */
      const sp = this.R.core.programs.fSheet || (this.R.core.programs.fSheet = geProgram(GE_HEAD + `in vec3 vW,vN; in vec4 vU,vF; in float vTau,vLay; layout(location=0) out vec4 o0; ${GE_COMMON} ${GF_NOISE}
        uniform samplerCube uSkyCube; uniform float uStyle; uniform vec4 uWSt,uWSp,uIce; uniform float uFz; uniform sampler2D uScene; uniform vec2 uRes; ${GE_EMIT_GLSL} ${GE_LAVA_COL}
        void main(){ float d=vU.z, u=vU.x, lx=vU.w, H=vF.y, Wd=vF.z, op=vF.w*(vLay>.5?.55:1.); bool AN=uStyle>.5&&uStyle<1.5, SI=uStyle>1.5&&uStyle<2.5, GL=uStyle>2.5;
          float fy=(vTau-uTime)*1.6+vLay*3.7, fq=SI?fy*.22:fy, s1=ffbm(vec2(lx*.55,fq*.42)), s2=fvn(vec2(lx*2.2+7.,fq*1.3)), cl=1.-fwor(vec2(lx*.7,fq*.6)), val=s1*1.05+s2*.3+cl*.45-.55, aer=smoothstep(.15,3.2,d);
          float ed=min(u,1.-u)*Wd*(1.+.18*min(1.,d/H)), rag=fvn(vec2(lx*.7,fy*1.3+31.))*(1.+d*.05), edgeA=smoothstep(0.,.8,ed-rag*.9+.3); val+=smoothstep(1.4,0.,ed)*.4; float hb=H-d; val+=smoothstep(5.5,0.,hb)*.55; val=clamp(val,0.,1.);
          if(SI) val=mix(val,.62+.38*val,.6);
          float a=mix(.3,1.,smoothstep(.1,.65,val))*mix(.65,1.,aer)*edgeA*op*smoothstep(-.4,1.4,hb+.6)*smoothstep(0.,.25,d+.1); if(AN) a=step(.5,edgeA)*op*mix(.88,1.,step(.38,val))*smoothstep(-.4,1.4,hb+.6);
          if(a<.004) discard; float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist, n=normalize(vN); if(dot(n,V)>0.) n=-n; int ci; float sv=mix(.4,1.,geShadow(vW,n,ci));
          float wrap=clamp(dot(n,uSunL)*.5+.55,0.,1.), back=pow(max(dot(V,uSunL),0.),4.)*(1.2-val*.6); vec3 Lt=uSunC*(wrap*.45+back*.9)*sv+uAmbS*1.25+uAmbG*.35, white=Lt*mix(.68,1.08,val);
          vec3 R=reflect(V,n), glassy=textureLod(uSkyCube,R,2.).rgb*mix(.85,.4,smoothstep(0.,1.2,d))+uAmbS*.15; vec3 col=mix(glassy,white,clamp(val*aer*1.3+aer*.25,0.,1.));
          col+=uSunC*pow(max(dot(R,uSunL),0.),70.)*.6*sv*(1.-aer*.5);
          if(AN){ float lines=step(.8,fvn(vec2(lx*3.3,fy*.07)))*step(.3,val), b1=step(.38,val), b2=step(.7,val); vec3 c=mix(mix(vec3(.16,.48,.82),vec3(.55,.84,1.),b1),vec3(1.),max(max(b2,lines),step(ed,.3)));
            c=mix(c,vec3(1.),step(hb,2.2+.8*fvn(vec2(lx*.9,fy*.3)))); col=c*(uSunC*.42*mix(.7,1.,step(.15,dot(n,uSunL)+.35))*sv+uAmbS*1.3+uAmbG*.4); }
          if(SI) col=mix(col,white*1.05,.55); if(GL){ col=col*.3+vec3(.22,1.,.92)*(.35+2.2*val*val)*(.55+.45*aer)*1.6; }
          vec3 em=vec3(0.);
          if(uFz>0.&&uWSt.x<1.5){   /* frozen (pe_water_state.js): columns of ice, the rock behind seen bent and blurred through them */
            float c1=fvn(vec2(lx*1.1,3.)), c2=fvn(vec2(lx*3.1,9.)), col1=sin(lx*2.3+c1*5.), rib=.5+.5*col1, dz=cos(lx*2.3+c1*5.); vec3 ax=normalize(cross(vec3(0.,1.,0.),n)); vec3 ni=normalize(n+ax*dz*.75+vec3(0.,(fvn(vec2(lx*1.4,d*.5))-.5)*.5,0.));
            vec2 suv=gl_FragCoord.xy/uRes, o=vec2(dot(ni-n,uCR),dot(ni-n,uCU))*.16*uIce.y/(1.+dist*.03); float fg=clamp(uIce.x*(.25+.8*rib*c2)+val*.12,0.,.92); vec3 bh=vec3(0.); for(int i=0;i<5;i++){ float an=float(i)*2.4; bh+=texture(uScene,clamp(suv+o+vec2(cos(an),sin(an))*.006*uIce.x*float(i),.002,.998)).rgb; } bh/=5.;
            vec3 icy=mix(bh/max(uExp,.01)*vec3(.72,.92,1.),Lt*mix(vec3(.44,.66,.78),vec3(.82,.91,.97),clamp(val*.5+.5*c2,0.,1.)),fg); vec3 Ri=reflect(V,ni); float Fi=.04+.96*pow(1.-max(dot(ni,-V),0.),5.); icy=mix(icy,textureLod(uSkyCube,Ri,2.).rgb/max(uExp,.01),Fi*.8)+uSunC*pow(max(dot(Ri,uSunL),0.),140.)*3.*sv;
            float ai=smoothstep(0.,.35,edgeA)*op*smoothstep(0.,.25,d+.1); col=mix(col,icy,uFz); a=mix(a,vLay>.5?0.:min(ai*1.5,1.),uFz); }
          else if(uWSt.x>1.5){ float hot=clamp(.58+.5*val-.18*d/max(H,1.),0.,1.05); em=lavaCol(hot)*uWSp.z; col=Lt*.03+em; a=clamp(a*1.7,0.,1.); }
          geEm(em*uExp*a,a);
          o0=vec4(geFog(col*uExp,V,dist)*a,a); }`, GF_SHEET_VS));
      const wst = this.R.waterState, WS = wst ? wst.now() : 0, fz = wst ? geSS(.35, .85, wst.inland()) : 0; /* 1 frozen (fz: how far), 2 lava */
      this.fallAt = (this.fallAt ?? this.R.core.time) + clamp(this.R.core.time - (this.fallT0 ?? this.R.core.time), 0, .2) * (1 - fz); /* the fall slows to a stop as it freezes */
      this.fallT0 = this.R.core.time;
      geUse(sp, { ...U, uStyle: WS === 2 ? 0 : st, uFz: fz, uScene: this.R.frame.g.T[0], uRes: [this.R.frame.ow, this.R.frame.oh], uTime: fz > 0 ? this.fallAt : WS === 2 ? this.R.core.time * .35 : (this.fallAt = this.R.core.time) });
      FXR.refl.bindCube(sp, 'uSkyCube', this.R.core.skyState.tex, 24);
      gl.bindVertexArray(R.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, R.n, gl.UNSIGNED_INT, 0, 2);
      if (WS === 2 || fz > .95) { /* no spray, mist or rainbow from ice or lava */
        gl.bindVertexArray(quadVAO);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        if (this.R.emissive)
          this.R.emissive.off();
        return;
      }
      /* spray, lip drops, mist and the rainbow: one instanced call each */
      const pp = this.R.core.programs.fPart || (this.R.core.programs.fPart = geProgram(GE_HEAD + `in vec2 vC,vS; in float vA; in vec3 vW; layout(location=0) out vec4 o0; ${GE_COMMON} ${GF_NOISE}
        uniform float uMode,uStyle,uBow; uniform sampler2D uScene; uniform vec2 uRes;
        uniform vec4 uLw;   /* v211: one shadow tap for a puff of mist (renderer/pe_less_work.js): puffs lie many deep and are soft anyway */
        float mistSh(vec3 p){ if(uNC<=0) return geCloudSh(p); float vd=dot(p-uEye,uCamF); int ci=-1; for(int i=0;i<4;i++){ if(i>=uNC) break; if(vd<uSplit[i]){ ci=i; break; } } if(ci<0) return geCloudSh(p);
          mat4 M=ci==0?uC0:ci==1?uC1:ci==2?uC2:uC3; vec4 l=M*vec4(p,1.); vec3 q=l.xyz/l.w*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return geCloudSh(p);
          vec2 off=vec2(float(ci%2),float(ci/2))*.5; return texture(uShadow,vec3(clamp(q.xy*.5+off,off+.0005,off+.4995),q.z-.0015))*geCloudSh(p); }
        vec3 hue(float h){ return clamp(vec3(abs(h*6.-3.)-1.,2.-abs(h*6.-2.),2.-abs(h*6.-4.)),0.,1.); }
        void main(){ float dist=length(vW-uEye); vec3 V=(vW-uEye)/dist; bool AN=uStyle>.5&&uStyle<1.5; float a; vec3 col; float sc=texture(uScene,gl_FragCoord.xy/uRes).a;
          if(uMode<1.5){ float r=length(vC*vec2(1.,.8)); a=vA*smoothstep(1.,.25,r); if(AN) a=vA*step(r,.7); else if(uStyle>1.5&&uStyle<2.5) a*=.3; float mu=max(dot(V,uSunL),0.);
            col=uSunC*(.3+2.*pow(mu,6.))+uAmbS*1.3; if(uStyle>2.5) col=vec3(.3,1.,.92)*(1.2+2.*fh12(vW.xz*7.)); }
          else if(uMode<2.5){ float r=length(vC);
            /* v217: the corners of a puff, the faint ones and what lies behind the scene go before their noise is worked out (1.2 = the most the noise can make of it) */
            if(vA*smoothstep(1.,.12,r)*1.2*(uStyle>1.5&&uStyle<2.5?1.5:uStyle>.5&&uStyle<1.5?9.:1.)*clamp((sc-dist)/2.2,0.,1.)<.003) discard;
            float nz=fvn(vC*2.1+vS*37.)*.62+fvn(vC*4.7+vS*19.+3.)*.38; a=vA*smoothstep(1.,.12,r)*(.35+.85*nz)*smoothstep(1.5,8.,dist);
            if(AN) a=step(.42,smoothstep(1.,.12,r)*(.35+.85*nz))*min(vA*3.,.85)*smoothstep(1.5,8.,dist); else if(uStyle>1.5&&uStyle<2.5) a*=1.5;
            a*=clamp((sc-dist)/2.2,0.,1.); if(a<.003) discard; int ci; float sv=uLw.y>.5?mistSh(vW):geShadow(vW,vec3(0.,1.,0.),ci), mu=dot(V,uSunL), hg=(1.-.3025)/pow(1.3025-1.1*mu,1.5)*.25;
            col=uSunC*(.1+hg*.42)*mix(.35,1.,sv)+mix(uAmbS,vec3(dot(uAmbS,vec3(.3333))),.55)*1.15+uAmbG*.3; if(AN) col=mix(col*.78,col*1.15,step(0.,vC.y+.15*nz)); if(uStyle>2.5) col=mix(col,vec3(.2,.85,.8)*1.4,.6); }
          else { float th=degrees(acos(clamp(dot(V,-uSunL),-1.,1.))), b1=(th-40.6)/1.8, b2=(53.-th)/3., w1=smoothstep(-.2,.15,b1)*smoothstep(1.2,.85,b1), w2=smoothstep(-.1,.15,b2)*smoothstep(1.1,.85,b2)*.12;
            vec3 c=hue((1.-clamp(b1,0.,1.))*.78)*w1+hue((1.-clamp(b2,0.,1.))*.78)*w2; int ci; float sv=.45+.55*geShadow(vW,vec3(0.,1.,0.),ci); a=vA*smoothstep(1.,.2,length(vC))*uBow*sv/(1.+dist/25.)*step(dist,sc);
            if(a*(w1+w2)<.002) discard; o0=vec4(uSunC*mix(c,vec3(dot(c,vec3(.33))),.15)*.18*a*uExp,0.); return; }
          if(a<.003) discard; o0=vec4(geFog(col*uExp,V,dist)*a,a*.8); }`, GF_PART_VS));
      const wk = P.windSpeed / 10, base = { ...U, uStyle: st, uTime: this.R.core.time, uEmit: null, uEmitN: L.length, uWind: [P.wind * D, Math.min(3, wk * 1.2)], uRes: [this.R.frame.ow, this.R.frame.oh], uScene: this.R.frame.g.T[0], uSize: st === 1 ? .09 : .055 };
      const N = R.np, nf = L.length;
      geUse(pp, base);
      gl.uniform4fv(pp.u.uEmit, R.emit);
      gl.uniform4fv(pp.u.uLip, R.lipE);
      gl.bindVertexArray(R.pvao);
      const k = (P.fallSpray ?? 1) * (1 - fz);
      const draw = (mode, n) => {
        n = Math.min(N, Math.round(n));
        if (n < 1)
          return;
        gl.uniform1f(pp.u.uMode, mode);
        gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, n);
      };
      draw(0, nf * 240 * k);
      draw(1, nf * 90 * k);
      gl.uniform1f(pp.u.uMistA, .32 * (P.fallMist ?? 1));
      gl.uniform1f(pp.u.uMistS, 1.1);
      draw(2, nf * 46 * (P.fallMist ?? 1) * (1 - fz));
      if ((P.rainbow ?? 0) > 0 && this.R.frame.sunL && this.R.frame.sunL[1] > .05) {
        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
        gl.uniform1f(pp.u.uBow, P.rainbow * (st === 1 ? 1.4 : 1));
        draw(3, Math.min(1400, nf * 500));
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.bindVertexArray(quadVAO);
    },
    fallsHud() {
      const L = this.falls;
      if (!L || !L.length)
        return '';
      return 'waterfalls: ' + L.length + ' (' + L.map(F => Math.round(F.h) + ' m high, ' + Math.round(F.w) + ' m wide').slice(0, 4).join('; ') + ') · ' + Math.round((this.fallsR.tris || 0) / 1000 * 2) + 'k curtain triangles';
    },
  } });
{
  const bk = Predator.hook('bake');
  Predator.hook('bake', function (why) {
    bk.call(this, why);
    this.bakeN = (this.bakeN || 0) + 1;
  }, 'water');
}
/* signed in with the core, as part of the water system: found after the water steps; drawn as its own pass after the water, into the same buffer */
Predator.system('water', { file: 'ge_falls.js', groups: ['Waterfalls'] });
Predator.step('water', 'waterfalls', function (dt, t, P) {
  this.fallsUpdate(P);
}, 45);
Predator.define({ passFalls(X) {
    const { P, geoOn, fin, U } = X;
    if (!geoOn || !fin || P.falls === false || !this.fallsR || !this.fallsR.n)
      return;
    target(this.fin);
    this.fallsDraw(P, U);
    gl.disable(gl.DEPTH_TEST);
    this.pm('waterfalls');
  } });
Predator.pass({ fn: 'passFalls', sys: 'water', label: 'waterfalls', reads: 'P geoOn fin U', makes: '', at: 111 });
GE_NOCACHE.uMode = 1;
GE_NOCACHE.uBow = 1;
GE_NOCACHE.uMistA = 1;
GE_NOCACHE.uMistS = 1;
