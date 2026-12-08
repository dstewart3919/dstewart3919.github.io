import{n as e,t}from"./zoom-in-B_NTO-FP.js";import{m as n,o as r,p as i}from"./index-Pj2CbuM2.js";import{E as a,G as o,I as s,J as c,O as l,P as ee,R as u,Y as te,a as d,i as f,k as ne,nt as p,q as re,rt as ie,t as ae,v as oe,y as se,z as ce}from"./three.module-6KOd9aZC.js";import{n as le,r as ue,t as de}from"./RenderPass-COVC86Ru.js";import{t as fe}from"./OutputPass-Bt9xP7dm.js";import{t as pe}from"./UnrealBloomPass-7-BKWcav.js";import{n as m}from"./play-hud-BO6BrVu4.js";import{M as h,N as g,S as _,f as v,t as y,v as b}from"./site-shell-BXbUiLFR.js";import{i as x,t as S}from"./progress-0GyZVQ43.js";var C=n(i(),1),w=r(),T=16e3,E=2400,me=1.6,he=48,ge=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,_e=`
uniform float uTime;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float th = atan(p.y, p.x);
  if (r > 1.12) discard;

  float n1 = noise(p * 9.0 + uTime * 0.02);
  float n2 = noise(p * 18.0 - uTime * 0.015);

  float bulge = exp(-r * r * 22.0);
  float bar = exp(-p.y * p.y * 90.0) * exp(-p.x * p.x * 4.2) * smoothstep(0.46, 0.04, r);

  float arms = 0.0;
  float dust = 0.0;
  for (int i = 0; i < 4; i++) {
    float a0 = float(i) * 1.5707963;
    float spiral = th - 2.85 * log(max(r, 0.04)) - a0;
    spiral = abs(mod(spiral + 3.14159265, 6.2831853) - 3.14159265);
    float arm = exp(-spiral * spiral * 18.0) * smoothstep(1.02, 0.08, r);
    arms += arm;
    float lane = abs(mod(spiral + 0.12, 6.2831853) - 3.14159265);
    dust += exp(-lane * lane * 28.0) * smoothstep(0.92, 0.14, r);
  }

  float disk = exp(-r * 3.1) * (0.1 + 0.12 * n1);
  vec3 bulgeCol = vec3(1.0, 0.76, 0.38);
  vec3 barCol = vec3(1.0, 0.68, 0.32);
  vec3 armCol = vec3(0.48, 0.72, 1.0);
  vec3 hii = vec3(1.0, 0.42, 0.55);
  vec3 dustCol = vec3(0.04, 0.02, 0.015);

  vec3 col = bulgeCol * bulge * 1.6;
  col += barCol * bar * 0.7;
  col += armCol * arms * (0.85 + 0.25 * n2);
  col += hii * arms * n1 * 0.22;
  col += vec3(0.03, 0.025, 0.02) * disk;
  col = mix(col, dustCol, clamp(dust * 0.62, 0.0, 0.75));

  float clear = smoothstep(0.035, 0.16, r);
  col *= clear;
  float alpha = (bulge * 0.7 + bar * 0.35 + arms * 0.55 + disk * 0.28) * clear;
  alpha *= smoothstep(1.1, 0.18, r);
  alpha = clamp(alpha, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}
`,ve=`
attribute float aSize;
attribute vec3 aColor;
uniform float uScale;
varying vec3 vColor;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uScale / max(0.8, -mv.z), 1.0, 28.0);
  gl_Position = projectionMatrix * mv;
}
`,ye=`
varying vec3 vColor;
void main() {
  vec2 p = gl_PointCoord - vec2(0.5);
  float d = length(p);
  float core = smoothstep(0.18, 0.0, d);
  float halo = smoothstep(0.5, 0.0, d);
  float a = core + halo * 0.45;
  if (a < 0.03) discard;
  vec3 col = vColor * (core * 2.6 + halo * 0.5);
  gl_FragColor = vec4(col, a);
}
`,be=`
uniform float uTime;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float th = atan(p.y, p.x);
  float inner = 0.3;
  float outer = 0.98;
  if (r < inner || r > outer) discard;

  float spin = th + uTime * 1.35 + log(max(r, 0.2)) * 4.2;
  float n = noise(vec2(spin * 1.4, r * 8.0 - uTime * 0.35));
  float bands = 0.55 + 0.45 * sin(spin * 7.0 + n * 5.0);
  float heat = smoothstep(outer, inner, r);
  vec3 outerCol = vec3(0.85, 0.22, 0.04);
  vec3 midCol = vec3(1.15, 0.55, 0.12);
  vec3 innerCol = vec3(1.7, 1.15, 0.72);
  vec3 col = mix(outerCol, midCol, smoothstep(0.45, 0.7, heat));
  col = mix(col, innerCol, smoothstep(0.72, 1.0, heat));
  float beam = 0.28 + 1.45 * pow(max(0.0, cos(th - uTime * 0.55)), 1.6);
  col *= bands * beam * (0.75 + n * 0.5);
  float ring = exp(-pow((r - inner - 0.035) / 0.03, 2.0));
  col += vec3(1.8, 1.45, 1.05) * ring;
  float alpha = smoothstep(outer, outer - 0.14, r) * smoothstep(inner, inner + 0.025, r);
  gl_FragColor = vec4(col, alpha * 0.92);
}
`,xe=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,Se=`
uniform sampler2D tDiffuse;
uniform vec2 uHole;
uniform float uRadius;
uniform float uAspect;
uniform float uTime;
varying vec2 vUv;

void main() {
  vec2 d = vUv - uHole;
  d.x *= uAspect;
  float r = length(d);
  vec2 dir = r > 0.0001 ? d / r : vec2(0.0);
  dir.x /= uAspect;
  float bend = (uRadius * uRadius * 1.15) / max(r, uRadius * 0.45);
  bend = min(bend, uRadius * 2.4);
  float fall = smoothstep(uRadius * 7.5, uRadius * 1.15, r);
  vec2 suv = clamp(vUv + dir * bend * fall, 0.0, 1.0);
  vec3 col = texture2D(tDiffuse, suv).rgb;
  float photon = exp(-pow((r - uRadius * 1.62) / (uRadius * 0.09), 2.0));
  float echo = exp(-pow((r - uRadius * 2.15) / (uRadius * 0.16), 2.0));
  float th = atan(d.y, d.x);
  float hot = 0.55 + 0.45 * sin(th * 3.0 - uTime * 4.0);
  col += vec3(1.35, 0.82, 0.42) * photon * hot * 1.8;
  col += vec3(0.45, 0.62, 1.15) * echo * 0.45;
  float shadow = smoothstep(uRadius * 1.12, uRadius * 0.86, r);
  col *= 1.0 - shadow;
  gl_FragColor = vec4(col, 1.0);
}
`;function Ce(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}function D(e){return Math.sqrt(-2*Math.log(Math.max(1e-6,e())))*Math.cos(Math.PI*2*e())}function O(){let n=(0,C.useRef)(null),r=(0,C.useRef)(null),i=(0,C.useRef)(null),y=(0,C.useRef)(()=>void 0),[O,k]=(0,C.useState)(0),[A,j]=(0,C.useState)(0);(0,C.useEffect)(()=>{k(x().play.galaxy)},[]),(0,C.useEffect)(()=>{let e=n.current,t=r.current;if(!e||!t)return;let m=new ae({canvas:e,antialias:!0,alpha:!1,powerPreference:`high-performance`});m.setClearColor(0,1),m.outputColorSpace=o,m.toneMapping=4,m.toneMappingExposure=.92;let h=new re;h.fog=new oe(0,.012);let g=new ee(48,1,.2,400),_={last:performance.now()},v=!0,b=0,x={dist:16.5,polar:.46,az:.22,tx:0,ty:0,tz:0};y.current=e=>{x.dist=a.clamp(x.dist*e,me,he)};let S=Ce(7),C=new Float32Array(T*3),w=new Float32Array(T*3),O=new Float32Array(T),k=new Float32Array(T),A=new Float32Array(T),j=new Float32Array(T),M=new Float32Array(T);for(let e=0;e<T;e+=1){let t=S(),n,r,i,a,o,s,c;if(t<.1)n=.95+Math.abs(D(S))*.7,r=S()*Math.PI*2,i=1,a=.72+S()*.16,o=.38+S()*.16,s=1.1+S()*1.6,c=D(S)*.08;else if(t<.9){let e=Math.floor(S()*4),t=.28+S()*4.4;n=.2*Math.exp(.34*t)*(.86+S()*.28),n<.98&&(n=.98+S()*.85),r=t+Math.PI*.5*e+D(S)*.08;let l=S();l>.78?(i=1,a=.82,o=.55):l>.45?(i=.62+S()*.2,a=.78+S()*.15,o=1):(i=.95,a=.55+S()*.2,o=.62),s=.7+S()*1.6,c=D(S)*(.05+.12*Math.exp(-n*.35))}else n=3.2+S()*5.4,r=S()*Math.PI*2,i=.55+S()*.3,a=.62+S()*.25,o=.95,s=.45+S()*.8,c=D(S)*.9;k[e]=n,A[e]=r,j[e]=1.15/(.45+n*1.35),M[e]=c,O[e]=s,w[e*3]=i,w[e*3+1]=a,w[e*3+2]=o,C[e*3]=Math.cos(r)*n,C[e*3+1]=c,C[e*3+2]=Math.sin(r)*n}let N=new d;N.setAttribute(`position`,new f(C,3)),N.setAttribute(`aColor`,new f(w,3)),N.setAttribute(`aSize`,new f(O,1));let P=new c({uniforms:{uScale:{value:90}},vertexShader:ve,fragmentShader:ye,transparent:!0,depthWrite:!1,blending:2}),we=new u(N,P),F=new Float32Array(E*3),I=new Float32Array(E*3),Te=new Float32Array(E);for(let e=0;e<E;e+=1){let t=8+S()*28,n=S()*Math.PI*2,r=Math.acos(2*S()-1);F[e*3]=t*Math.sin(r)*Math.cos(n),F[e*3+1]=t*Math.cos(r),F[e*3+2]=t*Math.sin(r)*Math.sin(n);let i=S();I[e*3]=.55+i*.4,I[e*3+1]=.6+i*.3,I[e*3+2]=.9,Te[e]=.5+S()*1.1}let L=new d;L.setAttribute(`position`,new f(F,3)),L.setAttribute(`aColor`,new f(I,3)),L.setAttribute(`aSize`,new f(Te,1));let Ee=new u(L,P),De=new c({uniforms:{uTime:{value:0}},vertexShader:ge,fragmentShader:_e,transparent:!0,depthWrite:!1,blending:2,side:2}),Oe=new l(new s(16.5,16.5,1,1),De);Oe.rotation.x=-Math.PI/2;let R=.72,ke=new l(new te(R,48,32),new ne({color:0})),Ae=new c({uniforms:{uTime:{value:0}},vertexShader:ge,fragmentShader:be,transparent:!0,depthWrite:!1,blending:2,side:2}),z=new l(new s(5.4,5.4,1,1),Ae);z.rotation.x=-Math.PI/2,z.position.y=.03;let B=new Float32Array(1920),V=new Float32Array(1920),je=new Float32Array(640),H=new Float32Array(640),U=new Float32Array(640),Me=new Float32Array(640);for(let e=0;e<640;e+=1){let t=R*1.15+S()*1.7;H[e]=t,U[e]=S()*Math.PI*2,Me[e]=2.4/(.25+t),je[e]=1.4+S()*2.2;let n=1-(t-R)/1.8;V[e*3]=1,V[e*3+1]=.35+n*.5,V[e*3+2]=.12+n*.35,B[e*3]=Math.cos(U[e])*t,B[e*3+1]=D(S)*.03,B[e*3+2]=Math.sin(U[e])*t}let W=new d;W.setAttribute(`position`,new f(B,3)),W.setAttribute(`aColor`,new f(V,3)),W.setAttribute(`aSize`,new f(je,1));let Ne=new u(W,P),Pe=new d,G=new Float32Array(48);for(let e=0;e<16;e+=1){let t=e/16*Math.PI*2,n=e===0?0:.08+e%4*.07;G[e*3]=Math.cos(t)*n,G[e*3+1]=e%3*.02,G[e*3+2]=Math.sin(t)*n}Pe.setAttribute(`position`,new f(G,3));let Fe=new ce({color:0xfff4c2,size:.34,sizeAttenuation:!0,transparent:!0,blending:2,depthWrite:!1}),K=new u(Pe,Fe);K.position.set(4.6,.16,1.4);let q=new ie,J=new se;J.add(Oe,we,z,Ne,ke,K),J.rotation.x=.42,J.rotation.z=.12,h.add(J,Ee);let Y=new le(m);Y.addPass(new de(h,g));let X=new ue({uniforms:{tDiffuse:{value:null},uHole:{value:new p(.5,.5)},uRadius:{value:.08},uAspect:{value:1},uTime:{value:0}},vertexShader:xe,fragmentShader:Se});Y.addPass(X);let Ie=new pe(new p(1,1),.7,.55,.18);Y.addPass(Ie),Y.addPass(new fe);let Le=()=>{let e=t.getBoundingClientRect(),n=Math.max(1,Math.floor(e.width)),r=Math.max(1,Math.floor(e.height)),i=Math.min(2,window.devicePixelRatio||1);m.setPixelRatio(i),m.setSize(n,r,!1),Y.setSize(n,r),g.aspect=n/r,g.updateProjectionMatrix(),P.uniforms.uScale.value=Math.min(n,r)*.12};Le();let Re=new ResizeObserver(Le);Re.observe(t);let Z=new Map,Q=null,ze=e=>{let n=t.getBoundingClientRect();return{x:e.clientX-n.left,y:e.clientY-n.top}},Be=t=>{if(e.setPointerCapture(t.pointerId),Z.set(t.pointerId,ze(t)),Z.size===2){let[e,t]=[...Z.values()];Q=Math.hypot(e.x-t.x,e.y-t.y)}},Ve=e=>{let t=Z.get(e.pointerId);if(!t)return;let n=ze(e);if(Z.size===1)x.az+=(n.x-t.x)*.004,x.polar=a.clamp(x.polar+(n.y-t.y)*.003,.18,1.05),Z.set(e.pointerId,n);else if(Z.size===2&&Q){Z.set(e.pointerId,n);let[t,r]=[...Z.values()],i=Math.hypot(t.x-r.x,t.y-r.y);x.dist=a.clamp(x.dist*(Q/i),me,he),Q=i}},$=e=>{Z.delete(e.pointerId),Q=null},He=e=>{e.preventDefault(),x.dist=a.clamp(x.dist*(e.deltaY<0?.92:1.08),me,he)};e.addEventListener(`pointerdown`,Be),e.addEventListener(`pointermove`,Ve),e.addEventListener(`pointerup`,$),e.addEventListener(`pointercancel`,$),e.addEventListener(`wheel`,He,{passive:!1});let Ue=N.getAttribute(`position`),We=e=>{if(!v)return;let n=Math.min(.05,(e-_.last)/1e3);_.last=e,De.uniforms.uTime.value=e*.001,Ae.uniforms.uTime.value=e*.001;let r=Ue.array;for(let e=0;e<T;e+=1){A[e]+=j[e]*n;let t=k[e],i=A[e];r[e*3]=Math.cos(i)*t,r[e*3+1]=M[e],r[e*3+2]=Math.sin(i)*t}Ue.needsUpdate=!0;let o=W.getAttribute(`position`),s=o.array;for(let t=0;t<640;t+=1){U[t]=(U[t]??0)+(Me[t]??0)*n,H[t]=(H[t]??1)-n*.12,(H[t]??0)<R*1.08&&(H[t]=R*1.15+Math.random()*1.7);let r=H[t],i=U[t];s[t*3]=Math.cos(i)*r,s[t*3+1]=Math.sin(i*3+e*.002)*.03,s[t*3+2]=Math.sin(i)*r}o.needsUpdate=!0,J.rotation.y+=n*.012;let c=.82+Math.sin(e*.006)*.28;K.scale.setScalar(c),K.getWorldPosition(q),q.project(g);let l=i.current;if(l){let e=t.getBoundingClientRect();l.style.left=`${(q.x*.5+.5)*e.width}px`,l.style.top=`${(-q.y*.5+.5)*e.height}px`,l.style.opacity=q.z<1?`1`:`0`}let ee=Math.sin(x.polar)*Math.sin(x.az)*x.dist,u=Math.cos(x.polar)*x.dist,te=Math.sin(x.polar)*Math.cos(x.az)*x.dist;g.position.set(ee,u,te),g.lookAt(0,0,0);let d=new ie(0,0,0).project(g),f=Math.max(.001,g.position.length()),ne=Math.atan(R/f),p=a.degToRad(g.fov);X.uniforms.uHole.value.set(d.x*.5+.5,d.y*.5+.5),X.uniforms.uAspect.value=g.aspect,X.uniforms.uRadius.value=Math.min(ne/p,.26),X.uniforms.uTime.value=e*.001,Y.render(),b=requestAnimationFrame(We)};return b=requestAnimationFrame(We),()=>{v=!1,cancelAnimationFrame(b),Re.disconnect(),e.removeEventListener(`pointerdown`,Be),e.removeEventListener(`pointermove`,Ve),e.removeEventListener(`pointerup`,$),e.removeEventListener(`pointercancel`,$),e.removeEventListener(`wheel`,He),N.dispose(),L.dispose(),W.dispose(),Oe.geometry.dispose(),z.geometry.dispose(),ke.geometry.dispose(),P.dispose(),De.dispose(),Ae.dispose(),Pe.dispose(),Fe.dispose(),ke.material.dispose(),Y.dispose(),m.dispose()}},[]);let M=()=>{b(),h(),v.tap(),_(`You are here. We live here.`)},N=()=>{b(),h(),_(`This is the Milky Way Galaxy.`),v.tap(),j(e=>e+1),k(S(`galaxy`).play.galaxy)};return(0,w.jsxs)(w.Fragment,{children:[(0,w.jsx)(m,{title:`Milky Way`,hint:`A black hole sits in the center. Drag to tilt. Pinch or scroll to zoom.`,prompt:(0,w.jsx)(`p`,{className:`font-display text-title font-semibold sm:text-display`,children:`Our home galaxy`}),onHear:N,streak:A,rounds:O}),(0,w.jsxs)(`div`,{ref:r,className:`draw-surface relative mt-3 h-[max(22rem,calc(100dvh-16rem))] overflow-hidden rounded-xl bg-black shadow-card md:h-[max(28rem,calc(100dvh-14rem))]`,"data-camera-zoom":``,children:[(0,w.jsx)(`canvas`,{ref:n,className:`absolute inset-0 h-full w-full touch-none`}),(0,w.jsx)(`button`,{ref:i,type:`button`,onPointerDown:e=>e.stopPropagation(),onClick:M,className:`absolute z-20 -translate-x-1/2 -translate-y-[130%] whitespace-nowrap rounded-full bg-ink/75 px-3 py-1 font-display text-sm font-semibold text-amber-100 opacity-0 shadow-card`,children:`You are here`}),(0,w.jsx)(`button`,{type:`button`,onPointerDown:N,className:`absolute bottom-4 left-1/2 z-10 max-w-[min(92%,22rem)] -translate-x-1/2 rounded-card bg-ink/60 px-5 py-2.5 text-center font-display text-xl font-semibold italic text-surface shadow-card backdrop-blur-sm sm:text-2xl`,children:`Milky Way Galaxy`}),(0,w.jsxs)(`div`,{className:`absolute right-3 top-3 z-10 flex gap-2`,children:[(0,w.jsx)(g,{variant:`paper`,size:`icon`,"aria-label":`Zoom in`,onPointerDown:()=>y.current(.86),children:(0,w.jsx)(t,{className:`size-5`})}),(0,w.jsx)(g,{variant:`paper`,size:`icon`,"aria-label":`Zoom out`,onPointerDown:()=>y.current(1.16),children:(0,w.jsx)(e,{className:`size-5`})})]})]})]})}function k(){return(0,w.jsx)(y,{children:(0,w.jsx)(O,{})})}export{k as component};