/* Predator Engine · gui · from ge_render.js (split by system in v99) */
/* the read-out after the passes (v132): a part of the gui system; its own state (stat, statT, planetInfo) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('gui', { fields: ["stat", "statT", "planetInfo"], methods: {
    /* after the passes: the read-out (gui) */
    frameEnd(X) {
      const { P, PN, alt, volK, geoOn, F, skyMode, NC } = X;
      this.R.lighting.pmEnd();
      if (PE_DEBUG && (this.R.core.time - (this.statT ?? -9) > .25 || (this.R.lighting.prof && this.R.lighting.prof.on))) {
        this.statT = this.R.core.time; /* the read-out text: only with the debug switch on, rebuilt four times a second, not every frame */
        const vc = this.R.vegetation.veg.cnt;
        this.planetInfo = PN ? `planet ${P.planetR} km, camera ${alt < 2000 ? Math.round(alt) + ' m' : (alt / 1000).toFixed(1) + ' km'} up${geoOn ? '' : ', island painted (too far for its geometry)'}${volK < 1 && volK > 0 ? ', clouds handing over' : ''}` : '';
        this.stat = `water: ${this.R.water.stateText} \u00b7 ${this.R.water.simPasses} sim passes/frame \u00b7 ${this.R.vegetation.veg.queue.length ? 'growing plants ' + (this.R.vegetation.veg.total - this.R.vegetation.veg.queue.length) + '/' + this.R.vegetation.veg.total : (vc[0] + vc[1]) + ' trees, ' + vc[2] + ' bushes, ' + vc[3] + ' sea plants, ' + vc[4] + ' grass clumps'} · ${NC} cascades · ${skyMode === 0 ? 'volumetric clouds' : 'skybox'}`;
        if (GE_WX[P.weather])
          this.stat += ' || weather ' + P.weather + ' \u00b7 ' + (this.R.weather.wxN || 0) + ' particles';
        if (this.R.lighting.prof && this.R.lighting.prof.res)
          this.stat += ' || pass times (ms, ' + this.R.lighting.prof.n + ' frames): ' + this.R.lighting.prof.res;
        if (P.perfHud && F.st) {
          const t = F.st, w = F.why;
          this.stat += ` || perf ${P.perf.split(' ')[0]} ${Math.round(F.fps)} fps \u00b7 tier ${this.R.tiers.tierNow || '?'} \u00b7 frustum ${F.frustum ? 'on' : 'off'} \u00b7 occlusion ${w.occl || (F.occl ? 'on' : 'off')} \u00b7 depth pre-pass ${w.pre || (F.prepass ? 'on' : 'off')} \u00b7 sea mirror ${F.planar ? 'on' : 'off'} \u00b7 terrain mesh ${this.R.renderer.lvOn ? 'by detail level, ' + Math.round((this.R.renderer.tTris || 0) / 1000) + 'k triangles' : '1/' + F.stride} \u00b7 ground parallax ${this.R.renderer.pomOn ? 'occlusion' : 'offset'}${this.R.renderer.nzOn ? ', noise texture' : ''} \u00b7 shadows ${F.shDrawn}/${NC} redrawn${this.R.lighting.spOn ? (F.spSh ? ' + spot light' : ' + spot light (kept)') : ''} \u00b7 clouds ${F.csSkip ? 'reused' : 'drawn'} \u00b7 detail ${Math.round(F.bias * 100)}% | chunks ${t.chVis} seen, ${t.chFr} outside view, ${t.chOcc} hidden | plants ${t.near} near, ${t.far} far, ${t.spr || 0} sprites, ${t.culled} skipped, ${F.draws} draws`;
        }
      }
    },
    hud() {
      return this.stat || '';
    }
  } });
