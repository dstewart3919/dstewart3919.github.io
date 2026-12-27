/* Predator Engine · sky · from ge_render.js (split by system in v99) */
class SkySystem extends PESystem {
  static key = 'sky';
  static needs = ['terrain', 'lighting', 'wind', 'water', 'frame', 'planet'];
  static uses = ['reflfix']; /* asked for when they are there */
  constructor() {
    super('sky', { label: 'Sky, atmosphere and clouds', file: 'sky/render.js', groups: ['Sky & light'] });
    this.csR = null;
    this.csWarm = null;
    this.csOver = 0;
    this.cshSig = null;
    this.cshT = null;
    this.shSig = null;
  }
  isOn(P) {
    return P.onClouds !== false;
  }
  /* the engine's old names go on working: they read and call through to this system */
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, { "csR": "csR", "csWarm": "csWarm", "cshSig": "cshSig", "cshT": "cshT", "shSig": "shSig" }, { "cloudShadowU": "cloudShadowU", "passClouds": "passClouds", "passSky": "passSky", "flareU": "flareU", "light": "light" });
  }
  /* where the scene reads cloud shadows from: the cloud engine's baked map (slid by how far the wind has carried the clouds since it was drawn), or one baked here for the skybox */
  cloudShadowU(P, csR, L, HW2, ck, cwind) {
    const none = { uCsT: { tex: FXR.refl.dummy2D().tex }, uCsU: [0, 0, 0, 0] };
    if (P.cloudShadow <= 0)
      return none;
    if (csR) {
      if (!CloudSurf.shOK || !CloudSurf.tSh)
        return none;
      const d = (cwind - CloudSurf.shWind) / (2 * HW2 * ck);
      return { uCsT: { tex: CloudSurf.tSh }, uCsU: [1 / (2 * HW2), d * Math.cos(.336), d * Math.sin(.336), 1] };
    }
    if (!this.cshT)
      this.cshT = fbo(256, 256);
    const sig = L.map(v => v.toFixed(3)).join() + '|' + HW2;
    if (sig !== this.cshSig) {
      this.cshSig = sig;
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      pass(this.R.core.programs.csBake, { uSunL: L, uHalf: HW2 }, this.cshT);
    }
    return { uCsT: this.cshT, uCsU: [1 / (2 * HW2), 0, 0, 1] };
  }
  /* pass 'clouds (volumetric sky)' (sky) */
  passClouds(X) {
    const { P, RF, sunUp, L, sunC, skyT, skyH, gnd, cloud, eye, fov, aspect, cam, volK, F, PN, atmK } = X; /* sky: procedural cubemap (skybox, and reflection fallback); optional volumetric clouds drawn by the Cloud Lab engine */
    const envU = { uSunL: L, uSunC: sunC, uSkyT: skyT, uSkyH: skyH, uGnd: gnd, uCloud: cloud, uNoCloud: P.onClouds === false ? 1 : 0, uEnv: { i: sunUp ? 0 : 2 }, ...(this.R.reflfix ? this.R.reflfix.envU(P) : null) }, sig = JSON.stringify(envU);
    if (P.sky === GE_SKY[2])
      this.R.lighting.atmSky(P, L, gnd);
    else {
      const q = v => Array.isArray(v) || v instanceof Float32Array ? Array.from(v, x => Math.round(x * 400) / 400) : v, sigQ = JSON.stringify(Object.fromEntries(Object.entries(envU).map(([k, v]) => [k, q(v)])));
      /* v155: the sky cube is redrawn only when the sun or the sky has changed by a visible amount (values rounded to 1/400), and while the day runs one face a frame;
         a jump (a new hour, a preset) still redraws all six at once */
      if (sigQ !== this.R.lighting.envSig) {
        const first = !this.R.lighting.envSig, step = P.dayRun && !first;
        this.R.lighting.envSig = sigQ;
        this.G.envU = envU;
        this.G.envFace = step ? (this.G.envFace ?? 0) : null; /* a change during a round carries on round the faces with the new sky */
        if (!step) {
          for (let i = 0; i < 6; i++) {
            const b = RF.faceBasis(i);
            pass(this.R.core.programs.skyGen, { ...envU, uRo: [0, 0, 0], uF: b.f, uR: b.r, uU: b.u, uAspect: 1, uZoom: 1 }, this.R.core.skyState.faces[i]);
          }
          this.R.core.skyState.mip();
        }
      }
      if (this.G.envFace != null) {
        const i = this.G.envFace, b = RF.faceBasis(i);
        pass(this.R.core.programs.skyGen, { ...this.G.envU, uRo: [0, 0, 0], uF: b.f, uR: b.r, uU: b.u, uAspect: 1, uZoom: 1 }, this.R.core.skyState.faces[i]);
        if (++this.G.envFace >= 6) {
          this.G.envFace = null;
          this.R.core.skyState.mip();
        }
      }
    }
    let skyMode = 1, csR = null, cloudR = 0;
    const HW2 = Math.max(1800, this.R.terrain.size * 2.5), ck = P.cloudScale * 420 / this.R.terrain.size, /* the cloud layer keeps its height relative to the world, so a bigger island does not put the camera inside it */ own = P.cloudWindSrc === 'Own (old fixed drift)', cwind = own ? this.R.wind.cloudOwn(this.R.core.time) : this.R.wind.cloudX, wk = this.R.wind.now.speed / 10; /* v175: the global wind, gusts included */
    if (typeof CloudSurf !== 'undefined' && typeof CloudLab3D !== 'undefined' && P.sky === GE_SKY[0] && volK > .002 && P.onClouds !== false) { /* the page's cloud engine, where the page has it; v140: Clouds off skips the cloud engine's march entirely (the clear cubemap sky instead) */
      if (!CloudLab3D._ready) {
        CloudLab3D.init();
        CloudLab3D._ready = true;
      }
      CloudSurf.init();
      if (CloudSurf.ok) {
        const skip = !!this.csR && ((F.cloudEvery > 1 && this.R.core.frameN % F.cloudEvery !== 0) || !!(this.R.water.uw && this.R.water.uw.under && this.R.water.uw.mode === 1)); /* well under the water the sky is only a blur through the surface: the last clouds are reused */
        F.csSkip = skip;
        /* v200: over the planet the clouds bend with it, down to its own horizon; and where its air is drawn as a pass of its own (from about 1.7 km up) that air lies behind the clouds: the sky is drawn bare and the final pass lays the clouds over all of it */
        cloudR = PN && P.cloudCurve !== false && P.cloudRise ? PN.R : 0;
        if (!skip)
          /* v216: 0 = the clouds are in the sky picture and only laid over what lies behind them (what suits a view from the ground: leaves and haze meet a cloudy sky); 1 = the sky is bare and
             the clouds are laid over everything once. It jumped from one to the other at 1,500 m, in the middle of the layer, and up to there the haze over the sea brought in the sky picture's clouds a
             second time, shifted (ghost edges, stripes on far ones). Now it fades over from below the clouds' base to it */
          this.csOver = cloudR > 0 ? (atmK > 0 ? 1 : P.cloudOne === false ? 0 : geSS(.55 * 1340 / ck, 1340 / ck, PN.alt)) : 0;
        const r = skip ? this.csR : CloudSurf.render({ x: eye[0] * ck, z: eye[2] * ck, alt: P.cloudRise ? Math.max(eye[1], 0) * ck + 60 : 60 + 1150 * (1 - Math.exp(-Math.max(eye[1], 0) * ck / 1150)), B: { f: cam.f, r: cam.r, u: cam.u }, fov: aspect >= 1 ? fov : 2 * Math.atan(Math.tan(fov / 2) * aspect) }, { cov: P.coverage, hour: P.hour, ev: 0, qv: { Low: 0, Medium: 1, High: 2 }[P.cloudQ] ?? 0, layers: false, ground: 0, time: this.R.core.time, wind: cwind, windDir: own ? .336 : this.R.wind.now.deg * Math.PI / 180, dt: this.R.core.lastDt || .016, grade: false, out: P.skyDirect === false ? null : X.buf.sky, skyEvery: P.skyTable === false, teleport: !this.csWarm, temporalMin: .06, scale: P.cloudRes || 0, checker: P.cloudChecker === true, half: P.halfClouds === true, steps: P.cloudMarch, reach: P.cloudReach === false ? 0 : 90000, fix: P.cloudFix !== false, up: P.cloudBuild === true, radius: cloudR * ck, bareSky: this.csOver, near: P.skyHide !== false && PN && cloudR > 0 && X.geoOn && P.onTerrain !== false ? .8 * ck * Math.min(P.distFog > 0 ? (P.distFog + Math.max(X.agl0 || 0, 0) * 12) * .3 : 1e9, 1.2 / (Math.max(P.fog, .12) * .0012)) : 0, shadow: (P.cloudShadow > 0 && (this.R.core.frameN % 6 === 0 || P.dayRun || this.shSig !== (this.shSig = [P.hour, P.coverage, ck, HW2].join('|')))) ? { res: 384, half: HW2 * ck, alt: 60 } : null, base: 1400, top: 9400, K: {}, tint: { ground: [.18, .42, .55] } });
        this.csWarm = true;
        csR = this.csR = r;
        gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        if (!skip && !r.out) /* v205: drawn straight into the sky picture (skyDirect) */
          pass(CloudLab3D.out, { uS: { tex: r.hdr }, uM: { tex: r.meter }, uMode: 0, uNight: r.night, uDeep: r.deep, uWB: r.wb, uEV: 0, uTM: 0, uPE: 1 }, X.buf.sky);
        skyMode = 0;
      }
    }
    this.R.lighting.pm('clouds (volumetric sky)');
    Object.assign(X, { skyMode, csR, HW2, ck, cwind, wk, cloudR: csR ? cloudR : 0, cloudOver: csR && cloudR > 0 ? this.csOver : 0 });
  }
  /* pass 'sky' (sky) */
  passSky(X) {
    const { RF, eye, aspect, zoom, PN, cam, skyMode, g } = X;
    if (!PN) {
      if (skyMode === 0)
        pass(this.R.core.programs.bgTex, { uS: X.buf.sky }, g);
      else {
        geUse(this.R.core.programs.bgCube, FXR.camU(eye, cam, zoom, aspect));
        RF.bindCube(this.R.core.programs.bgCube, 'uSkyCube', X.buf.env.tex, 8);
        target(g);
        gl.bindVertexArray(quadVAO);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    this.R.lighting.pm('sky');
  }
  /* where the sun is on screen, for the lens flare (and the god rays): on the planet the view is the planet camera's */
  flareU(P, cb, zoom, aspect, sc) {
    const L = this.R.frame.sunL || [0, 1, 0], z = V3.dot(L, cb.f), st = Math.max(0, GE_FLARES.indexOf(P.flare)), m = Math.max(sc[0], sc[1], sc[2], 1e-3);
    return { u: [z > .02 ? st : 0, P.flareI ?? 1, z > .02 ? V3.dot(L, cb.r) / z * zoom / aspect * .5 + .5 : -9, z > .02 ? V3.dot(L, cb.u) / z * zoom * .5 + .5 : -9], c: sc.map(v => v / m) };
  }
  light() {
    if (!this.R.frame.cam || !this.R.frame.sunL)
      return [.5, .7];
    if (this.R.planet.pcam) {
      const b = this.R.planet.pcam.camB, z = V3.dot(this.R.frame.sunL, b.f);
      if (z <= .01)
        return [.5, -4];
      return [V3.dot(this.R.frame.sunL, b.r) / z * (this.R.frame.zf || 2) / (this.R.frame.aspect || 1) * .5 + .5, V3.dot(this.R.frame.sunL, b.u) / z * (this.R.frame.zf || 2) * .5 + .5];
    }
    const r = this.R.frame.cam.ro;
    return camProject(this.R.frame.cam, [r[0] + this.R.frame.sunL[0] * 1e5, r[1] + this.R.frame.sunL[1] * 1e5, r[2] + this.R.frame.sunL[2] * 1e5], this.R.frame.zf || 2);
  }
}
Predator.forward('sky', { "cloudShadowU": "cloudShadowU", "passClouds": "passClouds", "passSky": "passSky", "flareU": "flareU", "light": "light" }); /* the engine's old method names, usable from load (see Predator.forward) */
/* the clouds' weather map and their shadows on the ground, in the shared uniforms (stage 2) */
Predator.uniforms('sky', 2, function (X) {
  const { P, csR, RF, L, HW2, ck, cwind } = X;
  return { uWx: { tex: csR ? CloudSurf.tWeather : RF.dummy2D().tex }, uCSp: [ck, P.cloudShadow, P.coverage], ...this.cloudShadowU(P, csR, L, HW2, ck, cwind), uCSo: [cwind * Math.cos(.336), cwind * Math.sin(.336)] };
});
