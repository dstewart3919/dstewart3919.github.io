/* =====================================================================
   Predator Engine · sky · the clouds drawn as an fBm raymarch (sky/pe_cloud_fbm.js): class CloudFbmSystem (CloudFbm). v220.
   Taken from the user's Cloud Systems app (dstewart3919/cloud-systems, technique 'fBm raymarch', src/js/techniques.js). It is a second way for the page's
   cloud engine (CloudSurf) to march its clouds, chosen with the setting cloudKind; the weather, the wind, the sky, the four-frame build-up, the ground
   shadow and the final pass are the same for both.
   How it differs from the weather march:
   shape    up to five octaves of noise are added to the coverage, the two big ones from rounded lumps so the heads look like cumulus (the app's: all smooth); it stops as soon as the octaves left cannot change the answer
   baked    where there may be cloud, and how far the nearest one is, come from two 3D textures of the weather tile (384 x 384 x 64), made when the coverage
      changes: a ray leaps through clear air by that distance. While they are being made (a few draws a frame) the weather march is shown
   light    five cheap reads of the baked weather toward the sun (big clouds shade themselves) and one density sample for the lumps, instead of six samples of the
      full cloud. The app's own light (one density sample alone: flat and very white) is the other choice of fbmLight
   The high thin layer (cirrus) is kept: six samples of the same field as before.
   Settings (Sky & light): cloudKind, fbmLight, fbmSteps, fbmSize. Command cloudkind. A line in the Report.
   ===================================================================== */
const GE_CLOUD_KINDS = ['Weather march', 'fBm raymarch (Cloud Systems)'];
const GE_CLOUD_LIGHT = ['Shaded by the clouds in front', 'One sample (as in Cloud Systems)'];
/* the big lumps' contrast and offset, sunlight, sky light, how strongly the weather holds the lumps together (gain, offset), size */
const GE_CF_LOOK = [1.5, -.12, 1, .45, 1.7, 1.45, 1.8];
const GE_CF_N = [384, 384, 64];
const GE_CF_OUT = `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3; uniform float uZ;`;
const GE_CF_4 = `void main(){ o0 = cell(uZ); o1 = cell(uZ + 1.); o2 = cell(uZ + 2.); o3 = cell(uZ + 3.); }`;
/* r = soft cloud profile (0 edge, 1 core), g = coverage */
const GE_CF_VOL = GE_CF_OUT + `
vec4 cell(float z){
  vec2 xz = gl_FragCoord.xy/384./WS; float h = BASE + (z + .5)/64.*(TOP - BASE), hf, C = lowC(xz, h, hf);
  if(C <= .01) return vec4(0.);
  return vec4(sat((baseShape(xz, h, 1.6) - 1. + C)*1.7)*CW(C), C, 0., 1.);
}
` + GE_CF_4;
/* distance to the nearest cloud (m / 5000), one axis at a time */
const GE_CF_SDF = GE_CF_OUT + `
uniform int uAxis; uniform highp sampler3D uVol, uSrc; uniform float uCell;
vec4 cell(float z){
  ivec3 p = ivec3(gl_FragCoord.xy, z), ax = uAxis == 0 ? ivec3(1,0,0) : uAxis == 1 ? ivec3(0,1,0) : ivec3(0,0,1);
  float m = 1., s = (uAxis == 2 ? uCell : 312.5)/5000.;
  for(int k=0;k<=40;k++){ float c = float(k)*s; if(c >= m) break;
    for(int g=-1;g<=1;g+=2){ ivec3 q = p + ax*k*g; if(q.z < 0 || q.z >= 64) continue; q.xy = (q.xy + 384) % 384;
      float d0 = uAxis == 0 ? (texelFetch(uVol, q, 0).r > .012 ? 0. : 1.) : texelFetch(uSrc, q, 0).r; m = min(m, sqrt(d0*d0 + c*c)); } }
  return vec4(m);
}
` + GE_CF_4;
const GE_CF_MAIN = `
uniform highp sampler3D uVol, uSdf; uniform vec4 uFq;   /* most steps, step per metre of distance, first step (m), size of the noise */
uniform vec4 uFb;   /* the lumps' contrast and offset; light: sun, sky */
uniform vec2 uFc;   /* how strongly the weather holds the lumps together */
uniform float uFl;   /* 1 = shaded by the baked weather too, 0 = one sample toward the sun, as in Cloud Systems */
float gPA; vec3 gRd; float gA;
#define PXL(t, m) max(log2((t)*gPA/(m)), 0.)
vec3 Q(float t){ float q = t*(2.*gA*gRd.y + t); return vec3(uCloudXZ.x + gRd.x*t, uAlt + q/(sqrt(gA*gA + q) + gA), uCloudXZ.y + gRd.z*t); }
/* stops once the octaves that are left cannot change a clamped result */
float fbm(vec3 p, float t, float lo, float hi){ float a = .5, s = 0.;
  for(int i=0;i<5;i++){ vec4 w = textureLod(uDet, p, PXL(t, 40./exp2(float(i)))); s += a*(uFl > .5 && i < 2 ? w.r*uFb.x + uFb.y : w.a);   /* the two big octaves from rounded lumps (r), the fine ones from smooth noise (a) */ if(i > 0 && (s + a < lo || s > hi)) break; p = p*2.02 + vec3(.17, .31, .09); a *= .5; }
  return s/.97; }
float dens(vec3 q, float t){
  float y = (q.y - BASE)/(TOP - BASE); if(y <= 0. || y >= 1.) return 0.;
  vec2 v = textureLod(uVol, vec3(q.xz*WS, y), 0.).rg*sat((q.y - BASE)/70.);
  float C = v.g*.75 + v.r*.45; if(C <= .02) return 0.;
  const float g = 1.25; float b = uFl > .5 ? C*uFc.x - uFc.y : C*1.15 - 1.12;
  return sat((b + fbm(q*uFq.w/5200. + vec3(uTime*.0006, -uTime*.001, 0.), t, -b/g*.97 - 1e-4, (.3125 - b)/g*.97 + 1e-4)*g)*3.2); }
/* how much cloud lies toward the sun, from the baked weather: five reads, farther and farther apart */
float sunTau(vec3 q, float j){ float s = 420., ds = 300., tau = 0.; for(int i=0;i<4;i++){ vec3 p = q + uSun*(s + ds*(.35 + .5*j)); float y = (p.y - BASE)/(TOP - BASE); if(y >= 1.) break; tau += textureLod(uVol, vec3(p.xz*WS, y), 0.).r*sat((p.y - BASE)/70.)*ds; s += ds; ds *= 2.35; } return tau*SIGMA; }
void main(){
  gRd = normalize(uFwd + (vUv.x*2.-1.)*uTan.x*uRight + (vUv.y*2.-1.)*uTan.y*uUp); gA = RGM + uAlt; gPA = uFl > .5 ? max(uPxA*1.7, .0012) : clamp(uPxC, .0012, .006);   /* no finer noise than the cloud picture can hold: it came out as grain */
  float mu = gRd.y, sxz = length(gRd.xz), g1, g2, tEnd = 300000.; bool gnd = false;
  if(sphRoots(gA, mu, sxz, RGM, g1, g2) && g1 > 0.){ tEnd = min(g1, tEnd); gnd = true; }
  vec2 sA, sB; bool hA = shell(gA, mu, sxz, BASE, TOP, sA), hB = shell(gA, mu, sxz, HI0, HI1, sB);
  sA.y = min(sA.y, tEnd); sB.y = min(sB.y, tEnd); hA = hA && sA.y > sA.x; hB = hB && sB.y > sB.x;
  vec3 L = vec3(0.); float T = 1., dS = 0., wS = 0.;
  vec3 amb = vec3(0.);
  if(hA || hB){ float al = uAlt*1e-3;
    amb = (skyLUT(uSky, vec3(0.,1.,0.), al, uSun) + skyLUT(uSky, normalize(vec3(uSun.x,.5,uSun.z) + 1e-4), al, uSun)*.6 + skyLUT(uSky, normalize(vec3(-uSun.x,.5,-uSun.z) + 1e-4), al, uSun)*.8)*uLightI/2.4*3.1;
    amb = mix(amb, vec3(dot(amb, vec3(.21,.72,.07))), .35); }
  float jit = ign(gl_FragCoord.xy + 5.588238*mod(uJit.y, 64.));
  float jl = ign(gl_FragCoord.yx + 31. + 5.588238*mod(uJit.y, 64.)), ph[4]; { float c = dot(gRd, uSun), k = 1.; for(int o=0;o<4;o++){ ph[o] = mix(hg(c, -.28*k), hg(c, .82*k), .62); k *= .5; } }
  if(hA){ float t = sA.x;
    for(int i=0;i<150;i++){ if(float(i) >= uFq.x || t >= sA.y) break;
      float dt = max(uFq.z, t*uFq.y)*(1. + float(i)*.01), ts = t + jit*dt; vec3 q = Q(ts);
      float sd = textureLod(uSdf, vec3(q.xz*WS, (q.y - BASE)/(TOP - BASE)), 0.).r*5000. - 580.;
      if(sd > dt){ t = ts + sd; continue; }
      float d = dens(q, ts);
      if(d > .002){ float sg = d*SIGMA, a = 1. - exp(-sg*dt), w = T*a;
        /* lit where this step's light comes from on average, not somewhere in the step */
        q = Q(t + clamp(1./sg - dt*(1. - a)/max(a, 1e-4), 0., dt));
        vec3 sun = transLUT(uTrans, q.y*1e-3, uSun.y)*uLightI, c;
        if(uFl > .5){   /* the lumps close by from the cloud itself (two samples), what lies farther toward the sun from the baked weather */
          float tau = (dens(q + uSun*mix(35., 75., jl), ts)*110. + dens(q + uSun*mix(170., 330., jl), ts)*310.)*SIGMA + sunTau(q, jl), li = 0., a1 = 1., b1 = 1.;
          for(int o=0;o<4;o++){ li += b1*ph[o]*exp(-tau*a1); a1 *= .45; b1 *= .56; }
          float up = (q.y + 260. - BASE)/(TOP - BASE), ao = up >= 1. ? 1. : sat(1.15 - textureLod(uVol, vec3(q.xz*WS, up), 0.).r);
          c = sun*(li + .05/(1. + .11*tau))*2.6*uFb.z + amb*uFb.w*mix(.3, 1., ao)*mix(1., .7, d) + vec3(dot(sun, vec3(.21,.72,.07)))*max(uSun.y, 0.)*.03; }
        else { float df = sat((d - dens(q + uSun*170., ts))*1.5 + .12); c = sun*(.09 + .5*df) + amb*mix(1., .5, d); }
        L += w*c; dS += w*ts; wS += w; T *= 1. - a; if(T < .012){ L += T*c; T = 0.; break; } t += dt; }
      else t += dt*1.6; } }
  /* the high thin layer, in front of or behind the rest */
  if(hB && (T > .01 || sB.x < sA.x)){ float cs = dot(gRd, uSun), ph = 0., b = 1., k = 1.; for(int o=0;o<4;o++){ ph += b*mix(hg(cs, -.28*k), hg(cs, .82*k), .62); k *= .5; b *= .56; }
    float od = 0., dt = (sB.y - sB.x)/6.; for(int i=0;i<6;i++){ vec3 q = Q(sB.x + (float(i) + jit)*dt); float C = highC(q.xz, q.y); if(C > .01) od += densAt(C, q.xz, q.y, 0., true, 1., sB.x)*SIGMA*dt; }
    if(od > .0005){ float a = 1. - exp(-od), tm = .5*(sB.x + sB.y); vec3 c = (transLUT(uTrans, HI0*1e-3, uSun.y)*uLightI*ph*2.6 + amb)*a;
      if(sB.x < sA.x || !hA){ L = c + L*(1. - a); dS = a*tm + dS*(1. - a); wS = a + wS*(1. - a); } else { L += T*c; dS += T*a*tm; wS += T*a; } T *= 1. - a; } }
  float dep = wS > 1e-4 ? dS/wS : 90000.;
  if(T < .9995){   /* the air in front of it */
    float tA; if(gnd) tA = g1; else { sphRoots(gA, mu, sxz, RGM + 60000., g1, g2); tA = max(g2, 1.); }
    vec3 of = vec3(0.), od = vec3(0.); for(int i=0;i<6;i++){ of += airExt(Q(tA*(float(i) + .5)/6.).y); od += airExt(Q(dep*(float(i) + .5)/6.).y); }
    vec3 K = skyLUT(uSky, gRd, uAlt*1e-3, uSun)*uLightI/max(1. - exp(-of*tA/6.), vec3(1e-4)), Ta = exp(-od*dep/6.);
    float camAir = uAlt < TOP ? mix(.22, 1., colShadow(uCloudXZ, uAlt, uSun.y)) : 1.;
    L = L*Ta + K*(1. - Ta)*(1. - T)*camAir; }
  oCol = vec4(L, T); oDep = vec4(dep*1e-3, 0., 0., 1.);
}`;
class CloudFbmSystem extends PESystem {
  static key = 'cloudFbm';
  static needs = ['core'];
  static uses = ['commands'];
  constructor() {
    super('sky.cloudFbm', { label: 'Clouds as an fBm raymarch (from Cloud Systems)', file: 'sky/pe_cloud_fbm.js', groups: ['Sky & light'] });
    this.p = null;
    this.vol = null;
    this.key = '';
    this.job = 0;
    this.ready = false;
    this.failed = '';
    this.shown = false;
  }
  isOn(P) {
    return P.cloudKind === GE_CLOUD_KINDS[1];
  }
  init(R) {
    this.R = R;
    const S = this;
    if (typeof CloudSurf === 'undefined')
      return;
    const v0 = CloudSurf.variant, r0 = CloudSurf.render;
    let opt = null;
    CloudSurf.render = function (cam, o) {
      opt = o;
      S.shown = false;
      return r0.call(this, cam, o);
    };
    /* the cloud engine asks for its programs here, once a frame: the march is swapped, the rest is its own */
    CloudSurf.variant = function (layers, half) {
      const V = v0.call(this, layers, half), P = state.game_engine && state.game_engine.fx;
      if (!opt || !P || !S.isOn(P) || layers || S.failed || !S.step(this, V, opt, P))
        return V;
      if (!S.V || S.V.of !== V) {
        S.V = Object.assign(Object.create(V), { of: V, PCloud: S.p.march });
      }
      S.shown = true;
      return S.V;
    };
    if (R.commands)
      R.commands.on('cloudkind', m => {
        const i = m === undefined || m === '' ? -1 : GE_CLOUD_KINDS.findIndex(k => k.toLowerCase().startsWith(String(m).toLowerCase()));
        if (i >= 0)
          GE.set({ cloudKind: GE_CLOUD_KINDS[i] });
        return this.line();
      }, 'cloudkind [weather|fbm]: how the clouds are marched');
  }
  programs(C) {
    if (this.p)
      return this.p;
    try {
      const src = CS_GLSL(1, false), s = src.FS_CLOUD0(128), i = s.indexOf('uniform float uChk;'), k = src.FS_SKIP00, j = k.search(/out vec4 o;\s*void main\(\)/);
      if (i < 0 || j < 0)
        throw new Error('the cloud engine\'s shader has changed');
      const own = k.slice(0, j);
      this.p = { march: C.prog(s.slice(0, i) + GE_CF_MAIN), vol: C.prog(own + GE_CF_VOL), sdf: C.prog(src.HEAD + GE_CF_SDF) };
    }
    catch (e) {
      this.failed = String(e && e.message || e).slice(0, 300);
      console.error('cloud fBm:', this.failed);
    }
    return this.p;
  }
  /* a 3D texture drawn four layers at a time */
  layered(fmt) {
    const [w, h, d] = GE_CF_N, t = gl.createTexture(), f = [];
    gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texStorage3D(gl.TEXTURE_3D, 1, fmt, w, h, d);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_3D, k, v);
    for (let z = 0; z < d; z += 4) {
      const b = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, b);
      for (let i = 0; i < 4; i++)
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t, 0, z + i);
      gl.drawBuffers([0, 1, 2, 3].map(i => gl.COLOR_ATTACHMENT0 + i));
      f.push(b);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f };
  }
  /* the weather tile's two textures, a few draws a frame; true once they are there. Also this frame's numbers for the march */
  step(C, V, o, P) {
    if (!this.programs(C))
      return false;
    const base = o.base || 1400, top = o.top || 9400, key = [o.cov, base, top, C.KK.join()].join('|');
    if (key !== this.key) {
      this.key = key;
      this.job = 0;
      this.ready = false;
    }
    gl.bindVertexArray(emptyVAO);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    if (!this.ready) {
      if (!this.vol)
        this.vol = { v: this.layered(gl.RG8), s: this.layered(gl.R8), t: null };
      if (!this.vol.t)
        this.vol.t = this.layered(gl.R8);
      const M = this.vol, p = this.p, draw = (q, dst, l) => {
        gl.viewport(0, 0, GE_CF_N[0], GE_CF_N[1]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f[l]);
        gl.uniform1f(q.u.uZ, l * 4);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      for (let n = this.job < 16 ? 2 : 1; n > 0 && this.job < 64; n--) {
        const k = this.job++;
        if (k < 16) {
          C.use(p.vol);
          gl.uniform1f(p.vol.u.uCov, o.cov);
          gl.uniform1fv(p.vol.u.uK, C.KK);
          C.extras(p.vol, o);
          C.bind(p.vol, 'uWeather', C.tWeather);
          C.bind(p.vol, 'uShape', C.tShape, gl.TEXTURE_3D);
          C.bind(p.vol, 'uDetail', C.tDetail, gl.TEXTURE_3D);
          C.bind(p.vol, 'uDet', C.tDet, gl.TEXTURE_3D);
          draw(p.vol, M.v, k);
        }
        else {
          const ax = (k - 16) >> 4;
          C.use(p.sdf);
          C.bind(p.sdf, 'uVol', M.v.t, gl.TEXTURE_3D);
          C.bind(p.sdf, 'uSrc', ax === 1 ? M.s.t : M.t.t, gl.TEXTURE_3D);
          gl.uniform1i(p.sdf.u.uAxis, ax);
          gl.uniform1f(p.sdf.u.uCell, (top - base) / 64);
          draw(p.sdf, ax === 1 ? M.t : M.s, (k - 16) & 15);
        }
      }
      if (this.job < 64)
        return false;
      gl.deleteTexture(M.t.t); /* only needed on the way (9 MB) */
      M.t.f.forEach(f => gl.deleteFramebuffer(f));
      M.t = null;
      this.ready = true;
      C.reset = 1;
    }
    /* units 14 and 15 are above the ones the cloud engine hands out in a pass */
    const q = Math.max(0, Math.min(1, (o.qv || 0) / 2)), m = this.p.march, st = P.fbmSteps ?? 1;
    const B = this.B || GE_CF_LOOK;
    C.use(m);
    gl.uniform4f(m.u.uFq, Math.min(150, (70 + 80 * q) * st), (.0215 - .0095 * q) / st, (100 - 40 * q) / st, 1 / ((P.fbmSize ?? 1) * (P.fbmLight === GE_CLOUD_LIGHT[1] ? 1 : B[6])));
    gl.uniform1f(m.u.uFl, P.fbmLight === GE_CLOUD_LIGHT[1] ? 0 : 1);
    gl.uniform4f(m.u.uFb, B[0], B[1], B[2], B[3]);
    gl.uniform2f(m.u.uFc, B[4], B[5]);
    gl.uniform1i(m.u.uVol, 14);
    gl.uniform1i(m.u.uSdf, 15);
    gl.activeTexture(gl.TEXTURE14);
    gl.bindTexture(gl.TEXTURE_3D, this.vol.v.t);
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_3D, this.vol.s.t);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }
  line() {
    const P = state.game_engine.fx;
    return `clouds: ${P.cloudKind || GE_CLOUD_KINDS[0]}${this.isOn(P) ? this.failed ? ' · FAILED ' + this.failed : this.ready ? '' : ' · making its weather textures ' + this.job + '/64' : ''}`;
  }
}
Object.assign(GameEngine.schema['Sky & light'] || (GameEngine.schema['Sky & light'] = {}), {
  cloudKind: { v: GE_CLOUD_KINDS[0], options: GE_CLOUD_KINDS, label: 'Clouds: how they are drawn', when: P => P.sky === GE_SKY[0] },
  fbmLight: { v: GE_CLOUD_LIGHT[0], options: GE_CLOUD_LIGHT, label: 'fBm clouds: light', when: P => P.cloudKind === GE_CLOUD_KINDS[1] },
  fbmSteps: { v: 1, min: .3, max: 2, step: .05, label: 'fBm clouds: steps (\u00d7)', when: P => P.cloudKind === GE_CLOUD_KINDS[1] },
  fbmSize: { v: 1, min: .3, max: 3, step: .05, label: 'fBm clouds: size of the lumps (\u00d7)', when: P => P.cloudKind === GE_CLOUD_KINDS[1] }
});
Predator.auto(CloudFbmSystem, 'CloudFbm');
