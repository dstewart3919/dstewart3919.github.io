// Compresses images to KTX2 for the GPU-ready copy of an exported model. Colour goes to ETC1S (small files), normals to UASTC (cleaner).
import BASIS from '../vendor/basis/basis_encoder.js';
let mod = null; const load = () => (mod ||= fetch(new URL('../vendor/basis/basis_encoder.wasm', import.meta.url)).then((r) => { if (!r.ok) throw new Error('the compressor did not load'); return r.arrayBuffer(); }).then((wasmBinary) => BASIS({ wasmBinary })).then((m) => { m.initializeBasis(); return m; }));
const set = (e, names, v) => { for (const n of names) if (typeof e[n] === 'function') { e[n](v); return; } };
self.onmessage = async ({ data: { id, d, w, h, kind } }) => {
  try { const M = await load(), e = new M.BasisEncoder(); try {
    const nrm = kind === 'normal', srgb = kind === 'color'; e.setUASTC(nrm); e.setCreateKTX2File(true); set(e, ['setKTX2AndBasisSRGBTransferFunc', 'setKTX2SRGBTransferFunc'], srgb); e.setMipGen(true); e.setPerceptual(srgb); if (nrm) { e.setKTX2UASTCSupercompression(true); e.setPackUASTCFlags(0); } else { e.setQualityLevel(kind === 'color' ? 170 : 128); set(e, ['setETC1SCompressionLevel', 'setCompressionLevel'], 1); }
    e.setTexType(0); if (e.setSliceSourceImage(0, d, w, h, 0) === false) throw new Error('the compressor refused an image'); let out = null; for (let cap = w * h * 2 + 262144, i = 0; i < 2 && !out; i++, cap *= 4) { const b = new Uint8Array(cap), n = e.encode(b); if (n > 0) out = b.slice(0, n); } if (!out) throw new Error('an image could not be compressed'); self.postMessage({ id, out }, [out.buffer]); } finally { e.delete(); } } catch (x) { self.postMessage({ id, error: String(x?.message || x) }); }
};
