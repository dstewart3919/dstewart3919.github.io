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
  static needs = ['terrain'];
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
    const G = GameEngine, P = state.game_engine && state.game_engine.fx || {}, d = G.device || (typeof Tiers !== 'undefined' ? Tiers.snap() : {}), X = Predator.lastX || {}, L = d.lim || {}, E = d.ext || {}, yes = v => v ? 'yes' : 'no', K = G.bk || {}, b = G.budget || {}, r = v => v == null ? '?' : Math.round(v), out = [];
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
    out.push(`tier: ${G.tierNow} (setting: ${P.tier}) · path ${G.tierK ? G.tierK.path : '?'} · debug ${typeof PE_DEBUG !== 'undefined' && PE_DEBUG ? 'on' : 'off'}`);
    out.push(`scene: ${P.world} · camera ${P.camMode} dist ${r(P.camDist)} pitch ${r(P.pitch)} target ${r(P.tx)},${r(P.tz)} · eye ${G.eye ? G.eye.map(r).join(',') : '?'} · hour ${P.hour != null ? (+P.hour).toFixed(1) : '?'} · weather ${P.weather} · view ${P.view}`);
    out.push(`sky: ${P.sky} · sea: ${P.seaModel} · planet ${yes(P.planet)} · plants ${yes(P.plants)} · TAA ${yes(P.taa !== false)} · compressed textures ${yes(G.tx && G.tx.comp)} · performance ${P.perf}`);
    out.push(`world: ${G.H ? 'built' : 'NOT BUILT'} · heights ${this.R.terrain.heights ? lo.toFixed(0) + ' to ' + hi.toFixed(0) + ' m' : 'none'} · size ${r(this.R.terrain.size)} m · water ${G.state || '?'} · still building: ${(G.busy ? G.busy() : []).join(', ') || 'nothing'}`);
    out.push(`frame ${this.R.core.frameN} · ${r(G.pf && G.pf.fps)} fps · draw calls ${b.calls} · triangles ${b.tris} · textures ${b.texMB} MB`);
    if (typeof FrameT !== 'undefined')
      out.push(`frame time: ${FrameT.line()}`); /* what limits the frame rate here (renderer/pe_frametime.js) */
    if (typeof Workers !== 'undefined')
      out.push(Workers.line());
    if (typeof Workers !== 'undefined' && Workers.line2)
      out.push(Workers.line2());
    if (typeof HeavyJobs !== 'undefined')
      out.push(HeavyJobs.line());
    if (typeof BgJobs !== 'undefined')
      out.push(BgJobs.line()); /* v186: jobs by kind; the heavy jobs moved to workers */
    if (typeof PropsMap !== 'undefined')
      out.push(PropsMap.line()); /* v181: the props map */
    if (typeof Changed !== 'undefined')
      out.push(Changed.line());
    if (typeof SceneGraph !== 'undefined')
      out.push(SceneGraph.line());
    if (typeof DrawSort !== 'undefined')
      out.push(DrawSort.line());
    if (typeof Pools !== 'undefined')
      out.push(Pools.line()); /* v185: scene management */
    if (typeof EntityMgr !== 'undefined')
      out.push(EntityMgr.line());
    if (typeof GameStates !== 'undefined')
      out.push(GameStates.line()); /* the entity register and the game state */
    if (typeof GpuTest !== 'undefined')
      out.push('GPU speed test: ' + GpuTest.line());
    if (typeof GpuTest !== 'undefined' && GpuTest.line2())
      out.push('GPU speed test, draw calls: ' + GpuTest.line2());
    if (typeof GpuTest !== 'undefined' && GpuTest.line3 && GpuTest.line3())
      out.push('GPU speed test, ' + GpuTest.line3());
    if (typeof Overdraw !== 'undefined' && Overdraw.line())
      out.push(Overdraw.line());
    if (typeof Wind !== 'undefined')
      out.push(Wind.line());
    if (typeof Rocks !== 'undefined')
      out.push(Rocks.line());
    if (typeof TreeDraw !== 'undefined')
      out.push(TreeDraw.line());
    if (typeof Ssr !== 'undefined')
      out.push(Ssr.line());
    if (typeof ReflFix !== 'undefined')
      out.push(ReflFix.line());
    if (typeof RTrace !== 'undefined')
      out.push(RTrace.line());
    if (typeof GroundContact !== 'undefined')
      out.push(GroundContact.line());
    if (typeof Emissive !== 'undefined')
      out.push(Emissive.line());
    if (typeof Destruct !== 'undefined')
      out.push(Destruct.line());
    if (typeof Nav !== 'undefined')
      out.push(Nav.line());
    if (typeof NavDyn !== 'undefined')
      out.push(NavDyn.line());
    if (typeof StepSnd !== 'undefined')
      out.push(StepSnd.line());
    if (typeof SndWk !== 'undefined')
      out.push(SndWk.line());
    if (typeof Horizon !== 'undefined')
      out.push(Horizon.line());
    if (typeof WorldCache !== 'undefined')
      out.push(WorldCache.line());
    if (typeof ObjFlags !== 'undefined')
      out.push(ObjFlags.line());
    if (typeof PEGPU !== 'undefined')
      out.push(PEGPU.line());
    if (typeof PE_API !== 'undefined')
      out.push('engine: ' + (PE_API === 'gpu' ? 'WebGPU (engine-gpu/)' : 'WebGL (engine/)') + (typeof GpuEngine !== 'undefined' ? ' · ' + GpuEngine.line() : ''));
    if (typeof WorldRules !== 'undefined')
      out.push(WorldRules.line());
    if (typeof Holes !== 'undefined')
      out.push(Holes.line());
    if (typeof DetailMesh !== 'undefined')
      out.push(DetailMesh.line());
    if (typeof PostAudit !== 'undefined')
      out.push(PostAudit.line());
    if (typeof EmMat !== 'undefined')
      out.push(EmMat.line());
    if (typeof Probes !== 'undefined')
      out.push(Probes.line());
    if (typeof TerrainFix !== 'undefined')
      out.push(TerrainFix.line());
    if (typeof Clusters !== 'undefined')
      out.push(Clusters.line());
    if (typeof LightMap !== 'undefined')
      out.push(LightMap.line());
    if (typeof GroundState !== 'undefined')
      out.push(GroundState.line());
    if (typeof ShadowFilter !== 'undefined')
      out.push(ShadowFilter.line());
    if (typeof ShaftMedium !== 'undefined')
      out.push(ShaftMedium.line());
    if (typeof BedShadow !== 'undefined')
      out.push(BedShadow.line());
    if (typeof GrassGPU !== 'undefined')
      out.push(GrassGPU.line());
    if (typeof LeafFall !== 'undefined')
      out.push(LeafFall.line());
    if (typeof WorldStream !== 'undefined')
      out.push(WorldStream.line());
    if (typeof TexCap !== 'undefined')
      out.push(TexCap.line());
    if (typeof Velocity !== 'undefined')
      out.push(Velocity.line());
    if (typeof TaaSharp !== 'undefined')
      out.push(TaaSharp.line());
    if (typeof SimStep !== 'undefined')
      out.push(SimStep.line());
    if (typeof Net !== 'undefined')
      out.push(Net.line()); /* the simulation step and the network */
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
    if (typeof Assets !== 'undefined' && Assets.line)
      out.push(Assets.line());
    if (typeof TexMgr !== 'undefined')
      out.push(TexMgr.line());
    if (typeof RTMgr !== 'undefined')
      out.push(RTMgr.line());
    if (typeof ShaderMgr !== 'undefined')
      out.push(ShaderMgr.line());
    if (typeof MatMgr !== 'undefined')
      out.push(MatMgr.line());
    if (typeof Anims !== 'undefined')
      out.push(Anims.line());
    if (typeof AnimTest !== 'undefined' && AnimTest.line())
      out.push(AnimTest.line()); /* the resource managers (assets/, models/pe_anim.js) */
    if (typeof Interiors !== 'undefined')
      out.push(Interiors.line());
    if (typeof Costs !== 'undefined') {
      const C = Costs.last;
      out.push(C ? `cost finder (frame ${C.baseMs} ms, ${C.baseFps} fps at ${C.screen.join('x')}, tier ${C.tier}): ` + C.costs.map(c => `${c.feature} ${c.ms} ms${c.note ? ' (' + c.note + ')' : ''}`).join(' · ') : 'cost finder: not run yet (Tweak → Cost finder, keep the camera still about 40 s)');
    }
    out.push(`terrain: geometry ${X.geoOn === undefined ? '?' : X.geoOn ? 'on' : 'OFF (island painted only)'} (cover ${X.geoK}) · final view ${yes(X.fin)} · pieces in view ${K.nVis}/256 · grid draws ${K.draws} · detail levels ${yes(G.lvOn)} · parallax ${yes(G.pomOn)} · noise texture ${yes(G.nzOn)} · shader flags ${typeof GE_VF !== 'undefined' && GE_VF || 'none'}`);
    {
      const keep = gl.getParameter(gl.FRAMEBUFFER_BINDING), st = f => {
        if (!f || !f.fb)
          return 'none';
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb);
        const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        return (s === gl.FRAMEBUFFER_COMPLETE ? 'ok' : 'INCOMPLETE 0x' + s.toString(16)) + ' ' + f.w + 'x' + f.h;
      };
      out.push(`buffers: scene (32-bit float${typeof GE_F32LIN !== 'undefined' && !GE_F32LIN ? ', point-read' : ''}) ${st(G.g)} · final ${st(G.fin)} · sky ${st(G.skyF)} · mirror ${st(G.pl)} · output ${st(X.out)}`);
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
      const T = { 'sky': X.g && X.g.T && X.g.T[0], 'planet, misc': X.g && X.g.T && X.g.T[0], 'terrain, plants, objects': X.g && X.g.T && X.g.T[0], 'water, effect object': host.fin, 'light shafts, spot beam': host.fin, 'atmosphere': X.scT || host.fin, 'final pass': X.out, 'clouds (volumetric sky)': host.skyF, 'water reflection (planar)': host.pl }[p.label];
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
        return PELog.text();
      }, crashes() {
        return PELog.list.slice();
      }, crashClear() {
        PELog.clear();
        return true;
      } });
  }
}
