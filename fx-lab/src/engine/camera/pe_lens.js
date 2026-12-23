/* =====================================================================
   Predator Engine · camera · the walking camera and the lens presets (camera/pe_lens.js): class CameraLens (Lens).
   Walking camera: in first person the head bobs and sways with the stride, matched to the footsteps: it is lowest as a foot lands (the footstep event snaps the
   stride to it), highest between steps, sways toward the foot carrying the weight and leans a little with it. The amount follows the walking speed; none while
   standing, swimming or in the air. Setting: headBob (Camera group).
   Lens presets (Camera group): lens = Normal, Fisheye (an equidistant fisheye drawn by the final pass from a wider view), Anamorphic (2.39:1 letterbox bars);
   sensor = Free (the Field of view slider) or a camera and lens (phone 26 mm, full frame 24, 35, 50 and 85 mm, APS-C 35 mm, Super 35 cinema 40 mm), which sets the
   field of view the way that lens would. Depth of field, motion blur and chromatic aberration are in the Lens (engine) group.
   Lens.fov(P)      the vertical field of view in use (degrees)        Lens.fish(P,aspect)   the final pass's fisheye: [strength, half-diagonal angle]
   Needs: nothing; it reaches the old engine object (R.engine) for the player camera and the screen effects, which have not moved to the standard form yet.
   Cost: a few multiplies a frame; the fisheye is one extra texture coordinate in the final pass.
   ===================================================================== */
class CameraLens extends PESystem {
  static key = 'lens';
  static needs = ['camera', 'frame', 'player'];
  static uses = ['commands']; /* asked for when they are there */
  constructor() {
    super('camera.lens', { label: 'Camera: walking bob and lens presets', file: 'camera/pe_lens.js', groups: ['Camera'] });
    this.bob = { ph: 0, side: 1, t: -1, a: 0, steps: 0 };
  }
  init(R) {
    this.R = R;
    const L = this;
    GE.on('footstep', () => {
      L.bob.ph = 0;
      L.bob.side = -L.bob.side;
      L.bob.steps++;
    }); /* a foot lands: the head is at its lowest */
    const pc = this.R.core.hook('playCam');
    this.R.core.hook('playCam', function (P, eye, ta) {
      pc.call(this, P, eye, ta);
      L.walk(this, P, eye, ta);
    });
    Predator.step('camera.lens', 'lens presets: the letterbox for anamorphic', function (dt, t, P) {
      L.frame(this, P);
    }, 106);
    R.commands.on('lens', (lens, sensor) => GE.set(sensor ? { lens, sensor } : { lens }), 'lens Normal|Fisheye|Anamorphic [sensor]: the camera\'s lens presets');
    GE.lens = () => this.report();
  }
  fov(P) {
    let f = P.fov;
    const k = GE_SENSORS.indexOf(P.sensor);
    if (k > 0) {
      const [hh, mm] = GE_SENSOR_DEF[k];
      f = 2 * Math.atan(hh / mm) * 180 / Math.PI;
    }
    if (P.lens === GE_LENSES[1])
      f = Math.min(f * 1.7, 150);
    return f;
  }
  fish(P, aspect) {
    if (P.lens !== GE_LENSES[1])
      return [0, 0, 1];
    const t = Math.tan(this.fov(P) * Math.PI / 360);
    return [1, Math.atan(t * Math.hypot(1, aspect)), aspect];
  }
  /* the anamorphic bars (the page's post pass draws them from the engine's screen effects; a car camera rig may ask for its own) */
  frame(G, P) {
    if (P.camMode !== GE_CAM[4])
      this.R.camera.camFx = null;
    if (P.lens !== GE_LENSES[2])
      return;
    const a = this.R.frame.aspect || 1, bars = Math.max(0, (1 - a / 2.39) / 2);
    this.R.camera.camFx = Object.assign({ blur: 0, ca: 0, vig: 0, grain: 0, flash: 0 }, this.R.camera.camFx || {});
    this.R.camera.camFx.bars = Math.max(this.R.camera.camFx.bars || 0, bars);
  }
  walk(G, P, eye, ta) {
    const Y = this.R.player.ply, B = this.bob, k = P.headBob ?? 1;
    if (!Y || !Y.on || Y.fly || !Y.fp || !(k > 0)) {
      B.a = 0;
      B.t = -1;
      return;
    }
    const now = this.R.core.time, dt = B.t < 0 ? 0 : Math.min(Math.max(now - B.t, 0), .1);
    B.t = now;
    const v = Y.vel || [0, 0, 0], sp = Math.hypot(v[0], v[2]), ground = !Y.swim && (!Y.ms || Y.ms.grounded !== false);
    B.ph = (B.ph + dt * sp / (.6 + .1 * Math.min(sp, 6))) % 1; /* a step is 0.6 m at a stroll, 1.2 m at a run */
    const want = ground ? k * Math.min(sp, 7) / 7 * .06 : 0;
    B.a += (want - B.a) * Math.min(1, dt * 6);
    if (B.a < 1e-4)
      return;
    const c = Math.cos(2 * Math.PI * B.ph), s = Math.sin(Math.PI * B.ph), dy = -B.a * (.5 + .5 * c), dx = B.a * .5 * B.side * s;
    let fx = ta[0] - eye[0], fz = ta[2] - eye[2];
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl;
    fz /= fl;
    const rx = -fz, rz = fx; /* the view's right, level */
    eye[0] += rx * dx;
    eye[1] += dy;
    eye[2] += rz * dx;
    ta[0] += rx * dx * .6;
    ta[1] += dy * .8;
    ta[2] += rz * dx * .6; /* the target moves a little less: a slight nod and turn with the head */
    const roll = .2 * B.side * s * B.a;
    this.R.player.camUp = [rx * roll, 1, rz * roll];
  }
  report() {
    const P = state.game_engine.fx;
    return { fov: +this.fov(P).toFixed(1), lens: P.lens, sensor: P.sensor, bob: +this.bob.a.toFixed(3), steps: this.bob.steps };
  }
}
