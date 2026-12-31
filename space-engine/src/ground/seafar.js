/* The sea as one thing from the waves to orbit: what surf.js (near by) and the ground's own shader (from high up, and
   lakes) both use, so that there is no step between them (v110).
     hue      deep blue in the warm still seas, greener where it is cold, near land and where the bottom shows, in the
              long curls that currents draw
     wind     gusts and slicks. They change how rough the water is, which shows wherever the sky or the sun is in it
     waves    farther off than a wave can be seen, whole trains of them: patterns that follow the distance, so there is
              always something finer to see on the way down
     light    the sky mirrored, and the sun broken up over all the slopes the wind has made (Cox and Munk) */

export const SEAFAR_GLSL = `
// the sky as the water sees it. r: a direction, y up
vec3 skyOf(vec3 r, float sunH, float sunward){
  float y=clamp(r.y,0.0,1.0);
  vec3 low=mix(vec3(0.95,0.50,0.28),vec3(0.60,0.73,0.88),smoothstep(0.0,0.35,sunH)), high=mix(vec3(0.10,0.15,0.32),vec3(0.13,0.30,0.62),smoothstep(-0.05,0.35,sunH));
  vec3 c=mix(low,high,1.0-pow(1.0-y,3.2));
  return c+mix(vec3(0.9,0.40,0.15),vec3(0.35,0.36,0.36),smoothstep(0.0,0.4,sunH))*pow(max(sunward,0.0),7.0)*0.55;
}
struct Swell { vec3 tilt; float rough, green, curl; };
// currents: a slow pattern bends a finer one, and that a finer one again. These two are hundreds of km across: surf.js has
// them from the corners of its mesh
vec3 swellB(vec3 up){ return vno4(up*${(6371).toFixed(1)}*vec3(1.0,1.0,2.1)/900.0+3.0).xyz-0.5; }
vec3 swellC(vec3 up, vec3 b){ return vno4(up*${(6371).toFixed(1)}/310.0+b*2.6).xyz-0.5; }
// up: the place. dist: km to it. k: how much of the far waves (none where the true ones are drawn)
Swell swellOn(vec3 up, float dist, float t, float k, vec3 b, vec3 c){
  Swell s;
  vec3 q=up*${(6371).toFixed(1)}, z=vec3(1.0,1.0,2.1); // drawn out from west to east, as the winds are
  float px=dist*0.0026;
  s.tilt=vec3(0.0);
  s.rough=1.0;
  s.curl=0.0;
  float e1=c.x+0.5, e2=0.5, e3=0.5;
  if(px<40.0) e2=mix(0.5,vno(q/88.0+c*4.2+1.7),1.0-smoothstep(14.0,40.0,px));
  if(px<10.0) e3=mix(0.5,vno(q/21.0+c*9.0+e2*3.0),1.0-smoothstep(3.5,10.0,px));
  s.green=smoothstep(0.50,0.90,abs(up.z))*0.75+0.35*exp(-up.z*up.z*160.0)+(e1-0.5)*0.75+(e2-0.5)*0.60+(e3-0.5)*0.16;
  // slicks: thin lines along which two waters meet. They are smooth, and dark or bright by where the sun is
  float l1=1.0-abs(e2*2.0-1.0), l2=1.0-abs(e3*2.0-1.0);
  s.curl=smoothstep(0.86,0.99,l1)*0.7*step(px,39.9)+smoothstep(0.84,0.98,l2)*0.5*step(px,9.9);
  // gusts
  float g=vno(q*z/52.0+b*3.0+t*0.004)-0.5;
  if(px<4.0) g+=(vno(q*z/9.0+t*0.012)-0.5)*0.9*(1.0-smoothstep(1.6,4.0,px));
  if(px<0.7) g+=(vno(q*z/1.7+t*0.03)-0.5)*0.7*(1.0-smoothstep(0.25,0.7,px));
  s.rough=clamp(1.0+g*1.5,0.25,2.2)*(1.0-0.55*s.curl);
  if(k>0.0){
    float l=max(log2(px*4.0/0.16),0.0), a=2.0*floor(l*0.5+0.5), d=2.0*floor(l*0.5)+1.0, w=smoothstep(0.32,0.68,1.0-abs(l-a)), sa=0.16*exp2(a), sd=0.16*exp2(d);
    vec3 m=vec3(0.0);
    if(w>0.0) m+=(vno4(q*vec3(1.0,1.35,1.0)/sa+vec3(t*0.05,0.0,t*0.03)).xyz-0.5)*w;
    if(w<1.0) m+=(vno4(q.yzx*vec3(1.35,1.0,1.0)/sd+vec3(0.0,t*0.04,-t*0.03)).yzx-0.5)*(1.0-w);
    s.tilt=m*0.085*k*(0.45+0.55*s.rough)*(1.0-0.6*smoothstep(4.0,9.0,l));
  }
  return s;
}
Swell swellAt(vec3 up, float dist, float t, float k){ vec3 b=swellB(up); return swellOn(up,dist,t,k,b,swellC(up,b)); }
// what the water itself sends back. dep: m. warm, cold: by how far north
vec3 deepHue(float green){ return mix(vec3(0.0022,0.0130,0.0480),vec3(0.0050,0.0300,0.0480),clamp(green,0.0,1.0)); }
vec3 seaHue(float dep, float green, float warm){
  vec3 shoal=mix(vec3(0.010,0.044,0.054),vec3(0.010,0.115,0.130),warm);
  return mix(shoal,deepHue(green),1.0-exp(-dep*0.022));
}
// the sun in it. var: how far the slopes spread
vec3 sunIn(vec3 n, vec3 V, vec3 sun, float mu, float var){
  vec3 H=normalize(V+sun);
  float nh=max(dot(n,H),0.0), a2=max(var*1.1,0.0012), D=exp((nh*nh-1.0)/(nh*nh*a2))/(3.1416*a2*nh*nh*nh*nh), F=0.02+0.98*pow(1.0-max(dot(V,H),0.0),5.0);
  return vec3(min(D*F/(4.0*max(mu,0.12)),14.0)*0.85);
}
`;
