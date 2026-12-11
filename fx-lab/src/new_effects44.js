/* =====================================================================
   v28 — Burrow (Codevember 2026 #27) — MIT © 2026 Jaume Sanchez Elias.
   Native WebGL2 port: the volume bake (volume.js) and the glass passes (glass.js) are the upstream code;
   the three.js pipeline scene (cyc, plinth, studio env, shadows) is re-created as analytic passes here.
   Sounds: CC0 freesound.org recordings (see credits), re-encoded mono.
   ===================================================================== */
function BRW_VOLMOD(){
// Procedural burrow volumes, in object space [-EXTENT, +EXTENT]³:
//   - tBurrow (T³, RGBA half float): R = narrow-band distance (0.5 = surface, > 0.5 inside the metal), G = resting heat,
//     B = when the stream reaches it, A = when the pool fills it.
//   - tGlow (G³, RGBA8): R = blurred ember glow, G = frost wisps, B = frost blotches.
// No imports: the heavy part of the bake runs in a worker (bake-worker.js); textures.js wraps the results for three.

const _f32 = new Float32Array(1);
const _u32 = new Uint32Array(_f32.buffer);
// Float to half float bits (normal range, rounded to nearest).
function toHalf(v) {
  _f32[0] = v;
  const x = _u32[0];
  const sign = (x >> 16) & 0x8000;
  const e = ((x >> 23) & 0xff) - 112;
  if (e <= 0) return sign;
  if (e >= 31) return sign | 0x7c00;
  return sign | ((e << 10) + ((x >> 13) & 0x3ff) + ((x >> 12) & 1));
}

const EXTENT = 1.65; // half-size of the 3D texture volume in object units
const BAND = 8.0; // narrow band, in voxels: how far a sphere-trace step can jump

const BLOCK_SPECS = {
  cube: { type: 0, hx: 0.96, hy: 0.96, hz: 0.96, bevel: 0.052, holeR: 0.088, strata: 0.0 },
  cylinder: { type: 1, hx: 0.86, hy: 1.04, hz: 0.86, bevel: 0.064, holeR: 0.082, strata: 0.0 },
  column: { type: 2, hx: 0.50, hy: 1.48, hz: 0.50, bevel: 0.042, holeR: 0.072, strata: 0.65 },
  hex: { type: 3, hx: 0.94, hy: 1.02, hz: 0.94, bevel: 0.048, holeR: 0.084, strata: 0.0 },
  slab: { type: 4, hx: 1.24, hy: 0.96, hz: 0.42, bevel: 0.042, holeR: 0.078, strata: 0.0 },
  dome: { type: 5, hx: 0.88, hy: 1.12, hz: 0.88, bevel: 0.048, holeR: 0.082, strata: 0.0 },
  monolith: { type: 6, hx: 1.04, hy: 1.06, hz: 1.04, bevel: 0.048, holeR: 0.080, strata: 0.25 },
  paperweight: { type: 7, hx: 1.12, hy: 0.86, hz: 1.12, bevel: 0.055, holeR: 0.082, strata: 0.0 },
};

const ARCHETYPE_NAMES = ["dendritic", "antcast", "brood", "shaft", "filigree", "termite"];
const SHAPE_NAMES = Object.keys(BLOCK_SPECS);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function rnd(lo, hi) {
  return lo + Math.random() * (hi - lo);
}

// Fast smooth isotropic-ish 3D value/trig fBm for baking static 3D wisps, frost blotches, and cast gnarl on CPU.
function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 1274126177);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function vnoise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const c000 = hash3(ix, iy, iz), c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz), c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1), c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1), c111 = hash3(ix + 1, iy + 1, iz + 1);
  const x00 = c000 + (c100 - c000) * fx;
  const x10 = c010 + (c110 - c010) * fx;
  const x01 = c001 + (c101 - c001) * fx;
  const x11 = c011 + (c111 - c011) * fx;
  const y0 = x00 + (x10 - x00) * fy;
  const y1 = x01 + (x11 - x01) * fy;
  return y0 + (y1 - y0) * fz;
}

function fbmCPU(x, y, z, octaves = 3) {
  let a = 0, w = 0.5;
  for (let i = 0; i < octaves; i++) {
    a += w * vnoise3(x, y, z);
    const nx = x * 0.8 - y * 0.6;
    const ny = x * 0.6 + y * 0.8;
    x = nx * 2.07 + 13.1;
    y = ny * 2.07 + 7.7;
    z = z * 2.07 + 19.3;
    w *= 0.5;
  }
  return a;
}

// Shared tileable 48³ noise: R = value, GBA = its gradient.
//   R   = seamless value noise (0..1)
//   GBA = smooth 3D gradient (0..1 mapped from -1..+1)
const NOISE_SIZE = 48;
function sharedNoiseBytes() {
  const S = NOISE_SIZE;
  const P = 12; // integer period so noise tiles seamlessly at S
  const hashP = (ix, iy, iz) => {
    const x = ((ix % P) + P) % P;
    const y = ((iy % P) + P) % P;
    const z = ((iz % P) + P) % P;
    return hash3(x + 17, y + 31, z + 53);
  };
  const tileNoise = (u, v, w) => {
    const x = u * P, y = v * P, z = w * P;
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let fx = x - ix, fy = y - iy, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    fz = fz * fz * (3 - 2 * fz);
    const c000 = hashP(ix, iy, iz), c100 = hashP(ix + 1, iy, iz);
    const c010 = hashP(ix, iy + 1, iz), c110 = hashP(ix + 1, iy + 1, iz);
    const c001 = hashP(ix, iy, iz + 1), c101 = hashP(ix + 1, iy, iz + 1);
    const c011 = hashP(ix, iy + 1, iz + 1), c111 = hashP(ix + 1, iy + 1, iz + 1);
    const x00 = c000 + (c100 - c000) * fx;
    const x10 = c010 + (c110 - c010) * fx;
    const x01 = c001 + (c101 - c001) * fx;
    const x11 = c011 + (c111 - c011) * fx;
    return x00 + (x10 - x00) * fy + (x01 + (x11 - x01) * fy - (x00 + (x10 - x00) * fy)) * fz;
  };
  const vals = new Float32Array(S * S * S);
  const S2 = S * S;
  for (let k = 0; k < S; k++) {
    const w = k / S;
    for (let j = 0; j < S; j++) {
      const v = j / S;
      for (let i = 0; i < S; i++) {
        const u = i / S;
        // 2-octave rotated seamless noise for isotropic grain without axis-aligned squares.
        const n1 = tileNoise(u, v, w);
        const n2 = tileNoise(u * 2 + v, v * 2 - w, w * 2 + u);
        vals[i + j * S + k * S2] = n1 * 0.65 + n2 * 0.35;
      }
    }
  }
  const bytes = new Uint8Array(S * S * S * 4);
  for (let k = 0; k < S; k++) {
    const km = (k + S - 1) % S, kp = (k + 1) % S;
    for (let j = 0; j < S; j++) {
      const jm = (j + S - 1) % S, jp = (j + 1) % S;
      for (let i = 0; i < S; i++) {
        const im = (i + S - 1) % S, ip = (i + 1) % S;
        const idx = i + j * S + k * S2;
        const gx = (vals[ip + j * S + k * S2] - vals[im + j * S + k * S2]) * 2.4;
        const gy = (vals[i + jp * S + k * S2] - vals[i + jm * S + k * S2]) * 2.4;
        const gz = (vals[i + j * S + kp * S2] - vals[i + j * S + km * S2]) * 2.4;
        const o = idx * 4;
        bytes[o] = Math.round(clamp(vals[idx], 0, 1) * 255);
        bytes[o + 1] = Math.round(clamp(gx * 0.5 + 0.5, 0, 1) * 255);
        bytes[o + 2] = Math.round(clamp(gy * 0.5 + 0.5, 0, 1) * 255);
        bytes[o + 3] = Math.round(clamp(gz * 0.5 + 0.5, 0, 1) * 255);
      }
    }
  }
  return bytes;
}

// Signed distance to the encasing block in centered object space [-hy, +hy].
function sdBlockCentered(x, y, z, spec) {
  if (spec.type === 1) {
    const wx = Math.hypot(x, z) - (spec.hx - spec.bevel);
    const wy = Math.abs(y) - (spec.hy - spec.bevel);
    return Math.min(Math.max(wx, wy), 0) + Math.hypot(Math.max(wx, 0), Math.max(wy, 0)) - spec.bevel;
  }
  if (spec.type === 3) {
    // Hexagonal prism in XZ (rotated 30° so 3 facets face the default 3/4 view cleanly).
    const r = spec.hx * 0.8660254;
    let qx = Math.abs(z), qz = Math.abs(x);
    const dot = -0.8660254 * qx + 0.5 * qz;
    if (dot < 0) {
      qx -= 2 * dot * -0.8660254;
      qz -= 2 * dot * 0.5;
    }
    const cx = clamp(qx, -0.57735027 * r, 0.57735027 * r);
    const dx = Math.hypot(qx - cx, qz - r) * Math.sign(qz - r);
    const dy = Math.abs(y) - spec.hy;
    return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  }
  if (spec.type === 5) {
    // Bell jar / cloche: cylinder crowned by hemisphere of radius hx.
    const hCyl = spec.hy - spec.hx;
    const dCap = Math.hypot(x, Math.max(y - hCyl, 0), z) - spec.hx;
    return Math.max(dCap, -spec.hy - y);
  }
  if (spec.type === 6) {
    // Tapered square monolith frustum.
    const t = clamp((y + spec.hy) / (2 * spec.hy), 0, 1);
    const rad = lerp(spec.hx, spec.hx * 0.6, t);
    const qx = Math.abs(x) - rad, qz = Math.abs(z) - rad;
    const dSide = (Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0)) * 0.985;
    const dY = Math.abs(y) - spec.hy;
    return Math.max(dSide, dY);
  }
  if (spec.type === 7) {
    // Flat-bottomed spherical paperweight lens.
    const cy = -spec.hy + 0.6;
    const dSph = Math.hypot(x, y - cy, z) - 1.12;
    return Math.max(dSph, -spec.hy - y);
  }
  const qx = Math.abs(x) - (spec.hx - spec.bevel);
  const qy = Math.abs(y) - (spec.hy - spec.bevel);
  const qz = Math.abs(z) - (spec.hz - spec.bevel);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - spec.bevel;
}

// Pull any candidate point radially inward until it sits at least `margin` inside the active case SDF.
function clampInsideBlock(x, y, z, spec, margin) {
  const cy = clamp(y, -spec.hy + margin, spec.hy - margin);
  if (sdBlockCentered(x, cy, z, spec) <= -margin) return [x, cy, z];
  let lo = 0.0, hi = 1.0;
  for (let i = 0; i < 8; i++) {
    const mid = 0.5 * (lo + hi);
    if (sdBlockCentered(x * mid, cy, z * mid, spec) <= -margin) lo = mid;
    else hi = mid;
  }
  return [x * lo, cy, z * lo];
}

// Approximate usable interior half-extents [rx, rz] at height y for anisotropic shape-filling layouts.
function usableExtentsAtY(y, spec, margin) {
  let rx = Math.max(spec.hx - margin, 0.08);
  let rz = Math.max(spec.hz - margin, 0.08);
  if (spec.type === 3) {
    rx = Math.max(spec.hx * 0.866 - margin, 0.08);
    rz = Math.max(spec.hz * 0.866 - margin, 0.08);
  } else if (spec.type === 5) {
    const hCyl = spec.hy - spec.hx;
    const r = y > hCyl ? Math.sqrt(Math.max(0.01, spec.hx * spec.hx - (y - hCyl) * (y - hCyl))) : spec.hx;
    rx = rz = Math.max(r - margin, 0.08);
  } else if (spec.type === 6) {
    const tf = clamp((y + spec.hy) / (2 * spec.hy), 0, 1);
    rx = rz = Math.max(lerp(spec.hx, spec.hx * 0.6, tf) - margin, 0.08);
  } else if (spec.type === 7) {
    const dy = y - (-spec.hy + 0.60);
    const r = Math.sqrt(Math.max(0.01, 1.12 * 1.12 - dy * dy));
    rx = rz = Math.max(r - margin, 0.08);
  }
  return [rx, rz];
}

// Space colonization inside the block: naturally spaced branching that fills the case's silhouette.
function buildColonizedTree(spec, { attrCount, stepLen, baseRadius, minRadius, wander, broodChance, heatPower }) {
  const topY = spec.hy;
  const botY = -spec.hy;
  const spanY = topY - botY;
  const nodes = []; // { x, y, z, parent, children, depth, radius, heat }
  const attractors = [];

  // Tighter frosted border so branches visibly reach out to echo the selected case shape.
  const margin = Math.min(0.11, Math.min(spec.hx, spec.hz) * 0.24);
  const shellTarget = Math.round(attrCount * 0.45);
  let shellCount = 0;
  let tries = 0;
  while (attractors.length < attrCount && tries < attrCount * 22) {
    tries++;
    const x = rnd(-spec.hx + margin, spec.hx - margin);
    const y = rnd(botY + margin, topY - 0.16);
    const z = rnd(-spec.hz + margin, spec.hz - margin);
    const d = sdBlockCentered(x, y, z, spec);
    if (d > -margin) continue;
    // Reserve ~45% of attractors near the outer walls & lower corners so the burrow fills the full case volume.
    if (shellCount < shellTarget) {
      if (d < -0.32 && y > botY + spanY * 0.28) continue;
      shellCount++;
    }
    if (y > topY - 0.30 && Math.hypot(x, z) < 0.18 && Math.random() < 0.7) continue;
    attractors.push({ x, y, z, spent: false });
  }

  // Single enclosed upper hub inside the glass volume (no vertical nib on top).
  nodes.push({ x: 0, y: topY - 0.20, z: 0, parent: -1, children: 0, depth: 0, radius: baseRadius * 0.96, heat: 0 });

  // Seed initial splayed stubs scaled anisotropically to the case shape (e.g. wide left/right in slab).
  const initBranches = spec.type === 2 ? 4 : spec.type === 4 ? 6 : 5;
  for (let i = 0; i < initBranches; i++) {
    const ny = topY - rnd(0.22, 0.34);
    const [rx, rz] = usableExtentsAtY(ny, spec, margin);
    const a = (i / initBranches) * Math.PI * 2 + rnd(-0.26, 0.26);
    const scale = rnd(0.28, 0.46);
    const [nx, cy, nz] = clampInsideBlock(Math.cos(a) * rx * scale, ny, Math.sin(a) * rz * scale, spec, margin);
    nodes.push({ x: nx, y: cy, z: nz, parent: 0, children: 0, depth: 1, radius: baseRadius * 0.85, heat: 0 });
    nodes[0].children++;
  }

  const influence = Math.max(spec.hx, spec.hy, spec.hz) * 1.6;
  const killDist = stepLen * 2.05;

  for (let iter = 0; iter < 76; iter++) {
    const pullX = new Float32Array(nodes.length);
    const pullY = new Float32Array(nodes.length);
    const pullZ = new Float32Array(nodes.length);
    const pullN = new Uint16Array(nodes.length);

    let active = 0;
    for (let a = 0; a < attractors.length; a++) {
      const att = attractors[a];
      if (att.spent) continue;
      let best = influence;
      let bestI = -1;
      for (let i = 1; i < nodes.length; i++) {
        const nd = nodes[i];
        const d = Math.hypot(att.x - nd.x, att.y - nd.y, att.z - nd.z);
        if (d < killDist) {
          att.spent = true;
          bestI = -1;
          break;
        }
        if (d < best) {
          best = d;
          bestI = i;
        }
      }
      if (bestI >= 0) {
        const nd = nodes[bestI];
        const inv = 1 / Math.max(best, 1e-4);
        pullX[bestI] += (att.x - nd.x) * inv;
        pullY[bestI] += (att.y - nd.y) * inv;
        pullZ[bestI] += (att.z - nd.z) * inv;
        pullN[bestI]++;
        active++;
      }
    }
    if (active === 0 || nodes.length > 340) break;

    const countBefore = nodes.length;
    for (let i = 1; i < countBefore; i++) {
      if (!pullN[i]) continue;
      const nd = nodes[i];
      let dx = pullX[i] / pullN[i] + rnd(-wander, wander);
      let dy = pullY[i] / pullN[i] + rnd(-wander * 0.45, wander * 0.35) - 0.14;
      let dz = pullZ[i] / pullN[i] + rnd(-wander, wander);
      const dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl;
      dy /= dl;
      dz /= dl;
      const nx = nd.x + dx * stepLen;
      const ny = nd.y + dy * stepLen;
      const nz = nd.z + dz * stepLen;
      if (sdBlockCentered(nx, ny, nz, spec) > -margin * 0.85) continue;
      // No creeping along the floor: low branches end instead of spreading flat across it.
      if (ny < botY + margin + 0.08 && dy > -0.6) continue;
      nodes.push({ x: nx, y: ny, z: nz, parent: i, children: 0, depth: nd.depth + 1, radius: minRadius, heat: 0 });
      nd.children++;
    }
  }

  // Pipe-model radius propagation from tips back to root (Murray's law: r^2.4 = sum(child r^2.4)).
  const weight = new Float32Array(nodes.length);
  for (let i = nodes.length - 1; i >= 0; i--) {
    const nd = nodes[i];
    if (nd.children === 0) {
      weight[i] = 1.0;
    }
    if (nd.parent >= 0) {
      weight[nd.parent] += weight[i];
    }
  }
  const maxW = Math.max(weight[0], 1);
  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    const frac = Math.pow(weight[i] / maxW, 0.42);
    nd.radius = lerp(minRadius, baseRadius, frac);
    // Heat concentrates toward the lower half and the tips.
    const lowFrac = smoothstep(topY * 0.25, botY * 0.82, nd.y);
    const tipBoost = nd.children === 0 ? 0.32 : 0.0;
    nd.heat = clamp(Math.pow(lowFrac, heatPower) + tipBoost * smoothstep(topY * 0.35, botY * 0.35, nd.y), 0, 1);
  }

  const capsules = [];
  const spheres = [];
  for (let i = 1; i < nodes.length; i++) {
    const b = nodes[i];
    const a = nodes[b.parent];
    // Tag each capsule with its branch segment chain so consecutive segments join cleanly without metaball beading.
    capsules.push({ ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, ra: a.radius, rb: b.radius, ha: a.heat, hb: b.heat, chain: a.children === 1 ? a.parent : i });
    // Swollen brood chambers along mid-sized tunnels.
    if (broodChance > 0 && b.children > 0 && b.depth >= 3 && Math.random() < broodChance) {
      const cr = b.radius * rnd(1.65, 2.25);
      spheres.push({ cx: b.x, cy: b.y, cz: b.z, rx: cr * rnd(0.9, 1.2), ry: cr * rnd(0.8, 1.1), rz: cr * rnd(0.9, 1.2), heat: b.heat });
    }
    // Fine dead-end capillary spurs off larger branches for natural cast-in-soil intricacy.
    if (b.depth >= 2 && b.radius > minRadius * 1.4 && Math.random() < 0.24 && b.y > botY + margin + 0.2) {
      // A short wandering spur in three bent, tapering segments, as warm as the branch it leaves.
      let ang = rnd(0, 6.28);
      const sLen = rnd(0.08, 0.19) / 3;
      let px = b.x, py = b.y, pz = b.z, pr = b.radius * 0.52;
      for (let k = 0; k < 3; k++) {
        ang += rnd(-0.7, 0.7);
        const r = lerp(b.radius * 0.52, minRadius * 0.6, (k + 1) / 3);
        const [sx, sy, sz] = clampInsideBlock(px + Math.cos(ang) * sLen, py - rnd(0.005, 0.05), pz + Math.sin(ang) * sLen, spec, margin);
        capsules.push({ ax: px, ay: py, az: pz, bx: sx, by: sy, bz: sz, ra: pr, rb: r, ha: b.heat, hb: b.heat, chain: 10000 + i });
        px = sx; py = sy; pz = sz; pr = r;
      }
    }
    // Organic tapered teardrop tip on some hot lower terminations (varied, not identical spheres on every tip).
    if (b.children === 0 && b.heat > 0.6 && Math.random() < 0.55) {
      const tr = b.radius * rnd(1.15, 1.65);
      spheres.push({ cx: b.x, cy: b.y - tr * 0.38, cz: b.z, rx: tr * rnd(0.75, 1.0), ry: tr * rnd(1.2, 1.65), rz: tr * rnd(0.75, 1.0), heat: clamp(b.heat * 1.15, 0, 1) });
    }
  }
  return { capsules, spheres, discs: [] };
}

function buildAntcastPrimitives(spec, complexity) {
  // Authentic cast-aluminum ant-nest architecture (Tschinkel Pogonomyrmex / Solenopsis style)
  // adapted to fill the active case volume (wide panoramic chambers in slab, flared base in monolith,
  // equatorial spread in paperweight, tall tiered shelves in column).
  const topY = spec.hy;
  const botY = -spec.hy;
  const spanY = topY - botY;
  const margin = Math.min(0.11, Math.min(spec.hx, spec.hz) * 0.24);
  const radScale = Math.max(spec.hx, spec.hz) * 0.88;
  const isSlab = spec.type === 4;
  const capsules = [];
  const spheres = [];
  const discs = [];
  let chainId = 1;

  // Build an organic multi-lobed horizontal chamber (2-4 overlapping thin wafers jutting asymmetrically).
  function addLobedChamber(cx, cy, cz, baseRadius, heat, dirAngle) {
    const lobes = Math.random() < 0.3 ? 2 : Math.random() < 0.72 ? 3 : 4;
    const tiltX = rnd(-0.07, 0.07);
    const tiltZ = rnd(-0.07, 0.07);
    const [rxAtY, rzAtY] = usableExtentsAtY(cy, spec, margin);
    const maxDiscR = Math.min(baseRadius * 1.15, Math.min(rxAtY, rzAtY) * (isSlab ? 0.85 : 0.46));
    for (let l = 0; l < lobes; l++) {
      const a = isSlab
        ? (Math.random() < 0.5 ? 0 : Math.PI) + rnd(-0.55, 0.55)
        : dirAngle + (l === 0 ? 0 : rnd(-1.35, 1.35));
      const off = l === 0 ? baseRadius * rnd(0.18, 0.45) : baseRadius * rnd(0.38, 0.95);
      const lr = Math.min(baseRadius * (l === 0 ? rnd(0.75, 1.05) : rnd(0.45, 0.85)), maxDiscR);
      const [lx, ly, lz] = clampInsideBlock(cx + Math.cos(a) * off, cy + rnd(-0.012, 0.012), cz + Math.sin(a) * off, spec, margin + lr * 0.65);
      const thick = rnd(0.014, 0.022);
      discs.push({
        cx: lx,
        cy: ly,
        cz: lz,
        radius: Math.max(lr, 0.06),
        thickness: thick,
        tiltX: tiltX + rnd(-0.04, 0.04),
        tiltZ: tiltZ + rnd(-0.04, 0.04),
        phase: rnd(0, 6.28),
        wobble: rnd(0.18, 0.32),
        heat,
      });
    }
  }

  // Enclosed upper nest cluster (no top pour nib).
  const entryY = topY - spanY * 0.13;

  // Dense upper colony cluster of overlapping multi-lobed shelves just below the entrance.
  const upperChambers = Math.round(lerp(4, 6, complexity));
  const [entryRx, entryRz] = usableExtentsAtY(entryY - 0.1, spec, margin);
  for (let i = 0; i < upperChambers; i++) {
    const a = (i / upperChambers) * Math.PI * 2 + rnd(-0.35, 0.35);
    const frac = rnd(0.18, 0.52);
    const cy = entryY - i * rnd(0.038, 0.062);
    const [ux, uy, uz] = clampInsideBlock(Math.cos(a) * entryRx * frac, cy, Math.sin(a) * entryRz * frac, spec, margin + 0.08);
    addLobedChamber(ux, uy, uz, radScale * rnd(0.24, 0.36), 0.0, a);
    capsules.push({
      ax: 0, ay: entryY, az: 0,
      bx: ux, by: uy, bz: uz,
      ra: 0.028, rb: 0.022, ha: 0, hb: 0, chain: chainId++,
    });
  }

  // 2-4 slender, organically wandering shafts filling the full cross-section of the case.
  const numShafts = spec.type === 2 ? 2 : isSlab ? Math.round(lerp(3, 5, complexity)) : Math.round(lerp(3, 4, complexity));
  for (let s = 0; s < numShafts; s++) {
    const cId = chainId++;
    const startAng = isSlab
      ? (s / Math.max(numShafts - 1, 1) < 0.5 ? Math.PI : 0) + rnd(-0.22, 0.22)
      : (s / numShafts) * Math.PI * 2 + rnd(-0.45, 0.45);
    const startFrac = isSlab ? Math.abs((s / Math.max(numShafts - 1, 1)) * 2 - 1) * 0.72 + 0.08 : (s === 0 ? rnd(0.10, 0.24) : rnd(0.36, 0.62));
    const py0 = entryY - rnd(0.05, 0.16);
    const [srx, srz] = usableExtentsAtY(py0, spec, margin + 0.08);
    const dirSign = isSlab ? ((s / Math.max(numShafts - 1, 1)) * 2 - 1) : 1;
    let [px, py, pz] = isSlab
      ? clampInsideBlock(dirSign * srx * 0.78 + rnd(-0.08, 0.08), py0, rnd(-srz * 0.35, srz * 0.35), spec, margin + 0.06)
      : clampInsideBlock(Math.cos(startAng) * srx * startFrac, py0, Math.sin(startAng) * srz * startFrac, spec, margin + 0.06);

    // Connect top entry to shaft origin.
    capsules.push({ ax: 0, ay: entryY, az: 0, bx: px, by: py, bz: pz, ra: 0.03, rb: 0.024, ha: 0, hb: 0, chain: cId });

    const endY = botY + margin + spanY * rnd(0.05, 0.14);
    const segs = 28;
    const helixDir = s % 2 === 0 ? 1 : -1;
    const helixTurns = rnd(1.0, 2.0);
    const helixPhase = rnd(0, 6.28);
    // Normalized radial anchor so shafts flare out automatically into wider lower zones (monolith/paperweight/dome).
    const anchorNormX = px / Math.max(srx, 0.12);
    const anchorNormZ = pz / Math.max(srz, 0.12);
    const driftNormX = rnd(-0.22, 0.22);
    const driftNormZ = rnd(-0.22, 0.22);
    let prevR = 0.025;
    let prevH = 0;

    const chamberCount = Math.round(lerp(5, 8, complexity));
    const chamberTs = [];
    for (let c = 0; c < chamberCount; c++) {
      chamberTs.push(clamp((c + rnd(0.15, 0.85)) / chamberCount, 0.07, 0.94));
    }
    let nextChamber = 0;

    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const nyTarget = lerp(py, endY, 1 / (segs - i + 1));
      const [rxY, rzY] = usableExtentsAtY(nyTarget, spec, margin + 0.06);
      const ang = helixPhase + helixDir * t * helixTurns * Math.PI * 2 + Math.sin(t * 7.3 + s) * 0.45;
      const swayFrac = lerp(0.18, 0.11, t) * (0.7 + 0.5 * Math.sin(t * 9.1 + helixPhase));
      const tx = (anchorNormX + driftNormX * t) * rxY * 0.92 + Math.cos(ang) * rxY * swayFrac;
      const tz = (anchorNormZ + driftNormZ * t) * rzY * 0.92 + Math.sin(ang) * rzY * swayFrac;
      const [nx, ny, nz] = clampInsideBlock(tx, nyTarget, tz, spec, margin + 0.05);
      const curR = lerp(0.026, 0.017, t) * rnd(0.86, 1.14);
      const curH = smoothstep(0.60, 0.98, t);

      capsules.push({ ax: px, ay: py, az: pz, bx: nx, by: ny, bz: nz, ra: prevR, rb: curR, ha: prevH, hb: curH, chain: cId });

      while (nextChamber < chamberTs.length && t >= chamberTs[nextChamber]) {
        const sizeScale = lerp(0.32, 0.18, t) * rnd(0.78, 1.25);
        const shelfDir = ang + rnd(-1.2, 1.2);
        addLobedChamber(nx, ny, nz, Math.max(rxY, rzY) * sizeScale, curH * 0.92, shelfDir);

        if (i < segs - 4 && Math.random() < 0.35) {
          const loopAng = shelfDir + rnd(0.8, 1.8);
          const loopR = rnd(0.08, 0.17);
          const [mx, my, mz] = clampInsideBlock(nx + Math.cos(loopAng) * loopR, ny - rnd(0.07, 0.14), nz + Math.sin(loopAng) * loopR, spec, margin + 0.04);
          const loopId = chainId++;
          capsules.push({ ax: nx, ay: ny, az: nz, bx: mx, by: my, bz: mz, ra: 0.018, rb: 0.016, ha: curH, hb: curH, chain: loopId });
          capsules.push({ ax: mx, ay: my, az: mz, bx: nx, by: Math.max(endY, my - rnd(0.08, 0.14)), bz: nz, ra: 0.016, rb: 0.018, ha: curH, hb: clamp(curH + 0.12, 0, 1), chain: loopId });
        }
        nextChamber++;
      }

      px = nx; py = ny; pz = nz; prevR = curR; prevH = curH;
    }

    const stalactites = Math.random() < 0.5 ? 1 : 2;
    for (let d = 0; d < stalactites; d++) {
      const tipId = chainId++;
      const a = rnd(0, 6.28);
      const [tx, ty, tz] = clampInsideBlock(px + Math.cos(a) * rnd(0.03, 0.12), Math.max(botY + margin, py - rnd(0.14, 0.26)), pz + Math.sin(a) * rnd(0.03, 0.12), spec, margin);
      capsules.push({ ax: px, ay: py, az: pz, bx: tx, by: ty, bz: tz, ra: 0.022, rb: 0.015, ha: 0.82, hb: 1.0, chain: tipId });
      spheres.push({ cx: tx, cy: ty - 0.015, cz: tz, rx: 0.022, ry: 0.036, rz: 0.022, heat: 1.0 });
    }
  }

  return { capsules, spheres, discs };
}

function buildShaftPrimitives(spec, complexity) {
  const topY = spec.hy;
  const botY = -spec.hy;
  const spanY = topY - botY;
  const margin = Math.min(0.10, Math.min(spec.hx, spec.hz) * 0.22);
  const isSlab = spec.type === 4;
  const capsules = [];
  const spheres = [];

  // Organic multi-frequency meandering main shaft filling the vertical span.
  const p1 = rnd(0, 6.28), p2 = rnd(0, 6.28), p3 = rnd(0, 6.28);
  const segs = 28;
  const shaftPts = [];
  let cx = 0, cy = topY - 0.16, cz = 0;
  shaftPts.push({ x: cx, y: cy, z: cz, r: 0.070, h: 0 });

  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const nyTarget = lerp(topY - 0.16, lerp(topY, botY, 0.82), t);
    const [rxY, rzY] = usableExtentsAtY(nyTarget, spec, margin + 0.04);
    const env = Math.sin(Math.min(t * 1.15, 1.0) * Math.PI * 0.92);
    const wx = (Math.sin(t * 4.2 + p1) * 0.65 + Math.cos(t * 9.7 + p2) * 0.25 + Math.sin(t * 17.3 + p3) * 0.1) * rxY * 0.58 * env;
    const wz = (Math.cos(t * 3.6 + p2) * 0.65 + Math.sin(t * 8.9 + p3) * 0.25 + Math.cos(t * 15.1 + p1) * 0.1) * rzY * 0.58 * env;
    const [nx, ny, nz] = clampInsideBlock(wx, nyTarget, wz, spec, margin);
    const pinch = 0.82 + 0.34 * (0.5 + 0.5 * Math.sin(t * 19.0 + p1));
    const r = lerp(0.070, 0.036, t) * pinch;
    const h = smoothstep(0.55, 0.98, t) * 0.78;
    capsules.push({
      ax: cx, ay: cy, az: cz, bx: nx, by: ny, bz: nz,
      ra: shaftPts[i - 1].r, rb: r, ha: shaftPts[i - 1].h, hb: h,
      chain: 1,
    });
    shaftPts.push({ x: nx, y: ny, z: nz, r, h });
    cx = nx; cy = ny; cz = nz;
  }

  // Recursive organic sub-branch helper that reaches outward into the full case silhouette.
  let chainCounter = 2;
  function addFork(start, dirX, dirY, dirZ, startR, len, steps, startH, endH, depth, maxDepth) {
    const chainId = chainCounter++;
    let px = start.x, py = start.y, pz = start.z;
    let vx = dirX, vy = dirY, vz = dirZ;
    const stepL = len / steps;
    let prevR = startR;
    let prevH = startH;

    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      vx += rnd(-0.34, 0.34);
      vy += rnd(-0.24, 0.12) - 0.14;
      vz += rnd(-0.34, 0.34) * (isSlab ? 0.35 : 1.0);
      const vl = Math.hypot(vx, vy, vz) || 1;
      vx /= vl; vy /= vl; vz /= vl;
      const [nx, ny, nz] = clampInsideBlock(px + vx * stepL, Math.max(botY + margin, py + vy * stepL), pz + vz * stepL, spec, margin);
      const curR = Math.max(0.017, lerp(startR, startR * 0.36, t) * rnd(0.86, 1.14));
      const curH = lerp(startH, endH, t);
      capsules.push({ ax: px, ay: py, az: pz, bx: nx, by: ny, bz: nz, ra: prevR, rb: curR, ha: prevH, hb: curH, chain: chainId });

      if (depth < maxDepth && s >= 2 && s < steps - 1 && Math.random() < 0.46) {
        const ang = Math.atan2(vz, vx) + (Math.random() < 0.5 ? 1 : -1) * rnd(0.55, 1.4);
        addFork(
          { x: nx, y: ny, z: nz },
          Math.cos(ang) * rnd(0.45, 0.9),
          rnd(-0.85, -0.3),
          Math.sin(ang) * rnd(0.45, 0.9) * (isSlab ? 0.35 : 1.0),
          curR * rnd(0.68, 0.86),
          len * rnd(0.5, 0.78),
          Math.max(4, Math.floor(steps * 0.68)),
          curH,
          clamp(curH + rnd(0.28, 0.55), 0, 1),
          depth + 1,
          maxDepth,
        );
      }
      px = nx; py = ny; pz = nz; prevR = curR; prevH = curH;
    }

    if (prevH > 0.52 && Math.random() < 0.72) {
      const tr = prevR * rnd(1.5, 2.3);
      spheres.push({
        cx: px + rnd(-0.012, 0.012),
        cy: py - tr * 0.45,
        cz: pz + rnd(-0.012, 0.012),
        rx: tr * rnd(0.75, 1.15),
        ry: tr * rnd(1.25, 1.75),
        rz: tr * rnd(0.75, 1.15),
        heat: clamp(prevH * 1.18, 0, 1),
      });
    }
  }

  // Peel staggered asymmetric branches off the main shaft from 22% down to 100%, scaled to the case extents.
  const numForks = Math.round(lerp(7, 12, complexity));
  const maxSpan = Math.max(spec.hx, spec.hz) * 2.0;
  for (let i = 0; i < numForks; i++) {
    const idx = Math.min(segs, Math.max(5, Math.floor(lerp(segs * 0.22, segs, (i + rnd(0.1, 0.85)) / numForks))));
    const origin = shaftPts[idx];
    const [rxO, rzO] = usableExtentsAtY(origin.y, spec, margin);
    const az = isSlab
      ? (i % 2 === 0 ? 0 : Math.PI) + rnd(-0.38, 0.38)
      : i * 2.39996 + rnd(-0.4, 0.4);
    const isUpperSpur = idx < segs * 0.55;
    const reachScale = Math.max(rxO, rzO) / Math.max(Math.min(spec.hx, spec.hz), 0.35);
    const forkLen = Math.max(spanY * 0.34, maxSpan * 0.42) * (isUpperSpur ? rnd(0.65, 0.95) : rnd(0.85, 1.25)) * Math.min(reachScale, 1.45);
    addFork(
      origin,
      Math.cos(az) * rxO,
      isUpperSpur ? rnd(-0.75, -0.25) : rnd(-1.05, -0.55),
      Math.sin(az) * rzO,
      origin.r * (isUpperSpur ? rnd(0.58, 0.78) : rnd(0.75, 0.92)),
      forkLen,
      isUpperSpur ? 7 : 9,
      origin.h,
      isUpperSpur ? clamp(origin.h + 0.38, 0, 0.85) : 1.0,
      0,
      isUpperSpur ? 1 : 2,
    );
  }
  return { capsules, spheres, discs: [] };
}

// Cathedral termite mound: smoothly arched vertical fluted chimneys bridged by curved galleries.
function buildTermitePrimitives(spec, complexity) {
  const topY = spec.hy;
  const botY = -spec.hy;
  const spanY = topY - botY;
  const margin = Math.min(0.11, Math.min(spec.hx, spec.hz) * 0.24);
  const isSlab = spec.type === 4;
  const capsules = [];
  const spheres = [];
  let chainId = 1;

  const numChimneys = spec.type === 2 ? 3 : Math.round(lerp(4, 6, complexity));
  const chimneyPaths = [];

  for (let c = 0; c < numChimneys; c++) {
    const cId = chainId++;
    const segs = 26;
    const isCenter = !isSlab && c === 0;
    const ang = isSlab ? 0 : ((c - 1) / Math.max(numChimneys - 1, 1)) * Math.PI * 2 + rnd(-0.34, 0.34);
    const slabNormX = isSlab ? ((c / Math.max(numChimneys - 1, 1)) * 2 - 1) * 0.80 : 0;
    const targetFrac = isCenter ? rnd(0.06, 0.18) : rnd(0.50, 0.78);
    const phase = rnd(0, 6.28);
    const archSpan = rnd(0.32, 0.52); // a gradual shoulder, not an elbow
    const pts = [];

    let px = 0, py = topY - 0.16, pz = 0;
    let prevR = isCenter ? 0.062 : 0.052;
    let prevH = 0;
    pts.push({ x: px, y: py, z: pz, h: 0 });

    const endY = botY + margin + spanY * rnd(0.04, 0.14);
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const nyTarget = lerp(topY - 0.16, endY, t);
      const [rxY, rzY] = usableExtentsAtY(nyTarget, spec, margin + 0.06);
      // A smooth flare from the crown into the outer chimney.
      const flare = smoothstep(0.0, archSpan, t);
      const sway = Math.sin(t * 7.2 + phase) * 0.11 * flare;
      const rad = targetFrac * flare;
      const tx = isSlab ? (slabNormX * flare + sway * 0.7) * rxY : Math.cos(ang + sway) * rxY * rad;
      const tz = isSlab ? Math.cos(t * 5.8 + phase) * rzY * 0.28 * flare : Math.sin(ang + sway) * rzY * rad;
      const [nx, ny, nz] = clampInsideBlock(tx, nyTarget, tz, spec, margin + 0.04);
      // Organic cathedral fluting / ribbing along the descending chimney.
      const flute = 0.78 + 0.38 * (0.5 + 0.5 * Math.sin(t * 25.0 + phase));
      const curR = lerp(0.050, 0.028, t) * flute * (isCenter ? 1.2 : 1.0);
      const curH = smoothstep(0.56, 0.98, t);
      capsules.push({ ax: px, ay: py, az: pz, bx: nx, by: ny, bz: nz, ra: prevR, rb: curR, ha: prevH, hb: curH, chain: cId });
      pts.push({ x: nx, y: ny, z: nz, h: curH });
      if (i > 6 && i < segs - 2 && Math.random() < 0.16) {
        const ar = curR * rnd(1.4, 2.0);
        spheres.push({ cx: nx, cy: ny, cz: nz, rx: ar * 1.15, ry: ar * 0.78, rz: ar * 1.15, heat: curH });
      }
      px = nx; py = ny; pz = nz; prevR = curR; prevH = curH;
    }
    chimneyPaths.push(pts);
  }

  // Arched cross-galleries bridging neighboring chimneys at staggered elevations.
  const bridges = Math.round(lerp(8, 15, complexity));
  for (let b = 0; b < bridges; b++) {
    const aIdx = b % numChimneys;
    const bIdx = isSlab ? Math.min(numChimneys - 1, aIdx + 1) : (aIdx + 1 + Math.floor(rnd(0, Math.max(1, numChimneys - 2)))) % numChimneys;
    if (aIdx === bIdx) continue;
    const pa = chimneyPaths[aIdx];
    const pb = chimneyPaths[bIdx];
    const rowA = Math.floor(rnd(6, pa.length - 2));
    const rowB = clamp(rowA + Math.round(rnd(-3, 3)), 6, pb.length - 2);
    const p1 = pa[rowA], p2 = pb[rowB];
    const mid = clampInsideBlock(0.5 * (p1.x + p2.x) + rnd(-0.05, 0.05), 0.5 * (p1.y + p2.y) + rnd(0.05, 0.14), 0.5 * (p1.z + p2.z) + rnd(-0.05, 0.05), spec, margin);
    const hMid = 0.5 * (p1.h + p2.h);
    const bId = chainId++;
    capsules.push({ ax: p1.x, ay: p1.y, az: p1.z, bx: mid[0], by: mid[1], bz: mid[2], ra: 0.025, rb: 0.020, ha: p1.h, hb: hMid, chain: bId });
    capsules.push({ ax: mid[0], ay: mid[1], az: mid[2], bx: p2.x, by: p2.y, bz: p2.z, ra: 0.020, rb: 0.025, ha: hMid, hb: p2.h, chain: bId });
  }
  return { capsules, spheres, discs: [] };
}

// The seeded part of the bake (uses Math.random, so it runs on the page): the burrow's primitives.
function buildBurrowPrimitives({ archetype = "dendritic", shape = "cube", complexity = 0.65 }) {
  const spec = BLOCK_SPECS[shape] || BLOCK_SPECS.cube;
  let prims;
  let blendK = 0.048;

  if (archetype === "antcast") {
    prims = buildAntcastPrimitives(spec, complexity);
    blendK = 0.022;
  } else if (archetype === "shaft") {
    prims = buildShaftPrimitives(spec, complexity);
    blendK = 0.024;
  } else if (archetype === "termite") {
    prims = buildTermitePrimitives(spec, complexity);
    blendK = 0.028;
  } else if (archetype === "brood") {
    prims = buildColonizedTree(spec, {
      attrCount: Math.round(lerp(80, 155, complexity)),
      stepLen: 0.095,
      baseRadius: 0.088,
      minRadius: 0.018,
      wander: 0.36,
      broodChance: 0.3,
      heatPower: 1.5,
    });
    blendK = 0.026;
  } else if (archetype === "filigree") {
    prims = buildColonizedTree(spec, {
      attrCount: Math.round(lerp(130, 220, complexity)),
      stepLen: 0.078,
      baseRadius: 0.056,
      minRadius: 0.014,
      wander: 0.44,
      broodChance: 0.0,
      heatPower: 1.8,
    });
    blendK = 0.018;
  } else {
    // dendritic hero archetype
    prims = buildColonizedTree(spec, {
      attrCount: Math.round(lerp(90, 170, complexity)),
      stepLen: 0.09,
      baseRadius: 0.088,
      minRadius: 0.018,
      wander: 0.40,
      broodChance: 0.08,
      heatPower: 1.55,
    });
    blendK = 0.024;
  }
  return { prims, blendK, shape };
}

// The heavy, deterministic part: rasterize, flood the pour, pack. Returns plain arrays (transferable from a worker).
function rasterizeBurrow({ prims, blendK, shape, T = 112, G = 48 }) {
  const spec = BLOCK_SPECS[shape] || BLOCK_SPECS.cube;
  const voxel = (2 * EXTENT) / T;
  const bandWorld = BAND * voxel;
  const N = T * T * T;
  const distGrid = new Float32Array(N);
  const heatGrid = new Float32Array(N);
  const streamGrid = new Float32Array(N);
  const chainGrid = new Int32Array(N);
  distGrid.fill(bandWorld);
  streamGrid.fill(1.0);
  chainGrid.fill(-1);

  const smin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  };

  const toIdx = (v) => clamp(Math.floor((v + EXTENT) / voxel), 0, T - 1);
  const pad = bandWorld + blendK;

  // Each primitive only into its own bounding box of voxels.
  for (let p = 0; p < prims.capsules.length; p++) {
    const c = prims.capsules[p];
    const rMax = Math.max(c.ra, c.rb) + pad;
    const ix0 = toIdx(Math.min(c.ax, c.bx) - rMax);
    const ix1 = toIdx(Math.max(c.ax, c.bx) + rMax);
    const iy0 = toIdx(Math.min(c.ay, c.by) - rMax);
    const iy1 = toIdx(Math.max(c.ay, c.by) + rMax);
    const iz0 = toIdx(Math.min(c.az, c.bz) - rMax);
    const iz1 = toIdx(Math.max(c.az, c.bz) + rMax);
    const dx = c.bx - c.ax;
    const dy = c.by - c.ay;
    const dz = c.bz - c.az;
    const lenSq = Math.max(dx * dx + dy * dy + dz * dz, 1e-8);

    for (let k = iz0; k <= iz1; k++) {
      const z = -EXTENT + (k + 0.5) * voxel;
      const pz = z - c.az;
      const kOff = k * T * T;
      for (let j = iy0; j <= iy1; j++) {
        const y = -EXTENT + (j + 0.5) * voxel;
        const py = y - c.ay;
        const jkOff = kOff + j * T;
        for (let i = ix0; i <= ix1; i++) {
          const x = -EXTENT + (i + 0.5) * voxel;
          const px = x - c.ax;
          const t = clamp((px * dx + py * dy + pz * dz) / lenSq, 0, 1);
          const d = Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (c.ra + (c.rb - c.ra) * t);
          if (d < bandWorld) {
            const idx = jkOff + i;
            const prev = distGrid[idx];
            // Use sharp min along the same branch chain to eliminate metaball sausage-beading;
            // use tight smin only at distinct branch junctions.
            const cid = c.chain ?? -2;
            const merged = cid >= 0 && chainGrid[idx] === cid ? Math.min(prev, d) : smin(prev, d, blendK);
            if (merged < prev) {
              const hNew = c.ha + (c.hb - c.ha) * t;
              const w = smoothstep(blendK, -blendK * 0.5, d - prev);
              heatGrid[idx] = prev >= bandWorld * 0.99 ? hNew : lerp(heatGrid[idx], hNew, w);
              distGrid[idx] = merged;
              if (d < prev) chainGrid[idx] = cid;
            }
          }
        }
      }
    }
  }

  for (let p = 0; p < prims.spheres.length; p++) {
    const s = prims.spheres[p];
    const rMax = Math.max(s.rx, s.ry, s.rz) + pad;
    const ix0 = toIdx(s.cx - rMax);
    const ix1 = toIdx(s.cx + rMax);
    const iy0 = toIdx(s.cy - rMax);
    const iy1 = toIdx(s.cy + rMax);
    const iz0 = toIdx(s.cz - rMax);
    const iz1 = toIdx(s.cz + rMax);
    for (let k = iz0; k <= iz1; k++) {
      const z = -EXTENT + (k + 0.5) * voxel;
      const qz = z - s.cz;
      const kOff = k * T * T;
      for (let j = iy0; j <= iy1; j++) {
        const y = -EXTENT + (j + 0.5) * voxel;
        const qy = y - s.cy;
        const jkOff = kOff + j * T;
        for (let i = ix0; i <= ix1; i++) {
          const x = -EXTENT + (i + 0.5) * voxel;
          const qx = x - s.cx;
          const k0 = Math.hypot(qx / s.rx, qy / s.ry, qz / s.rz);
          const k1 = Math.hypot(qx / (s.rx * s.rx), qy / (s.ry * s.ry), qz / (s.rz * s.rz)) || 1e-6;
          const d = (k0 * (k0 - 1)) / k1;
          if (d < bandWorld) {
            const idx = jkOff + i;
            const prev = distGrid[idx];
            const merged = smin(prev, d, blendK);
            if (merged < prev) {
              const w = smoothstep(blendK, -blendK * 0.5, d - prev);
              heatGrid[idx] = prev >= bandWorld * 0.99 ? s.heat : lerp(heatGrid[idx], s.heat, w);
              distGrid[idx] = merged;
            }
          }
        }
      }
    }
  }

  for (let p = 0; p < prims.discs.length; p++) {
    const dc = prims.discs[p];
    const rMax = dc.radius * (1 + dc.wobble) + pad;
    const hMax = dc.thickness * 2.2 + dc.radius * 0.2 + pad;
    const ix0 = toIdx(dc.cx - rMax);
    const ix1 = toIdx(dc.cx + rMax);
    const iy0 = toIdx(dc.cy - hMax);
    const iy1 = toIdx(dc.cy + hMax);
    const iz0 = toIdx(dc.cz - rMax);
    const iz1 = toIdx(dc.cz + rMax);
    for (let k = iz0; k <= iz1; k++) {
      const z = -EXTENT + (k + 0.5) * voxel;
      const qz = z - dc.cz;
      const kOff = k * T * T;
      for (let j = iy0; j <= iy1; j++) {
        const y = -EXTENT + (j + 0.5) * voxel;
        const qy = y - dc.cy;
        const jkOff = kOff + j * T;
        for (let i = ix0; i <= ix1; i++) {
          const x = -EXTENT + (i + 0.5) * voxel;
          const qx = x - dc.cx;
          const ly = qy - qx * dc.tiltX - qz * dc.tiltZ;
          const ang = Math.atan2(qz, qx);
          const rim = 1 + dc.wobble * (0.6 * Math.sin(ang * 3 + dc.phase) + 0.4 * Math.cos(ang * 5 - dc.phase * 1.4));
          const radial = Math.hypot(qx, qz) - dc.radius * rim;
          const yScale = ly > 0 ? dc.thickness * 0.72 : dc.thickness * 1.25;
          const vert = Math.abs(ly) - yScale;
          const d = Math.min(Math.max(radial, vert), 0) + Math.hypot(Math.max(radial, 0), Math.max(vert, 0)) - 0.015;
          if (d < bandWorld) {
            const idx = jkOff + i;
            const prev = distGrid[idx];
            const merged = smin(prev, d, blendK);
            if (merged < prev) {
              const w = smoothstep(blendK, -blendK * 0.5, d - prev);
              heatGrid[idx] = prev >= bandWorld * 0.99 ? dc.heat : lerp(heatGrid[idx], dc.heat, w);
              distGrid[idx] = merged;
            }
          }
        }
      }
    }
  }

  // Exact 3D voxel Dijkstra from the top pour hole through the connected metal interior:
  // guarantees a continuous path to the end of every arm first (sorted longest -> shortest),
  // before the bottom-to-top pool swells each reached branch/chamber to full thickness.
  const T2 = T * T;
  {
    const insideThresh = 0.010;
    const dijkDist = new Float32Array(N).fill(1e9);
    const dijkParent = new Int32Array(N).fill(-1);
    const visited = new Uint8Array(N);
    const visitOrder = new Int32Array(N);
    let visitCount = 0;

    // Typed-array binary min-heap for fast O(M log M) Dijkstra on interior voxels.
    const heapIdx = new Int32Array(N);
    const heapKey = new Float32Array(N);
    let heapSize = 0;
    const heapPush = (idx, key) => {
      let c = heapSize++;
      while (c > 0) {
        const p = (c - 1) >> 1;
        if (heapKey[p] <= key) break;
        heapIdx[c] = heapIdx[p];
        heapKey[c] = heapKey[p];
        c = p;
      }
      heapIdx[c] = idx;
      heapKey[c] = key;
    };
    const heapPop = () => {
      const top = heapIdx[0];
      heapSize--;
      if (heapSize > 0) {
        const lastIdx = heapIdx[heapSize];
        const lastKey = heapKey[heapSize];
        let p = 0;
        while (true) {
          let l = (p << 1) + 1;
          if (l >= heapSize) break;
          let r = l + 1;
          let s = r < heapSize && heapKey[r] < heapKey[l] ? r : l;
          if (lastKey <= heapKey[s]) break;
          heapIdx[p] = heapIdx[s];
          heapKey[p] = heapKey[s];
          p = s;
        }
        heapIdx[p] = lastIdx;
        heapKey[p] = lastKey;
      }
      return top;
    };

    // Seed all interior voxels near the upper enclosed crown of the burrow.
    const seedR2 = (spec.holeR + 0.18) * (spec.holeR + 0.18);
    const seedYMin = spec.hy - 0.34;
    let bestFallbackIdx = -1;
    let bestFallbackY = -1e9;
    for (let k = 0; k < T; k++) {
      const z = -EXTENT + (k + 0.5) * voxel;
      const kOff = k * T2;
      for (let j = 0; j < T; j++) {
        const y = -EXTENT + (j + 0.5) * voxel;
        const jkOff = kOff + j * T;
        for (let i = 0; i < T; i++) {
          const idx = jkOff + i;
          if (distGrid[idx] > insideThresh) continue;
          if (y > bestFallbackY) { bestFallbackY = y; bestFallbackIdx = idx; }
          if (y >= seedYMin) {
            const x = -EXTENT + (i + 0.5) * voxel;
            if (x * x + z * z <= seedR2) {
              const d0 = Math.max(0, (spec.hy - y) * 0.5);
              dijkDist[idx] = d0;
              heapPush(idx, d0);
            }
          }
        }
      }
    }
    if (heapSize === 0 && bestFallbackIdx >= 0) {
      dijkDist[bestFallbackIdx] = 0;
      heapPush(bestFallbackIdx, 0);
    }

    // 6-neighbor gravity-biased Dijkstra (down=0.65, sideways=1.0, up=1.50):
    // forms a solid, continuous flowing channel from the top hole down to the ends of the paths.
    const nOff = [-1, 1, -T, T, -T2, T2];
    const nCost = [1.0, 1.0, 0.65, 1.50, 1.0, 1.0];
    while (heapSize > 0) {
      const u = heapPop();
      if (visited[u]) continue;
      visited[u] = 1;
      visitOrder[visitCount++] = u;
      const du = dijkDist[u];
      const i = u % T;
      const rem = (u - i) / T;
      const j = rem % T;
      const k = (rem - j) / T;
      for (let dir = 0; dir < 6; dir++) {
        if ((dir === 0 && i === 0) || (dir === 1 && i === T - 1)) continue;
        if ((dir === 2 && j === 0) || (dir === 3 && j === T - 1)) continue;
        if ((dir === 4 && k === 0) || (dir === 5 && k === T - 1)) continue;
        const v = u + nOff[dir];
        if (visited[v] || distGrid[v] > insideThresh) continue;
        const nd = du + nCost[dir];
        if (nd < dijkDist[v]) {
          dijkDist[v] = nd;
          dijkParent[v] = u;
          heapPush(v, nd);
        }
      }
    }

    // Normalize pure connected Dijkstra arrival time (0 at top pour hole -> 1 at deepest ends)
    // so every cross-section flows as one solid continuous channel without skin-voxel lag.
    let globalMax = 1e-4;
    for (let q = 0; q < visitCount; q++) {
      const dv = dijkDist[visitOrder[q]];
      if (dv > globalMax) globalMax = dv;
    }
    const invGlobalMax = 1 / globalMax;
    for (let q = 0; q < visitCount; q++) {
      const v = visitOrder[q];
      streamGrid[v] = clamp(dijkDist[v] * invGlobalMax, 0.01, 0.99);
    }

    // Dilate streamT into the narrow exterior band (distGrid < bandWorld) so trilinear
    // interpolation right at the d=0 isosurface is exact and never lags toward 1.0.
    const filled = new Uint8Array(visited);
    for (let pass = 0; pass < 4; pass++) {
      const nextFilled = new Uint8Array(filled);
      for (let k = 1; k < T - 1; k++) {
        const kOff = k * T2;
        for (let j = 1; j < T - 1; j++) {
          const jkOff = kOff + j * T;
          for (let i = 1; i < T - 1; i++) {
            const idx = jkOff + i;
            if (filled[idx] || distGrid[idx] >= bandWorld) continue;
            let best = 2.0;
            for (let dir = 0; dir < 6; dir++) {
              const nb = idx + nOff[dir];
              if (filled[nb] && streamGrid[nb] < best) best = streamGrid[nb];
            }
            if (best < 1.5) {
              streamGrid[idx] = best;
              nextFilled[idx] = 1;
            }
          }
        }
      }
      filled.set(nextFilled);
    }
  }

  // Pack into RGBA half floats:
  //   R = narrow-band SDF, G = resting heat, B = Dijkstra longest-first stream arrival, A = bottom-to-top fill level.
  let minMetalY = spec.hy;
  for (let j = 0; j < T; j++) {
    const y = -EXTENT + (j + 0.5) * voxel;
    let found = false;
    for (let k = 0; k < T && !found; k++) {
      const jkOff = k * T2 + j * T;
      for (let i = 0; i < T; i++) {
        if (distGrid[jkOff + i] <= 0) { found = true; break; }
      }
    }
    if (found) { minMetalY = y; break; }
  }

  // Half floats: at 8 bits the distance's rounding showed in the normals and made highlights shimmer as the cast turned.
  const burrowBytes = new Uint16Array(N * 4);
  const half = toHalf;
  const inv2Band = 1 / (2 * bandWorld);
  const invPoolY = 1 / Math.max(spec.hy - minMetalY, 0.2);
  for (let k = 0; k < T; k++) {
    const z = -EXTENT + (k + 0.5) * voxel;
    const kOff = k * T2;
    for (let j = 0; j < T; j++) {
      const y = -EXTENT + (j + 0.5) * voxel;
      const yPool = clamp((y - minMetalY) * invPoolY, 0.01, 0.99);
      const jkOff = kOff + j * T;
      for (let i = 0; i < T; i++) {
        const idx = jkOff + i;
        let d = distGrid[idx];
        if (Math.abs(d) < 0.055) {
          const x = -EXTENT + (i + 0.5) * voxel;
          const macro = (vnoise3(x * 7.5, y * 7.5, z * 7.5) - 0.55) * 0.011;
          const ridge = (Math.abs(vnoise3(x * 17.0, y * 17.0, z * 17.0) * 2 - 1) - 0.52) * 0.008;
          d += clamp(macro + ridge, -0.014, 0.0055);
        }
        const s = clamp(0.5 - d * inv2Band, 0, 1);
        const h = clamp(heatGrid[idx], 0, 1);
        const f = clamp(streamGrid[idx], 0.01, 0.99);
        const o = idx * 4;
        burrowBytes[o] = half(s);
        burrowBytes[o + 1] = half(h);
        burrowBytes[o + 2] = half(f);
        burrowBytes[o + 3] = half(yPool);
      }
    }
  }

  // Build 3D volumetric ember glow field (G³) by downsampling molten heat where inside/near metal,
  // then blurred.
  const GN = G * G * G;
  let glowA = new Float32Array(GN);
  let glowB = new Float32Array(GN);
  const scaleT = T / G;
  for (let k = 0; k < G; k++) {
    const tk = clamp(Math.floor((k + 0.5) * scaleT), 0, T - 1);
    for (let j = 0; j < G; j++) {
      const tj = clamp(Math.floor((j + 0.5) * scaleT), 0, T - 1);
      for (let i = 0; i < G; i++) {
        const ti = clamp(Math.floor((i + 0.5) * scaleT), 0, T - 1);
        const idxT = ti + tj * T + tk * T * T;
        const d = distGrid[idxT];
        if (d < voxel * 1.5) {
          const h = heatGrid[idxT];
          if (h > 0.18) {
            glowA[i + j * G + k * G * G] = Math.pow(h, 1.45);
          }
        }
      }
    }
  }

  // 4 separable box-blur passes.
  const G2 = G * G;
  for (let pass = 0; pass < 4; pass++) {
    // X pass
    for (let k = 0; k < G; k++) {
      for (let j = 0; j < G; j++) {
        const row = j * G + k * G2;
        for (let i = 0; i < G; i++) {
          let sum = glowA[row + i] * 0.4;
          sum += glowA[row + Math.max(i - 1, 0)] * 0.22 + glowA[row + Math.min(i + 1, G - 1)] * 0.22;
          sum += glowA[row + Math.max(i - 2, 0)] * 0.08 + glowA[row + Math.min(i + 2, G - 1)] * 0.08;
          glowB[row + i] = sum;
        }
      }
    }
    // Y pass
    for (let k = 0; k < G; k++) {
      const slice = k * G2;
      for (let i = 0; i < G; i++) {
        for (let j = 0; j < G; j++) {
          let sum = glowB[slice + j * G + i] * 0.4;
          sum += glowB[slice + Math.max(j - 1, 0) * G + i] * 0.22 + glowB[slice + Math.min(j + 1, G - 1) * G + i] * 0.22;
          sum += glowB[slice + Math.max(j - 2, 0) * G + i] * 0.08 + glowB[slice + Math.min(j + 2, G - 1) * G + i] * 0.08;
          glowA[slice + j * G + i] = sum;
        }
      }
    }
    // Z pass
    for (let j = 0; j < G; j++) {
      for (let i = 0; i < G; i++) {
        const col = j * G + i;
        for (let k = 0; k < G; k++) {
          let sum = glowA[col + k * G2] * 0.4;
          sum += glowA[col + Math.max(k - 1, 0) * G2] * 0.22 + glowA[col + Math.min(k + 1, G - 1) * G2] * 0.22;
          sum += glowA[col + Math.max(k - 2, 0) * G2] * 0.08 + glowA[col + Math.min(k + 2, G - 1) * G2] * 0.08;
          glowB[col + k * G2] = sum;
        }
      }
    }
    const tmp = glowA;
    glowA = glowB;
    glowB = tmp;
  }

  let maxGlow = 0.01;
  for (let i = 0; i < GN; i++) if (glowA[i] > maxGlow) maxGlow = glowA[i];
  // Pack tGlow: R = ember glow, G = frost wisps, B = frost blotches, read in one fetch.
  const glowBytes = new Uint8Array(GN * 4);
  const gVoxel = (2 * EXTENT) / G;
  for (let k = 0; k < G; k++) {
    const z = -EXTENT + (k + 0.5) * gVoxel;
    const kOff = k * G2;
    for (let j = 0; j < G; j++) {
      const y = -EXTENT + (j + 0.5) * gVoxel;
      const jkOff = kOff + j * G;
      for (let i = 0; i < G; i++) {
        const x = -EXTENT + (i + 0.5) * gVoxel;
        const idx = jkOff + i;
        const v = clamp(glowA[idx] / maxGlow, 0, 1);
        const rByte = Math.round(Math.pow(v, 0.72) * 255);

        const wisp = fbmCPU(x * 1.45 + 1.3, y * 1.45 - 0.7, z * 1.45 + 2.9, 3);
        const gByte = Math.round(smoothstep(0.28, 0.74, wisp) * 255);

        const wx = vnoise3(x * 1.3 + 1.7, y * 1.3 + 4.3, z * 1.3 + 2.9) - 0.5;
        const wy = vnoise3(x * 1.3 + 8.1, y * 1.3 + 2.4, z * 1.3 + 6.2) - 0.5;
        const wz = vnoise3(x * 1.3 + 3.9, y * 1.3 + 7.7, z * 1.3 + 1.3) - 0.5;
        const macro = fbmCPU((x + wx * 0.45) * 1.25, (y + wy * 0.45) * 1.25, (z + wz * 0.45) * 1.25, 3);
        const med = fbmCPU(x * 3.6 + wx * 0.5, y * 3.6 + wy * 0.5, z * 3.6 + wz * 0.5, 2);
        const bByte = Math.round(smoothstep(0.24, 0.78, macro * 0.68 + med * 0.32) * 255);

        const o = idx * 4;
        glowBytes[o] = rByte;
        glowBytes[o + 1] = gByte;
        glowBytes[o + 2] = bByte;
        glowBytes[o + 3] = 255;
      }
    }
  }

  return { burrowData: burrowBytes, glowData: glowBytes, T, G, voxel, bandWorld };
}

return {EXTENT,BAND,BLOCK_SPECS,ARCHETYPE_NAMES,SHAPE_NAMES,NOISE_SIZE,sharedNoiseBytes,buildBurrowPrimitives,rasterizeBurrow};}
function BRW_GLASS(EXTENT,BAND){
const COMMON_SDF_GLSL = /* glsl */ `
float hash2(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float hash31(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float smax(float a, float b, float k) {
  return -smin(-a, -b, k);
}

// Analytic SDF for all 8 encasing shapes with rounded fillets and vertical fill level (0..1, anchored at y = -hy):
//   0 = cube, 1 = cylinder, 2 = column, 3 = hex, 4 = slab, 5 = dome, 6 = monolith, 7 = paperweight
float sdBlock(vec3 p, int shapeType, vec3 halfSize, float bevel, float holeR, float level) {
  float curHy = max(halfSize.y * level, 0.004);
  float topCur = -halfSize.y + curHy * 2.0;
  float curBevel = min(bevel, min(curHy * 0.85, min(halfSize.x, halfSize.z) * 0.45));
  vec3 ps = vec3(p.x, p.y - (-halfSize.y + curHy), p.z);
  float d;
  if (shapeType == 1) {
    vec2 w = vec2(length(ps.xz) - (halfSize.x - curBevel), abs(ps.y) - (curHy - curBevel));
    d = min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - curBevel;
  } else if (shapeType == 3) {
    // Hexagonal prism (6 crisp crystal facets, rotated 30° for balanced 3-facet 3/4 framing).
    const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
    float r = halfSize.x * 0.866025404 - curBevel;
    vec2 q = abs(ps.zx);
    q -= 2.0 * min(dot(k.xy, q), 0.0) * k.xy;
    vec2 d2 = vec2(
      length(q - vec2(clamp(q.x, -k.z * r, k.z * r), r)) * sign(q.y - r),
      abs(ps.y) - (curHy - curBevel)
    );
    d = min(max(d2.x, d2.y), 0.0) + length(max(d2, 0.0)) - curBevel;
  } else if (shapeType == 5) {
    // Bell jar / cloche: cylindrical walls crowned by a smooth hemispherical dome.
    float hCyl = halfSize.y - halfSize.x;
    float dCap = length(vec3(p.x, max(p.y - hCyl, 0.0), p.z)) - halfSize.x;
    float dBase = (-halfSize.y) - p.y;
    d = smax(dCap, dBase, curBevel);
    if (level < 0.995) d = smax(d, p.y - topCur, curBevel);
  } else if (shapeType == 6) {
    // Tapered square monolith frustum (wide base tapering up toward top pour hole).
    float tf = clamp((p.y + halfSize.y) / (2.0 * halfSize.y), 0.0, 1.0);
    float rad = mix(halfSize.x, halfSize.x * 0.60, tf) - curBevel;
    vec2 qxz = abs(p.xz) - vec2(rad);
    float dSide = (length(max(qxz, 0.0)) + min(max(qxz.x, qxz.y), 0.0)) * 0.985;
    float dY = abs(ps.y) - (curHy - curBevel);
    d = min(max(dSide, dY), 0.0) + length(max(vec2(dSide, dY), 0.0)) - curBevel;
  } else if (shapeType == 7) {
    // Flat-bottomed spherical paperweight lens.
    float dSph = length(p - vec3(0.0, -halfSize.y + 0.60, 0.0)) - 1.12;
    float dBase = (-halfSize.y) - p.y;
    d = smax(dSph, dBase, curBevel);
    if (level < 0.995) d = smax(d, p.y - topCur, curBevel);
  } else {
    // Cube (0), Column (2), Slab (4): rounded box.
    vec3 b = vec3(halfSize.x, curHy, halfSize.z) - vec3(curBevel);
    vec3 q = abs(ps) - b;
    d = length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - curBevel;
  }
  return d;
}

// Tetrahedral gradient offsets; the taps loop so the distance function is compiled once.
vec3 tetraOffset(int i) {
  return i == 0 ? vec3(1.0, -1.0, -1.0) : i == 1 ? vec3(-1.0, -1.0, 1.0) : i == 2 ? vec3(-1.0, 1.0, -1.0) : vec3(1.0);
}

vec3 blockNormal(vec3 p, int shapeType, vec3 halfSize, float bevel, float holeR, float level) {
  vec3 g = vec3(0.0);
  for (int i = 0; i < 4 + uLoop; i++) {
    vec3 k = tetraOffset(i) * 0.0016;
    g += k * sdBlock(p + k, shapeType, halfSize, bevel, holeR, level);
  }
  return normalize(g);
}

vec2 intersectBox(vec3 ro, vec3 rd, vec3 rad) {
  vec3 m = 1.0 / rd;
  vec3 n = m * ro;
  vec3 k = abs(m) * rad;
  vec3 t1 = -n - k;
  vec3 t2 = -n + k;
  return vec2(max(max(t1.x, t1.y), t1.z), min(min(t2.x, t2.y), t2.z));
}

vec3 toLocal(vec3 w, float hy, float rot) {
  float c = cos(-rot), s = sin(-rot);
  vec3 p = w - vec3(0.0, hy, 0.0);
  return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
}

vec3 dirToLocal(vec3 d, float rot) {
  float c = cos(-rot), s = sin(-rot);
  return vec3(d.x * c - d.z * s, d.y, d.x * s + d.z * c);
}

vec3 dirToWorld(vec3 d, float rot) {
  float c = cos(rot), s = sin(rot);
  return vec3(d.x * c - d.z * s, d.y, d.x * s + d.z * c);
}

vec3 posToWorld(vec3 p, float hy, float rot) {
  float c = cos(rot), s = sin(rot);
  return vec3(p.x * c - p.z * s, p.y + hy, p.x * s + p.z * c);
}

`;

const INTERIOR_FRAGMENT = /* glsl */ `
precision highp float;
precision highp sampler3D;
// Always 0: a bound the shader compiler can't see through keeps loops as loops (Direct3D unrolls fixed ones, slowly).
uniform int uLoop;

uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler3D tBurrow;
uniform sampler3D tGlow;
uniform sampler3D tNoise;
uniform float uMarks;
uniform float uMarkScale;

// Solid frost: a 3D field in the block's own space, read wherever the ray meets the glass, so every shape gets it
// without any mapping; tNoise carries each sample's gradient for the sheen.
// How frosted the surface is at p: an even sanded haze, softly uneven, heavier toward the edges.
float surfaceFrost3D(vec3 p, vec3 n, vec3 halfSize) {
  vec3 ap = abs(p) / max(halfSize, vec3(0.01));
  float faceEdge = max(min(ap.x, ap.z), max(min(ap.x, ap.y), min(ap.y, ap.z)));
  float edgeBoost = smoothstep(0.6, 0.98, faceEdge) * 0.22;
  float uneven = textureLod(tNoise, p * 0.06 + 0.41, 0.0).r;
  return clamp(0.45 + 0.3 * (uneven - 0.5) + edgeBoost, 0.05, 1.0);
}

uniform mat4 inverseViewProjection;
uniform mat4 viewProjection;
uniform vec3 cameraPos;
uniform vec3 uPlinthHalf;
uniform float uPixelAngle;
uniform float uLift;
uniform vec2 uJitter;

uniform samplerCube envMap;
uniform float envMapMaxLod;
uniform float envIntensity;
uniform mat3 envRotation;
uniform vec3 lightDirection;
uniform vec3 lightColor;

uniform int uShapeType;
uniform vec3 uHalfSize;
uniform float uBevel;
uniform float uHoleR;
uniform float uStrata;
uniform float uBlockRot;
uniform float uGlassMix;
uniform float uFrost;
uniform float uIor;
uniform float uHeatIntensity;
uniform float uGrain;
uniform float uBubbles;
uniform float uPour;
uniform float uPourHeat;
uniform float uPourClock;
uniform float uPourRate;
uniform float uCoolTime;
uniform float uPulseTime;
uniform float uVoxel;
uniform float uUltra;

uniform vec3 uMetalColor;
uniform float uMetalRough;
uniform float uMetalness;
uniform float uUnderRough;
uniform float uFinishMode;

in vec2 vUv;
layout(location = 0) out vec4 outColor;

const float EXTENT = ${EXTENT.toFixed(4)};
const float INV_2EXT = ${(0.5 / EXTENT).toFixed(6)};
const float TWO_BAND = ${(2 * BAND).toFixed(2)};

${COMMON_SDF_GLSL}

vec3 sampleEnv(vec3 d, float rough) {
  return textureLod(envMap, envRotation * d, envMapMaxLod * clamp(rough, 0.0, 1.0)).rgb * envIntensity;
}

vec3 sampleBackground(vec3 worldPos, vec3 worldDir, float dist) {
  // Heading down onto the plinth top (y = 0, the block's base): stop there, not somewhere inside the plinth.
  if (worldDir.y < -0.01) {
    float tTop = worldPos.y / -worldDir.y;
    vec3 hitTop = worldPos + worldDir * tTop;
    if (tTop < dist && all(lessThan(abs(hitTop.xz), uPlinthHalf.xz))) dist = max(tTop, 0.0);
  }
  vec4 clip = viewProjection * vec4(worldPos + worldDir * dist, 1.0);
  vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.06), uv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - uv);
  float on = clip.w > 0.0 ? edge.x * edge.y : 0.0;
  return mix(sampleEnv(worldDir, 0.25), textureLod(tScene, clamp(uv, 0.002, 0.998), 0.0).rgb, on);
}

// One lookup of tBurrow: R = distance, G = resting heat, B = when the stream reaches it, A = when the pool fills it.
float burrowSdf(vec3 q, out float heat) {
  vec3 uvw = q * INV_2EXT + 0.5;
  if (any(lessThan(uvw, vec3(0.005))) || any(greaterThan(uvw, vec3(0.995)))) {
    heat = 0.0;
    return TWO_BAND * 0.5 * uVoxel;
  }
  vec4 s = textureLod(tBurrow, uvw, 0.0);
  float restHeat = s.y;
  float streamT = s.z;
  float poolT = s.w;
  float d = (0.5 - s.x) * TWO_BAND * uVoxel;
  if (uPour < 0.999) {
    // Stage 1 (0 -> 0.48): leading front of falling molten blobs races from the top pour hole to the branch ends.
    float streamProg = clamp(uPour / 0.48, 0.0, 1.0);
    float frontT = mix(-0.04, 1.08, streamProg);
    float dStreamTip = (streamT - frontT) * 0.55;

    // Smooth, C-infinity downward-traveling blob waves driven strictly monotonically by uPour
    // (no fract() discontinuities and no uPulseTime phase rewind at the end of the pour).
    float blobAmp = 1.0 - smoothstep(0.72, 0.95, uPour);
    float ph1 = (streamT * 4.8 - uPour * 6.4) * 6.283185 + 0.65 * sin(q.x * 2.4 + q.z * 2.1);
    float ph2 = (streamT * 7.6 - uPour * 9.0) * 6.283185 + 0.75 * cos(q.z * 2.8 - q.x * 2.0);
    float w1 = 0.5 + 0.5 * cos(ph1);
    w1 *= w1;
    float w2 = 0.5 + 0.5 * cos(ph2);
    w2 *= w2;
    float leadBlob = smoothstep(0.14, 0.0, abs((frontT - 0.04) - streamT));
    float blobMask = clamp(max(max(w1, w2 * 0.72), leadBlob), 0.0, 1.0);

    // Pinch between globs into rounded falling molten droplets, fading smoothly to 0 near full.
    float gapShrink = mix(0.032, 0.012, smoothstep(0.0, 0.85, streamT)) * blobAmp;
    float blobShrink = mix(gapShrink, 0.0, blobMask);
    float dBlobs = smax(d + blobShrink, dStreamTip, 0.018);

    // Stage 2 (0.32 -> 0.96): falling blobs accumulate at the bottom ends and back-fill bottom-to-top to full cast.
    float poolProg = smoothstep(0.32, 0.96, uPour);
    float dPoolLevel = (poolT - mix(-0.04, 1.08, poolProg)) * 0.60;
    float dPool = smax(d, max(dPoolLevel, dStreamTip), 0.024);

    // Smooth viscous meniscus where falling blobs merge into the rising pool;
    // conservative 0.65 Lipschitz scale preserves the exact zero isosurface while preventing raymarch overstepping.
    float dPour = smin(dBlobs, dPool, 0.020);
    float activePour = 1.0 - smoothstep(0.95, 0.998, uPour);
    d = mix(d, dPour * 0.65, activePour);
  }
  // Temperature: the embers at rest (orange), and the poured metal: molten from when the front reaches it until the
  // pour ends, then cooling, the first metal in first (the deep ends last), with the fresh front hotter still.
  heat = restHeat * uHeatIntensity * 0.85;
  float arrived = 0.48 * (streamT + 0.04) / 1.12 / uPourRate;
  float age = uPourClock - arrived;
  if (age > -0.05) {
    float since = uPourClock - 1.0 / uPourRate - arrived * uPourRate * 1.5;
    float molten = 1.1 * exp(-max(since, 0.0) / uCoolTime);
    float front = 1.3 * exp(-max(age, 0.0) / 0.5);
    heat = max(heat, max(molten, front));
  }
  return d;
}

float burrowSdfOnly(vec3 q) {
  float h;
  return burrowSdf(q, h);
}

vec3 burrowNormal(vec3 q) {
  float e = max(uVoxel * 0.75, 0.005);
  vec3 g = vec3(0.0);
  for (int i = 0; i < 4 + uLoop; i++) {
    vec3 k = tetraOffset(i) * e;
    g += k * burrowSdfOnly(q + k);
  }
  float gl = length(g);
  return gl > 1e-5 ? g / gl : vec3(0.0, 1.0, 0.0);
}

vec3 sampleGlowWispBlotch(vec3 q) {
  vec3 uvw = q * INV_2EXT + 0.5;
  if (any(lessThan(uvw, vec3(0.01))) || any(greaterThan(uvw, vec3(0.99)))) return vec3(0.0, 0.4, 0.5);
  return textureLod(tGlow, uvw, 0.0).rgb;
}

vec3 moltenRamp(float t) {
  t = clamp(t, 0.0, 1.4);
  vec3 c1 = vec3(0.75, 0.08, 0.005);
  vec3 c2 = vec3(1.0, 0.24, 0.01);
  vec3 c3 = vec3(1.0, 0.46, 0.05);
  vec3 c4 = vec3(1.0, 0.94, 0.72);
  vec3 col = mix(vec3(0.0), c1, smoothstep(0.16, 0.42, t));
  col = mix(col, c2, smoothstep(0.38, 0.66, t));
  col = mix(col, c3, smoothstep(0.62, 0.92, t));
  col = mix(col, c4, smoothstep(0.88, 1.28, t));
  return col;
}

// GGX key + studio environment, with sand-cast relief and pores from the tileable tNoise.
vec3 shadeMetal(vec3 q, vec3 nObj, vec3 viewDirObj, float heat, vec3 toLightObj, float breath) {
  float underside = smoothstep(-0.15, -0.78, nObj.y);
  // Keep a permanent visible cast-metal sand grain floor even at Grain=0 and on undersides.
  float grainEff = mix(0.2, 1.25, uGrain);
  float gMask = grainEff * mix(1.0, 0.52, underside);

  // Detail is faded out once its features get under about two pixels (they would only sparkle), and roughness takes
  // over what is lost. tNoise has 12 features per unit of its coordinates.
  float footprint = length(posToWorld(q, uHalfSize.y + uLift, uBlockRot) - cameraPos) * uPixelAngle;
  float wFine = smoothstep(1.5, 3.0, 1.0 / (12.0 * 6.5) / footprint);
  float wGrit = smoothstep(1.5, 3.0, 1.0 / (12.0 * 19.5) / footprint);
  vec4 nCoarse = textureLod(tNoise, q * 1.8, 0.0);
  vec4 nFine = textureLod(tNoise, q * 6.5 + vec3(0.37, 0.19, 0.61), 0.0);
  vec4 nGrit = textureLod(tNoise, q * 19.5 + vec3(0.71, 0.43, 0.17), 0.0);
  vec3 bumpG = (nCoarse.gba * 2.0 - 1.0) * 0.42 + (nFine.gba * 2.0 - 1.0) * 0.36 * wFine + (nGrit.gba * 2.0 - 1.0) * 0.44 * wGrit;
  float gritCoarse = nCoarse.r;
  float ridge = abs(nFine.r * 2.0 - 1.0);
  float fineVal = nFine.r * 0.45 + nGrit.r * 0.55;
  float pit = smoothstep(0.24, 0.76, gritCoarse) * 0.42 + ridge * 0.24 + fineVal * 0.34;

  vec3 N = normalize(nObj - bumpG * 0.68 * gMask);

  // Crisp round trapped-gas pores & pinholes on the cast metal surface (3 scales, patchy upward clustering).
  float poreAO = 1.0;
  if (uBubbles > 0.01) {
    float patchMask = smoothstep(0.20, 0.72, gritCoarse) * (0.62 + 0.38 * smoothstep(-0.25, 0.65, nObj.y));
    float density = clamp(uBubbles * (0.55 + 0.75 * patchMask), 0.0, 1.0);
    // Layer 1: medium-large round air-pocket holes (freq 18).
    vec3 p1 = q * 18.0;
    vec3 c1 = floor(p1);
    float h1 = hash31(c1 + 19.3);
    float th1 = mix(0.96, 0.12, density);
    if (h1 > th1 && footprint < 0.006) {
      vec3 off1 = (vec3(hash31(c1 + 3.1), hash31(c1 + 7.7), hash31(c1 + 13.9)) - 0.5) * 0.32;
      vec3 v1 = fract(p1) - 0.5 - off1;
      float d1 = length(v1);
      float r1 = mix(0.13, 0.31, clamp((h1 - th1) / max(1.0 - th1, 1e-3), 0.0, 1.0)) * (0.72 + 0.34 * uBubbles);
      if (d1 < r1) {
        float inside1 = 1.0 - smoothstep(r1 * 0.68, r1, d1);
        vec3 tang1 = v1 - nObj * dot(v1, nObj);
        float tl1 = length(tang1);
        if (tl1 > 1e-4) {
          vec3 bowlN = normalize(nObj * 0.32 - (tang1 / tl1) * 0.95);
          N = normalize(mix(N, bowlN, inside1 * 0.94));
        }
        poreAO = min(poreAO, mix(1.0, 0.04, inside1 * smoothstep(r1, r1 * 0.35, d1)));
      }
    }
    // Layer 2: small circular pinholes (freq 34).
    vec3 p2 = q * 34.0;
    vec3 c2 = floor(p2);
    float h2 = hash31(c2 + 41.7);
    float th2 = mix(0.94, 0.06, density);
    if (h2 > th2 && footprint < 0.0035) {
      vec3 off2 = (vec3(hash31(c2 + 5.3), hash31(c2 + 11.1), hash31(c2 + 29.7)) - 0.5) * 0.32;
      vec3 v2 = fract(p2) - 0.5 - off2;
      float d2 = length(v2);
      float r2 = mix(0.13, 0.29, clamp((h2 - th2) / max(1.0 - th2, 1e-3), 0.0, 1.0)) * (0.72 + 0.32 * uBubbles);
      if (d2 < r2) {
        float inside2 = 1.0 - smoothstep(r2 * 0.64, r2, d2);
        vec3 tang2 = v2 - nObj * dot(v2, nObj);
        float tl2 = length(tang2);
        if (tl2 > 1e-4) {
          vec3 bowlN2 = normalize(nObj * 0.28 - (tang2 / tl2) * 0.96);
          N = normalize(mix(N, bowlN2, inside2 * 0.94));
        }
        poreAO = min(poreAO, mix(1.0, 0.05, inside2 * smoothstep(r2, r2 * 0.30, d2)));
      }
    }
    // Layer 3: dense fine micro-pinholes at higher Bubbles settings (freq 58).
    if (uBubbles > 0.20 && footprint < 0.002) {
      vec3 p3 = q * 58.0;
      vec3 c3 = floor(p3);
      float h3 = hash31(c3 + 73.1);
      float th3 = mix(0.94, 0.08, clamp((density - 0.15) * 1.18, 0.0, 1.0));
      if (h3 > th3) {
        vec3 off3 = (vec3(hash31(c3 + 2.7), hash31(c3 + 9.3), hash31(c3 + 17.5)) - 0.5) * 0.32;
        vec3 v3 = fract(p3) - 0.5 - off3;
        float d3 = length(v3);
        float r3 = mix(0.14, 0.28, clamp((h3 - th3) / max(1.0 - th3, 1e-3), 0.0, 1.0));
        if (d3 < r3) {
          float inside3 = 1.0 - smoothstep(r3 * 0.55, r3, d3);
          poreAO = min(poreAO, mix(1.0, 0.07, inside3));
        }
      }
    }
  }

  vec3 Nw = normalize(dirToWorld(N, uBlockRot));
  vec3 Vw = normalize(dirToWorld(viewDirObj, uBlockRot));
  vec3 Lw = normalize(lightDirection);

  float aoTap[2];
  for (int i = 0; i < 2 + uLoop; i++) {
    float h = i == 0 ? 0.045 : 0.12;
    aoTap[i] = clamp(burrowSdfOnly(q + nObj * h) / h, 0.0, 1.0);
  }
  float ao1 = aoTap[0], ao2 = aoTap[1];
  float ao = mix(0.24, 1.0, ao1 * 0.55 + ao2 * 0.45) * poreAO;

  float localGlow = sampleGlowWispBlotch(q + nObj * 0.06).r * max(uHeatIntensity, uPourHeat * 0.85) * breath;
  float heatJitter = (gritCoarse - 0.5) * 0.22 * uGrain;
  float temp = clamp((heat + heatJitter * smoothstep(0.08, 0.4, heat)) * breath, 0.0, 1.35);

  vec3 albedo = uMetalColor * mix(mix(0.52, 1.24, pit), 1.15, underside * 0.65);
  float rough = clamp(mix(uMetalRough + (0.55 - pit) * 0.42 * gMask, uUnderRough, underside * 0.82) + 0.08 * gMask * (1.0 - wGrit) + 0.06 * (1.0 - wFine), 0.06, 0.88);
  float metal = uMetalness;

  // Mode 1: Copper with subtle oxidized turquoise-verdigris patina in deep recesses.
  if (uFinishMode > 0.5 && uFinishMode < 1.5) {
    float patina = smoothstep(0.76, 0.30, ao) * smoothstep(0.62, 0.22, pit) * (0.55 + 0.45 * gritCoarse);
    albedo = mix(albedo, vec3(0.24, 0.58, 0.48), patina * 0.82);
    rough = mix(rough, 0.78, patina * 0.85);
    metal = mix(metal, 0.08, patina * 0.9);
  }

  // Mode 2: Oxidized bismuth with thin-film iridescent oxide interference (cobalt, violet, gold, teal).
  if (uFinishMode > 1.5 && uFinishMode < 2.5) {
    float ndvI = clamp(dot(Nw, Vw), 0.0, 1.0);
    float phase = (1.0 - ndvI) * 5.6 + gritCoarse * 3.8 + q.y * 1.15;
    vec3 irid = 0.56 + 0.44 * cos(phase + vec3(0.0, 2.094, 4.189));
    albedo = mix(albedo, irid * vec3(1.06, 0.96, 1.18), 0.74 * (0.45 + 0.55 * ao));
  }

  // Mode 3: Heat-tempered / blued steel with straw -> violet -> royal indigo temper bands above the molten zone.
  if (uFinishMode > 2.5) {
    float temper = clamp(heat * (0.65 + 0.45 * uHeatIntensity) + (gritCoarse - 0.5) * 0.14 + smoothstep(0.35, -0.75, q.y / max(uHalfSize.y, 0.1)) * 0.28, 0.0, 1.0);
    vec3 straw = vec3(0.84, 0.68, 0.36);
    vec3 violet = vec3(0.48, 0.24, 0.56);
    vec3 indigo = vec3(0.14, 0.32, 0.78);
    vec3 tealBlue = vec3(0.24, 0.48, 0.72);
    vec3 tCol = albedo;
    tCol = mix(tCol, straw, smoothstep(0.08, 0.22, temper) * (1.0 - smoothstep(0.22, 0.34, temper)));
    tCol = mix(tCol, violet, smoothstep(0.20, 0.34, temper) * (1.0 - smoothstep(0.34, 0.48, temper)));
    tCol = mix(tCol, indigo, smoothstep(0.30, 0.46, temper) * (1.0 - smoothstep(0.56, 0.76, temper)));
    tCol = mix(tCol, tealBlue, smoothstep(0.52, 0.72, temper) * (1.0 - smoothstep(0.76, 0.95, temper)));
    albedo = mix(albedo, tCol, 0.88);
  }

  float moltenZone = smoothstep(0.22, 0.85, temp);
  albedo *= mix(1.0, 0.18, smoothstep(0.14, 0.55, temp));
  rough = mix(rough, 0.22, moltenZone * 0.7);
  metal = mix(metal, 0.25, moltenZone * 0.85);

  float ndv = max(dot(Nw, Vw), 0.001);
  float ndl = max(dot(Nw, Lw), 0.0);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);

  vec3 R = reflect(-Vw, Nw);
  vec3 envSpec = sampleEnv(R, rough);
  vec3 envDiff = sampleEnv(Nw, 0.92);

  vec3 H = normalize(Lw + Vw);
  float ndh = max(dot(Nw, H), 0.0);
  float a2 = rough * rough;
  float denom = ndh * ndh * (a2 - 1.0) + 1.0;
  float D = a2 / max(3.14159 * denom * denom, 1e-4);
  vec3 directSpec = lightColor * (D * 0.18) * F * ndl;
  vec3 directDiff = lightColor * (1.0 - metal) * albedo * (ndl / 3.14159) * 0.52;

  vec3 warmBounce = vec3(1.0, 0.38, 0.06) * localGlow * albedo * (0.45 + 0.55 * underside) * 0.85;

  vec3 lit = (directDiff + directSpec + envDiff * albedo * (1.0 - metal) * 0.78 + envSpec * F * (1.15 - rough * 0.45)) * ao + warmBounce;

  if (temp > 0.14) {
    // Moderate, so tone mapping keeps the orange instead of washing it to peach.
    float glowPow = pow(temp, 1.7) * 3.4;
    lit += moltenRamp(temp) * glowPow;
  }
  return lit;
}

vec3 shadeMetalTIR(vec3 q, vec3 nObj, vec3 viewDirObj, float heat, float breath) {
  vec3 Nw = normalize(dirToWorld(nObj, uBlockRot));
  vec3 Vw = normalize(dirToWorld(viewDirObj, uBlockRot));
  vec3 Lw = normalize(lightDirection);
  float ndv = clamp(dot(Nw, Vw), 0.001, 0.9999);
  float temp = clamp(heat * breath, 0.0, 1.35);
  vec3 baseCol = uMetalColor;
  if (uFinishMode > 1.5 && uFinishMode < 2.5) {
    baseCol = mix(baseCol, 0.56 + 0.44 * cos((1.0 - ndv) * 5.6 + q.y * 1.15 + vec3(0.0, 2.094, 4.189)), 0.72);
  } else if (uFinishMode > 2.5) {
    baseCol = mix(baseCol, vec3(0.18, 0.36, 0.78), smoothstep(0.15, 0.65, heat));
  }
  vec3 F0 = mix(vec3(0.04), baseCol, uMetalness);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);
  vec3 envSpec = sampleEnv(reflect(-Vw, Nw), uMetalRough + 0.08);
  vec3 albedo = baseCol * mix(1.0, 0.2, smoothstep(0.14, 0.55, temp));
  // Polished metal has almost no diffuse: the key shows as a highlight, not a matte wash.
  vec3 H = normalize(Lw + Vw);
  float spec = pow(max(dot(Nw, H), 0.0), 2.0 / max(uMetalRough * uMetalRough, 0.004)) * 0.6;
  vec3 lit = envSpec * F + lightColor * max(dot(Nw, Lw), 0.0) * (albedo * 0.35 * (1.0 - uMetalness) + F * spec);
  if (temp > 0.14) {
    lit += moltenRamp(temp) * pow(temp, 1.7) * 3.4;
  }
  return lit;
}

// Decoupled 3D crossing:
//   A: sphere-trace tBurrow to the metal or out of the glass.
//   B: integrate the glow and wisps (tGlow) over that stretch in a few fixed steps.
vec4 crossing(vec3 p, vec3 dir, float jitter, vec3 toLightObj, float breath, bool isTIR, out vec3 exitPoint, out float hitDist, out float metalHeat) {
  float curHy = max(uHalfSize.y * uGlassMix, 0.004);
  vec3 pBox = vec3(p.x, p.y - (-uHalfSize.y + curHy), p.z);
  float tExitEst = max(intersectBox(pBox, dir, vec3(uHalfSize.x, curHy, uHalfSize.z)).y, 0.02);
  bool isBoxShape = (uShapeType == 0 || uShapeType == 2 || uShapeType == 4);
  float checkGlassAfter = isBoxShape ? max(tExitEst - uBevel * 1.8 - 0.04, 0.0) : 0.0;

  // Phase A: Pure burrow SDF sphere-trace.
  float t = 0.008;
  float lastD = -0.002;
  float lastStride = 0.008;
  bool hitMetal = false;
  bool leftGlass = false;
  float hitHeat = 0.0;
  int maxSteps = isTIR ? 36 : 48;
  float minStride = isTIR ? 0.009 : 0.007;

  // Steps also stop short of the glass's surface, so where the ray leaves never depends on how far the metal is.
  float glassRoom = 1e3;
  for (int i = 0; i < 48 + uLoop; i++) {
    if (i >= maxSteps) break;
    vec3 q = p + dir * t;
    if (t >= checkGlassAfter) {
      float dGlass = sdBlock(q, uShapeType, uHalfSize, uBevel, uHoleR, uGlassMix);
      if (dGlass > 0.0) {
        if (i > 0) {
          t -= lastStride * dGlass / max(dGlass - lastD, 1e-4);
          leftGlass = true;
          break;
        }
        dGlass = -0.002;
      }
      lastD = dGlass;
      glassRoom = -dGlass;
    }

    float heat;
    // The reflected bounce ignores the metal: it carries only the smooth glow and what lies beyond, so its mirrored
    // copies stay soft instead of flickering cast-shaped edges.
    heat = 0.0;
    float dBurrow = isTIR ? 1.0 : burrowSdf(q, heat);
    if (dBurrow < 0.002) {
      // Binary-refine the metal surface hit on both primary and TIR rays to eliminate step-slice contour rings.
      float tLo = max(t - lastStride, 0.0);
      float tHi = t;
      for (int r = 0; r < 4 + uLoop; r++) {
        float tm = 0.5 * (tLo + tHi);
        if (burrowSdfOnly(p + dir * tm) < 0.0) tHi = tm;
        else tLo = tm;
      }
      t = tHi;
      burrowSdf(p + dir * t, heat);
      hitHeat = heat;
      hitMetal = true;
      break;
    }

    float stride = max(min(dBurrow * 0.90, glassRoom), minStride);
    if (t < checkGlassAfter) stride = min(stride, max(tExitEst - t, minStride));
    lastStride = stride;
    t += stride;
    if (t > tExitEst + 0.04) {
      t = tExitEst;
      leftGlass = true;
      break;
    }
  }

  if (!hitMetal && !leftGlass) {
    for (int i = 0; i < 12 + uLoop; i++) {
      float d = sdBlock(p + dir * t, uShapeType, uHalfSize, uBevel, uHoleR, uGlassMix);
      if (d > 0.0) break;
      t += max(-d, 0.025);
    }
  }

  hitDist = max(t, 0.005);
  exitPoint = p + dir * hitDist;

  // Phase B: Decoupled volumetric scattering integration along [0, hitDist]
  // Fast: 6 steps (3 for the bounce). Ultra: 12 (6), plus seed bubbles.
  int volSteps = uUltra > 0.5 ? (isTIR ? 6 : 12) : (isTIR ? 3 : 6);
  float ds = hitDist / float(volSteps);
  vec3 acc = vec3(0.0);
  float through = 1.0;
  vec3 lastCell = vec3(-1e3);

  for (int i = 0; i < 12 + uLoop; i++) {
    if (i >= volSteps) break;
    float st = (float(i) + 0.15 + jitter * 0.7) * ds;
    vec3 q = p + dir * st;

    float strata = 0.0;
    if (uStrata > 0.01) {
      float b1 = sin(q.y * 13.5 + 0.7 * sin(q.x * 2.4)) * 0.5 + 0.5;
      float b2 = sin(q.y * 29.0 + 1.3) * 0.5 + 0.5;
      strata = uStrata * (smoothstep(0.55, 0.92, b1) * 0.7 + smoothstep(0.65, 0.95, b2) * 0.3);
    }

    vec3 gwb = sampleGlowWispBlotch(q);
    float pourGlowScale = smoothstep(0.16, 0.92, uPour) * (1.0 + 0.35 * uPourHeat);
    float gVal = gwb.r * uHeatIntensity * breath * pourGlowScale;
    float wispMask = gwb.g;
    vec3 emberScatter = mix(vec3(1.0, 0.26, 0.02), vec3(1.0, 0.68, 0.18), gVal) * gVal * (0.42 + (0.65 + 0.55 * wispMask) * uFrost + strata * 0.35);
    float frostDensity = (0.10 + (0.22 + 0.34 * wispMask) * uFrost + strata * 0.38);
    // In a dark gallery the frost inside scatters little light of its own: a faint grey veil, not fog.
    vec3 frostCol = vec3(0.045, 0.047, 0.05) * (0.68 + 0.32 * clamp(q.y / uHalfSize.y, -1.0, 1.0)) * (0.78 + 0.45 * wispMask);
    float atten = exp(-frostDensity * ds);
    acc += through * (frostCol * (1.0 - atten) + emberScatter * ds * 1.3);
    through *= atten * (1.0 - 0.10 * ds);

    // Fine suspended seed micro-bubbles in Ultra mode (bounce 1).
    if (uUltra > 0.5 && !isTIR && uGlassMix > 0.5) {
      vec3 cell = floor(q * 18.0);
      if (cell != lastCell) {
        lastCell = cell;
        if (hash31(cell + 3.7) > 0.992) {
          vec3 c = (cell + 0.25 + 0.5 * vec3(hash31(cell + 1.1), hash31(cell + 2.2), hash31(cell + 5.5))) / 18.0;
          float r = length(cross(c - p, dir));
          float speck = smoothstep(0.0055, 0.0, r);
          acc += through * speck * (vec3(0.45) + emberScatter * 1.6);
        }
      }
    }
  }

  // A metal hit is shaded by the caller (one shading call site for every hit); .a is then its weight.
  metalHeat = hitMetal ? hitHeat : -1.0;
  return vec4(acc, through);
}

// The cast where a ray hit it.
vec3 shadeHit(vec3 q, vec3 dir, float heat, bool tir, vec3 toLightObj, float breath) {
  vec3 nB = burrowNormal(q);
  return (tir && uUltra < 0.5) ? shadeMetalTIR(q, nB, -dir, heat, breath) : shadeMetal(q, nB, -dir, heat, toLightObj, breath);
}

void main() {
  vec3 baseScene = textureLod(tScene, vUv, 0.0).rgb;
  // Rays nudged by this frame's sub-pixel jitter (the glass's own TAA resolves it).
  vec2 ndc = (vUv + uJitter) * 2.0 - 1.0;
  vec4 pNear = inverseViewProjection * vec4(ndc, -1.0, 1.0);
  vec4 pFar = inverseViewProjection * vec4(ndc, 1.0, 1.0);
  vec3 roW = cameraPos;
  vec3 rdW = normalize(pFar.xyz / pFar.w - pNear.xyz / pNear.w);

  // FX Lab: the scene pass stores the distance along the view ray in alpha.
  float sceneDist = textureLod(tDepth, vUv, 0.0).a;

  vec3 ro = toLocal(roW, uHalfSize.y + uLift, uBlockRot);
  vec3 rd = dirToLocal(rdW, uBlockRot);
  vec2 boxHit = intersectBox(ro, rd, uHalfSize + vec3(0.008));
  if (boxHit.x > boxHit.y || boxHit.y < 0.0) {
    outColor = vec4(baseScene, 0.0);
    return;
  }

  vec3 toLightObj = dirToLocal(normalize(lightDirection), uBlockRot);
  float breath = 0.90 + 0.10 * sin(uPulseTime * 1.45);
  float jitter = hash2(gl_FragCoord.xy);

  // 1) Find where the ray hits the frosted glass encasing using a tight AABB matched to the current fill level.
  float glassFade = smoothstep(0.003, 0.09, uGlassMix);
  float tGlass = 1e5;
  bool hitGlass = false;
  if (glassFade > 0.001) {
    float curHy = max(uHalfSize.y * uGlassMix, 0.004);
    vec3 gCenter = vec3(0.0, -uHalfSize.y + curHy, 0.0);
    vec2 gBox = intersectBox(ro - gCenter, rd, vec3(uHalfSize.x, curHy, uHalfSize.z) + vec3(0.0002));
    if (gBox.x <= gBox.y && gBox.y > 0.0) {
      float tg = max(gBox.x, 0.0);
      float tMax = min(gBox.y + 0.01, sceneDist);
      for (int i = 0; i < 64 + uLoop; i++) {
        float d = sdBlock(ro + rd * tg, uShapeType, uHalfSize, uBevel, uHoleR, uGlassMix);
        if (d < 0.0008) {
          hitGlass = true;
          tGlass = tg;
          break;
        }
        tg += max(d, 0.0005);
        if (tg > tMax) break;
      }
    }
  }

  // Metal hits along the way, shaded together at the end: where, from which direction, how hot, with what weight.
  vec3 hitQ[2];
  vec3 hitDir[2];
  float hitHeat[2];
  vec3 hitW[2];
  bool hitTIR[2];
  for (int k = 0; k < 2; k++) { hitQ[k] = vec3(0.0); hitDir[k] = vec3(0.0, 1.0, 0.0); hitHeat[k] = -1.0; hitW[k] = vec3(0.0); hitTIR[k] = false; }

  // 2) The cast in open air before the ray reaches the glass (skipped when fully encased).
  float airT = -1.0;
  float tAirLimit = min(min(boxHit.y, sceneDist), hitGlass ? tGlass : 1e5);
  if (uGlassMix < 0.995 && tAirLimit > max(boxHit.x, 0.0) + 0.002) {
    float tm = max(boxHit.x, 0.0);
    float lastAirStride = 0.008;
    bool hitM = false;
    for (int i = 0; i < 48 + uLoop; i++) {
      vec3 q = ro + rd * tm;
      float d = burrowSdfOnly(q);
      if (d < 0.0016) {
        float tLo = max(tm - lastAirStride, 0.0);
        float tHi = tm;
        for (int r = 0; r < 3 + uLoop; r++) {
          float tMid = 0.5 * (tLo + tHi);
          if (burrowSdfOnly(ro + rd * tMid) < 0.0) tHi = tMid;
          else tLo = tMid;
        }
        tm = tHi;
        hitM = true;
        break;
      }
      lastAirStride = max(d * 0.90, 0.007);
      tm += lastAirStride;
      if (tm > tAirLimit) break;
    }
    if (hitM && tm < tAirLimit) {
      airT = tm;
      hitQ[0] = ro + rd * tm;
      hitDir[0] = rd;
      float heat;
      burrowSdf(hitQ[0], heat);
      hitHeat[0] = heat;
      hitW[0] = vec3(1.0);
    }
  }

  if (airT < 0.0 && (!hitGlass || tGlass > sceneDist)) {
    outColor = vec4(baseScene, 0.0);
    return;
  }

  vec3 inside = vec3(0.0);
  float coc = 0.0;
  if (airT < 0.0) {
    vec3 pFront = ro + rd * tGlass;
    vec3 nFront = blockNormal(pFront, uShapeType, uHalfSize, uBevel, uHoleR, uGlassMix);
    float iorEff = mix(1.0, uIor, glassFade);
    vec3 dir = refract(rd, nFront, 1.0 / iorEff);
    if (length(dir) < 0.001) dir = rd;

    float f0 = (iorEff - 1.0) / (iorEff + 1.0);
    f0 *= f0;

    // Both crossings through one call site (Direct3D's compiler inlines every call): the way in, then, where the far
    // face reflects, back across the block (total internal reflection).
    vec3 beyond = vec3(0.0);
    vec3 firstExit = pFront;
    float firstA = 0.0, leave = 1.0, hitDist = 0.0, effBlurDist = 0.0, tirShare = 0.0;
    vec3 cp = pFront - nFront * 0.004, cd = dir;
    for (int bounce = 0; bounce < 2 + uLoop; bounce++) {
      vec3 ex;
      float hd, mh;
      vec4 cr = crossing(cp, cd, jitter, toLightObj, breath, bounce == 1, ex, hd, mh);
      float cA = mh >= 0.0 ? 0.0 : cr.a;
      if (mh >= 0.0) {
        hitQ[bounce] = cp + cd * hd;
        hitDir[bounce] = cd;
        hitHeat[bounce] = mh;
        hitTIR[bounce] = bounce == 1;
      }
      vec3 m = blockNormal(ex, uShapeType, uHalfSize, uBevel, uHoleR, uGlassMix);
      if (bounce == 0) {
        inside = cr.rgb;
        hitW[0] = vec3(mh >= 0.0 ? cr.a : 0.0);
        firstA = cA;
        hitDist = hd;
        effBlurDist = hd;
        firstExit = ex;
        if (cA <= 0.02) break;
        vec3 out1 = refract(cd, -m, iorEff);
        leave = dot(out1, out1) > 0.0
          ? 1.0 - (f0 + (1.0 - f0) * pow(1.0 - clamp(dot(out1, m), 0.0, 1.0), 5.0))
          : 0.0;
        beyond = leave > 0.0 ? sampleBackground(posToWorld(ex, uHalfSize.y + uLift, uBlockRot), dirToWorld(out1, uBlockRot), 1.4) * leave : vec3(0.0);
        if (!(leave < 0.96 && glassFade > 0.05)) {
          effBlurDist = max(effBlurDist, 0.55);
          break;
        }
        cp = ex - m * 0.005;
        cd = reflect(cd, -m);
      } else {
        vec3 out2 = refract(cd, -m, iorEff);
        if (dot(out2, out2) == 0.0) out2 = reflect(cd, -m);
        tirShare = firstA * (1.0 - leave);
        // Frosted faces scatter most of what they would mirror back out of the block: the copies are dim as well as blurred.
      float tirKeep = mix(0.2, 0.04, uFrost);
      beyond += (1.0 - leave) * glassFade * tirKeep * (cr.rgb + cA * sampleBackground(posToWorld(ex, uHalfSize.y + uLift, uBlockRot), dirToWorld(out2, uBlockRot), 1.4));
        // The metal's mirrored copies are left out (the reference shows none); its glow still reflects, faintly.
        hitW[1] = vec3(0.0);
        effBlurDist = max(effBlurDist, hitDist + hd * 0.52 + 0.14);
      }
    }
    if (firstA > 0.02) {
      float path = length(firstExit - pFront);
      vec3 absorb = exp(-vec3(0.26, 0.24, 0.22) * path * glassFade);
      inside += firstA * beyond * absorb;
      hitW[1] *= firstA * absorb;
    } else {
      hitW[1] = vec3(0.0);
    }

    float localFrost = surfaceFrost3D(pFront, nFront, uHalfSize);
    float maxSpan = max(uHalfSize.x, uHalfSize.z) * 2.0;
    float depthFrac = clamp(effBlurDist / maxSpan, 0.0, 1.0);
    float depthCoC = smoothstep(0.05, 0.78, depthFrac);
    float surfaceCoC = localFrost * localFrost * 0.22 * smoothstep(0.03, 0.28, depthFrac);
    coc = clamp(uFrost * (depthCoC * (0.65 + 0.55 * localFrost) + surfaceCoC), 0.012, 1.0) * glassFade;
  }

  // Every metal hit shaded at this one call site.
  for (int k = 0; k < 2 + uLoop; k++) {
    if (hitHeat[k] < 0.0 || max(hitW[k].x, max(hitW[k].y, hitW[k].z)) <= 0.0) continue;
    inside += hitW[k] * shadeHit(hitQ[k], hitDir[k], hitHeat[k], hitTIR[k], toLightObj, breath);
  }

  if (airT >= 0.0) {
    // Encode exact bare-metal hit distance in negative alpha (HalfFloat) so the final pass
    // stops the volumetric spotlight shaft at the exact pixel silhouette without re-marching.
    outColor = vec4(inside, -airT);
    return;
  }
  outColor = vec4(mix(baseScene, inside, glassFade), coc);
}
`;

// Separable Gaussian blur for the frost pyramid (1/2, 1/4, 1/8), masked to the glass only: whatever is behind it,
// near or far, spreads.
const PYRAMID_BLUR_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D tInput;
uniform vec2 uDir;
in vec2 vUv;
layout(location = 0) out vec4 outColor;

void main() {
  const float w0 = 0.2270270270;
  const float w1 = 0.3162162162;
  const float w2 = 0.0702702703;
  vec4 s0 = textureLod(tInput, vUv, 0.0);
  vec4 s1a = textureLod(tInput, clamp(vUv + uDir * 1.38461538, vec2(0.002), vec2(0.998)), 0.0);
  vec4 s1b = textureLod(tInput, clamp(vUv - uDir * 1.38461538, vec2(0.002), vec2(0.998)), 0.0);
  vec4 s2a = textureLod(tInput, clamp(vUv + uDir * 3.23076923, vec2(0.002), vec2(0.998)), 0.0);
  vec4 s2b = textureLod(tInput, clamp(vUv - uDir * 3.23076923, vec2(0.002), vec2(0.998)), 0.0);

  float m0 = step(0.008, s0.a);
  float m1a = step(0.008, s1a.a);
  float m1b = step(0.008, s1b.a);
  float m2a = step(0.008, s2a.a);
  float m2b = step(0.008, s2b.a);

  float tw = w0 * m0 + w1 * (m1a + m1b) + w2 * (m2a + m2b);
  if (tw < 1e-4) {
    outColor = vec4(0.0);
    return;
  }
  vec4 acc = s0 * (w0 * m0) + (s1a * m1a + s1b * m1b) * w1 + (s2a * m2a + s2b * m2b) * w2;
  outColor = acc / tw;
}
`;

// Final pass: the frost blur of the interior, the glass surface over it, the cast in open air, the spot and dust.
const FINAL_GLASS_FRAGMENT = /* glsl */ `
precision highp float;
precision highp sampler3D;
// Always 0: a bound the shader compiler can't see through keeps loops as loops (Direct3D unrolls fixed ones, slowly).
uniform int uLoop;

uniform sampler2D tL0;
uniform sampler2D tL1;
uniform sampler2D tL2;
uniform sampler2D tL3;
uniform sampler2D tL4;
uniform sampler2D tDepth;
uniform sampler2D tScene;
uniform vec3 uPlinthHalf;
uniform float uPlinthCenterY;
uniform sampler3D tBurrow;
uniform sampler3D tGlow;
uniform sampler3D tNoise;
uniform float uMarks;
uniform float uMarkScale;

// Solid frost: a 3D field in the block's own space, read wherever the ray meets the glass, so every shape gets it
// without any mapping; tNoise carries each sample's gradient for the sheen.
// How frosted the surface is at p: an even sanded haze, softly uneven, heavier toward the edges.
float surfaceFrost3D(vec3 p, vec3 n, vec3 halfSize) {
  vec3 ap = abs(p) / max(halfSize, vec3(0.01));
  float faceEdge = max(min(ap.x, ap.z), max(min(ap.x, ap.y), min(ap.y, ap.z)));
  float edgeBoost = smoothstep(0.6, 0.98, faceEdge) * 0.22;
  float uneven = textureLod(tNoise, p * 0.06 + 0.41, 0.0).r;
  return clamp(0.45 + 0.3 * (uneven - 0.5) + edgeBoost, 0.05, 1.0);
}

uniform vec2 uAspectScale;
uniform mat4 inverseViewProjection;
uniform mat4 viewProjection;
uniform vec3 cameraPos;
uniform float uPixelAngle;
uniform float uLift;
uniform vec2 uJitter;

uniform samplerCube envMap;
uniform float envMapMaxLod;
uniform float envIntensity;
uniform mat3 envRotation;
uniform vec3 lightDirection;
uniform vec3 lightColor;

uniform int uShapeType;
uniform vec3 uHalfSize;
uniform float uBevel;
uniform float uHoleR;
uniform float uBlockRot;
uniform float uGlassMix;
uniform float uFrost;
uniform float uIor;
uniform float uHeatIntensity;
uniform float uPour;
uniform float uPulseTime;
uniform float uVoxel;
uniform float uUltra;
uniform vec3 uMetalColor;
uniform float uMetalRough;
uniform float uFinishMode;
uniform float uSpotShaft;
uniform float uPoolGain;

in vec2 vUv;
layout(location = 0) out vec4 outColor;

const float EXTENT = ${EXTENT.toFixed(4)};
const float INV_2EXT = ${(0.5 / EXTENT).toFixed(6)};
const float TWO_BAND = ${(2 * BAND).toFixed(2)};

${COMMON_SDF_GLSL}

vec3 sampleEnv(vec3 d, float rough) {
  return textureLod(envMap, envRotation * d, envMapMaxLod * clamp(rough, 0.0, 1.0)).rgb * envIntensity;
}

float sceneDistFromDepth(vec2 ndc, vec3 roW) {
  float dist = textureLod(tDepth, vUv, 0.0).a;
  return dist > 1e4 ? 14.0 : dist;
}

float burrowSdfFast(vec3 q) {
  vec3 uvw = q * INV_2EXT + 0.5;
  if (any(lessThan(uvw, vec3(0.005))) || any(greaterThan(uvw, vec3(0.995)))) return TWO_BAND * 0.5 * uVoxel;
  vec4 s = textureLod(tBurrow, uvw, 0.0);
  float d = (0.5 - s.x) * TWO_BAND * uVoxel;
  if (uPour < 0.999) {
    float streamProg = clamp(uPour / 0.48, 0.0, 1.0);
    float dStreamTip = (s.z - mix(-0.04, 1.08, streamProg)) * 0.55;
    float dStream = smax(d + 0.008, dStreamTip, 0.016);
    float poolProg = smoothstep(0.32, 0.96, uPour);
    float dPool = smax(d, max((s.w - mix(-0.04, 1.08, poolProg)) * 0.60, dStreamTip), 0.022);
    d = smin(dStream, dPool, 0.018);
  }
  return d;
}

// Lightweight 12-step jittered volumetric gallery spotlight shaft aligned with key lightDirection,
// with exact shape-matched glass shadow (sdBlock), cast-metal burrow shadow (burrowSdfFast),
// plinth occlusion, and subtle drifting tNoise air dust.
// How much of the spot reaches p: blocked by the plinth, dimmed through the frosted glass, shadowed by the cast.
// How much of the spot reaches p looking back along Lw: blocked by the plinth (when asked), dimmed through the frosted
// glass, shadowed by the cast.
float spotVisibility(vec3 p, vec3 Lw, bool withPlinth, vec3 gCenter, vec3 gHalf) {
  vec3 lDirLocal = dirToLocal(Lw, uBlockRot);
  vec2 pHit = intersectBox(p - vec3(0.0, -0.925, 0.0), Lw, vec3(1.325, 0.925, 1.325));
  if (withPlinth && pHit.x <= pHit.y && pHit.y > 0.02) return 0.0;
  float occ = 1.0;
  vec3 pLoc = toLocal(p, uHalfSize.y + uLift, uBlockRot);
  if (uGlassMix > 0.02) {
    vec2 gHit = intersectBox(pLoc - gCenter, lDirLocal, gHalf);
    if (gHit.x <= gHit.y && gHit.y > 0.02) {
      float ts = max(gHit.x, 0.01);
      float minDg = 1.0;
      for (int s = 0; s < 6 + uLoop; s++) {
        float dg = sdBlock(pLoc + lDirLocal * ts, uShapeType, uHalfSize, uBevel, uHoleR, uGlassMix);
        minDg = min(minDg, dg);
        if (dg < 0.004) break;
        ts += max(dg, 0.03);
        if (ts > gHit.y) break;
      }
      float inGlass = 1.0 - smoothstep(-0.01, 0.035, minDg);
      // On surfaces (no plinth test) the frosted block scatters the light it passes: a paler shadow.
      occ *= mix(1.0, withPlinth ? mix(0.70, 0.30, uGlassMix) : mix(0.85, 0.6, uGlassMix), inGlass);
    }
  }
  vec2 mHit = intersectBox(pLoc, lDirLocal, uHalfSize);
  if (mHit.x <= mHit.y && mHit.y > 0.02) {
    float ts = max(mHit.x, 0.01);
    float minDm = 1.0;
    for (int s = 0; s < 8 + uLoop; s++) {
      float dm = burrowSdfFast(pLoc + lDirLocal * ts);
      minDm = min(minDm, dm);
      if (dm < 0.005) break;
      ts += max(dm * 0.9, 0.04);
      if (ts > mHit.y) break;
    }
    // Through frosted glass the cast's shadow spreads out and fades; in the haze it stays crisp.
    float spread = withPlinth ? 0.045 : 0.045 + 0.35 * uFrost * uGlassMix;
    occ *= mix(1.0, smoothstep(-0.005, spread, minDm), withPlinth ? 1.0 : 1.0 - 0.45 * uFrost * uGlassMix);
  }
  return occ;
}

// Where the beam lands on the plinth, floor or backdrop: how much brighter the surface gets.
// On surfaces inside the cone: x how much the glass and the cast shade them (along the key, so they line up with the
// key's own plinth shadow), y how much brighter the beam makes them when the room is lit too.
vec2 spotPool(vec3 p) {
  if (uSpotShaft < 0.005) return vec2(0.0);
  vec3 Lw = normalize(lightDirection);
  vec3 spotPos = vec3(0.0, uHalfSize.y * 0.65, 0.0) + Lw * 6.8;
  vec3 v = p - spotPos;
  float radial = smoothstep(0.962, 0.992, dot(normalize(v), -Lw));
  if (radial <= 0.001) return vec2(0.0);
  float curHy = max(uHalfSize.y * uGlassMix, 0.004);
  float vis = spotVisibility(p + Lw * 0.02, Lw, false, vec3(0.0, -uHalfSize.y + curHy, 0.0), vec3(uHalfSize.x, curHy, uHalfSize.z));
  return vec2(radial * (1.0 - vis), radial * vis * uSpotShaft * 1.6 * uPoolGain / (1.0 + dot(v, v) * 0.02));
}

// Gallery spot along the key: a beam of lit haze with a defined edge, brighter looking into it (forward scattering),
// shadowed by the plinth, the glass and the cast, with dust motes drifting through it.
vec3 computeSpotShaft(vec3 roW, vec3 rdW, float tMax) {
  if (uSpotShaft < 0.005) return vec3(0.0);
  vec3 Lw = normalize(lightDirection);
  vec3 spotTarget = vec3(0.0, uHalfSize.y * 0.65, 0.0);
  vec3 spotPos = spotTarget + Lw * 6.8;
  vec3 spotDir = -Lw;

  // Bounds: the whole cone, from the lamp down past the floor.
  vec3 sc = roW - (spotTarget + Lw * 1.7);
  float b = dot(sc, rdW);
  float c = dot(sc, sc) - 6.2 * 6.2;
  float disc = b * b - c;
  if (disc <= 0.0) return vec3(0.0);
  float sDisc = sqrt(disc);
  float t0 = max(0.15, -b - sDisc);
  float t1 = min(min(tMax, 24.0), -b + sDisc);
  if (t1 <= t0) return vec3(0.0);

  float curHy = max(uHalfSize.y * uGlassMix, 0.004);
  vec3 gCenter = vec3(0.0, -uHalfSize.y + curHy, 0.0);
  vec3 gHalf = vec3(uHalfSize.x, curHy, uHalfSize.z);

  // Henyey-Greenstein, relative to isotropic.
  const float g = 0.45;
  float cosT = dot(rdW, Lw);
  float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cosT, 1.5);

  const int STEPS = 20;
  float dt = (t1 - t0) / float(STEPS);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float acc = 0.0;
  for (int i = 0; i < STEPS + uLoop; i++) {
    vec3 p = roW + rdW * (t0 + (float(i) + jitter) * dt);
    vec3 v = p - spotPos;
    float dist = length(v);
    float radial = smoothstep(0.966, 0.99, dot(v / max(dist, 1e-4), spotDir));
    if (radial <= 0.001) continue;
    float occ = spotVisibility(p, normalize(spotPos - p), true, gCenter, gHalf);
    if (occ <= 0.001) continue;
    // Out of the dark near the lamp, then a gentle falloff all the way to where it lands.
    float falloff = smoothstep(0.6, 3.0, dist) / (1.0 + dist * dist * 0.02);
    float haze = 0.6 + 0.8 * textureLod(tNoise, p * 0.16 + vec3(0.0, -uPulseTime * 0.012, uPulseTime * 0.007), 0.0).r;
    acc += pow(radial, 1.3) * falloff * occ * haze * dt;
  }
  vec3 beam = vec3(0.98, 0.95, 0.91) * acc * phase * uSpotShaft * 0.3;

  // Dust motes: one per few grid cells, found by walking the cells the ray crosses inside the beam.
  const float CELL = 0.16;
  // The air's slow drift, turning over time; each mote also wanders on its own within its cell.
  float tt = uPulseTime;
  vec3 drift = vec3(0.012 * tt + 0.05 * sin(tt * 0.031), -0.012 * tt + 0.04 * sin(tt * 0.023 + 1.0), 0.006 * tt + 0.05 * cos(tt * 0.027));
  float focusDist = length(cameraPos - vec3(0.0, uHalfSize.y, 0.0));
  // Walk the cells around where the view ray passes closest to the beam's axis.
  vec3 w0 = roW - spotPos;
  float bd = dot(rdW, spotDir), dd = dot(rdW, w0), ed = dot(spotDir, w0);
  float tAxis = clamp((bd * ed - dd) / max(1.0 - bd * bd, 1e-4), t0, t1);
  float ts = max(t0, tAxis - 2.6);
  float te = min(t1, tAxis + 2.6);
  vec3 ro = (roW + rdW * ts + drift) / CELL;
  vec3 cell = floor(ro);
  vec3 stepDir = sign(rdW);
  vec3 tDelta = abs(1.0 / max(abs(rdW), vec3(1e-5)));
  vec3 tNext = (stepDir * (cell - ro) + stepDir * 0.5 + 0.5) * tDelta;
  float tCells = (te - ts) / CELL;
  vec3 motes = vec3(0.0);
  for (int i = 0; i < 64 + uLoop; i++) {
    vec3 h = vec3(hash31(cell + 11.7), hash31(cell + 23.1), hash31(cell + 37.9));
    if (h.x > 0.955) {
      vec3 h2 = vec3(hash31(cell + 51.3), hash31(cell + 67.7), hash31(cell + 83.1));
      vec3 wob = vec3(sin(tt * (0.11 + 0.2 * h2.x) + h2.y * 30.0), sin(tt * (0.09 + 0.17 * h2.y) + h2.z * 30.0), sin(tt * (0.13 + 0.15 * h2.z) + h2.x * 30.0));
      vec3 m = (cell + 0.5 + (h - 0.5) * 0.5 + wob * 0.2) * CELL - drift;
      vec3 v = m - spotPos;
      float radial = smoothstep(0.966, 0.99, dot(normalize(v), spotDir));
      float along = dot(m - roW, rdW);
      float vis = radial > 0.0 && along > t0 && along < tMax ? spotVisibility(m, normalize(spotPos - m), true, gCenter, gHalf) : 0.0;
      vis *= smoothstep(0.6, 3.0, length(v)) / (1.0 + dot(v, v) * 0.02);
      if (vis > 0.0) {
        float r = length(cross(m - roW, rdW));
        float px = along * uPixelAngle;
        // Many faint specks, a few large flakes.
        float grain = h.y * h.y * h.y;
        float size = mix(0.5, 2.6, grain) * px;
        // Out of focus away from the piece: a soft disc holding the same light.
        float blur = abs(along - focusDist) * 0.018;
        float radius = max(size, blur);
        float energy = (size * size) / (radius * radius);
        // Tumbling flakes catch the light now and then.
        float spin = sin(tt * (0.7 + 1.9 * h2.x) + h.z * 50.0) * sin(tt * (0.37 + 0.8 * h2.z) + h2.y * 20.0);
        float glint = 0.35 + 2.2 * pow(max(spin, 0.0), 6.0) * step(0.4, h.z);
        float disc = smoothstep(radius * 1.3, radius * (blur > size ? 0.8 : 0.0), r);
        motes += vec3(1.0, 0.97, 0.92) * disc * energy * (0.4 + 1.6 * grain) * radial * vis * glint * (0.5 + 0.5 * phase) * 1.6;
      }
    }
    float tmin = min(tNext.x, min(tNext.y, tNext.z));
    if (tmin > tCells) break;
    vec3 msk = step(tNext.xyz, vec3(tmin) + 1e-6);
    cell += stepDir * msk;
    tNext += tDelta * msk;
  }
  return beam + motes * uSpotShaft;
}

// Single-level mip pick (Fast) vs full 4-level linearly interpolated pyramid (Ultra).
// One bilinear tap of pyramid level i (0 = full resolution).
vec4 levelTap(int i, vec2 uv) {
  if (i <= 0) return textureLod(tL0, uv, 0.0);
  if (i == 1) return textureLod(tL1, uv, 0.0);
  if (i == 2) return textureLod(tL2, uv, 0.0);
  if (i == 3) return textureLod(tL3, uv, 0.0);
  return textureLod(tL4, uv, 0.0);
}

// Cubic B-spline lookup of level i from four bilinear taps, so the low-resolution levels upsample without blocks.
vec4 levelCubic(int i, vec2 uv) {
  if (i <= 0) return textureLod(tL0, uv, 0.0);
  vec2 size = vec2(i == 1 ? textureSize(tL1, 0) : i == 2 ? textureSize(tL2, 0) : i == 3 ? textureSize(tL3, 0) : textureSize(tL4, 0));
  vec2 p = uv * size - 0.5;
  vec2 f = fract(p);
  vec2 c = p - f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 h0 = (c - 0.5 + w1 / g0) / size, h1 = (c + 1.5 + w3 / g1) / size;
  return g0.y * (g0.x * levelTap(i, vec2(h0.x, h0.y)) + g1.x * levelTap(i, vec2(h1.x, h0.y))) +
    g1.y * (g0.x * levelTap(i, vec2(h0.x, h1.y)) + g1.x * levelTap(i, vec2(h1.x, h1.y)));
}

// The frost pyramid at a fractional level, blended between levels (level 4 only in Ultra).
vec4 samplePyramidSmooth(vec2 uv, float lvl) {
  uv = clamp(uv, vec2(0.002), vec2(0.998));
  float top = uUltra < 0.5 ? 3.0 : 4.0;
  lvl = clamp(lvl, 0.0, top);
  int i0 = int(min(floor(lvl), top - 1.0));
  float f = lvl - float(i0);
  vec4 a = levelCubic(i0, uv);
  vec4 b = levelCubic(i0 + 1, uv);
  return mix(a, b, f);
}

// The interior seen through the frosted face: blurred by depth from the silhouette-masked pyramid, and with streak > 0
// stretched along dirPx (a screen direction) and narrowed across it, by a line of taps each blurred across.
vec3 frostInterior(vec3 c, float coc, vec2 dirPx, float streak) {
  if (uFrost <= 0.02 || coc <= 0.0) return c;
  bool ultra = uUltra > 0.5;
  vec2 size = vec2(textureSize(tL0, 0));
  // One blur for the region: the depth blur averaged over a wide neighbourhood, so it changes smoothly across the
  // face instead of jumping at every silhouette behind it.
  float depthRatio = coc / max(uFrost, 0.05);
  // Near the face, its own small blur; deeper, the region's.
  float cocArea = mix(coc, max(levelCubic(2, vUv).a, coc * 0.5), smoothstep(0.15, 0.55, depthRatio));
  // Frost mostly veils: what is inside the block softens gently; the strong blur is for what lies beyond it.
  float blurPx = (ultra ? 0.054 : 0.050) * cocArea * cocArea * size.y * 0.4;
  float across = blurPx * mix(1.0, 0.5, streak);
  float alongPx = blurPx * streak * 3.0 * uMarkScale;
  // Each tap blurred at least as wide as the gap between taps along the streak, so the streak is continuous.
  float gap = 2.0 * alongPx / 8.0;
  float lvl = clamp(log2(max(max(across * 0.6, gap * 1.1), 1.0)), 0.0, ultra ? 4.0 : 3.0);
  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  if (streak > 0.01 && dot(dirPx, dirPx) > 0.5) {
    const int N = 9;
    for (int i = 0; i < N + uLoop; i++) {
      float s = (float(i) / float(N - 1)) * 2.0 - 1.0;
      vec4 g = samplePyramidSmooth(vUv + dirPx * s * alongPx / size, lvl);
      float w = exp(-2.0 * s * s) * step(0.005, g.a);
      sum += g.rgb * w;
      wsum += w;
    }
  } else {
    vec4 g = samplePyramidSmooth(vUv, lvl);
    sum = g.rgb * step(0.005, g.a);
    wsum = step(0.005, g.a);
  }
  vec3 gathered = wsum > 0.0 ? sum / wsum : c;
  vec4 deepWash = levelCubic(ultra ? 4 : 3, vUv);
  if (deepWash.a > 0.01) gathered = mix(gathered, deepWash.rgb, smoothstep(0.35, 1.0, cocArea) * 0.32);
  // What lies close behind the face stays sharp over that blur (its light still spreads into the blur around it).
  float near = 1.0 - smoothstep(0.12, 0.5, depthRatio);
  return mix(gathered, c, near);
}

void main() {
  vec4 center = textureLod(tL0, vUv, 0.0);
  float coc = center.a;
  // Rays nudged by this frame's sub-pixel jitter (the glass's own TAA resolves it).
  vec2 ndc = (vUv + uJitter) * 2.0 - 1.0;
  vec4 pNear = inverseViewProjection * vec4(ndc, -1.0, 1.0);
  vec4 pFar = inverseViewProjection * vec4(ndc, 1.0, 1.0);
  vec3 roW = cameraPos;
  vec3 rdW = normalize(pFar.xyz / pFar.w - pNear.xyz / pNear.w);
  float sceneDist = sceneDistFromDepth(ndc, roW);

  // The spotlight (beam and pool) is added once at the end: each branch only says where it stops.
  vec3 base;
  float poolAt = -1.0;
  float shaftMax = sceneDist;
  float shaftGain = 1.0;
  float frontT = 0.0;
  if (coc < 0.002 || uGlassMix < 0.003) {
    base = center.rgb;
    shaftMax = coc < -0.001 ? min(sceneDist, -coc) : sceneDist;
    poolAt = coc > -0.001 && sceneDist < 1e4 ? sceneDist : -1.0;
  } else {

  // 2) Front-surface Fresnel studio reflection + rounded bevel catchlights + tileable tNoise satin grit.
  vec3 ro = toLocal(roW, uHalfSize.y + uLift, uBlockRot);
  vec3 rd = dirToLocal(rdW, uBlockRot);
  float curHy = max(uHalfSize.y * uGlassMix, 0.004);
  vec3 gCenter = vec3(0.0, -uHalfSize.y + curHy, 0.0);
  vec2 boxHit = intersectBox(ro - gCenter, rd, vec3(uHalfSize.x, curHy, uHalfSize.z) + vec3(0.0002));

  float t = max(boxHit.x, 0.0);
  bool hit = false;
  if (boxHit.x <= boxHit.y && boxHit.y > 0.0) {
    for (int i = 0; i < 64 + uLoop; i++) {
      float d = sdBlock(ro + rd * t, uShapeType, uHalfSize, uBevel, uHoleR, uGlassMix);
      if (d < 0.0008) {
        hit = true;
        break;
      }
      t += max(d, 0.0005);
      if (t > boxHit.y + 0.01) break;
    }
  }

  if (hit) frontT = t;
  // The frosted face blurs what is behind it, longer down the face than across it (sanded in one direction): the
  // direction is vertical laid onto the surface, round where the surface is level.
  vec3 pFront = ro + rd * t;
  vec3 nFront = hit ? blockNormal(pFront, uShapeType, uHalfSize, uBevel, uHoleR, uGlassMix) : vec3(0.0, 1.0, 0.0);
  vec2 streakDir = vec2(0.0);
  float streak = 0.0;
  if (hit) {
    vec3 nW = dirToWorld(nFront, uBlockRot);
    vec3 down = vec3(0.0, 1.0, 0.0) - nW * nW.y;
    float side = length(down);
    if (side > 0.05) {
      vec3 pW = posToWorld(pFront, uHalfSize.y + uLift, uBlockRot);
      vec4 c0 = viewProjection * vec4(pW, 1.0);
      vec4 c1 = viewProjection * vec4(pW + down / side * 0.05, 1.0);
      vec2 dPx = (c1.xy / c1.w - c0.xy / c0.w) * vec2(textureSize(tL0, 0));
      if (dot(dPx, dPx) > 1e-8) streakDir = normalize(dPx);
      streak = uMarks * smoothstep(0.1, 0.6, side);
    }
  }
  vec3 interiorCol = frostInterior(center.rgb, coc, streakDir, streak);

  if (!hit) {
    base = interiorCol;
    poolAt = sceneDist < 1e4 ? sceneDist : -1.0;
  } else {

  float edgeMask = 1.0 - max(max(abs(nFront.x), abs(nFront.y)), abs(nFront.z));
  float bevelFactor = smoothstep(0.06, 0.35, edgeMask);
  float glassVis = smoothstep(0.003, 0.09, uGlassMix);

  vec3 gwbFront = textureLod(tGlow, clamp(pFront * INV_2EXT + 0.5, vec3(0.01), vec3(0.99)), 0.0).rgb;
  float localFrost = surfaceFrost3D(pFront, nFront, uHalfSize);
  float frostAmt = uFrost * localFrost;

  // Fine sanded grain on the normal, less on the polished bevels: hashed per tiny cell, so it never repeats.
  vec3 gc = floor(pFront * 320.0);
  vec3 grainN = vec3(hash31(gc), hash31(gc + 17.3), hash31(gc + 41.9)) * 2.0 - 1.0;
  // Gone where a grain cell gets smaller than a pixel, so it never sparkles.
  float grainVis = 1.0 - smoothstep(0.5, 1.0, length(fwidth(pFront)) * 320.0);
  float fineGrit = mix(0.5, hash31(gc + 7.7), grainVis);
  vec3 nMic = normalize(nFront + (grainN - nFront * dot(grainN, nFront)) * (0.01 + 0.02 * frostAmt) * grainVis * (1.0 - bevelFactor));
  vec3 nMicW = normalize(dirToWorld(nMic, uBlockRot));
  vec3 nFrontW = normalize(dirToWorld(nFront, uBlockRot));

  float ndv = clamp(dot(-rdW, nMicW), 0.0, 0.9999);
  float f0 = (uIor - 1.0) / (uIor + 1.0);
  f0 *= f0;
  float fresnel = (f0 + (1.0 - f0) * pow(max(1.0 - ndv, 1e-4), 3.8)) * glassVis;

  vec3 reflDir = reflect(rdW, nMicW);
  float surfRough = mix(0.03, 0.46, frostAmt) * mix(1.0, 0.22, bevelFactor);
  vec3 envRefl = sampleEnv(reflDir, surfRough);
  vec3 crispRefl = sampleEnv(reflect(rdW, nFrontW), 0.04 + 0.08 * frostAmt);
  vec3 totalEnvRefl = mix(envRefl, crispRefl, clamp(0.28 + 0.52 * bevelFactor - 0.18 * frostAmt, 0.08, 0.85));

  // The plinth in the reflection: the reflected ray against the plinth's box. Its colour is the frame's where that
  // point is on screen and not hidden, else dark slate warmed by the embers.
  {
    vec3 pW = posToWorld(pFront, uHalfSize.y + uLift, uBlockRot) + nFrontW * 0.003;
    vec2 ph = intersectBox(pW - vec3(0.0, uPlinthCenterY, 0.0), reflDir, uPlinthHalf);
    if (ph.x <= ph.y && ph.y > 0.0) {
      vec3 H = pW + reflDir * max(ph.x, 0.0);
      vec3 plinthCol = vec3(0.012, 0.012, 0.013) + vec3(1.0, 0.38, 0.08) * 0.08 * uHeatIntensity * exp(-length(H.xz) * 1.2);
      vec4 clip = viewProjection * vec4(H, 1.0);
      vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
      if (clip.w > 0.0 && all(greaterThan(uv, vec2(0.002))) && all(lessThan(uv, vec2(0.998)))) {
        vec4 seenF = inverseViewProjection * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
        vec4 seen = vec4(cameraPos + normalize(seenF.xyz / seenF.w - cameraPos) * textureLod(tDepth, uv, 0.0).a, 1.0);
        // Blended by how well the frame's surface there matches the hit, so the switch never flickers.
        plinthCol = mix(plinthCol, textureLod(tScene, uv, 0.0).rgb, 1.0 - smoothstep(0.03, 0.15, length(seen.xyz / seen.w - H)));
      }
      // Soft where the ray only grazes a corner of the box.
      totalEnvRefl = mix(totalEnvRefl, plinthCol, smoothstep(0.0, 0.03, ph.y - max(ph.x, 0.0)));
    }
  }

  // Top-face reflection of exposed upper sculpture when glass is partially lowered.
  float topReflMask = smoothstep(0.42, 0.85, nFront.y) * smoothstep(0.98, 0.88, uGlassMix);
  if (topReflMask > 0.005 && burrowSdfFast(pFront) > 0.006) {
    vec3 rdR = reflect(rd, nFront);
    vec3 roR = pFront + nFront * 0.014;
    float tr = 0.02;
    for (int i = 0; i < 24 + uLoop; i++) {
      vec3 qr = roR + rdR * tr;
      float dr = burrowSdfFast(qr);
      if (dr < 0.004) {
        float eR = max(uVoxel * 0.85, 0.006);
        vec3 nRg = vec3(0.0);
        for (int j = 0; j < 4 + uLoop; j++) {
          vec3 k = tetraOffset(j) * eR;
          nRg += k * burrowSdfFast(qr + k);
        }
        vec3 nRW = normalize(dirToWorld(length(nRg) > 1e-5 ? normalize(nRg) : vec3(0.0, 1.0, 0.0), uBlockRot));
        vec3 vRW = normalize(dirToWorld(-rdR, uBlockRot));
        float ndlR = max(dot(nRW, normalize(lightDirection)), 0.0);
        vec3 envR = sampleEnv(reflect(-vRW, nRW), uMetalRough + 0.12);
        float gR = textureLod(tGlow, clamp(qr * INV_2EXT + 0.5, vec3(0.01), vec3(0.99)), 0.0).r * uHeatIntensity;
        vec3 mRefl = uMetalColor * (envR * 0.85 + lightColor * ndlR * 0.28) + vec3(1.0, 0.36, 0.05) * gR * 1.2;
        float atten = exp(-tr * 1.35) * (1.0 - 0.55 * frostAmt) * topReflMask;
        totalEnvRefl = mix(totalEnvRefl, mRefl, clamp(atten * 0.80, 0.0, 0.80));
        break;
      }
      tr += max(dr * 0.9, 0.018);
      if (tr > 1.8) break;
    }
  }

  vec3 Lw = normalize(lightDirection);
  vec3 H = (Lw - rdW) / max(length(Lw - rdW), 1e-4);
  float ndh = clamp(dot(nMicW, H), 1e-4, 1.0);
  float specPow = mix(220.0, 22.0, frostAmt) * mix(1.0, 3.2, bevelFactor);
  vec3 keySpec = lightColor * pow(ndh, specPow) * mix(0.08, 0.24, bevelFactor) * glassVis;

  float breath = 0.90 + 0.10 * sin(uPulseTime * 1.45);
  float edgeGlow = gwbFront.r * uHeatIntensity * breath;
  float keyDiff = max(dot(nFrontW, Lw), 0.0);
  float topSheen = smoothstep(0.55, 0.98, nFront.y);
  float grazing = pow(1.0 - ndv, 2.0);
  vec3 satinLight = (vec3(0.16, 0.163, 0.17) * (0.35 + 0.85 * keyDiff + 0.55 * topSheen) + sampleEnv(nFrontW, 0.85) * 0.25) * (0.7 + 0.6 * fineGrit);
  vec3 warmSkin = vec3(1.0, 0.38, 0.06) * edgeGlow * (0.38 + 0.45 * frostAmt);
  // The frosted skin itself: a light film, heavier toward the edges and at grazing angles.
  float satinAlpha = clamp(localFrost * (0.15 + 0.35 * uFrost) * (0.35 + 0.5 * grazing + 0.15 * topSheen) * (0.94 + 0.12 * fineGrit) * (1.0 - bevelFactor * 0.72), 0.0, 0.5) * glassVis;

  vec3 bevelCol = (vec3(0.20, 0.21, 0.23) * (0.45 + 0.55 * keyDiff) + vec3(1.0, 0.42, 0.06) * edgeGlow * 0.6) * bevelFactor * (0.35 + 0.5 * (1.0 - ndv)) * glassVis;
  float botRim = smoothstep(-uHalfSize.y + 0.1, -uHalfSize.y + 0.004, pFront.y);
  vec3 botCol = vec3(1.0, 0.38, 0.05) * edgeGlow * botRim * 0.28 * glassVis;

  vec3 bodyCol = mix(interiorCol, satinLight, satinAlpha) + warmSkin * satinAlpha * 1.4;
  float reflGain = (0.88 + 0.65 * bevelFactor + 0.35 * topSheen);
  vec3 finalCol = bodyCol * (1.0 - fresnel * 0.45) + totalEnvRefl * fresnel * reflGain + keySpec + bevelCol + botCol;
  base = finalCol;
  shaftMax = min(sceneDist, t);
  shaftGain = 0.65;
  }
  }
  vec2 pool = poolAt >= 0.0 ? spotPool(roW + rdW * poolAt) : vec2(0.0);
  // Alpha: how far the glass is along this ray (0 off the glass), for the temporal resolve.
  outColor = vec4(base * (1.0 + pool.y) + computeSpotShaft(roW, rdW, shaftMax) * shaftGain, frontT);
}
`;

// The glass's own temporal antialiasing: where the glass is, this frame (jittered) is blended with last frame's result
// at the same point of the glass (reprojected through the camera and the block's spin), clamped to this frame's
// neighbourhood so nothing ghosts. Elsewhere this frame passes through (the pipeline already antialiased it).
const RESOLVE_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D tCurrent;
uniform sampler2D tHistory;
uniform mat4 inverseViewProjection;
uniform mat4 prevViewProjection;
uniform vec3 cameraPos;
uniform float dRot;
uniform float dLift;
uniform float hasHistory;
uniform float feedback;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
void main() {
  vec4 cur = textureLod(tCurrent, vUv, 0.0);
  if (cur.a <= 0.0 || hasHistory < 0.5) { outColor = vec4(cur.rgb, 1.0); return; }
  vec4 far = inverseViewProjection * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 p = cameraPos + normalize(far.xyz / far.w - cameraPos) * cur.a;
  // Where that point of the glass was before this frame's spin about the vertical axis.
  p.y -= dLift;
  float c = cos(dRot), s = sin(dRot);
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  vec4 pc = prevViewProjection * vec4(p, 1.0);
  vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  if (pc.w <= 0.0 || any(lessThan(puv, vec2(0.0))) || any(greaterThan(puv, vec2(1.0)))) { outColor = vec4(cur.rgb, 1.0); return; }
  vec2 texel = 1.0 / vec2(textureSize(tCurrent, 0));
  // Variance clip: the history is kept within the neighbourhood's mean +- 1.25 sigma, which holds steady where a
  // small highlight comes and goes with the jitter instead of letting it through.
  vec3 m1 = vec3(0.0), m2 = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 n = textureLod(tCurrent, vUv + vec2(x, y) * texel, 0.0).rgb;
    m1 += n;
    m2 += n * n;
  }
  m1 /= 9.0;
  vec3 sigma = sqrt(max(m2 / 9.0 - m1 * m1, 0.0));
  vec3 hist = clamp(textureLod(tHistory, puv, 0.0).rgb, m1 - 1.25 * sigma, m1 + 1.25 * sigma);
  outColor = vec4(mix(cur.rgb, hist, feedback), 1.0);
}
`;


return {COMMON_SDF_GLSL,INTERIOR_FRAGMENT,PYRAMID_BLUR_FRAGMENT,FINAL_GLASS_FRAGMENT,RESOLVE_FRAGMENT};}
const BRW_SND={"cool-0":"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","cool-1":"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","pour-0":"SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//sowAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAADEAACKhAADBgkLDhATFhgbHSAjJSgqLTAyNTc6PT9CQ0ZIS01QU1VYWl1gYmVnam1vcnR3enx/gYOFiIuNkJKVmJqdn6Klp6qsr7K0t7m8v8HCxcjKzc/S1dfa3N/i5Ofp7O/x9Pb5/P4AAAAATGF2YzYwLjMxAAAAAAAAAAAAAAAAJATAAAAAAAAAioSEzXCMAAAA//soxAAAB+g1PVQxgAFAkOnDMGABAAAMAAA0AAAAAAABCFoiBAAAABGibgYGBizUocQD4Pg+D4eUCAIAgD4Pg+D4OAgCAIBj8QAh/4IBj+GP//v6AMNk5uUnYVhRtpZ6I3WbKFyqdmpVL3+BTSBhhwfbjLRs9cIwXRNNjXnN3b8tjx2Sdy+rVNuVTVYAa7KGSPwJG6KbdE3pPtcdqp//7qLf/4zqBILykrkjTABcCAblg8K6//soxAeACrz5XbzDACk3jCtk96Q1dSwywCRiB84htZEEJSfhJA11jdnMmndA7dQxaaHgj6Z7Sx3d/b7WvjYzPsfN9/t/m/ch39tX/bt69/d+d/nav+WbzFemU3YAlr3UoC6Bbj+jteHzarGWRyOU/C7jfLEoRy1hABhS0dLtPXnu9gqWLgELkiOKyx1ojXjsb82b3c39fWdLbU/fG5LPdbSc31J/1unTPxYAIAR/sA5BFRxB//soxAUACiitUyewaUk4menZhIzxMhYqAwi9L7nCp2JheDASnOWiC61py63FdbXztVVE8AYLhmcwuCBNEJdTOjObHmrNS+pnWG8rxto73P+2Iq5Ovhn41kpRWtbAOzTgFhAaFy2QN6ueNvfMcsStJHEkXk03dtxQOXxyJqjmL4FF4sd4atzJqZfUQhmsrG/5IRJkxZLnX2BkxV+1A/fdMwlx9Shrg+IRYlRVWRwBkBR4aMw1//soxASDCbSFTEwkxslAHqjBgw3YZA8Bdd+wTNq3FCoITo6uSOpKsgwk3c2vJtxekbmPGvbY1NmkfRmUludG5Vk6L77HrjZNkmRO3ItBJqjbFlZxnPgsAZDcbJsFGEUQ8oIcAhp2PMvZGSje2SUECckiCSjhBSHmKtC6fuas8qFFYG7KkXsKvYsxlhGaFSsvS0v95jJJg9IdMyZEQMwva1t42QjUbvh0WHoAAAUBVEQzXYnI//soxAUAicQ/TGw8wsFFjCmhhJoBP1sI2jFAyE+aCQnQgmFZDaa6jZh8WDAoDwCLR5cFlHwgdj20iJ4aLz1yFqJJGA0845s/JvhdD+mlP8+pqHik0tiHiswACGqBl4QgIeiqio11nyIjdYcsSCtM3GsQXGiaZaxVNnQlNiCxcKCB+IporZy7iSpnPpVWTN0Ej+/Nbl4935Se/zjWzf9Zne8v5k86+erUct/aARPad12skAAy//soxASACQRnY6Swxmk2n6so8wytRnyOjroHzBbA+F8IBKLDI0nIeSnxDEHetx3co/U8qt5p3ASd/4+nn23kubvxX2T/9atp5HNCKfkeV7aylz2ugGjenIygBEDPS5fkWqwZIJoo8sigaSpUnnuH4ssJU3S2TCYRXyUtLqwQLyHAowKs2Rm8bOCGTyOqzuRoaX8uefsZGWUIj4TMJBywt/j2CGUrAJtGBjgLjQDIHN9TlUAa//soxAkACNilUMwkRwkZC2nhhI0RL6iEljZE+03Sgg5FKY7HNTts71GzAzKzs57Wsd52S10bSL+//it/zcqdKp9KskYzq9XdAXQAAgchKZIQzBWWAHHJhgA6iuH8B9C9EiDMFhIHXONBNLkVjK1IrGo4nFGTmQCP2vadFW/29v3+9/fZR+0HP/+ur0t+/HdmBFRDhBXYR0XCV8LgO4n8FxZEg+ZJA9lsv3fgVqFRJR3oHCJM//soxBIACOBLTKwwx0EaCGw09Iy1fJ8qLDDhwVSfCxUMAgF25GtLiyHdsijXEgdJzpGkqbkyz5MAE9N2yWNwANaLG6u2NFCNyKArGspp757KONTXbTtuLY0shXgkB4JRRf/SVIO6O/fvuSdV6+Od9ZdMtqzXV/eBsodON+uBugGLU4EOP+UfYUqrfTRhxmsFBKJiSBqVHO1dYkRx6+HcU5yRrTQ7+7YlBa3bxxe9DdErmf47//soxBqACMhxUMwkaMkUCy40kw2Xfba7859fiRgsL1kxbW/3dDARJbkkjkjSAAOQE8GC541o+cyIW9LNEmkVRUHVsd/ma5LAK12eqICioueO1LDEq6ZW8Wxrcc0c9/3dbZ+5PycP2bSgOWZqGRxklASKXCXwcseSgoCMv3kpLn7FkxXPpMOO1QXdwIfFC7oRC33PN8lJ99JebExa9LvUL8zOkS8n190+Ujb5AvA1mE2UuKg0//soxCQBCNThSg0wZUEYkCmVgw2gQtICUQyBoErRGdS5g0Ldufkr6PrGwbEdJymgMC7UY/zMpT5iy9POQ+2W6dPnj4uQ7UySYUKIIXLhzDyYfjwI4u+0qbQiBAQzANLEIWwq7Z8WCKrMFSPaSxJ5HRxgaBmFmtYgQZLf9mS4EVZ52n/Mp5T5/n/LeocS8LTin//OtCdVsDFYAxYJGks2zCENJAoxxHI8vKHDogJqUkDymtQy//soxC0BCMThUMwkZsEbnCmFkwmo1+iQOWQ5mTDKRh8VbmavHt8LSas19h6nzu9GVm9G89XppoSiUtXvn3bEpPgFTZmgBkmJEBBZwAPMOBLAWLkbj445OeXbMicdOrly3YyNVSoY5M1xXkUeIX8T806TzzyIukRZ2mzEnxo9ptSkP7Uni80WMqoFlFkEQOcUBIULhUETphmQvU7uhgUeU5Kiyjdds85la/c6uoblKD4T7589//soxDYDCIzfTAwwY8Eam+mFgw0xIUz3bLLssN/dMvXa65X/nk7X6cwT0KWlfydD+j7ToQIEZw5IGPqBrPgBxaYQTUsGDYQTNQlO0lkkC4Ug8uavGQXFGXxr42tyfdTFGs3TGZvv+7PSebuqJ58K5X3lzX9/7dUmAC20UrUjLABLAQCCEbbRtSuWrl+BBhtdeHjygAbVnuFLI0aPBLidgA7Pqv8V7nfOOyb/0O3luHznO/V2//soxEAACIBbTCyYZ0kWB2v0xhidt3v+lDLI+9zdqg4BwwA71QZmKHUISFSFzED5hjRmKySYE1RBC1RmUpoxWtObfo46koIlhqZ6PUFghLwOoJsEKYzhFww+Rb2f5fr2d/az+EvTU/JYXgoEnBCdxLX/0Ah2y3XXWQAJQ0Cg7eWrI0O+lUjBp98JlyxzoHI5myrtrWKmrdePAisXuIXqyCYs/9WtVxf9dL6dhp1vO4o5z2zf//soxEqACnDxTMwwaUkWjWy0ww1Vu1Pbs9UAA9mSKRpIARBQoUazgmlsZmimh0Z7tVsXmLSigo1KNHNttaC16CxQyJRtNcVLd+yxXsz7zZ3/Xr91T2j3b3b31t4wIl9PkAJQACCAwu4dMwyAj8AggcE7kOxAKDHAC5iRnABhdQmYSJGpzGyQjCEoV7J80LMiVcjYit4VXe5QjMjns1nNJSPlIyI6QVZJWzIsEXXN2azKzgkA//soxE0ACNhZXawwY6lEnqlhkw0pQKkGpwxkHDMTMiQBApJoA0LkiRto1Pg7MF/VTCrWMMZLzN+NqIqM5RNLenQLFhilXMZdFZLG+9Hrd1emKt2GarP35cPDJVW6U91AALqrtJdHAAjNCWYfMBygb0KMATZFRTpHQpIst00inXCVp2qcsfLrvnkmZ/RFyqeJP0+/nfbpBg+/5Pp9Cv3fCXoEZFnrKtUAClBqPaoAg5uNbUdZ//soxFCACZBfSqywxwkakKx0kw1lDlWyGBKJhBaS2aB6Z8Glr3j4gAsjvsjhrRuO7YNHfuEOGnIl3/M/2WXcvO6JJsdwhC+f3ZTAXW8gDzdGKJtkc6ApiqCnAECW/iWnbhDtP+9b8P8z17tLCNNDcYnpRTgTMxIM6PDrCHUkVKGGoYRJFoAS5MjSXQXVZdMRw3lShT7qcMpSM/S9I+EO6mkyVJ0g0UnZTFm32Tov46shRvzH//soxFYACQxtWYeYZ2mgIahBhhoJalsVl0oAOjM8xKkLF2wmAHqIuetFwguMiSSRkAxoqGhYFCb37iKO5i6pewoE+j4QwnpF/qEx8jM2Hgo5on1rRhNqX3w9WXZ2UtqkH/eeZ2w2lWEIKPTa20YrJqmqlPAE6wmo6AgIQBYiIkmtKAJlucbDkYQA0syhuh3xcEt5gqOnLZ+rQzN9pYsUWFhDkwtZRRBwAEKCyewZEEMtPr0x//soxE0DC/T3Qg0wx4lSjymJlhi5yGv51LJzke4V5q3TXeY/5NeMssBCBYltLcCqIgQljJSEs0PS/KtyazwnoHoAlOSwcHIlForCMRjtESYjUJhFRDkIxuel0muhyIpimHISmz0SY9HE9SCMUUp6ZPra7MD2wIaaUCzcs42v3Zj2rg5KdTvgRSwUfynOXQ7M5kWS5JW2240kAGysteKgNIQrNoTyAFhIZXbe617VfdMC3YtC//soxEIADER9Si0xhwkmD+20xIzvpkCd9PRh1/xVgl6ZIQiEr/VVfdkPZ+ZxnUm3PwjvEPYUtVAPXW5H1QCRREEgBW4kk9rSUYegmIopxwM7qQwOVgOmKgXCOAKdM1gD7R/Kx9apWW3ohr3ZmPG7OMt7vXPkXvR97EqlbtUvSyK1w1DK9m2W6umrK/sGcO9hQL8zOhQibnjiCiIwQ8z4UeHIVCEOZQcTITAgCEKiuSAkkHvd//soxDuACvz/TSwwScnEoOhBphoZmGaVYd/GuFkSBP5EuPFAV3uHZvAUjlkD6ssFhe++20YOxmS/lGWZune8rKMzGZOirUgvPN/J1j4HFc0+KZ191YjLuefKD0RL8Aea62L/TPaVDAAEIBVgEqTjlB1osG7rzLVUFA6Vjw3gbM4IzskqjAWnUa5fogqVO58FAS4reIT0sViMok5mkMutn0GOUVx8ClasLN80dNtTTB4jzmav//soxCaASeBtTyywZ0kmjCsphJhVl9sB1XjEzLAbsxhUzARMVEgRRpj7OOLNowkc4ZLkZ9HbXf73Kooekiicuq8rsP/PAL07RwmRX9++mzp+0q8LcmiPYo6yeDFyVew8WgCpa3NJdEwA3FYIkS2inUt4qEWe7bX3npr2ZxQ+5i2BUXQglji8DqvZXPcjJaedcuPIvSc2SorstHp7Xyb6ItZunXeOaOcTO2sAU3ZHpNo4ADsJ//soxCmACST1YaeMUWkciix0xJgNgsEjhsmFom4cePeCZfpLXn4x6FuhM5Rpmn2noMf0oBHUywLsRY0Jz/tpxN/MOLX2S1uy9M+bwqpqC58ZVeoqWiw6SwkIjammmFAuFmhssRtIA+PHF0IgVTWYixBuK2NyglBC3wdypgb9z4vZLXyu4C/1CvtYu7YHttJPua9GOu6+074AIcjbc/6gCqoByE1dBYChRMYLEsYdbMzbiM6B//soxDCACLRRSgykRckWC+1wkw1PmdBgimayWk46EVJbvwDOhz4vsrc9+38KvleWZ7dheabxkjGaEHUyECGt1QkAQrYKlF1DAXggIsyHnC4JWo1pubiRKZ64IICMTBdGpo8dWmMym9FPU409FutJJzRzL3dIzcu9YAffQ54s5jS7jYAFAAIMMeCMDd09FqNRUSVEMpCEgRsEpgUdLrNOKCM6vJwpQdJSeD/5nnbnpmu1ejnj//soxDoASERbUKw8ZtEaiynthIzh6oVtb/FqfD/YQu5RA5L/UZOUW1htAYlW31tskAAXHAfp3CthsbbFFbVHTAZ0xZ02q9i40x25sM0Gnn10sQTekjUHf5lPvWtJW6Q2/PsvQz879HJvTwB/W4ndU9AIVUcil0XQngwiPNQ/DMQ8Siqvaq0US68xdYgBAMOQKJ5/ospWjkBBiwR9ITz7yA0LaqlHw1bGs6qxP6EU0Sj7LgwZ//soxEUASNBbZaYkwqkzjGw09Iy9B8BUGn+u4+wzSgAtCGkQG5gwaIzyj0HgtJ6NctsO5WgQ0dgeA0Fs6CtHD3NFkYVHwu9tu9X90jQ6t5n8a/nP+uX9c5oefnru9EL7UB39f1Rm1m5UBfHijnb5WKmrk4zXjPZ1zGxabIDBCHHXJzS80rJmnCeOd/SGRiXluY6MyWdqPS/Z9NKOte/+9HVUkDqu3UR7KKbkUl/UAkDQd7LD//soxEqACKhXWSwwYykOn2zk8YnnoiJxJSn8EMS5NVqHth0sF1YyzSZs7lWdqCFy2rsmX9z+e/S7Lq3//PNa0/y+z9qwzFe/TKCE+DPyAK/+rVAGgC0UL5JUvSBBQ4w0giF0dpdBETIw+LLWPmFggFNFi+UxDto3N5Huw9x/5/7HgXlOdJtpZXbmbUpRV/0GAy9qlQAFw3HXSgCDCrCUGw+NNICApIN7NGGpyjhQCVRZMh0c//soxFWACKBbb4YgbrkVCuykwwzn9YhecdkMnR4snmWV59zMvleHfrEamPl7iS6CciguWbSQVYmilAYTKVWlNlNS/A8sIGposJIBUeKJJqaGQo6qGcwRkRKu8uEQ2aZbouRmehjELoD4nPHR8kZtAzFVpbfQt0siFLn7SCoAOZSqkCAAfB0upCqQzEBpqtLZ6xYRVnunBhkk31JueSkQIE+d0K9JwCB6qVQEwapXHCUWVIoE//soxF+ASKSvW4eYZaEID6nVhIzYD0VvXFI5ahUMIlRse4XehtNt1uORpIABTrwVCQ9GCanF+u7VaXLrBUM1iMFFUJFrDtYovY2Cu3FiOxxHCg8EC7SwoBkLsjxtJlz+OejOHUIArwKATs2qAIAGanADZMURtEF2JSVEoFE5ASnTFBSPTKy8LCQoDPCWY4wXF9xdVGdiH3Fk+cakUxLYdH20X7Iur1x1n81PnYncdwIerGcg//soxGsACNB7WUYYauEdDu309gw2F3AVkrD4Bo+iITFKQJmmzzjMxWS2Z67AYwgy0ZPVJyVX2tawxR4XgaGxrf7vl7fJWnbzq+aX7t3hsKYfxll/7rMuqW/tC1AfcEhMKDQ0ASI3IQMlqQxQOhAK7zQ5FpHecAgYfy2MsrWrUOEK7BwthhaWHOzRChjqkxcnlvsc9vsOeUHLO8sxq0cf0pmaiRUQ1JiqYvS92S7uI6hrNe9H//soxHOACNAxUyekxMkYiulBhiRZ1CIsFCALBjtlJoOOmMmoMx8D0D5W908MUxq2h/CwqtHvwGTg8xR7WqENZyaJnhKTmbZFw77O2ouibSTpTtIieDJPMrl97Q/ZmFM+utxnQnNE1JEAE3RYdX2ukgAWBALAJBImgSKosU5xMGJYSW5A41Ch24bAzofAX81PTKub2/kvQoLC50NiztVCXNH0qBQ0kqfEm+eeAq51YApYvzYD//soxHyDC5kRRAwwbYFAH+mJhgyxGAoCTnstMbEfhBFAsikmIo2KVUaMjgvZ4qxrwJzDoLCE4IGaPVfcQQciztudhsm+3OXfn8EOW812SQNQL9+YwPT3rO/0qgIGToVnhiBpyklDFmImrQiixm/iBgdD8jZEIuLCFw6xlddVkwowu2zrrdZODpx3HlS2HH4/ah/Xeh5ussxs2agrFxFMiF8NM5xVmNxzfJJ1MVaNBpMBSb+z//soxHWACMyBZ+SYYeEsD2pk9IzhZl7NWkXgwWQKP/ZDpLsdSsJQAPUvIx20N9yFqX07CGdbpkRFjPZSE5CyJ/fLkRGmHRKTsiOgAKjmmzBwnVpqgQoMRtlyqTQqLxYlFr3C8WRQBDp6FzCKBcJCighkA48YoAlNOgVbMjxQ7AuKiEuXIwsOOISiBjpibC+hUpyNjAyGGU4SxUub9JQ1m/ZkJzh/vMedcV+vv/2/fbJeN+/Q//soxHwADH0FRC0xC8kukuu08wz0Bcm9+kkTYASAyCwyprISQyViYOEg51rktJFU5Dg7Hgue9Q0PTR4mfT1QJnpna4qQ1jvupl5r9HMGmYu/1ru+9zDN7poUhEScBUS1gKCBgda7hpMghuFzRxfCSPSDjrUJv2PzTanWFS8A6kcm655XTgBByZlc3lbqEYRqkpjcI4vaOZrwp8W55VIv6iYpNvJvTtzChSWstCGh5UXcrMop//soxHOACPRjTq0wZQkPiSx08wx95HxiSXuSR/SBdwDnIBi2yoS1T9wK1ycbWA2U1nigeC1ormjdiqHmiRt78td8Yyi4g7mAz2iNP5hxw8NWARKErNaqr9z2k9jLaQMCjqHBiaaYdAZZA1wtZjQvczBGz2U59u0AAU04iWAIISoTpMpU61HCyEpu6ZwGLUAejBAFUzYzEgg7fcjxfHGKLQZQwrbixBq9cCWn7CaN+tcXKHgV//soxH0DTFjxRA08x0lnn2jFlI4RLKiBhtRtYWF1hpwwALAFNQoAHRANy0HVqNzIRKMxqqy05dY/S3L4CaflhVT2YOp4JKGCi0EKTI/voHnmPH65fcC87BjrvrjTzGdQTS14g/YVRHKr6z07cztKAAxBBK1OBAZkKgOdRXrxo9ECmnH5a2OhnNCQwNxdWCXCuiGeDMjyMJlUHyI0u/DFm5ExrP9af0VgbL2vbCZv3s6mxtJj//soxG4ACRhzU0wwZME2jWpxhgy9xd52k0tLn+zkCACG5oJDfdsqI6wy72mNhALwP8V4EF3g+KR1x1Jsi2418qeWD8ETmtns2JNYv4/7u7p2pq7eQtMMK0x1bHfqjkiD1PYp3LUAuRyOf9IEGRn43XER9aiKbGetYasJnBZyoCXHQtsW4O5Uzlg/IJRi9FaqddbQfj1zzf/qZ0I/fNdocxnjV+jv5/HL7AsLqZAAeCNtdIBJ//soxHIACbydU4w8ZQkaCSmVhJjhKI6GaYlYNR7M21axl8rrDtWwQ8iXoyww6vxn2pMSiRTYEw4rIGMLx+9//7v4VP97d2NZ5nYX2vt3t6Xd/1u29hUYQuozqHQF/gN42wCoH/b4CJ8EBRoNKc/PB9cKbhoaEQejEnku1PfYd2zcCzp/oHl7142Q86xULNRJ6oRZxy7zQkpUtzNm8dlsgjy4MDGtj4bTtrn4bqftEBF5xtXN//soxHcACHhRa4KwYbkuCqrlhgz1MAJOHxDIHmFIWeJWDabS/Rpmmep02nRfRK41xNIwzAhZw2W1agohI5JtoqhoBEaH4cK4y0kQqfLnL8lt9z0pZ+eZkS5a/jp44VF+T+oAqVIpX6IBMh0nEjQ0XVXPNggPRVVVJLPstJkReVWFNFOVViwaDn4mBfcEdiOE9m944ukPzf/OZWiW1/HX/n/f/3yqd2159kS/OA6DEMWE0Xjs//soxH6ACvjbRgwwaclLn2u1hIx9nVLwboRuuNjBewOIDCJXGkhwfT7eY3W69Xzr9GbC1Xu8eXn/unIevTf+P2+9ZHWziXxhzXsMaLccvyolbNGE2EF2IZoRBSDqItFZ9e3Y5uq59NWyixLCRktYCchtrHOrFLYH1B+etzx/0NBdu5j7pb5criUPht+Ca/THd/hP8hWILFXlQmDWExo8bAuA81VrjJpb1labDOEGpGZjGYt+//soxHiASNxdWYekY+kViqmFphhpwuTd42GaNMGocyGQLJULHvG2ti8DKDJQnYZVdJNFlC4Zrjc1AJAkCCQ1IU4CXxZYlKXdS5fpvUxNQXWMIeyk97C24ig2pWZlA1CEXkniIUBN7DKDV58jI3DKFGb9pR0qWWXPC7z4vQZSBd9dUqAcFgWGweZDZyKCbSJZI6SCCGPmrHW2wMCl0q4VUaYWJRLafsnKIi1vr3U32Y/v4Ls7//soxIGCCIRpSgywZUkPDenVhgyo+kk6xfjfEvynxjQA1Xv0aQimQOIC4B07TluL4DZEBIVF0YLzPk4rVxghgKjpCYLMAlFyLXI6qs77ZjZjImvOCSt5KETd4QAGVkhXeE3ERVYYv+c7syAFuCRQAMMiDAszZK+r233QkTSYFkz+UuMpmpzLcSkMFR1qdmVC2pfPtt0ZHWuvTM9lpZhWh+PTUfqZoJoVCrplDVb2vVIKrEA5//soxI0ACJxPTQykSQEXiyyktIx/M8twtVAqBJbLaefztSx+5ZNUMxMV7YEZoCtI66EgjKuc0hnyHv8Of99Zfmbl+Wx0TwGVoRclZ8N4xNj3kHoPXAUAAQiFt1hwAOkxUWNAMugCJcwuPnQ3cblyVe4Bh3ymyuVLgueIGVD8tKT2ZiIZFmm21TdHfsPgVd9TyKnlRhKuiRJizUiiAwQZqXAL+HSFWQAXRVgSRkixlAARAUsl//soxJcACKyhUKwkRcERlSpVgT4oUcIWHqhiYkElI/x3OMPBSuRY/2nlLuHq0vz/JD58Krdv9s33c/U9/uw9dD5H3LAgBEgBnqPS5lGFjU7Rm+HBhtWYsKRKdQiJsibgJ0aKFEp2OaqxsE0pNCtG1Ug9YPohJmTQlYivKZ28OwmEbHpUBHDap7tsdcghu/2ZXMjUaEOFPdwQtQKgQOViSJPEOBLxLqpvFux9GEHGoTQiohmZ//soxKGACMCrUCwNkUEWlSs1gZ3oR4w5Cs04M8S6i6bZmCEoAG1ZIRSGTcJjPN6wa/vct+hwHnGMHJCssRPGnWdVrEtw23Vne+T9qAmPy922SABhG4ZZcwseHlFIGIKV2CW03BsW4gYJAG/0kO6wExnMzKIbxI5sZmPBv3Oo58ia/f8YjM7kW4+g52vm/NVopaOqAU+WqXAVQArAUSKAGKiGkDDL/IiGCdgEWhDmYCPVbM5U//soxKsACNRZUyekZQlYIKlZhIz5p7VxuzTTmxln3nMCme1+YFdtUy5+jHb9/OLbp++dvf9qA4x1vvoAFsVpsAKACfH0nDlqESpdCoaWSJmmtpVdmmzMNakQjNtxTOFyM59KeWLj3RkcDEplrr/3vyFG33sBpRXiSK5v+s8JCfUZ7yoA1SXWyRtwAFAaZ/v0A64dRrH2DJ5yBGyCYnSVgTmr3UQrMKFAfxYKnwXSrFJhmKLB//soxKwACgS3SKykZ0kcESx08wxlWXv/pFzQXv5b800ss3Vh9khUGftcsaH7Ea23sIJX6zS3Msj9A2erXyzS8CdEEZ4P6EkdLRgfev8SfZJRNHOpuXtryjHq7sKmoH7PRRm3hv895tLtNr+XKd/Z59mpbuTQXW9dihWAAuEzYOHcVf6wi6GyXQLCawjFpk6MBx1A5IgiViVrAnUeZrFy9KJssXEIqxls8fNfHYiGnbzWf/FO//soxK+ACOBxUywkw0kdDupk9IypZ0Sd72Cyo6Vb+X0XaEc+odDHQmGGWhYMzYuy5MTcVuwyOBKH8ngxHIkuYYjulKjqR0sm56qXV9yG9IbOnRi8sWWm/tBeFE4UK5Pm7g7j7f619tolt1DyKzKbNR+9NAQZh/l59LUOLUsBFgoYjNBygkPNfhA2thhGxBPF0lUdK4UmuCkdIldqiBUILpDfzPIYbSVn0+6BXWvd6/Hg2zRZ//soxLeASZBzX6ekY+kgDCx09hgtymro8euRdmn3bnvyYAOFaGAAEHUzWEPbkeZ9mleRF7hMtbnjE9olupHwnFGymbE/NL5lcl5Cting0Dohd4Aoj/3P5VrXCPJNlTi2mv41twIb6y+uKgATZ/5wCwWDIU5mgpcJ9MsuAxoXisKCuYxaUgWTESPWIweBj9ehmF3Sf5MoMSz9j8TVMSedMfX250pNRsx1dH6lU91FY7vGuye0//soxLyDyVBdSAywxslUkukBpg05MlZy3IcaSBDIENQQPBQDRgcJIRplpHNXEDvU8TgeCqdIlJQGtlWFKbqcQe5Wo6Qp1uCp0rCyE0rke3VpP53L8fLfkhrqby7ShLxky2edlND7S7PLz3taQntEl4TQVL3HvmYfO6s/gJRZWAbKc5FaIwWFGLbM4MLOjWJrTytTzoAFphVImE0jLM/cd/4RWpUaGAsT+9ESTBK2XOsPvDzl//soxLwACNh1UMwkZwkdkKqk8w0l2FTLhsMwEPrvE0vcHkC7y+oHHDCMKEgobAw4tInvEGpmo0I0ENh3MX4EpfL1iGW6VOFhXVsXWQvGxMMw4Io/z3b85lTCtM3Pi5EUhG+uRT9TQoHykY60Lo6oxsm4V6ZTc2FpBzNZHxOo9QB37r6gGAf5RN7mww1EOwbYaGKmglfKoTYaWVWQxrmgYe55/PqS3h/COTz/4eSmWNFeW18f//soxMQACTydUyyYZwmgoihBt5mZX5bZmBmBW/A7O4Hb5K/QMU1lkkkbQApGL2oMysnpEBGlih+vAwa0FUExLYwVoGBnBRKEK5tViPXBm/aTm1mI8ap9Er3u9NrW3ysGfNgp7LrP/7NdAIe1lt20kAAnAdF58WruOKMSCK01RhtVDnlpXJ0/2gTwQ3EGlhK53RbHyQsrG43FMjOW+WWfPlou2rGr0GQrNS2/NJaA5SQ3gCIs//soxLqDCMh/UEw8YYFonajBpg05ccd2bYAPgtRLR0BJEHC8AV+QBIJGwqm5NcxwP2kfP7GAoAu8BMRGVZ0zDAi6aM1yti3+f+lyHYlx1LSYYFNfJIFwilsYCWquqVADwRInkQfBUWQrQI0LlmUJLTWwTh8yq35a95HYyZEA1Bh/MygKNCJDZm+lo/ekUQwmdxtYakh/QTvqUccoN7zARuWWW26SABqEGRdA8iFviJhpO9Xm//soxLmACHSpWyeYZykVju50kwyfEbi9Y/Zk0vfpE5IqvWqTB7IES+WIvE6y7Gijop2vfv9f5y799r9+luGQcFBdbSs1ACBENmYvGdDq6VK/YGgtH8qGNlD6bh7J5tEyWlOWgsBwYyMv20mldy2Pz9hNhelKjoNn9hFMqHf9y7u1RjHT5mOIBpE3wbLXaOpL3/c6HtcBnw80OG27KCEKkZZ0CcYJG0bGopHGFkk8lo+J0kCm//soxMSACQy7ZaYYaWkeF2x08wxsGmJopGoSxvOEBOE4vY8URITcTdVpA64XCpRyKatdqUIApEXyA4RBDMZMISCwIbOR0C8jvDnUThFLz47j6RiwuWjuYCQdmY4JxIM3NvM9tMyWeaD1h6Ii1axeiKiBnTS1m2FZFvd9iwQIi07JrJAAXFmBkZUIjSMRBRHJMBmo2CVlM0wR2UNoUbRJRIkENoiHNUhm8uaMv4mTcv421zfz//soxMwACI0FZSSEdzkVDyy0wwy9SIbjyF5unvZ9Bxr6MtCaAJ1BVegLDDIcjIgDXDVjHP0t5msSGTKM019GD3UciYBBKB5OWbYQ6Blwfqf6ZZSTROdAwARm+o/RC+WTpeMBx6I+GMDGpF34f2jU8wYR7MmTgUu/WAMEMcNlwMNHi47ONOSEWh2Mk1WhgrPEpSJ8G6Dr8+PM4cXBntvN2dDDVANuHa7KvzOxtL/85dVcW/6D//soxNaCiZxnSq0wxUkHDKnBhJjgo9B/wP43niYWbqNTVQBgRJDckfcoOEUUmCuUaPHwp0JjGSgY6tgIxDjtVoKYFiFoBtjVKVRRazRIpjoHHI+gmMh4DiwKqiMy7SZlqq/z26bMz53sGmKZQXGam/BfRdthasQRdYb0BWBUIkde6IKXSRL6uC4gFAGMCAesgQkdh4Oo6No0bH2PQG5CR8T564bD7VSJxyGUeRFl2ZyBxUun//soxN6ACOBrUqwwZ8EaCmx0kw0tIibsSvLkXDfsz8q5juHekhUrHhE7gt2J+YzHaQASk469I0wBoZnBOcT66w40ud+Ft+WoufFZK9HqqQeNFZNBDogOtTZguiFGt9bDlp7Z+rXsm90RlpzNveW2r1mlVCY1hLy/sggKNy5zSKACwNBoLMsI2itjzVXMjNJM5iCZRO+hUmdMpDImjQ9iyQMyDFtS/7bxnaZn4ZY/dCz5zxDq//soxOcCCiRxSqw8xQksDKsw9hittWXl/6f81gdanMcOnwUANAUYECwccAOxzWUKTIVE5RGKjbZcc42VHEexS7cOoqZbjVIqIHDNU2WIWZVM6RlOu4px0pfTBBS7fU+/3l/y8nevS9CrWFXgTMueEjPWABAgABYo8Rg9sKAAkVBhFCPu60tljxuAzFdZARIYUDBcUwpUUJ5SSXVEsOKBDEFM28SjBJlAhhzlItpT+1kPV3O1//soxOgCysB3Sqw8ZclfIijBhI1xWI3REBgRjSBCj06YszysNDExx5u4KgAJeKgAAoBljvPI/0YRStsmhJ4oHkekAXrBAPTdYlaZlYSXS86YvcdxBQyBnsQSlfkvJbSD0OPh3ULfO61PWv9Vql/u0vapu/3740CABDIJKAogqUikuqjZIwsMFBMeTJG1FkLHi9VK7jtKpA3SwbHlx2HdACqJKzN47tGHbc5y97bzxNxWs6zq//soxOCACPz9X6YMUWkilCw0kw0tOPWnFS9Ue52qJZhxoxMLIlRkgDouTA71X5I5ZRkG6IxGcFeEaaE9AUtkkdodByiE7113s8nyiiaWidJRTziTnvyw9rJdpKU7kX3PyrJ9lefs99Jh+TxzPT4ZiPbrK74/v6gD58CqmXZEuiA52sY0EFXdYPAhOFS8KDMlQHmSIrugGih2EPNIB7QT8KzK2pMi7TnsVcVsSfW9lYsbE+2o//soxOeACdz1SywkZcFeF6jhlI2ZOkjOj2K7/eSdEjvwjX5/f/+/qgFAmCQAGFI+sMCKL8VlAU+ZP0ad0jE0hWsx71VFC0Ir/EZrKeKU3jDEEn+CVJjMlIPc3aW0RY67ym+6UKb9tT9lX9hyjyOgAAggOBD+pNQTOopg0BY71sff4NiACwHWAIJAYO6UbeI98oqH3TmxF3Yco0RaA1MmRU1Z2rmfmlJyz6k8uG5ya58LpOf5//soxOOACWiNVSewZ2kZCumhhIixlBgniZ7QfrDrLzpXfK1VAAAAYiyqAncfgg6a3WRKUpFp2j8rgNMB9EU9ShUbHY+qIlhw+wrP677opgYRFomu4xXKOZSsDKQy6dO5p3NS+mz+c+kse/Z1ICzQTZOdbJt//b02wABSCCdDXgW1HNBChMeBWWiWQgLFl07St1LoZrXD1YHDELFoMzk5OMBubGuj9huIqxA8XALTZUzi+BJo//soxOoDy+z3Qg0ky0kkjilBhJjhc8MN7BTMpdyGbrc9qA8w5o1zjGkAGA7IKMRQARiuqUCcHqN12SoCwEMnUBJJ6L9qsSFIgExV+D7lAeSNWXAT4KgYVQ9zRVyVIoZc8fczkFIeMIKLigbemOIAZxjARBIiYoNS6MSITqaY4IgLgsjLh4hkkTiofryQpqgHx7SGCNu7WLYViGsaXP2c33a6iBNH7ITFCIxeubVUmhk5B4On//soxOUASNBLUywwxGlOmmkhlI0x0Kq0olE7FVOEnsYQKddq3mNfuWUEJEwWSAgsGIfdcTshdCRRfKhZYOWLKuzdNE8/lQh8wQZH9691bCAQABCyAIAAggQUOA+GA/IOWWq2NUmUTGrbuPVyyx6aWPcAAkpWGG46AD5E0YjSO8aRlQYELKOT0Y0hXvjKN3exSqpeCFtVNQvAwEqqXBQYURPSJSIpnEjTK3herlrAtbj3JunM//soxOcACojXT4wwZck+DumthgypztU/+IfTOgYRILcQi6JxlRHmmGCo2cpLCEZRVrTPWcBiIrg6g+HOCJAvXH77Gvwl6kb7uGhdpM2CkbUZTaex0tBZdHGU04VlxqnPzLaM12+Mj81229evcoGH0Z0Ct6a41Ex+xSr8ZETmui+NFoPQko3LZ/0gL7iGUtP9qGCeNa1IkxKmK6pOeLh1gQR1ED1Q+kIzPJB7CKFHFRQ5EQbB//soxOSASJBHUQekyEF1oijBpg04NKeTErcTX43Qdobu3NrO83ixHPzcx6biXJOwK+Zb8q0AAO6+cAHqKaXKy8uT1U5FjT3rqOtYkBq5IY0dg4ImBkbZLBppYfpe0VMr8udzNjr9B+BJT/5KTdy34m7f/tbOa8u6rahAFVrQgAa4jhJDxnJmhRfltjRFyISQB1je1EAGAQNBBN8kyJmJTKsmhqqTNlsf01+E2Vil/P+WdORO//soxOMACKRrUkxgwMFJH2r09Izo/8HeXOTz6v12+KozpbgAkAAAOXXkuwILAz4lnp1p9HG8XQf53oaxqq9i8zGkhf4d0kxv+MLSI5o+9OIYInLyMzUmyVDzVs3hLETSpCyKn8ta1qDa4weiRBHmETsidVwI5noCEijllkbgAKY9jNEduttSO0+LNI1dUeh6oIJn6q5/xm25VhdFHixRvbePcpbr8HZ6vZ9N+42v+GXTHWQr//soxOaAC9EFQgywyUlBEi0w9gy/OM2Br3tWMl5nMRMTLMA9bBDwcsmWtxiLT2mMvdF1Ii8b4Qw2oHD7gHBoDwCnlTJ1mSlaSRRkROYQliih2K7shGScIoBFqnURN0+6XRxi9En1ySaiNhqVJIorpsUwqjiqpFbok4W1z6m1BqMsQKwubnpR9TpT5Wu22gYAMAVgUBD8wFBDfAyWKXTibPekYVQsEExEDSA8wjezFgz4AZDn//soxN6ACJxTVSekZwkgGqrk8w0VOZucDxKzUj9iYQhQg3u/hWTefW1P8f87Z2OYay+MYekjq/5utoT1qraV4AGBEzWZz8w+MYAhWBXAhBoHarTEeiqdnC7juJVrFkJl4wop0YKJqipNxZVKUgJMsjeA2p7SGU4QraIDZePyfsd6F5K2P7ryU1SlU4z78+IQgcGTH4024nSWBgQkB9OxNCeTNMb0k37n50lJkgteCkTJ5YEY//soxOeACnzRSMwkcIkYC2w0wxjl9szU9LiKiem2V/uvvIz3ymu8f1zvcyy60SoDbGMGat8lmg3V3bvxDTTttstraAFlxC0jUHe4bfJFqgJMyi8nEqUEjjGYkEYT42thuqMQEoiEys2GC0uACTIigYPBMi2J1FKHC8oulgmUTc0UPPTfpWIA6qa+5S0GlmaACQAY+BnHchM3iv11kNXKhxkq/Xeorbh5ECITNwya7EmeWD8H//soxOoADiETQA3hIYk5DumlxIzp5hdSv5+KzIFc0wS4gPXTopHFKXEK+FdJmd43txrtKKcAPeA1PPoMGLQNys04SBEDl2SGW66SAAQwkjI6tQV1ItNE4Or2qvN8suugIGILDIE4QU0FmivhVEiYorZd78lZEqdLm0dT3nXIevoSWQLmrrzb/3WZXpsmY57+EqSyWRtxJABKvJbzaU0IJWwLUCJYzh/rKAdHzrrTUiFdZwrK//soxNmCCfSXSi4wZYkwjCmVvBhhFBG7+VWBGKERpDOoggw/MiqNGPPtb3tp0RdmLLRN236uU6oEKXLKKTUAmCzgeku28RoskhBToxLby8ttnxEOMxTQ8WHpMZaSwdoBiycKdDiz3dkLhIN+faDMuiev//6El2fe0jdNrbythRyyKyxTuG3SKDEDIJEEhaY7x78GiemIzExEgBxdoJRkvbHnFlWRNE8UiK6ZLDqf1RlcTIAA//soxNsACSyHd6S8ZTFyHajFlI4ZwJTHIiEEZxXYpLmhqc7nHMt9887GXazvnkC0/cK3W97dpfxj2b/SIDwG0JIA44snDatqTDoyImNAy4YWWJiWSFVIHJm2xQk+NtvlE2iZR4Bmocgi9OHzzOBFe5FpTKHEQqZIUMnMslN1+Gk1IP9NM7p6T4HFZZH84E9SJH6GkDWRSWMOILc0cDq2EwNSPMi3gmZt5Nw2JU0HlUqgY+tO//soxNeACaRlZeWwYekxH+20wYpmdO/m3lXlOa/5rnveX/qzI8qxHbpMzpc8vpeHO7Q7dQAK27K3Y4gBCOFYkKm6NEAqMtsMpOpwdpCacWihB6LMQuhxxZklcwaxG4iq8nf8K93/kO9ZQ5j7seN8NhQ3UhPsDc96+tzWthDGgQLlsDcCfG2by9UlBCTG3TUAM0iEoRK+89UNdDnsYIGaXMYoO87SGQqkuS2yz3Wr6+i9d5X1//soxNoASVhrVQwwZalHmukFlgzxI2q52bQ6g2ZcSUdd73TqFCEpAXQPoAqVOjMvd0oZaECZ/EaA4YEZHNI44qi9NRQhCMYWaEoQUjGTsbkj0FTMfOqRqxuXpX2lK2eqlYdO8X/z7nfhxrtt0G9nFlP2o2BAACVOBkEKSLgtsC6701Htj55g4EXW7QPBqwBaKcFzoqhjSSh+wnJCIc86eQjd5sFeAiuUI+92TOr9ZCly/aZF//soxNsASjTVSAykaYkTICpU8wz1KR53qQp5xdAdQmnBjkYQAgRI7+AKkCl1KrsHvwI5iNz8xoYv2RnprVahOvQMGtC/K9RAxqY/R2XVRhuis2oVQ2e8JjVWQnDS9cefnCW5R/xh0ZYw+0ohkKjGz41oJevXv2oCEnzjlguICA4cPbhMo4xdt3ccB8pmBQkFWxU5S0w00dEYMKKGWHXIojXR/qRzBQyKNDI6UJGQ2rCpPQBM//soxN8ACPxdYaakY6kaIGqY8wjtBAuFY3bFBVyvEKOKXObPWNzFg9/0Pfd2qgD+49Kra5ABCHwjH4VlKJrUcNKp7Roskcuoc17Shktqsy95cMeuLWiwc5P7FRbX48p0byjd7q/Op4itVaeq/N8I2Rnn2Lf0ArKKJOStwAVHkaDMtvFYqFA80oQTHF7Jyi0IimmD3zsg6e6vaB9ggXutlHN7OmpRAW1ooxMKyBIpZ2vf7Mgg//soxOcACez3TMwkZ0k5oinlgw0oPI24bUtl1yiulicBMnK9MCyY7RmNhxiYiYwBmEjA0gAADPAJmBYTpRYWDU3Xq42TlxUyeOlpK5Q9k6eW1677KMhWr0FCA3WIQmh29obUiXGMi5QaW0t6+R8VAQM6j4IkBq2lhSXMPnEAItj9AATOaXXVuAC4Hx+fhORF9EoD6OYrNBoblIyl5psYkWRO8BHfFVOcx5YVdxsh+dqVp6P///soxOeBCoC9SKywZ8lVEWkFpI2hz/7/Nf7pO239+wSzR8V5G9cAIQAIHTneQJWChvMdwqDMGfvF5Z2I3aALBQqaI0GKgkUQ/WYmSNKRI2VQpWiCXuSja3xJSwpMoXQvdWLUrf0mYMHrfxHU0zqBntslqggQQYlxvcwBMnVgAE2ys6Sa6lVozGX5wQUSWTUb6FoLKqesySBs4si1HgVDyIYvEk3MPcLgwUplT3IKiw7PiwT1//soxOIACNhjY6YYwik5E+v08w09csuDwtMkzMMZcO/X/7AKIPZDHz6VBMUbcjjaSACY8Q4QMBAZOPAoLBTBj6YhMFJWn02X2L2v+i9FlMjCiMjnFUDEwyMhhkZYIFsKmNDirCKNw50PkkhsInjq2rAAVlVZh9tZIAF9HKdimP4JaFwCeBjo9RIWpDjTKTVaVSHUzGbrQv5AsGMuJkhryiTpVVyHPv8pOpWByLyI1pk1iVW7//soxOcAC6TdRi2wZ8kPC+x0wwztu/9/qFQu/x/27n/v/hwq77AQHzQCCo8ElbxXyrFmu6IhgR5ZpTZdSwMcYQ7z6PqJlICo6eP2nFV0uk0qxim44MwNEwVD083PQocPNsz80/ZDs558qp+Zw9CLr051nPsvKENiYKbLXPRMAQAJK0pW4AAvH8eSYZGZOgICYSHRXvLI397DkwbsuuujRrlnLEBCsDDMvDzAIcuZZhLTNEo3//soxOYACnjLSQwYbQk6Gqolgwz1cdtwzlG3wGHSyKdmX2ftJOuLl9mlugUGmrbZbYwANY7MBAUPmQkAhxJIglHJmDILXdw2hjSnfZu7jz8N0oPlxwN7/yfXdzuwGx6wAPBbVtQ3HQy0mbd981fZbVhBAQQMAkjAOTDgUBCsnYd8DZsXB4ciBRM2dSVIx5lBODFJoBC7E0Ei4Fcjs3jhoVQo1m+ui9/z4be1Phemec9tXIs4//soxOQACNBjbaSkwLFdi+y8/BnNj949iZoxDhSRnYkEHZLa1RSc0TQEYWYKxWvq4KAnZft74JDxOQNoCYlJIkuPEJCMlh0sZyiKb8pafDGqjpHGrIg2dQkcoTfbSFlbkREhYKD146G8exobFdFmZN85UIfWnlfA+cAARIhn0sAGuMsLg8Ec2P4brC6ghQuqNk5ogORHWEDYKodeU1x6RaIX93o7yL2eUid2u5b1I8nejyM7//soxOSACpz9Siwkbtkuh+v0xKSdr9dNJphhN4/LiMUAAJAlcAqTJBhHkODvracbCh8vIHFZyyhEGBOAVEwSCbUdOv7THIFSdJABiwBEEK7ELA0vzNVVdrzcs3/JVu/E/dzvnTM0KFcwgQtObsodDUNlCrIBWwEAVZTcKE1gYoAiF1pDy5pEQiD/X6KKxqeruNff2TO9t4Z13pY+0frzkPUs4qqtcADiIgHNCg6zWlO06M9V//soxOOACNRdY6YkwOlIIOlZlIzpitA40AgSGk3zTyTb465ffPIz9qkMyVKRpVpv65GrSVEsJVK9I8SAYsEomlD3LHEAbSoBIPRoABWUAKVSRTTBe2LONL7cGShEHKVdj1ypBGzU76A6+poZmIWsZpRcUzbVmw7RBaY+e999KmQrETbY+vz2poEPflz9eo2S6VWkNA5gCXdScBxErRjqE40wLq0DqOVwhgZ0A+FYjknNWf7N//soxOaACpDzRgyka0kVHysw8Yk99FWzkJHB0FAZARmwm1dzUSzSi0mkNm0nwadBaEQ4OyJe2dZVDLBZSqlbTAA9zJUYvnpI0AzDpRSJFjUDJOpD8K0MAPiv1I2uBCk/4pC1aEeOhk29I464HUIHpYKsSPIudNCNDCMtvyJCpRQwhlvVvWNsANFCAAqDZYAlMa4y7HqIcWREIy7Z731W1u4e2MOKRw8e+irWMFqqDB1Xpyf///soxOkCCqzfTywkZ8m/ImkJlI8Bs8/yUyl/P+KZIgSarw8m+Nn6kqoK2STWyyJoAaQASA2OF0eVS00XnjPewaKDpOo6pfxSjFv3n/bi0QqWPONcwvjUcrYPULXEb3M/7mioCABpkxJEEn0ITFrmGm83GSDFCgmUAgKYsMnTD6GjaKkEQJTA+LrpgDQKEZXLtIlmtrWfqzfoORv0AcgSSmU0HDB6LBrRHIZUiEzsp1NY0zk3//soxNWASTRnVSwYaukaC6mBh5jYPfBhVZw9SG1f0WA2EmCCB6LKIDVSNcS1AEIO6XAYAC0DRUatJEtmhJ4JD55CHmRYnZhqxwhsQSCAnn1DRw1SLAxA/XCH2FOJLcJGad5uv+J7O2sl7Y/NpTnMNTrF/foABm3u2SuQAQAxFiAR0hfJ44MpNJKlU9giSRESXiPtE7qi5JruC2yiIkzIyUzLPIqRNPhFZTjP3Oma3/h59gI7//soxNyACOB5X6eYZyEchuw1hiRNsfIaZb7sxluRoFh85QUJ4jBnxxFLsYmQiF5ldCXS7m9CM6Ih6CaIl1+jqPGkVqqqO0ANAmmYtwj0MNOMRvlkcRRyxSHjIxeSpxF1WGbWLHknRXeEd1bfvqp/KRhUVIAREBdClgtJLRgjXlxE4hJUaAhISBNE0jijKEahld2Ggm9pGxxJNdFIsmfskSOzFJlnFsp6TPX1hZr3RbY9J/Lu//soxOSACLB3daY9InFznWjBpg1pskIzuTLlDpbc8SXpCL9tgEjgWAhIrgveudb79v5NnEFDgcBiSJ4gZOnAiN3ezTahR40ODiEhtmbHKKQXmRWorFEdtyeUiMvn+eXMy6nloxni4NWZGs57Wx3uTvs/QkFjB0C/wwuZ8CeLFGdploYANMDFGqJZVIryc5MnlpMHBZAVAIA0LDtpymLBwXQ6NY18inow77OvKyHOPwoX/Zfz//soxOKACOBnVSekZwlEISw0ww2lIsW6o/0p1pGntXXA/NqP/0gAAGxJ2SJMAD2H60FiVUVmVRzIahOgIUTAL3rS1Tm6ijZqmo080qIU5nUUjd1iseT3mZi7F+ke1f/8sjt+59I3N+Jbn9kLzbQQocb0uB+/QArfLUwBVYoKw2wlbHCMMSEZKhrkKA1F6NlkpX2ggh9DVicPdPp8Z1wqUi60tK5/X97Phzjln/fmphd4iHSp//soxOYCCUiBSAykaUk/IimlhIzpS7/Ij2MH6E3YUJqZEMxKCgV0A9RblKkUDVGoYX9diVyKWmlDz+DB9GF9GDEXvnZL2bJdciYcaZhS3a1FI3R9tVTlWeZ0y+6BDwopBvJQAQnXxjv7Gocpwa5D7Z6LoXRC78IVA4gDAYQiSBAwuGppqzd3JacxRm0XqMjQ4cwVzMvOkCo8hitPrNi8YyPoqSm5R9y6jdYiceiq5XiF627W//soxOiACizTUswYaclKGGlFlg0p7k9DbuIas3HqEXw7YTMs6F2ys9z5lDyt93OW6AOfgWoCCUiA74RZkYoNmJsenwoyHC5dVowuqnqT6ppe0dV3oNAbU3DEtf630wwHI7ujGxytQxK+CmJYTy/kp8YypZE/t99UDVBFJC0cwkgJrrAFUirCAbuUPZg7zRb7wxEFCQM8DJEFEpDbuGjj/L8iYrmYdu4RuseeshFIL8bohAxw//soxOYACez3YaeYa2k0oGrlhIy1PrLdGw1djUXjGxeNPZNjY+oDEaBAJUTxMAwKmKqb1NKhcLrKUsCBUkBdChgfYJUDwONJsITOi5qxnFFWA+MmqWMK5RMWTdzNgaXk/7BOlW1bWzOAVh4idcTl1X4vqnaASCnSByIqgEtRoChkFUAbkgkB9tSqburO15nV4a6Qo4CxsjCyFgZCDEj1iFEhw+nMpkRX1rVpJTdW7D09ud/+//soxOcDCcytSiyYa4mEn6iBpJnZenyZ+U7c0V2PguTuwy/nFAFVW45G2kgAdMIQ0H6EhDIHrR0Af6ErUJiB2qVUU1lmQhEyC6ZzTirtyPQku8/1HP4z/y2udJ9+WbaXlgEzL/FZ40i54VO7EUnq5+wIJERPUUHDIkAimkqZ20N49J7ly80gohUYLEZZTIfHcxK16+5J4Qwe7PRhNMOPWaIQ19rfOVQ933YqgxyqRnauZ/Th//soxN6ACbDdTMwkZ0EHEKplgwzoLP0nrXX/yw0YKlmPWecLBSEggJunAQWfa2n8shZieyz5gFY49EskDKJETb4W+hj5jPEr3xSMGCYyDILab1wwQPEE9JkthHSyNuEcIf86RdbIzTUzliEGoujM+3SYQpboAQAqqQFKckDqF9qPSBZSmTRYdCDiY1UDRo4lCjgIckFIyxcpxdaggbCSWL6UMvkmtSwN8XmOypo20cz0aF5///soxOYACchdSwykask/HqmhhgzpzG34p+K5QqsO46zIC1nJpiohJRuS/9QCENjDC+8suihpMUsjMqPW5nP0qqUPTsvQQwE0IgY1oJX8yj5pAdrRuyuVKmnQVSnw9Inc/1I4Qv1YgjwJeitKRQC7JBg3pZkjllclbQAakOG6bjhlcqeV60RItdxUPVaoZIkqvNNPq/DTCZ3cOUv/iUYOsciGceh1ZCiSICYkruNfTELAJV1U//soxOaACXhfa6S8wvlJHykFlg0pTMXP93MGcrbJVKs5dXH43GfCyQUJ5polyRvSxyNIAIUJgyYl0Co0LRPJTuWyQx5HEMhEMoYzTerZFLDFaAMYn86zf2kw7wlVprMj8zKFkoxsFCBmSXrcqNxVr7DE9WsdUOnssBmmWskHKsYRbV+1J8OLlujdjuIyMhPechofKFK7F11lP+X/fIlzhORPi1KljQmdaRE4Ujpy1jmC2mln//soxOcAChThSsyYaQk+kSmlgw05SzOqNacdINNwa7NdC3Q1Il05akExmYIqjAIgEDH6SITlAZzsTDSQrFASwVaOI2mRURJJSYkWM8qOdk7UdKSwTJZt51JvzqZ5s7M8XjSz7KCUx0b3mWk7xmRbFVk0xcKF3b9sNoEWJKm1xThvAAkRCkQGlm/E2yUCqbnF8NRB10OCoWC+W41wEGsdRBuaiwhAkMrDlfS0p+UWw6nO2ITD//soxOYACYzPa4YYZflhne408aKfU0MvXhD2uF2nYJlnn/J5/Im+fkr/kfurAKOTtllkcAC+J0OKwtQxuKHgqMS9DijdBAeJTlCB6fho93bmn22TnV0q/KipadZk3vlg70HkVIPDMtSes/+Mq0E7eJUIVm1HigCWSrZbK1AAuSiFYnk5Cjv1RWTkqRjSvsEhdrhB52NrTDN3TLeUaz2sZDTs1iE2cxiUUp1T9HX6sqHa9O5q//soxOMACQCjc6YkaXFKHCjBlg0x1ZHf8oI/FVHmfziyHNnrJ+mXYVRWKgsNPonfIwCGSyViuKzDXztcHw/LE3Pr+Ja9PC/BzbyymXhbPK32/in2MhQTULQ1SE5LAZG1Y99W6GEAhGW+PejSkktGuwOoZij/6QHwnqA7EGRGAZSTpSzn3ZQ1XI4kglQUkCitkQHMNFkxdHECsNdOtqm9oPtIA4oEwd2/r8NY45akPPj+tf32//soxOUACyjpRA0wxskqkWnllgyh5vUZaXn9Y/39A1Y/cH11BhKAgDhAngRPuGu+zLaeJy4zVspxtVBhVsVW5kbhzUKWTm7DCVpeZFUPBlBZK0hrLLGXzRzYyt8ZKx1tcTI1eyYkDQ6CN4vr03br9v7mvlr4qp7SxmIQ+jRF1q4pA4AHY0A1TaPU0VVzjhmYdtcQKIQMeJFxjBIJZaJvmD0bruCqxzJysvVRTdrdvR8gYMhf//soxOKACSBdYaewwSkmnuw08wk1/2/r0BmrZzZdt1qRYWAE4H9r0gJltSlCQANgbhCZlBBY7Rbw54MlMdI2PEeLXa5jcKnGBHgxmSNkiiXKaQNK46kShxBKBgUeYGHNt/t1NpfRnFXs7Z1lVmHs8Dp2syKpAEJFgyICVIEBkNCouwdAUrIBEwtuhaoHLnLK1G5zG24qcojrRZ3yI9z0C99vd/Y/s9CN13+gicfG/duZX7FG//soxOiBC1DtRgwwackbiuoZh5iJrLhFu+pdx2F07WLdwntG4+UzaCMUkIuKFEJaZECuq7Dn1aGWx+y2oaFAWDLEY40bRquTRzmllNMXiFhNAxs7R+OXtRtgkuNelbmnctqcpWlQhNUi2UKju1PFoUzzpqdUjzMgWiqz7JSnBrCG0yOgnncQLJFhziK7eU7GHABIbxtkJOsWr7UhzWDh8qkBMc1cOG/V2W97Tl3fy9XIIFcy//soxOcCC3jzTMyxCckblKpY8ZWxublqCt9Db1QHTjPT1MloeOy1i2djDaHKIB4MFZ2hCCYZjLIMmV9KACAAyE7R0gLRABfiQq7caBZaSLBAltpIMIVZO8naqGSiUiny9PpG/ltS8FahocGeJmtj3HgFKVyAjatijche0BsdHNcPAAAEAG4sA2FYin00kOJEUokijFYsJxzUjKNBFqZI0dyzja6kkQLQ8M77wsnVjQHBw09l//soxOUACWz/W0eMrek6FymJhJhhyFr1C81TFCbh0oxsQ6BQmErcXmoCFHxGoa8aC4XycpSlQoh0BpeHh9BgT3VKZW2m0vl/V98PcpoQKC5Hre45BfYoFhJPXQ6oCVPdGSv7mQ8nH30fMllZilLfKkaH9CMBBlXoZFlKGCIwBbhEVC4zdo8R3IyafVnHsOUl1WotGEgZhcCUyYteuCpubsVmzMJSQQlERXDHAp6gtXJ1mGA2//soxOeDy+0LRAykb8lgHmjBlg05kqLZowjK7LpBgkf5THNuAZmfu9trkACQYHhNHpWpoY6Zr6+suWF13VxyQBSPQnlIR4GTJh5WPuSfGIot6j7r49VMt0kjU2nc2pVra6O7Xl0vPka/kkvWZGVKudR2MiS0T650AoAdRcAKY/TQP8UpCGxrVbIvMUkseeAyC3UKUd7CcVmSJUEwtCjnnDLciMn+8l+RjynxTux8/5uZU3kI//soxNsACKCHTwwYaQEbDqpxh4ygnIpZ9dQdscfl6QAYAUhzLgAygCJXhmCeLZWHeeD16suMY1E8S5jYHzMWwxyetDadiJpfeiJxQxZg+yGc6KNa5i2jD8YzW9nqZMFwdVrbqS3BEVjLWnJcjrVydDFiH91qaSkwARJWxSiLF0Msn4hheAQGA1AgqiZizCkTtEuyCj0k9FbZI8gsidDjCxGeQCwUDwScWLUR/Jqh6hCy2WEL//soxOSDyNRdTCywwwlMmKkBhI0xUSx5hlKVgOolJgscVvjIgUkQSTM8HSMZg/DU3WbmzBdzdUp41A7aNjYUVAHhWmcdPEmvRHpPsZnB+28aPKAh7l7p5ZCzCmUZBeayVUzqti4T83OVEL3Ma6cxFWn5e4lIMjrLKRgAH4mi7aazVVzcz5//trWAA26npLYoAEyGGhR/sDxQMitQww3QlZj20ZDAWtBphFO1qSGUe3rr01OR//soxOcACnj3Y6YYUykZHqpk8YnwL0Octb/qFpcqX+5/u0ClF//17Wt7yLpIelDFqha0tQADjZqgCUYNyQmVKdpdkQUz1MhJSY+QCD8xU0vokRI6pmDhuVyov6iX4+YN5bu0Rwi4b6BQq16Pau+k595M9hncNJW86jdv5BqGAJXouALq6ywIQUqQygWVgggUZRakaCj1BlIR5NDVXBmFCAjCoVnzsNByLfxRKiS+hWwoekQ8//soxOmASxT9T4eYUskOi2oY8wzoMY5K4SNYqXD4Jn58eSUAnEREIAgyXOCRET1gWbk8yRWDmI5dTqmuQpyBFeBwg4Iwypu2GKoLWkjEn+Zx4UN3QPY4ZnCEG/OuhX+7fEDdyIBuTL4Bl+qh+IijFHKIAEgQpRxZks98Atggh8KEVBs6K1hgIU5Ugg7oUbNphtZLCwiACTFkDBV3U1OgjsQKY4PoKZtLSaSWjApqUTtDtd8v//soxOqADYUVQA0w0IElDuw08w0t/3gyupFXzzQnleZbmKoYJP45ASgzHE40+FQPJKtwC/Nh+cXajSyy96KaxwBEaMNNzKEaNEkSNFARQ4tI4/LgnJ9wKOHAGBJ5tktK6MZ9OUUyGlRMmygissBuTkqxhHL4g3ZZqSzcTXulAFluesuskACGHg8HhWgAQidNFyu6tlxUTgo8MgHTPUdhprEl2XjnalIQUNZj0lyRTVM6IUSx//soxN8CCPRDUyw8wokXkWoZhgxgEXCVITbPWevmX0xzUjNrCuY8z3Y5+vIwkm86MjIeAAeiRN+0A1kcH6x4ZXJrZHrcwk3HoXy2UYa6o3PmZ2jGgxk4pwSyzjlX0u5c1Dz1lcmWV+/f05GFfRfd8Rsbg8vtbmvHv+65IIFyXaTa2QAJjoAiVyy5OYPNKuVeOWmhdiRhVqnGRmVy6FsxZKI6GC5rQ5POV+On7ieD8a4X95j+//soxOeASeCTTSwwZUk8lOnlhIzpofZ8jbduec55p0EpqesRGAGRgPJMlNiAGgJjGpOWuE84EOIIh6WwxsxwNPYNYcziKgwnkDBUCmLQ4fqrTbRYZHJheRfPO+n/3jpTQhMx8jqSmr50p7Y8iSbAK3CsCsUEAzkE1Llb1dlAFyqZvXYfN0YszMlHRCJhkWFQlGQoLRH2OKp+WvcdVWPaML3kFqOWmtio6BS6Qm5onsIEPlcf//soxOeAC2DlRgykcMlQIKw0ww3ciyETRjS2UMfecu526PM5b6gVZPTsTeBSEmFoA56Z8bdadjt+XtfqlQAoAVIx5BljLlNH8byKrhk4sPIik0bMMIkJKgREOSRm1iq1MwynpiQwhzA1mZ51bmhWGaHcLTMyYbKceXx8av6PU07MhZUTlTIvvAhZSacWw2IACCpMUOaIKwLabOySIAQZGoDNABwp4N1akqE4q6K27x1Jk+tf//soxN+ACRC7X4eYTWkaDey0kw3Fr9DvvdbOsrFxZPoqxiCtB+p1H2zY9+QhTip3ff7s1lrAD0UyE6qpgBSiZkhK1+ScwDAs9MsQsdS1icoZZwkqDYUXuLraQ8dsgK1vcjmSfTX2Ubvtbj6D8GKRv2/9O9rnu/pQuoX/FQuAHqvVXJW4AFWhCyiR4jUJO10KDRYfmsMpqhgQmyLkGgOFEny9LlamaHf+6WoZXyn+6EVypSl7//soxOeDCeUPSkwwY8mlIWgBphmp9up9yK1HfvCk60YhiIxfP2t1awY2EbgwUBzClmtu+1QtB8FaETwOiQXxGGSgPKsLyt1W1xY5Wn8kkZSiRGp4IQlsTXRyd2ncK06Ti6R+yQeKt0LPf60bqVGVE6V8o67fWctFnnaT1+pHHR3dOTMUczchNL4osRIFRY0UTu8Uk3hEU9w9HQSmax86TtkVs9UQlTrHnMNMvPdW+80l+6Yp//soxNqACizfSKykZ4klDulVhJjJoO4myG2mEqkmxinGmjIyXiiCRDKlQZQ0rr+pWODWo6csIO9vlCOdSaSftQIBVQgqOScJjgKRoyNpKM8QlNiBiMHRAO5E0jskpVRhnuYvciXpF7JtiKM/B/O/P5Xl5Od/2YaP0rjpGInAx49/NT3zf7dbcwCCwYOah3QjAgcAygJhkfiOdsGAOHLMg+ysPTjax2k9badh64Kk0LET75t5//soxNyACIRPUMekxEkhH6w0lA0dQ7DrQ88aJMjFa3yCwjPLjjoiRLDIgjhdagIABKRwCqItIKGWW8bSi0clwcTk0NRmTjP30q06Rj72/6vYtnv3MXOGRiSBkEKBWgGWYtOFZ+TZpTv958zaf2Easfz+nm/0pDQ2Bxmu2UMZWLQAAKAAAUIBaQelKwLkQEICwwaQi4VBDYKEY9isGgQOnaeqmG0K51hZh//A6b6HUTQrYauR//soxOWDzHEJQA0wx4lQHWjBlgz58BzKqxw5XLbun0i/82iRprSO8Nr8Ivu4YHSnhPyd1Im3otNVBJVUv0lsbABcDxUJyZELIgyJEgZHRSIEBe0nLQdKbnn21VhkI4ROOlLBqsL8GzWNUquvSnabD0AT6JTTj8mNHQ+LdE5au68f+v4AAEhkDr4CM4oID0NxwXB+lQbQkQimFmkif6KYZ810TjI4VUrMJcupNF8+TPPKem6Q//soxNkAyQRfTQw8xAkRC2nVhhhgT/0+av/9JwSZmpu/q/PoGQlMT97VKlxxRkG5TWX1Eg2VTOlwIJA+ABi2DcdKKU7CEx6XTaNWY21pDnwuBLZ91AtgQ1NqB7WjG6o8QyQ+2D7/lmuHzJ3JdNO5bQPr9ABGkQjKsrrTACUAxAWjB04hK2HZ4dD5BXWKBTsMWWTTcXjK3bhIs96lq2N+mJrUhBxAoC7sD5ARDG4t9eS8rJqt//soxOIACkUNTywwZcFcIilxhg0pSWN7KzTbQVEto3z1rg+llQBHJpWo4iwApDSBoNwRkpcICA0y6VUpfPEpmsu8tCtAUqxDnARCS2UiE8qSQU+1W2sfrxr5cMQhUinxPcySpl50n8j4dM/sJekRGCaweVXU0FlhnYIjPiMOoMlZK2k3ZPEXXfR/HbAGCCiiE22eH5JomdZYLkl0zKl+WiFyIwgQNtqRMbCKLCbsCdGrZle3//soxNyACUR5YaSYZekUiKmhhhhRD0GF6qMjqRRSWvQBjZ1Fu5itzI7kSkGVYgE9ZxEn9qUATtt6OSNMADQFlHmiFy4KsXA2FU91aSNzkaB2MYGKMRHrSGTspLRS4JFIEMSYIkmLvH5ng/uQoHMKmK+nSddi+wGZNV3ANbbQxEJvPZ8iA1JXLZJG0AINjOwjHA4LApNV7XrTrO1tfB2q+1D7ta2WlSiCmkEzUmZOdFzEjqdZ//soxOQACRx9SAwkxMlBkiv8wwmtnJQPbL3/gucatHAwH9b9R1Dr/eryagApPblQHSBhmLIeiWWXIZPcGmTKBQPlGXdjYzYt8l4ptJII2YQGBhkdTlFMiizCwBx46K3juD/fs9zznS+qrX9/e/zEHy9VtS484x38AFLEGAAU45yPL+FQM7AKEwrMj7Sh86hWGb163dlM/8iaVUCkKFSWCme1N6t+4Ii+nd5Fm9NE9yrnsd8t//soxOaAChT/W6ewY6l3niiBpI2pOVLk77/TP4eSFTanm93xPaL1AAAwSB1ZbgBlWDKgJYXAsCFKJBBjVHq07cXZrDrSNG0VbAzIzGKpofVK5kz4g0GeuLMZza5MspG3nz7eL2JwZ0HtxAe8+XoPwWZny8z7bEABAFQqfkXRuYHAExPNzf95sRqTMDDY+QypYbOUZbvV1drGrCy0zK05cm23Oz4qkYUVPDNobtclqSzUkSwG//soxN6ACdylXaekZukWFS50wIqfelJxBqWUoXLr4cUBCAHEvZG0Z4gnMqGNHQuG0bK5GUjqjSUiDqHAl8DjASA2h2VQAh3K6vSAK4i4hS9zWptChK/5fPudj/9n1TKlVu8v6ZRPjH0Qm/fxJvlCAhmIxiNJoosiYDDlOiQFhEToxEfWmImKJ9UZ3vkYaapPs3i7DnZGpZlIbQ6uZGVJMzOA/+F6JlYRrTUkcwZOLjCHY3BL//soxOOACaBrVywkZ6k1oWpk9Iy80EZpGfmEb6+mCS8/qgAGAGkgIaHvlrkWB8BEqJyekEiIgKUywg9kkjiEOmx9GRb3fj0ZNw/gYW8wMIBT4lbh5d8aEUvlxftjI3DdfN7W+GFFUv+f1uwyw2iABgHQ50WZgyK/22dR75ASIgsRDZKoudQDqlCYVEoVETUiYOoUEkk6jzhOSgAYUAgSgMZqoOHnc4TidjpdNsySHwzXDx2a//soxOWCCdjDSwwwZYkjESnZhI0ofFLG6CWtnYSBqve9yf1bF2FGKkEJiaDToXSEs2pfTkh4MECgsoIj12gc0sOKf2hCAWysDGxLYKKJxVf6E5VvD9E555llTQpJq/KZ6Vv+zHwvjyAmf+dFPXqiJEOPDJgwY3NcIMUdOSwImoKBtdRhcSFJ00iXneSjmik5l20KWZnycJ/CxE9H0q2t5EmvGosunbpgs0bV04LbTTJHRzJj//soxOkBCckTSkwwZwlInqkVlIz55EEDC3guelUXHzUlp8Gww+uWjSH/kSRJzgw0iteg4XZoPMY0Y0IIkzlumHTvlgBRvScSQAKoB2J0oRak6W6GrTFnYnBn1K+uLYrFGXcZ3QDhCtHJYS/rUakO8KSQSiCinFx4KyLayN0a2tyIkiNZLrIzKQ7OIKiXIsNPu+3ztJF2TSWSWNgA4GjinsfRqSRRJJiAhRpHqsZ2mJ6TLJ5N//soxOgCCYBjTywwwwlhHCkhpIz5khnoZlD4tM+1jjGRZNpldek3SNnCnM98zHxSpnBzaF0wALP+f9UAARIlqwABsH2jhACXJiVXVa0gwzSIEE6ZaWc+vgUbQIzBuB6onBfeogNzsWW4Bfa+yzxlP759+tkf9r+TXKmmnPY58nPp2SkU25P+kBIfHEBsgJjVMagvkxLXu4qSbzhtJTlPMxXQT1utotBO5ABxdu20fIk+h2hW//soxOUDyMzVSgwkZ0nNoWgBp5k55OpO2ew2Xo6MQNFbpWPfr/v/FQAkIUhlSS6yABIKPejmhR06M0UEwSWOI2l1IIj7nevbGRzVyzdLk4Sm8QWl86675tICKOado2FnQgqtQiATk4QGAmPQXNgAGAKpAA4BMwLI4GA2TZbmE6DRFtMY60JR6gLsahKyYnGTIe5xZ2ylQhYUEcTBo8AxjlI1nmqGXwl36bus9W/6SzNbP5SI//soxNeAChzlWUeMr2kXFy70kwxvmqHFMjv/3pmJfHN6PvpVCAABJ41fLXoeqYPQcY+plGnjyhQSqH8mlOzti2jozphRp+oF2Ac5ni+oiB1huoo7t3GFTN4m6N5mb5eKd3enzcr6Zv+M8NcfxdG0d3bXsf1gzh3c3qGau2VHEERGq1tcSqC0ZTh6buFeEAMyEeyNZRFAyuOTxrnPYeEAegmmRIXzUGCbfJqcUyPGYwUpaOe6//soxNuACNRFWYeZKukSjW1wkwy/c8lS+pmM9Iqk18QCiDu2/ztgkaEQffapMuqgCCx6YI6xsEWKdNASsPEoKJiiTQeHvsFd1mF5TpPH8EEFk8vt8N+bWymJ0iN+gRpV/dv5XnhfLqp/kluemITT8fQNQ77/6YCVWAKjnBtAEIhBHEGJghpSKVMDEDjGeQg/UkF6LHji0otESY8pRjsQRdqZcV1LT/kN+eX66/1Jf67DXvU3//soxOUACLSXZ+SkYeFToCnk9I3Rvcne/n8pUVw1Tv+rAgloMR8HBK7Uyj1AtNBAlotJl66lrQsVNBqdH64yK5mXDkkFFy7L1m9skcaWtpOdcznmf8ydzEZS0rllkewrszvMyPjnnOObR2OGWRxnfgk2+MGLIrcqaqglgm6yEryvR8wlXmbpuPwkDqwYHh6TWOSCqptfpPlIIVUIdEROSDI/ckw53Fg/uPuuapB53uvq8e2a//soxOcBywzdRqw8w8lFH6kBlgzxytpiVx8da83wTnfIIAhkT4DHpwIpIkL3wgaipnrOFgq5o6fghKp4jU7N3rHa7SfRGuHNbWWrup2iSNIymfmxKU1kOelnWeWBnpGeiGb9IjQpdtlH6oHp61+z34q9q0AsoCIQqZQ09klNA4WPngqGyY/TbMSe+oiRs9qi0GGqW3wIZcLQYaANIRUMds0hlpGp8sukB8P/X/ZS4kc3NQ6M//soxOGCCNhrTCxkwMkoiiolh6Bp44w8gFBAcIWS22cnxyYyAIQCKIuGIO6lSs/WFAWVR3PT0pD0pOzNYvUtIi+sU1tUSVTHC5j8rh/uNDsJC5Delen1G4SZZcpmabRYvYVlRDBzuMhZ1p5f6vqxcsrKplJgJGEN1qKAOU2ZUhHAhbRxgTEIpJD6IuzI70MOFrQLTAhwToQId9lUvc8+NrUMzOrbTmUyfc8l8ix5t5mvUiFH//soxOiDSwznSCywbUkaCemFhhihR7+p6EEIVsvEnYueLjIQQHI0mMQK3AkNQ0jTeQJDthYWhgMCC2io8rQyWUT1y/klVyWTxhugRcVyrjCl9DWhcBUykyZVK2DtyO9fiquEkD0tENh4N9S9IPKwyrEjKhADoYUog7UDhIoDZbAMNVoZKDqOPRBLOLolKyNZaz2qxVprwFSC1FUdILVFNFof0hVnIRkNzf5adpEf+eRvXPN+//soxOiCCezvSCwka0lKmqnlhIz5tqexmeqcUHEplCYR9ONFAAm+/WAWCAdASVoaCAuInRYi8swkTjAyBAiZRdpQZUI6zxnecTfMWOVWy7wOOz6xpaxECcq6iSz45H55eFn4qVaToEtDrnf0heK3bDur/pLEIcgJiONm2Bk0eQdmH5I13dFHKanicJk6MnakzspCR6N58xeaUzmOnNZyD3lMfJqgyI/WB9gZIaH8VCbrY4mf//soxOcASbzLSwwwZYk7nqlFhIzpg0d/AKoPBnrHKuRiWMUAINagEB4wZpmqwDbg6aGc6WMQxjmRaWJ+7UbmVg/hqh13o0mTLCs3EZ3Diy6Y5TKQgu9i+2zZRC/zf+sGOz++7/TmVqutNtRsd9+vz9kjw5sqQCEOICSnAMlZQVExRVyuX5S9dZyJ/OCnerw3HN9qwd1lh3ybbHglV2sQgiTKu8Khlc57Zn27XJOu1UfNZm3T//soxOgCCeh7SC0kbQlFoKlZow0pORWYplvzj1Y+R2meAZLwPaoBAAEoU6z8yRQ3Bc3ggMHiQtRZFSGAJh6PZSG5MCVVNjUwX0JTzo6do4F9LgB4GVJA47EqPRg65NvZWb/Nvru0SZueZdmxv7RfLuezRrOWkjb2M7sY/xKX5tJVGN2T+WbDMmgW47NvJI2gB3AjI6Kh9gWWloGdBKhcdkJVMhCYrETaNHW++0GVRcFoVVjS//soxOcCCeizUSwYack6DikVrBgxzy08p38QMXXtvnubQ08DaH/2uTeLy0qIl2oAAAwAZmNxAsk4FJhFk4VWK4fR+2jFyGmgUaTagDBHIdSZd+gUAZolWXjFumfJ3aocZEIGDmP5ULYSAcJoJh+rqhnnL/paMHhMYBDe7dvnqbFuTnbT6e6pGrtLBlREKys1O1h0rEhsf+7Z4kikGnI0kACmLCGHhKWksd1Vz9esJTzLvc1b//soxOeCSjx1TSw8xwk9G+lhowoZ3Ux0ZHZkqhMVNk3RPI4kSB5zDEt7RMUjaEGeY/qv13v8fuL9syb79LGOm1Tt+LQcRofl/2YCQEGacBjZSVeyJDLWQmIAw1B6cKiuYOGcrABxWr6OEelyRGQ1EdC18rbfxZKZ4+omniewbf+w/fV/9Usf7X3LGuiP9N4m8oAYCKwxk4ASHIgK9jQxsq4QD11Qub5/SEBjECMwOVyQ9gu///soxOYADFj/RK0wyQkSCe50kaUXdXzHUu0i0nks4eXMusOv7/RnLnffSLQDH2ciYePlncXqv3cAkAAATtNgEJnR3FBwVY8HAoBBVLtYIIGgZIScP1ZHSkdGTz9dQyMjKoSgdhvdEhhAyoDb7MKXKopMvGKja767pZMV+xdREHbvTv5E5CJ0EX9q2VCyScTd1mI+/FAXBJS+/7BIhRs6DkvxIQzQgKQ0l720dmIjITKgaxoo//soxOGADWkPRwwwdEE6D2uoww6NceSjRcUN9hIZSJUsOsYmVSHDMzExM4Ym1ZXYnOEppq5kecU87r2kTcQ78BFhnypxhVHzxMvJXyrKAI2FZGAiJ5KBlEPQy7iqgYtci2CWOsVJxBHTmxeWzZBiPZsggkkAbOg+DWpz6J4tjjuzePOt3U+dt9DdAsspQ3/uH6Ex7rIfEABV22wyRJgDAakIKwjF4DrE6FOREFyMYSRTX1AX//soxNQACORZUywwZQkXE2nhhgyhBMXChJ7Rm7zkf3cWYMDwERw8912jy3vfV9lvdr3S2/yjD8r1ee6zecW1Nxv3/lUGAv2A8aYgIWhamM2quKYGHsGEjBIETDhiOkEEJUSzbk1LNvKVb7oO9zJOV3sfazDqTeCjbXE4TI1qt+d++xI1l/t252/zVick0UndZZZJY2AMxGd0ooasjFCPoXY8SxoieVGUTOvvGbphHk5aqli5//soxN0BDFDpRQ0wyQlHmmkVlI0hnN2NG45W0xSBe5ScUrCU1ePc/X5++RnJ9/FW3A/+fppab53r/pUKGQg+okI2OEkgJ6qDXBkEBVhEMtisiWdtL4rR3E9ku+QZGCibnM8nVBLCFJZkisl6+WfN9knThSDJ7Fzsng171RmNu66FE0xULn6IEbOYTJTSxDJKzJHDXkDADQMIZaRDDguOjRckQpKk+MrIkCsYNq47g6BuuO7M//soxNIACRxPTyzgwMktC2w0xIy9JNEz5/4ciRLNR48CvFkqgm2hHJalIiFZjsbAybEqRzJWFG2D8qciG/ZZACBCuIDOWEKyZqQKRyEVC2ldapgQPM0mu2OxVpHQrIkoLOxQ/gdcISWIzqYRI7FcyLxBk8/g8tyJCYn9CNjVkqFZ00YOh6lpOgCYQjbm/gCt0vllsbgAhA4HTBxMYDguEwV4NJgjBBPbQlNpUXQ6QuMIDwGc//soxNcACTSFVMwkR4kuje809I1vZg1N2nq9SLLl/uw/m7/+3Nndt8dzzfKXWnJZLPuEO4oAAA0AKihsBZ5ADWeRic/I4TK7sVeKIxJ+nlCUGgXDsQgJBUeQWgubTHrkFiYPjUtSqc0cUcOq5pmd5eJbS7f1HRFNZtWk1XdpM76kPGMz4mmuK5mpTX6FlTahqLOOgJP//M9w8AqfgcA1CAcOB/yZMDMx8aLQGl9TEJUqDhUr//soxNuDCWTRSiwkZ0lfnSjFpI0p7sbWelE+4nDLQGKIBkiC4aGlwDO0tx9EIiAVEoIjsUJDbpFy8Gimo0K6TiRCYQShvSenKL2/BKWaVbubMsycXPqoTQbqwp1VWP6LYY9HaR9C2x0vkNr/ruimoin///KFnN1uqgE0pNtddJAAuCAjUFLBslII2iN60szeNWCDcKaWSrs336nXZFdYUP1DJE72x94lNwWDP/IsO0vc+/jA//soxNmACeThSwwYaUkVB2x0xJgNNW/ff8nGX9kfvelgICRlaESRtJgAumSIgspMUiykARaRIokc0CNhAJlEoopRJ1Gj7Q2ShQ7vOFC71TfNeSz2V2R/LVl1QhJUybzLzdFX6iB8MPJ8pkaqLc0usjkjaAEJ2VU7pwyel8qMYxBQQBafvEg+K3R14nSDLXJXGXdgtamiLxTjuCPIp/6RJTzsUZaj4SxZcX2eoOq8ot3i5MwT//soxN6ADJD1RnWUAAn3JeiXMpAA1B0VwMIEEKaZxE82BZuqgkQliV4mHjuxtp0fqY5wWqJbJZY/k9d7LkRxCyXO8co3yqFFT5WcK7077JUX+ieY7X+sx2DZCzf91QCAgJFgCpEMEFFFg2JZIU+JLBe1IwwwZqiWS1kyaYtBEZBDM75mRBkwcv3WE+0y/nmRV4tti/12N/WZ6/Afw3ujnbTXt9JR+oxmlqgy1NggAgEFV7uM//soxLyACNBfY7yTACkrHuu8kYolOZmlE8yBuVTtEbDuMC06RHSYSGIBJgMszolSRjPOzTo9sj0uTwkCLUCLXMihIBLFysaug6Oxu0NOQqUqtS82gUUkmNNx3aoAahkM+OjN5qESyc4aWmovTnHfVQbu2Z7EUM2uK7hjEGhtSU43jiHg8LJxcUTs/TRmVqNaMubv7+t3b4PMWRYFrOyv6AEF1YmABIk7HqQwxzRPlkQOML9t//soxMMACXC5caYYbjkSkumVhgypA2dUctXAUNKHmwp70MG8abtH3RPJtEurjr8vi+54q/8EJpdG97v1v8/S23aMc8h/74oAA4BVcAPlGAEwPl8XdmRR9CM0YJMSmZLIrS1VprCVlfMz0OFXYJIbMhTBpB4VQWKnEMXhNnLgFSBqXjKG7XiQcLCMjEQoAMh60zCMrWBeDBYXqKjvpn+1WiXxcQZboEZCmiElhLU7P621P/VR//soxMoACfiRTSwwwckbDGmVhhhomzUbj5a0hnbUv0DrOo713JfWeydDJ5mcUv/m/e/5dgDqSIYdiRKiKAGQjQNsIYBMRxHXst3uzG2+y1i3Bj1xBG9eQklk0REj/yJp8n0hUCO0DiMJQUn7Q5NpW2SPoU+tyywnekN34AACrSaS04DfDjUB5GibhjEgFoBgEkQ11KWYhJqMqUmAsV0Vu5tdzUz/7yu6nOq+ze7dD3Irf7nq//soxM4ACTiNZYYYaXkWiSpk9Iixdd8/H/rSe1Ln6N52ASBFcDtIPJsvWSlzzKGZMlYRXdp9XEYtG56EKGuDHhtIJQ938OJpnpKGc6FBdjwiRb9yCspLV/IyKGePJ345J7S1GOR8jyzJ+fWWhVAJAU0LMyAumBrlpkbWqKeTHj2OcOwW0aHShkqHxWgsomXZQJIItLUjf49llM/Cjh+ERVWhTW2iytmOcUrodM9Htk7+rSwQ//soxNWCCJxdUSekZ0Eijqmth5hp55dV88/vPhXB1+0j3q0AEAmlECmOK/BS4wICNL1aoxcHiVdKaGYvH6slt69meiEggsle0+NCmVZgEBnPaiZCS6Q9VOmJFkm/jr6eiZ7Y3GwGxff7yQ2szhr0VT1rdOzAAISl1lkcADYCDAniJJUJh3E4w2jyKG7V1nMxlwTysHxJTQnTLzNrRa+0ra2NVezpkd5mkynktwbghAyfo1o5//soxN4ASNCFXaewY2ENBmtw95gd8cufTK/tE7Lzft7Rz8XDtzoAFImpEaRwAcDs2FWXN23K1beQpoYgIIcBmmozJdm5hkIQzQ59vd3dxmN+iQbWTzWa+X+iFqKiooBR+6ehzszjOIWBIac3n/NrHdN54lmYAANAFHUSYyEudSmV9BhChxxADQZDKxwkLpo1SXesstts1VXa1pq1lLKKsKjS9/dVrWimRbnPODDrrsndZ1ue//soxOiCSiD1SKyYbsE+nylFhI2hzbndUdHbag7oI1maxp/aABAIerAmUby7pkOmvahL7dhhrcGBYw5wsI4KsxZyckQdZGiqzKAmBowFH2aJVQ5G0K4k/6/lNSZoJQBF+c1zw2c7X3nireBO9zV6Dk2OacSJwE9TqLOlzA8ydDhlUmCIzGHZni+h/RZnpCynXJ07Dj1UYFkKpoFZgcjtczZmK5XQTtSETNyM7nNCs4pUsUfs//soxOeACih7Ty0wxwlBlCx0xgz9qpYvL2X/T87o2FVuoeRKEDXTgM8LQJloVhyn4opdXgOK1jbJmHjRAaEyxJlSlMGbJEymwjFKOPZYENhom/zbExuZyDZGU+kKcj/3eKvb+x3K/J6ckL7hCUeIlTEjEwpVkAAQQHSDackKM1FoFxJdOdyxYOzsrp22RCwVKLCGEVXesLJn3EsZwyDEpHIwkU0P4Tx5e9Sp8mRl5zsLjIbY//soxOYASdilY6eYq+k3Hmso9JT5rI2O7+wmnOg0rkYxEYdRACpBYEAEg+qywAGMrMX4KC0Hh4BgYQlZ44Eslj+V43CwJEEwp6MQEgQLAK0I1h4ZecrL0sWWissJZTBr6foR6G4l3f34tb57qDXbEX+SyUjsAFFoCxOJIAGwEQLUT9ONSpQbgrpWVhisqpetpVEiRIkknoPz6RJkbT3LSmSJD7GmqJ/uQloPH06QP9/+h7lp//soxOcACeilUywYawk9F+lFhgzx2zC6dbpv7b9CoQIZWq8+24AHUDCgAVCPBMuTBQw+Vp3W+YaOCoCUys2D/IWUYwaXenFRyQJmAgCjroqdN5DPz6ZEqI3SPpb3I37YdNDk6WZeW56MuQNS9cgJ79pZL6dH6AXCprJJHIAGochB06ijpOVySGhzjdNL1wVUQiVCeGdMzPg/M07/xNtavG9CP7vmvETv2/3UyJs/J4UKRmYo//soxOcACeT3UMwYa0k/HSoY9gzl4YiZolnCJ0BqX3bdCgAAIghnhfgFaDjGhbpJhPYSqiIlMUBknKCkA8CZbOysfkiNsYFEnBGoCKFqDHjFDYYoXGFfG4H9Oyc0s8drG3SrlnaV2n5/91S1qfLGSsNvxux1gJFWEAcKgWABgBPFpblLVgUhEQBQ1klkgDGwaCqxFEulcJnkbk3E0ugganl2tGeXzM1MlYkY4HUsULcjrdND//soxOcAChiVSqwwZ4k9ECt08w3doPrjWslG3QNeDLx5GPSBaRUir8ZXevgofB8A2yJTR2yQAWLAIMlT8TooBECiRIaxIvNQm4vKtMQI6kMnjMbTMjJUQqKqaMjCNVPgnk4LIv6icPiYRz650qoo3/MFA/AqbFFSV0wns0sKAAgEbErEBhZ4crFj3WIpgkVRLAg4iQJY6inDBxpJ4MLDsi+5t1hj3emdvXqw7TNF6LOqPx9Z//soxOaAChTdSCykawkrICw08wzlk3mudkrWlVyu7+3atll/2W8SRlwA+00CDLgF8qgubbGDVVASMTXYAMnIAJ4ETyc4HwMKeSpWlKaCBTeULIKHyk42czyc+zu+Up6Hz9/U8qsypnCz0cV+ZEUg14AREFiI+1TMEAWEYmz52gHtAjACESJ8lhCkjXZI2AmWSSndxWmitIktgqZCEUs39NXOJkiHZoxYztlbDAO+wQwe42jg//soxOgCChBnSwwwZ0ltoWiBpI1xU0GwQR7x+5J2vcWxq1UJLAFUY9VCavIaSs4uAkeQEIlqCVEHIq844jBJHA2Qfh5eSIfehXm2Mm02HJpIj8qI+RGvZPp09ugYl7PbD6ot92PetTv3oFiZF3975/0vg/wYIp6EF0dBkQFYkLU6LbOysKGBUTVdcaO3eAREMTzDoBY6kMlnhOPWEzjqHBGZp3yeT08Eny9qB9tzWZkTX3MT//soxOGACeTZX6eYZakfC6nhl5iJOwnzzHIRF2ZHtfIPlTWfLl+24emSXqAgp8Qn0oee3PPKFoAoQPEJbg6kikpzcIHYDmsMSGTPbtUdiNxV52RQ4BwlnJy0eEBAgC9gsXlmO7hPiMy0vj95s7dl51VXLB0QkfzjeUQqvTLpPJSgUdiN5T9GQj3oDUSjBFgSHY0iwAQBP3VdSAIAZUkAh3Ma1D4uw91FziQ0gVWv08nPfgmZ//soxOWBCSUNTkekZQFFEukhhIz5aeqJBjj0FgKTjXK/1otKDr2lzZsa5LtMPNW+ztCAyQA/Bi7++3eD4p+Vzt8tcJaFJm2bepUU0qn+YAjZeAm08aEzZttEukqV7xTtD7kUCbs5GtVVAgUA1Kg0sEAB9Tcln+qgm8RDxbrm9gd3+21aqaN/39Ga2J/uH66EACCDJlQDy0mUCa23IR8aS01lWAMNmgwAZhzwwAiENwnNPnIR//soxOeASiCBSqwkzMmpnegBphnhtNe83UPyFpRWV10LQp2eFsTqqG4h1DxI31FFIPbR3M3dEWLwPgkcYhmX2xUCCT5igEqEUklB1RfFp8EKlpl023LwgJ5pXalNKukQDZlu1VWlMibKwMS+IDIkHiVGBKMQMkOvhtehmXff4682Ywfcz+R6qdeZckIXy1EBucg7QkxSFy9mgQQIAqTEGwxbEGfJvwlmGKjV10XPFh9MTtcH//soxNkACzThRAwwbUk7Dynlgw2ptJqHqwGHdc0dzVrA9c5GtgrMERlQ2f4XFk+Dv1vM/9BX04N8hZNJzWanUUABU2coYooALaWS2WtwAHyciJBsm5ALJDR+AzigMmbCJRXiefaWTFxEU5a6uxlrS2GJXlryzznVTKXU3+ymj991ralXu6n83iWJDuhS/lIAVenAKpzUCB1Sg5bSG2pCIXQihA0JUETybnd1Ls5S66jHSFhx//soxNQACKRZWyekYylBjKkVjKQhZLUa72LCFpRTHVPcRSITLwypSRzUMTkTkDI+XvsxFwhYj/PwIMpxPM7N+3VeWAKoQYQmirTARBRGMiSw8Hy1GwgDpu5/hewxt2mR1m90g/ci5UL3jhYZEroThP2h/Nb+7o9B2mblSb9yX+sL7p3O/fayL9QBASGB3gcyqP0UisSy2KJpEhxQdr5AfbHdPmypjkv4LjZNEh5AKE4Inxih//soxNiBCwkFRiwkcEkwjilZhgzp7wyXLicmKL4daasdjRGXvMKvDw8fKsrVAGWrAMLBZwUlaYERK2WtNR+tIhIsOEBp8nqtpsLHypEsgcTgQjpdMqonKRKtG4rynmEBDIhLTN4UIvLyzosisI1804ZGstyzOTYi7PWoxnw+Kz/a4bjAIGrctktjgAE9GiV8dmkYUnqlJJVJY2D3UaeZ7LMjSSSdsZMxJODa0jAHWOYvmnPF//soxNWACQRrYaeYZelBFunZhIzxBnYUi+WV0mVi8v/dCZQ43vPLUz6cdycAB9N6ySNQABrCOXrkrLpgpGyOkkl+lBq9QNvUTg5JJq7TMyRtzZVUM6esJSVvk2P45MfNJ2QyZoTdPNjjferYUy7/OahRjD6ECK61+LABPJOayWSAAgiIIFzyg8a+hloKObXvxOXODBwlgfA+O8Z2T0dGV9nggDDqIDGlO0J5Ba5pKb1UyqNz//soxNiCCJxTUEwkwwkViqpk9hiIof4b1Vf33oFDFF/7K9Az89OHUC34UIEAVgA3ESAEycoU6yFDCgoQlehRTtpVZnaRLPVQkIY+NO+qkzQgopMG/IucLuROCckwIBMceXLB4WebMIIL7cmTqWCq26iyQQAAQlS7ZTCBw8FHmnJbLmTKTWAkT76RR9Kb6yGxYTGMPnF0LLZaj0wcNLCHJHFsdYX9EeU52RSZqWZGWyzyjHvc//soxOKACtULUMwkackdi+x0ww0tMTI9TXyqE51Z7zKuHnoqCGanuGoGRSqAh6mKLlImrfa7Ebq6bMWvqgKEOpSLEi7IUaYRJ2qTF2gg6k0YQWbD1xvd0vuW79XqFP/UklvQKvdT+PV8/gwNdsvj1IgjJIz9PBzkofRVdcjkQsnIojhKDE+NTUyRtNHdbbxnalS66zD1H2VwMIZRRTLcbjUyEWlftprKC5xPvmaz+ssORrgl//soxOMACbUFX6YkaWlEi6w0xhllExBkbJQe4crNfVN3pP3VBCJBhynCEB6rrkwI7arUtV2Q1EIKfSrdkV4mskwIiUZmnLTRPqMpGyJRB97qohSMXW/9nz1VoMiX/85hrj/ocmQH1sLL1UZF3SY72ZZMgS8O62jlA+AABAI0Bhw5jIRxmhiANMj+4qJqmYOJP5AF5lbS2cOQZn50gD2Ux2jYK7qAhkxYmK6+LDuhRUq1R8fs//soxOMACMiDW0ekY+FVnqjVpg0rbjUITSqWLOdird+8v1us6u+9s59qMQNNw7Si3oqKdbyzVtbYSbeDr1+9qWtus5Zbf7TkzMzCxNpZcmZmZpjwKBkDhAv///SqMzPM8GBMJHs4AoeLJFpoI/tHiS6G2h1cMRlkRL48rQajohgThYSC24VHeJ1Rksdofu3ZHuBxnmZ9g7icjPR5xzyWteWv/NsPbrmPtM5y5xxhREzSJedF//soxOSACOx1TsyYaslHGmjBlg0x+JOvtBXk6xlh9mFZLE/Zi0K2M5ROvKqSzs2tJ0f3hp0z8zMwMLDldSCwAfk0TksSYAGg2Mx/H50zJassuwFKC6YgPiHcQF2UlV3PIXFaDo/QyYbsESOvUSEG6+ike8X/5u9/NBrTizKda9W35UlelXHuTdoCaiEAVEJGiwwaA5DL/D3VXEkhhW+UXG0UJXDxAKgUgAKWELGCKBrQJTYW//soxOcACoCbSLWTAAoMpKjXNMAASArD207VcpRkjw/L40Wfnq96T3KN27cInt/03gGCMoq4IqACRqiq0TaxsAAcFSg6fHQzqTjqQMsg5kK5LDH1ZxspvVHvPr39JBZ2w+TM/SpTdSKdTL1S97Xc5S1HQZETkcQ+4m1n9NB/0e+DnxfVJqKhgLKW8L1IDsKXsxNmwuPkbRBI0aMqJZkXrtPbgJA9Nc4a5DCo80cyYG+hmuGM//soxMqAEBUvQhmmAAEnjWu3mDAF2EsPmak3uNefz8tM8iIz3v/rDuazfX1FCGY3CkxbIUgy4qgeiHhYJqcUkAEhC97Z05DMhSCVcth2R09Qcj6IejqyW3C0INk346XlkkS6DO4AhSESmnzkWveJBH7kZfyHfyO0yz/PQ7vxcs7ApDs+4gFdo+KqAADa11trcAC81JVCR0rLp/POfjMSI9bnDsgq0mtlNm/Wb0XN/awya8wl//soxLSACaxjSswwZokxDuw8lhgd0Z73mR2Otvud8zN+UydVZqnlYmp+bVU9HRxmXD8egAYAENmAAHsPMWtwT5cS2i3I9Qmw5GKNDtAHsjtbaCIFGKg0pZgzGGRsAPeNelcTiGxAxPNJtoSKCgZON8rBlpZL6whtU4EBJaq5uOE5MlImjF8Lm5SAtNDGOqiIEJKLpAnZA/tpG1h+ZYxHqllZzWXdf0U7fL6axftqjnr///zm//soxLcASfT5TMwkZ0lSIGmVgw3hvOWGCdErY6AAYfbckiTACEkBIqlZJxIqhFhZaBvMJIMtNGGYEUiCeQWztR1Kbj7sIGZx4+AwiN5vGi3+z7/Pn1UZ77ote6b8cpF1fk2nQOtdlskjaABSNHW4DADAHzcmpUdarTUeUEsvylhQ5hU4K5NmuxDmDznbvkeV78R981R7uvspRQbN5hscS73+pf3m4+5r98AA0ZrkcjbAA0EK//soxLQACQUBZaeYS6kLiurw8w1M6IIXCFCLx0JrkhDHKBINh2OMLYvPaDgYGmEjhMyEfY+JbPtPf/Zu+v/e/gWxKQQnzu9Ndvak+c3d/egAJAQpoAkAZnwSpXOoThcNAeKwwPhM8om1RuoQZ18lxQ+ytEMV5ysvNZYRFGdCNaz0//s960764qkgcavkz0+Dt/qN2tnSm87r7pbZGAEyA2eRlpUAejZN1acHOWzhGRWhzOEj//soxL4ACLBFVMwwxkkaDiv0wwylOhETnUmJGeyIMgDHK3Q9ap6hcRr8iFLMqFt/A/w+D55ms/j+U1rW75UyCqAGcPIhEVHUeYztzo+32gSQM5axwWVvoAF4DEyaag2gNhiB1ZnCppkQsiwufYJxI5DC5zgdK9YPzio2NhKCZZhNi1EaAAfFVhOwCVKOoIkcAqj4OJ6zKasJgkBSCCFlK2DfDMXbupIiXAhRSInOGk9SWOmu//soxMeACNBddaYYbnkWCew0ww0da+uP/2f/98UP8lsxp0a3u9Qv4Jz9/pVouW6WuSNoAHsOEUkqLBVNAZREaMgSVBICTqsEEO4nUSGn270zBZhl5X1KeRJznc/1iVls9P1h+vmlJsD7Pxd1pZx5nolTdAgOV3aaWNgAvBIOtCocgmH4iAMAQSAYC8Fk6k3FCsy0hSWbVcx8mnLFVu05+fM3OXTyOWJ83ecKosUkNtgaT/fm//soxNEACLzTUywkRYkbCy90xA2XXMzn8kcJfPanShnLQpzOKtIgAA5WyXSQAB4mMlEwWRCZYdM8ScmFKSNEODPJt0QIOx5kZ0WHDgkOff6th2yqZm6RQVRyu685defNsG05auC3fvLPUszBx7jc8PuOAISJgNETYEAVvq3CllBnRQmO7DU3TXWskILPVKBx1bPYlSW3G3OvO3Yy4Ckqs9j3B6DqrM5kXW2zGeUz1u8u5jIW//soxNoASMh1TCwYaMEYCOnlh5hZS/ko72pV3mdyDpzlDEnKKgFkAIA4oKIU2R5HRFxzUjmTqYIveXMM2P27yj9+jBQRRDJHJ1C1HAtRJS6Vj04zNMzVyzynkp7x6a5l1eGZ/NKdaa68877Fjh81nF19LbTKrgEphhQHEWapLkJnCgleKbJiN4pYUHj8F7metBE6FcoGILQlw5AiI4snGNYeRZf9ItOm/Tpfpf5p+8vDpsbV//soxOMACNxbc6ekYblHFSw0xI098+XyIi3UIP/YJyAO7M3VASj10jciSAEieHWwGG8szpRWybDhANgMJci3iEB8K1IlM8ZH7+hyh0LySGeclLkN0/JpHSQ5cz5EPbh9kvpftVv36N/bS52DsE9NQ6AAWoBLWqAWSXDdD8AXg/hcnbGuD7ZmgyiXZOXyZGwgRYthmB1ARy8lBMHFDP4UObdBei8d14M1vQbTKMX3+zquktPJ//soxOYACYD3YaSkYalFH6mZgwmpRMgSW3rVf166qGtiB5XSBgChAEgwpKNgveXgjRAGwkeFSR3T7dqJCCE6IKguoV5oPWdTIUErBhYaNyAgzvmxa2WErP82pqRlPJs++Z2cfrElC8pVD1WTVU7lmdeq46IshISmEVKNCQJJDFl4GTtGhsNjaPyyPa0G0MSyGvr6vtnjTkDRb0PZGlhKTwGCbdGRCLE68QFOSSOl0638QPvi//soxOaCCbz5SswwZYk9IGnllIyxfbk3Yl7sTjGtfqsSIT5K1UgEBN45xLeIrr+jIsMnoCquODsuGipYeHJ+cIZKHxflKTIdLFoo1yNmY2c+zbMRTaA1kCb4B3TergLzJe+Jpc+Uzhrs7q8y5YTZnzqGOJ2nmshZkDaHvolF/FzPZBZSUjghsloDiYGAULoWhDPkfrDAsGycxbWp7Ll5dddYO2k7PbrQEFBMCHiHqpsbqKeb//soxOcACZD9caeMUzlJoKqw9I1cfDV5xYY5bhUgVX26imOz4MJduK1y2C5SVBRzzInFA8djljtzcACITEqgRqxIK8JaOXaKVC54cSiPLiWi567ppXUES9WxAAMId1BN50nIGkvpgeFFEZPkTirO0vLM9XtWcPzO/0jr8SEs8NYgdQbZXlO2iAsQzERysjHjULAd0ZRCARQRe41AH2yIRYhDDdSs2E1ZtO7yVdNzbJZUtTGE//soxOcCShERSMykZYk6kWlZhg0pIw40dijGzHwQAjNqWRq1/rpdt3Ey/BnV2Z0/nX78dtoCT6UGJEWxik5Wy+yRyHNFmEQ+v4cGCAIGVRQbEjAqjK0l2EPv1ulVm7GGD0VA0JJKONoUY9LZGo0fwD9dx1yY4ZMDO3MaofwHKjiBUnvR/QAFRpZmm3a2ABsjB0oWLUhgZd50Y4hwiFYqpY1ncoC4GEcOFD0WCcuMdFHVRphb//soxOaDCdh5SkwwxYl3HmhBhg05PznTFPH5T6nPsIpJ1fysKEfD2pDMdW7l2cKFSGLyu9ueSZUCtTkgxUqYAkYM2BlphQqgalbr9WGeVQdIVg7BE7QYZwqBvJ/tD1AbijWkIY37Pd64JeZ7WjY3NM8KFM17VizuWLlre5mYHcfb/sU0fWIDzc/xmtsxdOtR/HtLhvftcXVJqyyYxi9tyvpqxMSQ9R++ze0H7tRgvWSFtxTl//soxN+ACokBX6WwY+k9DalVlJkRh0rVlukldu+t3skloAAAOtLKiOEicnWwrafMubMNQsvy6Ebc6kfMlQj4ZvoDZIMC0lqRlVAkhCx1cYHBEcEkeSI+UVj5XSD2crX7S16GuavaB1lqyx1ayfICsyOCzK6G29a0e85tO7vy87ersOX3Pht/Z9p3KO1bmZmZYrsXzv/yiVZEGAsAYDQmmhZpFiyJEiaTFIpSNI5VOCgFI0iR//soxN0ACaBPSqykyMlFHmy8x41VljiRLKrXnGrGqq1zSI8FeCoKwa5U7waiJ4lO6gaUDTwVDYlOlgayRYOVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//soxN0AD6UNPhWngAoLIes3MsABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//soxKyDyIxtKDyTABAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV","pour-1":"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","pour-2":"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det9ZFmLTlDr2YRrPzuTUhjIpL6tZCWyzr0Uv/nhhYIBxyBA3c1fZ//397vq//soxKuACGBjW6YkYTEVj6x0xIw+5gQgXTgaTubsODiSK6jICLOmqcFWhwlEArRRXeRaAh93KRo8EEw8SBsPNDtNzKx06t9+PWXSc+rSpvdZrcl6ehYxDejUpLFUKiZrHTlUcPcYUOhmgAd0xX6CKy9lbPiAmEQDjZVvNKCQ8VRuE6MoYndxhrwOsAqErDuRfQgyCv+HWbmb/+LaX8A9vt/9YAIAETTkbKAP747R2Uihjuw///soxLaACNBZOK5gwYESBaj1h6SUNL/IjEh9So2hWTixGiKZKSzLDIwb7MLzLhFTbh0I2yLMTQYPvH/W1thnXt0193+x3ssr+isAAIQ5IlADwh0yMDBgCxUoGEc1RszHETKMxBuOACS4HJzVpV+pLThyqLFc2osxrIUR/B3ERJID9Nv1JrI669syyNkOUy4ySAKXuvlQPTFLGuykRj4LKBV7Q+9/RBhZ8c11R6cRWO7ChyBB//soxMCACIipS+wwQ+EbiOeZpIzYE6RipMYp6okJm0esQINrM320R37JR68qvk44IbRfqRpFqjktE1xdNSOwcvmCkQBOFiKFrZkUG3ZVDzdmTS6D2tt4WfY8z9eglMvqs5r00YAJvNr3xdIoz63ggmKatLbSJhaN/9XtDT+1oOTWW3a2za7XabQCgAe2rsfVeU1f5y7DQm8RVdmV5wxm5j/nipygKgTEIiwWnKCwBYFlGxoc//soxMoACIxNNg5lIsEai2k1nCQUTQuaeQsa1RxkdWHweC4ih+KTTcSqK8V94fCh5ouhwptb11XqnN1zbzTpadPx6XU9Pz2i1tadvHadP2nT9///////////6SOfHpjnkkkkkAAz8QDNg/AGEN4yxJeHgj4KHQr8GEhod/xEYHhIaK//iKCxlDpSf/+HjHFSkMY4j///lIJGOIgoDQFO//oCgFJBQC1MQU1FMy4xMDBVVVVV//soxNQACNhbQU2kZoESCuplhIxmVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//soxN2ACNhTOBW0gAIFMiz3MIACVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//soxMkACNT3NrlCgAAAADSDgAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV","sizzle":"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RBOC9Qo4wdGpfZbJjT6O3DOXiV5NnSBh4aPqNFkmAoBUOMvI5wsegJ57cu8j//soxO4By1TJGwSFJwEpmaNUkJkoXs9qKakAAMAEZQUQcOh0cqNoXZFVXZXZeKTCM+XNPdIMJJoJJK7hJtS56GtulETRGnvnLlQC27GYEGY1NDMv9idrY0NZl2kpUzFBsCupJH6n4jGhSWi3T+6sIUIB8pVSpCZU5N3OUhfiE6t+GFVWFgQEOpfZYYCJllM7uZrP4z1SKCgI/WkKCZYr1fDWtB1k11mVrIl3ZadUHUkWNLIK//soxOsACfirGQYEx4DxlSQoUIz4KiYnDA31DWk4kSBMc/Is1vn/nUYsuAZbtPIhQBAIBOSw0NIKjRqql6EkQCVqLbKNy5EJxySyMmot2kjPacbZREwGQdcoeVPOLE3HpasFQC598FVgrtWGqpIIEARAJIEs4eGzHb9tTW3V/d5NqiQCSpLlEYJJOiVzoCAiS2NmZv/YCFNVh3Uv/ZerDKNhhUkqDQNLDanlhL55YaET9cTf//soxPQBi9DRDKeFJ0lBFyFEkJkg/0JU+kxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqPwKMBA0FLD/v/P0RphKIJMIj38khJaCT4kRFAZZBeVNFlNeblPlNeVLPRppl5U1JxQOGosRxhMJI2O28ZxXwqS/ipJdMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//soxOwAipjxBQKYdMEVlSBkMI2YVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//soxO4CiwDK7AeMw8EmGZtYcw6IVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//soxNIDyHzInCGEydAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV"};
const BRW=(()=>{
const VM=BRW_VOLMOD(), G=BRW_GLASS(VM.EXTENT,VM.BAND);
const FLOOR_Y=-1.85, BASE_GAP=.07, BASE_INSET=.09, POUR_RATE=.24, LIFT_TIME=1.8, LIFT_HEIGHT=9, EMPTY_TIME=.8, RESIN_DELAY=.8, RESIN_TIME=5.5;
const FIN={ aluminum:{color:'#e4e8ee',roughness:.16,metalness:.98,undersideRough:.08,mode:0}, bronze:{color:'#c2925c',roughness:.28,metalness:.94,undersideRough:.12,mode:0},
  gold:{color:'#e0ba60',roughness:.24,metalness:.97,undersideRough:.10,mode:0}, copper:{color:'#d47850',roughness:.26,metalness:.95,undersideRough:.11,mode:1},
  iron:{color:'#3d424b',roughness:.44,metalness:.88,undersideRough:.22,mode:0}, bismuth:{color:'#c9d0dc',roughness:.20,metalness:.96,undersideRough:.09,mode:2},
  blued:{color:'#7c8796',roughness:.26,metalness:.94,undersideRough:.12,mode:3} };
const s2l=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
const hexL=h=>{ const n=parseInt(h.slice(1),16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255].map(s2l); };
const nrm=v=>{ const l=Math.hypot(...v)||1; return v.map(x=>x/l); };
const sstep=(a,b,x)=>{ const t=Math.min(Math.max((x-a)/(b-a),0),1); return t*t*(3-2*t); };
function inv4(m){ const a=m, o=new Float32Array(16);
  const b00=a[0]*a[5]-a[1]*a[4],b01=a[0]*a[6]-a[2]*a[4],b02=a[0]*a[7]-a[3]*a[4],b03=a[1]*a[6]-a[2]*a[5],b04=a[1]*a[7]-a[3]*a[5],b05=a[2]*a[7]-a[3]*a[6],
    b06=a[8]*a[13]-a[9]*a[12],b07=a[8]*a[14]-a[10]*a[12],b08=a[8]*a[15]-a[11]*a[12],b09=a[9]*a[14]-a[10]*a[13],b10=a[9]*a[15]-a[11]*a[13],b11=a[10]*a[15]-a[11]*a[14];
  const d=1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
  o[0]=(a[5]*b11-a[6]*b10+a[7]*b09)*d; o[1]=(a[2]*b10-a[1]*b11-a[3]*b09)*d; o[2]=(a[13]*b05-a[14]*b04+a[15]*b03)*d; o[3]=(a[10]*b04-a[9]*b05-a[11]*b03)*d;
  o[4]=(a[6]*b08-a[4]*b11-a[7]*b07)*d; o[5]=(a[0]*b11-a[2]*b08+a[3]*b07)*d; o[6]=(a[14]*b02-a[12]*b05-a[15]*b01)*d; o[7]=(a[8]*b05-a[10]*b02+a[11]*b01)*d;
  o[8]=(a[4]*b10-a[5]*b08+a[7]*b06)*d; o[9]=(a[1]*b08-a[0]*b10-a[3]*b06)*d; o[10]=(a[12]*b04-a[13]*b02+a[15]*b00)*d; o[11]=(a[9]*b02-a[8]*b04-a[11]*b00)*d;
  o[12]=(a[5]*b07-a[4]*b09-a[6]*b06)*d; o[13]=(a[0]*b09-a[1]*b07+a[2]*b06)*d; o[14]=(a[13]*b01-a[12]*b03-a[14]*b00)*d; o[15]=(a[8]*b03-a[9]*b01+a[10]*b00)*d; return o; }
function halton(i,b){ let f=1,r=0; while(i>0){ f/=b; r+=f*(i%b); i=Math.floor(i/b); } return r; }
// The original's seeding (modules/random.js): FNV-1a of `${seed}|${archetype}|${shape}|${complexity}` into mulberry32, so a seed gives the same piece as upstream.
function seeded(str){ let h=2166136261; for(let i=0;i<str.length;i++) h=Math.imul(h^str.charCodeAt(i),16777619); let a=h>>>0;
  return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function halfToFloat(h){ const s=h&0x8000?-1:1, e=(h>>10)&31, f=h&1023; if(e===0) return s*Math.pow(2,-14)*(f/1024); if(e===31) return f?NaN:s*Infinity; return s*Math.pow(2,e-15)*(1+f/1024); }

/* ---------- GL helpers: programs with typed uniforms (2D/3D/cube samplers on their own units) ---------- */
const HDR='#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp samplerCube;\n';
function prog(fs){ const P=program(HDR+fs.replace(/^\s*precision highp (float|sampler3D);\s*$/mg,''),VS); P.t={}; const n=gl.getProgramParameter(P.p,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<n;i++){ const a=gl.getActiveUniform(P.p,i); P.t[a.name.replace('[0]','')]={loc:gl.getUniformLocation(P.p,a.name),type:a.type}; } return P; }
let dummy=null;
function dummies(){ if(dummy) return dummy; gl.activeTexture(gl.TEXTURE15); const mk=(tgt,f)=>{ const t=gl.createTexture(); gl.bindTexture(tgt,t); f(); gl.bindTexture(tgt,null); return t; }, z=new Uint8Array(4);
  dummy={ [gl.SAMPLER_2D]:mk(gl.TEXTURE_2D,()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,z)),
    [gl.SAMPLER_3D]:mk(gl.TEXTURE_3D,()=>gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,1,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,z)),
    [gl.SAMPLER_CUBE]:mk(gl.TEXTURE_CUBE_MAP,()=>{ for(let f=0;f<6;f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,z); }) };
  gl.activeTexture(gl.TEXTURE0); return dummy; }
const TGT=()=>({[gl.SAMPLER_2D]:gl.TEXTURE_2D,[gl.SAMPLER_3D]:gl.TEXTURE_3D,[gl.SAMPLER_CUBE]:gl.TEXTURE_CUBE_MAP});
function draw(P,U,t){ gl.useProgram(P.p); let unit=0; const D=dummies(), T=TGT();
  for(const k in P.t){ const {loc,type}=P.t[k], v=U[k];
    if(T[type]){ gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(T[type],v||D[type]); gl.uniform1i(loc,unit++); continue; }
    if(v===undefined) continue;
    switch(type){ case gl.FLOAT: gl.uniform1f(loc,v); break; case gl.INT: gl.uniform1i(loc,v); break; case gl.FLOAT_VEC2: gl.uniform2fv(loc,v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(loc,v); break; case gl.FLOAT_VEC4: gl.uniform4fv(loc,v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(loc,false,v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(loc,false,v); break; }
  }
  if(t) target(t); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3);
  for(let i=0;i<unit;i++){ gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_3D,null); gl.bindTexture(gl.TEXTURE_CUBE_MAP,null); } gl.activeTexture(gl.TEXTURE0); }
function rt(w,h){ gl.activeTexture(gl.TEXTURE15); const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); gl.bindTexture(gl.TEXTURE_2D,null); gl.activeTexture(gl.TEXTURE0);
  const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return {tex,fb,w,h,dispose(){ gl.deleteTexture(tex); gl.deleteFramebuffer(fb); }}; }
function tex3(data,S,half,repeat){ gl.activeTexture(gl.TEXTURE15); const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D,t); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage3D(gl.TEXTURE_3D,0,half?gl.RGBA16F:gl.RGBA8,S,S,S,0,gl.RGBA,half?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,data);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const w=repeat?gl.REPEAT:gl.CLAMP_TO_EDGE; for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D,p,w);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4); gl.bindTexture(gl.TEXTURE_3D,null); gl.activeTexture(gl.TEXTURE0); return t; }

/* ---------- the volume bake: seeded primitives on the page, rasterizing in a worker (main-thread fallback) ---------- */
let worker=null, nextId=0; const pending=new Map();
function getWorker(){ if(worker!==null) return worker;
  try{ const src=BRW_VOLMOD.toString()+';const M=BRW_VOLMOD();onmessage=e=>{const r=M.rasterizeBurrow(e.data.job);postMessage({id:e.data.id,r},[r.burrowData.buffer,r.glowData.buffer]);};';
    worker=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
    worker.onmessage=({data:{id,r}})=>{ const p=pending.get(id); pending.delete(id); p&&p.resolve(r); };
    worker.onerror=()=>{ worker=false; for(const p of pending.values()) p.resolve(VM.rasterizeBurrow(p.job)); pending.clear(); };
  }catch(e){ worker=false; } return worker; }
function bake({archetype,shape,complexity,seed,T=128,G=48}){ const pr=Math.random; Math.random=seeded(`${seed}|${archetype}|${shape}|${complexity.toFixed(2)}`); let prims;
  try{ prims=VM.buildBurrowPrimitives({archetype,shape,complexity}); } finally{ Math.random=pr; }
  const job={...prims,T,G}, w=getWorker(); if(!w) return Promise.resolve(VM.rasterizeBurrow(job));
  const id=nextId++; return new Promise(resolve=>{ pending.set(id,{job,resolve}); w.postMessage({id,job}); }); }

/* ---------- procedural photo studio → prefiltered cube env + irradiance cube (studio.js re-created analytically) ---------- */
function panelPower(size,rad,aspect){ const half=7*Math.tan(size), w=2*half*Math.sqrt(aspect), h=2*half/Math.sqrt(aspect); let s=0;
  for(let j=0;j<=32;j++) for(let i=0;i<=32;i++){ const u=i/16-1, v=j/16-1, r=Math.pow(u**4+v**4,.25); s+=rad*(1.15-.3*r*r)*(1-sstep(.82,1,r)); } return {half,power:s/1089*w*h}; }
function floorIrr(dir,power){ const lp=dir.map(x=>x*7), v=[0-lp[0],-2-lp[1],0-lp[2]], d2=v[0]**2+v[1]**2+v[2]**2, vn=nrm(v);
  return power*Math.max(-(vn[0]*dir[0]+vn[1]*dir[1]+vn[2]*dir[2]),0)*Math.max(-vn[1],0)/d2; }
// studio.js's options (createStudioEnvironmentAsync); defaults are Burrow's.
function studioOpts(o={}){ const keyDir=nrm(o.keyDirection||[-.62,.85,.42]), keySize=o.keySize??.44, keyInt=o.keyIntensity??8.5, fill=o.fill??.12, fillCol=hexL(o.fillColor||'#b8c8dc'),
  floorAlb=o.floor??.04, wallAlb=o.wall??.05, ceiling=o.ceiling??0, fillDir=nrm([-keyDir[0]||1,.15,Math.abs(keyDir[2])+.4]), key=panelPower(keySize,keyInt,.8), fillP=panelPower(keySize*1.6,fill,.7);
  const floorE=floorIrr(keyDir,key.power)+floorIrr(fillDir,fillP.power);
  const tint=o.tint!==undefined?hexL(typeof o.tint==='number'?'#'+o.tint.toString(16).padStart(6,'0'):o.tint):[1,1,1];
  return {keyDir,keySize,keyInt,fill,fillCol,floorAlb,wallAlb,ceiling,fillDir,key,fillP,floorE,tint,lightColor:tint.map(c=>c*key.power/49)}; }
const DEF_STUDIO=studioOpts(), KEY_DIR=DEF_STUDIO.keyDir, LIGHT_COLOR=DEF_STUDIO.lightColor;
const ENV_GLSL=`uniform vec3 uKeyDir,uFillDir,uFillCol,uSky,uGround; uniform vec4 uKey,uFillP; uniform float uNoKey,uSize,uFloorAlb,uWallAlb,uCeil; uniform int uFace;
vec3 faceDir(vec2 fc){ vec2 st=fc/uSize*2.-1.; float s=st.x,t=st.y; vec3 d;
  if(uFace==0) d=vec3(1.,-t,-s); else if(uFace==1) d=vec3(-1.,-t,s); else if(uFace==2) d=vec3(s,1.,t); else if(uFace==3) d=vec3(s,-1.,-t); else if(uFace==4) d=vec3(s,-t,1.); else d=vec3(-s,-t,-1.);
  return normalize(d); }
float panelRad(vec3 d,vec3 dir,vec4 k,out bool inside){ inside=false; float c=dot(d,dir); if(c<=.01) return 0.; vec3 q=d*(7./c)-dir*7.; vec3 z=-dir;
  vec3 up=abs(dir.y)>.99?vec3(0.,0.,-1.):vec3(0.,1.,0.); vec3 x=normalize(cross(up,z)), y=cross(z,x); float w=2.*k.x*sqrt(k.y), h=2.*k.x/sqrt(k.y);
  float u=2.*dot(q,x)/w, v=2.*dot(q,y)/h; if(abs(u)>1.||abs(v)>1.) return 0.; inside=true; float r=pow(u*u*u*u+v*v*v*v,.25); return k.z*(1.15-.3*r*r)*(1.-smoothstep(.82,1.,r)); }
vec3 studio(vec3 d){ bool hit; float kr=panelRad(d,uKeyDir,uKey,hit); if(hit&&uNoKey<.5) return vec3(kr); float fr=panelRad(d,uFillDir,uFillP,hit); if(hit) return uFillCol*fr;
  float best=1e9, alb=0.; vec3 n=vec3(0.);
  if(d.y<0.){ float t=-2./d.y; vec3 p=d*t; if(p.z>=-6.&&p.z<=44.&&abs(p.x)<=44.){ best=t; n=vec3(0.,1.,0.); alb=uFloorAlb; } }
  float a=d.y*d.y+d.z*d.z; if(a>1e-6){ float b=2.*(-3.*d.y+6.*d.z), disc=b*b-80.*a; if(disc>0.){ float sq=sqrt(disc);
    for(int i=0;i<2;i++){ float t=(-b+(i==0?-sq:sq))/(2.*a); vec3 p=d*t; if(t>0.&&t<best&&p.y<3.&&p.z<-6.&&abs(p.x)<=44.){ best=t; n=normalize(vec3(0.,3.-p.y,-6.-p.z));
      alb=mix(uFloorAlb,uWallAlb,atan(-(p.z+6.),3.-p.y)/1.5707963); } } } }
  if(d.z<0.){ float t=-11./d.z; vec3 p=d*t; if(p.y>=3.&&p.y<=22.&&abs(p.x)<=44.&&t<best){ best=t; n=vec3(0.,0.,1.); alb=uWallAlb; } }
  if(uCeil>0.&&d.y>0.){ float t=18./d.y; vec3 p=d*t; if(length(p.xz)<24.&&t<best) return vec3(uCeil); }
  if(best>1e8) return vec3(.035);
  vec3 p=d*best; if(dot(n,-d)<0.) n=-n; vec3 E=vec3(0.);
  for(int i=0;i<2;i++){ vec3 dir=i==0?uKeyDir:uFillDir; float pw=i==0?uKey.w:uFillP.w; vec3 col=i==0?vec3(1.):uFillCol; vec3 v=dir*7.-p; float d2=dot(v,v); vec3 l=v*inversesqrt(d2);
    E+=col*pw*max(dot(n,l),0.)*step(0.,dot(l,dir))/d2; }
  return alb*.3183099*(E+mix(uGround,uSky,.5*n.y+.5)); }`;
const ENV_FS=ENV_GLSL+`\nuniform vec3 uTint; in vec2 vUv; out vec4 o; void main(){ o=vec4(studio(faceDir(gl_FragCoord.xy))*uTint,1.); }`;
const PREFILTER_FS=`uniform samplerCube uSrc; uniform float uRough,uSrcSize,uSize,uMode; uniform int uFace; in vec2 vUv; out vec4 o;
vec3 faceDir(vec2 fc){ vec2 st=fc/uSize*2.-1.; float s=st.x,t=st.y; vec3 d;
  if(uFace==0) d=vec3(1.,-t,-s); else if(uFace==1) d=vec3(-1.,-t,s); else if(uFace==2) d=vec3(s,1.,t); else if(uFace==3) d=vec3(s,-1.,-t); else if(uFace==4) d=vec3(s,-t,1.); else d=vec3(-s,-t,-1.);
  return normalize(d); }
vec2 ham(uint i,uint n){ uint b=i; b=(b<<16u)|(b>>16u); b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u); b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u);
  b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u); b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u); return vec2(float(i)/float(n),float(b)*2.3283064365386963e-10); }
void main(){ vec3 N=faceDir(gl_FragCoord.xy); vec3 up=abs(N.y)<.999?vec3(0.,1.,0.):vec3(1.,0.,0.); vec3 T=normalize(cross(up,N)), B=cross(N,T);
  float a=max(uRough*uRough,1e-4); vec3 acc=vec3(0.); float w=0.; const uint NS=256u; float texelSA=4.*3.14159265/(6.*uSrcSize*uSrcSize);
  if(uRough<=0.){ o=vec4(textureLod(uSrc,N,0.).rgb,1.); return; }
  for(uint i=0u;i<NS;i++){ vec2 xi=ham(i,NS);
    if(uMode>.5){ // cosine-weighted: the average is E/pi (what a white Lambertian surface reflects)
      float r=sqrt(xi.x), ph=6.2831853*xi.y; vec3 L=T*(r*cos(ph))+B*(r*sin(ph))+N*sqrt(1.-xi.x); float pdf=dot(N,L)/3.14159265;
      float lod=.5*log2(1./(float(NS)*max(pdf,1e-4))/texelSA)+1.; acc+=textureLod(uSrc,L,max(lod,0.)).rgb; w+=1.; continue; }
    float ph=6.2831853*xi.y, ct=sqrt((1.-xi.x)/(1.+(a*a-1.)*xi.x)), st=sqrt(1.-ct*ct); vec3 H=T*(st*cos(ph))+B*(st*sin(ph))+N*ct; vec3 L=2.*dot(N,H)*H-N; float nl=dot(N,L);
    if(nl>0.){ float D=a*a/(3.14159265*pow(ct*ct*(a*a-1.)+1.,2.)); float pdf=D/4.+1e-4; float lod=.5*log2(1./(float(NS)*pdf)/texelSA)+1.;
      acc+=textureLod(uSrc,L,max(lod,0.)).rgb*nl; w+=nl; } }
  o=vec4(acc/max(w,1e-4),1.); }`;
function cubeTex(size,mips){ gl.activeTexture(gl.TEXTURE15); const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP,t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP,mips,gl.RGBA16F,size,size);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,mips>1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_CUBE_MAP,null); gl.activeTexture(gl.TEXTURE0); return t; }
function renderCube(P,U,tex,size,level){ const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  for(let f=0;f<6;f++){ gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,tex,level); gl.viewport(0,0,size,size); draw(P,{...U,uFace:f,uSize:size}); }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.deleteFramebuffer(fb); }
function buildEnv(opts){ const O=opts&&opts.keyDir?opts:studioOpts(opts), gen=prog(ENV_FS), pre=prog(PREFILTER_FS), S=128, M=8;
  const sky=Math.PI*.035+.15*O.floorE+1.5*O.ceiling, ground=O.floorAlb*O.floorE*.6;
  const EU={uKeyDir:O.keyDir,uFillDir:O.fillDir,uFillCol:O.fillCol,uSky:[sky,sky,sky],uGround:[ground,ground,ground],uFloorAlb:O.floorAlb,uWallAlb:O.wallAlb,uCeil:O.ceiling,
    uKey:[O.key.half,.8,O.keyInt,O.key.power],uFillP:[O.fillP.half,.7,O.fill,O.fillP.power],uTint:O.tint||[1,1,1]};
  const mipGen=t=>{ gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP,t); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.bindTexture(gl.TEXTURE_CUBE_MAP,null); gl.activeTexture(gl.TEXTURE0); };
  const src=cubeTex(S,M); renderCube(gen,{...EU,uNoKey:0},src,S,0); mipGen(src);
  const env=cubeTex(S,M); for(let m=0;m<M;m++) renderCube(pre,{uSrc:src,uRough:m/(M-1),uSrcSize:S,uMode:0},env,S>>m,m);
  const nk=cubeTex(64,7); renderCube(gen,{...EU,uNoKey:1},nk,64,0); mipGen(nk);
  const irr=cubeTex(32,1); renderCube(pre,{uSrc:nk,uRough:1,uSrcSize:64,uMode:1},irr,32,0);
  gl.deleteTexture(src); gl.deleteTexture(nk); gl.deleteProgram(gen.p); gl.deleteProgram(pre.p); return {env,irr,maxLod:M-1,keyDir:O.keyDir,lightColor:O.lightColor}; }

/* ---------- the gallery: cyc, plinth, toe, the pour stream — lit like the pipeline's PipelineMaterials ---------- */
const LIT_GLSL=`float D_GGX(float NdotH,float a){ float a2=a*a, f=NdotH*NdotH*(a2-1.0)+1.0; return a2/(3.14159265*f*f); }
float V_Smith(float a,float NdotV,float NdotL){ float a2=a*a; float gv=NdotL*sqrt(NdotV*NdotV*(1.0-a2)+a2), gl=NdotV*sqrt(NdotL*NdotL*(1.0-a2)+a2); return 0.5/max(gv+gl,1e-6); }
vec2 EnvBRDFApprox(float roughness,float NdotV){ const vec4 c0=vec4(-1.0,-0.0275,-0.572,0.022); const vec4 c1=vec4(1.0,0.0425,1.04,-0.04); vec4 r=roughness*c0+c1;
  float a004=min(r.x*r.x,exp2(-9.28*NdotV))*r.x+r.y; return vec2(-1.04,1.04)*a004+r.zw; }`;
const SCENE_FS=`uniform int uLoop;
uniform mat4 inverseViewProjection; uniform vec3 cameraPos; uniform samplerCube envMap, irrMap; uniform float envMapMaxLod; uniform vec3 lightDirection, lightColor;
uniform sampler3D tBurrow, tGlow; uniform float uVoxel, uPour, uHasGlow, uHeatIntensity, uGlassMix, uBlockRot, uPulseTime, uBevel, uHoleR, uLift; uniform vec3 uBlockHalf; uniform int uBlockType;
uniform vec3 uSpotPos, uSpotDir; uniform float uRoom; uniform float uBaseLight; uniform vec3 uBaseColor; uniform vec2 uPlinthHalf;
uniform vec3 uPlinthCol, uBackCol, uToeCol; uniform vec4 uStream; uniform float uHasCast;
in vec2 vUv; out vec4 outColor;
const float FLOOR_Y=${FLOOR_Y.toFixed(3)}, BASE_GAP=${BASE_GAP.toFixed(3)}, BASE_INSET=${BASE_INSET.toFixed(3)};
const float INV_2EXT=${(.5/VM.EXTENT).toFixed(6)}; const float TWO_BAND=${(2*VM.BAND).toFixed(2)};
${G.COMMON_SDF_GLSL.replace(/\bhash(31|2)\b/g,'sdfHash$1')}
float hash31(vec3 p){ p=fract(p*0.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float spotLight(vec3 p){ return mix(smoothstep(0.962,0.992,dot(normalize(p-uSpotPos),uSpotDir)),1.0,uRoom); }
float baseDistance(vec3 p){ vec2 q=abs(p.xz)-(uPlinthHalf-BASE_INSET); return length(max(q,0.0))+min(max(q.x,q.y),0.0); }
float castSdf(vec3 q){ vec3 uvw=q*INV_2EXT+0.5; if(any(lessThan(uvw,vec3(0.005)))||any(greaterThan(uvw,vec3(0.995)))) return 0.05;
  vec4 bs=textureLod(tBurrow,uvw,0.0); float d=(0.5-bs.x)*TWO_BAND*uVoxel; if(uPour<0.999) d=max(d,(bs.z-mix(-0.04,1.08,clamp(uPour/0.48,0.0,1.0)))*0.55); return d; }
float sdRoundBox(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.0))+min(max(q.x,max(q.y,q.z)),0.0)-r; }
vec3 plinthC(){ return vec3(0.0,(FLOOR_Y+BASE_GAP)*0.5,0.0); } vec3 plinthH(){ return vec3(uPlinthHalf.x,-(FLOOR_Y+BASE_GAP)*0.5,uPlinthHalf.y); }
vec3 toeC(){ return vec3(0.0,FLOOR_Y+(BASE_GAP+0.01)*0.5,0.0); } vec3 toeH(){ return vec3((1.325-BASE_INSET)*uPlinthHalf.x/1.325,(BASE_GAP+0.01)*0.5,(1.325-BASE_INSET)*uPlinthHalf.y/1.325); }
// The cyc (lathe profile: floor to r 6.5, a 4.5 quarter sweep, the wall at r 11), unsigned distance and the nearest piece's normal.
float cyc(vec3 p,out vec3 n){ float r=length(p.xz); vec2 q=vec2(r,p.y); vec3 rad=r>1e-4?vec3(p.x,0.0,p.z)/r:vec3(1.0,0.0,0.0);
  float dF=r<=6.5?abs(p.y-FLOOR_Y):length(q-vec2(6.5,FLOOR_Y)); float best=dF; n=vec3(0.0,1.0,0.0);
  vec2 c=vec2(6.5,FLOOR_Y+4.5), v=q-c; float dA=(v.x>=0.0&&v.y<=0.0)?abs(4.5-length(v)):min(length(q-vec2(6.5,FLOOR_Y)),length(q-vec2(11.0,FLOOR_Y+4.5)));
  if(dA<best){ best=dA; vec2 nn=normalize(-v); n=normalize(vec3(rad.x*nn.x,nn.y,rad.z*nn.x)); }
  float dW=p.y>=FLOOR_Y+4.5?abs(11.0-r):length(q-vec2(11.0,FLOOR_Y+4.5)); if(dW<best){ best=dW; n=-rad; } return best; }
float traceCyc(vec3 ro,vec3 rd,out vec3 n){ float t=0.0; for(int i=0;i<96+uLoop;i++){ float d=cyc(ro+rd*t,n); if(d<0.0005+t*0.0004) return t; t+=d; if(t>60.0) break; } return 1e5; }
float tracePlinth(vec3 ro,vec3 rd){ vec2 h=intersectBox(ro-plinthC(),rd,plinthH()+0.002); if(h.x>h.y||h.y<0.0) return 1e5; float t=max(h.x,0.0);
  for(int i=0;i<24+uLoop;i++){ float d=sdRoundBox(ro+rd*t-plinthC(),plinthH(),0.018); if(d<0.0004) return t; t+=d; if(t>h.y+0.01) break; } return 1e5; }
vec3 boxNormal(vec3 p,vec3 c,vec3 hb,float r){ vec3 g=vec3(0.0); for(int i=0;i<4+uLoop;i++){ vec3 k=tetraOffset(i)*0.001; g+=k*sdRoundBox(p+k-c,hb,r); } return normalize(g); }
// The key's shadow: the plinth (soft, analytic) and the cast (its distance volume, toward the key), as the shadow map would.
float keyShadow(vec3 p,vec3 n){ vec3 L=normalize(lightDirection); vec3 o=p+n*0.012; float sh=1.0;
  vec2 bh=intersectBox(o-plinthC(),L,plinthH()+0.03); if(bh.x<=bh.y&&bh.y>0.0){ float t=max(bh.x,0.01);
    for(int i=0;i<20+uLoop;i++){ float d=sdRoundBox(o+L*t-plinthC(),plinthH(),0.018); sh=min(sh,clamp(18.0*d/t+0.02,0.0,1.0)); if(d<0.0005||t>bh.y) break; t+=max(d,0.01); } }
  if(uHasCast>0.5){ vec3 pl=toLocal(o,uBlockHalf.y+uLift,uBlockRot), ll=dirToLocal(L,uBlockRot); vec2 mh=intersectBox(pl,ll,uBlockHalf);
    if(mh.x<=mh.y&&mh.y>0.0){ float ts=max(mh.x,0.0), mn=1.0; for(int i=0;i<40+uLoop;i++){ float dm=castSdf(pl+ll*ts); mn=min(mn,dm); if(dm<0.002) break; ts+=max(dm*0.9,0.01); if(ts>mh.y) break; }
      sh*=smoothstep(-0.004,0.03,mn); } }
  return sh; }
${LIT_GLSL}
vec3 lightSurface(vec3 p,vec3 N,vec3 V,vec3 albedo,float rough,float spec,float occl,vec3 emis){ vec3 L=normalize(lightDirection), H=normalize(L+V);
  float NdotL=clamp(dot(N,L),0.0,1.0), NdotV=max(dot(N,V),1e-4), NdotH=clamp(dot(N,H),0.0,1.0), VdotH=clamp(dot(V,H),0.0,1.0), a=max(rough*rough,0.002);
  vec3 f0=vec3(0.04*spec); vec3 E=lightColor*NdotL*(NdotL>0.0?keyShadow(p,N):0.0);
  vec3 F=f0+(1.0-f0)*pow(1.0-VdotH,5.0); vec3 col=E*F*D_GGX(NdotH,a)*V_Smith(a,NdotV,NdotL)+E*albedo*0.3183099*mix(1.0,occl,0.5);
  vec2 dfg=EnvBRDFApprox(rough,NdotV); vec3 fss=f0*dfg.x+dfg.y; vec3 kD=albedo*(1.0-max(fss.x,max(fss.y,fss.z)));
  col+=kD*texture(irrMap,N).rgb*occl; float so=clamp(pow(NdotV+occl,exp2(-16.0*rough-1.0))-1.0+occl,0.0,1.0);
  col+=textureLod(envMap,reflect(-V,N),envMapMaxLod*rough).rgb*fss*so; return col+emis; }
void main(){ vec4 pn=inverseViewProjection*vec4(vUv*2.0-1.0,-1.0,1.0), pf=inverseViewProjection*vec4(vUv*2.0-1.0,1.0,1.0);
  vec3 ro=cameraPos, rd=normalize(pf.xyz/pf.w-pn.xyz/pn.w), V=-rd; vec3 nC; float tC=traceCyc(ro,rd,nC), tP=tracePlinth(ro,rd);
  vec2 th=intersectBox(ro-toeC(),rd,toeH()); float tT=(th.x<=th.y&&th.y>0.0)?max(th.x,0.0):1e5; float t=min(tC,min(tP,tT));
  vec3 col=vec3(0.0);
  if(t>=1e4){ col=vec3(0.0035); }
  else { vec3 p=ro+rd*t; vec3 albedo, emis=vec3(0.0); float rough, spec=1.0, occl=1.0; vec3 N;
    if(t==tP){ N=boxNormal(p,plinthC(),plinthH(),0.018); vec3 wp=p; albedo=uPlinthCol;
      // plinth surface (materials.js createPlinthMaterial)
      float slate=mix(0.5,vnoise(wp*90.0),0.5); float lit=spotLight(wp); albedo*=mix(0.95,1.05,slate)*lit; spec*=lit;
      float low=exp(-max(wp.y-(FLOOR_Y+BASE_GAP),0.0)*7.0)*(1.0-abs(N.y)); emis+=uBaseColor*uBaseLight*low*0.25; rough=0.72+(0.5-slate)*0.04;
      float c=cos(-uBlockRot), sn=sin(-uBlockRot); vec2 lp=vec2(wp.x*c-wp.z*sn,wp.x*sn+wp.z*c); float topFace=smoothstep(0.6,0.95,N.y)*smoothstep(-0.04,0.01,wp.y);
      if(uHasCast>0.5&&uGlassMix>0.003&&wp.y>-0.05){ vec3 lw=normalize(uSpotPos-wp); vec3 ld=vec3(lw.x*c-lw.z*sn,lw.y,lw.x*sn+lw.z*c); vec3 q0=vec3(lp.x,wp.y-uBlockHalf.y-uLift,lp.y);
        vec2 hit=intersectBox(q0,ld,uBlockHalf+0.05); float glass=0.0;
        if(hit.y>max(hit.x,0.0)){ float t0=max(hit.x,0.0), stepLen=(hit.y-t0)/16.0;
          for(int i=0;i<16+uLoop;i++){ float d=sdBlock(q0+ld*(t0+(float(i)+0.5)*stepLen),uBlockType,uBlockHalf,uBevel,uHoleR,uGlassMix); glass+=clamp(0.5-d/(stepLen+0.06),0.0,1.0); }
          glass*=stepLen; }
        float dim=(0.25*smoothstep(0.0,0.06,glass)+0.6*(1.0-exp(-0.8*glass)))*smoothstep(0.003,0.09,uGlassMix); albedo*=1.0-dim; spec*=1.0-dim; }
      if(uHasCast>0.5&&topFace>0.01){ float footD;
        if(uBlockType==1||uBlockType==5) footD=length(lp)-uBlockHalf.x; else if(uBlockType==7) footD=length(lp)-0.945;
        else if(uBlockType==3){ const vec3 hk=vec3(-0.8660254,0.5,0.57735027); float hr=uBlockHalf.x*0.8660254; vec2 hq=abs(lp.yx); hq-=2.0*min(dot(hk.xy,hq),0.0)*hk.xy; footD=length(hq-vec2(clamp(hq.x,-hk.z*hr,hk.z*hr),hr))*sign(hq.y-hr); }
        else { vec2 q=abs(lp)-uBlockHalf.xz; footD=length(max(q,0.0))+min(max(q.x,q.y),0.0); }
        float glassVis=smoothstep(0.0,0.15,uGlassMix), glassDiff=smoothstep(0.05,0.45,uGlassMix), onPlinth=exp(-uLift*6.0);
        float glassShadow=(1.0-smoothstep(-0.02,0.22,footD))*glassVis*onPlinth; float bareContact=exp(-dot(lp,lp)*2.2)*(1.0-glassVis)*0.35*onPlinth;
        occl*=mix(1.0,0.20,clamp(glassShadow+bareContact,0.0,0.92));
        if(uHasGlow>0.5&&uHeatIntensity>0.001){ float breath=0.90+0.10*sin(uPulseTime*1.45);
          vec2 edgeXZ=mix(lp,clamp(lp,-uBlockHalf.xz*0.84,uBlockHalf.xz*0.84),glassDiff); vec3 pLow=vec3(edgeXZ.x,-uBlockHalf.y+0.20,edgeXZ.y), pMid=vec3(edgeXZ.x*0.68,-uBlockHalf.y+0.44,edgeXZ.y*0.68);
          float gNear=textureLod(tGlow,clamp(pLow*INV_2EXT+0.5,vec3(0.01),vec3(0.99)),0.0).r, gBroad=textureLod(tGlow,clamp(pMid*INV_2EXT+0.5,vec3(0.01),vec3(0.99)),0.0).r;
          float dOut=max(footD,0.0), nearFall=exp(-dOut*mix(5.8,3.4,glassDiff)), wideFall=exp(-dOut*mix(4.2,2.2,glassDiff));
          float directPool=pow(max(gNear,1e-4),1.25)*nearFall*mix(1.45,0.92,glassDiff), softWash=gBroad*wideFall*mix(0.16,0.36,glassDiff);
          float spill=(directPool+softWash)*uHeatIntensity*breath; vec3 glowCol=mix(vec3(1.0,0.26,0.025),vec3(1.0,0.60,0.18),clamp(directPool*1.25,0.0,1.0));
          emis+=glowCol*spill*(0.72+0.45*slate)*0.85*topFace; } } }
    else if(t==tT){ vec3 tb=toeH(); vec3 lq=abs(p-toeC())/tb; N=lq.x>lq.y&&lq.x>lq.z?vec3(sign(p.x),0.0,0.0):lq.z>lq.y?vec3(0.0,0.0,sign(p.z)):vec3(0.0,sign(p.y-toeC().y),0.0);
      albedo=uToeCol; rough=0.8; float strip=smoothstep(FLOOR_Y+BASE_GAP-0.022,FLOOR_Y+BASE_GAP-0.014,p.y)*(1.0-abs(N.y)); emis+=uBaseColor*uBaseLight*strip*30.0; occl=0.6; }
    else { N=nC; albedo=uBackCol; rough=0.94; float r=length(p.xz), h=clamp(p.y*0.14,0.0,1.0); float grad=mix(1.1,0.52,smoothstep(1.5,11.0,r))*mix(1.0,0.68,h);
      float lit=spotLight(p); albedo*=grad*lit; spec*=lit;
      if(p.y<FLOOR_Y+0.05){ float d=baseDistance(p); float pool=smoothstep(-0.02,0.02,d)*(3.0*exp(-max(d,0.0)*14.0)+1.2*exp(-max(d,0.0)*4.0)+0.3*exp(-max(d,0.0)*1.2));
        emis+=uBaseColor*uBaseLight*pool*0.9; occl*=mix(0.45,1.0,smoothstep(-0.02,0.5,d)); } }
    col=lightSurface(p,N,V,albedo,rough,spec,occl,emis); }
  // the molten stream (an emissive cylinder from the pour hole up out of view)
  if(uStream.w>0.5){ vec2 oc=ro.xz; float rr=0.026*uStream.y; float a=dot(rd.xz,rd.xz), b=dot(oc,rd.xz), c=dot(oc,oc)-rr*rr, disc=b*b-a*c;
    if(disc>0.0&&a>1e-6){ float ts=(-b-sqrt(disc))/a; vec3 ps=ro+rd*ts; if(ts>0.0&&ts<t&&ps.y>uStream.x&&ps.y<uStream.x+5.0){ col=vec3(26.0,10.0,2.4); t=ts; } } }
  outColor=vec4(col,min(t,1e5)); }`;

/* ---------- sound (sound.js): bubbling pour bed, sizzle on impact, cooling crackle; small room reverb ---------- */
function makeSound(){ const ctx=new (window.AudioContext||window.webkitAudioContext)(); const comp=ctx.createDynamicsCompressor(); comp.threshold.value=-16; comp.ratio.value=3;
  const master=ctx.createGain(); master.gain.value=.8; master.connect(comp).connect(ctx.destination);
  const reverb=ctx.createConvolver(), irLen=Math.floor(ctx.sampleRate*1.6), ir=ctx.createBuffer(2,irLen,ctx.sampleRate);
  for(let c=0;c<2;c++){ const d=ir.getChannelData(c); for(let i=0;i<irLen;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/irLen,4); } reverb.buffer=ir;
  const wet=ctx.createGain(); wet.gain.value=.18; master.connect(reverb).connect(wet).connect(comp);
  const buffers={}; for(const k in BRW_SND){ const b=Uint8Array.from(atob(BRW_SND[k]),c=>c.charCodeAt(0)).buffer; ctx.decodeAudioData(b).then(x=>buffers[k]=x).catch(()=>{}); }
  let on=true; const audible=()=>on&&ctx.state==='running';
  const gesture=()=>{ if(on) ctx.resume(); }; for(const t of ['pointerdown','touchend','click','keydown']) addEventListener(t,gesture,{capture:true});
  function bed(choices,lowpass){ const out=ctx.createGain(); out.gain.value=0; const tone=ctx.createBiquadFilter(); tone.type='lowpass'; tone.frequency.value=lowpass; tone.connect(out).connect(master);
    let src=null, quiet=0; return { tone, set(target,dt){ const t=ctx.currentTime, level=audible()?target:0;
      if(level>.01&&!src){ const pick=choices[Math.floor(Math.random()*choices.length)]; if(buffers[pick.name]){ src=ctx.createBufferSource(); src.buffer=buffers[pick.name]; src.loop=true;
        const g=ctx.createGain(); g.gain.value=pick.gain; src.connect(g).connect(tone); src.start(t,Math.random()*src.buffer.duration); } }
      out.gain.setTargetAtTime(level,t,level>out.gain.value?.08:.4); quiet=level>.005?0:quiet+dt; if(src&&quiet>2){ src.stop(); src=null; } } }; }
  const pour=bed([{name:'pour-0',gain:1.3},{name:'pour-1',gain:1},{name:'pour-2',gain:1.2}],2200), cool=bed([{name:'cool-0',gain:1},{name:'cool-1',gain:.6}],6000); let lastFlow=0;
  function play(name,gain,rate){ if(!audible()||!buffers[name]) return; const s=ctx.createBufferSource(); s.buffer=buffers[name]; s.playbackRate.value=rate; const g=ctx.createGain(); g.gain.value=gain; s.connect(g).connect(master); s.start(); }
  return { update(dt,flow,cooling){ pour.set(.75*flow,dt); pour.tone.frequency.setTargetAtTime(700+1500*flow,ctx.currentTime,.2); if(flow>.5&&lastFlow<=.5) play('sizzle',.45,.9+Math.random()*.15);
      lastFlow=flow; cool.set(.7*Math.pow(Math.min(cooling,1),1.5),dt); },
    set on(v){ on=v; if(v) ctx.resume(); else { pour.set(0,0); cool.set(0,0); } }, get on(){ return on; } }; }

return {LIT_GLSL,studioOpts,halton,seeded,VM,G,FIN,FLOOR_Y,BASE_GAP,POUR_RATE,LIFT_TIME,LIFT_HEIGHT,EMPTY_TIME,RESIN_DELAY,RESIN_TIME,KEY_DIR,LIGHT_COLOR,hexL,inv4,halton,halfToFloat,prog,draw,rt,tex3,bake,buildEnv,SCENE_FS,makeSound,sstep,cubeTex,renderCube,PREFILTER_FS};
})();

const Burrow={ id:'burrow', name:'Burrow — Cast Metal in Frosted Resin', tag:'Codevember 2026 #27 · SDF volume bake · raytraced frosted glass + TIR · gallery spot',
  blurb:'Molten metal pours into a procedural burrow, cools from white-hot through orange to bare metal, and frosted resin rises around it on a gallery plinth. Six burrow forms are baked into a narrow-band 3D distance volume (in a worker); a raytraced glass pass refracts through eight block shapes, adds one internal-reflection bounce, a depth-dependent frost pyramid with sanded streaks, Fresnel and chamfer catchlights, and a volumetric spot with drifting dust. Seven cast finishes, incl. verdigris copper, iridescent bismuth and temper-blued steel. Drag to orbit; Restart replays the pour; change the seed (or Randomize) for a new cast. Port of Jaume Sanchez Elias\' "Burrow" (MIT).',
  schema:{
    Piece:{ archetype:{v:'dendritic',options:BRW.VM.ARCHETYPE_NAMES,label:'Archetype'}, shape:{v:'cube',options:BRW.VM.SHAPE_NAMES,label:'Encasing'}, finish:{v:'aluminum',options:Object.keys(BRW.FIN),label:'Finish'},
      seed:[1,1,9999,1,'Seed','Which piece of this archetype is cast (each seed is a different burrow).'], complexity:[.65,.2,1,.05,'Complexity','How many branches the burrow grows.'] },
    Glass:{ encase:{v:1,min:0,max:1,step:.01,label:'Level',title:'Raise or lower the frosted glass encasing (0 = fully excavated, 1 = fully encased).',norand:1}, chamfer:{v:.052,min:.004,max:.16,step:.002,label:'Chamfer',title:'Radius of the rounded edge fillets on the glass.',norand:1},
      frost:[.45,0,1,.01,'Frost','The even sanded finish of the glass: the haze and blur of what is inside.'], marks:[.35,0,1,.01,'Streaks','How much the frost smears what is behind it down the faces, as glass sanded in one direction.'],
      markScale:[1,.25,4,.01,'Streak length','How far the streaks smear.'], ior:{v:1.5,min:1.1,max:1.9,step:.01,label:'Refraction',title:'Index of refraction of the resin.',norand:1} },
    Metal:{ heat:[1,0,1.5,.01,'Heat','Molten ember intensity at the lower burrow tips (0 = fully cooled metal).'], grain:[.3,0,1,.01,'Grain','Sand-imprinted cast metal surface micro-texture.'],
      bubbles:[.15,0,1,.01,'Bubbles','Trapped gas blowholes and pinholes in the cast metal.'], pour:{v:1,min:0,max:1,step:.01,label:'Pour',title:'Scrub the pour: how far the molten metal has filled the burrow (Restart replays it).',norand:1},
      start:{v:'Pour',options:['Pour','Finished'],label:'New piece',title:'Pour: each new piece is poured, cools and is encased. Finished: it appears finished at once.'} },
    Gallery:{ spotlight:{v:.25,min:0,max:1,step:.01,label:'Spotlight',title:'Volumetric overhead gallery spot shaft and drifting dust.',norand:1}, room:{v:.12,min:0,max:1,step:.01,label:'Room light',title:'Light on the plinth and backdrop outside the spot (0: only the spot and the embers).',norand:1},
      baseLight:{v:1,min:0,max:2,step:.01,label:'Base light',title:'The warm strip tucked under the plinth.',norand:1}, sound:{v:'Off',options:['Off','On'],label:'Sound'} },
    View:{ detail:{v:'fast',options:['fast','ultra'],label:'Glass detail'}, spin:{v:.1,min:0,max:1,step:.01,label:'Spin',title:'How fast the piece turns on the plinth.',norand:1}, idleOrbit:{v:'On',options:['On','Off'],label:'Idle orbit'},
      autoChange:{v:'On',options:['On','Off'],label:'Auto change'}, autoTime:{v:14,min:5,max:60,step:1,label:'Change every (s)',title:'A new cast after the piece has rested this long (when nobody is interacting).',norand:1},
      camDist:[5.6,2,8.5,.05,'Camera dist.'] } },
  presets:{ 'Aluminium dendrite (cube)':{}, 'Gold antcast (cylinder)':{archetype:'antcast',shape:'cylinder',finish:'gold',seed:7}, 'Bronze brood (dome)':{archetype:'brood',shape:'dome',finish:'bronze',seed:3},
    'Verdigris termite (hex)':{archetype:'termite',shape:'hex',finish:'copper',seed:12}, 'Bismuth filigree (paperweight)':{archetype:'filigree',shape:'paperweight',finish:'bismuth',seed:5,frost:.35},
    'Blued shaft (column)':{archetype:'shaft',shape:'column',finish:'blued',seed:4,camDist:6.4}, 'Iron monolith':{shape:'monolith',finish:'iron',seed:9,heat:1.3},
    'Bronze slab, long streaks':{shape:'slab',finish:'bronze',marks:.6,markScale:2,seed:21}, 'Excavated (no glass)':{encase:0,finish:'gold',spotlight:.45}, 'Clear resin':{frost:.05,marks:0,ior:1.55} },
  postDefaults:{tonemap:'AgX',exposure:1.05,bloom:.3,bloomThresh:1.2,vignette:.28,grain:.024,rays:0},
  init(){ this.scene=BRW.prog(BRW.SCENE_FS); this.interior=BRW.prog(BRW.G.INTERIOR_FRAGMENT); this.pyr=BRW.prog(BRW.G.PYRAMID_BLUR_FRAGMENT); this.final=BRW.prog(BRW.G.FINAL_GLASS_FRAGMENT);
    this.resolve=BRW.prog(BRW.G.RESOLVE_FRAGMENT); this.blit=frag(`uniform sampler2D uS; void main(){ o=vec4(texture(uS,vUv).rgb,1.); }`);
    this.envs=BRW.buildEnv(); this.noise=BRW.tex3(BRW.VM.sharedNoiseBytes(),BRW.VM.NOISE_SIZE,false,true);
    this.vol=null; this.bakeJob=null; this.key=''; this.cycle={phase:'empty',t:0,lift:0,resin:0,rebuild:false}; this.frame=0; this.hist=0; this.hasHist=false;
    this.th=.7307; this.ph=1.187; this.rad=5.58; this.idleFor=0; this.idleW=0; this.orbitT=0; this.orbitClose=0; this.held=false; this.lastCamDist=null; this.autoT=0; this.time=0;
    this.cur=null; this.pourAnim=false; this.curPour=1; this.pourHeat=0; this.pourClock=1e3; this.lastSliderPour=1; this.rotY=0; this.pulse=0; this.glassMix=0; this.targetY=.96; this.plinth=[2.65,2.65]; this.plinthT=[2.65,2.65]; this.prevVP=new Float32Array(16); },
  sculptKey(P){ return `${P.archetype}|${P.shape}|${P.complexity.toFixed(2)}|${P.seed}`; },
  startBake(P){ const key=this.sculptKey(P); this.key=key; const job={vol:null,shape:P.shape}; this.bakeJob=job;
    BRW.bake({archetype:P.archetype,shape:P.shape,complexity:P.complexity,seed:P.seed}).then(r=>{ if(this.bakeJob!==job) return;
      job.vol={spec:BRW.VM.BLOCK_SPECS[P.shape]||BRW.VM.BLOCK_SPECS.cube, shape:P.shape, burrow:BRW.tex3(r.burrowData,r.T,true,false), glow:BRW.tex3(r.glowData,r.G,false,false), voxel:r.voxel, T:r.T, data:r.burrowData}; }); },
  applyVol(v){ if(this.vol){ gl.deleteTexture(this.vol.burrow); gl.deleteTexture(this.vol.glow); } this.vol=v; const T=v.T, d=v.data, c=T>>1; let crown=v.spec.hy*2;
    outer: for(let j=T-1;j>=0;j--) for(let k=c-1;k<=c+1;k++) for(let i=c-1;i<=c+1;i++) if(BRW.halfToFloat(d[((k*T+j)*T+i)*4])>.5){ crown=v.spec.hy-BRW.VM.EXTENT+(j+.5)*v.voxel; break outer; }
    this.crownY=crown; v.data=null; const s=v.shape; this.plinthT=[s==='column'?1.85:s==='slab'?3.1:2.65, s==='column'?1.85:s==='slab'?1.65:2.65]; if(!this.volSet) this.plinth=this.plinthT.slice(); this.volSet=true; },
  startCycle(){ Object.assign(this.cycle,{phase:'empty',t:0,lift:0,resin:0}); this.pourAnim=false; this.curPour=0; this.pourHeat=0; this.pourClock=0; this.lastSliderPour=null; },
  beginLift(rebuild,P){ if(rebuild) this.startBake(P); const c=this.cycle; if(c.phase==='lift'){ c.rebuild=c.rebuild||rebuild; return; } c.phase='lift'; c.t=0; c.rebuild=rebuild; },
  finishNow(P){ if(P.start!=='Finished') return; const c=this.cycle; c.phase='rest'; c.t=0; c.resin=1; this.curPour=1; this.pourHeat=0; this.pourClock=1e3; this.lastSliderPour=P.pour; this.glassMix=P.encase; },
  build(P){ /* Restart: replay this piece's pour */ if(this.vol) this.beginLift(false,P); },
  dispose(){ for(const k of ['sRT','tA','tOut','h0','h1']) if(this[k]){ this[k].dispose(); this[k]=null; } (this.pyrA||[]).concat(this.pyrB||[]).forEach(r=>r&&r.dispose()); this.pyrA=this.pyrB=null; this.W=0;
    if(this.snd) this.snd.on=false; },
  pointer(e,P){ this.idleFor=0; this.held=true; this.autoT=0; if(e.first) return; this.th-=e.dx*4; this.ph=clamp(this.ph+e.dy*3,.12,Math.PI*.54); },
  pointerUp(){ this.held=false; },
  update(dt,t,P){ dt=Math.max(0,Math.min(dt,.1)); const c=this.cycle, V=BRW;
    if(!this.vol&&!this.bakeJob) this.startBake(P);
    if(!this.vol&&this.bakeJob&&this.bakeJob.vol){ this.applyVol(this.bakeJob.vol); this.bakeJob=null; this.startCycle(); this.finishNow(P); }
    if(!this.vol) return;
    if(P.sound==='On'&&!this.snd){ try{ this.snd=V.makeSound(); }catch(e){ this.snd=false; } } if(this.snd) this.snd.on=P.sound==='On';
    // auto change: a new piece once this one has rested (like the original's kiosk mode)
    if(P.autoChange==='On'&&c.phase==='rest'&&!this.held){ this.autoT+=dt; if(this.autoT>=P.autoTime){ this.autoT=0; const pick=a=>a[Math.floor(Math.random()*a.length)], r=(a,b)=>Math.round((a+(b-a)*Math.random())*100)/100;
      P.archetype=pick(V.VM.ARCHETYPE_NAMES); P.shape=pick(V.VM.SHAPE_NAMES); P.finish=pick(Object.keys(V.FIN)); P.seed=1+Math.floor(Math.random()*9999); P.frost=r(.3,.65); P.marks=r(.15,P.frost>.55?.4:.6);
      P.markScale=r(.8,P.frost>.55&&P.marks>.3?1.5:2); P.heat=r(.4,1.5); P.grain=r(0,1); P.bubbles=r(0,.6); P.complexity=Math.round(r(.3,1)*20)/20;
      if(typeof refresh==='function'){ refresh(['archetype','shape','finish','seed','frost','marks','markScale','heat','grain','bubbles','complexity']); if(typeof save==='function') save(); } } } else this.autoT=0;
    const want=this.sculptKey(P); if(want!==this.key){ if(want!==this.pendKey){ this.pendKey=want; this.pendT=0; } this.pendT+=dt;
      const same=want.split('|')[0]+want.split('|')[1]===this.key.split('|')[0]+this.key.split('|')[1]; if(!same||this.pendT>.25) this.beginLift(true,P); }
    // the cycle: empty plinth → pour → cool + resin rises → rest; a change lifts the piece away first
    c.t+=dt;
    if(c.phase==='lift'){ const k=Math.min(c.t/V.LIFT_TIME,1); c.lift=V.LIFT_HEIGHT*k*k*k;
      if(k>=1&&(!c.rebuild||(this.bakeJob&&this.bakeJob.vol))){ if(c.rebuild){ this.applyVol(this.bakeJob.vol); this.bakeJob=null; } this.startCycle(); this.glassMix=0; this.hasHist=false; this.finishNow(P); } }
    else if(c.phase==='empty'){ if(c.t>=V.EMPTY_TIME){ c.phase='pour'; c.t=0; this.pourAnim=true; this.curPour=0; this.pourHeat=1; this.pourClock=0; this.lastSliderPour=P.pour; } }
    else if(c.phase==='pour'){ if(!this.pourAnim){ c.phase='cool'; c.t=0; } }
    else if(c.phase==='cool'){ const k=Math.min(Math.max((c.t-V.RESIN_DELAY)/V.RESIN_TIME,0),1); c.resin=k*k*(3-2*k); if(k>=1){ c.phase='rest'; this.autoT=0; } }
    const ease=c.phase==='lift'?0:1-Math.exp(-dt*7.5), fin=V.FIN[P.finish]||V.FIN.aluminum, col=V.hexL(fin.color);
    if(!this.cur) this.cur={col,rough:fin.roughness,metal:fin.metalness,under:fin.undersideRough,frost:P.frost,chamfer:P.chamfer,ior:P.ior,heat:P.heat,grain:P.grain,bubbles:P.bubbles,spot:P.spotlight,mode:fin.mode};
    const C=this.cur, E=(k,v)=>C[k]+=(v-C[k])*ease; C.col=C.col.map((x,i)=>x+(col[i]-x)*ease); E('rough',fin.roughness); E('metal',fin.metalness); E('under',fin.undersideRough);
    E('frost',P.frost); E('chamfer',P.chamfer); E('ior',P.ior); E('heat',P.heat); E('grain',P.grain); E('bubbles',P.bubbles); E('spot',P.spotlight); if(c.phase!=='lift') C.mode=fin.mode;
    if(c.phase!=='lift') this.glassMix+=(P.encase*c.resin-this.glassMix)*(1-Math.exp(-dt*2));
    // the pour: animated after the empty phase, or scrubbed with the Pour slider
    if(this.lastSliderPour!==null&&Math.abs(P.pour-this.lastSliderPour)>.004){ this.pourAnim=false; this.lastSliderPour=P.pour; this.pourClock=P.pour/V.POUR_RATE; if(c.phase!=='lift'){ c.phase='rest'; c.resin=1; } }
    this.pourClock+=dt;
    if(this.pourAnim){ this.curPour=Math.min(1,this.curPour+dt*V.POUR_RATE); this.pourHeat=1; if(this.curPour>=1) this.pourAnim=false; }
    else { const sp=this.lastSliderPour===null?1:P.pour; this.curPour+=((c.phase==='empty'?0:sp)-this.curPour)*ease; const tgt=this.curPour<.985&&this.curPour>.005?1:0;
      const rate=tgt>this.pourHeat?1-Math.exp(-dt*8):dt*.34; this.pourHeat=tgt>this.pourHeat?this.pourHeat+(tgt-this.pourHeat)*rate:Math.max(0,this.pourHeat-rate); }
    const pt=this.plinthT; this.plinth=this.plinth.map((x,i)=>x+(pt[i]-x)*(1-Math.exp(-dt*5)));
    this.targetY+=(this.vol.spec.hy-this.targetY)*(1-Math.exp(-dt*2)); this.rotY+=dt*P.spin; this.pulse+=dt; this.time+=dt;
    this.flow=this.pourAnim?1-Math.min(Math.max((this.curPour-.85)/.12,0),1):0;
    if(this.snd) this.snd.update(dt,this.flow,this.pourHeat*(1-this.flow));
    // idle orbit: left alone, the camera circles the piece, near and far, above and a little below
    if(this.lastCamDist!==P.camDist){ if(this.lastCamDist!==null) this.rad=P.camDist; this.lastCamDist=P.camDist; this.idleFor=0; }
    this.idleFor=this.held?0:this.idleFor+dt; const wantOrbit=P.idleOrbit==='On'&&this.idleFor>6; this.idleW=wantOrbit?Math.min(1,this.idleW+dt/3):0;
    if(this.idleW>0){ this.orbitT+=dt; const w=this.idleW*this.idleW*(3-2*this.idleW), ct=c.phase==='rest'?1:c.phase==='cool'?Math.min(1,c.t/2.5):0;
      this.orbitClose+=(ct-this.orbitClose)*(1-Math.exp(-dt*.9)); const cc=this.orbitClose*this.orbitClose*(3-2*this.orbitClose), near=3.2+this.vol.spec.hy, mix=(a,b,k)=>a+(b-a)*k;
      const radius=mix(5.2+2*Math.sin(this.orbitT*.09),near+.25*Math.sin(this.orbitT*.21),cc), elev=mix(.2+.32*Math.sin(this.orbitT*.061+1.3),.12+.16*Math.sin(this.orbitT*.13+.4),cc);
      this.th+=dt*(.12+.08*cc)*w; this.rad+=(radius-this.rad)*(1-Math.exp(-dt*.8*w)); this.ph+=(Math.PI/2-elev-this.ph)*(1-Math.exp(-dt*.7*w)); this.ph=clamp(this.ph,.12,Math.PI*.54); } },
  ensure(w,h){ if(this.W===w&&this.H===h) return; this.dispose(); this.W=w; this.H=h; const R=BRW.rt; this.sRT=R(w,h); this.tA=R(w,h); this.tOut=R(w,h); this.h0=R(w,h); this.h1=R(w,h); this.hasHist=false;
    const sc=[2,4,8,16]; this.pyrA=[]; this.pyrB=[]; for(let i=0;i<4;i++){ const bw=Math.max(1,Math.floor(w/sc[i])), bh=Math.max(1,Math.floor(h/sc[i])); this.pyrA[i]=R(bw,i===0?h:Math.max(1,Math.floor(h/sc[i-1]))); this.pyrB[i]=R(bw,bh); } },
  render(out,P,t){ const w=out.w, h=out.h; this.ensure(w,h); const B=BRW, v=this.vol, c=this.cycle;
    const asp=w/h, fov=asp<1?2*Math.atan(Math.tan(34*Math.PI/360)/asp):34*Math.PI/180, ty=this.targetY, sp=Math.sin(this.ph);
    const eye=[this.rad*sp*Math.sin(this.th),ty+this.rad*Math.cos(this.ph),this.rad*sp*Math.cos(this.th)], Vm=M4.look(eye,[0,ty,0],[0,1,0]), Pm=M4.persp(fov,asp,.05,100);
    const VP=M4.mul(Pm,Vm), IVP=B.inv4(VP); const k=(this.frame++%8)+1, spec=v?v.spec:B.VM.BLOCK_SPECS[P.shape]||B.VM.BLOCK_SPECS.cube, C=this.cur||{};
    const hy=spec.hy, lift=c.lift, K=B.KEY_DIR, spotPos=[K[0]*6.8,hy*.65+K[1]*6.8,K[2]*6.8];
    const bevel=Math.min(C.chamfer??P.chamfer,Math.min(spec.hx,spec.hz)*.42), present=c.phase==='lift'?1-Math.min(c.t/B.LIFT_TIME,1):1;
    const streamTop=Math.max(hy*2*this.glassMix,(this.crownY??hy)-.2), fl=this.flow||0;
    const U={ inverseViewProjection:IVP, viewProjection:VP, cameraPos:eye, envMap:this.envs.env, irrMap:this.envs.irr, envMapMaxLod:this.envs.maxLod, envIntensity:1, envRotation:[1,0,0,0,1,0,0,0,1],
      lightDirection:K, lightColor:B.LIGHT_COLOR, uLoop:0, tNoise:this.noise, tBurrow:v?v.burrow:null, tGlow:v?v.glow:null, uVoxel:v?v.voxel:.03, uHasCast:v?1:0, uHasGlow:v?1:0,
      uShapeType:spec.type, uBlockType:spec.type, uHalfSize:[spec.hx,spec.hy,spec.hz], uBlockHalf:[spec.hx,spec.hy,spec.hz], uBevel:bevel, uHoleR:spec.holeR, uStrata:spec.strata,
      uBlockRot:this.rotY, uLift:lift, uGlassMix:this.glassMix, uFrost:C.frost??P.frost, uIor:C.ior??P.ior, uHeatIntensity:C.heat??P.heat, uGrain:C.grain??P.grain, uBubbles:C.bubbles??P.bubbles,
      uPour:this.curPour, uPourHeat:this.pourHeat, uPourClock:this.pourClock, uPourRate:B.POUR_RATE, uCoolTime:1.6, uPulseTime:this.pulse, uUltra:P.detail==='ultra'?1:0,
      uMetalColor:C.col||B.hexL(B.FIN[P.finish].color), uMetalRough:C.rough??.2, uMetalness:C.metal??.95, uUnderRough:C.under??.1, uFinishMode:C.mode??0, uSpotShaft:C.spot??P.spotlight,
      uMarks:P.marks, uMarkScale:P.markScale, uPoolGain:P.room, uPixelAngle:2*Math.tan(fov/2)/h, uJitter:[(B.halton(k,2)-.5)/w,(B.halton(k,3)-.5)/h],
      uSpotPos:spotPos, uSpotDir:K.map(x=>-x), uRoom:P.room, uBaseLight:P.baseLight, uBaseColor:[1,.62,.3], uPlinthCenterY:(B.FLOOR_Y+B.BASE_GAP)/2,
      uPlinthCol:B.hexL('#111215'), uBackCol:B.hexL('#151619'), uToeCol:B.hexL('#050506'), uStream:[streamTop,fl*(.9+.1*Math.sin(this.pulse*37)),0,fl>.01?1:0] };
    // the plinth half extents: vec2 for the scene, vec3 for the glass passes
    const ph=[this.plinth[0]/2,this.plinth[1]/2];
    // scene pass (the plinth's heat spill fades during the pour and the lift, as in main.js)
    const pps=Math.min(Math.max((this.curPour-.3)/.65,0),1);
    B.draw(this.scene,{...U,uPlinthHalf:ph,uHeatIntensity:(C.heat??P.heat)*pps*present,uGlassMix:this.glassMix*present},this.sRT);
    if(!v){ pass(this.blit,{uS:{tex:this.sRT.tex}},out); return; }
    const GU={...U,uPlinthHalf:[ph[0],(-B.FLOOR_Y-B.BASE_GAP)/2,ph[1]],tScene:this.sRT.tex,tDepth:this.sRT.tex};
    B.draw(this.interior,GU,this.tA);
    const ultra=P.detail==='ultra', levels=ultra?4:3;
    if(this.glassMix>.003&&GU.uFrost>.02){ let src=this.tA.tex, srcW=w; const sc=[2,4,8,16];
      for(let i=0;i<levels;i++){ const prevH=i===0?h:Math.max(1,Math.floor(h/sc[i-1]));
        B.draw(this.pyr,{tInput:src,uDir:[1/srcW,0]},this.pyrA[i]); B.draw(this.pyr,{tInput:this.pyrA[i].tex,uDir:[0,1/prevH]},this.pyrB[i]); src=this.pyrB[i].tex; srcW=Math.max(1,Math.floor(w/sc[i])); } }
    B.draw(this.final,{...GU,tL0:this.tA.tex,tL1:this.pyrB[0].tex,tL2:this.pyrB[1].tex,tL3:this.pyrB[2].tex,tL4:this.pyrB[3].tex,uAspectScale:[h/Math.max(w,1),1]},this.tOut);
    // the glass's own temporal resolve (reprojected through the camera and the block's spin)
    const reshaping=Math.abs(this.glassMix-(this.pMix??0))>1e-5||Math.abs(this.curPour-(this.pPour??0))>1e-5; this.pMix=this.glassMix; this.pPour=this.curPour;
    const hs=[this.h0,this.h1], prev=hs[this.hist]; this.hist=1-this.hist;
    B.draw(this.resolve,{tCurrent:this.tOut.tex,tHistory:prev.tex,inverseViewProjection:IVP,prevViewProjection:this.prevVP,cameraPos:eye,dRot:this.rotY-(this.pRot??this.rotY),dLift:lift-(this.pLift??lift),
      hasHistory:this.hasHist&&!reshaping?1:0,feedback:.92},hs[this.hist]);
    this.hasHist=true; this.prevVP=VP; this.pRot=this.rotY; this.pLift=lift;
    pass(this.blit,{uS:{tex:hs[this.hist].tex}},out); },
  hud(){ const c=this.cycle; return this.vol?`${c.phase}${c.phase==='rest'&&this.autoT>0?` · next cast in ${Math.max(0,Math.ceil(((typeof state!=="undefined"&&state.burrow?.fx?.autoTime)??14)-this.autoT))} s`:''} · ${this.key.split('|').slice(0,2).join(' in ')}`:'casting the burrow…'; } };
