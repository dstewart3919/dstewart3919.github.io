const __cvBase=d=>new URL("../".repeat(1)+d+"/",self.location.href).href; const __packs=new Map(); const fetch=async(u,o)=>{ let url=u instanceof URL?u.href:(u&&u.url)||u; if(typeof url==="string"){ const abs=new URL(url,self.location.href).href, m=new RegExp("/cv/(([^/?#]+)/[^?#]*)").exec(abs); if(m){ const base=abs.slice(0,m.index)+"/cv/"; let p=__packs.get(m[2]); if(!p){ p=self.fetch(base+m[2]+".pack.json").then(r=>r.ok?r.json():{}).catch(()=>({})); __packs.set(m[2],p); } const e=(await p)[decodeURIComponent(m[1])]; if(e){ const b=atob(e.slice(2)), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return e[0]==="z"?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))):new Response(a); } } } return self.fetch(u,o); };

// ../src_cv/cv/third_party/three.core.js
var REVISION = "187";
var NeverDepth = 0;
var AlwaysDepth = 1;
var LessDepth = 2;
var LessEqualDepth = 3;
var EqualDepth = 4;
var GreaterEqualDepth = 5;
var GreaterDepth = 6;
var NotEqualDepth = 7;
var UVMapping = 300;
var RepeatWrapping = 1e3;
var ClampToEdgeWrapping = 1001;
var MirroredRepeatWrapping = 1002;
var LinearFilter = 1006;
var LinearMipmapLinearFilter = 1008;
var UnsignedByteType = 1009;
var FloatType = 1015;
var RGBAFormat = 1023;
var InterpolateDiscrete = 2300;
var InterpolateLinear = 2301;
var InterpolateSmooth = 2302;
var InterpolateBezier = 2303;
var ZeroCurvatureEnding = 2400;
var ZeroSlopeEnding = 2401;
var WrapAroundEnding = 2402;
var NoColorSpace = "";
var SRGBColorSpace = "srgb";
var LinearSRGBColorSpace = "srgb-linear";
var LinearTransfer = "linear";
var SRGBTransfer = "srgb";
var StaticDrawUsage = 35044;
var WebGLCoordinateSystem = 2e3;
var WebGPUCoordinateSystem = 2001;
function arrayNeedsUint32(array) {
  for (let i = array.length - 1; i >= 0; --i) {
    if (array[i] >= 65535) return true;
  }
  return false;
}
function isTypedArray(array) {
  return ArrayBuffer.isView(array) && !(array instanceof DataView);
}
function createElementNS(name) {
  return document.createElementNS("http://www.w3.org/1999/xhtml", name);
}
var _cache = {};
var _setConsoleFunction = null;
function enhanceLogMessage(params) {
  const message = params[0];
  if (typeof message === "string" && message.startsWith("TSL:")) {
    const stackTrace = params[1];
    if (stackTrace && stackTrace.isStackTrace) {
      params[0] += " " + stackTrace.getLocation();
    } else {
      params[1] = 'Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.';
    }
  }
  return params;
}
function warn(...params) {
  params = enhanceLogMessage(params);
  const message = "THREE." + params.shift();
  if (_setConsoleFunction) {
    _setConsoleFunction("warn", message, ...params);
  } else {
    const stackTrace = params[0];
    if (stackTrace && stackTrace.isStackTrace) {
      console.warn(stackTrace.getError(message));
    } else {
      console.warn(message, ...params);
    }
  }
}
function error(...params) {
  params = enhanceLogMessage(params);
  const message = "THREE." + params.shift();
  if (_setConsoleFunction) {
    _setConsoleFunction("error", message, ...params);
  } else {
    const stackTrace = params[0];
    if (stackTrace && stackTrace.isStackTrace) {
      console.error(stackTrace.getError(message));
    } else {
      console.error(message, ...params);
    }
  }
}
function warnOnce(...params) {
  const message = params.join(" ");
  if (message in _cache) return;
  _cache[message] = true;
  warn(...params);
}
var ReversedDepthFuncs = {
  [NeverDepth]: NeverDepth,
  [LessDepth]: GreaterDepth,
  [EqualDepth]: EqualDepth,
  [LessEqualDepth]: GreaterEqualDepth,
  [AlwaysDepth]: AlwaysDepth,
  [GreaterDepth]: LessDepth,
  [NotEqualDepth]: NotEqualDepth,
  [GreaterEqualDepth]: LessEqualDepth
};
var EventDispatcher = class {
  /**
   * Adds the given event listener to the given event type.
   *
   * @param {string} type - The type of event to listen to.
   * @param {Function} listener - The function that gets called when the event is fired.
   */
  addEventListener(type, listener) {
    if (this._listeners === void 0) this._listeners = {};
    const listeners = this._listeners;
    if (listeners[type] === void 0) {
      listeners[type] = [];
    }
    if (listeners[type].indexOf(listener) === -1) {
      listeners[type].push(listener);
    }
  }
  /**
   * Returns `true` if the given event listener has been added to the given event type.
   *
   * @param {string} type - The type of event.
   * @param {Function} listener - The listener to check.
   * @return {boolean} Whether the given event listener has been added to the given event type.
   */
  hasEventListener(type, listener) {
    const listeners = this._listeners;
    if (listeners === void 0) return false;
    return listeners[type] !== void 0 && listeners[type].indexOf(listener) !== -1;
  }
  /**
   * Removes the given event listener from the given event type.
   *
   * @param {string} type - The type of event.
   * @param {Function} listener - The listener to remove.
   */
  removeEventListener(type, listener) {
    const listeners = this._listeners;
    if (listeners === void 0) return;
    const listenerArray = listeners[type];
    if (listenerArray !== void 0) {
      const index = listenerArray.indexOf(listener);
      if (index !== -1) {
        listenerArray.splice(index, 1);
      }
    }
  }
  /**
   * Dispatches an event object.
   *
   * @param {Object} event - The event that gets fired.
   */
  dispatchEvent(event) {
    const listeners = this._listeners;
    if (listeners === void 0) return;
    const listenerArray = listeners[event.type];
    if (listenerArray !== void 0) {
      event.target = this;
      const array = listenerArray.slice(0);
      for (let i = 0, l = array.length; i < l; i++) {
        array[i].call(this, event);
      }
      event.target = null;
    }
  }
};
var _lut = ["00", "01", "02", "03", "04", "05", "06", "07", "08", "09", "0a", "0b", "0c", "0d", "0e", "0f", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "1a", "1b", "1c", "1d", "1e", "1f", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "2a", "2b", "2c", "2d", "2e", "2f", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "3a", "3b", "3c", "3d", "3e", "3f", "40", "41", "42", "43", "44", "45", "46", "47", "48", "49", "4a", "4b", "4c", "4d", "4e", "4f", "50", "51", "52", "53", "54", "55", "56", "57", "58", "59", "5a", "5b", "5c", "5d", "5e", "5f", "60", "61", "62", "63", "64", "65", "66", "67", "68", "69", "6a", "6b", "6c", "6d", "6e", "6f", "70", "71", "72", "73", "74", "75", "76", "77", "78", "79", "7a", "7b", "7c", "7d", "7e", "7f", "80", "81", "82", "83", "84", "85", "86", "87", "88", "89", "8a", "8b", "8c", "8d", "8e", "8f", "90", "91", "92", "93", "94", "95", "96", "97", "98", "99", "9a", "9b", "9c", "9d", "9e", "9f", "a0", "a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "aa", "ab", "ac", "ad", "ae", "af", "b0", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8", "b9", "ba", "bb", "bc", "bd", "be", "bf", "c0", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9", "ca", "cb", "cc", "cd", "ce", "cf", "d0", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9", "da", "db", "dc", "dd", "de", "df", "e0", "e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "ea", "eb", "ec", "ed", "ee", "ef", "f0", "f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "fa", "fb", "fc", "fd", "fe", "ff"];
var DEG2RAD = Math.PI / 180;
var RAD2DEG = 180 / Math.PI;
function generateUUID() {
  const d0 = Math.random() * 4294967295 | 0;
  const d1 = Math.random() * 4294967295 | 0;
  const d2 = Math.random() * 4294967295 | 0;
  const d3 = Math.random() * 4294967295 | 0;
  const uuid = _lut[d0 & 255] + _lut[d0 >> 8 & 255] + _lut[d0 >> 16 & 255] + _lut[d0 >> 24 & 255] + "-" + _lut[d1 & 255] + _lut[d1 >> 8 & 255] + "-" + _lut[d1 >> 16 & 15 | 64] + _lut[d1 >> 24 & 255] + "-" + _lut[d2 & 63 | 128] + _lut[d2 >> 8 & 255] + "-" + _lut[d2 >> 16 & 255] + _lut[d2 >> 24 & 255] + _lut[d3 & 255] + _lut[d3 >> 8 & 255] + _lut[d3 >> 16 & 255] + _lut[d3 >> 24 & 255];
  return uuid.toLowerCase();
}
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function euclideanModulo(n, m) {
  return (n % m + m) % m;
}
function lerp(x, y, t) {
  return (1 - t) * x + t * y;
}
function getNormalizationScale(array) {
  switch (array.constructor) {
    case Uint32Array:
      return 4294967295;
    case Uint16Array:
      return 65535;
    case Uint8Array:
    case Uint8ClampedArray:
      return 255;
    case Int32Array:
      return 2147483647;
    case Int16Array:
      return 32767;
    case Int8Array:
      return 127;
    default:
      return void 0;
  }
}
function denormalize(value, array) {
  if (array.constructor === Float32Array) return value;
  const scale = getNormalizationScale(array);
  if (scale === void 0) throw new Error("THREE.MathUtils: Invalid component type.");
  return Math.max(value / scale, -1);
}
function normalize(value, array) {
  if (array.constructor === Float32Array) return value;
  const scale = getNormalizationScale(array);
  if (scale === void 0) throw new Error("THREE.MathUtils: Invalid component type.");
  return Math.round(value * scale);
}
var Vector2 = class {
  static {
    this.prototype.isVector2 = true;
  }
  /**
   * Constructs a new 2D vector.
   *
   * @param {number} [x=0] - The x value of this vector.
   * @param {number} [y=0] - The y value of this vector.
   */
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }
  /**
   * Alias for {@link Vector2#x}.
   *
   * @type {number}
   */
  get width() {
    return this.x;
  }
  set width(value) {
    this.x = value;
  }
  /**
   * Alias for {@link Vector2#y}.
   *
   * @type {number}
   */
  get height() {
    return this.y;
  }
  set height(value) {
    this.y = value;
  }
  /**
   * Sets the vector components.
   *
   * @param {number} x - The value of the x component.
   * @param {number} y - The value of the y component.
   * @return {Vector2} A reference to this vector.
   */
  set(x, y) {
    this.x = x;
    this.y = y;
    return this;
  }
  /**
   * Sets the vector components to the same value.
   *
   * @param {number} scalar - The value to set for all vector components.
   * @return {Vector2} A reference to this vector.
   */
  setScalar(scalar) {
    this.x = scalar;
    this.y = scalar;
    return this;
  }
  /**
   * Sets the vector's x component to the given value
   *
   * @param {number} x - The value to set.
   * @return {Vector2} A reference to this vector.
   */
  setX(x) {
    this.x = x;
    return this;
  }
  /**
   * Sets the vector's y component to the given value
   *
   * @param {number} y - The value to set.
   * @return {Vector2} A reference to this vector.
   */
  setY(y) {
    this.y = y;
    return this;
  }
  /**
   * Allows to set a vector component with an index.
   *
   * @param {number} index - The component index. `0` equals to x, `1` equals to y.
   * @param {number} value - The value to set.
   * @return {Vector2} A reference to this vector.
   */
  setComponent(index, value) {
    switch (index) {
      case 0:
        this.x = value;
        break;
      case 1:
        this.y = value;
        break;
      default:
        throw new Error("THREE.Vector2: index is out of range: " + index);
    }
    return this;
  }
  /**
   * Returns the value of the vector component which matches the given index.
   *
   * @param {number} index - The component index. `0` equals to x, `1` equals to y.
   * @return {number} A vector component value.
   */
  getComponent(index) {
    switch (index) {
      case 0:
        return this.x;
      case 1:
        return this.y;
      default:
        throw new Error("THREE.Vector2: index is out of range: " + index);
    }
  }
  /**
   * Returns a new vector with copied values from this instance.
   *
   * @return {Vector2} A clone of this instance.
   */
  clone() {
    return new this.constructor(this.x, this.y);
  }
  /**
   * Copies the values of the given vector to this instance.
   *
   * @param {Vector2} v - The vector to copy.
   * @return {Vector2} A reference to this vector.
   */
  copy(v) {
    this.x = v.x;
    this.y = v.y;
    return this;
  }
  /**
   * Adds the given vector to this instance.
   *
   * @param {Vector2} v - The vector to add.
   * @return {Vector2} A reference to this vector.
   */
  add(v) {
    this.x += v.x;
    this.y += v.y;
    return this;
  }
  /**
   * Adds the given scalar value to all components of this instance.
   *
   * @param {number} s - The scalar to add.
   * @return {Vector2} A reference to this vector.
   */
  addScalar(s) {
    this.x += s;
    this.y += s;
    return this;
  }
  /**
   * Adds the given vectors and stores the result in this instance.
   *
   * @param {Vector2} a - The first vector.
   * @param {Vector2} b - The second vector.
   * @return {Vector2} A reference to this vector.
   */
  addVectors(a, b) {
    this.x = a.x + b.x;
    this.y = a.y + b.y;
    return this;
  }
  /**
   * Adds the given vector scaled by the given factor to this instance.
   *
   * @param {Vector2} v - The vector.
   * @param {number} s - The factor that scales `v`.
   * @return {Vector2} A reference to this vector.
   */
  addScaledVector(v, s) {
    this.x += v.x * s;
    this.y += v.y * s;
    return this;
  }
  /**
   * Subtracts the given vector from this instance.
   *
   * @param {Vector2} v - The vector to subtract.
   * @return {Vector2} A reference to this vector.
   */
  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    return this;
  }
  /**
   * Subtracts the given scalar value from all components of this instance.
   *
   * @param {number} s - The scalar to subtract.
   * @return {Vector2} A reference to this vector.
   */
  subScalar(s) {
    this.x -= s;
    this.y -= s;
    return this;
  }
  /**
   * Subtracts the given vectors and stores the result in this instance.
   *
   * @param {Vector2} a - The first vector.
   * @param {Vector2} b - The second vector.
   * @return {Vector2} A reference to this vector.
   */
  subVectors(a, b) {
    this.x = a.x - b.x;
    this.y = a.y - b.y;
    return this;
  }
  /**
   * Multiplies the given vector with this instance.
   *
   * @param {Vector2} v - The vector to multiply.
   * @return {Vector2} A reference to this vector.
   */
  multiply(v) {
    this.x *= v.x;
    this.y *= v.y;
    return this;
  }
  /**
   * Multiplies the given scalar value with all components of this instance.
   *
   * @param {number} scalar - The scalar to multiply.
   * @return {Vector2} A reference to this vector.
   */
  multiplyScalar(scalar) {
    this.x *= scalar;
    this.y *= scalar;
    return this;
  }
  /**
   * Divides this instance by the given vector.
   *
   * @param {Vector2} v - The vector to divide.
   * @return {Vector2} A reference to this vector.
   */
  divide(v) {
    this.x /= v.x;
    this.y /= v.y;
    return this;
  }
  /**
   * Divides this vector by the given scalar.
   *
   * @param {number} scalar - The scalar to divide.
   * @return {Vector2} A reference to this vector.
   */
  divideScalar(scalar) {
    return this.multiplyScalar(1 / scalar);
  }
  /**
   * Multiplies this vector (with an implicit 1 as the 3rd component) by
   * the given 3x3 matrix.
   *
   * @param {Matrix3} m - The matrix to apply.
   * @return {Vector2} A reference to this vector.
   */
  applyMatrix3(m) {
    const x = this.x, y = this.y;
    const e = m.elements;
    this.x = e[0] * x + e[3] * y + e[6];
    this.y = e[1] * x + e[4] * y + e[7];
    return this;
  }
  /**
   * If this vector's x or y value is greater than the given vector's x or y
   * value, replace that value with the corresponding min value.
   *
   * @param {Vector2} v - The vector.
   * @return {Vector2} A reference to this vector.
   */
  min(v) {
    this.x = Math.min(this.x, v.x);
    this.y = Math.min(this.y, v.y);
    return this;
  }
  /**
   * If this vector's x or y value is less than the given vector's x or y
   * value, replace that value with the corresponding max value.
   *
   * @param {Vector2} v - The vector.
   * @return {Vector2} A reference to this vector.
   */
  max(v) {
    this.x = Math.max(this.x, v.x);
    this.y = Math.max(this.y, v.y);
    return this;
  }
  /**
   * If this vector's x or y value is greater than the max vector's x or y
   * value, it is replaced by the corresponding value.
   * If this vector's x or y value is less than the min vector's x or y value,
   * it is replaced by the corresponding value.
   *
   * @param {Vector2} min - The minimum x and y values.
   * @param {Vector2} max - The maximum x and y values in the desired range.
   * @return {Vector2} A reference to this vector.
   */
  clamp(min, max) {
    this.x = clamp(this.x, min.x, max.x);
    this.y = clamp(this.y, min.y, max.y);
    return this;
  }
  /**
   * If this vector's x or y values are greater than the max value, they are
   * replaced by the max value.
   * If this vector's x or y values are less than the min value, they are
   * replaced by the min value.
   *
   * @param {number} minVal - The minimum value the components will be clamped to.
   * @param {number} maxVal - The maximum value the components will be clamped to.
   * @return {Vector2} A reference to this vector.
   */
  clampScalar(minVal, maxVal) {
    this.x = clamp(this.x, minVal, maxVal);
    this.y = clamp(this.y, minVal, maxVal);
    return this;
  }
  /**
   * If this vector's length is greater than the max value, it is replaced by
   * the max value.
   * If this vector's length is less than the min value, it is replaced by the
   * min value.
   *
   * @param {number} min - The minimum value the vector length will be clamped to.
   * @param {number} max - The maximum value the vector length will be clamped to.
   * @return {Vector2} A reference to this vector.
   */
  clampLength(min, max) {
    const length = this.length();
    return this.divideScalar(length || 1).multiplyScalar(clamp(length, min, max));
  }
  /**
   * The components of this vector are rounded down to the nearest integer value.
   *
   * @return {Vector2} A reference to this vector.
   */
  floor() {
    this.x = Math.floor(this.x);
    this.y = Math.floor(this.y);
    return this;
  }
  /**
   * The components of this vector are rounded up to the nearest integer value.
   *
   * @return {Vector2} A reference to this vector.
   */
  ceil() {
    this.x = Math.ceil(this.x);
    this.y = Math.ceil(this.y);
    return this;
  }
  /**
   * The components of this vector are rounded to the nearest integer value
   *
   * @return {Vector2} A reference to this vector.
   */
  round() {
    this.x = Math.round(this.x);
    this.y = Math.round(this.y);
    return this;
  }
  /**
   * The components of this vector are rounded towards zero (up if negative,
   * down if positive) to an integer value.
   *
   * @return {Vector2} A reference to this vector.
   */
  roundToZero() {
    this.x = Math.trunc(this.x);
    this.y = Math.trunc(this.y);
    return this;
  }
  /**
   * Inverts this vector - i.e. sets x = -x and y = -y.
   *
   * @return {Vector2} A reference to this vector.
   */
  negate() {
    this.x = -this.x;
    this.y = -this.y;
    return this;
  }
  /**
   * Calculates the dot product of the given vector with this instance.
   *
   * @param {Vector2} v - The vector to compute the dot product with.
   * @return {number} The result of the dot product.
   */
  dot(v) {
    return this.x * v.x + this.y * v.y;
  }
  /**
   * Calculates the cross product of the given vector with this instance.
   *
   * @param {Vector2} v - The vector to compute the cross product with.
   * @return {number} The result of the cross product.
   */
  cross(v) {
    return this.x * v.y - this.y * v.x;
  }
  /**
   * Computes the square of the Euclidean length (straight-line length) from
   * (0, 0) to (x, y). If you are comparing the lengths of vectors, you should
   * compare the length squared instead as it is slightly more efficient to calculate.
   *
   * @return {number} The square length of this vector.
   */
  lengthSq() {
    return this.x * this.x + this.y * this.y;
  }
  /**
   * Computes the  Euclidean length (straight-line length) from (0, 0) to (x, y).
   *
   * @return {number} The length of this vector.
   */
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y);
  }
  /**
   * Computes the Manhattan length of this vector.
   *
   * @return {number} The length of this vector.
   */
  manhattanLength() {
    return Math.abs(this.x) + Math.abs(this.y);
  }
  /**
   * Converts this vector to a unit vector - that is, sets it equal to a vector
   * with the same direction as this one, but with a vector length of `1`.
   *
   * @return {Vector2} A reference to this vector.
   */
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  /**
   * Computes the angle in radians of this vector with respect to the positive x-axis.
   *
   * @return {number} The angle in radians.
   */
  angle() {
    const angle = Math.atan2(-this.y, -this.x) + Math.PI;
    return angle;
  }
  /**
   * Returns the angle between the given vector and this instance in radians.
   *
   * @param {Vector2} v - The vector to compute the angle with.
   * @return {number} The angle in radians.
   */
  angleTo(v) {
    const denominator = Math.sqrt(this.lengthSq() * v.lengthSq());
    if (denominator === 0) return Math.PI / 2;
    const theta = this.dot(v) / denominator;
    return Math.acos(clamp(theta, -1, 1));
  }
  /**
   * Computes the distance from the given vector to this instance.
   *
   * @param {Vector2} v - The vector to compute the distance to.
   * @return {number} The distance.
   */
  distanceTo(v) {
    return Math.sqrt(this.distanceToSquared(v));
  }
  /**
   * Computes the squared distance from the given vector to this instance.
   * If you are just comparing the distance with another distance, you should compare
   * the distance squared instead as it is slightly more efficient to calculate.
   *
   * @param {Vector2} v - The vector to compute the squared distance to.
   * @return {number} The squared distance.
   */
  distanceToSquared(v) {
    const dx = this.x - v.x, dy = this.y - v.y;
    return dx * dx + dy * dy;
  }
  /**
   * Computes the Manhattan distance from the given vector to this instance.
   *
   * @param {Vector2} v - The vector to compute the Manhattan distance to.
   * @return {number} The Manhattan distance.
   */
  manhattanDistanceTo(v) {
    return Math.abs(this.x - v.x) + Math.abs(this.y - v.y);
  }
  /**
   * Sets this vector to a vector with the same direction as this one, but
   * with the specified length.
   *
   * @param {number} length - The new length of this vector.
   * @return {Vector2} A reference to this vector.
   */
  setLength(length) {
    return this.normalize().multiplyScalar(length);
  }
  /**
   * Linearly interpolates between the given vector and this instance, where
   * alpha is the percent distance along the line - alpha = 0 will be this
   * vector, and alpha = 1 will be the given one.
   *
   * @param {Vector2} v - The vector to interpolate towards.
   * @param {number} alpha - The interpolation factor, typically in the closed interval `[0, 1]`.
   * @return {Vector2} A reference to this vector.
   */
  lerp(v, alpha) {
    this.x += (v.x - this.x) * alpha;
    this.y += (v.y - this.y) * alpha;
    return this;
  }
  /**
   * Linearly interpolates between the given vectors, where alpha is the percent
   * distance along the line - alpha = 0 will be first vector, and alpha = 1 will
   * be the second one. The result is stored in this instance.
   *
   * @param {Vector2} v1 - The first vector.
   * @param {Vector2} v2 - The second vector.
   * @param {number} alpha - The interpolation factor, typically in the closed interval `[0, 1]`.
   * @return {Vector2} A reference to this vector.
   */
  lerpVectors(v1, v2, alpha) {
    this.x = v1.x + (v2.x - v1.x) * alpha;
    this.y = v1.y + (v2.y - v1.y) * alpha;
    return this;
  }
  /**
   * Returns `true` if this vector is equal with the given one.
   *
   * @param {Vector2} v - The vector to test for equality.
   * @return {boolean} Whether this vector is equal with the given one.
   */
  equals(v) {
    return v.x === this.x && v.y === this.y;
  }
  /**
   * Sets this vector's x value to be `array[ offset ]` and y
   * value to be `array[ offset + 1 ]`.
   *
   * @param {Array<number>} array - An array holding the vector component values.
   * @param {number} [offset=0] - The offset into the array.
   * @return {Vector2} A reference to this vector.
   */
  fromArray(array, offset = 0) {
    this.x = array[offset];
    this.y = array[offset + 1];
    return this;
  }
  /**
   * Writes the components of this vector to the given array. If no array is provided,
   * the method returns a new instance.
   *
   * @param {Array<number>} [array=[]] - The target array holding the vector components.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Array<number>} The vector components.
   */
  toArray(array = [], offset = 0) {
    array[offset] = this.x;
    array[offset + 1] = this.y;
    return array;
  }
  /**
   * Sets the components of this vector from the given buffer attribute.
   *
   * @param {BufferAttribute} attribute - The buffer attribute holding vector data.
   * @param {number} index - The index into the attribute.
   * @return {Vector2} A reference to this vector.
   */
  fromBufferAttribute(attribute, index) {
    this.x = attribute.getX(index);
    this.y = attribute.getY(index);
    return this;
  }
  /**
   * Rotates this vector around the given center by the given angle.
   *
   * @param {Vector2} center - The point around which to rotate.
   * @param {number} angle - The angle to rotate, in radians.
   * @return {Vector2} A reference to this vector.
   */
  rotateAround(center, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const x = this.x - center.x;
    const y = this.y - center.y;
    this.x = x * c - y * s + center.x;
    this.y = x * s + y * c + center.y;
    return this;
  }
  /**
   * Sets each component of this vector to a pseudo-random value between `0` and
   * `1`, excluding `1`.
   *
   * @return {Vector2} A reference to this vector.
   */
  random() {
    this.x = Math.random();
    this.y = Math.random();
    return this;
  }
  *[Symbol.iterator]() {
    yield this.x;
    yield this.y;
  }
};
var Quaternion = class {
  /**
   * Constructs a new quaternion.
   *
   * @param {number} [x=0] - The x value of this quaternion.
   * @param {number} [y=0] - The y value of this quaternion.
   * @param {number} [z=0] - The z value of this quaternion.
   * @param {number} [w=1] - The w value of this quaternion.
   */
  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.isQuaternion = true;
    this._x = x;
    this._y = y;
    this._z = z;
    this._w = w;
  }
  /**
   * Interpolates between two quaternions via SLERP. This implementation assumes the
   * quaternion data are managed in flat arrays.
   *
   * @param {Array<number>} dst - The destination array.
   * @param {number} dstOffset - An offset into the destination array.
   * @param {Array<number>} src0 - The source array of the first quaternion.
   * @param {number} srcOffset0 - An offset into the first source array.
   * @param {Array<number>} src1 -  The source array of the second quaternion.
   * @param {number} srcOffset1 - An offset into the second source array.
   * @param {number} t - The interpolation factor. A value in the range `[0,1]` will interpolate. A value outside the range `[0,1]` will extrapolate.
   * @see {@link Quaternion#slerp}
   */
  static slerpFlat(dst, dstOffset, src0, srcOffset0, src1, srcOffset1, t) {
    let x0 = src0[srcOffset0 + 0], y0 = src0[srcOffset0 + 1], z0 = src0[srcOffset0 + 2], w0 = src0[srcOffset0 + 3];
    let x1 = src1[srcOffset1 + 0], y1 = src1[srcOffset1 + 1], z1 = src1[srcOffset1 + 2], w1 = src1[srcOffset1 + 3];
    if (w0 !== w1 || x0 !== x1 || y0 !== y1 || z0 !== z1) {
      let dot = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1;
      if (dot < 0) {
        x1 = -x1;
        y1 = -y1;
        z1 = -z1;
        w1 = -w1;
        dot = -dot;
      }
      let s = 1 - t;
      if (dot < 0.9995) {
        const theta = Math.acos(dot);
        const sin = Math.sin(theta);
        s = Math.sin(s * theta) / sin;
        t = Math.sin(t * theta) / sin;
        x0 = x0 * s + x1 * t;
        y0 = y0 * s + y1 * t;
        z0 = z0 * s + z1 * t;
        w0 = w0 * s + w1 * t;
      } else {
        x0 = x0 * s + x1 * t;
        y0 = y0 * s + y1 * t;
        z0 = z0 * s + z1 * t;
        w0 = w0 * s + w1 * t;
        const f = 1 / Math.sqrt(x0 * x0 + y0 * y0 + z0 * z0 + w0 * w0);
        x0 *= f;
        y0 *= f;
        z0 *= f;
        w0 *= f;
      }
    }
    dst[dstOffset] = x0;
    dst[dstOffset + 1] = y0;
    dst[dstOffset + 2] = z0;
    dst[dstOffset + 3] = w0;
  }
  /**
   * Multiplies two quaternions. This implementation assumes the quaternion data are managed
   * in flat arrays.
   *
   * @param {Array<number>} dst - The destination array.
   * @param {number} dstOffset - An offset into the destination array.
   * @param {Array<number>} src0 - The source array of the first quaternion.
   * @param {number} srcOffset0 - An offset into the first source array.
   * @param {Array<number>} src1 -  The source array of the second quaternion.
   * @param {number} srcOffset1 - An offset into the second source array.
   * @return {Array<number>} The destination array.
   * @see {@link Quaternion#multiplyQuaternions}.
   */
  static multiplyQuaternionsFlat(dst, dstOffset, src0, srcOffset0, src1, srcOffset1) {
    const x0 = src0[srcOffset0];
    const y0 = src0[srcOffset0 + 1];
    const z0 = src0[srcOffset0 + 2];
    const w0 = src0[srcOffset0 + 3];
    const x1 = src1[srcOffset1];
    const y1 = src1[srcOffset1 + 1];
    const z1 = src1[srcOffset1 + 2];
    const w1 = src1[srcOffset1 + 3];
    dst[dstOffset] = x0 * w1 + w0 * x1 + y0 * z1 - z0 * y1;
    dst[dstOffset + 1] = y0 * w1 + w0 * y1 + z0 * x1 - x0 * z1;
    dst[dstOffset + 2] = z0 * w1 + w0 * z1 + x0 * y1 - y0 * x1;
    dst[dstOffset + 3] = w0 * w1 - x0 * x1 - y0 * y1 - z0 * z1;
    return dst;
  }
  /**
   * The x value of this quaternion.
   *
   * @type {number}
   * @default 0
   */
  get x() {
    return this._x;
  }
  set x(value) {
    this._x = value;
    this._onChangeCallback();
  }
  /**
   * The y value of this quaternion.
   *
   * @type {number}
   * @default 0
   */
  get y() {
    return this._y;
  }
  set y(value) {
    this._y = value;
    this._onChangeCallback();
  }
  /**
   * The z value of this quaternion.
   *
   * @type {number}
   * @default 0
   */
  get z() {
    return this._z;
  }
  set z(value) {
    this._z = value;
    this._onChangeCallback();
  }
  /**
   * The w value of this quaternion.
   *
   * @type {number}
   * @default 1
   */
  get w() {
    return this._w;
  }
  set w(value) {
    this._w = value;
    this._onChangeCallback();
  }
  /**
   * Sets the quaternion components.
   *
   * @param {number} x - The x value of this quaternion.
   * @param {number} y - The y value of this quaternion.
   * @param {number} z - The z value of this quaternion.
   * @param {number} w - The w value of this quaternion.
   * @return {Quaternion} A reference to this quaternion.
   */
  set(x, y, z, w) {
    this._x = x;
    this._y = y;
    this._z = z;
    this._w = w;
    this._onChangeCallback();
    return this;
  }
  /**
   * Returns a new quaternion with copied values from this instance.
   *
   * @return {Quaternion} A clone of this instance.
   */
  clone() {
    return new this.constructor(this._x, this._y, this._z, this._w);
  }
  /**
   * Copies the values of the given quaternion to this instance.
   *
   * @param {Quaternion} quaternion - The quaternion to copy.
   * @return {Quaternion} A reference to this quaternion.
   */
  copy(quaternion) {
    this._x = quaternion.x;
    this._y = quaternion.y;
    this._z = quaternion.z;
    this._w = quaternion.w;
    this._onChangeCallback();
    return this;
  }
  /**
   * Sets this quaternion from the rotation specified by the given
   * Euler angles.
   *
   * @param {Euler} euler - The Euler angles.
   * @param {boolean} [update=true] - Whether the internal `onChange` callback should be executed or not.
   * @return {Quaternion} A reference to this quaternion.
   */
  setFromEuler(euler, update = true) {
    const x = euler._x, y = euler._y, z = euler._z, order = euler._order;
    const cos = Math.cos;
    const sin = Math.sin;
    const c1 = cos(x / 2);
    const c2 = cos(y / 2);
    const c3 = cos(z / 2);
    const s1 = sin(x / 2);
    const s2 = sin(y / 2);
    const s3 = sin(z / 2);
    switch (order) {
      case "XYZ":
        this._x = s1 * c2 * c3 + c1 * s2 * s3;
        this._y = c1 * s2 * c3 - s1 * c2 * s3;
        this._z = c1 * c2 * s3 + s1 * s2 * c3;
        this._w = c1 * c2 * c3 - s1 * s2 * s3;
        break;
      case "YXZ":
        this._x = s1 * c2 * c3 + c1 * s2 * s3;
        this._y = c1 * s2 * c3 - s1 * c2 * s3;
        this._z = c1 * c2 * s3 - s1 * s2 * c3;
        this._w = c1 * c2 * c3 + s1 * s2 * s3;
        break;
      case "ZXY":
        this._x = s1 * c2 * c3 - c1 * s2 * s3;
        this._y = c1 * s2 * c3 + s1 * c2 * s3;
        this._z = c1 * c2 * s3 + s1 * s2 * c3;
        this._w = c1 * c2 * c3 - s1 * s2 * s3;
        break;
      case "ZYX":
        this._x = s1 * c2 * c3 - c1 * s2 * s3;
        this._y = c1 * s2 * c3 + s1 * c2 * s3;
        this._z = c1 * c2 * s3 - s1 * s2 * c3;
        this._w = c1 * c2 * c3 + s1 * s2 * s3;
        break;
      case "YZX":
        this._x = s1 * c2 * c3 + c1 * s2 * s3;
        this._y = c1 * s2 * c3 + s1 * c2 * s3;
        this._z = c1 * c2 * s3 - s1 * s2 * c3;
        this._w = c1 * c2 * c3 - s1 * s2 * s3;
        break;
      case "XZY":
        this._x = s1 * c2 * c3 - c1 * s2 * s3;
        this._y = c1 * s2 * c3 - s1 * c2 * s3;
        this._z = c1 * c2 * s3 + s1 * s2 * c3;
        this._w = c1 * c2 * c3 + s1 * s2 * s3;
        break;
      default:
        warn("Quaternion: .setFromEuler() encountered an unknown order: " + order);
    }
    if (update === true) this._onChangeCallback();
    return this;
  }
  /**
   * Sets this quaternion from the given axis and angle.
   *
   * @param {Vector3} axis - The normalized axis.
   * @param {number} angle - The angle in radians.
   * @return {Quaternion} A reference to this quaternion.
   */
  setFromAxisAngle(axis, angle) {
    const halfAngle = angle / 2, s = Math.sin(halfAngle);
    this._x = axis.x * s;
    this._y = axis.y * s;
    this._z = axis.z * s;
    this._w = Math.cos(halfAngle);
    this._onChangeCallback();
    return this;
  }
  /**
   * Sets this quaternion from the given rotation matrix.
   *
   * @param {Matrix4} m - A 4x4 matrix of which the upper 3x3 of matrix is a pure rotation matrix (i.e. unscaled).
   * @return {Quaternion} A reference to this quaternion.
   */
  setFromRotationMatrix(m) {
    const te = m.elements, m11 = te[0], m12 = te[4], m13 = te[8], m21 = te[1], m22 = te[5], m23 = te[9], m31 = te[2], m32 = te[6], m33 = te[10], trace = m11 + m22 + m33;
    if (trace > 0) {
      const s = 0.5 / Math.sqrt(trace + 1);
      this._w = 0.25 / s;
      this._x = (m32 - m23) * s;
      this._y = (m13 - m31) * s;
      this._z = (m21 - m12) * s;
    } else if (m11 > m22 && m11 > m33) {
      const s = 2 * Math.sqrt(1 + m11 - m22 - m33);
      this._w = (m32 - m23) / s;
      this._x = 0.25 * s;
      this._y = (m12 + m21) / s;
      this._z = (m13 + m31) / s;
    } else if (m22 > m33) {
      const s = 2 * Math.sqrt(1 + m22 - m11 - m33);
      this._w = (m13 - m31) / s;
      this._x = (m12 + m21) / s;
      this._y = 0.25 * s;
      this._z = (m23 + m32) / s;
    } else {
      const s = 2 * Math.sqrt(1 + m33 - m11 - m22);
      this._w = (m21 - m12) / s;
      this._x = (m13 + m31) / s;
      this._y = (m23 + m32) / s;
      this._z = 0.25 * s;
    }
    this._onChangeCallback();
    return this;
  }
  /**
   * Sets this quaternion to the rotation required to rotate the direction vector
   * `vFrom` to the direction vector `vTo`.
   *
   * @param {Vector3} vFrom - The first (normalized) direction vector.
   * @param {Vector3} vTo - The second (normalized) direction vector.
   * @return {Quaternion} A reference to this quaternion.
   */
  setFromUnitVectors(vFrom, vTo) {
    let r = vFrom.dot(vTo) + 1;
    if (r < 1e-8) {
      r = 0;
      if (Math.abs(vFrom.x) > Math.abs(vFrom.z)) {
        this._x = -vFrom.y;
        this._y = vFrom.x;
        this._z = 0;
        this._w = r;
      } else {
        this._x = 0;
        this._y = -vFrom.z;
        this._z = vFrom.y;
        this._w = r;
      }
    } else {
      this._x = vFrom.y * vTo.z - vFrom.z * vTo.y;
      this._y = vFrom.z * vTo.x - vFrom.x * vTo.z;
      this._z = vFrom.x * vTo.y - vFrom.y * vTo.x;
      this._w = r;
    }
    return this.normalize();
  }
  /**
   * Returns the angle between this quaternion and the given one in radians.
   *
   * @param {Quaternion} q - The quaternion to compute the angle with.
   * @return {number} The angle in radians.
   */
  angleTo(q) {
    return 2 * Math.acos(Math.abs(clamp(this.dot(q), -1, 1)));
  }
  /**
   * Rotates this quaternion by a given angular step to the given quaternion.
   * The method ensures that the final quaternion will not overshoot `q`.
   *
   * @param {Quaternion} q - The target quaternion.
   * @param {number} step - The angular step in radians.
   * @return {Quaternion} A reference to this quaternion.
   */
  rotateTowards(q, step) {
    const angle = this.angleTo(q);
    if (angle === 0) return this;
    const t = Math.min(1, step / angle);
    this.slerp(q, t);
    return this;
  }
  /**
   * Sets this quaternion to the identity quaternion; that is, to the
   * quaternion that represents "no rotation".
   *
   * @return {Quaternion} A reference to this quaternion.
   */
  identity() {
    return this.set(0, 0, 0, 1);
  }
  /**
   * Inverts this quaternion via {@link Quaternion#conjugate}. The
   * quaternion is assumed to have unit length.
   *
   * @return {Quaternion} A reference to this quaternion.
   */
  invert() {
    return this.conjugate();
  }
  /**
   * Returns the rotational conjugate of this quaternion. The conjugate of a
   * quaternion represents the same rotation in the opposite direction about
   * the rotational axis.
   *
   * @return {Quaternion} A reference to this quaternion.
   */
  conjugate() {
    this._x *= -1;
    this._y *= -1;
    this._z *= -1;
    this._onChangeCallback();
    return this;
  }
  /**
   * Calculates the dot product of this quaternion and the given one.
   *
   * @param {Quaternion} v - The quaternion to compute the dot product with.
   * @return {number} The result of the dot product.
   */
  dot(v) {
    return this._x * v._x + this._y * v._y + this._z * v._z + this._w * v._w;
  }
  /**
   * Computes the squared Euclidean length (straight-line length) of this quaternion,
   * considered as a 4 dimensional vector. This can be useful if you are comparing the
   * lengths of two quaternions, as this is a slightly more efficient calculation than
   * {@link Quaternion#length}.
   *
   * @return {number} The squared Euclidean length.
   */
  lengthSq() {
    return this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w;
  }
  /**
   * Computes the Euclidean length (straight-line length) of this quaternion,
   * considered as a 4 dimensional vector.
   *
   * @return {number} The Euclidean length.
   */
  length() {
    return Math.sqrt(this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w);
  }
  /**
   * Normalizes this quaternion - that is, calculated the quaternion that performs
   * the same rotation as this one, but has a length equal to `1`.
   *
   * @return {Quaternion} A reference to this quaternion.
   */
  normalize() {
    let l = this.length();
    if (l === 0) {
      this._x = 0;
      this._y = 0;
      this._z = 0;
      this._w = 1;
    } else {
      l = 1 / l;
      this._x = this._x * l;
      this._y = this._y * l;
      this._z = this._z * l;
      this._w = this._w * l;
    }
    this._onChangeCallback();
    return this;
  }
  /**
   * Multiplies this quaternion by the given one.
   *
   * @param {Quaternion} q - The quaternion.
   * @return {Quaternion} A reference to this quaternion.
   */
  multiply(q) {
    return this.multiplyQuaternions(this, q);
  }
  /**
   * Pre-multiplies this quaternion by the given one.
   *
   * @param {Quaternion} q - The quaternion.
   * @return {Quaternion} A reference to this quaternion.
   */
  premultiply(q) {
    return this.multiplyQuaternions(q, this);
  }
  /**
   * Multiplies the given quaternions and stores the result in this instance.
   *
   * @param {Quaternion} a - The first quaternion.
   * @param {Quaternion} b - The second quaternion.
   * @return {Quaternion} A reference to this quaternion.
   */
  multiplyQuaternions(a, b) {
    const qax = a._x, qay = a._y, qaz = a._z, qaw = a._w;
    const qbx = b._x, qby = b._y, qbz = b._z, qbw = b._w;
    this._x = qax * qbw + qaw * qbx + qay * qbz - qaz * qby;
    this._y = qay * qbw + qaw * qby + qaz * qbx - qax * qbz;
    this._z = qaz * qbw + qaw * qbz + qax * qby - qay * qbx;
    this._w = qaw * qbw - qax * qbx - qay * qby - qaz * qbz;
    this._onChangeCallback();
    return this;
  }
  /**
   * Performs a spherical linear interpolation between this quaternion and the target quaternion.
   *
   * @param {Quaternion} qb - The target quaternion.
   * @param {number} t - The interpolation factor. A value in the range `[0,1]` will interpolate. A value outside the range `[0,1]` will extrapolate.
   * @return {Quaternion} A reference to this quaternion.
   */
  slerp(qb, t) {
    let x = qb._x, y = qb._y, z = qb._z, w = qb._w;
    let dot = this.dot(qb);
    if (dot < 0) {
      x = -x;
      y = -y;
      z = -z;
      w = -w;
      dot = -dot;
    }
    let s = 1 - t;
    if (dot < 0.9995) {
      const theta = Math.acos(dot);
      const sin = Math.sin(theta);
      s = Math.sin(s * theta) / sin;
      t = Math.sin(t * theta) / sin;
      this._x = this._x * s + x * t;
      this._y = this._y * s + y * t;
      this._z = this._z * s + z * t;
      this._w = this._w * s + w * t;
      this._onChangeCallback();
    } else {
      this._x = this._x * s + x * t;
      this._y = this._y * s + y * t;
      this._z = this._z * s + z * t;
      this._w = this._w * s + w * t;
      this.normalize();
    }
    return this;
  }
  /**
   * Performs a spherical linear interpolation between the given quaternions
   * and stores the result in this quaternion.
   *
   * @param {Quaternion} qa - The source quaternion.
   * @param {Quaternion} qb - The target quaternion.
   * @param {number} t - The interpolation factor in the closed interval `[0, 1]`.
   * @return {Quaternion} A reference to this quaternion.
   */
  slerpQuaternions(qa, qb, t) {
    return this.copy(qa).slerp(qb, t);
  }
  /**
   * Sets this quaternion to a uniformly random, normalized quaternion.
   *
   * @return {Quaternion} A reference to this quaternion.
   */
  random() {
    const theta1 = 2 * Math.PI * Math.random();
    const theta2 = 2 * Math.PI * Math.random();
    const x0 = Math.random();
    const r1 = Math.sqrt(1 - x0);
    const r2 = Math.sqrt(x0);
    return this.set(
      r1 * Math.sin(theta1),
      r1 * Math.cos(theta1),
      r2 * Math.sin(theta2),
      r2 * Math.cos(theta2)
    );
  }
  /**
   * Returns `true` if this quaternion is equal with the given one.
   *
   * @param {Quaternion} quaternion - The quaternion to test for equality.
   * @return {boolean} Whether this quaternion is equal with the given one.
   */
  equals(quaternion) {
    return quaternion._x === this._x && quaternion._y === this._y && quaternion._z === this._z && quaternion._w === this._w;
  }
  /**
   * Sets this quaternion's components from the given array.
   *
   * @param {Array<number>} array - An array holding the quaternion component values.
   * @param {number} [offset=0] - The offset into the array.
   * @return {Quaternion} A reference to this quaternion.
   */
  fromArray(array, offset = 0) {
    this._x = array[offset];
    this._y = array[offset + 1];
    this._z = array[offset + 2];
    this._w = array[offset + 3];
    this._onChangeCallback();
    return this;
  }
  /**
   * Writes the components of this quaternion to the given array. If no array is provided,
   * the method returns a new instance.
   *
   * @param {Array<number>} [array=[]] - The target array holding the quaternion components.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Array<number>} The quaternion components.
   */
  toArray(array = [], offset = 0) {
    array[offset] = this._x;
    array[offset + 1] = this._y;
    array[offset + 2] = this._z;
    array[offset + 3] = this._w;
    return array;
  }
  /**
   * Sets the components of this quaternion from the given buffer attribute.
   *
   * @param {BufferAttribute} attribute - The buffer attribute holding quaternion data.
   * @param {number} index - The index into the attribute.
   * @return {Quaternion} A reference to this quaternion.
   */
  fromBufferAttribute(attribute, index) {
    this._x = attribute.getX(index);
    this._y = attribute.getY(index);
    this._z = attribute.getZ(index);
    this._w = attribute.getW(index);
    this._onChangeCallback();
    return this;
  }
  /**
   * This methods defines the serialization result of this class. Returns the
   * numerical elements of this quaternion in an array of format `[x, y, z, w]`.
   *
   * @return {Array<number>} The serialized quaternion.
   */
  toJSON() {
    return this.toArray();
  }
  _onChange(callback) {
    this._onChangeCallback = callback;
    return this;
  }
  _onChangeCallback() {
  }
  *[Symbol.iterator]() {
    yield this._x;
    yield this._y;
    yield this._z;
    yield this._w;
  }
};
var Vector3 = class {
  static {
    this.prototype.isVector3 = true;
  }
  /**
   * Constructs a new 3D vector.
   *
   * @param {number} [x=0] - The x value of this vector.
   * @param {number} [y=0] - The y value of this vector.
   * @param {number} [z=0] - The z value of this vector.
   */
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  /**
   * Sets the vector components.
   *
   * @param {number} x - The value of the x component.
   * @param {number} y - The value of the y component.
   * @param {number} z - The value of the z component.
   * @return {Vector3} A reference to this vector.
   */
  set(x, y, z) {
    if (z === void 0) z = this.z;
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  /**
   * Sets the vector components to the same value.
   *
   * @param {number} scalar - The value to set for all vector components.
   * @return {Vector3} A reference to this vector.
   */
  setScalar(scalar) {
    this.x = scalar;
    this.y = scalar;
    this.z = scalar;
    return this;
  }
  /**
   * Sets the vector's x component to the given value.
   *
   * @param {number} x - The value to set.
   * @return {Vector3} A reference to this vector.
   */
  setX(x) {
    this.x = x;
    return this;
  }
  /**
   * Sets the vector's y component to the given value.
   *
   * @param {number} y - The value to set.
   * @return {Vector3} A reference to this vector.
   */
  setY(y) {
    this.y = y;
    return this;
  }
  /**
   * Sets the vector's z component to the given value.
   *
   * @param {number} z - The value to set.
   * @return {Vector3} A reference to this vector.
   */
  setZ(z) {
    this.z = z;
    return this;
  }
  /**
   * Allows to set a vector component with an index.
   *
   * @param {number} index - The component index. `0` equals to x, `1` equals to y, `2` equals to z.
   * @param {number} value - The value to set.
   * @return {Vector3} A reference to this vector.
   */
  setComponent(index, value) {
    switch (index) {
      case 0:
        this.x = value;
        break;
      case 1:
        this.y = value;
        break;
      case 2:
        this.z = value;
        break;
      default:
        throw new Error("THREE.Vector3: index is out of range: " + index);
    }
    return this;
  }
  /**
   * Returns the value of the vector component which matches the given index.
   *
   * @param {number} index - The component index. `0` equals to x, `1` equals to y, `2` equals to z.
   * @return {number} A vector component value.
   */
  getComponent(index) {
    switch (index) {
      case 0:
        return this.x;
      case 1:
        return this.y;
      case 2:
        return this.z;
      default:
        throw new Error("THREE.Vector3: index is out of range: " + index);
    }
  }
  /**
   * Returns a new vector with copied values from this instance.
   *
   * @return {Vector3} A clone of this instance.
   */
  clone() {
    return new this.constructor(this.x, this.y, this.z);
  }
  /**
   * Copies the values of the given vector to this instance.
   *
   * @param {Vector3} v - The vector to copy.
   * @return {Vector3} A reference to this vector.
   */
  copy(v) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }
  /**
   * Adds the given vector to this instance.
   *
   * @param {Vector3} v - The vector to add.
   * @return {Vector3} A reference to this vector.
   */
  add(v) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }
  /**
   * Adds the given scalar value to all components of this instance.
   *
   * @param {number} s - The scalar to add.
   * @return {Vector3} A reference to this vector.
   */
  addScalar(s) {
    this.x += s;
    this.y += s;
    this.z += s;
    return this;
  }
  /**
   * Adds the given vectors and stores the result in this instance.
   *
   * @param {Vector3} a - The first vector.
   * @param {Vector3} b - The second vector.
   * @return {Vector3} A reference to this vector.
   */
  addVectors(a, b) {
    this.x = a.x + b.x;
    this.y = a.y + b.y;
    this.z = a.z + b.z;
    return this;
  }
  /**
   * Adds the given vector scaled by the given factor to this instance.
   *
   * @param {Vector3|Vector4} v - The vector.
   * @param {number} s - The factor that scales `v`.
   * @return {Vector3} A reference to this vector.
   */
  addScaledVector(v, s) {
    this.x += v.x * s;
    this.y += v.y * s;
    this.z += v.z * s;
    return this;
  }
  /**
   * Subtracts the given vector from this instance.
   *
   * @param {Vector3} v - The vector to subtract.
   * @return {Vector3} A reference to this vector.
   */
  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    this.z -= v.z;
    return this;
  }
  /**
   * Subtracts the given scalar value from all components of this instance.
   *
   * @param {number} s - The scalar to subtract.
   * @return {Vector3} A reference to this vector.
   */
  subScalar(s) {
    this.x -= s;
    this.y -= s;
    this.z -= s;
    return this;
  }
  /**
   * Subtracts the given vectors and stores the result in this instance.
   *
   * @param {Vector3} a - The first vector.
   * @param {Vector3} b - The second vector.
   * @return {Vector3} A reference to this vector.
   */
  subVectors(a, b) {
    this.x = a.x - b.x;
    this.y = a.y - b.y;
    this.z = a.z - b.z;
    return this;
  }
  /**
   * Multiplies the given vector with this instance.
   *
   * @param {Vector3} v - The vector to multiply.
   * @return {Vector3} A reference to this vector.
   */
  multiply(v) {
    this.x *= v.x;
    this.y *= v.y;
    this.z *= v.z;
    return this;
  }
  /**
   * Multiplies the given scalar value with all components of this instance.
   *
   * @param {number} scalar - The scalar to multiply.
   * @return {Vector3} A reference to this vector.
   */
  multiplyScalar(scalar) {
    this.x *= scalar;
    this.y *= scalar;
    this.z *= scalar;
    return this;
  }
  /**
   * Multiplies the given vectors and stores the result in this instance.
   *
   * @param {Vector3} a - The first vector.
   * @param {Vector3} b - The second vector.
   * @return {Vector3} A reference to this vector.
   */
  multiplyVectors(a, b) {
    this.x = a.x * b.x;
    this.y = a.y * b.y;
    this.z = a.z * b.z;
    return this;
  }
  /**
   * Applies the given Euler rotation to this vector.
   *
   * @param {Euler} euler - The Euler angles.
   * @return {Vector3} A reference to this vector.
   */
  applyEuler(euler) {
    return this.applyQuaternion(_quaternion$5.setFromEuler(euler));
  }
  /**
   * Applies a rotation specified by an axis and an angle to this vector.
   *
   * @param {Vector3} axis - A normalized vector representing the rotation axis.
   * @param {number} angle - The angle in radians.
   * @return {Vector3} A reference to this vector.
   */
  applyAxisAngle(axis, angle) {
    return this.applyQuaternion(_quaternion$5.setFromAxisAngle(axis, angle));
  }
  /**
   * Multiplies this vector with the given 3x3 matrix.
   *
   * @param {Matrix3} m - The 3x3 matrix.
   * @return {Vector3} A reference to this vector.
   */
  applyMatrix3(m) {
    const x = this.x, y = this.y, z = this.z;
    const e = m.elements;
    this.x = e[0] * x + e[3] * y + e[6] * z;
    this.y = e[1] * x + e[4] * y + e[7] * z;
    this.z = e[2] * x + e[5] * y + e[8] * z;
    return this;
  }
  /**
   * Multiplies this vector by the given normal matrix and normalizes
   * the result.
   *
   * @param {Matrix3} m - The normal matrix.
   * @return {Vector3} A reference to this vector.
   */
  applyNormalMatrix(m) {
    return this.applyMatrix3(m).normalize();
  }
  /**
   * Multiplies this vector (with an implicit 1 in the 4th dimension) by m, and
   * divides by perspective.
   *
   * @param {Matrix4} m - The matrix to apply.
   * @return {Vector3} A reference to this vector.
   */
  applyMatrix4(m) {
    const x = this.x, y = this.y, z = this.z;
    const e = m.elements;
    const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    this.x = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    this.y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    this.z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    return this;
  }
  /**
   * Applies the given Quaternion to this vector.
   *
   * @param {Quaternion} q - The Quaternion.
   * @return {Vector3} A reference to this vector.
   */
  applyQuaternion(q) {
    const vx = this.x, vy = this.y, vz = this.z;
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const tx = 2 * (qy * vz - qz * vy);
    const ty = 2 * (qz * vx - qx * vz);
    const tz = 2 * (qx * vy - qy * vx);
    this.x = vx + qw * tx + qy * tz - qz * ty;
    this.y = vy + qw * ty + qz * tx - qx * tz;
    this.z = vz + qw * tz + qx * ty - qy * tx;
    return this;
  }
  /**
   * Projects this vector from world space into the camera's normalized
   * device coordinate (NDC) space.
   *
   * @param {Camera} camera - The camera.
   * @return {Vector3} A reference to this vector.
   */
  project(camera) {
    return this.applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
  }
  /**
   * Unprojects this vector from the camera's normalized device coordinate (NDC)
   * space into world space.
   *
   * @param {Camera} camera - The camera.
   * @return {Vector3} A reference to this vector.
   */
  unproject(camera) {
    return this.applyMatrix4(camera.projectionMatrixInverse).applyMatrix4(camera.matrixWorld);
  }
  /**
   * Transforms this vector by the upper left 3x3 sub-matrix of the given 4x4 matrix,
   * and normalizes the result.
   *
   * @param {Matrix4} m - The matrix.
   * @return {Vector3} A reference to this vector.
   */
  transformDirection(m) {
    const x = this.x, y = this.y, z = this.z;
    const e = m.elements;
    this.x = e[0] * x + e[4] * y + e[8] * z;
    this.y = e[1] * x + e[5] * y + e[9] * z;
    this.z = e[2] * x + e[6] * y + e[10] * z;
    return this.normalize();
  }
  /**
   * Divides this instance by the given vector.
   *
   * @param {Vector3} v - The vector to divide.
   * @return {Vector3} A reference to this vector.
   */
  divide(v) {
    this.x /= v.x;
    this.y /= v.y;
    this.z /= v.z;
    return this;
  }
  /**
   * Divides this vector by the given scalar.
   *
   * @param {number} scalar - The scalar to divide.
   * @return {Vector3} A reference to this vector.
   */
  divideScalar(scalar) {
    return this.multiplyScalar(1 / scalar);
  }
  /**
   * If this vector's x, y or z value is greater than the given vector's x, y or z
   * value, replace that value with the corresponding min value.
   *
   * @param {Vector3} v - The vector.
   * @return {Vector3} A reference to this vector.
   */
  min(v) {
    this.x = Math.min(this.x, v.x);
    this.y = Math.min(this.y, v.y);
    this.z = Math.min(this.z, v.z);
    return this;
  }
  /**
   * If this vector's x, y or z value is less than the given vector's x, y or z
   * value, replace that value with the corresponding max value.
   *
   * @param {Vector3} v - The vector.
   * @return {Vector3} A reference to this vector.
   */
  max(v) {
    this.x = Math.max(this.x, v.x);
    this.y = Math.max(this.y, v.y);
    this.z = Math.max(this.z, v.z);
    return this;
  }
  /**
   * If this vector's x, y or z value is greater than the max vector's x, y or z
   * value, it is replaced by the corresponding value.
   * If this vector's x, y or z value is less than the min vector's x, y or z value,
   * it is replaced by the corresponding value.
   *
   * @param {Vector3} min - The minimum x, y and z values.
   * @param {Vector3} max - The maximum x, y and z values in the desired range.
   * @return {Vector3} A reference to this vector.
   */
  clamp(min, max) {
    this.x = clamp(this.x, min.x, max.x);
    this.y = clamp(this.y, min.y, max.y);
    this.z = clamp(this.z, min.z, max.z);
    return this;
  }
  /**
   * If this vector's x, y or z values are greater than the max value, they are
   * replaced by the max value.
   * If this vector's x, y or z values are less than the min value, they are
   * replaced by the min value.
   *
   * @param {number} minVal - The minimum value the components will be clamped to.
   * @param {number} maxVal - The maximum value the components will be clamped to.
   * @return {Vector3} A reference to this vector.
   */
  clampScalar(minVal, maxVal) {
    this.x = clamp(this.x, minVal, maxVal);
    this.y = clamp(this.y, minVal, maxVal);
    this.z = clamp(this.z, minVal, maxVal);
    return this;
  }
  /**
   * If this vector's length is greater than the max value, it is replaced by
   * the max value.
   * If this vector's length is less than the min value, it is replaced by the
   * min value.
   *
   * @param {number} min - The minimum value the vector length will be clamped to.
   * @param {number} max - The maximum value the vector length will be clamped to.
   * @return {Vector3} A reference to this vector.
   */
  clampLength(min, max) {
    const length = this.length();
    return this.divideScalar(length || 1).multiplyScalar(clamp(length, min, max));
  }
  /**
   * The components of this vector are rounded down to the nearest integer value.
   *
   * @return {Vector3} A reference to this vector.
   */
  floor() {
    this.x = Math.floor(this.x);
    this.y = Math.floor(this.y);
    this.z = Math.floor(this.z);
    return this;
  }
  /**
   * The components of this vector are rounded up to the nearest integer value.
   *
   * @return {Vector3} A reference to this vector.
   */
  ceil() {
    this.x = Math.ceil(this.x);
    this.y = Math.ceil(this.y);
    this.z = Math.ceil(this.z);
    return this;
  }
  /**
   * The components of this vector are rounded to the nearest integer value
   *
   * @return {Vector3} A reference to this vector.
   */
  round() {
    this.x = Math.round(this.x);
    this.y = Math.round(this.y);
    this.z = Math.round(this.z);
    return this;
  }
  /**
   * The components of this vector are rounded towards zero (up if negative,
   * down if positive) to an integer value.
   *
   * @return {Vector3} A reference to this vector.
   */
  roundToZero() {
    this.x = Math.trunc(this.x);
    this.y = Math.trunc(this.y);
    this.z = Math.trunc(this.z);
    return this;
  }
  /**
   * Inverts this vector - i.e. sets x = -x, y = -y and z = -z.
   *
   * @return {Vector3} A reference to this vector.
   */
  negate() {
    this.x = -this.x;
    this.y = -this.y;
    this.z = -this.z;
    return this;
  }
  /**
   * Calculates the dot product of the given vector with this instance.
   *
   * @param {Vector3} v - The vector to compute the dot product with.
   * @return {number} The result of the dot product.
   */
  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }
  /**
   * Computes the square of the Euclidean length (straight-line length) from
   * (0, 0, 0) to (x, y, z). If you are comparing the lengths of vectors, you should
   * compare the length squared instead as it is slightly more efficient to calculate.
   *
   * @return {number} The square length of this vector.
   */
  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }
  /**
   * Computes the  Euclidean length (straight-line length) from (0, 0, 0) to (x, y, z).
   *
   * @return {number} The length of this vector.
   */
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
  }
  /**
   * Computes the Manhattan length of this vector.
   *
   * @return {number} The length of this vector.
   */
  manhattanLength() {
    return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z);
  }
  /**
   * Converts this vector to a unit vector - that is, sets it equal to a vector
   * with the same direction as this one, but with a vector length of `1`.
   *
   * @return {Vector3} A reference to this vector.
   */
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  /**
   * Sets this vector to a vector with the same direction as this one, but
   * with the specified length.
   *
   * @param {number} length - The new length of this vector.
   * @return {Vector3} A reference to this vector.
   */
  setLength(length) {
    return this.normalize().multiplyScalar(length);
  }
  /**
   * Linearly interpolates between the given vector and this instance, where
   * alpha is the percent distance along the line - alpha = 0 will be this
   * vector, and alpha = 1 will be the given one.
   *
   * @param {Vector3} v - The vector to interpolate towards.
   * @param {number} alpha - The interpolation factor, typically in the closed interval `[0, 1]`.
   * @return {Vector3} A reference to this vector.
   */
  lerp(v, alpha) {
    this.x += (v.x - this.x) * alpha;
    this.y += (v.y - this.y) * alpha;
    this.z += (v.z - this.z) * alpha;
    return this;
  }
  /**
   * Linearly interpolates between the given vectors, where alpha is the percent
   * distance along the line - alpha = 0 will be first vector, and alpha = 1 will
   * be the second one. The result is stored in this instance.
   *
   * @param {Vector3} v1 - The first vector.
   * @param {Vector3} v2 - The second vector.
   * @param {number} alpha - The interpolation factor, typically in the closed interval `[0, 1]`.
   * @return {Vector3} A reference to this vector.
   */
  lerpVectors(v1, v2, alpha) {
    this.x = v1.x + (v2.x - v1.x) * alpha;
    this.y = v1.y + (v2.y - v1.y) * alpha;
    this.z = v1.z + (v2.z - v1.z) * alpha;
    return this;
  }
  /**
   * Calculates the cross product of the given vector with this instance.
   *
   * @param {Vector3} v - The vector to compute the cross product with.
   * @return {Vector3} The result of the cross product.
   */
  cross(v) {
    return this.crossVectors(this, v);
  }
  /**
   * Calculates the cross product of the given vectors and stores the result
   * in this instance.
   *
   * @param {Vector3} a - The first vector.
   * @param {Vector3} b - The second vector.
   * @return {Vector3} A reference to this vector.
   */
  crossVectors(a, b) {
    const ax = a.x, ay = a.y, az = a.z;
    const bx = b.x, by = b.y, bz = b.z;
    this.x = ay * bz - az * by;
    this.y = az * bx - ax * bz;
    this.z = ax * by - ay * bx;
    return this;
  }
  /**
   * Projects this vector onto the given one.
   *
   * @param {Vector3} v - The vector to project to.
   * @return {Vector3} A reference to this vector.
   */
  projectOnVector(v) {
    const denominator = v.lengthSq();
    if (denominator === 0) return this.set(0, 0, 0);
    const scalar = v.dot(this) / denominator;
    return this.copy(v).multiplyScalar(scalar);
  }
  /**
   * Projects this vector onto a plane by subtracting this
   * vector projected onto the plane's normal from this vector.
   *
   * @param {Vector3} planeNormal - The plane normal.
   * @return {Vector3} A reference to this vector.
   */
  projectOnPlane(planeNormal) {
    _vector$c.copy(this).projectOnVector(planeNormal);
    return this.sub(_vector$c);
  }
  /**
   * Reflects this vector off a plane orthogonal to the given normal vector.
   *
   * @param {Vector3} normal - The (normalized) normal vector.
   * @return {Vector3} A reference to this vector.
   */
  reflect(normal) {
    return this.sub(_vector$c.copy(normal).multiplyScalar(2 * this.dot(normal)));
  }
  /**
   * Returns the angle between the given vector and this instance in radians.
   *
   * @param {Vector3} v - The vector to compute the angle with.
   * @return {number} The angle in radians.
   */
  angleTo(v) {
    const denominator = Math.sqrt(this.lengthSq() * v.lengthSq());
    if (denominator === 0) return Math.PI / 2;
    const theta = this.dot(v) / denominator;
    return Math.acos(clamp(theta, -1, 1));
  }
  /**
   * Computes the distance from the given vector to this instance.
   *
   * @param {Vector3} v - The vector to compute the distance to.
   * @return {number} The distance.
   */
  distanceTo(v) {
    return Math.sqrt(this.distanceToSquared(v));
  }
  /**
   * Computes the squared distance from the given vector to this instance.
   * If you are just comparing the distance with another distance, you should compare
   * the distance squared instead as it is slightly more efficient to calculate.
   *
   * @param {Vector3} v - The vector to compute the squared distance to.
   * @return {number} The squared distance.
   */
  distanceToSquared(v) {
    const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z;
    return dx * dx + dy * dy + dz * dz;
  }
  /**
   * Computes the Manhattan distance from the given vector to this instance.
   *
   * @param {Vector3} v - The vector to compute the Manhattan distance to.
   * @return {number} The Manhattan distance.
   */
  manhattanDistanceTo(v) {
    return Math.abs(this.x - v.x) + Math.abs(this.y - v.y) + Math.abs(this.z - v.z);
  }
  /**
   * Sets the vector components from the given spherical coordinates.
   *
   * @param {Spherical} s - The spherical coordinates.
   * @return {Vector3} A reference to this vector.
   */
  setFromSpherical(s) {
    return this.setFromSphericalCoords(s.radius, s.phi, s.theta);
  }
  /**
   * Sets the vector components from the given spherical coordinates.
   *
   * @param {number} radius - The radius.
   * @param {number} phi - The phi angle in radians.
   * @param {number} theta - The theta angle in radians.
   * @return {Vector3} A reference to this vector.
   */
  setFromSphericalCoords(radius, phi, theta) {
    const sinPhiRadius = Math.sin(phi) * radius;
    this.x = sinPhiRadius * Math.sin(theta);
    this.y = Math.cos(phi) * radius;
    this.z = sinPhiRadius * Math.cos(theta);
    return this;
  }
  /**
   * Sets the vector components from the given cylindrical coordinates.
   *
   * @param {Cylindrical} c - The cylindrical coordinates.
   * @return {Vector3} A reference to this vector.
   */
  setFromCylindrical(c) {
    return this.setFromCylindricalCoords(c.radius, c.theta, c.y);
  }
  /**
   * Sets the vector components from the given cylindrical coordinates.
   *
   * @param {number} radius - The radius.
   * @param {number} theta - The theta angle in radians.
   * @param {number} y - The y value.
   * @return {Vector3} A reference to this vector.
   */
  setFromCylindricalCoords(radius, theta, y) {
    this.x = radius * Math.sin(theta);
    this.y = y;
    this.z = radius * Math.cos(theta);
    return this;
  }
  /**
   * Sets the vector components to the position elements of the
   * given transformation matrix.
   *
   * @param {Matrix4} m - The 4x4 matrix.
   * @return {Vector3} A reference to this vector.
   */
  setFromMatrixPosition(m) {
    const e = m.elements;
    this.x = e[12];
    this.y = e[13];
    this.z = e[14];
    return this;
  }
  /**
   * Sets the vector components to the scale elements of the
   * given transformation matrix.
   *
   * @param {Matrix4} m - The 4x4 matrix.
   * @return {Vector3} A reference to this vector.
   */
  setFromMatrixScale(m) {
    const sx = this.setFromMatrixColumn(m, 0).length();
    const sy = this.setFromMatrixColumn(m, 1).length();
    const sz = this.setFromMatrixColumn(m, 2).length();
    this.x = sx;
    this.y = sy;
    this.z = sz;
    return this;
  }
  /**
   * Sets the vector components from the specified matrix column.
   *
   * @param {Matrix4} m - The 4x4 matrix.
   * @param {number} index - The column index.
   * @return {Vector3} A reference to this vector.
   */
  setFromMatrixColumn(m, index) {
    return this.fromArray(m.elements, index * 4);
  }
  /**
   * Sets the vector components from the specified matrix column.
   *
   * @param {Matrix3} m - The 3x3 matrix.
   * @param {number} index - The column index.
   * @return {Vector3} A reference to this vector.
   */
  setFromMatrix3Column(m, index) {
    return this.fromArray(m.elements, index * 3);
  }
  /**
   * Sets the vector components from the given Euler angles.
   *
   * @param {Euler} e - The Euler angles to set.
   * @return {Vector3} A reference to this vector.
   */
  setFromEuler(e) {
    this.x = e._x;
    this.y = e._y;
    this.z = e._z;
    return this;
  }
  /**
   * Sets the vector components from the RGB components of the
   * given color.
   *
   * @param {Color} c - The color to set.
   * @return {Vector3} A reference to this vector.
   */
  setFromColor(c) {
    this.x = c.r;
    this.y = c.g;
    this.z = c.b;
    return this;
  }
  /**
   * Returns `true` if this vector is equal with the given one.
   *
   * @param {Vector3} v - The vector to test for equality.
   * @return {boolean} Whether this vector is equal with the given one.
   */
  equals(v) {
    return v.x === this.x && v.y === this.y && v.z === this.z;
  }
  /**
   * Sets this vector's x value to be `array[ offset ]`, y value to be `array[ offset + 1 ]`
   * and z value to be `array[ offset + 2 ]`.
   *
   * @param {Array<number>} array - An array holding the vector component values.
   * @param {number} [offset=0] - The offset into the array.
   * @return {Vector3} A reference to this vector.
   */
  fromArray(array, offset = 0) {
    this.x = array[offset];
    this.y = array[offset + 1];
    this.z = array[offset + 2];
    return this;
  }
  /**
   * Writes the components of this vector to the given array. If no array is provided,
   * the method returns a new instance.
   *
   * @param {Array<number>} [array=[]] - The target array holding the vector components.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Array<number>} The vector components.
   */
  toArray(array = [], offset = 0) {
    array[offset] = this.x;
    array[offset + 1] = this.y;
    array[offset + 2] = this.z;
    return array;
  }
  /**
   * Sets the components of this vector from the given buffer attribute.
   *
   * @param {BufferAttribute} attribute - The buffer attribute holding vector data.
   * @param {number} index - The index into the attribute.
   * @return {Vector3} A reference to this vector.
   */
  fromBufferAttribute(attribute, index) {
    this.x = attribute.getX(index);
    this.y = attribute.getY(index);
    this.z = attribute.getZ(index);
    return this;
  }
  /**
   * Sets each component of this vector to a pseudo-random value between `0` and
   * `1`, excluding `1`.
   *
   * @return {Vector3} A reference to this vector.
   */
  random() {
    this.x = Math.random();
    this.y = Math.random();
    this.z = Math.random();
    return this;
  }
  /**
   * Sets this vector to a uniformly random point on a unit sphere.
   *
   * @return {Vector3} A reference to this vector.
   */
  randomDirection() {
    const theta = Math.random() * Math.PI * 2;
    const u = Math.random() * 2 - 1;
    const c = Math.sqrt(1 - u * u);
    this.x = c * Math.cos(theta);
    this.y = u;
    this.z = c * Math.sin(theta);
    return this;
  }
  *[Symbol.iterator]() {
    yield this.x;
    yield this.y;
    yield this.z;
  }
};
var _vector$c = /* @__PURE__ */ new Vector3();
var _quaternion$5 = /* @__PURE__ */ new Quaternion();
var Matrix3 = class {
  static {
    this.prototype.isMatrix3 = true;
  }
  /**
   * Constructs a new 3x3 matrix. The arguments are supposed to be
   * in row-major order. If no arguments are provided, the constructor
   * initializes the matrix as an identity matrix.
   *
   * @param {number} [n11] - 1-1 matrix element.
   * @param {number} [n12] - 1-2 matrix element.
   * @param {number} [n13] - 1-3 matrix element.
   * @param {number} [n21] - 2-1 matrix element.
   * @param {number} [n22] - 2-2 matrix element.
   * @param {number} [n23] - 2-3 matrix element.
   * @param {number} [n31] - 3-1 matrix element.
   * @param {number} [n32] - 3-2 matrix element.
   * @param {number} [n33] - 3-3 matrix element.
   */
  constructor(n11, n12, n13, n21, n22, n23, n31, n32, n33) {
    this.elements = [
      1,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      1
    ];
    if (n11 !== void 0) {
      this.set(n11, n12, n13, n21, n22, n23, n31, n32, n33);
    }
  }
  /**
   * Sets the elements of the matrix.The arguments are supposed to be
   * in row-major order.
   *
   * @param {number} [n11] - 1-1 matrix element.
   * @param {number} [n12] - 1-2 matrix element.
   * @param {number} [n13] - 1-3 matrix element.
   * @param {number} [n21] - 2-1 matrix element.
   * @param {number} [n22] - 2-2 matrix element.
   * @param {number} [n23] - 2-3 matrix element.
   * @param {number} [n31] - 3-1 matrix element.
   * @param {number} [n32] - 3-2 matrix element.
   * @param {number} [n33] - 3-3 matrix element.
   * @return {Matrix3} A reference to this matrix.
   */
  set(n11, n12, n13, n21, n22, n23, n31, n32, n33) {
    const te = this.elements;
    te[0] = n11;
    te[1] = n21;
    te[2] = n31;
    te[3] = n12;
    te[4] = n22;
    te[5] = n32;
    te[6] = n13;
    te[7] = n23;
    te[8] = n33;
    return this;
  }
  /**
   * Sets this matrix to the 3x3 identity matrix.
   *
   * @return {Matrix3} A reference to this matrix.
   */
  identity() {
    this.set(
      1,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Copies the values of the given matrix to this instance.
   *
   * @param {Matrix3} m - The matrix to copy.
   * @return {Matrix3} A reference to this matrix.
   */
  copy(m) {
    const te = this.elements;
    const me = m.elements;
    te[0] = me[0];
    te[1] = me[1];
    te[2] = me[2];
    te[3] = me[3];
    te[4] = me[4];
    te[5] = me[5];
    te[6] = me[6];
    te[7] = me[7];
    te[8] = me[8];
    return this;
  }
  /**
   * Extracts the basis of this matrix into the three axis vectors provided.
   *
   * @param {Vector3} xAxis - The basis's x axis.
   * @param {Vector3} yAxis - The basis's y axis.
   * @param {Vector3} zAxis - The basis's z axis.
   * @return {Matrix3} A reference to this matrix.
   */
  extractBasis(xAxis, yAxis, zAxis) {
    xAxis.setFromMatrix3Column(this, 0);
    yAxis.setFromMatrix3Column(this, 1);
    zAxis.setFromMatrix3Column(this, 2);
    return this;
  }
  /**
   * Set this matrix to the upper 3x3 matrix of the given 4x4 matrix.
   *
   * @param {Matrix4} m - The 4x4 matrix.
   * @return {Matrix3} A reference to this matrix.
   */
  setFromMatrix4(m) {
    const me = m.elements;
    this.set(
      me[0],
      me[4],
      me[8],
      me[1],
      me[5],
      me[9],
      me[2],
      me[6],
      me[10]
    );
    return this;
  }
  /**
   * Post-multiplies this matrix by the given 3x3 matrix.
   *
   * @param {Matrix3} m - The matrix to multiply with.
   * @return {Matrix3} A reference to this matrix.
   */
  multiply(m) {
    return this.multiplyMatrices(this, m);
  }
  /**
   * Pre-multiplies this matrix by the given 3x3 matrix.
   *
   * @param {Matrix3} m - The matrix to multiply with.
   * @return {Matrix3} A reference to this matrix.
   */
  premultiply(m) {
    return this.multiplyMatrices(m, this);
  }
  /**
   * Multiples the given 3x3 matrices and stores the result
   * in this matrix.
   *
   * @param {Matrix3} a - The first matrix.
   * @param {Matrix3} b - The second matrix.
   * @return {Matrix3} A reference to this matrix.
   */
  multiplyMatrices(a, b) {
    const ae = a.elements;
    const be = b.elements;
    const te = this.elements;
    const a11 = ae[0], a12 = ae[3], a13 = ae[6];
    const a21 = ae[1], a22 = ae[4], a23 = ae[7];
    const a31 = ae[2], a32 = ae[5], a33 = ae[8];
    const b11 = be[0], b12 = be[3], b13 = be[6];
    const b21 = be[1], b22 = be[4], b23 = be[7];
    const b31 = be[2], b32 = be[5], b33 = be[8];
    te[0] = a11 * b11 + a12 * b21 + a13 * b31;
    te[3] = a11 * b12 + a12 * b22 + a13 * b32;
    te[6] = a11 * b13 + a12 * b23 + a13 * b33;
    te[1] = a21 * b11 + a22 * b21 + a23 * b31;
    te[4] = a21 * b12 + a22 * b22 + a23 * b32;
    te[7] = a21 * b13 + a22 * b23 + a23 * b33;
    te[2] = a31 * b11 + a32 * b21 + a33 * b31;
    te[5] = a31 * b12 + a32 * b22 + a33 * b32;
    te[8] = a31 * b13 + a32 * b23 + a33 * b33;
    return this;
  }
  /**
   * Multiplies every component of the matrix by the given scalar.
   *
   * @param {number} s - The scalar.
   * @return {Matrix3} A reference to this matrix.
   */
  multiplyScalar(s) {
    const te = this.elements;
    te[0] *= s;
    te[3] *= s;
    te[6] *= s;
    te[1] *= s;
    te[4] *= s;
    te[7] *= s;
    te[2] *= s;
    te[5] *= s;
    te[8] *= s;
    return this;
  }
  /**
   * Computes and returns the determinant of this matrix.
   *
   * @return {number} The determinant.
   */
  determinant() {
    const te = this.elements;
    const a = te[0], b = te[1], c = te[2], d = te[3], e = te[4], f = te[5], g = te[6], h = te[7], i = te[8];
    return a * e * i - a * f * h - b * d * i + b * f * g + c * d * h - c * e * g;
  }
  /**
   * Inverts this matrix, using the [analytic method](https://en.wikipedia.org/wiki/Invertible_matrix#Analytic_solution).
   * You can not invert with a determinant of zero. If you attempt this, the method produces
   * a zero matrix instead.
   *
   * @return {Matrix3} A reference to this matrix.
   */
  invert() {
    const te = this.elements, n11 = te[0], n21 = te[1], n31 = te[2], n12 = te[3], n22 = te[4], n32 = te[5], n13 = te[6], n23 = te[7], n33 = te[8], t11 = n33 * n22 - n32 * n23, t12 = n32 * n13 - n33 * n12, t13 = n23 * n12 - n22 * n13, det = n11 * t11 + n21 * t12 + n31 * t13;
    if (det === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
    const detInv = 1 / det;
    te[0] = t11 * detInv;
    te[1] = (n31 * n23 - n33 * n21) * detInv;
    te[2] = (n32 * n21 - n31 * n22) * detInv;
    te[3] = t12 * detInv;
    te[4] = (n33 * n11 - n31 * n13) * detInv;
    te[5] = (n31 * n12 - n32 * n11) * detInv;
    te[6] = t13 * detInv;
    te[7] = (n21 * n13 - n23 * n11) * detInv;
    te[8] = (n22 * n11 - n21 * n12) * detInv;
    return this;
  }
  /**
   * Transposes this matrix in place.
   *
   * @return {Matrix3} A reference to this matrix.
   */
  transpose() {
    let tmp;
    const m = this.elements;
    tmp = m[1];
    m[1] = m[3];
    m[3] = tmp;
    tmp = m[2];
    m[2] = m[6];
    m[6] = tmp;
    tmp = m[5];
    m[5] = m[7];
    m[7] = tmp;
    return this;
  }
  /**
   * Computes the normal matrix which is the inverse transpose of the upper
   * left 3x3 portion of the given 4x4 matrix.
   *
   * @param {Matrix4} matrix4 - The 4x4 matrix.
   * @return {Matrix3} A reference to this matrix.
   */
  getNormalMatrix(matrix4) {
    return this.setFromMatrix4(matrix4).invert().transpose();
  }
  /**
   * Transposes this matrix into the supplied array, and returns itself unchanged.
   *
   * @param {Array<number>} r - An array to store the transposed matrix elements.
   * @return {Matrix3} A reference to this matrix.
   */
  transposeIntoArray(r) {
    const m = this.elements;
    r[0] = m[0];
    r[1] = m[3];
    r[2] = m[6];
    r[3] = m[1];
    r[4] = m[4];
    r[5] = m[7];
    r[6] = m[2];
    r[7] = m[5];
    r[8] = m[8];
    return this;
  }
  /**
   * Sets the UV transform matrix from offset, repeat, rotation, and center.
   *
   * @param {number} tx - Offset x.
   * @param {number} ty - Offset y.
   * @param {number} sx - Repeat x.
   * @param {number} sy - Repeat y.
   * @param {number} rotation - Rotation, in radians. Positive values rotate counterclockwise.
   * @param {number} cx - Center x of rotation.
   * @param {number} cy - Center y of rotation
   * @return {Matrix3} A reference to this matrix.
   */
  setUvTransform(tx, ty, sx, sy, rotation, cx, cy) {
    const c = Math.cos(rotation);
    const s = Math.sin(rotation);
    this.set(
      sx * c,
      sx * s,
      -sx * (c * cx + s * cy) + cx + tx,
      -sy * s,
      sy * c,
      -sy * (-s * cx + c * cy) + cy + ty,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Scales this matrix with the given scalar values.
   *
   * @deprecated
   * @param {number} sx - The amount to scale in the X axis.
   * @param {number} sy - The amount to scale in the Y axis.
   * @return {Matrix3} A reference to this matrix.
   */
  scale(sx, sy) {
    warnOnce("Matrix3: .scale() is deprecated. Use .makeScale() instead.");
    this.premultiply(_m3.makeScale(sx, sy));
    return this;
  }
  /**
   * Rotates this matrix by the given angle.
   *
   * @deprecated
   * @param {number} theta - The rotation in radians.
   * @return {Matrix3} A reference to this matrix.
   */
  rotate(theta) {
    warnOnce("Matrix3: .rotate() is deprecated. Use .makeRotation() instead.");
    this.premultiply(_m3.makeRotation(-theta));
    return this;
  }
  /**
   * Translates this matrix by the given scalar values.
   *
   * @deprecated
   * @param {number} tx - The amount to translate in the X axis.
   * @param {number} ty - The amount to translate in the Y axis.
   * @return {Matrix3} A reference to this matrix.
   */
  translate(tx, ty) {
    warnOnce("Matrix3: .translate() is deprecated. Use .makeTranslation() instead.");
    this.premultiply(_m3.makeTranslation(tx, ty));
    return this;
  }
  // for 2D Transforms
  /**
   * Sets this matrix as a 2D translation transform.
   *
   * @param {number|Vector2} x - The amount to translate in the X axis or alternatively a translation vector.
   * @param {number} y - The amount to translate in the Y axis.
   * @return {Matrix3} A reference to this matrix.
   */
  makeTranslation(x, y) {
    if (x.isVector2) {
      this.set(
        1,
        0,
        x.x,
        0,
        1,
        x.y,
        0,
        0,
        1
      );
    } else {
      this.set(
        1,
        0,
        x,
        0,
        1,
        y,
        0,
        0,
        1
      );
    }
    return this;
  }
  /**
   * Sets this matrix as a 2D rotational transformation.
   *
   * @param {number} theta - The rotation in radians.
   * @return {Matrix3} A reference to this matrix.
   */
  makeRotation(theta) {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    this.set(
      c,
      -s,
      0,
      s,
      c,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Sets this matrix as a 2D scale transform.
   *
   * @param {number} x - The amount to scale in the X axis.
   * @param {number} y - The amount to scale in the Y axis.
   * @return {Matrix3} A reference to this matrix.
   */
  makeScale(x, y) {
    this.set(
      x,
      0,
      0,
      0,
      y,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Returns `true` if this matrix is equal with the given one.
   *
   * @param {Matrix3} matrix - The matrix to test for equality.
   * @return {boolean} Whether this matrix is equal with the given one.
   */
  equals(matrix) {
    const te = this.elements;
    const me = matrix.elements;
    for (let i = 0; i < 9; i++) {
      if (te[i] !== me[i]) return false;
    }
    return true;
  }
  /**
   * Sets the elements of the matrix from the given array.
   *
   * @param {Array<number>} array - The matrix elements in column-major order.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Matrix3} A reference to this matrix.
   */
  fromArray(array, offset = 0) {
    for (let i = 0; i < 9; i++) {
      this.elements[i] = array[i + offset];
    }
    return this;
  }
  /**
   * Writes the elements of this matrix to the given array. If no array is provided,
   * the method returns a new instance.
   *
   * @param {Array<number>} [array=[]] - The target array holding the matrix elements in column-major order.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Array<number>} The matrix elements in column-major order.
   */
  toArray(array = [], offset = 0) {
    const te = this.elements;
    array[offset] = te[0];
    array[offset + 1] = te[1];
    array[offset + 2] = te[2];
    array[offset + 3] = te[3];
    array[offset + 4] = te[4];
    array[offset + 5] = te[5];
    array[offset + 6] = te[6];
    array[offset + 7] = te[7];
    array[offset + 8] = te[8];
    return array;
  }
  /**
   * Returns a matrix with copied values from this instance.
   *
   * @return {Matrix3} A clone of this instance.
   */
  clone() {
    return new this.constructor().fromArray(this.elements);
  }
};
var _m3 = /* @__PURE__ */ new Matrix3();
var LINEAR_REC709_TO_XYZ = /* @__PURE__ */ new Matrix3().set(
  0.4123908,
  0.3575843,
  0.1804808,
  0.212639,
  0.7151687,
  0.0721923,
  0.0193308,
  0.1191948,
  0.9505322
);
var XYZ_TO_LINEAR_REC709 = /* @__PURE__ */ new Matrix3().set(
  3.2409699,
  -1.5373832,
  -0.4986108,
  -0.9692436,
  1.8759675,
  0.0415551,
  0.0556301,
  -0.203977,
  1.0569715
);
function createColorManagement() {
  const ColorManagement2 = {
    enabled: true,
    workingColorSpace: LinearSRGBColorSpace,
    /**
     * Implementations of supported color spaces.
     *
     * Required:
     *	- primaries: chromaticity coordinates [ rx ry gx gy bx by ]
     *	- whitePoint: reference white [ x y ]
     *	- transfer: transfer function (pre-defined)
     *	- toXYZ: Matrix3 RGB to XYZ transform
     *	- fromXYZ: Matrix3 XYZ to RGB transform
     *	- luminanceCoefficients: RGB luminance coefficients
     *
     * Optional:
     *  - outputColorSpaceConfig: { drawingBufferColorSpace: ColorSpace, toneMappingMode: 'extended' | 'standard' }
     *  - workingColorSpaceConfig: { unpackColorSpace: ColorSpace }
     *
     * Reference:
     * - https://www.russellcottrell.com/photo/matrixCalculator.htm
     */
    spaces: {},
    convert: function(color, sourceColorSpace, targetColorSpace) {
      if (this.enabled === false || sourceColorSpace === targetColorSpace || !sourceColorSpace || !targetColorSpace) {
        return color;
      }
      if (this.spaces[sourceColorSpace].transfer === SRGBTransfer) {
        color.r = SRGBToLinear(color.r);
        color.g = SRGBToLinear(color.g);
        color.b = SRGBToLinear(color.b);
      }
      if (this.spaces[sourceColorSpace].primaries !== this.spaces[targetColorSpace].primaries) {
        color.applyMatrix3(this.spaces[sourceColorSpace].toXYZ);
        color.applyMatrix3(this.spaces[targetColorSpace].fromXYZ);
      }
      if (this.spaces[targetColorSpace].transfer === SRGBTransfer) {
        color.r = LinearToSRGB(color.r);
        color.g = LinearToSRGB(color.g);
        color.b = LinearToSRGB(color.b);
      }
      return color;
    },
    workingToColorSpace: function(color, targetColorSpace) {
      return this.convert(color, this.workingColorSpace, targetColorSpace);
    },
    colorSpaceToWorking: function(color, sourceColorSpace) {
      return this.convert(color, sourceColorSpace, this.workingColorSpace);
    },
    getPrimaries: function(colorSpace) {
      return this.spaces[colorSpace].primaries;
    },
    getTransfer: function(colorSpace) {
      if (colorSpace === NoColorSpace) return LinearTransfer;
      return this.spaces[colorSpace].transfer;
    },
    getToneMappingMode: function(colorSpace) {
      return this.spaces[colorSpace].outputColorSpaceConfig.toneMappingMode || "standard";
    },
    getLuminanceCoefficients: function(target, colorSpace = this.workingColorSpace) {
      return target.fromArray(this.spaces[colorSpace].luminanceCoefficients);
    },
    define: function(colorSpaces) {
      Object.assign(this.spaces, colorSpaces);
    },
    // Internal APIs
    _getMatrix: function(targetMatrix, sourceColorSpace, targetColorSpace) {
      return targetMatrix.copy(this.spaces[targetColorSpace].fromXYZ).multiply(this.spaces[sourceColorSpace].toXYZ);
    },
    _getDrawingBufferColorSpace: function(colorSpace) {
      return this.spaces[colorSpace].outputColorSpaceConfig.drawingBufferColorSpace;
    },
    _getUnpackColorSpace: function(colorSpace = this.workingColorSpace) {
      return this.spaces[colorSpace].workingColorSpaceConfig.unpackColorSpace;
    }
  };
  const REC709_PRIMARIES = [0.64, 0.33, 0.3, 0.6, 0.15, 0.06];
  const REC709_LUMINANCE_COEFFICIENTS = [0.2126, 0.7152, 0.0722];
  const D65 = [0.3127, 0.329];
  ColorManagement2.define({
    [LinearSRGBColorSpace]: {
      primaries: REC709_PRIMARIES,
      whitePoint: D65,
      transfer: LinearTransfer,
      toXYZ: LINEAR_REC709_TO_XYZ,
      fromXYZ: XYZ_TO_LINEAR_REC709,
      luminanceCoefficients: REC709_LUMINANCE_COEFFICIENTS,
      workingColorSpaceConfig: { unpackColorSpace: SRGBColorSpace },
      outputColorSpaceConfig: { drawingBufferColorSpace: SRGBColorSpace }
    },
    [SRGBColorSpace]: {
      primaries: REC709_PRIMARIES,
      whitePoint: D65,
      transfer: SRGBTransfer,
      toXYZ: LINEAR_REC709_TO_XYZ,
      fromXYZ: XYZ_TO_LINEAR_REC709,
      luminanceCoefficients: REC709_LUMINANCE_COEFFICIENTS,
      outputColorSpaceConfig: { drawingBufferColorSpace: SRGBColorSpace }
    }
  });
  return ColorManagement2;
}
var ColorManagement = /* @__PURE__ */ createColorManagement();
function SRGBToLinear(c) {
  return c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4);
}
function LinearToSRGB(c) {
  return c < 31308e-7 ? c * 12.92 : 1.055 * Math.pow(c, 0.41666) - 0.055;
}
var _canvas;
var ImageUtils = class {
  /**
   * Returns a data URI containing a representation of the given image.
   *
   * @param {(HTMLImageElement|HTMLCanvasElement)} image - The image object.
   * @param {string} [type='image/png'] - Indicates the image format.
   * @return {string} The data URI.
   */
  static getDataURL(image, type = "image/png") {
    if (/^data:/i.test(image.src)) {
      return image.src;
    }
    if (typeof HTMLCanvasElement === "undefined") {
      return image.src;
    }
    let canvas;
    if (image instanceof HTMLCanvasElement) {
      canvas = image;
    } else {
      if (_canvas === void 0) _canvas = createElementNS("canvas");
      _canvas.width = image.width;
      _canvas.height = image.height;
      const context = _canvas.getContext("2d");
      if (image instanceof ImageData) {
        context.putImageData(image, 0, 0);
      } else {
        context.drawImage(image, 0, 0, image.width, image.height);
      }
      canvas = _canvas;
    }
    return canvas.toDataURL(type);
  }
  /**
   * Converts the given sRGB image data to linear color space.
   *
   * @param {(HTMLImageElement|HTMLCanvasElement|ImageBitmap|Object)} image - The image object.
   * @return {HTMLCanvasElement|Object} The converted image.
   */
  static sRGBToLinear(image) {
    if (typeof HTMLImageElement !== "undefined" && image instanceof HTMLImageElement || typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement || typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) {
      const canvas = createElementNS("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, image.width, image.height);
      const imageData = context.getImageData(0, 0, image.width, image.height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i++) {
        data[i] = SRGBToLinear(data[i] / 255) * 255;
      }
      context.putImageData(imageData, 0, 0);
      return canvas;
    } else if (image.data) {
      const data = image.data.slice(0);
      for (let i = 0; i < data.length; i++) {
        if (data instanceof Uint8Array || data instanceof Uint8ClampedArray) {
          data[i] = Math.floor(SRGBToLinear(data[i] / 255) * 255);
        } else {
          data[i] = SRGBToLinear(data[i]);
        }
      }
      return {
        data,
        width: image.width,
        height: image.height
      };
    } else {
      warn("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied.");
      return image;
    }
  }
};
var _sourceId = 0;
var TextureSource = class {
  /**
   * Constructs a new texture source.
   *
   * @param {any} [data=null] - The data definition of a texture.
   */
  constructor(data = null) {
    this.isTextureSource = true;
    Object.defineProperty(this, "id", { value: _sourceId++ });
    this.uuid = generateUUID();
    this.data = data;
    this.dataReady = true;
    this.version = 0;
  }
  /**
   * Returns the dimensions of the source into the given target vector.
   *
   * @param {(Vector2|Vector3)} target - The target object the result is written into.
   * @return {(Vector2|Vector3)} The dimensions of the source.
   */
  getSize(target) {
    const data = this.data;
    if (typeof HTMLVideoElement !== "undefined" && data instanceof HTMLVideoElement) {
      target.set(data.videoWidth, data.videoHeight, 0);
    } else if (typeof VideoFrame !== "undefined" && data instanceof VideoFrame) {
      target.set(data.displayWidth, data.displayHeight, 0);
    } else if (data !== null) {
      target.set(data.width || 0, data.height || 0, data.depth || 0);
    } else {
      target.set(0, 0, 0);
    }
    return target;
  }
  /**
   * When the property is set to `true`, the engine allocates the memory
   * for the texture (if necessary) and triggers the actual texture upload
   * to the GPU next time the source is used.
   *
   * @type {boolean}
   * @default false
   * @param {boolean} value
   */
  set needsUpdate(value) {
    if (value === true) this.version++;
  }
  /**
   * Serializes the source into JSON.
   *
   * @param {?(Object|string)} meta - An optional value holding meta information about the serialization.
   * @return {Object} A JSON object representing the serialized source.
   * @see {@link ObjectLoader#parse}
   */
  toJSON(meta) {
    const isRootObject = meta === void 0 || typeof meta === "string";
    if (!isRootObject && meta.images[this.uuid] !== void 0) {
      return meta.images[this.uuid];
    }
    const output = {
      uuid: this.uuid,
      url: ""
    };
    const data = this.data;
    if (data !== null) {
      let url;
      if (Array.isArray(data)) {
        url = [];
        for (let i = 0, l = data.length; i < l; i++) {
          if (data[i].isDataTexture) {
            url.push(serializeImage(data[i].image));
          } else {
            url.push(serializeImage(data[i]));
          }
        }
      } else {
        url = serializeImage(data);
      }
      output.url = url;
    }
    if (!isRootObject) {
      meta.images[this.uuid] = output;
    }
    return output;
  }
};
function serializeImage(image) {
  if (typeof HTMLImageElement !== "undefined" && image instanceof HTMLImageElement || typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement || typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) {
    return ImageUtils.getDataURL(image);
  } else {
    if (image.data) {
      return {
        data: Array.from(image.data),
        width: image.width,
        height: image.height,
        type: image.data.constructor.name
      };
    } else {
      warn("Texture: Unable to serialize Texture.");
      return {};
    }
  }
}
var _textureId = 0;
var _tempVec3 = /* @__PURE__ */ new Vector3();
var Texture = class _Texture extends EventDispatcher {
  /**
   * Constructs a new texture.
   *
   * @param {?Object} [image=Texture.DEFAULT_IMAGE] - The image holding the texture data.
   * @param {number} [mapping=Texture.DEFAULT_MAPPING] - The texture mapping.
   * @param {number} [wrapS=ClampToEdgeWrapping] - The wrapS value.
   * @param {number} [wrapT=ClampToEdgeWrapping] - The wrapT value.
   * @param {number} [magFilter=LinearFilter] - The mag filter value.
   * @param {number} [minFilter=LinearMipmapLinearFilter] - The min filter value.
   * @param {number} [format=RGBAFormat] - The texture format.
   * @param {number} [type=UnsignedByteType] - The texture type.
   * @param {number} [anisotropy=Texture.DEFAULT_ANISOTROPY] - The anisotropy value.
   * @param {string} [colorSpace=NoColorSpace] - The color space.
   */
  constructor(image = _Texture.DEFAULT_IMAGE, mapping = _Texture.DEFAULT_MAPPING, wrapS = ClampToEdgeWrapping, wrapT = ClampToEdgeWrapping, magFilter = LinearFilter, minFilter = LinearMipmapLinearFilter, format = RGBAFormat, type = UnsignedByteType, anisotropy = _Texture.DEFAULT_ANISOTROPY, colorSpace = NoColorSpace) {
    super();
    this.isTexture = true;
    Object.defineProperty(this, "id", { value: _textureId++ });
    this.uuid = generateUUID();
    this.name = "";
    this.source = new TextureSource(image);
    this.mipmaps = [];
    this.mapping = mapping;
    this.channel = 0;
    this.wrapS = wrapS;
    this.wrapT = wrapT;
    this.magFilter = magFilter;
    this.minFilter = minFilter;
    this.anisotropy = anisotropy;
    this.format = format;
    this.internalFormat = null;
    this.type = type;
    this.offset = new Vector2(0, 0);
    this.repeat = new Vector2(1, 1);
    this.center = new Vector2(0, 0);
    this.rotation = 0;
    this.matrixAutoUpdate = true;
    this.matrix = new Matrix3();
    this.generateMipmaps = true;
    this.mipmapsAutoUpdate = true;
    this.premultiplyAlpha = false;
    this.flipY = true;
    this.unpackAlignment = 4;
    this.colorSpace = colorSpace;
    this.userData = {};
    this.updateRanges = [];
    this.version = 0;
    this.onUpdate = null;
    this.renderTarget = null;
    this.isRenderTargetTexture = false;
    this.isArrayTexture = image && image.depth && image.depth > 1 ? true : false;
    this.pmremVersion = 0;
    this.isPMREMTexture = false;
    this.normalized = false;
  }
  /**
   * The width of the texture in pixels.
   */
  get width() {
    return this.source.getSize(_tempVec3).x;
  }
  /**
   * The height of the texture in pixels.
   */
  get height() {
    return this.source.getSize(_tempVec3).y;
  }
  /**
   * The depth of the texture in pixels.
   */
  get depth() {
    return this.source.getSize(_tempVec3).z;
  }
  /**
   * The image object holding the texture data.
   *
   * @type {?Object}
   */
  get image() {
    return this.source.data;
  }
  set image(value) {
    this.source.data = value;
  }
  /**
   * Updates the texture transformation matrix from the properties {@link Texture#offset},
   * {@link Texture#repeat}, {@link Texture#rotation}, and {@link Texture#center}.
   */
  updateMatrix() {
    this.matrix.setUvTransform(this.offset.x, this.offset.y, this.repeat.x, this.repeat.y, this.rotation, this.center.x, this.center.y);
  }
  /**
   * Adds a range of data in the data texture to be updated on the GPU.
   *
   * @param {number} start - Position at which to start update.
   * @param {number} count - The number of components to update.
   */
  addUpdateRange(start, count) {
    this.updateRanges.push({ start, count });
  }
  /**
   * Clears the update ranges.
   */
  clearUpdateRanges() {
    this.updateRanges.length = 0;
  }
  /**
   * Returns a new texture with copied values from this instance.
   *
   * @return {Texture} A clone of this instance.
   */
  clone() {
    return new this.constructor().copy(this);
  }
  /**
   * Copies the values of the given texture to this instance.
   *
   * @param {Texture} source - The texture to copy.
   * @return {Texture} A reference to this instance.
   */
  copy(source) {
    this.name = source.name;
    this.source = source.source;
    this.mipmaps = source.mipmaps.slice(0);
    this.mapping = source.mapping;
    this.channel = source.channel;
    this.wrapS = source.wrapS;
    this.wrapT = source.wrapT;
    this.magFilter = source.magFilter;
    this.minFilter = source.minFilter;
    this.anisotropy = source.anisotropy;
    this.format = source.format;
    this.internalFormat = source.internalFormat;
    this.type = source.type;
    this.normalized = source.normalized;
    this.offset.copy(source.offset);
    this.repeat.copy(source.repeat);
    this.center.copy(source.center);
    this.rotation = source.rotation;
    this.matrixAutoUpdate = source.matrixAutoUpdate;
    this.matrix.copy(source.matrix);
    this.generateMipmaps = source.generateMipmaps;
    this.mipmapsAutoUpdate = source.mipmapsAutoUpdate;
    this.premultiplyAlpha = source.premultiplyAlpha;
    this.flipY = source.flipY;
    this.unpackAlignment = source.unpackAlignment;
    this.colorSpace = source.colorSpace;
    this.renderTarget = source.renderTarget;
    this.isRenderTargetTexture = source.isRenderTargetTexture;
    this.isPMREMTexture = source.isPMREMTexture;
    this.isArrayTexture = source.isArrayTexture;
    this.userData = JSON.parse(JSON.stringify(source.userData));
    this.needsUpdate = true;
    return this;
  }
  /**
   * Sets this texture's properties based on `values`.
   * @param {Object} values - A container with texture parameters.
   */
  setValues(values) {
    for (const key in values) {
      const newValue = values[key];
      if (newValue === void 0) {
        warn(`Texture.setValues(): parameter '${key}' has value of undefined.`);
        continue;
      }
      const currentValue = this[key];
      if (currentValue === void 0) {
        warn(`Texture.setValues(): property '${key}' does not exist.`);
        continue;
      }
      if (currentValue && newValue && (currentValue.isVector2 && newValue.isVector2)) {
        currentValue.copy(newValue);
      } else if (currentValue && newValue && (currentValue.isVector3 && newValue.isVector3)) {
        currentValue.copy(newValue);
      } else if (currentValue && newValue && (currentValue.isMatrix3 && newValue.isMatrix3)) {
        currentValue.copy(newValue);
      } else {
        this[key] = newValue;
      }
    }
  }
  /**
   * Serializes the texture into JSON.
   *
   * @param {?(Object|string)} meta - An optional value holding meta information about the serialization.
   * @return {Object} A JSON object representing the serialized texture.
   * @see {@link ObjectLoader#parse}
   */
  toJSON(meta) {
    const isRootObject = meta === void 0 || typeof meta === "string";
    if (!isRootObject && meta.textures[this.uuid] !== void 0) {
      return meta.textures[this.uuid];
    }
    const output = {
      metadata: {
        version: 4.7,
        type: "Texture",
        generator: "Texture.toJSON"
      },
      uuid: this.uuid,
      name: this.name,
      image: this.source.toJSON(meta).uuid,
      mapping: this.mapping,
      channel: this.channel,
      repeat: [this.repeat.x, this.repeat.y],
      offset: [this.offset.x, this.offset.y],
      center: [this.center.x, this.center.y],
      rotation: this.rotation,
      wrap: [this.wrapS, this.wrapT],
      format: this.format,
      internalFormat: this.internalFormat,
      type: this.type,
      normalized: this.normalized,
      colorSpace: this.colorSpace,
      minFilter: this.minFilter,
      magFilter: this.magFilter,
      anisotropy: this.anisotropy,
      flipY: this.flipY,
      generateMipmaps: this.generateMipmaps,
      mipmapsAutoUpdate: this.mipmapsAutoUpdate,
      premultiplyAlpha: this.premultiplyAlpha,
      unpackAlignment: this.unpackAlignment
    };
    if (Object.keys(this.userData).length > 0) output.userData = this.userData;
    if (!isRootObject) {
      meta.textures[this.uuid] = output;
    }
    return output;
  }
  /**
   * Frees the GPU-related resources allocated by this instance. Call this
   * method whenever this instance is no longer used in your app.
   *
   * Textures that belong to a render target are managed by the render target.
   * Calling this method on such a texture only dispatches the dispose event but
   * does not free any GPU resources. Use {@link RenderTarget#dispose} instead.
   *
   * @fires Texture#dispose
   */
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
  /**
   * Transforms the given uv vector with the textures uv transformation matrix.
   *
   * @param {Vector2} uv - The uv vector.
   * @return {Vector2} The transformed uv vector.
   */
  transformUv(uv) {
    if (this.mapping !== UVMapping) return uv;
    uv.applyMatrix3(this.matrix);
    if (uv.x < 0 || uv.x > 1) {
      switch (this.wrapS) {
        case RepeatWrapping:
          uv.x = uv.x - Math.floor(uv.x);
          break;
        case ClampToEdgeWrapping:
          uv.x = uv.x < 0 ? 0 : 1;
          break;
        case MirroredRepeatWrapping:
          if (Math.abs(Math.floor(uv.x) % 2) === 1) {
            uv.x = Math.ceil(uv.x) - uv.x;
          } else {
            uv.x = uv.x - Math.floor(uv.x);
          }
          break;
      }
    }
    if (uv.y < 0 || uv.y > 1) {
      switch (this.wrapT) {
        case RepeatWrapping:
          uv.y = uv.y - Math.floor(uv.y);
          break;
        case ClampToEdgeWrapping:
          uv.y = uv.y < 0 ? 0 : 1;
          break;
        case MirroredRepeatWrapping:
          if (Math.abs(Math.floor(uv.y) % 2) === 1) {
            uv.y = Math.ceil(uv.y) - uv.y;
          } else {
            uv.y = uv.y - Math.floor(uv.y);
          }
          break;
      }
    }
    if (this.flipY) {
      uv.y = 1 - uv.y;
    }
    return uv;
  }
  /**
   * Setting this property to `true` indicates the engine the texture
   * must be updated in the next render. This triggers a texture upload
   * to the GPU and ensures correct texture parameter configuration.
   *
   * @type {boolean}
   * @default false
   * @param {boolean} value
   */
  set needsUpdate(value) {
    if (value === true) {
      this.version++;
      this.source.needsUpdate = true;
    }
  }
  /**
   * Setting this property to `true` indicates the engine the PMREM
   * must be regenerated.
   *
   * @type {boolean}
   * @default false
   * @param {boolean} value
   */
  set needsPMREMUpdate(value) {
    if (value === true) {
      this.pmremVersion++;
    }
  }
};
Texture.DEFAULT_IMAGE = null;
Texture.DEFAULT_MAPPING = UVMapping;
Texture.DEFAULT_ANISOTROPY = 1;
var Vector4 = class {
  static {
    this.prototype.isVector4 = true;
  }
  /**
   * Constructs a new 4D vector.
   *
   * @param {number} [x=0] - The x value of this vector.
   * @param {number} [y=0] - The y value of this vector.
   * @param {number} [z=0] - The z value of this vector.
   * @param {number} [w=1] - The w value of this vector.
   */
  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
  }
  /**
   * Alias for {@link Vector4#z}.
   *
   * @type {number}
   */
  get width() {
    return this.z;
  }
  set width(value) {
    this.z = value;
  }
  /**
   * Alias for {@link Vector4#w}.
   *
   * @type {number}
   */
  get height() {
    return this.w;
  }
  set height(value) {
    this.w = value;
  }
  /**
   * Sets the vector components.
   *
   * @param {number} x - The value of the x component.
   * @param {number} y - The value of the y component.
   * @param {number} z - The value of the z component.
   * @param {number} w - The value of the w component.
   * @return {Vector4} A reference to this vector.
   */
  set(x, y, z, w) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
    return this;
  }
  /**
   * Sets the vector components to the same value.
   *
   * @param {number} scalar - The value to set for all vector components.
   * @return {Vector4} A reference to this vector.
   */
  setScalar(scalar) {
    this.x = scalar;
    this.y = scalar;
    this.z = scalar;
    this.w = scalar;
    return this;
  }
  /**
   * Sets the vector's x component to the given value
   *
   * @param {number} x - The value to set.
   * @return {Vector4} A reference to this vector.
   */
  setX(x) {
    this.x = x;
    return this;
  }
  /**
   * Sets the vector's y component to the given value
   *
   * @param {number} y - The value to set.
   * @return {Vector4} A reference to this vector.
   */
  setY(y) {
    this.y = y;
    return this;
  }
  /**
   * Sets the vector's z component to the given value
   *
   * @param {number} z - The value to set.
   * @return {Vector4} A reference to this vector.
   */
  setZ(z) {
    this.z = z;
    return this;
  }
  /**
   * Sets the vector's w component to the given value
   *
   * @param {number} w - The value to set.
   * @return {Vector4} A reference to this vector.
   */
  setW(w) {
    this.w = w;
    return this;
  }
  /**
   * Allows to set a vector component with an index.
   *
   * @param {number} index - The component index. `0` equals to x, `1` equals to y,
   * `2` equals to z, `3` equals to w.
   * @param {number} value - The value to set.
   * @return {Vector4} A reference to this vector.
   */
  setComponent(index, value) {
    switch (index) {
      case 0:
        this.x = value;
        break;
      case 1:
        this.y = value;
        break;
      case 2:
        this.z = value;
        break;
      case 3:
        this.w = value;
        break;
      default:
        throw new Error("THREE.Vector4: index is out of range: " + index);
    }
    return this;
  }
  /**
   * Returns the value of the vector component which matches the given index.
   *
   * @param {number} index - The component index. `0` equals to x, `1` equals to y,
   * `2` equals to z, `3` equals to w.
   * @return {number} A vector component value.
   */
  getComponent(index) {
    switch (index) {
      case 0:
        return this.x;
      case 1:
        return this.y;
      case 2:
        return this.z;
      case 3:
        return this.w;
      default:
        throw new Error("THREE.Vector4: index is out of range: " + index);
    }
  }
  /**
   * Returns a new vector with copied values from this instance.
   *
   * @return {Vector4} A clone of this instance.
   */
  clone() {
    return new this.constructor(this.x, this.y, this.z, this.w);
  }
  /**
   * Copies the values of the given vector to this instance.
   *
   * @param {Vector3|Vector4} v - The vector to copy.
   * @return {Vector4} A reference to this vector.
   */
  copy(v) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    this.w = v.w !== void 0 ? v.w : 1;
    return this;
  }
  /**
   * Adds the given vector to this instance.
   *
   * @param {Vector4} v - The vector to add.
   * @return {Vector4} A reference to this vector.
   */
  add(v) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    this.w += v.w;
    return this;
  }
  /**
   * Adds the given scalar value to all components of this instance.
   *
   * @param {number} s - The scalar to add.
   * @return {Vector4} A reference to this vector.
   */
  addScalar(s) {
    this.x += s;
    this.y += s;
    this.z += s;
    this.w += s;
    return this;
  }
  /**
   * Adds the given vectors and stores the result in this instance.
   *
   * @param {Vector4} a - The first vector.
   * @param {Vector4} b - The second vector.
   * @return {Vector4} A reference to this vector.
   */
  addVectors(a, b) {
    this.x = a.x + b.x;
    this.y = a.y + b.y;
    this.z = a.z + b.z;
    this.w = a.w + b.w;
    return this;
  }
  /**
   * Adds the given vector scaled by the given factor to this instance.
   *
   * @param {Vector4} v - The vector.
   * @param {number} s - The factor that scales `v`.
   * @return {Vector4} A reference to this vector.
   */
  addScaledVector(v, s) {
    this.x += v.x * s;
    this.y += v.y * s;
    this.z += v.z * s;
    this.w += v.w * s;
    return this;
  }
  /**
   * Subtracts the given vector from this instance.
   *
   * @param {Vector4} v - The vector to subtract.
   * @return {Vector4} A reference to this vector.
   */
  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    this.z -= v.z;
    this.w -= v.w;
    return this;
  }
  /**
   * Subtracts the given scalar value from all components of this instance.
   *
   * @param {number} s - The scalar to subtract.
   * @return {Vector4} A reference to this vector.
   */
  subScalar(s) {
    this.x -= s;
    this.y -= s;
    this.z -= s;
    this.w -= s;
    return this;
  }
  /**
   * Subtracts the given vectors and stores the result in this instance.
   *
   * @param {Vector4} a - The first vector.
   * @param {Vector4} b - The second vector.
   * @return {Vector4} A reference to this vector.
   */
  subVectors(a, b) {
    this.x = a.x - b.x;
    this.y = a.y - b.y;
    this.z = a.z - b.z;
    this.w = a.w - b.w;
    return this;
  }
  /**
   * Multiplies the given vector with this instance.
   *
   * @param {Vector4} v - The vector to multiply.
   * @return {Vector4} A reference to this vector.
   */
  multiply(v) {
    this.x *= v.x;
    this.y *= v.y;
    this.z *= v.z;
    this.w *= v.w;
    return this;
  }
  /**
   * Multiplies the given scalar value with all components of this instance.
   *
   * @param {number} scalar - The scalar to multiply.
   * @return {Vector4} A reference to this vector.
   */
  multiplyScalar(scalar) {
    this.x *= scalar;
    this.y *= scalar;
    this.z *= scalar;
    this.w *= scalar;
    return this;
  }
  /**
   * Multiplies this vector with the given 4x4 matrix.
   *
   * @param {Matrix4} m - The 4x4 matrix.
   * @return {Vector4} A reference to this vector.
   */
  applyMatrix4(m) {
    const x = this.x, y = this.y, z = this.z, w = this.w;
    const e = m.elements;
    this.x = e[0] * x + e[4] * y + e[8] * z + e[12] * w;
    this.y = e[1] * x + e[5] * y + e[9] * z + e[13] * w;
    this.z = e[2] * x + e[6] * y + e[10] * z + e[14] * w;
    this.w = e[3] * x + e[7] * y + e[11] * z + e[15] * w;
    return this;
  }
  /**
   * Divides this instance by the given vector.
   *
   * @param {Vector4} v - The vector to divide.
   * @return {Vector4} A reference to this vector.
   */
  divide(v) {
    this.x /= v.x;
    this.y /= v.y;
    this.z /= v.z;
    this.w /= v.w;
    return this;
  }
  /**
   * Divides this vector by the given scalar.
   *
   * @param {number} scalar - The scalar to divide.
   * @return {Vector4} A reference to this vector.
   */
  divideScalar(scalar) {
    return this.multiplyScalar(1 / scalar);
  }
  /**
   * Sets the x, y and z components of this
   * vector to the quaternion's axis and w to the angle.
   *
   * @param {Quaternion} q - The Quaternion to set.
   * @return {Vector4} A reference to this vector.
   */
  setAxisAngleFromQuaternion(q) {
    this.w = 2 * Math.acos(q.w);
    const s = Math.sqrt(1 - q.w * q.w);
    if (s < 1e-4) {
      this.x = 1;
      this.y = 0;
      this.z = 0;
    } else {
      this.x = q.x / s;
      this.y = q.y / s;
      this.z = q.z / s;
    }
    return this;
  }
  /**
   * Sets the x, y and z components of this
   * vector to the axis of rotation and w to the angle.
   *
   * @param {Matrix4} m - A 4x4 matrix of which the upper left 3x3 matrix is a pure rotation matrix.
   * @return {Vector4} A reference to this vector.
   */
  setAxisAngleFromRotationMatrix(m) {
    let angle, x, y, z;
    const epsilon = 0.01, epsilon2 = 0.1, te = m.elements, m11 = te[0], m12 = te[4], m13 = te[8], m21 = te[1], m22 = te[5], m23 = te[9], m31 = te[2], m32 = te[6], m33 = te[10];
    if (Math.abs(m12 - m21) < epsilon && Math.abs(m13 - m31) < epsilon && Math.abs(m23 - m32) < epsilon) {
      if (Math.abs(m12 + m21) < epsilon2 && Math.abs(m13 + m31) < epsilon2 && Math.abs(m23 + m32) < epsilon2 && Math.abs(m11 + m22 + m33 - 3) < epsilon2) {
        this.set(1, 0, 0, 0);
        return this;
      }
      angle = Math.PI;
      const xx = (m11 + 1) / 2;
      const yy = (m22 + 1) / 2;
      const zz = (m33 + 1) / 2;
      const xy = (m12 + m21) / 4;
      const xz = (m13 + m31) / 4;
      const yz = (m23 + m32) / 4;
      if (xx > yy && xx > zz) {
        if (xx < epsilon) {
          x = 0;
          y = 0.707106781;
          z = 0.707106781;
        } else {
          x = Math.sqrt(xx);
          y = xy / x;
          z = xz / x;
        }
      } else if (yy > zz) {
        if (yy < epsilon) {
          x = 0.707106781;
          y = 0;
          z = 0.707106781;
        } else {
          y = Math.sqrt(yy);
          x = xy / y;
          z = yz / y;
        }
      } else {
        if (zz < epsilon) {
          x = 0.707106781;
          y = 0.707106781;
          z = 0;
        } else {
          z = Math.sqrt(zz);
          x = xz / z;
          y = yz / z;
        }
      }
      this.set(x, y, z, angle);
      return this;
    }
    let s = Math.sqrt((m32 - m23) * (m32 - m23) + (m13 - m31) * (m13 - m31) + (m21 - m12) * (m21 - m12));
    if (Math.abs(s) < 1e-3) s = 1;
    this.x = (m32 - m23) / s;
    this.y = (m13 - m31) / s;
    this.z = (m21 - m12) / s;
    this.w = Math.acos((m11 + m22 + m33 - 1) / 2);
    return this;
  }
  /**
   * Sets the vector components to the position elements of the
   * given transformation matrix.
   *
   * @param {Matrix4} m - The 4x4 matrix.
   * @return {Vector4} A reference to this vector.
   */
  setFromMatrixPosition(m) {
    const e = m.elements;
    this.x = e[12];
    this.y = e[13];
    this.z = e[14];
    this.w = e[15];
    return this;
  }
  /**
   * If this vector's x, y, z or w value is greater than the given vector's x, y, z or w
   * value, replace that value with the corresponding min value.
   *
   * @param {Vector4} v - The vector.
   * @return {Vector4} A reference to this vector.
   */
  min(v) {
    this.x = Math.min(this.x, v.x);
    this.y = Math.min(this.y, v.y);
    this.z = Math.min(this.z, v.z);
    this.w = Math.min(this.w, v.w);
    return this;
  }
  /**
   * If this vector's x, y, z or w value is less than the given vector's x, y, z or w
   * value, replace that value with the corresponding max value.
   *
   * @param {Vector4} v - The vector.
   * @return {Vector4} A reference to this vector.
   */
  max(v) {
    this.x = Math.max(this.x, v.x);
    this.y = Math.max(this.y, v.y);
    this.z = Math.max(this.z, v.z);
    this.w = Math.max(this.w, v.w);
    return this;
  }
  /**
   * If this vector's x, y, z or w value is greater than the max vector's x, y, z or w
   * value, it is replaced by the corresponding value.
   * If this vector's x, y, z or w value is less than the min vector's x, y, z or w value,
   * it is replaced by the corresponding value.
   *
   * @param {Vector4} min - The minimum x, y and z values.
   * @param {Vector4} max - The maximum x, y and z values in the desired range.
   * @return {Vector4} A reference to this vector.
   */
  clamp(min, max) {
    this.x = clamp(this.x, min.x, max.x);
    this.y = clamp(this.y, min.y, max.y);
    this.z = clamp(this.z, min.z, max.z);
    this.w = clamp(this.w, min.w, max.w);
    return this;
  }
  /**
   * If this vector's x, y, z or w values are greater than the max value, they are
   * replaced by the max value.
   * If this vector's x, y, z or w values are less than the min value, they are
   * replaced by the min value.
   *
   * @param {number} minVal - The minimum value the components will be clamped to.
   * @param {number} maxVal - The maximum value the components will be clamped to.
   * @return {Vector4} A reference to this vector.
   */
  clampScalar(minVal, maxVal) {
    this.x = clamp(this.x, minVal, maxVal);
    this.y = clamp(this.y, minVal, maxVal);
    this.z = clamp(this.z, minVal, maxVal);
    this.w = clamp(this.w, minVal, maxVal);
    return this;
  }
  /**
   * If this vector's length is greater than the max value, it is replaced by
   * the max value.
   * If this vector's length is less than the min value, it is replaced by the
   * min value.
   *
   * @param {number} min - The minimum value the vector length will be clamped to.
   * @param {number} max - The maximum value the vector length will be clamped to.
   * @return {Vector4} A reference to this vector.
   */
  clampLength(min, max) {
    const length = this.length();
    return this.divideScalar(length || 1).multiplyScalar(clamp(length, min, max));
  }
  /**
   * The components of this vector are rounded down to the nearest integer value.
   *
   * @return {Vector4} A reference to this vector.
   */
  floor() {
    this.x = Math.floor(this.x);
    this.y = Math.floor(this.y);
    this.z = Math.floor(this.z);
    this.w = Math.floor(this.w);
    return this;
  }
  /**
   * The components of this vector are rounded up to the nearest integer value.
   *
   * @return {Vector4} A reference to this vector.
   */
  ceil() {
    this.x = Math.ceil(this.x);
    this.y = Math.ceil(this.y);
    this.z = Math.ceil(this.z);
    this.w = Math.ceil(this.w);
    return this;
  }
  /**
   * The components of this vector are rounded to the nearest integer value
   *
   * @return {Vector4} A reference to this vector.
   */
  round() {
    this.x = Math.round(this.x);
    this.y = Math.round(this.y);
    this.z = Math.round(this.z);
    this.w = Math.round(this.w);
    return this;
  }
  /**
   * The components of this vector are rounded towards zero (up if negative,
   * down if positive) to an integer value.
   *
   * @return {Vector4} A reference to this vector.
   */
  roundToZero() {
    this.x = Math.trunc(this.x);
    this.y = Math.trunc(this.y);
    this.z = Math.trunc(this.z);
    this.w = Math.trunc(this.w);
    return this;
  }
  /**
   * Inverts this vector - i.e. sets x = -x, y = -y, z = -z, w = -w.
   *
   * @return {Vector4} A reference to this vector.
   */
  negate() {
    this.x = -this.x;
    this.y = -this.y;
    this.z = -this.z;
    this.w = -this.w;
    return this;
  }
  /**
   * Calculates the dot product of the given vector with this instance.
   *
   * @param {Vector4} v - The vector to compute the dot product with.
   * @return {number} The result of the dot product.
   */
  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z + this.w * v.w;
  }
  /**
   * Computes the square of the Euclidean length (straight-line length) from
   * (0, 0, 0, 0) to (x, y, z, w). If you are comparing the lengths of vectors, you should
   * compare the length squared instead as it is slightly more efficient to calculate.
   *
   * @return {number} The square length of this vector.
   */
  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w;
  }
  /**
   * Computes the  Euclidean length (straight-line length) from (0, 0, 0, 0) to (x, y, z, w).
   *
   * @return {number} The length of this vector.
   */
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
  }
  /**
   * Computes the Manhattan length of this vector.
   *
   * @return {number} The length of this vector.
   */
  manhattanLength() {
    return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z) + Math.abs(this.w);
  }
  /**
   * Converts this vector to a unit vector - that is, sets it equal to a vector
   * with the same direction as this one, but with a vector length of `1`.
   *
   * @return {Vector4} A reference to this vector.
   */
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  /**
   * Sets this vector to a vector with the same direction as this one, but
   * with the specified length.
   *
   * @param {number} length - The new length of this vector.
   * @return {Vector4} A reference to this vector.
   */
  setLength(length) {
    return this.normalize().multiplyScalar(length);
  }
  /**
   * Linearly interpolates between the given vector and this instance, where
   * alpha is the percent distance along the line - alpha = 0 will be this
   * vector, and alpha = 1 will be the given one.
   *
   * @param {Vector4} v - The vector to interpolate towards.
   * @param {number} alpha - The interpolation factor, typically in the closed interval `[0, 1]`.
   * @return {Vector4} A reference to this vector.
   */
  lerp(v, alpha) {
    this.x += (v.x - this.x) * alpha;
    this.y += (v.y - this.y) * alpha;
    this.z += (v.z - this.z) * alpha;
    this.w += (v.w - this.w) * alpha;
    return this;
  }
  /**
   * Linearly interpolates between the given vectors, where alpha is the percent
   * distance along the line - alpha = 0 will be first vector, and alpha = 1 will
   * be the second one. The result is stored in this instance.
   *
   * @param {Vector4} v1 - The first vector.
   * @param {Vector4} v2 - The second vector.
   * @param {number} alpha - The interpolation factor, typically in the closed interval `[0, 1]`.
   * @return {Vector4} A reference to this vector.
   */
  lerpVectors(v1, v2, alpha) {
    this.x = v1.x + (v2.x - v1.x) * alpha;
    this.y = v1.y + (v2.y - v1.y) * alpha;
    this.z = v1.z + (v2.z - v1.z) * alpha;
    this.w = v1.w + (v2.w - v1.w) * alpha;
    return this;
  }
  /**
   * Returns `true` if this vector is equal with the given one.
   *
   * @param {Vector4} v - The vector to test for equality.
   * @return {boolean} Whether this vector is equal with the given one.
   */
  equals(v) {
    return v.x === this.x && v.y === this.y && v.z === this.z && v.w === this.w;
  }
  /**
   * Sets this vector's x value to be `array[ offset ]`, y value to be `array[ offset + 1 ]`,
   * z value to be `array[ offset + 2 ]`, w value to be `array[ offset + 3 ]`.
   *
   * @param {Array<number>} array - An array holding the vector component values.
   * @param {number} [offset=0] - The offset into the array.
   * @return {Vector4} A reference to this vector.
   */
  fromArray(array, offset = 0) {
    this.x = array[offset];
    this.y = array[offset + 1];
    this.z = array[offset + 2];
    this.w = array[offset + 3];
    return this;
  }
  /**
   * Writes the components of this vector to the given array. If no array is provided,
   * the method returns a new instance.
   *
   * @param {Array<number>} [array=[]] - The target array holding the vector components.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Array<number>} The vector components.
   */
  toArray(array = [], offset = 0) {
    array[offset] = this.x;
    array[offset + 1] = this.y;
    array[offset + 2] = this.z;
    array[offset + 3] = this.w;
    return array;
  }
  /**
   * Sets the components of this vector from the given buffer attribute.
   *
   * @param {BufferAttribute} attribute - The buffer attribute holding vector data.
   * @param {number} index - The index into the attribute.
   * @return {Vector4} A reference to this vector.
   */
  fromBufferAttribute(attribute, index) {
    this.x = attribute.getX(index);
    this.y = attribute.getY(index);
    this.z = attribute.getZ(index);
    this.w = attribute.getW(index);
    return this;
  }
  /**
   * Sets each component of this vector to a pseudo-random value between `0` and
   * `1`, excluding `1`.
   *
   * @return {Vector4} A reference to this vector.
   */
  random() {
    this.x = Math.random();
    this.y = Math.random();
    this.z = Math.random();
    this.w = Math.random();
    return this;
  }
  *[Symbol.iterator]() {
    yield this.x;
    yield this.y;
    yield this.z;
    yield this.w;
  }
};
var Matrix4 = class _Matrix4 {
  static {
    this.prototype.isMatrix4 = true;
  }
  /**
   * Constructs a new 4x4 matrix. The arguments are supposed to be
   * in row-major order. If no arguments are provided, the constructor
   * initializes the matrix as an identity matrix.
   *
   * @param {number} [n11] - 1-1 matrix element.
   * @param {number} [n12] - 1-2 matrix element.
   * @param {number} [n13] - 1-3 matrix element.
   * @param {number} [n14] - 1-4 matrix element.
   * @param {number} [n21] - 2-1 matrix element.
   * @param {number} [n22] - 2-2 matrix element.
   * @param {number} [n23] - 2-3 matrix element.
   * @param {number} [n24] - 2-4 matrix element.
   * @param {number} [n31] - 3-1 matrix element.
   * @param {number} [n32] - 3-2 matrix element.
   * @param {number} [n33] - 3-3 matrix element.
   * @param {number} [n34] - 3-4 matrix element.
   * @param {number} [n41] - 4-1 matrix element.
   * @param {number} [n42] - 4-2 matrix element.
   * @param {number} [n43] - 4-3 matrix element.
   * @param {number} [n44] - 4-4 matrix element.
   */
  constructor(n11, n12, n13, n14, n21, n22, n23, n24, n31, n32, n33, n34, n41, n42, n43, n44) {
    this.elements = [
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1
    ];
    if (n11 !== void 0) {
      this.set(n11, n12, n13, n14, n21, n22, n23, n24, n31, n32, n33, n34, n41, n42, n43, n44);
    }
  }
  /**
   * Sets the elements of the matrix.The arguments are supposed to be
   * in row-major order.
   *
   * @param {number} [n11] - 1-1 matrix element.
   * @param {number} [n12] - 1-2 matrix element.
   * @param {number} [n13] - 1-3 matrix element.
   * @param {number} [n14] - 1-4 matrix element.
   * @param {number} [n21] - 2-1 matrix element.
   * @param {number} [n22] - 2-2 matrix element.
   * @param {number} [n23] - 2-3 matrix element.
   * @param {number} [n24] - 2-4 matrix element.
   * @param {number} [n31] - 3-1 matrix element.
   * @param {number} [n32] - 3-2 matrix element.
   * @param {number} [n33] - 3-3 matrix element.
   * @param {number} [n34] - 3-4 matrix element.
   * @param {number} [n41] - 4-1 matrix element.
   * @param {number} [n42] - 4-2 matrix element.
   * @param {number} [n43] - 4-3 matrix element.
   * @param {number} [n44] - 4-4 matrix element.
   * @return {Matrix4} A reference to this matrix.
   */
  set(n11, n12, n13, n14, n21, n22, n23, n24, n31, n32, n33, n34, n41, n42, n43, n44) {
    const te = this.elements;
    te[0] = n11;
    te[4] = n12;
    te[8] = n13;
    te[12] = n14;
    te[1] = n21;
    te[5] = n22;
    te[9] = n23;
    te[13] = n24;
    te[2] = n31;
    te[6] = n32;
    te[10] = n33;
    te[14] = n34;
    te[3] = n41;
    te[7] = n42;
    te[11] = n43;
    te[15] = n44;
    return this;
  }
  /**
   * Sets this matrix to the 4x4 identity matrix.
   *
   * @return {Matrix4} A reference to this matrix.
   */
  identity() {
    this.set(
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Returns a matrix with copied values from this instance.
   *
   * @return {Matrix4} A clone of this instance.
   */
  clone() {
    return new _Matrix4().fromArray(this.elements);
  }
  /**
   * Copies the values of the given matrix to this instance.
   *
   * @param {Matrix4} m - The matrix to copy.
   * @return {Matrix4} A reference to this matrix.
   */
  copy(m) {
    const te = this.elements;
    const me = m.elements;
    te[0] = me[0];
    te[1] = me[1];
    te[2] = me[2];
    te[3] = me[3];
    te[4] = me[4];
    te[5] = me[5];
    te[6] = me[6];
    te[7] = me[7];
    te[8] = me[8];
    te[9] = me[9];
    te[10] = me[10];
    te[11] = me[11];
    te[12] = me[12];
    te[13] = me[13];
    te[14] = me[14];
    te[15] = me[15];
    return this;
  }
  /**
   * Copies the translation component of the given matrix
   * into this matrix's translation component.
   *
   * @param {Matrix4} m - The matrix to copy the translation component.
   * @return {Matrix4} A reference to this matrix.
   */
  copyPosition(m) {
    const te = this.elements, me = m.elements;
    te[12] = me[12];
    te[13] = me[13];
    te[14] = me[14];
    return this;
  }
  /**
   * Set the upper 3x3 elements of this matrix to the values of given 3x3 matrix.
   *
   * @param {Matrix3} m - The 3x3 matrix.
   * @return {Matrix4} A reference to this matrix.
   */
  setFromMatrix3(m) {
    const me = m.elements;
    this.set(
      me[0],
      me[3],
      me[6],
      0,
      me[1],
      me[4],
      me[7],
      0,
      me[2],
      me[5],
      me[8],
      0,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Extracts the basis vectors of this matrix into the three vectors provided.
   *
   * @param {Vector3} xAxis - The basis's x axis.
   * @param {Vector3} yAxis - The basis's y axis.
   * @param {Vector3} zAxis - The basis's z axis.
   * @return {Matrix4} A reference to this matrix.
   */
  extractBasis(xAxis, yAxis, zAxis) {
    if (this.determinantAffine() === 0) {
      xAxis.set(1, 0, 0);
      yAxis.set(0, 1, 0);
      zAxis.set(0, 0, 1);
      return this;
    }
    xAxis.setFromMatrixColumn(this, 0);
    yAxis.setFromMatrixColumn(this, 1);
    zAxis.setFromMatrixColumn(this, 2);
    return this;
  }
  /**
   * Sets the given basis vectors to this matrix.
   *
   * @param {Vector3} xAxis - The basis's x axis.
   * @param {Vector3} yAxis - The basis's y axis.
   * @param {Vector3} zAxis - The basis's z axis.
   * @return {Matrix4} A reference to this matrix.
   */
  makeBasis(xAxis, yAxis, zAxis) {
    this.set(
      xAxis.x,
      yAxis.x,
      zAxis.x,
      0,
      xAxis.y,
      yAxis.y,
      zAxis.y,
      0,
      xAxis.z,
      yAxis.z,
      zAxis.z,
      0,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Extracts the rotation component of the given matrix
   * into this matrix's rotation component.
   *
   * Note: This method does not support reflection matrices.
   *
   * @param {Matrix4} m - The matrix.
   * @return {Matrix4} A reference to this matrix.
   */
  extractRotation(m) {
    if (m.determinantAffine() === 0) {
      return this.identity();
    }
    const te = this.elements;
    const me = m.elements;
    const scaleX = 1 / _v1$7.setFromMatrixColumn(m, 0).length();
    const scaleY = 1 / _v1$7.setFromMatrixColumn(m, 1).length();
    const scaleZ = 1 / _v1$7.setFromMatrixColumn(m, 2).length();
    te[0] = me[0] * scaleX;
    te[1] = me[1] * scaleX;
    te[2] = me[2] * scaleX;
    te[3] = 0;
    te[4] = me[4] * scaleY;
    te[5] = me[5] * scaleY;
    te[6] = me[6] * scaleY;
    te[7] = 0;
    te[8] = me[8] * scaleZ;
    te[9] = me[9] * scaleZ;
    te[10] = me[10] * scaleZ;
    te[11] = 0;
    te[12] = 0;
    te[13] = 0;
    te[14] = 0;
    te[15] = 1;
    return this;
  }
  /**
   * Sets the rotation component (the upper left 3x3 matrix) of this matrix to
   * the rotation specified by the given Euler angles. The rest of
   * the matrix is set to the identity. Depending on the {@link Euler#order},
   * there are six possible outcomes. See [this page](https://en.wikipedia.org/wiki/Euler_angles#Rotation_matrix)
   * for a complete list.
   *
   * @param {Euler} euler - The Euler angles.
   * @return {Matrix4} A reference to this matrix.
   */
  makeRotationFromEuler(euler) {
    const te = this.elements;
    const x = euler.x, y = euler.y, z = euler.z;
    const a = Math.cos(x), b = Math.sin(x);
    const c = Math.cos(y), d = Math.sin(y);
    const e = Math.cos(z), f = Math.sin(z);
    if (euler.order === "XYZ") {
      const ae = a * e, af = a * f, be = b * e, bf = b * f;
      te[0] = c * e;
      te[4] = -c * f;
      te[8] = d;
      te[1] = af + be * d;
      te[5] = ae - bf * d;
      te[9] = -b * c;
      te[2] = bf - ae * d;
      te[6] = be + af * d;
      te[10] = a * c;
    } else if (euler.order === "YXZ") {
      const ce = c * e, cf = c * f, de = d * e, df = d * f;
      te[0] = ce + df * b;
      te[4] = de * b - cf;
      te[8] = a * d;
      te[1] = a * f;
      te[5] = a * e;
      te[9] = -b;
      te[2] = cf * b - de;
      te[6] = df + ce * b;
      te[10] = a * c;
    } else if (euler.order === "ZXY") {
      const ce = c * e, cf = c * f, de = d * e, df = d * f;
      te[0] = ce - df * b;
      te[4] = -a * f;
      te[8] = de + cf * b;
      te[1] = cf + de * b;
      te[5] = a * e;
      te[9] = df - ce * b;
      te[2] = -a * d;
      te[6] = b;
      te[10] = a * c;
    } else if (euler.order === "ZYX") {
      const ae = a * e, af = a * f, be = b * e, bf = b * f;
      te[0] = c * e;
      te[4] = be * d - af;
      te[8] = ae * d + bf;
      te[1] = c * f;
      te[5] = bf * d + ae;
      te[9] = af * d - be;
      te[2] = -d;
      te[6] = b * c;
      te[10] = a * c;
    } else if (euler.order === "YZX") {
      const ac = a * c, ad = a * d, bc = b * c, bd = b * d;
      te[0] = c * e;
      te[4] = bd - ac * f;
      te[8] = bc * f + ad;
      te[1] = f;
      te[5] = a * e;
      te[9] = -b * e;
      te[2] = -d * e;
      te[6] = ad * f + bc;
      te[10] = ac - bd * f;
    } else if (euler.order === "XZY") {
      const ac = a * c, ad = a * d, bc = b * c, bd = b * d;
      te[0] = c * e;
      te[4] = -f;
      te[8] = d * e;
      te[1] = ac * f + bd;
      te[5] = a * e;
      te[9] = ad * f - bc;
      te[2] = bc * f - ad;
      te[6] = b * e;
      te[10] = bd * f + ac;
    }
    te[3] = 0;
    te[7] = 0;
    te[11] = 0;
    te[12] = 0;
    te[13] = 0;
    te[14] = 0;
    te[15] = 1;
    return this;
  }
  /**
   * Sets the rotation component of this matrix to the rotation specified by
   * the given Quaternion as outlined [here](https://en.wikipedia.org/wiki/Rotation_matrix#Quaternion)
   * The rest of the matrix is set to the identity.
   *
   * @param {Quaternion} q - The Quaternion.
   * @return {Matrix4} A reference to this matrix.
   */
  makeRotationFromQuaternion(q) {
    return this.compose(_zero, q, _one);
  }
  /**
   * Sets the rotation component of the transformation matrix, looking from `eye` towards
   * `target`, and oriented by the up-direction.
   *
   * @param {Vector3} eye - The eye vector.
   * @param {Vector3} target - The target vector.
   * @param {Vector3} up - The up vector.
   * @return {Matrix4} A reference to this matrix.
   */
  lookAt(eye, target, up) {
    const te = this.elements;
    _z.subVectors(eye, target);
    if (_z.lengthSq() === 0) {
      _z.z = 1;
    }
    _z.normalize();
    _x.crossVectors(up, _z);
    if (_x.lengthSq() === 0) {
      if (Math.abs(up.z) === 1) {
        _z.x += 1e-4;
      } else {
        _z.z += 1e-4;
      }
      _z.normalize();
      _x.crossVectors(up, _z);
    }
    _x.normalize();
    _y.crossVectors(_z, _x);
    te[0] = _x.x;
    te[4] = _y.x;
    te[8] = _z.x;
    te[1] = _x.y;
    te[5] = _y.y;
    te[9] = _z.y;
    te[2] = _x.z;
    te[6] = _y.z;
    te[10] = _z.z;
    return this;
  }
  /**
   * Post-multiplies this matrix by the given 4x4 matrix.
   *
   * @param {Matrix4} m - The matrix to multiply with.
   * @return {Matrix4} A reference to this matrix.
   */
  multiply(m) {
    return this.multiplyMatrices(this, m);
  }
  /**
   * Pre-multiplies this matrix by the given 4x4 matrix.
   *
   * @param {Matrix4} m - The matrix to multiply with.
   * @return {Matrix4} A reference to this matrix.
   */
  premultiply(m) {
    return this.multiplyMatrices(m, this);
  }
  /**
   * Multiples the given 4x4 matrices and stores the result
   * in this matrix.
   *
   * @param {Matrix4} a - The first matrix.
   * @param {Matrix4} b - The second matrix.
   * @return {Matrix4} A reference to this matrix.
   */
  multiplyMatrices(a, b) {
    const ae = a.elements;
    const be = b.elements;
    const te = this.elements;
    const a11 = ae[0], a12 = ae[4], a13 = ae[8], a14 = ae[12];
    const a21 = ae[1], a22 = ae[5], a23 = ae[9], a24 = ae[13];
    const a31 = ae[2], a32 = ae[6], a33 = ae[10], a34 = ae[14];
    const a41 = ae[3], a42 = ae[7], a43 = ae[11], a44 = ae[15];
    const b11 = be[0], b12 = be[4], b13 = be[8], b14 = be[12];
    const b21 = be[1], b22 = be[5], b23 = be[9], b24 = be[13];
    const b31 = be[2], b32 = be[6], b33 = be[10], b34 = be[14];
    const b41 = be[3], b42 = be[7], b43 = be[11], b44 = be[15];
    te[0] = a11 * b11 + a12 * b21 + a13 * b31 + a14 * b41;
    te[4] = a11 * b12 + a12 * b22 + a13 * b32 + a14 * b42;
    te[8] = a11 * b13 + a12 * b23 + a13 * b33 + a14 * b43;
    te[12] = a11 * b14 + a12 * b24 + a13 * b34 + a14 * b44;
    te[1] = a21 * b11 + a22 * b21 + a23 * b31 + a24 * b41;
    te[5] = a21 * b12 + a22 * b22 + a23 * b32 + a24 * b42;
    te[9] = a21 * b13 + a22 * b23 + a23 * b33 + a24 * b43;
    te[13] = a21 * b14 + a22 * b24 + a23 * b34 + a24 * b44;
    te[2] = a31 * b11 + a32 * b21 + a33 * b31 + a34 * b41;
    te[6] = a31 * b12 + a32 * b22 + a33 * b32 + a34 * b42;
    te[10] = a31 * b13 + a32 * b23 + a33 * b33 + a34 * b43;
    te[14] = a31 * b14 + a32 * b24 + a33 * b34 + a34 * b44;
    te[3] = a41 * b11 + a42 * b21 + a43 * b31 + a44 * b41;
    te[7] = a41 * b12 + a42 * b22 + a43 * b32 + a44 * b42;
    te[11] = a41 * b13 + a42 * b23 + a43 * b33 + a44 * b43;
    te[15] = a41 * b14 + a42 * b24 + a43 * b34 + a44 * b44;
    return this;
  }
  /**
   * Multiplies every component of the matrix by the given scalar.
   *
   * @param {number} s - The scalar.
   * @return {Matrix4} A reference to this matrix.
   */
  multiplyScalar(s) {
    const te = this.elements;
    te[0] *= s;
    te[4] *= s;
    te[8] *= s;
    te[12] *= s;
    te[1] *= s;
    te[5] *= s;
    te[9] *= s;
    te[13] *= s;
    te[2] *= s;
    te[6] *= s;
    te[10] *= s;
    te[14] *= s;
    te[3] *= s;
    te[7] *= s;
    te[11] *= s;
    te[15] *= s;
    return this;
  }
  /**
   * Computes and returns the determinant of this matrix.
   *
   * @return {number} The determinant.
   */
  determinant() {
    const te = this.elements;
    const n11 = te[0], n12 = te[4], n13 = te[8], n14 = te[12];
    const n21 = te[1], n22 = te[5], n23 = te[9], n24 = te[13];
    const n31 = te[2], n32 = te[6], n33 = te[10], n34 = te[14];
    const n41 = te[3], n42 = te[7], n43 = te[11], n44 = te[15];
    const t11 = n23 * n34 - n24 * n33;
    const t12 = n22 * n34 - n24 * n32;
    const t13 = n22 * n33 - n23 * n32;
    const t21 = n21 * n34 - n24 * n31;
    const t22 = n21 * n33 - n23 * n31;
    const t23 = n21 * n32 - n22 * n31;
    return n11 * (n42 * t11 - n43 * t12 + n44 * t13) - n12 * (n41 * t11 - n43 * t21 + n44 * t22) + n13 * (n41 * t12 - n42 * t21 + n44 * t23) - n14 * (n41 * t13 - n42 * t22 + n43 * t23);
  }
  /**
   * Computes and returns the determinant of the 4x4 matrix, but assumes the
   * matrix is affine, saving some computations.
   *
   * For affine matrices (like an object's world matrix), this value equals the
   * full 4x4 {@link Matrix4#determinant} but is cheaper to compute.
   *
   * Assumes the bottom row is [0, 0, 0, 1].
   *
   * @return {number} The determinant of the matrix.
   */
  determinantAffine() {
    const te = this.elements;
    const n11 = te[0], n12 = te[4], n13 = te[8];
    const n21 = te[1], n22 = te[5], n23 = te[9];
    const n31 = te[2], n32 = te[6], n33 = te[10];
    return n11 * (n22 * n33 - n23 * n32) - n12 * (n21 * n33 - n23 * n31) + n13 * (n21 * n32 - n22 * n31);
  }
  /**
   * Transposes this matrix in place.
   *
   * @return {Matrix4} A reference to this matrix.
   */
  transpose() {
    const te = this.elements;
    let tmp;
    tmp = te[1];
    te[1] = te[4];
    te[4] = tmp;
    tmp = te[2];
    te[2] = te[8];
    te[8] = tmp;
    tmp = te[6];
    te[6] = te[9];
    te[9] = tmp;
    tmp = te[3];
    te[3] = te[12];
    te[12] = tmp;
    tmp = te[7];
    te[7] = te[13];
    te[13] = tmp;
    tmp = te[11];
    te[11] = te[14];
    te[14] = tmp;
    return this;
  }
  /**
   * Sets the position component for this matrix from the given vector,
   * without affecting the rest of the matrix.
   *
   * @param {number|Vector3} x - The x component of the vector or alternatively the vector object.
   * @param {number} y - The y component of the vector.
   * @param {number} z - The z component of the vector.
   * @return {Matrix4} A reference to this matrix.
   */
  setPosition(x, y, z) {
    const te = this.elements;
    if (x.isVector3) {
      te[12] = x.x;
      te[13] = x.y;
      te[14] = x.z;
    } else {
      te[12] = x;
      te[13] = y;
      te[14] = z;
    }
    return this;
  }
  /**
   * Inverts this matrix, using the [analytic method](https://en.wikipedia.org/wiki/Invertible_matrix#Analytic_solution).
   * You can not invert with a determinant of zero. If you attempt this, the method produces
   * a zero matrix instead.
   *
   * @return {Matrix4} A reference to this matrix.
   */
  invert() {
    const te = this.elements, n11 = te[0], n21 = te[1], n31 = te[2], n41 = te[3], n12 = te[4], n22 = te[5], n32 = te[6], n42 = te[7], n13 = te[8], n23 = te[9], n33 = te[10], n43 = te[11], n14 = te[12], n24 = te[13], n34 = te[14], n44 = te[15], t1 = n11 * n22 - n21 * n12, t2 = n11 * n32 - n31 * n12, t3 = n11 * n42 - n41 * n12, t4 = n21 * n32 - n31 * n22, t5 = n21 * n42 - n41 * n22, t6 = n31 * n42 - n41 * n32, t7 = n13 * n24 - n23 * n14, t8 = n13 * n34 - n33 * n14, t9 = n13 * n44 - n43 * n14, t10 = n23 * n34 - n33 * n24, t11 = n23 * n44 - n43 * n24, t12 = n33 * n44 - n43 * n34;
    const det = t1 * t12 - t2 * t11 + t3 * t10 + t4 * t9 - t5 * t8 + t6 * t7;
    if (det === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    const detInv = 1 / det;
    te[0] = (n22 * t12 - n32 * t11 + n42 * t10) * detInv;
    te[1] = (n31 * t11 - n21 * t12 - n41 * t10) * detInv;
    te[2] = (n24 * t6 - n34 * t5 + n44 * t4) * detInv;
    te[3] = (n33 * t5 - n23 * t6 - n43 * t4) * detInv;
    te[4] = (n32 * t9 - n12 * t12 - n42 * t8) * detInv;
    te[5] = (n11 * t12 - n31 * t9 + n41 * t8) * detInv;
    te[6] = (n34 * t3 - n14 * t6 - n44 * t2) * detInv;
    te[7] = (n13 * t6 - n33 * t3 + n43 * t2) * detInv;
    te[8] = (n12 * t11 - n22 * t9 + n42 * t7) * detInv;
    te[9] = (n21 * t9 - n11 * t11 - n41 * t7) * detInv;
    te[10] = (n14 * t5 - n24 * t3 + n44 * t1) * detInv;
    te[11] = (n23 * t3 - n13 * t5 - n43 * t1) * detInv;
    te[12] = (n22 * t8 - n12 * t10 - n32 * t7) * detInv;
    te[13] = (n11 * t10 - n21 * t8 + n31 * t7) * detInv;
    te[14] = (n24 * t2 - n14 * t4 - n34 * t1) * detInv;
    te[15] = (n13 * t4 - n23 * t2 + n33 * t1) * detInv;
    return this;
  }
  /**
   * Scales each of the first three columns of this matrix by the corresponding component of the given vector.
   *
   * @param {Vector3} v - The scale vector.
   * @return {Matrix4} A reference to this matrix.
   */
  scale(v) {
    const te = this.elements;
    const x = v.x, y = v.y, z = v.z;
    te[0] *= x;
    te[4] *= y;
    te[8] *= z;
    te[1] *= x;
    te[5] *= y;
    te[9] *= z;
    te[2] *= x;
    te[6] *= y;
    te[10] *= z;
    te[3] *= x;
    te[7] *= y;
    te[11] *= z;
    return this;
  }
  /**
   * Gets the maximum scale value of the three axes.
   *
   * @return {number} The maximum scale.
   */
  getMaxScaleOnAxis() {
    const te = this.elements;
    const scaleXSq = te[0] * te[0] + te[1] * te[1] + te[2] * te[2];
    const scaleYSq = te[4] * te[4] + te[5] * te[5] + te[6] * te[6];
    const scaleZSq = te[8] * te[8] + te[9] * te[9] + te[10] * te[10];
    return Math.sqrt(Math.max(scaleXSq, scaleYSq, scaleZSq));
  }
  /**
   * Sets this matrix as a translation transform from the given vector.
   *
   * @param {number|Vector3} x - The amount to translate in the X axis or alternatively a translation vector.
   * @param {number} y - The amount to translate in the Y axis.
   * @param {number} z - The amount to translate in the z axis.
   * @return {Matrix4} A reference to this matrix.
   */
  makeTranslation(x, y, z) {
    if (x.isVector3) {
      this.set(
        1,
        0,
        0,
        x.x,
        0,
        1,
        0,
        x.y,
        0,
        0,
        1,
        x.z,
        0,
        0,
        0,
        1
      );
    } else {
      this.set(
        1,
        0,
        0,
        x,
        0,
        1,
        0,
        y,
        0,
        0,
        1,
        z,
        0,
        0,
        0,
        1
      );
    }
    return this;
  }
  /**
   * Sets this matrix as a rotational transformation around the X axis by
   * the given angle.
   *
   * @param {number} theta - The rotation in radians.
   * @return {Matrix4} A reference to this matrix.
   */
  makeRotationX(theta) {
    const c = Math.cos(theta), s = Math.sin(theta);
    this.set(
      1,
      0,
      0,
      0,
      0,
      c,
      -s,
      0,
      0,
      s,
      c,
      0,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Sets this matrix as a rotational transformation around the Y axis by
   * the given angle.
   *
   * @param {number} theta - The rotation in radians.
   * @return {Matrix4} A reference to this matrix.
   */
  makeRotationY(theta) {
    const c = Math.cos(theta), s = Math.sin(theta);
    this.set(
      c,
      0,
      s,
      0,
      0,
      1,
      0,
      0,
      -s,
      0,
      c,
      0,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Sets this matrix as a rotational transformation around the Z axis by
   * the given angle.
   *
   * @param {number} theta - The rotation in radians.
   * @return {Matrix4} A reference to this matrix.
   */
  makeRotationZ(theta) {
    const c = Math.cos(theta), s = Math.sin(theta);
    this.set(
      c,
      -s,
      0,
      0,
      s,
      c,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Sets this matrix as a rotational transformation around the given axis by
   * the given angle.
   *
   * @param {Vector3} axis - The normalized rotation axis.
   * @param {number} angle - The rotation in radians.
   * @return {Matrix4} A reference to this matrix.
   */
  makeRotationAxis(axis, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const t = 1 - c;
    const x = axis.x, y = axis.y, z = axis.z;
    const tx = t * x, ty = t * y;
    this.set(
      tx * x + c,
      tx * y - s * z,
      tx * z + s * y,
      0,
      tx * y + s * z,
      ty * y + c,
      ty * z - s * x,
      0,
      tx * z - s * y,
      ty * z + s * x,
      t * z * z + c,
      0,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Sets this matrix as a scale transformation.
   *
   * @param {number} x - The amount to scale in the X axis.
   * @param {number} y - The amount to scale in the Y axis.
   * @param {number} z - The amount to scale in the Z axis.
   * @return {Matrix4} A reference to this matrix.
   */
  makeScale(x, y, z) {
    this.set(
      x,
      0,
      0,
      0,
      0,
      y,
      0,
      0,
      0,
      0,
      z,
      0,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Sets this matrix as a shear transformation.
   *
   * @param {number} xy - The amount to shear X by Y.
   * @param {number} xz - The amount to shear X by Z.
   * @param {number} yx - The amount to shear Y by X.
   * @param {number} yz - The amount to shear Y by Z.
   * @param {number} zx - The amount to shear Z by X.
   * @param {number} zy - The amount to shear Z by Y.
   * @return {Matrix4} A reference to this matrix.
   */
  makeShear(xy, xz, yx, yz, zx, zy) {
    this.set(
      1,
      yx,
      zx,
      0,
      xy,
      1,
      zy,
      0,
      xz,
      yz,
      1,
      0,
      0,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Sets this matrix to the transformation composed of the given position,
   * rotation (Quaternion) and scale.
   *
   * @param {Vector3} position - The position vector.
   * @param {Quaternion} quaternion - The rotation as a Quaternion.
   * @param {Vector3} scale - The scale vector.
   * @return {Matrix4} A reference to this matrix.
   */
  compose(position, quaternion, scale) {
    const te = this.elements;
    const x = quaternion._x, y = quaternion._y, z = quaternion._z, w = quaternion._w;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    const sx = scale.x, sy = scale.y, sz = scale.z;
    te[0] = (1 - (yy + zz)) * sx;
    te[1] = (xy + wz) * sx;
    te[2] = (xz - wy) * sx;
    te[3] = 0;
    te[4] = (xy - wz) * sy;
    te[5] = (1 - (xx + zz)) * sy;
    te[6] = (yz + wx) * sy;
    te[7] = 0;
    te[8] = (xz + wy) * sz;
    te[9] = (yz - wx) * sz;
    te[10] = (1 - (xx + yy)) * sz;
    te[11] = 0;
    te[12] = position.x;
    te[13] = position.y;
    te[14] = position.z;
    te[15] = 1;
    return this;
  }
  /**
   * Decomposes this matrix into its position, rotation and scale components
   * and provides the result in the given objects.
   *
   * Note: Not all matrices are decomposable in this way. For example, if an
   * object has a non-uniformly scaled parent, then the object's world matrix
   * may not be decomposable, and this method may not be appropriate.
   *
   * @param {Vector3} position - The position vector.
   * @param {Quaternion} quaternion - The rotation as a Quaternion.
   * @param {Vector3} scale - The scale vector.
   * @return {Matrix4} A reference to this matrix.
   */
  decompose(position, quaternion, scale) {
    const te = this.elements;
    position.x = te[12];
    position.y = te[13];
    position.z = te[14];
    const det = this.determinantAffine();
    if (det === 0) {
      scale.set(1, 1, 1);
      quaternion.identity();
      return this;
    }
    let sx = _v1$7.set(te[0], te[1], te[2]).length();
    const sy = _v1$7.set(te[4], te[5], te[6]).length();
    const sz = _v1$7.set(te[8], te[9], te[10]).length();
    if (det < 0) sx = -sx;
    _m1$2.copy(this);
    const invSX = 1 / sx;
    const invSY = 1 / sy;
    const invSZ = 1 / sz;
    _m1$2.elements[0] *= invSX;
    _m1$2.elements[1] *= invSX;
    _m1$2.elements[2] *= invSX;
    _m1$2.elements[4] *= invSY;
    _m1$2.elements[5] *= invSY;
    _m1$2.elements[6] *= invSY;
    _m1$2.elements[8] *= invSZ;
    _m1$2.elements[9] *= invSZ;
    _m1$2.elements[10] *= invSZ;
    quaternion.setFromRotationMatrix(_m1$2);
    scale.x = sx;
    scale.y = sy;
    scale.z = sz;
    return this;
  }
  /**
  	 * Creates a perspective projection matrix. This is used internally by
  	 * {@link PerspectiveCamera#updateProjectionMatrix}.
  
  	 * @param {number} left - Left boundary of the viewing frustum at the near plane.
  	 * @param {number} right - Right boundary of the viewing frustum at the near plane.
  	 * @param {number} top - Top boundary of the viewing frustum at the near plane.
  	 * @param {number} bottom - Bottom boundary of the viewing frustum at the near plane.
  	 * @param {number} near - The distance from the camera to the near plane.
  	 * @param {number} far - The distance from the camera to the far plane.
  	 * @param {(WebGLCoordinateSystem|WebGPUCoordinateSystem)} [coordinateSystem=WebGLCoordinateSystem] - The coordinate system.
  	 * @param {boolean} [reversedDepth=false] - Whether to use a reversed depth.
  	 * @return {Matrix4} A reference to this matrix.
  	 */
  makePerspective(left, right, top, bottom, near, far, coordinateSystem = WebGLCoordinateSystem, reversedDepth = false) {
    const te = this.elements;
    const x = 2 * near / (right - left);
    const y = 2 * near / (top - bottom);
    const a = (right + left) / (right - left);
    const b = (top + bottom) / (top - bottom);
    let c, d;
    if (reversedDepth) {
      c = near / (far - near);
      d = far * near / (far - near);
    } else {
      if (coordinateSystem === WebGLCoordinateSystem) {
        c = -(far + near) / (far - near);
        d = -2 * far * near / (far - near);
      } else if (coordinateSystem === WebGPUCoordinateSystem) {
        c = -far / (far - near);
        d = -far * near / (far - near);
      } else {
        throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: " + coordinateSystem);
      }
    }
    te[0] = x;
    te[4] = 0;
    te[8] = a;
    te[12] = 0;
    te[1] = 0;
    te[5] = y;
    te[9] = b;
    te[13] = 0;
    te[2] = 0;
    te[6] = 0;
    te[10] = c;
    te[14] = d;
    te[3] = 0;
    te[7] = 0;
    te[11] = -1;
    te[15] = 0;
    return this;
  }
  /**
  	 * Creates a orthographic projection matrix. This is used internally by
  	 * {@link OrthographicCamera#updateProjectionMatrix}.
  
  	 * @param {number} left - Left boundary of the viewing frustum at the near plane.
  	 * @param {number} right - Right boundary of the viewing frustum at the near plane.
  	 * @param {number} top - Top boundary of the viewing frustum at the near plane.
  	 * @param {number} bottom - Bottom boundary of the viewing frustum at the near plane.
  	 * @param {number} near - The distance from the camera to the near plane.
  	 * @param {number} far - The distance from the camera to the far plane.
  	 * @param {(WebGLCoordinateSystem|WebGPUCoordinateSystem)} [coordinateSystem=WebGLCoordinateSystem] - The coordinate system.
  	 * @param {boolean} [reversedDepth=false] - Whether to use a reversed depth.
  	 * @return {Matrix4} A reference to this matrix.
  	 */
  makeOrthographic(left, right, top, bottom, near, far, coordinateSystem = WebGLCoordinateSystem, reversedDepth = false) {
    const te = this.elements;
    const x = 2 / (right - left);
    const y = 2 / (top - bottom);
    const a = -(right + left) / (right - left);
    const b = -(top + bottom) / (top - bottom);
    let c, d;
    if (reversedDepth) {
      c = 1 / (far - near);
      d = far / (far - near);
    } else {
      if (coordinateSystem === WebGLCoordinateSystem) {
        c = -2 / (far - near);
        d = -(far + near) / (far - near);
      } else if (coordinateSystem === WebGPUCoordinateSystem) {
        c = -1 / (far - near);
        d = -near / (far - near);
      } else {
        throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: " + coordinateSystem);
      }
    }
    te[0] = x;
    te[4] = 0;
    te[8] = 0;
    te[12] = a;
    te[1] = 0;
    te[5] = y;
    te[9] = 0;
    te[13] = b;
    te[2] = 0;
    te[6] = 0;
    te[10] = c;
    te[14] = d;
    te[3] = 0;
    te[7] = 0;
    te[11] = 0;
    te[15] = 1;
    return this;
  }
  /**
   * Returns `true` if this matrix is equal with the given one.
   *
   * @param {Matrix4} matrix - The matrix to test for equality.
   * @return {boolean} Whether this matrix is equal with the given one.
   */
  equals(matrix) {
    const te = this.elements;
    const me = matrix.elements;
    for (let i = 0; i < 16; i++) {
      if (te[i] !== me[i]) return false;
    }
    return true;
  }
  /**
   * Sets the elements of the matrix from the given array.
   *
   * @param {Array<number>} array - The matrix elements in column-major order.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Matrix4} A reference to this matrix.
   */
  fromArray(array, offset = 0) {
    for (let i = 0; i < 16; i++) {
      this.elements[i] = array[i + offset];
    }
    return this;
  }
  /**
   * Writes the elements of this matrix to the given array. If no array is provided,
   * the method returns a new instance.
   *
   * @param {Array<number>} [array=[]] - The target array holding the matrix elements in column-major order.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Array<number>} The matrix elements in column-major order.
   */
  toArray(array = [], offset = 0) {
    const te = this.elements;
    array[offset] = te[0];
    array[offset + 1] = te[1];
    array[offset + 2] = te[2];
    array[offset + 3] = te[3];
    array[offset + 4] = te[4];
    array[offset + 5] = te[5];
    array[offset + 6] = te[6];
    array[offset + 7] = te[7];
    array[offset + 8] = te[8];
    array[offset + 9] = te[9];
    array[offset + 10] = te[10];
    array[offset + 11] = te[11];
    array[offset + 12] = te[12];
    array[offset + 13] = te[13];
    array[offset + 14] = te[14];
    array[offset + 15] = te[15];
    return array;
  }
};
var _v1$7 = /* @__PURE__ */ new Vector3();
var _m1$2 = /* @__PURE__ */ new Matrix4();
var _zero = /* @__PURE__ */ new Vector3(0, 0, 0);
var _one = /* @__PURE__ */ new Vector3(1, 1, 1);
var _x = /* @__PURE__ */ new Vector3();
var _y = /* @__PURE__ */ new Vector3();
var _z = /* @__PURE__ */ new Vector3();
var _matrix$2 = /* @__PURE__ */ new Matrix4();
var _quaternion$4 = /* @__PURE__ */ new Quaternion();
var Euler = class _Euler {
  /**
   * Constructs a new euler instance.
   *
   * @param {number} [x=0] - The angle of the x axis in radians.
   * @param {number} [y=0] - The angle of the y axis in radians.
   * @param {number} [z=0] - The angle of the z axis in radians.
   * @param {string} [order=Euler.DEFAULT_ORDER] - A string representing the order that the rotations are applied.
   */
  constructor(x = 0, y = 0, z = 0, order = _Euler.DEFAULT_ORDER) {
    this.isEuler = true;
    this._x = x;
    this._y = y;
    this._z = z;
    this._order = order;
  }
  /**
   * The angle of the x axis in radians.
   *
   * @type {number}
   * @default 0
   */
  get x() {
    return this._x;
  }
  set x(value) {
    this._x = value;
    this._onChangeCallback();
  }
  /**
   * The angle of the y axis in radians.
   *
   * @type {number}
   * @default 0
   */
  get y() {
    return this._y;
  }
  set y(value) {
    this._y = value;
    this._onChangeCallback();
  }
  /**
   * The angle of the z axis in radians.
   *
   * @type {number}
   * @default 0
   */
  get z() {
    return this._z;
  }
  set z(value) {
    this._z = value;
    this._onChangeCallback();
  }
  /**
   * A string representing the order that the rotations are applied.
   *
   * @type {string}
   * @default 'XYZ'
   */
  get order() {
    return this._order;
  }
  set order(value) {
    this._order = value;
    this._onChangeCallback();
  }
  /**
   * Sets the Euler components.
   *
   * @param {number} x - The angle of the x axis in radians.
   * @param {number} y - The angle of the y axis in radians.
   * @param {number} z - The angle of the z axis in radians.
   * @param {string} [order] - A string representing the order that the rotations are applied.
   * @return {Euler} A reference to this Euler instance.
   */
  set(x, y, z, order = this._order) {
    this._x = x;
    this._y = y;
    this._z = z;
    this._order = order;
    this._onChangeCallback();
    return this;
  }
  /**
   * Returns a new Euler instance with copied values from this instance.
   *
   * @return {Euler} A clone of this instance.
   */
  clone() {
    return new this.constructor(this._x, this._y, this._z, this._order);
  }
  /**
   * Copies the values of the given Euler instance to this instance.
   *
   * @param {Euler} euler - The Euler instance to copy.
   * @return {Euler} A reference to this Euler instance.
   */
  copy(euler) {
    this._x = euler._x;
    this._y = euler._y;
    this._z = euler._z;
    this._order = euler._order;
    this._onChangeCallback();
    return this;
  }
  /**
   * Sets the angles of this Euler instance from a pure rotation matrix.
   *
   * @param {Matrix4} m - A 4x4 matrix of which the upper 3x3 of matrix is a pure rotation matrix (i.e. unscaled).
   * @param {string} [order] - A string representing the order that the rotations are applied.
   * @param {boolean} [update=true] - Whether the internal `onChange` callback should be executed or not.
   * @return {Euler} A reference to this Euler instance.
   */
  setFromRotationMatrix(m, order = this._order, update = true) {
    const te = m.elements;
    const m11 = te[0], m12 = te[4], m13 = te[8];
    const m21 = te[1], m22 = te[5], m23 = te[9];
    const m31 = te[2], m32 = te[6], m33 = te[10];
    switch (order) {
      case "XYZ":
        this._y = Math.asin(clamp(m13, -1, 1));
        if (Math.abs(m13) < 0.9999999) {
          this._x = Math.atan2(-m23, m33);
          this._z = Math.atan2(-m12, m11);
        } else {
          this._x = Math.atan2(m32, m22);
          this._z = 0;
        }
        break;
      case "YXZ":
        this._x = Math.asin(-clamp(m23, -1, 1));
        if (Math.abs(m23) < 0.9999999) {
          this._y = Math.atan2(m13, m33);
          this._z = Math.atan2(m21, m22);
        } else {
          this._y = Math.atan2(-m31, m11);
          this._z = 0;
        }
        break;
      case "ZXY":
        this._x = Math.asin(clamp(m32, -1, 1));
        if (Math.abs(m32) < 0.9999999) {
          this._y = Math.atan2(-m31, m33);
          this._z = Math.atan2(-m12, m22);
        } else {
          this._y = 0;
          this._z = Math.atan2(m21, m11);
        }
        break;
      case "ZYX":
        this._y = Math.asin(-clamp(m31, -1, 1));
        if (Math.abs(m31) < 0.9999999) {
          this._x = Math.atan2(m32, m33);
          this._z = Math.atan2(m21, m11);
        } else {
          this._x = 0;
          this._z = Math.atan2(-m12, m22);
        }
        break;
      case "YZX":
        this._z = Math.asin(clamp(m21, -1, 1));
        if (Math.abs(m21) < 0.9999999) {
          this._x = Math.atan2(-m23, m22);
          this._y = Math.atan2(-m31, m11);
        } else {
          this._x = 0;
          this._y = Math.atan2(m13, m33);
        }
        break;
      case "XZY":
        this._z = Math.asin(-clamp(m12, -1, 1));
        if (Math.abs(m12) < 0.9999999) {
          this._x = Math.atan2(m32, m22);
          this._y = Math.atan2(m13, m11);
        } else {
          this._x = Math.atan2(-m23, m33);
          this._y = 0;
        }
        break;
      default:
        warn("Euler: .setFromRotationMatrix() encountered an unknown order: " + order);
    }
    this._order = order;
    if (update === true) this._onChangeCallback();
    return this;
  }
  /**
   * Sets the angles of this Euler instance from a normalized quaternion.
   *
   * @param {Quaternion} q - A normalized Quaternion.
   * @param {string} [order] - A string representing the order that the rotations are applied.
   * @param {boolean} [update=true] - Whether the internal `onChange` callback should be executed or not.
   * @return {Euler} A reference to this Euler instance.
   */
  setFromQuaternion(q, order, update) {
    _matrix$2.makeRotationFromQuaternion(q);
    return this.setFromRotationMatrix(_matrix$2, order, update);
  }
  /**
   * Sets the angles of this Euler instance from the given vector.
   *
   * @param {Vector3} v - The vector.
   * @param {string} [order] - A string representing the order that the rotations are applied.
   * @return {Euler} A reference to this Euler instance.
   */
  setFromVector3(v, order = this._order) {
    return this.set(v.x, v.y, v.z, order);
  }
  /**
   * Resets the euler angle with a new order by creating a quaternion from this
   * euler angle and then setting this euler angle with the quaternion and the
   * new order.
   *
   * Warning: This discards revolution information.
   *
   * @param {string} [newOrder] - A string representing the new order that the rotations are applied.
   * @return {Euler} A reference to this Euler instance.
   */
  reorder(newOrder) {
    _quaternion$4.setFromEuler(this);
    return this.setFromQuaternion(_quaternion$4, newOrder);
  }
  /**
   * Returns `true` if this Euler instance is equal with the given one.
   *
   * @param {Euler} euler - The Euler instance to test for equality.
   * @return {boolean} Whether this Euler instance is equal with the given one.
   */
  equals(euler) {
    return euler._x === this._x && euler._y === this._y && euler._z === this._z && euler._order === this._order;
  }
  /**
   * Sets this Euler instance's components to values from the given array. The first three
   * entries of the array are assign to the x,y and z components. An optional fourth entry
   * defines the Euler order.
   *
   * @param {Array<number,number,number,?string>} array - An array holding the Euler component values.
   * @return {Euler} A reference to this Euler instance.
   */
  fromArray(array) {
    this._x = array[0];
    this._y = array[1];
    this._z = array[2];
    if (array[3] !== void 0) this._order = array[3];
    this._onChangeCallback();
    return this;
  }
  /**
   * Writes the components of this Euler instance to the given array. If no array is provided,
   * the method returns a new instance.
   *
   * @param {Array<number,number,number,string>} [array=[]] - The target array holding the Euler components.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Array<number,number,number,string>} The Euler components.
   */
  toArray(array = [], offset = 0) {
    array[offset] = this._x;
    array[offset + 1] = this._y;
    array[offset + 2] = this._z;
    array[offset + 3] = this._order;
    return array;
  }
  _onChange(callback) {
    this._onChangeCallback = callback;
    return this;
  }
  _onChangeCallback() {
  }
  *[Symbol.iterator]() {
    yield this._x;
    yield this._y;
    yield this._z;
    yield this._order;
  }
};
Euler.DEFAULT_ORDER = "XYZ";
var Layers = class {
  /**
   * Constructs a new layers instance, with membership
   * initially set to layer `0`.
   */
  constructor() {
    this.mask = 1 | 0;
  }
  /**
   * Sets membership to the given layer, and remove membership all other layers.
   *
   * @param {number} layer - The layer to set.
   */
  set(layer) {
    this.mask = (1 << layer | 0) >>> 0;
  }
  /**
   * Adds membership of the given layer.
   *
   * @param {number} layer - The layer to enable.
   */
  enable(layer) {
    this.mask |= 1 << layer | 0;
  }
  /**
   * Adds membership to all layers.
   */
  enableAll() {
    this.mask = 4294967295 | 0;
  }
  /**
   * Toggles the membership of the given layer.
   *
   * @param {number} layer - The layer to toggle.
   */
  toggle(layer) {
    this.mask ^= 1 << layer | 0;
  }
  /**
   * Removes membership of the given layer.
   *
   * @param {number} layer - The layer to enable.
   */
  disable(layer) {
    this.mask &= ~(1 << layer | 0);
  }
  /**
   * Removes the membership from all layers.
   */
  disableAll() {
    this.mask = 0;
  }
  /**
   * Returns `true` if this and the given layers object have at least one
   * layer in common.
   *
   * @param {Layers} layers - The layers to test.
   * @return {boolean } Whether this and the given layers object have at least one layer in common or not.
   */
  test(layers) {
    return (this.mask & layers.mask) !== 0;
  }
  /**
   * Returns `true` if the given layer is enabled.
   *
   * @param {number} layer - The layer to test.
   * @return {boolean } Whether the given layer is enabled or not.
   */
  isEnabled(layer) {
    return (this.mask & (1 << layer | 0)) !== 0;
  }
};
var _object3DId = 0;
var _v1$6 = /* @__PURE__ */ new Vector3();
var _q1 = /* @__PURE__ */ new Quaternion();
var _m1$1 = /* @__PURE__ */ new Matrix4();
var _target = /* @__PURE__ */ new Vector3();
var _position$4 = /* @__PURE__ */ new Vector3();
var _scale$3 = /* @__PURE__ */ new Vector3();
var _quaternion$3 = /* @__PURE__ */ new Quaternion();
var _xAxis = /* @__PURE__ */ new Vector3(1, 0, 0);
var _yAxis = /* @__PURE__ */ new Vector3(0, 1, 0);
var _zAxis = /* @__PURE__ */ new Vector3(0, 0, 1);
var _addedEvent = { type: "added" };
var _removedEvent = { type: "removed" };
var _childaddedEvent = { type: "childadded", child: null };
var _childremovedEvent = { type: "childremoved", child: null };
var Object3D = class _Object3D extends EventDispatcher {
  /**
   * Constructs a new 3D object.
   */
  constructor() {
    super();
    this.isObject3D = true;
    Object.defineProperty(this, "id", { value: _object3DId++ });
    this.uuid = generateUUID();
    this.name = "";
    this.type = "Object3D";
    this.parent = null;
    this.children = [];
    this.up = _Object3D.DEFAULT_UP.clone();
    const position = new Vector3();
    const rotation = new Euler();
    const quaternion = new Quaternion();
    const scale = new Vector3(1, 1, 1);
    function onRotationChange() {
      quaternion.setFromEuler(rotation, false);
    }
    function onQuaternionChange() {
      rotation.setFromQuaternion(quaternion, void 0, false);
    }
    rotation._onChange(onRotationChange);
    quaternion._onChange(onQuaternionChange);
    Object.defineProperties(this, {
      /**
       * Represents the object's local position.
       *
       * @name Object3D#position
       * @type {Vector3}
       * @default (0,0,0)
       */
      position: {
        configurable: true,
        enumerable: true,
        value: position
      },
      /**
       * Represents the object's local rotation as Euler angles, in radians.
       *
       * @name Object3D#rotation
       * @type {Euler}
       * @default (0,0,0)
       */
      rotation: {
        configurable: true,
        enumerable: true,
        value: rotation
      },
      /**
       * Represents the object's local rotation as Quaternions.
       *
       * @name Object3D#quaternion
       * @type {Quaternion}
       */
      quaternion: {
        configurable: true,
        enumerable: true,
        value: quaternion
      },
      /**
       * Represents the object's local scale.
       *
       * @name Object3D#scale
       * @type {Vector3}
       * @default (1,1,1)
       */
      scale: {
        configurable: true,
        enumerable: true,
        value: scale
      },
      /**
       * Represents the object's model-view matrix.
       *
       * @name Object3D#modelViewMatrix
       * @type {Matrix4}
       */
      modelViewMatrix: {
        value: new Matrix4()
      },
      /**
       * Represents the object's normal matrix.
       *
       * @name Object3D#normalMatrix
       * @type {Matrix3}
       */
      normalMatrix: {
        value: new Matrix3()
      }
    });
    this.matrix = new Matrix4();
    this.matrixWorld = new Matrix4();
    this.matrixAutoUpdate = _Object3D.DEFAULT_MATRIX_AUTO_UPDATE;
    this.matrixWorldAutoUpdate = _Object3D.DEFAULT_MATRIX_WORLD_AUTO_UPDATE;
    this.matrixWorldNeedsUpdate = false;
    this.layers = new Layers();
    this.visible = true;
    this.castShadow = false;
    this.receiveShadow = false;
    this.frustumCulled = true;
    this.renderOrder = 0;
    this.animations = [];
    this.customDepthMaterial = void 0;
    this.customDistanceMaterial = void 0;
    this.static = false;
    this.userData = {};
    this.pivot = null;
  }
  /**
   * A callback that is executed immediately before a 3D object is rendered to a shadow map.
   *
   * @param {Renderer|WebGLRenderer} renderer - The renderer.
   * @param {Object3D} object - The 3D object.
   * @param {Camera} camera - The camera that is used to render the scene.
   * @param {Camera} shadowCamera - The shadow camera.
   * @param {BufferGeometry} geometry - The 3D object's geometry.
   * @param {Material} depthMaterial - The depth material.
   * @param {Object} group - The geometry group data.
   */
  onBeforeShadow() {
  }
  /**
   * A callback that is executed immediately after a 3D object is rendered to a shadow map.
   *
   * @param {Renderer|WebGLRenderer} renderer - The renderer.
   * @param {Object3D} object - The 3D object.
   * @param {Camera} camera - The camera that is used to render the scene.
   * @param {Camera} shadowCamera - The shadow camera.
   * @param {BufferGeometry} geometry - The 3D object's geometry.
   * @param {Material} depthMaterial - The depth material.
   * @param {Object} group - The geometry group data.
   */
  onAfterShadow() {
  }
  /**
   * A callback that is executed immediately before a 3D object is rendered.
   *
   * @param {Renderer|WebGLRenderer} renderer - The renderer.
   * @param {Object3D} scene - The scene.
   * @param {Camera} camera - The camera that is used to render the scene.
   * @param {BufferGeometry} geometry - The 3D object's geometry.
   * @param {Material} material - The 3D object's material.
   * @param {Object} group - The geometry group data.
   */
  onBeforeRender() {
  }
  /**
   * A callback that is executed immediately after a 3D object is rendered.
   *
   * @param {Renderer|WebGLRenderer} renderer - The renderer.
   * @param {Object3D} scene - The scene.
   * @param {Camera} camera - The camera that is used to render the scene.
   * @param {BufferGeometry} geometry - The 3D object's geometry.
   * @param {Material} material - The 3D object's material.
   * @param {Object} group - The geometry group data.
   */
  onAfterRender() {
  }
  /**
   * Applies the given transformation matrix to the object and updates the object's position,
   * rotation and scale.
   *
   * @param {Matrix4} matrix - The transformation matrix.
   */
  applyMatrix4(matrix) {
    if (this.matrixAutoUpdate) this.updateMatrix();
    this.matrix.premultiply(matrix);
    this.matrix.decompose(this.position, this.quaternion, this.scale);
    if (this.pivot !== null) {
      this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot);
    }
  }
  /**
   * Applies a rotation represented by given the quaternion to the 3D object.
   *
   * @param {Quaternion} q - The quaternion.
   * @return {Object3D} A reference to this instance.
   */
  applyQuaternion(q) {
    this.quaternion.premultiply(q);
    return this;
  }
  /**
   * Sets the given rotation represented as an axis/angle couple to the 3D object.
   *
   * @param {Vector3} axis - The (normalized) axis vector.
   * @param {number} angle - The angle in radians.
   */
  setRotationFromAxisAngle(axis, angle) {
    this.quaternion.setFromAxisAngle(axis, angle);
  }
  /**
   * Sets the given rotation represented as Euler angles to the 3D object.
   *
   * @param {Euler} euler - The Euler angles.
   */
  setRotationFromEuler(euler) {
    this.quaternion.setFromEuler(euler, true);
  }
  /**
   * Sets the given rotation represented as rotation matrix to the 3D object.
   *
   * @param {Matrix4} m - Although a 4x4 matrix is expected, the upper 3x3 portion must be
   * a pure rotation matrix (i.e, unscaled).
   */
  setRotationFromMatrix(m) {
    this.quaternion.setFromRotationMatrix(m);
  }
  /**
   * Sets the given rotation represented as a Quaternion to the 3D object.
   *
   * @param {Quaternion} q - The Quaternion
   */
  setRotationFromQuaternion(q) {
    this.quaternion.copy(q);
  }
  /**
   * Rotates the 3D object along an axis in local space.
   *
   * @param {Vector3} axis - The (normalized) axis vector.
   * @param {number} angle - The angle in radians.
   * @return {Object3D} A reference to this instance.
   */
  rotateOnAxis(axis, angle) {
    _q1.setFromAxisAngle(axis, angle);
    this.quaternion.multiply(_q1);
    return this;
  }
  /**
   * Rotates the 3D object along an axis in world space.
   *
   * @param {Vector3} axis - The (normalized) axis vector.
   * @param {number} angle - The angle in radians.
   * @return {Object3D} A reference to this instance.
   */
  rotateOnWorldAxis(axis, angle) {
    _q1.setFromAxisAngle(axis, angle);
    this.quaternion.premultiply(_q1);
    return this;
  }
  /**
   * Rotates the 3D object around its X axis in local space.
   *
   * @param {number} angle - The angle in radians.
   * @return {Object3D} A reference to this instance.
   */
  rotateX(angle) {
    return this.rotateOnAxis(_xAxis, angle);
  }
  /**
   * Rotates the 3D object around its Y axis in local space.
   *
   * @param {number} angle - The angle in radians.
   * @return {Object3D} A reference to this instance.
   */
  rotateY(angle) {
    return this.rotateOnAxis(_yAxis, angle);
  }
  /**
   * Rotates the 3D object around its Z axis in local space.
   *
   * @param {number} angle - The angle in radians.
   * @return {Object3D} A reference to this instance.
   */
  rotateZ(angle) {
    return this.rotateOnAxis(_zAxis, angle);
  }
  /**
   * Translate the 3D object by a distance along the given axis in local space.
   *
   * @param {Vector3} axis - The (normalized) axis vector.
   * @param {number} distance - The distance in world units.
   * @return {Object3D} A reference to this instance.
   */
  translateOnAxis(axis, distance) {
    _v1$6.copy(axis).applyQuaternion(this.quaternion);
    this.position.add(_v1$6.multiplyScalar(distance));
    return this;
  }
  /**
   * Translate the 3D object by a distance along its X-axis in local space.
   *
   * @param {number} distance - The distance in world units.
   * @return {Object3D} A reference to this instance.
   */
  translateX(distance) {
    return this.translateOnAxis(_xAxis, distance);
  }
  /**
   * Translate the 3D object by a distance along its Y-axis in local space.
   *
   * @param {number} distance - The distance in world units.
   * @return {Object3D} A reference to this instance.
   */
  translateY(distance) {
    return this.translateOnAxis(_yAxis, distance);
  }
  /**
   * Translate the 3D object by a distance along its Z-axis in local space.
   *
   * @param {number} distance - The distance in world units.
   * @return {Object3D} A reference to this instance.
   */
  translateZ(distance) {
    return this.translateOnAxis(_zAxis, distance);
  }
  /**
   * Converts the given vector from this 3D object's local space to world space.
   *
   * @param {Vector3} vector - The vector to convert.
   * @return {Vector3} The converted vector.
   */
  localToWorld(vector) {
    this.updateWorldMatrix(true, false);
    return vector.applyMatrix4(this.matrixWorld);
  }
  /**
   * Converts the given vector from this 3D object's world space to local space.
   *
   * @param {Vector3} vector - The vector to convert.
   * @return {Vector3} The converted vector.
   */
  worldToLocal(vector) {
    this.updateWorldMatrix(true, false);
    return vector.applyMatrix4(_m1$1.copy(this.matrixWorld).invert());
  }
  /**
   * Rotates the object to face a point in world space.
   *
   * This method does not support objects having non-uniformly-scaled parent(s).
   *
   * @param {number|Vector3} x - The x coordinate in world space. Alternatively, a vector representing a position in world space
   * @param {number} [y] - The y coordinate in world space.
   * @param {number} [z] - The z coordinate in world space.
   */
  lookAt(x, y, z) {
    if (x.isVector3) {
      _target.copy(x);
    } else {
      _target.set(x, y, z);
    }
    const parent = this.parent;
    this.updateWorldMatrix(true, false);
    _position$4.setFromMatrixPosition(this.matrixWorld);
    if (this.isCamera || this.isLight) {
      _m1$1.lookAt(_position$4, _target, this.up);
    } else {
      _m1$1.lookAt(_target, _position$4, this.up);
    }
    this.quaternion.setFromRotationMatrix(_m1$1);
    if (parent) {
      _m1$1.extractRotation(parent.matrixWorld);
      _q1.setFromRotationMatrix(_m1$1);
      this.quaternion.premultiply(_q1.invert());
    }
  }
  /**
   * Adds the given 3D object as a child to this 3D object. An arbitrary number of
   * objects may be added. Any current parent on an object passed in here will be
   * removed, since an object can have at most one parent.
   *
   * @fires Object3D#added
   * @fires Object3D#childadded
   * @param {Object3D} object - The 3D object to add.
   * @return {Object3D} A reference to this instance.
   */
  add(object) {
    if (arguments.length > 1) {
      for (let i = 0; i < arguments.length; i++) {
        this.add(arguments[i]);
      }
      return this;
    }
    if (object === this) {
      error("Object3D.add: object can't be added as a child of itself.", object);
      return this;
    }
    if (object && object.isObject3D) {
      object.removeFromParent();
      object.parent = this;
      this.children.push(object);
      object.dispatchEvent(_addedEvent);
      _childaddedEvent.child = object;
      this.dispatchEvent(_childaddedEvent);
      _childaddedEvent.child = null;
    } else {
      error("Object3D.add: object not an instance of THREE.Object3D.", object);
    }
    return this;
  }
  /**
   * Removes the given 3D object as child from this 3D object.
   * An arbitrary number of objects may be removed.
   *
   * @fires Object3D#removed
   * @fires Object3D#childremoved
   * @param {Object3D} object - The 3D object to remove.
   * @return {Object3D} A reference to this instance.
   */
  remove(object) {
    if (arguments.length > 1) {
      for (let i = 0; i < arguments.length; i++) {
        this.remove(arguments[i]);
      }
      return this;
    }
    const index = this.children.indexOf(object);
    if (index !== -1) {
      object.parent = null;
      this.children.splice(index, 1);
      object.dispatchEvent(_removedEvent);
      _childremovedEvent.child = object;
      this.dispatchEvent(_childremovedEvent);
      _childremovedEvent.child = null;
    }
    return this;
  }
  /**
   * Removes this 3D object from its current parent.
   *
   * @fires Object3D#removed
   * @fires Object3D#childremoved
   * @return {Object3D} A reference to this instance.
   */
  removeFromParent() {
    const parent = this.parent;
    if (parent !== null) {
      parent.remove(this);
    }
    return this;
  }
  /**
   * Removes all child objects.
   *
   * @fires Object3D#removed
   * @fires Object3D#childremoved
   * @return {Object3D} A reference to this instance.
   */
  clear() {
    return this.remove(...this.children);
  }
  /**
   * Adds the given 3D object as a child of this 3D object, while maintaining the object's world
   * transform. This method does not support scene graphs having non-uniformly-scaled nodes(s).
   *
   * @fires Object3D#added
   * @fires Object3D#childadded
   * @param {Object3D} object - The 3D object to attach.
   * @return {Object3D} A reference to this instance.
   */
  attach(object) {
    this.updateWorldMatrix(true, false);
    _m1$1.copy(this.matrixWorld).invert();
    if (object.parent !== null) {
      object.parent.updateWorldMatrix(true, false);
      _m1$1.multiply(object.parent.matrixWorld);
    }
    object.applyMatrix4(_m1$1);
    object.removeFromParent();
    object.parent = this;
    this.children.push(object);
    object.updateWorldMatrix(false, true);
    object.dispatchEvent(_addedEvent);
    _childaddedEvent.child = object;
    this.dispatchEvent(_childaddedEvent);
    _childaddedEvent.child = null;
    return this;
  }
  /**
   * Searches through the 3D object and its children, starting with the 3D object
   * itself, and returns the first with a matching ID.
   *
   * @param {number} id - The id.
   * @return {Object3D|undefined} The found 3D object. Returns `undefined` if no 3D object has been found.
   */
  getObjectById(id) {
    return this.getObjectByProperty("id", id);
  }
  /**
   * Searches through the 3D object and its children, starting with the 3D object
   * itself, and returns the first with a matching name.
   *
   * @param {string} name - The name.
   * @return {Object3D|undefined} The found 3D object. Returns `undefined` if no 3D object has been found.
   */
  getObjectByName(name) {
    return this.getObjectByProperty("name", name);
  }
  /**
   * Searches through the 3D object and its children, starting with the 3D object
   * itself, and returns the first with a matching property value.
   *
   * @param {string} name - The name of the property.
   * @param {any} value - The value.
   * @return {Object3D|undefined} The found 3D object. Returns `undefined` if no 3D object has been found.
   */
  getObjectByProperty(name, value) {
    if (this[name] === value) return this;
    for (let i = 0, l = this.children.length; i < l; i++) {
      const child = this.children[i];
      const object = child.getObjectByProperty(name, value);
      if (object !== void 0) {
        return object;
      }
    }
    return void 0;
  }
  /**
   * Searches through the 3D object and its children, starting with the 3D object
   * itself, and returns all 3D objects with a matching property value.
   *
   * @param {string} name - The name of the property.
   * @param {any} value - The value.
   * @param {Array<Object3D>} result - The method stores the result in this array.
   * @return {Array<Object3D>} The found 3D objects.
   */
  getObjectsByProperty(name, value, result = []) {
    if (this[name] === value) result.push(this);
    const children = this.children;
    for (let i = 0, l = children.length; i < l; i++) {
      children[i].getObjectsByProperty(name, value, result);
    }
    return result;
  }
  /**
   * Returns a vector representing the position of the 3D object in world space.
   *
   * @param {Vector3} target - The target vector the result is stored to.
   * @return {Vector3} The 3D object's position in world space.
   */
  getWorldPosition(target) {
    this.updateWorldMatrix(true, false);
    return target.setFromMatrixPosition(this.matrixWorld);
  }
  /**
   * Returns a Quaternion representing the position of the 3D object in world space.
   *
   * @param {Quaternion} target - The target Quaternion the result is stored to.
   * @return {Quaternion} The 3D object's rotation in world space.
   */
  getWorldQuaternion(target) {
    this.updateWorldMatrix(true, false);
    this.matrixWorld.decompose(_position$4, target, _scale$3);
    return target;
  }
  /**
   * Returns a vector representing the scale of the 3D object in world space.
   *
   * @param {Vector3} target - The target vector the result is stored to.
   * @return {Vector3} The 3D object's scale in world space.
   */
  getWorldScale(target) {
    this.updateWorldMatrix(true, false);
    this.matrixWorld.decompose(_position$4, _quaternion$3, target);
    return target;
  }
  /**
   * Returns a vector representing the ("look") direction of the 3D object in world space.
   *
   * @param {Vector3} target - The target vector the result is stored to.
   * @return {Vector3} The 3D object's direction in world space.
   */
  getWorldDirection(target) {
    this.updateWorldMatrix(true, false);
    const e = this.matrixWorld.elements;
    return target.set(e[8], e[9], e[10]).normalize();
  }
  /**
   * Abstract method to get intersections between a casted ray and this
   * 3D object. Renderable 3D objects such as {@link Mesh}, {@link Line} or {@link Points}
   * implement this method in order to use raycasting.
   *
   * @abstract
   * @param {Raycaster} raycaster - The raycaster.
   * @param {Array<Object>} intersects - An array holding the result of the method.
   */
  raycast() {
  }
  /**
   * Returns `true` if this 3D object intersects the given frustum. Renderable 3D objects
   * such as {@link Mesh}, {@link Line} or {@link Points} override this method in order
   * to use frustum culling. The default implementation always returns `true`.
   *
   * @param {Frustum|FrustumArray} frustum - The frustum to test.
   * @return {boolean} Whether this 3D object intersects the given frustum or not.
   */
  intersectsFrustum() {
    return true;
  }
  /**
   * Executes the callback on this 3D object and all descendants.
   *
   * Note: Modifying the scene graph inside the callback is discouraged.
   *
   * @param {Function} callback - A callback function that allows to process the current 3D object.
   */
  traverse(callback) {
    callback(this);
    const children = this.children;
    for (let i = 0, l = children.length; i < l; i++) {
      children[i].traverse(callback);
    }
  }
  /**
   * Like {@link Object3D#traverse}, but the callback will only be executed for visible 3D objects.
   * Descendants of invisible 3D objects are not traversed.
   *
   * Note: Modifying the scene graph inside the callback is discouraged.
   *
   * @param {Function} callback - A callback function that allows to process the current 3D object.
   */
  traverseVisible(callback) {
    if (this.visible === false) return;
    callback(this);
    const children = this.children;
    for (let i = 0, l = children.length; i < l; i++) {
      children[i].traverseVisible(callback);
    }
  }
  /**
   * Like {@link Object3D#traverse}, but the callback will only be executed for all ancestors.
   *
   * Note: Modifying the scene graph inside the callback is discouraged.
   *
   * @param {Function} callback - A callback function that allows to process the current 3D object.
   */
  traverseAncestors(callback) {
    const parent = this.parent;
    if (parent !== null) {
      callback(parent);
      parent.traverseAncestors(callback);
    }
  }
  /**
   * Updates the transformation matrix in local space by computing it from the current
   * position, rotation and scale values.
   */
  updateMatrix() {
    this.matrix.compose(this.position, this.quaternion, this.scale);
    const pivot = this.pivot;
    if (pivot !== null) {
      const px = pivot.x, py = pivot.y, pz = pivot.z;
      const te = this.matrix.elements;
      te[12] += px - te[0] * px - te[4] * py - te[8] * pz;
      te[13] += py - te[1] * px - te[5] * py - te[9] * pz;
      te[14] += pz - te[2] * px - te[6] * py - te[10] * pz;
    }
    this.matrixWorldNeedsUpdate = true;
  }
  /**
   * Updates the transformation matrix in world space of this 3D objects and its descendants.
   *
   * To ensure correct results, this method also recomputes the 3D object's transformation matrix in
   * local space. The computation of the local and world matrix can be controlled with the
   * {@link Object3D#matrixAutoUpdate} and {@link Object3D#matrixWorldAutoUpdate} flags which are both
   * `true` by default.  Set these flags to `false` if you need more control over the update matrix process.
   *
   * @param {boolean} [force=false] - When set to `true`, a recomputation of world matrices is forced even
   * when {@link Object3D#matrixWorldNeedsUpdate} is `false`.
   */
  updateMatrixWorld(force) {
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.matrixWorldAutoUpdate === true) {
        if (this.parent === null) {
          this.matrixWorld.copy(this.matrix);
        } else {
          this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
        }
      }
      this.matrixWorldNeedsUpdate = false;
      force = true;
    }
    const children = this.children;
    for (let i = 0, l = children.length; i < l; i++) {
      const child = children[i];
      child.updateMatrixWorld(force);
    }
  }
  /**
   * An alternative version of {@link Object3D#updateMatrixWorld} with more control over the
   * update of ancestor and descendant nodes.
   *
   * @param {boolean} [updateParents=false] Whether ancestor nodes should be updated or not.
   * @param {boolean} [updateChildren=false] Whether descendant nodes should be updated or not.
   * @param {boolean} [force=false] - When set to `true`, a recomputation of world matrices is forced even
   * when {@link Object3D#matrixWorldNeedsUpdate} is `false`.
   */
  updateWorldMatrix(updateParents, updateChildren, force = false) {
    const parent = this.parent;
    if (updateParents === true && parent !== null) {
      parent.updateWorldMatrix(true, false);
    }
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.matrixWorldAutoUpdate === true) {
        if (this.parent === null) {
          this.matrixWorld.copy(this.matrix);
        } else {
          this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
        }
      }
      this.matrixWorldNeedsUpdate = false;
      force = true;
    }
    if (updateChildren === true) {
      const children = this.children;
      for (let i = 0, l = children.length; i < l; i++) {
        const child = children[i];
        child.updateWorldMatrix(false, true, force);
      }
    }
  }
  /**
   * Serializes the 3D object into JSON.
   *
   * @param {?(Object|string)} meta - An optional value holding meta information about the serialization.
   * @return {Object} A JSON object representing the serialized 3D object.
   * @see {@link ObjectLoader#parse}
   */
  toJSON(meta) {
    const isRootObject = meta === void 0 || typeof meta === "string";
    const output = {};
    if (isRootObject) {
      meta = {
        geometries: {},
        materials: {},
        textures: {},
        images: {},
        shapes: {},
        skeletons: {},
        animations: {},
        nodes: {}
      };
      output.metadata = {
        version: 4.7,
        type: "Object",
        generator: "Object3D.toJSON"
      };
    }
    const object = {};
    object.uuid = this.uuid;
    object.type = this.type;
    object.name = this.name;
    object.castShadow = this.castShadow;
    object.receiveShadow = this.receiveShadow;
    object.visible = this.visible;
    object.frustumCulled = this.frustumCulled;
    object.renderOrder = this.renderOrder;
    object.static = this.static;
    object.matrixAutoUpdate = this.matrixAutoUpdate;
    if (Object.keys(this.userData).length > 0) object.userData = this.userData;
    object.layers = this.layers.mask;
    object.matrix = this.matrix.toArray();
    object.up = this.up.toArray();
    if (this.pivot !== null) object.pivot = this.pivot.toArray();
    if (this.morphTargetDictionary !== void 0) object.morphTargetDictionary = Object.assign({}, this.morphTargetDictionary);
    if (this.morphTargetInfluences !== void 0) object.morphTargetInfluences = this.morphTargetInfluences.slice();
    if (this.isInstancedMesh) {
      object.type = "InstancedMesh";
      object.count = this.count;
      object.instanceMatrix = this.instanceMatrix.toJSON();
      if (this.instanceColor !== null) object.instanceColor = this.instanceColor.toJSON();
    }
    if (this.isBatchedMesh) {
      object.type = "BatchedMesh";
      object.perObjectFrustumCulled = this.perObjectFrustumCulled;
      object.sortObjects = this.sortObjects;
      object.drawRanges = this._drawRanges;
      object.reservedRanges = this._reservedRanges;
      object.geometryInfo = this._geometryInfo.map((info) => ({
        ...info,
        boundingBox: info.boundingBox ? info.boundingBox.toJSON() : void 0,
        boundingSphere: info.boundingSphere ? info.boundingSphere.toJSON() : void 0
      }));
      object.instanceInfo = this._instanceInfo.map((info) => ({ ...info }));
      object.availableInstanceIds = this._availableInstanceIds.slice();
      object.availableGeometryIds = this._availableGeometryIds.slice();
      object.nextIndexStart = this._nextIndexStart;
      object.nextVertexStart = this._nextVertexStart;
      object.geometryCount = this._geometryCount;
      object.maxInstanceCount = this._maxInstanceCount;
      object.maxVertexCount = this._maxVertexCount;
      object.maxIndexCount = this._maxIndexCount;
      object.geometryInitialized = this._geometryInitialized;
      object.matricesTexture = this._matricesTexture.toJSON(meta);
      object.indirectTexture = this._indirectTexture.toJSON(meta);
      if (this._colorsTexture !== null) {
        object.colorsTexture = this._colorsTexture.toJSON(meta);
      }
      if (this.boundingSphere !== null) {
        object.boundingSphere = this.boundingSphere.toJSON();
      }
      if (this.boundingBox !== null) {
        object.boundingBox = this.boundingBox.toJSON();
      }
    }
    function serialize(library, element) {
      if (library[element.uuid] === void 0) {
        library[element.uuid] = element.toJSON(meta);
      }
      return element.uuid;
    }
    if (this.isScene) {
      if (this.background) {
        if (this.background.isColor) {
          object.background = this.background.toJSON();
        } else if (this.background.isTexture) {
          object.background = this.background.toJSON(meta).uuid;
        }
      }
      if (this.environment && this.environment.isTexture && this.environment.isRenderTargetTexture !== true) {
        object.environment = this.environment.toJSON(meta).uuid;
      }
    } else if (this.isMesh || this.isLine || this.isPoints) {
      object.geometry = serialize(meta.geometries, this.geometry);
      const parameters = this.geometry.parameters;
      if (parameters !== void 0 && parameters.shapes !== void 0) {
        const shapes = parameters.shapes;
        if (Array.isArray(shapes)) {
          for (let i = 0, l = shapes.length; i < l; i++) {
            const shape = shapes[i];
            serialize(meta.shapes, shape);
          }
        } else {
          serialize(meta.shapes, shapes);
        }
      }
    }
    if (this.isSkinnedMesh) {
      object.bindMode = this.bindMode;
      object.bindMatrix = this.bindMatrix.toArray();
      if (this.skeleton !== void 0) {
        serialize(meta.skeletons, this.skeleton);
        object.skeleton = this.skeleton.uuid;
      }
    }
    if (this.material !== void 0) {
      if (Array.isArray(this.material)) {
        const uuids = [];
        for (let i = 0, l = this.material.length; i < l; i++) {
          uuids.push(serialize(meta.materials, this.material[i]));
        }
        object.material = uuids;
      } else {
        object.material = serialize(meta.materials, this.material);
      }
    }
    if (this.children.length > 0) {
      object.children = [];
      for (let i = 0; i < this.children.length; i++) {
        object.children.push(this.children[i].toJSON(meta).object);
      }
    }
    if (this.animations.length > 0) {
      object.animations = [];
      for (let i = 0; i < this.animations.length; i++) {
        const animation = this.animations[i];
        object.animations.push(serialize(meta.animations, animation));
      }
    }
    if (isRootObject) {
      const geometries = extractFromCache(meta.geometries);
      const materials = extractFromCache(meta.materials);
      const textures = extractFromCache(meta.textures);
      const images = extractFromCache(meta.images);
      const shapes = extractFromCache(meta.shapes);
      const skeletons = extractFromCache(meta.skeletons);
      const animations = extractFromCache(meta.animations);
      const nodes = extractFromCache(meta.nodes);
      if (geometries.length > 0) output.geometries = geometries;
      if (materials.length > 0) output.materials = materials;
      if (textures.length > 0) output.textures = textures;
      if (images.length > 0) output.images = images;
      if (shapes.length > 0) output.shapes = shapes;
      if (skeletons.length > 0) output.skeletons = skeletons;
      if (animations.length > 0) output.animations = animations;
      if (nodes.length > 0) output.nodes = nodes;
    }
    output.object = object;
    return output;
    function extractFromCache(cache) {
      const values = [];
      for (const key in cache) {
        const data = cache[key];
        delete data.metadata;
        values.push(data);
      }
      return values;
    }
  }
  /**
   * Returns a new 3D object with copied values from this instance.
   *
   * @param {boolean} [recursive=true] - When set to `true`, descendants of the 3D object are also cloned.
   * @return {Object3D} A clone of this instance.
   */
  clone(recursive) {
    return new this.constructor().copy(this, recursive);
  }
  /**
   * Copies the values of the given 3D object to this instance.
   *
   * @param {Object3D} source - The 3D object to copy.
   * @param {boolean} [recursive=true] - When set to `true`, descendants of the 3D object are cloned.
   * @return {Object3D} A reference to this instance.
   */
  copy(source, recursive = true) {
    this.name = source.name;
    this.up.copy(source.up);
    this.position.copy(source.position);
    this.rotation.order = source.rotation.order;
    this.quaternion.copy(source.quaternion);
    this.scale.copy(source.scale);
    this.pivot = source.pivot !== null ? source.pivot.clone() : null;
    this.matrix.copy(source.matrix);
    this.matrixWorld.copy(source.matrixWorld);
    this.matrixAutoUpdate = source.matrixAutoUpdate;
    this.matrixWorldAutoUpdate = source.matrixWorldAutoUpdate;
    this.matrixWorldNeedsUpdate = source.matrixWorldNeedsUpdate;
    this.layers.mask = source.layers.mask;
    this.visible = source.visible;
    this.castShadow = source.castShadow;
    this.receiveShadow = source.receiveShadow;
    this.frustumCulled = source.frustumCulled;
    this.renderOrder = source.renderOrder;
    this.static = source.static;
    this.animations = source.animations.slice();
    this.userData = JSON.parse(JSON.stringify(source.userData));
    if (recursive === true) {
      for (let i = 0; i < source.children.length; i++) {
        const child = source.children[i];
        this.add(child.clone());
      }
    }
    return this;
  }
  /**
   * Frees the GPU-related resources allocated by this instance. Call this
   * method whenever this instance is no longer used in your app.
   *
   * Geometries, materials and textures are potentially shared with other
   * 3D objects and must be disposed of separately.
   *
   * @fires Object3D#dispose
   */
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
};
Object3D.DEFAULT_UP = /* @__PURE__ */ new Vector3(0, 1, 0);
Object3D.DEFAULT_MATRIX_AUTO_UPDATE = true;
Object3D.DEFAULT_MATRIX_WORLD_AUTO_UPDATE = true;
var _colorKeywords = {
  "aliceblue": 15792383,
  "antiquewhite": 16444375,
  "aqua": 65535,
  "aquamarine": 8388564,
  "azure": 15794175,
  "beige": 16119260,
  "bisque": 16770244,
  "black": 0,
  "blanchedalmond": 16772045,
  "blue": 255,
  "blueviolet": 9055202,
  "brown": 10824234,
  "burlywood": 14596231,
  "cadetblue": 6266528,
  "chartreuse": 8388352,
  "chocolate": 13789470,
  "coral": 16744272,
  "cornflowerblue": 6591981,
  "cornsilk": 16775388,
  "crimson": 14423100,
  "cyan": 65535,
  "darkblue": 139,
  "darkcyan": 35723,
  "darkgoldenrod": 12092939,
  "darkgray": 11119017,
  "darkgreen": 25600,
  "darkgrey": 11119017,
  "darkkhaki": 12433259,
  "darkmagenta": 9109643,
  "darkolivegreen": 5597999,
  "darkorange": 16747520,
  "darkorchid": 10040012,
  "darkred": 9109504,
  "darksalmon": 15308410,
  "darkseagreen": 9419919,
  "darkslateblue": 4734347,
  "darkslategray": 3100495,
  "darkslategrey": 3100495,
  "darkturquoise": 52945,
  "darkviolet": 9699539,
  "deeppink": 16716947,
  "deepskyblue": 49151,
  "dimgray": 6908265,
  "dimgrey": 6908265,
  "dodgerblue": 2003199,
  "firebrick": 11674146,
  "floralwhite": 16775920,
  "forestgreen": 2263842,
  "fuchsia": 16711935,
  "gainsboro": 14474460,
  "ghostwhite": 16316671,
  "gold": 16766720,
  "goldenrod": 14329120,
  "gray": 8421504,
  "green": 32768,
  "greenyellow": 11403055,
  "grey": 8421504,
  "honeydew": 15794160,
  "hotpink": 16738740,
  "indianred": 13458524,
  "indigo": 4915330,
  "ivory": 16777200,
  "khaki": 15787660,
  "lavender": 15132410,
  "lavenderblush": 16773365,
  "lawngreen": 8190976,
  "lemonchiffon": 16775885,
  "lightblue": 11393254,
  "lightcoral": 15761536,
  "lightcyan": 14745599,
  "lightgoldenrodyellow": 16448210,
  "lightgray": 13882323,
  "lightgreen": 9498256,
  "lightgrey": 13882323,
  "lightpink": 16758465,
  "lightsalmon": 16752762,
  "lightseagreen": 2142890,
  "lightskyblue": 8900346,
  "lightslategray": 7833753,
  "lightslategrey": 7833753,
  "lightsteelblue": 11584734,
  "lightyellow": 16777184,
  "lime": 65280,
  "limegreen": 3329330,
  "linen": 16445670,
  "magenta": 16711935,
  "maroon": 8388608,
  "mediumaquamarine": 6737322,
  "mediumblue": 205,
  "mediumorchid": 12211667,
  "mediumpurple": 9662683,
  "mediumseagreen": 3978097,
  "mediumslateblue": 8087790,
  "mediumspringgreen": 64154,
  "mediumturquoise": 4772300,
  "mediumvioletred": 13047173,
  "midnightblue": 1644912,
  "mintcream": 16121850,
  "mistyrose": 16770273,
  "moccasin": 16770229,
  "navajowhite": 16768685,
  "navy": 128,
  "oldlace": 16643558,
  "olive": 8421376,
  "olivedrab": 7048739,
  "orange": 16753920,
  "orangered": 16729344,
  "orchid": 14315734,
  "palegoldenrod": 15657130,
  "palegreen": 10025880,
  "paleturquoise": 11529966,
  "palevioletred": 14381203,
  "papayawhip": 16773077,
  "peachpuff": 16767673,
  "peru": 13468991,
  "pink": 16761035,
  "plum": 14524637,
  "powderblue": 11591910,
  "purple": 8388736,
  "rebeccapurple": 6697881,
  "red": 16711680,
  "rosybrown": 12357519,
  "royalblue": 4286945,
  "saddlebrown": 9127187,
  "salmon": 16416882,
  "sandybrown": 16032864,
  "seagreen": 3050327,
  "seashell": 16774638,
  "sienna": 10506797,
  "silver": 12632256,
  "skyblue": 8900331,
  "slateblue": 6970061,
  "slategray": 7372944,
  "slategrey": 7372944,
  "snow": 16775930,
  "springgreen": 65407,
  "steelblue": 4620980,
  "tan": 13808780,
  "teal": 32896,
  "thistle": 14204888,
  "tomato": 16737095,
  "turquoise": 4251856,
  "violet": 15631086,
  "wheat": 16113331,
  "white": 16777215,
  "whitesmoke": 16119285,
  "yellow": 16776960,
  "yellowgreen": 10145074
};
var _hslA = { h: 0, s: 0, l: 0 };
var _hslB = { h: 0, s: 0, l: 0 };
function hue2rgb(p, q, t) {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * 6 * (2 / 3 - t);
  return p;
}
var Color = class {
  /**
   * Constructs a new color.
   *
   * Note that standard method of specifying color in three.js is with a hexadecimal triplet,
   * and that method is used throughout the rest of the documentation.
   *
   * @param {(number|string|Color)} [r] - The red component of the color. If `g` and `b` are
   * not provided, it can be hexadecimal triplet, a CSS-style string or another `Color` instance.
   * @param {number} [g] - The green component.
   * @param {number} [b] - The blue component.
   */
  constructor(r, g, b) {
    this.isColor = true;
    this.r = 1;
    this.g = 1;
    this.b = 1;
    return this.set(r, g, b);
  }
  /**
   * Sets the colors's components from the given values.
   *
   * @param {(number|string|Color)} [r] - The red component of the color. If `g` and `b` are
   * not provided, it can be hexadecimal triplet, a CSS-style string or another `Color` instance.
   * @param {number} [g] - The green component.
   * @param {number} [b] - The blue component.
   * @return {Color} A reference to this color.
   */
  set(r, g, b) {
    if (g === void 0 && b === void 0) {
      const value = r;
      if (value && value.isColor) {
        this.copy(value);
      } else if (typeof value === "number") {
        this.setHex(value);
      } else if (typeof value === "string") {
        this.setStyle(value);
      }
    } else {
      this.setRGB(r, g, b);
    }
    return this;
  }
  /**
   * Sets the colors's components to the given scalar value.
   *
   * @param {number} scalar - The scalar value.
   * @return {Color} A reference to this color.
   */
  setScalar(scalar) {
    this.r = scalar;
    this.g = scalar;
    this.b = scalar;
    return this;
  }
  /**
   * Sets this color from a hexadecimal value.
   *
   * @param {number} hex - The hexadecimal value.
   * @param {string} [colorSpace=SRGBColorSpace] - The color space.
   * @return {Color} A reference to this color.
   */
  setHex(hex, colorSpace = SRGBColorSpace) {
    hex = Math.floor(hex);
    this.r = (hex >> 16 & 255) / 255;
    this.g = (hex >> 8 & 255) / 255;
    this.b = (hex & 255) / 255;
    ColorManagement.colorSpaceToWorking(this, colorSpace);
    return this;
  }
  /**
   * Sets this color from RGB values.
   *
   * @param {number} r - Red channel value between `0.0` and `1.0`.
   * @param {number} g - Green channel value between `0.0` and `1.0`.
   * @param {number} b - Blue channel value between `0.0` and `1.0`.
   * @param {string} [colorSpace=ColorManagement.workingColorSpace] - The color space.
   * @return {Color} A reference to this color.
   */
  setRGB(r, g, b, colorSpace = ColorManagement.workingColorSpace) {
    this.r = r;
    this.g = g;
    this.b = b;
    ColorManagement.colorSpaceToWorking(this, colorSpace);
    return this;
  }
  /**
   * Sets this color from RGB values.
   *
   * @param {number} h - Hue value between `0.0` and `1.0`.
   * @param {number} s - Saturation value between `0.0` and `1.0`.
   * @param {number} l - Lightness value between `0.0` and `1.0`.
   * @param {string} [colorSpace=ColorManagement.workingColorSpace] - The color space.
   * @return {Color} A reference to this color.
   */
  setHSL(h, s, l, colorSpace = ColorManagement.workingColorSpace) {
    h = euclideanModulo(h, 1);
    s = clamp(s, 0, 1);
    l = clamp(l, 0, 1);
    if (s === 0) {
      this.r = this.g = this.b = l;
    } else {
      const p = l <= 0.5 ? l * (1 + s) : l + s - l * s;
      const q = 2 * l - p;
      this.r = hue2rgb(q, p, h + 1 / 3);
      this.g = hue2rgb(q, p, h);
      this.b = hue2rgb(q, p, h - 1 / 3);
    }
    ColorManagement.colorSpaceToWorking(this, colorSpace);
    return this;
  }
  /**
   * Sets this color from a CSS-style string. For example, `rgb(250, 0,0)`,
   * `rgb(100%, 0%, 0%)`, `hsl(0, 100%, 50%)`, `#ff0000`, `#f00`, or `red` ( or
   * any [X11 color name](https://en.wikipedia.org/wiki/X11_color_names#Color_name_chart) -
   * all 140 color names are supported).
   *
   * @param {string} style - Color as a CSS-style string.
   * @param {string} [colorSpace=SRGBColorSpace] - The color space.
   * @return {Color} A reference to this color.
   */
  setStyle(style, colorSpace = SRGBColorSpace) {
    function handleAlpha(string) {
      if (string === void 0) return;
      if (parseFloat(string) < 1) {
        warn("Color: Alpha component of " + style + " will be ignored.");
      }
    }
    let m;
    if (m = /^(\w+)\(([^\)]*)\)/.exec(style)) {
      let color;
      const name = m[1];
      const components = m[2];
      switch (name) {
        case "rgb":
        case "rgba":
          if (color = /^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(components)) {
            handleAlpha(color[4]);
            return this.setRGB(
              Math.min(255, parseInt(color[1], 10)) / 255,
              Math.min(255, parseInt(color[2], 10)) / 255,
              Math.min(255, parseInt(color[3], 10)) / 255,
              colorSpace
            );
          }
          if (color = /^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(components)) {
            handleAlpha(color[4]);
            return this.setRGB(
              Math.min(100, parseFloat(color[1])) / 100,
              Math.min(100, parseFloat(color[2])) / 100,
              Math.min(100, parseFloat(color[3])) / 100,
              colorSpace
            );
          }
          break;
        case "hsl":
        case "hsla":
          if (color = /^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(components)) {
            handleAlpha(color[4]);
            return this.setHSL(
              parseFloat(color[1]) / 360,
              parseFloat(color[2]) / 100,
              parseFloat(color[3]) / 100,
              colorSpace
            );
          }
          break;
        default:
          warn("Color: Unknown color model " + style);
      }
    } else if (m = /^\#([A-Fa-f\d]+)$/.exec(style)) {
      const hex = m[1];
      const size = hex.length;
      if (size === 3) {
        return this.setRGB(
          parseInt(hex.charAt(0), 16) / 15,
          parseInt(hex.charAt(1), 16) / 15,
          parseInt(hex.charAt(2), 16) / 15,
          colorSpace
        );
      } else if (size === 6) {
        return this.setHex(parseInt(hex, 16), colorSpace);
      } else {
        warn("Color: Invalid hex color " + style);
      }
    } else if (style && style.length > 0) {
      return this.setColorName(style, colorSpace);
    }
    return this;
  }
  /**
   * Sets this color from a color name. Faster than {@link Color#setStyle} if
   * you don't need the other CSS-style formats.
   *
   * For convenience, the list of names is exposed in `Color.NAMES` as a hash.
   * ```js
   * Color.NAMES.aliceblue // returns 0xF0F8FF
   * ```
   *
   * @param {string} style - The color name.
   * @param {string} [colorSpace=SRGBColorSpace] - The color space.
   * @return {Color} A reference to this color.
   */
  setColorName(style, colorSpace = SRGBColorSpace) {
    const hex = _colorKeywords[style.toLowerCase()];
    if (hex !== void 0) {
      this.setHex(hex, colorSpace);
    } else {
      warn("Color: Unknown color " + style);
    }
    return this;
  }
  /**
   * Returns a new color with copied values from this instance.
   *
   * @return {Color} A clone of this instance.
   */
  clone() {
    return new this.constructor(this.r, this.g, this.b);
  }
  /**
   * Copies the values of the given color to this instance.
   *
   * @param {Color} color - The color to copy.
   * @return {Color} A reference to this color.
   */
  copy(color) {
    this.r = color.r;
    this.g = color.g;
    this.b = color.b;
    return this;
  }
  /**
   * Copies the given color into this color, and then converts this color from
   * `SRGBColorSpace` to `LinearSRGBColorSpace`.
   *
   * @param {Color} color - The color to copy/convert.
   * @return {Color} A reference to this color.
   */
  copySRGBToLinear(color) {
    this.r = SRGBToLinear(color.r);
    this.g = SRGBToLinear(color.g);
    this.b = SRGBToLinear(color.b);
    return this;
  }
  /**
   * Copies the given color into this color, and then converts this color from
   * `LinearSRGBColorSpace` to `SRGBColorSpace`.
   *
   * @param {Color} color - The color to copy/convert.
   * @return {Color} A reference to this color.
   */
  copyLinearToSRGB(color) {
    this.r = LinearToSRGB(color.r);
    this.g = LinearToSRGB(color.g);
    this.b = LinearToSRGB(color.b);
    return this;
  }
  /**
   * Converts this color from `SRGBColorSpace` to `LinearSRGBColorSpace`.
   *
   * @return {Color} A reference to this color.
   */
  convertSRGBToLinear() {
    this.copySRGBToLinear(this);
    return this;
  }
  /**
   * Converts this color from `LinearSRGBColorSpace` to `SRGBColorSpace`.
   *
   * @return {Color} A reference to this color.
   */
  convertLinearToSRGB() {
    this.copyLinearToSRGB(this);
    return this;
  }
  /**
   * Returns the hexadecimal value of this color.
   *
   * @param {string} [colorSpace=SRGBColorSpace] - The color space.
   * @return {number} The hexadecimal value.
   */
  getHex(colorSpace = SRGBColorSpace) {
    ColorManagement.workingToColorSpace(_color.copy(this), colorSpace);
    return Math.round(clamp(_color.r * 255, 0, 255)) * 65536 + Math.round(clamp(_color.g * 255, 0, 255)) * 256 + Math.round(clamp(_color.b * 255, 0, 255));
  }
  /**
   * Returns the hexadecimal value of this color as a string (for example, 'FFFFFF').
   *
   * @param {string} [colorSpace=SRGBColorSpace] - The color space.
   * @return {string} The hexadecimal value as a string.
   */
  getHexString(colorSpace = SRGBColorSpace) {
    return ("000000" + this.getHex(colorSpace).toString(16)).slice(-6);
  }
  /**
   * Converts the colors RGB values into the HSL format and stores them into the
   * given target object.
   *
   * @param {{h:number,s:number,l:number}} target - The target object that is used to store the method's result.
   * @param {string} [colorSpace=ColorManagement.workingColorSpace] - The color space.
   * @return {{h:number,s:number,l:number}} The HSL representation of this color.
   */
  getHSL(target, colorSpace = ColorManagement.workingColorSpace) {
    ColorManagement.workingToColorSpace(_color.copy(this), colorSpace);
    const r = _color.r, g = _color.g, b = _color.b;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let hue, saturation;
    const lightness = (min + max) / 2;
    if (min === max) {
      hue = 0;
      saturation = 0;
    } else {
      const delta = max - min;
      saturation = lightness <= 0.5 ? delta / (max + min) : delta / (2 - max - min);
      switch (max) {
        case r:
          hue = (g - b) / delta + (g < b ? 6 : 0);
          break;
        case g:
          hue = (b - r) / delta + 2;
          break;
        case b:
          hue = (r - g) / delta + 4;
          break;
      }
      hue /= 6;
    }
    target.h = hue;
    target.s = saturation;
    target.l = lightness;
    return target;
  }
  /**
   * Returns the RGB values of this color and stores them into the given target object.
   *
   * @param {Color} target - The target color that is used to store the method's result.
   * @param {string} [colorSpace=ColorManagement.workingColorSpace] - The color space.
   * @return {Color} The RGB representation of this color.
   */
  getRGB(target, colorSpace = ColorManagement.workingColorSpace) {
    ColorManagement.workingToColorSpace(_color.copy(this), colorSpace);
    target.r = _color.r;
    target.g = _color.g;
    target.b = _color.b;
    return target;
  }
  /**
   * Returns the value of this color as a CSS style string. Example: `rgb(255,0,0)`.
   *
   * @param {string} [colorSpace=SRGBColorSpace] - The color space.
   * @return {string} The CSS representation of this color.
   */
  getStyle(colorSpace = SRGBColorSpace) {
    ColorManagement.workingToColorSpace(_color.copy(this), colorSpace);
    const r = _color.r, g = _color.g, b = _color.b;
    if (colorSpace !== SRGBColorSpace) {
      return `color(${colorSpace} ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)})`;
    }
    return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
  }
  /**
   * Adds the given HSL values to this color's values.
   * Internally, this converts the color's RGB values to HSL, adds HSL
   * and then converts the color back to RGB.
   *
   * @param {number} h - Hue value between `0.0` and `1.0`.
   * @param {number} s - Saturation value between `0.0` and `1.0`.
   * @param {number} l - Lightness value between `0.0` and `1.0`.
   * @return {Color} A reference to this color.
   */
  offsetHSL(h, s, l) {
    this.getHSL(_hslA);
    return this.setHSL(_hslA.h + h, _hslA.s + s, _hslA.l + l);
  }
  /**
   * Adds the RGB values of the given color to the RGB values of this color.
   *
   * @param {Color} color - The color to add.
   * @return {Color} A reference to this color.
   */
  add(color) {
    this.r += color.r;
    this.g += color.g;
    this.b += color.b;
    return this;
  }
  /**
   * Adds the RGB values of the given colors and stores the result in this instance.
   *
   * @param {Color} color1 - The first color.
   * @param {Color} color2 - The second color.
   * @return {Color} A reference to this color.
   */
  addColors(color1, color2) {
    this.r = color1.r + color2.r;
    this.g = color1.g + color2.g;
    this.b = color1.b + color2.b;
    return this;
  }
  /**
   * Adds the given scalar value to the RGB values of this color.
   *
   * @param {number} s - The scalar to add.
   * @return {Color} A reference to this color.
   */
  addScalar(s) {
    this.r += s;
    this.g += s;
    this.b += s;
    return this;
  }
  /**
   * Subtracts the RGB values of the given color from the RGB values of this color.
   *
   * @param {Color} color - The color to subtract.
   * @return {Color} A reference to this color.
   */
  sub(color) {
    this.r = Math.max(0, this.r - color.r);
    this.g = Math.max(0, this.g - color.g);
    this.b = Math.max(0, this.b - color.b);
    return this;
  }
  /**
   * Multiplies the RGB values of the given color with the RGB values of this color.
   *
   * @param {Color} color - The color to multiply.
   * @return {Color} A reference to this color.
   */
  multiply(color) {
    this.r *= color.r;
    this.g *= color.g;
    this.b *= color.b;
    return this;
  }
  /**
   * Multiplies the given scalar value with the RGB values of this color.
   *
   * @param {number} s - The scalar to multiply.
   * @return {Color} A reference to this color.
   */
  multiplyScalar(s) {
    this.r *= s;
    this.g *= s;
    this.b *= s;
    return this;
  }
  /**
   * Linearly interpolates this color's RGB values toward the RGB values of the
   * given color. The alpha argument can be thought of as the ratio between
   * the two colors, where `0.0` is this color and `1.0` is the first argument.
   *
   * @param {Color} color - The color to converge on.
   * @param {number} alpha - The interpolation factor in the closed interval `[0,1]`.
   * @return {Color} A reference to this color.
   */
  lerp(color, alpha) {
    this.r += (color.r - this.r) * alpha;
    this.g += (color.g - this.g) * alpha;
    this.b += (color.b - this.b) * alpha;
    return this;
  }
  /**
   * Linearly interpolates between the given colors and stores the result in this instance.
   * The alpha argument can be thought of as the ratio between the two colors, where `0.0`
   * is the first and `1.0` is the second color.
   *
   * @param {Color} color1 - The first color.
   * @param {Color} color2 - The second color.
   * @param {number} alpha - The interpolation factor in the closed interval `[0,1]`.
   * @return {Color} A reference to this color.
   */
  lerpColors(color1, color2, alpha) {
    this.r = color1.r + (color2.r - color1.r) * alpha;
    this.g = color1.g + (color2.g - color1.g) * alpha;
    this.b = color1.b + (color2.b - color1.b) * alpha;
    return this;
  }
  /**
   * Linearly interpolates this color's HSL values toward the HSL values of the
   * given color. It differs from {@link Color#lerp} by not interpolating straight
   * from one color to the other, but instead going through all the hues in between
   * those two colors. The alpha argument can be thought of as the ratio between
   * the two colors, where 0.0 is this color and 1.0 is the first argument.
   *
   * @param {Color} color - The color to converge on.
   * @param {number} alpha - The interpolation factor in the closed interval `[0,1]`.
   * @return {Color} A reference to this color.
   */
  lerpHSL(color, alpha) {
    this.getHSL(_hslA);
    color.getHSL(_hslB);
    const h = lerp(_hslA.h, _hslB.h, alpha);
    const s = lerp(_hslA.s, _hslB.s, alpha);
    const l = lerp(_hslA.l, _hslB.l, alpha);
    this.setHSL(h, s, l);
    return this;
  }
  /**
   * Sets the color's RGB components from the given 3D vector.
   *
   * @param {Vector3} v - The vector to set.
   * @return {Color} A reference to this color.
   */
  setFromVector3(v) {
    this.r = v.x;
    this.g = v.y;
    this.b = v.z;
    return this;
  }
  /**
   * Transforms this color with the given 3x3 matrix.
   *
   * @param {Matrix3} m - The matrix.
   * @return {Color} A reference to this color.
   */
  applyMatrix3(m) {
    const r = this.r, g = this.g, b = this.b;
    const e = m.elements;
    this.r = e[0] * r + e[3] * g + e[6] * b;
    this.g = e[1] * r + e[4] * g + e[7] * b;
    this.b = e[2] * r + e[5] * g + e[8] * b;
    return this;
  }
  /**
   * Returns `true` if this color is equal with the given one.
   *
   * @param {Color} c - The color to test for equality.
   * @return {boolean} Whether this bounding color is equal with the given one.
   */
  equals(c) {
    return c.r === this.r && c.g === this.g && c.b === this.b;
  }
  /**
   * Sets this color's RGB components from the given array.
   *
   * @param {Array<number>} array - An array holding the RGB values.
   * @param {number} [offset=0] - The offset into the array.
   * @return {Color} A reference to this color.
   */
  fromArray(array, offset = 0) {
    this.r = array[offset];
    this.g = array[offset + 1];
    this.b = array[offset + 2];
    return this;
  }
  /**
   * Writes the RGB components of this color to the given array. If no array is provided,
   * the method returns a new instance.
   *
   * @param {Array<number>} [array=[]] - The target array holding the color components.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Array<number>} The color components.
   */
  toArray(array = [], offset = 0) {
    array[offset] = this.r;
    array[offset + 1] = this.g;
    array[offset + 2] = this.b;
    return array;
  }
  /**
   * Sets the components of this color from the given buffer attribute.
   *
   * @param {BufferAttribute} attribute - The buffer attribute holding color data.
   * @param {number} index - The index into the attribute.
   * @return {Color} A reference to this color.
   */
  fromBufferAttribute(attribute, index) {
    this.r = attribute.getX(index);
    this.g = attribute.getY(index);
    this.b = attribute.getZ(index);
    return this;
  }
  /**
   * This methods defines the serialization result of this class. Returns the color
   * as a hexadecimal value.
   *
   * @return {number} The hexadecimal value.
   */
  toJSON() {
    return this.getHex();
  }
  *[Symbol.iterator]() {
    yield this.r;
    yield this.g;
    yield this.b;
  }
};
var _color = /* @__PURE__ */ new Color();
Color.NAMES = _colorKeywords;
var Box3 = class {
  /**
   * Constructs a new bounding box.
   *
   * @param {Vector3} [min=(Infinity,Infinity,Infinity)] - A vector representing the lower boundary of the box.
   * @param {Vector3} [max=(-Infinity,-Infinity,-Infinity)] - A vector representing the upper boundary of the box.
   */
  constructor(min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity)) {
    this.isBox3 = true;
    this.min = min;
    this.max = max;
  }
  /**
   * Sets the lower and upper boundaries of this box.
   * Please note that this method only copies the values from the given objects.
   *
   * @param {Vector3} min - The lower boundary of the box.
   * @param {Vector3} max - The upper boundary of the box.
   * @return {Box3} A reference to this bounding box.
   */
  set(min, max) {
    this.min.copy(min);
    this.max.copy(max);
    return this;
  }
  /**
   * Sets the upper and lower bounds of this box so it encloses the position data
   * in the given array.
   *
   * @param {Array<number>} array - An array holding 3D position data.
   * @return {Box3} A reference to this bounding box.
   */
  setFromArray(array) {
    this.makeEmpty();
    for (let i = 0, il = array.length; i < il; i += 3) {
      this.expandByPoint(_vector$b.fromArray(array, i));
    }
    return this;
  }
  /**
   * Sets the upper and lower bounds of this box so it encloses the position data
   * in the given buffer attribute.
   *
   * @param {BufferAttribute} attribute - A buffer attribute holding 3D position data.
   * @return {Box3} A reference to this bounding box.
   */
  setFromBufferAttribute(attribute) {
    this.makeEmpty();
    for (let i = 0, il = attribute.count; i < il; i++) {
      this.expandByPoint(_vector$b.fromBufferAttribute(attribute, i));
    }
    return this;
  }
  /**
   * Sets the upper and lower bounds of this box so it encloses the position data
   * in the given array.
   *
   * @param {Array<Vector3>} points - An array holding 3D position data as instances of {@link Vector3}.
   * @return {Box3} A reference to this bounding box.
   */
  setFromPoints(points) {
    this.makeEmpty();
    for (let i = 0, il = points.length; i < il; i++) {
      this.expandByPoint(points[i]);
    }
    return this;
  }
  /**
   * Centers this box on the given center vector and sets this box's width, height and
   * depth to the given size values.
   *
   * @param {Vector3} center - The center of the box.
   * @param {Vector3} size - The x, y and z dimensions of the box.
   * @return {Box3} A reference to this bounding box.
   */
  setFromCenterAndSize(center, size) {
    const halfSize = _vector$b.copy(size).multiplyScalar(0.5);
    this.min.copy(center).sub(halfSize);
    this.max.copy(center).add(halfSize);
    return this;
  }
  /**
   * Computes the world-axis-aligned bounding box for the given 3D object
   * (including its children), accounting for the object's, and children's,
   * world transforms. The function may result in a larger box than strictly necessary.
   *
   * Note: To compute the correct bounding box, make sure the given 3D object
   * has an up-to-date world matrix that reflects the current transformation of its
   * ancestor nodes. Call `object.updateWorldMatrix( true, false )` beforehand if
   * you're unsure.
   *
   * @param {Object3D} object - The 3D object to compute the bounding box for.
   * @param {boolean} [precise=false] - If set to `true`, the method computes the smallest
   * world-axis-aligned bounding box at the expense of more computation.
   * @return {Box3} A reference to this bounding box.
   */
  setFromObject(object, precise = false) {
    this.makeEmpty();
    return this.expandByObject(object, precise);
  }
  /**
   * Returns a new box with copied values from this instance.
   *
   * @return {Box3} A clone of this instance.
   */
  clone() {
    return new this.constructor().copy(this);
  }
  /**
   * Copies the values of the given box to this instance.
   *
   * @param {Box3} box - The box to copy.
   * @return {Box3} A reference to this bounding box.
   */
  copy(box) {
    this.min.copy(box.min);
    this.max.copy(box.max);
    return this;
  }
  /**
   * Makes this box empty which means in encloses a zero space in 3D.
   *
   * @return {Box3} A reference to this bounding box.
   */
  makeEmpty() {
    this.min.x = this.min.y = this.min.z = Infinity;
    this.max.x = this.max.y = this.max.z = -Infinity;
    return this;
  }
  /**
   * Returns true if this box includes zero points within its bounds.
   * Note that a box with equal lower and upper bounds still includes one
   * point, the one both bounds share.
   *
   * @return {boolean} Whether this box is empty or not.
   */
  isEmpty() {
    return this.max.x < this.min.x || this.max.y < this.min.y || this.max.z < this.min.z;
  }
  /**
   * Returns the center point of this box.
   *
   * @param {Vector3} target - The target vector that is used to store the method's result.
   * @return {Vector3} The center point.
   */
  getCenter(target) {
    return this.isEmpty() ? target.set(0, 0, 0) : target.addVectors(this.min, this.max).multiplyScalar(0.5);
  }
  /**
   * Returns the dimensions of this box.
   *
   * @param {Vector3} target - The target vector that is used to store the method's result.
   * @return {Vector3} The size.
   */
  getSize(target) {
    return this.isEmpty() ? target.set(0, 0, 0) : target.subVectors(this.max, this.min);
  }
  /**
   * Expands the boundaries of this box to include the given point.
   *
   * @param {Vector3} point - The point that should be included by the bounding box.
   * @return {Box3} A reference to this bounding box.
   */
  expandByPoint(point) {
    this.min.min(point);
    this.max.max(point);
    return this;
  }
  /**
   * Expands this box equilaterally by the given vector. The width of this
   * box will be expanded by the x component of the vector in both
   * directions. The height of this box will be expanded by the y component of
   * the vector in both directions. The depth of this box will be
   * expanded by the z component of the vector in both directions.
   *
   * @param {Vector3} vector - The vector that should expand the bounding box.
   * @return {Box3} A reference to this bounding box.
   */
  expandByVector(vector) {
    this.min.sub(vector);
    this.max.add(vector);
    return this;
  }
  /**
   * Expands each dimension of the box by the given scalar. If negative, the
   * dimensions of the box will be contracted.
   *
   * @param {number} scalar - The scalar value that should expand the bounding box.
   * @return {Box3} A reference to this bounding box.
   */
  expandByScalar(scalar) {
    this.min.addScalar(-scalar);
    this.max.addScalar(scalar);
    return this;
  }
  /**
   * Expands the boundaries of this box to include the given 3D object and
   * its children, accounting for the object's, and children's, world
   * transforms. The function may result in a larger box than strictly
   * necessary (unless the precise parameter is set to true).
   *
   * @param {Object3D} object - The 3D object that should expand the bounding box.
   * @param {boolean} precise - If set to `true`, the method expands the bounding box
   * as little as necessary at the expense of more computation.
   * @return {Box3} A reference to this bounding box.
   */
  expandByObject(object, precise = false) {
    object.updateWorldMatrix(false, false);
    const geometry = object.geometry;
    if (geometry !== void 0) {
      const positionAttribute = geometry.getAttribute("position");
      if (precise === true && positionAttribute !== void 0 && object.isInstancedMesh !== true && object.isBatchedMesh !== true) {
        for (let i = 0, l = positionAttribute.count; i < l; i++) {
          if (object.isMesh === true) {
            object.getVertexPosition(i, _vector$b);
          } else {
            _vector$b.fromBufferAttribute(positionAttribute, i);
          }
          _vector$b.applyMatrix4(object.matrixWorld);
          this.expandByPoint(_vector$b);
        }
      } else {
        if (object.boundingBox !== void 0) {
          if (object.boundingBox === null) {
            object.computeBoundingBox();
          }
          _box$4.copy(object.boundingBox);
        } else {
          if (geometry.boundingBox === null) {
            geometry.computeBoundingBox();
          }
          _box$4.copy(geometry.boundingBox);
        }
        _box$4.applyMatrix4(object.matrixWorld);
        this.union(_box$4);
      }
    }
    const children = object.children;
    for (let i = 0, l = children.length; i < l; i++) {
      this.expandByObject(children[i], precise);
    }
    return this;
  }
  /**
   * Returns `true` if the given point lies within or on the boundaries of this box.
   *
   * @param {Vector3} point - The point to test.
   * @return {boolean} Whether the bounding box contains the given point or not.
   */
  containsPoint(point) {
    return point.x >= this.min.x && point.x <= this.max.x && point.y >= this.min.y && point.y <= this.max.y && point.z >= this.min.z && point.z <= this.max.z;
  }
  /**
   * Returns `true` if this bounding box includes the entirety of the given bounding box.
   * If this box and the given one are identical, this function also returns `true`.
   *
   * @param {Box3} box - The bounding box to test.
   * @return {boolean} Whether the bounding box contains the given bounding box or not.
   */
  containsBox(box) {
    return this.min.x <= box.min.x && box.max.x <= this.max.x && this.min.y <= box.min.y && box.max.y <= this.max.y && this.min.z <= box.min.z && box.max.z <= this.max.z;
  }
  /**
   * Returns a point as a proportion of this box's width, height and depth.
   *
   * @param {Vector3} point - A point in 3D space.
   * @param {Vector3} target - The target vector that is used to store the method's result.
   * @return {Vector3} A point as a proportion of this box's width, height and depth.
   */
  getParameter(point, target) {
    return target.set(
      (point.x - this.min.x) / (this.max.x - this.min.x),
      (point.y - this.min.y) / (this.max.y - this.min.y),
      (point.z - this.min.z) / (this.max.z - this.min.z)
    );
  }
  /**
   * Returns `true` if the given bounding box intersects with this bounding box.
   *
   * @param {Box3} box - The bounding box to test.
   * @return {boolean} Whether the given bounding box intersects with this bounding box.
   */
  intersectsBox(box) {
    return box.max.x >= this.min.x && box.min.x <= this.max.x && box.max.y >= this.min.y && box.min.y <= this.max.y && box.max.z >= this.min.z && box.min.z <= this.max.z;
  }
  /**
   * Returns `true` if the given bounding sphere intersects with this bounding box.
   *
   * @param {Sphere} sphere - The bounding sphere to test.
   * @return {boolean} Whether the given bounding sphere intersects with this bounding box.
   */
  intersectsSphere(sphere) {
    this.clampPoint(sphere.center, _vector$b);
    return _vector$b.distanceToSquared(sphere.center) <= sphere.radius * sphere.radius;
  }
  /**
   * Returns `true` if the given plane intersects with this bounding box.
   *
   * @param {Plane} plane - The plane to test.
   * @return {boolean} Whether the given plane intersects with this bounding box.
   */
  intersectsPlane(plane) {
    let min, max;
    if (plane.normal.x > 0) {
      min = plane.normal.x * this.min.x;
      max = plane.normal.x * this.max.x;
    } else {
      min = plane.normal.x * this.max.x;
      max = plane.normal.x * this.min.x;
    }
    if (plane.normal.y > 0) {
      min += plane.normal.y * this.min.y;
      max += plane.normal.y * this.max.y;
    } else {
      min += plane.normal.y * this.max.y;
      max += plane.normal.y * this.min.y;
    }
    if (plane.normal.z > 0) {
      min += plane.normal.z * this.min.z;
      max += plane.normal.z * this.max.z;
    } else {
      min += plane.normal.z * this.max.z;
      max += plane.normal.z * this.min.z;
    }
    return min <= -plane.constant && max >= -plane.constant;
  }
  /**
   * Returns `true` if the given triangle intersects with this bounding box.
   *
   * @param {Triangle} triangle - The triangle to test.
   * @return {boolean} Whether the given triangle intersects with this bounding box.
   */
  intersectsTriangle(triangle) {
    if (this.isEmpty()) {
      return false;
    }
    this.getCenter(_center);
    _extents.subVectors(this.max, _center);
    _v0$1.subVectors(triangle.a, _center);
    _v1$4.subVectors(triangle.b, _center);
    _v2$3.subVectors(triangle.c, _center);
    _f0.subVectors(_v1$4, _v0$1);
    _f1.subVectors(_v2$3, _v1$4);
    _f2.subVectors(_v0$1, _v2$3);
    let axes = [
      0,
      -_f0.z,
      _f0.y,
      0,
      -_f1.z,
      _f1.y,
      0,
      -_f2.z,
      _f2.y,
      _f0.z,
      0,
      -_f0.x,
      _f1.z,
      0,
      -_f1.x,
      _f2.z,
      0,
      -_f2.x,
      -_f0.y,
      _f0.x,
      0,
      -_f1.y,
      _f1.x,
      0,
      -_f2.y,
      _f2.x,
      0
    ];
    if (!satForAxes(axes, _v0$1, _v1$4, _v2$3, _extents)) {
      return false;
    }
    axes = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    if (!satForAxes(axes, _v0$1, _v1$4, _v2$3, _extents)) {
      return false;
    }
    _triangleNormal.crossVectors(_f0, _f1);
    axes = [_triangleNormal.x, _triangleNormal.y, _triangleNormal.z];
    return satForAxes(axes, _v0$1, _v1$4, _v2$3, _extents);
  }
  /**
   * Clamps the given point within the bounds of this box.
   *
   * @param {Vector3} point - The point to clamp.
   * @param {Vector3} target - The target vector that is used to store the method's result.
   * @return {Vector3} The clamped point.
   */
  clampPoint(point, target) {
    return target.copy(point).clamp(this.min, this.max);
  }
  /**
   * Returns the euclidean distance from any edge of this box to the specified point. If
   * the given point lies inside of this box, the distance will be `0`.
   *
   * @param {Vector3} point - The point to compute the distance to.
   * @return {number} The euclidean distance.
   */
  distanceToPoint(point) {
    return this.clampPoint(point, _vector$b).distanceTo(point);
  }
  /**
   * Returns a bounding sphere that encloses this bounding box.
   *
   * @param {Sphere} target - The target sphere that is used to store the method's result.
   * @return {Sphere} The bounding sphere that encloses this bounding box.
   */
  getBoundingSphere(target) {
    if (this.isEmpty()) {
      target.makeEmpty();
    } else {
      this.getCenter(target.center);
      target.radius = this.getSize(_vector$b).length() * 0.5;
    }
    return target;
  }
  /**
   * Computes the intersection of this bounding box and the given one, setting the upper
   * bound of this box to the lesser of the two boxes' upper bounds and the
   * lower bound of this box to the greater of the two boxes' lower bounds. If
   * there's no overlap, makes this box empty.
   *
   * @param {Box3} box - The bounding box to intersect with.
   * @return {Box3} A reference to this bounding box.
   */
  intersect(box) {
    this.min.max(box.min);
    this.max.min(box.max);
    if (this.isEmpty()) this.makeEmpty();
    return this;
  }
  /**
   * Computes the union of this box and another and the given one, setting the upper
   * bound of this box to the greater of the two boxes' upper bounds and the
   * lower bound of this box to the lesser of the two boxes' lower bounds.
   *
   * @param {Box3} box - The bounding box that will be unioned with this instance.
   * @return {Box3} A reference to this bounding box.
   */
  union(box) {
    this.min.min(box.min);
    this.max.max(box.max);
    return this;
  }
  /**
   * Transforms this bounding box by the given 4x4 transformation matrix.
   *
   * @param {Matrix4} matrix - The transformation matrix.
   * @return {Box3} A reference to this bounding box.
   */
  applyMatrix4(matrix) {
    if (this.isEmpty()) return this;
    _points[0].set(this.min.x, this.min.y, this.min.z).applyMatrix4(matrix);
    _points[1].set(this.min.x, this.min.y, this.max.z).applyMatrix4(matrix);
    _points[2].set(this.min.x, this.max.y, this.min.z).applyMatrix4(matrix);
    _points[3].set(this.min.x, this.max.y, this.max.z).applyMatrix4(matrix);
    _points[4].set(this.max.x, this.min.y, this.min.z).applyMatrix4(matrix);
    _points[5].set(this.max.x, this.min.y, this.max.z).applyMatrix4(matrix);
    _points[6].set(this.max.x, this.max.y, this.min.z).applyMatrix4(matrix);
    _points[7].set(this.max.x, this.max.y, this.max.z).applyMatrix4(matrix);
    this.setFromPoints(_points);
    return this;
  }
  /**
   * Adds the given offset to both the upper and lower bounds of this bounding box,
   * effectively moving it in 3D space.
   *
   * @param {Vector3} offset - The offset that should be used to translate the bounding box.
   * @return {Box3} A reference to this bounding box.
   */
  translate(offset) {
    this.min.add(offset);
    this.max.add(offset);
    return this;
  }
  /**
   * Returns `true` if this bounding box is equal with the given one.
   *
   * @param {Box3} box - The box to test for equality.
   * @return {boolean} Whether this bounding box is equal with the given one.
   */
  equals(box) {
    return box.min.equals(this.min) && box.max.equals(this.max);
  }
  /**
   * Returns a serialized structure of the bounding box.
   *
   * @return {Object} Serialized structure with fields representing the object state.
   */
  toJSON() {
    return {
      min: this.min.toArray(),
      max: this.max.toArray()
    };
  }
  /**
   * Returns a serialized structure of the bounding box.
   *
   * @param {Object} json - The serialized json to set the box from.
   * @return {Box3} A reference to this bounding box.
   */
  fromJSON(json) {
    this.min.fromArray(json.min);
    this.max.fromArray(json.max);
    return this;
  }
};
var _points = [
  /* @__PURE__ */ new Vector3(),
  /* @__PURE__ */ new Vector3(),
  /* @__PURE__ */ new Vector3(),
  /* @__PURE__ */ new Vector3(),
  /* @__PURE__ */ new Vector3(),
  /* @__PURE__ */ new Vector3(),
  /* @__PURE__ */ new Vector3(),
  /* @__PURE__ */ new Vector3()
];
var _vector$b = /* @__PURE__ */ new Vector3();
var _box$4 = /* @__PURE__ */ new Box3();
var _v0$1 = /* @__PURE__ */ new Vector3();
var _v1$4 = /* @__PURE__ */ new Vector3();
var _v2$3 = /* @__PURE__ */ new Vector3();
var _f0 = /* @__PURE__ */ new Vector3();
var _f1 = /* @__PURE__ */ new Vector3();
var _f2 = /* @__PURE__ */ new Vector3();
var _center = /* @__PURE__ */ new Vector3();
var _extents = /* @__PURE__ */ new Vector3();
var _triangleNormal = /* @__PURE__ */ new Vector3();
var _testAxis = /* @__PURE__ */ new Vector3();
function satForAxes(axes, v0, v1, v2, extents) {
  for (let i = 0, j = axes.length - 3; i <= j; i += 3) {
    _testAxis.fromArray(axes, i);
    const r = extents.x * Math.abs(_testAxis.x) + extents.y * Math.abs(_testAxis.y) + extents.z * Math.abs(_testAxis.z);
    const p0 = v0.dot(_testAxis);
    const p1 = v1.dot(_testAxis);
    const p2 = v2.dot(_testAxis);
    if (Math.max(-Math.max(p0, p1, p2), Math.min(p0, p1, p2)) > r) {
      return false;
    }
  }
  return true;
}
var _vector$a = /* @__PURE__ */ new Vector3();
var _vector2$1 = /* @__PURE__ */ new Vector2();
var _id$2 = 0;
var BufferAttribute = class extends EventDispatcher {
  /**
   * Constructs a new buffer attribute.
   *
   * @param {TypedArray} array - The array holding the attribute data.
   * @param {number} itemSize - The item size.
   * @param {boolean} [normalized=false] - Whether the data are normalized or not.
   */
  constructor(array, itemSize, normalized = false) {
    super();
    if (Array.isArray(array)) {
      throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");
    }
    this.isBufferAttribute = true;
    Object.defineProperty(this, "id", { value: _id$2++ });
    this.name = "";
    this.array = array;
    this.itemSize = itemSize;
    this.count = array !== void 0 ? array.length / itemSize : 0;
    this.normalized = normalized;
    this.usage = StaticDrawUsage;
    this.updateRanges = [];
    this.gpuType = FloatType;
    this.version = 0;
    this._normalizationScale = array !== void 0 ? getNormalizationScale(array) : void 0;
  }
  /**
   * A callback function that is executed after the renderer has transferred the attribute
   * array data to the GPU.
   */
  onUploadCallback() {
  }
  /**
   * Flag to indicate that this attribute has changed and should be re-sent to
   * the GPU. Set this to `true` when you modify the value of the array.
   *
   * @type {number}
   * @default false
   * @param {boolean} value
   */
  set needsUpdate(value) {
    if (value === true) this.version++;
  }
  /**
   * Sets the usage of this buffer attribute.
   *
   * @param {(StaticDrawUsage|DynamicDrawUsage|StreamDrawUsage|StaticReadUsage|DynamicReadUsage|StreamReadUsage|StaticCopyUsage|DynamicCopyUsage|StreamCopyUsage)} value - The usage to set.
   * @return {BufferAttribute} A reference to this buffer attribute.
   */
  setUsage(value) {
    this.usage = value;
    return this;
  }
  /**
   * Adds a range of data in the data array to be updated on the GPU.
   *
   * @param {number} start - Position at which to start update.
   * @param {number} count - The number of components to update.
   */
  addUpdateRange(start, count) {
    this.updateRanges.push({ start, count });
  }
  /**
   * Clears the update ranges.
   */
  clearUpdateRanges() {
    this.updateRanges.length = 0;
  }
  /**
   * Copies the values of the given buffer attribute to this instance.
   *
   * @param {BufferAttribute} source - The buffer attribute to copy.
   * @return {BufferAttribute} A reference to this instance.
   */
  copy(source) {
    this.name = source.name;
    this.array = new source.array.constructor(source.array);
    this.itemSize = source.itemSize;
    this.count = source.count;
    this.normalized = source.normalized;
    this.usage = source.usage;
    this.gpuType = source.gpuType;
    this._normalizationScale = source._normalizationScale;
    return this;
  }
  /**
   * Copies a vector from the given buffer attribute to this one. The start
   * and destination position in the attribute buffers are represented by the
   * given indices.
   *
   * @param {number} index1 - The destination index into this buffer attribute.
   * @param {BufferAttribute} attribute - The buffer attribute to copy from.
   * @param {number} index2 - The source index into the given buffer attribute.
   * @return {BufferAttribute} A reference to this instance.
   */
  copyAt(index1, attribute, index2) {
    index1 *= this.itemSize;
    index2 *= attribute.itemSize;
    for (let i = 0, l = this.itemSize; i < l; i++) {
      this.array[index1 + i] = attribute.array[index2 + i];
    }
    return this;
  }
  /**
   * Copies the given array data into this buffer attribute.
   *
   * @param {(TypedArray|Array)} array - The array to copy.
   * @return {BufferAttribute} A reference to this instance.
   */
  copyArray(array) {
    this.array.set(array);
    return this;
  }
  /**
   * Applies the given 3x3 matrix to the given attribute. Works with
   * item size `2` and `3`.
   *
   * @param {Matrix3} m - The matrix to apply.
   * @return {BufferAttribute} A reference to this instance.
   */
  applyMatrix3(m) {
    if (this.itemSize === 2) {
      for (let i = 0, l = this.count; i < l; i++) {
        _vector2$1.fromBufferAttribute(this, i);
        _vector2$1.applyMatrix3(m);
        this.setXY(i, _vector2$1.x, _vector2$1.y);
      }
    } else if (this.itemSize === 3) {
      for (let i = 0, l = this.count; i < l; i++) {
        _vector$a.fromBufferAttribute(this, i);
        _vector$a.applyMatrix3(m);
        this.setXYZ(i, _vector$a.x, _vector$a.y, _vector$a.z);
      }
    }
    return this;
  }
  /**
   * Applies the given 4x4 matrix to the given attribute. Only works with
   * item size `3`.
   *
   * @param {Matrix4} m - The matrix to apply.
   * @return {BufferAttribute} A reference to this instance.
   */
  applyMatrix4(m) {
    for (let i = 0, l = this.count; i < l; i++) {
      _vector$a.fromBufferAttribute(this, i);
      _vector$a.applyMatrix4(m);
      this.setXYZ(i, _vector$a.x, _vector$a.y, _vector$a.z);
    }
    return this;
  }
  /**
   * Applies the given 3x3 normal matrix to the given attribute. Only works with
   * item size `3`.
   *
   * @param {Matrix3} m - The normal matrix to apply.
   * @return {BufferAttribute} A reference to this instance.
   */
  applyNormalMatrix(m) {
    for (let i = 0, l = this.count; i < l; i++) {
      _vector$a.fromBufferAttribute(this, i);
      _vector$a.applyNormalMatrix(m);
      this.setXYZ(i, _vector$a.x, _vector$a.y, _vector$a.z);
    }
    return this;
  }
  /**
   * Applies the given 4x4 matrix to the given attribute. Only works with
   * item size `3` and with direction vectors.
   *
   * @param {Matrix4} m - The matrix to apply.
   * @return {BufferAttribute} A reference to this instance.
   */
  transformDirection(m) {
    for (let i = 0, l = this.count; i < l; i++) {
      _vector$a.fromBufferAttribute(this, i);
      _vector$a.transformDirection(m);
      this.setXYZ(i, _vector$a.x, _vector$a.y, _vector$a.z);
    }
    return this;
  }
  /**
   * Sets the given array data in the buffer attribute.
   *
   * @param {(TypedArray|Array)} value - The array data to set.
   * @param {number} [offset=0] - The offset in this buffer attribute's array.
   * @return {BufferAttribute} A reference to this instance.
   */
  set(value, offset = 0) {
    this.array.set(value, offset);
    return this;
  }
  /**
   * Returns the given component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @param {number} component - The component index.
   * @return {number} The returned value.
   */
  getComponent(index, component) {
    let value = this.array[index * this.itemSize + component];
    if (this.normalized) value = this._denormalize(value);
    return value;
  }
  /**
   * Sets the given value to the given component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @param {number} component - The component index.
   * @param {number} value - The value to set.
   * @return {BufferAttribute} A reference to this instance.
   */
  setComponent(index, component, value) {
    if (this.normalized) value = this._normalize(value);
    this.array[index * this.itemSize + component] = value;
    return this;
  }
  /**
   * Returns the x component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @return {number} The x component.
   */
  getX(index) {
    let x = this.array[index * this.itemSize];
    if (this.normalized) x = this._denormalize(x);
    return x;
  }
  /**
   * Sets the x component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @param {number} x - The value to set.
   * @return {BufferAttribute} A reference to this instance.
   */
  setX(index, x) {
    if (this.normalized) x = this._normalize(x);
    this.array[index * this.itemSize] = x;
    return this;
  }
  /**
   * Returns the y component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @return {number} The y component.
   */
  getY(index) {
    let y = this.array[index * this.itemSize + 1];
    if (this.normalized) y = this._denormalize(y);
    return y;
  }
  /**
   * Sets the y component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @param {number} y - The value to set.
   * @return {BufferAttribute} A reference to this instance.
   */
  setY(index, y) {
    if (this.normalized) y = this._normalize(y);
    this.array[index * this.itemSize + 1] = y;
    return this;
  }
  /**
   * Returns the z component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @return {number} The z component.
   */
  getZ(index) {
    let z = this.array[index * this.itemSize + 2];
    if (this.normalized) z = this._denormalize(z);
    return z;
  }
  /**
   * Sets the z component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @param {number} z - The value to set.
   * @return {BufferAttribute} A reference to this instance.
   */
  setZ(index, z) {
    if (this.normalized) z = this._normalize(z);
    this.array[index * this.itemSize + 2] = z;
    return this;
  }
  /**
   * Returns the w component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @return {number} The w component.
   */
  getW(index) {
    let w = this.array[index * this.itemSize + 3];
    if (this.normalized) w = this._denormalize(w);
    return w;
  }
  /**
   * Sets the w component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @param {number} w - The value to set.
   * @return {BufferAttribute} A reference to this instance.
   */
  setW(index, w) {
    if (this.normalized) w = this._normalize(w);
    this.array[index * this.itemSize + 3] = w;
    return this;
  }
  /**
   * Sets the x and y component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @param {number} x - The value for the x component to set.
   * @param {number} y - The value for the y component to set.
   * @return {BufferAttribute} A reference to this instance.
   */
  setXY(index, x, y) {
    index *= this.itemSize;
    if (this.normalized) {
      x = this._normalize(x);
      y = this._normalize(y);
    }
    this.array[index + 0] = x;
    this.array[index + 1] = y;
    return this;
  }
  /**
   * Sets the x, y and z component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @param {number} x - The value for the x component to set.
   * @param {number} y - The value for the y component to set.
   * @param {number} z - The value for the z component to set.
   * @return {BufferAttribute} A reference to this instance.
   */
  setXYZ(index, x, y, z) {
    index *= this.itemSize;
    if (this.normalized) {
      x = this._normalize(x);
      y = this._normalize(y);
      z = this._normalize(z);
    }
    this.array[index + 0] = x;
    this.array[index + 1] = y;
    this.array[index + 2] = z;
    return this;
  }
  /**
   * Sets the x, y, z and w component of the vector at the given index.
   *
   * @param {number} index - The index into the buffer attribute.
   * @param {number} x - The value for the x component to set.
   * @param {number} y - The value for the y component to set.
   * @param {number} z - The value for the z component to set.
   * @param {number} w - The value for the w component to set.
   * @return {BufferAttribute} A reference to this instance.
   */
  setXYZW(index, x, y, z, w) {
    index *= this.itemSize;
    if (this.normalized) {
      x = this._normalize(x);
      y = this._normalize(y);
      z = this._normalize(z);
      w = this._normalize(w);
    }
    this.array[index + 0] = x;
    this.array[index + 1] = y;
    this.array[index + 2] = z;
    this.array[index + 3] = w;
    return this;
  }
  /**
   * Sets the given callback function that is executed after the Renderer has transferred
   * the attribute array data to the GPU. Can be used to perform clean-up operations after
   * the upload when attribute data are not needed anymore on the CPU side.
   *
   * @param {Function} callback - The `onUpload()` callback.
   * @return {BufferAttribute} A reference to this instance.
   */
  onUpload(callback) {
    this.onUploadCallback = callback;
    return this;
  }
  /**
   * Returns a new buffer attribute with copied values from this instance.
   *
   * @return {BufferAttribute} A clone of this instance.
   */
  clone() {
    return new this.constructor(this.array, this.itemSize).copy(this);
  }
  /**
   * Serializes the buffer attribute into JSON.
   *
   * @return {Object} A JSON object representing the serialized buffer attribute.
   */
  toJSON() {
    const data = {
      itemSize: this.itemSize,
      type: this.array.constructor.name,
      array: Array.from(this.array),
      normalized: this.normalized
    };
    data.name = this.name;
    data.usage = this.usage;
    data.gpuType = this.gpuType;
    return data;
  }
  /**
   * Frees the GPU-related resources allocated by this instance. Available only in {@link WebGPURenderer}.
   */
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
  /**
   * Denormalizes the value using cached normalization factor.
   *
   * @private
   */
  _denormalize(value) {
    const scale = this._normalizationScale;
    return scale !== void 0 ? Math.max(value / scale, -1) : denormalize(value, this.array);
  }
  /**
   * Normalizes the value using cached normalization factor.
   *
   * @private
   */
  _normalize(value) {
    const scale = this._normalizationScale;
    return scale !== void 0 ? Math.round(value * scale) : normalize(value, this.array);
  }
};
var Uint16BufferAttribute = class extends BufferAttribute {
  /**
   * Constructs a new buffer attribute.
   *
   * @param {(Array<number>|Uint16Array)} array - The array holding the attribute data.
   * @param {number} itemSize - The item size.
   * @param {boolean} [normalized=false] - Whether the data are normalized or not.
   */
  constructor(array, itemSize, normalized) {
    super(new Uint16Array(array), itemSize, normalized);
  }
};
var Uint32BufferAttribute = class extends BufferAttribute {
  /**
   * Constructs a new buffer attribute.
   *
   * @param {(Array<number>|Uint32Array)} array - The array holding the attribute data.
   * @param {number} itemSize - The item size.
   * @param {boolean} [normalized=false] - Whether the data are normalized or not.
   */
  constructor(array, itemSize, normalized) {
    super(new Uint32Array(array), itemSize, normalized);
  }
};
var Float32BufferAttribute = class extends BufferAttribute {
  /**
   * Constructs a new buffer attribute.
   *
   * @param {(Array<number>|Float32Array)} array - The array holding the attribute data.
   * @param {number} itemSize - The item size.
   * @param {boolean} [normalized=false] - Whether the data are normalized or not.
   */
  constructor(array, itemSize, normalized) {
    super(new Float32Array(array), itemSize, normalized);
  }
};
var _box$3 = /* @__PURE__ */ new Box3();
var _v1$3 = /* @__PURE__ */ new Vector3();
var _v2$2 = /* @__PURE__ */ new Vector3();
var Sphere = class {
  /**
   * Constructs a new sphere.
   *
   * @param {Vector3} [center=(0,0,0)] - The center of the sphere
   * @param {number} [radius=-1] - The radius of the sphere.
   */
  constructor(center = new Vector3(), radius = -1) {
    this.isSphere = true;
    this.center = center;
    this.radius = radius;
  }
  /**
   * Sets the sphere's components by copying the given values.
   *
   * @param {Vector3} center - The center.
   * @param {number} radius - The radius.
   * @return {Sphere} A reference to this sphere.
   */
  set(center, radius) {
    this.center.copy(center);
    this.radius = radius;
    return this;
  }
  /**
   * Computes the minimum bounding sphere for list of points.
   * If the optional center point is given, it is used as the sphere's
   * center. Otherwise, the center of the axis-aligned bounding box
   * encompassing the points is calculated.
   *
   * @param {Array<Vector3>} points - A list of points in 3D space.
   * @param {Vector3} [optionalCenter] - The center of the sphere.
   * @return {Sphere} A reference to this sphere.
   */
  setFromPoints(points, optionalCenter) {
    const center = this.center;
    if (optionalCenter !== void 0) {
      center.copy(optionalCenter);
    } else {
      _box$3.setFromPoints(points).getCenter(center);
    }
    let maxRadiusSq = 0;
    for (let i = 0, il = points.length; i < il; i++) {
      maxRadiusSq = Math.max(maxRadiusSq, center.distanceToSquared(points[i]));
    }
    this.radius = Math.sqrt(maxRadiusSq);
    return this;
  }
  /**
   * Copies the values of the given sphere to this instance.
   *
   * @param {Sphere} sphere - The sphere to copy.
   * @return {Sphere} A reference to this sphere.
   */
  copy(sphere) {
    this.center.copy(sphere.center);
    this.radius = sphere.radius;
    return this;
  }
  /**
   * Returns `true` if the sphere is empty (the radius set to a negative number).
   *
   * Spheres with a radius of `0` contain only their center point and are not
   * considered to be empty.
   *
   * @return {boolean} Whether this sphere is empty or not.
   */
  isEmpty() {
    return this.radius < 0;
  }
  /**
   * Makes this sphere empty which means in encloses a zero space in 3D.
   *
   * @return {Sphere} A reference to this sphere.
   */
  makeEmpty() {
    this.center.set(0, 0, 0);
    this.radius = -1;
    return this;
  }
  /**
   * Returns `true` if this sphere contains the given point inclusive of
   * the surface of the sphere.
   *
   * @param {Vector3} point - The point to check.
   * @return {boolean} Whether this sphere contains the given point or not.
   */
  containsPoint(point) {
    return point.distanceToSquared(this.center) <= this.radius * this.radius;
  }
  /**
   * Returns the closest distance from the boundary of the sphere to the
   * given point. If the sphere contains the point, the distance will
   * be negative.
   *
   * @param {Vector3} point - The point to compute the distance to.
   * @return {number} The distance to the point.
   */
  distanceToPoint(point) {
    return point.distanceTo(this.center) - this.radius;
  }
  /**
   * Returns `true` if this sphere intersects with the given one.
   *
   * @param {Sphere} sphere - The sphere to test.
   * @return {boolean} Whether this sphere intersects with the given one or not.
   */
  intersectsSphere(sphere) {
    const radiusSum = this.radius + sphere.radius;
    return sphere.center.distanceToSquared(this.center) <= radiusSum * radiusSum;
  }
  /**
   * Returns `true` if this sphere intersects with the given box.
   *
   * @param {Box3} box - The box to test.
   * @return {boolean} Whether this sphere intersects with the given box or not.
   */
  intersectsBox(box) {
    return box.intersectsSphere(this);
  }
  /**
   * Returns `true` if this sphere intersects with the given plane.
   *
   * @param {Plane} plane - The plane to test.
   * @return {boolean} Whether this sphere intersects with the given plane or not.
   */
  intersectsPlane(plane) {
    return Math.abs(plane.distanceToPoint(this.center)) <= this.radius;
  }
  /**
   * Clamps a point within the sphere. If the point is outside the sphere, it
   * will clamp it to the closest point on the edge of the sphere. Points
   * already inside the sphere will not be affected.
   *
   * @param {Vector3} point - The plane to clamp.
   * @param {Vector3} target - The target vector that is used to store the method's result.
   * @return {Vector3} The clamped point.
   */
  clampPoint(point, target) {
    const deltaLengthSq = this.center.distanceToSquared(point);
    target.copy(point);
    if (deltaLengthSq > this.radius * this.radius) {
      target.sub(this.center).normalize();
      target.multiplyScalar(this.radius).add(this.center);
    }
    return target;
  }
  /**
   * Returns a bounding box that encloses this sphere.
   *
   * @param {Box3} target - The target box that is used to store the method's result.
   * @return {Box3} The bounding box that encloses this sphere.
   */
  getBoundingBox(target) {
    if (this.isEmpty()) {
      target.makeEmpty();
      return target;
    }
    target.set(this.center, this.center);
    target.expandByScalar(this.radius);
    return target;
  }
  /**
   * Transforms this sphere with the given 4x4 transformation matrix.
   *
   * @param {Matrix4} matrix - The transformation matrix.
   * @return {Sphere} A reference to this sphere.
   */
  applyMatrix4(matrix) {
    this.center.applyMatrix4(matrix);
    this.radius = this.radius * matrix.getMaxScaleOnAxis();
    return this;
  }
  /**
   * Translates the sphere's center by the given offset.
   *
   * @param {Vector3} offset - The offset.
   * @return {Sphere} A reference to this sphere.
   */
  translate(offset) {
    this.center.add(offset);
    return this;
  }
  /**
   * Expands the boundaries of this sphere to include the given point.
   *
   * @param {Vector3} point - The point to include.
   * @return {Sphere} A reference to this sphere.
   */
  expandByPoint(point) {
    if (this.isEmpty()) {
      this.center.copy(point);
      this.radius = 0;
      return this;
    }
    _v1$3.subVectors(point, this.center);
    const lengthSq = _v1$3.lengthSq();
    if (lengthSq > this.radius * this.radius) {
      const length = Math.sqrt(lengthSq);
      const delta = (length - this.radius) * 0.5;
      this.center.addScaledVector(_v1$3, delta / length);
      this.radius += delta;
    }
    return this;
  }
  /**
   * Expands this sphere to enclose both the original sphere and the given sphere.
   *
   * @param {Sphere} sphere - The sphere to include.
   * @return {Sphere} A reference to this sphere.
   */
  union(sphere) {
    if (sphere.isEmpty()) {
      return this;
    }
    if (this.isEmpty()) {
      this.copy(sphere);
      return this;
    }
    if (this.center.equals(sphere.center) === true) {
      this.radius = Math.max(this.radius, sphere.radius);
    } else {
      _v2$2.subVectors(sphere.center, this.center).setLength(sphere.radius);
      this.expandByPoint(_v1$3.copy(sphere.center).add(_v2$2));
      this.expandByPoint(_v1$3.copy(sphere.center).sub(_v2$2));
    }
    return this;
  }
  /**
   * Returns `true` if this sphere is equal with the given one.
   *
   * @param {Sphere} sphere - The sphere to test for equality.
   * @return {boolean} Whether this bounding sphere is equal with the given one.
   */
  equals(sphere) {
    return sphere.center.equals(this.center) && sphere.radius === this.radius;
  }
  /**
   * Returns a new sphere with copied values from this instance.
   *
   * @return {Sphere} A clone of this instance.
   */
  clone() {
    return new this.constructor().copy(this);
  }
  /**
   * Returns a serialized structure of the bounding sphere.
   *
   * @return {Object} Serialized structure with fields representing the object state.
   */
  toJSON() {
    return {
      radius: this.radius,
      center: this.center.toArray()
    };
  }
  /**
   * Returns a serialized structure of the bounding sphere.
   *
   * @param {Object} json - The serialized json to set the sphere from.
   * @return {Sphere} A reference to this bounding sphere.
   */
  fromJSON(json) {
    this.radius = json.radius;
    this.center.fromArray(json.center);
    return this;
  }
};
var _id$1 = 0;
var _m1 = /* @__PURE__ */ new Matrix4();
var _obj = /* @__PURE__ */ new Object3D();
var _offset = /* @__PURE__ */ new Vector3();
var _box$2 = /* @__PURE__ */ new Box3();
var _boxMorphTargets = /* @__PURE__ */ new Box3();
var _vector$9 = /* @__PURE__ */ new Vector3();
var BufferGeometry = class _BufferGeometry extends EventDispatcher {
  /**
   * Constructs a new geometry.
   */
  constructor() {
    super();
    this.isBufferGeometry = true;
    Object.defineProperty(this, "id", { value: _id$1++ });
    this.uuid = generateUUID();
    this.name = "";
    this.type = "BufferGeometry";
    this.index = null;
    this.indirect = null;
    this.indirectOffset = 0;
    this.attributes = {};
    this.morphAttributes = {};
    this.morphTargetsRelative = false;
    this.groups = [];
    this.boundingBox = null;
    this.boundingSphere = null;
    this.drawRange = { start: 0, count: Infinity };
    this.userData = {};
    this._transformed = false;
  }
  /**
   * Returns the index of this geometry.
   *
   * @return {?BufferAttribute} The index. Returns `null` if no index is defined.
   */
  getIndex() {
    return this.index;
  }
  /**
   * Sets the given index to this geometry.
   *
   * @param {Array<number>|BufferAttribute} index - The index to set.
   * @return {BufferGeometry} A reference to this instance.
   */
  setIndex(index) {
    if (Array.isArray(index)) {
      this.index = new (arrayNeedsUint32(index) ? Uint32BufferAttribute : Uint16BufferAttribute)(index, 1);
    } else {
      this.index = index;
    }
    return this;
  }
  /**
   * Sets the given indirect attribute to this geometry.
   *
   * @param {BufferAttribute} indirect - The attribute holding indirect draw calls.
   * @param {number|Array<number>} [indirectOffset=0] - The offset, in bytes, into the indirect drawing buffer where the value data begins. If an array is provided, multiple indirect draw calls will be made for each offset.
   * @return {BufferGeometry} A reference to this instance.
   */
  setIndirect(indirect, indirectOffset = 0) {
    this.indirect = indirect;
    this.indirectOffset = indirectOffset;
    return this;
  }
  /**
   * Returns the indirect attribute of this geometry.
   *
   * @return {?BufferAttribute} The indirect attribute. Returns `null` if no indirect attribute is defined.
   */
  getIndirect() {
    return this.indirect;
  }
  /**
   * Returns the buffer attribute for the given name.
   *
   * @param {string} name - The attribute name.
   * @return {BufferAttribute|InterleavedBufferAttribute|undefined} The buffer attribute.
   * Returns `undefined` if not attribute has been found.
   */
  getAttribute(name) {
    return this.attributes[name];
  }
  /**
   * Sets the given attribute for the given name.
   *
   * @param {string} name - The attribute name.
   * @param {BufferAttribute|InterleavedBufferAttribute} attribute - The attribute to set.
   * @return {BufferGeometry} A reference to this instance.
   */
  setAttribute(name, attribute) {
    this.attributes[name] = attribute;
    return this;
  }
  /**
   * Deletes the attribute for the given name.
   *
   * @param {string} name - The attribute name to delete.
   * @return {BufferGeometry} A reference to this instance.
   */
  deleteAttribute(name) {
    delete this.attributes[name];
    return this;
  }
  /**
   * Returns `true` if this geometry has an attribute for the given name.
   *
   * @param {string} name - The attribute name.
   * @return {boolean} Whether this geometry has an attribute for the given name or not.
   */
  hasAttribute(name) {
    return this.attributes[name] !== void 0;
  }
  /**
   * Adds a group to this geometry.
   *
   * @param {number} start - The first element in this draw call. That is the first
   * vertex for non-indexed geometry, otherwise the first triangle index.
   * @param {number} count - Specifies how many vertices (or indices) are part of this group.
   * @param {number} [materialIndex=0] - The material array index to use.
   */
  addGroup(start, count, materialIndex = 0) {
    this.groups.push({
      start,
      count,
      materialIndex
    });
  }
  /**
   * Clears all groups.
   */
  clearGroups() {
    this.groups = [];
  }
  /**
   * Sets the draw range for this geometry.
   *
   * @param {number} start - The first vertex for non-indexed geometry, otherwise the first triangle index.
   * @param {number} count - For non-indexed BufferGeometry, `count` is the number of vertices to render.
   * For indexed BufferGeometry, `count` is the number of indices to render.
   */
  setDrawRange(start, count) {
    this.drawRange.start = start;
    this.drawRange.count = count;
  }
  /**
   * Applies the given 4x4 transformation matrix to the geometry.
   *
   * @param {Matrix4} matrix - The matrix to apply.
   * @return {BufferGeometry} A reference to this instance.
   */
  applyMatrix4(matrix) {
    const position = this.attributes.position;
    if (position !== void 0) {
      position.applyMatrix4(matrix);
      position.needsUpdate = true;
    }
    const normal = this.attributes.normal;
    if (normal !== void 0) {
      const normalMatrix = new Matrix3().getNormalMatrix(matrix);
      normal.applyNormalMatrix(normalMatrix);
      normal.needsUpdate = true;
    }
    const tangent = this.attributes.tangent;
    if (tangent !== void 0) {
      tangent.transformDirection(matrix);
      tangent.needsUpdate = true;
    }
    if (this.boundingBox !== null) {
      this.computeBoundingBox();
    }
    if (this.boundingSphere !== null) {
      this.computeBoundingSphere();
    }
    this._transformed = true;
    return this;
  }
  /**
   * Applies the rotation represented by the Quaternion to the geometry.
   *
   * @param {Quaternion} q - The Quaternion to apply.
   * @return {BufferGeometry} A reference to this instance.
   */
  applyQuaternion(q) {
    _m1.makeRotationFromQuaternion(q);
    this.applyMatrix4(_m1);
    return this;
  }
  /**
   * Rotates the geometry about the X axis. This is typically done as a one time
   * operation, and not during a loop. Use {@link Object3D#rotation} for typical
   * real-time mesh rotation.
   *
   * @param {number} angle - The angle in radians.
   * @return {BufferGeometry} A reference to this instance.
   */
  rotateX(angle) {
    _m1.makeRotationX(angle);
    this.applyMatrix4(_m1);
    return this;
  }
  /**
   * Rotates the geometry about the Y axis. This is typically done as a one time
   * operation, and not during a loop. Use {@link Object3D#rotation} for typical
   * real-time mesh rotation.
   *
   * @param {number} angle - The angle in radians.
   * @return {BufferGeometry} A reference to this instance.
   */
  rotateY(angle) {
    _m1.makeRotationY(angle);
    this.applyMatrix4(_m1);
    return this;
  }
  /**
   * Rotates the geometry about the Z axis. This is typically done as a one time
   * operation, and not during a loop. Use {@link Object3D#rotation} for typical
   * real-time mesh rotation.
   *
   * @param {number} angle - The angle in radians.
   * @return {BufferGeometry} A reference to this instance.
   */
  rotateZ(angle) {
    _m1.makeRotationZ(angle);
    this.applyMatrix4(_m1);
    return this;
  }
  /**
   * Translates the geometry. This is typically done as a one time
   * operation, and not during a loop. Use {@link Object3D#position} for typical
   * real-time mesh rotation.
   *
   * @param {number} x - The x offset.
   * @param {number} y - The y offset.
   * @param {number} z - The z offset.
   * @return {BufferGeometry} A reference to this instance.
   */
  translate(x, y, z) {
    _m1.makeTranslation(x, y, z);
    this.applyMatrix4(_m1);
    return this;
  }
  /**
   * Scales the geometry. This is typically done as a one time
   * operation, and not during a loop. Use {@link Object3D#scale} for typical
   * real-time mesh rotation.
   *
   * @param {number} x - The x scale.
   * @param {number} y - The y scale.
   * @param {number} z - The z scale.
   * @return {BufferGeometry} A reference to this instance.
   */
  scale(x, y, z) {
    _m1.makeScale(x, y, z);
    this.applyMatrix4(_m1);
    return this;
  }
  /**
   * Rotates the geometry to face a point in 3D space. This is typically done as a one time
   * operation, and not during a loop. Use {@link Object3D#lookAt} for typical
   * real-time mesh rotation.
   *
   * @param {Vector3} vector - The target point.
   * @return {BufferGeometry} A reference to this instance.
   */
  lookAt(vector) {
    _obj.lookAt(vector);
    _obj.updateMatrix();
    this.applyMatrix4(_obj.matrix);
    return this;
  }
  /**
   * Center the geometry based on its bounding box.
   *
   * @return {BufferGeometry} A reference to this instance.
   */
  center() {
    this.computeBoundingBox();
    this.boundingBox.getCenter(_offset).negate();
    this.translate(_offset.x, _offset.y, _offset.z);
    return this;
  }
  /**
   * Defines a geometry by creating a `position` attribute based on the given array of points. The array
   * can hold 2D or 3D vectors. When using two-dimensional data, the `z` coordinate for all vertices is
   * set to `0`.
   *
   * If the method is used with an existing `position` attribute, the vertex data are overwritten with the
   * data from the array. The length of the array must match the vertex count.
   *
   * @param {Array<Vector2>|Array<Vector3>} points - The points.
   * @return {BufferGeometry} A reference to this instance.
   */
  setFromPoints(points) {
    const positionAttribute = this.getAttribute("position");
    if (positionAttribute === void 0) {
      const position = [];
      for (let i = 0, l = points.length; i < l; i++) {
        const point = points[i];
        position.push(point.x, point.y, point.z || 0);
      }
      this.setAttribute("position", new Float32BufferAttribute(position, 3));
    } else {
      const l = Math.min(points.length, positionAttribute.count);
      for (let i = 0; i < l; i++) {
        const point = points[i];
        positionAttribute.setXYZ(i, point.x, point.y, point.z || 0);
      }
      if (points.length > positionAttribute.count) {
        warn("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.");
      }
      positionAttribute.needsUpdate = true;
    }
    return this;
  }
  /**
   * Computes the bounding box of the geometry, and updates the `boundingBox` member.
   * The bounding box is not computed by the engine; it must be computed by your app.
   * You may need to recompute the bounding box if the geometry vertices are modified.
   */
  computeBoundingBox() {
    if (this.boundingBox === null) {
      this.boundingBox = new Box3();
    }
    const position = this.attributes.position;
    const morphAttributesPosition = this.morphAttributes.position;
    if (position && position.isGLBufferAttribute) {
      error("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.", this);
      this.boundingBox.set(
        new Vector3(-Infinity, -Infinity, -Infinity),
        new Vector3(Infinity, Infinity, Infinity)
      );
      return;
    }
    if (position !== void 0) {
      this.boundingBox.setFromBufferAttribute(position);
      if (morphAttributesPosition) {
        for (let i = 0, il = morphAttributesPosition.length; i < il; i++) {
          const morphAttribute = morphAttributesPosition[i];
          _box$2.setFromBufferAttribute(morphAttribute);
          if (this.morphTargetsRelative) {
            _vector$9.addVectors(this.boundingBox.min, _box$2.min);
            this.boundingBox.expandByPoint(_vector$9);
            _vector$9.addVectors(this.boundingBox.max, _box$2.max);
            this.boundingBox.expandByPoint(_vector$9);
          } else {
            this.boundingBox.expandByPoint(_box$2.min);
            this.boundingBox.expandByPoint(_box$2.max);
          }
        }
      }
    } else {
      this.boundingBox.makeEmpty();
    }
    if (isNaN(this.boundingBox.min.x) || isNaN(this.boundingBox.min.y) || isNaN(this.boundingBox.min.z)) {
      error('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.', this);
    }
  }
  /**
   * Computes the bounding sphere of the geometry, and updates the `boundingSphere` member.
   * The engine automatically computes the bounding sphere when it is needed, e.g., for ray casting or view frustum culling.
   * You may need to recompute the bounding sphere if the geometry vertices are modified.
   */
  computeBoundingSphere() {
    if (this.boundingSphere === null) {
      this.boundingSphere = new Sphere();
    }
    const position = this.attributes.position;
    const morphAttributesPosition = this.morphAttributes.position;
    if (position && position.isGLBufferAttribute) {
      error("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.", this);
      this.boundingSphere.set(new Vector3(), Infinity);
      return;
    }
    if (position) {
      const center = this.boundingSphere.center;
      _box$2.setFromBufferAttribute(position);
      if (morphAttributesPosition) {
        for (let i = 0, il = morphAttributesPosition.length; i < il; i++) {
          const morphAttribute = morphAttributesPosition[i];
          _boxMorphTargets.setFromBufferAttribute(morphAttribute);
          if (this.morphTargetsRelative) {
            _vector$9.addVectors(_box$2.min, _boxMorphTargets.min);
            _box$2.expandByPoint(_vector$9);
            _vector$9.addVectors(_box$2.max, _boxMorphTargets.max);
            _box$2.expandByPoint(_vector$9);
          } else {
            _box$2.expandByPoint(_boxMorphTargets.min);
            _box$2.expandByPoint(_boxMorphTargets.max);
          }
        }
      }
      _box$2.getCenter(center);
      let maxRadiusSq = 0;
      for (let i = 0, il = position.count; i < il; i++) {
        _vector$9.fromBufferAttribute(position, i);
        maxRadiusSq = Math.max(maxRadiusSq, center.distanceToSquared(_vector$9));
      }
      if (morphAttributesPosition) {
        for (let i = 0, il = morphAttributesPosition.length; i < il; i++) {
          const morphAttribute = morphAttributesPosition[i];
          const morphTargetsRelative = this.morphTargetsRelative;
          for (let j = 0, jl = morphAttribute.count; j < jl; j++) {
            _vector$9.fromBufferAttribute(morphAttribute, j);
            if (morphTargetsRelative) {
              _offset.fromBufferAttribute(position, j);
              _vector$9.add(_offset);
            }
            maxRadiusSq = Math.max(maxRadiusSq, center.distanceToSquared(_vector$9));
          }
        }
      }
      this.boundingSphere.radius = Math.sqrt(maxRadiusSq);
      if (isNaN(this.boundingSphere.radius)) {
        error('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.', this);
      }
    }
  }
  /**
   * Calculates and adds a tangent attribute to this geometry.
   *
   * The computation is only supported for indexed geometries and if position, normal, and uv attributes
   * are defined. When using a tangent space normal map, prefer the MikkTSpace algorithm provided by
   * {@link BufferGeometryUtils#computeMikkTSpaceTangents} instead.
   */
  computeTangents() {
    const index = this.index;
    const attributes = this.attributes;
    if (index === null || attributes.position === void 0 || attributes.normal === void 0 || attributes.uv === void 0) {
      error("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");
      return;
    }
    const positionAttribute = attributes.position;
    const normalAttribute = attributes.normal;
    const uvAttribute = attributes.uv;
    let tangentAttribute = this.getAttribute("tangent");
    if (tangentAttribute === void 0 || tangentAttribute.count !== positionAttribute.count) {
      tangentAttribute = new BufferAttribute(new Float32Array(4 * positionAttribute.count), 4);
      this.setAttribute("tangent", tangentAttribute);
    }
    const tan1 = [], tan2 = [];
    const used = new Uint8Array(positionAttribute.count);
    for (let i = 0; i < positionAttribute.count; i++) {
      tan1[i] = new Vector3();
      tan2[i] = new Vector3();
    }
    const vA = new Vector3(), vB = new Vector3(), vC = new Vector3(), uvA = new Vector2(), uvB = new Vector2(), uvC = new Vector2(), sdir = new Vector3(), tdir = new Vector3();
    function handleTriangle(a, b, c) {
      used[a] = used[b] = used[c] = 1;
      vA.fromBufferAttribute(positionAttribute, a);
      vB.fromBufferAttribute(positionAttribute, b);
      vC.fromBufferAttribute(positionAttribute, c);
      uvA.fromBufferAttribute(uvAttribute, a);
      uvB.fromBufferAttribute(uvAttribute, b);
      uvC.fromBufferAttribute(uvAttribute, c);
      vB.sub(vA);
      vC.sub(vA);
      uvB.sub(uvA);
      uvC.sub(uvA);
      const r = 1 / (uvB.x * uvC.y - uvC.x * uvB.y);
      if (!isFinite(r)) return;
      sdir.copy(vB).multiplyScalar(uvC.y).addScaledVector(vC, -uvB.y).multiplyScalar(r);
      tdir.copy(vC).multiplyScalar(uvB.x).addScaledVector(vB, -uvC.x).multiplyScalar(r);
      tan1[a].add(sdir);
      tan1[b].add(sdir);
      tan1[c].add(sdir);
      tan2[a].add(tdir);
      tan2[b].add(tdir);
      tan2[c].add(tdir);
    }
    let groups = this.groups;
    if (groups.length === 0) {
      groups = [{
        start: 0,
        count: index.count
      }];
    }
    for (let i = 0, il = groups.length; i < il; ++i) {
      const group = groups[i];
      const start = group.start;
      const count = group.count;
      for (let j = start, jl = start + count; j < jl; j += 3) {
        handleTriangle(
          index.getX(j + 0),
          index.getX(j + 1),
          index.getX(j + 2)
        );
      }
    }
    const tmp = new Vector3(), tmp2 = new Vector3();
    const n = new Vector3(), n2 = new Vector3();
    function handleVertex(v) {
      n.fromBufferAttribute(normalAttribute, v);
      n2.copy(n);
      const t = tan1[v];
      tmp.copy(t);
      tmp.sub(n.multiplyScalar(n.dot(t))).normalize();
      tmp2.crossVectors(n2, t);
      const test = tmp2.dot(tan2[v]);
      const w = test < 0 ? -1 : 1;
      tangentAttribute.setXYZW(v, tmp.x, tmp.y, tmp.z, w);
    }
    for (let i = 0, il = positionAttribute.count; i < il; ++i) {
      if (used[i]) handleVertex(i);
    }
    this._transformed = true;
  }
  /**
   * Computes vertex normals for the given vertex data. For indexed geometries, the method sets
   * each vertex normal to be the average of the face normals of the faces that share that vertex.
   * For non-indexed geometries, vertices are not shared, and the method sets each vertex normal
   * to be the same as the face normal.
   */
  computeVertexNormals() {
    const index = this.index;
    const positionAttribute = this.getAttribute("position");
    if (positionAttribute !== void 0) {
      let normalAttribute = this.getAttribute("normal");
      if (normalAttribute === void 0 || normalAttribute.count !== positionAttribute.count) {
        normalAttribute = new BufferAttribute(new Float32Array(positionAttribute.count * 3), 3);
        this.setAttribute("normal", normalAttribute);
      } else {
        for (let i = 0, il = normalAttribute.count; i < il; i++) {
          normalAttribute.setXYZ(i, 0, 0, 0);
        }
      }
      const pA = new Vector3(), pB = new Vector3(), pC = new Vector3();
      const nA = new Vector3(), nB = new Vector3(), nC = new Vector3();
      const cb = new Vector3(), ab = new Vector3();
      if (index) {
        for (let i = 0, il = index.count; i < il; i += 3) {
          const vA = index.getX(i + 0);
          const vB = index.getX(i + 1);
          const vC = index.getX(i + 2);
          pA.fromBufferAttribute(positionAttribute, vA);
          pB.fromBufferAttribute(positionAttribute, vB);
          pC.fromBufferAttribute(positionAttribute, vC);
          cb.subVectors(pC, pB);
          ab.subVectors(pA, pB);
          cb.cross(ab);
          nA.fromBufferAttribute(normalAttribute, vA);
          nB.fromBufferAttribute(normalAttribute, vB);
          nC.fromBufferAttribute(normalAttribute, vC);
          nA.add(cb);
          nB.add(cb);
          nC.add(cb);
          normalAttribute.setXYZ(vA, nA.x, nA.y, nA.z);
          normalAttribute.setXYZ(vB, nB.x, nB.y, nB.z);
          normalAttribute.setXYZ(vC, nC.x, nC.y, nC.z);
        }
      } else {
        for (let i = 0, il = positionAttribute.count; i < il; i += 3) {
          pA.fromBufferAttribute(positionAttribute, i + 0);
          pB.fromBufferAttribute(positionAttribute, i + 1);
          pC.fromBufferAttribute(positionAttribute, i + 2);
          cb.subVectors(pC, pB);
          ab.subVectors(pA, pB);
          cb.cross(ab);
          normalAttribute.setXYZ(i + 0, cb.x, cb.y, cb.z);
          normalAttribute.setXYZ(i + 1, cb.x, cb.y, cb.z);
          normalAttribute.setXYZ(i + 2, cb.x, cb.y, cb.z);
        }
      }
      this.normalizeNormals();
      normalAttribute.needsUpdate = true;
    }
  }
  /**
   * Ensures every normal vector in a geometry will have a magnitude of `1`. This will
   * correct lighting on the geometry surfaces.
   */
  normalizeNormals() {
    const normals = this.attributes.normal;
    for (let i = 0, il = normals.count; i < il; i++) {
      _vector$9.fromBufferAttribute(normals, i);
      _vector$9.normalize();
      normals.setXYZ(i, _vector$9.x, _vector$9.y, _vector$9.z);
    }
  }
  /**
   * Return a new non-index version of this indexed geometry. If the geometry
   * is already non-indexed, the method is a NOOP.
   *
   * @return {BufferGeometry} The non-indexed version of this indexed geometry.
   */
  toNonIndexed() {
    function convertBufferAttribute(attribute, indices2) {
      const array = attribute.array;
      const itemSize = attribute.itemSize;
      const normalized = attribute.normalized;
      const array2 = new array.constructor(indices2.length * itemSize);
      let index = 0, index2 = 0;
      for (let i = 0, l = indices2.length; i < l; i++) {
        if (attribute.isInterleavedBufferAttribute) {
          index = indices2[i] * attribute.data.stride + attribute.offset;
        } else {
          index = indices2[i] * itemSize;
        }
        for (let j = 0; j < itemSize; j++) {
          array2[index2++] = array[index++];
        }
      }
      return new BufferAttribute(array2, itemSize, normalized);
    }
    if (this.index === null) {
      warn("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.");
      return this;
    }
    const geometry2 = new _BufferGeometry();
    const indices = this.index.array;
    const attributes = this.attributes;
    for (const name in attributes) {
      const attribute = attributes[name];
      const newAttribute = convertBufferAttribute(attribute, indices);
      geometry2.setAttribute(name, newAttribute);
    }
    const morphAttributes = this.morphAttributes;
    for (const name in morphAttributes) {
      const morphArray = [];
      const morphAttribute = morphAttributes[name];
      for (let i = 0, il = morphAttribute.length; i < il; i++) {
        const attribute = morphAttribute[i];
        const newAttribute = convertBufferAttribute(attribute, indices);
        morphArray.push(newAttribute);
      }
      geometry2.morphAttributes[name] = morphArray;
    }
    geometry2.morphTargetsRelative = this.morphTargetsRelative;
    const groups = this.groups;
    for (let i = 0, l = groups.length; i < l; i++) {
      const group = groups[i];
      geometry2.addGroup(group.start, group.count, group.materialIndex);
    }
    return geometry2;
  }
  /**
   * Serializes the geometry into JSON.
   *
   * @return {Object} A JSON object representing the serialized geometry.
   */
  toJSON() {
    const data = {
      metadata: {
        version: 4.7,
        type: "BufferGeometry",
        generator: "BufferGeometry.toJSON"
      }
    };
    data.uuid = this.uuid;
    data.type = this.parameters !== void 0 && this._transformed === true ? "BufferGeometry" : this.type;
    data.name = this.name;
    if (Object.keys(this.userData).length > 0) data.userData = this.userData;
    if (this.parameters !== void 0 && this._transformed !== true) {
      const parameters = this.parameters;
      for (const key in parameters) {
        if (parameters[key] !== void 0) data[key] = parameters[key];
      }
      return data;
    }
    data.data = { attributes: {} };
    const index = this.index;
    if (index !== null) {
      data.data.index = {
        type: index.array.constructor.name,
        array: Array.prototype.slice.call(index.array)
      };
    }
    const attributes = this.attributes;
    for (const key in attributes) {
      const attribute = attributes[key];
      data.data.attributes[key] = attribute.toJSON(data.data);
    }
    const morphAttributes = {};
    let hasMorphAttributes = false;
    for (const key in this.morphAttributes) {
      const attributeArray = this.morphAttributes[key];
      const array = [];
      for (let i = 0, il = attributeArray.length; i < il; i++) {
        const attribute = attributeArray[i];
        array.push(attribute.toJSON(data.data));
      }
      if (array.length > 0) {
        morphAttributes[key] = array;
        hasMorphAttributes = true;
      }
    }
    if (hasMorphAttributes) {
      data.data.morphAttributes = morphAttributes;
      data.data.morphTargetsRelative = this.morphTargetsRelative;
    }
    const groups = this.groups;
    if (groups.length > 0) {
      data.data.groups = JSON.parse(JSON.stringify(groups));
    }
    const boundingSphere = this.boundingSphere;
    if (boundingSphere !== null) {
      data.data.boundingSphere = boundingSphere.toJSON();
    }
    return data;
  }
  /**
   * Returns a new geometry with copied values from this instance.
   *
   * @return {BufferGeometry} A clone of this instance.
   */
  clone() {
    return new this.constructor().copy(this);
  }
  /**
   * Copies the values of the given geometry to this instance.
   *
   * @param {BufferGeometry} source - The geometry to copy.
   * @return {BufferGeometry} A reference to this instance.
   */
  copy(source) {
    this.index = null;
    this.attributes = {};
    this.morphAttributes = {};
    this.groups = [];
    this.boundingBox = null;
    this.boundingSphere = null;
    const data = {};
    this.name = source.name;
    const index = source.index;
    if (index !== null) {
      this.setIndex(index.clone());
    }
    const attributes = source.attributes;
    for (const name in attributes) {
      const attribute = attributes[name];
      this.setAttribute(name, attribute.clone(data));
    }
    const morphAttributes = source.morphAttributes;
    for (const name in morphAttributes) {
      const array = [];
      const morphAttribute = morphAttributes[name];
      for (let i = 0, l = morphAttribute.length; i < l; i++) {
        array.push(morphAttribute[i].clone(data));
      }
      this.morphAttributes[name] = array;
    }
    this.morphTargetsRelative = source.morphTargetsRelative;
    const groups = source.groups;
    for (let i = 0, l = groups.length; i < l; i++) {
      const group = groups[i];
      this.addGroup(group.start, group.count, group.materialIndex);
    }
    const boundingBox = source.boundingBox;
    if (boundingBox !== null) {
      this.boundingBox = boundingBox.clone();
    }
    const boundingSphere = source.boundingSphere;
    if (boundingSphere !== null) {
      this.boundingSphere = boundingSphere.clone();
    }
    this.drawRange.start = source.drawRange.start;
    this.drawRange.count = source.drawRange.count;
    this.userData = source.userData;
    this._transformed = source._transformed;
    return this;
  }
  /**
   * Frees the GPU-related resources allocated by this instance. Call this
   * method whenever this instance is no longer used in your app.
   *
   * @fires BufferGeometry#dispose
   */
  dispose() {
    this.dispatchEvent({ type: "dispose" });
  }
};
function convertArray(array, type) {
  if (!array || array.constructor === type) return array;
  if (typeof type.BYTES_PER_ELEMENT === "number") {
    return new type(array);
  }
  return Array.prototype.slice.call(array);
}
function hasTangents(settings) {
  return settings !== void 0 && settings.inTangents !== void 0 && settings.outTangents !== void 0;
}
var Interpolant = class {
  /**
   * Constructs a new interpolant.
   *
   * @param {TypedArray} parameterPositions - The parameter positions hold the interpolation factors.
   * @param {TypedArray} sampleValues - The sample values.
   * @param {number} sampleSize - The sample size
   * @param {TypedArray} [resultBuffer] - The result buffer.
   */
  constructor(parameterPositions, sampleValues, sampleSize, resultBuffer) {
    this.parameterPositions = parameterPositions;
    this._cachedIndex = 0;
    this.resultBuffer = resultBuffer !== void 0 ? resultBuffer : new sampleValues.constructor(sampleSize);
    this.sampleValues = sampleValues;
    this.valueSize = sampleSize;
    this.settings = null;
    this.DefaultSettings_ = {};
  }
  /**
   * Evaluate the interpolant at position `t`.
   *
   * @param {number} t - The interpolation factor.
   * @return {TypedArray} The result buffer.
   */
  evaluate(t) {
    const pp = this.parameterPositions;
    let i1 = this._cachedIndex, t1 = pp[i1], t0 = pp[i1 - 1];
    validate_interval: {
      seek: {
        let right;
        linear_scan: {
          forward_scan: if (!(t < t1)) {
            for (let giveUpAt = i1 + 2; ; ) {
              if (t1 === void 0) {
                if (t < t0) break forward_scan;
                i1 = pp.length;
                this._cachedIndex = i1;
                return this.copySampleValue_(i1 - 1);
              }
              if (i1 === giveUpAt) break;
              t0 = t1;
              t1 = pp[++i1];
              if (t < t1) {
                break seek;
              }
            }
            right = pp.length;
            break linear_scan;
          }
          if (!(t >= t0)) {
            const t1global = pp[1];
            if (t < t1global) {
              i1 = 2;
              t0 = t1global;
            }
            for (let giveUpAt = i1 - 2; ; ) {
              if (t0 === void 0) {
                this._cachedIndex = 0;
                return this.copySampleValue_(0);
              }
              if (i1 === giveUpAt) break;
              t1 = t0;
              t0 = pp[--i1 - 1];
              if (t >= t0) {
                break seek;
              }
            }
            right = i1;
            i1 = 0;
            break linear_scan;
          }
          break validate_interval;
        }
        while (i1 < right) {
          const mid = i1 + right >>> 1;
          if (t < pp[mid]) {
            right = mid;
          } else {
            i1 = mid + 1;
          }
        }
        t1 = pp[i1];
        t0 = pp[i1 - 1];
        if (t0 === void 0) {
          this._cachedIndex = 0;
          return this.copySampleValue_(0);
        }
        if (t1 === void 0) {
          i1 = pp.length;
          this._cachedIndex = i1;
          return this.copySampleValue_(i1 - 1);
        }
      }
      this._cachedIndex = i1;
      this.intervalChanged_(i1, t0, t1);
    }
    return this.interpolate_(i1, t0, t, t1);
  }
  /**
   * Returns the interpolation settings.
   *
   * @return {Object} The interpolation settings.
   */
  getSettings_() {
    return this.settings || this.DefaultSettings_;
  }
  /**
   * Copies a sample value to the result buffer.
   *
   * @param {number} index - An index into the sample value buffer.
   * @return {TypedArray} The result buffer.
   */
  copySampleValue_(index) {
    const result = this.resultBuffer, values = this.sampleValues, stride = this.valueSize, offset = index * stride;
    for (let i = 0; i !== stride; ++i) {
      result[i] = values[offset + i];
    }
    return result;
  }
  /**
   * Copies a sample value to the result buffer.
   *
   * @abstract
   * @param {number} i1 - An index into the sample value buffer.
   * @param {number} t0 - The previous interpolation factor.
   * @param {number} t - The current interpolation factor.
   * @param {number} t1 - The next interpolation factor.
   * @return {TypedArray} The result buffer.
   */
  interpolate_() {
    throw new Error("THREE.Interpolant: Call to abstract method.");
  }
  /**
   * Optional method that is executed when the interval has changed.
   *
   * @param {number} i1 - An index into the sample value buffer.
   * @param {number} t0 - The previous interpolation factor.
   * @param {number} t1 - The next interpolation factor.
   */
  intervalChanged_() {
  }
};
var CubicInterpolant = class extends Interpolant {
  /**
   * Constructs a new cubic interpolant.
   *
   * @param {TypedArray} parameterPositions - The parameter positions hold the interpolation factors.
   * @param {TypedArray} sampleValues - The sample values.
   * @param {number} sampleSize - The sample size
   * @param {TypedArray} [resultBuffer] - The result buffer.
   */
  constructor(parameterPositions, sampleValues, sampleSize, resultBuffer) {
    super(parameterPositions, sampleValues, sampleSize, resultBuffer);
    this._weightPrev = -0;
    this._offsetPrev = -0;
    this._weightNext = -0;
    this._offsetNext = -0;
    this.DefaultSettings_ = {
      endingStart: ZeroCurvatureEnding,
      endingEnd: ZeroCurvatureEnding
    };
  }
  intervalChanged_(i1, t0, t1) {
    const pp = this.parameterPositions;
    let iPrev = i1 - 2, iNext = i1 + 1, tPrev = pp[iPrev], tNext = pp[iNext];
    if (tPrev === void 0) {
      switch (this.getSettings_().endingStart) {
        case ZeroSlopeEnding:
          iPrev = i1;
          tPrev = 2 * t0 - t1;
          break;
        case WrapAroundEnding:
          iPrev = pp.length - 2;
          tPrev = t0 + pp[iPrev] - pp[iPrev + 1];
          break;
        default:
          iPrev = i1;
          tPrev = t1;
      }
    }
    if (tNext === void 0) {
      switch (this.getSettings_().endingEnd) {
        case ZeroSlopeEnding:
          iNext = i1;
          tNext = 2 * t1 - t0;
          break;
        case WrapAroundEnding:
          iNext = 1;
          tNext = t1 + pp[1] - pp[0];
          break;
        default:
          iNext = i1 - 1;
          tNext = t0;
      }
    }
    const halfDt = (t1 - t0) * 0.5, stride = this.valueSize;
    this._weightPrev = halfDt / (t0 - tPrev);
    this._weightNext = halfDt / (tNext - t1);
    this._offsetPrev = iPrev * stride;
    this._offsetNext = iNext * stride;
  }
  interpolate_(i1, t0, t, t1) {
    const result = this.resultBuffer, values = this.sampleValues, stride = this.valueSize, o1 = i1 * stride, o0 = o1 - stride, oP = this._offsetPrev, oN = this._offsetNext, wP = this._weightPrev, wN = this._weightNext, p = (t - t0) / (t1 - t0), pp = p * p, ppp = pp * p;
    const sP = -wP * ppp + 2 * wP * pp - wP * p;
    const s0 = (1 + wP) * ppp + (-1.5 - 2 * wP) * pp + (-0.5 + wP) * p + 1;
    const s1 = (-1 - wN) * ppp + (1.5 + wN) * pp + 0.5 * p;
    const sN = wN * ppp - wN * pp;
    for (let i = 0; i !== stride; ++i) {
      result[i] = sP * values[oP + i] + s0 * values[o0 + i] + s1 * values[o1 + i] + sN * values[oN + i];
    }
    return result;
  }
};
var LinearInterpolant = class extends Interpolant {
  /**
   * Constructs a new linear interpolant.
   *
   * @param {TypedArray} parameterPositions - The parameter positions hold the interpolation factors.
   * @param {TypedArray} sampleValues - The sample values.
   * @param {number} sampleSize - The sample size
   * @param {TypedArray} [resultBuffer] - The result buffer.
   */
  constructor(parameterPositions, sampleValues, sampleSize, resultBuffer) {
    super(parameterPositions, sampleValues, sampleSize, resultBuffer);
  }
  interpolate_(i1, t0, t, t1) {
    const result = this.resultBuffer, values = this.sampleValues, stride = this.valueSize, offset1 = i1 * stride, offset0 = offset1 - stride, weight1 = (t - t0) / (t1 - t0), weight0 = 1 - weight1;
    for (let i = 0; i !== stride; ++i) {
      result[i] = values[offset0 + i] * weight0 + values[offset1 + i] * weight1;
    }
    return result;
  }
};
var DiscreteInterpolant = class extends Interpolant {
  /**
   * Constructs a new discrete interpolant.
   *
   * @param {TypedArray} parameterPositions - The parameter positions hold the interpolation factors.
   * @param {TypedArray} sampleValues - The sample values.
   * @param {number} sampleSize - The sample size
   * @param {TypedArray} [resultBuffer] - The result buffer.
   */
  constructor(parameterPositions, sampleValues, sampleSize, resultBuffer) {
    super(parameterPositions, sampleValues, sampleSize, resultBuffer);
  }
  interpolate_(i1) {
    return this.copySampleValue_(i1 - 1);
  }
};
var BezierInterpolant = class extends Interpolant {
  interpolate_(i1, t0, t, t1) {
    const result = this.resultBuffer;
    const values = this.sampleValues;
    const stride = this.valueSize;
    const offset1 = i1 * stride;
    const offset0 = offset1 - stride;
    const inTangents = this.inTangents;
    const outTangents = this.outTangents;
    if (!inTangents || !outTangents) {
      const weight1 = (t - t0) / (t1 - t0);
      const weight0 = 1 - weight1;
      for (let i = 0; i !== stride; ++i) {
        result[i] = values[offset0 + i] * weight0 + values[offset1 + i] * weight1;
      }
      return result;
    }
    const tangentStride = stride * 2;
    const i0 = i1 - 1;
    for (let i = 0; i !== stride; ++i) {
      const v0 = values[offset0 + i];
      const v1 = values[offset1 + i];
      const outTangentOffset = i0 * tangentStride + i * 2;
      const c0x = outTangents[outTangentOffset];
      const c0y = outTangents[outTangentOffset + 1];
      const inTangentOffset = i1 * tangentStride + i * 2;
      const c1x = inTangents[inTangentOffset];
      const c1y = inTangents[inTangentOffset + 1];
      const s = solveBezierParameter(t, t0, c0x, c1x, t1);
      result[i] = cubicBezier(s, v0, c0y, c1y, v1);
    }
    return result;
  }
};
function cubicBezier(s, p0, p1, p2, p3) {
  const k = 1 - s;
  return k * k * k * p0 + 3 * k * k * s * p1 + 3 * k * s * s * p2 + s * s * s * p3;
}
function cubicBezierSlope(s, p0, p1, p2, p3) {
  const k = 1 - s;
  return 3 * k * k * (p1 - p0) + 6 * k * s * (p2 - p1) + 3 * s * s * (p3 - p2);
}
function solveBezierParameter(x, x0, x1, x2, x3) {
  let s = (x - x0) / (x3 - x0);
  for (let i = 0; i < 8; i++) {
    const error2 = cubicBezier(s, x0, x1, x2, x3) - x;
    if (Math.abs(error2) < 1e-10) break;
    const slope = cubicBezierSlope(s, x0, x1, x2, x3);
    if (Math.abs(slope) < 1e-10) break;
    s = Math.max(0, Math.min(1, s - error2 / slope));
  }
  return s;
}
var KeyframeTrack = class {
  /**
   * Constructs a new keyframe track.
   *
   * @param {string} name - The keyframe track's name.
   * @param {Array<number>} times - A list of keyframe times.
   * @param {Array<number|string|boolean>} values - A list of keyframe values.
   * @param {(InterpolateLinear|InterpolateDiscrete|InterpolateSmooth|InterpolateBezier)} [interpolation] - The interpolation type.
   */
  constructor(name, times, values, interpolation) {
    if (name === void 0) throw new Error("THREE.KeyframeTrack: track name is undefined");
    if (times === void 0 || times.length === 0) throw new Error("THREE.KeyframeTrack: no keyframes in track named " + name);
    this.name = name;
    this.times = convertArray(times, this.TimeBufferType);
    this.values = convertArray(values, this.ValueBufferType);
    this.setInterpolation(interpolation || this.DefaultInterpolation);
  }
  /**
   * Converts the keyframe track to JSON.
   *
   * @static
   * @param {KeyframeTrack} track - The keyframe track to serialize.
   * @return {Object} The serialized keyframe track as JSON.
   */
  static toJSON(track) {
    const trackType = track.constructor;
    let json;
    if (trackType.toJSON !== this.toJSON) {
      json = trackType.toJSON(track);
    } else {
      json = {
        "name": track.name,
        "times": convertArray(track.times, Array),
        "values": convertArray(track.values, Array)
      };
      const interpolation = track.getInterpolation();
      if (interpolation !== track.DefaultInterpolation) {
        json.interpolation = interpolation;
      }
      if (hasTangents(track.settings)) {
        json.settings = {
          inTangents: convertArray(track.settings.inTangents, Array),
          outTangents: convertArray(track.settings.outTangents, Array)
        };
      }
    }
    json.type = track.ValueTypeName;
    return json;
  }
  /**
   * Factory method for creating a new discrete interpolant.
   *
   * @static
   * @param {TypedArray} [result] - The result buffer.
   * @return {DiscreteInterpolant} The new interpolant.
   */
  InterpolantFactoryMethodDiscrete(result) {
    return new DiscreteInterpolant(this.times, this.values, this.getValueSize(), result);
  }
  /**
   * Factory method for creating a new linear interpolant.
   *
   * @static
   * @param {TypedArray} [result] - The result buffer.
   * @return {LinearInterpolant} The new interpolant.
   */
  InterpolantFactoryMethodLinear(result) {
    return new LinearInterpolant(this.times, this.values, this.getValueSize(), result);
  }
  /**
   * Factory method for creating a new smooth interpolant.
   *
   * @static
   * @param {TypedArray} [result] - The result buffer.
   * @return {CubicInterpolant} The new interpolant.
   */
  InterpolantFactoryMethodSmooth(result) {
    return new CubicInterpolant(this.times, this.values, this.getValueSize(), result);
  }
  /**
   * Factory method for creating a new Bezier interpolant.
   *
   * The Bezier interpolant requires tangent data to be set via the `settings` property
   * on the track before creating the interpolant. The settings should contain:
   * - `inTangents`: Float32Array with [time, value] pairs per keyframe per component
   * - `outTangents`: Float32Array with [time, value] pairs per keyframe per component
   *
   * @static
   * @param {TypedArray} [result] - The result buffer.
   * @return {BezierInterpolant} The new interpolant.
   */
  InterpolantFactoryMethodBezier(result) {
    const interpolant = new BezierInterpolant(this.times, this.values, this.getValueSize(), result);
    if (this.settings) {
      interpolant.inTangents = this.settings.inTangents;
      interpolant.outTangents = this.settings.outTangents;
    }
    return interpolant;
  }
  /**
   * Defines the interpolation factor method for this keyframe track.
   *
   * @param {(InterpolateLinear|InterpolateDiscrete|InterpolateSmooth|InterpolateBezier)} interpolation - The interpolation type.
   * @return {KeyframeTrack} A reference to this keyframe track.
   */
  setInterpolation(interpolation) {
    let factoryMethod;
    switch (interpolation) {
      case InterpolateDiscrete:
        factoryMethod = this.InterpolantFactoryMethodDiscrete;
        break;
      case InterpolateLinear:
        factoryMethod = this.InterpolantFactoryMethodLinear;
        break;
      case InterpolateSmooth:
        factoryMethod = this.InterpolantFactoryMethodSmooth;
        break;
      case InterpolateBezier:
        factoryMethod = this.InterpolantFactoryMethodBezier;
        break;
    }
    if (factoryMethod === void 0) {
      const message = "unsupported interpolation for " + this.ValueTypeName + " keyframe track named " + this.name;
      if (this.createInterpolant === void 0) {
        if (interpolation !== this.DefaultInterpolation) {
          this.setInterpolation(this.DefaultInterpolation);
        } else {
          throw new Error(message);
        }
      }
      warn("KeyframeTrack:", message);
      return this;
    }
    this.createInterpolant = factoryMethod;
    return this;
  }
  /**
   * Returns the current interpolation type.
   *
   * @return {(InterpolateLinear|InterpolateDiscrete|InterpolateSmooth|InterpolateBezier)} The interpolation type.
   */
  getInterpolation() {
    switch (this.createInterpolant) {
      case this.InterpolantFactoryMethodDiscrete:
        return InterpolateDiscrete;
      case this.InterpolantFactoryMethodLinear:
        return InterpolateLinear;
      case this.InterpolantFactoryMethodSmooth:
        return InterpolateSmooth;
      case this.InterpolantFactoryMethodBezier:
        return InterpolateBezier;
    }
  }
  /**
   * Returns the value size.
   *
   * @return {number} The value size.
   */
  getValueSize() {
    return this.values.length / this.times.length;
  }
  /**
   * Moves all keyframes either forward or backward in time.
   *
   * @param {number} timeOffset - The offset to move the time values.
   * @return {KeyframeTrack} A reference to this keyframe track.
   */
  shift(timeOffset) {
    if (timeOffset !== 0) {
      const times = this.times;
      for (let i = 0, n = times.length; i !== n; ++i) {
        times[i] += timeOffset;
      }
      if (hasTangents(this.settings)) {
        shiftTangentTimes(this.settings.inTangents, timeOffset);
        shiftTangentTimes(this.settings.outTangents, timeOffset);
      }
    }
    return this;
  }
  /**
   * Scale all keyframe times by a factor (useful for frame - seconds conversions).
   *
   * @param {number} timeScale - The time scale.
   * @return {KeyframeTrack} A reference to this keyframe track.
   */
  scale(timeScale) {
    if (timeScale !== 1) {
      const times = this.times;
      for (let i = 0, n = times.length; i !== n; ++i) {
        times[i] *= timeScale;
      }
      if (hasTangents(this.settings)) {
        scaleTangentTimes(this.settings.inTangents, timeScale);
        scaleTangentTimes(this.settings.outTangents, timeScale);
      }
    }
    return this;
  }
  /**
   * Removes keyframes before and after animation without changing any values within the defined time range.
   *
   * Note: The method does not shift around keys to the start of the track time, because for interpolated
   * keys this will change their values
   *
   * @param {number} startTime - The start time.
   * @param {number} endTime - The end time.
   * @return {KeyframeTrack} A reference to this keyframe track.
   */
  trim(startTime, endTime) {
    const times = this.times, nKeys = times.length;
    let from = 0, to = nKeys - 1;
    while (from !== nKeys && times[from] < startTime) {
      ++from;
    }
    while (to !== -1 && times[to] > endTime) {
      --to;
    }
    ++to;
    if (from !== 0 || to !== nKeys) {
      if (from >= to) {
        to = Math.max(to, 1);
        from = to - 1;
      }
      const stride = this.getValueSize();
      this.times = times.slice(from, to);
      this.values = this.values.slice(from * stride, to * stride);
    }
    return this;
  }
  /**
   * Performs minimal validation on the keyframe track. Returns `true` if the values
   * are valid.
   *
   * @return {boolean} Whether the keyframes are valid or not.
   */
  validate() {
    let valid = true;
    const valueSize = this.getValueSize();
    if (valueSize - Math.floor(valueSize) !== 0) {
      error("KeyframeTrack: Invalid value size in track.", this);
      valid = false;
    }
    const times = this.times, values = this.values, nKeys = times.length;
    if (nKeys === 0) {
      error("KeyframeTrack: Track is empty.", this);
      valid = false;
    }
    let prevTime = null;
    for (let i = 0; i !== nKeys; i++) {
      const currTime = times[i];
      if (typeof currTime === "number" && isNaN(currTime)) {
        error("KeyframeTrack: Time is not a valid number.", this, i, currTime);
        valid = false;
        break;
      }
      if (prevTime !== null && prevTime > currTime) {
        error("KeyframeTrack: Out of order keys.", this, i, currTime, prevTime);
        valid = false;
        break;
      }
      prevTime = currTime;
    }
    if (values !== void 0) {
      if (isTypedArray(values)) {
        for (let i = 0, n = values.length; i !== n; ++i) {
          const value = values[i];
          if (isNaN(value)) {
            error("KeyframeTrack: Value is not a valid number.", this, i, value);
            valid = false;
            break;
          }
        }
      }
    }
    return valid;
  }
  /**
   * Optimizes this keyframe track by removing equivalent sequential keys (which are
   * common in morph target sequences).
   *
   * @return {KeyframeTrack} A reference to this keyframe track.
   */
  optimize() {
    const times = this.times.slice(), values = this.values.slice(), stride = this.getValueSize(), smoothInterpolation = this.getInterpolation() === InterpolateSmooth, lastIndex = times.length - 1;
    let writeIndex = 1;
    for (let i = 1; i < lastIndex; ++i) {
      let keep = false;
      const time = times[i];
      const timeNext = times[i + 1];
      if (time !== timeNext && (i !== 1 || time !== times[0])) {
        if (!smoothInterpolation) {
          const offset = i * stride, offsetP = offset - stride, offsetN = offset + stride;
          for (let j = 0; j !== stride; ++j) {
            const value = values[offset + j];
            if (value !== values[offsetP + j] || value !== values[offsetN + j]) {
              keep = true;
              break;
            }
          }
        } else {
          keep = true;
        }
      }
      if (keep) {
        if (i !== writeIndex) {
          times[writeIndex] = times[i];
          const readOffset = i * stride, writeOffset = writeIndex * stride;
          for (let j = 0; j !== stride; ++j) {
            values[writeOffset + j] = values[readOffset + j];
          }
        }
        ++writeIndex;
      }
    }
    if (lastIndex > 0) {
      times[writeIndex] = times[lastIndex];
      for (let readOffset = lastIndex * stride, writeOffset = writeIndex * stride, j = 0; j !== stride; ++j) {
        values[writeOffset + j] = values[readOffset + j];
      }
      ++writeIndex;
    }
    if (writeIndex !== times.length) {
      this.times = times.slice(0, writeIndex);
      this.values = values.slice(0, writeIndex * stride);
    } else {
      this.times = times;
      this.values = values;
    }
    return this;
  }
  /**
   * Returns a new keyframe track with copied values from this instance.
   *
   * @return {KeyframeTrack} A clone of this instance.
   */
  clone() {
    const times = this.times.slice();
    const values = this.values.slice();
    const TypedKeyframeTrack = this.constructor;
    const track = new TypedKeyframeTrack(this.name, times, values);
    track.createInterpolant = this.createInterpolant;
    if (hasTangents(this.settings)) {
      track.settings = {
        inTangents: this.settings.inTangents.slice(),
        outTangents: this.settings.outTangents.slice()
      };
    }
    return track;
  }
};
function shiftTangentTimes(tangents, timeOffset) {
  for (let i = 0, n = tangents.length; i !== n; i += 2) {
    tangents[i] += timeOffset;
  }
}
function scaleTangentTimes(tangents, timeScale) {
  for (let i = 0, n = tangents.length; i !== n; i += 2) {
    tangents[i] *= timeScale;
  }
}
KeyframeTrack.prototype.ValueTypeName = "";
KeyframeTrack.prototype.TimeBufferType = Float32Array;
KeyframeTrack.prototype.ValueBufferType = Float32Array;
KeyframeTrack.prototype.DefaultInterpolation = InterpolateLinear;
var BooleanKeyframeTrack = class extends KeyframeTrack {
  /**
   * Constructs a new boolean keyframe track.
   *
   * This keyframe track type has no `interpolation` parameter because the
   * interpolation is always discrete.
   *
   * @param {string} name - The keyframe track's name.
   * @param {Array<number>} times - A list of keyframe times.
   * @param {Array<boolean>} values - A list of keyframe values.
   */
  constructor(name, times, values) {
    super(name, times, values);
  }
};
BooleanKeyframeTrack.prototype.ValueTypeName = "bool";
BooleanKeyframeTrack.prototype.ValueBufferType = Array;
BooleanKeyframeTrack.prototype.DefaultInterpolation = InterpolateDiscrete;
BooleanKeyframeTrack.prototype.InterpolantFactoryMethodLinear = void 0;
BooleanKeyframeTrack.prototype.InterpolantFactoryMethodSmooth = void 0;
var ColorKeyframeTrack = class extends KeyframeTrack {
  /**
   * Constructs a new color keyframe track.
   *
   * @param {string} name - The keyframe track's name.
   * @param {Array<number>} times - A list of keyframe times.
   * @param {Array<number>} values - A list of keyframe values.
   * @param {(InterpolateLinear|InterpolateDiscrete|InterpolateSmooth)} [interpolation] - The interpolation type.
   */
  constructor(name, times, values, interpolation) {
    super(name, times, values, interpolation);
  }
};
ColorKeyframeTrack.prototype.ValueTypeName = "color";
var NumberKeyframeTrack = class extends KeyframeTrack {
  /**
   * Constructs a new number keyframe track.
   *
   * @param {string} name - The keyframe track's name.
   * @param {Array<number>} times - A list of keyframe times.
   * @param {Array<number>} values - A list of keyframe values.
   * @param {(InterpolateLinear|InterpolateDiscrete|InterpolateSmooth)} [interpolation] - The interpolation type.
   */
  constructor(name, times, values, interpolation) {
    super(name, times, values, interpolation);
  }
};
NumberKeyframeTrack.prototype.ValueTypeName = "number";
var QuaternionLinearInterpolant = class extends Interpolant {
  /**
   * Constructs a new SLERP interpolant.
   *
   * @param {TypedArray} parameterPositions - The parameter positions hold the interpolation factors.
   * @param {TypedArray} sampleValues - The sample values.
   * @param {number} sampleSize - The sample size
   * @param {TypedArray} [resultBuffer] - The result buffer.
   */
  constructor(parameterPositions, sampleValues, sampleSize, resultBuffer) {
    super(parameterPositions, sampleValues, sampleSize, resultBuffer);
  }
  interpolate_(i1, t0, t, t1) {
    const result = this.resultBuffer, values = this.sampleValues, stride = this.valueSize, alpha = (t - t0) / (t1 - t0);
    let offset = i1 * stride;
    for (let end = offset + stride; offset !== end; offset += 4) {
      Quaternion.slerpFlat(result, 0, values, offset - stride, values, offset, alpha);
    }
    return result;
  }
};
var QuaternionKeyframeTrack = class extends KeyframeTrack {
  /**
   * Constructs a new Quaternion keyframe track.
   *
   * @param {string} name - The keyframe track's name.
   * @param {Array<number>} times - A list of keyframe times.
   * @param {Array<number>} values - A list of keyframe values.
   * @param {(InterpolateLinear|InterpolateDiscrete|InterpolateSmooth)} [interpolation] - The interpolation type.
   */
  constructor(name, times, values, interpolation) {
    super(name, times, values, interpolation);
  }
  /**
   * Overwritten so the method returns Quaternion based interpolant.
   *
   * @static
   * @param {TypedArray} [result] - The result buffer.
   * @return {QuaternionLinearInterpolant} The new interpolant.
   */
  InterpolantFactoryMethodLinear(result) {
    return new QuaternionLinearInterpolant(this.times, this.values, this.getValueSize(), result);
  }
};
QuaternionKeyframeTrack.prototype.ValueTypeName = "quaternion";
QuaternionKeyframeTrack.prototype.InterpolantFactoryMethodSmooth = void 0;
var StringKeyframeTrack = class extends KeyframeTrack {
  /**
   * Constructs a new string keyframe track.
   *
   * This keyframe track type has no `interpolation` parameter because the
   * interpolation is always discrete.
   *
   * @param {string} name - The keyframe track's name.
   * @param {Array<number>} times - A list of keyframe times.
   * @param {Array<string>} values - A list of keyframe values.
   */
  constructor(name, times, values) {
    super(name, times, values);
  }
};
StringKeyframeTrack.prototype.ValueTypeName = "string";
StringKeyframeTrack.prototype.ValueBufferType = Array;
StringKeyframeTrack.prototype.DefaultInterpolation = InterpolateDiscrete;
StringKeyframeTrack.prototype.InterpolantFactoryMethodLinear = void 0;
StringKeyframeTrack.prototype.InterpolantFactoryMethodSmooth = void 0;
var VectorKeyframeTrack = class extends KeyframeTrack {
  /**
   * Constructs a new vector keyframe track.
   *
   * @param {string} name - The keyframe track's name.
   * @param {Array<number>} times - A list of keyframe times.
   * @param {Array<number>} values - A list of keyframe values.
   * @param {(InterpolateLinear|InterpolateDiscrete|InterpolateSmooth)} [interpolation] - The interpolation type.
   */
  constructor(name, times, values, interpolation) {
    super(name, times, values, interpolation);
  }
};
VectorKeyframeTrack.prototype.ValueTypeName = "vector";
var LoadingManager = class {
  /**
   * Constructs a new loading manager.
   *
   * @param {Function} [onLoad] - Executes when all items have been loaded.
   * @param {Function} [onProgress] - Executes when single items have been loaded.
   * @param {Function} [onError] - Executes when an error occurs.
   */
  constructor(onLoad, onProgress, onError) {
    const scope = this;
    let isLoading = false;
    let itemsLoaded = 0;
    let itemsTotal = 0;
    let urlModifier = void 0;
    const handlers = [];
    this.onStart = void 0;
    this.onLoad = onLoad;
    this.onProgress = onProgress;
    this.onError = onError;
    this._abortController = null;
    this.itemStart = function(url) {
      itemsTotal++;
      if (isLoading === false) {
        if (scope.onStart !== void 0) {
          scope.onStart(url, itemsLoaded, itemsTotal);
        }
      }
      isLoading = true;
    };
    this.itemEnd = function(url) {
      itemsLoaded++;
      if (scope.onProgress !== void 0) {
        scope.onProgress(url, itemsLoaded, itemsTotal);
      }
      if (itemsLoaded === itemsTotal) {
        isLoading = false;
        if (scope.onLoad !== void 0) {
          scope.onLoad();
        }
      }
    };
    this.itemError = function(url) {
      if (scope.onError !== void 0) {
        scope.onError(url);
      }
    };
    this.resolveURL = function(url) {
      url = url.normalize("NFC");
      if (urlModifier) {
        return urlModifier(url);
      }
      return url;
    };
    this.setURLModifier = function(transform) {
      urlModifier = transform;
      return this;
    };
    this.addHandler = function(regex, loader) {
      handlers.push(regex, loader);
      return this;
    };
    this.removeHandler = function(regex) {
      const index = handlers.indexOf(regex);
      if (index !== -1) {
        handlers.splice(index, 2);
      }
      return this;
    };
    this.getHandler = function(file) {
      for (let i = 0, l = handlers.length; i < l; i += 2) {
        const regex = handlers[i];
        const loader = handlers[i + 1];
        if (regex.global) regex.lastIndex = 0;
        if (regex.test(file)) {
          return loader;
        }
      }
      return null;
    };
    this.abort = function() {
      this.abortController.abort();
      this._abortController = null;
      return this;
    };
  }
  // TODO: Revert this back to a single member variable once this issue has been fixed
  // https://github.com/cloudflare/workerd/issues/3657
  /**
   * Used for aborting ongoing requests in loaders using this manager.
   *
   * @type {AbortController}
   */
  get abortController() {
    if (!this._abortController) {
      this._abortController = new AbortController();
    }
    return this._abortController;
  }
};
var DefaultLoadingManager = /* @__PURE__ */ new LoadingManager();
var Loader = class {
  /**
   * Constructs a new loader.
   *
   * @param {LoadingManager} [manager] - The loading manager.
   */
  constructor(manager) {
    this.manager = manager !== void 0 ? manager : DefaultLoadingManager;
    this.crossOrigin = "anonymous";
    this.withCredentials = false;
    this.path = "";
    this.resourcePath = "";
    this.requestHeader = {};
    this.priority = "auto";
    this.cache = "default";
    if (typeof __THREE_DEVTOOLS__ !== "undefined") {
      __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this }));
    }
  }
  /**
   * This method needs to be implemented by all concrete loaders. It holds the
   * logic for loading assets from the backend.
   *
   * @abstract
   * @param {string} url - The path/URL of the file to be loaded.
   * @param {Function} onLoad - Executed when the loading process has been finished.
   * @param {onProgressCallback} [onProgress] - Executed while the loading is in progress.
   * @param {onErrorCallback} [onError] - Executed when errors occur.
   */
  load() {
  }
  /**
   * A async version of {@link Loader#load}.
   *
   * @param {string} url - The path/URL of the file to be loaded.
   * @param {onProgressCallback} [onProgress] - Executed while the loading is in progress.
   * @return {Promise} A Promise that resolves when the asset has been loaded.
   */
  loadAsync(url, onProgress) {
    const scope = this;
    return new Promise(function(resolve, reject) {
      scope.load(url, resolve, onProgress, reject);
    });
  }
  /**
   * This method needs to be implemented by all concrete loaders. It holds the
   * logic for parsing the asset into three.js entities.
   *
   * @abstract
   * @param {any} data - The data to parse.
   */
  parse() {
  }
  /**
   * Sets the `crossOrigin` String to implement CORS for loading the URL
   * from a different domain that allows CORS.
   *
   * @param {string} crossOrigin - The `crossOrigin` value.
   * @return {Loader} A reference to this instance.
   */
  setCrossOrigin(crossOrigin) {
    this.crossOrigin = crossOrigin;
    return this;
  }
  /**
   * Whether the XMLHttpRequest uses credentials such as cookies, authorization
   * headers or TLS client certificates, see [XMLHttpRequest.withCredentials](https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest/withCredentials).
   *
   * Note: This setting has no effect if you are loading files locally or from the same domain.
   *
   * @param {boolean} value - The `withCredentials` value.
   * @return {Loader} A reference to this instance.
   */
  setWithCredentials(value) {
    this.withCredentials = value;
    return this;
  }
  /**
   * Sets the base path for the asset.
   *
   * @param {string} path - The base path.
   * @return {Loader} A reference to this instance.
   */
  setPath(path) {
    this.path = path;
    return this;
  }
  /**
   * Sets the base path for dependent resources like textures.
   *
   * @param {string} resourcePath - The resource path.
   * @return {Loader} A reference to this instance.
   */
  setResourcePath(resourcePath) {
    this.resourcePath = resourcePath;
    return this;
  }
  /**
   * Sets the given request header.
   *
   * @param {Object} requestHeader - A [request header](https://developer.mozilla.org/en-US/docs/Glossary/Request_header)
   * for configuring the HTTP request.
   * @return {Loader} A reference to this instance.
   */
  setRequestHeader(requestHeader) {
    this.requestHeader = requestHeader;
    return this;
  }
  /**
   * Sets a browser scheduling hint. Browsers may ignore this hint.
   * Internally created loaders inherit it. Loaders supplied by the application
   * (for example decoder loaders or loading manager handlers) retain their own settings.
   *
   * @param {('high'|'low'|'auto')} value - The request priority hint.
   * @return {Loader} A reference to this instance.
   */
  setPriority(value) {
    this.priority = value;
    return this;
  }
  /**
   * Sets the HTTP cache mode for fetch requests. `no-cache` revalidates cached
   * responses; `no-store` bypasses the HTTP cache. This does not affect
   * {@link Cache} or image element requests.
   *
   * @param {('default'|'no-store'|'reload'|'no-cache'|'force-cache')} value - The HTTP cache mode.
   * @return {Loader} A reference to this instance.
   */
  setCache(value) {
    this.cache = value;
    return this;
  }
  /**
   * This method can be implemented in loaders for aborting ongoing requests.
   *
   * @abstract
   * @return {Loader} A reference to this instance.
   */
  abort() {
    return this;
  }
};
Loader.DEFAULT_MATERIAL_NAME = "__DEFAULT";
var _RESERVED_CHARS_RE = "\\[\\]\\.:\\/";
var _reservedRe = new RegExp("[" + _RESERVED_CHARS_RE + "]", "g");
var _wordChar = "[^" + _RESERVED_CHARS_RE + "]";
var _wordCharOrDot = "[^" + _RESERVED_CHARS_RE.replace("\\.", "") + "]";
var _directoryRe = /* @__PURE__ */ /((?:WC+[\/:])*)/.source.replace("WC", _wordChar);
var _nodeRe = /* @__PURE__ */ /(WCOD+)?/.source.replace("WCOD", _wordCharOrDot);
var _objectRe = /* @__PURE__ */ /(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC", _wordChar);
var _propertyRe = /* @__PURE__ */ /\.(WC+)(?:\[(.+)\])?/.source.replace("WC", _wordChar);
var _trackRe = new RegExp(
  "^" + _directoryRe + _nodeRe + _objectRe + _propertyRe + "$"
);
var _supportedObjectNames = ["material", "materials", "bones", "map"];
var Composite = class {
  constructor(targetGroup, path, optionalParsedPath) {
    const parsedPath = optionalParsedPath || PropertyBinding.parseTrackName(path);
    this._targetGroup = targetGroup;
    this._bindings = targetGroup.subscribe_(path, parsedPath);
  }
  getValue(array, offset) {
    this.bind();
    const firstValidIndex = this._targetGroup.nCachedObjects_, binding = this._bindings[firstValidIndex];
    if (binding !== void 0) binding.getValue(array, offset);
  }
  setValue(array, offset) {
    const bindings = this._bindings;
    for (let i = this._targetGroup.nCachedObjects_, n = bindings.length; i !== n; ++i) {
      bindings[i].setValue(array, offset);
    }
  }
  bind() {
    const bindings = this._bindings;
    for (let i = this._targetGroup.nCachedObjects_, n = bindings.length; i !== n; ++i) {
      bindings[i].bind();
    }
  }
  unbind() {
    const bindings = this._bindings;
    for (let i = this._targetGroup.nCachedObjects_, n = bindings.length; i !== n; ++i) {
      bindings[i].unbind();
    }
  }
};
var PropertyBinding = class _PropertyBinding {
  /**
   * Constructs a new property binding.
   *
   * @param {Object} rootNode - The root node.
   * @param {string} path - The path.
   * @param {?Object} [parsedPath] - The parsed path.
   */
  constructor(rootNode, path, parsedPath) {
    this.path = path;
    this.parsedPath = parsedPath || _PropertyBinding.parseTrackName(path);
    this.node = _PropertyBinding.findNode(rootNode, this.parsedPath.nodeName);
    this.rootNode = rootNode;
    this.getValue = this._getValue_unbound;
    this.setValue = this._setValue_unbound;
  }
  /**
   * Factory method for creating a property binding from the given parameters.
   *
   * @static
   * @param {Object} root - The root node.
   * @param {string} path - The path.
   * @param {?Object} [parsedPath] - The parsed path.
   * @return {PropertyBinding|Composite} The created property binding or composite.
   */
  static create(root, path, parsedPath) {
    if (!(root && root.isAnimationObjectGroup)) {
      return new _PropertyBinding(root, path, parsedPath);
    } else {
      return new _PropertyBinding.Composite(root, path, parsedPath);
    }
  }
  /**
   * Replaces spaces with underscores and removes unsupported characters from
   * node names, to ensure compatibility with parseTrackName().
   *
   * @param {string} name - Node name to be sanitized.
   * @return {string} The sanitized node name.
   */
  static sanitizeNodeName(name) {
    return name.replace(/\s/g, "_").replace(_reservedRe, "");
  }
  /**
   * Parses the given track name (an object path to an animated property) and
   * returns an object with information about the path. Matches strings in the following forms:
   *
   * - nodeName.property
   * - nodeName.property[accessor]
   * - nodeName.material.property[accessor]
   * - uuid.property[accessor]
   * - uuid.objectName[objectIndex].propertyName[propertyIndex]
   * - parentName/nodeName.property
   * - parentName/parentName/nodeName.property[index]
   * - .bone[Armature.DEF_cog].position
   * - scene:helium_balloon_model:helium_balloon_model.position
   *
   * @static
   * @param {string} trackName - The track name to parse.
   * @return {Object} The parsed track name as an object.
   */
  static parseTrackName(trackName) {
    const matches = _trackRe.exec(trackName);
    if (matches === null) {
      throw new Error("THREE.PropertyBinding: Cannot parse trackName: " + trackName);
    }
    const results = {
      // directoryName: matches[ 1 ], // (tschw) currently unused
      nodeName: matches[2],
      objectName: matches[3],
      objectIndex: matches[4],
      propertyName: matches[5],
      // required
      propertyIndex: matches[6]
    };
    const lastDot = results.nodeName && results.nodeName.lastIndexOf(".");
    if (lastDot !== void 0 && lastDot !== -1) {
      const objectName = results.nodeName.substring(lastDot + 1);
      if (_supportedObjectNames.indexOf(objectName) !== -1) {
        results.nodeName = results.nodeName.substring(0, lastDot);
        results.objectName = objectName;
      }
    }
    if (results.propertyName === null || results.propertyName.length === 0) {
      throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: " + trackName);
    }
    return results;
  }
  /**
   * Searches for a node in the hierarchy of the given root object by the given
   * node name.
   *
   * @static
   * @param {Object} root - The root object.
   * @param {string|number} nodeName - The name of the node.
   * @return {?Object} The found node. Returns `null` if no object was found.
   */
  static findNode(root, nodeName) {
    if (nodeName === void 0 || nodeName === "" || nodeName === "." || nodeName === -1 || nodeName === root.name || nodeName === root.uuid) {
      return root;
    }
    if (root.skeleton) {
      const bone = root.skeleton.getBoneByName(nodeName);
      if (bone !== void 0) {
        return bone;
      }
    }
    if (root.children) {
      const searchNodeSubtree = function(children) {
        for (let i = 0; i < children.length; i++) {
          const childNode = children[i];
          if (childNode.name === nodeName || childNode.uuid === nodeName) {
            return childNode;
          }
          const result = searchNodeSubtree(childNode.children);
          if (result) return result;
        }
        return null;
      };
      const subTreeNode = searchNodeSubtree(root.children);
      if (subTreeNode) {
        return subTreeNode;
      }
    }
    return null;
  }
  // these are used to "bind" a nonexistent property
  _getValue_unavailable() {
  }
  _setValue_unavailable() {
  }
  // Getters
  _getValue_direct(buffer, offset) {
    buffer[offset] = this.targetObject[this.propertyName];
  }
  _getValue_array(buffer, offset) {
    const source = this.resolvedProperty;
    for (let i = 0, n = source.length; i !== n; ++i) {
      buffer[offset++] = source[i];
    }
  }
  _getValue_arrayElement(buffer, offset) {
    buffer[offset] = this.resolvedProperty[this.propertyIndex];
  }
  _getValue_toArray(buffer, offset) {
    this.resolvedProperty.toArray(buffer, offset);
  }
  // Direct
  _setValue_direct(buffer, offset) {
    this.targetObject[this.propertyName] = buffer[offset];
  }
  _setValue_direct_setNeedsUpdate(buffer, offset) {
    this.targetObject[this.propertyName] = buffer[offset];
    this.targetObject.needsUpdate = true;
  }
  _setValue_direct_setMatrixWorldNeedsUpdate(buffer, offset) {
    this.targetObject[this.propertyName] = buffer[offset];
    this.targetObject.matrixWorldNeedsUpdate = true;
  }
  // EntireArray
  _setValue_array(buffer, offset) {
    const dest = this.resolvedProperty;
    for (let i = 0, n = dest.length; i !== n; ++i) {
      dest[i] = buffer[offset++];
    }
  }
  _setValue_array_setNeedsUpdate(buffer, offset) {
    const dest = this.resolvedProperty;
    for (let i = 0, n = dest.length; i !== n; ++i) {
      dest[i] = buffer[offset++];
    }
    this.targetObject.needsUpdate = true;
  }
  _setValue_array_setMatrixWorldNeedsUpdate(buffer, offset) {
    const dest = this.resolvedProperty;
    for (let i = 0, n = dest.length; i !== n; ++i) {
      dest[i] = buffer[offset++];
    }
    this.targetObject.matrixWorldNeedsUpdate = true;
  }
  // ArrayElement
  _setValue_arrayElement(buffer, offset) {
    this.resolvedProperty[this.propertyIndex] = buffer[offset];
  }
  _setValue_arrayElement_setNeedsUpdate(buffer, offset) {
    this.resolvedProperty[this.propertyIndex] = buffer[offset];
    this.targetObject.needsUpdate = true;
  }
  _setValue_arrayElement_setMatrixWorldNeedsUpdate(buffer, offset) {
    this.resolvedProperty[this.propertyIndex] = buffer[offset];
    this.targetObject.matrixWorldNeedsUpdate = true;
  }
  // HasToFromArray
  _setValue_fromArray(buffer, offset) {
    this.resolvedProperty.fromArray(buffer, offset);
  }
  _setValue_fromArray_setNeedsUpdate(buffer, offset) {
    this.resolvedProperty.fromArray(buffer, offset);
    this.targetObject.needsUpdate = true;
  }
  _setValue_fromArray_setMatrixWorldNeedsUpdate(buffer, offset) {
    this.resolvedProperty.fromArray(buffer, offset);
    this.targetObject.matrixWorldNeedsUpdate = true;
  }
  _getValue_unbound(targetArray, offset) {
    this.bind();
    this.getValue(targetArray, offset);
  }
  _setValue_unbound(sourceArray, offset) {
    this.bind();
    this.setValue(sourceArray, offset);
  }
  /**
   * Creates a getter / setter pair for the property tracked by this binding.
   */
  bind() {
    let targetObject = this.node;
    const parsedPath = this.parsedPath;
    const objectName = parsedPath.objectName;
    const propertyName = parsedPath.propertyName;
    let propertyIndex = parsedPath.propertyIndex;
    if (!targetObject) {
      targetObject = _PropertyBinding.findNode(this.rootNode, parsedPath.nodeName);
      this.node = targetObject;
    }
    this.getValue = this._getValue_unavailable;
    this.setValue = this._setValue_unavailable;
    if (!targetObject) {
      warn("PropertyBinding: No target node found for track: " + this.path + ".");
      return;
    }
    if (objectName) {
      let objectIndex = parsedPath.objectIndex;
      switch (objectName) {
        case "materials":
          if (!targetObject.material) {
            error("PropertyBinding: Can not bind to material as node does not have a material.", this);
            return;
          }
          if (!targetObject.material.materials) {
            error("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.", this);
            return;
          }
          targetObject = targetObject.material.materials;
          break;
        case "bones":
          if (!targetObject.skeleton) {
            error("PropertyBinding: Can not bind to bones as node does not have a skeleton.", this);
            return;
          }
          targetObject = targetObject.skeleton.bones;
          for (let i = 0; i < targetObject.length; i++) {
            if (targetObject[i].name === objectIndex) {
              objectIndex = i;
              break;
            }
          }
          break;
        case "map":
          if ("map" in targetObject) {
            targetObject = targetObject.map;
            break;
          }
          if (!targetObject.material) {
            error("PropertyBinding: Can not bind to material as node does not have a material.", this);
            return;
          }
          if (!targetObject.material.map) {
            error("PropertyBinding: Can not bind to material.map as node.material does not have a map.", this);
            return;
          }
          targetObject = targetObject.material.map;
          break;
        default:
          if (targetObject[objectName] === void 0) {
            error("PropertyBinding: Can not bind to objectName of node undefined.", this);
            return;
          }
          targetObject = targetObject[objectName];
      }
      if (objectIndex !== void 0) {
        if (targetObject[objectIndex] === void 0) {
          error("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.", this, targetObject);
          return;
        }
        targetObject = targetObject[objectIndex];
      }
    }
    const nodeProperty = targetObject[propertyName];
    if (nodeProperty === void 0) {
      const nodeName = parsedPath.nodeName;
      error("PropertyBinding: Trying to update property for track: " + nodeName + "." + propertyName + " but it wasn't found.", targetObject);
      return;
    }
    let versioning = this.Versioning.None;
    this.targetObject = targetObject;
    if (targetObject.isMaterial === true) {
      versioning = this.Versioning.NeedsUpdate;
    } else if (targetObject.isObject3D === true) {
      versioning = this.Versioning.MatrixWorldNeedsUpdate;
    }
    let bindingType = this.BindingType.Direct;
    if (propertyIndex !== void 0) {
      if (propertyName === "morphTargetInfluences") {
        if (!targetObject.geometry) {
          error("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.", this);
          return;
        }
        if (!targetObject.geometry.morphAttributes) {
          error("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.", this);
          return;
        }
        if (targetObject.morphTargetDictionary[propertyIndex] !== void 0) {
          propertyIndex = targetObject.morphTargetDictionary[propertyIndex];
        }
      }
      bindingType = this.BindingType.ArrayElement;
      this.resolvedProperty = nodeProperty;
      this.propertyIndex = propertyIndex;
    } else if (nodeProperty.fromArray !== void 0 && nodeProperty.toArray !== void 0) {
      bindingType = this.BindingType.HasFromToArray;
      this.resolvedProperty = nodeProperty;
    } else if (Array.isArray(nodeProperty)) {
      bindingType = this.BindingType.EntireArray;
      this.resolvedProperty = nodeProperty;
    } else {
      this.propertyName = propertyName;
    }
    this.getValue = this.GetterByBindingType[bindingType];
    this.setValue = this.SetterByBindingTypeAndVersioning[bindingType][versioning];
  }
  /**
   * Unbinds the property.
   */
  unbind() {
    this.node = null;
    this.getValue = this._getValue_unbound;
    this.setValue = this._setValue_unbound;
  }
};
PropertyBinding.Composite = Composite;
PropertyBinding.prototype.BindingType = {
  Direct: 0,
  EntireArray: 1,
  ArrayElement: 2,
  HasFromToArray: 3
};
PropertyBinding.prototype.Versioning = {
  None: 0,
  NeedsUpdate: 1,
  MatrixWorldNeedsUpdate: 2
};
PropertyBinding.prototype.GetterByBindingType = [
  PropertyBinding.prototype._getValue_direct,
  PropertyBinding.prototype._getValue_array,
  PropertyBinding.prototype._getValue_arrayElement,
  PropertyBinding.prototype._getValue_toArray
];
PropertyBinding.prototype.SetterByBindingTypeAndVersioning = [
  [
    // Direct
    PropertyBinding.prototype._setValue_direct,
    PropertyBinding.prototype._setValue_direct_setNeedsUpdate,
    PropertyBinding.prototype._setValue_direct_setMatrixWorldNeedsUpdate
  ],
  [
    // EntireArray
    PropertyBinding.prototype._setValue_array,
    PropertyBinding.prototype._setValue_array_setNeedsUpdate,
    PropertyBinding.prototype._setValue_array_setMatrixWorldNeedsUpdate
  ],
  [
    // ArrayElement
    PropertyBinding.prototype._setValue_arrayElement,
    PropertyBinding.prototype._setValue_arrayElement_setNeedsUpdate,
    PropertyBinding.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate
  ],
  [
    // HasToFromArray
    PropertyBinding.prototype._setValue_fromArray,
    PropertyBinding.prototype._setValue_fromArray_setNeedsUpdate,
    PropertyBinding.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate
  ]
];
var _controlInterpolantsResultBuffer = new Float32Array(1);
var Matrix2 = class {
  static {
    this.prototype.isMatrix2 = true;
  }
  /**
   * Constructs a new 2x2 matrix. The arguments are supposed to be
   * in row-major order. If no arguments are provided, the constructor
   * initializes the matrix as an identity matrix.
   *
   * @param {number} [n11] - 1-1 matrix element.
   * @param {number} [n12] - 1-2 matrix element.
   * @param {number} [n21] - 2-1 matrix element.
   * @param {number} [n22] - 2-2 matrix element.
   */
  constructor(n11, n12, n21, n22) {
    this.elements = [
      1,
      0,
      0,
      1
    ];
    if (n11 !== void 0) {
      this.set(n11, n12, n21, n22);
    }
  }
  /**
   * Sets this matrix to the 2x2 identity matrix.
   *
   * @return {Matrix2} A reference to this matrix.
   */
  identity() {
    this.set(
      1,
      0,
      0,
      1
    );
    return this;
  }
  /**
   * Sets the elements of the matrix from the given array.
   *
   * @param {Array<number>} array - The matrix elements in column-major order.
   * @param {number} [offset=0] - Index of the first element in the array.
   * @return {Matrix2} A reference to this matrix.
   */
  fromArray(array, offset = 0) {
    for (let i = 0; i < 4; i++) {
      this.elements[i] = array[i + offset];
    }
    return this;
  }
  /**
   * Sets the elements of the matrix.The arguments are supposed to be
   * in row-major order.
   *
   * @param {number} n11 - 1-1 matrix element.
   * @param {number} n12 - 1-2 matrix element.
   * @param {number} n21 - 2-1 matrix element.
   * @param {number} n22 - 2-2 matrix element.
   * @return {Matrix2} A reference to this matrix.
   */
  set(n11, n12, n21, n22) {
    const te = this.elements;
    te[0] = n11;
    te[2] = n12;
    te[1] = n21;
    te[3] = n22;
    return this;
  }
};
if (typeof __THREE_DEVTOOLS__ !== "undefined") {
  __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register", { detail: {
    revision: REVISION
  } }));
}
if (typeof window !== "undefined") {
  if (window.__THREE__) {
    warn("WARNING: Multiple instances of Three.js being imported.");
  } else {
    window.__THREE__ = REVISION;
  }
}

// ../src_cv/cv/13/shapes.js
var scratchGrad = new Float64Array(3);
function normalize3(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}
function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}
function convexRayCast(shape, dx, dy, dz, out = new Float64Array(6)) {
  const [ux, uy, uz] = normalize3(dx, dy, dz);
  let t0 = 0.05;
  let t1 = Math.hypot(shape.bounds[0], shape.bounds[1], shape.bounds[2]);
  let f0 = shape.sdf(ux * t0, uy * t0, uz * t0);
  let f1 = shape.sdf(ux * t1, uy * t1, uz * t1);
  let t = t1;
  for (let step = 0; step < 14; step++) {
    const denom = f1 - f0;
    t = Math.abs(denom) > 1e-12 ? t1 - f1 * (t1 - t0) / denom : (t0 + t1) * 0.5;
    if (t <= Math.min(t0, t1) || t >= Math.max(t0, t1)) t = (t0 + t1) * 0.5;
    const ft = shape.sdf(ux * t, uy * t, uz * t);
    if (Math.abs(ft) < 1e-8) break;
    if (ft > 0) {
      t1 = t;
      f1 = ft;
    } else {
      t0 = t;
      f0 = ft;
    }
  }
  return shape.project(ux * t, uy * t, uz * t, out);
}
function makeRoundedPolyhedron({ faceNormals, inner, radius, radialScale = 1 }) {
  const faceCount = faceNormals.length;
  const corners = [];
  for (let i = 0; i < faceCount; i++) {
    for (let j = i + 1; j < faceCount; j++) {
      for (let k = j + 1; k < faceCount; k++) {
        const a = faceNormals[i];
        const b = faceNormals[j];
        const c = faceNormals[k];
        const bc = cross3(b, c);
        const ca = cross3(c, a);
        const ab = cross3(a, b);
        const det = dot3(a, bc);
        if (Math.abs(det) < 1e-8) continue;
        const vertex = [
          (bc[0] + ca[0] + ab[0]) / det,
          (bc[1] + ca[1] + ab[1]) / det,
          (bc[2] + ca[2] + ab[2]) / det
        ];
        if (faceNormals.some((normal) => dot3(normal, vertex) > 1 + 1e-6)) continue;
        if (!corners.some((existing) => Math.hypot(existing[0] - vertex[0], existing[1] - vertex[1], existing[2] - vertex[2]) < 1e-5)) {
          corners.push(vertex);
        }
      }
    }
  }
  const facesOnCorner = corners.map(
    (vertex) => faceNormals.map((normal, fIdx) => Math.abs(dot3(normal, vertex) - 1) < 1e-5 ? fIdx : -1).filter((fIdx) => fIdx >= 0)
  );
  const edgeList = [];
  for (let i = 0; i < faceCount; i++) {
    for (let j = i + 1; j < faceCount; j++) {
      const shared = facesOnCorner.map((fList, vIdx) => fList.includes(i) && fList.includes(j) ? vIdx : -1).filter((vIdx) => vIdx >= 0);
      if (shared.length === 2) {
        const a = corners[shared[0]];
        const b = corners[shared[1]];
        const ax = a[0] * inner;
        const ay = a[1] * inner;
        const az = a[2] * inner;
        const ex = b[0] * inner - ax;
        const ey = b[1] * inner - ay;
        const ez = b[2] * inner - az;
        const invLenSq = 1 / (ex * ex + ey * ey + ez * ez);
        edgeList.push({ fi: i, fj: j, ax, ay, az, ex, ey, ez, invLenSq });
      }
    }
  }
  const faceRings = faceNormals.map((normal, fIdx) => {
    const ring = corners.map((vertex, vIdx) => facesOnCorner[vIdx].includes(fIdx) ? vIdx : -1).filter((vIdx) => vIdx >= 0);
    const center = [normal[0], normal[1], normal[2]];
    const axisU = normalize3(
      corners[ring[0]][0] - center[0],
      corners[ring[0]][1] - center[1],
      corners[ring[0]][2] - center[2]
    );
    const axisW = cross3(normal, axisU);
    ring.sort((va, vb) => {
      const pa = corners[va];
      const pb = corners[vb];
      const angA = Math.atan2(
        (pa[0] - center[0]) * axisW[0] + (pa[1] - center[1]) * axisW[1] + (pa[2] - center[2]) * axisW[2],
        (pa[0] - center[0]) * axisU[0] + (pa[1] - center[1]) * axisU[1] + (pa[2] - center[2]) * axisU[2]
      );
      const angB = Math.atan2(
        (pb[0] - center[0]) * axisW[0] + (pb[1] - center[1]) * axisW[1] + (pb[2] - center[2]) * axisW[2],
        (pb[0] - center[0]) * axisU[0] + (pb[1] - center[1]) * axisU[1] + (pb[2] - center[2]) * axisU[2]
      );
      return angA - angB;
    });
    return ring;
  });
  const planeDist = new Float64Array(faceCount);
  const closestInner = new Float64Array(3);
  const maxCoord = Math.max(...corners.flatMap((v) => v.map((c) => Math.abs(c)))) * inner + radius;
  function closestOnInner(x, y, z) {
    let bestDist = -Infinity;
    let bestFace = 0;
    let outsideCount = 0;
    for (let i = 0; i < faceCount; i++) {
      const n = faceNormals[i];
      const d = n[0] * x + n[1] * y + n[2] * z - inner;
      planeDist[i] = d;
      if (d > 0) outsideCount++;
      if (d > bestDist) {
        bestDist = d;
        bestFace = i;
      }
    }
    if (outsideCount === 0) {
      const n = faceNormals[bestFace];
      closestInner[0] = x - n[0] * bestDist;
      closestInner[1] = y - n[1] * bestDist;
      closestInner[2] = z - n[2] * bestDist;
      return { dist: bestDist, bestFace };
    }
    for (let i = 0; i < faceCount; i++) {
      const di = planeDist[i];
      if (di <= 0) continue;
      const n = faceNormals[i];
      const qx = x - n[0] * di;
      const qy = y - n[1] * di;
      const qz = z - n[2] * di;
      let insideAll = true;
      for (let j = 0; j < faceCount; j++) {
        if (j !== i && faceNormals[j][0] * qx + faceNormals[j][1] * qy + faceNormals[j][2] * qz > inner + 1e-9) {
          insideAll = false;
          break;
        }
      }
      if (insideAll) {
        closestInner[0] = qx;
        closestInner[1] = qy;
        closestInner[2] = qz;
        return { dist: di, bestFace: i };
      }
    }
    let minSq = Infinity;
    for (let e = 0; e < edgeList.length; e++) {
      const ed = edgeList[e];
      if (planeDist[ed.fi] <= 0 && planeDist[ed.fj] <= 0) continue;
      const px = x - ed.ax;
      const py = y - ed.ay;
      const pz = z - ed.az;
      const t = Math.max(0, Math.min(1, (px * ed.ex + py * ed.ey + pz * ed.ez) * ed.invLenSq));
      const qx = ed.ax + ed.ex * t;
      const qy = ed.ay + ed.ey * t;
      const qz = ed.az + ed.ez * t;
      const dSq = (x - qx) ** 2 + (y - qy) ** 2 + (z - qz) ** 2;
      if (dSq < minSq) {
        minSq = dSq;
        closestInner[0] = qx;
        closestInner[1] = qy;
        closestInner[2] = qz;
      }
    }
    return { dist: Math.sqrt(minSq), bestFace };
  }
  return {
    genus: 0,
    inner,
    radius,
    faceNormals,
    corners,
    faceRings,
    radialScale,
    bounds: [maxCoord, maxCoord, maxCoord],
    sdf(x, y, z) {
      return closestOnInner(x, y, z).dist - radius;
    },
    project(x, y, z, out = new Float64Array(6)) {
      const { dist, bestFace } = closestOnInner(x, y, z);
      let nx, ny, nz;
      if (dist <= 1e-9) {
        const n = faceNormals[bestFace];
        nx = n[0];
        ny = n[1];
        nz = n[2];
      } else {
        nx = (x - closestInner[0]) / dist;
        ny = (y - closestInner[1]) / dist;
        nz = (z - closestInner[2]) / dist;
      }
      out[0] = closestInner[0] + nx * radius;
      out[1] = closestInner[1] + ny * radius;
      out[2] = closestInner[2] + nz * radius;
      out[3] = nx;
      out[4] = ny;
      out[5] = nz;
      return out;
    },
    // Casts a direction ray from the origin onto the surface (for radial polyhedral & Goldberg grids).
    rayCast(dx, dy, dz, out = new Float64Array(6)) {
      return convexRayCast(this, dx, dy, dz, out);
    },
    ringScalar(x, y, z) {
      const len = Math.hypot(x, y, z) || 1;
      return Math.acos(Math.max(-1, Math.min(1, (y * 0.92 + x * 0.39) / len)));
    }
  };
}
var PHI = (1 + Math.sqrt(5)) / 2;
var DODECA_NORMALS = [
  [0, 1, PHI],
  [0, -1, PHI],
  [0, 1, -PHI],
  [0, -1, -PHI],
  [1, PHI, 0],
  [-1, PHI, 0],
  [1, -PHI, 0],
  [-1, -PHI, 0],
  [PHI, 0, 1],
  [-PHI, 0, 1],
  [PHI, 0, -1],
  [-PHI, 0, -1]
].map((v) => normalize3(v[0], v[1], v[2]));
var dodecaShape = makeRoundedPolyhedron({
  faceNormals: DODECA_NORMALS,
  inner: 0.72,
  radius: 0.18
});
var ICOSA_NORMALS = dodecaShape.corners.map((v) => normalize3(v[0], v[1], v[2]));
var icosaShape = makeRoundedPolyhedron({
  faceNormals: ICOSA_NORMALS,
  inner: 0.71,
  radius: 0.17
});
var OCTA_NORMALS = [
  [1, 1, 1],
  [-1, 1, 1],
  [1, -1, 1],
  [-1, -1, 1],
  [1, 1, -1],
  [-1, 1, -1],
  [1, -1, -1],
  [-1, -1, -1]
].map((v) => normalize3(v[0], v[1], v[2]));
var octaShape = makeRoundedPolyhedron({
  faceNormals: OCTA_NORMALS,
  inner: 0.56,
  radius: 0.22
});
var TETRA_NORMALS = [
  [1, 1, 1],
  [1, -1, -1],
  [-1, 1, -1],
  [-1, -1, 1]
].map((v) => normalize3(v[0], v[1], v[2]));
var tetraShape = makeRoundedPolyhedron({
  faceNormals: TETRA_NORMALS,
  inner: 0.38,
  radius: 0.26
});
var RHOMBIC_DODECA_NORMALS = [
  [1, 1, 0],
  [1, -1, 0],
  [-1, 1, 0],
  [-1, -1, 0],
  [1, 0, 1],
  [1, 0, -1],
  [-1, 0, 1],
  [-1, 0, -1],
  [0, 1, 1],
  [0, 1, -1],
  [0, -1, 1],
  [0, -1, -1]
].map((v) => normalize3(v[0], v[1], v[2]));
var rhombicDodecaShape = makeRoundedPolyhedron({
  faceNormals: RHOMBIC_DODECA_NORMALS,
  inner: 0.65,
  radius: 0.18
});
var pebbleShape = {
  genus: 0,
  axes: [1.04, 0.58, 0.82],
  bounds: [1.04, 0.58, 0.82],
  closestEllipsoid(x, y, z, out) {
    const [ax, ay, az] = this.axes;
    const ax2 = ax * ax;
    const ay2 = ay * ay;
    const az2 = az * az;
    const px = Math.abs(x);
    const py = Math.abs(y);
    const pz = Math.abs(z);
    if (px + py + pz < 1e-10) {
      out[0] = 0;
      out[1] = ay;
      out[2] = 0;
      out[3] = 0;
      out[4] = 1;
      out[5] = 0;
      return -ay;
    }
    const wx = ax * px;
    const wy = ay * py;
    const wz = az * pz;
    let tLo = -ay2 + wy;
    let tHi = -ay2 + Math.hypot(wx, wy, wz);
    let t = (tLo + tHi) * 0.5;
    for (let it = 0; it < 12; it++) {
      const dx = t + ax2;
      const dy = t + ay2;
      const dz = t + az2;
      const rx = wx / dx;
      const ry = wy / dy;
      const rz = wz / dz;
      const g = rx * rx + ry * ry + rz * rz - 1;
      if (Math.abs(g) < 1e-12) break;
      if (g > 0) tLo = t;
      else tHi = t;
      const dg = -2 * (rx * rx / dx + ry * ry / dy + rz * rz / dz);
      const nextT = t - g / dg;
      t = nextT > tLo && nextT < tHi ? nextT : (tLo + tHi) * 0.5;
    }
    const qx = ax2 * x / (t + ax2);
    const qy = ay2 * y / (t + ay2);
    const qz = az2 * z / (t + az2);
    const [nx, ny, nz] = normalize3(qx / ax2, qy / ay2, qz / az2);
    out[0] = qx;
    out[1] = qy;
    out[2] = qz;
    out[3] = nx;
    out[4] = ny;
    out[5] = nz;
    const dist = Math.hypot(x - qx, y - qy, z - qz);
    const inside = x * x / ax2 + y * y / ay2 + z * z / az2 < 1 ? -1 : 1;
    return inside * dist;
  },
  sdf(x, y, z) {
    const tmp = new Float64Array(6);
    return this.closestEllipsoid(x, y, z, tmp);
  },
  project(x, y, z, out = new Float64Array(6)) {
    this.closestEllipsoid(x, y, z, out);
    return out;
  },
  rayCast(dx, dy, dz, out = new Float64Array(6)) {
    const [ax, ay, az] = this.axes;
    const [ux, uy, uz] = normalize3(dx, dy, dz);
    const k = 1 / Math.hypot(ux / ax, uy / ay, uz / az);
    const px = ux * k;
    const py = uy * k;
    const pz = uz * k;
    const [nx, ny, nz] = normalize3(px / (ax * ax), py / (ay * ay), pz / (az * az));
    out[0] = px;
    out[1] = py;
    out[2] = pz;
    out[3] = nx;
    out[4] = ny;
    out[5] = nz;
    return out;
  },
  ringScalar(x, y, z) {
    return y;
  }
};
var biconeShape = (() => {
  const coreR = 0.68;
  const coreH = 0.34;
  const radius = 0.23;
  const hyp = Math.hypot(coreR, coreH);
  const nhR = coreH / hyp;
  const nhY = coreR / hyp;
  const abR = -coreR;
  const abY = coreH;
  const abLenSq = abR * abR + abY * abY;
  function eval2D(r, ay) {
    const dLine = (r - coreR) * nhR + ay * nhY;
    if (dLine <= 0) {
      return {
        dist: dLine,
        qr: r - dLine * nhR,
        qy: ay - dLine * nhY,
        nr: nhR,
        ny: nhY
      };
    }
    const t = Math.max(0, Math.min(1, ((r - coreR) * abR + ay * abY) / abLenSq));
    const qr = coreR + abR * t;
    const qy = abY * t;
    const dr = r - qr;
    const dy = ay - qy;
    const d = Math.hypot(dr, dy);
    return {
      dist: d,
      qr,
      qy,
      nr: d > 1e-12 ? dr / d : nhR,
      ny: d > 1e-12 ? dy / d : nhY
    };
  }
  return {
    genus: 0,
    bounds: [coreR + radius, coreH + radius, coreR + radius],
    sdf(x, y, z) {
      return eval2D(Math.hypot(x, z), Math.abs(y)).dist - radius;
    },
    project(x, y, z, out = new Float64Array(6)) {
      const r = Math.hypot(x, z);
      const sy = y < 0 ? -1 : 1;
      const ux = r > 1e-12 ? x / r : 1;
      const uz = r > 1e-12 ? z / r : 0;
      const { qr, qy, nr, ny } = eval2D(r, Math.abs(y));
      const pr = qr + nr * radius;
      const py = sy * (qy + ny * radius);
      out[0] = ux * pr;
      out[1] = py;
      out[2] = uz * pr;
      out[3] = ux * nr;
      out[4] = sy * ny;
      out[5] = uz * nr;
      return out;
    },
    rayCast(dx, dy, dz, out = new Float64Array(6)) {
      return convexRayCast(this, dx, dy, dz, out);
    },
    ringScalar(x, _y2, z) {
      return Math.hypot(x, z);
    }
  };
})();
var pillowShape = {
  genus: 0,
  axisA: 0.92,
  axisB: 0.58,
  bounds: [0.92, 0.58, 0.92],
  field(x, y, z, grad) {
    const a = this.axisA;
    const b = this.axisB;
    const minAxis = Math.min(a, b);
    const ux = Math.abs(x) / a;
    const uy = Math.abs(y) / b;
    const uz = Math.abs(z) / a;
    const ux2 = ux * ux;
    const uz2 = uz * uz;
    const ux5 = ux2 * ux2 * ux;
    const uz5 = uz2 * uz2 * uz;
    const planar = ux5 * ux + uz5 * uz;
    const planarSqrt = Math.sqrt(planar);
    const total = planarSqrt + uy * uy * uy;
    if (!(total > 1e-24)) {
      grad[0] = 0;
      grad[1] = 1;
      grad[2] = 0;
      return -minAxis;
    }
    const gauge = Math.cbrt(total);
    const scale = gauge / total * minAxis;
    const scalePlanar = planarSqrt > 1e-18 ? scale / planarSqrt : 0;
    grad[0] = scalePlanar * ux5 * (x < 0 ? -1 : 1) / a;
    grad[1] = scale * uy * uy * (y < 0 ? -1 : 1) / b;
    grad[2] = scalePlanar * uz5 * (z < 0 ? -1 : 1) / a;
    return (gauge - 1) * minAxis;
  },
  sdf(x, y, z) {
    return this.field(x, y, z, scratchGrad);
  },
  project(x, y, z, out = new Float64Array(6)) {
    let px = x;
    let py = y;
    let pz = z;
    if (px * px + py * py + pz * pz < 1e-8) py = this.axisB;
    let nx = 0;
    let ny = 1;
    let nz = 0;
    let prevSlide = Infinity;
    for (let outer = 0; outer < 7; outer++) {
      for (let inner = 0; inner < 18; inner++) {
        const f = this.field(px, py, pz, scratchGrad);
        const gg = scratchGrad[0] ** 2 + scratchGrad[1] ** 2 + scratchGrad[2] ** 2;
        if (!(gg > 1e-14)) break;
        if (Math.abs(f) < 1e-8) break;
        let step = f / gg;
        const stepLen = Math.abs(step) * Math.sqrt(gg);
        if (stepLen > 0.16) step *= 0.16 / stepLen;
        px -= step * scratchGrad[0];
        py -= step * scratchGrad[1];
        pz -= step * scratchGrad[2];
      }
      const gl = Math.hypot(scratchGrad[0], scratchGrad[1], scratchGrad[2]) || 1;
      nx = scratchGrad[0] / gl;
      ny = scratchGrad[1] / gl;
      nz = scratchGrad[2] / gl;
      const rx = x - px;
      const ry = y - py;
      const rz = z - pz;
      const normalComp = rx * nx + ry * ny + rz * nz;
      const tx = rx - nx * normalComp;
      const ty = ry - ny * normalComp;
      const tz = rz - nz * normalComp;
      const tLen = Math.hypot(tx, ty, tz);
      if (tLen < 1e-7 || outer === 6) break;
      const damp = tLen > prevSlide ? 0.5 : 1;
      prevSlide = tLen;
      px += tx * damp;
      py += ty * damp;
      pz += tz * damp;
    }
    out[0] = px;
    out[1] = py;
    out[2] = pz;
    out[3] = nx;
    out[4] = ny;
    out[5] = nz;
    return out;
  },
  ringScalar(x, y, z) {
    return Math.hypot(x, z);
  },
  rayCast(dx, dy, dz, out = new Float64Array(6)) {
    const [ux, uy, uz] = normalize3(dx, dy, dz);
    const a = this.axisA;
    const b = this.axisB;
    const planar = Math.hypot((Math.abs(ux) / a) ** 3, (Math.abs(uz) / a) ** 3);
    const t = 1 / Math.cbrt(planar + (Math.abs(uy) / b) ** 3);
    const px = ux * t;
    const py = uy * t;
    const pz = uz * t;
    this.field(px, py, pz, scratchGrad);
    const [nx, ny, nz] = normalize3(scratchGrad[0], scratchGrad[1], scratchGrad[2]);
    out[0] = px;
    out[1] = py;
    out[2] = pz;
    out[3] = nx;
    out[4] = ny;
    out[5] = nz;
    return out;
  }
};
function makeParametricTube({ evalCurve, tubeRadius, bounds, sampleCount = 480, lengthRatio = 6.5 }) {
  const samples = new Float64Array(sampleCount * 3);
  const tangents = new Float64Array(sampleCount * 3);
  const frameU = new Float64Array(sampleCount * 3);
  const frameV = new Float64Array(sampleCount * 3);
  const tmpPos = [0, 0, 0];
  const tmpD1 = [0, 0, 0];
  const tmpD2 = [0, 0, 0];
  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount * Math.PI * 2;
    evalCurve(t, tmpPos, tmpD1, null);
    samples.set(tmpPos, i * 3);
    const tNorm = normalize3(tmpD1[0], tmpD1[1], tmpD1[2]);
    tangents.set(tNorm, i * 3);
  }
  const t0 = [tangents[0], tangents[1], tangents[2]];
  let uVec = normalize3(...cross3(t0, Math.abs(t0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const rawU = [uVec];
  for (let i = 1; i <= sampleCount; i++) {
    const idx = i % sampleCount * 3;
    const tNext = [tangents[idx], tangents[idx + 1], tangents[idx + 2]];
    const proj = dot3(uVec, tNext);
    uVec = normalize3(uVec[0] - proj * tNext[0], uVec[1] - proj * tNext[1], uVec[2] - proj * tNext[2]);
    rawU.push(uVec);
  }
  const v0 = cross3(t0, rawU[0]);
  const endU = rawU[sampleCount];
  const twistError = Math.atan2(dot3(endU, v0), dot3(endU, rawU[0]));
  for (let i = 0; i < sampleCount; i++) {
    const idx = i * 3;
    const tVec = [tangents[idx], tangents[idx + 1], tangents[idx + 2]];
    const baseU = rawU[i];
    const baseV = cross3(tVec, baseU);
    const corr = -twistError * (i / sampleCount);
    const ca = Math.cos(corr);
    const sa = Math.sin(corr);
    const ux = baseU[0] * ca + baseV[0] * sa;
    const uy = baseU[1] * ca + baseV[1] * sa;
    const uz = baseU[2] * ca + baseV[2] * sa;
    frameU[idx] = ux;
    frameU[idx + 1] = uy;
    frameU[idx + 2] = uz;
    const vx = tVec[1] * uz - tVec[2] * uy;
    const vy = tVec[2] * ux - tVec[0] * uz;
    const vz = tVec[0] * uy - tVec[1] * ux;
    frameV[idx] = vx;
    frameV[idx + 1] = vy;
    frameV[idx + 2] = vz;
  }
  function closestParameter(x, y, z) {
    let bestIdx = 0;
    let bestSq = Infinity;
    for (let i = 0; i < sampleCount; i += 4) {
      const k = i * 3;
      const dSq = (x - samples[k]) ** 2 + (y - samples[k + 1]) ** 2 + (z - samples[k + 2]) ** 2;
      if (dSq < bestSq) {
        bestSq = dSq;
        bestIdx = i;
      }
    }
    for (let offset = -4; offset <= 4; offset++) {
      const i = (bestIdx + offset + sampleCount) % sampleCount;
      const k = i * 3;
      const dSq = (x - samples[k]) ** 2 + (y - samples[k + 1]) ** 2 + (z - samples[k + 2]) ** 2;
      if (dSq < bestSq) {
        bestSq = dSq;
        bestIdx = i;
      }
    }
    let t = bestIdx / sampleCount * Math.PI * 2;
    for (let it = 0; it < 4; it++) {
      evalCurve(t, tmpPos, tmpD1, tmpD2);
      const rx = tmpPos[0] - x;
      const ry = tmpPos[1] - y;
      const rz = tmpPos[2] - z;
      const f = rx * tmpD1[0] + ry * tmpD1[1] + rz * tmpD1[2];
      const df = tmpD1[0] * tmpD1[0] + tmpD1[1] * tmpD1[1] + tmpD1[2] * tmpD1[2] + rx * tmpD2[0] + ry * tmpD2[1] + rz * tmpD2[2];
      if (Math.abs(df) < 1e-10) break;
      const dt = Math.max(-0.08, Math.min(0.08, f / df));
      t -= dt;
      if (Math.abs(dt) < 1e-8) break;
    }
    t = (t % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return t;
  }
  function frameAt(t) {
    const f = t / (Math.PI * 2) * sampleCount % sampleCount;
    const i0 = Math.floor(f) % sampleCount;
    const i1 = (i0 + 1) % sampleCount;
    const frac = f - Math.floor(f);
    evalCurve(t, tmpPos, tmpD1, null);
    const tNorm = normalize3(tmpD1[0], tmpD1[1], tmpD1[2]);
    const ux = frameU[i0 * 3] * (1 - frac) + frameU[i1 * 3] * frac;
    const uy = frameU[i0 * 3 + 1] * (1 - frac) + frameU[i1 * 3 + 1] * frac;
    const uz = frameU[i0 * 3 + 2] * (1 - frac) + frameU[i1 * 3 + 2] * frac;
    const proj = ux * tNorm[0] + uy * tNorm[1] + uz * tNorm[2];
    const uNorm = normalize3(ux - proj * tNorm[0], uy - proj * tNorm[1], uz - proj * tNorm[2]);
    const vNorm = cross3(tNorm, uNorm);
    return { center: [tmpPos[0], tmpPos[1], tmpPos[2]], u: uNorm, v: vNorm };
  }
  return {
    genus: 1,
    isTube: true,
    tubeRadius,
    lengthRatio,
    bounds,
    frameAt,
    sdf(x, y, z) {
      const t = closestParameter(x, y, z);
      evalCurve(t, tmpPos, null, null);
      return Math.hypot(x - tmpPos[0], y - tmpPos[1], z - tmpPos[2]) - tubeRadius;
    },
    project(x, y, z, out = new Float64Array(6)) {
      const t = closestParameter(x, y, z);
      evalCurve(t, tmpPos, tmpD1, null);
      let dx = x - tmpPos[0];
      let dy = y - tmpPos[1];
      let dz = z - tmpPos[2];
      const len = Math.hypot(dx, dy, dz);
      if (len < 1e-8) {
        const fr = frameAt(t);
        dx = fr.u[0];
        dy = fr.u[1];
        dz = fr.u[2];
      } else {
        dx /= len;
        dy /= len;
        dz /= len;
      }
      out[0] = tmpPos[0] + dx * tubeRadius;
      out[1] = tmpPos[1] + dy * tubeRadius;
      out[2] = tmpPos[2] + dz * tubeRadius;
      out[3] = dx;
      out[4] = dy;
      out[5] = dz;
      return out;
    },
    ringScalar(x, y, z) {
      const t = closestParameter(x, y, z);
      const fr = frameAt(t);
      const dx = x - fr.center[0];
      const dy = y - fr.center[1];
      const dz = z - fr.center[2];
      return Math.atan2(
        dx * fr.v[0] + dy * fr.v[1] + dz * fr.v[2],
        dx * fr.u[0] + dy * fr.u[1] + dz * fr.u[2]
      );
    }
  };
}
var trefoilShape = (() => {
  const scale = 0.32;
  const heightZ = 1.7;
  const tubeRadius = 0.19;
  return makeParametricTube({
    tubeRadius,
    lengthRatio: 9.1,
    bounds: [3 * scale + tubeRadius, heightZ * scale + tubeRadius, 3 * scale + tubeRadius],
    evalCurve(t, pos, d1, d2) {
      const c1 = Math.cos(t);
      const s1 = Math.sin(t);
      const c2 = Math.cos(2 * t);
      const s2 = Math.sin(2 * t);
      const c3 = Math.cos(3 * t);
      const s3 = Math.sin(3 * t);
      pos[0] = (s1 + 2 * s2) * scale;
      pos[1] = -heightZ * s3 * scale;
      pos[2] = (c1 - 2 * c2) * scale;
      if (d1) {
        d1[0] = (c1 + 4 * c2) * scale;
        d1[1] = -3 * heightZ * c3 * scale;
        d1[2] = (-s1 + 4 * s2) * scale;
      }
      if (d2) {
        d2[0] = (-s1 - 8 * s2) * scale;
        d2[1] = 9 * heightZ * s3 * scale;
        d2[2] = (-c1 + 8 * c2) * scale;
      }
    }
  });
})();
var saddleRingShape = (() => {
  const baseR = 0.72;
  const lobeR = 0.1;
  const waveY = 0.25;
  const tubeRadius = 0.23;
  return makeParametricTube({
    tubeRadius,
    lengthRatio: 4.5,
    sampleCount: 360,
    bounds: [baseR + lobeR + tubeRadius, waveY + tubeRadius, baseR + lobeR + tubeRadius],
    evalCurve(t, pos, d1, d2) {
      const c1 = Math.cos(t);
      const s1 = Math.sin(t);
      const c3 = Math.cos(3 * t);
      const s3 = Math.sin(3 * t);
      const r = baseR + lobeR * c3;
      pos[0] = r * c1;
      pos[1] = waveY * s3;
      pos[2] = r * s1;
      if (d1) {
        const dr = -3 * lobeR * s3;
        d1[0] = dr * c1 - r * s1;
        d1[1] = 3 * waveY * c3;
        d1[2] = dr * s1 + r * c1;
      }
      if (d2) {
        const dr = -3 * lobeR * s3;
        const d2r = -9 * lobeR * c3;
        d2[0] = (d2r - r) * c1 - 2 * dr * s1;
        d2[1] = -9 * waveY * s3;
        d2[2] = (d2r - r) * s1 + 2 * dr * c1;
      }
    }
  });
})();
var SHAPES = {
  sphere: {
    genus: 0,
    bounds: [1, 1, 1],
    sdf: (x, y, z) => Math.hypot(x, y, z) - 1,
    project(x, y, z, out = new Float64Array(6)) {
      const len = Math.hypot(x, y, z) || 1;
      const nx = x / len;
      const ny = y / len;
      const nz = z / len;
      out[0] = nx;
      out[1] = ny;
      out[2] = nz;
      out[3] = nx;
      out[4] = ny;
      out[5] = nz;
      return out;
    },
    ringScalar(x, y, z) {
      const len = Math.hypot(x, y, z) || 1;
      return Math.acos(Math.max(-1, Math.min(1, (y * 0.9 + z * 0.435) / len)));
    },
    rayCast(dx, dy, dz, out = new Float64Array(6)) {
      return this.project(dx, dy, dz, out);
    }
  },
  torus: {
    genus: 1,
    majorR: 0.72,
    minorR: 0.35,
    bounds: [1.07, 0.35, 1.07],
    sdf(x, y, z) {
      return Math.hypot(Math.hypot(x, z) - this.majorR, y) - this.minorR;
    },
    project(x, y, z, out = new Float64Array(6)) {
      const ringLen = Math.hypot(x, z);
      const cx = ringLen > 1e-9 ? x / ringLen * this.majorR : this.majorR;
      const cz = ringLen > 1e-9 ? z / ringLen * this.majorR : 0;
      let dx = x - cx;
      let dy = y;
      let dz = z - cz;
      const tubeLen = Math.hypot(dx, dy, dz) || 1;
      dx /= tubeLen;
      dy /= tubeLen;
      dz /= tubeLen;
      out[0] = cx + dx * this.minorR;
      out[1] = dy * this.minorR;
      out[2] = cz + dz * this.minorR;
      out[3] = dx;
      out[4] = dy;
      out[5] = dz;
      return out;
    },
    ringScalar(x, y, z) {
      const ringLen = Math.hypot(x, z);
      return Math.atan2(y, ringLen - this.majorR);
    }
  },
  icosahedron: icosaShape,
  dodecahedron: dodecaShape,
  "rounded cube": {
    genus: 0,
    half: 0.78,
    radius: 0.24,
    bounds: [0.78, 0.78, 0.78],
    sdf(x, y, z) {
      const core = this.half - this.radius;
      const qx = Math.abs(x) - core;
      const qy = Math.abs(y) - core;
      const qz = Math.abs(z) - core;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - this.radius;
    },
    project(x, y, z, out = new Float64Array(6)) {
      const core = this.half - this.radius;
      const qx = Math.max(-core, Math.min(core, x));
      const qy = Math.max(-core, Math.min(core, y));
      const qz = Math.max(-core, Math.min(core, z));
      let dx = x - qx;
      let dy = y - qy;
      let dz = z - qz;
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) < 1e-9) {
        const ax = core - Math.abs(x);
        const ay = core - Math.abs(y);
        const az = core - Math.abs(z);
        if (ax <= ay && ax <= az) dx = x < 0 ? -1 : 1;
        else if (ay <= az) dy = y < 0 ? -1 : 1;
        else dz = z < 0 ? -1 : 1;
      }
      const len = Math.hypot(dx, dy, dz) || 1;
      dx /= len;
      dy /= len;
      dz /= len;
      out[0] = qx + dx * this.radius;
      out[1] = qy + dy * this.radius;
      out[2] = qz + dz * this.radius;
      out[3] = dx;
      out[4] = dy;
      out[5] = dz;
      return out;
    },
    ringScalar(x, y, z) {
      const len = Math.hypot(x, y, z) || 1;
      return Math.acos(Math.max(-1, Math.min(1, y / len)));
    },
    rayCast(dx, dy, dz, out = new Float64Array(6)) {
      return convexRayCast(this, dx, dy, dz, out);
    }
  },
  octahedron: octaShape,
  tetrahedron: tetraShape,
  "rhombic dodecahedron": rhombicDodecaShape,
  pillow: pillowShape,
  pebble: pebbleShape,
  bicone: biconeShape,
  capsule: {
    genus: 0,
    halfLen: 0.42,
    radius: 0.68,
    bounds: [0.68, 1.1, 0.68],
    sdf(x, y, z) {
      const cy = Math.max(-this.halfLen, Math.min(this.halfLen, y));
      return Math.hypot(x, y - cy, z) - this.radius;
    },
    project(x, y, z, out = new Float64Array(6)) {
      const cy = Math.max(-this.halfLen, Math.min(this.halfLen, y));
      let dx = x;
      let dy = y - cy;
      let dz = z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 1e-9) {
        dx = 1;
        dy = 0;
        dz = 0;
      } else {
        dx /= len;
        dy /= len;
        dz /= len;
      }
      out[0] = dx * this.radius;
      out[1] = cy + dy * this.radius;
      out[2] = dz * this.radius;
      out[3] = dx;
      out[4] = dy;
      out[5] = dz;
      return out;
    },
    ringScalar(_x2, y, _z2) {
      return y;
    },
    rayCast(dx, dy, dz, out = new Float64Array(6)) {
      return convexRayCast(this, dx, dy, dz, out);
    }
  },
  "saddle ring": saddleRingShape,
  trefoil: trefoilShape
};
function buildShapeMesh(shapeName, resolution = 64) {
  const shape = SHAPES[shapeName];
  const proj = new Float64Array(6);
  const rawPos = [];
  const rawNor = [];
  const rawIdx = [];
  if (shapeName === "torus") {
    const nu = Math.round(resolution * 3.2);
    const nv = Math.round(resolution * 1.6);
    const { majorR, minorR } = shape;
    for (let j = 0; j < nv; j++) {
      const v = j / nv * Math.PI * 2;
      const cv = Math.cos(v);
      const sv = Math.sin(v);
      for (let i = 0; i < nu; i++) {
        const u = i / nu * Math.PI * 2;
        const cu = Math.cos(u);
        const su = Math.sin(u);
        const nx = cv * cu;
        const ny = sv;
        const nz = cv * su;
        rawPos.push((majorR + minorR * cv) * cu, minorR * sv, (majorR + minorR * cv) * su);
        rawNor.push(nx, ny, nz);
      }
    }
    for (let j = 0; j < nv; j++) {
      const jNext = (j + 1) % nv;
      for (let i = 0; i < nu; i++) {
        const iNext = (i + 1) % nu;
        const a = j * nu + i;
        const b = jNext * nu + i;
        const c = jNext * nu + iNext;
        const d = j * nu + iNext;
        rawIdx.push(a, b, c, a, c, d);
      }
    }
    return {
      position: new Float32Array(rawPos),
      normal: new Float32Array(rawNor),
      index: new Uint32Array(rawIdx)
    };
  }
  if (shape.isTube) {
    const nu = Math.round(resolution * (shape.lengthRatio ?? 6.5) * 1.05);
    const nv = Math.max(28, Math.round(resolution * 1.05));
    const r = shape.tubeRadius;
    for (let i = 0; i < nu; i++) {
      const t = i / nu * Math.PI * 2;
      const fr = shape.frameAt(t);
      for (let j = 0; j < nv; j++) {
        const phi = j / nv * Math.PI * 2;
        const cp = Math.cos(phi);
        const sp = Math.sin(phi);
        const nx = fr.u[0] * cp + fr.v[0] * sp;
        const ny = fr.u[1] * cp + fr.v[1] * sp;
        const nz = fr.u[2] * cp + fr.v[2] * sp;
        rawPos.push(fr.center[0] + nx * r, fr.center[1] + ny * r, fr.center[2] + nz * r);
        rawNor.push(nx, ny, nz);
      }
    }
    for (let i = 0; i < nu; i++) {
      const iNext = (i + 1) % nu;
      for (let j = 0; j < nv; j++) {
        const jNext = (j + 1) % nv;
        const a = i * nv + j;
        const b = iNext * nv + j;
        const c = iNext * nv + jNext;
        const d = i * nv + jNext;
        rawIdx.push(a, d, c, a, c, b);
      }
    }
    return {
      position: new Float32Array(rawPos),
      normal: new Float32Array(rawNor),
      index: new Uint32Array(rawIdx)
    };
  }
  const n = resolution;
  const vertexMap = /* @__PURE__ */ new Map();
  const faces = [
    [0, 1, 2, 1],
    [0, 1, 2, -1],
    [1, 2, 0, 1],
    [1, 2, 0, -1],
    [2, 0, 1, 1],
    [2, 0, 1, -1]
  ];
  function getWeldedVertex(ix, iy, iz) {
    const key = `${ix},${iy},${iz}`;
    let id = vertexMap.get(key);
    if (id !== void 0) return id;
    let ux = ix / n;
    let uy = iy / n;
    let uz = iz / n;
    ux = Math.abs(ix) === n ? Math.sign(ix) : Math.tan(ux * Math.PI / 4);
    uy = Math.abs(iy) === n ? Math.sign(iy) : Math.tan(uy * Math.PI / 4);
    uz = Math.abs(iz) === n ? Math.sign(iz) : Math.tan(uz * Math.PI / 4);
    shape.rayCast(ux, uy, uz, proj);
    id = rawPos.length / 3;
    rawPos.push(proj[0], proj[1], proj[2]);
    rawNor.push(proj[3], proj[4], proj[5]);
    vertexMap.set(key, id);
    return id;
  }
  const faceGrids = [];
  for (const [axisA, axisB, axisC, sign] of faces) {
    const grid = new Int32Array((n + 1) * (n + 1));
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const coords = [0, 0, 0];
        coords[axisC] = sign * n;
        coords[axisA] = (i * 2 - n) * sign;
        coords[axisB] = j * 2 - n;
        grid[j * (n + 1) + i] = getWeldedVertex(coords[0], coords[1], coords[2]);
      }
    }
    faceGrids.push(grid);
  }
  const position = new Float32Array(rawPos);
  const normal = new Float32Array(rawNor);
  for (const grid of faceGrids) {
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = grid[j * (n + 1) + i];
        const b = grid[j * (n + 1) + i + 1];
        const c = grid[(j + 1) * (n + 1) + i + 1];
        const d = grid[(j + 1) * (n + 1) + i];
        const a3 = a * 3;
        const b3 = b * 3;
        const c3 = c * 3;
        const d3 = d * 3;
        const dotAC = normal[a3] * normal[c3] + normal[a3 + 1] * normal[c3 + 1] + normal[a3 + 2] * normal[c3 + 2];
        const dotBD = normal[b3] * normal[d3] + normal[b3 + 1] * normal[d3 + 1] + normal[b3 + 2] * normal[d3 + 2];
        if (dotAC >= dotBD) {
          rawIdx.push(a, b, c, a, c, d);
        } else {
          rawIdx.push(a, b, d, b, c, d);
        }
      }
    }
  }
  return {
    position,
    normal,
    index: new Uint32Array(rawIdx)
  };
}

// ../src_cv/cv/13/maze.js
var MIN_WALL_HALF_WIDTH = 0.0125;
function normalize32(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}
function dot32(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function cross32(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}
function dist3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
function tangentFrame(normal) {
  const ref = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = normalize32(...cross32(ref, normal));
  const v = cross32(normal, u);
  return { u, v };
}
function finalizeComplex(shape, rawVertices, rawCellRings) {
  const proj = new Float64Array(6);
  const vertices = rawVertices.map((pos) => {
    shape.project(pos[0], pos[1], pos[2], proj);
    return {
      pos: [proj[0], proj[1], proj[2]],
      normal: [proj[3], proj[4], proj[5]]
    };
  });
  const cells = [];
  for (let cIdx = 0; cIdx < rawCellRings.length; cIdx++) {
    const ring = [];
    for (const vIdx of rawCellRings[cIdx]) {
      if (ring.length === 0 || ring[ring.length - 1] !== vIdx) {
        ring.push(vIdx);
      }
    }
    if (ring.length > 1 && ring[0] === ring[ring.length - 1]) ring.pop();
    if (ring.length < 3) continue;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const vIdx of ring) {
      const p = vertices[vIdx].pos;
      sx += p[0];
      sy += p[1];
      sz += p[2];
    }
    shape.project(sx / ring.length, sy / ring.length, sz / ring.length, proj);
    const center = [proj[0], proj[1], proj[2]];
    const normal = [proj[3], proj[4], proj[5]];
    const { u, v } = tangentFrame(normal);
    let signedArea = 0;
    for (let k = 0; k < ring.length; k++) {
      const pa = vertices[ring[k]].pos;
      const pb = vertices[ring[(k + 1) % ring.length]].pos;
      const ax = (pa[0] - center[0]) * u[0] + (pa[1] - center[1]) * u[1] + (pa[2] - center[2]) * u[2];
      const ay = (pa[0] - center[0]) * v[0] + (pa[1] - center[1]) * v[1] + (pa[2] - center[2]) * v[2];
      const bx = (pb[0] - center[0]) * u[0] + (pb[1] - center[1]) * u[1] + (pb[2] - center[2]) * u[2];
      const by = (pb[0] - center[0]) * v[0] + (pb[1] - center[1]) * v[1] + (pb[2] - center[2]) * v[2];
      signedArea += ax * by - bx * ay;
    }
    if (signedArea < 0) ring.reverse();
    let inradius = Infinity;
    for (let k = 0; k < ring.length; k++) {
      const pa = vertices[ring[k]].pos;
      const pb = vertices[ring[(k + 1) % ring.length]].pos;
      const ex = pb[0] - pa[0];
      const ey = pb[1] - pa[1];
      const ez = pb[2] - pa[2];
      const eLenSq = ex * ex + ey * ey + ez * ez;
      const t = eLenSq > 1e-12 ? Math.max(0, Math.min(1, ((center[0] - pa[0]) * ex + (center[1] - pa[1]) * ey + (center[2] - pa[2]) * ez) / eLenSq)) : 0;
      const d = Math.hypot(center[0] - (pa[0] + ex * t), center[1] - (pa[1] + ey * t), center[2] - (pa[2] + ez * t));
      if (d < inradius) inradius = d;
    }
    cells.push({
      id: cells.length,
      center,
      normal,
      ring,
      edgeIds: [],
      inradius
    });
  }
  const edgeMap = /* @__PURE__ */ new Map();
  const edges = [];
  for (let cIdx = 0; cIdx < cells.length; cIdx++) {
    const ring = cells[cIdx].ring;
    for (let k = 0; k < ring.length; k++) {
      const va = ring[k];
      const vb = ring[(k + 1) % ring.length];
      if (va === vb) continue;
      const lo = Math.min(va, vb);
      const hi = Math.max(va, vb);
      const key = `${lo}_${hi}`;
      let edge = edgeMap.get(key);
      if (!edge) {
        edge = {
          id: edges.length,
          v0: lo,
          v1: hi,
          c0: cIdx,
          c1: -1,
          length: dist3(vertices[lo].pos, vertices[hi].pos)
        };
        edgeMap.set(key, edge);
        edges.push(edge);
      } else if (edge.c1 === -1 && edge.c0 !== cIdx) {
        edge.c1 = cIdx;
      }
      cells[cIdx].edgeIds.push(edge.id);
    }
  }
  return { vertices, cells, edges };
}
function buildPolyhedralTiling(shapeName, density) {
  const shape = SHAPES[shapeName];
  const rawVertices = [];
  const rawRings = [];
  const vertexByKey = /* @__PURE__ */ new Map();
  function addWeldedPoint(x, y, z) {
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let idx = vertexByKey.get(key);
    if (idx === void 0) {
      idx = rawVertices.length;
      rawVertices.push([x, y, z]);
      vertexByKey.set(key, idx);
    }
    return idx;
  }
  if (shapeName === "torus") {
    const nv = Math.max(7, Math.round(6.5 + density * 6));
    const nu = Math.max(14, Math.round(nv * 1.6));
    const grid = (i, j) => (j % nv + nv) % nv * nu + (i % nu + nu) % nu;
    for (let j = 0; j < nv; j++) {
      const v = j / nv * Math.PI * 2;
      for (let i = 0; i < nu; i++) {
        const u = i / nu * Math.PI * 2;
        const nx = Math.cos(v) * Math.cos(u);
        const ny = Math.sin(v);
        const nz = Math.cos(v) * Math.sin(u);
        rawVertices.push([
          (shape.majorR + shape.minorR * Math.cos(v)) * Math.cos(u),
          shape.minorR * ny,
          (shape.majorR + shape.minorR * Math.cos(v)) * Math.sin(u)
        ]);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        rawRings.push([grid(i, j), grid(i, j + 1), grid(i + 1, j + 1), grid(i + 1, j)]);
      }
    }
    return finalizeComplex(shape, rawVertices, rawRings);
  }
  if (shape.isTube) {
    const nv = Math.max(6, Math.round(5.5 + density * 4.5));
    const ratio = shape.lengthRatio ?? 6.5;
    const nu = Math.max(24, Math.round((5.5 + density * 4.5) * ratio * 0.82 / 3) * 3);
    const r = shape.tubeRadius;
    const grid = (i, j) => (i % nu + nu) % nu * nv + (j % nv + nv) % nv;
    for (let i = 0; i < nu; i++) {
      const fr = shape.frameAt(i / nu * Math.PI * 2);
      for (let j = 0; j < nv; j++) {
        const phi = j / nv * Math.PI * 2;
        const cp = Math.cos(phi);
        const sp = Math.sin(phi);
        rawVertices.push([
          fr.center[0] + (fr.u[0] * cp + fr.v[0] * sp) * r,
          fr.center[1] + (fr.u[1] * cp + fr.v[1] * sp) * r,
          fr.center[2] + (fr.u[2] * cp + fr.v[2] * sp) * r
        ]);
      }
    }
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        rawRings.push([grid(i, j), grid(i, j + 1), grid(i + 1, j + 1), grid(i + 1, j)]);
      }
    }
    return finalizeComplex(shape, rawVertices, rawRings);
  }
  if (shapeName === "dodecahedron") {
    const sub = Math.max(2, Math.round(1.6 + density * 2.4));
    const proj2 = new Float64Array(6);
    const castPoint = (p) => {
      shape.rayCast(p[0], p[1], p[2], proj2);
      return addWeldedPoint(proj2[0], proj2[1], proj2[2]);
    };
    const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    for (let fIdx = 0; fIdx < shape.faceNormals.length; fIdx++) {
      const center = shape.faceNormals[fIdx].map((c) => c * shape.inner);
      const ring = shape.faceRings[fIdx].map((vIdx) => shape.corners[vIdx].map((c) => c * shape.inner));
      const m = ring.length;
      for (let k = 0; k < m; k++) {
        const corner = ring[k];
        const midPrev = lerp2(ring[(k + m - 1) % m], corner, 0.5);
        const midNext = lerp2(corner, ring[(k + 1) % m], 0.5);
        const patch = [];
        for (let j = 0; j <= sub; j++) {
          for (let i = 0; i <= sub; i++) {
            const p = lerp2(lerp2(center, midPrev, i / sub), lerp2(midNext, corner, i / sub), j / sub);
            patch.push(castPoint(p));
          }
        }
        for (let j = 0; j < sub; j++) {
          for (let i = 0; i < sub; i++) {
            rawRings.push([
              patch[j * (sub + 1) + i],
              patch[j * (sub + 1) + i + 1],
              patch[(j + 1) * (sub + 1) + i + 1],
              patch[(j + 1) * (sub + 1) + i]
            ]);
          }
        }
      }
    }
    return finalizeComplex(shape, rawVertices, rawRings);
  }
  if (shapeName === "rhombic dodecahedron") {
    const sub = Math.max(3, Math.round(2.8 + density * 3));
    const proj2 = new Float64Array(6);
    const castPoint = (p) => {
      shape.rayCast(p[0], p[1], p[2], proj2);
      return addWeldedPoint(proj2[0], proj2[1], proj2[2]);
    };
    const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    for (let fIdx = 0; fIdx < shape.faceNormals.length; fIdx++) {
      const [c0, c1, c2, c3] = shape.faceRings[fIdx].map((vIdx) => shape.corners[vIdx]);
      const patch = [];
      for (let j = 0; j <= sub; j++) {
        for (let i = 0; i <= sub; i++) {
          const p = lerp2(lerp2(c0, c1, i / sub), lerp2(c3, c2, i / sub), j / sub);
          patch.push(castPoint(p));
        }
      }
      for (let j = 0; j < sub; j++) {
        for (let i = 0; i < sub; i++) {
          rawRings.push([
            patch[j * (sub + 1) + i],
            patch[j * (sub + 1) + i + 1],
            patch[(j + 1) * (sub + 1) + i + 1],
            patch[(j + 1) * (sub + 1) + i]
          ]);
        }
      }
    }
    return finalizeComplex(shape, rawVertices, rawRings);
  }
  if (shapeName === "icosahedron" || shapeName === "octahedron" || shapeName === "tetrahedron") {
    const baseSub = shapeName === "icosahedron" ? Math.max(3, Math.round(2.6 + density * 3)) : shapeName === "octahedron" ? Math.max(4, Math.round(4 + density * 4.2)) : Math.max(6, Math.round(5.5 + density * 5));
    const proj2 = new Float64Array(6);
    const castPoint = (p) => {
      shape.rayCast(p[0], p[1], p[2], proj2);
      return addWeldedPoint(proj2[0], proj2[1], proj2[2]);
    };
    for (let fIdx = 0; fIdx < shape.faceNormals.length; fIdx++) {
      const ring = shape.faceRings[fIdx].map((vIdx) => shape.corners[vIdx]);
      const [va, vb, vc] = ring;
      const triGrid = [];
      for (let i = 0; i <= baseSub; i++) {
        const row = [];
        for (let j = 0; j <= baseSub - i; j++) {
          const k = baseSub - i - j;
          const px = (va[0] * k + vb[0] * i + vc[0] * j) / baseSub;
          const py = (va[1] * k + vb[1] * i + vc[1] * j) / baseSub;
          const pz = (va[2] * k + vb[2] * i + vc[2] * j) / baseSub;
          row.push(castPoint([px, py, pz]));
        }
        triGrid.push(row);
      }
      for (let i = 0; i < baseSub; i++) {
        for (let j = 0; j < baseSub - i; j++) {
          rawRings.push([triGrid[i][j], triGrid[i + 1][j], triGrid[i][j + 1]]);
          if (j + 1 < baseSub - i) {
            rawRings.push([triGrid[i + 1][j], triGrid[i + 1][j + 1], triGrid[i][j + 1]]);
          }
        }
      }
    }
    return finalizeComplex(shape, rawVertices, rawRings);
  }
  const n = Math.max(5, Math.round(5 + density * 6));
  const proj = new Float64Array(6);
  const cubeFaces = [
    [0, 1, 2, 1],
    [0, 1, 2, -1],
    [1, 2, 0, 1],
    [1, 2, 0, -1],
    [2, 0, 1, 1],
    [2, 0, 1, -1]
  ];
  for (const [axisA, axisB, axisC, sign] of cubeFaces) {
    const patch = new Int32Array((n + 1) * (n + 1));
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const u = Math.tan((i / n * 2 - 1) * Math.PI / 4);
        const v = Math.tan((j / n * 2 - 1) * Math.PI / 4);
        const p = [0, 0, 0];
        p[axisC] = sign;
        p[axisA] = u * sign;
        p[axisB] = v;
        shape.rayCast(p[0], p[1], p[2], proj);
        patch[j * (n + 1) + i] = addWeldedPoint(proj[0], proj[1], proj[2]);
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        rawRings.push([
          patch[j * (n + 1) + i],
          patch[j * (n + 1) + i + 1],
          patch[(j + 1) * (n + 1) + i + 1],
          patch[(j + 1) * (n + 1) + i]
        ]);
      }
    }
  }
  return finalizeComplex(shape, rawVertices, rawRings);
}
function buildHexagonalTiling(shapeName, density) {
  const shape = SHAPES[shapeName];
  const rawVertices = [];
  const rawRings = [];
  if (shape.genus === 1) {
    const nv = shape.isTube ? Math.max(6, Math.round((6 + density * 4) / 2) * 2) : Math.max(6, Math.round((6 + density * 6) / 2) * 2);
    const nu = shape.isTube ? Math.max(18, Math.round((18 + density * 18) * ((shape.lengthRatio ?? 6.5) / 5.5) / 3) * 3) : Math.max(14, Math.round(nv * 1.65));
    const mapUV = (uNorm, vNorm) => {
      const uWrapped = (uNorm % 1 + 1) % 1;
      const vWrapped = (vNorm % 1 + 1) % 1;
      if (shapeName === "torus") {
        const u = uWrapped * Math.PI * 2;
        const v = vWrapped * Math.PI * 2;
        return [
          (shape.majorR + shape.minorR * Math.cos(v)) * Math.cos(u),
          shape.minorR * Math.sin(v),
          (shape.majorR + shape.minorR * Math.cos(v)) * Math.sin(u)
        ];
      }
      const fr = shape.frameAt(uWrapped * Math.PI * 2);
      const phi = vWrapped * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const r = shape.tubeRadius;
      return [
        fr.center[0] + (fr.u[0] * cp + fr.v[0] * sp) * r,
        fr.center[1] + (fr.u[1] * cp + fr.v[1] * sp) * r,
        fr.center[2] + (fr.u[2] * cp + fr.v[2] * sp) * r
      ];
    };
    const cornerIndex = /* @__PURE__ */ new Map();
    const getCorner = (i, j, kind) => {
      const ii = (i % nu + nu) % nu;
      const jj = (j % nv + nv) % nv;
      const key = `${ii},${jj},${kind}`;
      let idx = cornerIndex.get(key);
      if (idx !== void 0) return idx;
      const oddStrip = jj & 1;
      let uCoord, vCoord;
      if (!oddStrip) {
        if (kind === 0) {
          uCoord = (ii + (ii + 1) + (ii + 0.5)) / 3 / nu;
          vCoord = (jj + jj + (jj + 1)) / 3 / nv;
        } else {
          uCoord = (ii + 1 + (ii + 1.5) + (ii + 0.5)) / 3 / nu;
          vCoord = (jj + (jj + 1) + (jj + 1)) / 3 / nv;
        }
      } else {
        if (kind === 0) {
          uCoord = (ii + 0.5 + (ii + 1.5) + (ii + 1)) / 3 / nu;
          vCoord = (jj + jj + (jj + 1)) / 3 / nv;
        } else {
          uCoord = (ii + 1.5 + (ii + 2) + (ii + 1)) / 3 / nu;
          vCoord = (jj + (jj + 1) + (jj + 1)) / 3 / nv;
        }
      }
      idx = rawVertices.length;
      rawVertices.push(mapUV(uCoord, vCoord));
      cornerIndex.set(key, idx);
      return idx;
    };
    for (let j = 0; j < nv; j++) {
      const odd = j & 1;
      for (let i = 0; i < nu; i++) {
        if (!odd) {
          rawRings.push([
            getCorner(i, j, 0),
            getCorner(i - 1, j, 1),
            getCorner(i - 1, j, 0),
            getCorner(i - 2, j - 1, 1),
            getCorner(i - 1, j - 1, 0),
            getCorner(i - 1, j - 1, 1)
          ]);
        } else {
          rawRings.push([
            getCorner(i, j, 0),
            getCorner(i - 1, j, 1),
            getCorner(i - 1, j, 0),
            getCorner(i - 1, j - 1, 1),
            getCorner(i, j - 1, 0),
            getCorner(i, j - 1, 1)
          ]);
        }
      }
    }
    return finalizeComplex(shape, rawVertices, rawRings);
  }
  const freq = Math.max(4, Math.round(4 + density * 4.5));
  const primalVerts = [];
  const primalMap = /* @__PURE__ */ new Map();
  const primalTris = [];
  const addPrimal = (x, y, z) => {
    const [ux, uy, uz] = normalize32(x, y, z);
    const key = `${Math.round(ux * 1e4)},${Math.round(uy * 1e4)},${Math.round(uz * 1e4)}`;
    let id = primalMap.get(key);
    if (id === void 0) {
      id = primalVerts.length;
      primalVerts.push([ux, uy, uz]);
      primalMap.set(key, id);
    }
    return id;
  };
  const icosaRef = SHAPES.icosahedron;
  for (let fIdx = 0; fIdx < icosaRef.faceNormals.length; fIdx++) {
    const [va, vb, vc] = icosaRef.faceRings[fIdx].map((vIdx) => icosaRef.corners[vIdx]);
    const triGrid = [];
    for (let i = 0; i <= freq; i++) {
      const row = [];
      for (let j = 0; j <= freq - i; j++) {
        const k = freq - i - j;
        row.push(
          addPrimal(
            va[0] * k + vb[0] * i + vc[0] * j,
            va[1] * k + vb[1] * i + vc[1] * j,
            va[2] * k + vb[2] * i + vc[2] * j
          )
        );
      }
      triGrid.push(row);
    }
    for (let i = 0; i < freq; i++) {
      for (let j = 0; j < freq - i; j++) {
        primalTris.push([triGrid[i][j], triGrid[i + 1][j], triGrid[i][j + 1]]);
        if (j + 1 < freq - i) {
          primalTris.push([triGrid[i + 1][j], triGrid[i + 1][j + 1], triGrid[i][j + 1]]);
        }
      }
    }
  }
  const proj = new Float64Array(6);
  const incidentTris = Array.from({ length: primalVerts.length }, () => []);
  for (let tIdx = 0; tIdx < primalTris.length; tIdx++) {
    const [a, b, c] = primalTris[tIdx];
    const pa = primalVerts[a];
    const pb = primalVerts[b];
    const pc = primalVerts[c];
    const dir = normalize32(pa[0] + pb[0] + pc[0], pa[1] + pb[1] + pc[1], pa[2] + pb[2] + pc[2]);
    shape.rayCast(dir[0], dir[1], dir[2], proj);
    rawVertices.push([proj[0], proj[1], proj[2]]);
    incidentTris[a].push(tIdx);
    incidentTris[b].push(tIdx);
    incidentTris[c].push(tIdx);
  }
  for (let pIdx = 0; pIdx < primalVerts.length; pIdx++) {
    const tris = incidentTris[pIdx];
    if (tris.length < 3) continue;
    const dir = primalVerts[pIdx];
    const { u, v } = tangentFrame(dir);
    tris.sort((ta, tb) => {
      const pa = primalTris[ta];
      const pb = primalTris[tb];
      const da = normalize32(
        primalVerts[pa[0]][0] + primalVerts[pa[1]][0] + primalVerts[pa[2]][0],
        primalVerts[pa[0]][1] + primalVerts[pa[1]][1] + primalVerts[pa[2]][1],
        primalVerts[pa[0]][2] + primalVerts[pa[1]][2] + primalVerts[pa[2]][2]
      );
      const db = normalize32(
        primalVerts[pb[0]][0] + primalVerts[pb[1]][0] + primalVerts[pb[2]][0],
        primalVerts[pb[0]][1] + primalVerts[pb[1]][1] + primalVerts[pb[2]][1],
        primalVerts[pb[0]][2] + primalVerts[pb[1]][2] + primalVerts[pb[2]][2]
      );
      const angA = Math.atan2(dot32(da, v), dot32(da, u));
      const angB = Math.atan2(dot32(db, v), dot32(db, u));
      return angA - angB;
    });
    rawRings.push(tris);
  }
  if (shapeName !== "sphere") {
    const vSumX = new Float64Array(rawVertices.length);
    const vSumY = new Float64Array(rawVertices.length);
    const vSumZ = new Float64Array(rawVertices.length);
    const vDeg = new Int32Array(rawVertices.length);
    for (let iter = 0; iter < 5; iter++) {
      vSumX.fill(0);
      vSumY.fill(0);
      vSumZ.fill(0);
      vDeg.fill(0);
      for (let c = 0; c < rawRings.length; c++) {
        const ring = rawRings[c];
        let cx = 0;
        let cy = 0;
        let cz = 0;
        for (let k = 0; k < ring.length; k++) {
          const vp = rawVertices[ring[k]];
          cx += vp[0];
          cy += vp[1];
          cz += vp[2];
        }
        shape.project(cx / ring.length, cy / ring.length, cz / ring.length, proj);
        for (let k = 0; k < ring.length; k++) {
          const vId = ring[k];
          vSumX[vId] += proj[0];
          vSumY[vId] += proj[1];
          vSumZ[vId] += proj[2];
          vDeg[vId]++;
        }
      }
      for (let vId = 0; vId < rawVertices.length; vId++) {
        if (vDeg[vId] < 2) continue;
        shape.project(
          rawVertices[vId][0] * 0.25 + vSumX[vId] / vDeg[vId] * 0.75,
          rawVertices[vId][1] * 0.25 + vSumY[vId] / vDeg[vId] * 0.75,
          rawVertices[vId][2] * 0.25 + vSumZ[vId] / vDeg[vId] * 0.75,
          proj
        );
        rawVertices[vId] = [proj[0], proj[1], proj[2]];
      }
    }
  }
  return finalizeComplex(shape, rawVertices, rawRings);
}
function mapGenus1UV(shapeName, shape, uNorm, vNorm) {
  const uWrapped = (uNorm % 1 + 1) % 1;
  const vWrapped = (vNorm % 1 + 1) % 1;
  if (shapeName === "torus") {
    const u = uWrapped * Math.PI * 2;
    const v = vWrapped * Math.PI * 2;
    return [
      (shape.majorR + shape.minorR * Math.cos(v)) * Math.cos(u),
      shape.minorR * Math.sin(v),
      (shape.majorR + shape.minorR * Math.cos(v)) * Math.sin(u)
    ];
  }
  const fr = shape.frameAt(uWrapped * Math.PI * 2);
  const phi = vWrapped * Math.PI * 2;
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const r = shape.tubeRadius;
  return [
    fr.center[0] + (fr.u[0] * cp + fr.v[0] * sp) * r,
    fr.center[1] + (fr.u[1] * cp + fr.v[1] * sp) * r,
    fr.center[2] + (fr.u[2] * cp + fr.v[2] * sp) * r
  ];
}
function relaxSurfaceComplexRings(shape, rawVertices, rawRings, iterations = 3, blend = 0.65) {
  const proj = new Float64Array(6);
  const vSumX = new Float64Array(rawVertices.length);
  const vSumY = new Float64Array(rawVertices.length);
  const vSumZ = new Float64Array(rawVertices.length);
  const vDeg = new Int32Array(rawVertices.length);
  for (let iter = 0; iter < iterations; iter++) {
    vSumX.fill(0);
    vSumY.fill(0);
    vSumZ.fill(0);
    vDeg.fill(0);
    for (let c = 0; c < rawRings.length; c++) {
      const ring = rawRings[c];
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (let k = 0; k < ring.length; k++) {
        const vp = rawVertices[ring[k]];
        cx += vp[0];
        cy += vp[1];
        cz += vp[2];
      }
      shape.project(cx / ring.length, cy / ring.length, cz / ring.length, proj);
      for (let k = 0; k < ring.length; k++) {
        const vId = ring[k];
        vSumX[vId] += proj[0];
        vSumY[vId] += proj[1];
        vSumZ[vId] += proj[2];
        vDeg[vId]++;
      }
    }
    for (let vId = 0; vId < rawVertices.length; vId++) {
      if (vDeg[vId] < 2) continue;
      shape.project(
        rawVertices[vId][0] * (1 - blend) + vSumX[vId] / vDeg[vId] * blend,
        rawVertices[vId][1] * (1 - blend) + vSumY[vId] / vDeg[vId] * blend,
        rawVertices[vId][2] * (1 - blend) + vSumZ[vId] / vDeg[vId] * blend,
        proj
      );
      rawVertices[vId] = [proj[0], proj[1], proj[2]];
    }
  }
}
function buildTriangularTiling(shapeName, density) {
  const shape = SHAPES[shapeName];
  const rawVertices = [];
  const rawRings = [];
  if (shape.genus === 1) {
    const nv = Math.max(6, Math.round((5.5 + density * 4.5) / 2) * 2);
    const nu = shape.isTube ? Math.max(18, Math.round((18 + density * 18) * ((shape.lengthRatio ?? 6.5) / 5.5) / 3) * 3) : Math.max(14, Math.round(nv * 1.7));
    const idx = (i, j) => (j % nv + nv) % nv * nu + (i % nu + nu) % nu;
    for (let j = 0; j < nv; j++) {
      const shift = (j & 1) * 0.5;
      for (let i = 0; i < nu; i++) {
        rawVertices.push(mapGenus1UV(shapeName, shape, (i + shift) / nu, j / nv));
      }
    }
    for (let j = 0; j < nv; j++) {
      const odd = j & 1;
      for (let i = 0; i < nu; i++) {
        if (!odd) {
          rawRings.push([idx(i, j), idx(i + 1, j), idx(i, j + 1)]);
          rawRings.push([idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)]);
        } else {
          rawRings.push([idx(i, j), idx(i + 1, j), idx(i + 1, j + 1)]);
          rawRings.push([idx(i, j), idx(i + 1, j + 1), idx(i, j + 1)]);
        }
      }
    }
    relaxSurfaceComplexRings(shape, rawVertices, rawRings, 2, 0.45);
    return finalizeComplex(shape, rawVertices, rawRings);
  }
  const freq = Math.max(3, Math.round(2.8 + density * 3));
  const vertexByKey = /* @__PURE__ */ new Map();
  const proj = new Float64Array(6);
  const addPoint = (x, y, z) => {
    const [ux, uy, uz] = normalize32(x, y, z);
    const key = `${Math.round(ux * 1e4)},${Math.round(uy * 1e4)},${Math.round(uz * 1e4)}`;
    let id = vertexByKey.get(key);
    if (id === void 0) {
      shape.rayCast(ux, uy, uz, proj);
      id = rawVertices.length;
      rawVertices.push([proj[0], proj[1], proj[2]]);
      vertexByKey.set(key, id);
    }
    return id;
  };
  const icosaRef = SHAPES.icosahedron;
  for (let fIdx = 0; fIdx < icosaRef.faceNormals.length; fIdx++) {
    const [va, vb, vc] = icosaRef.faceRings[fIdx].map((vIdx) => icosaRef.corners[vIdx]);
    const triGrid = [];
    for (let i = 0; i <= freq; i++) {
      const row = [];
      for (let j = 0; j <= freq - i; j++) {
        const k = freq - i - j;
        row.push(
          addPoint(
            va[0] * k + vb[0] * i + vc[0] * j,
            va[1] * k + vb[1] * i + vc[1] * j,
            va[2] * k + vb[2] * i + vc[2] * j
          )
        );
      }
      triGrid.push(row);
    }
    for (let i = 0; i < freq; i++) {
      for (let j = 0; j < freq - i; j++) {
        rawRings.push([triGrid[i][j], triGrid[i + 1][j], triGrid[i][j + 1]]);
        if (j + 1 < freq - i) {
          rawRings.push([triGrid[i + 1][j], triGrid[i + 1][j + 1], triGrid[i][j + 1]]);
        }
      }
    }
  }
  if (shapeName !== "sphere") {
    relaxSurfaceComplexRings(shape, rawVertices, rawRings, 3, 0.55);
  }
  return finalizeComplex(shape, rawVertices, rawRings);
}
function buildOctagonalTiling(shapeName, density, wallStyle = "three-step") {
  const shape = SHAPES[shapeName];
  const baseVertices = [];
  const baseQuads = [];
  const proj = new Float64Array(6);
  if (shape.genus === 1) {
    const nv = shape.isTube ? Math.max(4, Math.round(3.8 + density * 2.4)) : Math.max(5, Math.round(4.5 + density * 3));
    const nu = shape.isTube ? Math.max(12, Math.round((13 + density * 11) * ((shape.lengthRatio ?? 6.5) / 5.5) / 3) * 3) : Math.max(10, Math.round(nv * 1.6));
    const idx = (i, j) => (j % nv + nv) % nv * nu + (i % nu + nu) % nu;
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        baseVertices.push(mapGenus1UV(shapeName, shape, i / nu, j / nv));
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        baseQuads.push([idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)]);
      }
    }
  } else {
    const n = Math.max(3, Math.round(2.8 + density * 2.6));
    const vertexByKey = /* @__PURE__ */ new Map();
    const addWelded = (x, y, z) => {
      const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
      let id = vertexByKey.get(key);
      if (id === void 0) {
        id = baseVertices.length;
        baseVertices.push([x, y, z]);
        vertexByKey.set(key, id);
      }
      return id;
    };
    const cubeFaces = [
      [0, 1, 2, 1],
      [0, 1, 2, -1],
      [1, 2, 0, 1],
      [1, 2, 0, -1],
      [2, 0, 1, 1],
      [2, 0, 1, -1]
    ];
    for (const [axisA, axisB, axisC, sign] of cubeFaces) {
      const patch = new Int32Array((n + 1) * (n + 1));
      for (let j = 0; j <= n; j++) {
        for (let i = 0; i <= n; i++) {
          const u = Math.tan((i / n * 2 - 1) * Math.PI / 4);
          const v = Math.tan((j / n * 2 - 1) * Math.PI / 4);
          const p = [0, 0, 0];
          p[axisC] = sign;
          p[axisA] = u * sign;
          p[axisB] = v;
          shape.rayCast(p[0], p[1], p[2], proj);
          patch[j * (n + 1) + i] = addWelded(proj[0], proj[1], proj[2]);
        }
      }
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          baseQuads.push([
            patch[j * (n + 1) + i],
            patch[j * (n + 1) + i + 1],
            patch[(j + 1) * (n + 1) + i + 1],
            patch[(j + 1) * (n + 1) + i]
          ]);
        }
      }
    }
  }
  const baseComplex = finalizeComplex(shape, baseVertices, baseQuads);
  const rawVertices = [];
  const rawRings = [];
  const truncCut = wallStyle === "original" ? 1 / (2 + Math.SQRT2) : wallStyle === "three-step" ? 0.325 : 0.335;
  const edgeTrunc = baseComplex.edges.map((e) => {
    const p0 = baseComplex.vertices[e.v0].pos;
    const p1 = baseComplex.vertices[e.v1].pos;
    shape.project(
      p0[0] + (p1[0] - p0[0]) * truncCut,
      p0[1] + (p1[1] - p0[1]) * truncCut,
      p0[2] + (p1[2] - p0[2]) * truncCut,
      proj
    );
    const id0 = rawVertices.length;
    rawVertices.push([proj[0], proj[1], proj[2]]);
    shape.project(
      p1[0] + (p0[0] - p1[0]) * truncCut,
      p1[1] + (p0[1] - p1[1]) * truncCut,
      p1[2] + (p0[2] - p1[2]) * truncCut,
      proj
    );
    const id1 = rawVertices.length;
    rawVertices.push([proj[0], proj[1], proj[2]]);
    return { v0: e.v0, v1: e.v1, id0, id1 };
  });
  const edgeLookup = /* @__PURE__ */ new Map();
  const vertIncidents = Array.from({ length: baseComplex.vertices.length }, () => []);
  for (let eIdx = 0; eIdx < edgeTrunc.length; eIdx++) {
    const et = edgeTrunc[eIdx];
    const lo = Math.min(et.v0, et.v1);
    const hi = Math.max(et.v0, et.v1);
    edgeLookup.set(`${lo}_${hi}`, et);
    vertIncidents[et.v0].push(et.id0);
    vertIncidents[et.v1].push(et.id1);
  }
  for (const cell of baseComplex.cells) {
    const r = cell.ring;
    const oct = [];
    for (let k = 0; k < r.length; k++) {
      const va = r[k];
      const vb = r[(k + 1) % r.length];
      const et = edgeLookup.get(`${Math.min(va, vb)}_${Math.max(va, vb)}`);
      if (!et) continue;
      if (et.v0 === va) {
        oct.push(et.id0, et.id1);
      } else {
        oct.push(et.id1, et.id0);
      }
    }
    if (oct.length >= 3) rawRings.push(oct);
  }
  const majorCellCount = rawRings.length;
  for (let vIdx = 0; vIdx < baseComplex.vertices.length; vIdx++) {
    const inc = vertIncidents[vIdx];
    if (inc.length < 3) continue;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = 0; k < inc.length; k++) {
      const p = rawVertices[inc[k]];
      cx += p[0];
      cy += p[1];
      cz += p[2];
    }
    shape.project(cx / inc.length, cy / inc.length, cz / inc.length, proj);
    const vp = [proj[0], proj[1], proj[2]];
    const vn = [proj[3], proj[4], proj[5]];
    const { u, v } = tangentFrame(vn);
    inc.sort((ia, ib) => {
      const pa = rawVertices[ia];
      const pb = rawVertices[ib];
      const angA = Math.atan2(
        (pa[0] - vp[0]) * v[0] + (pa[1] - vp[1]) * v[1] + (pa[2] - vp[2]) * v[2],
        (pa[0] - vp[0]) * u[0] + (pa[1] - vp[1]) * u[1] + (pa[2] - vp[2]) * u[2]
      );
      const angB = Math.atan2(
        (pb[0] - vp[0]) * v[0] + (pb[1] - vp[1]) * v[1] + (pb[2] - vp[2]) * v[2],
        (pb[0] - vp[0]) * u[0] + (pb[1] - vp[1]) * u[1] + (pb[2] - vp[2]) * u[2]
      );
      return angA - angB;
    });
    rawRings.push(inc);
  }
  relaxSurfaceComplexRings(shape, rawVertices, rawRings, 3, 0.45);
  const complex = finalizeComplex(shape, rawVertices, rawRings);
  if (wallStyle === "straightened") {
    for (let i = majorCellCount; i < complex.cells.length; i++) {
      complex.cells[i].isChamfer = true;
    }
  }
  return complex;
}
function buildMasonryTiling(shapeName, density) {
  const shape = SHAPES[shapeName];
  const rawVertices = [];
  const rawRings = [];
  const proj = new Float64Array(6);
  if (shape.genus === 1) {
    const nv = shape.isTube ? Math.max(6, Math.round((5.2 + density * 2.8) / 2) * 2) : Math.max(6, Math.round((6 + density * 4) / 2) * 2);
    const nu = shape.isTube ? Math.max(10, Math.round((10 + density * 10) * Math.max(1, (shape.lengthRatio ?? 6.5) / 6.5))) : Math.max(9, Math.round(nv * 1.15));
    const subU = nu * 2;
    const idx = (s, j) => (j % nv + nv) % nv * subU + (s % subU + subU) % subU;
    for (let j = 0; j < nv; j++) {
      for (let s = 0; s < subU; s++) {
        rawVertices.push(mapGenus1UV(shapeName, shape, s / subU, j / nv));
      }
    }
    for (let j = 0; j < nv; j++) {
      const shift = j & 1;
      for (let i = 0; i < nu; i++) {
        const s0 = 2 * i + shift;
        rawRings.push([
          idx(s0, j),
          idx(s0 + 1, j),
          idx(s0 + 2, j),
          idx(s0 + 2, j + 1),
          idx(s0 + 1, j + 1),
          idx(s0, j + 1)
        ]);
      }
    }
    return finalizeComplex(shape, rawVertices, rawRings);
  }
  const courseCount = Math.max(5, Math.round(5 + density * 4));
  const seamCount = courseCount + 1;
  const eqBricks = Math.max(10, Math.round(10 + density * 8));
  const courseBricks = [];
  for (let c = 0; c < courseCount; c++) {
    const thetaMid = (c + 1) / (courseCount + 1) * Math.PI;
    courseBricks.push(Math.max(5, Math.round(eqBricks * Math.sin(thetaMid))));
  }
  const wrapAngle = (a) => (a % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const seamVerts = [];
  for (let s = 0; s < seamCount; s++) {
    const theta = (s + 0.68) / (seamCount + 0.36) * Math.PI;
    const angles = [];
    if (s > 0) {
      const mAbove = courseBricks[s - 1];
      const off = (s - 1 & 1) * 0.5;
      for (let i = 0; i < mAbove; i++) angles.push(wrapAngle((i + off) / mAbove * Math.PI * 2));
    }
    if (s < courseCount) {
      const mBelow = courseBricks[s];
      const off = (s & 1) * 0.5;
      for (let i = 0; i < mBelow; i++) angles.push(wrapAngle((i + off) / mBelow * Math.PI * 2));
    }
    angles.sort((a, b) => a - b);
    const maxM = Math.max(s > 0 ? courseBricks[s - 1] : 5, s < courseCount ? courseBricks[s] : 5);
    const minAngGap = Math.PI * 2 / (maxM * 2) * 0.72;
    const merged = [];
    for (const a of angles) {
      if (merged.length === 0 || a - merged[merged.length - 1] >= minAngGap) {
        merged.push(a);
      } else {
        merged[merged.length - 1] = (merged[merged.length - 1] + a) * 0.5;
      }
    }
    if (merged.length > 3 && Math.PI * 2 - merged[merged.length - 1] + merged[0] < minAngGap) {
      const avg = wrapAngle((merged[merged.length - 1] + merged[0] + Math.PI * 2) * 0.5);
      merged[0] = avg;
      merged.pop();
      merged.sort((a, b) => a - b);
    }
    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    const ring = merged.map((phi) => {
      shape.rayCast(st * Math.cos(phi), ct, st * Math.sin(phi), proj);
      const vId = rawVertices.length;
      rawVertices.push([proj[0], proj[1], proj[2]]);
      return { phi, vId };
    });
    seamVerts.push(ring);
  }
  function closestSeamIdx(seam, targetPhi) {
    let bestK = 0;
    let bestDiff = Infinity;
    for (let k = 0; k < seam.length; k++) {
      let diff = Math.abs(seam[k].phi - targetPhi);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < bestDiff) {
        bestDiff = diff;
        bestK = k;
      }
    }
    return bestK;
  }
  function arcIndicesCCW(seam, kStart, kEnd) {
    const out = [seam[kStart].vId];
    let k = kStart;
    let guard = 0;
    while (k !== kEnd && guard++ <= seam.length) {
      k = (k + 1) % seam.length;
      out.push(seam[k].vId);
    }
    return out;
  }
  rawRings.push(seamVerts[0].map((sv) => sv.vId).reverse());
  rawRings.push(seamVerts[seamCount - 1].map((sv) => sv.vId));
  for (let c = 0; c < courseCount; c++) {
    const m = courseBricks[c];
    const off = (c & 1) * 0.5;
    const topSeam = seamVerts[c];
    const botSeam = seamVerts[c + 1];
    for (let i = 0; i < m; i++) {
      const phi0 = wrapAngle((i + off) / m * Math.PI * 2);
      const phi1 = wrapAngle((i + 1 + off) / m * Math.PI * 2);
      const t0 = closestSeamIdx(topSeam, phi0);
      const t1 = closestSeamIdx(topSeam, phi1);
      const b0 = closestSeamIdx(botSeam, phi0);
      const b1 = closestSeamIdx(botSeam, phi1);
      if (t0 === t1 || b0 === b1) continue;
      const topArc = arcIndicesCCW(topSeam, t0, t1);
      const botArc = arcIndicesCCW(botSeam, b0, b1);
      rawRings.push([...botArc, ...topArc.reverse()]);
    }
  }
  return finalizeComplex(shape, rawVertices, rawRings);
}
function buildVoronoiTiling(shapeName, density, rand) {
  const shape = SHAPES[shapeName];
  const baseMesh = buildShapeMesh(shapeName, 26);
  const pos = baseMesh.position;
  const idx = baseMesh.index;
  const vertCount = pos.length / 3;
  const triCount = idx.length / 3;
  const adjVerts = Array.from({ length: vertCount }, () => []);
  const adjWeights = Array.from({ length: vertCount }, () => []);
  const addHalfEdge = (a, b) => {
    if (adjVerts[a].includes(b)) return;
    const d = Math.hypot(
      pos[a * 3] - pos[b * 3],
      pos[a * 3 + 1] - pos[b * 3 + 1],
      pos[a * 3 + 2] - pos[b * 3 + 2]
    );
    adjVerts[a].push(b);
    adjWeights[a].push(d);
    adjVerts[b].push(a);
    adjWeights[b].push(d);
  };
  let totalArea = 0;
  for (let t = 0; t < triCount; t++) {
    const a = idx[t * 3];
    const b = idx[t * 3 + 1];
    const c = idx[t * 3 + 2];
    addHalfEdge(a, b);
    addHalfEdge(b, c);
    addHalfEdge(c, a);
    const abx = pos[b * 3] - pos[a * 3];
    const aby = pos[b * 3 + 1] - pos[a * 3 + 1];
    const abz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const acx = pos[c * 3] - pos[a * 3];
    const acy = pos[c * 3 + 1] - pos[a * 3 + 1];
    const acz = pos[c * 3 + 2] - pos[a * 3 + 2];
    totalArea += 0.5 * Math.hypot(aby * acz - abz * acy, abz * acx - abx * acz, abx * acy - aby * acx);
  }
  const areaFactor = Math.max(0.42, Math.min(1.25, totalArea / 11.2));
  let targetCells = Math.max(28, Math.round(areaFactor * (58 + density * 86)));
  if (shape.isTube) targetCells = Math.max(targetCells, Math.round(totalArea / (2 * Math.PI * shape.tubeRadius / 4) ** 2));
  const siteVerts = [Math.floor(rand() * vertCount)];
  const distArr = new Float64Array(vertCount);
  const ownerArr = new Int32Array(vertCount);
  const heapNodes = new Int32Array(vertCount * 4 + 64);
  const heapKeys = new Float64Array(vertCount * 4 + 64);
  function relaxDijkstraHeap(initialSize) {
    let heapSize = initialSize;
    const push = (node, key) => {
      let i = heapSize++;
      while (i > 0) {
        const parent = i - 1 >> 1;
        if (heapKeys[parent] <= key) break;
        heapNodes[i] = heapNodes[parent];
        heapKeys[i] = heapKeys[parent];
        i = parent;
      }
      heapNodes[i] = node;
      heapKeys[i] = key;
    };
    const pop = () => {
      const topNode = heapNodes[0];
      const lastNode = heapNodes[--heapSize];
      const lastKey = heapKeys[heapSize];
      let i = 0;
      while ((i << 1) + 1 < heapSize) {
        let child = (i << 1) + 1;
        if (child + 1 < heapSize && heapKeys[child + 1] < heapKeys[child]) child++;
        if (lastKey <= heapKeys[child]) break;
        heapNodes[i] = heapNodes[child];
        heapKeys[i] = heapKeys[child];
        i = child;
      }
      if (heapSize > 0) {
        heapNodes[i] = lastNode;
        heapKeys[i] = lastKey;
      }
      return topNode;
    };
    while (heapSize > 0) {
      const u = pop();
      const du = distArr[u];
      const neighbors = adjVerts[u];
      const weights = adjWeights[u];
      for (let k = 0; k < neighbors.length; k++) {
        const w = neighbors[k];
        const nextDist = du + weights[k];
        if (nextDist + 1e-12 < distArr[w]) {
          distArr[w] = nextDist;
          ownerArr[w] = ownerArr[u];
          push(w, nextDist);
        }
      }
    }
  }
  function runMultiSourceDijkstra(seeds) {
    distArr.fill(Infinity);
    ownerArr.fill(-1);
    let initSize = 0;
    for (let s = 0; s < seeds.length; s++) {
      const v = seeds[s];
      if (distArr[v] === 0) continue;
      distArr[v] = 0;
      ownerArr[v] = s;
      let i = initSize++;
      while (i > 0) {
        const parent = i - 1 >> 1;
        if (heapKeys[parent] <= 0) break;
        heapNodes[i] = heapNodes[parent];
        heapKeys[i] = heapKeys[parent];
        i = parent;
      }
      heapNodes[i] = v;
      heapKeys[i] = 0;
    }
    relaxDijkstraHeap(initSize);
  }
  runMultiSourceDijkstra(siteVerts);
  while (siteVerts.length < targetCells) {
    let farthestVert = 0;
    let maxDist = -1;
    for (let v = 0; v < vertCount; v++) {
      const jittered = distArr[v] * (0.96 + 0.08 * rand());
      if (jittered > maxDist) {
        maxDist = jittered;
        farthestVert = v;
      }
    }
    const sIdx = siteVerts.length;
    siteVerts.push(farthestVert);
    if (distArr[farthestVert] > 0) {
      distArr[farthestVert] = 0;
      ownerArr[farthestVert] = sIdx;
      heapNodes[0] = farthestVert;
      heapKeys[0] = 0;
      relaxDijkstraHeap(1);
    }
  }
  const sumX = new Float64Array(targetCells);
  const sumY = new Float64Array(targetCells);
  const sumZ = new Float64Array(targetCells);
  const centX = new Float64Array(targetCells);
  const centY = new Float64Array(targetCells);
  const centZ = new Float64Array(targetCells);
  const bestDistSq = new Float64Array(targetCells);
  const counts = new Int32Array(targetCells);
  const proj = new Float64Array(6);
  for (let iter = 0; iter < 4; iter++) {
    if (iter > 0) runMultiSourceDijkstra(siteVerts);
    sumX.fill(0);
    sumY.fill(0);
    sumZ.fill(0);
    counts.fill(0);
    for (let v = 0; v < vertCount; v++) {
      const s = ownerArr[v];
      if (s < 0) continue;
      sumX[s] += pos[v * 3];
      sumY[s] += pos[v * 3 + 1];
      sumZ[s] += pos[v * 3 + 2];
      counts[s]++;
    }
    for (let s = 0; s < targetCells; s++) {
      if (counts[s] === 0) continue;
      shape.project(sumX[s] / counts[s], sumY[s] / counts[s], sumZ[s] / counts[s], proj);
      centX[s] = proj[0];
      centY[s] = proj[1];
      centZ[s] = proj[2];
    }
    bestDistSq.fill(Infinity);
    for (let v = 0; v < vertCount; v++) {
      const s = ownerArr[v];
      if (s < 0 || counts[s] === 0) continue;
      const dSq = (pos[v * 3] - centX[s]) ** 2 + (pos[v * 3 + 1] - centY[s]) ** 2 + (pos[v * 3 + 2] - centZ[s]) ** 2;
      if (dSq < bestDistSq[s]) {
        bestDistSq[s] = dSq;
        siteVerts[s] = v;
      }
    }
  }
  runMultiSourceDijkstra(siteVerts);
  const junctionPos = [];
  const triJunctionId = new Int32Array(triCount).fill(-1);
  const triEdgeNeighbors = new Int32Array(triCount * 3).fill(-1);
  const halfEdgeMap = /* @__PURE__ */ new Map();
  for (let t = 0; t < triCount; t++) {
    for (let k = 0; k < 3; k++) {
      const va = idx[t * 3 + k];
      const vb = idx[t * 3 + (k + 1) % 3];
      halfEdgeMap.set(`${va}_${vb}`, t * 3 + k);
    }
  }
  for (let t = 0; t < triCount; t++) {
    for (let k = 0; k < 3; k++) {
      const va = idx[t * 3 + k];
      const vb = idx[t * 3 + (k + 1) % 3];
      const opp = halfEdgeMap.get(`${vb}_${va}`);
      if (opp !== void 0) {
        triEdgeNeighbors[t * 3 + k] = Math.floor(opp / 3);
      }
    }
    const la = ownerArr[idx[t * 3]];
    const lb = ownerArr[idx[t * 3 + 1]];
    const lc = ownerArr[idx[t * 3 + 2]];
    if (la !== lb && lb !== lc && lc !== la) {
      const a = idx[t * 3] * 3;
      const b = idx[t * 3 + 1] * 3;
      const c = idx[t * 3 + 2] * 3;
      shape.project(
        (pos[a] + pos[b] + pos[c]) / 3,
        (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3,
        (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3,
        proj
      );
      triJunctionId[t] = junctionPos.length;
      junctionPos.push([proj[0], proj[1], proj[2]]);
    }
  }
  const cellNextJunction = Array.from({ length: targetCells }, () => /* @__PURE__ */ new Map());
  for (let t = 0; t < triCount; t++) {
    const jStart = triJunctionId[t];
    if (jStart < 0) continue;
    for (let k = 0; k < 3; k++) {
      const va = idx[t * 3 + k];
      const vb = idx[t * 3 + (k + 1) % 3];
      const rLeft = ownerArr[va];
      const rRight = ownerArr[vb];
      if (rLeft === rRight) continue;
      let currTri = triEdgeNeighbors[t * 3 + k];
      let guard = 0;
      while (currTri >= 0 && triJunctionId[currTri] < 0 && guard++ < vertCount) {
        let nextTri = -1;
        for (let e = 0; e < 3; e++) {
          const ea = idx[currTri * 3 + e];
          const eb = idx[currTri * 3 + (e + 1) % 3];
          if (ownerArr[ea] === rLeft && ownerArr[eb] === rRight) {
            nextTri = triEdgeNeighbors[currTri * 3 + e];
            break;
          }
        }
        currTri = nextTri;
      }
      if (currTri >= 0 && triJunctionId[currTri] >= 0) {
        cellNextJunction[rLeft].set(jStart, triJunctionId[currTri]);
      }
    }
  }
  const rawRings = [];
  for (let s = 0; s < targetCells; s++) {
    const nextMap = cellNextJunction[s];
    if (nextMap.size < 3) continue;
    const startJ = nextMap.keys().next().value;
    const ring = [];
    let curr = startJ;
    for (let step = 0; step <= nextMap.size; step++) {
      ring.push(curr);
      curr = nextMap.get(curr);
      if (curr === void 0 || curr === startJ) break;
    }
    if (curr === startJ && ring.length >= 3) {
      rawRings.push(ring);
    }
  }
  const expectedSpacing = Math.sqrt(Math.max(2.5, totalArea) / targetCells);
  const minEdgeLen = expectedSpacing * 0.46;
  function collapseShortVoronoiEdges(rings, passes) {
    let currentRings = rings;
    const parent = Int32Array.from({ length: junctionPos.length }, (_, i) => i);
    const findRoot = (x) => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    for (let pass = 0; pass < passes; pass++) {
      let mergedAny = false;
      for (const ring of currentRings) {
        for (let k = 0; k < ring.length; k++) {
          const a = findRoot(ring[k]);
          const b = findRoot(ring[(k + 1) % ring.length]);
          if (a !== b && dist3(junctionPos[a], junctionPos[b]) < minEdgeLen) {
            const mid = [
              (junctionPos[a][0] + junctionPos[b][0]) * 0.5,
              (junctionPos[a][1] + junctionPos[b][1]) * 0.5,
              (junctionPos[a][2] + junctionPos[b][2]) * 0.5
            ];
            shape.project(mid[0], mid[1], mid[2], proj);
            junctionPos[a] = [proj[0], proj[1], proj[2]];
            parent[b] = a;
            mergedAny = true;
          }
        }
      }
      currentRings = currentRings.map((ring) => {
        const dedup = [];
        for (const v of ring) {
          const root = findRoot(v);
          if (dedup.length === 0 || dedup[dedup.length - 1] !== root) dedup.push(root);
        }
        if (dedup.length > 1 && dedup[0] === dedup[dedup.length - 1]) dedup.pop();
        return dedup;
      }).filter((ring) => ring.length >= 3);
      if (!mergedAny) break;
    }
    return currentRings;
  }
  let remappedRings = collapseShortVoronoiEdges(rawRings, 4);
  for (let relax = 0; relax < 3; relax++) {
    const cellCenters = remappedRings.map((ring) => {
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (const v of ring) {
        cx += junctionPos[v][0];
        cy += junctionPos[v][1];
        cz += junctionPos[v][2];
      }
      shape.project(cx / ring.length, cy / ring.length, cz / ring.length, proj);
      return [proj[0], proj[1], proj[2]];
    });
    const vSumX = new Float64Array(junctionPos.length);
    const vSumY = new Float64Array(junctionPos.length);
    const vSumZ = new Float64Array(junctionPos.length);
    const vDeg = new Int32Array(junctionPos.length);
    for (let c = 0; c < remappedRings.length; c++) {
      const cc = cellCenters[c];
      for (const v of remappedRings[c]) {
        vSumX[v] += cc[0];
        vSumY[v] += cc[1];
        vSumZ[v] += cc[2];
        vDeg[v]++;
      }
    }
    for (let v = 0; v < junctionPos.length; v++) {
      if (vDeg[v] < 2) continue;
      const mx = junctionPos[v][0] * 0.4 + vSumX[v] / vDeg[v] * 0.6;
      const my = junctionPos[v][1] * 0.4 + vSumY[v] / vDeg[v] * 0.6;
      const mz = junctionPos[v][2] * 0.4 + vSumZ[v] / vDeg[v] * 0.6;
      shape.project(mx, my, mz, proj);
      junctionPos[v] = [proj[0], proj[1], proj[2]];
    }
  }
  remappedRings = collapseShortVoronoiEdges(remappedRings, 2);
  return finalizeComplex(shape, junctionPos, remappedRings);
}
function generateMazePassages(complex, shape, algorithm, rand, passableEdgeMask) {
  const cellCount = complex.cells.length;
  const openEdgeSet = /* @__PURE__ */ new Set();
  const cellAdj = Array.from({ length: cellCount }, () => []);
  for (const edge of complex.edges) {
    if (!passableEdgeMask[edge.id] || edge.c0 < 0 || edge.c1 < 0) continue;
    cellAdj[edge.c0].push({ neighbor: edge.c1, edgeId: edge.id });
    cellAdj[edge.c1].push({ neighbor: edge.c0, edgeId: edge.id });
  }
  let firstMajorCell = 0;
  while (firstMajorCell < cellCount && (complex.cells[firstMajorCell].isChamfer || complex.cells[firstMajorCell].sliver)) firstMajorCell++;
  if (firstMajorCell >= cellCount) firstMajorCell = 0;
  const pickMajorSeed = () => {
    let idx = Math.floor(rand() * cellCount);
    for (let s = 0; s < cellCount && (complex.cells[idx].isChamfer || complex.cells[idx].sliver); s++) {
      idx = (idx + 1) % cellCount;
    }
    return idx;
  };
  if (algorithm === "kruskal") {
    const parent = Int32Array.from({ length: cellCount }, (_, i) => i);
    const find = (x) => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const candidateEdges = complex.edges.filter((e) => passableEdgeMask[e.id] && e.c0 >= 0 && e.c1 >= 0).map((e) => ({ edge: e, weight: rand() }));
    candidateEdges.sort((a, b) => a.weight - b.weight);
    for (const { edge } of candidateEdges) {
      const ra = find(edge.c0);
      const rb = find(edge.c1);
      if (ra !== rb) {
        parent[rb] = ra;
        openEdgeSet.add(edge.id);
      }
    }
  } else if (algorithm === "rings") {
    const scalarAtCell = complex.cells.map((c) => shape.ringScalar(c.center[0], c.center[1], c.center[2]));
    const visited = new Uint8Array(cellCount);
    const startCell = pickMajorSeed();
    visited[startCell] = 1;
    const frontier = [];
    const addFrontier = (cIdx) => {
      for (const { neighbor, edgeId } of cellAdj[cIdx]) {
        if (visited[neighbor]) continue;
        let diff = Math.abs(scalarAtCell[cIdx] - scalarAtCell[neighbor]);
        if (shape.genus === 1 && diff > Math.PI) diff = Math.PI * 2 - diff;
        const cost = diff * 8.5 + rand() * 0.35;
        frontier.push({ from: cIdx, to: neighbor, edgeId, cost });
      }
    };
    addFrontier(startCell);
    while (frontier.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < frontier.length; i++) {
        if (frontier[i].cost < frontier[bestIdx].cost) bestIdx = i;
      }
      const chosen = frontier[bestIdx];
      frontier[bestIdx] = frontier[frontier.length - 1];
      frontier.pop();
      if (visited[chosen.to]) continue;
      visited[chosen.to] = 1;
      openEdgeSet.add(chosen.edgeId);
      addFrontier(chosen.to);
    }
  } else {
    const visited = new Uint8Array(cellCount);
    const startCell = pickMajorSeed();
    visited[startCell] = 1;
    const stack = [{ cell: startCell, dir: [0, 0, 0] }];
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const curr = complex.cells[top.cell];
      const options = [];
      for (const { neighbor, edgeId } of cellAdj[top.cell]) {
        if (visited[neighbor]) continue;
        const nextCenter = complex.cells[neighbor].center;
        const stepDir = normalize32(
          nextCenter[0] - curr.center[0],
          nextCenter[1] - curr.center[1],
          nextCenter[2] - curr.center[2]
        );
        const forwardAlign = dot32(stepDir, top.dir);
        const score = rand() + 0.38 * forwardAlign;
        options.push({ neighbor, edgeId, stepDir, score });
      }
      if (options.length === 0) {
        stack.pop();
        continue;
      }
      options.sort((a, b) => b.score - a.score);
      const pick = options[0];
      visited[pick.neighbor] = 1;
      openEdgeSet.add(pick.edgeId);
      stack.push({ cell: pick.neighbor, dir: pick.stepDir });
    }
  }
  const compVisited = new Uint8Array(cellCount);
  let targetMajorCount = 0;
  for (let c = 0; c < cellCount; c++) {
    if (complex.cells[c].isChamfer || complex.cells[c].sliver) compVisited[c] = 2;
    else targetMajorCount++;
  }
  const bfsQueue = [firstMajorCell];
  compVisited[firstMajorCell] = 1;
  let head = 0;
  while (head < bfsQueue.length) {
    const u = bfsQueue[head++];
    for (const edgeId of complex.cells[u].edgeIds) {
      if (!openEdgeSet.has(edgeId)) continue;
      const edge = complex.edges[edgeId];
      const v = edge.c0 === u ? edge.c1 : edge.c0;
      if (v >= 0 && compVisited[v] === 0) {
        compVisited[v] = 1;
        bfsQueue.push(v);
      }
    }
  }
  if (bfsQueue.length < targetMajorCount) {
    let changed = true;
    while (changed) {
      changed = false;
      let bestEdge = null;
      for (const edge of complex.edges) {
        if (edge.c0 < 0 || edge.c1 < 0) continue;
        const s0 = compVisited[edge.c0];
        const s1 = compVisited[edge.c1];
        if (s0 === 2 || s1 === 2) continue;
        if (s0 !== s1) {
          if (!bestEdge || edge.length > bestEdge.length) bestEdge = edge;
        }
      }
      if (bestEdge) {
        openEdgeSet.add(bestEdge.id);
        const newlyReached = compVisited[bestEdge.c0] === 1 ? bestEdge.c1 : bestEdge.c0;
        const subQ = [newlyReached];
        compVisited[newlyReached] = 1;
        while (subQ.length > 0) {
          const u = subQ.pop();
          for (const eId of complex.cells[u].edgeIds) {
            if (!openEdgeSet.has(eId)) continue;
            const e = complex.edges[eId];
            const v = e.c0 === u ? e.c1 : e.c0;
            if (v >= 0 && compVisited[v] === 0) {
              compVisited[v] = 1;
              subQ.push(v);
            }
          }
        }
        changed = true;
      }
    }
  }
  if (algorithm === "braided") {
    const degree = new Int32Array(cellCount);
    for (const edgeId of openEdgeSet) {
      const e = complex.edges[edgeId];
      if (e.c0 >= 0 && e.c1 >= 0) {
        degree[e.c0]++;
        degree[e.c1]++;
      }
    }
    const deadEnds = [];
    for (let c = 0; c < cellCount; c++) {
      if (degree[c] === 1) deadEnds.push(c);
    }
    for (let i = deadEnds.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [deadEnds[i], deadEnds[j]] = [deadEnds[j], deadEnds[i]];
    }
    for (const c of deadEnds) {
      if (degree[c] > 1 || rand() < 0.12) continue;
      let bestCandidate = null;
      let bestScore = -1;
      for (const { neighbor, edgeId } of cellAdj[c]) {
        if (openEdgeSet.has(edgeId)) continue;
        if (passableEdgeMask && !passableEdgeMask[edgeId]) continue;
        const score = (degree[neighbor] === 1 ? 2 : 1) + rand() * 0.5;
        if (score > bestScore) {
          bestScore = score;
          bestCandidate = { neighbor, edgeId };
        }
      }
      if (bestCandidate) {
        openEdgeSet.add(bestCandidate.edgeId);
        degree[c]++;
        degree[bestCandidate.neighbor]++;
      }
    }
  }
  return openEdgeSet;
}
function bfsDistances(complex, openEdgeSet, sourceCell, passageByEdge = null, minEndpointInradius = 0) {
  const n = complex.cells.length;
  const dist = new Int32Array(n).fill(-1);
  const parentCell = new Int32Array(n).fill(-1);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  dist[sourceCell] = 0;
  queue[tail++] = sourceCell;
  let farthestCell = sourceCell;
  const eligible = (id) => !complex.cells[id].isChamfer && complex.cells[id].inradius >= minEndpointInradius;
  while (head < tail) {
    const u = queue[head++];
    if (eligible(u) && (!eligible(farthestCell) || dist[u] > dist[farthestCell])) {
      farthestCell = u;
    }
    const edgeIds = passageByEdge ? complex.cells[u].edgeIds.slice().sort((a, b) => (passageByEdge.get(b)?.halfSpan ?? 0) - (passageByEdge.get(a)?.halfSpan ?? 0)) : complex.cells[u].edgeIds;
    for (const edgeId of edgeIds) {
      if (!openEdgeSet.has(edgeId)) continue;
      const edge = complex.edges[edgeId];
      const v = edge.c0 === u ? edge.c1 : edge.c0;
      if (v >= 0 && dist[v] === -1) {
        dist[v] = dist[u] + 1;
        parentCell[v] = u;
        queue[tail++] = v;
      }
    }
  }
  return { dist, parentCell, farthestCell };
}
var GRID_RES = 28;
var GRID_HALF = 1.54;
var GRID_INV = GRID_RES / (GRID_HALF * 2);
function gridCellAt(x, y, z) {
  let gx = (x + GRID_HALF) * GRID_INV | 0;
  let gy = (y + GRID_HALF) * GRID_INV | 0;
  let gz = (z + GRID_HALF) * GRID_INV | 0;
  if (gx < 0) gx = 0;
  else if (gx >= GRID_RES) gx = GRID_RES - 1;
  if (gy < 0) gy = 0;
  else if (gy >= GRID_RES) gy = GRID_RES - 1;
  if (gz < 0) gz = 0;
  else if (gz >= GRID_RES) gz = GRID_RES - 1;
  return (gz * GRID_RES + gy) * GRID_RES + gx;
}
function buildFloorGeometry(shapeName, startCell, goalCell, pocketRadius, marbleRadius, wallHalfWidth, capsuleData, gridOffsets, gridItems, lowDetail = false) {
  const mesh = buildShapeMesh(shapeName, lowDetail ? 30 : 64);
  const pos = mesh.position;
  const analyticNor = new Float32Array(mesh.normal);
  const nor = mesh.normal;
  const vertCount = pos.length / 3;
  const wallDistAttr = new Float32Array(vertCount);
  const wallFarAttr = new Float32Array(vertCount);
  const pocketBlend = new Float32Array(vertCount);
  const startCenter = startCell.center;
  const goalCenter = goalCell.center;
  const goalInnerR = pocketRadius * 0.96;
  const goalOuterR = pocketRadius * 1.85;
  const startOuterR = pocketRadius * 1.18;
  const goalDepth = marbleRadius * 0.76;
  const startDepth = marbleRadius * 0.22;
  const maxChannelSpan = Math.max(wallHalfWidth * 3.2, marbleRadius * 1.55);
  for (let i = 0; i < vertCount; i++) {
    const px = pos[i * 3];
    const py = pos[i * 3 + 1];
    const pz = pos[i * 3 + 2];
    const nx = nor[i * 3];
    const ny = nor[i * 3 + 1];
    const nz = nor[i * 3 + 2];
    const cellIdx = gridCellAt(px, py, pz);
    const startIdx = gridOffsets[cellIdx];
    const endIdx = gridOffsets[cellIdx + 1];
    let minSq = Infinity;
    for (let k = startIdx; k < endIdx; k++) {
      const base = gridItems[k] * 12;
      const ax = capsuleData[base];
      const ay = capsuleData[base + 1];
      const az = capsuleData[base + 2];
      const ex = capsuleData[base + 6] - ax;
      const ey = capsuleData[base + 7] - ay;
      const ez = capsuleData[base + 8] - az;
      const eLenSq = ex * ex + ey * ey + ez * ez;
      const t = eLenSq > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey + (pz - az) * ez) / eLenSq)) : 0;
      const cnx = capsuleData[base + 3] + (capsuleData[base + 9] - capsuleData[base + 3]) * t;
      const cny = capsuleData[base + 4] + (capsuleData[base + 10] - capsuleData[base + 4]) * t;
      const cnz = capsuleData[base + 5] + (capsuleData[base + 11] - capsuleData[base + 5]) * t;
      if (cnx * nx + cny * ny + cnz * nz < -0.36) continue;
      const dSq = (px - (ax + ex * t)) ** 2 + (py - (ay + ey * t)) ** 2 + (pz - (az + ez * t)) ** 2;
      if (dSq < minSq) minSq = dSq;
    }
    const clearDist = Math.max(0, Math.sqrt(minSq) - wallHalfWidth);
    wallDistAttr[i] = Math.min(1, clearDist / maxChannelSpan);
    wallFarAttr[i] = Math.min(1, clearDist);
    const dGoal = Math.hypot(px - goalCenter[0], py - goalCenter[1], pz - goalCenter[2]);
    const dStart = Math.hypot(px - startCenter[0], py - startCenter[1], pz - startCenter[2]);
    let dip = 0;
    let pMask = 0;
    if (dGoal < goalOuterR * 1.12) {
      const fade = 1 - Math.max(0, (dGoal - goalOuterR * 0.86) / (goalOuterR * 0.26));
      pMask = Math.max(pMask, fade * fade * (3 - 2 * fade));
      if (dGoal < goalOuterR) {
        const f = 1 - dGoal / goalOuterR;
        dip = -marbleRadius * 0.15 * f * f * (3 - 2 * f);
        if (dGoal < goalInnerR) {
          const u = dGoal / goalInnerR;
          dip -= (goalDepth - marbleRadius * 0.15) * Math.cos(u * Math.PI * 0.5) ** 1.35;
        }
      }
    }
    if (dStart < startOuterR * 1.15) {
      const fade = 1 - Math.max(0, (dStart - pocketRadius * 0.75) / (startOuterR * 1.15 - pocketRadius * 0.75));
      pMask = Math.max(pMask, fade * fade * (3 - 2 * fade));
      if (dStart < startOuterR && dStart < pocketRadius * 0.85) {
        const u = dStart / (pocketRadius * 0.85);
        dip -= startDepth * (1 - u * u);
      }
    }
    pocketBlend[i] = pMask;
    pos[i * 3] = px + nx * dip;
    pos[i * 3 + 1] = py + ny * dip;
    pos[i * 3 + 2] = pz + nz * dip;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(pos, 3));
  geometry.setAttribute("normal", new BufferAttribute(nor, 3));
  geometry.setAttribute("floorWallDist", new BufferAttribute(wallDistAttr, 1));
  geometry.setAttribute("floorWallFar", new BufferAttribute(wallFarAttr, 1));
  geometry.setIndex(new BufferAttribute(mesh.index, 1));
  geometry.computeVertexNormals();
  const computedNor = geometry.getAttribute("normal").array;
  for (let i = 0; i < vertCount; i++) {
    const b = pocketBlend[i];
    const i3 = i * 3;
    if (b <= 1e-4) {
      computedNor[i3] = analyticNor[i3];
      computedNor[i3 + 1] = analyticNor[i3 + 1];
      computedNor[i3 + 2] = analyticNor[i3 + 2];
    } else if (b < 0.9999) {
      const mx = analyticNor[i3] * (1 - b) + computedNor[i3] * b;
      const my = analyticNor[i3 + 1] * (1 - b) + computedNor[i3 + 1] * b;
      const mz = analyticNor[i3 + 2] * (1 - b) + computedNor[i3 + 2] * b;
      const ml = Math.hypot(mx, my, mz) || 1;
      computedNor[i3] = mx / ml;
      computedNor[i3 + 1] = my / ml;
      computedNor[i3 + 2] = mz / ml;
    }
  }
  return geometry;
}
function buildHintRibbonGeometry(points, shape, marbleRadius) {
  const n = points.length;
  const g = new BufferGeometry();
  if (n < 2) {
    g.setAttribute("position", new BufferAttribute(new Float32Array(9), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(9), 3));
    g.setAttribute("surfNormal", new BufferAttribute(new Float32Array(9), 3));
    return g;
  }
  const halfW = Math.min(0.016, Math.max(52e-4, marbleRadius * 0.22));
  const crownH = 32e-4;
  const edgeH = 9e-4;
  const cols = 5;
  const profileU = [-1, -0.56, 0, 0.56, 1];
  const profileH = [edgeH, edgeH + (crownH - edgeH) * 0.72, crownH, edgeH + (crownH - edgeH) * 0.72, edgeH];
  const profileNx = [-0.62, -0.32, 0, 0.32, 0.62];
  const profileNy = [0.78, 0.95, 1, 0.95, 0.78];
  const pos = new Float32Array(n * cols * 3);
  const nor = new Float32Array(n * cols * 3);
  const surfNor = new Float32Array(n * cols * 3);
  const idx = new Uint32Array((n - 1) * (cols - 1) * 6);
  const proj = new Float64Array(6);
  for (let i = 0; i < n; i++) {
    const p = points[i];
    shape.project(p[0], p[1], p[2], proj);
    const nx = proj[3];
    const ny = proj[4];
    const nz = proj[5];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(n - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const dotN = tx * nx + ty * ny + tz * nz;
    tx -= nx * dotN;
    ty -= ny * dotN;
    tz -= nz * dotN;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;
    const sx = ny * tz - nz * ty;
    const sy = nz * tx - nx * tz;
    const sz = nx * ty - ny * tx;
    const taper = Math.min(1, Math.min(i, n - 1 - i) / 5);
    const w = halfW * (0.25 + 0.75 * taper);
    for (let c = 0; c < cols; c++) {
      const base = (i * cols + c) * 3;
      const u = profileU[c] * w;
      const h = profileH[c];
      pos[base] = proj[0] + sx * u + nx * h;
      pos[base + 1] = proj[1] + sy * u + ny * h;
      pos[base + 2] = proj[2] + sz * u + nz * h;
      const [vnx, vny, vnz] = normalize32(
        sx * profileNx[c] + nx * profileNy[c],
        sy * profileNx[c] + ny * profileNy[c],
        sz * profileNx[c] + nz * profileNy[c]
      );
      nor[base] = vnx;
      nor[base + 1] = vny;
      nor[base + 2] = vnz;
      surfNor[base] = nx;
      surfNor[base + 1] = ny;
      surfNor[base + 2] = nz;
    }
  }
  let out = 0;
  for (let i = 0; i < n - 1; i++) {
    const rowA = i * cols;
    const rowB = (i + 1) * cols;
    for (let c = 0; c < cols - 1; c++) {
      const a0 = rowA + c;
      const a1 = a0 + 1;
      const b0 = rowB + c;
      const b1 = b0 + 1;
      idx[out++] = a0;
      idx[out++] = b0;
      idx[out++] = b1;
      idx[out++] = a0;
      idx[out++] = b1;
      idx[out++] = a1;
    }
  }
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("normal", new BufferAttribute(nor, 3));
  g.setAttribute("surfNormal", new BufferAttribute(surfNor, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  return g;
}
var RENDER_GRID_RES = 40;
function packRenderGrid(capsuleData, pad) {
  const res = RENDER_GRID_RES;
  const inv = res / (GRID_HALF * 2);
  const capCount = capsuleData.length / 12;
  const cellRange = (lo, hi) => [
    Math.max(0, Math.min(res - 1, Math.floor((lo - pad + GRID_HALF) * inv))),
    Math.max(0, Math.min(res - 1, Math.floor((hi + pad + GRID_HALF) * inv)))
  ];
  const ranges = new Int32Array(capCount * 6);
  const counts = new Int32Array(res * res * res);
  for (let i = 0; i < capCount; i++) {
    const b = i * 12;
    const [x0, x1] = cellRange(Math.min(capsuleData[b], capsuleData[b + 6]), Math.max(capsuleData[b], capsuleData[b + 6]));
    const [y0, y1] = cellRange(Math.min(capsuleData[b + 1], capsuleData[b + 7]), Math.max(capsuleData[b + 1], capsuleData[b + 7]));
    const [z0, z1] = cellRange(Math.min(capsuleData[b + 2], capsuleData[b + 8]), Math.max(capsuleData[b + 2], capsuleData[b + 8]));
    ranges.set([x0, x1, y0, y1, z0, z1], i * 6);
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) counts[(z * res + y) * res + x]++;
  }
  const offsets = new Int32Array(counts.length + 1);
  for (let c = 0; c < counts.length; c++) offsets[c + 1] = offsets[c] + counts[c];
  const items = new Int32Array(offsets[counts.length]);
  const cursor = offsets.slice(0, counts.length);
  for (let i = 0; i < capCount; i++) {
    const [x0, x1, y0, y1, z0, z1] = ranges.subarray(i * 6, i * 6 + 6);
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) items[cursor[(z * res + y) * res + x]++] = i;
  }
  return { offsets, items, res, half: GRID_HALF, pad };
}
function packWallCapsuleGrid(wallNodes, wallSegments, avgInradius) {
  const capCount = wallSegments.length;
  const capsuleData = new Float32Array(capCount * 12);
  for (let i = 0; i < capCount; i++) {
    const seg = wallSegments[i];
    const a = wallNodes[seg.n0];
    const b = wallNodes[seg.n1];
    const base = i * 12;
    capsuleData[base] = a.pos[0];
    capsuleData[base + 1] = a.pos[1];
    capsuleData[base + 2] = a.pos[2];
    capsuleData[base + 3] = a.normal[0];
    capsuleData[base + 4] = a.normal[1];
    capsuleData[base + 5] = a.normal[2];
    capsuleData[base + 6] = b.pos[0];
    capsuleData[base + 7] = b.pos[1];
    capsuleData[base + 8] = b.pos[2];
    capsuleData[base + 9] = b.normal[0];
    capsuleData[base + 10] = b.normal[1];
    capsuleData[base + 11] = b.normal[2];
  }
  const totalCells = GRID_RES * GRID_RES * GRID_RES;
  const gridCounts = new Int32Array(totalCells);
  const pad = Math.min(0.36, Math.max(0.145, avgInradius * 1.65));
  const capBounds = new Int32Array(capCount * 6);
  for (let i = 0; i < capCount; i++) {
    const base = i * 12;
    const ax = capsuleData[base];
    const ay = capsuleData[base + 1];
    const az = capsuleData[base + 2];
    const bx = capsuleData[base + 6];
    const by = capsuleData[base + 7];
    const bz = capsuleData[base + 8];
    const x0 = Math.max(0, Math.min(GRID_RES - 1, (Math.min(ax, bx) - pad + GRID_HALF) * GRID_INV | 0));
    const x1 = Math.max(0, Math.min(GRID_RES - 1, (Math.max(ax, bx) + pad + GRID_HALF) * GRID_INV | 0));
    const y0 = Math.max(0, Math.min(GRID_RES - 1, (Math.min(ay, by) - pad + GRID_HALF) * GRID_INV | 0));
    const y1 = Math.max(0, Math.min(GRID_RES - 1, (Math.max(ay, by) + pad + GRID_HALF) * GRID_INV | 0));
    const z0 = Math.max(0, Math.min(GRID_RES - 1, (Math.min(az, bz) - pad + GRID_HALF) * GRID_INV | 0));
    const z1 = Math.max(0, Math.min(GRID_RES - 1, (Math.max(az, bz) + pad + GRID_HALF) * GRID_INV | 0));
    const bIdx = i * 6;
    capBounds[bIdx] = x0;
    capBounds[bIdx + 1] = x1;
    capBounds[bIdx + 2] = y0;
    capBounds[bIdx + 3] = y1;
    capBounds[bIdx + 4] = z0;
    capBounds[bIdx + 5] = z1;
    for (let gz = z0; gz <= z1; gz++) {
      for (let gy = y0; gy <= y1; gy++) {
        const row = (gz * GRID_RES + gy) * GRID_RES;
        for (let gx = x0; gx <= x1; gx++) {
          gridCounts[row + gx]++;
        }
      }
    }
  }
  const gridOffsets = new Int32Array(totalCells + 1);
  for (let c = 0; c < totalCells; c++) {
    gridOffsets[c + 1] = gridOffsets[c] + gridCounts[c];
  }
  const gridItems = new Int32Array(gridOffsets[totalCells]);
  const writeCursor = new Int32Array(gridOffsets.subarray(0, totalCells));
  for (let i = 0; i < capCount; i++) {
    const bIdx = i * 6;
    const x0 = capBounds[bIdx];
    const x1 = capBounds[bIdx + 1];
    const y0 = capBounds[bIdx + 2];
    const y1 = capBounds[bIdx + 3];
    const z0 = capBounds[bIdx + 4];
    const z1 = capBounds[bIdx + 5];
    for (let gz = z0; gz <= z1; gz++) {
      for (let gy = y0; gy <= y1; gy++) {
        const row = (gz * GRID_RES + gy) * GRID_RES;
        for (let gx = x0; gx <= x1; gx++) {
          const cell = row + gx;
          gridItems[writeCursor[cell]++] = i;
        }
      }
    }
  }
  return { wallNodes, wallSegments, capsuleData, gridOffsets, gridItems };
}
function extractWallGraphOriginal(shape, complex, openEdgeSet, avgInradius, lowDetail = false) {
  const proj = new Float64Array(6);
  const wallNodes = complex.vertices.map((v) => ({
    pos: v.pos.slice(),
    normal: v.normal.slice(),
    arc: 0,
    incidents: []
  }));
  const wallSegments = [];
  const maxCurvedSegLen = lowDetail ? 0.085 : 0.036;
  for (const edge of complex.edges) {
    if (openEdgeSet.has(edge.id)) continue;
    const vStart = complex.vertices[edge.v0];
    const vEnd = complex.vertices[edge.v1];
    const p0 = vStart.pos;
    const p1 = vEnd.pos;
    const mx = (p0[0] + p1[0]) * 0.5;
    const my = (p0[1] + p1[1]) * 0.5;
    const mz = (p0[2] + p1[2]) * 0.5;
    shape.project(mx, my, mz, proj);
    const chordSag = Math.hypot(proj[0] - mx, proj[1] - my, proj[2] - mz);
    const normalTurn = 1 - dot32(vStart.normal, vEnd.normal);
    const isCurved = chordSag > 6e-4 || normalTurn > 12e-4;
    const steps = isCurved ? Math.max(1, Math.ceil(edge.length / maxCurvedSegLen)) : 1;
    let prevNodeIdx = edge.v0;
    for (let s = 1; s <= steps; s++) {
      let nextNodeIdx = edge.v1;
      if (s < steps) {
        const t = s / steps;
        shape.project(
          p0[0] + (p1[0] - p0[0]) * t,
          p0[1] + (p1[1] - p0[1]) * t,
          p0[2] + (p1[2] - p0[2]) * t,
          proj
        );
        nextNodeIdx = wallNodes.length;
        wallNodes.push({
          pos: [proj[0], proj[1], proj[2]],
          normal: [proj[3], proj[4], proj[5]],
          arc: edge.length * t,
          incidents: []
        });
      }
      const segIdx = wallSegments.length;
      wallSegments.push({ n0: prevNodeIdx, n1: nextNodeIdx });
      wallNodes[prevNodeIdx].incidents.push({ segIdx, end: 0, other: nextNodeIdx });
      wallNodes[nextNodeIdx].incidents.push({ segIdx, end: 1, other: prevNodeIdx });
      prevNodeIdx = nextNodeIdx;
    }
  }
  return packWallCapsuleGrid(wallNodes, wallSegments, avgInradius);
}
function extractWallGraphThreeStep(shape, complex, openEdgeSet, avgEdge, avgInradius, lowDetail = false) {
  const proj = new Float64Array(6);
  const totalGridCells = GRID_RES * GRID_RES * GRID_RES;
  const openCaps = [];
  let maxKeepR = 0.04;
  for (const cell of complex.cells) {
    const keepCellR = Math.min(0.24, cell.inradius * 0.74);
    if (keepCellR > maxKeepR) maxKeepR = keepCellR;
    openCaps.push(
      cell.center[0],
      cell.center[1],
      cell.center[2],
      cell.center[0],
      cell.center[1],
      cell.center[2],
      cell.normal[0],
      cell.normal[1],
      cell.normal[2],
      keepCellR
    );
  }
  for (const edgeId of openEdgeSet) {
    const e = complex.edges[edgeId];
    if (e.c0 < 0 || e.c1 < 0) continue;
    const va = complex.vertices[e.v0].pos;
    const vb = complex.vertices[e.v1].pos;
    shape.project((va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5, (va[2] + vb[2]) * 0.5, proj);
    const gx = proj[0];
    const gy = proj[1];
    const gz = proj[2];
    const gnx = proj[3];
    const gny = proj[4];
    const gnz = proj[5];
    const c0 = complex.cells[e.c0];
    const c1 = complex.cells[e.c1];
    const keepR = Math.max(0.029, Math.min(0.18, Math.min(e.length * 0.4, avgInradius * 0.76)));
    if (keepR > maxKeepR) maxKeepR = keepR;
    openCaps.push(c0.center[0], c0.center[1], c0.center[2], gx, gy, gz, gnx, gny, gnz, keepR);
    openCaps.push(gx, gy, gz, c1.center[0], c1.center[1], c1.center[2], gnx, gny, gnz, keepR);
  }
  const openCapCount = openCaps.length / 10;
  const openCapData = new Float32Array(openCaps);
  const openCounts = new Int32Array(totalGridCells);
  const openBounds = new Int32Array(openCapCount * 6);
  const openPad = maxKeepR + 0.025;
  for (let i = 0; i < openCapCount; i++) {
    const b = i * 10;
    const ax = openCapData[b];
    const ay = openCapData[b + 1];
    const az = openCapData[b + 2];
    const bx = openCapData[b + 3];
    const by = openCapData[b + 4];
    const bz = openCapData[b + 5];
    const x0 = Math.max(0, Math.min(GRID_RES - 1, (Math.min(ax, bx) - openPad + GRID_HALF) * GRID_INV | 0));
    const x1 = Math.max(0, Math.min(GRID_RES - 1, (Math.max(ax, bx) + openPad + GRID_HALF) * GRID_INV | 0));
    const y0 = Math.max(0, Math.min(GRID_RES - 1, (Math.min(ay, by) - openPad + GRID_HALF) * GRID_INV | 0));
    const y1 = Math.max(0, Math.min(GRID_RES - 1, (Math.max(ay, by) + openPad + GRID_HALF) * GRID_INV | 0));
    const z0 = Math.max(0, Math.min(GRID_RES - 1, (Math.min(az, bz) - openPad + GRID_HALF) * GRID_INV | 0));
    const z1 = Math.max(0, Math.min(GRID_RES - 1, (Math.max(az, bz) + openPad + GRID_HALF) * GRID_INV | 0));
    const bi = i * 6;
    openBounds[bi] = x0;
    openBounds[bi + 1] = x1;
    openBounds[bi + 2] = y0;
    openBounds[bi + 3] = y1;
    openBounds[bi + 4] = z0;
    openBounds[bi + 5] = z1;
    for (let gz = z0; gz <= z1; gz++) {
      for (let gy = y0; gy <= y1; gy++) {
        const row = (gz * GRID_RES + gy) * GRID_RES;
        for (let gx = x0; gx <= x1; gx++) openCounts[row + gx]++;
      }
    }
  }
  const openOffsets = new Int32Array(totalGridCells + 1);
  for (let c = 0; c < totalGridCells; c++) openOffsets[c + 1] = openOffsets[c] + openCounts[c];
  const openItems = new Int32Array(openOffsets[totalGridCells]);
  const openCursor = new Int32Array(openOffsets.subarray(0, totalGridCells));
  for (let i = 0; i < openCapCount; i++) {
    const bi = i * 6;
    for (let gz = openBounds[bi + 4]; gz <= openBounds[bi + 5]; gz++) {
      for (let gy = openBounds[bi + 2]; gy <= openBounds[bi + 3]; gy++) {
        const row = (gz * GRID_RES + gy) * GRID_RES;
        for (let gx = openBounds[bi]; gx <= openBounds[bi + 1]; gx++) {
          openItems[openCursor[row + gx]++] = i;
        }
      }
    }
  }
  const repelOut = [0, 0, 0];
  function repelFromOpenCorridors(px, py, pz, pnx, pny, pnz) {
    let x = px;
    let y = py;
    let z = pz;
    const cellIdx = gridCellAt(x, y, z);
    const sIdx = openOffsets[cellIdx];
    const eIdx = openOffsets[cellIdx + 1];
    for (let k = sIdx; k < eIdx; k++) {
      const b = openItems[k] * 10;
      if (openCapData[b + 6] * pnx + openCapData[b + 7] * pny + openCapData[b + 8] * pnz < -0.22) continue;
      const ax = openCapData[b];
      const ay = openCapData[b + 1];
      const az = openCapData[b + 2];
      const ex = openCapData[b + 3] - ax;
      const ey = openCapData[b + 4] - ay;
      const ez = openCapData[b + 5] - az;
      const keepR = openCapData[b + 9];
      const lenSq = ex * ex + ey * ey + ez * ez;
      const t = lenSq > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / lenSq)) : 0;
      const dx = x - (ax + ex * t);
      const dy = y - (ay + ey * t);
      const dz = z - (az + ez * t);
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < keepR * keepR && dSq > 1e-14) {
        const nDot = dx * pnx + dy * pny + dz * pnz;
        const tanDist = Math.sqrt(Math.max(0, dSq - nDot * nDot));
        if (Math.abs(nDot) > 0.035 + tanDist * 0.95) continue;
        const d = Math.sqrt(dSq);
        const push = (keepR - d) / d;
        x += dx * push;
        y += dy * push;
        z += dz * push;
      }
    }
    repelOut[0] = x;
    repelOut[1] = y;
    repelOut[2] = z;
  }
  const vCount = complex.vertices.length;
  const closedAdj = Array.from({ length: vCount }, () => []);
  const closedEdges = [];
  for (const edge of complex.edges) {
    if (openEdgeSet.has(edge.id)) continue;
    const cId = closedEdges.length;
    closedEdges.push({ v0: edge.v0, v1: edge.v1 });
    closedAdj[edge.v0].push({ to: edge.v1, cId });
    closedAdj[edge.v1].push({ to: edge.v0, cId });
  }
  const coarseX = new Float64Array(vCount);
  const coarseY = new Float64Array(vCount);
  const coarseZ = new Float64Array(vCount);
  const coarseNX = new Float64Array(vCount);
  const coarseNY = new Float64Array(vCount);
  const coarseNZ = new Float64Array(vCount);
  const nextCX = new Float64Array(vCount);
  const nextCY = new Float64Array(vCount);
  const nextCZ = new Float64Array(vCount);
  for (let v = 0; v < vCount; v++) {
    const p = complex.vertices[v].pos;
    const n = complex.vertices[v].normal;
    coarseX[v] = p[0];
    coarseY[v] = p[1];
    coarseZ[v] = p[2];
    coarseNX[v] = n[0];
    coarseNY[v] = n[1];
    coarseNZ[v] = n[2];
  }
  const maxDeg2Drift = Math.min(0.09, avgInradius * 0.54);
  const maxJuncDrift = Math.min(0.05, avgInradius * 0.42);
  const maxTipDrift = Math.min(0.032, avgInradius * 0.32);
  for (let pass = 0; pass < 10; pass++) {
    for (let v = 0; v < vCount; v++) {
      const adj = closedAdj[v];
      const deg = adj.length;
      if (deg === 0) continue;
      let tx = coarseX[v];
      let ty = coarseY[v];
      let tz = coarseZ[v];
      if (deg === 2) {
        const a = adj[0].to;
        const b = adj[1].to;
        tx = tx * 0.36 + (coarseX[a] + coarseX[b]) * 0.32;
        ty = ty * 0.36 + (coarseY[a] + coarseY[b]) * 0.32;
        tz = tz * 0.36 + (coarseZ[a] + coarseZ[b]) * 0.32;
      } else if (deg >= 3) {
        let bestPairA = -1;
        let bestPairB = -1;
        let minPairDot = 1;
        for (let i = 0; i < deg; i++) {
          const ni = adj[i].to;
          const dix = coarseX[ni] - tx;
          const diy = coarseY[ni] - ty;
          const diz = coarseZ[ni] - tz;
          const li = Math.hypot(dix, diy, diz) || 1;
          for (let j = i + 1; j < deg; j++) {
            const nj = adj[j].to;
            const djx = coarseX[nj] - tx;
            const djy = coarseY[nj] - ty;
            const djz = coarseZ[nj] - tz;
            const lj = Math.hypot(djx, djy, djz) || 1;
            const dVal = (dix * djx + diy * djy + diz * djz) / (li * lj);
            if (dVal < minPairDot) {
              minPairDot = dVal;
              bestPairA = ni;
              bestPairB = nj;
            }
          }
        }
        if (minPairDot < -0.35 && bestPairA >= 0) {
          tx = tx * 0.62 + (coarseX[bestPairA] + coarseX[bestPairB]) * 0.19;
          ty = ty * 0.62 + (coarseY[bestPairA] + coarseY[bestPairB]) * 0.19;
          tz = tz * 0.62 + (coarseZ[bestPairA] + coarseZ[bestPairB]) * 0.19;
        } else {
          let sx = 0;
          let sy = 0;
          let sz = 0;
          for (let k = 0; k < deg; k++) {
            const nb = adj[k].to;
            sx += coarseX[nb];
            sy += coarseY[nb];
            sz += coarseZ[nb];
          }
          tx = tx * 0.86 + sx / deg * 0.14;
          ty = ty * 0.86 + sy / deg * 0.14;
          tz = tz * 0.86 + sz / deg * 0.14;
        }
      }
      repelFromOpenCorridors(tx, ty, tz, coarseNX[v], coarseNY[v], coarseNZ[v]);
      tx = repelOut[0];
      ty = repelOut[1];
      tz = repelOut[2];
      const orig = complex.vertices[v].pos;
      const dx = tx - orig[0];
      const dy = ty - orig[1];
      const dz = tz - orig[2];
      const d = Math.hypot(dx, dy, dz);
      const cap = deg === 2 ? maxDeg2Drift : deg >= 3 ? maxJuncDrift : maxTipDrift;
      if (d > cap && d > 1e-9) {
        const s = cap / d;
        tx = orig[0] + dx * s;
        ty = orig[1] + dy * s;
        tz = orig[2] + dz * s;
      }
      nextCX[v] = tx;
      nextCY[v] = ty;
      nextCZ[v] = tz;
    }
    for (let v = 0; v < vCount; v++) {
      if (closedAdj[v].length === 0) continue;
      shape.project(nextCX[v], nextCY[v], nextCZ[v], proj);
      coarseX[v] = proj[0];
      coarseY[v] = proj[1];
      coarseZ[v] = proj[2];
      coarseNX[v] = proj[3];
      coarseNY[v] = proj[4];
      coarseNZ[v] = proj[5];
    }
  }
  for (let v = 0; v < vCount; v++) {
    if (closedAdj[v].length === 0) continue;
    const cv = complex.vertices[v];
    cv.pos[0] = coarseX[v];
    cv.pos[1] = coarseY[v];
    cv.pos[2] = coarseZ[v];
    cv.normal[0] = coarseNX[v];
    cv.normal[1] = coarseNY[v];
    cv.normal[2] = coarseNZ[v];
  }
  const visitedEdge = new Uint8Array(closedEdges.length);
  const chains = [];
  for (let u = 0; u < vCount; u++) {
    if (closedAdj[u].length === 0 || closedAdj[u].length === 2) continue;
    for (const step of closedAdj[u]) {
      if (visitedEdge[step.cId]) continue;
      visitedEdge[step.cId] = 1;
      const verts = [u, step.to];
      let curr = step.to;
      while (closedAdj[curr].length === 2 && curr !== u) {
        const [e0, e1] = closedAdj[curr];
        const nextStep = !visitedEdge[e0.cId] ? e0 : !visitedEdge[e1.cId] ? e1 : null;
        if (!nextStep) break;
        visitedEdge[nextStep.cId] = 1;
        verts.push(nextStep.to);
        curr = nextStep.to;
      }
      chains.push({ verts, periodic: false });
    }
  }
  for (let cId = 0; cId < closedEdges.length; cId++) {
    if (visitedEdge[cId]) continue;
    const startE = closedEdges[cId];
    visitedEdge[cId] = 1;
    const verts = [startE.v0, startE.v1];
    let curr = startE.v1;
    while (curr !== startE.v0) {
      const adj = closedAdj[curr];
      let nextStep = null;
      for (const st of adj) {
        if (!visitedEdge[st.cId]) {
          nextStep = st;
          break;
        }
      }
      if (!nextStep) break;
      visitedEdge[nextStep.cId] = 1;
      if (nextStep.to === startE.v0) break;
      verts.push(nextStep.to);
      curr = nextStep.to;
    }
    if (verts.length >= 3) chains.push({ verts, periodic: true });
  }
  const simplifyTol = lowDetail ? 22e-4 : 55e-5;
  const maxTurnCos = Math.cos(lowDetail ? 0.16 : 0.085);
  function rdpSelect(pts, i0, i1, keepMask) {
    if (i1 <= i0 + 1) return;
    const a = pts[i0];
    const b = pts[i1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abz = b.z - a.z;
    const abLenSq = abx * abx + aby * aby + abz * abz;
    let maxDist = -1;
    let splitIdx = -1;
    for (let k = i0 + 1; k < i1; k++) {
      const p = pts[k];
      let d;
      if (abLenSq > 1e-12) {
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / abLenSq));
        d = Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t), p.z - (a.z + abz * t));
      } else {
        d = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z);
      }
      if (d > maxDist) {
        maxDist = d;
        splitIdx = k;
      }
    }
    let angleNeedsSplit = false;
    const mid = splitIdx > i0 ? splitIdx : i0 + i1 >> 1;
    const pm = pts[mid];
    const d1x = pm.x - a.x;
    const d1y = pm.y - a.y;
    const d1z = pm.z - a.z;
    const d2x = b.x - pm.x;
    const d2y = b.y - pm.y;
    const d2z = b.z - pm.z;
    const l1 = Math.hypot(d1x, d1y, d1z);
    const l2 = Math.hypot(d2x, d2y, d2z);
    if (l1 > 1e-6 && l2 > 1e-6) {
      const cosTurn = (d1x * d2x + d1y * d2y + d1z * d2z) / (l1 * l2);
      if (cosTurn < maxTurnCos) angleNeedsSplit = true;
    }
    if ((maxDist > simplifyTol || angleNeedsSplit) && mid > i0 && mid < i1) {
      keepMask[mid] = 1;
      rdpSelect(pts, i0, mid, keepMask);
      rdpSelect(pts, mid, i1, keepMask);
    }
  }
  const wallNodes = [];
  const wallSegments = [];
  const anchorNodeMap = new Int32Array(vCount).fill(-1);
  function getAnchorWallNode(v) {
    let idx = anchorNodeMap[v];
    if (idx >= 0) return idx;
    idx = wallNodes.length;
    wallNodes.push({
      pos: [coarseX[v], coarseY[v], coarseZ[v]],
      normal: [coarseNX[v], coarseNY[v], coarseNZ[v]],
      arc: 0,
      incidents: []
    });
    anchorNodeMap[v] = idx;
    return idx;
  }
  function addWallSegment(n0, n1) {
    if (n0 === n1) return;
    const segIdx = wallSegments.length;
    wallSegments.push({ n0, n1 });
    wallNodes[n0].incidents.push({ segIdx, end: 0, other: n1 });
    wallNodes[n1].incidents.push({ segIdx, end: 1, other: n0 });
  }
  const maxLinearSpan = lowDetail ? 0.055 : 0.036;
  for (const chain of chains) {
    const { verts, periodic } = chain;
    const segCount = periodic ? verts.length : verts.length - 1;
    let pts = [];
    for (let s = 0; s < segCount; s++) {
      const va = verts[s];
      const vb = verts[(s + 1) % verts.length];
      const ax = coarseX[va];
      const ay = coarseY[va];
      const az = coarseZ[va];
      const anx = coarseNX[va];
      const any = coarseNY[va];
      const anz = coarseNZ[va];
      const bx = coarseX[vb];
      const by = coarseY[vb];
      const bz = coarseZ[vb];
      const bnx = coarseNX[vb];
      const bny = coarseNY[vb];
      const bnz = coarseNZ[vb];
      const len = Math.hypot(bx - ax, by - ay, bz - az);
      const sub = len > maxLinearSpan ? Math.ceil(len / maxLinearSpan) : 1;
      const limit = !periodic && s === segCount - 1 ? sub : sub - 1;
      for (let k = 0; k <= limit; k++) {
        const t = k / sub;
        pts.push({
          x: ax + (bx - ax) * t,
          y: ay + (by - ay) * t,
          z: az + (bz - az) * t,
          nx: anx + (bnx - anx) * t,
          ny: any + (bny - any) * t,
          nz: anz + (bnz - anz) * t
        });
      }
    }
    const chaikinPasses = periodic || pts.length >= 3 ? lowDetail ? 2 : 3 : 0;
    for (let ch = 0; ch < chaikinPasses; ch++) {
      const len = pts.length;
      if (periodic) {
        const nextPts = new Array(len * 2);
        for (let i = 0; i < len; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % len];
          nextPts[i * 2] = {
            x: a.x * 0.75 + b.x * 0.25,
            y: a.y * 0.75 + b.y * 0.25,
            z: a.z * 0.75 + b.z * 0.25,
            nx: a.nx * 0.75 + b.nx * 0.25,
            ny: a.ny * 0.75 + b.ny * 0.25,
            nz: a.nz * 0.75 + b.nz * 0.25
          };
          nextPts[i * 2 + 1] = {
            x: a.x * 0.25 + b.x * 0.75,
            y: a.y * 0.25 + b.y * 0.75,
            z: a.z * 0.25 + b.z * 0.75,
            nx: a.nx * 0.25 + b.nx * 0.75,
            ny: a.ny * 0.25 + b.ny * 0.75,
            nz: a.nz * 0.25 + b.nz * 0.75
          };
        }
        pts = nextPts;
      } else {
        const nextPts = [pts[0]];
        for (let i = 0; i < len - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          if (i > 0) {
            nextPts.push({
              x: a.x * 0.75 + b.x * 0.25,
              y: a.y * 0.75 + b.y * 0.25,
              z: a.z * 0.75 + b.z * 0.25,
              nx: a.nx * 0.75 + b.nx * 0.25,
              ny: a.ny * 0.75 + b.ny * 0.25,
              nz: a.nz * 0.75 + b.nz * 0.25
            });
          } else {
            nextPts.push({
              x: a.x * 0.5 + b.x * 0.5,
              y: a.y * 0.5 + b.y * 0.5,
              z: a.z * 0.5 + b.z * 0.5,
              nx: a.nx * 0.5 + b.nx * 0.5,
              ny: a.ny * 0.5 + b.ny * 0.5,
              nz: a.nz * 0.5 + b.nz * 0.5
            });
          }
          if (i < len - 2) {
            nextPts.push({
              x: a.x * 0.25 + b.x * 0.75,
              y: a.y * 0.25 + b.y * 0.75,
              z: a.z * 0.25 + b.z * 0.75,
              nx: a.nx * 0.25 + b.nx * 0.75,
              ny: a.ny * 0.25 + b.ny * 0.75,
              nz: a.nz * 0.25 + b.nz * 0.75
            });
          } else {
            nextPts.push({
              x: a.x * 0.5 + b.x * 0.5,
              y: a.y * 0.5 + b.y * 0.5,
              z: a.z * 0.5 + b.z * 0.5,
              nx: a.nx * 0.5 + b.nx * 0.5,
              ny: a.ny * 0.5 + b.ny * 0.5,
              nz: a.nz * 0.5 + b.nz * 0.5
            });
          }
        }
        nextPts.push(pts[len - 1]);
        pts = nextPts;
      }
    }
    const m = pts.length;
    if (m < 2) continue;
    const iStart = periodic ? 0 : 1;
    const iEnd = periodic ? m : m - 1;
    for (let pol = 0; pol < 2; pol++) {
      for (let i = iStart; i < iEnd; i++) {
        const prev = pts[(i - 1 + m) % m];
        const curr = pts[i];
        const next = pts[(i + 1) % m];
        const sx = curr.x * 0.6 + (prev.x + next.x) * 0.2;
        const sy = curr.y * 0.6 + (prev.y + next.y) * 0.2;
        const sz = curr.z * 0.6 + (prev.z + next.z) * 0.2;
        repelFromOpenCorridors(sx, sy, sz, curr.nx, curr.ny, curr.nz);
        curr.x = repelOut[0];
        curr.y = repelOut[1];
        curr.z = repelOut[2];
      }
    }
    for (let i = 0; i < m; i++) {
      const p = pts[i];
      shape.project(p.x, p.y, p.z, proj);
      p.x = proj[0];
      p.y = proj[1];
      p.z = proj[2];
      p.nx = proj[3];
      p.ny = proj[4];
      p.nz = proj[5];
    }
    if (periodic) {
      if (m < 3) continue;
      const closedPts = pts.concat([pts[0]]);
      const keep = new Uint8Array(closedPts.length);
      const q1 = Math.max(1, Math.floor(m / 3));
      const q2 = Math.max(q1 + 1, Math.floor(m * 2 / 3));
      keep[0] = 1;
      keep[q1] = 1;
      keep[q2] = 1;
      keep[m] = 1;
      rdpSelect(closedPts, 0, q1, keep);
      rdpSelect(closedPts, q1, q2, keep);
      rdpSelect(closedPts, q2, m, keep);
      const loopNodes = [];
      const firstPt = pts[0];
      for (let i = 0; i < m; i++) {
        if (!keep[i]) continue;
        const p = pts[i];
        if (loopNodes.length > 0) {
          const prevN = wallNodes[loopNodes[loopNodes.length - 1]].pos;
          if (Math.hypot(p.x - prevN[0], p.y - prevN[1], p.z - prevN[2]) < 0.011) continue;
          if (Math.hypot(p.x - firstPt.x, p.y - firstPt.y, p.z - firstPt.z) < 0.011) continue;
        }
        const nIdx = wallNodes.length;
        wallNodes.push({
          pos: [p.x, p.y, p.z],
          normal: [p.nx, p.ny, p.nz],
          arc: 0,
          incidents: []
        });
        loopNodes.push(nIdx);
      }
      if (loopNodes.length >= 3) {
        for (let k = 0; k < loopNodes.length; k++) {
          addWallSegment(loopNodes[k], loopNodes[(k + 1) % loopNodes.length]);
        }
      }
    } else {
      const keep = new Uint8Array(m);
      keep[0] = 1;
      keep[m - 1] = 1;
      rdpSelect(pts, 0, m - 1, keep);
      const startNode = getAnchorWallNode(verts[0]);
      const endNode = getAnchorWallNode(verts[verts.length - 1]);
      const endPos = wallNodes[endNode].pos;
      let prevNode = startNode;
      for (let i = 1; i < m - 1; i++) {
        if (!keep[i]) continue;
        const p = pts[i];
        const prevPos = wallNodes[prevNode].pos;
        if (Math.hypot(p.x - prevPos[0], p.y - prevPos[1], p.z - prevPos[2]) < 0.011) continue;
        if (Math.hypot(p.x - endPos[0], p.y - endPos[1], p.z - endPos[2]) < 0.011) continue;
        const nIdx = wallNodes.length;
        wallNodes.push({
          pos: [p.x, p.y, p.z],
          normal: [p.nx, p.ny, p.nz],
          arc: 0,
          incidents: []
        });
        addWallSegment(prevNode, nIdx);
        prevNode = nIdx;
      }
      addWallSegment(prevNode, endNode);
    }
  }
  return packWallCapsuleGrid(wallNodes, wallSegments, avgInradius);
}
function extractWallGraphStraightened(shape, complex, openEdgeSet, avgEdge, avgInradius, lowDetail = false) {
  const proj = new Float64Array(6);
  const totalGridCells = GRID_RES * GRID_RES * GRID_RES;
  const vCount = complex.vertices.length;
  const cellCount = complex.cells.length;
  const closedAdj = Array.from({ length: vCount }, () => []);
  const closedEdges = [];
  for (const edge of complex.edges) {
    if (openEdgeSet.has(edge.id)) continue;
    const cId = closedEdges.length;
    closedEdges.push({ v0: edge.v0, v1: edge.v1 });
    closedAdj[edge.v0].push({ to: edge.v1, cId, origLen: edge.length });
    closedAdj[edge.v1].push({ to: edge.v0, cId, origLen: edge.length });
  }
  const coarseX = new Float64Array(vCount);
  const coarseY = new Float64Array(vCount);
  const coarseZ = new Float64Array(vCount);
  const coarseNX = new Float64Array(vCount);
  const coarseNY = new Float64Array(vCount);
  const coarseNZ = new Float64Array(vCount);
  for (let v = 0; v < vCount; v++) {
    const p = complex.vertices[v].pos;
    const n = complex.vertices[v].normal;
    coarseX[v] = p[0];
    coarseY[v] = p[1];
    coarseZ[v] = p[2];
    coarseNX[v] = n[0];
    coarseNY[v] = n[1];
    coarseNZ[v] = n[2];
  }
  const pHubX = new Float64Array(cellCount);
  const pHubY = new Float64Array(cellCount);
  const pHubZ = new Float64Array(cellCount);
  const pHubNX = new Float64Array(cellCount);
  const pHubNY = new Float64Array(cellCount);
  const pHubNZ = new Float64Array(cellCount);
  const cellOpenGates = Array.from({ length: cellCount }, () => []);
  const cellLocalClosed = Array.from({ length: cellCount }, () => []);
  for (let c = 0; c < cellCount; c++) {
    const cell = complex.cells[c];
    pHubX[c] = cell.center[0];
    pHubY[c] = cell.center[1];
    pHubZ[c] = cell.center[2];
    pHubNX[c] = cell.normal[0];
    pHubNY[c] = cell.normal[1];
    pHubNZ[c] = cell.normal[2];
  }
  const openGateEdges = [];
  for (const edgeId of openEdgeSet) {
    const e = complex.edges[edgeId];
    if (e.c0 < 0 || e.c1 < 0) continue;
    const gIdx = openGateEdges.length;
    const va = complex.vertices[e.v0].pos;
    const vb = complex.vertices[e.v1].pos;
    shape.project((va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5, (va[2] + vb[2]) * 0.5, proj);
    const minCellInr = Math.min(complex.cells[e.c0].inradius, complex.cells[e.c1].inradius);
    const keepR = Math.min(
      0.2,
      Math.max(MIN_WALL_HALF_WIDTH * 2.5, Math.min(e.length * 0.4, Math.max(minCellInr * 0.66, e.length * 0.36)))
    );
    openGateEdges.push({
      edgeId,
      c0: e.c0,
      c1: e.c1,
      v0: e.v0,
      v1: e.v1,
      origX: proj[0],
      origY: proj[1],
      origZ: proj[2],
      gx: proj[0],
      gy: proj[1],
      gz: proj[2],
      gnx: proj[3],
      gny: proj[4],
      gnz: proj[5],
      keepR,
      minDoorSpan: Math.min(e.length * 0.88, Math.max(MIN_WALL_HALF_WIDTH * 4.4, avgEdge * 0.82)),
      maxShift: Math.max(e.length * 0.85, avgInradius * 1.15)
    });
    cellOpenGates[e.c0].push(gIdx);
    cellOpenGates[e.c1].push(gIdx);
  }
  for (let c = 0; c < cellCount; c++) {
    const seen = /* @__PURE__ */ new Set();
    const pushCellClosed = (cid) => {
      for (const eId of complex.cells[cid].edgeIds) {
        if (openEdgeSet.has(eId) || seen.has(eId)) continue;
        seen.add(eId);
        const ce = complex.edges[eId];
        cellLocalClosed[c].push(ce.v0, ce.v1);
      }
    };
    pushCellClosed(c);
    for (const gIdx of cellOpenGates[c]) {
      const og = openGateEdges[gIdx];
      pushCellClosed(og.c0 === c ? og.c1 : og.c0);
    }
  }
  function pushAwayFromLocalWalls(px, py, pz, clist, minClear) {
    let x = px;
    let y = py;
    let z = pz;
    for (let i = 0; i < clist.length; i += 2) {
      const u = clist[i];
      const w = clist[i + 1];
      const ax = coarseX[u];
      const ay = coarseY[u];
      const az = coarseZ[u];
      const ex = coarseX[w] - ax;
      const ey = coarseY[w] - ay;
      const ez = coarseZ[w] - az;
      const lSq = ex * ex + ey * ey + ez * ez;
      const t = lSq > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / lSq)) : 0;
      const dx = x - (ax + ex * t);
      const dy = y - (ay + ey * t);
      const dz = z - (az + ez * t);
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < minClear * minClear && dSq > 1e-14) {
        const d = Math.sqrt(dSq);
        const push = (minClear - d) / d;
        x += dx * push;
        y += dy * push;
        z += dz * push;
      }
    }
    repelOut[0] = x;
    repelOut[1] = y;
    repelOut[2] = z;
  }
  const repelOut = [0, 0, 0];
  let openCapCount = 0;
  let openCapData = new Float32Array(0);
  const openCounts = new Int32Array(totalGridCells);
  const openOffsets = new Int32Array(totalGridCells + 1);
  let openItems = new Int32Array(0);
  const openCursor = new Int32Array(totalGridCells);
  function minDistToLocalWalls(px, py, pz, clist) {
    let minSq = Infinity;
    for (let i = 0; i < clist.length; i += 2) {
      const u = clist[i];
      const w = clist[i + 1];
      const ax = coarseX[u];
      const ay = coarseY[u];
      const az = coarseZ[u];
      const ex = coarseX[w] - ax;
      const ey = coarseY[w] - ay;
      const ez = coarseZ[w] - az;
      const lSq = ex * ex + ey * ey + ez * ez;
      const t = lSq > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey + (pz - az) * ez) / lSq)) : 0;
      const dx = px - (ax + ex * t);
      const dy = py - (ay + ey * t);
      const dz = pz - (az + ez * t);
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < minSq) minSq = dSq;
    }
    return Math.sqrt(minSq);
  }
  function relaxDualPassages(subPasses) {
    for (let sp = 0; sp < subPasses; sp++) {
      for (let g = 0; g < openGateEdges.length; g++) {
        const og = openGateEdges[g];
        const postMidX = (coarseX[og.v0] + coarseX[og.v1]) * 0.5;
        const postMidY = (coarseY[og.v0] + coarseY[og.v1]) * 0.5;
        const postMidZ = (coarseZ[og.v0] + coarseZ[og.v1]) * 0.5;
        const mx = (pHubX[og.c0] + pHubX[og.c1]) * 0.5;
        const my = (pHubY[og.c0] + pHubY[og.c1]) * 0.5;
        const mz = (pHubZ[og.c0] + pHubZ[og.c1]) * 0.5;
        const d0x = pHubX[og.c0] - postMidX;
        const d0y = pHubY[og.c0] - postMidY;
        const d0z = pHubZ[og.c0] - postMidZ;
        const d1x = pHubX[og.c1] - postMidX;
        const d1y = pHubY[og.c1] - postMidY;
        const d1z = pHubZ[og.c1] - postMidZ;
        const l0 = Math.hypot(d0x, d0y, d0z) || 1;
        const l1 = Math.hypot(d1x, d1y, d1z) || 1;
        const gPull = (d0x * d1x + d0y * d1y + d0z * d1z) / (l0 * l1) < -0.35 ? 0.25 : 0;
        shape.project(
          postMidX * (1 - gPull) + mx * gPull,
          postMidY * (1 - gPull) + my * gPull,
          postMidZ * (1 - gPull) + mz * gPull,
          proj
        );
        og.gx = proj[0];
        og.gy = proj[1];
        og.gz = proj[2];
        og.gnx = proj[3];
        og.gny = proj[4];
        og.gnz = proj[5];
      }
      for (let c = 0; c < cellCount; c++) {
        const gates = cellOpenGates[c];
        const oDeg = gates.length;
        if (oDeg === 0) continue;
        const cell = complex.cells[c];
        let sx = 0;
        let sy = 0;
        let sz = 0;
        for (let k = 0; k < oDeg; k++) {
          const og = openGateEdges[gates[k]];
          sx += og.gx;
          sy += og.gy;
          sz += og.gz;
        }
        sx /= oDeg;
        sy /= oDeg;
        sz /= oDeg;
        let pull = 0;
        if (oDeg === 2) {
          const g0 = openGateEdges[gates[0]];
          const g1 = openGateEdges[gates[1]];
          const a0x = g0.gx - pHubX[c];
          const a0y = g0.gy - pHubY[c];
          const a0z = g0.gz - pHubZ[c];
          const a1x = g1.gx - pHubX[c];
          const a1y = g1.gy - pHubY[c];
          const a1z = g1.gz - pHubZ[c];
          const la0 = Math.hypot(a0x, a0y, a0z) || 1;
          const la1 = Math.hypot(a1x, a1y, a1z) || 1;
          const openCos = (a0x * a1x + a0y * a1y + a0z * a1z) / (la0 * la1);
          if (openCos < -0.25) pull = 0.55;
        } else if (oDeg >= 3) {
          pull = 0.3;
        }
        let nx = pHubX[c] * (1 - pull) + sx * pull;
        let ny = pHubY[c] * (1 - pull) + sy * pull;
        let nz = pHubZ[c] * (1 - pull) + sz * pull;
        if (oDeg === 1) {
          nx = cell.center[0] * 0.82 + sx * 0.18;
          ny = cell.center[1] * 0.82 + sy * 0.18;
          nz = cell.center[2] * 0.82 + sz * 0.18;
        }
        let maxGateR = cell.inradius * 0.72;
        for (let k = 0; k < oDeg; k++) {
          const og = openGateEdges[gates[k]];
          if (og.keepR > maxGateR) maxGateR = og.keepR;
        }
        const clearH = Math.min(0.2, Math.max(MIN_WALL_HALF_WIDTH * 2.35, maxGateR * 1.04));
        pushAwayFromLocalWalls(nx, ny, nz, cellLocalClosed[c], clearH);
        nx = repelOut[0];
        ny = repelOut[1];
        nz = repelOut[2];
        const maxShift = cell.inradius * 0.44;
        const dx = nx - cell.center[0];
        const dy = ny - cell.center[1];
        const dz = nz - cell.center[2];
        const d = Math.hypot(dx, dy, dz);
        if (d > maxShift && d > 1e-9) {
          const s = maxShift / d;
          nx = cell.center[0] + dx * s;
          ny = cell.center[1] + dy * s;
          nz = cell.center[2] + dz * s;
        }
        shape.project(nx, ny, nz, proj);
        const clist = cellLocalClosed[c];
        const minSafeH = clearH * 0.8;
        let segsSafe = minDistToLocalWalls(proj[0], proj[1], proj[2], clist) >= minSafeH;
        for (let k = 0; segsSafe && k < oDeg; k++) {
          const og = openGateEdges[gates[k]];
          if (minDistToLocalWalls(
            (proj[0] + og.gx) * 0.5,
            (proj[1] + og.gy) * 0.5,
            (proj[2] + og.gz) * 0.5,
            clist
          ) < og.keepR * 0.82) {
            segsSafe = false;
          }
        }
        if (segsSafe) {
          pHubX[c] = proj[0];
          pHubY[c] = proj[1];
          pHubZ[c] = proj[2];
          pHubNX[c] = proj[3];
          pHubNY[c] = proj[4];
          pHubNZ[c] = proj[5];
        }
      }
    }
  }
  function rebuildOpenKeepoutGrid(scaleR = 1) {
    const openCaps = [];
    let maxKeepR = 0.04;
    for (let c = 0; c < cellCount; c++) {
      const gates = cellOpenGates[c];
      const oDeg = gates.length;
      if (oDeg >= 3) continue;
      if (oDeg === 2) {
        const g0 = openGateEdges[gates[0]];
        const g1 = openGateEdges[gates[1]];
        const a0x = g0.gx - pHubX[c];
        const a0y = g0.gy - pHubY[c];
        const a0z = g0.gz - pHubZ[c];
        const a1x = g1.gx - pHubX[c];
        const a1y = g1.gy - pHubY[c];
        const a1z = g1.gz - pHubZ[c];
        const la0 = Math.hypot(a0x, a0y, a0z) || 1;
        const la1 = Math.hypot(a1x, a1y, a1z) || 1;
        if ((a0x * a1x + a0y * a1y + a0z * a1z) / (la0 * la1) <= -0.15) continue;
      }
      const g0R = oDeg === 1 ? openGateEdges[gates[0]].keepR : 0;
      const factor = oDeg <= 1 ? 0.62 : 0.42;
      const keepCellR = Math.min(0.2, Math.max(complex.cells[c].inradius * factor, g0R * 0.88)) * scaleR;
      if (keepCellR > maxKeepR) maxKeepR = keepCellR;
      openCaps.push(
        pHubX[c],
        pHubY[c],
        pHubZ[c],
        pHubX[c],
        pHubY[c],
        pHubZ[c],
        pHubNX[c],
        pHubNY[c],
        pHubNZ[c],
        keepCellR
      );
    }
    for (let g = 0; g < openGateEdges.length; g++) {
      const og = openGateEdges[g];
      const r = og.keepR * scaleR;
      if (r > maxKeepR) maxKeepR = r;
      shape.project(
        (pHubX[og.c0] + og.gx) * 0.5,
        (pHubY[og.c0] + og.gy) * 0.5,
        (pHubZ[og.c0] + og.gz) * 0.5,
        proj
      );
      const m0x = proj[0];
      const m0y = proj[1];
      const m0z = proj[2];
      const m0nx = proj[3];
      const m0ny = proj[4];
      const m0nz = proj[5];
      openCaps.push(pHubX[og.c0], pHubY[og.c0], pHubZ[og.c0], m0x, m0y, m0z, m0nx, m0ny, m0nz, r);
      openCaps.push(m0x, m0y, m0z, og.gx, og.gy, og.gz, og.gnx, og.gny, og.gnz, r);
      shape.project(
        (og.gx + pHubX[og.c1]) * 0.5,
        (og.gy + pHubY[og.c1]) * 0.5,
        (og.gz + pHubZ[og.c1]) * 0.5,
        proj
      );
      const m1x = proj[0];
      const m1y = proj[1];
      const m1z = proj[2];
      const m1nx = proj[3];
      const m1ny = proj[4];
      const m1nz = proj[5];
      openCaps.push(og.gx, og.gy, og.gz, m1x, m1y, m1z, og.gnx, og.gny, og.gnz, r);
      openCaps.push(m1x, m1y, m1z, pHubX[og.c1], pHubY[og.c1], pHubZ[og.c1], m1nx, m1ny, m1nz, r);
    }
    openCapCount = openCaps.length / 10;
    openCapData = new Float32Array(openCaps);
    openCounts.fill(0);
    const openBounds = new Int32Array(openCapCount * 6);
    const openPad = maxKeepR + 0.03;
    for (let i = 0; i < openCapCount; i++) {
      const b = i * 10;
      const ax = openCapData[b];
      const ay = openCapData[b + 1];
      const az = openCapData[b + 2];
      const bx = openCapData[b + 3];
      const by = openCapData[b + 4];
      const bz = openCapData[b + 5];
      const x0 = Math.max(0, Math.min(GRID_RES - 1, (Math.min(ax, bx) - openPad + GRID_HALF) * GRID_INV | 0));
      const x1 = Math.max(0, Math.min(GRID_RES - 1, (Math.max(ax, bx) + openPad + GRID_HALF) * GRID_INV | 0));
      const y0 = Math.max(0, Math.min(GRID_RES - 1, (Math.min(ay, by) - openPad + GRID_HALF) * GRID_INV | 0));
      const y1 = Math.max(0, Math.min(GRID_RES - 1, (Math.max(ay, by) + openPad + GRID_HALF) * GRID_INV | 0));
      const z0 = Math.max(0, Math.min(GRID_RES - 1, (Math.min(az, bz) - openPad + GRID_HALF) * GRID_INV | 0));
      const z1 = Math.max(0, Math.min(GRID_RES - 1, (Math.max(az, bz) + openPad + GRID_HALF) * GRID_INV | 0));
      const bi = i * 6;
      openBounds[bi] = x0;
      openBounds[bi + 1] = x1;
      openBounds[bi + 2] = y0;
      openBounds[bi + 3] = y1;
      openBounds[bi + 4] = z0;
      openBounds[bi + 5] = z1;
      for (let gz = z0; gz <= z1; gz++) {
        for (let gy = y0; gy <= y1; gy++) {
          const row = (gz * GRID_RES + gy) * GRID_RES;
          for (let gx = x0; gx <= x1; gx++) openCounts[row + gx]++;
        }
      }
    }
    openOffsets[0] = 0;
    for (let c = 0; c < totalGridCells; c++) openOffsets[c + 1] = openOffsets[c] + openCounts[c];
    openItems = new Int32Array(openOffsets[totalGridCells]);
    openCursor.set(openOffsets.subarray(0, totalGridCells));
    for (let i = 0; i < openCapCount; i++) {
      const bi = i * 6;
      for (let gz = openBounds[bi + 4]; gz <= openBounds[bi + 5]; gz++) {
        for (let gy = openBounds[bi + 2]; gy <= openBounds[bi + 3]; gy++) {
          const row = (gz * GRID_RES + gy) * GRID_RES;
          for (let gx = openBounds[bi]; gx <= openBounds[bi + 1]; gx++) {
            openItems[openCursor[row + gx]++] = i;
          }
        }
      }
    }
  }
  function repelFromOpenCorridors(px, py, pz, pnx, pny, pnz) {
    let x = px;
    let y = py;
    let z = pz;
    const cellIdx = gridCellAt(x, y, z);
    const sIdx = openOffsets[cellIdx];
    const eIdx = openOffsets[cellIdx + 1];
    for (let k = sIdx; k < eIdx; k++) {
      const b = openItems[k] * 10;
      if (openCapData[b + 6] * pnx + openCapData[b + 7] * pny + openCapData[b + 8] * pnz < -0.22) continue;
      const ax = openCapData[b];
      const ay = openCapData[b + 1];
      const az = openCapData[b + 2];
      const ex = openCapData[b + 3] - ax;
      const ey = openCapData[b + 4] - ay;
      const ez = openCapData[b + 5] - az;
      const keepR = openCapData[b + 9];
      const lenSq = ex * ex + ey * ey + ez * ez;
      const t = lenSq > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / lenSq)) : 0;
      const dx = x - (ax + ex * t);
      const dy = y - (ay + ey * t);
      const dz = z - (az + ez * t);
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < keepR * keepR && dSq > 1e-14) {
        const nDot = dx * pnx + dy * pny + dz * pnz;
        const tanDist = Math.sqrt(Math.max(0, dSq - nDot * nDot));
        if (Math.abs(nDot) > 0.035 + tanDist * 0.95) continue;
        const d = Math.sqrt(dSq);
        const push = (keepR - d) / d;
        x += dx * push;
        y += dy * push;
        z += dz * push;
      }
    }
    repelOut[0] = x;
    repelOut[1] = y;
    repelOut[2] = z;
  }
  function pointClearOfOpenCorridors(x, y, z, pnx, pny, pnz, margin = 0.88) {
    const cellIdx = gridCellAt(x, y, z);
    const sIdx = openOffsets[cellIdx];
    const eIdx = openOffsets[cellIdx + 1];
    for (let k = sIdx; k < eIdx; k++) {
      const b = openItems[k] * 10;
      if (openCapData[b + 6] * pnx + openCapData[b + 7] * pny + openCapData[b + 8] * pnz < -0.22) continue;
      const ax = openCapData[b];
      const ay = openCapData[b + 1];
      const az = openCapData[b + 2];
      const ex = openCapData[b + 3] - ax;
      const ey = openCapData[b + 4] - ay;
      const ez = openCapData[b + 5] - az;
      const rSafe = openCapData[b + 9] * margin;
      const lenSq = ex * ex + ey * ey + ez * ez;
      const t = lenSq > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / lenSq)) : 0;
      const dx = x - (ax + ex * t);
      const dy = y - (ay + ey * t);
      const dz = z - (az + ez * t);
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < rSafe * rSafe) {
        const nDot = dx * pnx + dy * pny + dz * pnz;
        const tanDist = Math.sqrt(Math.max(0, dSq - nDot * nDot));
        if (Math.abs(nDot) > 0.035 + tanDist * 0.95) continue;
        return false;
      }
    }
    return true;
  }
  const edgeProj = new Float64Array(6);
  function incidentEdgesClear(v, cx, cy, cz, nx, ny, nz) {
    if (!pointClearOfOpenCorridors(cx, cy, cz, nx, ny, nz, 0.9)) return false;
    const adj = closedAdj[v];
    for (let k = 0; k < adj.length; k++) {
      const nb = adj[k].to;
      const bx = coarseX[nb];
      const by = coarseY[nb];
      const bz = coarseZ[nb];
      const segLen = Math.hypot(cx - bx, cy - by, cz - bz);
      const samples = Math.max(2, Math.min(6, Math.ceil(segLen / 0.04)));
      for (let s = 1; s < samples; s++) {
        const u = s / samples;
        shape.project(bx + (cx - bx) * u, by + (cy - by) * u, bz + (cz - bz) * u, edgeProj);
        if (!pointClearOfOpenCorridors(edgeProj[0], edgeProj[1], edgeProj[2], edgeProj[3], edgeProj[4], edgeProj[5], 0.86)) {
          return false;
        }
      }
    }
    return true;
  }
  relaxDualPassages(8);
  rebuildOpenKeepoutGrid(1);
  const maxDeg2Drift = Math.min(0.46, avgInradius * 2.65);
  const maxJuncDrift = Math.min(0.28, avgInradius * 1.55);
  const maxTipDrift = Math.min(0.22, avgInradius * 1.25);
  const coarsePasses = 56;
  for (let pass = 0; pass < coarsePasses; pass++) {
    const reverseSweep = (pass & 1) === 1;
    for (let step = 0; step < vCount; step++) {
      const v = reverseSweep ? vCount - 1 - step : step;
      const adj = closedAdj[v];
      const deg = adj.length;
      if (deg === 0) continue;
      const curX = coarseX[v];
      const curY = coarseY[v];
      const curZ = coarseZ[v];
      let tx = curX;
      let ty = curY;
      let tz = curZ;
      if (deg === 2) {
        const a = adj[0].to;
        const b = adj[1].to;
        tx = (coarseX[a] + coarseX[b]) * 0.5;
        ty = (coarseY[a] + coarseY[b]) * 0.5;
        tz = (coarseZ[a] + coarseZ[b]) * 0.5;
      } else if (deg === 1) {
        const nb = adj[0].to;
        const nbAdj = closedAdj[nb];
        if (nbAdj.length === 2) {
          const prev = nbAdj[0].to === v ? nbAdj[1].to : nbAdj[0].to;
          const op = complex.vertices[prev].pos;
          const onb = complex.vertices[nb].pos;
          const ov = complex.vertices[v].pos;
          const o1x = onb[0] - op[0];
          const o1y = onb[1] - op[1];
          const o1z = onb[2] - op[2];
          const o2x = ov[0] - onb[0];
          const o2y = ov[1] - onb[1];
          const o2z = ov[2] - onb[2];
          const ol1 = Math.hypot(o1x, o1y, o1z) || 1;
          const ol2 = Math.hypot(o2x, o2y, o2z) || 1;
          if ((o1x * o2x + o1y * o2y + o1z * o2z) / (ol1 * ol2) > 0.55) {
            let rx = coarseX[nb] - coarseX[prev];
            let ry = coarseY[nb] - coarseY[prev];
            let rz = coarseZ[nb] - coarseZ[prev];
            const nDot = rx * coarseNX[nb] + ry * coarseNY[nb] + rz * coarseNZ[nb];
            rx -= coarseNX[nb] * nDot;
            ry -= coarseNY[nb] * nDot;
            rz -= coarseNZ[nb] * nDot;
            const rLen = Math.hypot(rx, ry, rz);
            if (rLen > 1e-6) {
              const targetLen = adj[0].origLen;
              tx = tx * 0.25 + (coarseX[nb] + rx / rLen * targetLen) * 0.75;
              ty = ty * 0.25 + (coarseY[nb] + ry / rLen * targetLen) * 0.75;
              tz = tz * 0.25 + (coarseZ[nb] + rz / rLen * targetLen) * 0.75;
            }
          }
        }
      } else if (deg >= 3) {
        let bestPairA = -1;
        let bestPairB = -1;
        let minPairDot = 1;
        for (let i = 0; i < deg; i++) {
          const ni = adj[i].to;
          const dix = coarseX[ni] - tx;
          const diy = coarseY[ni] - ty;
          const diz = coarseZ[ni] - tz;
          const li = Math.hypot(dix, diy, diz) || 1;
          for (let j = i + 1; j < deg; j++) {
            const nj = adj[j].to;
            const djx = coarseX[nj] - tx;
            const djy = coarseY[nj] - ty;
            const djz = coarseZ[nj] - tz;
            const lj = Math.hypot(djx, djy, djz) || 1;
            const dVal = (dix * djx + diy * djy + diz * djz) / (li * lj);
            if (dVal < minPairDot) {
              minPairDot = dVal;
              bestPairA = ni;
              bestPairB = nj;
            }
          }
        }
        if (minPairDot < -0.18 && bestPairA >= 0) {
          tx = tx * 0.12 + (coarseX[bestPairA] + coarseX[bestPairB]) * 0.44;
          ty = ty * 0.12 + (coarseY[bestPairA] + coarseY[bestPairB]) * 0.44;
          tz = tz * 0.12 + (coarseZ[bestPairA] + coarseZ[bestPairB]) * 0.44;
        } else {
          let sx = 0;
          let sy = 0;
          let sz = 0;
          for (let k = 0; k < deg; k++) {
            const nb = adj[k].to;
            sx += coarseX[nb];
            sy += coarseY[nb];
            sz += coarseZ[nb];
          }
          tx = tx * 0.78 + sx / deg * 0.22;
          ty = ty * 0.78 + sy / deg * 0.22;
          tz = tz * 0.78 + sz / deg * 0.22;
        }
      }
      for (let k = 0; k < deg; k++) {
        const nb = adj[k].to;
        shape.project((tx + coarseX[nb]) * 0.5, (ty + coarseY[nb]) * 0.5, (tz + coarseZ[nb]) * 0.5, edgeProj);
        repelFromOpenCorridors(edgeProj[0], edgeProj[1], edgeProj[2], edgeProj[3], edgeProj[4], edgeProj[5]);
        tx += (repelOut[0] - edgeProj[0]) * 0.65;
        ty += (repelOut[1] - edgeProj[1]) * 0.65;
        tz += (repelOut[2] - edgeProj[2]) * 0.65;
      }
      repelFromOpenCorridors(tx, ty, tz, coarseNX[v], coarseNY[v], coarseNZ[v]);
      tx = repelOut[0];
      ty = repelOut[1];
      tz = repelOut[2];
      const orig = complex.vertices[v].pos;
      const dx = tx - orig[0];
      const dy = ty - orig[1];
      const dz = tz - orig[2];
      const d = Math.hypot(dx, dy, dz);
      const cap = deg === 2 ? maxDeg2Drift : deg >= 3 ? maxJuncDrift : maxTipDrift;
      if (d > cap && d > 1e-9) {
        const s = cap / d;
        tx = orig[0] + dx * s;
        ty = orig[1] + dy * s;
        tz = orig[2] + dz * s;
        repelFromOpenCorridors(tx, ty, tz, coarseNX[v], coarseNY[v], coarseNZ[v]);
        tx = repelOut[0];
        ty = repelOut[1];
        tz = repelOut[2];
      }
      let accepted = false;
      let alpha = 1;
      for (let attempt = 0; attempt < 4; attempt++) {
        let cx = curX + (tx - curX) * alpha;
        let cy = curY + (ty - curY) * alpha;
        let cz = curZ + (tz - curZ) * alpha;
        repelFromOpenCorridors(cx, cy, cz, coarseNX[v], coarseNY[v], coarseNZ[v]);
        shape.project(repelOut[0], repelOut[1], repelOut[2], proj);
        if (incidentEdgesClear(v, proj[0], proj[1], proj[2], proj[3], proj[4], proj[5])) {
          coarseX[v] = proj[0];
          coarseY[v] = proj[1];
          coarseZ[v] = proj[2];
          coarseNX[v] = proj[3];
          coarseNY[v] = proj[4];
          coarseNZ[v] = proj[5];
          accepted = true;
          break;
        }
        alpha *= 0.45;
      }
      if (!accepted) {
        repelFromOpenCorridors(curX, curY, curZ, coarseNX[v], coarseNY[v], coarseNZ[v]);
        shape.project(repelOut[0], repelOut[1], repelOut[2], proj);
        coarseX[v] = proj[0];
        coarseY[v] = proj[1];
        coarseZ[v] = proj[2];
        coarseNX[v] = proj[3];
        coarseNY[v] = proj[4];
        coarseNZ[v] = proj[5];
      }
    }
  }
  for (let v = 0; v < vCount; v++) {
    if (closedAdj[v].length === 0) continue;
    const cv = complex.vertices[v];
    cv.pos[0] = coarseX[v];
    cv.pos[1] = coarseY[v];
    cv.pos[2] = coarseZ[v];
    cv.normal[0] = coarseNX[v];
    cv.normal[1] = coarseNY[v];
    cv.normal[2] = coarseNZ[v];
  }
  for (let c = 0; c < cellCount; c++) {
    const cell = complex.cells[c];
    cell.center = [pHubX[c], pHubY[c], pHubZ[c]];
    cell.normal = [pHubNX[c], pHubNY[c], pHubNZ[c]];
  }
  for (let g = 0; g < openGateEdges.length; g++) {
    const og = openGateEdges[g];
    complex.edges[og.edgeId].initGate = [og.gx, og.gy, og.gz, og.gnx, og.gny, og.gnz];
  }
  const visitedEdge = new Uint8Array(closedEdges.length);
  const chains = [];
  for (let u = 0; u < vCount; u++) {
    if (closedAdj[u].length === 0 || closedAdj[u].length === 2) continue;
    for (const step of closedAdj[u]) {
      if (visitedEdge[step.cId]) continue;
      visitedEdge[step.cId] = 1;
      const verts = [u, step.to];
      let curr = step.to;
      while (closedAdj[curr].length === 2 && curr !== u) {
        const [e0, e1] = closedAdj[curr];
        const nextStep = !visitedEdge[e0.cId] ? e0 : !visitedEdge[e1.cId] ? e1 : null;
        if (!nextStep) break;
        visitedEdge[nextStep.cId] = 1;
        verts.push(nextStep.to);
        curr = nextStep.to;
      }
      chains.push({ verts, periodic: false });
    }
  }
  for (let cId = 0; cId < closedEdges.length; cId++) {
    if (visitedEdge[cId]) continue;
    const startE = closedEdges[cId];
    visitedEdge[cId] = 1;
    const verts = [startE.v0, startE.v1];
    let curr = startE.v1;
    while (curr !== startE.v0) {
      const adj = closedAdj[curr];
      let nextStep = null;
      for (const st of adj) {
        if (!visitedEdge[st.cId]) {
          nextStep = st;
          break;
        }
      }
      if (!nextStep) break;
      visitedEdge[nextStep.cId] = 1;
      if (nextStep.to === startE.v0) break;
      verts.push(nextStep.to);
      curr = nextStep.to;
    }
    if (verts.length >= 3) {
      chains.push({ verts, periodic: true });
    }
  }
  for (const chain of chains) {
    if (chain.periodic || chain.verts.length < 3) continue;
    const cv = chain.verts;
    const nV = cv.length;
    let i0 = 0;
    while (i0 < nV - 2) {
      let snapped = false;
      for (let i1 = nV - 1; i1 >= i0 + 2; i1--) {
        const va = cv[i0];
        const vb = cv[i1];
        if (coarseNX[va] * coarseNX[vb] + coarseNY[va] * coarseNY[vb] + coarseNZ[va] * coarseNZ[vb] < 0.86) continue;
        const ax = coarseX[va];
        const ay = coarseY[va];
        const az = coarseZ[va];
        const bx = coarseX[vb];
        const by = coarseY[vb];
        const bz = coarseZ[vb];
        const chordLen = Math.hypot(bx - ax, by - ay, bz - az);
        if (chordLen < 1e-5) continue;
        const spanCount = i1 - i0;
        const cumArc = new Float64Array(spanCount + 1);
        for (let s = 1; s <= spanCount; s++) {
          const u0 = cv[i0 + s - 1];
          const u1 = cv[i0 + s];
          cumArc[s] = cumArc[s - 1] + Math.hypot(coarseX[u1] - coarseX[u0], coarseY[u1] - coarseY[u0], coarseZ[u1] - coarseZ[u0]);
        }
        const totalArc = cumArc[spanCount];
        if (totalArc > chordLen * 1.08) continue;
        const maxAllowedPerp = Math.min(avgInradius * 0.48, chordLen * 0.11);
        let withinTol = true;
        for (let s = 1; s < spanCount; s++) {
          const u = totalArc > 1e-8 ? cumArc[s] / totalArc : s / spanCount;
          shape.project(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u, edgeProj);
          const vm = cv[i0 + s];
          const perp = Math.hypot(coarseX[vm] - edgeProj[0], coarseY[vm] - edgeProj[1], coarseZ[vm] - edgeProj[2]);
          if (perp > maxAllowedPerp) {
            withinTol = false;
            break;
          }
        }
        if (!withinTol) continue;
        const samples = Math.max(4, Math.ceil(chordLen / 0.028));
        let clear = true;
        for (let s = 1; s < samples; s++) {
          const u = s / samples;
          shape.project(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u, edgeProj);
          if (!pointClearOfOpenCorridors(edgeProj[0], edgeProj[1], edgeProj[2], edgeProj[3], edgeProj[4], edgeProj[5], 0.9)) {
            clear = false;
            break;
          }
        }
        if (!clear) continue;
        for (let s = 1; s < spanCount; s++) {
          const u = totalArc > 1e-8 ? cumArc[s] / totalArc : s / spanCount;
          shape.project(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u, edgeProj);
          const vm = cv[i0 + s];
          coarseX[vm] = edgeProj[0];
          coarseY[vm] = edgeProj[1];
          coarseZ[vm] = edgeProj[2];
          coarseNX[vm] = edgeProj[3];
          coarseNY[vm] = edgeProj[4];
          coarseNZ[vm] = edgeProj[5];
          const cvObj = complex.vertices[vm];
          cvObj.pos[0] = edgeProj[0];
          cvObj.pos[1] = edgeProj[1];
          cvObj.pos[2] = edgeProj[2];
          cvObj.normal[0] = edgeProj[3];
          cvObj.normal[1] = edgeProj[4];
          cvObj.normal[2] = edgeProj[5];
        }
        i0 = i1;
        snapped = true;
        break;
      }
      if (!snapped) i0++;
    }
  }
  const simplifyTol = lowDetail ? 22e-4 : 55e-5;
  const maxTurnCos = Math.cos(lowDetail ? 0.16 : 0.085);
  function rdpSelect(pts, i0, i1, keepMask) {
    if (i1 <= i0 + 1) return;
    const a = pts[i0];
    const b = pts[i1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abz = b.z - a.z;
    const abLenSq = abx * abx + aby * aby + abz * abz;
    let maxDist = -1;
    let splitIdx = -1;
    for (let k = i0 + 1; k < i1; k++) {
      const p = pts[k];
      let d;
      if (abLenSq > 1e-12) {
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / abLenSq));
        d = Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t), p.z - (a.z + abz * t));
      } else {
        d = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z);
      }
      if (d > maxDist) {
        maxDist = d;
        splitIdx = k;
      }
    }
    let angleNeedsSplit = false;
    const mid = splitIdx > i0 ? splitIdx : i0 + i1 >> 1;
    const pm = pts[mid];
    const d1x = pm.x - a.x;
    const d1y = pm.y - a.y;
    const d1z = pm.z - a.z;
    const d2x = b.x - pm.x;
    const d2y = b.y - pm.y;
    const d2z = b.z - pm.z;
    const l1 = Math.hypot(d1x, d1y, d1z);
    const l2 = Math.hypot(d2x, d2y, d2z);
    if (l1 > 1e-6 && l2 > 1e-6) {
      const cosTurn = (d1x * d2x + d1y * d2y + d1z * d2z) / (l1 * l2);
      if (cosTurn < maxTurnCos) angleNeedsSplit = true;
    }
    if ((maxDist > simplifyTol || angleNeedsSplit) && mid > i0 && mid < i1) {
      keepMask[mid] = 1;
      rdpSelect(pts, i0, mid, keepMask);
      rdpSelect(pts, mid, i1, keepMask);
    }
  }
  const wallNodes = [];
  const wallSegments = [];
  const anchorNodeMap = new Int32Array(vCount).fill(-1);
  function getAnchorWallNode(v) {
    let idx = anchorNodeMap[v];
    if (idx >= 0) return idx;
    idx = wallNodes.length;
    wallNodes.push({
      pos: [coarseX[v], coarseY[v], coarseZ[v]],
      normal: [coarseNX[v], coarseNY[v], coarseNZ[v]],
      arc: 0,
      incidents: []
    });
    anchorNodeMap[v] = idx;
    return idx;
  }
  function addWallSegment(n0, n1) {
    if (n0 === n1) return;
    const segIdx = wallSegments.length;
    wallSegments.push({ n0, n1 });
    wallNodes[n0].incidents.push({ segIdx, end: 0, other: n1 });
    wallNodes[n1].incidents.push({ segIdx, end: 1, other: n0 });
  }
  const filletStep = lowDetail ? 0.042 : Math.min(0.036, Math.max(0.016, avgInradius * 0.38));
  for (const chain of chains) {
    const { verts, periodic } = chain;
    const segCount = periodic ? verts.length : verts.length - 1;
    let pts = [];
    for (let s = 0; s < segCount; s++) {
      const va = verts[s];
      const vb = verts[(s + 1) % verts.length];
      const ax = coarseX[va];
      const ay = coarseY[va];
      const az = coarseZ[va];
      const anx = coarseNX[va];
      const any = coarseNY[va];
      const anz = coarseNZ[va];
      const bx = coarseX[vb];
      const by = coarseY[vb];
      const bz = coarseZ[vb];
      const bnx = coarseNX[vb];
      const bny = coarseNY[vb];
      const bnz = coarseNZ[vb];
      const len = Math.hypot(bx - ax, by - ay, bz - az);
      const sub = Math.max(1, Math.ceil(len / filletStep));
      const limit = !periodic && s === segCount - 1 ? sub : sub - 1;
      for (let k = 0; k <= limit; k++) {
        const t = k / sub;
        pts.push({
          x: ax + (bx - ax) * t,
          y: ay + (by - ay) * t,
          z: az + (bz - az) * t,
          nx: anx + (bnx - anx) * t,
          ny: any + (bny - any) * t,
          nz: anz + (bnz - anz) * t
        });
      }
    }
    const chaikinPasses = periodic || pts.length >= 3 ? lowDetail ? 2 : 3 : 0;
    for (let ch = 0; ch < chaikinPasses; ch++) {
      const len = pts.length;
      if (periodic) {
        const nextPts = new Array(len * 2);
        for (let i = 0; i < len; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % len];
          nextPts[i * 2] = {
            x: a.x * 0.75 + b.x * 0.25,
            y: a.y * 0.75 + b.y * 0.25,
            z: a.z * 0.75 + b.z * 0.25,
            nx: a.nx * 0.75 + b.nx * 0.25,
            ny: a.ny * 0.75 + b.ny * 0.25,
            nz: a.nz * 0.75 + b.nz * 0.25
          };
          nextPts[i * 2 + 1] = {
            x: a.x * 0.25 + b.x * 0.75,
            y: a.y * 0.25 + b.y * 0.75,
            z: a.z * 0.25 + b.z * 0.75,
            nx: a.nx * 0.25 + b.nx * 0.75,
            ny: a.ny * 0.25 + b.ny * 0.75,
            nz: a.nz * 0.25 + b.nz * 0.75
          };
        }
        pts = nextPts;
      } else {
        const nextPts = [pts[0]];
        for (let i = 0; i < len - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          if (i > 0) {
            nextPts.push({
              x: a.x * 0.75 + b.x * 0.25,
              y: a.y * 0.75 + b.y * 0.25,
              z: a.z * 0.75 + b.z * 0.25,
              nx: a.nx * 0.75 + b.nx * 0.25,
              ny: a.ny * 0.75 + b.ny * 0.25,
              nz: a.nz * 0.75 + b.nz * 0.25
            });
          } else {
            nextPts.push({
              x: a.x * 0.5 + b.x * 0.5,
              y: a.y * 0.5 + b.y * 0.5,
              z: a.z * 0.5 + b.z * 0.5,
              nx: a.nx * 0.5 + b.nx * 0.5,
              ny: a.ny * 0.5 + b.ny * 0.5,
              nz: a.nz * 0.5 + b.nz * 0.5
            });
          }
          if (i < len - 2) {
            nextPts.push({
              x: a.x * 0.25 + b.x * 0.75,
              y: a.y * 0.25 + b.y * 0.75,
              z: a.z * 0.25 + b.z * 0.75,
              nx: a.nx * 0.25 + b.nx * 0.75,
              ny: a.ny * 0.25 + b.ny * 0.75,
              nz: a.nz * 0.25 + b.nz * 0.75
            });
          } else {
            nextPts.push({
              x: a.x * 0.5 + b.x * 0.5,
              y: a.y * 0.5 + b.y * 0.5,
              z: a.z * 0.5 + b.z * 0.5,
              nx: a.nx * 0.5 + b.nx * 0.5,
              ny: a.ny * 0.5 + b.ny * 0.5,
              nz: a.nz * 0.5 + b.nz * 0.5
            });
          }
        }
        nextPts.push(pts[len - 1]);
        pts = nextPts;
      }
    }
    const m = pts.length;
    if (m < 2) continue;
    const iStart = periodic ? 0 : 1;
    const iEnd = periodic ? m : m - 1;
    for (let i = 0; i < m; i++) {
      const p = pts[i];
      shape.project(p.x, p.y, p.z, proj);
      p.x = proj[0];
      p.y = proj[1];
      p.z = proj[2];
      p.nx = proj[3];
      p.ny = proj[4];
      p.nz = proj[5];
    }
    for (let i = iStart; i < iEnd; i++) {
      const p = pts[i];
      repelFromOpenCorridors(p.x, p.y, p.z, p.nx, p.ny, p.nz);
      if (repelOut[0] !== p.x || repelOut[1] !== p.y || repelOut[2] !== p.z) {
        shape.project(repelOut[0], repelOut[1], repelOut[2], proj);
        p.x = proj[0];
        p.y = proj[1];
        p.z = proj[2];
        p.nx = proj[3];
        p.ny = proj[4];
        p.nz = proj[5];
      }
    }
    if (periodic) {
      if (m < 3) continue;
      const closedPts = pts.concat([pts[0]]);
      const keep = new Uint8Array(closedPts.length);
      const q1 = Math.max(1, Math.floor(m / 3));
      const q2 = Math.max(q1 + 1, Math.floor(m * 2 / 3));
      keep[0] = 1;
      keep[q1] = 1;
      keep[q2] = 1;
      keep[m] = 1;
      rdpSelect(closedPts, 0, q1, keep);
      rdpSelect(closedPts, q1, q2, keep);
      rdpSelect(closedPts, q2, m, keep);
      const loopNodes = [];
      const firstPt = pts[0];
      for (let i = 0; i < m; i++) {
        if (!keep[i]) continue;
        const p = pts[i];
        if (loopNodes.length > 0) {
          const prevN = wallNodes[loopNodes[loopNodes.length - 1]].pos;
          if (Math.hypot(p.x - prevN[0], p.y - prevN[1], p.z - prevN[2]) < 0.011) continue;
          if (Math.hypot(p.x - firstPt.x, p.y - firstPt.y, p.z - firstPt.z) < 0.011) continue;
        }
        const nIdx = wallNodes.length;
        wallNodes.push({
          pos: [p.x, p.y, p.z],
          normal: [p.nx, p.ny, p.nz],
          arc: 0,
          incidents: []
        });
        loopNodes.push(nIdx);
      }
      if (loopNodes.length >= 3) {
        for (let k = 0; k < loopNodes.length; k++) {
          addWallSegment(loopNodes[k], loopNodes[(k + 1) % loopNodes.length]);
        }
      }
    } else {
      const keep = new Uint8Array(m);
      keep[0] = 1;
      keep[m - 1] = 1;
      rdpSelect(pts, 0, m - 1, keep);
      const startNode = getAnchorWallNode(verts[0]);
      const endNode = getAnchorWallNode(verts[verts.length - 1]);
      const endPos = wallNodes[endNode].pos;
      let prevNode = startNode;
      for (let i = 1; i < m - 1; i++) {
        if (!keep[i]) continue;
        const p = pts[i];
        const prevPos = wallNodes[prevNode].pos;
        if (Math.hypot(p.x - prevPos[0], p.y - prevPos[1], p.z - prevPos[2]) < 0.011) continue;
        if (Math.hypot(p.x - endPos[0], p.y - endPos[1], p.z - endPos[2]) < 0.011) continue;
        const nIdx = wallNodes.length;
        wallNodes.push({
          pos: [p.x, p.y, p.z],
          normal: [p.nx, p.ny, p.nz],
          arc: 0,
          incidents: []
        });
        addWallSegment(prevNode, nIdx);
        prevNode = nIdx;
      }
      addWallSegment(prevNode, endNode);
    }
  }
  return packWallCapsuleGrid(wallNodes, wallSegments, avgInradius);
}
function computePassageClearanceAndHubs(shape, complex, openEdgeSet, capsuleData, gridOffsets, gridItems, rLift, avgInradius) {
  const proj = new Float64Array(6);
  const outPush = [0, 0, 0];
  function evalWallDist(px, py, pz, nx, ny, nz, lift) {
    const lx = px + nx * lift;
    const ly = py + ny * lift;
    const lz = pz + nz * lift;
    const cellIdx = gridCellAt(px, py, pz);
    const startIdx = gridOffsets[cellIdx];
    const endIdx = gridOffsets[cellIdx + 1];
    let bestDist = 0.36;
    let bestDx = 0;
    let bestDy = 0;
    let bestDz = 0;
    for (let i = startIdx; i < endIdx; i++) {
      const base = gridItems[i] * 12;
      const ax = capsuleData[base] + capsuleData[base + 3] * lift;
      const ay = capsuleData[base + 1] + capsuleData[base + 4] * lift;
      const az = capsuleData[base + 2] + capsuleData[base + 5] * lift;
      const bx = capsuleData[base + 6] + capsuleData[base + 9] * lift;
      const by = capsuleData[base + 7] + capsuleData[base + 10] * lift;
      const bz = capsuleData[base + 8] + capsuleData[base + 11] * lift;
      const ex = bx - ax;
      const ey = by - ay;
      const ez = bz - az;
      const eLenSq = ex * ex + ey * ey + ez * ez;
      const t = eLenSq > 1e-12 ? Math.max(0, Math.min(1, ((lx - ax) * ex + (ly - ay) * ey + (lz - az) * ez) / eLenSq)) : 0;
      const cnx = capsuleData[base + 3] + (capsuleData[base + 9] - capsuleData[base + 3]) * t;
      const cny = capsuleData[base + 4] + (capsuleData[base + 10] - capsuleData[base + 4]) * t;
      const cnz = capsuleData[base + 5] + (capsuleData[base + 11] - capsuleData[base + 5]) * t;
      if (cnx * nx + cny * ny + cnz * nz < -0.28) continue;
      let rx = lx - (ax + ex * t);
      let ry = ly - (ay + ey * t);
      let rz = lz - (az + ez * t);
      const nDot = rx * nx + ry * ny + rz * nz;
      rx -= nx * nDot;
      ry -= ny * nDot;
      rz -= nz * nDot;
      const d = Math.hypot(rx, ry, rz);
      if (Math.abs(nDot) > 0.022 + d * 0.95) continue;
      if (d < bestDist) {
        bestDist = d;
        if (d > 1e-8) {
          bestDx = rx / d;
          bestDy = ry / d;
          bestDz = rz / d;
        }
      }
    }
    outPush[0] = bestDx;
    outPush[1] = bestDy;
    outPush[2] = bestDz;
    return bestDist;
  }
  const cellCount = complex.cells.length;
  const hubs = complex.cells.map((c) => ({
    x: c.center[0],
    y: c.center[1],
    z: c.center[2],
    nx: c.normal[0],
    ny: c.normal[1],
    nz: c.normal[2],
    origX: c.center[0],
    origY: c.center[1],
    origZ: c.center[2],
    inradius: c.inradius,
    maxShift: c.inradius * 0.82
  }));
  const passages = [];
  for (const edgeId of openEdgeSet) {
    const e = complex.edges[edgeId];
    if (e.c0 < 0 || e.c1 < 0) continue;
    const va = complex.vertices[e.v0].pos;
    const vb = complex.vertices[e.v1].pos;
    let gx, gy, gz, gnx, gny, gnz;
    if (e.initGate) {
      [gx, gy, gz, gnx, gny, gnz] = e.initGate;
    } else {
      shape.project(
        (va[0] + vb[0]) * 0.5,
        (va[1] + vb[1]) * 0.5,
        (va[2] + vb[2]) * 0.5,
        proj
      );
      gx = proj[0];
      gy = proj[1];
      gz = proj[2];
      gnx = proj[3];
      gny = proj[4];
      gnz = proj[5];
    }
    const h0 = hubs[e.c0];
    const h1 = hubs[e.c1];
    shape.project((h0.x + gx) * 0.5, (h0.y + gy) * 0.5, (h0.z + gz) * 0.5, proj);
    const q0 = { x: proj[0], y: proj[1], z: proj[2], nx: proj[3], ny: proj[4], nz: proj[5] };
    shape.project((h1.x + gx) * 0.5, (h1.y + gy) * 0.5, (h1.z + gz) * 0.5, proj);
    const q1 = { x: proj[0], y: proj[1], z: proj[2], nx: proj[3], ny: proj[4], nz: proj[5] };
    passages.push({
      edgeId,
      c0: e.c0,
      c1: e.c1,
      va,
      vb,
      tGate: 0.5,
      gx,
      gy,
      gz,
      gnx,
      gny,
      gnz,
      q0,
      q1
    });
  }
  for (let iter = 0; iter < 16; iter++) {
    const decay = Math.pow(0.8, iter);
    for (let c = 0; c < cellCount; c++) {
      const h = hubs[c];
      const curD = evalWallDist(h.x, h.y, h.z, h.nx, h.ny, h.nz, rLift);
      const px = outPush[0];
      const py = outPush[1];
      const pz = outPush[2];
      const hStep = Math.min(curD * 0.45, h.inradius * 0.18) * decay;
      if (hStep < 1e-4) continue;
      let nx = h.x + px * hStep;
      let ny = h.y + py * hStep;
      let nz = h.z + pz * hStep;
      const dx = nx - h.origX;
      const dy = ny - h.origY;
      const dz = nz - h.origZ;
      const d = Math.hypot(dx, dy, dz);
      if (d > h.maxShift && d > 1e-8) {
        const s = h.maxShift / d;
        nx = h.origX + dx * s;
        ny = h.origY + dy * s;
        nz = h.origZ + dz * s;
      }
      shape.project(nx, ny, nz, proj);
      const nextD = evalWallDist(proj[0], proj[1], proj[2], proj[3], proj[4], proj[5], rLift);
      if (nextD > curD) {
        h.x = proj[0];
        h.y = proj[1];
        h.z = proj[2];
        h.nx = proj[3];
        h.ny = proj[4];
        h.nz = proj[5];
      }
    }
    for (let i = 0; i < passages.length; i++) {
      const p = passages[i];
      const curGD = evalWallDist(p.gx, p.gy, p.gz, p.gnx, p.gny, p.gnz, rLift);
      const ex = p.vb[0] - p.va[0];
      const ey = p.vb[1] - p.va[1];
      const ez = p.vb[2] - p.va[2];
      const eLen = Math.hypot(ex, ey, ez) || 1;
      const gStep = Math.min(curGD * 0.44, Math.max(eLen, avgInradius) * 0.18) * decay;
      if (gStep > 1e-4) {
        const midX = (p.va[0] + p.vb[0]) * 0.5;
        const midY = (p.va[1] + p.vb[1]) * 0.5;
        const midZ = (p.va[2] + p.vb[2]) * 0.5;
        let ngx = p.gx + outPush[0] * gStep;
        let ngy = p.gy + outPush[1] * gStep;
        let ngz = p.gz + outPush[2] * gStep;
        const maxGShift = Math.max(eLen * 0.85, avgInradius * 1.15);
        const dg = Math.hypot(ngx - midX, ngy - midY, ngz - midZ);
        if (dg > maxGShift && dg > 1e-8) {
          const s = maxGShift / dg;
          ngx = midX + (ngx - midX) * s;
          ngy = midY + (ngy - midY) * s;
          ngz = midZ + (ngz - midZ) * s;
        }
        shape.project(ngx, ngy, ngz, proj);
        const nextGD = evalWallDist(proj[0], proj[1], proj[2], proj[3], proj[4], proj[5], rLift);
        if (nextGD > curGD) {
          p.gx = proj[0];
          p.gy = proj[1];
          p.gz = proj[2];
          p.gnx = proj[3];
          p.gny = proj[4];
          p.gnz = proj[5];
        }
      }
      const h0 = hubs[p.c0];
      shape.project((h0.x + p.gx) * 0.5, (h0.y + p.gy) * 0.5, (h0.z + p.gz) * 0.5, proj);
      const m0x = proj[0];
      const m0y = proj[1];
      const m0z = proj[2];
      const curQ0 = evalWallDist(p.q0.x, p.q0.y, p.q0.z, p.q0.nx, p.q0.ny, p.q0.nz, rLift);
      const q0Step = Math.min(curQ0 * 0.42, h0.inradius * 0.16) * decay;
      const c0x = p.q0.x * 0.78 + m0x * 0.22 + outPush[0] * q0Step;
      const c0y = p.q0.y * 0.78 + m0y * 0.22 + outPush[1] * q0Step;
      const c0z = p.q0.z * 0.78 + m0z * 0.22 + outPush[2] * q0Step;
      shape.project(c0x, c0y, c0z, proj);
      if (evalWallDist(proj[0], proj[1], proj[2], proj[3], proj[4], proj[5], rLift) > curQ0) {
        p.q0.x = proj[0];
        p.q0.y = proj[1];
        p.q0.z = proj[2];
        p.q0.nx = proj[3];
        p.q0.ny = proj[4];
        p.q0.nz = proj[5];
      }
      const h1 = hubs[p.c1];
      shape.project((h1.x + p.gx) * 0.5, (h1.y + p.gy) * 0.5, (h1.z + p.gz) * 0.5, proj);
      const m1x = proj[0];
      const m1y = proj[1];
      const m1z = proj[2];
      const curQ1 = evalWallDist(p.q1.x, p.q1.y, p.q1.z, p.q1.nx, p.q1.ny, p.q1.nz, rLift);
      const q1Step = Math.min(curQ1 * 0.42, h1.inradius * 0.16) * decay;
      const c1x = p.q1.x * 0.78 + m1x * 0.22 + outPush[0] * q1Step;
      const c1y = p.q1.y * 0.78 + m1y * 0.22 + outPush[1] * q1Step;
      const c1z = p.q1.z * 0.78 + m1z * 0.22 + outPush[2] * q1Step;
      shape.project(c1x, c1y, c1z, proj);
      if (evalWallDist(proj[0], proj[1], proj[2], proj[3], proj[4], proj[5], rLift) > curQ1) {
        p.q1.x = proj[0];
        p.q1.y = proj[1];
        p.q1.z = proj[2];
        p.q1.nx = proj[3];
        p.q1.ny = proj[4];
        p.q1.nz = proj[5];
      }
    }
  }
  for (let c = 0; c < cellCount; c++) {
    const h = hubs[c];
    shape.project(h.x, h.y, h.z, proj);
    h.x = proj[0];
    h.y = proj[1];
    h.z = proj[2];
    h.nx = proj[3];
    h.ny = proj[4];
    h.nz = proj[5];
  }
  for (let i = 0; i < passages.length; i++) {
    const p = passages[i];
    shape.project(p.gx, p.gy, p.gz, proj);
    p.gx = proj[0];
    p.gy = proj[1];
    p.gz = proj[2];
    p.gnx = proj[3];
    p.gny = proj[4];
    p.gnz = proj[5];
    shape.project(p.q0.x, p.q0.y, p.q0.z, proj);
    p.q0.x = proj[0];
    p.q0.y = proj[1];
    p.q0.z = proj[2];
    p.q0.nx = proj[3];
    p.q0.ny = proj[4];
    p.q0.nz = proj[5];
    shape.project(p.q1.x, p.q1.y, p.q1.z, proj);
    p.q1.x = proj[0];
    p.q1.y = proj[1];
    p.q1.z = proj[2];
    p.q1.nx = proj[3];
    p.q1.ny = proj[4];
    p.q1.nz = proj[5];
  }
  function measureMinHalfSpan(lift, startId = -1, goalId = -1) {
    const stepSize = Math.max(5e-3, Math.min(0.012, lift * 0.28));
    function segMinSpan(ax, ay, az, bx, by, bz) {
      let sMin = Infinity;
      const segLen = Math.hypot(bx - ax, by - ay, bz - az);
      const steps = Math.max(2, Math.ceil(segLen / stepSize));
      const halfStepMargin = segLen / steps * 0.5;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        shape.project(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t, proj);
        const d = evalWallDist(proj[0], proj[1], proj[2], proj[3], proj[4], proj[5], lift) - halfStepMargin;
        if (d < sMin) sMin = d;
      }
      return sMin;
    }
    for (let i = 0; i < passages.length; i++) {
      const p = passages[i];
      const h0 = hubs[p.c0];
      const h1 = hubs[p.c1];
      p.halfSpan = Math.min(
        segMinSpan(h0.x, h0.y, h0.z, p.q0.x, p.q0.y, p.q0.z),
        segMinSpan(p.q0.x, p.q0.y, p.q0.z, p.gx, p.gy, p.gz),
        segMinSpan(p.gx, p.gy, p.gz, p.q1.x, p.q1.y, p.q1.z),
        segMinSpan(p.q1.x, p.q1.y, p.q1.z, h1.x, h1.y, h1.z)
      );
    }
    const sorted = passages.slice().sort((a, b) => b.halfSpan - a.halfSpan);
    const parent = new Int32Array(cellCount);
    const compMajor = new Int32Array(cellCount);
    let totalMajor = 0;
    for (let c = 0; c < cellCount; c++) {
      parent[c] = c;
      if (!complex.cells[c].isChamfer && hubs[c].inradius >= avgInradius * 0.52) {
        compMajor[c] = 1;
        totalMajor++;
      }
    }
    if (totalMajor < 2) {
      totalMajor = cellCount;
      compMajor.fill(1);
    }
    const find = (x) => {
      let r = x;
      while (parent[r] !== r) r = parent[r];
      while (x !== r) {
        const nxt = parent[x];
        parent[x] = r;
        x = nxt;
      }
      return r;
    };
    const targetMajor = Math.max(2, Math.ceil(totalMajor * 0.9));
    const fallbackMajor = Math.max(2, Math.ceil(totalMajor * 0.7));
    let fallbackBottleneck = -1;
    const needSG = startId >= 0 && goalId >= 0 && startId !== goalId;
    let sgDone = !needSG;
    let majorDone = false;
    let sgBottleneck = sorted.length > 0 ? sorted[0].halfSpan : 0.04;
    let majorBottleneck = sgBottleneck;
    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      const ra = find(p.c0);
      const rb = find(p.c1);
      if (ra !== rb) {
        parent[rb] = ra;
        compMajor[ra] += compMajor[rb];
        if (fallbackBottleneck < 0 && compMajor[ra] >= fallbackMajor) fallbackBottleneck = p.halfSpan;
        if (!majorDone && compMajor[ra] >= targetMajor) {
          majorBottleneck = p.halfSpan;
          majorDone = true;
        }
        if (!sgDone && find(startId) === find(goalId)) {
          sgBottleneck = p.halfSpan;
          sgDone = true;
        }
        if (majorDone && sgDone) break;
      }
    }
    if (fallbackBottleneck > 0 && majorBottleneck < fallbackBottleneck * 0.6) majorBottleneck = fallbackBottleneck * 0.6;
    return needSG ? Math.min(majorBottleneck, sgBottleneck) : majorBottleneck;
  }
  function measureHubClearance(lift) {
    const hubClearance = new Float64Array(cellCount);
    for (let c = 0; c < cellCount; c++) {
      const h = hubs[c];
      hubClearance[c] = evalWallDist(h.x, h.y, h.z, h.nx, h.ny, h.nz, lift);
    }
    return hubClearance;
  }
  return { hubs, passages, measureMinHalfSpan, measureHubClearance, evalWallDist, outPush };
}
function buildSmoothSolutionSpline(rawWaypoints, shape, clearanceInfo, safeClearance) {
  if (rawWaypoints.length < 2) return rawWaypoints;
  const proj = new Float64Array(6);
  const { evalWallDist, outPush } = clearanceInfo;
  let pts = [];
  for (let i = 0; i < rawWaypoints.length - 1; i++) {
    const a = rawWaypoints[i];
    const b = rawWaypoints[i + 1];
    const segLen = dist3(a, b);
    const steps = Math.max(2, Math.ceil(segLen / 0.018));
    const limit = i === rawWaypoints.length - 2 ? steps : steps - 1;
    for (let s = 0; s <= limit; s++) {
      const t = s / steps;
      shape.project(
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
        proj
      );
      pts.push({
        x: proj[0],
        y: proj[1],
        z: proj[2],
        nx: proj[3],
        ny: proj[4],
        nz: proj[5]
      });
    }
  }
  const n = pts.length;
  const nextX = new Float64Array(n);
  const nextY = new Float64Array(n);
  const nextZ = new Float64Array(n);
  for (let iter = 0; iter < 28; iter++) {
    const smoothWeight = 0.46;
    for (let i = 1; i < n - 1; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const next = pts[i + 1];
      let px = curr.x * (1 - smoothWeight) + (prev.x + next.x) * 0.5 * smoothWeight;
      let py = curr.y * (1 - smoothWeight) + (prev.y + next.y) * 0.5 * smoothWeight;
      let pz = curr.z * (1 - smoothWeight) + (prev.z + next.z) * 0.5 * smoothWeight;
      const dWall = evalWallDist(px, py, pz, curr.nx, curr.ny, curr.nz, 0);
      if (dWall < safeClearance) {
        const push = safeClearance - dWall;
        px += outPush[0] * push;
        py += outPush[1] * push;
        pz += outPush[2] * push;
      }
      nextX[i] = px;
      nextY[i] = py;
      nextZ[i] = pz;
    }
    const doProject = (iter & 3) === 3 || iter === 27;
    for (let i = 1; i < n - 1; i++) {
      const p = pts[i];
      if (doProject) {
        shape.project(nextX[i], nextY[i], nextZ[i], proj);
        p.x = proj[0];
        p.y = proj[1];
        p.z = proj[2];
        p.nx = proj[3];
        p.ny = proj[4];
        p.nz = proj[5];
      } else {
        p.x = nextX[i];
        p.y = nextY[i];
        p.z = nextZ[i];
      }
    }
  }
  const refined = [[pts[0].x, pts[0].y, pts[0].z]];
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (i > 0) {
      shape.project(a.x * 0.75 + b.x * 0.25, a.y * 0.75 + b.y * 0.25, a.z * 0.75 + b.z * 0.25, proj);
      refined.push([proj[0], proj[1], proj[2]]);
    }
    if (i < n - 2) {
      shape.project(a.x * 0.25 + b.x * 0.75, a.y * 0.25 + b.y * 0.75, a.z * 0.25 + b.z * 0.75, proj);
      refined.push([proj[0], proj[1], proj[2]]);
    }
  }
  refined.push([pts[n - 1].x, pts[n - 1].y, pts[n - 1].z]);
  return refined;
}
function extrudeWallGeometry(wallNodes, wallSegments, wallHalfWidth, wallHeight, waveOrigin, lowDetail = false) {
  const segCorners = wallSegments.map(() => ({
    startLeft: null,
    startRight: null,
    endLeft: null,
    endRight: null
  }));
  const bevel = Math.min(wallHalfWidth * 0.38, wallHeight * 0.32);
  const footSink = 0.014;
  const profile = lowDetail ? [
    { r: 1.12, h: -footSink, nr: 0.92, nh: 0.38, top: 0, bevelMask: 0 },
    { r: 1.01, h: wallHeight * 0.09, nr: 0.99, nh: 0.14, top: 0, bevelMask: 0 },
    { r: 0.98, h: wallHeight - bevel, nr: 1, nh: 0.06, top: 0, bevelMask: 0.15 },
    { r: 0.84, h: wallHeight - bevel * 0.28, nr: 0.62, nh: 0.78, top: 0.52, bevelMask: 1 },
    { r: 0.58, h: wallHeight, nr: 0.14, nh: 0.99, top: 1, bevelMask: 0.35 }
  ] : [
    { r: 1.12, h: -footSink, nr: 0.92, nh: 0.38, top: 0, bevelMask: 0 },
    { r: 1.04, h: wallHeight * 0.06, nr: 0.97, nh: 0.24, top: 0, bevelMask: 0 },
    { r: 1, h: wallHeight * 0.16, nr: 1, nh: 0.08, top: 0, bevelMask: 0 },
    { r: 0.98, h: wallHeight - bevel, nr: 1, nh: 0.06, top: 0, bevelMask: 0.12 },
    { r: 0.91, h: wallHeight - bevel * 0.58, nr: 0.84, nh: 0.54, top: 0.24, bevelMask: 0.68 },
    { r: 0.78, h: wallHeight - bevel * 0.18, nr: 0.48, nh: 0.88, top: 0.68, bevelMask: 1 },
    { r: 0.58, h: wallHeight, nr: 0.12, nh: 0.99, top: 1, bevelMask: 0.35 }
  ];
  const ringLevels = profile.length;
  const positions = [];
  const normals = [];
  const surfNormals = [];
  const wallMeta = [];
  const wallShade = [];
  const indices = [];
  const maxWaveDist = 2.25;
  const sinkSpan = wallHeight + footSink + 8e-3;
  function emitVertex(basePos, surfNormal, offsetVec, levelObj) {
    const idx = positions.length / 3;
    const ox = offsetVec[0] * levelObj.r;
    const oy = offsetVec[1] * levelObj.r;
    const oz = offsetVec[2] * levelObj.r;
    const px = basePos[0] + ox + surfNormal[0] * levelObj.h;
    const py = basePos[1] + oy + surfNormal[1] * levelObj.h;
    const pz = basePos[2] + oz + surfNormal[2] * levelObj.h;
    positions.push(px, py, pz);
    surfNormals.push(surfNormal[0], surfNormal[1], surfNormal[2]);
    const outLen = Math.hypot(offsetVec[0], offsetVec[1], offsetVec[2]) || 1;
    const rx = offsetVec[0] / outLen;
    const ry = offsetVec[1] / outLen;
    const rz = offsetVec[2] / outLen;
    const nx = rx * levelObj.nr + surfNormal[0] * levelObj.nh;
    const ny = ry * levelObj.nr + surfNormal[1] * levelObj.nh;
    const nz = rz * levelObj.nr + surfNormal[2] * levelObj.nh;
    const nNorm = normalize32(nx, ny, nz);
    normals.push(nNorm[0], nNorm[1], nNorm[2]);
    const wave = Math.min(1, dist3(basePos, waveOrigin) / maxWaveDist);
    const heightFrac = Math.max(0, (levelObj.h + footSink) / (wallHeight + footSink));
    const vertexSink = Math.max(0, levelObj.h + footSink) + 0.012;
    wallMeta.push(heightFrac, wave, levelObj.top, vertexSink);
    wallShade.push(levelObj.bevelMask ?? 0, levelObj.r);
    return idx;
  }
  function emitProfileColumn(basePos, surfNormal, offsetVec) {
    const base = positions.length / 3;
    for (let l = 0; l < ringLevels; l++) {
      emitVertex(basePos, surfNormal, offsetVec, profile[l]);
    }
    return base;
  }
  function connectColumns(colA, colB) {
    for (let l = 0; l < ringLevels - 1; l++) {
      const a0 = colA + l;
      const a1 = colA + l + 1;
      const b0 = colB + l;
      const b1 = colB + l + 1;
      indices.push(a0, b0, b1, a0, b1, a1);
    }
  }
  for (let vIdx = 0; vIdx < wallNodes.length; vIdx++) {
    const node = wallNodes[vIdx];
    const deg = node.incidents.length;
    if (deg === 0) continue;
    const p = node.pos;
    const n = node.normal;
    const { u, v } = tangentFrame(n);
    for (const inc of node.incidents) {
      const q = wallNodes[inc.other].pos;
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const dz = q[2] - p[2];
      const dotN = dx * n[0] + dy * n[1] + dz * n[2];
      const tVec = normalize32(dx - n[0] * dotN, dy - n[1] * dotN, dz - n[2] * dotN);
      inc.dir = tVec;
      inc.edgeLen = Math.hypot(dx, dy, dz);
      inc.angle = Math.atan2(dot32(tVec, v), dot32(tVec, u));
    }
    node.incidents.sort((a, b) => a.angle - b.angle);
    const centerTopIdx = emitVertex(p, n, [0, 0, 0], { r: 0, h: wallHeight, nr: 0, nh: 1, top: 1 });
    if (deg === 1) {
      const inc = node.incidents[0];
      const tVec = inc.dir;
      const leftN = normalize32(...cross32(n, tVec));
      const rightN = [-leftN[0], -leftN[1], -leftN[2]];
      const leftOff = [leftN[0] * wallHalfWidth, leftN[1] * wallHalfWidth, leftN[2] * wallHalfWidth];
      const rightOff = [rightN[0] * wallHalfWidth, rightN[1] * wallHalfWidth, rightN[2] * wallHalfWidth];
      const capSteps = lowDetail ? 4 : 8;
      const capCols = [];
      for (let s = 0; s <= capSteps; s++) {
        const theta = Math.PI * 0.5 + s / capSteps * Math.PI;
        const ct = Math.cos(theta);
        const st = Math.sin(theta);
        const dir = [
          (tVec[0] * ct + leftN[0] * st) * wallHalfWidth,
          (tVec[1] * ct + leftN[1] * st) * wallHalfWidth,
          (tVec[2] * ct + leftN[2] * st) * wallHalfWidth
        ];
        capCols.push(emitProfileColumn(p, n, dir));
      }
      for (let s = 0; s < capSteps; s++) {
        connectColumns(capCols[s], capCols[s + 1]);
        indices.push(centerTopIdx, capCols[s] + ringLevels - 1, capCols[s + 1] + ringLevels - 1);
      }
      const leftCol = capCols[0];
      const rightCol = capCols[capSteps];
      if (inc.end === 0) {
        segCorners[inc.segIdx].startLeft = leftCol;
        segCorners[inc.segIdx].startRight = rightCol;
      } else {
        segCorners[inc.segIdx].endRight = leftCol;
        segCorners[inc.segIdx].endLeft = rightCol;
      }
      continue;
    }
    const sectorLeftCols = new Array(deg);
    const sectorRightCols = new Array(deg);
    for (let k = 0; k < deg; k++) {
      const curr = node.incidents[k];
      const next = node.incidents[(k + 1) % deg];
      let deltaAngle = next.angle - curr.angle;
      if (deltaAngle <= 0) deltaAngle += Math.PI * 2;
      const currLeft = normalize32(...cross32(n, curr.dir));
      const nextRight = [-cross32(n, next.dir)[0], -cross32(n, next.dir)[1], -cross32(n, next.dir)[2]];
      const nextRightNorm = normalize32(nextRight[0], nextRight[1], nextRight[2]);
      if (deltaAngle > Math.PI * 1.05) {
        const arcSteps = Math.max(
          lowDetail ? 2 : 5,
          Math.round((deltaAngle - Math.PI) / Math.PI * (lowDetail ? 4 : 8))
        );
        const arcCols = [];
        for (let s = 0; s <= arcSteps; s++) {
          const frac = s / arcSteps;
          const ang = curr.angle + Math.PI * 0.5 + frac * (deltaAngle - Math.PI);
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const off = [
            (u[0] * ca + v[0] * sa) * wallHalfWidth,
            (u[1] * ca + v[1] * sa) * wallHalfWidth,
            (u[2] * ca + v[2] * sa) * wallHalfWidth
          ];
          arcCols.push(emitProfileColumn(p, n, off));
        }
        for (let s = 0; s < arcSteps; s++) {
          connectColumns(arcCols[s], arcCols[s + 1]);
          indices.push(centerTopIdx, arcCols[s] + ringLevels - 1, arcCols[s + 1] + ringLevels - 1);
        }
        sectorLeftCols[k] = arcCols[0];
        sectorRightCols[(k + 1) % deg] = arcCols[arcSteps];
      } else {
        const halfA = deltaAngle * 0.5;
        const miterScale = Math.min(2.15, 1 / Math.max(0.32, Math.sin(halfA)));
        const midAng = curr.angle + halfA;
        const cm = Math.cos(midAng);
        const sm = Math.sin(midAng);
        const maxReach = Math.min(curr.edgeLen, next.edgeLen) * 0.46;
        const reach = Math.min(wallHalfWidth * miterScale, Math.max(wallHalfWidth, maxReach));
        const miterOff = [
          (u[0] * cm + v[0] * sm) * reach,
          (u[1] * cm + v[1] * sm) * reach,
          (u[2] * cm + v[2] * sm) * reach
        ];
        const col = emitProfileColumn(p, n, miterOff);
        sectorLeftCols[k] = col;
        sectorRightCols[(k + 1) % deg] = col;
      }
    }
    for (let k = 0; k < deg; k++) {
      const inc = node.incidents[k];
      const rCol = sectorRightCols[k];
      const lCol = sectorLeftCols[k];
      indices.push(centerTopIdx, rCol + ringLevels - 1, lCol + ringLevels - 1);
      if (inc.end === 0) {
        segCorners[inc.segIdx].startLeft = lCol;
        segCorners[inc.segIdx].startRight = rCol;
      } else {
        segCorners[inc.segIdx].endRight = lCol;
        segCorners[inc.segIdx].endLeft = rCol;
      }
    }
  }
  for (let s = 0; s < wallSegments.length; s++) {
    const sc = segCorners[s];
    if (sc.startLeft === null || sc.endLeft === null) continue;
    connectColumns(sc.startRight, sc.endRight);
    connectColumns(sc.endLeft, sc.startLeft);
    const srTop = sc.startRight + ringLevels - 1;
    const erTop = sc.endRight + ringLevels - 1;
    const elTop = sc.endLeft + ringLevels - 1;
    const slTop = sc.startLeft + ringLevels - 1;
    indices.push(srTop, erTop, elTop, srTop, elTop, slTop);
  }
  const wallGeometry = new BufferGeometry();
  wallGeometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  wallGeometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  wallGeometry.setAttribute("surfNormal", new BufferAttribute(new Float32Array(surfNormals), 3));
  wallGeometry.setAttribute("wallMeta", new BufferAttribute(new Float32Array(wallMeta), 4));
  wallGeometry.setAttribute("wallShade", new BufferAttribute(new Float32Array(wallShade), 2));
  wallGeometry.setIndex(new BufferAttribute(new Uint32Array(indices), 1));
  return wallGeometry;
}
function buildLabyrinth({
  shapeName,
  tiling,
  algorithm,
  density,
  wallStyle = "three-step",
  rand,
  lowDetail = false
}) {
  const shape = SHAPES[shapeName];
  let complex;
  if (tiling === "triangular") {
    complex = buildTriangularTiling(shapeName, density);
  } else if (tiling === "hexagonal") {
    complex = buildHexagonalTiling(shapeName, density);
  } else if (tiling === "octagonal") {
    complex = buildOctagonalTiling(shapeName, density, wallStyle);
  } else if (tiling === "masonry") {
    complex = buildMasonryTiling(shapeName, density);
  } else if (tiling === "voronoi") {
    complex = buildVoronoiTiling(shapeName, density, rand);
  } else {
    complex = buildPolyhedralTiling(shapeName, density);
  }
  let edgeLengthSum = 0;
  const sortedEdgeLens = complex.edges.map((e) => {
    edgeLengthSum += e.length;
    return e.length;
  }).sort((a, b) => a - b);
  const avgEdge = edgeLengthSum / Math.max(1, complex.edges.length);
  const medianEdge = sortedEdgeLens[Math.floor(sortedEdgeLens.length * 0.5)] ?? avgEdge;
  let inradiusSum = 0;
  let majorCellTotal = 0;
  for (const cell of complex.cells) {
    if (cell.isChamfer) continue;
    inradiusSum += cell.inradius;
    majorCellTotal++;
  }
  const avgInradius = inradiusSum / Math.max(1, majorCellTotal);
  const passableThreshold = Math.max(medianEdge * 0.78, MIN_WALL_HALF_WIDTH * 4.4);
  const passableEdgeMask = new Uint8Array(complex.edges.length);
  for (const cell of complex.cells) cell.sliver = !cell.isChamfer && cell.inradius < avgInradius * 0.4;
  const usable = (c) => c >= 0 && !complex.cells[c].isChamfer && !complex.cells[c].sliver;
  const isInner = (e) => usable(e.c0) && usable(e.c1);
  for (const edge of complex.edges) {
    passableEdgeMask[edge.id] = isInner(edge) && edge.length >= passableThreshold ? 1 : 0;
  }
  for (const cell of complex.cells) {
    if (cell.isChamfer || cell.sliver) continue;
    let widest = null;
    let hasGate = false;
    for (const edgeId of cell.edgeIds) {
      const e = complex.edges[edgeId];
      if (passableEdgeMask[edgeId]) hasGate = true;
      if (isInner(e) && (!widest || e.length > widest.length)) widest = e;
    }
    if (!hasGate && widest) passableEdgeMask[widest.id] = 1;
  }
  const openEdgeSet = generateMazePassages(complex, shape, algorithm, rand, passableEdgeMask);
  const vertIncidentEdges = Array.from({ length: complex.vertices.length }, () => []);
  for (const e of complex.edges) {
    vertIncidentEdges[e.v0].push(e.id);
    vertIncidentEdges[e.v1].push(e.id);
  }
  for (const cell of complex.cells) {
    if (!cell.isChamfer) continue;
    const ring = cell.ring;
    const k = ring.length;
    const cEdges = cell.edgeIds;
    if (cEdges.length !== k || k < 3) continue;
    const terms = [];
    for (let m = 0; m < k; m++) {
      const u = ring[m];
      let hasClosedSpoke = false;
      for (const eId of vertIncidentEdges[u]) {
        if (cEdges.includes(eId)) continue;
        if (!openEdgeSet.has(eId)) {
          hasClosedSpoke = true;
          break;
        }
      }
      if (hasClosedSpoke) terms.push(m);
    }
    if (terms.length <= 1) {
      for (let m = 0; m < k; m++) openEdgeSet.add(cEdges[m]);
    } else {
      let bestSteps = -1;
      let bestArcLen = -1;
      let bestStart = terms[0];
      for (let t = 0; t < terms.length; t++) {
        const tA = terms[t];
        const tB = terms[(t + 1) % terms.length];
        const steps = (tB - tA + k) % k || k;
        let arcLen = 0;
        for (let s = 0; s < steps; s++) arcLen += complex.edges[cEdges[(tA + s) % k]].length;
        if (steps > bestSteps || steps === bestSteps && arcLen > bestArcLen) {
          bestSteps = steps;
          bestArcLen = arcLen;
          bestStart = tA;
        }
      }
      for (let m = 0; m < k; m++) openEdgeSet.delete(cEdges[m]);
      for (let s = 0; s < bestSteps; s++) {
        openEdgeSet.add(cEdges[(bestStart + s) % k]);
      }
    }
  }
  for (const cell of complex.cells) {
    if (cell.isChamfer || cell.inradius >= avgInradius * 0.52) continue;
    let openCount = 0;
    let bestClosedId = -1;
    let bestClosedLen = 0;
    for (const edgeId of cell.edgeIds) {
      if (openEdgeSet.has(edgeId)) {
        openCount++;
      } else {
        const e = complex.edges[edgeId];
        if (usable(e.c0) && usable(e.c1) && e.length > bestClosedLen) {
          bestClosedLen = e.length;
          bestClosedId = edgeId;
        }
      }
    }
    if (openCount === 1 && bestClosedId >= 0) {
      openEdgeSet.add(bestClosedId);
    }
  }
  const wallGraph = wallStyle === "original" ? extractWallGraphOriginal(shape, complex, openEdgeSet, avgInradius, lowDetail) : wallStyle === "straightened" ? extractWallGraphStraightened(shape, complex, openEdgeSet, avgEdge, avgInradius, lowDetail) : extractWallGraphThreeStep(shape, complex, openEdgeSet, avgEdge, avgInradius, lowDetail);
  const { wallNodes, wallSegments, capsuleData, gridOffsets, gridItems } = wallGraph;
  const baseWallHalfWidth = Math.max(MIN_WALL_HALF_WIDTH, Math.min(0.036, avgInradius * 0.2));
  let wallHalfWidth = baseWallHalfWidth;
  let marbleRadius = Math.max(0.014, Math.min(0.055, avgInradius * 0.34));
  const clearanceInfo = computePassageClearanceAndHubs(
    shape,
    complex,
    openEdgeSet,
    capsuleData,
    gridOffsets,
    gridItems,
    marbleRadius,
    avgInradius
  );
  let finalHalfSpan = Math.max(0.026, clearanceInfo.measureMinHalfSpan(marbleRadius));
  for (let refine = 0; refine < 5; refine++) {
    wallHalfWidth = Math.max(MIN_WALL_HALF_WIDTH, Math.min(baseWallHalfWidth, finalHalfSpan * 0.24));
    const maxPassableR = Math.max(0.0105, Math.min(0.24, (finalHalfSpan - wallHalfWidth) * 0.75));
    marbleRadius = refine === 0 ? maxPassableR : 0.45 * marbleRadius + 0.55 * maxPassableR;
    finalHalfSpan = Math.max(0.026, clearanceInfo.measureMinHalfSpan(marbleRadius));
  }
  wallHalfWidth = Math.max(MIN_WALL_HALF_WIDTH, Math.min(baseWallHalfWidth, finalHalfSpan * 0.24));
  marbleRadius = Math.max(
    0.0105,
    Math.min(marbleRadius, Math.min(0.24, (finalHalfSpan - wallHalfWidth) * 0.755))
  );
  finalHalfSpan = Math.max(0.026, clearanceInfo.measureMinHalfSpan(marbleRadius));
  if (marbleRadius > (finalHalfSpan - wallHalfWidth) * 0.76) {
    marbleRadius = Math.max(0.0105, (finalHalfSpan - wallHalfWidth) * 0.75);
  }
  const hubClearance = clearanceInfo.measureHubClearance(marbleRadius);
  for (let c = 0; c < complex.cells.length; c++) {
    const h = clearanceInfo.hubs[c];
    const cell = complex.cells[c];
    cell.center = [h.x, h.y, h.z];
    cell.normal = [h.nx, h.ny, h.nz];
    cell.inradius = Math.min(cell.inradius * 1.25, Math.max(cell.inradius, marbleRadius * 1.1));
  }
  const passageByEdge = /* @__PURE__ */ new Map();
  for (const p of clearanceInfo.passages) {
    passageByEdge.set(p.edgeId, p);
    complex.edges[p.edgeId].gatePoint = [p.gx, p.gy, p.gz];
    complex.edges[p.edgeId].clearSpan = p.halfSpan * 2;
  }
  const wallHeight = Math.max(
    marbleRadius * 0.92,
    Math.min(
      wallHalfWidth * 3.8,
      Math.max(marbleRadius * 1.15, avgEdge * 0.3, wallHalfWidth * 2.1)
    )
  );
  const renderGrid = packRenderGrid(capsuleData, wallHalfWidth + wallHeight + 0.06);
  const minPassableSpan = wallHalfWidth + marbleRadius * 1.04;
  const passableOpenSet = /* @__PURE__ */ new Set();
  for (const p of clearanceInfo.passages) {
    if (p.halfSpan >= minPassableSpan) passableOpenSet.add(p.edgeId);
  }
  const routeEdgeSet = passableOpenSet.size >= 4 ? passableOpenSet : openEdgeSet;
  const compVisited = new Uint8Array(complex.cells.length);
  let bestCompCells = null;
  let bestCompMajor = -1;
  for (let c = 0; c < complex.cells.length; c++) {
    if (compVisited[c] || complex.cells[c].isChamfer) continue;
    compVisited[c] = 1;
    const q = [c];
    let majorCnt = 0;
    for (let qi = 0; qi < q.length; qi++) {
      const u = q[qi];
      if (!complex.cells[u].isChamfer) majorCnt++;
      for (const eId of complex.cells[u].edgeIds) {
        if (!routeEdgeSet.has(eId)) continue;
        const e = complex.edges[eId];
        const nb = e.c0 === u ? e.c1 : e.c0;
        if (nb >= 0 && !compVisited[nb]) {
          compVisited[nb] = 1;
          q.push(nb);
        }
      }
    }
    if (majorCnt > bestCompMajor) {
      bestCompMajor = majorCnt;
      bestCompCells = q.filter((id) => !complex.cells[id].isChamfer);
    }
  }
  const bestCompSeed = bestCompCells && bestCompCells.length > 0 ? bestCompCells[Math.floor(rand() * bestCompCells.length)] : 0;
  const minStartGoalInr = avgInradius * 0.56;
  const firstPass = bfsDistances(complex, routeEdgeSet, bestCompSeed, passageByEdge, minStartGoalInr);
  const secondPass = bfsDistances(complex, routeEdgeSet, firstPass.farthestCell, passageByEdge, minStartGoalInr);
  const startCellId = secondPass.farthestCell;
  const goalCellId = firstPass.farthestCell;
  const goalBfs = bfsDistances(complex, routeEdgeSet, goalCellId, passageByEdge);
  const nextTowardGoal = goalBfs.parentCell;
  const distToGoal = goalBfs.dist;
  const sortedAllPassages = clearanceInfo.passages.slice().sort((a, b) => b.halfSpan - a.halfSpan);
  let extended = true;
  while (extended) {
    extended = false;
    for (let i = 0; i < sortedAllPassages.length; i++) {
      const p = sortedAllPassages[i];
      const d0 = distToGoal[p.c0];
      const d1 = distToGoal[p.c1];
      const r0 = d0 >= 0 && d0 < 1e8;
      const r1 = d1 >= 0 && d1 < 1e8;
      if (r0 && !r1) {
        distToGoal[p.c1] = d0 + 1;
        nextTowardGoal[p.c1] = p.c0;
        extended = true;
      } else if (r1 && !r0) {
        distToGoal[p.c0] = d1 + 1;
        nextTowardGoal[p.c0] = p.c1;
        extended = true;
      }
    }
  }
  const rawSolutionWaypoints = [complex.cells[startCellId].center];
  let traceCell = startCellId;
  const visitedTrace = /* @__PURE__ */ new Set();
  while (traceCell >= 0 && traceCell !== goalCellId && !visitedTrace.has(traceCell)) {
    visitedTrace.add(traceCell);
    const nextCell = nextTowardGoal[traceCell];
    if (nextCell < 0) break;
    for (const edgeId of complex.cells[traceCell].edgeIds) {
      if (!openEdgeSet.has(edgeId)) continue;
      const e = complex.edges[edgeId];
      if (e.c0 === nextCell || e.c1 === nextCell) {
        const pass = passageByEdge.get(edgeId);
        if (pass) {
          rawSolutionWaypoints.push([pass.gx, pass.gy, pass.gz]);
        }
        break;
      }
    }
    rawSolutionWaypoints.push(complex.cells[nextCell].center);
    traceCell = nextCell;
  }
  const safeWireClearance = Math.min(finalHalfSpan * 0.82, wallHalfWidth + marbleRadius * 0.78);
  const solutionPathPoints = buildSmoothSolutionSpline(
    rawSolutionWaypoints,
    shape,
    clearanceInfo,
    safeWireClearance
  );
  const startCell = complex.cells[startCellId];
  const goalCell = complex.cells[goalCellId];
  const goalPocketClear = Math.max(marbleRadius * 1.16, hubClearance[goalCellId] - wallHalfWidth);
  const pocketRadius = Math.max(
    marbleRadius * 1.16,
    Math.min(avgInradius * 0.92, marbleRadius * 1.46, goalPocketClear * 0.96)
  );
  const wallGeometry = extrudeWallGeometry(
    wallNodes,
    wallSegments,
    wallHalfWidth,
    wallHeight,
    goalCell.center,
    lowDetail
  );
  const floorGeometry = buildFloorGeometry(
    shapeName,
    startCell,
    goalCell,
    pocketRadius,
    marbleRadius,
    wallHalfWidth,
    capsuleData,
    gridOffsets,
    gridItems,
    lowDetail
  );
  const hintGeometry = buildHintRibbonGeometry(solutionPathPoints, shape, marbleRadius);
  const minClearWidth = Math.max(0, 2 * (finalHalfSpan - wallHalfWidth));
  const minClearanceRatio = minClearWidth / (2 * marbleRadius);
  return {
    shapeName,
    shape,
    complex,
    openEdgeSet,
    startCellId,
    goalCellId,
    startCell,
    goalCell,
    nextTowardGoal,
    distToGoal,
    marbleRadius,
    wallHalfWidth,
    wallHeight,
    pocketRadius,
    minPassageHalfSpan: finalHalfSpan,
    minClearanceRatio,
    solutionPathPoints,
    floorGeometry,
    wallGeometry,
    hintGeometry,
    capsuleData,
    renderGrid,
    gridOffsets,
    gridItems,
    gridRes: GRID_RES,
    gridHalf: GRID_HALF,
    gridInv: GRID_INV
  };
}

// ../src_cv/cv/13/noise.js
var f32Buf = new Float32Array(1);
var u32Buf = new Uint32Array(f32Buf.buffer);
function toHalfFloat(val) {
  if (val <= 611e-7) return 0;
  if (val >= 1) return 15360;
  f32Buf[0] = val;
  const bits = u32Buf[0];
  const exp = (bits >>> 23 & 255) - 127 + 15;
  if (exp <= 0) return 0;
  return exp << 10 | bits >>> 13 & 1023;
}
function bakeNoiseVolume(size = 64) {
  const data = new Uint16Array(size * size * size * 4);
  function hashInt(ix, iy, iz, seed) {
    let h = ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1597334677 | 0;
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967295;
  }
  function quintic(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }
  function periodicValueNoise(ux, uy, uz, period, seed) {
    const px = ux * period;
    const py = uy * period;
    const pz = uz * period;
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const iz = Math.floor(pz);
    const fx = quintic(px - ix);
    const fy = quintic(py - iy);
    const fz = quintic(pz - iz);
    const x0 = (ix % period + period) % period;
    const y0 = (iy % period + period) % period;
    const z0 = (iz % period + period) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const z1 = (z0 + 1) % period;
    const c000 = hashInt(x0, y0, z0, seed);
    const c100 = hashInt(x1, y0, z0, seed);
    const c010 = hashInt(x0, y1, z0, seed);
    const c110 = hashInt(x1, y1, z0, seed);
    const c001 = hashInt(x0, y0, z1, seed);
    const c101 = hashInt(x1, y0, z1, seed);
    const c011 = hashInt(x0, y1, z1, seed);
    const c111 = hashInt(x1, y1, z1, seed);
    const x00 = c000 + (c100 - c000) * fx;
    const x10 = c010 + (c110 - c010) * fx;
    const x01 = c001 + (c101 - c001) * fx;
    const x11 = c011 + (c111 - c011) * fx;
    const y0v = x00 + (x10 - x00) * fy;
    const y1v = x01 + (x11 - x01) * fy;
    return y0v + (y1v - y0v) * fz;
  }
  const worleyP = 10;
  const worleyPts = new Float32Array(worleyP * worleyP * worleyP * 3);
  for (let z = 0; z < worleyP; z++) {
    for (let y = 0; y < worleyP; y++) {
      for (let x = 0; x < worleyP; x++) {
        const idx = ((z * worleyP + y) * worleyP + x) * 3;
        worleyPts[idx] = x + 0.12 + 0.76 * hashInt(x, y, z, 31);
        worleyPts[idx + 1] = y + 0.12 + 0.76 * hashInt(x, y, z, 37);
        worleyPts[idx + 2] = z + 0.12 + 0.76 * hashInt(x, y, z, 41);
      }
    }
  }
  let ptr = 0;
  for (let z = 0; z < size; z++) {
    const uz = z / size;
    for (let y = 0; y < size; y++) {
      const uy = y / size;
      for (let x = 0; x < size; x++) {
        const ux = x / size;
        const warp = 0.66 * periodicValueNoise(ux, uy, uz, 3, 1) + 0.34 * periodicValueNoise(ux, uy, uz, 6, 2);
        const fbm = 0.46 * periodicValueNoise(ux, uy, uz, 4, 5) + 0.28 * periodicValueNoise(ux, uy, uz, 8, 7) + 0.16 * periodicValueNoise(ux, uy, uz, 16, 11) + 0.1 * periodicValueNoise(ux, uy, uz, 32, 19);
        const wx = ux * worleyP;
        const wy = uy * worleyP;
        const wz = uz * worleyP;
        const cx = Math.floor(wx);
        const cy = Math.floor(wy);
        const cz = Math.floor(wz);
        let d1Sq = 99;
        let d2Sq = 99;
        for (let dz = -1; dz <= 1; dz++) {
          const nz = ((cz + dz) % worleyP + worleyP) % worleyP;
          const oz = cz + dz - nz;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = ((cy + dy) % worleyP + worleyP) % worleyP;
            const oy = cy + dy - ny;
            for (let dx = -1; dx <= 1; dx++) {
              const nx = ((cx + dx) % worleyP + worleyP) % worleyP;
              const ox = cx + dx - nx;
              const k = ((nz * worleyP + ny) * worleyP + nx) * 3;
              const rx = worleyPts[k] + ox - wx;
              const ry = worleyPts[k + 1] + oy - wy;
              const rz = worleyPts[k + 2] + oz - wz;
              const dSq = rx * rx + ry * ry + rz * rz;
              if (dSq < d1Sq) {
                d2Sq = d1Sq;
                d1Sq = dSq;
              } else if (dSq < d2Sq) {
                d2Sq = dSq;
              }
            }
          }
        }
        const f1 = Math.sqrt(d1Sq);
        const f2 = Math.sqrt(d2Sq);
        const pit = Math.max(0, 1 - (f1 / 0.54) ** 2);
        const vein = Math.exp(-(((f2 - f1) / 0.085) ** 2));
        data[ptr++] = toHalfFloat(warp);
        data[ptr++] = toHalfFloat(fbm);
        data[ptr++] = toHalfFloat(pit);
        data[ptr++] = toHalfFloat(vein);
      }
    }
  }
  return data;
}

// ../src_cv/cv/13/build-job.js
function seededRandom(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function packGeometry(geometry, transfer) {
  const attributes = {};
  for (const [name, attr] of Object.entries(geometry.attributes)) {
    attributes[name] = { array: attr.array, itemSize: attr.itemSize };
    transfer.push(attr.array.buffer);
  }
  const index = geometry.index ? geometry.index.array : null;
  if (index) transfer.push(index.buffer);
  return { attributes, index };
}
function runJob({ type, key, seedKey, options, size }, post) {
  if (type === "noise") {
    try {
      const data = bakeNoiseVolume(size);
      post({ type, data }, [data.buffer]);
    } catch (error2) {
      post({ type, data: null, error: String(error2?.stack ?? error2) });
    }
    return;
  }
  try {
    const { shape, floorGeometry, wallGeometry, hintGeometry, ...labyrinth } = buildLabyrinth({ ...options, rand: seededRandom(seedKey) });
    const transfer = [];
    labyrinth.floorGeometry = packGeometry(floorGeometry, transfer);
    labyrinth.wallGeometry = packGeometry(wallGeometry, transfer);
    labyrinth.hintGeometry = packGeometry(hintGeometry, transfer);
    post({ key, labyrinth }, transfer);
  } catch (error2) {
    post({ key, error: String(error2?.stack ?? error2) });
  }
}

// ../src_cv/cv/13/build.worker.js
self.onmessage = ({ data }) => runJob(data, (message, transfer) => self.postMessage(message, transfer));
