/* =====================================================================
   Predator Engine · physics · pooled bodies for shots and debris, and the step's scratch values (collision/ball_pool.js). v185.
   A shot or a piece of crater debris is a small record with five arrays (place, speed, spin, turn as a quaternion, turn as a matrix). They come and go all the
   time: the twenty-first shot replaces the oldest, a crater throws out a dozen chunks and the oldest chunks go. The arrays are taken from a pool
   (core/pe_pool.js, pool "ball bodies") and handed back when the shot or chunk is dropped, so firing and digging make no new arrays once the pool is warm.
   geBallBody(px,py,pz, vx,vy,vz, wx,wy,wz) -> {p,v,w,q,R,_pb}   spread into the record:  {...geBallBody(...), r, m, col}
   geBallFree(record)                                             when it leaves G.balls (the arrays are then someone else's: do not keep them)
   The ball physics step (collision/physics.js) also made a handful of small objects per ball per step ({x,y,z} vectors, query boxes, the two bodies handed to
   the contact solver). Those now come from the frame's scratch values:
   geTmpXyz(x,y,z) -> {x,y,z}     geTmpV3(x,y,z) -> [x,y,z]     geTmpBody(mass,v) -> {mass,v}       valid until the next frame only
   Setting "pooling" off: all of these make new objects, as before v185.
   ===================================================================== */
function geBallPool() {
  return typeof Pools !== 'undefined' ? Pools.make('ball bodies', () => ({ p: [0, 0, 0], v: [0, 0, 0], w: [0, 0, 0], q: [0, 0, 0, 1], R: new Float32Array(9), _pb: null }), null, 96) : null;
}
function geBallBody(px, py, pz, vx, vy, vz, wx, wy, wz) {
  const K = geBallPool(), o = K ? K.get() : { p: [0, 0, 0], v: [0, 0, 0], w: [0, 0, 0], q: [0, 0, 0, 1], R: new Float32Array(9), _pb: null };
  o.p[0] = px;
  o.p[1] = py;
  o.p[2] = pz;
  o.v[0] = vx;
  o.v[1] = vy;
  o.v[2] = vz;
  o.w[0] = wx || 0;
  o.w[1] = wy || 0;
  o.w[2] = wz || 0;
  o.q[0] = o.q[1] = o.q[2] = 0;
  o.q[3] = 1;
  const R = o.R;
  R[0] = 1;
  R[1] = 0;
  R[2] = 0;
  R[3] = 0;
  R[4] = 1;
  R[5] = 0;
  R[6] = 0;
  R[7] = 0;
  R[8] = 1;
  o._pb = K ? o : null;
  return o;
}
function geBallFree(b) {
  if (!b || !b._pb)
    return;
  const o = b._pb;
  b._pb = null;
  o._pb = null;
  const K = geBallPool();
  if (K)
    K.put(o);
}
function geTmpXyz(x, y, z) {
  return typeof Pools !== 'undefined' ? Pools.xyz(x, y, z) : { x, y, z };
}
function geTmpV3(x, y, z) {
  return typeof Pools !== 'undefined' ? Pools.v3(x, y, z) : [x, y, z];
}
const GE_TMP_BODIES = [{ mass: 0, v: null }, { mass: 0, v: null }, { mass: 0, v: null }, { mass: 0, v: null }];
let geTmpBodyN = 0;
function geTmpBody(mass, v) {
  if (typeof PEPool !== 'undefined' && !PEPool.on)
    return { mass, v };
  const o = GE_TMP_BODIES[geTmpBodyN++ & 3];
  o.mass = mass;
  o.v = v;
  return o;
} /* four in turn: the solver takes two at a time and keeps neither */
