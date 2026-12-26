/* =====================================================================
   Predator Engine · sky · how the small cloud picture is made as large as the screen (sky/pe_cloud_sharp_shared.js). v208.
   The clouds are marched in a picture about a third as wide as the screen. The final pass stretched it with the GPU's straight-line filter, which leaves stairs and
   diamonds along a cloud's edge. Cloud Surfing itself uses a curve through four pixels each way (Catmull-Rom, five taps), held between the four nearest pixels so that
   it cannot overshoot. geCloudUp does the same. Setting: cloudSharp (off = the straight-line filter, as before). uClUp: 1 = on.
   ===================================================================== */
const GE_CLOUD_UP = `uniform float uClUp;
vec4 geCloudUp(sampler2D T, vec2 uv){
  if(uClUp < .5) return texture(T, uv);
  vec2 sz = vec2(textureSize(T, 0)), p = uv*sz, tc = floor(p - .5) + .5, f = p - tc;
  ivec2 b = ivec2(tc - .5), mx = ivec2(sz) - 1;
  vec4 q0 = texelFetch(T, clamp(b, ivec2(0), mx), 0), q1 = texelFetch(T, clamp(b + ivec2(1,0), ivec2(0), mx), 0);
  vec4 q2 = texelFetch(T, clamp(b + ivec2(0,1), ivec2(0), mx), 0), q3 = texelFetch(T, clamp(b + 1, ivec2(0), mx), 0);
  vec4 mn = min(min(q0,q1),min(q2,q3)), mxx = max(max(q0,q1),max(q2,q3)); if(all(lessThan(mxx - mn, vec4(.004)))) return texture(T, uv);
  vec2 w0 = f*(-.5 + f*(1. - .5*f)), w1 = 1. + f*f*(-2.5 + 1.5*f), w2 = f*(.5 + f*(2. - 1.5*f)), w3 = f*f*(-.5 + .5*f), w = w1 + w2;
  vec2 t0 = (tc - 1.)/sz, t3 = (tc + 2.)/sz, t1 = (tc + w2/w)/sz;
  vec4 r = texture(T, vec2(t1.x, t0.y))*w.x*w0.y + texture(T, vec2(t0.x, t1.y))*w0.x*w.y + texture(T, t1)*w.x*w.y
         + texture(T, vec2(t3.x, t1.y))*w3.x*w.y + texture(T, vec2(t1.x, t3.y))*w.x*w3.y;
  r /= w.x*w0.y + w0.x*w.y + w.x*w.y + w3.x*w.y + w.x*w3.y;
  return clamp(r, mn, mxx);
}`;
