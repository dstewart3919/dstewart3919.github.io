/* =====================================================================
   Predator Engine · vehicles · constants, shader text and helpers of car_data.js that other systems use (vehicles/car_data_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before car_data.js.
   ===================================================================== */
const GC_CARS = [{ id: 'supercar', name: 'Silver supercar', src: 'cv/cars/supercar.js', mb: 2.2 }, { id: 'hypercar', name: 'Prototype hypercar', src: 'cv/cars/hypercar.js', mb: 2.3 }];
const GC_G = 9.81, GC_VTOP = 56, GC_ALAT = 11.5, GC_AACC = 6, GC_ABRK = 10, GC_RAMP = [10, 1.6]; /* m/s², m/s; kicker length and lip height (m) */
const gcWrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const gcSpring = (x, v, t, w, z, dt) => {
  const a = -w * w * (x - t) - 2 * z * w * v;
  v += a * dt;
  return [x + v * dt, v];
};
/* small column-major 4x4 helpers (rigid transforms only) */
const GM = { T: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
  Rx: a => {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
  },
  Ry: a => {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  },
  Rz: a => {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  },
  basis: (l, u, f, p) => new Float32Array([l[0], l[1], l[2], 0, u[0], u[1], u[2], 0, f[0], f[1], f[2], 0, p[0], p[1], p[2], 1]),
  inv: m => {
    const r = new Float32Array(16);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        r[i * 4 + j] = m[j * 4 + i];
    for (let i = 0; i < 3; i++)
      r[12 + i] = -(r[i] * m[12] + r[4 + i] * m[13] + r[8 + i] * m[14]);
    r[15] = 1;
    return r;
  },
  pt: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]],
  dir: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]] };
const GEV_CAR_VS = `#version 300 es
  precision highp float; precision highp int; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aD; layout(location=4) in vec2 aJ;
  uniform mat4 uVP, uJ[11], uCarInv; uniform vec3 uJB[11]; ${GE_BEND} out vec3 vW,vN,vB,vBN,vCab; out vec4 vC,vD; flat out int vM;
  void main(){ int j=int(aJ.x+.5); mat4 M=uJ[j]; vec4 w=M*vec4(aP-uJB[j],1.); vW=w.xyz; vN=mat3(M)*aN; vB=aP; vBN=aN; vC=aC; vD=aD; vM=int(aJ.y+.5); vCab=(uCarInv*w).xyz;
    gl_Position=uVP*vec4(geBend(vW),1.); }`;
