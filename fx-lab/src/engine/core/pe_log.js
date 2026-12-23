/* =====================================================================
   Predator Engine · crash and error log, and the on-screen report (so bugs that only show on a phone can be found).
   Always on, and cheap: it only listens. It records page errors, failed promises, engine errors (the red box), shader and shader-variant failures and a lost
   GPU context, each with the frame, the tier and the shader flags in force, and keeps the last 20 in this browser. The Report button (top left, beside Debug:
   shown while Debug is ticked, or as soon as anything has been recorded) opens one page of plain text to screenshot or copy:
   the device and its limits, the tier, the scene, what the world is still building, the frame's numbers, what each pass drew (draw calls, triangles, any GL
   error straight after it) and the recorded errors.
   GE.report()        the report as text (asks the next frames to check each pass; call again a second later for the pass lines)
   GE.crashes()       the recorded errors          GE.crashClear()   forget them
   ===================================================================== */
class CrashLog extends PESystem {
  static key = 'log';
  static needs = ['terrain', 'player', 'frame', 'texcomp', 'water', 'renderer'];
  static uses = ['tiers', 'frametime', 'workers', 'heavyJobs', 'bgJobs', 'propsMap', 'changed', 'sceneGraph', 'drawSort', 'pools', 'entityMgr', 'gamestate', 'gpuTest', 'overdraw', 'wind', 'rocks', 'treedraw', 'ssr', 'reflfix', 'rtrace', 'groundContact', 'emissive', 'destruct', 'nav', 'navDyn', 'steps', 'soundwk', 'horizon', 'worldCache', 'webgpu', 'worldRules', 'holes', 'detailmesh', 'postAudit', 'emissiveMat', 'probes', 'terrainfix', 'clusters', 'lightMap', 'groundstate', 'shadowFilter', 'shaftMedium', 'bedShadow', 'grassgpu', 'leaves', 'worldStream', 'texcap', 'velocity', 'taaSharp', 'simstep', 'net', 'assets', 'textures', 'targets', 'shaders', 'matMgr', 'anim', 'animTest', 'interiors', 'costs']; /* asked for when they are there */
  constructor() {
    super('log', { label: 'Crash and error log, device report', file: 'pe_log.js' });
    this.list = [];
    try {
      this.list = JSON.parse(localStorage.getItem('pe_crash') || '[]') || [];
    }
    catch (e) { }
    this.old = this.list.length;
    this.hook();
  }
  add(kind, msg, more) {
    try {
      const G = typeof GameEngine !== 'undefined' ? GameEngine : {}, m = String(msg).slice(0, 700), last = this.list[this.list.length - 1];
      if (last && last.kind === kind && last.msg === m) {
        last.n = (last.n || 1) + 1;
        last.at = new Date().toISOString();
      }
      else {
        this.list.push({ at: new Date().toISOString(), kind, msg: m, frame: G.frameN | 0, tier: G.tierNow || null, flags: typeof GE_VF !== 'undefined' ? GE_VF : '', ...(more || {}) });
        if (this.list.length > 20)
          this.list.splice(0, this.list.length - 20);
      }
      try {
        localStorage.setItem('pe_crash', JSON.stringify(this.list));
      }
      catch (e) { }
      this.badge();
    }
    catch (e) { }
  }
  clear() {
    this.list = [];
    this.old = 0;
    try {
      localStorage.removeItem('pe_crash');
    }
    catch (e) { }
    this.badge();
  }
  hook() {
    if (typeof window === 'undefined')
      return;
    const self = this;
    if (typeof showErr === 'function') {
      const base = showErr;
      showErr = function (m, err) {
        self.add(/Shader error|Link error/.test(String(m)) ? 'shader' : 'engine', m, err && err.stack ? { stack: String(err.stack).slice(0, 500) } : null);
        base(m);
      };
    } /* the page's red error box */
    window.addEventListener('error', ev => {
      const m = String(ev.message).slice(0, 700), e = this.list[this.list.length - 1], where = String(ev.filename || '').split('/').pop().split('?')[0] + ':' + ev.lineno + ':' + ev.colno, stack = ev.error && ev.error.stack ? String(ev.error.stack).slice(0, 500) : undefined;
      if (e && e.msg === m) {
        e.where = where;
        if (stack)
          e.stack = stack;
        try {
          localStorage.setItem('pe_crash', JSON.stringify(this.list));
        }
        catch (q) { }
      }
      else
        this.add('error', m, { where, stack });
    });
    window.addEventListener('unhandledrejection', ev => {
      const r = ev.reason;
      this.add('promise', r && r.message ? r.message : String(r), r && r.stack ? { stack: String(r.stack).slice(0, 500) } : null);
    });
    if (typeof canvas !== 'undefined' && canvas) {
      canvas.addEventListener('webglcontextlost', () => this.add('gpu context lost', 'the browser took the GPU context away (often memory); reload the page'));
      canvas.addEventListener('webglcontextrestored', () => this.add('gpu context restored', ''));
    }
    if (typeof document !== 'undefined') {
      const go = () => this.badge();
      if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', go);
      else
        setTimeout(go, 0);
    }
  }
  /* the Report button: there while Debug is ticked, or once anything has been recorded */
  badge() {
    if (typeof document === 'undefined')
      return;
    const top = document.getElementById('top');
    if (!top)
      return;
    let b = this.btn;
    if (!b) {
      b = this.btn = document.createElement('button');
      b.id = 'peRep';
      b.style.cssText = 'margin:0 6px 0 2px;padding:3px 9px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(18,20,26,.55);color:#fff;font:600 11px system-ui,sans-serif;pointer-events:auto';
      b.onclick = () => this.show();
      const lab = top.querySelector('.dbg');
      top.insertBefore(b, lab ? lab.nextSibling : top.firstChild);
    }
    const n = this.list.length, dbg = typeof PE_DEBUG !== 'undefined' && PE_DEBUG;
    b.style.display = dbg || n ? '' : 'none';
    b.textContent = n ? `Report (${n})` : 'Report';
    b.style.borderColor = n ? '#ff6b5e' : 'rgba(255,255,255,.25)';
  }
  text() {
    const P = state.game_engine && state.game_engine.fx || {}, d = this.R.tiers.device || (this.R.tiers ? this.R.tiers.snap() : {}), X = Predator.lastX || {}, L = d.lim || {}, E = d.ext || {}, yes = v => v ? 'yes' : 'no', K = this.R.terrain.bk || {}, b = this.R.player.budget || {}, r = v => v == null ? '?' : Math.round(v), out = [];
    let lo = 1e9, hi = -1e9;
    if (this.R.terrain.heights)
      for (let i = 0; i < this.R.terrain.heights.length; i += 7) {
        const v = this.R.terrain.heights[i];
        if (v < lo)
          lo = v;
        if (v > hi)
          hi = v;
      }
    out.push(`Predator Engine report · v${PE_VERSION} · ${new Date().toISOString().slice(0, 16)}Z`);
    out.push(`device: ${d.gpu || '?'} · ${d.mobile ? 'phone or tablet' : 'desktop'}${d.software ? ' (software renderer)' : ''} · ${d.os || ''} · screen ${d.screen ? d.screen.join('x') : '?'} @${d.dpr} · memory ${d.mem || '?'} GB · cores ${d.cores || '?'}`);
    out.push(`canvas: ${gl.drawingBufferWidth}x${gl.drawingBufferHeight} · context ${gl.isContextLost() ? 'LOST' : 'ok'}`);
    {
      const cw = gl.drawingBufferWidth, ch = gl.drawingBufferHeight, sw = d.screen ? d.screen[0] * (d.dpr || 1) : 0, sh = d.screen ? d.screen[1] * (d.dpr || 1) : 0, mp = cw * ch / 1e6, nat = sw * sh / 1e6; /* v171: what the pixels cost */
      out.push(`fill: ${mp.toFixed(2)} Mpx a frame drawn (pixel ratio capped at 2, times render scale${typeof rw !== 'undefined' ? `, scene at ${rw}x${rh}` : ''}) · the screen's native ${nat ? nat.toFixed(2) : '?'} Mpx would be ${nat && mp ? (nat / mp).toFixed(1) + 'x' : '?'} the work`);
    }
    out.push(`limits: textures per shader ${L.texUnits} · fragment uniforms ${L.fragUni} · vertex uniforms ${L.vertUni} · varyings ${L.vary} · max texture ${d.maxTex} · 3D ${L.tex3d} · layers ${L.layers} · targets ${L.drawBuf}`);
    {
      const W = Predator.webgpu || (Predator.webgpu = { state: typeof navigator !== 'undefined' && navigator.gpu ? 'checking' : 'no (not in this browser)' });
      if (W.state === 'checking' && !W.asked) {
        W.asked = true;
        navigator.gpu.requestAdapter().then(a => {
          if (!a) {
            W.state = 'no (no adapter)';
            return;
          }
          const f = a.features;
          W.state = 'yes' + (f && f.has('shader-f16') ? ' · half precision (shader-f16) yes' : ' · half precision no') + (a.info && a.info.vendor ? ' · ' + a.info.vendor + ' ' + (a.info.architecture || '') : '');
        }).catch(e => {
          W.state = 'no (' + String(e && e.message || e).slice(0, 60) + ')';
        });
      }
      out.push(`WebGPU: ${W.state}   (v148: Safari reports iOS 26 as 18.x in its user agent, so this line is the real check)`);
    }
    out.push(`extensions: float targets ${yes(E.floatRT)} · float filtering ${yes(E.floatLin)} · ETC2 ${yes(E.etc2)} · ASTC ${yes(E.astc)} · DXT ${yes(E.dxt)} · multi-draw ${yes(E.multiDraw)} · parallel compile ${yes(E.parallelCompile)} · GPU timer ${yes(E.timer)}`);
    out.push(`tier: ${this.R.tiers.tierNow} (setting: ${P.tier}) · path ${this.R.tiers.tierK ? this.R.tiers.tierK.path : '?'} · debug ${typeof PE_DEBUG !== 'undefined' && PE_DEBUG ? 'on' : 'off'}`);
    out.push(`scene: ${P.world} · camera ${P.camMode} dist ${r(P.camDist)} pitch ${r(P.pitch)} target ${r(P.tx)},${r(P.tz)} · eye ${this.R.frame.eye ? this.R.frame.eye.map(r).join(',') : '?'} · hour ${P.hour != null ? (+P.hour).toFixed(1) : '?'} · weather ${P.weather} · view ${P.view}`);
    out.push(`sky: ${P.sky} · sea: ${P.seaModel} · planet ${yes(P.planet)} · plants ${yes(P.plants)} · TAA ${yes(P.taa !== false)} · compressed textures ${yes(this.R.texcomp.tx && this.R.texcomp.tx.comp)} · performance ${P.perf}`);
    out.push(`world: ${this.R.terrain.H ? 'built' : 'NOT BUILT'} · heights ${this.R.terrain.heights ? lo.toFixed(0) + ' to ' + hi.toFixed(0) + ' m' : 'none'} · size ${r(this.R.terrain.size)} m · water ${this.R.water.stateText || '?'} · still building: ${(this.R.core.busyNow ? this.R.core.busyNow() : []).join(', ') || 'nothing'}`);
    out.push(`frame ${this.R.core.frameN} · ${r(this.R.tiers.pf && this.R.tiers.pf.fps)} fps · draw calls ${b.calls} · triangles ${b.tris} · textures ${b.texMB} MB`);
    if (this.R.frametime)
      out.push(`frame time: ${this.R.frametime.line()}`); /* what limits the frame rate here (renderer/pe_frametime.js) */
    if (this.R.workers)
      out.push(this.R.workers.line());
    if (this.R.workers && this.R.workers.line2)
      out.push(this.R.workers.line2());
    if (this.R.heavyJobs)
      out.push(this.R.heavyJobs.line());
    if (this.R.bgJobs)
      out.push(this.R.bgJobs.line()); /* v186: jobs by kind; the heavy jobs moved to workers */
    if (this.R.propsMap)
      out.push(this.R.propsMap.line()); /* v181: the props map */
    if (this.R.changed)
      out.push(this.R.changed.line());
    if (this.R.sceneGraph)
      out.push(this.R.sceneGraph.line());
    if (this.R.drawSort)
      out.push(this.R.drawSort.line());
    if (this.R.pools)
      out.push(this.R.pools.line()); /* v185: scene management */
    if (this.R.entityMgr)
      out.push(this.R.entityMgr.line());
    if (this.R.gamestate)
      out.push(this.R.gamestate.line()); /* the entity register and the game state */
    if (this.R.gpuTest)
      out.push('GPU speed test: ' + this.R.gpuTest.line());
    if (this.R.gpuTest && this.R.gpuTest.line2())
      out.push('GPU speed test, draw calls: ' + this.R.gpuTest.line2());
    if (this.R.gpuTest && this.R.gpuTest.line3 && this.R.gpuTest.line3())
      out.push('GPU speed test, ' + this.R.gpuTest.line3());
    if (this.R.overdraw && this.R.overdraw.line())
      out.push(this.R.overdraw.line());
    if (this.R.wind)
      out.push(this.R.wind.line());
    if (this.R.rocks)
      out.push(this.R.rocks.line());
    if (this.R.treedraw)
      out.push(this.R.treedraw.line());
    if (this.R.ssr)
      out.push(this.R.ssr.line());
    if (this.R.reflfix)
      out.push(this.R.reflfix.line());
    if (this.R.rtrace)
      out.push(this.R.rtrace.line());
    if (this.R.groundContact)
      out.push(this.R.groundContact.line());
    if (this.R.emissive)
      out.push(this.R.emissive.line());
    if (this.R.destruct)
      out.push(this.R.destruct.line());
    if (this.R.nav)
      out.push(this.R.nav.line());
    if (this.R.navDyn)
      out.push(this.R.navDyn.line());
    if (this.R.steps)
      out.push(this.R.steps.line());
    if (this.R.soundwk)
      out.push(this.R.soundwk.line());
    if (this.R.horizon)
      out.push(this.R.horizon.line());
    if (this.R.worldCache)
      out.push(this.R.worldCache.line());
    if (typeof ObjFlags !== 'undefined')
      out.push(ObjFlags.line());
    if (this.R.webgpu)
      out.push(this.R.webgpu.line());
    if (typeof PE_API !== 'undefined')
      out.push('engine: ' + (PE_API === 'gpu' ? 'WebGPU (engine-gpu/)' : 'WebGL (engine/)') + (typeof GpuEngine !== 'undefined' ? ' · ' + GpuEngine.line() : ''));
    if (this.R.worldRules)
      out.push(this.R.worldRules.line());
    if (this.R.holes)
      out.push(this.R.holes.line());
    if (this.R.detailmesh)
      out.push(this.R.detailmesh.line());
    if (this.R.postAudit)
      out.push(this.R.postAudit.line());
    if (this.R.emissiveMat)
      out.push(this.R.emissiveMat.line());
    if (this.R.probes)
      out.push(this.R.probes.line());
    if (this.R.terrainfix)
      out.push(this.R.terrainfix.line());
    if (this.R.clusters)
      out.push(this.R.clusters.line());
    if (this.R.lightMap)
      out.push(this.R.lightMap.line());
    if (this.R.groundstate)
      out.push(this.R.groundstate.line());
    if (this.R.shadowFilter)
      out.push(this.R.shadowFilter.line());
    if (this.R.shaftMedium)
      out.push(this.R.shaftMedium.line());
    if (this.R.bedShadow)
      out.push(this.R.bedShadow.line());
    if (this.R.grassgpu)
      out.push(this.R.grassgpu.line());
    if (this.R.leaves)
      out.push(this.R.leaves.line());
    if (this.R.worldStream)
      out.push(this.R.worldStream.line());
    if (this.R.texcap)
      out.push(this.R.texcap.line());
    if (this.R.velocity)
      out.push(this.R.velocity.line());
    if (this.R.taaSharp)
      out.push(this.R.taaSharp.line());
    if (this.R.simstep)
      out.push(this.R.simstep.line());
    if (this.R.net)
      out.push(this.R.net.line()); /* the simulation step and the network */
    {
      const seen = new Set(out);
      for (const s of Predator.systems.values()) {
        if (typeof s.line !== 'function')
          continue;
        let l;
        try {
          l = s.line();
        }
        catch (e) {
          continue;
        }
        if (l && typeof l === 'string' && !seen.has(l)) {
          seen.add(l);
          out.push(l);
        }
      }
    } /* v188: every system with a line() is in the Report by itself: a new system adds no line to this file */
    if (this.R.assets && this.R.assets.line)
      out.push(this.R.assets.line());
    if (this.R.textures)
      out.push(this.R.textures.line());
    if (this.R.targets)
      out.push(this.R.targets.line());
    if (this.R.shaders)
      out.push(this.R.shaders.line());
    if (this.R.matMgr)
      out.push(this.R.matMgr.line());
    if (this.R.anim)
      out.push(this.R.anim.line());
    if (this.R.animTest && this.R.animTest.line())
      out.push(this.R.animTest.line()); /* the resource managers (assets/, models/pe_anim.js) */
    if (this.R.interiors)
      out.push(this.R.interiors.line());
    if (this.R.costs) {
      const C = this.R.costs.last;
      out.push(C ? `cost finder (frame ${C.baseMs} ms, ${C.baseFps} fps at ${C.screen.join('x')}, tier ${C.tier}): ` + C.costs.map(c => `${c.feature} ${c.ms} ms${c.note ? ' (' + c.note + ')' : ''}`).join(' · ') : 'cost finder: not run yet (Tweak → Cost finder, keep the camera still about 40 s)');
    }
    out.push(`terrain: geometry ${X.geoOn === undefined ? '?' : X.geoOn ? 'on' : 'OFF (island painted only)'} (cover ${X.geoK}) · final view ${yes(X.fin)} · pieces in view ${K.nVis}/256 · grid draws ${K.draws} · detail levels ${yes(this.R.renderer.lvOn)} · parallax ${yes(this.R.renderer.pomOn)} · noise texture ${yes(this.R.renderer.nzOn)} · shader flags ${typeof GE_VF !== 'undefined' && GE_VF || 'none'}`);
    {
      const keep = gl.getParameter(gl.FRAMEBUFFER_BINDING), st = f => {
        if (!f || !f.fb)
          return 'none';
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb);
        const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        return (s === gl.FRAMEBUFFER_COMPLETE ? 'ok' : 'INCOMPLETE 0x' + s.toString(16)) + ' ' + f.w + 'x' + f.h;
      };
      out.push(`buffers: scene (32-bit float${typeof GE_F32LIN !== 'undefined' && !GE_F32LIN ? ', point-read' : ''}) ${st(this.R.frame.g)} · final ${st(this.R.frame.fin)} · sky ${st(this.R.frame.skyF)} · mirror ${st(this.R.frame.pl)} · output ${st(X.out)}`);
      gl.bindFramebuffer(gl.FRAMEBUFFER, keep);
    }
    const pc = Predator.passLog;
    out.push('passes (draw calls / triangles / GL error):');
    if (pc && pc.length)
      for (const p of pc)
        out.push(`  ${p.name}: ${p.calls} / ${p.tris}${p.err ? ' / GL ERROR 0x' + p.err.toString(16) : ''}${p.px ? p.px.mode === 'unreadable' ? ' · picture unreadable' : ` · picture: ${p.px.lit} lit, ${p.px.zero} black, ${p.px.nan} NaN of 9${p.px.mid ? ', mid ' + p.px.mid.map(v => v !== v ? 'NaN' : (+v).toFixed(2)).join(' ') : ''}${p.px.mode === 'byte' ? ' (8-bit read)' : ''}` : ''}`);
    else
      out.push('  (checking: shown a second after the report opens)');
    out.push(`errors recorded: ${this.list.length}`);
    for (const e of this.list.slice(-8).reverse())
      out.push(`  ${e.at.slice(5, 16)} [${e.kind}${e.n ? ' x' + e.n : ''}] ${e.msg.slice(0, 300).replace(/\s+/g, ' ')}${e.where ? ' @' + e.where : ''} (frame ${e.frame}, ${e.tier}, ${e.flags || 'no flags'})`);
    return out.join('\n');
  }
  show() {
    if (typeof document === 'undefined')
      return;
    let o = this.box;
    if (!o) {
      o = this.box = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,12,16,.96);color:#e8ecf1;display:flex;flex-direction:column;padding:10px;font:11.5px/1.45 ui-monospace,Menlo,monospace';
      const pre = document.createElement('pre');
      pre.style.cssText = 'flex:1;overflow:auto;white-space:pre-wrap;word-break:break-word;margin:0 0 8px;user-select:text;-webkit-user-select:text';
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:8px';
      const mk = (t, f) => {
        const b = document.createElement('button');
        b.textContent = t;
        b.style.cssText = 'flex:1;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:#1c212b;color:#fff;font:600 13px system-ui,sans-serif';
        b.onclick = f;
        row.appendChild(b);
        return b;
      };
      const cp = mk('Copy', () => {
        const t = pre.textContent, done = () => {
          cp.textContent = 'Copied';
          setTimeout(() => cp.textContent = 'Copy', 1200);
        };
        if (navigator.clipboard && navigator.clipboard.writeText)
          navigator.clipboard.writeText(t).then(done, () => { });
        else {
          const a = document.createElement('textarea');
          a.value = t;
          document.body.appendChild(a);
          a.select();
          try {
            document.execCommand('copy');
            done();
          }
          catch (e) { }
          a.remove();
        }
      });
      mk('Clear errors', () => {
        this.clear();
        pre.textContent = this.text();
      });
      mk('Close', () => {
        o.style.display = 'none';
      });
      o.appendChild(pre);
      o.appendChild(row);
      document.body.appendChild(o);
      o._pre = pre;
    }
    o.style.display = 'flex';
    Predator.passLog = null;
    Predator.glCheck = 3;
    o._pre.textContent = this.text();
    setTimeout(() => {
      if (o.style.display !== 'none')
        o._pre.textContent = this.text();
    }, 1300);
  }
  /* wired by engine/main.js once every system has been made (R: the systems by key, R.core the scheduler, R.engine the old engine object): old names, steps, passes, script calls */
  init(R) {
    this.R = R;
    /* What a pass left in the picture, read back straight after it (only on the frames the report asks for): nine points of the buffer that pass draws into.
       'lit' = points with any light, 'black' = all zero, 'NaN' = not a number (a broken sum: the final pass turns those black). mid = the middle point's colour. */
    Predator.probe = function (host, X, p) {
      const T = { 'sky': X.g && X.g.T && X.g.T[0], 'planet, misc': X.g && X.g.T && X.g.T[0], 'terrain, plants, objects': X.g && X.g.T && X.g.T[0], 'water, effect object': R.frame.fin, 'light shafts, spot beam': R.frame.fin, 'atmosphere': X.scT || R.frame.fin, 'final pass': X.out, 'clouds (volumetric sky)': R.frame.skyF, 'water reflection (planar)': R.frame.pl }[p.label];
      if (!T || !T.fb)
        return null;
      const w = T.w, h = T.h, f = new Float32Array(4), b = new Uint8Array(4), keep = gl.getParameter(gl.FRAMEBUFFER_BINDING);
      let nan = 0, zero = 0, lit = 0, mid = null, mode = 'float';
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb);
      while (gl.getError())
        ;
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3; i++) {
          const x = Math.floor(w * (.2 + .3 * i)), y = Math.floor(h * (.2 + .3 * j));
          let v = null;
          if (mode === 'float') {
            gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, f);
            if (gl.getError())
              mode = 'byte';
            else
              v = [f[0], f[1], f[2]];
          }
          if (mode === 'byte') {
            gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b);
            if (gl.getError()) {
              mode = 'unreadable';
              break;
            }
            v = [b[0] / 255, b[1] / 255, b[2] / 255];
          }
          if (v.some(q => q !== q))
            nan++;
          else if (Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]) < 1e-5)
            zero++;
          else
            lit++;
          if (i === 1 && j === 1)
            mid = v;
        }
      gl.bindFramebuffer(gl.FRAMEBUFFER, keep);
      return { lit, zero, nan, mid, mode };
    };
    Object.assign(GE, { report() {
        if (!Predator.passLog)
          Predator.glCheck = 3;
        return R.log.text();
      }, crashes() {
        return R.log.list.slice();
      }, crashClear() {
        R.log.clear();
        return true;
      } });
  }
}
