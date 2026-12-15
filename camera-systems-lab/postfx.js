// Screen effects for the program view: the scene renders into an HDR target, then one full-screen pass adds what game and film cameras use:
// speed blur (radial, toward the centre), chromatic aberration (stronger at the edges), vignette, film grain, letterbox bars and a hit flash,
// then tone-maps to the screen exactly as the renderer would. Each camera asks for its own amounts (rig.fx); the hit flash and shake come from
// the shared trauma. Cost: one extra full-screen pass with 10 taps; off in the multi-view wall and when Screen effects is off.
import * as THREE from 'three';

export class PostFX {
  constructor(renderer, msaa) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: msaa ? 4 : 0 });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: this.rt.texture }, uBlur: { value: 0 }, uCA: { value: 0 }, uVig: { value: 0 }, uGrain: { value: 0 }, uBars: { value: 0 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color() }, uTime: { value: 0 }, uAsp: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `uniform sampler2D tSrc; uniform float uBlur, uCA, uVig, uGrain, uBars, uFlash, uTime, uAsp; uniform vec3 uFlashCol; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){ vec2 d=vUv-.5; float r=length(d*vec2(uAsp,1.));
          vec3 c=vec3(0.); float k=uBlur*.035*smoothstep(.05,.6,r);
          for(int i=0;i<10;i++){ float t=float(i)/9.; vec2 o=-d*k*t; float ca=uCA*.006*r;
            c+=vec3(texture2D(tSrc,vUv+o+d*ca).r,texture2D(tSrc,vUv+o).g,texture2D(tSrc,vUv+o-d*ca).b); }
          c/=10.; c*=1.-uVig*smoothstep(.25,.95,r); c=mix(c,uFlashCol*1.4,uFlash*smoothstep(.15,.85,r)*.8);
          c+=(h(vUv*vec2(1931.,1373.)+fract(uTime*7.1))-.5)*uGrain*.06*(c+.05);
          gl_FragColor=vec4(max(c,0.),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          if(abs(d.y)>.5-uBars) gl_FragColor=vec4(0.,0.,0.,1.); }`,
      depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
  }
  // fx: {blur, ca, vig, grain, bars}; trauma: the shared shake (for the flash); x,y,w,h in drawing-buffer pixels
  render(scene, camera, x, y, w, h, fx, trauma, t) {
    const r = this.r, pr = r.getPixelRatio(), W = Math.max(1, Math.round(w * pr)), H = Math.max(1, Math.round(h * pr));
    if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H);
    r.setRenderTarget(this.rt); r.setScissorTest(false); r.clear(); r.render(scene, camera); r.setRenderTarget(null);
    const u = this.mat.uniforms; u.uBlur.value = fx.blur || 0; u.uCA.value = fx.ca || 0; u.uVig.value = fx.vig ?? .2; u.uGrain.value = fx.grain ?? .35; u.uBars.value = fx.bars || 0;
    u.uFlash.value = trauma ? trauma.flash : 0; if (trauma) u.uFlashCol.value.copy(trauma.flashCol); u.uTime.value = t; u.uAsp.value = w / h;
    r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.setScissorTest(true); r.render(this.scene, this.cam);
  }
}
