/* =====================================================================
   Game Engine · camera bookmarks and repeatable shots (the render farm's in-page half).
   A bookmark is a named view: the camera (mode, orbit target and angles, or where the player stands, or where the fly camera is), the time of day, the weather,
   the quality tier and the animation clock. Going back to one puts all of that back, so a tuning shot always comes back identical.
   GE.bookmark(name)          save the view on screen (kept in this browser);  GE.bookmark(name,null) forgets it
   GE.bookmarks()             every bookmark: yours, then the standard views;   GE.bookmarks(list) replaces yours
   GE.goto(name)              go to one (a name or a bookmark object)
   GE.ready(ms)               resolves when nothing is still being built (or with what is, after ms)
   GE.shots({views,frames,every,warm,dt,type,thumb,base})
        draw each view with a fixed clock, time step and seed and return its pictures, a hash of every pixel and the frame's numbers.
        Needs the debug switch on. The page's own loop is held while a view is drawn, so nothing else moves.
   GE.survey(n,seed)          n generated views spread over the map (near, mid, low flight; several times of day), for a wide look at a scene
   Standard views (GE_BM_STD) name places by what they are ('shore', 'forest', 'road'), found on whatever world is loaded, so every tool can open on the same shots.
   ===================================================================== */
const GE_BM_STD = [
  { name: 'overview', mode: GE_CAM[0], view: { tx: 10, tz: 10, camDist: 640, pitch: 34, orbit: .75 } },
  { name: 'mid', mode: GE_CAM[0], view: { tx: 40, tz: -200, camDist: 230, pitch: 28, orbit: 2.4 } },
  { name: 'shore', mode: GE_CAM[0], at: 'shore', turn: 1.25, view: { camDist: 30, pitch: 14 } },
  { name: 'shore low sun', mode: GE_CAM[0], at: 'shore', turn: -.6, view: { camDist: 46, pitch: 9 }, hour: 18.4 },
  { name: 'sea', mode: GE_CAM[0], at: 'sea', turn: .4, view: { camDist: 38, pitch: 8 } },
  { name: 'sea fft', mode: GE_CAM[0], at: 'sea', turn: .4, view: { camDist: 38, pitch: 8 }, set: { seaModel: GE_SEAS[1], seaForce: 5 } }, /* the FFT ocean, so every release's picture check runs the wave simulation too (v100 shipped with it broken and no standard view showed it) */
  { name: 'underwater', mode: GE_CAM[3], fly: { at: 'sea', up: -3, turn: Math.PI, pitch: .05, speed: 0 } },
  { name: 'sea above', mode: GE_CAM[3], fly: { at: 'sea', up: 2.8, turn: Math.PI, pitch: -.09, speed: 0, float: 2.8 }, set: { seaModel: GE_SEAS[1], seaForce: 5 } }, /* the sea demo's four views: Above, Waterline, Underwater, and the Boat camera mode */
  { name: 'waterline', mode: GE_CAM[3], fly: { at: 'sea', up: .15, turn: Math.PI, pitch: 0, speed: 0, float: .05 } },
  { name: 'sea floor', mode: GE_CAM[3], fly: { at: 'seafloor', bed: 3.2, turn: .5, pitch: -.42, speed: 0 } }, /* on the shelf, where the light the waves gather is sharp */
  { name: 'reef', mode: GE_CAM[3], fly: { at: 'shallows', bed: 1.6, turn: 1.2, pitch: -.12, speed: 0 } },
  { name: 'kelp', mode: GE_CAM[3], fly: { at: 'kelp', bed: 2.2, turn: Math.PI, pitch: .06, speed: 0 } },
  { name: 'lake floor', mode: GE_CAM[3], fly: { at: 'lake', bed: 1.6, turn: 2.2, pitch: -.3, speed: 0 } },
  { name: 'lake close', mode: GE_CAM[0], at: 'lake', turn: .7, view: { camDist: 14, pitch: 22 } },
  { name: 'river', mode: GE_CAM[0], at: 'river', turn: .5, view: { camDist: 16, pitch: 24 } },
  { name: 'ice lake', mode: GE_CAM[0], at: 'lake', turn: .7, view: { camDist: 14, pitch: 16 }, set: { waterState: 'Ice' } },
  { name: 'lava lake', mode: GE_CAM[0], at: 'lake', turn: .7, view: { camDist: 14, pitch: 16 }, set: { waterState: 'Lava' } },
  { name: 'volcano', mode: GE_CAM[0], at: 'crater', turn: .3, view: { camDist: 300, pitch: 20 } },
  { name: 'crater', mode: GE_CAM[0], at: 'crater', turn: .2, view: { camDist: 74, pitch: 34 } },
  { name: 'lava shore', mode: GE_CAM[0], at: 'lavashore', turn: .45, view: { camDist: 90, pitch: 10 } },
  { name: 'winter', mode: GE_CAM[0], at: 'lake', turn: .7, view: { camDist: 60, pitch: 16 }, set: { season: 'Winter' } },
  { name: 'waterfall', mode: GE_CAM[0], at: 'falls', turn: 0, view: { camDist: 55, pitch: 16 } },
  { name: 'forest', mode: GE_CAM[0], at: 'forest', turn: .5, view: { camDist: 34, pitch: 12 } },
  { name: 'grass', mode: GE_CAM[0], at: 'grass', turn: .9, view: { camDist: 16, pitch: 9 } },
  { name: 'flowers', mode: GE_CAM[0], at: 'flowers', turn: 2.2, view: { camDist: 16, pitch: 14 } },
  { name: 'road', mode: GE_CAM[0], at: 'road', turn: .25, view: { camDist: 26, pitch: 10 } },
  { name: 'peak', mode: GE_CAM[0], at: 'peak', turn: 1.1, view: { camDist: 120, pitch: 22 } },
  { name: 'lake', mode: GE_CAM[0], at: 'lake', turn: .7, view: { camDist: 60, pitch: 16 } },
  { name: 'top down', mode: GE_CAM[0], view: { tx: 0, tz: 0, camDist: 520, pitch: 85, orbit: 0 } },
  { name: 'player third', mode: GE_CAM[1], player: { at: 'spawn' } },
  { name: 'player first', mode: GE_CAM[2], player: { at: 'spawn' } },
  { name: 'player road', mode: GE_CAM[1], player: { at: 'road' } },
  { name: 'fly', mode: GE_CAM[3], fly: { at: 'shore', up: 38, turn: Math.PI, pitch: -.12, speed: 30 } },
  /* the sky from the inside (v200): below, just above and high over the clouds, the way to space, dusk and night. Every release's check looks at these (tools/pe_check.cjs) */
  { name: 'sky under clouds', mode: GE_CAM[3], fly: { at: 'shore', up: 260, turn: Math.PI, pitch: -.02, speed: 0 }, hour: 13 },
  { name: 'sky over clouds', mode: GE_CAM[3], fly: { at: 'shore', up: 900, turn: Math.PI, pitch: -.08, speed: 0 }, hour: 13 },
  { name: 'sky high', mode: GE_CAM[3], fly: { at: 'shore', up: 2600, turn: Math.PI, pitch: -.14, speed: 0 }, hour: 13 },
  { name: 'sky edge of space', mode: GE_CAM[3], fly: { at: 'shore', up: 7000, turn: Math.PI, pitch: -.22, speed: 0 }, hour: 13 },
  { name: 'sky dusk', mode: GE_CAM[3], fly: { at: 'shore', up: 1700, turn: Math.PI, pitch: -.1, speed: 0 }, hour: 18.4 },
  { name: 'sky night', mode: GE_CAM[3], fly: { at: 'shore', up: 3000, turn: Math.PI, pitch: -.14, speed: 0 }, hour: 23 },
  /* where the map's own sea meets the open sea (v204): close to the line, over a corner, from the side, and straight down from 1.5 to 20 km. Every release's check measures the colour step there (tools/pe_check.cjs) */
  { name: 'map edge close', mode: GE_CAM[3], fly: { map: [-.133, 60, -.622], yaw: .35, pitch: -.35, speed: 0 }, hour: 13 },
  { name: 'map edge', mode: GE_CAM[3], fly: { map: [-.067, 150, -.711], yaw: .5, pitch: -.45, speed: 0 }, hour: 13 },
  /* the map's edge from the water itself (v213): half under, and just above it. Where the map's water, the finer mesh round the camera and the planet's sea have to agree */
  { name: 'map edge waterline', mode: GE_CAM[3], fly: { map: [.5122, .12, 0], yaw: -1.57, pitch: 0, speed: 0 }, hour: 13 },
  { name: 'map edge skim', mode: GE_CAM[3], fly: { map: [.5122, .6, 0], yaw: -1.57, pitch: 0, speed: 0 }, hour: 13 },
  { name: 'map edge corner', mode: GE_CAM[3], fly: { map: [-.68, 230, -.68], yaw: .78, pitch: -.34, speed: 0 }, hour: 13 },
  { name: 'map edge side', mode: GE_CAM[3], fly: { map: [0, 900, -2.89], yaw: 0, pitch: -.33, speed: 0 }, hour: 13 },
  { name: 'map above 1500 m', mode: GE_CAM[3], fly: { map: [0, 1500, 0], yaw: 0, pitch: -1.55, speed: 0 }, hour: 13 },
  { name: 'map above 4 km', mode: GE_CAM[3], fly: { map: [0, 4000, 0], yaw: 0, pitch: -1.55, speed: 0 }, hour: 13 },
  { name: 'map above 9 km', mode: GE_CAM[3], fly: { map: [0, 9000, 0], yaw: 0, pitch: -1.55, speed: 0 }, hour: 13 },
  { name: 'map above 20 km', mode: GE_CAM[3], fly: { map: [0, 20000, 0], yaw: 0, pitch: -1.55, speed: 0 }, hour: 13 },
  { name: 'effect object', mode: GE_CAM[0], at: 'effect', view: { pitch: 8 } },
  { name: 'sunset', mode: GE_CAM[0], view: { tx: 10, tz: 10, camDist: 420, pitch: 16, orbit: -1.9 }, hour: 18.6 },
  { name: 'night', mode: GE_CAM[0], view: { tx: 10, tz: 10, camDist: 300, pitch: 20, orbit: .75 }, hour: 23.5 },
  { name: 'night flashlight', mode: GE_CAM[1], player: { at: 'road' }, hour: 23.5, set: { spot: GE_SPOTS[1] } },
  { name: 'storm', mode: GE_CAM[0], at: 'shore', turn: 2.2, view: { camDist: 60, pitch: 12 }, weather: 'Storm' },
  { name: 'snow', mode: GE_CAM[0], at: 'forest', turn: -1, view: { camDist: 50, pitch: 14 }, weather: 'Snow' },
  { name: 'sandstorm', mode: GE_CAM[0], at: 'road', turn: 2, view: { camDist: 40, pitch: 12 }, weather: 'Sandstorm' },
  { name: 'planet', mode: GE_CAM[0], view: { tx: 10, tz: 10, camDist: 160000, pitch: 30, orbit: .75 } },
  { name: 'map materials', mode: GE_CAM[0], view: { tx: 0, tz: 0, camDist: 640, pitch: 60, orbit: 0 }, set: { view: GE_VIEWS[2] } },
  { name: 'map water', mode: GE_CAM[0], view: { tx: 0, tz: 0, camDist: 640, pitch: 60, orbit: 0 }, set: { view: GE_VIEWS[3] } },
  { name: 'map plants', mode: GE_CAM[0], view: { tx: 0, tz: 0, camDist: 640, pitch: 60, orbit: 0 }, set: { view: GE_VIEWS[6] } },
  { name: 'map shadows', mode: GE_CAM[0], view: { tx: 40, tz: -200, camDist: 230, pitch: 28, orbit: 2.4 }, set: { view: GE_VIEWS[7] } },
];
Predator.part('camera', { fields: ["bmA", "bmAt", "bmL", "ot", "sayEl", "sayT"], methods: {
    bmUser() {
      if (!this.bmL) {
        try {
          this.bmL = JSON.parse(localStorage.getItem('pe_bookmarks') || '[]') || [];
        }
        catch (e) {
          this.bmL = [];
        }
      }
      return this.bmL;
    },
    bmStore() {
      try {
        localStorage.setItem('pe_bookmarks', JSON.stringify(this.bmL || []));
      }
      catch (e) { }
    },
    bmFind(name) {
      if (name && typeof name === 'object')
        return name;
      const n = String(name).toLowerCase();
      return this.G.bmUser().find(b => String(b.name).toLowerCase() === n) || GE_BM_STD.find(b => b.name === n) || null;
    },
    /* the view on screen, as a bookmark */
    bmTake(name) {
      const P = state.game_engine.fx, Y = this.R.player.ply, F = this.G.fly, mi = GE_CAM.indexOf(P.camMode), r = v => +(+v).toFixed(3), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
      const b = { name: name || 'View ' + (this.G.bmUser().length + 1), mode: P.camMode, view: { tx: r(P.tx), tz: r(P.tz), ty: r(P.ty || 0), camDist: r(P.camDist), pitch: r(P.pitch), orbit: r(wrap(P.orbit + (this.ot || 0))), fov: P.fov }, hour: r(P.hour), weather: P.weather, tier: this.R.tiers.tierNow || null, t: r((this.R.core.time || 0) % 3600) };
      if ((mi === 1 || mi === 2) && Y)
        b.player = { pos: Y.pos.map(r), yaw: r(Y.yaw), pitch: r(Y.pitch), fpPitch: r(Y.fpPitch), camD: r(Y.camD) };
      if (mi === 3 && F)
        b.fly = { pos: [r(F.x), r(F.y), r(F.z)], yaw: r(F.yaw), pitch: r(F.pitch), speed: r(F.speed) };
      if (mi === 3 && F && F.float != null)
        b.fly.float = F.float;
      return b;
    },
    /* A place named by what it is, found on the loaded world: {x,z,a}; a = the heading (as the orbit angle: sin a along x, cos a along z) that points out from the
       island's middle, or along the road. Found once per world. */
    bmAnchor(key) {
      const C = this.bmA && this.bmA.gen === this.R.terrain.genN ? this.bmA : (this.bmA = { gen: this.R.terrain.genN });
      if (C[key])
        return C[key];
      if (!this.R.terrain.heights)
        return { x: 0, z: 0, a: 0 };
      const N = GE_N, S = this.R.terrain.size, HW = this.R.terrain.heights, PL = this.R.terrain.PL, PL2 = this.R.terrain.PL2, OC = this.R.terrain.OC, WD = this.R.water.WD, out = (x, z) => ({ x, z, a: Math.atan2(x, z) });
      const best = score => {
        let b = -1e30, bi = N >> 1, bj = N >> 1;
        for (let j = 8; j < N - 8; j += 2)
          for (let i = 8; i < N - 8; i += 2) {
            const s = score(j * N + i);
            if (s > b) {
              b = s;
              bi = i;
              bj = j;
            }
          }
        return out(((bi + .5) / N - .5) * S, ((bj + .5) / N - .5) * S);
      };
      const near = (A, o, c) => A[c * 4 + o] + .5 * (A[(c - 4) * 4 + o] + A[(c + 4) * 4 + o] + A[(c - 4 * N) * 4 + o] + A[(c + 4 * N) * 4 + o]), trees = c => near(PL, 0, c) + near(PL, 1, c), dry = c => HW[c] > 2 && !(OC && OC[c]) && !(WD && WD[c * 4] > .05);
      if (key === 'crater' || key === 'lavashore')
        return this.R.volcano && this.R.volcano.spot(key === 'lavashore') || this.G.bmAnchor('peak'); /* not kept: the eruption may start later */
      let A;
      if (key === 'spawn') {
        const s = this.R.player.playSpawnAt();
        A = { x: s[0], z: s[2], a: s[3] };
      }
      else if (key === 'shore' || key === 'sea') {
        const th = 1.9, hs = S / 2;
        let r = 1;
        for (; r > .2; r -= .004)
          if (this.R.terrain.heightAt(Math.cos(th) * r * hs, Math.sin(th) * r * hs) > .3)
            break;
        const d = r * hs + (key === 'sea' ? 70 : 0);
        A = out(Math.cos(th) * d, Math.sin(th) * d);
      }
      else if (key === 'seafloor' || key === 'shallows') { /* out from the shore until the bed lies this deep (or the deepest place there is) */
        const B = this.G.bmAnchor('shore'), l = Math.hypot(B.x, B.z) || 1, want = key === 'seafloor' ? -9 : -4.5;
        let d = l, dh = 0, dd = l;
        for (; d < S * .72; d += 2) {
          const h = this.R.terrain.heightAt(B.x / l * d, B.z / l * d);
          if (h < dh) {
            dh = h;
            dd = d;
          }
          if (h < want)
            break;
        }
        A = out(B.x / l * dd, B.z / l * dd);
      }
      else if (key === 'kelp') { /* the tall sea plant with the most company, seen from the open side */
        const V = this.R.vegetation.veg, K = [];
        for (const a of V && V.ch || [])
          for (let q = 0; q < a.length; q += 10)
            if (a[q + 8] === 3 && a[q + 6] > 2.5)
              K.push([a[q], a[q + 2], a[q + 6]]);
        let b = null, bs = -1;
        for (const k of K) {
          let s = Math.min(k[2], 8);
          for (const o of K)
            if (Math.abs(o[0] - k[0]) < 14 && Math.abs(o[1] - k[1]) < 14)
              s += 2;
          if (s > bs) {
            bs = s;
            b = k;
          }
        }
        if (!b)
          return this.G.bmAnchor('shallows');
        const l = Math.hypot(b[0], b[1]) || 1;
        A = { x: b[0] + b[0] / l * 7, z: b[1] + b[1] / l * 7, a: Math.atan2(b[0], b[1]) };
      }
      else if (key === 'river') /* the fastest wide water that is not a lake or a fall */
        A = best(c => {
          const w = c => WD[c * 4] > .12 ? 1 : 0, sp = WD ? Math.hypot(WD[c * 4 + 1], WD[c * 4 + 2]) : 0;
          return WD && !(OC && OC[c]) && HW[c] > 1 && WD[c * 4] > .15 && WD[c * 4] < 1.6 ? Math.min(sp, 2) + .35 * (w(c - 1) + w(c + 1) + w(c - N) + w(c + N) + w(c - 2) + w(c + 2)) - 3 * Math.abs(HW[c + 1] - HW[c - 1]) / (S / N) / 4 : -9;
        });
      else if (key === 'peak')
        A = best(c => HW[c]);
      else if (key === 'forest')
        A = best(c => dry(c) ? trees(c) : -1);
      else if (key === 'grass')
        A = best(c => dry(c) ? near(PL2, 0, c) - trees(c) * 2 : -1e9);
      else if (key === 'flowers')
        A = best(c => dry(c) ? near(PL2, 1, c) - trees(c) : -1e9);
      else if (key === 'falls') {
        const F = (this.R.water.falls || []).slice().sort((a, b) => b.h * b.w - a.h * a.w)[0];
        A = F ? { x: F.base[0], z: F.base[2], a: Math.atan2(F.dir[0], F.dir[1]) } : best(c => WD && !(OC && OC[c]) && HW[c] > 1 ? WD[c * 4] : -1);
      } /* the biggest waterfall's foot, looking back up at it (no falls: the lake) */
      else if (key === 'lake')
        A = best(c => WD && !(OC && OC[c]) && HW[c] > 1 ? WD[c * 4] : -1);
      else if (key === 'road') {
        const r = this.R.terrain.roads && this.R.terrain.roads[0];
        if (r && r.n > 4) {
          const k = Math.floor(r.n / 3), k2 = Math.min(r.n - 1, k + 2);
          A = { x: r.pts[k * 3], z: r.pts[k * 3 + 1], a: Math.atan2(r.pts[k2 * 3] - r.pts[k * 3], r.pts[k2 * 3 + 1] - r.pts[k * 3 + 1]) };
        }
        else {
          const s = this.R.player.playSpawnAt();
          A = { x: s[0], z: s[2], a: s[3] };
        }
      }
      else if (key === 'effect') {
        const o = this.R.entities.orb;
        A = o ? { x: o.c[0], z: o.c[2], a: Math.atan2(o.c[0], o.c[2]), orb: o } : out(0, 0);
        return A;
      } /* the effect object can move: not kept */
      else
        A = out(0, 0);
      return C[key] = A;
    },
    /* go to a bookmark. o.base: settings put under the bookmark's own (the render farm's scene); o.tier===false leaves the quality tier alone. Returns what GE.set reported. */
    bmApply(b, o = {}) {
      const P = state.game_engine.fx, set = { ...(o.base || {}) }, V = { ...(b.view || {}) }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), sea = this.R.water.seaBase ? 0 : -1e9, lim = v => clamp(v, -900, 900);
      if (b.at) {
        const A = this.G.bmAnchor(b.at);
        V.tx = lim(A.x);
        V.tz = lim(A.z);
        if (V.orbit == null)
          V.orbit = A.a + (b.turn || 0);
        if (A.orb) {
          V.ty = Math.max(0, A.orb.c[1] - Math.max(this.R.terrain.heightAt(A.x, A.z), 0) - 2);
          if (V.camDist == null)
            V.camDist = A.orb.s * 3.4;
        }
        else if (V.ty == null)
          V.ty = 0;
      }
      for (const k of ['tx', 'tz', 'ty', 'camDist', 'pitch', 'orbit', 'fov'])
        if (V[k] != null)
          set[k] = k === 'orbit' ? +wrap(V[k]).toFixed(3) : V[k];
      if (b.mode)
        set.camMode = b.mode;
      if (b.hour != null)
        set.hour = b.hour;
      if (b.weather)
        set.weather = b.weather;
      if (b.tier && o.tier !== false && b.tier !== this.R.tiers.tierNow)
        set.tier = b.tier; /* the tier is only touched when the bookmark's is not the one in use: choosing a tier puts its table back over any tweaks */
      Object.assign(set, b.set || {});
      const diff = {};
      for (const k in set)
        if (P[k] !== set[k])
          diff[k] = set[k];
      const res = Object.keys(diff).length ? GE.set(diff) : { set: [], unknown: [], fixed: {} };
      this.ot = 0;
      this.R.tiers.tierCheck(P);
      this.R.player.sync(P);
      const Y = this.R.player.playInit(), mi = GE_CAM.indexOf(P.camMode);
      if (mi === 1 || mi === 2) {
        const p = b.player || {};
        let pos = p.pos, yaw = p.yaw;
        if (!pos) {
          const A = this.G.bmAnchor(p.at || b.at || 'spawn');
          pos = [A.x, Math.max(this.R.terrain.heightAt(A.x, A.z), sea) + GP_HALF + GP_R + .3, A.z];
          if (yaw == null)
            yaw = (p.at || b.at) === 'road' ? A.a + Math.PI : Math.atan2(A.x, A.z);
        }
        Y.pos = pos.slice();
        Y.yaw = yaw ?? 0;
        Y.pitch = p.pitch ?? .42;
        Y.fpPitch = p.fpPitch ?? 0;
        Y.camD = p.camD ?? 5.2;
        Y.vel = [0, 0, 0];
        Y.ms = RP.createMotorState();
        Y.spawned = true;
        Y.genN = this.R.terrain.genN;
        Y.depth = 0;
      }
      if (mi === 3) {
        const f = b.fly || {};
        if (!this.G.fly)
          this.G.flyStart();
        let pos = f.pos || (f.map && [f.map[0] * this.R.terrain.size, f.map[1], f.map[2] * this.R.terrain.size]), yaw = f.yaw; /* map: x and z in map widths from the middle, height in m */
        if (!pos) {
          const A = this.G.bmAnchor(f.at || b.at || 'spawn');
          pos = [A.x, f.bed != null ? this.R.terrain.heightAt(A.x, A.z) + f.bed : Math.max(this.R.terrain.heightAt(A.x, A.z), sea) + (f.up ?? 30), A.z]; /* bed: metres above the ground, under water or not */
          if (yaw == null)
            yaw = A.a + (f.turn || 0);
        }
        Object.assign(this.G.fly, { x: pos[0], y: pos[1], z: pos[2], yaw: yaw ?? 0, pitch: f.pitch ?? 0, roll: 0, yawV: 0, pitchV: 0, speed: f.speed ?? 30, float: f.float ?? null });
      }
      this.bmAt = b.name;
      return res;
    },
    /* n views spread evenly over the map (a Halton sequence), each one of four kinds in turn: close orbit, mid orbit, low flight, high orbit; times of day rotate too */
    bmSurvey(n = 100, seed = 1) {
      const H = (i, b) => {
        let f = 1, r = 0;
        while (i > 0) {
          f /= b;
          r += f * (i % b);
          i = Math.floor(i / b);
        }
        return r;
      }, S = this.R.terrain.size || 1000, hours = [13.5, 9, 16.5, 18.4, 13.5, 22.5, 11, 7.2], L = [];
      for (let i = 0; i < n; i++) {
        const k = i + 1 + seed * 97, x = clamp((H(k, 2) - .5) * S * .86, -900, 900), z = clamp((H(k, 3) - .5) * S * .86, -900, 900), q = H(k, 5), u = H(k, 7), kind = i % 4, hour = hours[(i >> 2) % hours.length], name = 'survey ' + String(i + 1).padStart(3, '0');
        if (kind === 0)
          L.push({ name, mode: GE_CAM[0], view: { tx: x, tz: z, ty: 0, camDist: Math.round(14 + q * 50), pitch: Math.round(6 + u * 22), orbit: +((q * 2 - 1) * 3.1).toFixed(2) }, hour });
        else if (kind === 1)
          L.push({ name, mode: GE_CAM[0], view: { tx: x, tz: z, ty: 0, camDist: Math.round(110 + q * 260), pitch: Math.round(14 + u * 30), orbit: +((u * 2 - 1) * 3.1).toFixed(2) }, hour });
        else if (kind === 2)
          L.push({ name, mode: GE_CAM[3], fly: { pos: [x, Math.max(this.R.terrain.heightAt ? this.R.terrain.heightAt(x, z) : 0, 0) + 6 + Math.round(q * 40), z], yaw: +((u * 2 - 1) * 3.1).toFixed(2), pitch: +(-.05 - q * .2).toFixed(2), speed: 30 }, hour });
        else
          L.push({ name, mode: GE_CAM[0], view: { tx: x * .4, tz: z * .4, ty: 0, camDist: Math.round(420 + q * 500), pitch: Math.round(24 + u * 40), orbit: +((q * 2 - 1) * 3.1).toFixed(2) }, hour });
      }
      return L;
    },
    /* the buttons: save the view on screen, and step through the saved and standard views */
    bmNext(d = 1) {
      const L = [...this.G.bmUser(), ...GE_BM_STD], i = L.findIndex(b => b.name === this.bmAt), b = L[((i < 0 ? (d > 0 ? -1 : 0) : i) + d + L.length) % L.length];
      this.G.bmApply(b, { tier: false });
      this.G.say(`view: ${b.name}`);
      return b;
    },
    /* a short message over the view, gone after two seconds */
    say(t) {
      if (typeof document === 'undefined')
        return;
      let d = this.sayEl;
      if (!d) {
        d = this.sayEl = document.createElement('div');
        d.style.cssText = 'position:fixed;left:50%;top:46px;transform:translateX(-50%);padding:6px 14px;border-radius:14px;background:rgba(18,20,26,.72);color:#fff;font:500 12.5px system-ui,sans-serif;z-index:60;pointer-events:none;transition:opacity .4s';
        document.body.appendChild(d);
      }
      d.textContent = t;
      d.style.opacity = 1;
      clearTimeout(this.sayT);
      this.sayT = setTimeout(() => {
        d.style.opacity = 0;
      }, 1800);
    },
  } });
Object.assign(GE, {
  bookmark(name, v) {
    const G = GameEngine, L = G.bmUser();
    if (v === null) {
      const i = L.findIndex(b => b.name === name);
      if (i >= 0) {
        L.splice(i, 1);
        G.bmStore();
      }
      return i >= 0;
    }
    const b = G.bmTake(name), i = L.findIndex(q => q.name === b.name);
    if (i >= 0)
      L[i] = b;
    else
      L.push(b);
    G.bmStore();
    G.bmAt = b.name;
    return b;
  },
  bookmarks(list) {
    const G = GameEngine;
    if (Array.isArray(list)) {
      G.bmL = list.filter(b => b && b.name);
      G.bmStore();
    }
    return [...G.bmUser().map(b => ({ ...b, yours: true })), ...GE_BM_STD];
  },
  goto(name, o) {
    const G = GameEngine, b = G.bmFind(name);
    if (!b)
      return { error: 'no bookmark called ' + name, names: this.bookmarks().map(q => q.name) };
    const r = G.bmApply(b, o || {});
    return { bookmark: b.name, ...r };
  },
  ready(ms = 120000) {
    const t0 = performance.now();
    let ok = 0;
    return new Promise(res => {
      const t = setInterval(() => {
        const w = Predator.R.core.busyNow();
        ok = w.length ? 0 : ok + 1;
        if (ok >= 3 || performance.now() - t0 > ms) {
          clearInterval(t);
          res({ ready: !w.length, waiting: w, ms: Math.round(performance.now() - t0) });
        }
      }, 120);
    });
  },
  survey(n, seed) {
    return GameEngine.bmSurvey(n, seed);
  },
  seed(n) {
    return Predator.R.core.seed(n);
  },
  /* Draw views repeatably. views: names or bookmark objects (default: your bookmarks, or the standard views when you have none). frames pictures per view, `every` frames
     apart, after `warm` frames; dt the fixed time step (s). type 'image/png' | 'image/jpeg' | 'none' (hashes only); thumb: longest side in px for a small JPEG instead.
     base: settings under every view. Each view = the scene as it was when the run started + base + the view's own settings, so one view's weather never leaks into the next.
     water: n restarts the rivers and lakes and bakes them after exactly n simulation steps (the farm uses 600), so two runs draw the same water. */
  async shots(o = {}) {
    const G = GameEngine, P = state.game_engine.fx;
    if (!PE_DEBUG)
      return { error: 'the debug switch is off: tick Debug (top left) or call GE.debug(true) first' };
    if (G.shotBusy)
      return { error: 'a run is already going' };
    G.shotBusy = true;
    const mine = G.bmUser(), views = (o.views || (mine.length ? mine : GE_BM_STD)).map(v => G.bmFind(v)).filter(Boolean), frames = o.frames || 1, every = Math.max(1, o.every || 6), warm = o.warm ?? 10, dt = o.dt || 1 / 30, out = [];
    const keys = new Set(['hour', 'weather', 'tier', 'camMode']);
    for (const b of views)
      for (const k in (b.set || {}))
        keys.add(k);
    for (const k in (o.base || {}))
      keys.add(k);
    const scene0 = {};
    for (const k of keys)
      scene0[k] = P[k];
    const before = G.bmTake('before the run');
    before.tier = null;
    if (o.water != null && Predator.R.water.bakeAtStep !== (o.water | 0))
      Predator.R.water.waterFixed(o.water); /* rivers and lakes from a fixed number of steps, so two runs match */
    try {
      for (const b of views) {
        G.bmApply(b, { base: { ...scene0, ...(o.base || {}) }, tier: o.tier });
        const rd = await this.ready(o.wait ?? 180000);
        G.bmA = null;
        G.bmApply(b, { base: { ...scene0, ...(o.base || {}) }, tier: o.tier }); /* again once the world is up: places named by what they are need the finished map */
        const row = { name: b.name, bookmark: b, ready: rd.ready, waiting: rd.waiting, frames: [] };
        Predator.R.core.capBegin({ t: b.t ?? 60, seed: b.seed ?? 1, dt });
        try {
          for (let i = 0; i < warm; i++)
            Predator.R.core.capFrame();
          for (let k = 0; k < frames; k++) {
            for (let i = 0; i < (k ? every - 1 : 0); i++)
              Predator.R.core.capFrame();
            Predator.R.gui.statT = -9;
            Predator.R.core.capFrame();
            row.frames.push(this._grab(o, Predator.R.core.capture.n));
          }
          const pr = this.probe();
          row.meta = { size: FXHost.size(), t0: b.t ?? 60, dt, warm, every, seed: b.seed ?? 1, tier: pr.tier, hour: +P.hour.toFixed(3), weather: P.weather, camera: pr.camera, calls: pr.calls, tris: pr.tris, texMB: pr.texMB, trees: pr.trees, bushes: pr.bushes, grass: pr.grass, readout: Predator.R.gui.stat || '' };
        }
        finally {
          Predator.R.core.capEnd();
        }
        out.push(row);
        if (o.each)
          await o.each(row);
        await new Promise(r => setTimeout(r, 0));
      }
    }
    finally {
      G.bmApply(before, { base: scene0, tier: false });
      G.shotBusy = false;
    }
    return out;
  },
  _grab(o, n) {
    const px = FXHost.grab(), [w, h] = FXHost.size();
    let hsh = 2166136261;
    for (let i = 0; i < px.length; i++) {
      hsh ^= px[i];
      hsh = Math.imul(hsh, 16777619);
    }
    const f = { frame: n, hash: (hsh >>> 0).toString(16).padStart(8, '0') }, c = gl.canvas;
    if (o.thumb) {
      const k = o.thumb / Math.max(w, h), t = document.createElement('canvas');
      t.width = Math.max(1, Math.round(w * k));
      t.height = Math.max(1, Math.round(h * k));
      t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
      f.url = t.toDataURL('image/jpeg', o.quality ?? .85);
    }
    else if (o.type !== 'none')
      f.url = c.toDataURL(o.type || 'image/png', o.quality);
    return f;
  },
});
Predator.button(['Save this view (bookmark)', () => {
    const b = GE.bookmark();
    GameEngine.say(`saved: ${b.name}`);
  }], ['Next saved view', () => GameEngine.bmNext(1)]);
