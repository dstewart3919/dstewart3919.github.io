// Surface effects: one standard material patched with every deformer and overlay, so any of them can be stacked.
const NDENT=10;
function skinUniforms(){return{uDQ:{value:0},uJig:{value:V()},uBelly:{value:0},uInfl:{value:0},uSq:{value:new THREE.Vector4(0,0,0,1)},uDent:{value:Array.from({length:NDENT},()=>new THREE.Vector4(0,-9,0,0))},uCut:{value:new THREE.Vector4()},uCut2:{value:new THREE.Vector4()},
  uShell:{value:new THREE.Color(0xf2b400)},uRub:{value:new THREE.Color(0x23262b)},uT:{value:0},uFlash:{value:0},uDis:{value:0},uIce:{value:0},uHolo:{value:0},uBurn:{value:0},uWet:{value:0},uDentOn:{value:1},uDbg:{value:0},uMus:{value:new Float32Array(12)},uMusOn:{value:0},uHeat:{value:0},uFat:{value:0},uFl:{value:0},uFlT:{value:null}}}
const VS_HEAD=`attribute vec3 aEx;varying vec3 vB;varying vec3 vEx;varying float vDent;varying vec4 vJ;
uniform float uDQ,uBelly,uInfl,uDentOn;uniform vec3 uJig;uniform vec4 uSq;uniform vec4 uDent[${NDENT}];
uniform float uMus[12];uniform float uMusOn,uFat,uFl;uniform sampler2D uFlT;
vec3 fN(ivec3 g){if(any(lessThan(g,ivec3(0)))||any(greaterThanEqual(g,ivec3(8,15,7))))return vec3(0.);return texelFetch(uFlT,ivec2(g.x+8*g.z,g.y),0).xyz;}
vec3 fleshAt(vec3 p){vec3 u=(p-vec3(-.231,.545,-.215))/.066;ivec3 i=ivec3(floor(u));vec3 f=fract(u);return mix(mix(mix(fN(i),fN(i+ivec3(1,0,0)),f.x),mix(fN(i+ivec3(0,1,0)),fN(i+ivec3(1,1,0)),f.x),f.y),mix(mix(fN(i+ivec3(0,0,1)),fN(i+ivec3(1,0,1)),f.x),mix(fN(i+ivec3(0,1,1)),fN(i+ivec3(1,1,1)),f.x),f.y),f.z);}
float lob(vec3 p,vec3 c,vec3 a,float l,float r,out float t){vec3 d=p-c;t=dot(d,a)/l;d-=a*t*l;return exp(-t*t-dot(d,d)/(r*r));}
vec4 m2q(mat4 m){float t=m[0][0]+m[1][1]+m[2][2];vec4 q;if(t>0.){float s=sqrt(t+1.)*2.;q=vec4((m[1][2]-m[2][1])/s,(m[2][0]-m[0][2])/s,(m[0][1]-m[1][0])/s,.25*s);}
 else if(m[0][0]>m[1][1]&&m[0][0]>m[2][2]){float s=sqrt(1.+m[0][0]-m[1][1]-m[2][2])*2.;q=vec4(.25*s,(m[1][0]+m[0][1])/s,(m[2][0]+m[0][2])/s,(m[1][2]-m[2][1])/s);}
 else if(m[1][1]>m[2][2]){float s=sqrt(1.+m[1][1]-m[0][0]-m[2][2])*2.;q=vec4((m[1][0]+m[0][1])/s,.25*s,(m[2][1]+m[1][2])/s,(m[2][0]-m[0][2])/s);}
 else{float s=sqrt(1.+m[2][2]-m[0][0]-m[1][1])*2.;q=vec4((m[2][0]+m[0][2])/s,(m[2][1]+m[1][2])/s,.25*s,(m[0][1]-m[1][0])/s);}return q;}
vec4 qm(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
vec4 gR,gD;void addDQ(mat4 m,float w){if(w<=0.)return;vec4 q=m2q(m);if(dot(q,gR)<0.)q=-q;gR+=w*q;gD+=w*.5*qm(vec4(m[3].xyz,0.),q);}
vec3 hc(float j){return .5+.5*cos(6.2831*(j*.381966+vec3(0.,.33,.67)));}`;
function patchVertex(s){return s.replace('#include <common>','#include <common>\n'+VS_HEAD)
  .replace('#include <skinnormal_vertex>',`vec3 bindN=objectNormal;if(uDQ>.5){gR=vec4(0.);gD=vec4(0.);gR=m2q(boneMatX)*1e-5;addDQ(boneMatX,skinWeight.x);addDQ(boneMatY,skinWeight.y);addDQ(boneMatZ,skinWeight.z);addDQ(boneMatW,skinWeight.w);float L=1./length(gR);gR*=L;gD*=L;objectNormal+=2.*cross(gR.xyz,cross(gR.xyz,objectNormal)+gR.w*objectNormal);}
  else{mat4 sm=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW;objectNormal=normalize(mat3(sm)*objectNormal);}`)
  .replace('#include <begin_vertex>',`vec3 transformed=position;vB=position;vEx=aEx;vDent=0.;vJ=vec4(hc(skinIndex.x)*skinWeight.x+hc(skinIndex.y)*skinWeight.y+hc(skinIndex.z)*skinWeight.z,0.);
  {vec3 c=position-vec3(0.,1.12,.05);float k=exp(-dot(c*vec3(1.,1.15,1.),c*vec3(1.,1.15,1.))*48.)*step(aEx.x,.0);transformed+=(uJig*1.0+vec3(normalize(c).xy*.6,normalize(c).z)*uBelly)*k;}
  if(uDentOn>.5)for(int i=0;i<${NDENT};i++){vec4 d=uDent[i];if(d.w<=0.)continue;float r=length(position-d.xyz)/d.w;float k=smoothstep(1.,0.,r);transformed-=normal*k*d.w*.3;vDent=max(vDent,smoothstep(1.35,.2,r));}
  if(uFat>0.&&aEx.x<.02&&aEx.z<.5){vec3 q=vec3(abs(position.x),position.yz);float g=exp(-dot((q-vec3(0.,1.09,.07))*vec3(.8,1.,1.),(q-vec3(0.,1.09,.07))*vec3(.8,1.,1.))*42.)*1.15+exp(-dot(q-vec3(.09,.92,-.09),q-vec3(.09,.92,-.09))*75.)*.6+exp(-dot(q-vec3(.12,.78,.0),q-vec3(.12,.78,.0))*60.)*.4+exp(-dot(q-vec3(.08,1.36,.09),q-vec3(.08,1.36,.09))*110.)*.12+exp(-dot(q-vec3(.15,1.04,-.02),q-vec3(.15,1.04,-.02))*90.)*.5;transformed+=normal*g*uFat;}
  if(uFl>.5&&aEx.x<.02&&aEx.z<.5)transformed+=fleshAt(position);
  if(uMusOn>0.){vec3 q=vec3(abs(position.x),position.yz),nq=vec3(normal.x*sign(position.x),normal.yz);int o=position.x>=0.?0:1;vec3 ad=vec3(.64262,-.76617,0.);float t,g,h=0.,A;vec3 mv=vec3(0.);
#define MU(i,c,a,l,r,k) g=lob(q,c,a,l,r,t);A=uMus[i*2+o];mv+=nq*g*k*(A*1.25-.12)-a*t*g*A*k*.55;h=max(h,min(1.,g*1.7)*A);
  if(aEx.x>-.05||aEx.z>1.5){MU(0,vec3(.284,1.325,.03),ad,.085,.05,.036) MU(1,vec3(.275,1.335,-.06),ad,.09,.05,.026) MU(2,vec3(.425,1.157,-.01),ad,.08,.055,.011)}
  if(aEx.x<.02&&position.y<1.05){MU(3,vec3(.105,.73,.075),vec3(0.,1.,0.),.13,.07,.03) MU(4,vec3(.103,.365,-.07),vec3(0.,1.,0.),.085,.055,.028) MU(5,vec3(.085,.92,-.1),vec3(0.,1.,0.),.08,.075,.022)}
  mv.x*=position.x>=0.?1.:-1.;transformed+=mv*uMusOn;vJ.w=h;}
  transformed+=normal*uInfl;`)
  .replace('#include <skinning_vertex>',`if(uDQ>.5){vec3 v=transformed;v+=2.*cross(gR.xyz,cross(gR.xyz,v)+gR.w*v);v+=2.*(gR.w*gD.xyz-gD.w*gR.xyz+cross(gR.xyz,gD.xyz));transformed=v;}
  else{vec4 sv=vec4(transformed,1.);transformed=((boneMatX*sv)*skinWeight.x+(boneMatY*sv)*skinWeight.y+(boneMatZ*sv)*skinWeight.z+(boneMatW*sv)*skinWeight.w).xyz;}
  {float s=uSq.w,k=inversesqrt(max(s,.1));transformed=uSq.xyz+(transformed-uSq.xyz)*vec3(k,s,k);}`)}
const FS_HEAD=`varying vec3 vB;varying vec3 vEx;varying float vDent;varying vec4 vJ;uniform vec3 uShell,uRub;uniform float uT,uFlash,uDis,uIce,uHolo,uBurn,uWet,uDbg,uHeat;uniform vec4 uCut,uCut2;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return n3(p)*.55+n3(p*2.1)*.28+n3(p*4.3)*.17;}
float band(float x,float a,float b){return max(a-x,x-b);} // negative inside
float disc(vec2 p,float r,inout vec3 c){float d=length(p)-r;float w=fwidth(d)+1e-5;vec3 k=(p.x*p.y>0.)?vec3(.04):vec3(.92,.9,.86);float m=smoothstep(w,-w,d);c=mix(c,mix(k,vec3(.04),smoothstep(-.004-w,-.004+w,d)),m);return m;}
bool cutAt(float j,vec4 c){return any(lessThan(abs(c-vec4(j)),vec4(.25)));}
bool cut(float j){return cutAt(j,uCut)||cutAt(j,uCut2);}`;
const FS_COLOR=`#include <color_fragment>
{vec3 b=vec3(abs(vB.x),vB.yz);float sd=vB.x>=0.?0.:10.;float t=(b.x-${SH.x.toFixed(4)})*${AD.x.toFixed(5)}+(b.y-${SH.y.toFixed(4)})*${AD.y.toFixed(5)};float d=1.;float jd=0.;
 if(vEx.x>0.||vEx.z>1.5){float e=band(t,.245,.325),w=band(t,.508,.55),s=band(t,-.3,.03);s=max(s,-vEx.x);d=min(e,min(w,s));if(e<0.)jd=2.;else if(w<0.)jd=3.;else if(s<0.)jd=1.;}
 else if(vEx.z>.5){d=band(b.y,1.4,1.592);if(d<0.)jd=7.;}
 else{float wa=band(b.y+b.z*.12,1.035,1.15),nk=1.468-b.y+b.x*.12;float kn=band(b.y,.462,.555),an=band(b.y+b.z*.1,.088,.128);float hp=band(b.y-b.x*.62,.80,.832);d=min(min(wa,-(b.y-1.478-b.x*.1)),min(kn,min(an,hp)));if(wa<0.)jd=8.;else if(b.y-1.478-b.x*.1>0.)jd=b.x<.078?7.:1.;else if(kn<0.)jd=5.;else if(an<0.)jd=6.;else if(hp<0.)jd=4.;float sr=max(band(t,-.3,.03),-vEx.x);if(b.y>1.3&&b.y<1.52)d=min(d,sr);}
 float jid=jd>6.5?jd:jd+sd;if(jd>.5&&cut(jid))discard;
 float aw=fwidth(d)+1e-5;float rub=smoothstep(aw,-aw,d);vec3 c=uShell;
 if(vEx.x<=0.&&vEx.z<.5){if(vB.z>0.&&b.y>1.2)disc(vB.xy-vec2(0.,1.335),.036,c);if(b.x>.12&&b.y<.8&&b.y>.6)disc(vB.zy-vec2(.012,.70),.03,c);if(vB.z<0.&&b.y>1.2)disc(vB.xy-vec2(0.,1.34),.045,c);}
 if(vEx.z>.5&&vEx.z<1.5){if(b.x>.045)disc(vB.zy-vec2(-.012,1.728),.026,c);if(b.z>.06)c=mix(c,vec3(.06),smoothstep(.0012,-.0012,max(abs(length((b.xy-vec2(.032,1.692))*vec2(.8,1.))-.007)-.0045,-1.)));}
 c=mix(c,uRub,rub);c*=1.-.6*smoothstep(.0035+aw,.0005,abs(d)); // seam
 float grain=fbm(vB*46.);c*=.93+.12*grain;c*=mix(1.,.42,(1.-vEx.y));
 c=mix(c,vec3(.05,.05,.055),vDent*(.35+.45*fbm(vB*60.)));
 if(uDbg>.5)c=vJ.rgb;if(uHeat>.5)c=mix(mix(c,vec3(dot(c,vec3(.4,.45,.15)))*vec3(1.05,1.02,.97),.92),mix(vec3(.95,.55,.12),vec3(.75,.02,.02),smoothstep(.3,.9,vJ.w)),smoothstep(.06,.4,vJ.w)*.95);if(!gl_FrontFacing)c=vec3(.03);
 vec3 fx=vec3(0.);
 if(uBurn>0.){float n=fbm(vB*9.),e=uBurn*1.5-(vB.y*.42+n*.55);float ch=smoothstep(0.,.12,e);c=mix(c,vec3(.018,.016,.015)*(1.+n),ch);fx+=vec3(3.,.62,.06)*smoothstep(.0,.05,e)*smoothstep(.16,.05,e)*1.4+vec3(1.6,.25,.02)*ch*smoothstep(.62,.72,fbm(vB*22.+vec3(0.,-uT*.25,0.)))*smoothstep(1.,.3,e)*1.2;}
 if(uIce>0.){float n=fbm(vB*14.),k=smoothstep(0.,.16,uIce*1.35-vB.y*.5*.55-n*.4);c=mix(c,mix(vec3(.42,.66,.82),vec3(.93,.97,1.),smoothstep(.35,.75,n)),k*.92);}
 if(uWet>0.){float k=smoothstep(.03,-.03,vB.y-uWet*1.95+n3(vB*12.)*.12);c*=mix(1.,.5,k);}
 diffuseColor.rgb=c;gFx=fx;gRub=rub;gGrain=grain;
 if(uDis>0.){float n=fbm(vB*11.)*.8+.2*(1.-vB.y*.55);float e=n-uDis*1.05;if(e<0.)discard;gFx+=vec3(.25,1.6,2.6)*smoothstep(.05,0.,e)*2.;}}`;
function patchFragment(s){return s.replace('#include <common>','#include <common>\n'+FS_HEAD+'\nvec3 gFx;float gRub,gGrain;')
  .replace('#include <color_fragment>',FS_COLOR)
  .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(.36,.8,gRub)+.14*(gGrain-.5)+.3*vDent;
   if(uIce>0.)roughnessFactor=mix(roughnessFactor,.16,smoothstep(.2,.7,uIce));if(uBurn>0.)roughnessFactor=mix(roughnessFactor,.95,smoothstep(.2,.8,uBurn));if(uWet>0.)roughnessFactor=mix(roughnessFactor,.07,smoothstep(.03,-.03,vB.y-uWet*1.95+n3(vB*12.)*.12));`)
  .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=gFx;totalEmissiveRadiance+=vec3(1.,.93,.85)*uFlash*1.6;
   {float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.2);if(uIce>0.)totalEmissiveRadiance+=vec3(.25,.5,.75)*fr*uIce*.7;
   if(uHolo>0.){float sc=.55+.45*sin(gl_FragCoord.y*.9-uT*9.);float gl=step(.985,n3(vec3(floor(vB.y*26.),floor(uT*11.),1.)));vec3 hol=vec3(.01,.10,.24)+vec3(.05,.6,1.)*(fr*2.4+.16)*(.4+sc)+vec3(.2,.9,1.)*gl;totalEmissiveRadiance=mix(totalEmissiveRadiance,hol,uHolo);diffuseColor.rgb*=1.-uHolo;
    if(uHolo>.02&&h3(vec3(gl_FragCoord.xy,floor(uT*30.)))>mix(1.,.72+fr,uHolo))discard;}}`)}
function makeSkin(u){const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.4,metalness:0,side:THREE.DoubleSide});m.envMapIntensity=.9;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=patchVertex(s.vertexShader);s.fragmentShader=patchFragment(s.fragmentShader)};m.customProgramCacheKey=()=>'dummy';return m}
function makeFlat(u,color,back,opts={}){const infl={value:back?.012:0},m=new THREE.MeshBasicMaterial({color,side:back?THREE.BackSide:THREE.FrontSide,...opts});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u,{uInfl:infl});s.vertexShader=patchVertex(s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>')
    .replace('#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )','#if 1'))};m.customProgramCacheKey=()=>'flat';m.infl=infl;return m}
