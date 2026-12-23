/* =====================================================================
   Predator Engine · water · constants, shader text and helpers of sea_fft.js that other systems use (water/sea_fft_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before sea_fft.js.
   ===================================================================== */
const GO_HEAD=`#version 300 es
  precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; const float PI=3.14159265359;
  vec2 cm(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }`;
