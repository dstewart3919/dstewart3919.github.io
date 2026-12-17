/* =====================================================================
   Game Engine · temporal anti-aliasing (TAA): reuse the last frame.
   Each frame the projection is nudged by a sub-pixel amount (a Halton 2,3 sequence over 8 frames). The finished image is blended with the previous
   result, found again by reprojecting each pixel through the previous camera (its distance is in the scene's alpha), and clamped to the colours
   around it this frame, so moving things do not smear. Edges, grass and thin lines settle into smooth, steady lines; the noisy passes
   (light shafts, spot beam) vary their noise per frame so the blend averages it away.
   Off: one switch, and nothing is allocated or drawn.
   ===================================================================== */
/* temporal anti-aliasing (v133): a part of the renderer system; its own state (taa, taaJ) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('renderer',{fields:["taa", "taaJ"],methods:{
  /* the sub-pixel nudge for this.G frame, in clip space (added to the projection's third column) */
  taaJitter(Pm,w,h){ if(!this.G.taaOn){ this.taaJ=[0,0]; return Pm; } const H=(i,b)=>{ let f=1,r=0; while(i>0){ f/=b; r+=f*(i%b); i=Math.floor(i/b); } return r; }, k=(this.G.frameN|0)%8+1,
      jx=(H(k,2)-.5)*2/w, jy=(H(k,3)-.5)*2/h, P=Pm.slice(); P[8]+=jx; P[9]+=jy; this.taaJ=[jx,jy]; return P; },
  taaInit(w,h){ const T=this.taa||(this.taa={});
    if(!T.prog) T.prog=geProgram(GE_HEAD+`in vec2 vUv; out vec4 o; ${FXR.glsl.cam} uniform sampler2D uCur,uHist,uScene; uniform vec3 uPRo,uPF,uPR,uPU; uniform vec2 uPx; uniform float uBlend;
      vec3 tm(vec3 c){ return c/(1.+dot(c,vec3(.3,.59,.11))); } vec3 itm(vec3 c){ return c/max(1.-dot(c,vec3(.3,.59,.11)),.02); }   /* blend in a compressed range, so one bright pixel cannot flicker */
      void main(){ vec3 c=tm(texture(uCur,vUv).rgb), mn=c, mx=c;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; vec3 s=tm(texture(uCur,vUv+vec2(x,y)*uPx).rgb); mn=min(mn,s); mx=max(mx,s); }
        float d=texelFetch(uScene,ivec2(vUv*vec2(textureSize(uScene,0))),0).a; vec3 wp=uRo+rayDir(vUv)*min(d,5e4), q=wp-uPRo; float z=dot(q,uPF);   /* where this.G pixel was last frame */
        vec2 pu=vec2(dot(q,uPR)/uAspect,dot(q,uPU))/max(z,1e-3)*uZoom*.5+.5; float ok=step(0.,z)*step(0.,pu.x)*step(pu.x,1.)*step(0.,pu.y)*step(pu.y,1.);
        vec3 h=clamp(tm(texture(uHist,pu).rgb),mn,mx); o=vec4(itm(mix(c,h,uBlend*ok)),1.); }`);
    if(!T.cur||T.w!==w||T.h!==h){ for(const k of ['cur','a','b']) if(T[k]) T[k].dispose(); T.cur=fbo(w,h); T.a=fbo(w,h); T.b=fbo(w,h); T.w=w; T.h=h; T.valid=false; }
    return T; },
  /* blend this.G frame (in T.cur) with the history, write the result to the history and to out */
  taaResolve(P,eye,cam,zoom,aspect,scT,out){ const T=this.taa, prev=this.G.pcamPrev||{ro:eye,f:cam.f,r:cam.r,u:cam.u},
      far=this.G.taaCut||Math.hypot(eye[0]-prev.ro[0],eye[1]-prev.ro[1],eye[2]-prev.ro[2])>Math.max(30,(P.camDist||10)*.5); this.G.taaCut=false;   /* a camera cut (rigs) starts again too */   /* a jump: start again */
    pass(T.prog,{...FXR.camU(eye,cam,zoom,aspect),uCur:{tex:T.cur.tex},uHist:{tex:T.a.tex},uScene:{tex:scT.tex||scT},uPRo:prev.ro,uPF:prev.f,uPR:prev.r,uPU:prev.u,uPx:[1/T.w,1/T.h],uBlend:T.valid&&!far?(P.taaBlend??.88):0},T.b);
    pass(PP.blit,{uSrc:T.b.tex},out); const t=T.a; T.a=T.b; T.b=t; T.valid=true; }
}});
Predator.freshIf('renderer',function(){ if(this.taa) this.taa.valid=false; this.pcamPrev=null; });   /* anti-aliasing history */
