// Smaller files: vertices, triangles and clips squeezed with meshoptimizer (EXT_meshopt_compression, which viewers and engines read). Positions keep 1/32000 of the
// model's size or better, shading directions .5 degrees, texture places 1/8 of a texel at 4096, turns .01 degrees.
import { MeshoptEncoder as E } from './vendor/meshopt_encoder.mjs';
/** makes the `enc` that Glb.write asks per accessor. o.pos: bits kept of a position */
export async function packer(o = {}) {
  await E.ready; const u8 = d => new Uint8Array(d.buffer, d.byteOffset, d.byteLength), attr = (d, count, stride, filter, accessor, vertex = true) => ({ data: E.encodeGltfBuffer(d, count, stride, 'ATTRIBUTES'), count, stride, mode: 'ATTRIBUTES', filter, accessor, vertex });
  return (kind, d, a) => {
    const n = a.count, m = d.length / n; if (n < 24) return null;
    if (kind === 'index') { const s = d.BYTES_PER_ELEMENT; if (s < 2 || d.length % 3) return null; return { data: E.encodeGltfBuffer(u8(d), n, s, 'TRIANGLES'), count: n, stride: s, mode: 'TRIANGLES' }; }
    if (kind === 'POSITION' && d instanceof Float32Array) return attr(E.encodeFilterExp(d, n, 12, o.pos || 16, 'SharedComponent'), n, 12, 'EXPONENTIAL');
    if (kind === 'NORMAL' && d instanceof Float32Array) { const q = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const l = Math.hypot(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) q[i * 4 + k] = d[i * 3 + k] / l; } return attr(E.encodeFilterOct(q, n, 4, 8), n, 4, 'OCTAHEDRAL', { componentType: 5120, normalized: true }); }
    if (/^TEXCOORD/.test(kind) && d instanceof Float32Array) return attr(E.encodeFilterExp(d, n, 8, 15, 'SharedComponent'), n, 8, 'EXPONENTIAL');
    if (kind.startsWith('key ') && d instanceof Float32Array && !kind.endsWith('cubic')) { if (m === 4) return attr(E.encodeFilterQuat(d, n, 8, 14), n, 8, 'QUATERNION', { componentType: 5122, normalized: true }, false); if (m === 3) return attr(E.encodeFilterExp(d, n, 12, 16, 'SharedVector'), n, 12, 'EXPONENTIAL', undefined, false); return null; }
    if (kind === 'time' || kind === 'bind') { const s = m * 4; return attr(u8(d), n, s, undefined, undefined, false); }
    if (kind.startsWith('target')) return null; const w = m * d.BYTES_PER_ELEMENT, W = w + (-w & 3); let b = u8(d); if (W !== w) { const q = new Uint8Array(W * n); for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) q[i * W + j] = b[i * w + j]; b = q; } return W > 256 ? null : attr(b, n, W);
  };
}
