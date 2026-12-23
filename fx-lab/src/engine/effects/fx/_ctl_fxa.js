/* Predator Engine · the effect object · helpers shared by the per-file effects of agent fxa (effects/fx/_ctl_fxa.js). v188.
   What it does, in plain words: an effect's own file calls fxaOrbFx(entry, controls) instead of geOrbFx(). That lets the effect have as many controls as its example
   has, of every kind the panel knows, and lets it talk to the engine's systems once a frame:
     controls   key:[default,min,max,step,'label'] a slider (as GE_ORBCTL)  ·  {v:'#rrggbb',type:'color',label} a colour  ·  {v:'name',options:[...],label} a list  ·
                {v:true,label} a tick box  ·  {v:'name',options:[...],label,presets:{name:{key:value}}} the example's presets: choosing one sets the other controls
                (the controls' defaults first, then the preset's own values), as the library's preset list does.
                The system's own table only reads sliders; effects/fx/_post_fxa.js (after effects/orbfx_system.js in the manifest) gives the other kinds to the panel.
     entry.tick(S,dt,P,V,seg)   once a frame before the draw (the system's `strips` hook): S = this effect's own state, V = the control values by key, seg() adds a
                glowing strip in the object's own space (bolts, sparks, embers). Lights go through FXA.light() (the light manager), wind comes from FXA.wind().
     entry.u(S,P,V)             the effect's own uniforms (the system's `uni` hook). The four floats of uK are not used: every control has its own named uniform.
   Nothing here draws: the system (effects/orbfx_system.js) still makes the program, the mesh and the one call per pass. */
const FXA={ z4:[0,0,0,0], _lin:new Map(), lightFx:null,
  /* a colour control as linear rgb (cached: the panel hands back the same strings) */
  lin(h){ let c=this._lin.get(h); if(!c){ c=/^#[0-9a-f]{6}$/i.test(h||'')?hex2lin(h):[1,1,1]; if(this._lin.size>400) this._lin.clear(); this._lin.set(h,c); } return c; },
  vals(E,P){ const C=E.fxaC, V={}; for(const k in C){ const d=C[k], v=P[k]; V[k]=v===undefined||v===null?(Array.isArray(d)?d[0]:d.v):v; } return V; },
  orb(){ return Predator.R.entities.orb||null; },
  yaw(){ return (Predator.R.effects&&Predator.R.effects.orbA)||0; },
  /* a point or direction of the object's own space (radius 1, turning with it) in the world, and a world direction in the object's space */
  toW(l){ const o=this.orb(), a=this.yaw(), c=Math.cos(a), s=Math.sin(a), R=o?o.s:1, C=o?o.c:[0,0,0]; return [C[0]+(l[0]*c+l[2]*s)*R,C[1]+l[1]*R,C[2]+(-l[0]*s+l[2]*c)*R]; },
  dirL(w){ const a=this.yaw(), c=Math.cos(a), s=Math.sin(a); return [w[0]*c-w[2]*s,w[1],w[0]*s+w[2]*c]; },
  /* the camera in the object's own space, or null when it is not known */
  eyeL(){ const o=this.orb(), e=Predator.R.drawSort&&Predator.R.drawSort.eye; if(!o||!e||!(e[0]||e[1]||e[2])) return null; return this.dirL([(e[0]-o.c[0])/o.s,(e[1]-o.c[1])/o.s,(e[2]-o.c[2])/o.s]); },
  /* the global wind (core/pe_wind.js) as a drift in the object's own space: direction x speed in m/s */
  wind(){ const w=Predator.R.wind&&Predator.R.wind.now; if(!w) return [0,0,0]; return this.dirL([w.x*w.speed,0,w.z*w.speed]); },
  /* lights the shown effect gives off, through the light manager (lighting/pe_lights.js): [{l:[x,y,z] in the object's space, c:[r,g,b], r: reach in object radii}].
     Handed over again every frame; effects/fx/_post_fxa.js takes them away when the effect is no longer shown. Setting orbLight (off) silences them, as it does the system's own. */
  light(E,P,list){ if(!Predator.R.lights) return; const o=this.orb(); if(!o||P.orbLight===false||P.onEffect===false||!list||!list.length){ Predator.R.lights.put('effects.fx',null); this.lightFx=null; return; }
    const k=(P.lampPower??1)*(P.orbGlow??1); this.lightFx=E.name;
    Predator.R.lights.put('effects.fx',list.slice(0,4).map(L=>({p:this.toW(L.l),c:[L.c[0]*k,L.c[1]*k,L.c[2]*k],r:(L.r||6)*o.s+4,sprite:0}))); },
  preset(E,S,P,V){ const C=E.fxaC, pk=E.fxaPk; if(!pk) return V; const now=V[pk]; if(S.pre===undefined){ S.pre=now; return V; } if(now===S.pre) return V; S.pre=now;
    const ps=C[pk].presets[now]; if(!ps) return V; const keys=[]; for(const k in C){ if(k===pk) continue; const d=C[k]; P[k]=k in ps?ps[k]:(Array.isArray(d)?d[0]:d.v); keys.push(k); }
    try{ if(typeof refresh==='function'){ refresh(keys); save(); } }catch(e){} return this.vals(E,P); } };
function fxaOrbFx(E,C){ E.fxaC=C; E.fxaPk=Object.keys(C).find(k=>C[k]&&C[k].presets)||null; const tick=E.tick, u=E.u;
  E.strips=function(S,dt,P,K,seg){ let V=FXA.vals(E,P); V=S.V=FXA.preset(E,S,P,V); if(tick) tick.call(E,S,dt,P,V,seg); };
  E.uni=function(S,P,K){ return {uK:FXA.z4,...(u?u.call(E,S,P,S.V||FXA.vals(E,P)):{})}; };
  return geOrbFx(E,C); }
