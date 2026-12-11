/* =====================================================================
   96–110 — three.quarks, part 2: the 12 effect templates shipped with
   three.quarks-editor (QK_EDITOR, exact parameters) plus the last three
   three.quarks demos (custom blending, custom behavior plugin, texture
   sequencer). Uses the real texture1/texture2 atlases (QK_TEX).
   Adds two plugin behaviors to QK: SinWave and ApplySequences.
   ===================================================================== */
/* customPluginDemo's SinWave behavior: z = sin(t·f + (x+y)/size)·h − h/2 */
QK.plugins.SinWave=(sys,j,V)=>{ const f=V(sys,j.frequency), h=V(sys,j.height); let T=0;
  return {i(p){ f.i(p); h.i(p); },f(dt){ T+=dt; },u(p){ const t=p.age/p.life, H=h.v(p,t); p.pos[2]=Math.sin(T*f.v(p,t)+(p.pos[0]+p.pos[1])/j.waveSize)*H-H/2; },onLoop(){ T=0; }}; };
/* ApplySequences + TextureSequencer: particles fly into point sets sampled from images, one set per time window */
QK.plugins.ApplySequences=(sys,j)=>{ let T=0, idx=0, n=0; const seqs=j.sequencers, bez=u=>u*u*(3-2*u);
  return {i(p){ p.sid=n++; p.dst=[0,0,0]; p.beg=[0,0,0]; p.mov=false; },
    f(dt){ while(idx+1<seqs.length&&T>=seqs[idx+1].a) idx++; T+=dt; },
    u(p){ const s=seqs[idx], d=p.sid*j.delay;
      if(T>=s.a+d&&T<=s.b+d){ if(!p.mov){ p.mov=true; p.beg=p.pos.slice(); const L=s.loc, l=L[p.sid%L.length]; p.dst=[l[0]*s.sx+s.pos[0],l[1]*s.sy+s.pos[1],s.pos[2]]; }
        const u=bez(Math.min(1,(T-s.a-d)/(s.b-s.a))); for(let k=0;k<3;k++) p.pos[k]=p.beg[k]+(p.dst[k]-p.beg[k])*u; }
      else if(T>s.b+d) p.mov=false; },
    onLoop(){ T=0; idx=0; n=0; }}; };
/* TextureSequencer.fromImage, made count-aware: rasterise the image, then pick an even lattice of filled pixels whose
   size matches the particle count (step found by bisection), scale it to a target world width and centre it.
   Extra particles (when the lattice is a little short) are spread with jitter inside a lattice cell, so every
   particle lands on the shape and the whole shape is covered. Returns {loc:[[x,y]...], step} in world units. */
function qkSeqPoints(draw,w,h,thr,N,worldW){ const cv=document.createElement('canvas'); cv.width=w; cv.height=h; const g=cv.getContext('2d'); draw(g,w,h);
  const D=g.getImageData(0,0,w,h).data, on=(x,y)=>D[(y*w+x)*4+3]>thr*255; let x0=w,x1=0,y0=h,y1=0,fill=0;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(on(x,y)){ fill++; if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  if(!fill) return {loc:[[0,0]],step:1};
  const grid=st=>{ const L=[]; for(let y=y0+st/2;y<=y1;y+=st) for(let x=x0+st/2;x<=x1;x+=st) if(on(Math.round(x)|0,Math.round(y)|0)) L.push([x,y]); return L; };
  let lo=.25, hi=Math.max(w,h), L=grid(lo); if(L.length>N){ for(let k=0;k<30;k++){ const m=(lo+hi)/2, G=grid(m); if(G.length>N) lo=m; else { hi=m; L=G; } } } const st=L.length>N?lo:hi;
  if(L.length>N) L=L.slice(0,N);
  const sc=worldW/Math.max(1,x1-x0), cx=(x0+x1)/2, cy=(y0+y1)/2, base=L.length;
  for(let k=base;k<N;k++){ const q=L[(k*7919)%base]; L.push([q[0]+(Math.random()-.5)*st*.8,q[1]+(Math.random()-.5)*st*.8]); }
  return {loc:L.map(([x,y])=>[(x-cx)*sc,(cy-y)*sc]),step:st*sc}; }

/* factory for an editor template: one exported group, optional scripted motion (group.userData.script) */
function qkEditorFX(o){ return quarksFX({ ...o, tag:'three.quarks-editor · '+o.tag,
  make:()=>QK.build([JSON.parse(JSON.stringify(QK_EDITOR[o.key]))]),
  targetFn:o.follow?(self=>{ const n=self.world&&self.world.root.children[0]; return n?[n.local[12],o.target[1],o.target[2]]:o.target; }):null,
  frame:(self,P,dt)=>{ const n=self.world.root.children[0]; if(n&&n.move){ n.local[12]+=dt*n.move[0]*P.moveSpeed; if(n.local[12]>n.move[1]) n.local[12]=-n.move[1]; } if(o.frame2) o.frame2(self,P,dt); },
  field:QK_EDITOR[o.key].move?{ ...(o.field||{}), moveSpeed:[1,0,3,.01,'Fly speed'] }:o.field, fieldName:o.fieldName||'Effect',
  post:o.post||{bloom:.9,bloomThresh:.8,vignette:.25}, far:o.far||4000 }); }

const QkBlackHole=qkEditorFX({ id:'qk_blackhole', name:'Black Hole', key:'BlackHole', tag:'Blackhole template',
  blurb:'three.quarks-editor\'s Black Hole template: a dark core, a glowing accretion ring and particles spiralling inward with OrbitOverLife. Three systems on the real texture atlas.',
  camDist:75, camHeight:22, target:[0,0,0], groundY:-30, bgTop:'#3a4a78', bgBottom:'#8a7aa0', ground:'#2a2838' });
const QkBulletMuzzle=qkEditorFX({ id:'qk_bulletmuzzle', name:'Bullet Muzzle', key:'BulletMuzzle', tag:'BulletMuzzle template',
  blurb:'The editor\'s Bullet Muzzle: beam flash, two crossed flame meshes on texture-sheet frames, flash star, smoke puffs and stretched sparks. Re-fires automatically.',
  restart:.9, camDist:12, camHeight:3, target:[3.5,0,0], groundY:-2, post:{bloom:1,bloomThresh:.8} });
const QkElectricBall=qkEditorFX({ id:'qk_electricball', name:'Electric Ball', key:'ElectricBall', tag:'ElectricBall template',
  blurb:'The editor\'s Electric Ball: a crackling plasma orb (animated lightning-tile frames) flying back and forth and shedding a world-space glow trail and sparks.',
  camDist:38, camHeight:10, target:[0,0,0], groundY:-12, bgTop:'#05070e', bgBottom:'#10162a', ground:'#12141c', post:{bloom:1.1,bloomThresh:.7} });
const QkEnergyRifle=qkEditorFX({ id:'qk_energyrifle', name:'Energy Rifle Muzzle', key:'EnergyRifleMuzzle', tag:'EnergyRifleMuzzle template',
  blurb:'The editor\'s Energy Rifle Muzzle: a stretched energy burst, glows with gradient colour, a top ring and a flared cylinder-mesh ring at the base. Re-fires automatically.',
  restart:1, camDist:80, camHeight:25, target:[0,0,10], groundY:-10, post:{bloom:1,bloomThresh:.75} });
const QkBigExplosion=qkEditorFX({ id:'qk_bigexplosion', name:'Big Explosion', key:'BigExplosion', tag:'Explosion template',
  blurb:'The editor\'s big explosion: fireball, flash, shockwave rings, debris sparks and billowing smoke — seven systems at full scale. Re-fires automatically.',
  restart:2.4, camDist:175, camHeight:45, target:[0,10,0], groundY:-85, near:1, post:{bloom:.9,bloomThresh:.85} });
const QkExplosion2=qkEditorFX({ id:'qk_explosion2', name:'Fire Burst', key:'Explosion', tag:'Explosion2 template',
  blurb:'The editor\'s second explosion: a fast fire burst with SpeedOverLife smoke, stretched sparks and a ground ring mesh. Re-fires automatically.',
  restart:1.7, camDist:165, camHeight:45, target:[0,15,0], groundY:-95, near:1, post:{bloom:.9,bloomThresh:.85} });
const QkLevelUp=qkEditorFX({ id:'qk_levelup', name:'Level Up', key:'LevelUp', tag:'LevelUp template',
  blurb:'The editor\'s Level Up: a ground glow ring, a beam of light and sparkles that spiral upward (OrbitOverLife with a bezier speed curve). Re-fires automatically.',
  restart:2.4, camDist:190, camHeight:70, target:[0,10,0], groundY:-30, near:1, bgTop:'#0a0c18', bgBottom:'#1c1a30', post:{bloom:1,bloomThresh:.75} });
const QkPickUp=qkEditorFX({ id:'qk_pickup', name:'Pick Up', key:'PickUp', tag:'PickUp template',
  blurb:'The editor\'s item Pick Up: an orbiting ring of glints collapses while a sphere of stretched sparks and a flash mark the collect. Re-fires automatically.',
  restart:2, camDist:120, camHeight:45, target:[0,0,0], groundY:-40, near:1, post:{bloom:1,bloomThresh:.75} });
const QkShipSmoke=qkEditorFX({ id:'qk_shipsmoke', name:'Ship Smoke', key:'ShipSmoke', tag:'ShipSmoke template',
  blurb:'The editor\'s Ship Smoke: a looping column of cartoon smoke puffs from the real atlas, rising and growing from a stack.',
  camDist:130, camHeight:35, target:[0,38,0], groundY:-2, near:1, bgTop:'#1e2838', bgBottom:'#4a5466', ground:'#2a2c30', post:{bloom:.2,bloomThresh:1.4} });
const QkShipTrail=qkEditorFX({ id:'qk_shiptrail', name:'Ship Trail', key:'ShipTrail', tag:'ShipTrail template',
  blurb:'The editor\'s Ship Trail: an engine glow flies across the sky at speed, leaving world-space trail particles, stretched exhaust sparks and smoke behind it.',
  follow:true, camDist:120, camHeight:25, orbit:.15, target:[0,0,0], groundY:-60, near:1, bgTop:'#05060e', bgBottom:'#18203a', ground:'#14161e', post:{bloom:1,bloomThresh:.7} });
const QkToonExplosion=qkEditorFX({ id:'qk_toonexplosion', name:'Toon Explosion', key:'ToonExplosion', tag:'ToonExplosion template',
  blurb:'The editor\'s Toon Explosion: cel-style puffs that pop on texture-sheet frames, a star flash, rings and stretched sparks. Re-fires automatically.',
  restart:1.6, camDist:20, camHeight:6, target:[0,2,3], groundY:-3, bgTop:'#14182a', bgBottom:'#2c3248', ground:'#22242c', post:{bloom:.35,bloomThresh:1.2} });
const QkToonProjectile=qkEditorFX({ id:'qk_toonprojectile', name:'Toon Projectile', key:'ToonProjectile', tag:'ToonProjectile template',
  blurb:'The editor\'s Toon Projectile: a cartoon orb flies back and forth trailing toon smoke puffs and sparkles in world space.',
  follow:true, camDist:20, camHeight:5, orbit:.2, target:[0,0,0], groundY:-6, bgTop:'#14182a', bgBottom:'#2c3248', ground:'#22242c', post:{bloom:.35,bloomThresh:1.2} });

/* customBlendingDemo: the same burst under ONE/ONE add, MAX and SUBTRACT */
const QkBlending=quarksFX({ id:'qk_blending', name:'Custom Blending', tag:'three.quarks · customBlendingDemo port',
  blurb:'Port of three.quarks\' custom blending demo: the same ten-sprite burst drawn three times with custom blend equations — ONE/ONE add (left), MAX (middle) and subtract (right; done as dst × (1 − src) here so sprites carve dark holes instead of drawing their black corners as boxes).',
  make:()=>QK.build(['add','max','sub'].map((eq,i)=>({pos:[(i-1)*7,1.5,0],ps:QJ.ps({duration:5,worldSpace:false,startLife:QJ.I(4,5),startSpeed:QJ.K(0),startSize:QJ.I(1,2),startColor:QJ.CC(.5,.5,.5,1),
    emissionOverTime:QJ.K(0),emissionBursts:[{time:0,count:10,probability:1}],shape:{type:'sphere',radius:3},mat:{tex:'dotrgb',blend:1,blendEq:eq},
    behaviors:[{type:'SpeedOverLife',speed:QJ.B(1,.75,.5,0)}]})}))),
  camDist:20, camHeight:4, target:[0,1.5,0], groundY:-3, bgTop:'#5a6478', bgBottom:'#8a92a0', post:{bloom:.2,bloomThresh:1.3} });
/* customPluginDemo: a user-defined behavior (SinWave) registered as a plugin */
const QkSinWave=quarksFX({ id:'qk_sinwave', name:'Sin-Wave Plugin', tag:'three.quarks · customPluginDemo port',
  blurb:'Port of three.quarks\' custom-plugin demo: a 50×50 grid of particles driven by a user-defined SinWave behavior registered as a plugin — the same way you would add your own behaviors.',
  fieldName:'Wave', field:{ freq:{v:2,min:0,max:8,step:.05,label:'Frequency',rebuild:1}, height:{v:5,min:0,max:12,step:.1,label:'Height',rebuild:1}, wave:{v:5,min:.5,max:20,step:.1,label:'Wave size',rebuild:1} },
  make:P=>QK.build([{scale:.8,ps:QJ.ps({duration:1e4,looping:false,worldSpace:false,startLife:QJ.K(1e4),startSpeed:QJ.K(0),startSize:QJ.K(.1),startColor:QJ.CR({r:1,g:1,b:1,a:1},{r:1,g:1,b:1,a:1}),
    emissionOverTime:QJ.K(0),emissionBursts:[{time:0,count:2500,probability:1}],shape:{type:'grid',width:15,height:15,column:50,row:50},uTileCount:10,vTileCount:10,mat:{tex:'qt1',blend:2},
    behaviors:[{type:'SinWave',frequency:QJ.K(P.freq),height:QJ.K(P.height),waveSize:P.wave}]})}]),
  camDist:24, camHeight:3, orbit:.9, target:[0,0,0], groundY:-7, post:{bloom:.8,bloomThresh:.7} });
/* sequencerDemo: particles assemble into text, then into a shape (images generated here instead of the demo's logo files) */
const QK_SEQ_SHAPES={ Heart:(g,w,h)=>{ g.fillStyle='#fff'; g.beginPath(); for(let i=0;i<=64;i++){ const t=i/64*Math.PI*2, x=16*Math.sin(t)**3, y=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t); g.lineTo(w/2+x*w/36,h/2-y*h/36); } g.fill(); },
  Star:(g,w,h)=>{ g.fillStyle='#fff'; g.beginPath(); for(let i=0;i<10;i++){ const a=i/10*Math.PI*2-Math.PI/2, r=i%2?w*.2:w*.48; g.lineTo(w/2+Math.cos(a)*r,h/2+Math.sin(a)*r); } g.fill(); },
  Ring:(g,w,h)=>{ g.strokeStyle='#fff'; g.lineWidth=w*.12; g.beginPath(); g.arc(w/2,h/2,w*.36,0,7); g.stroke(); } };
const QkSequencer=quarksFX({ id:'qk_sequencer', name:'Particle Sequencer', tag:'three.quarks · sequencerDemo port',
  blurb:'Port of three.quarks\' texture sequencer: Particles start on a grid, fly in a staggered wave into text sampled from an image (TextureSequencer + ApplySequences), then re-form into a shape. The sampler fits an even lattice of points to the particle count, so the whole shape is always covered. Loops every 8 s.',
  fieldName:'Sequence', field:{ count:{v:1500,min:300,max:6000,step:100,label:'Particles',rebuild:1}, text:{v:'FX LAB',options:['FX LAB','LEVEL UP','GAME OVER','HELLO'],label:'Text',rebuild:1}, shape:{v:'Heart',options:Object.keys(QK_SEQ_SHAPES),label:'Shape',rebuild:1} },
  make:P=>{ const N=P.count, txt=qkSeqPoints((g,w,h)=>{ g.fillStyle='#fff'; g.font='bold 120px sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(P.text,w/2,h/2); },800,180,.5,N,15),
      shp=qkSeqPoints(QK_SEQ_SHAPES[P.shape],400,400,.3,N,8), cols=Math.ceil(Math.sqrt(N)), sz=Math.min(txt.step,shp.step);
    return QK.build([{ps:QJ.ps({duration:8,startLife:QJ.K(7.95),startSpeed:QJ.K(0),startSize:QJ.I(sz*.7,sz*1.3),startColor:QJ.RC({r:0,g:1,b:1,a:1},{r:1,g:0,b:1,a:1}),
      emissionOverTime:QJ.K(0),emissionBursts:[{time:0,count:N,probability:1}],shape:{type:'grid',width:15,height:15,column:cols,row:cols},uTileCount:10,vTileCount:10,worldSpace:false,mat:{tex:'qt1',blend:1},
      behaviors:[{type:'ApplySequences',delay:.6/N,sequencers:[{a:.8,b:1.8,sx:1,sy:1,pos:[0,1.5,0],loc:txt.loc},{a:4.4,b:5.4,sx:1,sy:1,pos:[0,1,0],loc:shp.loc}]}]})}]); },
  camDist:19, camHeight:1.5, orbit:0, autoOrbit:0, target:[0,1,0], groundY:-8, post:{bloom:.5,bloomThresh:.9} });
