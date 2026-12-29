/* =====================================================================
   Predator Engine · roads (roads/roads.js). A road is a line drawn on the map: smoothed, graded, the ground cut and filled under it, its verges
   turned to gravel, and drawn as a ribbon lying on the terrain. Old form (methods on the engine object): roadAdd, roadNear, roadGrade, roadSeat, roadVerge, roadMesh, drawRoads.
   Its shader is GE_PROG.road (roads/shaders.js). Moved out of terrain in v112.
   ===================================================================== */
Predator.system('roads', { label: 'Roads', file: 'roads/roads.js', isOn: P => P.roads !== false });
Predator.part('roads', { fields: ["RM", "bridges", "road", "roadSeated"], methods: {
    /* A road is a line drawn on the map: smoothed, given an even gradient, the ground cut and filled to carry it (never across a river: there it is left as a bridge deck),
       its shoulders turned to gravel and flowers sown along both sides. It is drawn as a ribbon lying on the terrain, with the road texture running along it. */
    roadAdd(P, pts, type, w, closed, minY) {
      if (pts.length < 2)
        return;
      let q = pts.map(p => [p[0], p[1]]);
      for (let it = 0; it < 2; it++) {
        const o = [];
        const n = q.length;
        if (!closed)
          o.push(q[0]);
        for (let k = 0; k < (closed ? n : n - 1); k++) {
          const a = q[k], b = q[(k + 1) % n];
          o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]);
        }
        if (!closed)
          o.push(q[n - 1]);
        q = o;
      }
      if (closed)
        q.push(q[0]);
      const ds = 2;
      const measure = q => {
        const out = [q[0]];
        let acc = 0;
        for (let k = 1; k < q.length; k++) {
          let a = q[k - 1];
          const b = q[k];
          let L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          while (acc + L >= ds) {
            const f = (ds - acc) / L;
            a = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
            out.push(a);
            L = Math.hypot(b[0] - a[0], b[1] - a[1]);
            acc = 0;
          }
          acc += L;
        }
        return out;
      };
      let out = measure(q);
      /* A bend is never tighter than the road can turn. Where the line turns more sharply than a radius of 1.7 half-widths plus 2 m, the points there are eased toward
         their neighbours until it does not, and the line is measured out again. A corner drawn too sharp folded the ribbon's inner edge over itself and left a point on the
         outer one. Roads without such a corner are not moved at all. */
      {
        const rmin = w * .5 * 1.7 + 2, m = out.length;
        let any = false;
        for (let it = 0; it < 120; it++) {
          let moved = 0;
          const o = out.map(p => [p[0], p[1]]);
          for (let k = closed ? 0 : 1; k < (closed ? m : m - 1); k++) {
            const a = o[(k - 1 + m) % m], b = o[k], c = o[(k + 1) % m], ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1], la = Math.hypot(ux, uz), lb = Math.hypot(vx, vz);
            if (la < 1e-6 || lb < 1e-6)
              continue;
            if (Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) * rmin > (la + lb) * .5) {
              out[k] = [b[0] * .5 + (a[0] + c[0]) * .25, b[1] * .5 + (a[1] + c[1]) * .25];
              moved++;
            }
          }
          if (!moved)
            break;
          any = true;
        }
        if (any)
          out = measure(closed ? [...out, out[0]] : out);
      }
      if (closed)
        out.push(out[0]); /* close the loop exactly */
      const n = out.length;
      if (n < 3)
        return;
      let y = out.map(p => this.R.terrain.heightAt(p[0], p[1]));
      const lo = minY != null ? minY : (this.R.water.seaBase ? 1.3 : -1e9), win = Math.max(2, Math.round(28 / ds));
      /* where the line crosses a river the deck runs level from bank to bank, so the water passes under it and never over it */
      const N = GE_N, S = this.R.terrain.size, RD = this.R.terrain.RD, inR = out.map(p => {
        if (!RD)
          return false;
        const i = clamp(Math.floor((p[0] / S + .5) * N), 0, N - 1), j = clamp(Math.floor((p[1] / S + .5) * N), 0, N - 1);
        return RD[j * N + i] < 4.2;
      });
      const span = () => {
        for (let k = 0; k < n; k++)
          if (inR[k]) {
            let a = k - 1, b = k;
            while (b < n && inR[b])
              b++;
            if (a >= 0 && b < n) {
              const top = Math.max(y[a], y[b]);
              for (let m = k; m < b; m++)
                y[m] = Math.max(y[m], top + .25);
              (this.bridges = this.bridges || []).push([out[(k + b) >> 1][0], out[(k + b) >> 1][1]]);
            }
            k = b;
          }
      };
      span();
      for (let it = 0; it < 4; it++) {
        const o = y.slice();
        for (let k = 0; k < n; k++) {
          let t = 0, m = 0;
          for (let d = -win; d <= win; d++) {
            const kk = closed ? ((k + d) % (n - 1) + (n - 1)) % (n - 1) : clamp(k + d, 0, n - 1);
            t += o[kk];
            m++;
          }
          y[k] = t / m;
        }
      }
      span();
      /* no step where the road climbs onto a bridge's deck: each point is lifted to the mean of its two neighbours when it lies below it, six times over. The deck keeps its
         height; the 25 cm step at each end becomes a ramp some 12 m long that the land's 3.5 m grid can follow. A smooth road moves by millimetres. */
      for (let it = 0; it < 6; it++) {
        const o = y.slice(), e = closed ? n - 1 : n;
        for (let k = closed ? 0 : 1; k < (closed ? n - 1 : n - 1); k++) {
          const a = o[closed ? (k - 1 + e) % e : k - 1], b = o[closed ? (k + 1) % e : k + 1];
          y[k] = Math.max(o[k], (a + b) * .5);
        }
        if (closed)
          y[n - 1] = y[0];
      }
      y = y.map(v => Math.max(v, lo));
      const r = { pts: new Float32Array(n * 3), n, type, w, closed: !!closed };
      for (let k = 0; k < n; k++) {
        r.pts[k * 3] = out[k][0];
        r.pts[k * 3 + 1] = out[k][1];
        r.pts[k * 3 + 2] = y[k];
      }
      this.R.terrain.roads.push(r);
      this.G.roadGrade(P, r);
      this.G.roadSeat(P);
      this.G.roadVerge(P, r);
    },
    /* nearest road sample to every cell near the road: calls f(cell, distance in half-widths, sample) */
    roadNear(r, reach, f) {
      const N = GE_N, S = this.R.terrain.size, cell = S / N, hw = r.w / 2, R = reach * hw, pts = r.pts;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k < r.n; k++) {
        x0 = Math.min(x0, pts[k * 3]);
        x1 = Math.max(x1, pts[k * 3]);
        z0 = Math.min(z0, pts[k * 3 + 1]);
        z1 = Math.max(z1, pts[k * 3 + 1]);
      }
      const i0 = Math.max(2, Math.floor(((x0 - R) / S + .5) * N)), i1 = Math.min(N - 3, Math.ceil(((x1 + R) / S + .5) * N)), j0 = Math.max(2, Math.floor(((z0 - R) / S + .5) * N)), j1 = Math.min(N - 3, Math.ceil(((z1 + R) / S + .5) * N)), st = Math.max(1, Math.floor(cell / 2 / 2));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = ((i + .5) / N - .5) * S, z = ((j + .5) / N - .5) * S;
          let bd = 1e18, bk = 0;
          for (let k = 0; k < r.n; k += st) {
            const dx = x - pts[k * 3], dz = z - pts[k * 3 + 1], d = dx * dx + dz * dz;
            if (d < bd) {
              bd = d;
              bk = k;
            }
          }
          const dn = Math.sqrt(bd) / hw;
          if (dn < reach)
            f(j * N + i, dn, bk);
        }
    },
    /* the bed is flat across the road and well past its edges, eases back into the land over several road-widths, and that whole strip is then smoothed so no bump or gully runs up to the road */
    roadGrade(P, r) {
      const base = this.R.water.seaBase ? -P.oceanDepth : 0, H = this.R.terrain.H, HW = this.R.terrain.heights, RD = this.R.terrain.RD, N = GE_N, wide = Math.max(1, (this.R.terrain.size / N) / (r.w / 2)), cells = [], wts = [];
      const RM = this.RM || (this.RM = new Uint8Array(N * N)), pt = r.pts, S = this.R.terrain.size;
      /* The ground is brought up (or cut down) to the road itself: each cell takes the road's height at the nearest point ON the line, measured along the segment it falls beside,
         so the land under the ribbon is the same sloping plane as the ribbon and not a flight of steps. Cells that carry the road are marked (RM) so later passes leave them alone. */
      this.G.roadNear(r, 9 * wide, (c, dn, k) => {
        if (RD && RD[c] < 2.6)
          return;
        const ci = c % N, cj = (c / N) | 0, x = ((ci + .5) / N - .5) * S, z = ((cj + .5) / N - .5) * S;
        let y = pt[k * 3 + 2], bd = 1e18;
        for (let a = k - 1; a <= k; a++) {
          const b = a + 1;
          if (a < 0 || b >= r.n)
            continue;
          const ax = pt[a * 3], az = pt[a * 3 + 1], ex = pt[b * 3] - ax, ez = pt[b * 3 + 1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / Math.max(ex * ex + ez * ez, 1e-9), 0, 1), dx = x - ax - ex * t, dz = z - az - ez * t, d2 = dx * dx + dz * dz;
          if (d2 < bd) {
            bd = d2;
            y = pt[a * 3 + 2] + (pt[b * 3 + 2] - pt[a * 3 + 2]) * t;
          }
        }
        if (y < .6 && this.R.water.seaBase)
          return;
        if (r.type === 2 && this.G.bwPiles && this.G.bwPiles(P, HW[c], y))
          return;
        if (dn < 2.4 * wide)
          RM[c] = 1;
        const w = 1 - geSS(2.4 * wide, 7 * wide, dn);
        if (w > 0) {
          H[c] = Math.max(0, H[c] + (y - HW[c]) * w);
          HW[c] = base + H[c];
        }
        cells.push(c);
        wts.push((1 - geSS(2.4 * wide, 9 * wide, dn)) * geSS(2.4 * wide, 3.4 * wide, dn));
      });
      for (let it = 0; it < 5; it++) {
        const B = cells.map(c => (H[c - 1] + H[c + 1] + H[c - N] + H[c + N]) * .25);
        for (let q = 0; q < cells.length; q++) {
          const c = cells[q];
          H[c] += (B[q] - H[c]) * .7 * wts[q];
          HW[c] = base + H[c];
        }
      }
    },
    /* The land never stands above a road. For every stretch of every road, the cells under it and a cell and a half to each side are held at or below the road's own
       height there, less GE_ROAD_SINK. Where two stretches at different heights lie close together (a hairpin on a slope, a bridge's ramp, two roads meeting) the cell takes
       the lower one, so the lower road is never buried and the upper one overhangs. Run for all roads each time one is added: it only ever lowers, so the order does not matter.
       Without this the ground took the height of whichever stretch was nearest, and stood up to 1 m above the road's edge on tight bends (the car then sank into the road). */
    roadSeat(P) {
      const base = this.R.water.seaBase ? -P.oceanDepth : 0, H = this.R.terrain.H, HW = this.R.terrain.heights, N = GE_N, S = this.R.terrain.size, cell = S / N, RM = this.RM || (this.RM = new Uint8Array(N * N));
      let n = 0, deep = 0;
      for (const r of this.R.terrain.roads) {
        const pt = r.pts, reach = r.w / 2 + cell * 1.5;
        for (let a = 0; a < r.n - 1; a++) {
          const ax = pt[a * 3], az = pt[a * 3 + 1], ay = pt[a * 3 + 2], ex = pt[a * 3 + 3] - ax, ez = pt[a * 3 + 4] - az, ey = pt[a * 3 + 5] - ay, L2 = ex * ex + ez * ez;
          if (L2 < 1e-6)
            continue;
          const L = Math.sqrt(L2);
          const i0 = Math.max(2, Math.floor(((Math.min(ax, ax + ex) - reach) / S + .5) * N)), i1 = Math.min(N - 3, Math.ceil(((Math.max(ax, ax + ex) + reach) / S + .5) * N)), j0 = Math.max(2, Math.floor(((Math.min(az, az + ez) - reach) / S + .5) * N)), j1 = Math.min(N - 3, Math.ceil(((Math.max(az, az + ez) + reach) / S + .5) * N));
          for (let j = j0; j <= j1; j++)
            for (let i = i0; i <= i1; i++) {
              const x = ((i + .5) / N - .5) * S - ax, z = ((j + .5) / N - .5) * S - az, t = (x * ex + z * ez) / L2;
              if (t < -.02 || t > 1.02)
                continue;
              const lat = Math.abs(x * ez - z * ex) / L;
              if (lat > reach)
                continue;
              const c = j * N + i, top = ay + ey * clamp(t, 0, 1) - GE_ROAD_SINK, over = HW[c] - top;
              if (over > 0) {
                H[c] = Math.max(0, H[c] - over);
                HW[c] = base + H[c];
                n++;
                if (over > deep)
                  deep = over;
              }
              if (lat < r.w / 2 + cell)
                RM[c] = 1;
            }
        }
      }
      this.roadSeated = { cells: n, deepest: +deep.toFixed(2) };
    },
    /* The roadside, dressed so the road meets the land the way a built road does. Under the road and just past its edge: the bed (gravel; packed dirt under a dirt track;
       nothing under a boardwalk), bare of plants. Then a shoulder one cell wide: dirt where the land is green or wooded, with a little thin grass and no trees, bushes or
       flowers; sand, rock, snow, ice and lava keep their own ground there, so on a beach the bed's stones thin out into the sand. Past the shoulder, flowers are sown and the
       trees thinned, as before. The ground shader blends each band into the next with the materials' own height maps (parallax textures), so stones sit proud of the dirt. */
    roadVerge(P, r) {
      const PL = this.R.terrain.PL, PL2 = this.R.terrain.PL2, ID = this.R.terrain.ID, BIO = this.R.terrain.BIO, HW = this.R.terrain.heights, wide = Math.max(1, (this.R.terrain.size / GE_N) / (r.w / 2)), fw = 9 / (r.w / 2), wet = this.R.water.seaBase ? .4 : -1e9, KEEP = GE_ROAD_KEEP;
      this.G.roadNear(r, 1.4 * wide + fw, (c, dn, k) => {
        if (HW[c] < wet)
          return;
        if (dn < 1.25 * wide) {
          PL[c * 4] = PL[c * 4 + 1] = PL[c * 4 + 2] = 0;
          PL2[c * 4] = PL2[c * 4 + 1] = 0;
          if (r.type !== 2) {
            const sand = ID[c] === 0 && this.R.water.seaBase && HW[c] < (P.beachH ?? 0) + .6;
            ID[c] = r.type === 1 ? 6 : sand ? 25 : 17;
            BIO[c] = 0;
          }
        } /* on a beach the bed is darker shore stone, so it shows against the pale sand */
        else if (dn < 2.2 * wide) {
          PL[c * 4] = PL[c * 4 + 1] = PL[c * 4 + 2] = 0;
          PL2[c * 4 + 1] = 0;
          PL2[c * 4] = Math.floor(PL2[c * 4] * .3);
          /* ground left to the rules (id 0) is sand below the beach line and snow near the snow line: those keep their own ground too */
          const auto = ID[c] === 0, beach = auto && this.R.water.seaBase && HW[c] < (P.beachH ?? 0) + .6, snow = auto && HW[c] > (P.snowH ?? 1e9) - 3;
          if (r.type !== 2 && !KEEP.has(ID[c]) && ID[c] !== 17 && !beach && !snow)
            ID[c] = 6;
        }
        else if (ID[c] !== 14 && ID[c] !== 5 && ID[c] !== 15 && ID[c] !== 19) {
          PL2[c * 4 + 1] = Math.max(PL2[c * 4 + 1], 150 + Math.floor(105 * geH(c % GE_N, (c / GE_N) | 0, 3)));
          PL[c * 4] *= .35;
          PL[c * 4 + 1] *= .35;
        }
      });
    },
    roadMesh() {
      if (this.road) {
        if (this.road.ml && this.R.meshlets)
          this.R.meshlets.free(this.road.ml);
        gl.deleteVertexArray(this.road.vao);
        gl.deleteBuffer(this.road.vb);
        gl.deleteBuffer(this.road.ib);
        this.road = null;
      }
      const V = [], I = [];
      let base = 0;
      /* where two roads meet or cross, the lesser one (dirt under gravel under boardwalk under asphalt) dissolves into the other, and the better road is drawn on top */
      const PR = [3, 0, 2, 1], order = this.R.terrain.roads.slice().sort((a, b) => PR[a.type] - PR[b.type]);
      for (const r of order) {
        const p = r.pts, n = r.n, hw = r.w / 2, over = this.R.terrain.roads.filter(o => o !== r && PR[o.type] > PR[r.type]);
        let sl = 0, LL = 0;
        for (let k = 1; k < n; k++)
          LL += Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 1] - p[k * 3 - 2]);
        for (let k = 0; k < n; k++) {
          const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
          let tx = p[b * 3] - p[a * 3], tz = p[b * 3 + 1] - p[a * 3 + 1];
          if (r.closed && (k === 0 || k === n - 1)) {
            tx = p[3] - p[(n - 2) * 3];
            tz = p[4] - p[(n - 2) * 3 + 1];
          }
          const L = Math.hypot(tx, tz) || 1;
          tx /= L;
          tz /= L;
          if (k)
            sl += Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 1] - p[k * 3 - 2]);
          let fe = r.closed ? 1 : clamp(Math.min(sl, LL - sl) / (r.w * 1.6), 0, 1);
          for (const o of over) {
            let bd = 1e18;
            for (let m = 0; m < o.n; m += 2) {
              const dx = p[k * 3] - o.pts[m * 3], dz = p[k * 3 + 1] - o.pts[m * 3 + 1], d = dx * dx + dz * dz;
              if (d < bd)
                bd = d;
            }
            fe = Math.min(fe, clamp((Math.sqrt(bd) - o.w * .42) / (r.w * 1.1), 0, 1));
          }
          for (let q = 0; q < 5; q++) {
            const o = (q / 4 - .5) * r.w;
            V.push(p[k * 3] - tz * o, p[k * 3 + 1] + tx * o, p[k * 3 + 2], 20 + r.type + .49 * fe, q / 4, sl / r.w, tx, tz);
          }
          if (k < n - 1)
            for (let q = 0; q < 4; q++) {
              const a0 = base + k * 5 + q;
              I.push(a0, a0 + 5, a0 + 1, a0 + 1, a0 + 5, a0 + 6);
            }
        }
        base += n * 5;
      }
      if (!I.length)
        return;
      const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      this.road = { vao, vb, ib, n: I.length, V, I }; /* V, I: for renderer/pe_front_first.js, which lets go of them */
      const Z = this.R.meshlets;
      if (Z) { /* in stretches along the road, in the order they are laid (they blend) */
        const pos = new Float32Array(V.length / 8 * 3);
        for (let v = 0, o = 0; o < V.length; v += 3, o += 8) {
          pos[v] = V[o];
          pos[v + 1] = V[o + 2];
          pos[v + 2] = V[o + 1];
        }
        this.road.ml = Z.make({ name: 'roads', pos, idx: I, ib, ranges: [[0, I.length, 1]], grow: 4 });
      }
    },
    /* the ribbon's triangles: the stretches in view (renderer/pe_meshlets.js), or all of it */
    roadDraw(U) {
      const R = this.road, Z = this.R.meshlets;
      this.roadVP = U ? U.uVP : this.roadVP;
      if (!Z || Z.draw(R.ml, this.roadVP, { bendR: this.R.planet && this.R.planet.bendR || 0 }) < 0)
        gl.drawElements(gl.TRIANGLES, R.n, gl.UNSIGNED_INT, 0);
    },
    drawRoads(U) {
      const R = this.road, pr = this.R.core.programs.road;
      if (!R || !R.n || !this.R.texcomp.matT2)
        return;
      geUse(pr, !this.R.groundContact ? U : { ...U, ...this.R.groundContact.u(U, 'roads') });
      gl.activeTexture(gl.TEXTURE14);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.R.texcomp.matT);
      gl.uniform1i(pr.u.uMat, 14);
      gl.activeTexture(gl.TEXTURE13);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.R.texcomp.matT2);
      gl.uniform1i(pr.u.uMat2, 13);
      gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      const FF = this.R.frontFirst;
      gl.polygonOffset(FF && FF.road ? 0 : -2, -6); /* v221: with the road in the depth buffer already no push by slope: on flat road that is metres, and what lies behind a crest showed through it */
      gl.bindVertexArray(R.vao);
      this.roadDraw(U);
      if (this.G.roadDepthPass)
        this.G.roadDepthPass(pr, R);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.bindVertexArray(quadVAO);
    }
  } });
