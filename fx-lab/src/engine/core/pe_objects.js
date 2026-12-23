/* =====================================================================
   Predator Engine · object flags (core/pe_objects.js): class ObjectFlags, one shared instance ObjFlags. v180.
   Every placed object carries the same small record of flags, whatever system owns it:
   static      true: it never moves, so its owner may merge it with others into one mesh and one draw; false: dynamic, drawn on its own so it can move
   collide     true: filed in the spatial index (Spatial) for collision; false: the player, shots and pieces pass through it
   castShadow  true: drawn in the shadow passes; false: the shadow passes skip it (it still receives shadows)
   Each kind of object (rocks, sea props, floating objects, plants) signs in here with its label, the flags it has always had (today's behaviour) and a way to
   count its records. A setting per kind and flag can force it: "As placed" keeps what the owner decided for each object, the other choices force every object of
   that kind. Flags that make no sense for a kind (plants are always static) are fixed and have no setting.
   Calls:
   ObjFlags.kind(name,{label,defaults,fixed,list,counts})   sign in a kind; list() returns its records, or counts() returns {n,static,dynamic,collide,cast}
   ObjFlags.apply(name,rec,P)    rec keeps its own flags (or takes the kind's defaults), then the settings force them; returns rec
   ObjFlags.split(list)          {stat,statNoShadow,dyn}: the records sorted for the passes (merged casters, merged non-casters, drawn one by one)
   ObjFlags.counts()             per kind and in all: how many, static, dynamic, collidable, shadow casters
   ObjFlags.line()               the Report line
   ===================================================================== */
const GE_OBJ_KINDS = [['rocks', 'Rocks'], ['props', 'Sea props (stacks, buoys)'], ['floating', 'Floating objects'], ['plants', 'Plants (trees, bushes)']];
class ObjectFlags {
  constructor() {
    this.kinds = new Map();
  }
  static key(kind, flag) {
    return 'obj' + kind[0].toUpperCase() + kind.slice(1) + { static: 'Static', collide: 'Collide', castShadow: 'Shadow' }[flag];
  }
  kind(name, o) {
    this.kinds.set(name, { name, label: o.label || name, defaults: { static: true, collide: true, castShadow: true, ...(o.defaults || {}) }, fixed: o.fixed || [], list: o.list || null, counts: o.counts || null });
  }
  /* the setting's answer for one flag of a kind: undefined (as placed), true or false */
  forced(name, flag, P) {
    const k = this.kinds.get(name);
    if (k && k.fixed.includes(flag))
      return undefined;
    const v = P && P[ObjectFlags.key(name, flag)];
    if (!v || v === 'As placed')
      return undefined;
    return flag === 'static' ? v === 'All static' : v === 'On';
  }
  apply(name, rec, P) {
    const k = this.kinds.get(name), d = k ? k.defaults : { static: true, collide: true, castShadow: true };
    for (const f of ['static', 'collide', 'castShadow']) {
      if (rec[f] === undefined)
        rec[f] = d[f];
      const v = this.forced(name, f, P);
      if (v !== undefined)
        rec[f] = v;
    }
    return rec;
  }
  split(list) {
    const stat = [], statNoShadow = [], dyn = [];
    for (const r of list) {
      if (r.smashed)
        continue;
      if (!r.static)
        dyn.push(r);
      else if (r.castShadow === false)
        statNoShadow.push(r);
      else
        stat.push(r);
    }
    return { stat, statNoShadow, dyn };
  }
  counts() {
    const all = { n: 0, static: 0, dynamic: 0, collide: 0, cast: 0 }, by = {};
    for (const k of this.kinds.values()) {
      let c = { n: 0, static: 0, dynamic: 0, collide: 0, cast: 0 };
      if (k.counts)
        c = { ...c, ...k.counts() };
      else if (k.list)
        for (const r of (k.list() || [])) {
          if (r.smashed)
            continue;
          c.n++;
          r.static ? c.static++ : c.dynamic++;
          if (r.collide)
            c.collide++;
          if (r.castShadow !== false)
            c.cast++;
        }
      by[k.name] = c;
      for (const f in all)
        all[f] += c[f] || 0;
    }
    return { all, by };
  }
  line() {
    const { all, by } = this.counts(), parts = Object.entries(by).filter(([, c]) => c.n).map(([k, c]) => `${k} ${c.n} (${c.static}s/${c.dynamic}d/${c.collide}c/${c.cast}sh)`);
    return `objects: ${all.n} (${all.static} static, ${all.dynamic} dynamic, ${all.collide} collidable, ${all.cast} cast shadows) · ${parts.join(' · ') || 'none placed yet'}`;
  }
  report() {
    return this.counts();
  }
}
const ObjFlags = new ObjectFlags();
/* plants keep no record per plant (they are packed in the vegetation chunks), so they sign in with counts: every plant static and casting; trees and bushes
   collidable (layers trunk and bush, collision/physics2.js) unless the setting is Off */
ObjFlags.kind('plants', { label: 'Plants', defaults: { static: true, collide: true, castShadow: true }, fixed: ['static', 'castShadow'], counts: () => {
    const ch = Predator.R.vegetation.veg && Predator.R.vegetation.veg.ch;
    let n = 0, tb = 0;
    if (ch)
      for (const a of ch)
        for (let q = 0; q + 9 < a.length; q += 10) {
          n++;
          if (a[q + 8] < 3)
            tb++;
        }
    const on = ObjFlags.forced('plants', 'collide', ObjFlags.P) !== false;
    return { n, static: n, dynamic: 0, collide: on ? tb : 0, cast: n };
  } });
/* settings: one row per kind and flag; "As placed" is today's behaviour */
GameEngine.schema.Objects = (() => {
  const S = {}, fixed = { plants: ['static', 'castShadow'], props: ['static'] };
  for (const [k, label] of GE_OBJ_KINDS) {
    const fx = fixed[k] || [];
    if (!fx.includes('static'))
      S[ObjectFlags.key(k, 'static')] = { v: 'As placed', options: ['As placed', 'All static', 'All dynamic'], label: label + ': static or dynamic' };
    if (!fx.includes('collide'))
      S[ObjectFlags.key(k, 'collide')] = { v: 'As placed', options: ['As placed', 'On', 'Off'], label: label + ': collidable' };
    if (!fx.includes('castShadow'))
      S[ObjectFlags.key(k, 'castShadow')] = { v: 'As placed', options: ['As placed', 'On', 'Off'], label: label + ': cast shadows' };
  }
  S._note = 'Every object is static or dynamic, collidable or not, and casts a shadow or not. Static objects are merged into one draw; dynamic ones are drawn on their own. "As placed" keeps what each system decided.';
  return S;
})();
