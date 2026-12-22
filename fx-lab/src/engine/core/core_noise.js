/* Predator Engine · the core: CPU noise and hash helpers (core/core_noise.js, split out of core/core.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const geSS = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const geH = (x, y, s) => {
  let n = Math.imul((x * 374761393 + y * 668265263) ^ (s * 1274126177), 1103515245);
  n = (n ^ (n >>> 15)) >>> 0;
  n = Math.imul(n, 2246822519) >>> 0;
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
};
const geVN = (x, y, s) => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = geH(xi, yi, s), b = geH(xi + 1, yi, s), c = geH(xi, yi + 1, s), d = geH(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const geFbm = (x, y, s, o = 5) => {
  let a = .5, t = 0;
  for (let i = 0; i < o; i++) {
    t += a * geVN(x, y, s + i * 17);
    x = x * 2.03 + 1.7;
    y = y * 2.03 + 9.2;
    a *= .5;
  }
  return t;
};
/* ---- shader variants and cached uniforms (v77) ----------------------------------------------------------------------------------------------
   geProgram(fs,vs) compiles a program as usual and keeps its source. geUse(P,uniforms) is use() with two savings:
   - variants: while a feature is off for the whole frame (GE_VF, e.g. 'NOSPOT,NOCLOUDSH'), the program is swapped, in place, for a copy compiled
   with #define GE_NOSPOT etc., so the switched-off code is not in the shader at all (compiled once, on first need);
   - cached uniforms: each program remembers what it was last sent and skips unchanged values, so the shared settings cost one call per
   program per change instead of one per draw. Uniforms that code also sets directly with gl.uniform* are listed in GE_NOCACHE. */
/* an integer hash of three ints to [0,1) (was in props/ge_props.js; moved here in v183 so systems that use it need only the core) */
function gpHash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
