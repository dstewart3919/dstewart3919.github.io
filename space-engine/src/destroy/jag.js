/* Why break lines are jagged. The planet is still split by straight planes between fracture sites (rock-smasher's
   way), but in a bent space: plan(g) says where a point g of the real planet sits in that space, real(p) goes back.
   Everything that uses the break pattern goes through these two: the cracks drawn on the ground (JAG_GLSL), the planet
   cracker's trenches, and the cut pieces. So they always agree. The noise is hashed with whole numbers, which gives
   the same bits here and on the graphics card. */
const OCT = [
  [4, 0.04],
  [13, 0.0245],
  [32, 0.0075],
]; // cells per planet radius, how far (planet radii). Kinked, not smooth: straight runs with sharp turns

const h3 = (x, y, z) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};

const K = [0, 0, 0];

function bend(x, y, z) {
  K[0] = K[1] = K[2] = 0;
  for (let o = 0; o < OCT.length; o++) {
    const f = OCT[o][0],
      a = OCT[o][1],
      px = x * f + 64 + o * 7,
      py = y * f + 64,
      pz = z * f + 64,
      ix = Math.floor(px),
      iy = Math.floor(py),
      iz = Math.floor(pz),
      fx = px - ix,
      fy = py - iy,
      fz = pz - iz;
    for (let c = 0; c < 8; c++) {
      const cx = c & 1,
        cy = (c >> 1) & 1,
        cz = c >> 2,
        w = (cx ? fx : 1 - fx) * (cy ? fy : 1 - fy) * (cz ? fz : 1 - fz),
        h = h3(ix + cx, iy + cy, iz + cz);
      K[0] += a * w * ((h & 1023) / 511.5 - 1);
      K[1] += a * w * (((h >>> 10) & 1023) / 511.5 - 1);
      K[2] += a * w * (((h >>> 20) & 1023) / 511.5 - 1);
    }
  }
  return K;
}

/** direction g (unit) at depth l (1 = surface) -> its direction in the straight-edged space. out: [x, y, z] */
export function plan(gx, gy, gz, l, out) {
  bend(gx * l, gy * l, gz * l);
  const d = K[0] * gx + K[1] * gy + K[2] * gz,
    x = gx + K[0] - gx * d,
    y = gy + K[1] - gy * d,
    z = gz + K[2] - gz * d,
    n = Math.hypot(x, y, z);
  out[0] = x / n;
  out[1] = y / n;
  out[2] = z / n;
  return out;
}

/** the way back, by closing in on it */
export function real(px, py, pz, l, out) {
  let gx = px,
    gy = py,
    gz = pz;
  for (let i = 0; i < 9; i++) {
    bend(gx * l, gy * l, gz * l);
    const d = K[0] * gx + K[1] * gy + K[2] * gz,
      tx = K[0] - gx * d,
      ty = K[1] - gy * d,
      tz = K[2] - gz * d,
      s = Math.hypot(gx + tx, gy + ty, gz + tz);
    let x = px * s - tx,
      y = py * s - ty,
      z = pz * s - tz;
    const n = Math.hypot(x, y, z);
    gx = x / n;
    gy = y / n;
    gz = z / n;
  }
  out[0] = gx;
  out[1] = gy;
  out[2] = gz;
  return out;
}

export const JAG_GLSL = `
uint jh(ivec3 i){ uint h=uint(i.x)*374761393u+uint(i.y)*668265263u+uint(i.z)*1274126177u; h=(h^(h>>13))*1274126177u; return h^(h>>16); }
vec3 jv(ivec3 i){ uint h=jh(i); return vec3(h&1023u,(h>>10)&1023u,(h>>20)&1023u)/511.5-1.0; }
vec3 jn(vec3 p){
  ivec3 i=ivec3(floor(p));
  vec3 f=fract(p);
  const ivec2 o=ivec2(0,1);
  return mix(mix(mix(jv(i),jv(i+o.yxx),f.x),mix(jv(i+o.xyx),jv(i+o.yyx),f.x),f.y),mix(mix(jv(i+o.xxy),jv(i+o.yxy),f.x),mix(jv(i+o.xyy),jv(i+o.yyy),f.x),f.y),f.z);
}
// a point of the ground (unit direction) in the space where the break lines are straight: see jag.js
vec3 jagPlan(vec3 g){
  vec3 k=${OCT.map(([f, a], o) => `${a.toFixed(4)}*jn(g*${f}.0+vec3(${64 + o * 7}.0,64.0,64.0))`).join('+')};
  return normalize(g+k-g*dot(k,g));
}
`;
