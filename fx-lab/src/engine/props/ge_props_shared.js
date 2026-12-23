/* =====================================================================
   Predator Engine · props · constants, shader text and helpers of ge_props.js that other systems use (props/ge_props_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before ge_props.js.
   ===================================================================== */
const GP_ROCKS = [[9, 26, 1.3], [13, 46, 2.1], [20, 58, 3.7], [8, 16, 4.2], [4.5, 1.4, 5.9], [5.5, 34, 6.6]]; /* radius, height, seed (the example's ROCKS) */
/* gpHash3 (an integer hash to [0,1)) moved to core/core_noise.js in v183: rocks and others use it without needing the props system */
function gpVn3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), l = (a, b, t) => a + (b - a) * t, H = gpHash3;
  return l(l(l(H(xi, yi, zi), H(xi + 1, yi, zi), u), l(H(xi, yi + 1, zi), H(xi + 1, yi + 1, zi), u), v), l(l(H(xi, yi, zi + 1), H(xi + 1, yi, zi + 1), u), l(H(xi, yi + 1, zi + 1), H(xi + 1, yi + 1, zi + 1), u), v), w);
}
