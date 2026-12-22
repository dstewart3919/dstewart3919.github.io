/* Predator Engine · core · from ge_core.js (split by system in v99) */
const GameEngine = {
  id: 'game_engine', name: 'Game Engine', tag: 'Terrain editor · hybrid water · volumetric clouds · cascaded shadows',
  blurb: 'A small terrain editor built from FX Lab’s best parts. The world is a set of 2D maps you can paint, import and export: height, material ids, springs and plants. Set whether the base is water (an ocean floor at a depth you choose, land is whatever rises above sea level) or land. Water is one hybrid system: a shallow-water simulation fills lakes, runs rivers downhill and over waterfalls into the sea, then bakes to a flow map when it settles so it costs nothing until you edit again. Mapping rules pick materials (beach by the shore, rock on steep slopes, snow up high, wet sand and wet rock at the water’s edge) with blend zones and swappable texture sets. Pick a tool, then drag on the terrain; pinch or wheel to zoom.',
  schema: {
    Tool: GE_SET_TOOL, World: GE_SET_WORLD, Ocean: GE_SET_OCEAN, Water: GE_SET_WATER, 'Erosion & relief': GE_SET_EROSION_RELIEF, 'Plants on the ground': GE_SET_PLANTS_ON_THE_GROUND, 'Effect object': GE_SET_EFFECT_OBJECT, 'Lens (engine)': GE_SET_LENS_ENGINE, 'Light shafts and spot lights': GE_SET_LIGHT_SHAFTS_AND_SPOT_LIGHTS, Planet: GE_SET_PLANET, 'Baked ground': GE_SET_BAKED_GROUND, 'Mapping rules': GE_SET_MAPPING_RULES, Climate: GE_SET_CLIMATE, Plants: GE_SET_PLANTS, 'Sky & light': GE_SET_SKY_LIGHT, Shadows: GE_SET_SHADOWS, 'Player & physics': GE_SET_PLAYER_PHYSICS, Performance: GE_SET_PERFORMANCE, 'Car and camera rigs': GE_SET_CAR_AND_CAMERA_RIGS, Waterfalls: GE_SET_WATERFALLS, Camera: GE_SET_CAMERA, Wildlife: GE_SET_WILDLIFE, Sound: GE_SET_SOUND
  },
  postDefaults: { bloom: .5, bloomThresh: 1.35, rays: .15, raySamples: 40, vignette: .15, sharpen: .25 },
  presets: GE_PRESETS,
  buttons: [['Regenerate world', () => {
        GameEngine.regen = true;
        GameEngine.build(state.game_engine.fx);
      }], ['Settle water', () => GameEngine.settle(state.game_engine.fx, 500)], ['Drain water', () => GameEngine.drain()], ['Next camera mode', () => GameEngine.playCycle(state.game_engine.fx)], ['Next object effect', () => GameEngine.orbNext(state.game_engine.fx, 1)], ['Next spot light', () => GameEngine.spotNext(state.game_engine.fx)], ['Time each pass (30 frames)', () => GameEngine.profStart()], ['Clear shots', () => {
        GameEngine.balls = [];
      }], ['Apply climate (materials + plants)', () => GameEngine.applyClimate(state.game_engine.fx, true)],
    ['Random plants', () => {
        state.game_engine.fx.plantSeed = 1 + Math.floor(Math.random() * 998);
      }], ['Import map', () => GameEngine.importMap(state.game_engine.fx)], ['Export map', () => GameEngine.exportMap(state.game_engine.fx)]],
  init() {
    const N = GE_N;
    /* every core shader program, built from the systems' own shader files (GE_PROG.<name>, filled by <system>/shaders.js) in this order */
    this.p = {};
    for (const k of ['flux', 'depth', 'act', 'shore', 'skyGen', 'bgCube', 'bgTex', 'final', 'csBake', 'road', 'tDepth', 'terrain', 'water', 'pBake', 'pSprite', 'pDepth', 'plant']) {
      this.p[k] = GE_PROG[k]();
      this.p[k]._tag = k;
    }
    this.veg = { sets: [], queue: [], total: 0, sig: '', tex: {}, cnt: [0, 0, 0, 0, 0, 0] };
    this.tx = { res: 0, sig: [], queue: [], tile: [], depth: [], fix: [] };
    this.T = fbo(N, N, { fmt: FULL, filter: gl.LINEAR });
    this.W = dfbo(N, N, { fmt: FULL, filter: gl.LINEAR });
    this.Fl = dfbo(N, N, { fmt: FULL, filter: gl.NEAREST });
    this.Sh = dfbo(N, N, { filter: gl.LINEAR });
    this.A1 = fbo(16, 16, { fmt: FULL, filter: gl.NEAREST });
    this.A2 = fbo(1, 1, { fmt: FULL, filter: gl.NEAREST });
    this.plT = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.plT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of ['TEXTURE_MIN_FILTER', 'TEXTURE_MAG_FILTER'])
      gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.LINEAR);
    for (const k of ['TEXTURE_WRAP_S', 'TEXTURE_WRAP_T'])
      gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.CLAMP_TO_EDGE);
    this.plT2 = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.plT2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of ['TEXTURE_MIN_FILTER', 'TEXTURE_MAG_FILTER'])
      gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.LINEAR);
    for (const k of ['TEXTURE_WRAP_S', 'TEXTURE_WRAP_T'])
      gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.CLAMP_TO_EDGE);
    this.atlas = FXR.shadowAtlas(2048);
    this.sky = FXR.refl.cube(256);
    this.envSig = '';
    this.Tbuf = new Float32Array(N * N * 4);
    this.HW = new Float32Array(N * N);
    this.OC = new Uint8Array(N * N);
    this.time = 0;
    this.ot = 0;
    this.frameN = 0;
    this.brush = [0, 0, -9];
    this.act = 0;
    this.live = true;
    this.calm = 0;
    this.liveT = 0;
    this.state = '';
  }
};
