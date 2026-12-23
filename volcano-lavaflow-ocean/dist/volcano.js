window.PE_ENGINE_VERSION="v191";
/* Volcano · what the demo asks of the engine: the world, the time of day, the camera, and which of the engine's own extras stay off. */
const VOLC_VIEWS = {
  Shore: { camMode: 'Orbit', tx: -30, tz: 84, ty: 3, camDist: 118, pitch: 9, orbit: .42, autoOrbit: 0, fov: 50 },
  Entry: { camMode: 'Orbit', tx: -28, tz: 92, ty: 0, camDist: 46, pitch: 13, orbit: .62, autoOrbit: 0, fov: 50 },
  Volcano: { camMode: 'Orbit', tx: -30, tz: 10, ty: 0, camDist: 330, pitch: 21, orbit: .5, autoOrbit: 0, fov: 50 },
  Crater: { camMode: 'Orbit', tx: -30, tz: -78, ty: 2, camDist: 74, pitch: 36, orbit: .35, autoOrbit: 0, fov: 50 }
};
/* a phone held upright sees a narrow slice: stand further back */
if (innerWidth < innerHeight)
  for (const v of Object.values(VOLC_VIEWS)) {
    v.camDist = Math.round(v.camDist * 1.5);
    v.pitch += 3;
    v.orbit *= .4;
  }
const VOLC_HOURS = { Dusk: 19.1, Night: 22.5, Day: 15.2 };
Object.assign(GameEngine, { name: 'Lava into the ocean', tag: 'Predator Engine · lava flow',
  blurb: 'Lava runs from the crater, cools as it goes, builds its own banks and freezes into new land where it meets the sea. The Lava flow group below changes how it behaves; every other engine setting is here too. Drag to look round, pinch to zoom.' });
window.PE_APP = {
  id: 'volcano', title: 'Volcano', engine: window.PE_ENGINE_VERSION,
  fx: { world: 'Volcano: lava into the ocean', seed: 7, span: 640, oceanDepth: 34, hour: VOLC_HOURS.Dusk, ...VOLC_VIEWS.Shore, seaModel: 'FFT ocean (sea state)', seaForce: 3, fog: .12, windSpeed: 7, wind: -160, waveH: .45,
    orbFx: 'Off (plain material)', onEffect: false, floaters: false, lavaSet: 'Moon and planet surface', erosion: .2, lapse: .08, autoExpKey: .22, rockSet: 'Granite rock face', rockMix: 'Boulders', plantMix: true, treeSpread: .8, props: false, boat: false, streetLamps: false, falls: false },
  post: { bloom: .55 },
  ready() {
    const $q = s => document.querySelector(s), go = o => { Object.assign(state.game_engine.fx, o); refresh(Object.keys(o)); save(); }, row = (sel, list, cur, fn) => {
      const box = $q(sel);
      for (const [n, v] of Object.entries(list)) {
        const b = document.createElement('button');
        b.textContent = n;
        b.className = n === cur ? 'on' : '';
        b.onclick = () => { fn(v); box.querySelectorAll('button').forEach(e => e.classList.toggle('on', e === b)); };
        box.append(b);
      }
    };
    row('#vView', VOLC_VIEWS, 'Shore', go);
    row('#vHour', Object.fromEntries(Object.entries(VOLC_HOURS).map(([k, h]) => [k, { hour: h }])), 'Dusk', go);
    const pw = $q('#vPow');
    pw.value = state.game_engine.fx.lavaPower;
    pw.oninput = () => go({ lavaPower: +pw.value });
    $q('#vReset').onclick = () => Volcano.restart();
    $q('#vPause').onclick = e => { paused = !paused; e.target.textContent = paused ? 'Play' : 'Pause'; };
    setInterval(() => { const r = Volcano.report(); $q('#vStat').textContent = r.failed ? 'The lava could not start on this device' : r.newLand_m2 > 0 ? `${r.newLand_m2.toLocaleString()} m\u00b2 of new land` : r.time > 0 ? 'Lava on its way to the sea' : 'Building the island\u2026'; }, 700);
  }
};

/* =====================================================================
   Volcano · the island (src/volcano/world.js). A world for the engine's generator: a steep cone with a breached crater, a lava channel winding down the
   seaward flank, a low cliff at the end of it, and a shallow shelf in front for the new land to grow on. The rest of the coast is beach and rock.
   It joins the engine's list of worlds (GE_WORLDS); the engine's own erosion, climate, plants and coast finishing then run on it as on any other world.
   How it hooks in: the generator calls composeT() twice, once when the heights are in and once when the materials are chosen. The first call here writes the
   heights, the second paints the volcanic ground and clears the plants along the flow.
   ===================================================================== */
const VOLC_WORLD = 'Volcano: lava into the ocean';
GE_WORLDS.push(VOLC_WORLD);
/* metres. The simulated square (x0,z0,size) holds the whole island, so the crater can run over on every side, and lines up with the terrain grid (span / 256 = 2.5 m), so new land can be handed back cell for cell */
const VOLC = { span: 640, depth: 34, cx: -30, cz: -90, coast: 185, rim: 26, bowl: 14, x0: -270, z0: -300, size: 480, half: 7.5, cut: 6, saddles: [-1.75, 2.35], path: null };
/* the channel's centre line, t = 0 in the crater, 1 at the cliff */
function volcPath(t) {
  const z = VOLC.cz + 8 + t * (VOLC.coast - 3), k = Math.min(1, t * 5) * (1 - t * .35);
  return [VOLC.cx + k * (17 * Math.sin(t * 7.4) + 6 * Math.sin(t * 15 + 1.3)), z];
}
function volcHeight(x, z, s, D) {
  const u = x / 320, v = z / 320, dx = x - VOLC.cx, dz = z - VOLC.cz, rc = Math.hypot(dx, dz), an = Math.atan2(dx, dz); /* an = 0 toward the lava's coast */
  const south = geSS(1.05, .45, Math.abs(an)), wob = 1 + (.42 - .3 * south) * (geFbm(u * 2.6 + 5, v * 2.6 + 3, s, 4) - .45), t = 1 - rc * wob / VOLC.coast;
  const cliff = Math.max(south, geSS(.42, .52, geFbm(Math.cos(an) * 1.7 + 5, Math.sin(an) * 1.7 + 9, s + 7, 3)));
  let e;
  if (t > 0) {
    const rg = 1 - Math.abs(2 * geFbm(u * 6 + 11, v * 6 + 7, s + 3, 4) - .9);
    e = 100 * Math.pow(t, 1.5) + t * 13 * (rg - .5) + cliff * 8.5 * geSS(0, .035, t) + (1 - cliff) * 5 * geSS(0, .3, t);
  }
  else
    e = -(cliff * 5.5 + (1 - cliff) * 1.5) * geSS(0, .035, -t) - (D - 6) * Math.pow(geSS(.02, .72, -t), 1.25);
  if (rc < VOLC.rim * 1.35) {
    const rim = 9 + 100 * Math.pow(1 - VOLC.rim / VOLC.coast, 1.5) - 2, fl = rim - VOLC.bowl, b = fl + VOLC.bowl * geSS(VOLC.rim * .5, VOLC.rim * .98, rc);
    e = b + (e - b) * geSS(VOLC.rim * .98, VOLC.rim * 1.35, rc);
  }
  /* two saddles in the rim, west and north-east: a strong eruption runs over there first */
  if (rc < VOLC.rim * 2)
    for (const a of VOLC.saddles) {
      const d = Math.atan2(Math.sin(an - a), Math.cos(an - a)) / .3;
      e -= 4.8 * Math.exp(-d * d) * geSS(VOLC.rim * .7, VOLC.rim * .95, rc) * geSS(VOLC.rim * 2, VOLC.rim * 1.3, rc);
    }
  return e;
}
function volcBuild(G, P) {
  const N = GE_N, S = P.span, D = P.oceanDepth, s = P.seed, E = new Float32Array(N * N), X = i => ((i + .5) / N - .5) * S;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++)
      E[j * N + i] = volcHeight(X(i), X(j), s, D);
  const raw = Float32Array.from(E);
  G.erodeStep(P, E, s, 9000, 2.5); /* may stop here: on a rebuild the engine runs the erosion on a worker and comes back */
  /* the rain cuts gullies, but must not fill the crater or wear the sea cliff away: those are kept as drawn */
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const c = j * N + i, rc = Math.hypot(X(i) - VOLC.cx, X(j) - VOLC.cz), k = Math.max(geSS(VOLC.rim * 2.2, VOLC.rim * 1.3, rc), geSS(16, 9, raw[c]), .35);
      E[c] += (raw[c] - E[c]) * k;
    }
  const at = (x, z) => { const a = clamp((x / S + .5) * N - .5, 0, N - 2), b = clamp((z / S + .5) * N - .5, 0, N - 2), i = a | 0, j = b | 0, f = a - i, g = b - j, c = j * N + i;
    return (E[c] * (1 - f) + E[c + 1] * f) * (1 - g) + (E[c + N] * (1 - f) + E[c + N + 1] * f) * g; };
  /* the channel's bed: never uphill, cut a little into the flank; the lip of the crater stands above its floor, so the lake fills before it runs over */
  const M = 200, pt = [], bed = [];
  let lo = 1e9;
  for (let k = 0; k <= M; k++) {
    const q = volcPath(k / M);
    pt.push(q);
    if (k > M * .1)
      lo = Math.min(lo, at(q[0], q[1]) - VOLC.cut); /* the rim itself is cut through */
    bed.push(lo);
  }
  /* through the crater's rim: a notch down to the lip, then with the flank */
  const lip = VOLC.lip = at(VOLC.cx, VOLC.cz) + 2.6;
  let run = lip;
  for (let k = 0; k <= M; k++)
    bed[k] = run = Math.min(run - .02, k / M < .1 ? lip - k * .13 : bed[k]);
  const RD = G.RD || new Float32Array(N * N).fill(99), RC = G.RC = new Float32Array(N * N), dist = VOLC.dist = new Float32Array(N * N).fill(999);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = X(i), z = X(j), c = j * N + i, rc = Math.hypot(x - VOLC.cx, z - VOLC.cz);
      let b = 1e9, bk = 0;
      if (Math.abs(x - VOLC.cx) < 70 && z > VOLC.cz - 10)
        for (let k = 0; k <= M; k++) {
          const d = (x - pt[k][0]) * (x - pt[k][0]) + (z - pt[k][1]) * (z - pt[k][1]);
          if (d < b) {
            b = d;
            bk = k;
          }
        }
      const d = Math.sqrt(b);
      dist[c] = d;
      if (E[c] > -12)
        RC[c] = 1; /* no beach smoothing on the rock coast in front of the flow */
      if (d < 30 && rc > VOLC.rim * .55 && bk < M) {
        const dn = d / VOLC.half, tg = bed[bk] + 3.4 * Math.min(dn * dn, 1.6) + 3 * Math.max(dn - 1.25, 0), k = geSS(1.5, 2.6, dn);
        E[c] = Math.min(E[c], tg) * (1 - k) + E[c] * k; /* only ever cut, never built up */
        RD[c] = Math.min(RD[c], dn);
      }
      const south = z > VOLC.cz + 60 && Math.abs(x - VOLC.cx) < 150;
      if (!south && !(RC[c] && d < 60))
        RC[c] = 0;
    }
  G.RD = RD;
  VOLC.path = { pt, bed };
  for (let c = 0; c < N * N; c++)
    G.H[c] = Math.max(0, E[c] + D);
}
function volcPaint(G, P) {
  const N = GE_N, S = P.span, s = P.seed, D = P.oceanDepth, X = i => ((i + .5) / N - .5) * S, V = GE_MATS.indexOf('Volcanic'), SC = GE_MATS.indexOf('Scree / gravel');
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const c = j * N + i, x = X(i), z = X(j), e = G.H[c] - D, rc = Math.hypot(x - VOLC.cx, z - VOLC.cz), n = geFbm(x * .035 + 3, z * .035 + 9, s + 81, 3) - .44, d = VOLC.dist ? VOLC.dist[c] : 999;
      const hot = d < 26 + 34 * n || rc < 78 + 60 * n, shore = z > VOLC.cz + 90 && Math.abs(x - VOLC.cx) < 95 + 60 * n && e < 9;
      if (!hot && !shore && e < 58 + 40 * n)
        continue;
      G.ID[c] = rc > 40 && d > 14 && n > .13 ? SC : V;
      if (G.BIO)
        G.BIO[c] = 0;
      for (let k = 0; k < 4; k++)
        G.PL[c * 4 + k] = 0;
      G.PL2[c * 4] = 0;
      G.PL2[c * 4 + 1] = 0;
    }
}
{
  const gen = GameEngine.generate, comp = GameEngine.composeT;
  GameEngine.generate = function (P) {
    this._volc = P.world === VOLC_WORLD ? 1 : 0;
    const r = gen.call(this, P);
    this._volcReady = this._volc ? (this._volcReady || 0) + 1 : 0; /* counts finished builds: the lava starts over on each */
    return r;
  };
  GameEngine.composeT = function (P) {
    if (this._volc === 1) {
      this._volc = 2;
      volcBuild(this, P);
    }
    else if (this._volc === 2) {
      this._volc = 3;
      volcPaint(this, P);
    }
    return comp.call(this, P);
  };
}

/* =====================================================================
   Volcano · the lava (src/volcano/lava_sim.js): class LavaSim. A height-field flow of molten rock on the GPU, over a square of the island.
   Each cell holds: molten thickness (m), core temperature, solid rock laid down (m), age of the skin; and: velocity, skin temperature, steam.
   Temperature runs 0..1: 1 = fresh from the vent (about 1150 C), .62 = it stops flowing, 0 = cold.
   A step is two passes:
     flux     how much runs to each of the four neighbours, with momentum. Lava is a Bingham fluid: it moves only where thickness x slope beats its yield
              strength, then as thickness squared x slope / viscosity. Both rise steeply as it cools, so edges stall first and build levees, and the middle keeps its channel.
     update   sums what came and went (thickness and heat are carried together, so none is lost), then cools it: the skin fast, the core slowly and the slower the
              thicker; under water both are quenched and give off steam. Below the freezing point molten turns to solid and the ground is that much higher:
              the flow blocks itself, spills over and finds new ways, and in the sea it builds new land.
   Extra passes: display (smoothed copies the surface is drawn from), probe (32 x 32 sums read back without stalling: where it steams and glows),
   land (the new rock on the terrain grid, read back for the engine's own ground).
   The rock itself crumbles where it gets too steep, so it builds a cone and a delta, not towers.
   Cost: 384 x 384 cells (256 x 256 on low tiers), two steps a frame.
   ===================================================================== */
const LAVA_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uB,uS,uV,uF; uniform float uDt,uDx;
vec4 T4(sampler2D t,ivec2 p){ return texelFetch(t,p,0); }`;
/* flow through the four sides of a cell, with momentum: each side keeps last step's flow, the slope of the surface speeds it up, thickness and heat decide the
   drag. The drag is solved implicitly, so deep fast lava stays stable and settles at the same speed as slow viscous flow (thickness squared x slope / viscosity) */
const LAVA_FLUX = LAVA_HEAD + `
layout(location=0) out vec4 o0; uniform float uRun;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), n=textureSize(uS,0); vec4 s=T4(uS,p), was=T4(uF,p); float h=s.x;
  if(h<1e-4){ o0=vec4(0.); return; }
  float z=T4(uB,p).x+s.z+h, T=s.y;
  float mu=exp(-5.5*max(1.-T,0.))*uRun, ty=mix(.75,.006,smoothstep(.6,.9,T));
  float drag=9.8/(8.*max(mu,1e-4)*h*h)+.8, push=9.8*uDt*uDt/uDx, cap=min(14.*uDt/uDx,.3)*h;
  vec4 f; const ivec2 D[4]=ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1));
  for(int i=0;i<4;i++){ ivec2 q=p+D[i]; f[i]=0.; if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,n))) continue;
    vec4 a=T4(uS,q); float hs=h*(z-(T4(uB,q).x+a.z+a.x))/uDx; hs=hs>0.?max(hs-ty,0.):hs;
    f[i]=clamp((was[i]+push*hs)/(1.+drag*uDt),0.,cap); }
  float sum=f.x+f.y+f.z+f.w; if(sum>.9*h) f*=.9*h/sum; o0=f;
}`;
const LAVA_UPD = LAVA_HEAD + `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform vec4 uVent; uniform vec2 uOrg; uniform float uRate,uCool,uTime,uTide,uFill,uLake;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); vec4 s=T4(uS,p), v=T4(uV,p), f=T4(uF,p);
  ivec2 X=ivec2(1,0), Z=ivec2(0,1), n=textureSize(uS,0)-1;
  ivec2 a=max(p-X,ivec2(0)), b=min(p+X,n), c=max(p-Z,ivec2(0)), d=min(p+Z,n);
  vec4 in4=vec4(p.x>0?T4(uF,a).x:0.,p.x<n.x?T4(uF,b).y:0.,p.y>0?T4(uF,c).z:0.,p.y<n.y?T4(uF,d).w:0.);
  vec4 sa=T4(uS,a), sb=T4(uS,b), sc=T4(uS,c), sd=T4(uS,d);
  float keep=max(s.x-(f.x+f.y+f.z+f.w),0.), inn=in4.x+in4.y+in4.z+in4.w, h=keep+inn, T=s.y, K=v.z, age=s.w, y0=T4(uB,p).x;
  if(inn>1e-6){ float base=keep;
    T=(T*base+dot(in4,vec4(sa.y,sb.y,sc.y,sd.y)))/max(base+inn,1e-5);
    K=(K*base+dot(in4,vec4(T4(uV,a).z,T4(uV,b).z,T4(uV,c).z,T4(uV,d).z)))/max(base+inn,1e-5);
    age*=max(1.-inn/max(h,.02)*2.,0.); }
  vec2 vel=vec2(f.x-f.y+in4.x-in4.y,f.z-f.w+in4.z-in4.w)*.5/uDt*uDx/max(h,.2); vel=mix(v.xy,vel,.12); if(h<.02) vel*=.9;
  /* the vent */
  vec2 w=uOrg+(vec2(p)+.5)*uDx; float dv=distance(w,uVent.xy);
  if(uFill>0.&&dv<uVent.w){ float want=max(uFill-(y0+s.z),0.); if(want>h){ h=want; T=1.; K=.9; } }
  if(dv<uVent.z){ /* the vent pushes against the lava on top of it: it holds back when that stands well above the lava round it */
    int r=int(18./uDx); float lv=0.; for(int i=0;i<4;i++){ ivec2 q=clamp(p+(i<2?X:Z)*(i%2==0?r:-r),ivec2(0),n); vec4 e=T4(uS,q); lv+=.25*(T4(uB,q).x+e.x+e.z); }
    h+=uRate*uDt*(1.-smoothstep(3.,7.,y0+s.z+h-max(lv,uLake))); T=mix(T,1.,.2); K=mix(K,1.,.05); age=0.; }
  float sp=length(vel), top=y0+s.z+h, cool=uCool*uDt;
  /* skin: loses heat fast, is torn open and renewed from below where it moves */
  if(h>.005){ K-=cool*(.085*K*K*K*K+.06*K); K+=(T-K)*uDt*(.011+.065*min(sp,4.5)); T-=cool*.0042*(.25+.75*K)/max(h,.22); }
  else { K-=cool*.05*K; T=min(T,K+.25); T-=cool*.03*T; }
  /* the sea: a wave line that comes and goes */
  float sea=uTide+.28*sin(uTime*1.1+w.x*.09+w.y*.05)+.16*sin(uTime*1.9-w.x*.17);
  float under=smoothstep(.35,-.35,top-sea);
  float low=min(min(T4(uB,a).x+sa.z+sa.x,T4(uB,b).x+sb.z+sb.x),min(T4(uB,c).x+sc.z+sc.x,T4(uB,d).x+sd.z+sd.x));
  float edge=(1.-under)*smoothstep(.15,-.3,low-sea)*smoothstep(2.2,.2,top-sea), hot=K*smoothstep(.12,.4,K);
  float st=(under*1.+edge*.8)*hot*(.35+min(h,1.2)); K=mix(K,min(K,.04),1.-exp(-uDt*(2.6*under+.55*edge)));
  T-=uDt*(under*.075+edge*.012)/max(h,.3);
  T=clamp(T,0.,1.); K=clamp(K,0.,T+.02);
  /* a deep hot pool keeps its edge hot and melts back the rock there. Without this the thin edge chills and freezes as fast as the pool rises, and the pool
     dams itself in instead of running over */
  vec4 pool=smoothstep(vec4(.7),vec4(2.4),vec4(sa.x,sb.x,sc.x,sd.x))*vec4(sa.y,sb.y,sc.y,sd.y); float warm=max(max(pool.x,pool.y),max(pool.z,pool.w))*(1.-under);
  if(h>.0&&warm>T) T+=(warm-T)*min(uDt*2.5,1.);
  float melt=smoothstep(.8,.95,warm)*.12*uDt;
  /* freezing; a hot fast channel wears its bed a little, so it does not choke */
  float so=max(s.z-melt,0.), r=smoothstep(.72,.56,T)*(.35+1.6*under)+(h<.05&&T<.7?.2:0.), ds=min(h,r*uDt); h-=ds; so+=ds;
  if(h>.5&&T>.9&&so>0.) so=max(so-.006*uDt*min(sp,4.),0.);
  if(h<.004&&T<.72){ so+=h; h=0.; }   /* a thin film turns to rock only once it is cold: frozen while hot, the films at a lake's edge stacked up into a wall as high as the lake */
  /* rock does not stand in walls: a face steeper than about 50 degrees crumbles onto its neighbour. Both cells work out the same exchange, so none is lost */
  vec4 so4=vec4(sa.z,sb.z,sc.z,sd.z), df=vec4(T4(uB,a).x,T4(uB,b).x,T4(uB,c).x,T4(uB,d).x)+so4-(y0+s.z); vec4 st4=vec4(uDx*1.2);
  vec4 gain=min(max(df-st4,0.)*.08,so4*.05), loss=min(max(-df-st4,0.)*.08,vec4(s.z*.05)); so=max(so+dot(gain-loss,vec4(1.)),0.);
  if(any(lessThan(p,ivec2(2)))||any(greaterThan(p,n-2))) h=0.;   /* the edge of the square is open sea: what gets there is gone */
  age=min(age+uDt*(h>.05?.004+.02*(1.-K):.012),1.);
  o0=vec4(h,T,so,age); o1=vec4(vel,K,mix(v.w,st,.15));
}`;
const LAVA_DISP = LAVA_HEAD + `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec2 H(ivec2 p,ivec2 n){ p=clamp(p,ivec2(0),n); vec4 s=T4(uS,p); float o=s.x+s.z; return vec2(o,T4(uB,p).x+o); }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), n=textureSize(uS,0)-1; vec4 s=T4(uS,p), v=T4(uV,p);
  vec2 c=H(p,n), l=H(p+ivec2(-1,0),n), r=H(p+ivec2(1,0),n), d=H(p+ivec2(0,-1),n), u=H(p+ivec2(0,1),n), a=H(p+ivec2(-1,-1),n), b=H(p+ivec2(1,-1),n), e=H(p+ivec2(-1,1),n), g=H(p+ivec2(1,1),n);
  float off=c.x*.25+(l.x+r.x+d.x+u.x)*.125+(a.x+b.x+e.x+g.x)*.0625;
  vec2 gr=vec2((r.y-l.y)*2.+b.y+g.y-a.y-e.y,(u.y-d.y)*2.+e.y+g.y-a.y-b.y)/(8.*uDx);
  float hot=s.x>.01?s.y:s.y*.9;
  o0=vec4(off,v.z,hot,s.w); o1=vec4(gr,v.xy); }`;
const LAVA_PROBE = LAVA_HEAD + `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform float uK;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy)*int(uK); vec4 a=vec4(0.), b=vec4(0.);
  for(int j=0;j<int(uK);j++) for(int i=0;i<int(uK);i++){ ivec2 p=q+ivec2(i,j); vec4 s=T4(uS,p), v=T4(uV,p); float y=T4(uB,p).x+s.x+s.z; vec2 c=vec2(i,j)+.5;
    a+=vec4(1.,c,y)*vec4(v.w); float g=v.z*v.z*v.z*v.z*smoothstep(.005,.1,s.x)*step(-.2,y); b+=vec4(1.,c,y)*vec4(g); }
  o0=vec4(a.x,a.yzw/max(a.x,1e-5)); o1=vec4(b.x,b.yzw/max(b.x,1e-5)); }`;
const LAVA_LAND = LAVA_HEAD + `
layout(location=0) out vec4 o0; uniform float uK;
void main(){ vec2 c=(gl_FragCoord.xy)*uK; float so=0., mo=0., w=0.; ivec2 n=textureSize(uS,0)-1;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec4 s=T4(uS,clamp(ivec2(floor(c+vec2(i,j)*uK*.33)),ivec2(0),n)); so+=s.z; mo+=s.x; w+=1.; }
  o0=vec4(so/w,mo/w,0.,1.); }`;
class LavaSim {
  constructor(n, size, x0, z0) {
    Object.assign(this, { n, size, x0, z0, dx: size / n, cur: 0, time: 0, steps: 0, acc: 0, fill: 0 });
    const S = [LAVA_FLUX, LAVA_UPD, LAVA_DISP, LAVA_PROBE, LAVA_LAND].map(f => geProgram(f));
    [this.pF, this.pU, this.pD, this.pP, this.pL] = S;
    this.bed = this.tex(n, n, FULL, gl.NEAREST);
    this.A = [0, 1].map(() => this.mrt(n, n, [FULL, FULL], gl.NEAREST));
    this.Fl = [0, 1].map(() => this.mrt(n, n, [FULL], gl.NEAREST));
    this.F = this.Fl[0];
    this.D = this.mrt(n, n, [HALF, HALF], gl.LINEAR);
    this.P = this.mrt(32, 32, [FULL, FULL], gl.NEAREST);
    this.L = this.mrt(size / 2.5, size / 2.5, [FULL], gl.NEAREST);
    this.rb = [];
  }
  tex(w, h, f, filt, data) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filt], [gl.TEXTURE_MAG_FILTER, filt], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, f.internal, w, h, 0, gl.RGBA, f.type, data || null);
    return t;
  }
  mrt(w, h, fm, filt) {
    const T = fm.map(f => this.tex(w, h, f, filt)), fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    T.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(T.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, w, h, T };
  }
  /* the ground under the flow, sampled from the engine's terrain grid the way the terrain mesh joins it up */
  /* first(x,z): lava already standing there at the start, [thickness, temperature, skin temperature] or null */
  reset(at, first) {
    const n = this.n, B = new Float32Array(n * n * 4), h = this.h0 = new Float32Array(n * n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++)
        B[(j * n + i) * 4] = h[j * n + i] = at(this.x0 + (i + .5) * this.dx, this.z0 + (j + .5) * this.dx);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.bed);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, FULL.type, FULL.type === gl.FLOAT ? B : GP.toHalf(B));
    for (const a of [...this.A, ...this.Fl]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb);
      gl.viewport(0, 0, n, n);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    if (first) {
      const A = new Float32Array(n * n * 4), C = new Float32Array(n * n * 4);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const f = first(this.x0 + (i + .5) * this.dx, this.z0 + (j + .5) * this.dx), c = (j * n + i) * 4;
          if (f) {
            A[c] = f[0];
            A[c + 1] = f[1];
            C[c + 2] = f[2];
          }
        }
      [A, C].forEach((d, k) => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.A[this.cur].T[k]);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, FULL.type, FULL.type === gl.FLOAT ? d : GP.toHalf(d));
      });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.time = this.acc = this.steps = 0;
    this.rb.forEach(r => r.dead = true);
  }
  pass(P, uni, t) {
    geUse(P, uni);
    target(t);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  begin() {
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
  }
  /* o: {rate m/s over the vent disc, vent:[x,z,r], run, cool, tide} */
  step(k, dt, o) {
    this.begin();
    for (let i = 0; i < k; i++) {
      const a = this.A[this.cur], b = this.A[1 - this.cur], u = { uB: { tex: this.bed }, uS: { tex: a.T[0] }, uV: { tex: a.T[1] }, uDt: dt, uDx: this.dx };
      this.time += dt;
      const was = this.F;
      this.F = this.Fl[was === this.Fl[0] ? 1 : 0];
      this.pass(this.pF, { ...u, uF: { tex: was.T[0] }, uRun: o.run }, this.F);
      this.pass(this.pU, { ...u, uF: { tex: this.F.T[0] }, uVent: [o.vent[0], o.vent[1], o.vent[2], o.lakeR || 0], uLake: o.rim || 0, uFill: this.steps < 2 ? o.fill || 0 : 0, uOrg: [this.x0, this.z0], uRate: o.rate, uCool: o.cool, uTime: this.time, uTide: o.tide || 0 }, b);
      this.cur = 1 - this.cur;
      this.steps++;
    }
  }
  state() {
    return this.A[this.cur];
  }
  display() {
    this.begin();
    const a = this.state();
    this.pass(this.pD, { uB: { tex: this.bed }, uS: { tex: a.T[0] }, uV: { tex: a.T[1] }, uDx: this.dx }, this.D);
  }
  /* small results read back a frame or two later: no stall. cb(Float32Array[, second]) */
  read(kind, cb) {
    const a = this.state(), T = kind === 'land' ? this.L : this.P, k = this.n / T.w;
    if (this.rb.some(r => r.kind === kind && !r.done))
      return;
    this.begin();
    this.pass(kind === 'land' ? this.pL : this.pP, { uB: { tex: this.bed }, uS: { tex: a.T[0] }, uV: { tex: a.T[1] }, uDx: this.dx, uK: k }, T);
    const n = T.w * T.h * 4, by = n * 4, full = FULL.type === gl.FLOAT, pb = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, by * T.T.length, gl.STREAM_READ);
    T.T.forEach((_, i) => {
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
      gl.readPixels(0, 0, T.w, T.h, gl.RGBA, gl.FLOAT, by * i);
    });
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.rb.push({ kind, pb, n, m: T.T.length, cb, s: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), full });
    gl.flush();
  }
  poll() {
    for (const r of this.rb) {
      const st = gl.clientWaitSync(r.s, 0, 0);
      if (st !== gl.ALREADY_SIGNALED && st !== gl.CONDITION_SATISFIED)
        continue;
      const d = new Float32Array(r.n * r.m);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pb);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(r.pb);
      gl.deleteSync(r.s);
      r.done = true;
      if (!r.dead)
        r.cb(d.subarray(0, r.n), r.m > 1 ? d.subarray(r.n) : null);
    }
    this.rb = this.rb.filter(r => !r.done);
  }
}

/* =====================================================================
   Volcano · the lava's surface (src/volcano/lava_draw.js): class LavaDraw.
   A grid over the simulated square, raised by the simulation's display textures (no vertex buffers: rows of strips from gl_VertexID). It shows molten rock and the
   rock it has turned into with one shader: temperature decides. The skin is a pattern of plates and ropes made once into two small tiling textures; it is carried
   along by the flow (two samples that take turns, so it never stretches), glows by its temperature, and glows brighter in the cracks between the plates.
   Lit, shadowed and fogged by the engine's shared code; its light goes to the engine's emissive layer, so the one bloom chain picks it up.
   Drawn twice when the sea shows a planar reflection: once in the scene, once mirrored.
   ===================================================================== */
const LAVA_COL = `
  /* glow by temperature: dull red, orange, yellow; the strength climbs far faster than the colour turns */
  vec3 lavaCol(float t){ float k=clamp(t,0.,1.1), k2=k*k; return vec3(1.,.02+.45*k2*k,.004+.16*k2*k2*k2)*(k2*k2*k*7.5)*smoothstep(.2,.42,k); }`;
const LAVA_TILE = `#version 300 es
precision highp float; precision highp int; in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uT; uniform float uPass;
vec2 h2(ivec2 p,int P){ p=((p%P)+P)%P; uvec2 q=uvec2(p)*uvec2(1597334673u,3812015801u)+uint(P)*2798796415u; uint n=(q.x^q.y)*1597334673u; return vec2(n&65535u,(n>>16u)&65535u)/65535.; }
float vn(vec2 u,int P){ u*=float(P); ivec2 i=ivec2(floor(u)); vec2 f=fract(u); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h2(i,P).x,h2(i+ivec2(1,0),P).x,f.x),mix(h2(i+ivec2(0,1),P).x,h2(i+ivec2(1,1),P).x,f.x),f.y); }
float fb(vec2 u,int P,int n){ float a=.5,s=0.; for(int k=0;k<n;k++){ s+=a*vn(u,P); P*=2; a*=.5; } return s/(1.-pow(.5,float(n))); }
vec3 vor(vec2 u,int P){ u*=float(P); ivec2 i=ivec2(floor(u)); vec2 f=fract(u), mr=vec2(0.); float md=8.,e=8.,id=0.; ivec2 mg=ivec2(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 g=ivec2(x,y); vec2 r=vec2(g)+h2(i+g,P)*.86+.07-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; id=h2(i+g,P).y; } }
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ ivec2 g=mg+ivec2(x,y); vec2 r=vec2(g)+h2(i+g,P)*.86+.07-f; if(dot(mr-r,mr-r)>1e-5) e=min(e,dot(.5*(mr+r),normalize(r-mr))); } return vec3(sqrt(md),e,id); }
void main(){
  if(uPass<.5){ vec2 w=vec2(fb(vUv,6,4),fb(vUv+.37,6,4))-.5; vec3 v=vor(vUv+w*.12,9), v2=vor(vUv+w*.05+.5,26);
    float edge=clamp(v.y*2.2,0.,1.), rope=.5+.5*sin((vUv.y*14.+w.x*7.+w.y*4.)*6.2831853+v.z*20.), f=fb(vUv,16,5);
    float hgt=smoothstep(0.,.35,edge)*(.55+.25*v.z)+.16*rope*smoothstep(.1,.5,edge)+.3*(f-.5)+.10*smoothstep(0.,.3,v2.y);
    o0=vec4(edge,hgt,f,clamp(v2.y*2.4,0.,1.)); }
  else { vec2 e=1./vec2(textureSize(uT,0)); float l=texture(uT,vUv-vec2(e.x,0)).g,r=texture(uT,vUv+vec2(e.x,0)).g,d=texture(uT,vUv-vec2(0,e.y)).g,u=texture(uT,vUv+vec2(0,e.y)).g; o0=vec4(vec2(r-l,u-d)*2.+.5,fb(vUv+.2,5,5),v2e(vUv)); }
}`.replace('v2e(vUv)', 'fb(vUv+.7,12,5)');
const LAVA_VS = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; uniform mat4 uVP; uniform sampler2D uBed,uD0; uniform vec4 uGrid; uniform float uCells; uniform vec3 uEye; ${GE_BEND} out vec3 vP;
  /* uGrid: x0, z0, size, rows */
  float bed(vec2 q){ int n=int(uCells)-1; q=clamp(q*uCells-.5,vec2(0.),vec2(float(n))); ivec2 i=ivec2(q), a=min(i+1,ivec2(n)); vec2 f=q-vec2(i);
    return mix(mix(texelFetch(uBed,i,0).x,texelFetch(uBed,ivec2(a.x,i.y),0).x,f.x),mix(texelFetch(uBed,ivec2(i.x,a.y),0).x,texelFetch(uBed,a,0).x,f.x),f.y); }
  void main(){ vec2 q=vec2(float(gl_VertexID>>1),float(gl_InstanceID+(gl_VertexID&1)))/uGrid.w; float o=textureLod(uD0,q,0.).x, e=1.6/uGrid.w;
    float m=max(max(textureLod(uD0,q+vec2(e,0.),0.).x,textureLod(uD0,q-vec2(e,0.),0.).x),max(textureLod(uD0,q+vec2(0.,e),0.).x,textureLod(uD0,q-vec2(0.,e),0.).x));
    vP=vec3(uGrid.x+q.x*uGrid.z,bed(q)+o+.05-.5*(1.-smoothstep(0.,.1,o)),uGrid.y+q.y*uGrid.z);
    /* far off the terrain mesh is coarse and can cover a thin flow: bring the lava nearer along the line of sight, which changes its depth and not its place on screen */
    float ds=distance(vP,uEye); vec3 pv=vP+(uEye-vP)/max(ds,1.)*min(max(ds-40.,0.)*.02,7.);
    gl_Position=max(m,o)<.004?vec4(0.,0.,-2.,1.):uVP*vec4(geBend(pv),1.); }`;
const LAVA_FS = () => GE_HEAD + `in vec3 vP; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_EMIT_GLSL} ${LAVA_COL}
  uniform sampler2D uD0,uD1,uT0,uT1; uniform vec4 uGrid; uniform float uGlow,uFlowT,uClipY; uniform int uClip;
  void main(){
    if(uClip==1&&vP.y<uClipY) discard;
    vec2 q=(vP.xz-uGrid.xy)/uGrid.z; vec4 a=texture(uD0,q), b=texture(uD1,q); float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist;
    float br=texture(uT0,vP.xz*.21).b; if(a.x<.03+.10*br) discard;
    /* the skin, carried by the flow */
    vec2 vel=b.zw; float sp=length(vel); vel*=min(1.,5./max(sp,1e-3)); const float TP=2.6;
    float f0=fract(uFlowT/TP), f1=fract(uFlowT/TP+.5), w=abs(f0*2.-1.); float mv=smoothstep(.02,.25,sp); vec2 s0=vel*(f0-.5)*TP*mv, s1=vel*(f1-.5)*TP*mv;
    vec2 u0=(vP.xz-s0)*.085, u1=(vP.xz-s1)*.085+vec2(.37,.61)*mv; w*=mv;   /* standing lava keeps one pattern */
    vec4 p=mix(texture(uT0,u0),texture(uT0,u1),w), g=mix(texture(uT1,u0),texture(uT1,u1),w);
    vec2 v0=(vP.xz-s0)*.021+.13, v1=(vP.xz-s1)*.021+vec2(.71,.23)*mv; vec4 P=mix(texture(uT0,v0),texture(uT0,v1),w); vec2 G=mix(texture(uT1,v0).xy,texture(uT1,v1).xy,w)-.5;
    float skin=a.y, core=a.z, age=a.w, near=1.-smoothstep(60.,260.,dist);
    /* temperature at this pixel: the skin's, uneven; and what shows through the cracks */
    float un=(p.b-.5)*.34+(P.b-.5)*.42, K=skin+un*smoothstep(.05,.5,skin)*(1.25-skin);
    float open=clamp((core-.45)*2.2,0.,1.)*(1.-.75*age), c1=1.-smoothstep(.02,.10+.26*open,P.r), c2=(1.-smoothstep(.0,.08+.22*open,p.r))*(.45+.55*near);
    float crack=max(c1,c2*.85)*open; K=max(K,core*crack*.97);
    K-=.10*smoothstep(.3,.9,p.g)*(1.-smoothstep(.75,.95,skin));
    vec3 em=lavaCol(K)*uGlow;
    /* rock: glassy black when new, greyer with age */
    float rock=1.-smoothstep(.5,.85,K); vec3 n=normalize(vec3(-b.x,1.,-b.y)); vec2 bump=((g.xy-.5)*2.4*near+G*3.6)*(.35+.65*rock); n=normalize(n+vec3(-bump.x,0.,-bump.y));
    float ao=mix(1.,.45+.55*smoothstep(.05,.7,p.g),.8)*mix(1.,.6+.4*smoothstep(0.,.5,P.g),.7), wet=smoothstep(1.4,.1,vP.y)*(1.-smoothstep(.15,.4,skin));
    vec3 alb=mix(vec3(.030,.027,.027),vec3(.085,.078,.074),age*(.4+.6*g.b))*(.65+.7*p.b); alb=mix(alb,vec3(.05,.022,.012),smoothstep(.2,.45,skin)*.6)*(1.-.5*wet);
    int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.), nv=max(dot(n,-V),0.); vec3 Hf=normalize(uSunL-V), amb=mix(uAmbG,uAmbS,n.y*.5+.5);
    float gl=mix(18.,90.,max(wet,(1.-age)*.35)), fr=pow(1.-nv,5.);
    vec3 c=alb*(uSunC*nl*sh+amb*ao+geSpot(vP,n))+uSunC*sh*nl*pow(max(dot(n,Hf),0.),gl)*(gl+8.)*.0055*mix(.5,2.2,wet)*rock+amb*(.04+.5*fr)*(.35+.65*wet+.25*(1.-age))*ao*rock;
    geGB(n,alb); vec3 L=(c+em)*uExp; o0=vec4(geFog(L,V,dist),min(dist,4.9e4));
    geEm(max(geFog(em*uExp,V,dist)-geFog(vec3(0.),V,dist),0.),1.); }`;
class LavaDraw {
  constructor() {
    this.prog = geProgram(LAVA_FS(), LAVA_VS);
    this.tiles();
  }
  /* the skin's two tiling textures, made once on the GPU: plates (distance to the nearest crack, height, fine noise, small cracks) and their slopes */
  tiles() {
    const n = 512, mk = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, n, n);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
    const p = geProgram(LAVA_TILE), fb = gl.createFramebuffer(), af = gl.getExtension('EXT_texture_filter_anisotropic'), T = this.T = [mk(), mk()];
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    T.forEach((t, i) => {
      geUse(p, { uT: { tex: T[0] }, uPass: i });
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (!i) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, null); /* not read while it is drawn into */
      }
      gl.viewport(0, 0, n, n);
      gl.bindVertexArray(quadVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (af)
        gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
  }
  draw(S, U, o) {
    const n = o.rows;
    geUse(this.prog, { uClip: { i: 0 }, uClipY: 0, ...U, uBed: { tex: S.bed }, uD0: { tex: S.D.T[0] }, uD1: { tex: S.D.T[1] }, uT0: { tex: this.T[0] }, uT1: { tex: this.T[1] }, uGrid: [S.x0, S.z0, S.size, n], uCells: S.n, uGlow: o.glow, uFlowT: S.time });
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(-1.5, -6); /* the terrain's own mesh is coarser: keep the lava in front where they nearly touch */
    gl.bindVertexArray(emptyVAO);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (n + 1), n);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindVertexArray(quadVAO);
  }
}

/* =====================================================================
   Volcano · volumetric glow (src/volcano/lava_air.js): class LavaAir. The air over the lava lights up, and the heat makes it waver.
   After VolumetricLavaGlow in FX Lab's Magma (Codevember 2026 #23, Jaume Sanchez Elias, MIT). What is kept: the glow held back over the lava itself, the march through the air near hot rock, the
   squared heat (big pours stand out from thin cracks), the deep red to orange colours, the rising mist, and the shimmer driven by the hot air along the ray.
   What differs: Magma asks a 3D volume round one rock. Here the lava is a height field, so two small maps do that job, made from the simulation each frame:
     near  160 x 160, heat and lava height spread about 4 m: the bright air close over the flow
     wide   80 x 80, spread about 14 m: the dim red dome further out
   A view ray is marched through the box the hot lava takes up, at a third of the resolution, denser toward the ground, then smoothed by distance and added.
   Magma's own wide screen blur is left out: the engine's bloom already does that for everything that glows.
   Settings (group Lava flow): lavaAir strength (0 = off, costs nothing), lavaAirH reach, lavaShimmer.
   ===================================================================== */
const LAIR_HEAT = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uD0,uBed; uniform float uCells;
void main(){ vec4 s=vec4(0.); for(int j=-1;j<=1;j+=2) for(int i=-1;i<=1;i+=2){ vec2 q=vUv+vec2(i,j)*.5/uCells; vec4 a=texture(uD0,q);
    float y=texelFetch(uBed,ivec2(q*uCells),0).x+a.x, k=max(a.y,a.z*.72*(1.-a.w)), h=smoothstep(.22,.85,k)*smoothstep(.03,.2,a.x)*step(-.3,y); s+=vec4(h,h*y,0.,0.); }
  o=s*.25; }`;
const LAIR_BLUR = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uDir;
void main(){ vec4 s=texture(uT,vUv)*.2; float w=.2; for(int i=1;i<=5;i++){ float f=float(i), g=.2*exp(-f*f*.11); s+=(texture(uT,vUv+uDir*f)+texture(uT,vUv-uDir*f))*g; w+=2.*g; } o=s/w; }`;
const LAIR_FS = () => GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o; ${GE_COMMON}
  uniform vec3 uRo,uF,uR,uU,uB0,uB1; uniform sampler2D uScene,uN,uW,uT1; uniform vec4 uGrid; uniform vec3 uAir; uniform float uSteps,uJit;
  vec3 rayDir(vec2 uv){ vec2 q=(uv*2.-1.)*vec2(uAspect,1.); return normalize(uF*uZoom+q.x*uR+q.y*uU); }
  void main(){ vec3 rd=rayDir(vUv); float D=texelFetch(uScene,ivec2(vUv*vec2(textureSize(uScene,0))),0).a; o=vec4(0.,0.,0.,0.);
    vec3 iv=1./(rd+vec3(1e-6)), a=(uB0-uEye)*iv, b=(uB1-uEye)*iv, mn=min(a,b), mx=max(a,b); float t0=max(max(mn.x,mn.y),max(mn.z,0.)), t1=min(min(mx.x,mx.y),min(mx.z,D));
    if(t1<=t0) return;
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+uJit,vec2(.06711056,.00583715)))), L=t1-t0, pu=0.; vec3 acc=vec3(0.); float hot=0.;
    for(int i=0;i<40;i++){ if(float(i)>=uSteps) break; float u=(float(i)+j)/uSteps, k=1.-u; float t=t1-L*k*k, dt=2.*k*L/uSteps; vec3 p=uEye+rd*t;   /* denser toward the ground */
      vec2 q=(p.xz-uGrid.xy)/uGrid.z, e=min(q,1.-q); vec2 n=texture(uN,q).xy, w=texture(uW,q).xy; float in1=smoothstep(0.,.04,min(e.x,e.y));
      float hw=max(p.y-w.y/max(w.x,1e-4),0.), hn=max(p.y-n.y/max(n.x,1e-4),0.);
      float near=n.x*n.x*exp(-hn/(uAir.y*.32))*2.2, far=w.x*exp(-hw/uAir.y)*.6, d=(near+far)*in1; hot+=far*dt; if(d<.002) continue;
      float m=texture(uT1,vec2(p.x+p.z*.6,p.y*.8-uTime*1.7)*.021).b*.6+texture(uT1,vec2(p.z-p.x*.5,p.y*.7-uTime*2.6)*.047+.4).a*.4; m=.35+1.3*smoothstep(.25,.8,m);
      vec3 c=mix(vec3(.45,.03,.004),vec3(1.1,.26,.02),smoothstep(0.,.6,d)); acc+=c*(d*m*dt*exp(-t*.0012)); }
    /* over the lava's own face the glow is held back (as Magma does over its rock), so the dark crust and cracks stay readable; soft, since the map is */
    if(D<5e4){ vec2 q=((uEye+rd*D).xz-uGrid.xy)/uGrid.z; if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))) acc*=mix(1.,.08,smoothstep(.12,.6,texture(uN,q).x)); }
    acc*=uAir.x*.13; acc/=1.+dot(acc,vec3(.3,.5,.2))*.5;   /* looking along the flow it glows, it does not burn out */
    o=vec4(acc*uExp,hot); }`;
const LAIR_SMOOTH = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uL,uScene; uniform vec2 uPx;
void main(){ ivec2 z=textureSize(uScene,0); float dc=max(texelFetch(uScene,ivec2(vUv*vec2(z)),0).a,.1), w=0.; vec4 s=vec4(0.);
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 q=vUv+vec2(x,y)*uPx; float d=texelFetch(uScene,ivec2(clamp(q,0.,.999)*vec2(z)),0).a, k=1./(.06+abs(d-dc)/dc)*exp(-float(x*x+y*y)*.18); s+=texture(uL,q)*k; w+=k; } o=s/w; }`;
const LAIR_OUT = `#version 300 es
precision highp float; in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D uSrc,uL,uT1; uniform float uTime,uShim,uAspect;
void main(){ vec4 g=texture(uL,vUv); vec2 n=vec2(vUv.x*uAspect,vUv.y);
  vec2 a=texture(uT1,n*vec2(1.9,.8)-vec2(0.,uTime*.11)).ba-.5, b=texture(uT1,n*vec2(4.6,1.8)+vec2(.37,-uTime*.25)).ab-.5;
  vec2 q=clamp(vUv+(a+b*.6)*vec2(1.,.5)*uShim*.0065*smoothstep(.6,9.,g.a),.001,.999); float keep=texture(uSrc,vUv).a; vec4 s=texture(uSrc,q);
  if(s.a<keep*.6) s=texture(uSrc,vUv);   /* never drag something near over what is behind it */
  o=vec4(s.rgb+texture(uL,q).rgb,keep); }`;
class LavaAir {
  constructor(steps) {
    this.steps = steps;
    [this.pH, this.pB, this.pM, this.pS, this.pO] = [LAIR_HEAT, LAIR_BLUR, LAIR_FS(), LAIR_SMOOTH, LAIR_OUT].map(f => geProgram(f));
    this.N = [fbo(160, 160), fbo(160, 160)];
    this.W = [fbo(80, 80), fbo(80, 80)];
    this.n = 0;
  }
  pass(p, u, t) {
    geUse(p, u);
    target(t);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  size(w, h) {
    const a = Math.max(8, Math.round(w / 3)), b = Math.max(8, Math.round(h / 3));
    if (this.w === w && this.h === h)
      return;
    for (const f of [this.L, this.L2, this.C])
      if (f)
        f.dispose();
    this.L = fbo(a, b);
    this.L2 = fbo(a, b);
    this.C = fbo(w, h);
    Object.assign(this, { w, h, a, b });
  }
  /* S: the lava simulation, hot: where it glows (the probe's list), tex: the skin's noise texture */
  draw(X, U, S, hot, tex, P) {
    const k = P.lavaAir ?? 1, sh = P.lavaShimmer ?? 1, F = X.buf.fin, reach = P.lavaAirH ?? 14;
    if (k <= 0 || !hot || !hot.length)
      return;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], pad = 14 + reach;
    for (const h of hot)
      [h.x, h.y, h.z].forEach((v, i) => {
        lo[i] = Math.min(lo[i], v - pad);
        hi[i] = Math.max(hi[i], v + pad + (i === 1 ? reach * 1.5 : 0));
      });
    lo[1] = Math.max(lo[1], -.5);
    this.size(X.w, X.h);
    S.begin();
    const D = { tex: S.D.T[0] }, blur = (T, r) => {
        this.pass(this.pB, { uT: { tex: T[0].tex }, uDir: [r / S.size, 0] }, T[1]);
        this.pass(this.pB, { uT: { tex: T[1].tex }, uDir: [0, r / S.size] }, T[0]);
      };
    this.pass(this.pH, { uD0: D, uBed: { tex: S.bed }, uCells: S.n }, this.N[0]);
    blur(this.N, 1.6);
    this.pass(this.pB, { uT: { tex: this.N[0].tex }, uDir: [4 / S.size, 0] }, this.W[0]);
    blur(this.W, 5);
    this.n++;
    const src = { tex: F.T ? F.T[0].tex : F.tex };
    this.pass(this.pM, { ...U, ...FXR.camU(X.eye, X.cam, X.zoom, X.aspect), uScene: src, uN: { tex: this.N[0].tex }, uW: { tex: this.W[0].tex }, uT1: { tex }, uGrid: [S.x0, S.z0, S.size, 0], uB0: lo, uB1: hi, uAir: [k * (P.lavaGlow ?? 1), reach, 0], uSteps: this.steps, uJit: this.n % 8 * 5.588 }, this.L);
    this.pass(this.pS, { uL: { tex: this.L.tex }, uScene: src, uPx: [1 / this.a, 1 / this.b] }, this.L2);
    this.pass(this.pO, { uSrc: src, uL: { tex: this.L2.tex }, uT1: { tex }, uTime: U.uTime ?? S.time, uShim: sh, uAspect: X.aspect }, this.C);
    /* back into the finished frame */
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.C.fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.fb);
    gl.blitFramebuffer(0, 0, X.w, X.h, 0, 0, X.w, X.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}
if (typeof CREDITS !== 'undefined')
  CREDITS[0][1].push(['Volumetric lava glow, after Magma (Codevember 2026 #23) by Jaume Sanchez Elias', 'MIT \u00a9 2026 Jaume Sanchez', 'https://github.com/spite/codevember-2026/tree/main/23', 'The glow in the air over the lava.']);

/* =====================================================================
   Volcano · steam, gas and spatter (src/volcano/steam.js): class VolcSteam.
   Steam puffs rise where the simulation says hot rock meets the sea; gas drifts from the crater; glowing clots are thrown from the vent and, in bursts, from the
   shoreline (a wave shutting over hot lava). All of it is one particle list on the CPU (a few hundred), sent as one instanced buffer a frame.
   Puffs: soft discs broken up by the lava's noise texture, lit by the sun and sky, and from below by the lava they came from; faded where they meet the ground.
   Clots: short streaks along their path, cooling from yellow to black as they fly; the ones that reach the ground go out.
   ===================================================================== */
const VS_VS = `#version 300 es
  precision highp float; precision highp int; uniform mat4 uVP; uniform vec3 uCR,uCU,uCamF,uEye; uniform float uKind; ${GE_BEND}
  layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; layout(location=2) in vec4 aV; out vec2 vQ; out vec3 vP; out vec4 vA; flat out float vS;
  /* aP: position, size   aQ: opacity, heat, turn, seed   aV: velocity, kind */
  void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vQ=c; vA=aQ; vS=aP.w; vec3 w;
    if(uKind<.5){ float s=sin(aQ.z), k=cos(aQ.z); vec2 r=mat2(k,s,-s,k)*c; w=aP.xyz+(uCR*r.x+uCU*r.y)*aP.w; vQ=r; }
    else { vec3 d=aV.xyz-uCamF*dot(aV.xyz,uCamF); float l=length(d); d=l>.01?d/l:uCU; vec3 e=normalize(cross(d,uCamF)); float px=max(aP.w,.0011*distance(aP.xyz,uEye)); w=aP.xyz+d*c.y*(px+min(l,18.)*.022)+e*c.x*px; }
    vP=w; gl_Position=uVP*vec4(geBend(w),1.); }`;
const VS_FS = () => GE_HEAD + `in vec2 vQ; in vec3 vP; in vec4 vA; flat in float vS; layout(location=0) out vec4 o0; ${GE_COMMON} ${LAVA_COL}
  uniform sampler2D uT1,uDep,uAirW; uniform vec4 uGrid; uniform float uKind,uGlow;
  void main(){ float r=length(vQ), dist=length(vP-uEye); vec3 V=(vP-uEye)/dist;
    if(uKind>.5){ if(r>1.) discard; float k=1.-smoothstep(.35,1.,r); o0=vec4(geFog(lavaCol(vA.y)*uGlow*1.3*uExp,V,dist)*k,k)*vA.x; return; }
    if(r>1.) discard;
    vec2 q=vQ*.16+vec2(vA.w*7.31,vA.w*3.7), dr=vec2(uTime*.012,-uTime*.02); float n=texture(uT1,q+dr).b, m=texture(uT1,q*2.7-dr*1.6).a;
    float d=1.-r+(n-.5)*1.15+(m-.5)*.5, a=smoothstep(.12,.75,d)*(1.-smoothstep(.72,1.,r))*vA.x; if(a<.004) discard;
    float sd=texelFetch(uDep,ivec2(gl_FragCoord.xy),0).a; a*=clamp((sd-dist)/(vS*.55),0.,1.)*smoothstep(-.1,.8+vS*.12,vP.y);
    vec3 N=normalize(uCR*(vQ.x+(n-.5)*1.4)+uCU*(vQ.y+(m-.5)*1.4)-uCamF*sqrt(max(1.05-r*r,.05)));
    float dl=dot(N,uSunL)*.5+.5, back=pow(max(dot(V,uSunL),0.),6.); vec3 c=uSunC*(.10+.42*dl*dl+.7*back*(1.-a))+mix(uAmbG,uAmbS,N.y*.5+.5)*.95;
    c*=mix(vec3(.93,.95,.97),vec3(.62,.56,.5),step(1.5,vA.w)); c+=vec3(1.,.27,.05)*vA.y*uGlow*(.55-.45*N.y);   /* lava light from below */
    vec2 g=(vP.xz-uGrid.xy)/uGrid.z; vec2 w=texture(uAirW,g).xy*uGrid.w; c+=vec3(1.,.25,.04)*uGlow*1.5*min(w.x,.8)*exp(-max(vP.y-w.y/max(w.x,1e-4),0.)/22.)*(.7-.5*N.y);   /* and from the flow it stands over */
    o0=vec4(geFog(c*uExp,V,dist)*a,a); }`;
class VolcSteam {
  constructor(max) {
    this.max = max;
    this.maxE = Math.round(max * .8);
    this.A = [];
    this.E = [];
    this.em = [];
    this.tot = 0;
    this.acc = [0, 0, 0];
    this.burst = 2;
    this.prog = geProgram(VS_FS(), VS_VS);
    this.vb = gl.createBuffer();
    this.buf = new Float32Array((this.max + this.maxE) * 12);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    this.ptr(0);
  }
  ptr(first) {
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    for (let i = 0; i < 3; i++)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, first * 48 + i * 16);
  }
  clear() {
    this.A = [];
    this.E = [];
    this.em = [];
    this.tot = 0;
  }
  /* list: [{x,y,z,w}] where it steams, w = how hard */
  sources(list) {
    this.em = list;
    this.tot = list.reduce((a, e) => a + e.w, 0);
  }
  pick() {
    let r = Math.random() * this.tot;
    for (const e of this.em)
      if ((r -= e.w) <= 0)
        return e;
    return this.em[0];
  }
  puff(x, y, z, o) {
    if (this.A.length < this.max)
      this.A.push({ x, y, z, vx: 0, vy: 0, vz: 0, age: 0, life: 7, s0: 1.6, s1: 13, a: .5, heat: .5, rot: Math.random() * 6.28, sp: (Math.random() - .5) * .25, seed: Math.random(), ...o });
  }
  clot(x, y, z, vx, vy, vz, s, life) {
    if (this.E.length < this.maxE)
      this.E.push({ x, y, z, vx, vy, vz, s, age: 0, life });
  }
  /* o: {wind:[x,z] m/s, vent:[x,y,z], power, steam, ground(x,z), eye} */
  step(dt, o) {
    if (!(dt > 0))
      return;
    const R = Math.random, rate = this.tot > .02 ? Math.min(this.max / 8, 4 + this.tot * 1.1) * o.steam : 0;
    for (this.acc[0] += rate * dt; this.acc[0] >= 1; this.acc[0]--) {
      const e = this.pick(), k = Math.min(1, .35 + e.w * .12);
      this.puff(e.x + (R() - .5) * 9, Math.max(e.y, 0) + .5 + R(), e.z + (R() - .5) * 9, { vx: (R() - .5) * 2, vy: 2.6 + R() * 2.6 + k * 1.5, vz: (R() - .5) * 2, life: 5.5 + R() * 4.5, s0: 1.3 + R() * 1.4, s1: 7 + 7 * k + R() * 4, a: .2 + .22 * k, heat: .5 * k + .1 });
    }
    /* gas from the crater */
    for (this.acc[1] += (o.power > .02 ? 3.2 : 1) * o.steam * dt; this.acc[1] >= 1; this.acc[1]--)
      this.puff(o.vent[0] + (R() - .5) * 18, o.vent[1] + 1.5, o.vent[2] + (R() - .5) * 18, { vx: 0, vy: 4 + R() * 3, vz: 0, life: 9 + R() * 5, s0: 4, s1: 22 + R() * 10, a: .2, heat: .85 * Math.min(o.power, 1.4), seed: 1.5 + R() * .49 });
    /* the fountain in the vent, pulsing */
    const pw = o.power * (.45 + .55 * Math.max(0, Math.sin(this.t = (this.t || 0) + dt * 1.7) * .6 + Math.sin(this.t * .37) * .6));
    for (this.acc[2] += 55 * pw * dt; this.acc[2] >= 1; this.acc[2]--) {
      const a = R() * 6.28, h = R() * R() * 4.6, v = 8 + R() * 11 * Math.min(2.4, .5 + pw);
      this.clot(o.vent[0] + Math.cos(a) * 2, o.vent[1] + .5, o.vent[2] + Math.sin(a) * 2, Math.cos(a) * h, v, Math.sin(a) * h, .14 + R() * R() * .42, 3.4 + R() * 2);
    }
    /* a wave shuts over hot rock: a burst */
    if ((this.burst -= dt) < 0 && this.tot > 1.5) {
      this.burst = .9 + R() * 3.4 / Math.min(2.5, .5 + this.tot * .08);
      const e = this.pick(), n = 10 + R() * 22 | 0, f = .6 + R() * .8;
      for (let i = 0; i < n; i++) {
        const a = R() * 6.28, h = 1 + R() * 5;
        this.clot(e.x, Math.max(e.y, 0) + .4, e.z, Math.cos(a) * h * f, (6 + R() * 9) * f, Math.sin(a) * h * f + 1.5, .08 + R() * R() * .26, 1.6 + R() * 1.5);
      }
      for (let i = 0; i < 5; i++)
        this.puff(e.x + (R() - .5) * 4, Math.max(e.y, 0) + 1, e.z + (R() - .5) * 4, { vx: (R() - .5) * 5, vy: 7 + R() * 5, vz: (R() - .5) * 5, life: 4 + R() * 3, s0: 2, s1: 13 + R() * 6, a: .5, heat: .8 });
    }
    const W = o.wind;
    for (const p of this.A) {
      const k = Math.min(1, dt * .55), up = Math.max(p.vy, .9 + 1.4 * (1 - p.age / p.life));
      p.age += dt;
      p.vx += (W[0] * Math.min(1, .35 + p.y * .03) - p.vx) * k;
      p.vz += (W[1] * Math.min(1, .35 + p.y * .03) - p.vz) * k;
      p.vy = up + (1.3 - up) * k * .8;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.sp * dt;
    }
    for (const p of this.E) {
      p.age += dt;
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.vy < 0 && p.y < Math.max(o.ground(p.x, p.z), 0))
        p.age = 1e9;
    }
    this.A = this.A.filter(p => p.age < p.life);
    this.E = this.E.filter(p => p.age < p.life);
  }
  draw(X, U, tex, glow) {
    const n = this.A.length, m = this.E.length, B = this.buf, e = X.eye;
    if (!n && !m)
      return;
    for (const p of this.A)
      p.d = (p.x - e[0]) * X.cam.f[0] + (p.y - e[1]) * X.cam.f[1] + (p.z - e[2]) * X.cam.f[2];
    this.A.sort((a, b) => b.d - a.d);
    let k = 0;
    for (const p of this.A) {
      const t = p.age / p.life, s = p.s0 + (p.s1 - p.s0) * (1 - Math.pow(1 - t, 1.8)), a = p.a * Math.min(1, t * 9) * Math.pow(1 - t, 1.25) * Math.min(1, Math.max(0, (p.d - 1) / 6));
      B.set([p.x, p.y, p.z, s, a, p.heat * Math.pow(1 - t, 3), p.rot, p.seed, p.vx, p.vy, p.vz, 0], k++ * 12);
    }
    for (const p of this.E)
      B.set([p.x, p.y, p.z, p.s, Math.min(1, (p.life - p.age) * 2.5), Math.max(.3, 1.02 - p.age / p.life * .72), 0, 0, p.vx, p.vy, p.vz, 1], k++ * 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.subarray(0, k * 12));
    const F = X.buf.fin;
    target(F);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); /* the distance kept in alpha stays */
    const u = { ...U, uT1: { tex }, uDep: { tex: X.buf.scene.T[0].tex }, uGlow: glow };
    for (const [kind, first, cnt] of [[1, n, m], [0, 0, n]]) {
      if (!cnt)
        continue;
      this.ptr(first);
      geUse(this.prog, { ...u, uKind: kind });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cnt);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(quadVAO);
  }
}

/* =====================================================================
   Volcano · the controller (src/volcano/system.js): class VolcanoSystem (Volcano), an engine system like any other (Predator.auto).
   Runs the lava (lava_sim.js) at a fixed step, draws it (lava_draw.js) with the solid world, the steam and spatter (steam.js) after the water, and ties them
   to the rest of the engine:
     ground    every few seconds the new rock is read back on the terrain grid and becomes real ground: the sea's shore and foam follow it, plants under it burn away,
               collision and the walking map see it (GameEngine.terrainChanged)
     light     up to eight point lights follow the hottest parts of the flow (light manager), so rock, land and steam round it are lit
     air       the air over the hot parts glows and wavers (lava_air.js), drawn before the steam
     wind      steam drifts with the engine's one global wind
   Settings: group Lava flow. Commands: lava reset | lava (report). Needs: terrain, water, lights, tiers.
   ===================================================================== */
const VOLC_SET = {
  lavaPower: [1, 0, 3, .01, 'Eruption strength (0 = the vent stops; past 2 the crater runs over its rim)'],
  lavaSpeed: [2, .25, 4, .05, 'Lava time (\u00d7)'],
  lavaRun: [1, .2, 3, .05, 'Runniness (\u00d7)'],
  lavaCool: [1, .1, 4, .05, 'Cooling (\u00d7)'],
  lavaGlow: [1, .2, 3, .05, 'Glow (\u00d7)'],
  lavaAir: [1, 0, 4, .05, 'Volumetric glow: the air over the lava (\u00d7, 0 = off)'],
  lavaAirH: [14, 4, 40, 1, 'Volumetric glow: how high it reaches (m)'],
  lavaShimmer: [1, 0, 3, .05, 'Heat shimmer over the lava (\u00d7)'],
  lavaLights: { v: true, label: 'The flow lights the land round it' },
  lavaSteam: [1, 0, 2, .05, 'Steam and gas (\u00d7)'],
  lavaSpatter: { v: true, label: 'Fountain in the vent, bursts at the shore' },
  lavaLand: { v: true, label: 'Cooled lava becomes real ground (shoreline, collision)' },
  hazeSky: { v: true, label: 'Haze takes its colour from the sky on screen (off = by the hour)' }
};
GameEngine.schema = { 'Lava flow': VOLC_SET, ...GameEngine.schema };
class VolcanoSystem extends PESystem {
  static key = 'volcano';
  static needs = ['terrain', 'water', 'lights', 'tiers'];
  constructor() {
    super('volcano', { label: 'Lava flow into the ocean', file: 'volcano/system.js', groups: ['Lava flow'] });
    Object.assign(this, { sim: null, face: null, steam: null, built: 0, failed: '', lamps: [], probeT: 0, landT: 0, wetN: 0, land: 0, newLand: 0, landMs: 0, k: 0 });
  }
  init(R) {
    this.R = R;
    const S = this;
    R.core.step('volcano', 'lava: flow, cool, freeze; steam and spatter; the ground it makes', (dt, t, P) => S.update(dt, P), 35); /* before the water's step (40): new ground and the water over it change in the same frame */
    Object.assign(GameEngine, { passLavaMirror(X) {
        S.mirror(X);
      }, passLava(X) {
        S.draw(X);
      }, passLavaAir(X) {
        S.drawAir(X);
      }, passLavaSteam(X) {
        S.drawSteam(X);
      } });
    Predator.pass({ fn: 'passLavaMirror', sys: 'volcano', label: 'lava: joins the sea\'s mirror picture', reads: 'world', makes: 'world', at: 79 });
    Predator.pass({ fn: 'passLava', sys: 'volcano', label: 'lava and the rock it makes', reads: 'P g geoOn VP U', makes: '', at: 100.8 });
    Predator.pass({ fn: 'passLavaAir', sys: 'volcano', label: 'volumetric glow over the lava', reads: 'P w h fin geoOn U cam eye aspect zoom', makes: '', at: 112.4 }); /* before the steam: the steam stands in front of it */
    Predator.pass({ fn: 'passLavaSteam', sys: 'volcano', label: 'steam, gas, spatter', reads: 'P g fin geoOn VP U cam eye', makes: '', at: 112.5 });
    R.commands.on('lava', a => {
      if (a === 'reset')
        this.restart();
      return this.report();
    }, 'lava: what the flow is doing; lava reset starts the eruption over');
  }
  P() {
    return state.game_engine.fx;
  }
  live() {
    return !!(this.sim && this.G && this.G._volcReady);
  }
  /* a new island is up: ground under the flow, everything cold */
  start(G) {
    this.G = G;
    if (!this.sim) {
      const t = GE_TIERS.indexOf(this.R.tiers.now);
      this.sim = new LavaSim(t <= 1 ? 256 : 384, VOLC.size, VOLC.x0, VOLC.z0);
      this.face = new LavaDraw();
      this.air = new LavaAir(t <= 0 ? 14 : t <= 1 ? 18 : t <= 2 ? 24 : 32);
      this.rows = t <= 1 ? 160 : t <= 2 ? 256 : 384;
      this.steam = new VolcSteam(t <= 0 ? 130 : t <= 1 ? 180 : t <= 2 ? 240 : 340);
    }
    this.base = Float32Array.from(this.R.terrain.heights);
    this.baseID = this.G.ID.slice();
    this.top = new Float32Array(this.sim.L.w * this.sim.L.w);
    this.burnt = new Uint8Array(this.top.length);
    this.reset0();
  }
  reset0() {
    const S = this.sim, T = this.R.terrain;
    S.reset((x, z) => T.heightAt(x, z), (x, z) => this.first(x, z));
    this.steam.clear();
    this.lamps = [];
    this.newLand = this.land = this.wetN = 0;
    this.k = 0;
    this.probeT = this.landT = 0;
    let rim = 0; /* the crater's rim: the lake must be able to rise past it */
    for (let k = 0; k < 24; k++)
      rim = Math.max(rim, T.heightAt(VOLC.cx + VOLC.rim * Math.cos(k * .2618), VOLC.cz + VOLC.rim * Math.sin(k * .2618)));
    this.rimY = rim;
    this.lakeY = T.heightAt(VOLC.cx, VOLC.cz) + 6.4;
  }
  /* the eruption is already under way when the page opens: the channel is running for its first two thirds */
  first(x, z) {
    if (Math.abs(x - VOLC.cx) > 40 || z < VOLC.cz + 20)
      return null;
    const pt = VOLC.path.pt, M = pt.length - 1, k0 = (z - VOLC.cz - 8) / (VOLC.coast - 3) * M | 0;
    let b = 1e9, bk = 0;
    for (let k = Math.max(0, k0 - 14); k <= Math.min(M, k0 + 14); k++) {
      const d = Math.hypot(x - pt[k][0], z - pt[k][1]);
      if (d < b) {
        b = d;
        bk = k;
      }
    }
    const t = bk / M, w = 5.5;
    return t > .72 || b > w ? null : [1.35 * (1 - b * b / w / w) + .1, .97 - t * .1, .86 - t * .12 - .25 * b / w];
  }
  /* put the land back as it was and erupt again */
  restart() {
    const G = this.G;
    if (!this.live())
      return;
    const HW = this.R.terrain.heights;
    HW.set(this.base);
    G.ID.set(this.baseID);
    this.burnt.fill(0);
    this.top.fill(0);
    G.terrainChanged(VOLC.x0, VOLC.z0, VOLC.x0 + VOLC.size, VOLC.z0 + VOLC.size, { hw: true });
    this.reset0();
  }
  update(dt, P) {
    const G = this.R.engine;
    if (this.failed || !EXT_CBF && !gl.getExtension('EXT_color_buffer_half_float'))
      return;
    if (!G._volcReady || G.genJob) {
      this.R.lights.put('volcano', null);
      return;
    }
    if (this.built !== G._volcReady) {
      try {
        this.start(G);
        this.built = G._volcReady;
      }
      catch (e) {
        this.failed = String(e && e.message || e).slice(0, 700);
        PELog.add('lava', this.failed);
        return;
      }
    }
    const S = this.sim, h = 1 / 60;
    S.poll();
    /* fixed steps; a slow frame runs at most 8, so a slow device sees slower lava, not a stall */
    S.acc += Math.min(dt, .1) * (P.lavaSpeed ?? 2);
    const n = Math.min(8, Math.floor(S.acc / h));
    S.acc = Math.min(S.acc - n * h, h);
    const p1 = P.lavaPower ?? 1, pw = p1 + Math.max(0, p1 - 1) ** 2 * 1.1; /* past 1 it climbs faster: near the top the crater runs over on every side */
    if (n > 0) {
      S.step(n, h, { vent: [VOLC.cx, VOLC.cz, 7], lakeR: VOLC.rim * .8, fill: this.lakeY, rim: this.rimY, rate: .62 * pw, run: P.lavaRun ?? 1, cool: P.lavaCool ?? 1 });
      S.display();
      this.k++;
    }
    if (dt > 0 && (this.probeT -= dt) < 0) {
      this.probeT = .2;
      S.read('probe', (a, b) => this.probe(a, b));
    }
    if (dt > 0 && P.lavaLand !== false && (this.landT -= dt) < 0) {
      this.landT = 3;
      S.read('land', a => this.ground(a));
    }
    this.light(dt, P);
    const w = (P.wind ?? 40) * Math.PI / 180, ws = Math.min(9, (P.windSpeed ?? 6) * .55);
    this.steam.step(Math.min(dt, .05), { wind: [Math.cos(w) * ws, Math.sin(w) * ws], vent: [VOLC.cx, this.lakeY, VOLC.cz], power: P.lavaSpatter === false ? 0 : P.lavaPower ?? 1, steam: P.lavaSteam ?? 1, ground: (x, z) => this.R.terrain.heightAt(x, z) });
  }
  /* 32 x 32 sums: where it steams, where it glows */
  probe(a, b) {
    const S = this.sim, m = 32, q = S.n / m, list = [], hot = [];
    let wet = 0;
    for (let j = 0; j < m; j++)
      for (let i = 0; i < m; i++) {
        const c = (j * m + i) * 4, x = u => S.x0 + (i * q + u) * S.dx, z = v => S.z0 + (j * q + v) * S.dx;
        if (a[c] > .15) {
          list.push({ x: x(a[c + 1]), z: z(a[c + 2]), y: a[c + 3], w: Math.min(a[c], 14) });
          wet += a[c];
        }
        if (b[c] > .4)
          hot.push({ x: x(b[c + 1]), z: z(b[c + 2]), y: b[c + 3], w: b[c] });
      }
    this.wetN = wet;
    this.steam.sources(list);
    this.hot = hot;
  }
  /* eight lights share out the hot cells between them and slide to the middle of their share: they follow the flow without popping */
  light(dt, P) {
    const H = this.hot, L = this.lamps, N = 8;
    if (P.lavaLights === false || !H || !H.length) {
      this.R.lights.put('volcano', null);
      return;
    }
    while (L.length < Math.min(N, H.length)) {
      let best = null, bd = -1;
      for (const h of H) {
        const d = L.reduce((m, l) => Math.min(m, Math.hypot(l.x - h.x, l.z - h.z)), 1e3) * Math.sqrt(h.w);
        if (d > bd) {
          bd = d;
          best = h;
        }
      }
      L.push({ x: best.x, y: best.y, z: best.z, w: 0 });
    }
    const A = L.map(() => [0, 0, 0, 0]);
    for (const h of H) {
      let b = 0, bd = 1e9;
      L.forEach((l, i) => {
        const d = Math.hypot(l.x - h.x, l.z - h.z);
        if (d < bd) {
          bd = d;
          b = i;
        }
      });
      const a = A[b];
      a[0] += h.x * h.w;
      a[1] += h.y * h.w;
      a[2] += h.z * h.w;
      a[3] += h.w;
    }
    const k = Math.min(1, dt * 1.6), t = this.sim.time;
    L.forEach((l, i) => {
      const a = A[i];
      if (a[3] > 0) {
        l.x += (a[0] / a[3] - l.x) * k;
        l.y += (a[1] / a[3] - l.y) * k;
        l.z += (a[2] / a[3] - l.z) * k;
      }
      l.w += (Math.min(a[3], 160) - l.w) * k;
    });
    const g = P.lavaGlow ?? 1;
    this.R.lights.put('volcano', L.filter(l => l.w > .5).map((l, i) => {
      const c = 26 * Math.sqrt(l.w) * g * (1 + .07 * Math.sin(t * 5.1 + i * 2.3) + .05 * Math.sin(t * 11.7 + i));
      return { type: 'point', mode: 'forward', p: [l.x, l.y + 5.5, l.z], c: [c, c * .27, c * .045], r: 52, sprite: 0 };
    }));
  }
  /* the new rock becomes the engine's ground: only the box that changed, a little under the lava's own surface */
  ground(a) {
    if (!this.live())
      return;
    const G = this.G, N = GE_N, HW = this.R.terrain.heights, S = VOLC.span, cell = S / N, oi = Math.round((VOLC.x0 / S + .5) * N), oj = Math.round((VOLC.z0 / S + .5) * N), V = GE_MATS.indexOf('Volcanic');
    const M = this.sim.L.w;
    if (Math.abs(this.P().span - S) > .5)
      return; /* another world size: the grids do not line up; the lava still runs, the ground stays */
    let x0 = 1e9, x1 = -1, z0 = 1e9, z1 = -1, area = 0, vol = 0;
    const t0 = performance.now(), done = [], burn = new Map();
    for (let j = 1; j < M - 1; j++)
      for (let i = 1; i < M - 1; i++) {
        const q = j * M + i, so = a[q * 4], c = (oj + j) * N + oi + i, b = this.base[c];
        vol += so;
        if (b < 0 && b + so + a[q * 4 + 1] > .1)
          area++;
        if (!this.burnt[q] && so + a[q * 4 + 1] > .22) {
          this.burnt[q] = 1; /* trees and grass under the flow burn */
          if (b > 0) {
            for (let e = 0; e < 4; e++)
              G.PL[c * 4 + e] = 0;
            G.PL2[c * 4] = 0;
            G.PL2[c * 4 + 1] = 0;
            const k = (j >> 2) * M + (i >> 2);
            if (!burn.has(k))
              burn.set(k, { x: 0, z: 0, n: 0 });
            const B = burn.get(k);
            B.x += (oi + i + .5) * cell - S / 2;
            B.z += (oj + j + .5) * cell - S / 2;
            B.n++;
            x0 = Math.min(x0, i);
            x1 = Math.max(x1, i);
            z0 = Math.min(z0, j);
            z1 = Math.max(z1, j);
          }
        }
        if (so - this.top[q] < .12 && so - this.top[q] > -.25 || so < .15 && this.top[q] < .15)
          continue;
        done.push(q, c);
        x0 = Math.min(x0, i);
        x1 = Math.max(x1, i);
        z0 = Math.min(z0, j);
        z1 = Math.max(z1, j);
      }
    this.newLand = area * cell * cell;
    this.land = vol * cell * cell;
    if (x1 < 0)
      return;
    for (let k = 0; k < done.length; k += 2) {
      const q = done[k], c = done[k + 1];
      this.top[q] = a[q * 4];
      HW[c] = this.base[c] + a[q * 4] - Math.min(.3, a[q * 4] * .5);
      G.ID[c] = V;
      if (G.BIO)
        G.BIO[c] = 0;
      for (let e = 0; e < 4; e++)
        G.PL[c * 4 + e] = 0;
      G.PL2[c * 4] = 0;
      G.PL2[c * 4 + 1] = 0;
    }
    const X = i => (oi + i + .5) * cell - S / 2, Z = j => (oj + j + .5) * cell - S / 2;
    G.terrainChanged(X(x0), Z(z0), X(x1), Z(z1), { hw: true, clear: [...burn.values()].map(b => ({ x: b.x / b.n, z: b.z / b.n, r: 1.6 + 1.25 * Math.sqrt(b.n) })) });
    this.landMs = performance.now() - t0;
  }
  /* ---------- drawing ---------- */
  opt(P) {
    return { rows: this.rows, glow: P.lavaGlow ?? 1 };
  }
  on(X) {
    return this.live() && X.geoOn && this.k > 0 && !this.failed;
  }
  /* the sea's planar reflection draws the world a second time through X.world: the lava goes along */
  mirror(X) {
    if (!this.on(X) || !X.world)
      return;
    const w = X.world, S = this;
    X.world = function (U, mir) {
      const r = w.apply(this, arguments);
      if (mir)
        S.face.draw(S.sim, U, { rows: 160, glow: X.P.lavaGlow ?? 1 });
      return r;
    };
  }
  draw(X) {
    if (!this.on(X) || !X.g)
      return;
    target(X.g);
    this.face.draw(this.sim, { ...X.U, uVP: X.VP }, this.opt(X.P));
    if (this.G.pm)
      this.G.pm('lava');
  }
  drawAir(X) {
    if (!this.on(X) || !X.fin || (X.P.lavaAir ?? 1) <= 0)
      return;
    this.air.draw(X, X.U, this.sim, this.hot, this.face.T[1], X.P);
    if (this.G.pm)
      this.G.pm('lava air');
  }
  drawSteam(X) {
    if (!this.on(X) || !X.fin || (X.P.lavaSteam ?? 1) <= 0 && X.P.lavaSpatter === false)
      return;
    this.steam.draw(X, { ...X.U, uVP: X.VP, uAirW: { tex: this.air.W[0].tex }, uGrid: [this.sim.x0, this.sim.z0, this.sim.size, (X.P.lavaAir ?? 1) > 0 ? 1 : 0] }, this.face.T[1], X.P.lavaGlow ?? 1);
    if (this.G.pm)
      this.G.pm('steam');
  }
  report() {
    return { time: +(this.sim ? this.sim.time : 0).toFixed(1), rock_m3: Math.round(this.land), newLand_m2: Math.round(this.newLand), steaming: +this.wetN.toFixed(1), puffs: this.steam ? this.steam.A.length : 0, clots: this.steam ? this.steam.E.length : 0, lights: this.lamps.length, groundMs: +this.landMs.toFixed(1), failed: this.failed || undefined };
  }
  line() {
    const r = this.report();
    return `lava: ${r.time} s · ${r.rock_m3} m3 of rock · ${r.newLand_m2} m2 of new land · steam ${r.steaming}` + (r.failed ? ' · FAILED ' + r.failed : '');
  }
}
Predator.auto(VolcanoSystem, 'Volcano');

/* =====================================================================
   Volcano · haze that matches the sky (src/volcano/haze.js): class SkyHaze (SkyHazeSys).
   The engine tints distance with one colour worked out from the hour. Near sunset that formula parts from the clouds and sky actually on screen, and the far sea
   fades to blue or black against a pink sky. Here a strip of the finished sky picture just above the horizon is read back (one row of pixels, a few times a second, no
   stall) and, eased, used as the haze colour. Setting hazeSky (group Lava flow); off = the engine's own colour.
   ===================================================================== */
class SkyHaze extends PESystem {
  static key = 'skyHaze';
  static needs = [];
  constructor() {
    super('volcano.haze', { label: 'Haze colour from the sky picture', file: 'volcano/haze.js', groups: ['Lava flow'] });
    Object.assign(this, { c: null, want: null, rd: null, n: 0 });
  }
  init(R) {
    this.R = R;
    const S = this;
    Object.assign(GameEngine, { passSkyHaze(X) {
        S.run(X);
      } });
    Predator.pass({ fn: 'passSkyHaze', sys: 'volcano.haze', label: 'haze colour from the sky', reads: 'P U cam zoom', makes: 'U', at: 78 });
  }
  run(X) {
    if (X.P.hazeSky === false || !X.U || !X.buf || !X.buf.sky) {
      this.c = this.want = null;
      return;
    }
    this.poll();
    if (!this.rd && (this.n++ % 12 === 0 || !this.want))
      this.read(X);
    if (this.want) {
      this.c = this.c ? this.c.map((v, i) => v + (this.want[i] - v) * .06) : this.want.slice();
      X.U.uFogC = this.c;
    }
  }
  read(X) {
    const f = X.cam.f, u = X.cam.u, l = Math.hypot(f[0], f[2]);
    if (l < .05)
      return;
    const y = .5 + .5 * ((u[0] * f[0] + u[2] * f[2]) / l) / l * X.zoom, s = X.buf.sky, row = Math.round((y + .02) * s.h);
    if (row < 1 || row > s.h - 2)
      return; /* the horizon is off the screen: the last colour stays */
    const b = gl.createBuffer(), w = Math.min(s.w, 256);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, w * 16, gl.STREAM_READ);
    gl.readPixels((s.w - w) >> 1, row, w, 1, gl.RGBA, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.rd = { b, w, s: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) };
  }
  poll() {
    const r = this.rd;
    if (!r)
      return;
    const st = gl.clientWaitSync(r.s, 0, 0);
    if (st !== gl.ALREADY_SIGNALED && st !== gl.CONDITION_SATISFIED)
      return;
    const d = new Float32Array(r.w * 4), a = [0, 0, 0];
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.b);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.deleteBuffer(r.b);
    gl.deleteSync(r.s);
    this.rd = null;
    for (let i = 0; i < r.w; i++)
      for (let k = 0; k < 3; k++)
        a[k] += Math.min(d[i * 4 + k], 3) / r.w; /* the sun's own disc does not count */
    if (a.every(isFinite))
      this.want = a;
  }
}
Predator.auto(SkyHaze, 'SkyHazeSys');

