/* Predator Engine · waterfalls: styles, noise and the sheet and particle shaders (water/falls_shaders.js, split out of water/ge_falls.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
const GF_STYLES = GE_FALL_STYLES;
const GF_NOISE = `
  float fh12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float fvn(vec2 p){ vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f); return mix(mix(fh12(i),fh12(i+vec2(1.,0.)),u.x),mix(fh12(i+vec2(0.,1.)),fh12(i+vec2(1.,1.)),u.x),u.y); }
  float ffbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*fvn(p); p=p*2.03+vec2(17.1,9.3); a*=.5; } return s; }
  float fwor(vec2 p){ vec2 i=floor(p), f=fract(p); float d=8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)), r=g+vec2(fh12(i+g),fh12(i+g+17.3))*.8+.1-f; d=min(d,dot(r,r)); } return sqrt(d); }`;
const GF_SHEET_VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aU; layout(location=3) in vec4 aF;
  uniform mat4 uVP; uniform float uTime; ${GE_BEND} ${GF_NOISE} out vec3 vW,vN; out vec4 vU,vF; out float vTau,vLay;
  void main(){ float lay=float(gl_InstanceID), d=aU.z, tau=sqrt(2.*(d+.05)/9.81), fy=(tau-uTime)*1.6;
    float w=fvn(vec2(aU.w*.18+lay*13.1,fy*.9))-.5, w2=fvn(vec2(aU.w*.6+3.+lay*5.,fy*2.3))-.5;
    vec3 p=aP+aN*((w*.8+w2*.35)*(.12+.045*d)*smoothstep(0.,1.5,d)+lay*(.35+.02*d));
    vW=p; vN=aN; vU=aU; vF=aF; vTau=tau; vLay=lay; gl_Position=uVP*vec4(geBend(p),1.); }`;
const GF_PART_VS = `#version 300 es
  precision highp float; layout(location=0) in vec2 aC; layout(location=1) in vec4 aR;
  uniform mat4 uVP; uniform float uTime,uMode,uEmitN,uSize,uStyle,uMistA,uMistS; uniform vec4 uEmit[24],uLip[24]; uniform vec3 uEye,uCR,uCU,uSunL; uniform vec2 uWind; ${GE_BEND}
  out vec2 vC,vS; out float vA; out vec3 vW;
  void main(){ float r1=fract(aR.x*97.13), r2=fract(aR.y*57.31), r3=fract(aR.w*13.7), r4=fract(aR.z*29.3); int ei=int(min(aR.x*uEmitN,uEmitN-1.));
    vec4 e=uMode>.5&&uMode<1.5?uLip[ei]:uEmit[ei]; vec2 N=vec2(cos(e.w),sin(e.w)), T=vec2(-N.y,N.x); vec3 p, vel=vec3(0.); float a, rd, life, age, k;
    if(uMode<1.5){ vec3 v0, p0;
      if(uMode<.5){ life=mix(.7,1.9,aR.y); k=1.3; v0=vec3(N.x,0.,N.y)*mix(.4,6.,r3)+vec3(T.x,0.,T.y)*(r1-.5)*5.+vec3(0.,mix(1.5,9.,r2*r2),0.); p0=e.xyz+vec3(T.x,0.,T.y)*(r4-.5)*4.+vec3(N.x,0.,N.y)*(r2-.3)*1.5; }   /* splash at the plunge: thrown up and out, falls back */
      else { life=mix(1.6,2.4,aR.y); k=.15; v0=vec3(N.x,0.,N.y)*mix(1.5,4.,r3)+vec3(T.x,0.,T.y)*(r1-.5)*.9+vec3(0.,(r2-.3)*.8,0.); p0=e.xyz+vec3(T.x,0.,T.y)*(r4-.5)*4.; }   /* drops shed from the lip */
      age=fract(uTime/life+aR.z)*life; float ex=exp(-k*age), ek=(1.-ex)/k; vec3 g=vec3(0.,-9.81,0.); p=p0+v0*ek+g*(age-ek)/k; vel=v0*ex+g*ek;
      a=smoothstep(0.,.06,age)*(1.-smoothstep(.75,1.,age/life))*step(e.y-.6,p.y+1.); rd=uSize*mix(.6,1.4,r1)*(1.+length(p-uEye)*.006);
      vec3 sx=normalize(cross(normalize(p-uEye),normalize(vel+vec3(0.,1e-4,0.)))), sy=normalize(vel+vec3(0.,1e-4,0.));
      float L=clamp(length(vel)*.045,1.,6.); vW=p+sx*aC.x*rd+sy*aC.y*rd*L; }
    else if(uMode<2.5){ life=mix(6.,13.,aR.y); age=fract(uTime/life+aR.z)*life; k=age/life; vec2 wd=vec2(cos(uWind.x),sin(uWind.x))*uWind.y;   /* mist rolling out from the plunge */
      p=e.xyz+vec3(N.x,0.,N.y)*(mix(.3,6.,r3)+age*mix(.3,1.6,r1))+vec3(T.x,0.,T.y)*(r4-.5)*5.+vec3(0.,.3+mix(.25,1.3,r2)*age*(1.-k*.45),0.)+vec3(wd.x,0.,wd.y)*age*.35;
      rd=mix(1.,5.5,sqrt(k))*uMistS*mix(.7,1.35,r1); a=smoothstep(0.,.16,k)*(1.-smoothstep(.5,1.,k))*uMistA; if(uStyle>.5&&uStyle<1.5){ rd*=.5; a*=1.-smoothstep(.25,.5,k); }
      float an=aR.w*6.2832+age*(r2-.5)*.3; vec2 cs=vec2(cos(an),sin(an)), c=vec2(aC.x*cs.x-aC.y*cs.y,aC.x*cs.y+aC.y*cs.x); vW=p+(uCR*c.x+uCU*c.y)*rd; }
    else { life=mix(2.5,5.,aR.y); age=fract(uTime/life+aR.z)*life; k=age/life;   /* rainbow droplets hanging in front of the plunge */
      p=e.xyz+vec3(N.x,0.,N.y)*mix(.6,14.,r3*r3)+vec3(T.x,0.,T.y)*(r4-.5)*9.+vec3(0.,mix(.4,14.,pow(r2,1.4))-age*1.3,0.)+vec3(cos(uWind.x),0.,sin(uWind.x))*uWind.y*age*.25;
      a=smoothstep(0.,.15,k)*(1.-smoothstep(.75,1.,k))*(1.-r3*.55); rd=.012*length(p-uEye)*mix(1.,1.6,r1)+.03; vW=p+(uCR*aC.x+uCU*aC.y)*rd; }
    vA=a; vC=aC; vS=aR.xy; gl_Position=uVP*vec4(geBend(vW),1.); }`;
