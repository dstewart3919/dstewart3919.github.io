/* Predator Engine · roads · the road ribbon's shader (moved from terrain/shaders.js in v112) */
GE_PROG.road=()=>geProgram(GE_HEAD+`in vec3 vP; in vec4 vU; in float vL,vF; layout(location=0) out vec4 o0; ${GE_COMMON} uniform sampler2D uT,uW; uniform sampler2DArray uMat,uMat2; uniform float uNrm,uPar;
        void main(){ vec2 uc=vP.xz/uS+.5; float wd=texture(uW,uc).r; if(wd>.03&&texture(uT,uc).r+wd>vP.y+.03) discard;
          vec3 q=vec3(vU.x,vU.y,floor(vL+.5)); vec2 tg=normalize(vU.zw); float dq=length(vP-uEye); vec3 Vq=(vP-uEye)/dq;
          /* parallax: the lookup slides toward the eye by the surface's own height (ruts, stones and cracks stand in relief) */
          vec2 gx=dFdx(q.xy)*.6, gy=dFdy(q.xy)*.6;   /* the road's texture is read a little sharper than the screen footprint asks (anisotropic filtering does the rest) */
          if(dq<70.&&uPar>0.) for(int pi=0;pi<2;pi++) q.xy+=vec2(dot(-Vq.xz,vec2(-tg.y,tg.x)),dot(-Vq.xz,tg))/max(-Vq.y,.22)*min(1.,max(-Vq.y,0.)/.22)*(textureGrad(uMat,q,gx,gy).a-.5)*uPar*.03*(1.-smoothstep(35.,70.,dq));   /* at a grazing view the slide shrinks to nothing: a camera a hand's width off the road (splitter, bumper) used to see the lines smeared sideways */   /* parallax in two steps, so deep ruts and cracks stand up without smearing */
          vec4 t=textureGrad(uMat,q,gx,gy), m=textureGrad(uMat2,q,gx,gy); vec2 nx=(m.xy*2.-1.)*uNrm; vec3 n=normalize(vec3(0.,1.,0.)+vec3(-tg.y,0.,tg.x)*nx.x+vec3(tg.x,0.,tg.y)*nx.y);
          float dist=length(vP-uEye); vec3 V=(vP-uEye)/dist; int ci; float sh=geShadow(vP,n,ci), nl=max(dot(n,uSunL),0.), ro=m.b; vec3 alb=pow(t.rgb,vec3(2.2))*mix(1.,m.a,.6);
          { vec3 dn=fwidth(n); ro=min(1.,sqrt(ro*ro+min(2.*dot(dn,dn),.18))); }   /* specular anti-aliasing: a surface that turns within the pixel cannot glint sharper than that */
          float spec=pow(max(dot(n,normalize(uSunL-V)),0.),mix(12.,160.,1.-ro))*(1.-ro)*(1.-ro)*.6*nl*sh;
          vec3 c=alb*(uSunC*nl*sh+geSpot(vP,n)+mix(uAmbG,uAmbS,n.y*.5+.5))+uSunC*spec; geGB(n,alb); o0=vec4(geFog(c*uExp,V,dist),smoothstep(0.,.06,vU.x)*smoothstep(1.,.94,vU.x)*smoothstep(0.,1.,vF)); }`,`#version 300 es
        precision highp float; precision highp sampler2D; layout(location=0) in vec4 aP; layout(location=1) in vec4 aU; uniform sampler2D uT; uniform mat4 uVP; uniform float uS; uniform vec3 uEye; ${GE_BEND} out vec3 vP; out vec4 vU; out float vL,vF;
        /* the ground's height exactly as the terrain mesh draws it: the same two triangles per cell, not a smooth lookup. The ribbon then never dips under a triangle it lies on */
        float hT(vec2 xz){ float n=float(textureSize(uT,0).x); vec2 g=(xz/uS+.5)*n-.5; ivec2 c=ivec2(clamp(floor(g),0.,n-2.)); vec2 f=clamp(g-vec2(c),0.,1.);
          float a=texelFetch(uT,c,0).r, b=texelFetch(uT,c+ivec2(1,0),0).r, d=texelFetch(uT,c+ivec2(1,1),0).r, e=texelFetch(uT,c+ivec2(0,1),0).r; return f.x>=f.y?a+(b-a)*f.x+(d-b)*f.y:a+(d-e)*f.x+(e-a)*f.y; }
        void main(){ vec3 p=vec3(aP.x,max(hT(aP.xy),aP.z),aP.y); p.y+=.02+length(p-uEye)*.0015;   /* 2 cm (was 7): the land under a road now sits 4 cm below it (roadSeat), so the ribbon no longer has to be held clear of it, and low cameras are not left looking under its edge */ vP=p; vU=aU; vL=floor(aP.w); vF=fract(aP.w)/.49; gl_Position=uVP*vec4(geBend(p),1.); }`);
