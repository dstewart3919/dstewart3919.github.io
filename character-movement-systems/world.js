// The test hall: oriented boxes on a floor at y=0, plus the queries every effect uses (ground probe, ray, sphere contact).
const World={boxes:[],mats:null,
  add(x,y,z,sx,sy,sz,mat='concrete',ryA=0,rxA=0,rzA=0){const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rxA,ryA,rzA,'YXZ'));
    const b={c:V(x,y,z),h:V(sx/2,sy/2,sz/2),q,iq:q.clone().invert(),mat,flat:Math.abs(rxA)+Math.abs(rzA)<1e-4};
    const e=V();for(const[ax,s]of[[X,b.h.x],[Y,b.h.y],[Z,b.h.z]]){const a=ax.clone().applyQuaternion(q);e.x+=Math.abs(a.x)*s;e.y+=Math.abs(a.y)*s;e.z+=Math.abs(a.z)*s}
    b.min=b.c.clone().sub(e);b.max=b.c.clone().add(e);this.boxes.push(b);return b},
  // slab test in the box's own frame; returns the entry distance and leaves the normal in RN
  hit(b,o,d,max){const p=RO.copy(o).sub(b.c).applyQuaternion(b.iq),v=RD.copy(d).applyQuaternion(b.iq);let t0=-1e9,t1=max,ax=-1,sg=1;
    for(let i=0;i<3;i++){const pi=p.getComponent(i),vi=v.getComponent(i),h=b.h.getComponent(i);if(Math.abs(vi)<1e-8){if(Math.abs(pi)>h)return Infinity;continue}
      let a=(-h-pi)/vi,c=(h-pi)/vi,s=-1;if(a>c){const k=a;a=c;c=k;s=1}if(a>t0){t0=a;ax=i;sg=s}if(c<t1)t1=c;if(t0>t1)return Infinity}
    if(t0<0||ax<0)return Infinity;RN.set(0,0,0).setComponent(ax,sg).applyQuaternion(b.q);return t0},
  ground(x,z,from,out=GN){let y=0;out.set(0,1,0);this.last=null;for(const b of this.boxes){if(x<b.min.x||x>b.max.x||z<b.min.z||z>b.max.z||b.min.y>from||b.max.y<y)continue;
      const t=this.hit(b,GO.set(x,Math.max(from,-1),z),DOWN,50);if(t<Infinity&&from-t>y){y=from-t;out.copy(RN);this.last=b}
      else if(b.max.y>from&&t===Infinity){/* started inside: something taller than a step */}}return y},
  ray(o,d,max,n){let best=max,hit=false;for(const b of this.boxes){const t=this.hit(b,o,d,best);if(t<best){best=t;hit=true;n&&n.copy(RN)}}
    if(d.y<-1e-6){const t=-o.y/d.y;if(t<best){best=t;hit=true;n&&n.set(0,1,0)}}return hit?best:Infinity},
  // deepest contact of a sphere: depth>0 means touching, normal in out
  sphere(p,r,list,cb){if(p.y<r)cb(r-p.y,UP);for(const b of list){if(p.x<b.min.x-r||p.x>b.max.x+r||p.y<b.min.y-r||p.y>b.max.y+r||p.z<b.min.z-r||p.z>b.max.z+r)continue;
      const l=SL.copy(p).sub(b.c).applyQuaternion(b.iq),h=b.h,cx=clamp(l.x,-h.x,h.x),cy=clamp(l.y,-h.y,h.y),cz=clamp(l.z,-h.z,h.z);let dx=l.x-cx,dy=l.y-cy,dz=l.z-cz,d2=dx*dx+dy*dy+dz*dz;
      if(d2>r*r)continue;if(d2>1e-10){const d=Math.sqrt(d2);cb(r-d,SN.set(dx/d,dy/d,dz/d).applyQuaternion(b.q))}
      else{const a=h.x-Math.abs(l.x),e=h.y-Math.abs(l.y),c=h.z-Math.abs(l.z);if(e<=a&&e<=c)SN.set(0,Math.sign(l.y)||1,0);else if(a<c)SN.set(Math.sign(l.x)||1,0,0);else SN.set(0,0,Math.sign(l.z)||1);cb(r+Math.min(a,e,c),SN.applyQuaternion(b.q))}}},
  near(p,R){return this.boxes.filter(b=>p.x>b.min.x-R&&p.x<b.max.x+R&&p.z>b.min.z-R&&p.z<b.max.z+R&&p.y>b.min.y-R&&p.y<b.max.y+R)},
};
const RO=V(),RD=V(),RN=V(),GN=V(),GO=V(),SL=V(),SN=V(),UP=V(0,1,0),DOWN=V(0,-1,0);
const STAIR={n:9,rise:.17,run:.3,z:3},RAMP={x:-6.5},RUB={x:7},TOWER={x:7,z:-6.5,h:3},WALL={x:-12};

function buildWorld(){const W=World;
  for(let i=0;i<STAIR.n;i++){const h=STAIR.rise*(i+1);W.add(0,h/2,STAIR.z+STAIR.run*(i+.5),4,h,STAIR.run,'step');W.add(0,h/2,10.6-STAIR.run*(i+.5),4,h,STAIR.run,'step')}
  const top=STAIR.rise*STAIR.n;W.add(0,top/2,6.8,4,top,2.2,'step');
  const slab=(x,z0,y0,z1,y1,w)=>{const L=Math.hypot(z1-z0,y1-y0),a=Math.atan2(y1-y0,z1-z0),t=.3;W.add(x+0,(y0+y1)/2-Math.cos(a)*t/2,(z0+z1)/2+Math.sin(a)*t/2,w,t,L,'ramp',0,-a)};
  slab(RAMP.x,3,0,7,1.35,3.6);W.add(RAMP.x,.675,8,3.6,1.35,2,'concrete');slab(RAMP.x,9,1.35,12,0,3.6);
  let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<66;i++){const u=.45+R()*.75,v=.4+R()*.7,h=.1+R()*.2,x=RUB.x-2.2+R()*4.4,z=3.6+R()*7.6;W.add(x,h*.3+R()*.03,z,u,h,v,['ply','concrete','dark'][i%3],R()*3,(R()-.5)*.3,(R()-.5)*.3)}
  W.add(WALL.x,1.35,2,.25,2.7,18,'wall');
  W.add(TOWER.x,TOWER.h/2,TOWER.z,3,TOWER.h,3,'dark');W.add(TOWER.x,TOWER.h+.03,TOWER.z,3.1,.06,3.1,'haz');
  // climbing lane along the back wall: hurdle, low beam, vault wall, two platforms
  const z=-14.5;W.add(-9,.25,z,.3,.5,4.6,'ply');W.add(-5,1.24,z,.24,.22,4.6,'haz');for(const s of[-2.4,2.4])W.add(-5,.72,z+s,.2,1.44,.2,'dark');W.add(-1.2,.475,z,.3,.95,4.6,'step');W.add(4.9,.65,z,3.4,1.3,4.6,'concrete');W.add(8.4,1.7,z,3.6,3.4,4.6,'dark');W.add(8.4,3.415,z,3.7,.05,4.7,'haz');
  for(const x of[-4,-2.4]){W.add(x+.13,.16,-6,.26,.32,.6,'ply')}
}
function buildWorldMesh(scene){
  const cnv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t};
  const speck=(g,w,h,n,a)=>{for(let i=0;i<n;i++){g.fillStyle=`rgba(${Math.random()<.5?'0,0,0':'255,255,255'},${Math.random()*a})`;g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2)}};
  const floorT=cnv(1024,1024,(g,w,h)=>{g.fillStyle='#7f8283';g.fillRect(0,0,w,h);speck(g,w,h,16000,.07);g.strokeStyle='rgba(20,22,24,.4)';g.lineWidth=2;for(let i=0;i<=8;i++){const p=i*128;g.globalAlpha=i%2?.45:1;g.beginPath();g.moveTo(p,0);g.lineTo(p,h);g.moveTo(0,p);g.lineTo(w,p);g.stroke()}});floorT.repeat.set(12,12);
  const con=cnv(512,512,(g,w,h)=>{g.fillStyle='#a2a29d';g.fillRect(0,0,w,h);speck(g,w,h,9000,.08)});
  const ply=cnv(512,512,(g,w,h)=>{g.fillStyle='#c99f62';g.fillRect(0,0,w,h);for(let i=0;i<260;i++){g.strokeStyle=`rgba(90,50,10,${Math.random()*.16})`;g.lineWidth=1+Math.random()*2;const y=Math.random()*h;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(w*.3,y+Math.random()*14-7,w*.7,y+Math.random()*14-7,w,y);g.stroke()}});
  const haz=cnv(256,256,(g,w,h)=>{g.fillStyle='#f4c20d';g.fillRect(0,0,w,h);g.fillStyle='#17181a';for(let i=-1;i<3;i++){g.beginPath();g.moveTo(i*128,h);g.lineTo(i*128+64,h);g.lineTo(i*128+320,0);g.lineTo(i*128+256,0);g.fill()}});
  const std=(o)=>new THREE.MeshStandardMaterial({roughness:.85,envMapIntensity:.55,...o});
  const M=World.mats={concrete:std({map:con}),step:std({map:con}),ramp:std({map:con,color:0xe9e6dd}),ply:std({map:ply,roughness:.7}),dark:std({color:0x3b3f45,roughness:.6}),wall:std({color:0xb0ada4}),haz:std({map:haz,roughness:.6})};
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(48,48),std({map:floorT,roughness:.6,envMapIntensity:.4}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  for(const b of World.boxes){const g=new THREE.BoxGeometry(b.h.x*2,b.h.y*2,b.h.z*2),m=new THREE.Mesh(g,M[b.mat]);m.position.copy(b.c);m.quaternion.copy(b.q);m.castShadow=m.receiveShadow=true;scene.add(m);
    if(b.mat==='step'&&b.h.z<.2&&b.c.z>0){const s=new THREE.Mesh(new THREE.BoxGeometry(b.h.x*2+.004,.022,.045),new THREE.MeshStandardMaterial({color:0xf0bb00,roughness:.6}));const dir=b.c.z<6.8?-1:1;s.position.set(b.c.x,b.max.y-.0095,b.c.z+dir*(b.h.z-.021));s.receiveShadow=true;scene.add(s)}}
  // measuring wall behind the course, like a crash lab's backdrop
  const back=cnv(2048,512,(g,w,h)=>{g.fillStyle='#eceae3';g.fillRect(0,0,w,h);g.fillStyle='#f4c20d';g.fillRect(0,h*.62,w,h*.1);g.strokeStyle='rgba(30,32,36,.22)';g.lineWidth=2;for(let i=0;i<=32;i++){g.beginPath();g.moveTo(i*64,0);g.lineTo(i*64,h);g.stroke()}for(let i=0;i<=8;i++){g.beginPath();g.moveTo(0,i*64);g.lineTo(w,i*64);g.stroke()}
    for(let i=0;i<4;i++){const x=256+i*512,y=h*.3,r=58;for(let k=0;k<4;k++){g.fillStyle=k%2?'#17181a':'#f4c20d';g.beginPath();g.moveTo(x,y);g.arc(x,y,r,k*Math.PI/2,(k+1)*Math.PI/2);g.fill()}g.strokeStyle='#17181a';g.lineWidth=5;g.beginPath();g.arc(x,y,r,0,7);g.stroke()}});
  for(const[x,z,a]of[[0,24,Math.PI],[0,-24,0],[24,0,-Math.PI/2],[-24,0,Math.PI/2]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(48,12),new THREE.MeshStandardMaterial({map:back,roughness:.9}));m.position.set(x,6,z);m.rotation.y=a;scene.add(m)}
}
