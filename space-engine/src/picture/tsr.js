/* A sharp picture from fewer pixels (v118), after Unreal Engine's Temporal Super Resolution. The world (ground, sea,
   sky, wreckage) is drawn at SHARE of the picture's width and height, a fraction of a pixel to the side each time, and
   put together with what the frames before it saw, at full size. The ship, the beams and everything after are drawn at
   full size on top, so they never smear.

   For every point of the picture: where was this place in the last picture? (From its distance, the camera and the way
   the world has turned.) What was kept there is taken over if it fits between the colours round the point now; if not,
   because something has moved in front or lit up, it is drawn towards them. Then the new frame is mixed in: more of it
   where one of its pixels happens to lie close by, less where none does.
   It gives two pictures at once (v121): the one that is kept, and the one that goes on, its edges a little crisper
   (sharp).
   That used to be a pass of its own over the whole picture (CRISP; localStorage space-engine-passes = old).
   localStorage space-engine-tsr = off: the world drawn at full size, as up to v117. */
import * as THREE from 'three';
import { TSR_OFF, PASSES_OLD } from '../engine/settings.js';
import { MOBILE, V3 } from '../engine/world.js';

export const ON = !TSR_OFF;
/** the picture against the screen's own points, and the world against the picture */
export const finest = MOBILE ? 1.25 : 1.5;
export const share = dpr => (!ON ? 1 : dpr < 1.2 ? 0.8 : 0.7);

const CRISPER = 0.7;

const FS = `
precision highp float;
uniform sampler2D tCur, tDep, tHist;
uniform vec2 uLow, uFull, uJit; // sizes; how far the world was shifted, in its own pixels
uniform vec3 uX, uY, uZ, uAt;
uniform mat4 uBack, uBackSky; // from here to the last picture: for places on this world, and for what is endlessly far
uniform float uFar, uNew;
varying vec2 vUv;
${PASSES_OLD ? 'void give(vec4 c){ gl_FragColor=c; }' : 'layout(location=1) out highp vec4 oSharp;\nvoid give(vec4 c){ gl_FragColor=c; oSharp=c; }'}
vec3 squeeze(vec3 c){ return c/(1.0+max(c.r,max(c.g,c.b))); } // bright specks must not outweigh everything
vec3 open_(vec3 c){ return c/max(1.0-max(c.r,max(c.g,c.b)),1e-4); }
vec3 toY(vec3 c){ return vec3(dot(c,vec3(0.25,0.5,0.25)),dot(c,vec3(0.5,0.0,-0.5)),dot(c,vec3(-0.25,0.5,-0.25))); }
vec3 fromY(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); }
void main(){
  vec2 P=vUv*uLow, q=P+uJit;
  ivec2 c0=ivec2(floor(q)), hi=ivec2(uLow)-1;
  vec4 sum=vec4(0.0);
  vec3 m1=vec3(0.0), m2=vec3(0.0), lo=vec3(1e9), up=vec3(-1e9);
  float w=0.0, best=0.0, dep=2.0;
  // the nearest pixel and the four beside it
  for(int j=0;j<5;j++){
    ivec2 o=j==0 ? ivec2(0) : j==1 ? ivec2(1,0) : j==2 ? ivec2(-1,0) : j==3 ? ivec2(0,1) : ivec2(0,-1), i=clamp(c0+o,ivec2(0),hi);
    vec4 c=texelFetch(tCur,i,0);
    vec3 s=toY(squeeze(max(c.rgb,0.0)));
    vec2 d=vec2(c0+o)+0.5-q;
    float k=exp(-1.9*dot(d,d));
    sum+=vec4(s,c.a)*k;
    w+=k;
    best=max(best,k);
    m1+=s;
    m2+=s*s;
    lo=min(lo,s);
    up=max(up,s);
    dep=min(dep,texelFetch(tDep,i,0).r);
  }
  vec4 cur=sum/w;
  if(uNew>0.5){
    give(vec4(open_(max(fromY(cur.rgb),0.0)),cur.a));
    return;
  }
  // empty black space has nothing to rebuild (stars have: there the colours round the point differ)
  if(dep>=0.99999 && up.x<0.02 && max(up.x-lo.x,max(up.y-lo.y,up.z-lo.z))<0.002){
    give(vec4(open_(max(fromY(m1/5.0),0.0)),cur.a));
    return;
  }
  vec2 n=vUv*2.0-1.0;
  vec3 ray=uZ+uX*n.x+uY*n.y;
  bool sky=dep>=0.99999;
  float away=pow(uFar+1.0,dep)-1.0;
  vec4 b=sky ? uBackSky*vec4(ray,0.0) : uBack*vec4(uAt+ray*away,1.0);
  vec2 was=b.xy/b.w*0.5+0.5;
  if(b.w<=0.0 || was.x<0.0 || was.y<0.0 || was.x>1.0 || was.y>1.0){
    give(vec4(open_(max(fromY(cur.rgb),0.0)),cur.a));
    return;
  }
  // what was kept there, read so that it does not blur a little more each time it is read (Catmull-Rom in five reads)
  vec2 s=was*uFull, t1=floor(s-0.5)+0.5, f=s-t1;
  vec2 w0=f*(-0.5+f*(1.0-0.5*f)), w1=1.0+f*f*(-2.5+1.5*f), w2=f*(0.5+f*(2.0-1.5*f)), w3=f*f*(-0.5+0.5*f), w12=w1+w2;
  vec2 a0=(t1-1.0)/uFull, a3=(t1+2.0)/uFull, a12=(t1+w2/w12)/uFull;
  vec4 hd=textureLod(tHist,vec2(a12.x,a0.y),0.0), hl=textureLod(tHist,vec2(a0.x,a12.y),0.0), hm=textureLod(tHist,a12,0.0),
    hr=textureLod(tHist,vec2(a3.x,a12.y),0.0), hu=textureLod(tHist,vec2(a12.x,a3.y),0.0);
  vec4 h=hd*w12.x*w0.y+hl*w0.x*w12.y+hm*w12.x*w12.y+hr*w3.x*w12.y+hu*w12.x*w3.y;
  h/=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;
  vec3 old=toY(squeeze(max(h.rgb,0.0)));
  // it has to fit in between the colours that are round here now
  m1/=5.0;
  vec3 dev=sqrt(max(m2/5.0-m1*m1,0.0));
  float px=length((was-vUv)*uFull), still=1.0-smoothstep(0.3,6.0,px);
  float g=mix(1.3,2.4,still);
  vec3 a=max(m1-dev*g,mix(lo,lo-0.35*(up-lo),still)), z=min(m1+dev*g,mix(up,up+0.35*(up-lo),still));
  vec3 mid=0.5*(a+z), half_=0.5*(z-a)+1e-5, off=old-mid, r=abs(off/half_);
  float out_=max(r.x,max(r.y,r.z));
  if(out_>1.0) old=mid+off/out_;
  // the new frame: as much as one of its pixels lies near this point
  float k=mix(0.035,0.16,best)*(1.0+0.8*(1.0-still));
  k=max(k,0.35*smoothstep(1.5,6.0,out_));
  k/=mix(1.0,1.0+0.6*abs(old.x-cur.x)/max(max(old.x,cur.x),0.05),still); // a speck that comes and goes counts for less
  vec4 res=vec4(open_(max(fromY(mix(old,cur.rgb,k)),0.0)),mix(max(h.a,0.0),cur.a,k));
  gl_FragColor=res;
${
  PASSES_OLD
    ? ''
    : `  // crisper, by the four reads round the middle one: they lie 1 to 2 points off, weighed so that they balance
  vec2 far_=(1.0+f)/3.0;
  vec3 round_=0.5*(mix(hl.rgb,hr.rgb,far_.x)+mix(hd.rgb,hu.rgb,far_.y)), l4=min(min(hl.rgb,hr.rgb),min(hd.rgb,hu.rgb)), u4=max(max(hl.rgb,hr.rgb),max(hd.rgb,hu.rgb));
  oSharp=vec4(clamp(res.rgb+(hm.rgb-round_)*${(CRISPER / 2).toFixed(2)},min(l4,res.rgb),max(u4,res.rgb)),res.a);`
}
}`;

/** on its way to the screen: edges a little crisper, as much as fits between the four points round each one */
export const CRISP = `
uniform sampler2D t;
uniform vec2 px;
varying vec2 vUv;
void main(){
  vec4 c=texture2D(t,vUv);
  vec3 a=texture2D(t,vUv+vec2(0.0,px.y)).rgb, b=texture2D(t,vUv-vec2(0.0,px.y)).rgb, d=texture2D(t,vUv+vec2(px.x,0.0)).rgb, e=texture2D(t,vUv-vec2(px.x,0.0)).rgb;
  vec3 lo=min(min(a,b),min(d,e)), hi=max(max(a,b),max(d,e));
  vec3 s=c.rgb+(c.rgb-0.25*(a+b+d+e))*${CRISPER.toFixed(2)};
  gl_FragColor=vec4(clamp(s,min(lo,c.rgb),max(hi,c.rgb)),c.a);
}`;

const halton = (i, b) => {
  let f = 1,
    r = 0;
  for (; i > 0; i = Math.floor(i / b)) {
    f /= b;
    r += f * (i % b);
  }
  return r;
};

const STEPS = 16,
  SHIFTS = Array.from({ length: STEPS }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

const _m = new THREE.Matrix4(),
  _d = new V3(),
  _q = new THREE.Quaternion();

export function makeTsr(mat) {
  const U = {
      tCur: { value: null },
      tDep: { value: null },
      tHist: { value: null },
      uLow: { value: new THREE.Vector2() },
      uFull: { value: new THREE.Vector2() },
      uJit: { value: new THREE.Vector2() },
      uX: { value: new V3() },
      uY: { value: new V3() },
      uZ: { value: new V3() },
      uAt: { value: new V3() },
      uBack: { value: new THREE.Matrix4() },
      uBackSky: { value: new THREE.Matrix4() },
      uFar: { value: 1 },
      uNew: { value: 1 },
    },
    m = mat(FS, U),
    was = { at: null, eye: new V3(), Q: new THREE.Quaternion(), view: new THREE.Matrix4(), proj: new THREE.Matrix4() };
  const pairs = new Map(); // one target for both pictures: a kept one and the one that goes on
  const pair = (a, b) => {
    const k = a.texture.id + ',' + b.texture.id;
    let t = pairs.get(k);
    if (!t) {
      t = new THREE.WebGLRenderTarget(a.width, a.height, { count: 2, type: THREE.HalfFloatType, depthBuffer: false });
      t.textures[0] = a.texture;
      t.textures[1] = b.texture;
      pairs.set(k, t);
    }
    return t;
  };
  let kept = [],
    i = 0,
    fresh = true;
  const e8 = [0, 0];
  return {
    m,
    U,
    size(w, h, W, H, rt) {
      kept.forEach(t => t.dispose());
      pairs.clear();
      kept = [rt(W, H), rt(W, H)];
      U.uLow.value.set(w, h);
      U.uFull.value.set(W, H);
      fresh = true;
    },
    /** the next frame does not go on from the last */
    cut: () => (fresh = true),
    /** before the world is drawn: shift the camera by part of a pixel. Z: the way it looks, for the passes that work
        out their own rays, X and Y as they have them */
    shift(camera) {
      const s = SHIFTS[(i = (i + 1) % STEPS)],
        w = U.uLow.value,
        e = camera.projectionMatrix.elements;
      U.uJit.value.set(s[0], s[1]);
      was.now = camera.projectionMatrix.clone();
      e8[0] = (2 * s[0]) / w.x;
      e8[1] = (2 * s[1]) / w.y;
      e[8] -= e8[0];
      e[9] -= e8[1];
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      return e8;
    },
    /** and back */
    back(camera) {
      camera.projectionMatrix.copy(was.now);
      camera.projectionMatrixInverse.copy(was.now).invert();
    },
    /** put the frame together. Gives the picture that is kept; out: gets the crisper one */
    join(cur, depth, camera, at, X, Y, Z, pass, out = null) {
      const eye = at.eye;
      U.tCur.value = cur;
      U.tDep.value = depth;
      U.uX.value.copy(X);
      U.uY.value.copy(Y);
      U.uZ.value.copy(Z);
      U.uAt.value.setFromMatrixPosition(camera.matrixWorld);
      U.uFar.value = camera.far;
      U.uNew.value = fresh || was.at !== at ? 1 : 0;
      // a place p of this world was at Qwas * (Q^-1 p + (eye - eyeWas) s) then
      _q.copy(was.Q).multiply(_m1.copy(at.Q).invert());
      _d.subVectors(eye, was.eye).multiplyScalar(at.s).applyQuaternion(was.Q);
      _m.makeRotationFromQuaternion(_q).setPosition(_d);
      U.uBack.value.copy(was.proj).multiply(was.view).multiply(_m);
      U.uBackSky.value.copy(was.proj).multiply(was.view);
      const [to, from] = [kept[i & 1], kept[1 - (i & 1)]];
      U.tHist.value = from.texture;
      pass(m, out ? pair(to, out) : to);
      U.tHist.value = null;
      was.at = at;
      was.eye.copy(eye);
      was.Q.copy(at.Q);
      was.view.copy(camera.matrixWorldInverse);
      was.proj.copy(camera.projectionMatrix);
      fresh = false;
      return to;
    },
  };
}

const _m1 = new THREE.Quaternion();
