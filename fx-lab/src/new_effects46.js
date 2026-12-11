/* =====================================================================
   v28c — CVK: FX Lab's native mesh renderer for the Codevember ports.
   · CV3: a small three.js-compatible math + geometry layer (our own code, same API shape, so upstream geometry
     builders run as written): Vector2/3, Matrix4, Quaternion, Color, BufferAttribute, BufferGeometry, the
     polyhedra / torus / box / sphere generators and mergeVertices.
   · CVK: meshes (indexed or not, instanced), PipelineMaterial-compatible materials (uniforms, varyings, vertexPars,
     displace(), vertexMain, fragmentPars, surface(inout Surface s)), the Codevember lighting model (GGX key with a
     PCF shadow map, irradiance + prefiltered studio cube from BRW.buildEnv, sheen, thin transmission), rendered in
     FX Lab's own WebGL2 passes into an HDR target whose alpha holds the view distance.
   ===================================================================== */
const CV3=(()=>{
const s2l=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
class Vector2{ constructor(x=0,y=0){ this.x=x; this.y=y; } set(x,y){ this.x=x; this.y=y; return this; } copy(v){ this.x=v.x; this.y=v.y; return this; } clone(){ return new Vector2(this.x,this.y); }
  add(v){ this.x+=v.x; this.y+=v.y; return this; } sub(v){ this.x-=v.x; this.y-=v.y; return this; } multiplyScalar(s){ this.x*=s; this.y*=s; return this; } length(){ return Math.hypot(this.x,this.y); }
  lerp(v,t){ this.x+=(v.x-this.x)*t; this.y+=(v.y-this.y)*t; return this; } distanceTo(v){ return Math.hypot(this.x-v.x,this.y-v.y); } toArray(){ return [this.x,this.y]; } }
class Vector3{ constructor(x=0,y=0,z=0){ this.x=x; this.y=y; this.z=z; }
  set(x,y,z){ this.x=x; this.y=y; this.z=z; return this; } setScalar(s){ return this.set(s,s,s); } copy(v){ this.x=v.x; this.y=v.y; this.z=v.z; return this; } clone(){ return new Vector3(this.x,this.y,this.z); }
  add(v){ this.x+=v.x; this.y+=v.y; this.z+=v.z; return this; } addVectors(a,b){ return this.set(a.x+b.x,a.y+b.y,a.z+b.z); } addScalar(s){ this.x+=s; this.y+=s; this.z+=s; return this; }
  sub(v){ this.x-=v.x; this.y-=v.y; this.z-=v.z; return this; } subVectors(a,b){ return this.set(a.x-b.x,a.y-b.y,a.z-b.z); }
  multiply(v){ this.x*=v.x; this.y*=v.y; this.z*=v.z; return this; } multiplyScalar(s){ this.x*=s; this.y*=s; this.z*=s; return this; } divideScalar(s){ return this.multiplyScalar(1/s); }
  addScaledVector(v,s){ this.x+=v.x*s; this.y+=v.y*s; this.z+=v.z*s; return this; } negate(){ this.x=-this.x; this.y=-this.y; this.z=-this.z; return this; }
  dot(v){ return this.x*v.x+this.y*v.y+this.z*v.z; } crossVectors(a,b){ return this.set(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x); } cross(v){ return this.crossVectors(this.clone(),v); }
  lengthSq(){ return this.dot(this); } length(){ return Math.sqrt(this.lengthSq()); } normalize(){ return this.divideScalar(this.length()||1); } setLength(l){ return this.normalize().multiplyScalar(l); }
  distanceTo(v){ return Math.sqrt(this.distanceToSquared(v)); } distanceToSquared(v){ const dx=this.x-v.x, dy=this.y-v.y, dz=this.z-v.z; return dx*dx+dy*dy+dz*dz; }
  lerp(v,t){ this.x+=(v.x-this.x)*t; this.y+=(v.y-this.y)*t; this.z+=(v.z-this.z)*t; return this; } lerpVectors(a,b,t){ return this.copy(a).lerp(b,t); }
  min(v){ this.x=Math.min(this.x,v.x); this.y=Math.min(this.y,v.y); this.z=Math.min(this.z,v.z); return this; } max(v){ this.x=Math.max(this.x,v.x); this.y=Math.max(this.y,v.y); this.z=Math.max(this.z,v.z); return this; }
  angleTo(v){ const d=Math.sqrt(this.lengthSq()*v.lengthSq()); return d===0?Math.PI/2:Math.acos(Math.min(Math.max(this.dot(v)/d,-1),1)); }
  applyAxisAngle(k,a){ return this.applyQuaternion(new Quaternion().setFromAxisAngle(k,a)); }
  applyQuaternion(q){ const vx=this.x, vy=this.y, vz=this.z, qx=q.x, qy=q.y, qz=q.z, qw=q.w, tx=2*(qy*vz-qz*vy), ty=2*(qz*vx-qx*vz), tz=2*(qx*vy-qy*vx);
    this.x=vx+qw*tx+qy*tz-qz*ty; this.y=vy+qw*ty+qz*tx-qx*tz; this.z=vz+qw*tz+qx*ty-qy*tx; return this; }
  applyMatrix4(m){ const e=m.elements, x=this.x, y=this.y, z=this.z, w=1/(e[3]*x+e[7]*y+e[11]*z+e[15]); return this.set((e[0]*x+e[4]*y+e[8]*z+e[12])*w,(e[1]*x+e[5]*y+e[9]*z+e[13])*w,(e[2]*x+e[6]*y+e[10]*z+e[14])*w); }
  transformDirection(m){ const e=m.elements, x=this.x, y=this.y, z=this.z; return this.set(e[0]*x+e[4]*y+e[8]*z,e[1]*x+e[5]*y+e[9]*z,e[2]*x+e[6]*y+e[10]*z).normalize(); }
  fromArray(a,o=0){ return this.set(a[o],a[o+1],a[o+2]); } toArray(a=[],o=0){ a[o]=this.x; a[o+1]=this.y; a[o+2]=this.z; return a; }
  setComponent(i,v){ if(i===0) this.x=v; else if(i===1) this.y=v; else this.z=v; return this; } getComponent(i){ return i===0?this.x:i===1?this.y:this.z; }
  fromBufferAttribute(at,i){ return this.set(at.getX(i),at.getY(i),at.getZ(i)); } equals(v){ return v.x===this.x&&v.y===this.y&&v.z===this.z; } }
class Quaternion{ constructor(x=0,y=0,z=0,w=1){ this.x=x; this.y=y; this.z=z; this.w=w; } set(x,y,z,w){ this.x=x; this.y=y; this.z=z; this.w=w; return this; } copy(q){ return this.set(q.x,q.y,q.z,q.w); } clone(){ return new Quaternion(this.x,this.y,this.z,this.w); }
  identity(){ return this.set(0,0,0,1); } setFromAxisAngle(a,ang){ const h=ang/2, s=Math.sin(h); return this.set(a.x*s,a.y*s,a.z*s,Math.cos(h)); }
  setFromEuler(e){ const c1=Math.cos(e.x/2), c2=Math.cos(e.y/2), c3=Math.cos(e.z/2), s1=Math.sin(e.x/2), s2=Math.sin(e.y/2), s3=Math.sin(e.z/2); // XYZ
    return this.set(s1*c2*c3+c1*s2*s3,c1*s2*c3-s1*c2*s3,c1*c2*s3+s1*s2*c3,c1*c2*c3-s1*s2*s3); }
  setFromUnitVectors(a,b){ let r=a.dot(b)+1; if(r<1e-8){ r=0; if(Math.abs(a.x)>Math.abs(a.z)) this.set(-a.y,a.x,0,r); else this.set(0,-a.z,a.y,r); } else this.set(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x,r); return this.normalize(); }
  multiply(q){ return this.multiplyQuaternions(this.clone(),q); } premultiply(q){ return this.multiplyQuaternions(q,this.clone()); }
  multiplyQuaternions(a,b){ const ax=a.x, ay=a.y, az=a.z, aw=a.w, bx=b.x, by=b.y, bz=b.z, bw=b.w; return this.set(ax*bw+aw*bx+ay*bz-az*by,ay*bw+aw*by+az*bx-ax*bz,az*bw+aw*bz+ax*by-ay*bx,aw*bw-ax*bx-ay*by-az*bz); }
  normalize(){ const l=Math.hypot(this.x,this.y,this.z,this.w)||1; return this.set(this.x/l,this.y/l,this.z/l,this.w/l); }
  slerp(q,t){ let cos=this.x*q.x+this.y*q.y+this.z*q.z+this.w*q.w, b=q.clone(); if(cos<0){ cos=-cos; b.set(-b.x,-b.y,-b.z,-b.w); } if(cos>.9995){ return this.set(this.x+(b.x-this.x)*t,this.y+(b.y-this.y)*t,this.z+(b.z-this.z)*t,this.w+(b.w-this.w)*t).normalize(); }
    const th=Math.acos(cos), s=Math.sin(th), wa=Math.sin((1-t)*th)/s, wb=Math.sin(t*th)/s; return this.set(this.x*wa+b.x*wb,this.y*wa+b.y*wb,this.z*wa+b.z*wb,this.w*wa+b.w*wb); }
  random(r=Math.random){ const u=r(), a=Math.sqrt(1-u), b=Math.sqrt(u), t1=2*Math.PI*r(), t2=2*Math.PI*r(); return this.set(a*Math.sin(t1),a*Math.cos(t1),b*Math.sin(t2),b*Math.cos(t2)); } }
class Euler{ constructor(x=0,y=0,z=0){ this.x=x; this.y=y; this.z=z; } set(x,y,z){ this.x=x; this.y=y; this.z=z; return this; } }
class Matrix4{ constructor(){ this.elements=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]); }
  identity(){ this.elements.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]); return this; } copy(m){ this.elements.set(m.elements); return this; } clone(){ return new Matrix4().copy(this); } fromArray(a,o=0){ for(let i=0;i<16;i++) this.elements[i]=a[o+i]; return this; }
  compose(p,q,s){ const e=this.elements, x=q.x, y=q.y, z=q.z, w=q.w, x2=x+x, y2=y+y, z2=z+z, xx=x*x2, xy=x*y2, xz=x*z2, yy=y*y2, yz=y*z2, zz=z*z2, wx=w*x2, wy=w*y2, wz=w*z2;
    e[0]=(1-(yy+zz))*s.x; e[1]=(xy+wz)*s.x; e[2]=(xz-wy)*s.x; e[3]=0; e[4]=(xy-wz)*s.y; e[5]=(1-(xx+zz))*s.y; e[6]=(yz+wx)*s.y; e[7]=0; e[8]=(xz+wy)*s.z; e[9]=(yz-wx)*s.z; e[10]=(1-(xx+yy))*s.z; e[11]=0;
    e[12]=p.x; e[13]=p.y; e[14]=p.z; e[15]=1; return this; }
  multiplyMatrices(a,b){ const ae=a.elements, be=b.elements, o=new Float32Array(16); for(let c=0;c<4;c++) for(let r=0;r<4;r++){ let s=0; for(let k=0;k<4;k++) s+=ae[k*4+r]*be[c*4+k]; o[c*4+r]=s; } this.elements.set(o); return this; }
  multiply(m){ return this.multiplyMatrices(this,m); } premultiply(m){ return this.multiplyMatrices(m,this); }
  makeTranslation(x,y,z){ if(x.isVector3||x instanceof Vector3){ z=x.z; y=x.y; x=x.x; } this.identity(); const e=this.elements; e[12]=x; e[13]=y; e[14]=z; return this; }
  makeScale(x,y,z){ this.identity(); const e=this.elements; e[0]=x; e[5]=y; e[10]=z; return this; }
  makeRotationX(a){ const c=Math.cos(a), s=Math.sin(a); this.identity(); const e=this.elements; e[5]=c; e[6]=s; e[9]=-s; e[10]=c; return this; }
  makeRotationY(a){ const c=Math.cos(a), s=Math.sin(a); this.identity(); const e=this.elements; e[0]=c; e[2]=-s; e[8]=s; e[10]=c; return this; }
  makeRotationZ(a){ const c=Math.cos(a), s=Math.sin(a); this.identity(); const e=this.elements; e[0]=c; e[1]=s; e[4]=-s; e[5]=c; return this; }
  makeRotationFromQuaternion(q){ return this.compose(new Vector3(),q,new Vector3(1,1,1)); }
  setPosition(x,y,z){ if(x instanceof Vector3){ z=x.z; y=x.y; x=x.x; } const e=this.elements; e[12]=x; e[13]=y; e[14]=z; return this; }
  scale(v){ const e=this.elements; for(let i=0;i<3;i++){ e[i]*=v.x; e[4+i]*=v.y; e[8+i]*=v.z; } return this; }
  invert(){ this.elements.set(BRW.inv4(this.elements)); return this; } }
class Color{ constructor(r,g,b){ this.r=1; this.g=1; this.b=1; if(r!==undefined) (g===undefined?this.set(r):this.setRGB(r,g,b)); }
  set(v){ if(v instanceof Color) return this.copy(v); if(typeof v==='number') return this.setHex(v); if(typeof v==='string'){ if(v[0]==='#') return this.setHex(parseInt(v.slice(1),16)); } return this; }
  setHex(h){ this.r=s2l((h>>16&255)/255); this.g=s2l((h>>8&255)/255); this.b=s2l((h&255)/255); return this; } setRGB(r,g,b){ this.r=r; this.g=g; this.b=b; return this; } setScalar(s){ return this.setRGB(s,s,s); }
  copy(c){ this.r=c.r; this.g=c.g; this.b=c.b; return this; } clone(){ return new Color().copy(this); } multiplyScalar(s){ this.r*=s; this.g*=s; this.b*=s; return this; } multiply(c){ this.r*=c.r; this.g*=c.g; this.b*=c.b; return this; }
  add(c){ this.r+=c.r; this.g+=c.g; this.b+=c.b; return this; } lerp(c,t){ this.r+=(c.r-this.r)*t; this.g+=(c.g-this.g)*t; this.b+=(c.b-this.b)*t; return this; } lerpColors(a,b,t){ return this.copy(a).lerp(b,t); }
  setHSL(h,s,l){ const k=n=>(n+h*12)%12, a=s*Math.min(l,1-l), f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1)); return this.setRGB(s2l(f(0)),s2l(f(8)),s2l(f(4))); }
  toArray(a=[],o=0){ a[o]=this.r; a[o+1]=this.g; a[o+2]=this.b; return a; } }
class Vector4{ constructor(x=0,y=0,z=0,w=1){ this.x=x; this.y=y; this.z=z; this.w=w; } set(x,y,z,w){ this.x=x; this.y=y; this.z=z; this.w=w; return this; } copy(v){ return this.set(v.x,v.y,v.z,v.w); } toArray(){ return [this.x,this.y,this.z,this.w]; } }
class BufferAttribute{ constructor(array,itemSize,normalized=false){ this.array=array; this.itemSize=itemSize; this.count=array.length/itemSize; this.normalized=normalized; this.version=0; }
  getX(i){ return this.array[i*this.itemSize]; } getY(i){ return this.array[i*this.itemSize+1]; } getZ(i){ return this.array[i*this.itemSize+2]; } getW(i){ return this.array[i*this.itemSize+3]; }
  setX(i,v){ this.array[i*this.itemSize]=v; return this; } setY(i,v){ this.array[i*this.itemSize+1]=v; return this; } setZ(i,v){ this.array[i*this.itemSize+2]=v; return this; }
  setXY(i,x,y){ const o=i*this.itemSize; this.array[o]=x; this.array[o+1]=y; return this; } setXYZ(i,x,y,z){ const o=i*this.itemSize; this.array[o]=x; this.array[o+1]=y; this.array[o+2]=z; return this; }
  setXYZW(i,x,y,z,w){ const o=i*this.itemSize; this.array[o]=x; this.array[o+1]=y; this.array[o+2]=z; this.array[o+3]=w; return this; }
  set needsUpdate(v){ if(v) this.version++; } clone(){ return new BufferAttribute(this.array.slice(),this.itemSize,this.normalized); } }
class Float32BufferAttribute extends BufferAttribute{ constructor(a,s,n){ super(a instanceof Float32Array?a:new Float32Array(a),s,n); } }
class Uint32BufferAttribute extends BufferAttribute{ constructor(a,s){ super(a instanceof Uint32Array?a:new Uint32Array(a),s); } }
class BufferGeometry{ constructor(){ this.attributes={}; this.index=null; this.boundingSphere=null; this.boundingBox=null; this.groups=[]; this.version=0; this.userData={}; this.drawRange={start:0,count:Infinity}; this.name=""; this.isBufferGeometry=true; }
  setAttribute(n,a){ this.attributes[n]=a; return this; } getAttribute(n){ return this.attributes[n]; } deleteAttribute(n){ delete this.attributes[n]; return this; } hasAttribute(n){ return n in this.attributes; }
  setIndex(i){ this.index=Array.isArray(i)?new BufferAttribute(new (i.length>65535?Uint32Array:Uint32Array)(i),1):i; return this; } getIndex(){ return this.index; }
  applyMatrix4(m){ const p=this.attributes.position, v=new Vector3(); for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i).applyMatrix4(m); p.setXYZ(i,v.x,v.y,v.z); }
    const n=this.attributes.normal; if(n){ const nm=new Matrix4().copy(m).invert(), e=nm.elements; for(let i=0;i<n.count;i++){ const x=n.getX(i), y=n.getY(i), z=n.getZ(i); v.set(e[0]*x+e[1]*y+e[2]*z,e[4]*x+e[5]*y+e[6]*z,e[8]*x+e[9]*y+e[10]*z).normalize(); n.setXYZ(i,v.x,v.y,v.z); } }
    this.version++; return this; }
  translate(x,y,z){ return this.applyMatrix4(new Matrix4().makeTranslation(x,y,z)); } scale(x,y,z){ return this.applyMatrix4(new Matrix4().makeScale(x,y,z)); }
  rotateX(a){ return this.applyMatrix4(new Matrix4().makeRotationX(a)); } rotateY(a){ return this.applyMatrix4(new Matrix4().makeRotationY(a)); } rotateZ(a){ return this.applyMatrix4(new Matrix4().makeRotationZ(a)); }
  computeBoundingBox(){ const p=this.attributes.position, min=new Vector3(Infinity,Infinity,Infinity), max=new Vector3(-Infinity,-Infinity,-Infinity), v=new Vector3();
    for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); min.min(v); max.max(v); } this.boundingBox={min,max,getCenter:(o=new Vector3())=>o.addVectors(min,max).multiplyScalar(.5),getSize:(o=new Vector3())=>o.subVectors(max,min)}; }
  computeBoundingSphere(){ this.computeBoundingBox(); const c=this.boundingBox.getCenter(), p=this.attributes.position, v=new Vector3(); let r=0; for(let i=0;i<p.count;i++) r=Math.max(r,v.fromBufferAttribute(p,i).distanceToSquared(c)); this.boundingSphere={center:c,radius:Math.sqrt(r)}; }
  computeVertexNormals(){ const p=this.attributes.position, idx=this.index; let n=this.attributes.normal; if(!n||n.count!==p.count){ n=new BufferAttribute(new Float32Array(p.count*3),3); this.setAttribute('normal',n); } else n.array.fill(0);
    const a=new Vector3(), b=new Vector3(), c=new Vector3(), cb=new Vector3(), ab=new Vector3(), tri=idx?idx.count/3:p.count/3;
    for(let t=0;t<tri;t++){ const i0=idx?idx.array[t*3]:t*3, i1=idx?idx.array[t*3+1]:t*3+1, i2=idx?idx.array[t*3+2]:t*3+2; a.fromBufferAttribute(p,i0); b.fromBufferAttribute(p,i1); c.fromBufferAttribute(p,i2);
      cb.subVectors(c,b); ab.subVectors(a,b); cb.cross(ab); for(const i of [i0,i1,i2]){ n.array[i*3]+=cb.x; n.array[i*3+1]+=cb.y; n.array[i*3+2]+=cb.z; } }
    for(let i=0;i<n.count;i++){ a.fromBufferAttribute(n,i).normalize(); n.setXYZ(i,a.x,a.y,a.z); } this.version++; }
  toNonIndexed(){ if(!this.index) return this; const g=new BufferGeometry(), idx=this.index.array; for(const k in this.attributes){ const a=this.attributes[k], s=a.itemSize, out=new a.array.constructor(idx.length*s);
      for(let i=0;i<idx.length;i++) for(let j=0;j<s;j++) out[i*s+j]=a.array[idx[i]*s+j]; g.setAttribute(k,new BufferAttribute(out,s)); } return g; }
  clone(){ const g=new BufferGeometry(); for(const k in this.attributes) g.setAttribute(k,this.attributes[k].clone()); if(this.index) g.setIndex(this.index.clone()); return g; }
  dispose(){} }
// three.js's PolyhedronGeometry: subdivided faces projected onto the sphere (non-indexed, with uv and normals)
class PolyhedronGeometry extends BufferGeometry{ constructor(vertices=[],indices=[],radius=1,detail=0){ super(); const vb=[], ub=[];
    const gv=(i,v)=>v.set(vertices[i*3],vertices[i*3+1],vertices[i*3+2]), push=v=>vb.push(v.x,v.y,v.z);
    const subdivide=(a,b,c,d)=>{ const cols=d+1, v=[]; for(let i=0;i<=cols;i++){ v[i]=[]; const aj=a.clone().lerp(c,i/cols), bj=b.clone().lerp(c,i/cols), rows=cols-i; for(let j=0;j<=rows;j++) v[i][j]=(j===0&&i===cols)?aj:aj.clone().lerp(bj,j/rows); }
      for(let i=0;i<cols;i++) for(let j=0;j<2*(cols-i)-1;j++){ const k=Math.floor(j/2); if(j%2===0){ push(v[i][k+1]); push(v[i+1][k]); push(v[i][k]); } else { push(v[i][k+1]); push(v[i+1][k+1]); push(v[i+1][k]); } } };
    const a=new Vector3(), b=new Vector3(), c=new Vector3(); for(let i=0;i<indices.length;i+=3){ gv(indices[i],a); gv(indices[i+1],b); gv(indices[i+2],c); subdivide(a,b,c,detail); }
    for(let i=0;i<vb.length;i+=3){ const v=new Vector3(vb[i],vb[i+1],vb[i+2]).normalize().multiplyScalar(radius); vb[i]=v.x; vb[i+1]=v.y; vb[i+2]=v.z; }
    const azimuth=v=>Math.atan2(v.z,-v.x), inclination=v=>Math.atan2(-v.y,Math.sqrt(v.x*v.x+v.z*v.z)), v=new Vector3();
    for(let i=0;i<vb.length;i+=3){ v.set(vb[i],vb[i+1],vb[i+2]); ub.push(azimuth(v)/2/Math.PI+.5,1-(inclination(v)/Math.PI+.5)); }
    // correct seams (three's correctUVs / correctSeam)
    const A=new Vector3(), B=new Vector3(), C=new Vector3(), cen=new Vector3(), ua=new Vector2(), uvb=new Vector2(), uc=new Vector2();
    const correctUV=(uv,stride,vec,az)=>{ if(az<0&&uv.x===1) ub[stride]=uv.x-1; if(vec.x===0&&vec.z===0) ub[stride]=az/2/Math.PI+.5; };
    for(let i=0,j=0;i<vb.length;i+=9,j+=6){ A.set(vb[i],vb[i+1],vb[i+2]); B.set(vb[i+3],vb[i+4],vb[i+5]); C.set(vb[i+6],vb[i+7],vb[i+8]); ua.set(ub[j],ub[j+1]); uvb.set(ub[j+2],ub[j+3]); uc.set(ub[j+4],ub[j+5]);
      cen.copy(A).add(B).add(C).divideScalar(3); const az=azimuth(cen); correctUV(ua,j,A,az); correctUV(uvb,j+2,B,az); correctUV(uc,j+4,C,az); }
    for(let i=0;i<ub.length;i+=6){ const x0=ub[i], x1=ub[i+2], x2=ub[i+4], max=Math.max(x0,x1,x2), min=Math.min(x0,x1,x2); if(max>.9&&min<.1){ if(x0<.2) ub[i]+=1; if(x1<.2) ub[i+2]+=1; if(x2<.2) ub[i+4]+=1; } }
    this.setAttribute('position',new Float32BufferAttribute(vb,3)); this.setAttribute('normal',new Float32BufferAttribute(vb.slice(),3)); this.setAttribute('uv',new Float32BufferAttribute(ub,2));
    if(detail===0) this.computeVertexNormals(); else { const n=this.attributes.normal; for(let i=0;i<n.count;i++){ v.fromBufferAttribute(n,i).normalize(); n.setXYZ(i,v.x,v.y,v.z); } } } }
const T=(1+Math.sqrt(5))/2, R=1/T;
class IcosahedronGeometry extends PolyhedronGeometry{ constructor(r=1,d=0){ super([-1,T,0,1,T,0,-1,-T,0,1,-T,0,0,-1,T,0,1,T,0,-1,-T,0,1,-T,T,0,-1,T,0,1,-T,0,-1,-T,0,1],
  [0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],r,d); } }
class OctahedronGeometry extends PolyhedronGeometry{ constructor(r=1,d=0){ super([1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2],r,d); } }
class TetrahedronGeometry extends PolyhedronGeometry{ constructor(r=1,d=0){ super([1,1,1,-1,-1,1,-1,1,-1,1,-1,-1],[2,1,0,0,3,2,1,3,0,2,3,1],r,d); } }
class DodecahedronGeometry extends PolyhedronGeometry{ constructor(r=1,d=0){ super([-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-R,-T,0,-R,T,0,R,-T,0,R,T,-R,-T,0,-R,T,0,R,-T,0,R,T,0,-T,0,-R,T,0,-R,-T,0,R,T,0,R],
  [3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9],r,d); } }
class TorusGeometry extends BufferGeometry{ constructor(radius=1,tube=.4,rs=12,ts=48,arc=Math.PI*2){ super(); const idx=[], P=[], N=[], U=[], c=new Vector3(), v=new Vector3(), n=new Vector3();
    for(let j=0;j<=rs;j++) for(let i=0;i<=ts;i++){ const u=i/ts*arc, w=j/rs*Math.PI*2; v.set((radius+tube*Math.cos(w))*Math.cos(u),(radius+tube*Math.cos(w))*Math.sin(u),tube*Math.sin(w)); P.push(v.x,v.y,v.z);
      c.set(radius*Math.cos(u),radius*Math.sin(u),0); n.subVectors(v,c).normalize(); N.push(n.x,n.y,n.z); U.push(i/ts,j/rs); }
    for(let j=1;j<=rs;j++) for(let i=1;i<=ts;i++){ const a=(ts+1)*j+i-1, b=(ts+1)*(j-1)+i-1, cc=(ts+1)*(j-1)+i, d=(ts+1)*j+i; idx.push(a,b,d,b,cc,d); }
    this.setIndex(idx); this.setAttribute('position',new Float32BufferAttribute(P,3)); this.setAttribute('normal',new Float32BufferAttribute(N,3)); this.setAttribute('uv',new Float32BufferAttribute(U,2)); } }
class BoxGeometry extends BufferGeometry{ constructor(w=1,h=1,d=1,ws=1,hs=1,ds=1){ super(); const idx=[], P=[], N=[], U=[]; let nv=0;
    const plane=(u,v,wv,ud,vd,W,H,D,gx,gy)=>{ const sw=W/gx, sh=H/gy, hw=W/2, hh=H/2, hd=D/2, gx1=gx+1, gy1=gy+1, vec=new Vector3(); let cnt=0;
      for(let iy=0;iy<gy1;iy++){ const y=iy*sh-hh; for(let ix=0;ix<gx1;ix++){ const x=ix*sw-hw; vec[u]=x*ud; vec[v]=y*vd; vec[wv]=hd; P.push(vec.x,vec.y,vec.z); vec[u]=0; vec[v]=0; vec[wv]=D>0?1:-1; N.push(vec.x,vec.y,vec.z); U.push(ix/gx,1-iy/gy); cnt++; } }
      for(let iy=0;iy<gy;iy++) for(let ix=0;ix<gx;ix++){ const a=nv+ix+gx1*iy, b=nv+ix+gx1*(iy+1), c=nv+(ix+1)+gx1*(iy+1), dd=nv+(ix+1)+gx1*iy; idx.push(a,b,dd,b,c,dd); } nv+=cnt; };
    plane('z','y','x',-1,-1,d,h,w,ds,hs); plane('z','y','x',1,-1,d,h,-w,ds,hs); plane('x','z','y',1,1,w,d,h,ws,ds); plane('x','z','y',1,-1,w,d,-h,ws,ds); plane('x','y','z',1,-1,w,h,d,ws,hs); plane('x','y','z',-1,-1,w,h,-d,ws,hs);
    this.setIndex(idx); this.setAttribute('position',new Float32BufferAttribute(P,3)); this.setAttribute('normal',new Float32BufferAttribute(N,3)); this.setAttribute('uv',new Float32BufferAttribute(U,2)); } }
class SphereGeometry extends BufferGeometry{ constructor(radius=1,ws=32,hs=16){ super(); const idx=[], P=[], N=[], U=[], grid=[], v=new Vector3(); let k=0;
    for(let iy=0;iy<=hs;iy++){ const row=[], vv=iy/hs; for(let ix=0;ix<=ws;ix++){ const u=ix/ws; v.set(-radius*Math.cos(u*Math.PI*2)*Math.sin(vv*Math.PI),radius*Math.cos(vv*Math.PI),radius*Math.sin(u*Math.PI*2)*Math.sin(vv*Math.PI));
      P.push(v.x,v.y,v.z); v.normalize(); N.push(v.x,v.y,v.z); U.push(u,1-vv); row.push(k++); } grid.push(row); }
    for(let iy=0;iy<hs;iy++) for(let ix=0;ix<ws;ix++){ const a=grid[iy][ix+1], b=grid[iy][ix], c=grid[iy+1][ix], d=grid[iy+1][ix+1]; if(iy!==0) idx.push(a,b,d); if(iy!==hs-1) idx.push(b,c,d); }
    this.setIndex(idx); this.setAttribute('position',new Float32BufferAttribute(P,3)); this.setAttribute('normal',new Float32BufferAttribute(N,3)); this.setAttribute('uv',new Float32BufferAttribute(U,2)); } }
// BufferGeometryUtils.mergeVertices: vertices with every attribute equal (to 4 decimals) share an index
function mergeVertices(g,tolerance=1e-4){ const names=Object.keys(g.attributes), n=g.attributes.position.count, idx=g.index?g.index.array:null, count=idx?idx.length:n;
  const dec=Math.log10(1/tolerance), mul=Math.pow(10,dec), map=new Map(), out={}, newIdx=[]; for(const k of names) out[k]=[];
  for(let i=0;i<count;i++){ const vi=idx?idx[i]:i; let key=''; for(const k of names){ const a=g.attributes[k]; for(let j=0;j<a.itemSize;j++) key+=Math.round(a.array[vi*a.itemSize+j]*mul)+','; }
    let ni=map.get(key); if(ni===undefined){ ni=out.position.length/3; map.set(key,ni); for(const k of names){ const a=g.attributes[k]; for(let j=0;j<a.itemSize;j++) out[k].push(a.array[vi*a.itemSize+j]); } } newIdx.push(ni); }
  const r=new BufferGeometry(); for(const k of names){ const a=g.attributes[k]; r.setAttribute(k,new BufferAttribute(new a.array.constructor(out[k]),a.itemSize)); } r.setIndex(newIdx); return r; }
const MathUtils={ clamp:(x,a,b)=>Math.min(b,Math.max(a,x)), lerp:(a,b,t)=>a+(b-a)*t, smoothstep:(x,a,b)=>{ const t=Math.min(Math.max((x-a)/(b-a),0),1); return t*t*(3-2*t); }, degToRad:d=>d*Math.PI/180, radToDeg:r=>r*180/Math.PI };
return {Vector2,Vector3,Vector4,Quaternion,Euler,Matrix4,Color,BufferAttribute,Float32BufferAttribute,Uint32BufferAttribute,BufferGeometry,PolyhedronGeometry,IcosahedronGeometry,OctahedronGeometry,TetrahedronGeometry,DodecahedronGeometry,TorusGeometry,BoxGeometry,SphereGeometry,mergeVertices,MathUtils};
})();

const CVK=(()=>{
const V=CV3;
/* ---------- materials: the PipelineMaterial shader template (vertex hooks + surface()) on FX Lab's lighting ---------- */
const PREC='#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp samplerCube;\n';
const decl=(v,q)=>Object.entries(v||{}).map(([n,t])=>`${q} ${t} ${n};`).join('\n');
function vertexSource(o,defs){ return PREC+defs+`
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform mat3 normalMatrix; uniform vec3 cameraPosition; uniform float time;
in vec3 position; in vec3 normal; in vec2 uv;
#ifdef USE_INSTANCING
in mat4 instanceMatrix;
#endif
#ifdef USE_COLOR
in vec3 color;
#endif
out vec3 vObjectPosition; out vec3 vObjectNormal; out vec3 vWorldPosition; out vec3 vWorldNormal; out vec2 vUv; out vec3 vColor;
${decl(o.varyings,'out')}
${o.vertexPars||''}
${o.vertex||''}
void main(){ vec3 p=position; vec3 n=normal;
#ifdef PIPELINE_DISPLACE
  p=displace(p,n);
#endif
  vObjectPosition=p; vObjectNormal=n; vUv=uv;
#ifdef USE_COLOR
  vColor=color;
#else
  vColor=vec3(1.0);
#endif
  vec4 local=vec4(p,1.0);
#ifdef USE_INSTANCING
  local=instanceMatrix*local; mat3 im=mat3(instanceMatrix); n=im*(n/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
#endif
  vec4 world=modelMatrix*local; vWorldPosition=world.xyz; vWorldNormal=normalize(transpose(mat3(viewMatrix))*(normalMatrix*n));
  gl_Position=projectionMatrix*viewMatrix*world;
  ${o.vertexMain||''}
}`; }
const SURFACE=`struct Surface { vec3 albedo; float alpha; float roughness; float metalness; vec3 normal; vec3 emissive; vec3 sheenColor; float sheenRoughness; float occlusion;
  vec3 transmission; float specular; float transmissionOcclusion; float transmissionForward; float anisotropy; vec3 anisotropyDirection; float fiber; vec3 fiberAxis; float shadow; };`;
function fragmentSource(o,defs){ return PREC+defs+`
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float time, frame; uniform vec2 resolution;
uniform samplerCube envMap, irrMap; uniform float envMapMaxLod, envIntensity; uniform mat3 envRotation; uniform vec3 lightDirection, lightColor; uniform float lightSpecular, aoMin;
uniform sampler2D shadowMap; uniform mat4 shadowMatrix; uniform float shadowSize, shadowSoft, shadowOn; uniform vec4 occluders[4]; uniform int occluderCount; uniform float occluderStrength;
uniform vec3 baseColor; uniform float roughness, metalness, sheen, sheenRoughness, opacity; uniform vec3 sheenColor, emissive, transmission;
in vec3 vObjectPosition; in vec3 vObjectNormal; in vec3 vWorldPosition; in vec3 vWorldNormal; in vec2 vUv; in vec3 vColor;
${decl(o.varyings,'in')}
layout(location=0) out vec4 outColor;
const bool isOrthographic=false;
${o.fragmentPrelude||''}
${SURFACE}
${o.fragmentPars||''}
${o.surface||''}
${BRW.LIT_GLSL}
float D_Charlie(float r,float NdotH){ float a=r*r, inv=1.0/a, s2=max(1.0-NdotH*NdotH,0.0078125); return (2.0+inv)*pow(s2,inv*0.5)/(2.0*3.14159265); }
float V_Neubelt(float NdotV,float NdotL){ return clamp(1.0/(4.0*(NdotL+NdotV-NdotL*NdotV)),0.0,1.0); }
// the key's shadow: 12 Poisson taps, softened by the lamp's size
float cvkShadow(vec3 P,vec3 N){ if(shadowOn<0.5) return 1.0; vec4 sp=shadowMatrix*vec4(P+N*0.01,1.0); vec3 q=sp.xyz/sp.w*0.5+0.5; if(any(lessThan(q,vec3(0.0)))||any(greaterThan(q,vec3(1.0)))) return 1.0;
  const vec2 pk[12]=vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
  float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2831853, c=cos(a), s=sin(a), lit=0.0; vec2 r=vec2(shadowSoft/shadowSize);
  for(int i=0;i<12;i++){ vec2 o=pk[i]; o=vec2(o.x*c-o.y*s,o.x*s+o.y*c); float d=texture(shadowMap,q.xy+o*r).r; lit+=q.z-0.0015<=d?1.0:0.0; } return lit/12.0; }
float cvkSphereVis(vec3 p,vec3 n){ float vis=1.0; for(int i=0;i<4;i++){ if(i>=occluderCount) break; vec4 o=occluders[i]; vec3 D=o.xyz-p; float d=length(D), r=max(o.w,1e-6);
  float occ=(r*r)/max(d*d,r*r)*clamp(dot(n,D/max(d,1e-4)),0.0,1.0); occ*=smoothstep(0.3*r,0.6*r,d)*(1.0-smoothstep(2.0*r,4.0*r,d)); vis*=exp(-occ*occluderStrength); } return vis; }
void main(){
#ifdef FLAT_SHADED
  vec3 N=normalize(cross(dFdx(vWorldPosition),dFdy(vWorldPosition)));
#else
  vec3 N=normalize(vWorldNormal);
  #ifdef DOUBLE_SIDED
  N*=gl_FrontFacing?1.0:-1.0;
  #endif
  #ifdef FLIP_SIDED
  N=-N;
  #endif
#endif
  Surface s; s.albedo=baseColor*vColor; s.alpha=opacity; s.roughness=roughness; s.metalness=metalness; s.normal=N; s.emissive=emissive; s.sheenColor=sheenColor*sheen; s.sheenRoughness=sheenRoughness;
  s.occlusion=1.0; s.transmission=transmission; s.specular=1.0; s.transmissionOcclusion=1.0; s.transmissionForward=0.0; s.anisotropy=0.0; s.anisotropyDirection=vec3(1,0,0); s.fiber=0.0; s.fiberAxis=vec3(1,0,0); s.shadow=-1.0;
#ifdef PIPELINE_SURFACE
  surface(s);
#endif
#ifdef PIPELINE_SHADOW
  if(s.alpha<0.5) discard; outColor=vec4(gl_FragCoord.z); return;
#else
  if(s.alpha<0.02) discard;
  vec3 P=vWorldPosition, n=normalize(s.normal), Vv=normalize(cameraPosition-P), L=normalize(lightDirection), H=normalize(L+Vv);
  float rough=clamp(s.roughness,0.03,1.0), a=rough*rough, metal=clamp(s.metalness,0.0,1.0), NdotV=max(dot(n,Vv),1e-4), NdotH=clamp(dot(n,H),0.0,1.0), VdotH=clamp(dot(Vv,H),0.0,1.0);
  float NdotL=clamp(dot(n,L),0.0,1.0)*smoothstep(-0.2,0.0,dot(N,L));
  vec3 diffuseColor=s.albedo*(1.0-metal), f0=mix(vec3(0.04*s.specular),s.albedo,metal);
  float sh=s.shadow>=0.0?s.shadow:cvkShadow(P,N), sv=cvkSphereVis(P,n); vec3 E=lightColor*NdotL*sh;
  vec3 F=f0+(1.0-f0)*pow(1.0-VdotH,5.0); vec3 col=E*F*D_GGX(NdotH,a)*V_Smith(a,NdotV,NdotL)*lightSpecular+E*diffuseColor*0.3183099*mix(1.0,sv,0.5);
  if(max(s.sheenColor.r,max(s.sheenColor.g,s.sheenColor.b))>0.0) col+=E*s.sheenColor*D_Charlie(clamp(s.sheenRoughness,0.07,1.0),NdotH)*V_Neubelt(NdotV,NdotL);
  if(max(s.transmission.r,max(s.transmission.g,s.transmission.b))>0.0){ float back=clamp(-dot(n,L),0.0,1.0); col+=lightColor*back*cvkShadow(P,-N)*s.transmission*diffuseColor*0.3183099; }
  float ao=max(s.occlusion*sv,aoMin); vec2 dfg=EnvBRDFApprox(rough,NdotV); vec3 fss=f0*dfg.x+dfg.y; float Ems=1.0-(dfg.x+dfg.y); vec3 Favg=f0+(1.0-f0)*0.047619; vec3 ms=fss*Favg/(1.0-Ems*Favg)*Ems;
  vec3 kD=diffuseColor*(1.0-max(fss.x+ms.x,max(fss.y+ms.y,fss.z+ms.z))); vec3 irr=texture(irrMap,envRotation*n).rgb*envIntensity;
  col+=(kD+ms)*irr*ao; float so=clamp(pow(NdotV+ao,exp2(-16.0*rough-1.0))-1.0+ao,0.0,1.0); col+=textureLod(envMap,envRotation*reflect(-Vv,n),envMapMaxLod*rough).rgb*envIntensity*fss*so;
  col+=s.emissive;
  #ifdef CVK_BLEND
  outColor=vec4(col*s.alpha,s.alpha);
  #else
  outColor=vec4(col,length(cameraPosition-P));
  #endif
#endif
}`; }
const progCache=new Map();
function build(o,variant,inst,extraDefs){ const defs=Object.entries({...(o.defines||{}),...extraDefs}).map(([k,v])=>`#define ${k} ${v}`).join('\n')+'\n'
  +(o.vertex&&o.vertex.trim()?'#define PIPELINE_DISPLACE\n':'')+(o.surface&&o.surface.trim()?'#define PIPELINE_SURFACE\n':'')+(variant==='shadow'?'#define PIPELINE_SHADOW\n':'#define PIPELINE_COLOR\n')+(inst?'#define USE_INSTANCING\n':'');
  const vs=vertexSource(o,defs), fs=fragmentSource(o,defs), key=vs+'\u0000'+fs; let P=progCache.get(key); if(P) return P;
  P={p:gl.createProgram(),t:{},attrs:{}}; const sh=(t,s)=>{ const x=gl.createShader(t); gl.shaderSource(x,s); gl.compileShader(x); if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)) throw new Error('CVK shader: '+gl.getShaderInfoLog(x)+'\n'+s.split('\n').map((l,i)=>(i+1)+': '+l).join('\n')); return x; };
  gl.attachShader(P.p,sh(gl.VERTEX_SHADER,vs)); gl.attachShader(P.p,sh(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(P.p); if(!gl.getProgramParameter(P.p,gl.LINK_STATUS)) throw new Error('CVK link: '+gl.getProgramInfoLog(P.p));
  const n=gl.getProgramParameter(P.p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const a=gl.getActiveUniform(P.p,i); P.t[a.name.replace('[0]','')]={loc:gl.getUniformLocation(P.p,a.name),type:a.type}; }
  const na=gl.getProgramParameter(P.p,gl.ACTIVE_ATTRIBUTES); for(let i=0;i<na;i++){ const a=gl.getActiveAttrib(P.p,i); P.attrs[a.name]=gl.getAttribLocation(P.p,a.name); }
  progCache.set(key,P); return P; }
// a PipelineMaterial-shaped description: { color, roughness, metalness, emissive, opacity, sheen, sheenColor, sheenRoughness, transmission,
//   transmissionColor, uniforms:{name:{value}}, defines, varyings, vertexPars, vertex (displace), vertexMain, fragmentPars, surface, side:'front'|'back'|'double', flatShading, transparent }
class Material{ constructor(o={}){ const C=v=>new V.Color(v===undefined?0xffffff:v); this.o=o; this.uniforms={ baseColor:{value:C(o.color)}, roughness:{value:o.roughness??1}, metalness:{value:o.metalness??0},
      sheen:{value:o.sheen??0}, sheenColor:{value:C(o.sheenColor??0xffffff)}, sheenRoughness:{value:o.sheenRoughness??1}, emissive:{value:C(o.emissive??0)}, opacity:{value:o.opacity??1},
      transmission:{value:C(o.transmissionColor??0xffffff).multiplyScalar(o.transmission??0)}, ...(o.uniforms||{}) }; this.side=o.side||'front'; this.transparent=!!o.transparent; this.visible=true; this.defines={...(o.defines||{})}; }
  get color(){ return this.uniforms.baseColor.value; } get emissive(){ return this.uniforms.emissive.value; }
  get roughness(){ return this.uniforms.roughness.value; } set roughness(v){ this.uniforms.roughness.value=v; } get metalness(){ return this.uniforms.metalness.value; } set metalness(v){ this.uniforms.metalness.value=v; }
  program(variant,inst){ const d={...this.defines}; const sd=sideS(this.side); if(sd==='double') d.DOUBLE_SIDED=''; if(sd==='back') d.FLIP_SIDED=''; if(this.o.flatShading) d.FLAT_SHADED=''; if(this.transparent&&variant!=='shadow') d.CVK_BLEND='';
    if(this.o.vertexColors) d.USE_COLOR=''; return build({...this.o,defines:d},variant,inst,{}); } }
/* ---------- meshes ---------- */
function upload(g){ const st=g.__cvk||(g.__cvk={bufs:{},ver:{},idx:null}); for(const k in g.attributes){ const a=g.attributes[k], v=(a.version||0)+'|'+(g.version||0)+'|'+a.array.length;
    if(st.ver[k]===v) continue; st.ver[k]=v; let b=st.bufs[k]; if(!b) b=st.bufs[k]=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,a.array instanceof Float32Array?a.array:new Float32Array(a.array),gl.DYNAMIC_DRAW); }
  if(g.index){ const v=(g.index.version||0)+'|'+g.index.array.length+'|'+(g.version||0); if(st.iver!==v){ st.iver=v; if(!st.idx) st.idx=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,st.idx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,g.index.array instanceof Uint32Array?g.index.array:new Uint32Array(g.index.array),gl.DYNAMIC_DRAW); } }
  return st; }
class Mesh{ constructor(geometry,material,count){ this.geometry=geometry; this.material=material; this.matrix=new V.Matrix4(); this.position=new V.Vector3(); this.quaternion=new V.Quaternion(); this.scale=new V.Vector3(1,1,1);
    this.visible=true; this.castShadow=true; this.receiveShadow=true; this.auto=true; this.isInstanced=count!==undefined; this.count=count??0; this.max=count??0;
    if(this.isInstanced){ this.instanceMatrix={array:new Float32Array(count*16),version:0,set needsUpdate(v){ if(v) this.version++; }}; for(let i=0;i<count;i++) this.instanceMatrix.array.set(new V.Matrix4().elements,i*16); } }
  setMatrixAt(i,m){ this.instanceMatrix.array.set(m.elements,i*16); } getMatrixAt(i,m){ return m.fromArray(this.instanceMatrix.array,i*16); }
  updateMatrix(){ if(this.auto) this.matrix.compose(this.position,this.quaternion,this.scale); return this.matrix; } }
// draw one mesh with one program; returns nothing (state left for the next draw)
function drawMesh(m,P,U,parent){ const g=m.geometry; if(!g||!g.attributes.position) return; const st=upload(g); let vao=st.vao&&st.vao.get(P); if(!st.vao) st.vao=new Map();
  if(!vao){ vao=gl.createVertexArray(); st.vao.set(P,vao); } gl.bindVertexArray(vao);
  for(const name in P.attrs){ const loc=P.attrs[name]; if(name==='instanceMatrix') continue; const a=g.attributes[name];
    if(!a){ gl.disableVertexAttribArray(loc); if(name==='uv') gl.vertexAttrib2f(loc,0,0); else if(name==='normal') gl.vertexAttrib3f(loc,0,1,0); else gl.vertexAttrib4f(loc,0,0,0,1); continue; }
    gl.bindBuffer(gl.ARRAY_BUFFER,st.bufs[name]); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,a.itemSize,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(loc,0); }
  if(m.isInstanced&&P.attrs.instanceMatrix!==undefined){ if(!m.__ib) m.__ib=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,m.__ib); if(m.__iv!==m.instanceMatrix.version||m.__in!==m.count){ m.__iv=m.instanceMatrix.version; m.__in=m.count; gl.bufferData(gl.ARRAY_BUFFER,m.instanceMatrix.array.subarray(0,Math.max(m.count,1)*16),gl.DYNAMIC_DRAW); }
    const loc=P.attrs.instanceMatrix; for(let i=0;i<4;i++){ gl.enableVertexAttribArray(loc+i); gl.vertexAttribPointer(loc+i,4,gl.FLOAT,false,64,i*16); gl.vertexAttribDivisor(loc+i,1); } }
  if(g.index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,st.idx);
  const model=parent?new V.Matrix4().multiplyMatrices(parent,m.updateMatrix()):m.updateMatrix(); const mv=M4.mul(U.viewMatrix,model.elements);
  // normalMatrix: inverse transpose of the modelview's 3x3
  const a=mv, det=a[0]*(a[5]*a[10]-a[9]*a[6])-a[4]*(a[1]*a[10]-a[9]*a[2])+a[8]*(a[1]*a[6]-a[5]*a[2]), id=1/(det||1);
  const nm=[(a[5]*a[10]-a[9]*a[6])*id,-(a[4]*a[10]-a[8]*a[6])*id,(a[4]*a[9]-a[8]*a[5])*id,-(a[1]*a[10]-a[9]*a[2])*id,(a[0]*a[10]-a[8]*a[2])*id,-(a[0]*a[9]-a[8]*a[1])*id,(a[1]*a[6]-a[5]*a[2])*id,-(a[0]*a[6]-a[4]*a[2])*id,(a[0]*a[5]-a[4]*a[1])*id];
  setU(P,{...U,...flatU(m.material.uniforms),modelMatrix:model.elements,normalMatrix:nm});
  const side=sideS(m.material.side); if(side==='double') gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(side==='back'?gl.FRONT:gl.BACK); }
  const n=Math.min(g.index?g.index.count??g.index.array.length:g.attributes.position.count,g.drawRange?g.drawRange.count:Infinity);
  if(m.isInstanced){ if(m.count>0) g.index?gl.drawElementsInstanced(gl.TRIANGLES,n,gl.UNSIGNED_INT,0,m.count):gl.drawArraysInstanced(gl.TRIANGLES,0,n,m.count); }
  else g.index?gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,0):gl.drawArrays(gl.TRIANGLES,0,n); }
function sideS(s){ return s===2?'double':s===1?'back':s===0?'front':s; }
function flatU(u){ const o={}; for(const k in u){ const v=u[k].value; o[k]=v; } return o; }
const SAMP=()=>({[gl.SAMPLER_2D]:gl.TEXTURE_2D,[gl.SAMPLER_3D]:gl.TEXTURE_3D,[gl.SAMPLER_CUBE]:gl.TEXTURE_CUBE_MAP});
function val(v){ if(v===null||v===undefined) return v; if(typeof v==='number'||typeof v==='boolean') return +v; if(v instanceof V.Color) return [v.r,v.g,v.b];
  if(v instanceof V.Vector3) return [v.x,v.y,v.z]; if(v instanceof V.Vector2) return [v.x,v.y]; if(v instanceof V.Vector4||v instanceof V.Quaternion) return [v.x,v.y,v.z,v.w]; if(v.elements) return v.elements;
  if(Array.isArray(v)&&v.length&&typeof v[0]==='object') return v.flatMap(x=>Array.from(val(x))); return v; }
function setU(P,U){ gl.useProgram(P.p); let unit=0; const T=SAMP();
  for(const k in P.t){ const {loc,type}=P.t[k]; let v=U[k]; if(T[type]){ let tx=v&&v.isTexture&&typeof CVA!=='undefined'?CVA.glTex(v):(v&&v.tex)||v||null; if(!(tx instanceof WebGLTexture)) tx=null; gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(T[type],tx); gl.uniform1i(loc,unit++); continue; } if(v===undefined) continue; v=val(v);
    switch(type){ case gl.FLOAT: gl.uniform1f(loc,v); break; case gl.INT: case gl.BOOL: gl.uniform1i(loc,v); break; case gl.FLOAT_VEC2: gl.uniform2fv(loc,v); break; case gl.FLOAT_VEC3: gl.uniform3fv(loc,v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(loc,v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(loc,false,v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(loc,false,v); break; } }
  gl.activeTexture(gl.TEXTURE0); }
/* ---------- a frame: shadow map from the key, then the meshes into an HDR target (alpha: view distance) ---------- */
function depthRT(w,h){ const r=BRW.rt(w,h); const db=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,db); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,r.fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,db); gl.bindFramebuffer(gl.FRAMEBUFFER,null); const d=r.dispose; r.dispose=()=>{ d(); gl.deleteRenderbuffer(db); }; return r; }
class Renderer{ constructor(){ this.shadowSize=2048; this.shadowRT=null; this.time=0; }
  // scene: [{mesh, parent?: Matrix4}], view: {V, P, eye, w, h}, env: {env, irr, maxLod, keyDir, lightColor}, opts: {shadow:{center:[x,y,z], radius}, clear:[r,g,b], occluders:[[x,y,z,r]], aoMin}
  render(target,list,view,env,opts={}){ const U={ viewMatrix:view.V, projectionMatrix:view.P, cameraPosition:view.eye, time:this.time, frame:this.frame=(this.frame||0)+1, resolution:[target.w,target.h],
      envMap:env.env, irrMap:env.irr, envMapMaxLod:env.maxLod, envIntensity:opts.envIntensity??1, envRotation:[1,0,0,0,1,0,0,0,1], lightDirection:opts.lightDirection||env.keyDir, lightColor:opts.lightColor||env.lightColor,
      lightSpecular:1, aoMin:opts.aoMin??0, occluders:(opts.occluders||[]).flat().concat(new Array(16).fill(0)).slice(0,16), occluderCount:(opts.occluders||[]).length, occluderStrength:opts.occluderStrength??.5, shadowOn:0 };
    const L=U.lightDirection, sh=opts.shadow;
    if(sh){ if(!this.shadowRT) this.shadowRT=depthRT(this.shadowSize,this.shadowSize); const c=sh.center, r=sh.radius, eye=[c[0]+L[0]*r*2,c[1]+L[1]*r*2,c[2]+L[2]*r*2];
      const LV=M4.look(eye,c,Math.abs(L[1])>.99?[0,0,1]:[0,1,0]), LP=new Float32Array([1/r,0,0,0, 0,1/r,0,0, 0,0,-1/(2*r),0, 0,0,-1,1]); // ortho, depth over 4r
      LP[10]=-2/(4*r); LP[14]=-1;
      target_(this.shadowRT); gl.clearColor(1,1,1,1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
      const SU={...U,viewMatrix:LV,projectionMatrix:LP,cameraPosition:eye}; for(const it of list){ const m=it.mesh||it; if(!m.visible||!m.castShadow||!m.material.visible) continue; drawMesh(m,m.material.program('shadow',m.isInstanced),SU,it.parent); }
      U.shadowMap=this.shadowRT.tex; U.shadowMatrix=M4.mul(LP,LV); U.shadowSize=this.shadowSize; U.shadowSoft=opts.shadowSoft??2.5; U.shadowOn=1; }
    target_(target); const cl=opts.clear||[0,0,0]; gl.clearColor(cl[0],cl[1],cl[2],1e5); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    const opaque=[], blend=[]; for(const it of list){ const m=it.mesh||it; if(!m.visible||!m.material.visible) continue; (m.material.transparent?blend:opaque).push(it); }
    gl.disable(gl.BLEND); for(const it of opaque){ const m=it.mesh||it; drawMesh(m,m.material.program('color',m.isInstanced),U,it.parent); }
    if(blend.length){ gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true,true,true,false); gl.depthMask(false); for(const it of blend){ const m=it.mesh||it; drawMesh(m,m.material.program('color',m.isInstanced),U,it.parent); } gl.colorMask(true,true,true,true); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(null); return U; }
  dispose(){ if(this.shadowRT){ this.shadowRT.dispose(); this.shadowRT=null; } } }
function target_(t){ gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb); gl.viewport(0,0,t.w,t.h); }
// a camera from orbit angles (three's Spherical: theta about y from +z, phi from +y)
function orbitView(target,radius,theta,phi,fovDeg,w,h,near=.05,far=200){ const sp=Math.sin(phi), eye=[target[0]+radius*sp*Math.sin(theta),target[1]+radius*Math.cos(phi),target[2]+radius*sp*Math.cos(theta)], asp=w/h;
  const fov=asp<1?2*Math.atan(Math.tan(fovDeg*Math.PI/360)/asp):fovDeg*Math.PI/180, Vm=M4.look(eye,target,[0,1,0]), Pm=M4.persp(fov,asp,near,far); return {V:Vm,P:Pm,eye,w,h,fov,VP:M4.mul(Pm,Vm)}; }
return {Material,Mesh,Renderer,depthRT,orbitView,setU,drawMesh,build};
})();
