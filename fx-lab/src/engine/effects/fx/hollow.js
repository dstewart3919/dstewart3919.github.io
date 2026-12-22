/* Predator Engine · the effect object · Hollow (cut shells) (effects/fx/hollow.js). v188: moved out of effects/orbfx_list.js into its own file.
   From the library's Hollow (Codevember #7, example id cv_hollow): a thin shell eaten into a lattice of rounded holes, a warm lamp inside that lights the
   inner wall and glows through the thin parts.
   Controls: the example's own, by its names, ranges and defaults (Cells, Variation, Roundness, Hollow time, Strut, Fillet, Thickness, Puff, Palette, Translucency,
   Finish, Glow, Brightness, Warmth, Flicker).
   Engine systems: the shell is lit by the engine (sun through the shadow map, lamps, spot light, light probes, sky cube; effects/fx/_glsl_fxc.js) and hands its
   normal and colour to the deferred layers; fog and the emissive layer through the system's wrapper (only the lamp's light goes to the bloom); the lamp is a
   light manager light at the object's centre; palettes and finishes are material manager materials ('fx.hollow.<palette>', 'fx.hollow.finish.<finish>'). */
const GE_HO_PAL = { white: '#f2eee7', bone: '#e9dfcd', blush: '#f0cdca', magenta: '#9c1a6c' };
const GE_HO_FIN = { glossy: { rough: .08, specular: 1.45, sheen: 0, transmission: .05, glow: .5, sat: 1.12, value: .88, wax: 0, glaze: 1 }, plastic: { rough: .22, specular: 1.15, sheen: .05, transmission: .06, glow: .75, sat: 1.25, value: .93, wax: 0, glaze: 0 },
  porcelain: { rough: .46, specular: 1, sheen: .25, transmission: .25, glow: 1, sat: 1, value: 1, wax: 0, glaze: 0 }, wax: { rough: .32, specular: 1, sheen: .12, transmission: .5, glow: 1.4, sat: .92, value: .86, wax: 1, glaze: 0, tint: '#fff5e0' } };
/* a colour temperature in kelvin as linear rgb of luminance 1 (the example's kelvin()) */
function geHoKelvin(K) {
  const t = K / 100, r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -.1332047592), g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -.0755148492), b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = [r, g, b].map(v => {
    const s = Math.min(255, Math.max(0, v)) / 255;
    return s <= .04045 ? s / 12.92 : Math.pow((s + .055) / 1.055, 2.4);
  }), l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  return c.map(v => v / l);
}
geOrbFxC({ name: 'Hollow (cut shells)', from: 'Hollow (Codevember #7)', blend: 'opaque', twoSided: true, glsl: `${GE_FXC_GLSL}
      /* ported from Hollow (new_effects50). The example erodes a voxel shell on a worker and meshes it; here the lattice is a pattern of 3D cells cut through the
         object's skin: a strut runs along every cell border, its width Strut times the cell size, the holes' corners rounded by Roundness; the skin has a thickness,
         so a hole shows its side wall; Fillet rounds the struts' edges (1 = half-round tubes) and Puff swells them. The lamp inside lights the inner wall, shows as a
         bulb through the holes and glows through the wall where it is thin (Translucency, the finish's own transmission). */
      uniform vec4 uHoA,uHoB,uHoL,uHoM,uHoF;   /* shell colour, cell scale | rough, specular, transmission, glow | lamp colour x power, bulb | open 0..1, cycle, wax, glaze | sheen */
      float hqK;
      vec3 hqH3(vec3 c){ return vec3(h31(c),h31(c+17.3),h31(c+41.9)); }
      /* distance from x to the nearest cell border; where borders meet, the corner is rounded (hqK: the power of the blend, low = rounder); id = the cell's own
         number, bdir = the direction toward that border */
      float hqCell(vec3 x,out float id,out vec3 bdir){ vec3 ip=floor(x), fp=fract(x), mg=vec3(0.), mr=vec3(0.); float md=8.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int xx=-1;xx<=1;xx++){ vec3 g=vec3(xx,y,z), r=g+hqH3(ip+g)-fp; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
        id=h31(ip+mg+5.1); float acc=0.; bdir=vec3(0.);
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int xx=-1;xx<=1;xx++){ vec3 g=mg+vec3(xx,y,z), dv=g+hqH3(ip+g)-fp-mr; float l2=dot(dv,dv); if(l2<1e-5) continue; vec3 nr=dv*inversesqrt(l2); float d=max(dot(mr+.5*dv,nr),1e-3), w=pow(d,-hqK); acc+=w; bdir+=nr*(w/d); }
        bdir=normalize(bdir+1e-6); return pow(acc,-1./hqK); }
      /* > 0 inside a strut; lim = the strut's half width here (cell units), bdir as above */
      float hqField(vec3 q,out vec3 bdir,out float lim){ float id, f=exp((noise(normalize(q)*1.6+7.)-.5)*hoVar*1.4), bd=hqCell(q*uHoA.w*f+3.7,id,bdir);
        float st=hoStrut*.5*(1.+hoVar*.5*(id-.5)), open=clamp(uHoM.x*(1.+.6*hoVar)-.6*hoVar*h31(vec3(id*31.,uHoM.y,2.)),0.,1.); lim=mix(.5,st,open*open*(3.-2.*open)); return lim-bd; }
      vec4 fx(vec3 p,vec3 n,vec3 V,float t){ hqK=mix(14.,2.4,hoRound); bool outer=uSide>.5; vec3 rdl=normalize(toL(V)), ln=normalize(toL(n)), lampC=uHoL.rgb, alb=uHoA.rgb;
        if(!outer&&uHoL.w>0.){ vec3 ro=orbEye(); float b=dot(ro,rdl), h=b*b-dot(ro,ro)+.012; if(h>0.&&-b-sqrt(h)>0.){ float e=sqrt(h)/.11; fcDone(lampC*6.*(.4+.6*e*e),vec3(0.)); return vec4(0.,0.,0.,1.); } }   /* the bulb */
        float L=hoThick*1.6/max(abs(dot(rdl,ln)),.3); vec3 A=outer?p:p-rdl*L, B=outer?p+rdl*L:p, bd; float lim, s=hqField(A,bd,lim), rimk=1., side=0.; vec3 nl, at=A;
        if(s>0.){ float u=clamp(1.-s/lim,0.,1.), uf=clamp((u-(1.-hoFillet))/max(hoFillet,1e-3),0.,1.); vec3 et=-bd-ln*dot(-bd,ln); et=normalize(et+1e-6); rimk=uf*uf;
          nl=normalize(ln+et*(uf/sqrt(1.04-uf*uf)*.9+hoPuff*1.4*u)); }
        else { s=hqField(B,bd,lim); if(s<=0.) discard; vec3 et=-bd-ln*dot(-bd,ln); nl=normalize(normalize(et+1e-6)+ln*.25); side=1.; at=B; }   /* the side wall of a hole */
        vec3 nw=fcW(nl), wp=fcPos(at); float g=1./(.35+dot(at,at)), nv=max(dot(nw,-V),0.);
        if(!outer){ geGB2(nw,alb,uHoB.x); float fl=max(dot(nl,-normalize(at)),0.); fcDone(alb*lampC*g*.9*(.55+.45*fl),alb*fcIrr(wp,nw)*.3); return vec4(0.,0.,0.,1.); }   /* the inner wall: lit by the lamp, a little daylight through the holes */
        vec3 lit=fcPbr(wp,nw,V,alb,uHoB.x,0.,uHoB.y); lit+=uHoM.w*fcEnv(reflect(V,nw),0.)*(.04+.96*pow(1.-nv,5.))*.6+alb*uHoF.x*pow(1.-nv,4.)*mix(uAmbG,uAmbS,.7);   /* a glaze coat; the soft sheen of porcelain and wax */
        float thin=mix(.35+.9*rimk,1.2,side), sub=hoTrans*uHoB.z*uHoB.w*thin*(1.+uHoM.z*.6*pow(1.-nv,2.));   /* light through the wall, most where it is thin; wax glows at its edges */
        fcDone(mix(alb,vec3(1.),.35)*lampC*(sub*.8+side*.5*g),lit); return vec4(0.,0.,0.,1.); }` }, [['hoCells', [240, 40, 1000, 1, 'Hollow: Cells']], ['hoVar', [.6, 0, 1, .01, 'Hollow: Variation']], ['hoRound', [.75, .1, 1, .01, 'Hollow: Roundness']], ['hoTime', [12, 1, 30, .5, 'Hollow: Hollow time']],
  ['hoStrut', [.2, .06, .45, .01, 'Hollow: Strut']], ['hoFillet', [1, .1, 1, .01, 'Hollow: Fillet']], ['hoThick', [.026, .012, .06, .001, 'Hollow: Thickness']], ['hoPuff', [.3, 0, 1, .01, 'Hollow: Puff']],
  ['hoPalette', { v: 'white', options: Object.keys(GE_HO_PAL), label: 'Hollow: Palette' }], ['hoTrans', [.5, 0, 1, .01, 'Hollow: Translucency']], ['hoFinish', { v: 'porcelain', options: Object.keys(GE_HO_FIN), label: 'Hollow: Finish' }],
  ['hoGlow', { v: true, label: 'Hollow: Glow' }], ['hoLamp', [1, 0, 2, .01, 'Hollow: Brightness']], ['hoWarm', [2700, 1800, 4500, 50, 'Hollow: Warmth']], ['hoFlick', [.35, 0, 1, .01, 'Hollow: Flicker']]], { st: { clock: 0, cyc: 0, lamp: [0, 0, 0] },
  frame(X) {
    const st = this.st, T = X.v('hoTime'), hold = 18, close = 2;
    st.clock += X.dt;
    if (st.clock > T + hold + close) {
      st.clock = 0;
      st.cyc++;
    }
    const c = st.clock, open = c < T ? c / T : c < T + hold ? 1 : Math.max(0, 1 - (c - T - hold) / close), settle = c > T ? Math.min(1, (c - T) / 2) : 0, t = X.t;
    const flick = 1 + X.v('hoFlick') * settle * (.05 * Math.sin(t * 9.1) * Math.sin(t * 3.7 + 1) + .03 * Math.sin(t * 23.3) * Math.sin(t * 1.3)), on = X.v('hoGlow') ? X.v('hoLamp') * flick : 0, k = geHoKelvin(X.v('hoWarm'));
    st.lamp = k.map(v => v * on);
    const pn = X.opt('hoPalette'), fn = X.opt('hoFinish'), F0 = GE_HO_FIN[fn] || GE_HO_FIN.porcelain, M = geOrbMatC('fx.hollow.' + pn, { color: hex2lin(GE_HO_PAL[pn] || GE_HO_PAL.white), rough: .46 }), Fm = geOrbMatC('fx.hollow.finish.' + fn, { rough: F0.rough, params: { ...F0 } }), F = Fm.params || F0;
    /* the finish's saturation and value on the palette's colour, and wax's own tint */
    let col = M.color.slice(0, 3);
    const lum = .2126 * col[0] + .7152 * col[1] + .0722 * col[2], tint = F.tint ? hex2lin(F.tint) : [1, 1, 1];
    col = col.map((v, i) => Math.max(0, lum + (v - lum) * (F.sat ?? 1)) * (F.value ?? 1) * tint[i]);
    /* about Cells holes over a unit sphere: a cut through 3D cells of unit density shows about 1.45 cells per unit of area */
    return { uHoA: [col[0], col[1], col[2], Math.sqrt(X.v('hoCells') / 18.2)], uHoB: [Fm.rough ?? F0.rough, F.specular ?? 1, F.transmission ?? .25, F.glow ?? 1], uHoL: [st.lamp[0] * .9, st.lamp[1] * .9, st.lamp[2] * .9, on > 0 ? 1 : 0], uHoM: [open, st.cyc, F.wax ?? 0, F.glaze ?? 0], uHoF: [F.sheen ?? 0, 0, 0, 0] };
  },
  light(X) {
    const st = this.st, O = X.orb, s = O.s || 1, k = 40 * s;
    if (st.lamp[0] + st.lamp[1] + st.lamp[2] <= 0)
      return null;
    return [{ p: O.c, c: st.lamp.map(v => v * k), r: s * 9 + 6 }];
  } });
