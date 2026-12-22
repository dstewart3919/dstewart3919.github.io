/* Predator Engine · the patrol boat: constants, quaternion helpers and its shaders (water/sea_boat_shaders.js, split out of water/sea_boat.js in v137; the build joins the files in manifest order, so the code runs exactly as before) */
const SEAB_RHO = 1025, SEAB_G = 9.81, SEAB_SRC = 'cv/boats/patrol.js';
const seabQmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], seabQconj = q => [-q[0], -q[1], -q[2], q[3]];
function seabQrot(q, v) {
  const x = q[0], y = q[1], z = q[2], w = q[3], tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
}
function seabQnorm(q) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
const SEAB_VS = `#version 300 es
  precision highp float; precision highp int; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in float aJoint; layout(location=4) in vec2 aUV; layout(location=5) in vec4 aDet;
  uniform mat4 uVP,uModel,uBones[4]; uniform vec4 uWL; ${GE_BEND} out vec3 vW,vN,vOP,vON; out vec4 vCol,vDet; out vec2 vUV; out float vWL;
  void main(){ mat4 Bm=uBones[int(clamp(aJoint,0.,3.)+.5)]; vec4 lp=Bm*vec4(aPos,1.), wp=uModel*lp; vW=wp.xyz; vN=mat3(uModel)*(mat3(Bm)*aNor); vCol=aCol; vUV=aUV; vDet=aDet; vOP=aPos; vON=aNor;
    vWL=uWL.x+uWL.y*(wp.x-uModel[3].x)+uWL.z*(wp.z-uModel[3].z);   /* the sea's height here: its level under the boat and its slope (the waves are far longer than the hull's triangles) */
    gl_Position=uVP*vec4(geBend(vW),1.); }`;
const SEAB_FS = () => GE_HEAD + `in vec3 vW,vN,vOP,vON; in vec4 vCol,vDet; in vec2 vUV; in float vWL; layout(location=0) out vec4 o0; ${GE_COMMON} ${GE_CEL} ${GE_EMIT_GLSL}
  uniform samplerCube uSkyCube; uniform sampler2D uBaseTex,uNormTex; uniform int uMat,uTri,uHasBase,uHasNorm; uniform vec4 uBaseCol; uniform float uRough,uMetal,uNScale,uTexS; uniform vec3 uTint; uniform mat3 uRot;
  float ggx(float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
  vec3 env(vec3 R,float r){ vec3 c=textureLod(uSkyCube,R,r*7.).rgb; return mix(c,mix(uAmbG,uAmbS,.3)*.6,smoothstep(0.,-.25,R.y)); }
  vec4 triS(sampler2D t,vec3 p,vec3 w){ return texture(t,p.zy)*w.x+texture(t,p.xz)*w.y+texture(t,p.xy)*w.z; }
  void main(){ vec3 n=normalize(vN); float dist=length(vW-uEye); vec3 V=(uEye-vW)/dist; vec3 alb=vCol.rgb*uBaseCol.rgb, emis=vec3(0.); float ao=1., rough=uRough, metal=uMetal;
    vec3 wn=pow(abs(vON),vec3(4.)); wn/=wn.x+wn.y+wn.z+1e-5; vec3 tp=vOP*uTexS;
    if(uMat==5){ ao=vCol.a; metal=vDet.w; emis=vCol.rgb*vDet.z*4.; }   /* hardware: baked occlusion in the colour's alpha, metal and glow in the detail stream */
    if(uHasBase==1) alb*=uTri==1?triS(uBaseTex,tp,wn).rgb:texture(uBaseTex,vUV).rgb;
    if(uHasNorm==1){ if(uTri==1){ vec3 tx=texture(uNormTex,tp.zy).xyz*2.-1., ty=texture(uNormTex,tp.xz).xyz*2.-1., tz=texture(uNormTex,tp.xy).xyz*2.-1.;
        n=normalize(uRot*normalize(vON+(wn.x*vec3(0.,tx.y,tx.x)+wn.y*vec3(ty.x,0.,ty.y)+wn.z*vec3(tz.x,tz.y,0.))*uNScale)); }
      else { vec3 tn=texture(uNormTex,vUV).xyz*2.-1.; tn.xy*=uNScale; vec3 dp1=dFdx(vW), dp2=dFdy(vW); vec2 du1=dFdx(vUV), du2=dFdy(vUV); vec3 p2=cross(dp2,n), p1=cross(n,dp1), T=p2*du1.x+p1*du2.x, B=p2*du1.y+p1*du2.y;
        float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); n=normalize(mat3(T*im,B*im,n)*tn); } }
    if(!gl_FrontFacing) n=-n;
    float wet=1.-smoothstep(0.,.55,vW.y-vWL); if(uMat!=8&&uMat!=9){ alb*=mix(1.,.72,wet); rough=mix(rough,rough*.5,wet); }   /* a dark, glossy band where the sea has just been */
    int ci; float sh=geShadow(vW,n,ci), nl=max(dot(n,uSunL),0.), nv=max(dot(n,V),.02); vec3 H=normalize(uSunL+V); float nh=max(dot(n,H),0.), lh=max(dot(uSunL,H),.05);
    vec3 dn=fwidth(n); rough=min(1.,sqrt(rough*rough+min(2.*dot(dn,dn),.18)));   /* specular anti-aliasing */
    vec3 F0=mix(vec3(.04),alb,metal); float a=max(rough*rough,.0036); vec3 Fh=F0+(1.-F0)*pow(1.-lh,5.), Fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.), amb=mix(uAmbG,uAmbS,n.y*.5+.5), R=reflect(-V,n);
    vec3 spec=uSunC*sh*nl*ggx(nh,a)/(4.*lh*lh);
    if(uMat==8){ float Fg=.04+.96*pow(1.-nv,5.); vec3 refl=env(R,.02)*Fg+spec*Fg, body=(uSunC*nl*sh*.3+amb)*uTint; float al=clamp(uBaseCol.a+(1.-uBaseCol.a)*Fg+dot(refl,vec3(.2126,.7152,.0722))*.3,.04,1.);
      vec3 gc=min(refl+body*uBaseCol.a,vec3(3e4)); geEm(vec3(0.),0.); o0=vec4(geFog(gc*uExp,-V,dist)*al,al); return; }   /* tinted glass: mostly reflection, premultiplied */
    vec3 c=alb*(1.-metal)*(uSunC*nl*sh+amb*ao+geSpot(vW,n))+env(R,rough)*Fr*ao*(.55+.45*sh)+spec*Fh+emis; geGB2(n,alb*(1.-metal)+metal*.3,rough);
    if(uAnime>0.){ vec3 W=geCelWhite(uSunC,uAmbS,uSunL); c=mix(c,geCelBands(min(c,vec3(3e4)),max(W.r,max(W.g,W.b)),4.),uAnime); }
    o0=vec4(geFog(min(c,vec3(3e4))*uExp,-V,dist),min(dist,4.9e4)); geEm(geFog(emis*uExp,-V,dist)-geFog(vec3(0.),-V,dist),1.); }`;
