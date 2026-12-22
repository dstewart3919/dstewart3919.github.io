/* =====================================================================
   Predator Engine · model system (models/pe_models.js): class ModelSystem (Models). Reads a binary glTF once, the same way for every model.
   Models.glb(buf)   -> {json, bin, acc(i), parent[], worldPos(node), imageBytes(textureIndex), clips}
    acc(i)         accessor i as a typed array: {data, nc (components), ct (GL type), norm, count}; interleaved buffers are unpicked
    worldPos(n)    a node's position with its parents' translations added (skeletons that carry translations only)
    imageBytes(t)  the bytes and mime type of texture t's picture (WebP extension included), or null
    clips          the model's animation clips by name: [{name, channels, seconds}]
   Models.GL / Models.TA   glTF component type -> GL constant / typed array
   Needs: nothing. Who uses it: the patrol boat (water/sea_boat.js) and the cars (vehicles/ge_car.js, since v107).
   Playing clips (sampling, the mixer, skinning, drawing any glTF) is models/pe_anim.js (Anims); the car and the boat still pose their own joints.
   Not here yet: one shared vertex-buffer builder for the car and the boat (Anims.drawable is the start of one).
   ===================================================================== */
class ModelSystem extends PESystem {
  static key = 'models';
  static needs = [];
  constructor() {
    super('models', { label: 'Models: loader and animation', file: 'models/pe_models.js' });
    this.read = 0;
    this.NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
    this.TA = { 5126: Float32Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5120: Int8Array, 5122: Int16Array };
  }
  init(R) {
    this.R = R;
    this.GL = { 5126: gl.FLOAT, 5121: gl.UNSIGNED_BYTE, 5123: gl.UNSIGNED_SHORT, 5125: gl.UNSIGNED_INT, 5120: gl.BYTE, 5122: gl.SHORT };
  }
  glb(buf) {
    const dv = new DataView(buf), jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), bin = new Uint8Array(buf, 28 + jl, dv.getUint32(20 + jl, true)), NC = this.NC, TA = this.TA;
    this.read++;
    const acc = i => {
      const a = json.accessors[i], bv = json.bufferViews[a.bufferView], T = TA[a.componentType], nc = NC[a.type], es = T.BYTES_PER_ELEMENT, off = (bv.byteOffset || 0) + (a.byteOffset || 0), st = bv.byteStride || nc * es, out = new T(a.count * nc);
      if (st === nc * es)
        out.set(new T(bin.slice(off, off + a.count * nc * es).buffer));
      else
        for (let k = 0; k < a.count; k++)
          out.set(new T(bin.slice(off + k * st, off + k * st + nc * es).buffer), k * nc);
      return { data: out, nc, ct: a.componentType, norm: !!a.normalized, count: a.count };
    };
    const parent = [];
    (json.nodes || []).forEach((n, i) => (n.children || []).forEach(c => {
      parent[c] = i;
    }));
    const worldPos = i => {
      const p = [0, 0, 0];
      for (let k = i; k !== undefined; k = parent[k]) {
        const t = json.nodes[k].translation || [0, 0, 0];
        p[0] += t[0];
        p[1] += t[1];
        p[2] += t[2];
      }
      return p;
    };
    const imageBytes = ti => {
      if (ti === undefined || !json.textures)
        return null;
      const tx = json.textures[ti], ext = tx.extensions && tx.extensions.EXT_texture_webp, im = json.images[tx.source !== undefined ? tx.source : ext && ext.source];
      if (!im)
        return null;
      const bv = json.bufferViews[im.bufferView], o = bv.byteOffset || 0;
      return { bytes: bin.slice(o, o + bv.byteLength), mime: im.mimeType || 'image/webp' };
    };
    const clips = (json.animations || []).map((a, i) => {
      let sec = 0;
      for (const s of a.samplers || []) {
        const t = json.accessors[s.input];
        if (t && t.max)
          sec = Math.max(sec, t.max[0]);
      }
      return { name: a.name || ('clip ' + i), channels: (a.channels || []).length, seconds: +sec.toFixed(3) };
    });
    return { json, bin, acc, parent, worldPos, imageBytes, clips };
  }
}
