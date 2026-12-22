/* Predator Engine · player · from new_effects67.js (split by system in v99) */
/* Budget: what a frame costs, counted at the source. Every draw call the engine makes is counted with its triangles (copies included); texture memory is summed from the textures it owns.
   Shown in the read-out and exposed as GameEngine.budget for the test script. A feature states these three numbers before it ships. */
GameEngine.countOn = function () {
  if (gl.__ge)
    return;
  const K = gl.__ge = { c: 0, t: 0 };
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const f = gl[n];
    gl[n] = function (m, a, b, c, d) {
      K.c++;
      K.t += Math.floor((n[4] === 'A' ? b : a) / 3) * (n === 'drawArraysInstanced' ? c : n === 'drawElementsInstanced' ? d : 1);
      return f.apply(gl, arguments);
    };
  }
};
GameEngine.texMB = function (P) {
  const mip = 1.333, r = +P.texRes || 256, m = this.mac ? this.mac.res : 0, n = +P.reliefRes || 1024;
  let b = (this.tx && this.tx.comp ? 1.25 : 2) * GE_NL * r * r * 4 * mip + m * m * 4 * mip + (this.relInfo ? n * n * (16 + 4) * mip : 0) + 2048 * 2048 * 4 + 512 * 512 * 4 * mip + 5 * GE_N * GE_N * 16;
  if (this.g)
    b += (this.g.w || this.ow || 0) * (this.g.h || this.oh || 0) * 4 * 3;
  return Math.round(b / 1048576);
};
{
  const G = GameEngine, ptr = G.pointer, ptrUp = G.pointerUp, gen = G.generate, cmp = G.composeT, bake = G.bake, sct = G.scatter, hud = G.hud, tst = G.texStep, shm = G.shoreMap, rlb = G.reliefBake;
  G.texStep = function (P) {
    const r = tst.call(this, P);
    if (r) {
      this.macDirty = true;
      this.texBusyT = this.time;
    }
    return r;
  };
  G.shoreMap = function (P) {
    shm.call(this, P);
    this.macDirty = true;
  };
  G.reliefBake = function (P) {
    rlb.call(this, P);
    this.macDirty = true;
  };
  /* the frame's draw-call and triangle count: two small passes round the others */
  G.statsBegin = function (X) {
    this.countOn();
    const K = gl.__ge;
    K.c = 0;
    K.t = 0;
  };
  G.statsEnd = function (X) {
    const K = gl.__ge;
    this.budget = { calls: K.c, tris: K.t, texMB: this.texMB(X.P0) };
  };
  Predator.pass({ fn: 'statsBegin', sys: 'renderer', label: null, reads: '', makes: '', at: 0 });
  Predator.pass({ fn: 'statsEnd', sys: 'renderer', label: null, reads: 'P0', makes: '', at: 1000 });
  Predator.keep('camera', ['ot']);
  Predator.keep('physics', ['ptime']);
  Predator.freshIf('physics', function () {
    this.ptime = this.time;
    if (this.ply)
      this.ply.acc = 0;
  }); /* the physics clock (moving objects, the player, shots) starts on a whole step */
  Predator.freshIf('sky', function () {
    this.shSig = null;
    this.csWarm = false;
    this.csR = null;
    if (typeof CloudSurf !== 'undefined')
      CloudSurf.frame = 0;
  }); /* clouds: no history, the same noise sequence; their shadow map again */
  Predator.step('player', 'player, physics, moving objects, fly camera', function (dt, t, P) {
    this.playUpdate(dt, P);
  }, 100);
  Predator.step('gui', 'panel sync', function (dt, t, P) {
    const now = performance.now();
    if (now - (this._psT || 0) > 350) {
      this._psT = now;
      this.panelSync(P);
    }
  }, 110);
  G.generate = function (P) {
    if (this.mac)
      this.mac.ok = false;
    gen.call(this, P);
    this.genN = (this.genN || 0) + 1;
    this.balls = [];
    this.macDirty = true;
  };
  G.composeT = function (P) {
    cmp.call(this, P);
    this.bkDirty = true;
    this.macDirty = true;
  };
  G.bake = function (why) {
    bake.call(this, why);
    this.bkDirty = true;
    this.macDirty = true;
  };
  G.scatter = function (P) {
    sct.call(this, P);
    this.bkDirty = true;
  };
  G.pointer = function (e, P) {
    const Y = this.playInit();
    this.ptrDown = true;
    this.ptrT = this.time;
    if (e.first)
      Y.tap = { t: performance.now(), moved: 0 };
    else if (Y.tap)
      Y.tap.moved += Math.abs(e.dx) + Math.abs(e.dy);
    if (Y.fly && this.fly) {
      if (!e.first) {
        this.fly.yawV -= e.dx * 7;
        this.fly.pitchV += e.dy * 7;
      }
      return;
    } /* a drag steers: right turns right, up climbs */
    if (Y.on) {
      if (!e.first) {
        Y.yaw -= e.dx * 3.4;
        if (Y.fp)
          Y.fpPitch = clamp(Y.fpPitch + e.dy * 2.4, -1.35, 1.35);
        else
          Y.pitch = clamp(Y.pitch - e.dy * 2.4, .05, 1.3);
      }
      return;
    }
    return ptr.call(this, e, P);
  };
  /* a double tap on the view (two short taps, no drag) swaps orbit camera and player; in orbit it only counts with a camera tool selected, so sculpting is never interrupted */
  G.pointerUp = function (e, P) {
    this.ptrDown = false;
    const Y = this.playInit(), now = performance.now(), tp = Y.tap;
    Y.tap = null;
    let dbl = false;
    P = P || state.game_engine.fx;
    if (tp && tp.moved < .02 && now - tp.t < 330) {
      if (now - (Y.lastTap || -1e9) < 430) {
        dbl = true;
        Y.lastTap = -1e9;
      }
      else
        Y.lastTap = now;
    }
    if (dbl && (Y.on || Y.fly || GE_TOOLS.indexOf(P.tool) <= 1)) {
      this.draft = null;
      this.playCycle(P);
      return;
    }
    if (Y.on || Y.fly)
      return;
    return ptrUp.call(this, e, P);
  };
  G.hud = function () {
    let s = hud.call(this);
    const K = this.bk, Y = this.ply, P = typeof state !== 'undefined' && state.game_engine ? state.game_engine.fx : null;
    if (!K || !P || !P.playHud)
      return s;
    s += ` || buckets ${K.nVis}/256 in view (${K.tests} plane tests, ${K.draws} grid draws), water in ${K.nWet} · ${this.ob ? (this.ob.drawn || 0) + '/' + this.ob.list.length : 0} objects in view (${this.ob ? this.ob.inst || 0 : 0} copies in ${this.ob ? this.ob.calls || 0 : 0} calls), ${this.balls ? this.balls.length : 0}/${GP_MAX} shots`;
    if (this.orb && P.orbFx && P.orbFx !== GE_ORBFX_OFF)
      s += ` \u00b7 effect object: ${P.orbFx}`;
    if (this.planetInfo)
      s += ` \u00b7 ${this.planetInfo}`;
    if (this.budget)
      s += ` \u00b7 budget ${this.budget.calls} calls, ${Math.round(this.budget.tris / 1000)}k triangles, about ${this.budget.texMB} MB of textures`;
    if (this.mac && this.mac.ok)
      s += ` · ground baked ${this.mac.res}² (${this.macN || 0}x), used beyond ${P.macroNear} m`;
    if (this.relInfo)
      s += ` · ${this.relInfo}`;
    if (Y && Y.fly && this.fly)
      s += ` · flying ${Math.round(this.fly.speed * 3.6)} km/h, ${Math.round(this.fly.y - Math.max(this.hAt(this.fly.x, this.fly.z), this.baseWater ? 0 : -1e9))} m up`;
    if (Y && Y.on)
      s += ` · player ${Y.fp ? 'first' : 'third'} person ${Math.hypot(Y.vel[0], Y.vel[2]).toFixed(1)} m/s ${Y.swim ? (Y.depth > .15 ? 'diving ' + Y.depth.toFixed(1) + ' m' : 'swimming') : Y.ms.grounded ? 'on ground' : 'in air'}${this.prS && this.prS.n ? ' \u00b7 footprints ' + this.prS.n : ''}`;
    return s;
  };
}
CREDITS[0][1].push(['Game Engine player and physics', 'The pill, its character motor and the physics maths (contact impulses, drag, buoyancy, rolling, materials) are physics-core from Roll Pit · Physics Lab by dstewart3919. Roll Pit runs them on Rapier; here they run on a small height-map and signed-distance solver.', 'https://github.com/dstewart3919/roll-pit', 'Game Engine']);
