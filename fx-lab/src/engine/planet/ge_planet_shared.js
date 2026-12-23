/* =====================================================================
   Predator Engine · planet · constants, shader text and helpers of ge_planet.js that other systems use (planet/ge_planet_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before ge_planet.js.
   ===================================================================== */
const GPL = {
  /* map coordinates (x, height, z) -> position on the planet */
  bend(p, R) {
    const s = Math.hypot(p[0], p[2]);
    if (!R || s < 1e-9)
      return [p[0], p[1], p[2]];
    const th = s / R, hf = Math.sin(th / 2), k = (R + p[1]) * Math.sin(th) / s;
    return [p[0] * k, p[1] * Math.cos(th) - 2 * R * hf * hf, p[2] * k];
  },
  /* position on the planet -> map coordinates */
  unbend(q, R) {
    const y = q[1] + R, hz = Math.hypot(q[0], q[2]), r = Math.hypot(hz, y), s = Math.atan2(hz, y) * R, k = hz > 1e-9 ? s / hz : 1;
    return [q[0] * k, r - R, q[2] * k];
  },
  /* a direction given in the map's frame at map point q -> the planet's frame (sg = -1: the other way) */
  rot(q, v, R, sg = 1) {
    const s = Math.hypot(q[0], q[2]);
    if (!R || s < 1e-9)
      return [v[0], v[1], v[2]];
    const th = sg * s / R, c = Math.cos(th), sn = Math.sin(th), dx = q[0] / s, dz = q[2] / s, a = v[0] * dx + v[2] * dz, b = v[1], a2 = a * c + b * sn, b2 = -a * sn + b * c;
    return [v[0] + (a2 - a) * dx, b2, v[2] + (a2 - a) * dz];
  },
  rotInv(q, v, R) {
    return GPL.rot(q, v, R, -1);
  }
};
