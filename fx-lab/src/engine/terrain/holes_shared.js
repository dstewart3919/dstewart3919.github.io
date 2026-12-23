/* =====================================================================
   Predator Engine · terrain · constants, shader text and helpers of holes.js that other systems use (terrain/holes_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before holes.js.
   ===================================================================== */
const GE_HOLE_RES = 1024, GE_HOLE_SEGS = 24, GE_ROCK_OVERLAP = ['Leave (today)', 'Cut hidden parts'];
/* GLSL hooks (each used by one shader, compiled in only while the frame flag HOLES is on) */
const GE_HOLE_DECL = `
#ifdef GE_HOLES
uniform sampler2D uHole; uniform vec4 uDP; uniform float uHoleS;
#endif
`;
/* the terrain: holes, and the square the near-camera detail mesh covers (not in the mirror, the ground bake, or the detail mesh itself) */
const GE_HOLE_MAIN = `
#ifdef GE_HOLES
  if(texture(uHole,vP.xz*uHoleS+.5).r>.5) discard;
#ifndef GE_DPATCH
  if(uClip==0&&uBake==0&&uDP.z>0.&&abs(vP.x-uDP.x)<uDP.z&&abs(vP.z-uDP.y)<uDP.z) discard;
#endif
#endif
`;
/* the terrain's depth shader (pre-pass and sun shadows): the same */
const GE_HOLE_DEPTH = `
#ifdef GE_HOLES
  if(texture(uHole,vP.xz*uHoleS+.5).r>.5) discard;
  if(uDP.z>0.&&abs(vP.x-uDP.x)<uDP.z&&abs(vP.z-uDP.y)<uDP.z) discard;
#endif
`;
/* the roads: holes only */
const GE_HOLE_ROAD = `
#ifdef GE_HOLES
  if(texture(uHole,vP.xz*uHoleS+.5).r>.5) discard;
#endif
`;
/* the terrain's height under a point as its mesh has it: the full-detail grid's triangles (diagonal from (i,j) to (i+1,j+1)), so the cut and the clip meet on cliffs too */
const GE_HOLE_HT = `
  float geHoleHT(vec2 xz){ vec2 n=vec2(textureSize(uT,0)), u=(xz*uHoleS+.5)*n-.5; ivec2 i=clamp(ivec2(floor(u)),ivec2(0),ivec2(n)-2); vec2 f=clamp(u-vec2(i),0.,1.);
    float a=texelFetch(uT,i,0).r, b=texelFetch(uT,i+ivec2(1,0),0).r, c=texelFetch(uT,i+ivec2(0,1),0).r, d=texelFetch(uT,i+ivec2(1,1),0).r; return f.x>f.y?a+(b-a)*f.x+(d-b)*f.y:a+(d-c)*f.x+(c-a)*f.y; }`;
/* the rocks: pixels inside a cave (and under the ground) are cut */
const GE_HOLE_ROCKD = `
#ifdef GE_HOLES
  uniform vec4 uCv[${GE_HOLE_SEGS}]; uniform int uCvN; uniform sampler2D uT; uniform float uHoleS, uCvLip;
  ${GE_HOLE_HT}
  float geCvSd(vec3 p){ float d=1e9; for(int i=0;i<${GE_HOLE_SEGS - 1};i++){ if(i>=uCvN-1) break; vec4 a=uCv[i], b=uCv[i+1]; if(b.w<0.) continue; vec3 ba=b.xyz-a.xyz;
      float t=clamp(dot(p-a.xyz,ba)/max(dot(ba,ba),1e-6),0.,1.); d=min(d,length(p-a.xyz-ba*t)-mix(abs(a.w),b.w,t)); } return d; }
#endif
`;
const GE_HOLE_ROCKM = `
#ifdef GE_HOLES
  if(uCvN>1&&geCvSd(vP)<0.&&vP.y<geHoleHT(vP.xz)+uCvLip) discard;
#endif
`;
/* the uniforms the terrain-side shaders read (merged into the terrain's G0 block) */
function geHoleU() {
  return Predator.R.holes ? Predator.R.holes.uniG0() : null;
}
/* the extra ground meshes in a pass: the cave tubes and the near-camera detail mesh (main pass, or a shadow cascade when depth is set) */
function geHoleDraw(P, U, X, depth, stride) {
  if (Predator.R.holes)
    Predator.R.holes.draw(P, U, X, depth);
  if (Predator.R.detailmesh)
    Predator.R.detailmesh.draw(P, U, X, depth, stride);
}
/* static rock merge: true cuts this triangle (inside a cave, or inside another rock) */
function geRockClip(r, pos, a, b, c) {
  return Predator.R.holes && Predator.R.holes.rockClip(r, pos, a, b, c);
}
