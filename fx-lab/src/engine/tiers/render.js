/* Predator Engine · tiers · from ge_render.js (split by system in v99) */
Object.assign(GameEngine, {
  /* the performance director: looks at the camera and the scene every frame and switches each saving on only where it pays */
  director(P, eye, cam) {
    const mode = P.perf, auto = mode === 'Auto (director)', all = mode === 'All on', now = this.now(), F = this.pf || (this.pf = { bias: 1, fps: 60, last: now, occOff: 0, occLow: 0 }), why = F.why = {};
    const dtF = Math.min(.25, (now - F.last) / 1000);
    F.fps += (1 / Math.max(dtF, 1e-3) - F.fps) * .08;
    F.last = now;
    F.auto = auto;
    const ground = Math.max(this.hAt(eye[0], eye[2]), this.sea > -1e3 ? 0 : -1e4), agl = eye[1] - ground, orb = P.orbit + this.ot, moved = F.pe ? Math.hypot(eye[0] - F.pe[0], eye[1] - F.pe[1], eye[2] - F.pe[2]) + Math.abs(orb - F.po) * 50 : 9;
    F.pe = eye.slice();
    F.po = orb;
    const turned = cam && F.pf ? (1 - V3.dot(cam.f, F.pf)) * 600 : 0;
    if (cam)
      F.pf = cam.f.slice();
    const moving = moved + turned > .02;
    F.moving = moving; /* turning the camera counts as moving (first person and fly look around without the eye moving) */
    if (P.hour !== F.ph || P.plants !== F.pp) {
      F.ph = P.hour;
      F.pp = P.plants;
      this.shDirty = true;
    }
    const dirty = this.shDirty || this.veg.queue.length > 0 || this.live;
    F.bias = auto && this.tierK ? this.tierK.bias : 1; /* detail distance comes from the quality tier, set once at load; the frame rate no longer changes it */
    /* dynamic resolution: once detail is already cut back and the frame rate is still short, draw the 3D scene smaller and scale it up; give it back when there is room */
    F.rs = 1; /* always drawn at full size: no dynamic or capped resolution */
    if (mode === 'All off') {
      Object.assign(F, { frustum: false, occl: false, prepass: false, planar: true, stride: 1, shInt: [1, 1, 1, 1], cloudEvery: 1, lod: false, cull: false, shaderLod: 1e6, tlod: false, pomOn: true });
      return F;
    }
    F.tlod = true;
    F.pomOn = all ? false : (this.tierK ? this.tierK.pom : true); /* ground parallax occlusion in Auto: from the quality tier (occlusion from Medium up, the one-step offset below) */
    F.cull = F.lod = F.frustum = true;
    if (all)
      F.occl = true;
    else if (eye[1] > (this.peakY || 100) + 12) {
      F.occl = false;
      why.occl = 'off, camera is above all terrain';
    }
    else if (this.frameN < F.occOff) {
      F.occl = false;
      why.occl = 'off, it hid nothing here';
    }
    else {
      F.occl = true;
      why.occl = 'on, hills can hide things';
    }
    F.prepass = all || (P.pitch < 32 && agl < 160);
    why.pre = F.prepass ? 'on, grazing view' : 'off, looking down';
    F.planar = all || P.pitch < 55;
    {
      const sd = F.stride || 1;
      F.stride = all ? 1 : sd === 1 ? (P.camDist > 330 ? 2 : 1) : sd === 2 ? (P.camDist < 280 ? 1 : P.camDist > 810 ? 4 : 2) : (P.camDist < 700 ? 2 : 4);
    } /* with a dead band, so the mesh does not flip at the border */
    F.shInt = all ? [1, 2, 3, 4] : dirty ? [1, 1, 1, 1] : (moving || P.dayRun) ? [1, 2, 3, 4] : [2, 16, 24, 32];
    F.cloudEvery = all ? 1 : (moving || P.dayRun ? 1 : F.still > 60 ? 3 : 2);
    F.still = moving ? 0 : (F.still || 0) + 1; /* still camera and sun: the far shadow bands are reused for up to half a second, the sky every 2nd or 3rd frame */ /* ground detail is one mode for the whole frame: on near the ground or zoomed in, faded out over a second when far (no ring sweeping across the land) */
    F.nearK = F.nearK ?? 1;
    F.nearK += (((P.camDist < 320 || agl < 70) ? 1 : 0) - F.nearK) * Math.min(1, dtF * 2.5);
    F.shaderLod = all ? 160 : 150 * F.nearK * (F.bias < .5 ? .75 : 1);
    return F;
  },
  /* texture size level for this frame: three sizes by camera distance with a dead band between them; a change is faded in over time, one change at a time */
  texScale(P) {
    const now = this.now(), SC = [1, .38, .15], up = [105, 370], dn = [85, 300], d = P.camDist;
    let T = this.tsc;
    if (!T)
      T = this.tsc = { a: d < 95 ? 0 : d < 335 ? 1 : 2, f: 1, t: now }, T.b = T.a;
    const dt = Math.min(.1, (now - T.t) / 1000);
    T.t = now;
    let lv = T.b;
    if (lv < 2 && d > up[lv])
      lv++;
    else if (lv > 0 && d < dn[lv - 1])
      lv--;
    if (T.f >= 1) {
      T.a = T.b;
      if (lv !== T.b) {
        T.b = lv;
        T.f = 0;
      }
    }
    else
      T.f = Math.min(1, T.f + dt / .9);
    return [SC[T.a], SC[T.b], T.a === T.b ? 0 : T.f * T.f * (3 - 2 * T.f)];
  }
});
