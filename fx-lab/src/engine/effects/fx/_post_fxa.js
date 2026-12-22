/* Predator Engine · the effect object · the panel side of the per-file effects' controls (effects/fx/_post_fxa.js). v188. Listed AFTER effects/orbfx_system.js.
   The system's table makes every control a slider ({v:d[0],min:d[1],...}). A control written as an object in an effect's own file (a colour, a list, a tick box:
   see effects/fx/_ctl_fxa.js) comes out of that with no value; this file gives the panel the control as it was written, shown only while its effect is chosen.
   It works on every per-file effect, whoever wrote it, and leaves alone any control another file has already put right.
   It also takes the effects' own lights away from the light manager when their effect is not the one shown. */
{ const G=GameEngine.schema['Effect object'];
  if(typeof GE_ORBFX_CTL!=='undefined') for(const E of GE_ORBFX){ const C=GE_ORBFX_CTL[E.name]; if(!C) continue;
    for(const k in C){ const d=C[k]; if(Array.isArray(d)||!d||typeof d!=='object') continue; if(G[k]&&G[k].v!==undefined) continue;
      const g={...d,when:P=>P.orbFx===E.name}; delete g.presets; G[k]=g; } } }
Predator.step('effects','effect object: lights of the per-file effects off when their effect is not shown',function(dt,t,P){
  if(typeof FXA!=='undefined'&&FXA.lightFx&&(FXA.lightFx!==P.orbFx||P.onEffect===false||P.orbLight===false)&&typeof LightMgr!=='undefined'){ LightMgr.put('effects.fx',null); FXA.lightFx=null; } },91);
