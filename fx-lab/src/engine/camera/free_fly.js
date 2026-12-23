/* Predator Engine · camera · the free fly camera (camera/free_fly.js). v191.  @after engine/water/sea_boat_system.js
   What it does, in plain words: a camera that floats where you leave it and goes where you send it. It is the mode the engine opens in; Orbit is the next one.
   touch      stick = move, drag the view = look, Up / Down = climb and sink, pinch = glide forward or back, Speed = slow / normal / fast
   keyboard   W A S D or the arrows = move, E or Space = up, Q = down, Shift = fast, drag = look, wheel = glide
   It starts from the view on screen: the framing of the Orbit settings (Camera distance, Target, Orbit, Pitch) when the page opens or one of those settings changes,
   and the last picture when it follows another camera mode. With a brush or road tool selected a drag still edits the land, as in Orbit.
   The older "Fly (steer, climbs with pitch)" mode, which always moves forward, stays as it was. */
const GE_FREE = GE_CAM[6], GE_FREE_MOVE = ['Where the camera looks', 'Level (height only with Up and Down)'];
Object.assign(GameEngine.schema.Camera, {
  freeSpeed: { v: 12, min: 1, max: 120, step: 1, label: 'Free fly: speed (m/s near the ground)', when: P => P.camMode === GE_FREE },
  freeAdapt: { v: true, label: 'Free fly: faster the higher it is', when: P => P.camMode === GE_FREE },
  freeMove: { v: GE_FREE_MOVE[0], options: GE_FREE_MOVE, label: 'Free fly: the stick moves', when: P => P.camMode === GE_FREE },
  freeLook: { v: 1, min: .2, max: 3, step: .05, label: 'Free fly: look sensitivity (\u00d7)', when: P => P.camMode === GE_FREE },
  freeInvert: { v: false, label: 'Free fly: invert up and down', when: P => P.camMode === GE_FREE },
  freeGlide: { v: .18, min: 0, max: 1, step: .02, label: 'Free fly: smoothness (s to start and stop)', when: P => P.camMode === GE_FREE }
});
class FreeFlySystem extends PESystem {
  static key = 'freeFly';
  static needs = ['frame', 'water', 'terrain', 'camera', 'player'];
  static uses = ['holes', 'commands']; /* asked for when they are there */
  constructor() {
    super('camera.free', { label: 'Camera: free fly', file: 'camera/free_fly.js', groups: [] });
    this.pos = [0, 80, 0];
    this.yaw = 0;
    this.pitch = 0;
    this.vel = [0, 0, 0];
    this.dolly = 0; /* metres of a pinch or wheel still to glide */
    this.stick = [0, 0];
    this.up = this.down = 0;
    this.gear = 1; /* 0 slow, 1 normal, 2 fast */
    this.keys = new Set();
    this.seat = true; /* take the pose from the Orbit settings at the next frame */
    this.on = false;
    this.other = false; /* another camera mode was in use at the last look */
    this.sig = '';
    this.last = 0;
    this.ui = null;
  }
  init(R) {
    this.R = R;
    this.G = R.engine;
    this.oldSave();
    geFreeInstall(this.G);
    R.commands.on('free', () => (GE.set({ camMode: GE_FREE }), this.report()), 'free: the free fly camera');
    GE.free = o => this.api(o);
  }
  live(P) {
    return !!P && P.camMode === GE_FREE;
  }
  /* A page saved before v191 holds "Orbit" only because that was the default: it opens in free fly once. After that the choice made is kept. */
  oldSave() {
    this.move = false;
    try {
      if (localStorage.getItem('pe.freefly'))
        return;
      const s = JSON.parse(localStorage.getItem('fxlab.v2') || 'null');
      this.move = !!(s && s.game_engine && s.game_engine.fx && s.game_engine.fx.camMode === GE_CAM[0]);
      localStorage.setItem('pe.freefly', '1');
    }
    catch (e) { }
  }
  sigOf(P) {
    return [P.tx, P.tz, P.ty, P.camDist, P.pitch, P.orbit].join();
  }
  /* once a frame, before the camera is placed (P = the real settings) */
  sync(P) {
    if (this.move) {
      this.move = false;
      if (P.camMode === GE_CAM[0]) {
        P.camMode = GE_FREE;
        if (typeof refresh === 'function')
          refresh(['camMode']);
      }
    }
    const on = this.live(P), s = this.sigOf(P), moved = s !== this.sig;
    this.sig = s;
    if (on !== this.on) {
      this.on = on;
      this.overlay(on);
      this.halt();
      if (on && this.other && !moved)
        this.fromView(); /* from another camera: stay where the picture is */
      else if (on)
        this.seat = true; /* the page's first view, or a preset that brings its own */
    }
    else if (on && moved)
      this.seat = true;
    this.other = !on;
  }
  halt() {
    this.vel = [0, 0, 0];
    this.dolly = 0;
    this.stick = [0, 0];
    this.up = this.down = 0;
    this.keys.clear();
    this.last = 0;
  }
  /* the pose of the picture on screen (coming from another camera mode) */
  fromView() {
    const e = this.R.frame.eye, f = this.R.frame.cam && this.R.frame.cam.f;
    if (!e || !f)
      return;
    this.seat = false;
    this.pos = [e[0], e[1], e[2]];
    this.aim(f);
  }
  aim(f) {
    this.yaw = Math.atan2(f[0], f[2]);
    this.pitch = clamp(Math.asin(clamp(f[1] / (Math.hypot(f[0], f[1], f[2]) || 1), -1, 1)), -1.5, 1.5);
  }
  fwd() {
    const c = Math.cos(this.pitch);
    return [Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c];
  }
  floor(x, y, z, P) {
    const T = this.R.terrain, h = T.heightAt(x, z);
    if (P.flyDive !== false)
      return (this.R.holes ? this.R.holes.ground(x, y, z, h) : h) + .8;
    return Math.max(h, this.R.water.waterAt(x, z), this.R.water.seaBase ? 0 : -1e9) + 1;
  }
  height() {
    const p = this.pos;
    return Math.max(0, p[1] - Math.max(this.R.terrain.heightAt(p[0], p[2]), this.R.water.seaBase ? 0 : -1e9));
  }
  speed(P) {
    const K = this.keys, k = K.has('ShiftLeft') || K.has('ShiftRight') ? 4 : [.25, 1, 4][this.gear];
    return (P.freeSpeed ?? 12) * k * (P.freeAdapt !== false ? clamp(this.height() / 25, 1, 400) : 1);
  }
  /* move by the time that has passed on the wall clock, so it also works while the world is paused or in slow motion */
  step(dt, P) {
    const K = this.keys, has = (...c) => c.some(x => K.has(x)) ? 1 : 0;
    const sx = clamp(this.stick[0] + has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'), -1, 1), sy = clamp(this.stick[1] + has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'), -1, 1), sv = clamp(this.up + has('KeyE', 'Space') - this.down - has('KeyQ'), -1, 1);
    const v = this.speed(P), look = this.fwd(), level = P.freeMove === GE_FREE_MOVE[1], f = level ? [Math.sin(this.yaw), 0, Math.cos(this.yaw)] : look, r = [-Math.cos(this.yaw), 0, Math.sin(this.yaw)];
    const g = P.freeGlide ?? .18, k = g > 0 ? 1 - Math.exp(-dt / g) : 1, d = this.dolly * (1 - Math.exp(-dt * 9)), p = this.pos;
    this.dolly -= d;
    for (let i = 0; i < 3; i++) {
      const want = (f[i] * sy + r[i] * sx + (i === 1 ? sv : 0)) * v;
      this.vel[i] += (want - this.vel[i]) * k;
      if (Math.abs(this.vel[i]) < 1e-3 && !want)
        this.vel[i] = 0;
      p[i] += this.vel[i] * dt + look[i] * d;
    }
    const lim = this.R.terrain.size * Math.max(12, this.R.terrain.streamLim || 0);
    p[0] = clamp(p[0], -lim, lim);
    p[2] = clamp(p[2], -lim, lim);
    const lo = this.floor(p[0], p[1], p[2], P);
    if (p[1] < lo) {
      p[1] = lo;
      this.vel[1] = Math.max(0, this.vel[1]);
    }
    p[1] = Math.min(p[1], P.planet ? P.planetR * 3000 : 9000);
  }
  /* the rest of the engine sees the camera's height as the camera distance (detail levels, depth range), as in the other flying mode */
  view(P) {
    this.R.camera.zNear = null;
    if (this.seat)
      return P;
    const Q = Object.create(P);
    Q.camDist = clamp(this.height() * 1.3 + 4, 6, 1e6);
    Q.pitch = clamp(-this.pitch * 57.3, 4, 80);
    Q.tx = this.pos[0];
    Q.tz = this.pos[2];
    return Q;
  }
  place(P, eye, ta) {
    if (this.seat) {
      this.seat = false;
      const up = Math.max(0, P.ty || 0); /* Target height: both ends of the view go up by it, as Orbit does on the planet */
      this.pos = [eye[0], eye[1] + up, eye[2]];
      this.aim([ta[0] - eye[0], ta[1] - eye[1], ta[2] - eye[2]]);
      this.vel = [0, 0, 0];
      this.dolly = 0;
    }
    else if (!this.R.core.capture) {
      const now = performance.now(), dt = this.last ? Math.min((now - this.last) / 1000, .1) : 0;
      this.last = now;
      if (dt > 0)
        this.step(dt, P);
    }
    const f = this.fwd(), p = this.pos;
    for (let i = 0; i < 3; i++) {
      eye[i] = p[i];
      ta[i] = p[i] + f[i];
    }
    this.R.player.camUp = null;
    this.R.camera.rigFree = true; /* the planet places this eye as given */
  }
  look(dx, dy, P) {
    const s = P.freeLook ?? 1;
    this.yaw -= dx * 3.4 * s;
    this.pitch = clamp(this.pitch + dy * 2.4 * s * (P.freeInvert ? -1 : 1), -1.5, 1.5);
  }
  zoom(f) {
    this.dolly = clamp(this.dolly - Math.log(f) * clamp(this.height(), 10, 4e5), -4e5, 4e5);
  }
  /* ---------- controls on screen ---------- */
  overlay(on) {
    const old = document.getElementById('geFreeUI');
    if (old)
      old.remove();
    clearInterval(this.uiT);
    this.ui = null;
    if (!on)
      return;
    this.listen();
    const root = document.createElement('div');
    root.id = 'geFreeUI';
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:30;font:600 13px system-ui,-apple-system,sans-serif;color:#fff;user-select:none;-webkit-user-select:none';
    const off = 'rgba(18,20,26,.5)', lit = 'rgba(255,122,26,.75)';
    const mk = (css, label) => {
      const d = document.createElement('div');
      d.style.cssText = 'position:absolute;pointer-events:auto;touch-action:none;display:flex;align-items:center;justify-content:center;border-radius:999px;background:' + off + ';border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);' + css;
      if (label)
        d.textContent = label;
      root.appendChild(d);
      return d;
    };
    const pad = mk('left:22px;bottom:118px;width:124px;height:124px;'), nub = document.createElement('div');
    nub.style.cssText = 'width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.3);border:1px solid rgba(255,255,255,.5);pointer-events:none';
    pad.appendChild(nub);
    const grab = (el, e) => {
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      }
      catch (_) { }
    };
    let pid = null;
    const move = e => {
      const r = pad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), l = Math.hypot(dx, dy), k = l > 44 ? 44 / l : 1;
      nub.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      this.stick = [dx * k / 44, -dy * k / 44];
    }, end = e => {
      if (e.pointerId !== pid)
        return;
      pid = null;
      nub.style.transform = '';
      this.stick = [0, 0];
    };
    pad.addEventListener('pointerdown', e => {
      pid = e.pointerId;
      grab(pad, e);
      move(e);
    });
    pad.addEventListener('pointermove', e => {
      if (e.pointerId === pid)
        move(e);
    });
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
    const hold = (el, key) => {
      const let0 = () => {
        this[key] = 0;
        el.style.background = off;
      };
      el.addEventListener('pointerdown', e => {
        grab(el, e);
        this[key] = 1;
        el.style.background = lit;
      });
      el.addEventListener('pointerup', let0);
      el.addEventListener('pointercancel', let0);
    };
    hold(mk('right:22px;bottom:200px;width:72px;height:72px;', 'Up'), 'up');
    hold(mk('right:22px;bottom:118px;width:72px;height:72px;', 'Down'), 'down');
    const names = ['Slow', 'Normal', 'Fast'], gear = mk('right:106px;bottom:118px;width:64px;height:64px;font-size:12px;', names[this.gear]);
    gear.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.gear = (this.gear + 1) % 3;
      gear.textContent = names[this.gear];
    });
    mk('left:50%;top:58px;transform:translateX(-50%);padding:7px 14px;white-space:nowrap;', 'Free fly \u00b7 next camera \u25b8').addEventListener('pointerdown', e => {
      e.preventDefault();
      this.R.camera.playCycle(state.game_engine.fx);
    });
    const tip = mk('left:50%;bottom:74px;transform:translateX(-50%);padding:5px 12px;border:none;background:rgba(18,20,26,.35);font-weight:500;font-size:11.5px;white-space:nowrap;pointer-events:none;', 'Drag to look \u00b7 stick to move \u00b7 double-tap: next mode');
    setTimeout(() => tip.remove(), 6000);
    document.body.appendChild(root);
    this.ui = root;
    this.uiT = setInterval(() => {
      if (typeof cur === 'undefined' || cur !== GameEngine) {
        this.on = false;
        this.overlay(false);
      }
    }, 600);
  }
  listen() {
    if (window.__geFreeKeys)
      return;
    window.__geFreeKeys = 1;
    const ok = e => typeof cur !== 'undefined' && cur === GameEngine && this.on && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '');
    window.addEventListener('keydown', e => {
      if (!ok(e))
        return;
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code.startsWith('Arrow'))
        e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }
  report() {
    const r = v => +v.toFixed(2);
    return { on: this.on, pos: this.pos.map(r), yaw: r(this.yaw), pitch: r(this.pitch), up: r(this.height()), speed: r(Math.hypot(...this.vel)) };
  }
  /* GE.free(): where it is · GE.free({pos:[x,y,z],yaw,pitch}) puts it there */
  api(o) {
    if (o) {
      this.seat = false;
      if (o.pos)
        this.pos = o.pos.slice();
      this.yaw = o.yaw ?? this.yaw;
      this.pitch = o.pitch ?? this.pitch;
      this.vel = [0, 0, 0];
      this.dolly = 0;
    }
    return this.report();
  }
  line() {
    const s = this.report();
    return `free fly camera: ${s.on ? `on \u00b7 ${s.pos.map(Math.round).join(', ')} \u00b7 ${Math.round(s.up)} m up \u00b7 ${s.speed} m/s` : 'off'}`;
  }
}
Predator.auto(FreeFlySystem, 'FreeFly');
/* the engine's camera calls, answered here while free fly is the mode (called from init: the boat puts its own on in its init, and these go over them) */
function geFreeInstall(G) {
  const ps = Predator.R.core.hook('playSync'), pv = Predator.R.core.hook('playView'), pc = Predator.R.core.hook('playCam'), zm = Predator.R.core.hook('zoom'), pt = Predator.R.core.hook('pointer'), bt = Predator.R.core.hook('bmTake'), ba = Predator.R.core.hook('bmApply'), fly = P => Predator.R.freeFly && Predator.R.freeFly.G && Predator.R.freeFly.live(P);
  Predator.R.core.hook('playSync', function (P) {
    const r = ps.call(this, P);
    if (Predator.R.freeFly && Predator.R.freeFly.G)
      Predator.R.freeFly.sync(P);
    return r;
  });
  Predator.R.core.hook('playView', function (P) {
    if (!fly(P))
      return pv.call(this, P);
    return Predator.R.freeFly.view(P);
  });
  Predator.R.core.hook('playCam', function (P, eye, ta) {
    if (!fly(P))
      return pc.call(this, P, eye, ta);
    Predator.R.freeFly.place(P, eye, ta);
  });
  Predator.R.core.hook('zoom', function (f, P) {
    if (!fly(P))
      return zm.call(this, f, P);
    Predator.R.freeFly.zoom(f);
    return null;
  });
  Predator.R.core.hook('pointer', function (e, P) {
    if (!fly(P) || GE_TOOLS.indexOf(P.tool) > 1)
      return pt.call(this, e, P);
    if (!e.first)
      Predator.R.freeFly.look(e.dx, e.dy, P);
  });
  /* bookmarks keep the pose */
  Predator.R.core.hook('bmTake', function (name) {
    const b = bt.call(this, name), s = Predator.R.freeFly.report();
    if (b.mode === GE_FREE)
      b.free = { pos: s.pos, yaw: s.yaw, pitch: s.pitch };
    return b;
  });
  Predator.R.core.hook('bmApply', function (b, o) {
    const r = ba.call(this, b, o);
    if (b && Predator.R.freeFly.live(state.game_engine.fx)) {
      Predator.R.freeFly.sig = Predator.R.freeFly.sigOf(state.game_engine.fx);
      if (b.free)
        Predator.R.freeFly.api(b.free);
      else
        Predator.R.freeFly.seat = true;
    }
    return r;
  });
}
