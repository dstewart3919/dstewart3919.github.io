/* Predator Engine · input · from ge_render.js (split by system in v99) */
Object.assign(GameEngine,{
  pointer(e,P){ const ti=GE_TOOLS.indexOf(P.tool);
    if(ti===0){ let o=P.orbit-e.dx*3; if(o>3.14) o-=6.28; if(o<-3.14) o+=6.28; P.orbit=o; P.pitch=clamp(P.pitch-e.dy*60,4,85); return ['orbit','pitch']; }
    if(ti===1){ if(!this.cam) return; const k=P.camDist*1.1, r=this.cam.r, a=P.orbit+this.ot, fx=-Math.sin(a), fz=-Math.cos(a); P.tx=clamp(P.tx-(r[0]*e.dx*this.aspect+fx*e.dy)*k,-900,900); P.tz=clamp(P.tz-(r[2]*e.dx*this.aspect+fz*e.dy)*k,-900,900); return ['tx','tz']; }
    const hit=this.pick(e); if(!hit) return; this.brush=[hit.x,hit.z,this.time]; this.dab(ti,hit,P,!!e.first); return []; },
  pointerUp(){ if(this.draft){ const d=this.draft, P=state.game_engine.fx; this.draft=null; if(d.pts.length>1&&this.H){ this.roadAdd(P,d.pts,Math.max(0,GE_ROADS.indexOf(P.roadType)),P.roadW,false); this.roadMesh(); this.dT=true; this.dPl=true; this.dScatter=this.time+.2; } }
    if(this.dScatter!=null) this.dScatter=Math.min(this.dScatter,this.time+.05); }
});
