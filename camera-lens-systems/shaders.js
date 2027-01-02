// Every shader in the lab. Pipeline order is in app.js.
const SH = {};
SH.hash = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`;
// ---- the scene ----
SH.sky = `
uniform int uScene;uniform vec3 uSun;uniform float uTime;
vec3 skyCol(vec3 d,float disc){
 if(uScene==2)return vec3(.03,.031,.034)+.05*max(d.y,0.);
 if(uScene==0){float h=max(d.y,0.);vec3 c=mix(vec3(.17,.092,.075),vec3(.012,.02,.055),1.-exp(-h*5.5));c+=vec3(.12,.05,.02)*exp(-h*13.);
  float cl=fbm(d.xz/(d.y+.18)*1.3+uTime*.004);c+=vec3(.07,.045,.04)*smoothstep(.45,.85,cl)*exp(-h*1.6)*step(0.,d.y);
  return c*(d.y<0.?.4:1.);}
 float h=max(d.y,0.),s=max(dot(d,uSun),0.);
 vec3 c=mix(vec3(1.5,.72,.33),vec3(.17,.3,.52),1.-exp(-h*3.4));c=mix(c,vec3(.95,.62,.5),.35*exp(-h*5.));
 c+=vec3(2.3,1.,.32)*pow(s,14.)*.4+vec3(5.,2.6,1.)*pow(s,220.)*.8;
 vec2 q=d.xz/(d.y+.12);float cl=fbm(q*vec2(.35,1.1)+vec2(uTime*.004,3.));c=mix(c,vec3(1.7,.86,.52)*(.6+1.3*pow(s,5.)),smoothstep(.48,.8,cl)*.6*smoothstep(.02,.2,d.y));
 c+=disc*vec3(1500.,1000.,560.)*smoothstep(.99985,.9999,s)*.5;
 return c*(d.y<0.?.35:1.);}
vec3 envMap(vec3 d,float ro){
 vec3 c=skyCol(normalize(vec3(d.x,abs(d.y)+ro*.2,d.z)),0.);
 if(uScene==0){float band=exp(-abs(d.y-.08)*mix(9.,3.,ro));vec2 g=vec2(atan(d.x,d.z)*5.,d.y*9.),i=floor(g),f=fract(g)-.5;float k=h21(i);
  c+=band*vec3(.55,.28,.12)*.7;c+=step(.6,k)*step(-.1,d.y)*step(d.y,.65)*mix(vec3(1.7,.85,.35),vec3(.3,.8,1.2),step(.93,k))*smoothstep(min(.42+ro*.3,.49),.1,length(f))*pow(1.-ro,4.)*2.2;
  c+=vec3(2.6,1.9,1.25)*smoothstep(.12+ro*.6,0.,length(d-normalize(vec3(.35,.85,.45))))*1.6;
  if(d.y<0.)c=mix(c,vec3(.09,.05,.03),smoothstep(0.,-.25,d.y));}
 else if(uScene==1){if(d.y<0.)c=mix(c,vec3(.35,.2,.12),smoothstep(.05,-.25,d.y));float wall=smoothstep(.25,.5,abs(d.x))*smoothstep(.75,.35,d.y);c=mix(c,vec3(.34,.24,.19),wall*.75);}
 else{vec2 g=abs(d.xz-vec2(.1,.5))-vec2(.3,.2);c+=step(0.,d.y)*vec3(1.6)*smoothstep(.06+ro*.4,0.,max(g.x,g.y))+.06;}
 return c;}
`;
SH.sceneVS = `#version 300 es
precision highp float;layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in vec4 aM;
uniform mat4 uVP,uPVP,uM,uPM;uniform float uFlipY;out vec3 vW,vN,vC;out vec4 vM,vNow,vWas;out float vD;out vec3 vL;
void main(){vL=aP;vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=mat3(uM)*aN;vC=aC;vM=aM;vec4 q=w;q.y*=uFlipY;gl_Position=uVP*q;vNow=gl_Position;vWas=uPVP*(uPM*vec4(aP,1.));vD=gl_Position.w;}`;
SH.sceneFS = `#version 300 es
precision highp float;precision highp sampler2DShadow;
in vec3 vW,vN,vC;in vec4 vM,vNow,vWas;in float vD;in vec3 vL;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform float uPower,uFlash,uFlashCut,uIsCar;
uniform vec3 uEye,uTint,uKey,uKeyC,uAmb,uAmb2;uniform sampler2DShadow uSh0,uSh1;uniform mat4 uSM0,uSM1;uniform sampler2D uRefl;uniform vec2 uRes;uniform int uMode;uniform float uPola,uWet,uFlick,uLampOn;uniform vec3 uTL;
${SH.hash}${SH.sky}
float shade(vec3 p,vec3 n){float s=1.;vec4 a=uSM0*vec4(p+n*.0025,1.);vec3 q=a.xyz*.5+.5;
 if(all(greaterThan(q.xy,vec2(.01)))&&all(lessThan(q.xy,vec2(.99)))&&q.z<1.){s=0.;for(int i=0;i<9;i++){vec2 o=vec2(i%3-1,i/3-1)*1.3/2048.;s+=texture(uSh0,vec3(q.xy+o,q.z-.0012));}return s/9.;}
 a=uSM1*vec4(p+n*.06,1.);q=a.xyz*.5+.5;if(all(greaterThan(q.xy,vec2(.01)))&&all(lessThan(q.xy,vec2(.99)))&&q.z<1.){s=0.;for(int i=0;i<4;i++){vec2 o=(vec2(i%2,i/2)-.5)*1.4/2048.;s+=texture(uSh1,vec3(q.xy+o,q.z-.0015));}return s/4.;}return uScene==0?0.:1.;}
float ggx(vec3 N,vec3 V,vec3 L,float ro){vec3 H=normalize(V+L);float a=max(ro*ro,.004),a2=a*a,nh=max(dot(N,H),0.),nl=max(dot(N,L),0.),nv=max(dot(N,V),.05),d=nh*nh*(a2-1.)+1.;float k=a*.5;return min(a2/(3.1416*d*d)/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)),40.);}
float gl(float d,float w){float f=fwidth(d);return 1.-smoothstep(w-f*.5,w+f*.5+1e-5,abs(d));}
void main(){
 if(uMode==1&&vW.y<.03)discard;
 vec3 V=normalize(uEye-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 al=vC;float ro=vM.x,me=vM.y,ao=1.;vec3 em=vec3(0);int ty=int(vM.w+.5);
 float dist=length(uEye-vW);vec3 rf=vec3(0);float rfk=0.,ht=.3;
 if(ty==1){ // building front: brick, windows with depth, lit shops
  float seed=vM.x,u=abs(N.x)>.5?vW.z:vW.x,y=vW.y;ro=.85;me=0.;vec3 vt=abs(N.x)>.5?vec3(V.z,V.y,abs(V.x)):vec3(V.x,V.y,abs(V.z));vt.z=max(vt.z,.12);
  if(abs(N.y)<.5){
   bool shop=y<4.;vec2 cs=shop?vec2(2.8,4.):vec2(2.1,3.1);vec2 g=vec2(u/cs.x+seed*7.,shop?y/cs.y:(y-4.)/cs.y),id=floor(g),f=(fract(g)-.5)*cs;float r=h21(id+floor(seed*97.));
   vec2 hs=shop?vec2(1.18,1.35):vec2(.55+.12*step(.5,vM.y),.92);vec2 c0=shop?vec2(0,-.3):vec2(0,.05),q=f-c0,q2=q-vt.xy/vt.z*.17;
   float px=max(fwidth(u),fwidth(y));vec2 e=smoothstep(hs+px*.7,hs-px*.7,abs(q));float win=e.x*e.y;vec2 e2=smoothstep(hs+px,hs-px,abs(q2));float in2=e2.x*e2.y;
   float bk=exp(-dist*.05);vec2 br=vec2(u/.23+.5*mod(floor(y/.075),2.),y/.075);float mort=max(gl(fract(br.x)-.5+.5-.03,.04),gl(fract(br.y)-.06,.09));float bn=h21(floor(br));
   al*=mix(1.,(.8+.4*bn)*(1.-.4*mort),bk*step(.5,1.-vM.y*.0)*(vC.r>vC.g*1.4?1.:.25));al*=.75+.4*fbm(vec2(u,y)*.7);al*=.6+.4*smoothstep(0.,2.5,y);
   float trim=smoothstep(.16,.13,abs(max(abs(q.x)-hs.x,abs(q.y)-hs.y)-.02))*(1.-win);al=mix(al,vec3(.42,.4,.36)*(uScene==1?1.1:.8),trim*.7);
   float lit=step(r,shop?.86:vM.z*(uScene==0?1.:.35));vec3 warm=mix(vec3(1.,.62,.28),vec3(1.,.84,.6),h21(id+3.));if(h21(id+9.)>.9)warm=vec3(.55,.8,1.);
   vec2 iq=q-vt.xy/vt.z*(shop?1.5:.9);vec3 room;
   if(shop){float sy=(iq.y+1.4)/.62,row=floor(sy),fy=fract(sy);float ix=iq.x*7.+row*3.7+id.x*11.,it=floor(ix),rh=h21(vec2(it,row+id.x*5.));vec3 gc=mix(vec3(.55,.3,.16),mix(vec3(.18,.24,.2),vec3(.5,.42,.3),h21(vec2(it,row+7.))),h21(vec2(it,row+3.)));vec3 wall=warm*(.62+.3*smoothstep(-1.4,1.2,iq.y));float shape=step(fy,.28+.5*rh)*step(.1,abs(fract(ix)-.5)<.42?1.:0.)*step(sy,3.6);wall=mix(wall,gc*warm*(.35+.5*h21(vec2(it,row+9.))),shape*step(.2,rh)*.9);wall*=1.-.7*step(.93,fy)*step(sy,4.);room=wall*(.55+.6*h21(id+5.));}
   else room=warm*(.55+.7*h21(id+5.))*(.6+.5*smoothstep(-1.2,1.,iq.y));if(!shop){float cur=smoothstep(.2,.34,abs(q2.x)/hs.x+.1*sin(q2.x*40.)*.2);room*=mix(1.,.45,cur*step(.5,h21(id+7.)));}
   float mull=max(gl(shop?abs(q2.x)-hs.x*.5:q2.x,.022),gl(shop?q2.y-.85:q2.y-.18,.02));
   vec3 R=reflect(-V,N);float F=.04+.96*pow(1.-max(dot(N,V),0.),5.);vec3 glassC=envMap(R,.1)*F*1.4+lit*room*(uScene==1?.7:1.)+(1.-lit)*vec3(.008,.011,.016);
   glassC=mix(glassC,vec3(.05,.045,.04)*(uAmb+.1),mull*.9);vec3 rev=al*.35*uAmb+lit*room*.18;
   ht=.27+.07*fbm(vec2(u,y)*.6)+win*(shop?.13*lit+.03:.03+.2*lit*h21(id+5.));glassC-=lit*room*(uScene==1?.7:1.)*(1.-uPower)*(1.-mull*.9);rev-=lit*room*.18*(1.-uPower);
   em=win*mix(rev,glassC,in2);al*=1.-win;ro=.85;
   if(uScene==0){al*=1.;em+=(1.-win)*al*vec3(1.,.62,.3)*.5*smoothstep(5.2,1.2,y)*.6*uPower;}
  } else al=vec3(.12);
 }
 else if(ty==2){ // wet road
  float n=fbm(vW.xz*1.1),pud=smoothstep(.42,.62,n)*uWet;al=vec3(.045,.045,.05)*(.7+.6*vn(vW.xz*38.)*exp(-dist*.1)+.3*n);
  float ln=gl(vW.x+5.1,.07)*step(.5,fract(vW.z/5.));ln=max(ln,gl(abs(vW.x+5.1)-3.75,.05));if(vW.z<-44.&&vW.z>-47.5)ln=max(ln,step(.45,fract(vW.x/1.1))*.9);al=mix(al,vec3(.55,.53,.48),ln*(.55+.3*n));
  ro=mix(.5,.06,pud);vec2 rn=(vec2(vn(vW.xz*26.),vn(vW.xz*26.+9.))-.5)*(.35-.3*pud)/(1.+dist*.12);N=normalize(vec3(rn.x*.3,1.,rn.y*.3));
  vec2 uv=gl_FragCoord.xy/uRes;uv.x+=rn.x*.05;uv.y+=rn.y*.12;float fr=.03+.97*pow(1.-max(dot(N,V),.0),5.);
  if(uMode==0){vec3 a=vec3(0);float w=0.;float sp=mix(.05,.006,pud);for(int i=0;i<6;i++){float k=(float(i)+h21(gl_FragCoord.xy))/6.-.35;a+=textureLod(uRefl,uv+vec2(0.,k*sp),mix(3.4,1.,pud)).rgb;w+=1.;}rf=a/w;}
  rfk=fr*mix(.42,1.,pud)*uWet*(1.-.96*uPola);{float tk=abs(abs(vW.x+5.1)-1.95);ht=.23+.05*n-.05*pud+.07*exp(-pow((tk-.8)/.2,2.));}
 }
 else if(ty==3){vec2 g=vW.xz/vec2(.6,.6);g.x+=.5*mod(floor(g.y),2.);float r=h21(floor(g));vec2 f=abs(fract(g)-.5);float j=smoothstep(.485-fwidth(g.y)*.5,.485+fwidth(g.y)*.5,max(f.x,f.y));al*=(.75+.35*r)*(1.-.55*j*exp(-dist*.06))*(.75+.45*fbm(vW.xz*2.2));ro=.75-.4*uWet*smoothstep(.4,.6,fbm(vW.xz*.8));}
 else if(ty==4){vec2 p=vW.xz-vec2(1.,0.);float ang=.35;p=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*p;float pl=floor(p.x/.095);float g=fbm(vec2(p.x*46.+pl*13.,p.y*3.+pl*5.)),g2=vn(vec2(p.x*260.+pl*9.,p.y*9.));al=mix(vec3(.2,.085,.035),vec3(.46,.24,.105),g)*(.82+.3*g2)*(.8+.4*h11(pl+4.));al*=1.-.75*gl(fract(p.x/.095)-.02,.018);ro=.26+.22*g;
   vec2 c=vW.xz-vec2(1.,0.);ao*=1.-.55*exp(-pow(length((mat2(.955,-.296,.296,.955)*c)/vec2(.074,.026)),4.)*.55);ao*=1.-.4*exp(-pow(length(vW.xz-vec2(1.185,.06))/.05,4.));ao*=1.-.4*exp(-pow(length(vW.xz-vec2(.755,-.09))/.043,4.));ao*=1.-.4*exp(-pow(length(vW.xz-vec2(.83,-.2))/.045,4.));}
 else if(ty==8){vec2 p=vW.xy-vec2(0.,1.6);vec3 bg=vec3(.055,.058,.064),ink=vec3(.52);al=bg;float g=max(gl(fract(p.x/.41+.5)-.5,.008/.41),gl(fract(p.y/.41+.5)-.5,.008/.41));al=mix(al,ink*.75,g);float cr=max(gl(p.x,.014),gl(p.y,.014));al=mix(al,vec3(.75,.05,.03),cr);
   float rr=length(p);al=mix(al,ink,max(gl(rr-1.6,.012),gl(rr-2.9,.012)));al=mix(al,ink*.7,max(gl(p.x*.6667-p.y,.007),gl(p.x*.6667+p.y,.007)));
   for(int i=0;i<5;i++){vec2 c=i==0?vec2(0):vec2(i<3?-1.:1.,(i&1)==1?-1.:1.)*vec2(2.05,1.23);vec2 q=p-c;float r=length(q);if(r<.38){float a=atan(q.y,q.x)*18.;float w=fwidth(a);float s=smoothstep(-w,w,sin(a));al=mix(ink,mix(vec3(.01),vec3(.8),mix(s,.5,smoothstep(1.,3.,w))),smoothstep(.38,.375,r));}}
   vec2 b=abs(p-vec2(0.,-1.435));if(b.x<1.64&&b.y<.2){float k=floor((p.x+1.64)/.41);al=k<4.?vec3(pow((k+.5)/4.,2.2)*.8):k<5.?vec3(.6,.05,.04):k<6.?vec3(.06,.4,.09):k<7.?vec3(.04,.08,.5):vec3(.7,.55,.05);}ro=.9;}
 else if(ty==10){vec2 q=vW.xy*900.+vW.zz*300.;float n=vn(q)+.5*vn(q*2.1);N=normalize(N+.22*vec3(vn(q+3.)-.5,vn(q+7.)-.5,0.)*exp(-dist*.5));al*=.7+.7*n;ro=.5;}
 else if(ty==11){al=uTint;ro=.22;}
 else if(ty==6){em=vC*vM.z;if(vM.z>21.&&vM.z<23.)em*=uFlick*(1.-.75*smoothstep(.081,.066,vW.y-.752));if(uScene==1&&(vM.z>25.&&vM.z<31.))em*=.3;if(vM.z>25.&&vM.z<27.)em*=uLampOn;em*=.35+.65*pow(max(dot(N,V),0.),.7);ht=vM.z>21.&&vM.z<23.?1.:.45+.45*min(vM.z/26.,1.);if(uIsCar<.5&&!(vM.z>21.&&vM.z<23.)){em*=uPower;ht*=.4+.6*uPower;}}
 if(ty==5)ht=.24;if(ty==3)ht=.27;if(ty==9)ht=.86;if(ty==4)ht=.33;if(ty==10)ht=.4;if(ty==12)ht=.31;if(ty==7)ht=.38+.35*smoothstep(-.01,.07,vW.y-.752);if(ty==11)ht=.36+.42*smoothstep(-.3,-1.7,vL.z);if(ty==0&&uIsCar>.5)ht=.64;if(ty==0&&vC.r>.8&&vC.g>.78&&me<.5&&vW.y>.7&&vW.y<.85)ht=.66;if(ty!=6)ht+=.035*N.y+.02*(vn(vW.xy*3.)-.5);
 vec3 L=uKey;float nl=max(dot(N,L),0.),sh=shade(vW,N);vec3 F0=mix(vec3(.04),al,me);if(ty==12)F0=vec3(.05,.045,.06);if(ty==11)F0=vec3(.06);vec3 dif=al*(1.-me);
 float fall=uScene==0?1./(1.+pow(length(vW-vec3(1.,.75,0.))/1.7,4.)):1.;vec3 kc=uKeyC*fall*sh;
 vec3 c=dif*(mix(uAmb2,uAmb,.5+.5*N.y))*ao+kc*nl*(dif/3.1416*2.6+F0*ggx(N,V,L,ro));
 if(ty==5){float tr=max(dot(-N,L),0.)*.8+.25;c+=kc*dif*tr*vec3(1.5,1.35,.5);c*=.65+.6*smoothstep(-.4,.6,N.y);}
 if(uScene!=2){
  // nearest street lamps on both kerbs
  float dz=${(16).toFixed(1)};for(int s=0;s<2;s++){float x=s==0?-.85:-9.35,z0=s==0?-5.:-13.;float k=clamp(floor((z0-vW.z)/dz+.5),0.,9.);vec3 lp=vec3(x,3.81,z0-k*dz),d=lp-vW;float r2=dot(d,d);d*=inversesqrt(r2);vec3 lc=vec3(1.,.66,.34)*(uScene==0?17.:1.5)*uLampOn/(r2+1.);c+=lc*(dif*max(dot(N,d),0.)/3.1416*2.+(ty==5?dif*.25:vec3(0)))+lc*F0*ggx(N,V,d,max(ro,.12))*max(dot(N,d),0.);}
  vec3 d=vec3(${CANDLE.join(',')})-vW;float r2=dot(d,d);d*=inversesqrt(r2);vec3 lc=vec3(1.,.5,.17)*(uScene==0?.05:.012)*uFlick/(r2+.004);if(ty!=6&&ty!=7)c+=lc*(dif*max(dot(N,d),0.)+F0*ggx(N,V,d,max(ro,.1))*max(dot(N,d),0.));
  if(uScene==0){float gs=exp(-max(4.2-vW.x,0.)*.5)+exp(-max(vW.x+12.2,0.)*.5);c+=dif*vec3(1.,.62,.32)*.5*uPower*gs*exp(-vW.y*.3)*step(vW.x,4.3);}
 }
 float nv=max(dot(N,V),0.);vec3 Fr=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
 if(ty==12){vec3 R=reflect(-V,N);vec3 coat=.5+.5*cos(6.283*(nv*1.3+vec3(.0,.33,.62)));c+=envMap(R,.02)*(Fr*1.3+coat*.05);}
 else if(ty!=1&&ty!=2&&ty!=6)c+=envMap(reflect(-V,N),ro)*Fr*ao*(me>.5?1.:.8);
 if(ty==7){em+=vec3(1.,.42,.1)*(uScene==0?.32:.06)*uFlick*vC*2.*smoothstep(-.02,.075,vW.y-.752);}
 if(uFlash>0.&&uMode==0&&gl_FragCoord.y/uRes.y>uFlashCut){float fl=uFlash/(dist*dist+.12);c+=fl*vec3(1.,1.,1.04)*(dif*nv*.9+F0*min(ggx(N,V,V,max(ro,.16)),6.)*nv+(ty==1?al*nv*.5:vec3(0)));}
 c=mix(c,rf,min(rfk,1.))+em;
 if(uTL.x>0.&&ty==0){}
 if(uScene==0){float fg=1.-exp(-max(dist-2.,0.)*.0052);c=mix(c,vec3(.15,.085,.062),fg);}
 else if(uScene==1){float s=pow(max(dot(-V,uSun),0.),6.),fg=1.-exp(-max(dist-2.,0.)*.0048);c=mix(c,mix(vec3(.62,.38,.28),vec3(2.6,1.35,.6),s),fg);}
 vec2 a=vNow.xy/vNow.w,b=vWas.xy/max(vWas.w,.05);
 o0=vec4(min(c,vec3(3000.)),vD);o1=vec4((a-b),ht,ty==5?1.:0.);}`;
SH.fsVS = `#version 300 es
precision highp float;out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
SH.skyVS = `#version 300 es
precision highp float;out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p*2.-1.;gl_Position=vec4(uv,1.,1.);}`;
SH.skyFS = `#version 300 es
precision highp float;in vec2 uv;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform vec3 uR,uU,uF;uniform mat4 uPVP;uniform vec3 uEye;uniform float uFlipY,uDisc;
${SH.hash}${SH.sky}
void main(){vec3 d=normalize(uF+uR*uv.x+uU*uv.y);vec3 q=d;q.y*=uFlipY;vec4 w=uPVP*vec4(uEye+d*800.,1.);o0=vec4(skyCol(q,uDisc),900.);o1=vec4(uv-w.xy/max(w.w,.05),.1+.1*exp(-max(q.y,0.)*7.),0.);}`;
SH.depthVS = `#version 300 es
precision highp float;layout(location=0) in vec3 aP;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1.);}`;
SH.depthFS = `#version 300 es
precision mediump float;void main(){}`;

// ---- shared lens maths ----
// signed blur radius in pixels: positive behind the focus plane, negative in front
SH.coc = `
uniform float uCocK,uFocus,uTiltX,uTiltY,uField,uDiopt,uFocus2,uDioptX,uMaxC;
float focusAt(vec2 n){float f=uFocus;if(uDiopt>0.&&n.x>uDioptX)f=uFocus2;float i=1./f+uTiltY*n.y+uTiltX*n.x+uField*dot(n,n);return i>.002?1./i:500.;}
float cocAt(float d,vec2 n){float f=focusAt(n);float k=uCocK*(d-f)/max(d,.05)*(uFocus/f);if(uDiopt>0.)k=mix(k,sign(k+.001)*max(abs(k),uMaxC*.4),.8*exp(-pow((n.x-uDioptX)/.045,2.)));return k;}
`;
// what one out-of-focus point looks like: p is in the unit disc, f is where on the picture it falls (corner = 1)
SH.bokeh = `
uniform float uBlades,uRound,uRot,uCat,uPetz,uPetzF,uSqz,uSA,uOnion,uOnionN,uDonut,uApod,uLoca,uMatte;uniform int uShape;
float bk1(vec2 p,vec2 f,float aa){
 float fl=length(f);vec2 rd=fl>1e-3?f/fl:vec2(1.,0.),pd=vec2(-rd.y,rd.x);
 if(uPetz!=0.){float s=abs(uPetz)*pow(fl,uPetzF)*1.7;float a=dot(p,rd),b=dot(p,pd);if(uPetz>0.)a*=1.+s;else b*=1.+s;p=rd*a+pd*b;}
 p.x*=uSqz;float r=length(p),R=1.,m;
 if(uShape==1){vec2 q=vec2(abs(p.x),p.y+.28)*1.02;float a=q.x*q.x+pow(q.y-.62*pow(q.x,.72),2.);m=1.-smoothstep(.62-aa,.62+aa,sqrt(a)+.0);r/=.9;}
 else if(uShape==2){float th=atan(p.x,p.y),k=abs(fract(th/1.2566+.5)-.5)*2.;R=mix(1.,.44,k);m=1.-smoothstep(R-aa,R+aa,r);}
 else{if(uBlades>2.5){float s=6.283185/uBlades,th=mod(atan(p.y,p.x)+uRot,s)-s*.5;R=mix(cos(s*.5)/cos(th),1.,uRound);}m=1.-smoothstep(R-aa,R+aa,r);}
 if(uCat>0.)m*=1.-smoothstep(1.-aa,1.+aa,length(p+f*uCat));
 if(uMatte>0.)m*=smoothstep(-aa,aa,1.-uMatte*(1.+f.y)-p.y)*smoothstep(-aa,aa,1.-uMatte*(1.-f.y)+p.y);
 float q=min(r/R,1.),q2=q*q;
 if(uSA>0.)m*=mix(1.,.38+2.6*pow(q,9.),uSA);else if(uSA<0.)m*=mix(1.,1.9*pow(1.-q2,1.4)+.05,-uSA);
 if(uOnion>0.)m*=1.+uOnion*.65*sin(q2*uOnionN*6.283);
 if(uDonut>0.)m*=smoothstep(uDonut-aa,uDonut+aa,r);
 if(uApod>0.)m*=exp(-q2*uApod*3.);
 return m;}
vec3 bk(vec2 p,vec2 f,float aa,float side){if(uLoca>0.){float k=1.+uLoca*.13*side;return vec3(bk1(p*k,f,aa),bk1(p/k,f,aa),bk1(p*k*1.01,f,aa));}return vec3(bk1(p,f,aa));}
`;
const FS = (b, pre = '') => `#version 300 es
precision highp float;precision highp int;in vec2 uv;out vec4 o;${pre}
${b}`;
SH.copy = FS(`uniform sampler2D uA;uniform float uLod;void main(){o=textureLod(uA,uv,uLod);}`);
SH.pre = FS(`uniform sampler2D uA;uniform vec2 uN;uniform float uHalf,uClamp;
void main(){vec2 px=1./vec2(textureSize(uA,0));vec3 c=vec3(0);float w=0.,best=0.,dn=1e5;for(int i=0;i<4;i++){vec2 q=uv+(vec2(i&1,i>>1)-.5)*px;vec4 s=textureLod(uA,q,0.);float cc=cocAt(s.a,(q*2.-1.)*uN)*uHalf;float l=max(max(s.r,s.g),s.b);s.rgb*=min(1.,uClamp/max(l,1e-4));float k=1./(1.+l*.25);c+=s.rgb*k;w+=k;if(s.a<dn){dn=s.a;best=cc;}}
 o=vec4(c/w,clamp(best,-uMaxC*uHalf,uMaxC*uHalf));}`, SH.coc);
SH.tile = FS(`uniform sampler2D uA;uniform int uDil;void main(){float m=0.;ivec2 s=textureSize(uA,0);if(uDil==0){ivec2 b=ivec2(gl_FragCoord.xy)*8;for(int y=0;y<8;y+=1)for(int x=0;x<8;x+=1)m=max(m,abs(texelFetch(uA,min(b+ivec2(x,y),s-1),0).a));}
 else{ivec2 b=ivec2(gl_FragCoord.xy);for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){vec2 r=max(abs(vec2(x,y))-1.,0.);float v=texelFetch(uA,clamp(b+ivec2(x,y),ivec2(0),s-1),0).r;if(v>length(r)*8.)m=max(m,v);}}o=vec4(m);}`);
SH.gather = FS(`uniform sampler2D uA,uT;uniform vec2 uN;uniform int uCount;uniform float uSeed;
void main(){vec2 px=1./vec2(textureSize(uA,0));vec4 c0=textureLod(uA,uv,0.);float cc=c0.a,R=texture(uT,uv).r;vec2 f=(uv*2.-1.)*uN;
 if(R<.7){o=vec4(c0.rgb,0.);return;}
 float N=float(uCount),jit=h21(gl_FragCoord.xy+uSeed)*6.283;vec3 col=c0.rgb*.6,tot=vec3(.6);float near=0.,nw=0.;R+=.7;
 for(int i=0;i<uCount;i++){float r=sqrt((float(i)+.5)/N),a=float(i)*2.3999632+jit;vec2 d=vec2(cos(a),sin(a))*r;vec4 s=textureLod(uA,uv+d*R*px,0.);float sc=abs(s.a);
  if(s.a>cc&&s.a>0.)sc=min(sc,max(abs(cc)*2.,cc<0.?0.:0.));float dist=r*R;float w=smoothstep(dist-.8,dist+.8,sc);vec3 m=bk(-d*R/max(sc,.5),f,min(.6,.9/max(sc,.5)),sign(s.a));m=mix(vec3(1.),m,smoothstep(.8,2.5,sc));
  col+=mix(col/tot,s.rgb,w)*mix(vec3(.35),m,w);tot+=mix(vec3(.35),m,w);if(s.a<-.6){near+=w;}nw+=1.;}
 o=vec4(col/tot,clamp(near/nw*2.4*max(1.,pow(R/max(-cc,1.),.4)),0.,1.));}`, SH.hash + SH.bokeh);
SH.fill = FS(`uniform sampler2D uA,uT;void main(){vec2 px=1./vec2(textureSize(uA,0));float R=texture(uT,uv).r;vec4 c=vec4(0);float w=0.;float k=min(1.4,R*.22);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float g=(x==0?2.:1.)*(y==0?2.:1.);c+=g*textureLod(uA,uv+vec2(x,y)*px*k,0.);w+=g;}o=c/w;}`);
SH.dofMix = FS(`uniform sampler2D uA,uB;uniform vec2 uN;void main(){vec4 s=texture(uA,uv),b=texture(uB,uv);float c=abs(cocAt(s.a,(uv*2.-1.)*uN));float k=max(smoothstep(.8,2.4,c),b.a);o=vec4(mix(s.rgb,b.rgb,k),s.a);}`, SH.coc);
// point lights redrawn as clean bokeh discs (the same idea as Unreal's hybrid scattering)
SH.sprVS = `#version 300 es
precision highp float;layout(location=0) in vec2 aQ;layout(location=1) in vec4 aP;layout(location=2) in vec4 aC;uniform mat4 uVP;uniform vec2 uRes,uN;uniform float uPxM,uGain;uniform sampler2D uS;
${SH.coc}
out vec2 p,f;out vec3 col;flat out float cz,cc;
void main(){vec4 c=uVP*vec4(aP.xyz,1.);col=vec3(0);p=aQ;f=vec2(0);cz=c.w;cc=0.;gl_Position=vec4(2.,2.,2.,1.);if(c.w<.08)return;vec2 n=c.xy/c.w;if(max(abs(n.x),abs(n.y))>1.35)return;
 cc=cocAt(c.w,n*uN);float a=abs(cc);if(a<1.1)return;float rp=aP.w/c.w*uPxM;vec2 q=clamp(n,-.995,.995)*.5+.5;float vis=0.;for(int i=0;i<9;i++){vec2 o=vec2(i%3-1,i/3-1)*max(rp*1.1,1.2)/uRes;vis+=step(c.w*.985-aP.w*1.6-.01,textureLod(uS,q+o,0.).a);}vis/=9.;if(vis<=0.)return;
 float e=pow(max(rp,.45),2.)/(a*a);e=1.25*pow(e*.02,.62)*uGain;col=aC.rgb*e*vis*smoothstep(1.1,3.,a);f=n*uN;p=aQ*(1.12+1.5/a);gl_Position=vec4(n+p*a*2./uRes,0.,1.);}`;
SH.sprFS = `#version 300 es
precision highp float;in vec2 p,f;in vec3 col;flat in float cz,cc;out vec4 o;uniform sampler2D uS;uniform vec2 uRes,uN;uniform float uDust;
${SH.hash}${SH.coc}${SH.bokeh}
void main(){float a=abs(cc);vec3 m=bk(cc<0.?-p:p,f,min(.6,.85/a),sign(cc));if(max(m.r,max(m.g,m.b))<.002)discard;vec2 q=gl_FragCoord.xy/uRes;float d=textureLod(uS,q,0.).a;float hid=1.;if(cc>0.&&d<cz*.96){float h=abs(cocAt(d,(q*2.-1.)*uN));hid=smoothstep(.12,.75,h/a);}
 if(uDust>0.){float n=smoothstep(.55,.8,vn(p*4.+3.))*.45+smoothstep(.8,.86,vn(p*9.))*.75+smoothstep(.03,.0,abs(vn(p*4.+20.)-.5))*.35;m*=1.-uDust*n;}
 m*=1.+.05*(vn(p*3.+cz)-.5);o=vec4(col*m*hid,0.);}`;
SH.velTile = FS(`uniform sampler2D uA;uniform int uDil;uniform vec2 uRes;uniform float uK,uMx;void main(){vec2 m=vec2(0);ivec2 s=textureSize(uA,0);if(uDil==0){ivec2 b=ivec2(gl_FragCoord.xy)*16;for(int y=0;y<16;y+=2)for(int x=0;x<16;x+=2){vec2 v=texelFetch(uA,min(b+ivec2(x,y),s-1),0).xy*uRes*.5*uK;if(dot(v,v)>dot(m,m))m=v;}float l=length(m);if(l>uMx)m*=uMx/l;}else{ivec2 b=ivec2(gl_FragCoord.xy);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 v=texelFetch(uA,clamp(b+ivec2(x,y),ivec2(0),s-1),0).xy;if(dot(v,v)>dot(m,m))m=v;}}o=vec4(m,0.,1.);}`);
SH.blur = FS(`uniform sampler2D uA,uV,uT;uniform vec2 uRes;uniform float uK,uMx;uniform int uCount;
void main(){vec2 mv=texture(uT,uv).xy;float L=length(mv);vec4 c0=textureLod(uA,uv,0.);if(L<1.){o=c0;return;}vec2 v0=texture(uV,uv).xy*uRes*.5*uK;float l0=max(length(v0),.5);float j=h21(gl_FragCoord.xy)-.5;vec3 c=c0.rgb/l0;float w=1./l0;
 for(int i=0;i<uCount;i++){float t=((float(i)+.5+j)/float(uCount)-.5);vec2 q=uv+mv*t/uRes;vec4 s=textureLod(uA,q,0.);float ls=min(length(textureLod(uV,q,0.).xy*uRes*.5*uK),uMx),d=abs(t)*L;float fr=clamp((c0.a-s.a)*3.+.5,0.,1.),k=fr*smoothstep(d-1.,d+1.,ls*.5+.5)/max(ls,1.)+(1.-fr)*smoothstep(d-1.,d+1.,l0*.5+.5)/l0;c+=s.rgb*k;w+=k;}
 o=vec4(c/w,c0.a);}`, SH.hash);

// ---- light bending: distortion, colour fringes, corner faults and everything stuck on the front glass ----
SH.optics = FS(`uniform sampler2D uA,uV,uPyr;uniform vec2 uOver,uN,uNc;uniform float uT,uAsp,uSeed;uniform int uCount;
uniform vec4 uDist;uniform float uFish,uPani,uCA,uCAs,uComa,uSoft,uDiff,uHeat,uPrism,uPrismN,uKal,uDrops,uDropS,uFog,uFogW,uFrost,uCrack,uRoll,uJel,uZoom,uAst,uSmud,uDig,uSand,uEmb;uniform vec4 uStab,uWat,uSpl;
vec2 lens(vec2 n){ // screen (-1..1) to where on the wide render to look
 vec2 p=n*uN;float r2=dot(p,p);
 if(uFish>0.){float th=length(p)*uFish,m=tan(min(th,1.45))/max(length(p),1e-4);return p*m/tan(uFish)/uN*uDist.w;}
 if(uPani>0.){float D=uPani,hf=uDist.w,X0=uDist.z,x=n.x*X0,k=x*x/((D+1.)*(D+1.)),disc=k*k*D*D-(k+1.)*(k*D*D-1.),cl=(-k*D+sqrt(max(disc,0.)))/(k+1.),S=(D+1.)/(D+cl),lon=atan(x,S*cl);return vec2(tan(lon)/hf,n.y*X0/hf/(S*max(cos(lon),.05)));}
 float k=1.+uDist.x*r2+uDist.y*r2*r2;vec2 q=n*k;if(uDist.z!=0.)q=n*(1.+uDist.z*vec2(p.x*p.x*1.4+p.y*p.y*.3,p.x*p.x*.75));return q;}
vec4 dropLayer(vec2 p,float t){ // offset xy, coverage, highlight
 vec2 off=vec2(0);float cov=0.,hi=0.;
 for(int L=0;L<2;L++){float s=L==0?7.:13.;vec2 g=p*s/uDropS,id=floor(g);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=id+vec2(x,y),h=h22(c+float(L)*31.);float life=fract(h.x*7.+t*(.035+.05*h.y));if(h21(c+5.)>uDrops*.62)continue;vec2 q=g-c-.25-.5*h;q.y*=.88;q.x+=.06*sin(q.y*9.+h.x*20.);float r=(.16+.24*h.y)*smoothstep(0.,.06,life)*smoothstep(1.,.75,life);float d=length(q)/max(r,1e-3);if(d<1.){float e=sqrt(1.-d*d);vec2 n=q/r;off+=n*(1.-e*.55)*.5;cov=max(cov,smoothstep(1.,.86,d));hi+=smoothstep(.34,.1,length(n-vec2(-.35,.45)))*.5;}}}
 vec2 g=p*vec2(4.6,1.25)/uDropS;float col=floor(g.x),hc=h11(col*3.7+2.);if(hc<uDrops*.8){float sp=.10+.16*h11(col+9.),yy=g.y+t*sp+hc*9.,ry=floor(yy),fy=fract(yy),a=h21(vec2(col,ry));float path=fy+.0;float x=fract(g.x)-.5-(a-.5)*.5-.07*sin(yy*11.+a*6.);float slip=.18+.12*sin(t*2.3+a*20.)*.4;vec2 q=vec2(x*1.0,(path-slip)*3.6);float d=length(vec2(q.x,q.y*(q.y>0.?.62:1.)))/.17;if(d<1.){vec2 n=q/.17;off+=n*(1.-sqrt(1.-d*d)*.5)*.55;cov=1.;hi+=smoothstep(.34,.1,length(n-vec2(-.3,.4)))*.5;}
  float tr=smoothstep(.075,.02,abs(x))*smoothstep(slip,slip+.08,path)*smoothstep(1.,.55,path);cov=max(cov,tr*.55);off.x+=x*tr*3.;}
 return vec4(off,cov,hi);}
vec3 crack(vec2 p){ // offset xy, edge brightness
 vec2 c=vec2(.32,.18);vec2 q=p-c;float r=length(q),a=atan(q.y,q.x);float seg=13.,k=a/6.2832*seg+.35*vn(vec2(a*3.,r*2.5)),id=floor(k),f=fract(k);float ring=floor(pow(r,.62)*4.2+h11(id)*.9);float rf=fract(pow(r,.62)*4.2+h11(id)*.9);float hz=h21(vec2(id,ring));vec2 off=(h22(vec2(id,ring)+3.)-.5)*.075*uCrack;float w=.012/max(r,.05);float e=smoothstep(w,.0,min(f,1.-f)/seg*6.28);float e2=smoothstep(.035,.0,min(rf,1.-rf))*step(hz,.72);float mesh=smoothstep(.13,.02,r)*step(.35,vn(p*70.));return vec3(off,max(max(e,e2*.8)*smoothstep(1.9,.4,r)*(.45+.55*vn(p*24.)),mesh));}
vec4 splats(vec2 p,vec2 a2,float t,out float thick,out float edge){ // colour amount per blob, thickness, rim
 float T=13.,cy=floor(t/T+.35),ph=fract(t/T+.35),wx=ph>.84?smoothstep(.84,.96,ph)*3.4-1.7:-9.;float cov=0.;thick=0.;edge=0.;float mel=0.;
 for(int i=0;i<34;i++){float fi=float(i);if(fi>=uSpl.y*34.)break;vec2 h=h22(vec2(fi*3.7,cy*7.+uSpl.x));float b=h11(fi*1.7+cy)*.72,age=(ph-b)*T;if(age<0.)continue;vec2 c=(h*2.-1.)*a2*1.05;float big=pow(h11(fi+9.),2.2);float R=(.035+.17*big)*uSpl.z*smoothstep(0.,.1,age);if(uSpl.x>2.5)R*=max(1.-age/(3.5+5.*big),0.);if(R<.004)continue;
  vec2 q=p-c;float an=atan(q.y,q.x),l=length(q);float sp=uSpl.x>2.5?.1:.2;float lob=.82+sp*(vn(vec2(an*2.2+fi*5.,fi))*1.2-.6)+sp*1.1*pow(vn(vec2(an*5.+fi*9.,fi+4.)),5.);if(an>2.6)lob=mix(lob,.82+sp*(vn(vec2((an-6.283)*2.2+fi*5.,fi))*1.2-.6),smoothstep(2.6,3.14,an));float d=l/(R*lob);float k=1.-smoothstep(.93,1.,d);float H=sqrt(max(1.-d*d,0.))*min(R*9.,1.);
  if(uSpl.x<2.5&&big>.12){float dl=R*(.6+min(age*.34,2.6)*h11(fi+3.)),dx=q.x-R*.35*(h.x-.5)+.006*sin(q.y*24.),w=R*(.13+.05*smoothstep(-dl,-dl*.7,q.y)*0.+.06);float dy=clamp(q.y,-dl,0.);float dd=length(vec2(dx,q.y-dy))/w;float k2=1.-smoothstep(.85,1.,dd);k=max(k,k2);H=max(H,sqrt(max(1.-dd*dd,0.))*.35);}
  for(int j=0;j<4;j++){vec2 z=h22(vec2(fi,float(j)+20.))*2.-1.;vec2 c2=c+normalize(z+1e-3)*R*(1.25+.9*length(z));float r2=R*(.05+.13*h11(fi+float(j)*7.));float dd=length(p-c2)/r2;k=max(k,1.-smoothstep(.8,1.,dd));H=max(H,sqrt(max(1.-dd*dd,0.))*.25);}
  cov=max(cov,k);thick=max(thick,H);mel=max(mel,k*smoothstep(1.,3.,age));}
 float wipe=smoothstep(.02,-.02,p.x+.3*p.y-wx);if(wx>-5.){float sm=.28*smoothstep(.35,.8,vn(vec2(p.y*30.,p.x*1.3)))*smoothstep(1.5,.0,wx-(p.x+.3*p.y));cov=mix(cov,sm,wipe);thick*=1.-wipe;}
 return vec4(cov,mel,wx,0.);}
void main(){
 vec2 n=uv*2.-1.,a2=vec2(uAsp,1.)*(uAsp>1.?1./uAsp:1.);vec2 p=n*a2;float t=uT;vec3 add=vec3(0);float lod=0.,wet=0.,hz=0.;vec2 fc=n*uN;float r=length(fc);
 vec2 n0=n;float under=0.,men=0.,wash=0.;
 if(uStab.z<1.){n=n*uStab.z+uStab.xy;vec2 w=vec2(vn(n*1.6+t*2.3)+.5*vn(n*3.1-t*4.),vn(n*1.6+9.-t*2.6)+.5*vn(n*3.1+5.+t*3.7))-.75;n+=w*uStab.w*.075;}
 if(uDig>1.){vec2 S=uAsp>1.?vec2(760.,760./uAsp):vec2(760.*uAsp,760.);vec2 g=(n/uDig*.5+.5)*S,f=fract(g)-.5;g=floor(g)+.5+f*pow(abs(f*2.),vec2(3.))*.9;n=(g/S)*2.-1.;}
 if(uKal>0.){float s=3.14159/floor(uKal+.5),a=atan(p.y,p.x),l=length(p);a=mod(a,2.*s);a=abs(a-s);p=vec2(cos(a),sin(a))*l;n=p/a2;}
 if(uCrack>0.){vec3 c=crack(p);n+=c.xy/a2;add+=c.z*vec3(.5,.55,.6)*.45;}
 if(uFrost>0.){float e=max(abs(p.x)/a2.x,abs(p.y)/a2.y);float c1=fbm(p*4.+3.);vec2 w=p*9.+vec2(fbm(p*6.),fbm(p*6.+9.))*2.2;float rid=pow(1.-abs(2.*vn(w*vec2(1.,3.1))-1.),3.)+pow(1.-abs(2.*vn(w*vec2(3.3,1.1)+5.)-1.),3.);float fine=pow(1.-abs(2.*vn(p*46.+w)-1.),4.);float edge=smoothstep(1.3-uFrost*1.1,1.5-uFrost*.5,e+(c1-.5)*.8+rid*.05);vec2 g=vec2(vn(p*60.),vn(p*60.+40.))-.5;n+=g*edge*.07;lod=max(lod,edge*4.4);add+=edge*vec3(.56,.62,.68)*(.2+.2*rid+.22*fine+.1*c1);}
 if(uFog>0.){float br=fbm(p*2.2+t*.02),m=smoothstep(.05,.75,uFog*1.25-length(p*vec2(.85,1.))*.35+(br-.5)*.5);float wipe=uFogW>0.?smoothstep(.13,.2,abs(p.y+.12+.35*sin(p.x*1.7))-uFogW*.2):1.;m*=wipe;lod=max(lod,m*5.6);hz=m;add+=m*vec3(.035)*(.7+.6*vn(p*180.));}
 if(uDrops>0.){vec4 d=dropLayer(p,t);n-=d.xy*.42*step(.001,d.z)/a2;lod=mix(max(lod,uDrops*.9),.35,d.z);wet=d.z;add+=d.w*.10*textureLod(uPyr,vec2(.5,.7),2.).rgb*3.;}
 if(uSmud>0.){vec2 q=(p-vec2(.26,-.14))*mat2(.94,-.34,.34,.94);float el=length(q/vec2(.27,.38));vec2 z=q+vec2(0.,.13);z.y*=q.y>-.13?.72:1.5;z+=.022*vec2(vn(q*9.),vn(q*9.+4.));float w=length(z)*185.+atan(z.y,z.x)*1.;float rid=smoothstep(-.25,.55,sin(w));float m=smoothstep(1.,.8,el)*(.35+.65*smoothstep(.2,.5,vn(q*7.+2.)));float st=smoothstep(.42,.85,fbm(vec2(p.x*1.6-p.y*1.1,p.x*.9+p.y*7.)));float k=clamp(m*(.45+.4*rid)+st*.6,0.,1.)*uSmud;lod=max(lod,k*4.2);hz=max(hz,k*.35);add+=m*rid*uSmud*vec3(.03,.028,.026);}
 vec3 wcol=vec3(0);
 if(uWat.w>0.){float ph=t*.85,A=.02+uWat.z*.5,lv=uWat.x+A*sin(ph)+.035*sin(n0.x*4.+t*1.6)+.022*sin(n0.x*9.-t*2.7)+.03*(vn(vec2(n0.x*7.+t*.6,t*1.1))-.5),s=(n0.y-lv);under=smoothstep(.007,-.007,s);men=exp(-pow(s/.03,2.));
  vec2 rip=vec2(sin(n0.y*9.+t*1.9+2.*vn(n0*3.+t*.3)),sin(n0.x*8.-t*1.6))*.011;n=mix(n,n*.78+rip,under);n.y-=men*.16*(under-.5);lod=max(lod,under*2.3);
  float k=clamp((n0.y-uWat.x)/A,-1.,.999),since=mod(ph-(3.14159-asin(k)),6.28318)/.85;wash=(n0.y<uWat.x+A&&under<.5)?exp(-since*.75):0.;if(wash>.01){float f=vn(vec2(p.x*15.,p.y*1.4+t*1.1)),f2=vn(vec2(p.x*34.,p.y*2.6+t*2.));n.x+=(f-.5)*.13*wash+(f2-.5)*.04*wash;n.y+=(vn(vec2(p.x*11.,p.y*2.2+t*1.8))-.5)*.2*wash;lod=max(lod,wash*1.8);add+=wash*pow(f2,5.)*.12*textureLod(uPyr,vec2(.5,.6),6.).rgb*3.;}}
 float sTh=0.,sEd=0.;vec4 sp=vec4(0);if(uSpl.w>0.){sp=splats(p,a2,t,sTh,sEd);if(uSpl.x>2.5){vec2 g=vec2(vn(p*26.),vn(p*26.+7.))-.5;n+=sp.y*g*.05;lod=max(lod,sp.x*3.);}}
 if(uSand>0.){for(int L=0;L<2;L++){float S=L==0?17.:40.;vec2 g=p*S,id=floor(g),h=h22(id+float(L)*50.);if(h21(id+7.)<uSand*(L==0?.2:.34)){vec2 q=(g-id-.25-.5*h)/(.1+.22*h.x*h.y);float d=length(q);if(d<1.){vec3 li=textureLod(uPyr,uv,4.8).rgb;li=max(li-.12,0.)*1.3+li*.12;n-=q*(1.-d)*.12/a2;float ri=smoothstep(.45,.85,d)*smoothstep(1.,.85,d);add+=min(li,vec3(3.))*(.25*(1.-d)+ri*1.1*(.5+.5*dot(normalize(q),vec2(.5,.8))));lod=max(lod,2.);}}}
  float sc=pow(vn(vec2(p.x*3.+p.y*60.,p.x*2.)),9.);add+=sc*uSand*.35*min(textureLod(uPyr,uv,5.).rgb,vec3(2.));}
 vec2 src=lens(n);
 if(uHeat>0.){vec2 q=clamp(src/uOver*.5+.5,0.,1.);float d=textureLod(uA,q,0.).a;float k=smoothstep(2.5,16.,d)*uHeat*(1.15-.5*n.y);vec2 hq=n*vec2(9.,16.)-vec2(0.,t*2.1);src+=k*.011*(vec2(vn(hq),vn(hq+31.))-.5)*2.+k*.005*(vec2(vn(hq*3.1),vn(hq*3.1+17.))-.5)*2.;}
 if(uRoll>0.||uJel>0.){vec2 q=clamp(src/uOver*.5+.5,0.,1.);vec2 v=textureLod(uV,q,0.).xy;src+=v*(-n.y)*uRoll*uOver*.5;src.x+=uJel*.018*sin(n.y*8.+t*47.);src.y+=uJel*.006*sin(n.y*11.+t*39.);}
 vec2 dir=r>1e-4?n/max(length(n),1e-4):vec2(0);float r2=r*r;
 bool multi=uCA!=0.||uComa>0.||uSoft>0.||uDiff>0.||uZoom>0.||uAst!=0.;vec3 col=vec3(0);
 vec2 base=src;float alpha=0.;
 if(uPrism>0.){float R=length(p);float k=smoothstep(.16,.26,R);float N=uPrismN;vec3 s=vec3(0);vec3 tw=vec3(0);for(int i=0;i<8;i++){if(float(i)>=N)break;float a=float(i)/N*6.283+t*.12;vec2 o=vec2(cos(a),sin(a))*.33*uPrism;for(int c=0;c<3;c++){vec2 q=(src+o*(1.+.06*float(c-1)))/uOver*.5+.5;s[c]+=textureLod(uA,clamp(q,0.,1.),0.)[c];}}s/=N;vec4 m=textureLod(uA,clamp(src/uOver*.5+.5,0.,1.),0.);col=mix(m.rgb,s*1.0+m.rgb*.18,k*.85);alpha=m.a;}
 else if(multi){vec3 tw=vec3(0);float N=float(uCount),j=h21(gl_FragCoord.xy+uSeed);vec2 tx=vec2(-dir.y,dir.x);vec2 tz=vec2(textureSize(uA,0))*.5/uOver;float ar=(uSoft*r2*.022+uDiff*.011+uComa*r2*.075)*max(tz.x,tz.y),li=(uZoom*.32*r+abs(uAst)*r2*.1)*max(tz.x,tz.y);float ml=(uComa>0.?.9*smoothstep(.1,.5,r):0.)+clamp(log2(max(ar*2.2/sqrt(N),li*1.3/N)),0.,5.);float cs=max(length(fc)-uCAs,0.)/max(1.-uCAs,.05);
  for(int i=0;i<uCount;i++){float k=(float(i)+j)/N,w=k*2.-1.;vec3 sw=uCA!=0.?max(vec3(1.-abs(w-.62)*1.75,1.-abs(w)*1.75,1.-abs(w+.62)*1.75),0.):vec3(1.);float a=float(i)*2.39996+j*6.283,q=sqrt((float(i)+.5)/N);vec2 d=vec2(cos(a),sin(a))*q;
   vec2 s=base;s+=n*w*uCA*.05*cs*cs*(uCAs>0.?1.:1.);
   if(uZoom>0.)s=base*(1.-uZoom*.32*k*smoothstep(.0,.35,r));
   vec2 e=d*(uSoft*r2*.022+uDiff*.011);if(uAst!=0.){float z=dot(d,normalize(vec2(1.,.0)));e+=(uAst>0.?tx:dir)*(k*2.-1.)*abs(uAst)*r2*.05;}
   if(uComa>0.){float q2=fract(float(i)*.618+j);float R=q2*uComa*r2*.075;e-=dir*(R*2.+R*cos(a*2.))*.9;e+=tx*R*sin(a*2.);float wt=1.1-q2;sw*=wt;}
   s+=e/uN*1.;vec2 z=s/uOver*.5+.5;vec4 c=textureLod(uA,z,max(lod,ml));col+=c.rgb*sw;tw+=sw;alpha+=c.a/N;}
  col/=tw;}
 else{vec2 z=src/uOver*.5+.5;if(uKal>0.)z=1.-abs(1.-mod(z,2.));vec4 c;if(lod>.6){c=vec4(0);float j=h21(gl_FragCoord.xy)*6.283;for(int i=0;i<20;i++){float a=float(i)*2.39996+j,q=sqrt((float(i)+.5)/20.);c+=textureLod(uA,z+vec2(cos(a),sin(a))*q*exp2(lod)*1.7/vec2(textureSize(uA,0)),max(lod-.55,0.));}c/=20.;}else c=textureLod(uA,z,0.);col=c.rgb;alpha=c.a;}
 vec2 z=src/uOver*.5+.5;if(uKal<=0.&&(any(lessThan(z,vec2(0)))||any(greaterThan(z,vec2(1))))){col=vec3(0);}
 if(hz>0.)col=mix(col,col*.8+vec3(.03),hz);
 if(uWat.w>0.){vec3 amb=min(textureLod(uPyr,vec2(.5,.55),7.).rgb,vec3(2.));float la=lum(amb)+.02;float dep=clamp((uWat.x-n0.y)*.5,0.,1.);vec3 ab=exp(-min(alpha,60.)*vec3(.34,.075,.09)*uWat.y);vec3 wc=vec3(.09,.36,.36)*la*(1.05-.75*dep);float ray=pow(vn(vec2(p.x*5.-p.y*1.8+t*.25,t*.45)),3.)*pow(vn(vec2(p.x*13.-p.y*4.-t*.3,t*.3+4.)),1.)*1.7*(1.-dep);wc*=.75+ray;float pt=0.;{vec2 g=mat2(.9,.43,-.43,.9)*p*11.+vec2(t*.2,-t*.3)+.5*vec2(vn(p*3.+t*.2),vn(p*3.+7.)),id=floor(g);vec2 h=h22(id);pt=step(.8,h21(id+2.))*smoothstep(.02+.1*h21(id+8.),.0,length(g-id-.12-.76*h))*(.3+.7*h.x);}vec3 uw=col*ab*vec3(.75,1.,1.)+wc*(1.-ab)+wc*.18+pt*la*.5;col=mix(col,uw,under);float m2=smoothstep(.35,1.,men);col=mix(col,col*vec3(.32,.45,.46),m2*.75);col+=la*pow(men,14.)*1.5*(.35+.65*vn(vec2(n0.x*14.,t*2.)));}
 if(uSpl.w>0.&&sp.x>0.){vec3 li=min(textureLod(uPyr,uv,6.).rgb,vec3(2.))*.7+min(textureLod(uPyr,vec2(.5,.6),8.).rgb,vec3(2.))*.5+.02;vec2 gd=vec2(dFdx(sTh),dFdy(sTh))*vec2(textureSize(uA,0)).y*.02;float spc=smoothstep(.12,.5,dot(-gd,normalize(vec2(-.5,.8))))*smoothstep(1.4,.4,length(gd));float nn=fbm(p*22.);
  if(uSpl.x<1.5){vec3 mc=vec3(.2,.115,.06)*li*(.45+.8*nn+.25*sTh);col=mix(col,mc+spc*li*.12,sp.x*.97);}
  else if(uSpl.x<2.5){vec3 bc=vec3(.32,.006,.008)*li*(1.1-.55*sTh);vec3 thin=col*vec3(.75,.03,.03);col=mix(col,mix(thin,bc,smoothstep(.0,.55,sTh)),sp.x)+sp.x*spc*li*.55;}
  else{vec3 sc=vec3(.86,.92,1.)*li*(1.15+.35*sTh)*(.8+.35*nn);col=mix(col,sc,sp.x*mix(.95,.6,sp.y))+sp.x*spc*li*.2;}}
 if(uEmb>0.){for(int i=0;i<18;i++){float fi=float(i);if(fi>=uEmb*18.)break;float T=4.5+3.*h11(fi),x=t/T+h11(fi+3.),cy=floor(x),ph=fract(x);vec2 c=(h22(vec2(fi,cy))*2.-1.)*a2;float R=.008+.02*pow(h11(fi+cy*3.),2.);vec2 q=p-c;float d=length(q)/R*(1.+.4*vn(vec2(atan(q.y,q.x)*2.,fi)));float hot=pow(1.-ph,3.);col=mix(col,col*.12,smoothstep(1.3,.8,d)*smoothstep(0.,.1,ph)*smoothstep(1.,.8,ph));add+=vec3(5.,1.25,.18)*hot*(exp(-d*d*1.4)*1.6+.16*exp(-d*.55));}}
 o=vec4(max(col+add,0.),alpha);}`, SH.hash);

// ---- glow and flares ----
SH.down = FS(`uniform sampler2D uA;uniform float uTh;uniform int uFirst;void main(){vec2 p=1./vec2(textureSize(uA,0));vec3 c=vec3(0);
 #define T(x,y) textureLod(uA,uv+vec2(x,y)*p,0.).rgb
 c+=T(0.,0.)*.125;c+=(T(-1.,-1.)+T(1.,-1.)+T(-1.,1.)+T(1.,1.))*.125;c+=(T(-2.,0.)+T(2.,0.)+T(0.,-2.)+T(0.,2.))*.0625;c+=(T(-2.,-2.)+T(2.,-2.)+T(-2.,2.)+T(2.,2.))*.03125;
 if(uFirst==1&&uTh>=0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uTh,uTh*2.+.01,l);}o=vec4(min(max(c,0.),vec3(2500.)),1.);}`);
SH.up = FS(`uniform sampler2D uA,uB;uniform vec3 uTintA;uniform float uKb,uRad;void main(){vec2 p=uRad/vec2(textureSize(uB,0));vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=textureLod(uB,uv+vec2(x,y)*p,0.).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.;o=vec4(textureLod(uA,uv,0.).rgb*uTintA+c*uKb,1.);}`);
SH.bright = FS(`uniform sampler2D uA;uniform float uTh;void main(){vec3 c=textureLod(uA,uv,0.).rgb;float l=max(c.r,max(c.g,c.b));o=vec4(min(c*max(0.,l-uTh)/max(l,1e-3),vec3(70.)),1.);}`);
SH.streak = FS(`uniform sampler2D uA;uniform vec2 uD;uniform float uAtt,uStep;void main(){vec2 px=1./vec2(textureSize(uA,0));vec3 c=vec3(0);float w=0.;for(int i=0;i<4;i++){float k=pow(uAtt,uStep*float(i));c+=textureLod(uA,uv+uD*px*uStep*float(i),0.).rgb*k;w+=k;}o=vec4(c/w*1.0,1.);}`);
SH.add = FS(`uniform sampler2D uA;uniform vec3 uTintA;void main(){o=vec4(texture(uA,uv).rgb*uTintA,1.);}`);
SH.bkBlur = FS(`uniform sampler2D uA;uniform float uSz,uAsp;void main(){vec3 c=vec3(0),w=vec3(1e-4);for(int i=0;i<40;i++){float r=sqrt((float(i)+.5)/40.),a=float(i)*2.39996;vec2 d=vec2(cos(a),sin(a))*r;vec3 m=bk(d,vec2(0),.12,0.);c+=min(textureLod(uA,uv+d*uSz*vec2(1.,uAsp),0.).rgb,60.)*m;w+=m;}o=vec4(c/w,1.);}`, SH.bokeh);
SH.ghost = FS(`uniform sampler2D uA;uniform float uAsp;uniform vec3 uGT;void main(){vec3 T[8]=vec3[8](vec3(1.,.8,.4),vec3(1.,1.,.6),vec3(.8,.8,1.),vec3(.5,1.,.4),vec3(.5,.8,1.),vec3(.9,1.,.8),vec3(1.,.8,.4),vec3(.9,.7,.7));float P[8]=float[8](-.45,-.8,-1.35,-2.1,-3.2,1.55,2.3,3.6);
 vec3 c=vec3(0);vec2 q=uv-.5;for(int i=0;i<8;i++){vec2 s=q*P[i]+.5;vec2 e=smoothstep(vec2(.5),vec2(.34),abs(s-.5));c+=textureLod(uA,s,0.).rgb*T[i]*e.x*e.y*(i<5?1.:.45);}
 vec2 d=normalize(q*vec2(uAsp,1.)+1e-5)/vec2(uAsp,1.);for(int k=0;k<3;k++){vec2 s=-q+.5+d*(.42+.012*float(k-1));vec2 e=smoothstep(vec2(.5),vec2(.4),abs(s-.5));c[k]+=textureLod(uA,s,0.)[k]*.8*e.x*e.y;}o=vec4(c*uGT,1.);}`);
// per-light flare elements, one quad each
SH.flVS = `#version 300 es
precision highp float;layout(location=0) in vec2 aQ;layout(location=1) in vec4 aL;layout(location=2) in vec4 aK;layout(location=3) in vec4 aC;layout(location=4) in vec4 aX;uniform sampler2D uS;uniform float uAsp;out vec2 p,L;flat out vec4 X;out vec3 col;flat out float kind,ax;
void main(){ // aL: light on screen xy, on render xy   aK: depth, kind, position, size   aC: colour, extra
 vec2 q=aL.zw*.5+.5;float vis=0.;for(int i=0;i<9;i++){vec2 o=vec2(i%3-1,i/3-1)*.0028;vec2 z=q+o;vis+=(any(lessThan(z,vec2(.002)))||any(greaterThan(z,vec2(.998))))?1.:step(aK.x*.98-.35,textureLod(uS,z,0.).a);}vis/=9.;
 float off=max(abs(aL.x),abs(aL.y));vis*=smoothstep(1.7,1.,off);col=aC.rgb*vis;kind=aK.y;ax=aC.a;p=aQ*1.1;L=aL.xy;X=aX;vec2 c=aL.xy*aK.z;vec2 s=aK.w*(uAsp>1.?vec2(1./uAsp,1.):vec2(1.,uAsp));gl_Position=vis>0.?vec4(c+aQ*1.1*s,0.,1.):vec4(2.,2.,2.,1.);}`;
SH.flFS = `#version 300 es
precision highp float;in vec2 p,L;in vec3 col;flat in float kind,ax;flat in vec4 X;out vec4 o;uniform float uAsp;
${SH.hash}${SH.bokeh}
vec3 spec(float x){return max(vec3(1.-abs(x-.2)*3.,1.-abs(x-.5)*3.2,1.-abs(x-.8)*3.),0.)*1.4;}
void main(){float r=length(p),a=atan(p.y,p.x);vec3 c=vec3(0);int k=int(kind+.5);
 if(k==0){for(int i=0;i<3;i++){vec2 q=p*(1.+.035*float(i-1));float m=bk1(q,L*.8,.035);float e=length(q);c[i]=m*(.28+.9*pow(min(e,1.),5.)*ax+.25*(1.-ax));}}
 if(k==6){vec2 ld=L*(uAsp>1.?vec2(uAsp,1.):vec2(1.,1./uAsp));for(int i=0;i<3;i++){float t=float(i-1);vec2 q=(p-ld*X.w*t)*(1.-X.z*t);float m=bk1(q,vec2(0),.03);float d=length((p*ax-ld*X.x))/max(X.y,1e-3);m*=1.-smoothstep(.97,1.03,d);float e=length(q);c[i]=m*(.72+.5*pow(min(e,1.),7.)+.05*sin(e*38.));}}
 if(k==1){float w=.075;float n=.55+.45*vn(vec2(a*22.,1.))+.35*vn(vec2(a*90.,4.));c=spec((r-.72)/w*.5+.5)*smoothstep(w*1.4,0.,abs(r-.74))*n;}
 if(k==2){vec2 g=p*13.+3.,f=fract(g)-.5;vec2 id=floor(g);float d=smoothstep(.2,.05,length(f));float s=mod(id.x+id.y,2.);c=mix(vec3(1.,.1,.05),vec3(.1,.8,.2),s*.6)*d*pow(max(1.-r,0.),1.6)*smoothstep(.06,.22,r);c+=.5*vec3(1.,.12,.06)*d*smoothstep(.02,.0,min(abs(p.x+p.y*.0),abs(p.y))-.03)*max(1.-r,0.);}
 if(k==3){float w=.11;vec2 dl=normalize(L+1e-5);float an=smoothstep(.55,1.,dot(normalize(p+1e-5),-dl*ax));c=spec((r-.8)/w*.5+.5)*smoothstep(w,0.,abs(r-.8))*an*.9;}
 if(k==4){c=vec3(exp(-r*r*7.));}
 if(k==5){float n=pow(vn(vec2(a*34.+L.x*30.,L.y*20.)),3.)*1.5+pow(vn(vec2(a*58.+L.x*60.,2.)),5.)*1.4;c=vec3(n*exp(-r*4.2))*smoothstep(1.,.5,r);}
 o=vec4(max(c,0.)*col,1.);}`;
SH.smear = FS(`uniform sampler2D uA;uniform float uTh;void main(){vec3 c=vec3(0);for(int i=0;i<96;i++){vec3 s=textureLod(uA,vec2(uv.x,(float(i)+.5)/96.),1.).rgb;float l=max(s.r,max(s.g,s.b));c+=s*smoothstep(uTh,uTh*2.5,l);}o=vec4(min(c/96.,vec3(40.)),1.);}`);
SH.trail = FS(`uniform sampler2D uA,uB;uniform float uKeep,uTh;void main(){vec3 c=texture(uA,uv).rgb,b=texture(uB,uv).rgb*uKeep;float l=max(c.r,max(c.g,c.b));o=vec4(max(b,min(c,vec3(14.))*smoothstep(uTh,uTh*2.,l)),1.);}`);
SH.meter = FS(`uniform sampler2D uA,uB;uniform vec4 uE;uniform float uAwbS;void main(){vec3 av=vec3(0);float s=0.,w=0.;for(int y=0;y<8;y++)for(int x=0;x<8;x++){vec2 q=(vec2(x,y)+.5)/8.;float k=1.3-length(q-.5);vec3 sm=textureLod(uA,q,0.).rgb;av+=sm/(.4+lum(sm))*k;s+=log2(max(lum(sm),1e-4))*k;w+=k;}float t=log2(.2)-s/w;t=clamp(t,uE.x,uE.y);float b=texelFetch(uB,ivec2(0),0).r;if(uE.w>.5||!(b>-20.&&b<20.))b=t;float d=t-b;b+=sign(d)*min(abs(d),uE.z);vec3 wt=clamp(log2(max(lum(av),1e-3)/max(av,vec3(1e-3))),-1.5,1.5),wb=texelFetch(uB,ivec2(0),0).gba;if(uE.w>.5)wb=wt;vec3 dw=wt-wb;wb+=sign(dw)*min(abs(dw),vec3(uAwbS));o=vec4(b,wb);}`, SH.hash);

// ---- convolution bloom by FFT ----
SH.fftIn = FS(`uniform sampler2D uA;uniform vec2 uSize;uniform float uTh,uBoost;void main(){vec2 q=gl_FragCoord.xy/uSize;o=vec4(0);if(q.x<1.&&q.y<1.){vec3 c=vec3(0);vec2 h=.25/uSize;for(int i=0;i<4;i++){vec3 s=textureLod(uA,q+(vec2(i&1,i>>1)*2.-1.)*h,0.).rgb;c+=s*.25;}float l=max(c.r,max(c.g,c.b));if(uTh>0.)c*=smoothstep(uTh,uTh*2.+.01,l);c=min(c*(1.+uBoost*l),vec3(2500.));o=vec4(c.rg,c.b,0.);}}`);
SH.fft = FS(`uniform sampler2D uA;uniform float uP,uNn,uSign;uniform int uV;vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
void main(){ivec2 f=ivec2(gl_FragCoord.xy);float i=float(uV==0?f.x:f.y);float e=floor(i/uP)*(uP*.5)+mod(i,uP*.5);int a=int(e+.5),b=int(e+uNn*.5+.5);vec4 A=uV==0?texelFetch(uA,ivec2(a,f.y),0):texelFetch(uA,ivec2(f.x,a),0),B=uV==0?texelFetch(uA,ivec2(b,f.y),0):texelFetch(uA,ivec2(f.x,b),0);float t=uSign*6.28318530718*(i/uP);vec2 w=vec2(cos(t),sin(t));o=vec4(A.xy+cm(w,B.xy),A.zw+cm(w,B.zw));}`);
SH.fftMul = FS(`uniform sampler2D uA,uK;uniform float uNorm;void main(){ivec2 s=textureSize(uA,0),f=ivec2(gl_FragCoord.xy),g=(s-f)%s;vec4 z=texelFetch(uA,f,0),y=texelFetch(uA,g,0);vec3 k=texelFetch(uK,f,0).rgb*uNorm;vec2 c=vec2(y.x,-y.y);vec2 R=(z.xy+c)*.5,d=(z.xy-c)*.5;R*=k.r;d*=k.g;o=vec4(R+d,z.zw*k.b);}`);

// ---- the sensor, the film and the final picture ----
SH.final = FS(`uniform sampler2D uImg,uRaw,uBloom,uP1,uP2,uP4,uP5,uConv,uFlare,uStreakT,uSmearT,uTrailT,uExp,uDirtT,uV;
uniform vec2 uRes,uOver,uN,uConvS;uniform float uT,uAsp,uFrame,uWipe,uSat,uBase;uniform vec3 uSunS;
uniform float uBloomK,uConvK,uDirtK,uFlareK,uStreakK,uHal,uMist,uMistB,uVeil,uPurp,uSmearK,uTrailK,uLeak;
uniform vec4 uVig,uVigC;uniform float uCos4,uCircle,uCircS,uAuto,uManual,uSharp,uGrain,uGrainS,uGrainC,uNoiseK,uHot,uLocH,uLocS,uGND,uGNDp,uBand,uBandF,uFilm,uBars,uPeak,uLayers,uBayer,uHeld,uAwb;uniform vec3 uWB;uniform vec3 uFilt;
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;v=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
vec3 toS(vec3 c){return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
vec3 tone(vec3 c){c=aces(c*1.35*uBase);float l=lum(c);c=max(mix(vec3(l),c,uSat),0.);return toS(c);}
float gr(vec2 p,float s){vec2 q=p/s;return vn(q+fract(uFrame*vec2(.754,.569))*91.)+vn(q*1.7+fract(uFrame*vec2(.31,.87))*57.)-1.;}
void main(){vec2 n=uv*2.-1.;vec2 a2=vec2(uAsp,1.)*(uAsp>1.?1./uAsp:1.);vec2 p=n*a2;float r=length(n*uN);vec2 q=uv;float fade=1.;
 if(uFilm>0.){float fr=floor(uT*18.);q+=(vec2(h11(fr),h11(fr+7.))-.5)*.006*uFilm;fade=1.+(h11(fr+3.)-.5)*.16*uFilm;}
 vec4 im=textureLod(uImg,q,0.);vec3 c=im.rgb;float exv=uAuto>0.?exp2(texelFetch(uExp,ivec2(0),0).r*uAuto):1.;
 if(uSharp>0.){vec2 x=1./uRes;vec3 b=(textureLod(uImg,q+vec2(x.x,0),0.).rgb+textureLod(uImg,q-vec2(x.x,0),0.).rgb+textureLod(uImg,q+vec2(0,x.y),0.).rgb+textureLod(uImg,q-vec2(0,x.y),0.).rgb)*.25;vec3 d=c/(1.+c)-b/(1.+b);vec3 t=clamp(c/(1.+c)+d*uSharp*1.6,0.,.996);c=t/(1.-t);}
 if(uBayer>0.){float s=max(1.,uRes.y/420.);vec2 g=floor(gl_FragCoord.xy/s);vec2 z=(g+.5)*s/uRes;vec3 m=vec3(0);vec3 w=vec3(1e-3);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 h=g+vec2(x,y);vec3 k=mod(h.x+h.y,2.)<.5?vec3(0,1,0):(mod(h.y,2.)<.5?vec3(1,0,0):vec3(0,0,1));m+=k*textureLod(uImg,z+vec2(x,y)*s/uRes,0.).rgb;w+=k;}c=mix(c,m/w,uBayer);}
 vec3 b1=textureLod(uP1,q,0.).rgb,b2=textureLod(uP2,q,0.).rgb,b4=textureLod(uP4,q,0.).rgb,b5=textureLod(uP5,q,0.).rgb;
 if(uPurp>0.){vec3 b0=textureLod(uP1,q,0.).rgb*.75+b2*.25;float k=clamp((lum(b0)-lum(c)*1.25)*.6,0.,1.4)*smoothstep(.0,.25,lum(b0));c+=k*vec3(.55,.08,1.)*uPurp*.9;}
 if(uTrailK>0.)c+=textureLod(uTrailT,q,0.).rgb*uTrailK;
 if(uHal>0.){vec3 h=b2*.6+textureLod(uP1,q,0.).rgb*.4+b4*.25;float l=max(max(h.r,h.g),h.b);c+=h*vec3(1.,.24,.05)*smoothstep(.25,1.6,l)*uHal*.85;}
 if(uMist>0.){vec3 h=b1*.12+b2*.26+b4*.34+b5*.28;c=mix(c,h*1.08,uMist*.55)+b5*uMist*uMistB*.35;}
 vec3 gl=vec3(0);if(uBloomK>0.)gl+=texture(uBloom,q).rgb*uBloomK;
 if(uConvK>0.)gl+=max(texture(uConv,q*uConvS).rgb,0.)*uConvK;
 c+=gl;vec3 fl=vec3(0);if(uFlareK>0.)fl+=texture(uFlare,q).rgb*uFlareK;if(uStreakK>0.)fl+=texture(uStreakT,q).rgb*uStreakK;c+=fl;
 if(uDirtK>0.){vec3 d=texture(uDirtT,uAsp>1.?vec2(uv.x,(uv.y-.5)/uAsp+.5):vec2((uv.x-.5)*uAsp+.5,uv.y)).rgb;c+=d*(b2*.25+b4*.5+b5*.6+fl*.8+gl*.6)*uDirtK;}
 if(uVeil>0.){vec3 v=min(b5,1.4)*.32+.2*min(textureLod(uP5,vec2(.5),0.).rgb,1.);vec3 s=uSunS.z*vec3(1.,.62,.36)*exp(-length((n-uSunS.xy)*a2)*1.5)*.7;c=c*(1.-.25*uVeil)+uVeil*(v*.55+s*.6);}
 if(uSmearK>0.)c+=texture(uSmearT,vec2(q.x,.5)).rgb*uSmearK*vec3(1.,.86,1.12);
 if(uLeak>0.){float t=uT*.14;float k=smoothstep(1.1,-.5,length((p-vec2(-1.15,.15+.3*sin(t)))*vec2(1.,.55))/(.75+.35*uLeak));float k2=smoothstep(.75,0.,length((p-vec2(1.05,-.7+.2*cos(t*1.3)))*vec2(1.1,.8)));float nn=.7+.6*fbm(p*1.6+t);c+=uLeak*(vec3(1.5,.32,.06)*k*k*nn+vec3(1.1,.12,.2)*k2*k2*nn*.8+vec3(1.,.75,.35)*pow(k,5.)*1.2)*.9/uBase;}
 // vignettes
 if(uCos4>0.){float th=r*uCos4;float cs=1./sqrt(1.+th*th);c*=cs*cs*cs*cs;}
 if(uVig.x>0.){float v=length(n*uN*vec2(uVig.w,1.)/uVig.y);v=smoothstep(1.-uVig.z,1.+uVig.z*.6,v+.18);c=mix(c,uVigC.rgb,v*uVig.x);}
 if(uGND>0.){float k=smoothstep(-.35,.35,n.y-uGNDp);c*=exp2(-uGND*k);}
 c*=uFilt;c*=uWB;if(uAwb>0.)c*=exp2(texelFetch(uExp,ivec2(0),0).gba*uAwb);c*=exv*uManual*fade;
 if(uLocH<1.||uLocS<1.){vec3 bb=b4*.65+b5*.35;float bl=log2(max(lum(bb)*exv*uManual,1e-4)/.18);float k=bl>0.?uLocH:uLocS;c*=exp2(bl*(k-1.));}
 if(uBand>0.){float k=.5+.5*sin(n.y*uBandF*3.14159+uT*7.);c*=1.-uBand*.8*smoothstep(.2,.8,k);}
 if(uNoiseK>0.){float s=max(1.,uRes.y/700.);vec2 g=floor(gl_FragCoord.xy/s)+floor(mod(uFrame,61.))*vec2(17.,31.);vec3 h=vec3(h21(g),h21(g+71.),h21(g+139.))-.5;float l=h21(g+211.)-.5;vec3 e=sqrt(max(c,0.)+.012*uNoiseK);c+=(h*.75+l*.9)*e*uNoiseK*.2;c=max(c,0.);float rb=(vn(vec2(floor(gl_FragCoord.y/s)*.7,floor(uFrame)))-.5)*.012*uNoiseK;c=max(c+rb,0.);}
 if(uHot>0.){float s=max(1.,uRes.y/700.);vec2 g=floor(gl_FragCoord.xy/s);float h=h21(g+3.);if(h>1.-.0012*uHot){vec3 k=vec3(h21(g+5.),h21(g+6.),h21(g+7.));c+=pow(k,vec3(4.))*3.+.2*k;}}
 vec3 s=tone(c);
 if(uGrain>0.){float g=gr(gl_FragCoord.xy,uGrainS*max(1.,uRes.y/900.));vec3 g3=mix(vec3(g),vec3(g,gr(gl_FragCoord.yx+33.,uGrainS*max(1.,uRes.y/900.)),gr(gl_FragCoord.xy+99.,uGrainS*max(1.,uRes.y/900.))),uGrainC);float l=lum(s);s+=g3*uGrain*.22*(.25+.95*(1.-pow(abs(l*2.-.9),2.)*.8));}
 if(uFilm>0.){float fr=floor(uT*18.);float x=h11(fr*1.7);float ln=smoothstep(1.5,.0,abs(uv.x-x)*uRes.x)*step(.55,h11(fr+11.));float x2=.23+.01*sin(uT*.6);ln+=.5*smoothstep(1.2,0.,abs(uv.x-x2)*uRes.x)*step(.3,h11(floor(uT*3.)));s=mix(s,vec3(.92,.88,.78),ln*.5*uFilm);for(int i=0;i<4;i++){vec2 z=vec2(h11(fr+float(i)*3.1),h11(fr*1.3+float(i)*5.7))*2.-1.;float R=.004+.018*pow(h11(fr+float(i)),3.);float d=length((n-z)*a2*vec2(1.,.6+h11(float(i)+fr)))+.006*vn(p*90.);s=mix(s,vec3(.04,.03,.02),smoothstep(R,R*.6,d)*uFilm*step(.4,h11(fr*2.+float(i))));}s=mix(s,vec3(lum(s))*vec3(1.05,.96,.82),.25*uFilm);}
 if(uPeak>0.||uLayers>0.){float d=im.a,k=cocAt(d,n*uN);if(uPeak>0.){vec2 x=1.5/uRes;float e=length(vec2(lum(tone(textureLod(uImg,q+vec2(x.x,0),0.).rgb))-lum(tone(textureLod(uImg,q-vec2(x.x,0),0.).rgb)),lum(tone(textureLod(uImg,q+vec2(0,x.y),0.).rgb))-lum(tone(textureLod(uImg,q-vec2(0,x.y),0.).rgb))));s=mix(s,vec3(1.,.08,.1),smoothstep(.05,.13,e)*smoothstep(1.8,.6,abs(k))*uPeak);}
  if(uLayers>0.){vec3 l=k<0.?vec3(.1,.85,.25):vec3(.12,.35,1.);float m=smoothstep(.6,uMaxC*.35,abs(k));s=mix(s,vec3(lum(s))*.35+l*m*.75*(.45+.55*lum(s)+.2),uLayers);}}
 if(uCircle>0.){float d=length(p*1.0)/uCircle;float e=smoothstep(1.,1.-uCircS,d);s*=e;s+=vec3(.25,.18,.4)*.12*smoothstep(.03,0.,abs(d-1.+uCircS*.4));}
 if(uBars>0.){float target=uBars,h=uAsp/target;if(h<1.){s*=step(abs(n.y),h);}else{s*=step(abs(n.x),1./h);}}
 if(uv.x<uWipe){vec3 k=textureLod(uRaw,n/uOver*.5+.5,0.).rgb;s=tone(k);}
 s+=(h21(gl_FragCoord.xy+uFrame)-.5)/255.;o=vec4(s,1.);}`, SH.hash + SH.coc);

SH.look = FS(`uniform sampler2D uPic,uImg,uPrev,uHold,uDblT,uV2,uP2,uP4;
uniform vec2 uRes,uOver;uniform float uAsp,uT,uFrame,uWipe;
uniform vec4 uNV,uTherm,uIR,uScope,uVhs,uCctv,uDrone,uStock,uDbl,uFalse,uZeb;
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 srgb(vec3 c){c=max(c,0.);return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec3 yiq(vec3 c){return vec3(dot(c,vec3(.299,.587,.114)),dot(c,vec3(.596,-.274,-.322)),dot(c,vec3(.211,-.523,.312)));}
vec3 rgb(vec3 c){return vec3(c.x+.956*c.y+.621*c.z,c.x-.272*c.y-.647*c.z,c.x-1.106*c.y+1.703*c.z);}
vec3 iron(float t){t=clamp(t,0.,1.);return clamp(vec3(smoothstep(.12,.62,t),smoothstep(.45,.95,t),.55*smoothstep(0.,.22,t)*smoothstep(.62,.3,t)+smoothstep(.85,1.,t)),0.,1.);}
vec3 rain(float t){t=clamp(t,0.,1.);return clamp(vec3(smoothstep(.45,.7,t),smoothstep(.12,.42,t)-smoothstep(.72,.95,t)*.95,smoothstep(0.,.15,t)*(1.-smoothstep(.35,.55,t))+smoothstep(.92,1.,t)*.9)+.03,0.,1.);}
float ovl(float a,float b){return a<.5?2.*a*b:1.-2.*(1.-a)*(1.-b);}
void main(){vec2 n=uv*2.-1.,a2=vec2(uAsp,1.)*(uAsp>1.?1./uAsp:1.),p=n*a2,q=uv;float t=uT;
 if(uv.x<uWipe){o=vec4(textureLod(uPic,uv,0.).rgb,1.);return;}
 float H=uRes.y;vec3 s;float lost=0.;
 if(uDrone.w>0.){ // digital video over a weak radio link
  float sig=1.-uDrone.x,puls=smoothstep(.35,.9,vn(vec2(t*1.7,3.)))*.75+.25;float bad=clamp(sig*puls*1.5,0.,1.);float tk=floor(t*11.);vec2 G=uAsp>1.?vec2(floor(22.*uAsp),22.):vec2(22.,floor(22./uAsp));vec2 id=floor(uv*G);
  float row=h21(vec2(id.y,tk));if(row<bad*.33)q.x+=(h21(vec2(id.y,tk+5.))-.5)*.22;float run=h21(vec2(floor(id.x/(2.+5.*h11(id.y+tk))),id.y+tk*3.));if(run<bad*.42){lost=1.;q=(floor((uv+(h22(id*.37+tk)-.5)*.16)*G)+.5+(fract(uv*G)-.5)*step(.5,h21(id+tk)))/G;}
  q.x+=.002*sin(uv.y*300.+t*40.)*bad;s=lost>.5?textureLod(uHold,q,1.).rgb:textureLod(uPic,q,0.).rgb;if(run<bad*.16)s=mix(s,vec3(h21(id+tk),h21(id+tk+3.),h21(id+tk+7.))*vec3(.4,.9,.5),.7);if(bad>.78)s=mix(s,vec3(h21(gl_FragCoord.xy+uFrame)),(bad-.78)*3.);s=mix(s,vec3(dot(s,vec3(.3,.6,.1)))*vec3(.95,1.03,1.),.35);}
 else if(uVhs.w>0.){ // tape
  float ln=floor(uv.y*240.),tk=floor(t*30.);float bar=fract(t*.11)*1.5-.25,bd=exp(-pow((uv.y-bar)/.045,2.))*uVhs.y,hs=smoothstep(.035,.0,uv.y);float jit=(h21(vec2(ln,tk))-.5)*(.0022+.03*bd+.05*hs)+.0035*sin(uv.y*7.+t*2.)*uVhs.x+bd*.035*sin(uv.y*90.+t*30.)+hs*.06;q.x+=jit;
  float odd=mod(floor(uv.y*480.),2.);vec2 px=vec2(1./320.,0.);float Y=0.;vec2 C=vec2(0);for(int i=-2;i<=2;i++){vec3 k=odd>.5?textureLod(uHold,q+px*float(i)*.6*uVhs.x,0.).rgb:textureLod(uPic,q+px*float(i)*.6*uVhs.x,0.).rgb;Y+=yiq(k).x*(i==0?.36:abs(i)==1?.22:.1);}for(int i=0;i<9;i++)C+=yiq(textureLod(uPic,q+px*(float(i)-1.5)*2.4*uVhs.x+vec2(0.,.003),1.).rgb).yz/9.;
  vec3 pr=textureLod(uPic,q-px*3.,0.).rgb;Y+=(Y-yiq(pr).x)*.35*uVhs.x;s=rgb(vec3(Y*.93+.045,C*1.25));float ns=h21(vec2(floor(gl_FragCoord.x/2.),ln)+uFrame);s+=(ns-.5)*.09*uVhs.x;float dr=step(1.-(.05+.5*bd+.4*hs),h21(vec2(ln,tk+9.)))*step(.45,vn(vec2(uv.x*26.+h21(vec2(ln,tk))*99.,ln)));s=mix(s,vec3(.9),dr*(bd+hs*.8+.0*uVhs.x));s*=.94+.06*sin(uv.y*480.*3.14159);}
 else if(uCctv.w>0.){ // cheap recorder: low frame rate, 8-pixel blocks, coarse colour
  float W=mix(560.,190.,uCctv.x);vec2 R=uAsp>1.?vec2(W,W/uAsp):vec2(W*uAsp,W);R=floor(R/8.)*8.;vec2 g=floor(uv*R)+.5,bl=(floor(uv*R/8.)+.5)*8.;float lodB=log2(uRes.x/R.x*8.);vec3 k=textureLod(uHold,g/R,max(log2(uRes.x/R.x),0.)).rgb,m=textureLod(uHold,bl/R,lodB).rgb;float bsz=mix(.03,.3,uCctv.x);vec3 y=yiq(k),ym=yiq(m);vec2 f=(fract(uv*R/8.)*8.);float d=y.x-ym.x;float Q=bsz*(.35+.65*h21(bl));d=sign(d)*floor(abs(d)/Q+.42)*Q;d+=.25*Q*cos(f.x*.785)*step(.6,h21(bl+3.))*step(.02,abs(y.x-ym.x));s=rgb(vec3(floor(ym.x*28.+.5)/28.+d,floor(ym.yz*18.+.5)/18.));s=mix(s,vec3(dot(s,vec3(.3,.59,.11)))*vec3(.93,1.02,.97),uCctv.y);s=(s-.5)*1.08+.52;}
 else s=textureLod(uPic,q,0.).rgb;
 vec3 hdr=textureLod(uImg,q,0.).rgb;float dep=textureLod(uImg,q,0.).a;vec2 vq=clamp((n/uOver)*.5+.5,0.,1.);
 if(uDbl.w>0.){vec3 b=textureLod(uDblT,uv,0.).rgb;vec3 A=lin(s),Bq=lin(b);vec3 e=A*(2.*(1.-uDbl.x))+Bq*(2.*uDbl.x);float la=lum(A);e=mix(e,1.-(1.-A)*(1.-Bq*(1.-smoothstep(.12,.7,la)*uDbl.y)),.55);s=srgb(clamp(e*.86,0.,1.));}
 if(uIR.w>0.){float leaf=textureLod(uV2,vq,0.).w,sky=smoothstep(700.,850.,dep);vec3 h=hdr*uIR.x;float base=dot(h,vec3(.62,.3,.08));float m=base*mix(1.,.26,sky);m=mix(m,base*2.3+.12,leaf);float gl0=dot(textureLod(uP2,q,0.).rgb,vec3(.33))*.16;m+=gl0;m=1.-exp(-m*1.15);m=smoothstep(.0,1.,pow(m,.85));vec3 mono=vec3(m)*vec3(1.,.985,.95);vec3 fc=vec3(h.g*.95,h.b*1.0,h.b*1.15)*mix(1.,.5,sky);fc=mix(fc,vec3(1.25,.12,.32)*(base*2.4+.1),leaf);fc=srgb(1.-exp(-fc*1.3));s=mix(mono,fc,uIR.y);s+=(h21(gl_FragCoord.xy+uFrame)-.5)*.05;}
 if(uNV.w>0.){vec3 g2=textureLod(uP2,q,0.).rgb,g4=textureLod(uP4,q,0.).rgb;float x=dot(hdr,vec3(.5,.4,.1))+dot(min(g2,8.),vec3(.12))+dot(min(g4,4.),vec3(.1));x*=uNV.x;float y=1.-exp(-pow(x,.72)*1.25);float nz=(h21(floor(gl_FragCoord.xy/max(1.,H/620.))+uFrame*1.7)-.5);y+=nz*.30*uNV.z*(1.1-y*.7);float sc=h21(floor(gl_FragCoord.xy/max(2.,H/330.))+floor(uFrame)*7.);y+=step(1.-.0011*uNV.z,sc)*.8;vec2 hx=gl_FragCoord.xy/max(H/170.,3.);float hc=abs(sin(hx.x*1.05))*abs(sin(hx.x*.52+hx.y*.91))*abs(sin(hx.x*.52-hx.y*.91));y*=.93+.12*hc;float R=length(p)/1.0;y*=smoothstep(1.02,.90,R)*(1.-.35*R*R);vec3 gn=vec3(.16,.95,.28)*y+vec3(.55,.4,.5)*pow(max(y,0.),4.),wh=vec3(.62,.86,1.)*y+.25*pow(max(y,0.),4.);s=mix(gn,wh,step(.5,uNV.y));}
 if(uTherm.w>0.){vec2 G=uAsp>1.?vec2(400.,400./uAsp):vec2(400.*uAsp,400.);vec2 z=(floor(vq*G)+.5)/G;float h=textureLod(uV2,z,0.).z*.5;for(int i=0;i<4;i++)h+=textureLod(uV2,z+(vec2(i&1,i>>1)-.5)*2.2/G,0.).z*.125;h+=(h21(floor(uv*G)+uFrame)-.5)*.022+(vn(vec2(uv.x*G.x*.9,9.))-.5)*.012;h=(h-.5)*uTherm.y+.5+(uTherm.x-.5);int pl=int(uTherm.z+.5);s=pl==1?iron(h):pl==2?vec3(clamp(h,0.,1.)):pl==3?vec3(1.-clamp(h,0.,1.)):rain(h);}
 if(uStock.w>0.){vec3 c=s;float l=lum(c);int k=int(uStock.x+.5);vec3 b=c;
  if(k==1){vec3 g=vec3(ovl(c.r,l),ovl(c.g,l),ovl(c.b,l));b=mix(mix(c,vec3(l),.55),g,.75);}
  if(k==2){b=vec3(smoothstep(-.02,.95,c.r),smoothstep(.0,.9,c.g),.16+.62*c.b);b=mix(b,b*vec3(1.04,1.08,.8),.5);b.b+=.07*(1.-l);}
  if(k==3){b=pow(c,vec3(.92,.96,1.04))*vec3(1.03,.985,.9)+vec3(.045,.032,.028);b=mix(vec3(lum(b)),b,.86);}
  if(k==4){vec3 th=vec3(.0,.13,.16),hh=vec3(.16,.05,-.1);b=c+th*(1.-smoothstep(.0,.6,l))*.75+hh*smoothstep(.35,.95,l);b=(b-.5)*1.12+.48;}
  if(k==5){b=mix(vec3(l),c,1.55);b=smoothstep(-.02,1.,b);}
  if(k==6){float m=dot(c,vec3(.5,.38,.12));m=smoothstep(.02,.92,m);b=vec3(m)+(h21(gl_FragCoord.xy+uFrame)-.5)*.07;}
  s=mix(c,clamp(b,0.,1.),uStock.y);}
 if(uScope.w>0.){vec2 e=uScope.yz;float d=length(p);if(uScope.x<1.5){float R=.9;float m=smoothstep(R,R-.02,d);float sh=smoothstep(1.06,.74,length(p-e*1.25)/R)*smoothstep(1.4,.8,length(p+e*.6)/R);s*=m*sh;float px=1.6/min(uRes.x,uRes.y),w=px*1.1;float cx=min(abs(p.x),abs(p.y)),lg=max(abs(p.x),abs(p.y));float L=(1.-smoothstep(w*.6,w*1.4,cx))*step(.012,lg);L=max(L,(1.-smoothstep(.007,.007+px,cx))*step(.5,lg));for(int a=0;a<2;a++){float u=a==0?p.x:p.y,v=a==0?p.y:p.x;float g=abs(fract(u/.1+.5)-.5)*.1;L=max(L,(1.-smoothstep(w*.6,w*1.4,g))*step(abs(v),.018)*step(abs(u),.46)*step(.05,abs(u)));}s=mix(s,vec3(.0),L*m*.92);s+=vec3(.95,.06,.03)*(1.-smoothstep(.004,.007,d))*m;s+=vec3(.05,.055,.065)*smoothstep(.03,.0,abs(d-R-.012))*(.4+.6*smoothstep(-1.,1.,p.y));}
  else{float R=.72,o1=length(p-vec2(-.30,0.)),o2=length(p-vec2(.30,0.));float k=min(o1,o2);float m=smoothstep(R,R-.035,k);vec2 c=p.x<0.?vec2(-.30,0.):vec2(.30,0.);float sh=smoothstep(1.12,.72,length(p-c-e*.9)/R);s*=m*mix(1.,sh,.85);}}
 if(uFalse.w>0.){float l=lum(lin(s)),v=dot(s,vec3(.2126,.7152,.0722));vec3 f=vec3(v);if(v<.03)f=vec3(.42,.1,.6);else if(v<.10)f=vec3(.1,.28,.85);else if(v<.2)f=mix(vec3(v),vec3(.1,.5,.62),.35);else if(v>.36&&v<.44)f=vec3(.2,.72,.25);else if(v>.52&&v<.6)f=vec3(.95,.55,.65);else if(v>.93)f=vec3(.92,.08,.06);else if(v>.82)f=vec3(.96,.86,.15);s=mix(s,f,uFalse.x);}
 if(uZeb.w>0.){float v=max(s.r,max(s.g,s.b));float d=mod(gl_FragCoord.x+gl_FragCoord.y+uT*H*.05,max(H/64.,6.))/max(H/64.,6.);s=mix(s,vec3(step(.5,d)),step(uZeb.x,v)*.85);}
 o=vec4(clamp(s,0.,1.),1.);}`, SH.hash);
