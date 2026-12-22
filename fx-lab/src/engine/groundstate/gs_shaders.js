/* Predator Engine · ground state · shader parts (groundstate/gs_shaders.js, v181). The ground, road and rock shaders read the ground-state map (uGs, one texel per
   height-map cell over the whole island: r = how wet, g = snow lying, in uGsK.w metres for a full value). Wet ground darkens and turns glossy; snow from a snowfall
   covers the ground (the terrain's own snow material), the tops of rocks and the roads. While the map holds nothing uGsOn is 0 and the parts are skipped by a
   uniform branch (not a shader flag: the terrain program is large, and a flag would keep a second copy of it compiled; v181 measured that under SwiftShader). */
const GE_GS_FS = `
uniform sampler2D uGs; uniform vec4 uGsK; uniform float uGsOn;   /* wet darkening, snow cover (x), wet roughness, snow metres for a full value | on */
float gsH(vec2 p){ p=fract(p*vec2(127.1,311.7)); p+=dot(p,p+19.19); return fract(p.x*p.y); }
float gsVn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gsH(i),gsH(i+vec2(1,0)),f.x),mix(gsH(i+vec2(0,1)),gsH(i+vec2(1,1)),f.x),f.y); }
/* x: wetness (patchy while it is only damp: hollows go dark first), y: snow cover (patchy while it is thin), z: snow depth (m) */
vec3 gsAt(vec3 p){ vec4 s=texture(uGs,p.xz/uS+.5); float nz=gsVn(p.xz*.4)*.6+gsVn(p.xz*1.9)*.4, d=s.g*uGsK.w;
  return vec3(smoothstep(nz*.55,nz*.55+.45,s.r),clamp((d-.003-nz*.014)/.02,0.,1.)*uGsK.y,d); }
/* roads (and anything else with an albedo and a roughness): darker and glossier when wet, white where snow lies on a face that looks up */
void gsSurf(vec3 p,vec3 n,inout vec3 alb,inout float ro){ if(uGsOn<.5) return; vec3 g=gsAt(p); alb*=1.-uGsK.x*g.x; ro=mix(ro,uGsK.z,g.x); float k=g.y*smoothstep(.45,.8,n.y); alb=mix(alb,vec3(.82,.85,.9),k); ro=mix(ro,.55,k); }
`;
/* terrain, after the far ground is blended in: snow from a snowfall over whatever ground is there (not on steep faces, not under water) */
const GE_GS_SNOW = `
          vec3 gsV=vec3(0.); if(uGsOn>.5) gsV=gsAt(vP); if(gsV.y>.001&&du<.02){ float k=gsV.y*(1.-smoothstep(.5,.7,slope)); if(k>.001){ vec3 cs=pow(texture(uMat,vec3(vP.xz*uMB[5].a,5.)).rgb,vec3(2.2))*uMA[5].rgb; col=mix(col,cs,k); ro=mix(ro,uMA[5].a,k); nf*=1.-k*.85; hf=mix(hf,.5,k*.6); } }   /* one lookup of the terrain's snow layer (not the full material blend: keeps the big shader small) */
`;
/* terrain, beside its own wetness (shore, swash, under water): rain, spray and melt water darken and gloss the ground; snow-covered ground is left white */
const GE_GS_WET = `
          if(gsV.x>0.){ float gw=gsV.x*(1.-wet)*(1.-gsV.y); col*=1.-uGsK.x*gw; ro=mix(ro,uGsK.z,gw); }
`;
const GE_GS_ROAD = `
          gsSurf(vP,n,alb,ro);
`;
/* rocks: darker when wet, snow on their tops (A, on the albedo); a wet sheen (B, added to the lit colour) */
const GE_GS_ROCK_A = `
          vec3 gsR=vec3(0.); float gsK=0.; if(uGsOn>.5){ gsR=gsAt(vP); alb*=1.-uGsK.x*gsR.x; gsK=gsR.y*smoothstep(.35,.75,n.y); alb=mix(alb,vec3(.8,.83,.88),gsK); }
`;
const GE_GS_ROCK_B = `
          if(gsR.x>0.) c+=uSunC*pow(max(dot(n,H),0.),90.)*nl*sh*gsR.x*(1.-gsK)*.35;
`;
/* the unified stamp map's drying pass: stamped wetness (b above 0) fades by uD; scorch (b below 0) stays while it is in the window */
const GE_GS_DRY = `out vec4 o; uniform sampler2D uPrev; uniform float uD; void main(){ vec4 c=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0); if(c.b>0.) c.b=max(c.b-uD,0.); o=c; }`;
