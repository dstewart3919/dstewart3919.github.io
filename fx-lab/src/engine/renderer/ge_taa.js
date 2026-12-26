/* =====================================================================
   Game Engine · temporal anti-aliasing (TAA): reuse the last frame.
   Each frame the projection is nudged by a sub-pixel amount (a Halton 2,3 sequence over 8 frames). The finished image is blended with the previous
   result, found again by reprojecting each pixel through the previous camera (its distance is in the scene's alpha), and clamped to the colours
   around it this frame, so moving things do not smear. Edges, grass and thin lines settle into smooth, steady lines; the noisy passes
   (light shafts, spot beam) vary their noise per frame so the blend averages it away.
   Off: one switch, and nothing is allocated or drawn.
   ===================================================================== */
/* temporal anti-aliasing (v133): a part of the renderer system; its own state (taa, taaJ) lives in the system, everything else is reached through the engine (this.G) */
Predator.part('renderer', { fields: ["taa", "taaJ"], methods: {
    /* the sub-pixel nudge for this.G frame, in clip space (added to the projection's third column) */
    taaJitter(Pm, w, h) {
      if (!this.R.frame.taaOn) {
        this.taaJ = [0, 0];
        return Pm;
      }
      const H = (i, b) => {
        let f = 1, r = 0;
        while (i > 0) {
          f /= b;
          r += f * (i % b);
          i = Math.floor(i / b);
        }
        return r;
      }, k = (this.R.core.frameN | 0) % 8 + 1, jx = (H(k, 2) - .5) * 2 / w, jy = (H(k, 3) - .5) * 2 / h, P = Pm.slice();
      P[8] += jx;
      P[9] += jy;
      this.taaJ = [jx, jy];
      return P;
    },
    taaInit(w, h) {
      const T = this.taa || (this.taa = {});
      if (!T.prog)
        T.prog = geProgram(T.src = GE_HEAD + `in vec2 vUv; out vec4 o; ${FXR.glsl.cam} uniform sampler2D uCur,uHist,uScene; uniform vec3 uPRo,uPF,uPR,uPU; uniform vec2 uPx; uniform float uBlend;
      vec3 tm(vec3 c){ return c/(1.+dot(c,vec3(.3,.59,.11))); } vec3 itm(vec3 c){ return c/max(1.-dot(c,vec3(.3,.59,.11)),.02); }   /* blend in a compressed range, so one bright pixel cannot flicker */
      void main(){ vec3 c=tm(texture(uCur,vUv).rgb), mn=c, mx=c;
        ivec2 I=ivec2(gl_FragCoord.xy), M=textureSize(uCur,0)-1; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; vec3 s=tm(texelFetch(uCur,clamp(I+ivec2(x,y),ivec2(0),M),0).rgb); mn=min(mn,s); mx=max(mx,s); }
        float d=texelFetch(uScene,ivec2(vUv*vec2(textureSize(uScene,0))),0).a; vec3 wp=uRo+rayDir(vUv)*min(d,5e4), q=wp-uPRo; float z=dot(q,uPF);   /* where this.G pixel was last frame */
        vec2 pu=vec2(dot(q,uPR)/uAspect,dot(q,uPU))/max(z,1e-3)*uZoom*.5+.5; float ok=step(0.,z)*step(0.,pu.x)*step(pu.x,1.)*step(0.,pu.y)*step(pu.y,1.);
        vec3 h=clamp(tm(texture(uHist,pu).rgb),mn,mx); o=vec4(itm(mix(c,h,uBlend*ok)),1.); }`);
      if (!T.cur || T.w !== w || T.h !== h) {
        for (const k of ['cur', 'a', 'b'])
          if (T[k])
            T[k].dispose();
        T.cur = geRT(w, h);
        T.a = geRT(w, h);
        T.b = geRT(w, h);
        T.w = w;
        T.h = h;
        T.valid = false;
      }
      return T;
    },
    /* v181: the resolve with two colour targets, the history (T.b) and the picture (out), so the copy pass is not needed; same numbers in both. False: the old way. */
    taaDirect(P, T, out, TU) {
      if ((P.taaDirect || GE_PA_TAA[1]) === GE_PA_TAA[0] || !out || !out.tex || out.w !== T.w || out.h !== T.h || T.direct === false)
        return false;
      if (!T.prog2)
        try {
          T.prog2 = geProgram(T.src.replace('out vec4 o;', 'layout(location=0) out vec4 o; layout(location=1) out vec4 o1;').replace(/\}\s*$/, ' o1=o; }'));
        }
        catch (e) {
          T.direct = false;
          return false;
        }
      const M = T.mrt || (T.mrt = new Map()), key = T.b.tex, f = M.get(key);
      let fb = f && f.out === out.tex ? f.fb : null;
      if (!fb) {
        if (f)
          gl.deleteFramebuffer(f.fb);
        if (M.size > 4) {
          for (const v of M.values())
            gl.deleteFramebuffer(v.fb);
          M.clear();
        }
        fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.b.tex, 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, out.tex, 0);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          gl.deleteFramebuffer(fb);
          T.direct = false;
          return false;
        }
        M.set(key, { fb, out: out.tex });
      }
      use(T.prog2, TU);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, T.w, T.h);
      gl.bindVertexArray(quadVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    /* blend this.G frame (in T.cur) with the history, write the result to the history and to out */
    taaResolve(P, eye, cam, zoom, aspect, scT, out) {
      const T = this.taa, prev = this.G.pcamPrev || { ro: eye, f: cam.f, r: cam.r, u: cam.u }, far = this.G.taaCut || Math.hypot(eye[0] - prev.ro[0], eye[1] - prev.ro[1], eye[2] - prev.ro[2]) > Math.max(30, (P.camDist || 10) * .5);
      this.G.taaCut = false; /* a camera cut (rigs) starts again too */ /* a jump: start again */
      const TU = { ...FXR.camU(eye, cam, zoom, aspect), uCur: { tex: T.cur.tex }, uHist: { tex: T.a.tex }, uScene: { tex: scT.tex || scT }, uPRo: prev.ro, uPF: prev.f, uPR: prev.r, uPU: prev.u, uPx: [1 / T.w, 1 / T.h], uBlend: T.valid && !far ? (P.taaBlend ?? .88) : 0 };
      if (this.R.taaSharp && this.R.taaSharp.resolve(this, P, T, TU, out)) {
        const t = T.a;
        T.a = T.b;
        T.b = t;
        T.valid = true;
        return;
      } /* v185: the sharp resolve (renderer/pe_taa_sharp.js); the classic one below stays as the other kind */
      if (this.taaDirect(P, T, out, TU))
        gePA('anti-aliasing (TAA) resolve');
      else { /* v181: one pass writes the history and the picture (setting taaDirect) */
        pass(T.prog, TU, T.b);
        gePA('anti-aliasing (TAA) resolve');
        pass(PP.blit, { uSrc: T.b }, out);
      } /* v185: the target itself (a bare texture was not bound, so this copied the unresolved frame) */
      const t = T.a;
      T.a = T.b;
      T.b = t;
      T.valid = true;
    }
  } });
Predator.freshIf('renderer', function () {
  if (this.taa)
    this.taa.valid = false;
  this.pcamPrev = null;
}); /* anti-aliasing history */
