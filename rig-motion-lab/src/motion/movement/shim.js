// The little of a 3D maths library that the movement system needs: vectors, turns, and stand-ins for everything it would draw (the Lab draws).
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } setY(y) { this.y = y; return this; } copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; } sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; } addScalar(s) { this.x += s; this.y += s; this.z += s; return this; } addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  multiply(v) { this.x *= v.x; this.y *= v.y; this.z *= v.z; return this; } multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; } divideScalar(s) { return this.multiplyScalar(1 / s); } negate() { return this.multiplyScalar(-1); }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; } cross(v) { const { x, y, z } = this; this.x = y * v.z - z * v.y; this.y = z * v.x - x * v.z; this.z = x * v.y - y * v.x; return this; }
  lengthSq() { return this.dot(this); } length() { return Math.sqrt(this.dot(this)); } normalize() { return this.divideScalar(this.length() || 1); } setLength(l) { return this.normalize().multiplyScalar(l); } clampLength(a, b) { const l = this.length(); return this.divideScalar(l || 1).multiplyScalar(Math.max(a, Math.min(b, l))); }
  distanceToSquared(v) { const x = this.x - v.x, y = this.y - v.y, z = this.z - v.z; return x * x + y * y + z * z; } distanceTo(v) { return Math.sqrt(this.distanceToSquared(v)); } lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; } lerpVectors(a, b, t) { return this.copy(a).lerp(b, t); }
  min(v) { return this.set(Math.min(this.x, v.x), Math.min(this.y, v.y), Math.min(this.z, v.z)); } max(v) { return this.set(Math.max(this.x, v.x), Math.max(this.y, v.y), Math.max(this.z, v.z)); } getComponent(i) { return i ? i === 1 ? this.y : this.z : this.x; } setComponent(i, v) { if (!i) this.x = v; else if (i === 1) this.y = v; else this.z = v; return this; } toArray() { return [this.x, this.y, this.z]; }
  applyQuaternion(q) { const { x, y, z } = this, a = 2 * (q.y * z - q.z * y), b = 2 * (q.z * x - q.x * z), c = 2 * (q.x * y - q.y * x); this.x = x + q.w * a + q.y * c - q.z * b; this.y = y + q.w * b + q.z * a - q.x * c; this.z = z + q.w * c + q.x * b - q.y * a; return this; }
}
class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } identity() { return this.set(0, 0, 0, 1); } copy(q) { return this.set(q.x, q.y, q.z, q.w); } clone() { return new Quaternion(this.x, this.y, this.z, this.w); } invert() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
  normalize() { const l = Math.hypot(this.x, this.y, this.z, this.w) || 1; return this.set(this.x / l, this.y / l, this.z / l, this.w / l); } dot(q) { return this.x * q.x + this.y * q.y + this.z * q.z + this.w * q.w; }
  multiplyQuaternions(a, b) { return this.set(a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y, a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z, a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z); } multiply(q) { return this.multiplyQuaternions(this, q); } premultiply(q) { return this.multiplyQuaternions(q, this); }
  setFromAxisAngle(a, t) { const s = Math.sin(t / 2); return this.set(a.x * s, a.y * s, a.z * s, Math.cos(t / 2)); }
  setFromUnitVectors(a, b) { const r = a.dot(b) + 1; if (r < 1e-7) return (Math.abs(a.x) > Math.abs(a.z) ? this.set(-a.y, a.x, 0, 0) : this.set(0, -a.z, a.y, 0)).normalize(); return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x, r).normalize(); }
  setFromEuler(e) { const q = (x, y, z, t) => new Quaternion(x * Math.sin(t / 2), y * Math.sin(t / 2), z * Math.sin(t / 2), Math.cos(t / 2)); return this.copy(q(0, 1, 0, e.y).multiply(q(1, 0, 0, e.x)).multiply(q(0, 0, 1, e.z))); }      // order YXZ, the only one in use
  setFromRotationMatrix(m) { const [x, y, z] = m.c, t = x.x + y.y + z.z; if (t > 0) { const s = .5 / Math.sqrt(t + 1); return this.set((y.z - z.y) * s, (z.x - x.z) * s, (x.y - y.x) * s, .25 / s); } if (x.x > y.y && x.x > z.z) { const s = 2 * Math.sqrt(1 + x.x - y.y - z.z); return this.set(.25 * s, (y.x + x.y) / s, (z.x + x.z) / s, (y.z - z.y) / s); } if (y.y > z.z) { const s = 2 * Math.sqrt(1 + y.y - x.x - z.z); return this.set((y.x + x.y) / s, .25 * s, (z.y + y.z) / s, (z.x - x.z) / s); } const s = 2 * Math.sqrt(1 + z.z - x.x - y.y); return this.set((z.x + x.z) / s, (z.y + y.z) / s, .25 * s, (x.y - y.x) / s); }
  slerp(q, t) { let d = this.dot(q), s = 1; if (d < 0) { d = -d; s = -1; } let a = 1 - t, b = t; if (d < .9995) { const o = Math.acos(d), n = Math.sin(o); a = Math.sin(a * o) / n; b = Math.sin(t * o) / n; } b *= s; return this.set(this.x * a + q.x * b, this.y * a + q.y * b, this.z * a + q.z * b, this.w * a + q.w * b).normalize(); } slerpQuaternions(a, b, t) { return this.copy(a).slerp(b, t); }
}
class Matrix4 { makeBasis(x, y, z) { this.c = [x.clone(), y.clone(), z.clone()]; return this; } makeTranslation() { return this; } compose() { return this; } copy() { return this; } }
class Euler { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }
const NIL = new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : NIL, set: () => true, apply: () => NIL, construct: () => NIL });      // anything that would be drawn
const THREE = new Proxy({ Vector3, Quaternion, Matrix4, Euler }, { get: (t, k) => t[k] || NIL });
const LAB = { dt: 0, balls: [], hits: [] }, TAU = Math.PI * 2, skinUniforms = () => NIL, makeSkin = () => NIL, makeFlat = () => NIL, muscles = () => 0, REG = [], REGOF = [];

class FastDoll { start() { } step() { } out() { } hit() { } }
class Flesh { step() { } }
