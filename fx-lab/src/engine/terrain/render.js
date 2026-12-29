/* Predator Engine · terrain · from ge_render.js (split by system in v99) */
Predator.part('terrain', { fields: ["dClim", "dPl", "draft", "flatH", "pour", "rel", "relInfo", "roads"], methods: {
    /* ---------- editing ---------- */
    /* v157: a building pad, levelled automatically. The ground within r takes one height (the mean of what was there, so cut and fill balance; or opts.y), eases back
       into the land over another r with a smooth step, and the eased band is smoothed so no ridge runs round it. Plants on the pad are cleared, and the pad is kept
       in G.pads for whatever is built on it. Tool "Building pad (auto level)", command pad x z r [y], GE.pad(x,z,r,{y}). */
    pad(P, x, z, r, opts = {}) {
      const N = GE_N, S = this.G.S, cell = S / N, H = this.G.H, ci = (x / S + .5) * N - .5, cj = (z / S + .5) * N - .5, R = r / cell, R2 = 2 * R, base = this.G.HW && this.G.H ? this.G.HW[0] - this.G.H[0] : 0;
      let sum = 0, n = 0;
      for (let j = Math.max(2, Math.floor(cj - R)); j <= Math.min(N - 3, Math.ceil(cj + R)); j++)
        for (let i = Math.max(2, Math.floor(ci - R)); i <= Math.min(N - 3, Math.ceil(ci + R)); i++) {
          if (Math.hypot(i - ci, j - cj) <= R) {
            sum += H[j * N + i];
            n++;
          }
        }
      if (!n)
        return null;
      const y = opts.y != null ? Math.max(0, opts.y - base) : sum / n, band = [];
      for (let j = Math.max(2, Math.floor(cj - R2)); j <= Math.min(N - 3, Math.ceil(cj + R2)); j++)
        for (let i = Math.max(2, Math.floor(ci - R2)); i <= Math.min(N - 3, Math.ceil(ci + R2)); i++) {
          const d = Math.hypot(i - ci, j - cj);
          if (d > R2)
            continue;
          const c = j * N + i, w = d <= R ? 1 : 1 - geSS(R, R2, d);
          H[c] += (y - H[c]) * w;
          if (d > R * .8)
            band.push(c);
          if (d <= R + .5) {
            for (let k = 0; k < 4; k++)
              this.G.PL[c * 4 + k] = 0;
            for (let k = 0; k < 2; k++)
              this.G.PL2[c * 4 + k] = 0;
          }
        }
      for (let it = 0; it < 3; it++) {
        const B = band.map(c => (H[c - 1] + H[c + 1] + H[c - N] + H[c + N]) * .25);
        band.forEach((c, q) => {
          const d = Math.hypot(c % N - ci, ((c / N) | 0) - cj);
          if (d > R + .3)
            H[c] += (B[q] - H[c]) * .6;
        });
      }
      this.G.dT = true;
      this.dPl = true;
      this.R.vegetation.dScatter = this.R.core.time + .35;
      const pd = { x, z, r, y: base + y };
      (this.G.pads || (this.G.pads = [])).push(pd);
      return pd;
    },
    hAt(x, z) {
      const N = GE_N, u = (x / this.G.S + .5) * N - .5, v = (z / this.G.S + .5) * N - .5, i = Math.max(0, Math.min(N - 2, Math.floor(u))), j = Math.max(0, Math.min(N - 2, Math.floor(v))), fx = clamp(u - i, 0, 1), fy = clamp(v - j, 0, 1), H = this.G.HW, a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    },
    pick(e) {
      if (!this.R.frame.cam)
        return null;
      const c = this.R.frame.cam, x = (e.x * 2 - 1) * this.R.frame.aspect, y = e.y * 2 - 1, z = this.R.frame.zf, rd = V3.nrm([c.f[0] * z + c.r[0] * x + c.u[0] * y, c.f[1] * z + c.r[1] * x + c.u[1] * y, c.f[2] * z + c.r[2] * x + c.u[2] * y]), ro = this.R.frame.eye;
      let t = 1, pt = 0;
      for (let k = 0; k < 500 && t < 5000; k++) {
        if (ro[1] + rd[1] * t < this.G.hAt(ro[0] + rd[0] * t, ro[2] + rd[2] * t)) {
          let a = pt, b = t;
          for (let i = 0; i < 8; i++) {
            const m = (a + b) / 2;
            if (ro[1] + rd[1] * m < this.G.hAt(ro[0] + rd[0] * m, ro[2] + rd[2] * m))
              b = m;
            else
              a = m;
          }
          const px = ro[0] + rd[0] * b, pz = ro[2] + rd[2] * b;
          return Math.abs(px) < this.G.S / 2 && Math.abs(pz) < this.G.S / 2 ? { x: px, z: pz } : null;
        }
        pt = t;
        t += Math.max(.8, t * .02);
      }
      return null;
    },
    dab(ti, hit, P, first) {
      const N = GE_N, S = this.G.S, cell = S / N, R = P.brushR / cell, ci = (hit.x / S + .5) * N - .5, cj = (hit.z / S + .5) * N - .5, s = P.brushS, H = this.G.H, mat = GE_MATS.indexOf(P.paintMat);
      if (ti === 24) {
        if (first)
          this.pad(P, hit.x, hit.z, Math.max(4, P.brushR));
        return;
      } /* v157: Building pad (auto level) */
      if (ti === 18) {
        const d = this.draft;
        if (first || !d)
          this.draft = { pts: [[hit.x, hit.z]] };
        else {
          const l = d.pts[d.pts.length - 1];
          if (Math.hypot(hit.x - l[0], hit.z - l[1]) > Math.max(4, P.roadW * .7))
            d.pts.push([hit.x, hit.z]);
        }
        return;
      }
      if (ti === 19) {
        const n0 = this.roads.length;
        this.roads = this.roads.filter(r => {
          for (let k = 0; k < r.n; k++)
            if (Math.hypot(r.pts[k * 3] - hit.x, r.pts[k * 3 + 1] - hit.z) < P.brushR)
              return false;
          return true;
        });
        if (this.roads.length !== n0)
          this.R.roads.roadMesh();
        return;
      }
      if (ti === 7 || ti === 8) {
        this.pour = { x: hit.x, z: hit.z, r: Math.max(P.brushR * .6, cell * 1.5), a: ti === 7 ? s * 2 : -s * 6, n: 6 };
        this.R.water.wake();
        return;
      }
      if (ti === 5 && first)
        this.flatH = H[clamp(Math.round(cj), 0, N - 1) * N + clamp(Math.round(ci), 0, N - 1)];
      if (this.R.worldRules.wgDab && this.R.worldRules.wgDab(ti, hit, P)) {
        this.dClim = this.R.core.time + .25;
        return;
      } /* climate brushes: paint a temperature or moisture, clear painting (worldgen/terrain_rules.js) */
      const rr = ti === 9 ? 1.6 : R;
      for (let j = Math.max(2, Math.floor(cj - rr)); j <= Math.min(N - 3, Math.ceil(cj + rr)); j++)
        for (let i = Math.max(2, Math.floor(ci - rr)); i <= Math.min(N - 3, Math.ceil(ci + rr)); i++) {
          const d = Math.hypot(i - ci, j - cj) / rr;
          if (d > 1)
            continue;
          const c = j * N + i, f = (1 - d * d) * (1 - d * d);
          if (ti === 2)
            H[c] = Math.min(600, H[c] + s * .6 * f);
          else if (ti === 3)
            H[c] = Math.max(0, H[c] - s * .6 * f);
          else if (ti === 4)
            H[c] += ((H[c - 1] + H[c + 1] + H[c - N] + H[c + N]) / 4 - H[c]) * Math.min(1, f * s * .6);
          else if (ti === 5)
            H[c] += (this.flatH - H[c]) * Math.min(1, f * s * .4);
          else if (ti === 6) {
            if (d < .85 + .3 * (geH(i, j, 5) - .5)) {
              this.G.ID[c] = mat;
              this.G.BIO[c] = 0;
            }
          }
          else if (ti === 20 || ti === 21)
            this.G.TO[c] += (ti === 20 ? 1 : -1) * f * s * 1.2;
          else if (ti === 22 || ti === 23)
            this.G.WO[c] = clamp(this.G.WO[c] + (ti === 22 ? 1 : -1) * f * s * .05, -1, 1);
          else if (ti === 9)
            this.G.SRC[c] = 1;
          else if (ti === 10)
            this.G.SRC[c] = 0;
          else if (ti >= 11 && ti <= 14) {
            const k = c * 4 + ti - 11;
            this.G.PL[k] = Math.min(255, this.G.PL[k] + f * s * 70);
          }
          else if (ti === 15) {
            for (let k = 0; k < 4; k++) {
              this.G.PL[c * 4 + k] = Math.max(0, this.G.PL[c * 4 + k] - f * s * 120);
              if (k < 2)
                this.G.PL2[c * 4 + k] = Math.max(0, this.G.PL2[c * 4 + k] - f * s * 120);
            }
          }
          else if (ti === 16 || ti === 17) {
            const k = c * 4 + ti - 16;
            this.G.PL2[k] = Math.min(255, this.G.PL2[k] + f * s * 70);
          }
        }
      if (ti >= 20) {
        this.dClim = this.R.core.time + .25;
        return;
      }
      if (ti >= 11) {
        this.dPl = true;
        this.R.vegetation.dScatter = this.R.core.time + .35;
      }
      else {
        this.G.dT = true;
      }
    },
    /* ---------- map images ---------- */
    exportMap(P) {
      if (!this.G.H)
        return;
      const N = GE_N, cv = document.createElement('canvas');
      cv.width = cv.height = N;
      const cx = cv.getContext('2d'), im = cx.createImageData(N, N), k = GE_IO.indexOf(P.ioMap);
      for (let i = 0; i < N * N; i++) {
        let r, g, b;
        if (k === 0)
          r = g = b = Math.round(clamp(this.G.H[i] / P.ioMax, 0, 1) * 255);
        else if (k === 1)
          [r, g, b] = GE_PAL[this.G.ID[i]];
        else if (k === 2) {
          r = this.G.PL[i * 4];
          g = this.G.PL[i * 4 + 1];
          b = this.G.PL[i * 4 + 2];
        }
        else if (k === 3)
          r = g = b = this.G.PL[i * 4 + 3];
        else if (k === 5) {
          r = this.G.PL2[i * 4];
          g = this.G.PL2[i * 4 + 1];
          b = 0;
        }
        else
          r = g = b = this.G.SRC[i] > 0 ? 255 : 0;
        im.data[i * 4] = r;
        im.data[i * 4 + 1] = g;
        im.data[i * 4 + 2] = b;
        im.data[i * 4 + 3] = 255;
      }
      cx.putImageData(im, 0, 0);
      cv.toBlob(bl => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(bl);
        a.download = 'terrain-' + ['height', 'materials', 'plants', 'seaplants', 'springs', 'groundplants'][k] + '.png';
        a.click();
      });
    },
    importMap(P) {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*,.r16,.raw';
      inp.onchange = () => {
        const f = inp.files[0];
        if (!f || !this.G.H)
          return;
        if (/\.(r16|raw)$/i.test(f.name)) {
          f.arrayBuffer().then(b => this.G.importR16(P, new Uint16Array(b, 0, b.byteLength >> 1)));
          return;
        }
        const img = new Image();
        img.onload = () => {
          const N = GE_N, cv = document.createElement('canvas');
          cv.width = cv.height = N;
          const cx = cv.getContext('2d');
          cx.drawImage(img, 0, 0, N, N);
          const d = cx.getImageData(0, 0, N, N).data, k = GE_IO.indexOf(P.ioMap);
          for (let i = 0; i < N * N; i++) {
            const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
            if (k === 0)
              this.G.H[i] = (r * .299 + g * .587 + b * .114) / 255 * P.ioMax;
            else if (k === 1) {
              let best = 0, bd = 1e9;
              GE_PAL.forEach((p, q) => {
                const dd = (p[0] - r) * (p[0] - r) + (p[1] - g) * (p[1] - g) + (p[2] - b) * (p[2] - b);
                if (dd < bd) {
                  bd = dd;
                  best = q;
                }
              });
              this.G.ID[i] = best;
            }
            else if (k === 2) {
              this.G.PL[i * 4] = r;
              this.G.PL[i * 4 + 1] = g;
              this.G.PL[i * 4 + 2] = b;
            }
            else if (k === 3)
              this.G.PL[i * 4 + 3] = r;
            else if (k === 5) {
              this.G.PL2[i * 4] = r;
              this.G.PL2[i * 4 + 1] = g;
            }
            else
              this.G.SRC[i] = r > 127 ? 1 : 0;
          }
          if (k === 0) {
            this.R.water.compose(P);
            this.rel = null;
            this.G.reliefBake(P);
          } /* a new height map: the old world's fine relief no longer fits */
          this.G.dT = true;
          this.dPl = true;
          this.R.vegetation.dScatter = this.R.core.time + .3;
        };
        img.src = URL.createObjectURL(f);
      };
      inp.click();
    },
    /* A 16-bit raw height map (.r16: square, little-endian, the format terrain tools such as Terrabanana export). White = the "Height image" slider in metres above the base.
       The file's own detail is kept: the 256 grid takes its average, the relief map takes the rest. */
    importR16(P, U) {
      const N = GE_N, m = Math.round(Math.sqrt(U.length));
      if (m < 16 || m * m !== U.length) {
        this.relInfo = 'that .r16 file is not a square 16-bit height map';
        return;
      }
      const n = +P.reliefRes || 1024, F = new Float32Array(m * m), k = P.ioMax / 65535;
      for (let i = 0; i < F.length; i++)
        F[i] = U[i] * k;
      const hi = m === n ? F : (m > n && m % n === 0 ? TER.shrink(F, m, n) : TER.resize(F, m, n)), low = TER.shrink(hi, n, N), base = P.baseWater ? -P.oceanDepth : 0;
      this.G.H.set(low);
      this.R.water.compose(P);
      for (let i = 0; i < hi.length; i++)
        hi[i] += base;
      this.rel = { n, hi, low: Float32Array.from(this.G.HW), wear: new Float32Array(n * n), dep: new Float32Array(n * n), drops: 0, ms: 0 };
      this.G.reliefBake(P);
      this.relInfo = `relief from ${m}\u00b2 height file`;
      this.G.dT = true;
      this.dPl = true;
      this.R.vegetation.dScatter = this.R.core.time + .3;
    },
    /* pass 'terrain, plants, objects' (terrain) */
    passWorld(X) {
      const { P, PN, Rp, geoOn, VP, F, stride, fin, G0, visM, LV, BL, U, world, g } = X;
      target(g);
      gl.enable(gl.DEPTH_TEST);
      if (!PN)
        gl.clear(gl.DEPTH_BUFFER_BIT);
      if (this.R.frontFirst)
        this.R.frontFirst.draw(X); /* v221: the road and the car before the ground */
      if (F.prepass && geoOn && P.onTerrain !== false) {
        gl.colorMask(false, false, false, false);
        geUse(this.R.core.programs.tDepth, { ...G0(), uVP: VP, uStride: { i: stride }, uBendR: Rp, uBL: { u4: BL } });
        gl.bindVertexArray(emptyVAO);
        this.R.player.gridDraw(stride, visM, false, LV ? this.R.core.programs.tDepth : null, LV);
        gl.colorMask(true, true, true, true);
        gl.depthMask(false);
      } /* depth first: the heavy terrain shader then runs once per visible pixel */
      if (geoOn) {
        world(U, false);
        if (typeof geHoleDraw === 'function')
          geHoleDraw(P, U, X, false);
        if (fin) {
          if (P.onRoads !== false)
            this.R.roads.drawRoads(U);
          this.R.player.rootsDraw(P, U);
          if (P.onObjects !== false)
            this.R.entities.drawAll(false, U, FXR.planes(VP));
          this.R.props.propsDraw(P, U, false);
          this.R.rocks.rocksDraw(P, U, false);
          if (this.R.leaves)
            this.R.leaves.draw(P, U, false);
        }
      }
      this.R.lighting.pm('terrain, plants, objects');
    }
  } });
