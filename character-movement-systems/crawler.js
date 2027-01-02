// An eight-legged machine with no animation clips: feet step when they fall behind, the body rides on the feet.
class Crawler{
  constructor(scene){this.g=new THREE.Group();scene.add(this.g);const yel=new THREE.MeshStandardMaterial({color:0xf2b400,roughness:.4}),dk=new THREE.MeshStandardMaterial({color:0x23262b,roughness:.5,metalness:.2}),eye=new THREE.MeshStandardMaterial({color:0x111111,emissive:0xff3a1a,emissiveIntensity:2});
    const M=(geo,m,p=this.g)=>{const o=new THREE.Mesh(geo,m);o.castShadow=o.receiveShadow=true;p.add(o);return o};this.body=new THREE.Group();this.g.add(this.body);
    const a=M(new THREE.SphereGeometry(.3,36,24),yel,this.body);a.scale.set(1,.5,1.15);a.position.z=.02;const b=M(new THREE.SphereGeometry(.31,36,24),yel,this.body);b.scale.set(1,.72,1.25);b.position.set(0,.06,-.5);const r=M(new THREE.CylinderGeometry(.31,.31,.07,40),dk,this.body);r.scale.set(1,1,1.15);r.position.z=.02;M(new THREE.CylinderGeometry(.1,.1,.2,20),dk,this.body).position.set(0,.03,-.24);
    for(const[x,s]of[[.07,.04],[-.07,.04],[.16,.026],[-.16,.026]]){const e=M(new THREE.SphereGeometry(s,16,12),eye,this.body);e.position.set(x,.05,.33-Math.abs(x)*.35)}
    this.legs=[];for(let i=0;i<8;i++){const m=i%2?-1:1,k=i>>1,an=[.62,.2,-.25,-.7][k];const hip=V(m*.25*Math.cos(an*.6),.0,.02+.3*Math.sin(an)),out=V(m*Math.cos(an),0,Math.sin(an)*1.05).normalize();
      const s1=M(new THREE.CapsuleGeometry(.032,.5,4,12),yel),s2=M(new THREE.CapsuleGeometry(.021,.68,4,12),dk),j=M(new THREE.SphereGeometry(.045,16,12),dk),ft=M(new THREE.SphereGeometry(.03,12,10),yel);
      this.legs.push({hip,rest:out.clone().multiplyScalar(.82).add(V(0,0,.0)),set:(k+(i%2))%2,s1,s2,j,ft,p:V(),from:V(),to:V(),t:1,n:V(0,1,0),k:V(),h:V()})}
    this.S={step:1,ride:1};this.reset(0,0,0)}
  show(v){this.on=v;this.g.visible=v}
  reset(x,z,yaw){this.pos=V(x,World.ground(x,z,6),z);this.yaw=yaw;this.vel=V();this.up=V(0,1,0);this.y=this.pos.y+.42;this.yv=0;for(const l of this.legs){l.p.copy(this.home(l));l.p.y=World.ground(l.p.x,l.p.z,this.pos.y+1);l.t=1}this.t=0}
  home(l){return l.rest.clone().applyQuaternion(ry(this.yaw)).add(this.pos)}
  update(dt,inp){this.t+=dt;this.vel.x=damp(this.vel.x,inp.wx||0,5,dt);this.vel.z=damp(this.vel.z,inp.wz||0,5,dt);const sp=Math.hypot(this.vel.x,this.vel.z);const y0=this.yaw;if(sp>.1)this.yaw=wrapPi(this.yaw+wrapPi(Math.atan2(this.vel.x,this.vel.z)-this.yaw)*(1-Math.exp(-4*dt)));const yr=wrapPi(this.yaw-y0)/Math.max(dt,1e-4);
    this.pos.x=clamp(this.pos.x+this.vel.x*dt,-22,22);this.pos.z=clamp(this.pos.z+this.vel.z*dt,-22,22);this.pos.y=World.ground(this.pos.x,this.pos.z,this.pos.y+.75);
    const busy=[0,0];for(const l of this.legs)if(l.t<1)busy[l.set]++;const dur=clamp(.26-.05*sp,.13,.26);
    for(const l of this.legs){const h=this.home(l);if(l.t>=1){const d=Math.hypot(h.x-l.p.x,h.z-l.p.z);if(d>.2+(sp>.1?.05:0)&&!busy[1-l.set]){const lead=this.vel.clone().multiplyScalar(dur+.14).add(V(0,yr*.14,0).cross(h.clone().sub(this.pos)));const T=h.add(lead);let best=null,bd=9;
            for(let k=0;k<9;k++){const a=k*.7854,r=k===8?0:.09,x=T.x+Math.cos(a)*r,z=T.z+Math.sin(a)*r,n=V(),y=World.ground(x,z,this.pos.y+.8,n);let e=r*1.2+(1-n.y)*3;for(const[ax,az]of[[.05,0],[-.05,0],[0,.05],[0,-.05]])e+=Math.abs(World.ground(x+ax,z+az,this.pos.y+.8)-y)*2;if(e<bd){bd=e;best=V(x,y,z);l.n.copy(n)}}
            l.from.copy(l.p);l.to.copy(best);l.t=0;busy[l.set]++}}
      if(l.t<1){l.t=Math.min(1,l.t+dt/dur);const e=smooth(0,1,l.t);l.p.lerpVectors(l.from,l.to,e);l.p.y+=(.12+Math.max(0,l.to.y-l.from.y)*.35)*Math.sin(Math.PI*l.t)}}
    // ride: height from the average foot, tilt from the left/right and front/back foot planes
    let avg=0;const F=V(),B=V(),L=V(),R=V();for(const l of this.legs){const q=l.t<1?l.to:l.p;avg+=q.y/8;(l.rest.z>0?F:B).add(q);(l.rest.x>0?L:R).add(q)}const f=F.sub(B),s=L.sub(R),up=f.clone().cross(s).normalize();if(up.y<0)up.negate();if(!this.S.ride)up.set(0,1,0);
    this.up.lerp(up,1-Math.exp(-7*dt)).normalize();const ty=(this.S.ride?avg:this.pos.y)+.4+.012*Math.sin(this.t*3);this.yv+=(90*(ty-this.y)-15*this.yv)*dt;this.y+=this.yv*dt;
    const q=Qn().setFromUnitVectors(Y,this.up).multiply(ry(this.yaw));this.body.position.set(this.pos.x,this.y,this.pos.z);this.body.quaternion.copy(q);
    for(const l of this.legs){const h=l.h.copy(l.hip).applyQuaternion(q).add(this.body.position),d=l.p.clone().sub(h),len=clamp(d.length(),.25,1.24);d.normalize();const l1=.56,l2=.72,ca=clamp((l1*l1+len*len-l2*l2)/(2*l1*len),-1,1),pv=this.up.clone().addScaledVector(d,-this.up.dot(d)).normalize(),K=l.k.copy(h).addScaledVector(d,l1*ca).addScaledVector(pv,l1*Math.sqrt(1-ca*ca)),E=h.clone().addScaledVector(d,len);
      const put=(m,a,b,L0)=>{m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(Y,b.clone().sub(a).normalize());m.scale.y=a.distanceTo(b)/L0};put(l.s1,h,K,.56);put(l.s2,K,E,.72);l.j.position.copy(K);l.ft.position.copy(E)}}
}
