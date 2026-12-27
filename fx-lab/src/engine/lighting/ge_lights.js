/* =====================================================================
   Game Engine · lights: sun light shafts, the player's spot lights, and the atmospheric sky.
   - Light shafts: two ways, from the library's examples.
     Screen-space (Light Shafts, GPU Gems 3 ch.13): the sky around the sun is blurred toward the sun's place on screen, so land, trees and clouds in front of it cut rays.
     Volumetric (after NVIDIA Volumetric Lighting): each pixel marches its view ray through the air and asks the sun's shadow cascades whether each step is lit,
     so shafts show through the canopy from any angle, not only when the sun is in view.
   - Spot lights (Volumetric Spotlight example): the player carries one in third and first person, three kinds, cycled with the Light button or the L key:
     Flashlight (lights surfaces only), Volumetric beam (Henyey-Greenstein scattering in drifting dust), Gobo projector (a pattern cut into the beam and the ground).
   - Atmospheric sky (Atmospheric Sky, GPU Gems 2 ch.16): Rayleigh + Mie single scattering. A small sky-view table (128 x 64, by height above the horizon and angle
   from the sun) is computed when the sun moves, and the sky cube is painted from it, so reflections, fog and the background all use the same sky.
   The shafts and spot volume are drawn at half resolution into one texture and added over the scene. Everything here costs nothing when switched off.
   ===================================================================== */
class LightingSystem extends PESystem {
  static key = 'lighting';
  static needs = ['gui', 'player', 'entities', 'frame'];
  static uses = ['shaftMedium']; /* asked for when they are there */
  constructor() {
    super('lighting', { label: 'Lighting and shadows', file: 'lighting/ge_lights.js', groups: ['Shadows', 'Light shafts and spot lights'] });
    this._pm66 = null;
    this.envSig = null;
    this.lx = null;
    this.lxOn = null;
    this.lxPx = null;
    this.prof = null;
    this.spotVol = null;
  }
  isOn(P) {
    return P.onShadows !== false;
  }
  /* the engine's old names go on working: they read and call through to this system */
  init(R) {
    this.R = R;
    this.G = R.engine;
    Predator.expose(this.G, this, { "_pm66": "_pm66", "envSig": "envSig", "lx": "lx", "lxOn": "lxOn", "lxPx": "lxPx", "prof": "prof", "spotVol": "spotVol" }, { "lightsInit": "lightsInit", "spotU": "spotU", "obShaftU": "obShaftU", "pmGq": "pmGq", "pmBegin": "pmBegin", "pmClose": "pmClose", "pmPoll": "pmPoll", "pm0": "pm0", "pmSync": "pmSync", "pm": "pm", "pmEnd": "pmEnd", "profStart": "profStart", "spotNext": "spotNext", "spotLabel": "spotLabel", "lightsDraw": "lightsDraw", "lxU": "lxU", "atmSky": "atmSky" });
  }
  lightsInit() {
    if (this.lx)
      return this.lx;
    const LX = {};
    /* half-resolution pass: sun shafts (either way) plus the spot light's beam, already exposed, added over the scene afterwards */
    LX.vol = geProgram(GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o; ${GE_COMMON} uniform vec3 uRo,uF,uR,uU; vec3 rayDir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(uAspect,1.); return normalize(uF*uZoom+q.x*uR+q.y*uU); }
      uniform sampler2D uScene; uniform vec4 uSh,uSun2,uSpV,uOb; uniform float uG; uniform vec2 uJit;
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      /* one shadow tap per step (the cascades' own 2x2 filter): the march averages many steps, so the 9-tap soft filter surfaces use is not needed here */
      float sh1(vec3 p,vec2 jo){ if(uNC<=0) return 1.; float vd=dot(p-uEye,uCamF); int ci=-1; for(int i=0;i<4;i++){ if(i>=uNC) break; if(vd<uSplit[i]){ ci=i; break; } } if(ci<0) return 1.;
        mat4 M=ci==0?uC0:ci==1?uC1:ci==2?uC2:uC3; vec4 l=M*vec4(p,1.); vec3 q=l.xyz/l.w*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.;
        vec2 off=vec2(float(ci%2),float(ci/2))*.5; return texture(uShadow,vec3(clamp(q.xy*.5+off+jo,off+.0005,off+.4995),q.z-.0015)); }   /* jo: a small turning offset per step, so coarse shadow texels do not show as stair steps */
      float hgN(float c,float g){ return (1.-g*g)/pow(max(1.+g*g-2.*g*c,1e-4),1.5); }   /* Henyey-Greenstein, 1 when g = 0 */
      ${typeof GE_SHM_GLSL !== 'undefined' ? GE_SHM_GLSL : ''}   /* fog-tied and under-water shafts (lighting/ge_shaftmedium.js) */
      void main(){ vec3 rd=rayDir(vUv); float D=texelFetch(uScene,ivec2(vUv*vec2(textureSize(uScene,0))),0).a, j=ign(gl_FragCoord.xy+uJit); vec3 acc=vec3(0.);
        if(uSh.x>1.5){   /* volumetric: march the view ray through the sun's shadow cascades */
#ifdef GE_SHMED
          if(shmUnder()) acc+=shmWater(rd,D,j); else if(uShM.x>0.) acc+=shmFog(rd,D,j); else {
#endif
          float tE=min(D,uSh.w), n=uSh.z, dt=tE/n, t=dt*j, s=0., tr=1., ext=uSh.y*.004, c0=geCloudSh(uEye+rd*min(tE,30.)), c1=geCloudSh(uEye+rd*tE);   /* cloud shadow changes slowly: read twice, blend between */
          float dq=exp(-(uEye.y+rd.y*t)/max(uFogH,60.)), kq=exp(-rd.y*dt/max(uFogH,60.)), fa=exp(-t/(uSh.w*.6)), kf=exp(-dt/(uSh.w*.6)); vec2 rj=vec2(cos(j*6.2832),sin(j*6.2832)); for(int i=0;i<32;i++){ if(float(i)>=n) break; vec3 p=uEye+rd*t;
            float den=min(dq,1.); s+=sh1(p,rj*(1.6/2048.))*mix(c0,c1,t/tE)*den*tr*(t<12.?smoothstep(0.,12.,t):1.)*fa*dt; dq*=kq; fa*=kf; rj=mat2(-.73739,.67546,-.67546,-.73739)*rj;   /* rays thin out: the air dims what lies beyond it, far air counts less, and none right at the lens */
            { float x=den*ext*dt; tr*=1.-x*(1.-.5*x); } t+=dt; }
          vec3 ins=uSunC*s*hgN(dot(rd,uSunL),uG)*uSh.y*.0006*max(uSunL.y*4.,0.)/(1.+max(uSunL.y*4.,0.)); acc+=ins/(1.+dot(ins,vec3(.3,.6,.1))*.8);
#ifdef GE_SHMED
          }
#endif
          }   /* soft roll-off: looking into the sun the rays glow instead of burning out */
        else if(uSh.x>.5&&uSun2.z>0.){   /* screen-space (GPU Gems 3 ch.13): sky near the sun, blurred toward it; anything in front of the sun cuts the rays */
          vec2 st=(uSun2.xy-vUv)/uSh.z, uv=vUv+st*j; float il=1., s=0.;
          for(int i=0;i<48;i++){ if(float(i)>=uSh.z) break; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) break; float sky=step(5.5e4,texture(uScene,uv).a);
            vec2 dd=(uv-uSun2.xy)*vec2(uAspect,1.); s+=sky*il*exp(-dot(dd,dd)/(uSun2.w*uSun2.w)); il*=.96; uv+=st; }
          acc+=uSunC*s/uSh.z*uSh.y*uSun2.z*.35; }
        if(uSpV.x>.5&&uSpP.w>.5){   /* the spot light's beam: scattering in dusty air, only inside the cone and through its pattern */
          float tE=min(D,uSpV.w), dt=tE/24., t=dt*j; vec3 s=vec3(0.);
          for(int i=0;i<24;i++){ vec3 p=uEye+rd*t, d=uSpP.xyz-p; float dl=length(d); vec3 L=d/dl; float sp=smoothstep(uSpD.w,uSpD.w+uSpK.x,dot(-L,uSpD.xyz));
            if(sp>0.){ float den=max(1.+uSpV.z*(spN(p.xz*.9+vec2(uSpK.z*.7,p.y*.6))+spN(p.zy*2.1-vec2(0.,uSpK.z))-1.)*1.6,0.); s+=vec3(sp*geGobo(-L)*den*hgN(dot(rd,L),.45)/(dl*dl+1.)*geSpotSh(p,1))*dt; }   /* the beam is shadowed too: shafts through leaves and past trunks */
            t+=dt; }
          acc+=uSpC*s*uSpV.y; }
        vec3 oa=vec3(0.); if(uOb.z>0.){ vec2 st=(uOb.xy-vUv)*uOb.w/24., uv=vUv+st*j; float il=1.;   /* light streaming out of a glowing effect object: its bright gaps blurred away from its centre (as in the Volumetric Light example) */
          for(int i=0;i<24;i++){ oa+=max(texture(uScene,uv).rgb-vec3(1.6),0.)*il; il*=.93; uv+=st; } oa*=uOb.z/24.; }
        o=vec4(acc*uExp+oa,min(D,6e4)); }`); /* alpha: this pixel's distance, so the final pass can upsample without bleeding across edges */
    /* a 4x4-tap blur at quarter size (cheap: 1/16 of the pixels), weighted by distance so edges stay put: it turns the march's sampling noise into smooth light */
    LX.blur = geProgram(`#version 300 es
      precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uL; uniform vec2 uPx;
      void main(){ vec4 c=texture(uL,vUv); float dc=max(c.a,.1), ws=0.; vec3 s=vec3(0.);
        for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec4 q=texture(uL,vUv+(vec2(x,y)-1.5)*uPx*1.5); float w=1./(.03+abs(q.a-dc)/dc); s+=q.rgb*w; ws+=w; }
        o=vec4(s/ws,c.a); }`);
    /* the atmospheric sky (Atmospheric Sky example): Nishita single scattering through a spherical atmosphere */
    const NISH = `const float Re=6360e3,Ra=6420e3,Hr=7994.,Hm=1200.,PI=3.14159265; uniform vec3 uSunA; uniform vec4 uAt; vec3 BR; float BM;
      vec2 rs(vec3 ro,vec3 rd,float r){ float b=dot(ro,rd), c=dot(ro,ro)-r*r, d=b*b-c; if(d<0.) return vec2(-1.); d=sqrt(d); return vec2(-b-d,-b+d); }
      vec3 trans(vec3 p,vec3 d){ float tl=rs(p,d,Ra).y, sl=tl/8., r=0., m=0.; for(int j=0;j<8;j++){ vec3 q=p+d*(sl*(float(j)+.5)); float h=length(q)-Re; if(h<0.) return vec3(0.); r+=exp(-h/Hr)*sl; m+=exp(-h/Hm)*sl; }
        return exp(-(BR*r+BM*1.1*m)); }
      void coef(){ BR=vec3(5.8e-6,13.5e-6,33.1e-6)*uAt.x; BM=21e-6*uAt.y; }`;
    LX.lut = geProgram(`#version 300 es
      precision highp float; in vec2 vUv; out vec4 o; ${NISH}
      void main(){ coef(); float az=vUv.x*PI, s=vUv.y*2.-1., el=sign(s)*s*s*PI*.5; vec3 rd=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)), ro=vec3(0.,Re+2.,0.);
        float tmax=rs(ro,rd,Ra).y; vec2 g=rs(ro,rd,Re); if(g.x>0.) tmax=g.x; float sl=tmax/16., oR=0., oM=0.; vec3 sR=vec3(0.), sM=vec3(0.);
        for(int i=0;i<16;i++){ vec3 p=ro+rd*(sl*(float(i)+.5)); float h=length(p)-Re, hr=exp(-h/Hr)*sl, hm=exp(-h/Hm)*sl; oR+=hr; oM+=hm; vec3 at=exp(-(BR*oR+BM*1.1*oM))*trans(p,uSunA); sR+=at*hr; sM+=at*hm; }
        float mu=dot(rd,uSunA), g2=uAt.z*uAt.z, pR=3./(16.*PI)*(1.+mu*mu), pM=3./(8.*PI)*((1.-g2)*(1.+mu*mu))/((2.+g2)*pow(1.+g2-2.*uAt.z*mu,1.5));
        o=vec4(uAt.w*(sR*BR*pR+sM*BM*pM),1.); }`);
    LX.gen = geProgram(`#version 300 es
      precision highp float; in vec2 vUv; out vec4 o; ${FXR.glsl.cam} ${NISH} uniform sampler2D uLut; uniform vec3 uSunL,uGnd;
      vec3 lut(vec3 d){ float el=asin(clamp(d.y,-1.,1.)), s=sqrt(abs(el)/(PI*.5))*sign(el); vec2 a=normalize(vec2(d.x,d.z)+1e-6), b=normalize(uSunL.xz+1e-6);
        return texture(uLut,vec2(acos(clamp(dot(a,b),-1.,1.))/PI,s*.5+.5)).rgb; }
      void main(){ coef(); vec3 rd=rayDir(vUv), c; if(rd.y<0.){ vec3 hz=lut(normalize(vec3(rd.x,.01,rd.z))); c=uGnd*(hz*.8+trans(vec3(0.,Re+2.,0.),uSunA)*max(uSunL.y,0.)*uAt.w*.004); c=mix(c,hz,exp(rd.y*30.)); }
        else { c=lut(rd); float sd=dot(rd,uSunL); c+=smoothstep(.99985,.99993,sd)*trans(vec3(0.,Re+2.,0.),uSunA)*uAt.w*5.;   /* the sun's disc, bright enough to bloom */
          if(uSunL.y<.08){ vec3 q=floor(rd*350.); c+=step(.9986,fract(sin(dot(q,vec3(12.99,78.23,37.71)))*43758.5))*smoothstep(.06,-.12,uSunL.y)*vec3(.9,.95,1.); } }   /* stars at twilight */
        o=vec4(c,1.); }`);
    LX.lutT = fbo(128, 64);
    return this.lx = LX;
  }
  /* the spot light the player carries: where it is and where it points, by camera mode */
  spotU(P) {
    if (!this._pm66) {
      this._pm66 = 1;
      try {
        if (!localStorage.getItem('ge_perf_v66')) {
          localStorage.setItem('ge_perf_v66', '1');
          P.perfTarget = Math.min(P.perfTarget, 25);
        }
      }
      catch (e) { }
    } /* once: the new frame-rate floor */
    if (this.R.gui.spotBtn && this.R.gui.spotBtn.textContent !== this.spotLabel(P))
      this.R.gui.spotBtn.textContent = this.spotLabel(P);
    const Y = this.R.player.ply, m = GE_SPOTS.indexOf(P.spot);
    if (m < 1 || !Y || !Y.on || Y.fly)
      return { uSpP: [0, 0, 0, 0] };
    const fp = Y.fp, el = fp ? Y.fpPitch - .04 : Math.max(-.6, Math.min(.5, .42 - Y.pitch * .75)) - .28, ce = Math.cos(el), dir = [-Math.sin(Y.yaw) * ce, Math.sin(el), -Math.cos(Y.yaw) * ce], rt = [Math.cos(Y.yaw), 0, -Math.sin(Y.yaw)], H = typeof GP_HALF !== 'undefined' ? GP_HALF : .48, R = typeof GP_R !== 'undefined' ? GP_R : .35, p = Y.pos, up = fp ? H + R * .35 - .22 : H * .7, sd = fp ? .28 : .38, fw = fp ? .15 : .45, pos = [p[0] + rt[0] * sd + dir[0] * fw, p[1] + up + dir[1] * fw, p[2] + rt[2] * sd + dir[2] * fw], K = [[20, .35, '#ffe6c4'], [15, .22, '#fff0d8'], [22, .05, '#fffaf0']][m - 1], ang = K[0] * (P.spotAngle ?? 1) * Math.PI / 180, c = hex2lin(K[2]), pw = P.spotPower ?? 80, t = (this.R.core.time || 0);
    this.spotVol = m > 1 ? [1, (P.spotFog ?? .5) * .05 * (m === 3 ? .8 : 1), P.spotDust ?? .7, P.spotRange ?? 45] : [0, 0, 0, 0];
    return { uSpP: [...pos, 1], uSpD: [...dir, Math.cos(ang)], uSpK: [(1 - Math.cos(ang)) * K[1], m === 3 ? 1 + Math.max(0, GE_GOBOS.indexOf(P.gobo)) : 0, t * (P.goboSpin ?? .4), Math.tan(ang)], uSpC: [c[0] * pw, c[1] * pw, c[2] * pw] };
  }
  /* screen place, strength and length of the light shafts from an effect object that asks for them (shafts:true in GE_ORBFX) */
  obShaftU(P, eye, cam, zoom, aspect) {
    const o = this.R.entities.orb, E = typeof GE_ORBFX !== 'undefined' && GE_ORBFX.find(e => e.name === P.orbFx);
    if (!o || !E || !E.shafts || P.onEffect === false)
      return [0, 0, 0, 0]; /* v139: the Effect object switch turns its light shafts off too */
    const d = V3.sub(o.c, eye), z = V3.dot(d, cam.f);
    if (z < 1)
      return [0, 0, 0, 0];
    return [V3.dot(d, cam.r) / aspect / z * zoom * .5 + .5, V3.dot(d, cam.u) / z * zoom * .5 + .5, P.vlShaft ?? .45, P.vlLen ?? .7];
  }
  /* timing each pass on the device itself (iPhone browsers have no GPU timer queries): while on, each mark waits for the GPU to finish (a 1-pixel read) and
     books the time since the last mark to its pass. It slows those frames, so it runs for 30 frames when asked, then shows the averages in the read-out. */
  /* GPU timers (EXT_disjoint_timer_query_webgl2), where the browser has them: each pass gets its own query, read a few frames later, so the profile no longer
     stalls the GPU after every pass. Without them, each pass is timed by waiting for the GPU (pmSync). */
  pmGq(f) {
    const Q = this.prof && this.prof.gq;
    if (!Q)
      return;
    try {
      f(Q);
    }
    catch (e) {
      this.prof.gq = null;
    }
  }
  pmBegin(Q) {
    const q = gl.createQuery();
    gl.beginQuery(Q.ext.TIME_ELAPSED_EXT, q);
    Q.open = q;
  }
  pmClose(Q, lab) {
    if (!Q.open)
      return;
    gl.endQuery(Q.ext.TIME_ELAPSED_EXT);
    Q.pend.push({ q: Q.open, lab });
    Q.open = null;
  }
  pmPoll(Q) {
    const dis = gl.getParameter(Q.ext.GPU_DISJOINT_EXT);
    while (Q.pend.length) {
      const p = Q.pend[0];
      if (!gl.getQueryParameter(p.q, gl.QUERY_RESULT_AVAILABLE))
        break;
      Q.pend.shift();
      if (!dis) {
        Q.acc[p.lab] = (Q.acc[p.lab] || 0) + gl.getQueryParameter(p.q, gl.QUERY_RESULT) / 1e6;
        Q.n[p.lab] = (Q.n[p.lab] || 0) + 1;
      }
      gl.deleteQuery(p.q);
    }
  }
  pm0() {
    const R = this.prof;
    if (!R || !R.on)
      return;
    if (R.gq) {
      this.pmGq(Q => {
        if (!Q.drain)
          this.pmBegin(Q);
      });
      if (R.gq) {
        R.t0 = performance.now();
        return;
      }
    }
    this.pmSync();
    R.t0 = performance.now();
  }
  pmSync() {
    const R = this.prof, fb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, R.px || (R.px = new Uint8Array(4)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  }
  pm(lab) {
    const R = this.prof;
    if (!R || !R.on || R.t0 == null)
      return;
    if (R.gq) {
      this.pmGq(Q => {
        if (!Q.drain) {
          this.pmClose(Q, lab);
          this.pmBegin(Q);
        }
      });
      if (R.gq) {
        const now = performance.now();
        R.acc[lab] = (R.acc[lab] || 0) + now - R.t0;
        R.t0 = now;
        return;
      }
    }
    this.pmSync();
    const now = performance.now();
    R.acc[lab] = (R.acc[lab] || 0) + now - R.t0;
    R.t0 = now;
  }
  pmEnd() {
    const R = this.prof;
    if (!R || !R.on)
      return;
    if (R.gq) {
      let done = false;
      this.pmGq(Q => {
        this.pmClose(Q, 'frame end');
        this.pmPoll(Q);
        if (!Q.drain) {
          R.f = (R.f || 0) + 1;
          if (R.f >= 30)
            Q.drain = 1;
          return;
        }
        Q.drain++;
        if (Q.pend.length && Q.drain < 90)
          return;
        const E = Object.entries(Q.acc).filter(([k]) => k !== 'frame end').map(([k, v]) => [k, v / (Q.n[k] || 1)]), tot = E.reduce((a, b) => a + b[1], 0);
        R.on = false;
        R.n = R.f;
        R.res = E.map(([k, v]) => k + ' ' + v.toFixed(2)).join(' \u00b7 ') + ' \u00b7 total ' + tot.toFixed(2) + ' \u00b7 gpu timers 1';
        done = true;
      });
      if (R.gq || done)
        return;
    }
    R.f = (R.f || 0) + 1;
    if (R.f >= 30) {
      R.on = false;
      R.n = R.f;
      const E = Object.entries(R.acc).map(([k, v]) => [k, v / R.f]), tot = E.reduce((a, b) => a + b[1], 0);
      R.res = E.map(([k, v]) => k + ' ' + v.toFixed(1)).join(' \u00b7 ') + ' \u00b7 total ' + tot.toFixed(1);
    }
  }
  profStart() {
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.prof = { on: true, f: 0, acc: {}, res: this.prof && this.prof.res || '', gq: ext ? { ext, open: null, pend: [], acc: {}, n: {}, drain: 0 } : null };
  }
  spotNext(P) {
    P.spot = GE_SPOTS[(GE_SPOTS.indexOf(P.spot) + 1) % GE_SPOTS.length];
    if (this.R.gui.spotBtn)
      this.R.gui.spotBtn.textContent = this.spotLabel(P);
    return P.spot;
  }
  spotLabel(P) {
    return ['Light', 'Torch', 'Beam', 'Gobo'][Math.max(0, GE_SPOTS.indexOf(P.spot))];
  }
  /* shafts and the spot's beam at half resolution, added over the finished scene (its alpha, the distance, is left alone) */
  lightsDraw(P, U, eye, cam, zoom, aspect, w, h) {
    this.lxOn = 0;
    const ob = this.obShaftU(P, eye, cam, zoom, aspect), L0 = this.R.frame.sunL || [0, 1, 0], sm = L0[1] > -.02 ? GE_SHAFTS.indexOf(P.shafts) : 0, sv = this.spotVol || [0, 0, 0, 0], spOn = U.uSpP && U.uSpP[3] > 0 && sv[0] > 0;
    if (sm < 1 && !spOn && !ob[2])
      return; /* no sun, no shafts */
    const LX = this.lightsInit(), hw = Math.max(8, w >> 2), hh = Math.max(8, h >> 2); /* quarter resolution (1/16 of the pixels): shafts and beams are soft, the final pass upsamples by depth */
    if (!LX.half || LX.half.w !== hw || LX.half.h !== hh) {
      if (LX.half) {
        LX.half.dispose();
        LX.half2.dispose();
      }
      LX.half = fbo(hw, hh);
      LX.half2 = fbo(hw, hh);
      LX.half.w = hw;
      LX.half.h = hh;
    }
    let sun2 = [0, 0, 0, .05];
    const L = this.R.frame.sunL || [0, 1, 0];
    if (sm === 1) {
      const z = V3.dot(L, cam.f);
      if (z > .05) {
        const u = V3.dot(L, cam.r) / aspect / z * zoom * .5 + .5, v = V3.dot(L, cam.u) / z * zoom * .5 + .5, e = Math.min(u + .3, 1.3 - u, v + .3, 1.3 - v);
        sun2 = [u, v, Math.max(0, Math.min(1, e / .3)) * Math.min(1, z * 4), .11];
      }
    }
    pass(LX.vol, { ...U, ...FXR.camU(eye, cam, zoom, aspect), uScene: { tex: this.R.frame.fin.tex }, uSh: [sm < 1 ? 0 : sm, P.shaftI ?? 1, sm === 2 ? (P.shaftSteps ?? 16) : 40, P.shaftDist ?? 160], uSun2: sun2, uSpV: spOn ? sv : [0, 0, 0, 0], uOb: ob, uJit: this.R.frame.taaOn ? [((this.R.core.frameN | 0) % 8) * 7.13, ((this.R.core.frameN | 0) % 8) * 3.71] : [0, 0], /* with TAA the noise moves every frame and the blend averages it */ uG: P.shaftG ?? .6 }, LX.half);
    pass(LX.blur, { uL: { tex: LX.half.tex }, uPx: [1 / hw, 1 / hh] }, LX.half2);
    this.lxOn = 1;
    this.lxPx = [1 / hw, 1 / hh];
  }
  lxU() {
    return this.lxOn ? { uLx: { tex: this.lx.half2.tex }, uLxK: [this.R.shaftMedium && this.R.shaftMedium.under ? 2 : 1, ...this.lxPx] } : { uLx: { tex: FXR.refl.dummy2D().tex }, uLxK: [0, 0, 0] };
  }
  /* the atmospheric sky into the sky cube; returns true when it did the job */
  atmSky(P, L, gnd) {
    const LX = this.lightsInit(), at = [P.atmRayleigh ?? 1, P.atmMie ?? 1, P.atmMieG ?? .76, P.atmSun ?? 9], sa = [0, L[1], Math.hypot(L[0], L[2])], sig = 'atm' + at.join(',') + sa.map(x => x.toFixed(3)).join(',') + gnd.join(',');
    if (sig === this.envSig)
      return;
    this.envSig = sig;
    pass(LX.lut, { uSunA: sa, uAt: at }, LX.lutT);
    for (let i = 0; i < 6; i++) {
      const b = FXR.refl.faceBasis(i);
      pass(LX.gen, { uLut: { tex: LX.lutT.tex }, uSunA: sa, uAt: at, uSunL: L, uGnd: gnd, uRo: [0, 0, 0], uF: b.f, uR: b.r, uU: b.u, uAspect: 1, uZoom: 1 }, this.R.core.skyState.faces[i]);
    }
    this.R.core.skyState.mip();
  }
}
Predator.forward('lighting', { "lightsInit": "lightsInit", "spotU": "spotU", "obShaftU": "obShaftU", "pmGq": "pmGq", "pmBegin": "pmBegin", "pmClose": "pmClose", "pmPoll": "pmPoll", "pm0": "pm0", "pmSync": "pmSync", "pm": "pm", "pmEnd": "pmEnd", "profStart": "profStart", "spotNext": "spotNext", "spotLabel": "spotLabel", "lightsDraw": "lightsDraw", "lxU": "lxU", "atmSky": "atmSky" }); /* the engine's old method names, usable from load (see Predator.forward) */
Predator.freshIf('lighting', function () {
  this.shDirty = true;
  this.spSig = null;
}); /* shadow bands and the spot light's map are drawn again on the first frame */
