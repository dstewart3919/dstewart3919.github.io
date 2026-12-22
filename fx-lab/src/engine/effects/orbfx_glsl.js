/* Predator Engine · the effect object: shared shader code (GE_FOS_GLSL) and colour palettes (effects/orbfx_glsl.js, split out of effects/ge_orbfx.js in v136; the build joins the files in manifest order, so the code runs exactly as before) */
const GE_ORBFX_OFF = 'Off (plain material)';
/* Fire Orb Shield (new_effects37), shared by the two fire orbs: its flame layers, colour ramp (cool, mid, hot), soot pool, rim, crackles and halo, in the object's own space */
const GE_FOS_GLSL = `
      const vec3 foMid=vec3(1.,.101,.0023), foHot=vec3(1.,.797,.358);
      vec3 foRamp(float t){ t=clamp(t,0.,1.6); return t<.3?mix(vec3(0.),vec3(.198,.0008,0.),t/.3):t<.68?mix(vec3(.198,.0008,0.),foMid,(t-.3)/.38):mix(foMid,foHot,min((t-.68)/.6,1.)); }
      vec3 foFlame(vec3 dir,float seed,float T,float spd){ vec3 fq=dir*vec3(2.6,1.3,2.6)+vec3(seed,-T*spd*.6,seed*.7);
        vec3 w=vec3(noise(fq*.7+vec3(T*.15,0.,0.)),noise(fq*.7+vec3(5.2,T*.11,1.3)),noise(fq*.7+vec3(2.,7.,T*.13)))-.5;
        float n=fbm(fq+w*1.5,4), d=n+.3*(.5-dir.y*.5)-.53, fil=exp(-d*d/.00018), dens=smoothstep(0.,.05,d)+fil*.35; return foRamp(clamp(d*3.,0.,1.5)+fil*.8)*dens*1.3; }
      /* glass = 1: the whole shield (soot, rim, crackles, dark glass); 0: the flame layers alone */
      vec4 foShield(vec3 V,float T,float spd,float Int,float Soot,float Shell,float glass){ vec3 ro,rd; gLit=0.; gEm=vec3(0.); if(!orbRay(V,ro,rd)) return vec4(0.);
        float b=dot(ro,rd), bb=dot(ro,ro), h=b*b-bb+1., dmin=sqrt(max(bb-b*b,0.)), a=0.; vec3 col=vec3(0.);
        if(h>0.){ h=sqrt(h); float t0=max(-b-h,0.), t1=-b+h, trS=1., dt=(t1-t0)/16.; vec3 arc=vec3(0.), nn=normalize(ro+rd*t0);
          if(glass>.5) for(int i=0;i<16;i++){ vec3 q=ro+rd*(t0+dt*(float(i)+.5)); float y=q.y, r=length(q);
            float soot=smoothstep(-.02,-.3,y)*(.55+.6*noise(q*2.4+vec3(0.,T*.25,0.)))*Soot;
            arc+=trS*mix(foMid,foHot,.25)*exp(-pow((y+.04+.03*noise(q*3.+T*.3))/.016,2.))*smoothstep(.84,.95,r)*(1.-smoothstep(.97,1.,r))*smoothstep(.35,-.25,dot(q,-rd)/max(r,1e-4))*dt*2.6;
            trS*=exp(-soot*35.*dt); if(trS<.02) break; }
          vec3 acc=arc*Int*Soot;
          for(int L=0;L<3;L++){ float k=L==1?.8:.97, hk=b*b-bb+k*k; if(hk<=0.) continue; float tk=L==2?-b-sqrt(hk):-b+sqrt(hk); if(tk<=0.) continue;
            vec3 dir=normalize(ro+rd*tk), e=foFlame(dir,float(L)*3.1,T,spd)*Int; if(L==0) acc+=e*trS*1.25; else if(L==1) acc+=e*trS*.5; else acc+=e*.8*pow(1.-max(dot(dir,-rd),0.),2.2); }
          col=acc;
          if(glass>.5){ float nv=max(dot(nn,-rd),0.), fn=fbm(nn*3.64+vec3(0.,-T*spd*1.2,0.),3), rim=(pow(1.-nv,9.)*1.4+pow(1.-nv,3.)*.07)*(.45+.9*smoothstep(.42,.7,fn));
            vec3 Lk=toL(normalize(vec3(-.45,.85,.35))); float rl=max(dot(reflect(rd,nn),Lk),0.), sp=pow(rl,260.)*.32+pow(rl,14.)*.035, ck=0.;
            for(int j=0;j<2;j++){ float ph=T*1.7+float(j)*.5, tw=floor(ph), life=fract(ph); vec3 o=vec3(hash(vec3(tw,float(j),1.)),hash(vec3(tw,float(j),2.)),hash(vec3(tw,float(j),3.)))*20.;
              vec3 cq=nn*2.2+o+.22*(vec3(noise(nn*9.+o),noise(nn*9.+o+5.1),noise(nn*9.+o+9.7))-.5); float l=abs(noise(cq)-.5), lw=fwidth(l)*1.3+1e-4;
              ck+=step(.6,hash(vec3(tw,float(j),4.)))*smoothstep(0.,.04,life)*(1.-smoothstep(.12,.24,life))*(1.-smoothstep(lw*.25,lw*.9,l))*smoothstep(.5,.62,noise(nn*1.3+o.yzx)); }
            col+=vec3(1.,.198,.025)*rim*Shell*Int*.85+vec3(1.,.92,.8)*sp*Shell+vec3(1.,.86,.6)*ck*Int*.75; a=.85-.25*trS; } }   /* the glass dims what is behind it to 15-40% */
        col+=foMid*Int*.06*exp(-max(dmin-1.,0.)/.07)*step(1.,dmin);   /* the halo just outside the glass */
        gEm=col; return vec4(0.,0.,0.,a); }`;
/* Chroma Lightning (new_effects38): its 'Rainbow mix' palette and its bolt: recursive midpoint displacement with forks. Segments [a, b, width scale, intensity, t0, t1];
   o = {chaos, gens, branch, blen, lim}: lim keeps every point inside that radius (the example keeps them above the ground) */
const GE_CL_PAL = [['#3fffe0', '#ffe94a'], ['#ff3fd0', '#ff9a2a'], ['#c04dff', '#ff5ad8'], ['#8cff4a', '#fff27a'], ['#4ab8ff', '#d0f4ff'], ['#ff4a7a', '#ffd04a']];
function geBolt(a, b, o) {
  const R = geRnd, add = (x, y) => [x[0] + y[0], x[1] + y[1], x[2] + y[2]], scl = (x, k) => [x[0] * k, x[1] * k, x[2] * k], len = x => Math.hypot(x[0], x[1], x[2]), keep = q => {
    const l = len(q);
    return l > o.lim ? scl(q, o.lim / l) : q;
  };
  let segs = [[a, b, 1, 1, 0, 1]], off = o.chaos * len(V3.sub(b, a));
  for (let g = 0; g < o.gens; g++) {
    const ns = [];
    for (const [p, q, w, it, t0, t1] of segs) {
      const d = V3.sub(q, p), l = len(d) || 1e-6, pr = V3.nrm(V3.crs(scl(d, 1 / l), [R() - .5, R() - .5, R() - .5])), m = keep(add(scl(add(p, q), .5), scl(pr, (R() * 2 - 1) * off))), tm = (t0 + t1) / 2;
      ns.push([p, m, w, it, t0, tm], [m, q, w, it, tm, t1]);
      if (g < o.gens - 1 && R() < o.branch * (it > .5 ? .45 : .2)) {
        const bd = V3.nrm(add(scl(V3.sub(m, p), 1 / (l * .5)), scl([R() - .5, R() - .5, R() - .5], .9)));
        ns.push([m, keep(add(m, scl(bd, l * o.blen * (1.5 + R() * 1.5)))), w * .55, it * .6, tm, Math.min(1, tm + .35)]);
      }
    }
    segs = ns;
    off *= .5;
  }
  return segs;
}
