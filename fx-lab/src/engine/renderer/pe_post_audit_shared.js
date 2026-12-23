/* =====================================================================
   Predator Engine · renderer · constants, shader text and helpers of pe_post_audit.js that other systems use (renderer/pe_post_audit_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_post_audit.js.
   ===================================================================== */
const GE_PA_TAA = ['Resolve, then copy (old)', 'One pass (resolve writes the picture too)'];
const GE_PA_FALL = ['Own full-screen pass (old)', 'Inside the bloom and the final combine'];
const GE_PA_AO = ['A pass each (old)', 'One pass with the deferred lights'];
/* a step inside a pass names its own time while an audit runs (costs one flag check otherwise) */
function gePA(lab) {
  const A = Predator.R.renderer.postAudit;
  if (A && A.on)
    A.lap(lab);
}
/* water on the lens (water/fall_lens.js, GE_FALL_LENS) as a function, so the bloom's bright pass and the final combine can each read the scene through it
   instead of a full-screen pass making a bent copy first (setting fallLensMerge). uFL = strength, sheet, aspect, time; uFLd scales the bead bend's
   screen derivative to the full-size pass's (the bright pass is half size). The bend is worked out once per pixel (geFallP), then each tap reads through it
   (geFallC). Only called under a uniform condition (uFL.x>0), so the derivatives are defined. */
const GE_FALL_FN = `uniform vec4 uFL; uniform float uFLd;
  float flH(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float flN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(flH(i),flH(i+vec2(1,0)),f.x),mix(flH(i+vec2(0,1)),flH(i+vec2(1,1)),f.x),f.y); }
  /* the bend at this pixel: offset (xy), smear length (z), streak (w); worked out once per pixel and used for every tap of the pass */
  vec4 geFallP(vec2 uv){ float uK=uFL.x, uSheet=uFL.y, uA=uFL.z, uT=uFL.w; float x=uv.x*uA*7.;
    float rate=1.2+flN(vec2(x*.6,3.))*1.4; vec2 q=vec2(x,uv.y*2.6+uT*rate*2.4);
    float s=flN(q)*.6+flN(q*vec2(2.3,1.7)+5.)*.4, s2=flN(vec2(x*3.1,uv.y*6.+uT*rate*4.5)), dr=flN(vec2(uv.x*uA*18.,uv.y*18.+uT*.6));
    vec2 off=vec2((s-.5)*.07+(s2-.5)*.025,(s-.5)*.035)*uK*uSheet;
    float drop=smoothstep(.82,.93,dr)*(1.-uSheet)*uK; off+=vec2(dFdx(dr),dFdy(dr))*uFLd*drop*6.;
    return vec4(off,.012*uK*uSheet,smoothstep(.6,.9,s2)*uK*uSheet); }
  vec3 geFallC(sampler2D S,vec2 uv,vec4 F){ float uK=uFL.x, uSheet=uFL.y; vec2 o=uv+F.xy; float b=F.z;
    vec3 c=(texture(S,o).rgb*2.+texture(S,o+vec2(0.,b)).rgb+texture(S,o-vec2(0.,b)).rgb)*.25; float lum=dot(c,vec3(.3,.5,.2));
    c=mix(c,c*1.12+vec3(.07,.09,.1)*(lum+.15),F.w*.7); c=mix(c,c*vec3(.84,.94,1.)+vec3(.02,.03,.04)*(lum+.2),uK*.4*uSheet); return c; }`;
/* dirt on the lens, lit by the bloom (setting lensDirtK): smudges and specks, multiplied by a wide bloom level in the final combine */
const GE_LENS_DIRT = `uniform sampler2D uDirtB; uniform float uDirtK;
  float ldH(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*15731.743); }
  float geDirt(vec2 uv,float asp){ vec2 p=uv*vec2(asp,1.); float m=smoothstep(.5,.85,noise(vec3(p*2.6,4.1)))*.55+smoothstep(.6,.9,noise(vec3(p*7.,9.3)))*.25;
    vec2 g=p*9., i=floor(g), f=fract(g)-.5; vec2 o=vec2(ldH(i),ldH(i+7.3))-.5; float r=.12+.22*ldH(i+3.1); m+=smoothstep(r,r*.55,length(f-o*.5))*step(.55,ldH(i+11.))*.7; return m; }`;
