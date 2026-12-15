// Waterfalls in the infield: a cliff that faces the main straight, three rivers falling over it into a pool, with spray, mist and a rainbow.
// The water shaders are ported from the Predator Engine (FX Lab's ge_falls.js, itself from the Waterfalls demo) to three.js: a curtain thrown on a
// ballistic arc from each lip in two layers, the pattern riding the water so the streaks stretch as it speeds up; instanced spray, lip drops, mist and
// rainbow droplets (each droplet shows only the colour of its angle to the antisolar point, so the bow sits at 40.6–42.4° like a real one).
// Four styles as in the demo: Natural, Anime, Silky, Glow. Budget: 6 draw calls for the water, about 4k triangles of curtain, 2,900 particles.
import * as THREE from 'three';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const STYLES = ['Natural', 'Anime', 'Silky', 'Glow'];
// the layout (metres): the cliff runs east-west across the infield; north of it a plateau, south of it the pool, then grass down to the main straight
export const FALLS = {
  x0: -75, x1: 210, WL: 1.2, PH: 44,                                  // cliff ends, pool water level, plateau height
  zc: x => -118 + 6 * Math.sin(x / 40) + 3 * Math.sin(x / 13 + 1),     // the foot of the cliff
  lips: [{ x: 0, w: 12 }, { x: 70, w: 18 }, { x: 135, w: 10 }],
  poolD: 40,                                                           // the pool reaches this far south of the cliff
};
const F = FALLS;
const endK = x => ss(F.x0, F.x0 + 52, x) ** .8 * ss(F.x1, F.x1 - 52, x) ** .8;   // the cliff tapers into the ground at both ends
const zW = x => F.zc(x) - 34 * (1 - endK(x)) ** 1.4;                    // and curls back into the plateau there, so it reads as a bay, not a wall
export function fallsTerrain(x, z, h, fbm) {                          // shapes the natural ground: plateau, pool and river channels
  const zc = F.zc(x), side = ss(F.x0 - 60, F.x0, x) * ss(F.x1 + 60, F.x1, x), back = ss(-330, -280, z);
  const plat = F.PH + 3 * (fbm(x / 70 + 4, z / 70 - 2, 3) - .5) - 2.4 * Math.exp(-Math.min(...F.lips.map(l => (x - l.x) ** 2)) / (2 * 5 * 5)) * ss(-230, -200, z);
  const zw = zW(x), inK = ss(zw - 4, zw - 9, z) * side * back * Math.max(endK(x), .25 * ss(F.x0 - 50, F.x0, x) * ss(F.x1 + 50, F.x1, x));   /* the plateau rises behind the rock wall, which caps the gap */
  let out = h + (Math.max(h, plat) - h) * inK;
  const dz = z - zc, px = (x - (F.x0 + F.x1) / 2) / ((F.x1 - F.x0) / 2 + 12);
  const pool = dz > -2 ? (1 - px * px) * (1 - (Math.max(0, dz) / F.poolD) ** 2) : 0;
  if (pool > 0) { const bed = F.WL - .6 - 3.2 * Math.min(1, pool * 2.2); out = Math.min(out, bed + (out - bed) * ss(.08, 0, pool)); }
  return out;
}
export function fallsKeepClear(x, z) {                                // trees stay off the pool, the cliff face and the river channels
  const zc = F.zc(x); if (x > F.x0 - 15 && x < F.x1 + 15 && z > zc - 14 && z < zc + F.poolD + 12) return true;
  return F.lips.some(l => Math.abs(x - l.x) < l.w * .5 + 7 && z < zc && z > -240);
}

const NOISE = `
  float fh12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float fvn(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); return mix(mix(fh12(i),fh12(i+vec2(1.,0.)),u.x),mix(fh12(i+vec2(0.,1.)),fh12(i+vec2(1.,1.)),u.x),u.y); }
  float ffbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*fvn(p); p=p*2.03+vec2(17.1,9.3); a*=.5; } return s; }
  float fwor(vec2 p){ vec2 i=floor(p), f=fract(p); float d=8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)), r=g+vec2(fh12(i+g),fh12(i+g+17.3))*.8+.1-f; d=min(d,dot(r,r)); } return sqrt(d); }`;
const LIGHT = `uniform vec3 sunDir, sunCol, ambS, ambG; uniform float uTime, uStyle;`;

export function buildFalls(T, M, envMap) {
  const root = new THREE.Group(), U = { sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, ambS: { value: new THREE.Color() }, ambG: { value: new THREE.Color() }, uTime: { value: 0 }, uStyle: { value: 0 } };
  const g = T.ground;
  /* ---- the cliff: a displaced wall of rock along the foot line, with strata ledges, mapped with the generated cliff material */
  {
    const NX = Math.round(F.x1 - F.x0), NY = 52, NC = 7, pos = [], uv = [], idx = [];
    for (let j = 0; j <= NY + NC; j++) for (let i = 0; i <= NX; i++) {
      const x = F.x0 + i, t = Math.min(1, j / NY), cap = Math.max(0, j - NY) * 1.9, top = F.WL - 4 + (F.PH + 1.5 - F.WL + 4 + 5 * (M.fbm(x / 26 + 9, 2, 3) - .5)) * endK(x), y = F.WL - 4 + (top - (F.WL - 4)) * t;
      const n = (M.fbm(x / 9, y / 7, 3) - .5) + .6 * (M.fbm(x / 30 + 3, y / 22, 3) - .5), ledge = .6 * Math.sin(y / 6.3 * Math.PI * 2) ** 8, lean = (1 - t) * 1.1;
      const lipCut = F.lips.reduce((a, l) => Math.max(a, Math.exp(-(((x - l.x) / (l.w * .55)) ** 2))), 0) * ss(.82, 1, t) * 2.2;
      pos.push(x, y - lipCut - cap * .05, zW(x) - 1.2 + n * 3.4 + ledge + lean - cap); uv.push(x / 15 + n * .2, (y + cap) / 12);
    }
    for (let j = 0; j < NY + NC; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const wall = new THREE.Mesh(geo, M.rock); wall.castShadow = wall.receiveShadow = true; root.add(wall);
  }
  /* ---- the falls: lip, base, direction */
  const falls = F.lips.map(l => {
    const zc = F.zc(l.x), dz = (F.zc(l.x + .5) - F.zc(l.x - .5)), nrm = new THREE.Vector3(-dz, 0, 1).normalize();   // the face looks south
    const lip = new THREE.Vector3(l.x, F.PH - .2, zc + .3), H = lip.y - F.WL, v0 = 2.3 + l.w * .06, tE = Math.sqrt(2 * H / 9.81);
    const base = lip.clone().addScaledVector(nrm, v0 * tE + 1.6); base.y = F.WL;
    return { lip, base, dir: nrm, w: l.w, h: H, v0 };
  });
  T.falls = falls;
  /* ---- the rivers on the plateau and the pool: one water material (ripples, foam where the falls land, sky reflection, sun glint) */
  const waterMat = new THREE.ShaderMaterial({ uniforms: { ...U, envMap: { value: envMap }, uPl: { value: falls.map(f => new THREE.Vector4(f.base.x, f.base.z, f.w, 0)) }, ...THREE.UniformsLib.fog }, fog: true, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; varying vec2 vF; attribute vec2 flow;
      #include <fog_pars_vertex>
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vF=flow; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `${LIGHT} uniform samplerCube envMap; uniform vec4 uPl[3]; varying vec3 vW; varying vec2 vF; ${NOISE}
      #include <fog_pars_fragment>
      void main(){ bool AN=uStyle>.5&&uStyle<1.5, SI=uStyle>1.5&&uStyle<2.5, GL=uStyle>2.5; vec2 p=vW.xz, fl=vF*uTime;
        float r1=fvn(p*.9+fl*1.3+vec2(uTime*.35,0.)), r2=fvn(p*2.1-fl*1.7+vec2(0.,uTime*.5)), r3=fvn(p*4.3+fl*2.+uTime*.8);
        float k=SI?.3:1.; vec3 n=normalize(vec3((r1-.5)*.35*k+(r3-.5)*.12*k,1.,(r2-.5)*.35*k));
        float foam=0.; for(int i=0;i<3;i++){ vec2 d=p-uPl[i].xy; float r=length(d*vec2(1.,1.4)); foam+=exp(-r*r/(uPl[i].z*uPl[i].z*.45))*(.55+.45*fvn(p*1.7-normalize(d+1e-3)*uTime*3.)); }
        foam+=smoothstep(.55,.95,length(vF))*.35*fvn(p*3.+fl*4.); foam=clamp(foam,0.,1.);
        vec3 V=normalize(vW-cameraPosition), R=reflect(V,n); float fr=.03+.97*pow(1.-max(dot(-V,n),0.),5.);
        vec3 sky=textureCube(envMap,vec3(R.x,max(R.y,.02),R.z)).rgb, deep=vec3(.012,.05,.055), c=mix(deep,sky,fr)+sunCol*pow(max(dot(R,sunDir),0.),220.)*3.;
        vec3 fc=(sunCol*max(sunDir.y,0.)*.9+ambS*1.2)*.95; if(AN){ foam=step(.42,foam); deep=vec3(.06,.3,.62); c=mix(deep,sky*.9,step(.6,fr+r1*.2))+sunCol*step(.996,dot(R,sunDir)); }
        if(GL){ c=c*.35+vec3(.05,.45,.42)*(.3+foam*2.); fc=vec3(.3,1.,.92)*1.6; }
        c=mix(c,fc,foam*.85); float a=mix(.9,1.,max(fr,foam)); c=mix(c,c*vec3(.75,.85,.82),.4*(1.-foam));
        gl_FragColor=vec4(c,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  {
    const pos = [], fl = [], idx = []; const quad = (a, b, c, d, fa, fb) => { const o = pos.length / 3; for (const [q, f] of [[a, fa], [b, fa], [c, fb], [d, fb]]) { pos.push(q.x, q.y, q.z); fl.push(f[0], f[1]); } idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); };
    // the pool: a fan of strips across the bay, drawn at the water level (the ground under it is the bed)
    const NX = 60, NZ = 12;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const P = (ii, jj) => { const x = F.x0 - 14 + (F.x1 - F.x0 + 28) * ii / NX, zc = F.zc(x); return new THREE.Vector3(x, F.WL, zc - 2 + (F.poolD + 6) * jj / NZ); };
      const fz = (jj) => [0, .25 + .9 * Math.exp(-jj)]; quad(P(i, j), P(i + 1, j), P(i, j + 1), P(i + 1, j + 1), fz(j / NZ), fz((j + 1) / NZ));
    }
    // the rivers: strips from the back of the plateau to each lip, water a little under the plateau surface
    for (const f of falls) {
      const M2 = 40; let prev = null;
      for (let k = 0; k <= M2; k++) {
        const t = k / M2, z = -235 + (f.lip.z + .4 + 235) * t, x = f.lip.x + Math.sin(t * 5 + f.w) * 3 * (1 - t), hw = f.w * (.38 + .12 * t), y = F.PH - .45;
        const cur = [new THREE.Vector3(x - hw, y, z), new THREE.Vector3(x + hw, y, z)]; if (prev) quad(prev[0], prev[1], cur[0], cur[1], [0, .8 + t], [0, .8 + t]); prev = cur;
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('flow', new THREE.Float32BufferAttribute(fl, 2)); geo.setIndex(idx);
    const water = new THREE.Mesh(geo, waterMat); water.renderOrder = 1; root.add(water);
  }
  /* ---- the curtains: a sheet per fall on a ballistic arc, two layers (instanced), kept clear of the rock */
  const sheetMat = new THREE.ShaderMaterial({ uniforms: { ...U, envMap: { value: envMap }, ...THREE.UniformsLib.fog }, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${LIGHT} attribute vec4 aU, aF; varying vec3 vW, vN; varying vec4 vU, vF; varying float vTau, vLay; ${NOISE}
      #include <fog_pars_vertex>
      void main(){ float lay=float(gl_InstanceID), d=aU.z, tau=sqrt(2.*(d+.05)/9.81), fy=(tau-uTime)*1.6;
        float w=fvn(vec2(aU.w*.18+lay*13.1,fy*.9))-.5, w2=fvn(vec2(aU.w*.6+3.+lay*5.,fy*2.3))-.5;
        vec3 p=position+normal*((w*.8+w2*.35)*(.12+.045*d)*smoothstep(0.,1.5,d)+lay*(.35+.02*d));
        vec4 wp=modelMatrix*vec4(p,1.); vW=wp.xyz; vN=normal; vU=aU; vF=aF; vTau=tau; vLay=lay; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `${LIGHT} uniform samplerCube envMap; varying vec3 vW, vN; varying vec4 vU, vF; varying float vTau, vLay; ${NOISE}
      #include <fog_pars_fragment>
      void main(){ float d=vU.z, u=vU.x, lx=vU.w, H=vF.y, Wd=vF.z, op=vF.w*(vLay>.5?.55:1.); bool AN=uStyle>.5&&uStyle<1.5, SI=uStyle>1.5&&uStyle<2.5, GL=uStyle>2.5;
        float fy=(vTau-uTime)*1.6+vLay*3.7, fq=SI?fy*.22:fy, s1=ffbm(vec2(lx*.55,fq*.42)), s2=fvn(vec2(lx*2.2+7.,fq*1.3)), cl=1.-fwor(vec2(lx*.7,fq*.6)), val=s1*1.05+s2*.3+cl*.45-.55, aer=smoothstep(.15,3.2,d);
        float ed=min(u,1.-u)*Wd*(1.+.18*min(1.,d/H)), rag=fvn(vec2(lx*.7,fy*1.3+31.))*(1.+d*.05), edgeA=smoothstep(0.,.8,ed-rag*.9+.3); val+=smoothstep(1.4,0.,ed)*.4; float hb=H-d; val+=smoothstep(5.5,0.,hb)*.55; val=clamp(val,0.,1.);
        if(SI) val=mix(val,.62+.38*val,.6);
        float a=mix(.3,1.,smoothstep(.1,.65,val))*mix(.65,1.,aer)*edgeA*op*smoothstep(-.4,1.4,hb+.6)*smoothstep(0.,.25,d+.1); if(AN) a=step(.5,edgeA)*op*mix(.88,1.,step(.38,val))*smoothstep(-.4,1.4,hb+.6);
        if(a<.004) discard; vec3 V=normalize(vW-cameraPosition), n=normalize(vN); if(dot(n,V)>0.) n=-n;
        float wrap=clamp(dot(n,sunDir)*.5+.55,0.,1.), back=pow(max(dot(V,sunDir),0.),4.)*(1.2-val*.6); vec3 Lt=sunCol*(wrap*.45+back*.9)+ambS*1.25+ambG*.35, white=Lt*mix(.68,1.08,val);
        vec3 R=reflect(V,n), glassy=textureCube(envMap,R).rgb*mix(.85,.4,smoothstep(0.,1.2,d))+ambS*.15; vec3 col=mix(glassy,white,clamp(val*aer*1.3+aer*.25,0.,1.));
        col+=sunCol*pow(max(dot(R,sunDir),0.),70.)*.6*(1.-aer*.5);
        if(AN){ float lines=step(.8,fvn(vec2(lx*3.3,fy*.07)))*step(.3,val), b1=step(.38,val), b2=step(.7,val); vec3 c=mix(mix(vec3(.16,.48,.82),vec3(.55,.84,1.),b1),vec3(1.),max(max(b2,lines),step(ed,.3)));
          c=mix(c,vec3(1.),step(hb,2.2+.8*fvn(vec2(lx*.9,fy*.3)))); col=c*(sunCol*.42*mix(.7,1.,step(.15,dot(n,sunDir)+.35))+ambS*1.3+ambG*.4); }
        if(SI) col=mix(col,white*1.05,.55); if(GL) col=col*.3+vec3(.22,1.,.92)*(.35+2.2*val*val)*(.55+.45*aer)*1.6;
        gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  {
    const P = [], N = [], AU = [], AF = [], idx = []; let base = 0;
    falls.forEach((f, fi) => {
      const px = -f.dir.z, pz = f.dir.x, K = Math.max(6, Math.round(f.w / 1.1)), MR = 30, tEnd = Math.sqrt(2 * (f.h + 2) / 9.81), cols = [];
      for (let i = 0; i <= K; i++) {
        const u = i / K, rows = [];
        for (let r = 0; r <= MR; r++) {
          const t = tEnd * Math.pow(r / MR, 1.35), fall = .5 * 9.81 * t * t, fl = 1 + .18 * Math.min(1, fall / f.h), ox = px * (u - .5) * f.w * fl, oz = pz * (u - .5) * f.w * fl;
          const out = f.v0 * t, x = f.lip.x + f.dir.x * out + ox, z = f.lip.z + f.dir.z * out + oz, y = f.lip.y + .05 - fall;
          if (y < F.WL - .5 && r > 2) { rows.push([x, F.WL - .5, z, fall]); break; } rows.push([x, y, z, fall]);
        }
        rows.forEach((q, r) => { const a = rows[Math.max(0, r - 1)], b = rows[Math.min(rows.length - 1, r + 1)], tg = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = new THREE.Vector3(px, 0, pz).cross(tg).normalize();
          P.push(q[0], q[1], q[2]); N.push(n.x, n.y, n.z); AU.push(u, r / MR, q[3], (u - .5) * f.w); AF.push(fi, f.h, f.w, Math.min(1, .55 + f.w / 30)); });
        cols.push(rows.length);
      }
      for (let i = 0; i < K; i++) { const a0 = base + cols.slice(0, i).reduce((s, v) => s + v, 0), b0 = a0 + cols[i], n = Math.min(cols[i], cols[i + 1]); for (let r = 0; r < n - 1; r++) idx.push(a0 + r, b0 + r, a0 + r + 1, a0 + r + 1, b0 + r, b0 + r + 1); }
      base += cols.reduce((s, v) => s + v, 0);
    });
    const geo = new THREE.InstancedBufferGeometry(); geo.instanceCount = 2;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('aU', new THREE.Float32BufferAttribute(AU, 4)); geo.setAttribute('aF', new THREE.Float32BufferAttribute(AF, 4)); geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((F.x0 + F.x1) / 2, F.PH / 2, F.zc(70)), 160);
    const sheet = new THREE.Mesh(geo, sheetMat); sheet.renderOrder = 3; sheet.frustumCulled = false; root.add(sheet);
  }
  /* ---- spray at the plunge, drops shed from the lip, mist and the rainbow: instanced quads, one draw each */
  const emit = falls.map(f => new THREE.Vector4(f.base.x, f.base.y, f.base.z, Math.atan2(f.dir.z, f.dir.x))), lipE = falls.map(f => new THREE.Vector4(f.lip.x + f.dir.x * .6, f.lip.y, f.lip.z + f.dir.z * .6, Math.atan2(f.dir.z, f.dir.x)));
  const PART_VS = `${LIGHT} uniform float uMode, uEmitN, uSize, uMist; uniform vec4 uEmit[3], uLip[3]; uniform vec2 uWind; attribute vec4 aR; attribute vec2 aC; varying vec2 vC, vS; varying float vA; varying vec3 vW;
    #include <fog_pars_vertex>
    void main(){ float r1=fract(aR.x*97.13), r2=fract(aR.y*57.31), r3=fract(aR.w*13.7), r4=fract(aR.z*29.3); int ei=int(min(aR.x*uEmitN,uEmitN-1.));
      vec4 e=uMode>.5&&uMode<1.5?uLip[ei]:uEmit[ei]; vec2 N=vec2(cos(e.w),sin(e.w)), T=vec2(-N.y,N.x); vec3 p; float a, rd, life, age, k; vec4 mv;
      if(uMode<1.5){ vec3 v0, p0;
        if(uMode<.5){ life=mix(.7,1.9,aR.y); k=1.3; v0=vec3(N.x,0.,N.y)*mix(.4,6.,r3)+vec3(T.x,0.,T.y)*(r1-.5)*5.+vec3(0.,mix(1.5,9.,r2*r2),0.); p0=e.xyz+vec3(T.x,0.,T.y)*(r4-.5)*5.+vec3(N.x,0.,N.y)*(r2-.3)*1.5; }
        else { life=mix(1.6,2.4,aR.y); k=.15; v0=vec3(N.x,0.,N.y)*mix(1.5,4.,r3)+vec3(T.x,0.,T.y)*(r1-.5)*.9+vec3(0.,(r2-.3)*.8,0.); p0=e.xyz+vec3(T.x,0.,T.y)*(r4-.5)*5.; }
        age=fract(uTime/life+aR.z)*life; float ex=exp(-k*age), ek=(1.-ex)/k; vec3 g=vec3(0.,-9.81,0.); p=p0+v0*ek+g*(age-ek)/k; vec3 vel=v0*ex+g*ek;
        a=smoothstep(0.,.06,age)*(1.-smoothstep(.75,1.,age/life))*step(e.y-.6,p.y+1.)*step(${F.WL.toFixed(2)}-.3,p.y); rd=uSize*mix(.6,1.4,r1)*(1.+length(p-cameraPosition)*.006);
        mv=viewMatrix*vec4(p,1.); vec3 vv=mat3(viewMatrix)*vel; vec2 ax=length(vv.xy)>1e-4?normalize(vv.xy):vec2(0.,1.); float L=clamp(length(vel)*.045,1.,6.); mv.xy+=vec2(-ax.y,ax.x)*aC.x*rd+ax*aC.y*rd*L; }
      else if(uMode<2.5){ life=mix(6.,13.,aR.y); age=fract(uTime/life+aR.z)*life; k=age/life;
        p=e.xyz+vec3(N.x,0.,N.y)*(mix(.3,8.,r3)+age*mix(.3,1.6,r1))+vec3(T.x,0.,T.y)*(r4-.5)*8.+vec3(0.,.4+mix(.25,1.3,r2)*age*(1.-k*.45),0.)+vec3(uWind.x,0.,uWind.y)*age*.35;
        rd=mix(1.,6.,sqrt(k))*mix(.7,1.35,r1); a=smoothstep(0.,.16,k)*(1.-smoothstep(.5,1.,k))*uMist; if(uStyle>.5&&uStyle<1.5){ rd*=.5; a*=1.-smoothstep(.25,.5,k); }
        float an=aR.w*6.2832+age*(r2-.5)*.3; vec2 cs=vec2(cos(an),sin(an)), c=vec2(aC.x*cs.x-aC.y*cs.y,aC.x*cs.y+aC.y*cs.x); mv=viewMatrix*vec4(p,1.); mv.xy+=c*rd; }
      else { life=mix(2.5,5.,aR.y); age=fract(uTime/life+aR.z)*life; k=age/life;
        p=e.xyz+vec3(N.x,0.,N.y)*mix(.6,16.,r3*r3)+vec3(T.x,0.,T.y)*(r4-.5)*12.+vec3(0.,mix(.4,16.,pow(r2,1.4))-age*1.3,0.)+vec3(uWind.x,0.,uWind.y)*age*.25;
        a=smoothstep(0.,.15,k)*(1.-smoothstep(.75,1.,k))*(1.-r3*.55); rd=.012*length(p-cameraPosition)*mix(1.,1.6,r1)+.03; mv=viewMatrix*vec4(p,1.); mv.xy+=aC*rd; }
      vA=a; vC=aC; vS=aR.xy; vW=p; gl_Position=projectionMatrix*mv; vec4 mvPosition=mv;
      #include <fog_vertex>
    }`;
  const PART_FS = `${LIGHT} uniform float uMode, uBow; varying vec2 vC, vS; varying float vA; varying vec3 vW; ${NOISE}
    #include <fog_pars_fragment>
    vec3 hue(float h){ return clamp(vec3(abs(h*6.-3.)-1.,2.-abs(h*6.-2.),2.-abs(h*6.-4.)),0.,1.); }
    void main(){ float dist=length(vW-cameraPosition); vec3 V=(vW-cameraPosition)/dist; bool AN=uStyle>.5&&uStyle<1.5; float a; vec3 col;
      if(uMode<1.5){ float r=length(vC*vec2(1.,.8)); a=vA*smoothstep(1.,.25,r); if(AN) a=vA*step(r,.7); else if(uStyle>1.5&&uStyle<2.5) a*=.3; float mu=max(dot(V,sunDir),0.);
        col=sunCol*(.3+2.*pow(mu,6.))+ambS*1.3; if(uStyle>2.5) col=vec3(.3,1.,.92)*(1.2+2.*fh12(vW.xz*7.)); }
      else if(uMode<2.5){ float r=length(vC), nz=fvn(vC*2.1+vS*37.)*.62+fvn(vC*4.7+vS*19.+3.)*.38; a=vA*smoothstep(1.,.12,r)*(.35+.85*nz)*smoothstep(1.5,8.,dist)*smoothstep(${F.WL.toFixed(2)},${(F.WL + 1.5).toFixed(2)},vW.y);
        if(AN) a=step(.42,smoothstep(1.,.12,r)*(.35+.85*nz))*min(vA*3.,.85)*smoothstep(1.5,8.,dist); else if(uStyle>1.5&&uStyle<2.5) a*=1.5;
        float mu=dot(V,sunDir), hg=(1.-.3025)/pow(1.3025-1.1*mu,1.5)*.25; col=sunCol*(.1+hg*.42)+mix(ambS,vec3(dot(ambS,vec3(.3333))),.55)*1.15+ambG*.3; if(AN) col=mix(col*.78,col*1.15,step(0.,vC.y+.15*nz)); if(uStyle>2.5) col=mix(col,vec3(.2,.85,.8)*1.4,.6); }
      else { float th=degrees(acos(clamp(dot(V,-sunDir),-1.,1.))), b1=(th-40.6)/1.8, b2=(53.-th)/3., w1=smoothstep(-.2,.15,b1)*smoothstep(1.2,.85,b1), w2=smoothstep(-.1,.15,b2)*smoothstep(1.1,.85,b2)*.12;
        vec3 c=hue((1.-clamp(b1,0.,1.))*.78)*w1+hue((1.-clamp(b2,0.,1.))*.78)*w2; a=vA*smoothstep(1.,.2,length(vC))*uBow/(1.+dist/25.); if(a*(w1+w2)<.002) discard;
        col=sunCol*mix(c,vec3(dot(c,vec3(.33))),.15)*.22*a; gl_FragColor=vec4(col,0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        return; }
      if(a<.003) discard; gl_FragColor=vec4(col,a*.8);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  const NP = 2900, qg = new THREE.InstancedBufferGeometry(); qg.instanceCount = NP;
  qg.setAttribute('aC', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); qg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); qg.setIndex([0, 1, 2, 0, 2, 3]);
  const rnd = new Float32Array(NP * 4); let sd = 1234567; for (let i = 0; i < rnd.length; i++) { sd = (Math.imul(sd, 1103515245) + 12345) >>> 0; rnd[i] = sd / 4294967296; }
  qg.setAttribute('aR', new THREE.InstancedBufferAttribute(rnd, 4));
  const parts = [];
  const part = (mode, n, extra, blend) => {
    const g2 = qg.clone(); g2.instanceCount = n; g2.boundingSphere = new THREE.Sphere(falls[1].base.clone(), 120);
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, uMode: { value: mode }, uEmitN: { value: falls.length }, uEmit: { value: emit }, uLip: { value: lipE }, uSize: { value: .055 }, uMist: { value: .32 }, uBow: { value: .8 }, uWind: { value: new THREE.Vector2(.6, .5) }, ...THREE.UniformsLib.fog, ...extra },
      vertexShader: PART_VS, fragmentShader: PART_FS, fog: true, transparent: true, depthWrite: false, blending: blend || THREE.NormalBlending, premultipliedAlpha: false });
    const mesh = new THREE.Mesh(g2, m); mesh.frustumCulled = false; mesh.renderOrder = 4 + mode; root.add(mesh); parts.push(mesh); return mesh;
  };
  part(0, 1500); part(1, 500); part(2, 160); const bow = part(3, 740, {}, THREE.AdditiveBlending);
  return {
    root, falls, U,
    setStyle(k) { U.uStyle.value = k; for (const p of parts) p.material.uniforms.uSize && (p.material.uniforms.uSize.value = k === 1 ? .09 : .055); bow.material.uniforms.uBow.value = k === 1 ? 1.1 : .8; },
    update(t, sunDir, sunCol, ambS, ambG) { U.uTime.value = t; U.sunDir.value.copy(sunDir); U.sunCol.value.copy(sunCol); U.ambS.value.copy(ambS); U.ambG.value.copy(ambG); },
  };
}
