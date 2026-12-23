/* =====================================================================
   Predator Engine · vegetation · plants give way to what touches them, and kelp rides the swell: shader text (vegetation/pe_touch_shared.js). v197.  @after engine/lighting/ge_shadowfx_glsl.js
   geTouch(root, lp, w, seed)   moves one vertex of a plant: root = where it stands, lp = the vertex from there, w = the plant's wind amount (.5 = a sea plant)
   Up to 6 round bodies push (uTch: centre, radius; uTchS: strength, which swings about zero after a body has passed, so the plant springs back). Outside the circle uTchB
   (centre x z, radius, how many) nothing is worked out. Filled by vegetation/pe_plant_touch.js; all zero = the old look.
   ===================================================================== */
const GE_TOUCH_GLSL = `uniform vec4 uTch[6],uTchB,uSwl,uTchS[2];   /* uSwl: swell on kelp (m), its speed, eye x z */
  void geTouch(vec3 root,inout vec3 lp,float w,float seed){
    if(uSwl.x>0.&&w>.49&&w<.51){ float h=max(lp.y,0.), nr=1.-smoothstep(28.,60.,length(root.xz-uSwl.zw)); if(nr>0.){ float ph=uTime*uSwl.y+root.x*.11+root.z*.07;   /* the whole frond leans with the surge, a wave runs up it, the tips lag */
        vec2 d=vec2(cos(uWind),sin(uWind)), s=vec2(-d.y,d.x); float b=h*h/(h+1.6)*uSwl.x*nr; lp.xz+=d*b*(sin(ph-h*.35)+.35*sin(ph*2.1-h*.9+seed*6.))+s*b*.45*sin(ph*.73-h*.5+seed*9.); lp.y-=b*b*.10/(1.+h*.2); } }
    vec2 c=root.xz-uTchB.xy; if(uTchB.w<.5||dot(c,c)>uTchB.z*uTchB.z) return; float g=smoothstep(.02,.7,lp.y);
    for(int i=0;i<6;i++){ if(float(i)>=uTchB.w) break; vec3 d=root+lp-uTch[i].xyz; d.y*=.55; float r=uTch[i].w, L=length(d), k=(1.-smoothstep(r*.5,r*2.1,L))*uTchS[i>>2][i&3]*g; if(abs(k)<.002) continue;
      vec2 a=length(d.xz)>.02?normalize(d.xz):vec2(1.,0.); lp.xz+=a*k*r*1.15; lp.y-=abs(k)*r*.28*g; } }`;
