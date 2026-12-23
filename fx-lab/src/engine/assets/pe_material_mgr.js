/* =====================================================================
   Predator Engine · material manager (assets/pe_material_mgr.js): class MaterialManager (MatMgr). Named materials: a colour, surface numbers, textures and an
   emissive spec, defined once and used by name.
   A material: {color:[r,g,b] (linear), rough, metal, mirror, textures:{albedo, normal, ...} (a texture-manager handle or a WebGL texture), params:{...} (any
   numbers a shader wants), emissive: the emissive materials' spec (EmMat.spec: '#ff6020' | [r,g,b] | {color, strength, map, scale, pulse, image})}.
   Where it is used now (each where it is simple, the look unchanged until a material is changed):
   rocks    every rock type is a material 'rock.<type>' made from the rock table's colours (GE_ROCK_COL); the rocks (rocks/ge_rocks.js) and the streamed
        rocks (terrain/stream_render.js) read their colour from it, so MatMgr.set('rock.boulder',{color:[...]}) recolours the boulders
   objects  GE.addObject({..., material:'gold'}) takes colour and mirror from the named material (a number still means a ground layer, as before)
   the animation test model is drawn with material 'anim.test'
   Built in: anim.model (plain white, for models with their own colours), gold, steel, chrome, rubber, plastic.red, lava.glow, crystal.glow (and the rock types).
   MatMgr.define(name,mat) / set(name,changes) / get(name) / list()   MatMgr.rgb(name,fallback)   MatMgr.uniforms(name) -> {uMatC, uMatP, uEmC, uEmM}
   MatMgr.apply(objectOptions)   resolves a material name in GE.addObject's options     MatMgr.stats() / line()   GE.materials()
   ===================================================================== */
class MaterialManager extends PESystem {
  static key = 'matMgr';
  static needs = ['player'];
  static uses = ['rocks', 'emissiveMat', 'commands']; /* asked for when they are there */
  constructor() {
    super('assets.materials', { label: 'Material manager: named materials (colour, surface, textures, emissive)', file: 'assets/pe_material_mgr.js', groups: ['Resources'] });
    this.mats = new Map();
    this.reads = 0;
    this.changed = 0;
    this.users = {};
    const D = (n, m) => this.define(n, m, true);
    D('gold', { color: [1, .71, .29], rough: .25, metal: 1, mirror: .6 });
    D('steel', { color: [.56, .57, .58], rough: .35, metal: 1, mirror: .35 });
    D('chrome', { color: [.55, .55, .55], rough: .05, metal: 1, mirror: .9 });
    D('rubber', { color: [.03, .03, .03], rough: .9, metal: 0, mirror: 0 });
    D('plastic.red', { color: [.6, .05, .04], rough: .4, metal: 0, mirror: .05 });
    D('lava.glow', { color: [.08, .06, .05], rough: .8, emissive: { color: [1, .32, .06], strength: 3, map: 'lava', scale: .9, pulse: .3 } });
    D('crystal.glow', { color: [.16, .2, .26], rough: .2, emissive: { color: [.35, .8, 1], strength: 2.5, map: 'crystal', scale: 1.2, pulse: .25 } });
    D('anim.model', { color: [1, 1, 1], rough: .5, metal: 0, mirror: 0 });
    D('anim.test', { color: [.75, .42, .12], rough: .5, metal: 0, mirror: 0, params: { stripe: .5 } });
  }
  init(R) {
    this.R = R;
    this.rocks();
    R.commands.on('materials', a => a ? this.get(a) : this.stats(), 'materials [name]: the named materials, or one of them');
    GE.materials = a => a ? this.get(a) : this.list();
  }
  /* the rock types, from the rock table (the same numbers: nothing changes until a rock material is set) */
  rocks() {
    if (typeof GE_ROCK_COL === 'undefined')
      return;
    for (const k in GE_ROCK_COL)
      if (!this.mats.has('rock.' + k))
        this.define('rock.' + k, { color: GE_ROCK_COL[k].slice(), rough: .8, metal: 0 }, true);
  }
  define(name, m = {}, builtin) {
    const o = { name, color: [.5, .5, .5], rough: .6, metal: 0, mirror: 0, textures: {}, params: {}, emissive: null, ...m, builtin: !!builtin, ver: 0 };
    this.mats.set(name, o);
    if (!builtin)
      this.touch(name);
    return o;
  }
  set(name, ch = {}) {
    let o = this.mats.get(name);
    if (!o)
      o = this.define(name, {});
    Object.assign(o, ch);
    o.ver++;
    this.changed++;
    this.touch(name);
    return this.get(name);
  }
  touch(name) {
    if (name.startsWith('rock.') && this.R.rocks) {
      this.R.rocks.sig = '';
    }
    if (typeof GameEngine !== 'undefined')
      this.R.player.obSig = null;
  }
  get(name) {
    const o = this.mats.get(name);
    if (!o)
      return null;
    const { textures, ...rest } = o;
    return { ...rest, textures: Object.keys(textures) };
  }
  has(name) {
    return this.mats.has(name);
  }
  list() {
    return [...this.mats.values()].map(o => ({ name: o.name, color: o.color.map(v => +v.toFixed(3)), rough: o.rough, metal: o.metal, emissive: !!o.emissive, builtin: o.builtin }));
  }
  /* a colour by name, or the fallback when there is no such material (callers keep their old value as the fallback) */
  rgb(name, fb) {
    this.reads++;
    const o = this.mats.get(name);
    return o ? o.color : fb;
  }
  use(who) {
    this.users[who] = (this.users[who] || 0) + 1;
  }
  emissive(name) {
    const o = this.mats.get(name);
    return o && o.emissive && this.R.emissiveMat ? this.R.emissiveMat.spec(o.emissive) : null;
  }
  uniforms(name) {
    const o = this.mats.get(name) || { color: [.5, .5, .5], rough: .6, metal: 0, mirror: 0 };
    const e = this.emissive(name), u = { uMatC: [o.color[0], o.color[1], o.color[2], 1], uMatP: [o.rough, o.metal, o.mirror || 0, 0] };
    if (e) {
      const c = e.color || [0, 0, 0], s = e.strength ?? 1;
      u.uEmC = [c[0], c[1], c[2], s];
      u.uEmM = [GE_EM_MAPS ? Math.max(0, GE_EM_MAPS.indexOf(e.map || 'flat')) : 0, e.scale ?? 1, e.pulse ?? 0, performance.now() / 1000];
    }
    else {
      u.uEmC = [0, 0, 0, 0];
      u.uEmM = [0, 1, 0, 0];
    }
    for (const k in o.textures || {}) {
      const t = o.textures[k];
      if (t)
        u['uMat_' + k] = { tex: t.tex || t };
    }
    return u;
  }
  /* GE.addObject options with material:'name' -> colour and mirror from the material (a number is a ground layer, untouched) */
  apply(op) {
    if (!op || typeof op.material !== 'string')
      return op;
    const o = this.mats.get(op.material);
    if (!o)
      return { ...op, material: undefined };
    this.use('objects');
    return { ...op, color: op.color || o.color.slice(), mirror: op.mirror ?? o.mirror, material: undefined, materialName: o.name };
  }
  stats() {
    let user = 0, rock = 0, em = 0;
    for (const o of this.mats.values()) {
      if (!o.builtin)
        user++;
      if (o.name.startsWith('rock.'))
        rock++;
      if (o.emissive)
        em++;
    }
    return { materials: this.mats.size, defined: user, rockTypes: rock, emissive: em, colourReads: this.reads, changes: this.changed, users: this.users };
  }
  line() {
    const s = this.stats();
    return `materials (material manager): ${s.materials} named (${s.rockTypes} rock types, ${s.emissive} emissive, ${s.defined} defined at run time) · ${s.colourReads} colour reads · ${s.changes} changes · used by ${['rocks', ...Object.keys(s.users).filter(k => k !== 'rocks')].join(', ')}`;
  }
}
