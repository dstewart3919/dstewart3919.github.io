import{M as e,S as t,f as n,j as r,t as i,v as a}from"./site-shell-BOfpZqJR.js";import{n as o,t as s}from"./zoom-in-CxzLJEcj.js";import{m as c,o as l,p as u}from"./index-CRtti8ik.js";import{n as d}from"./play-hud-Cdb5TqX7.js";import{i as f,t as p}from"./progress-8PvWiEcK.js";import{E as m,G as ee,I as h,J as g,O as _,P as te,R as v,Y as ne,a as y,i as b,k as re,nt as ie,q as ae,rt as oe,t as se,v as ce,y as le,z as ue}from"./three.module-BMkT0l_4.js";import{n as de,r as fe,t as pe}from"./RenderPass-ZQf4t8uo.js";import{t as me}from"./OutputPass-CFM0m7ZZ.js";import{t as he}from"./UnrealBloomPass-BBzIfL96.js";var x=c(u(),1),S=l(),C=16e3,w=2400,T=1.6,E=48,ge=`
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
`;function Ce(e){let t=e>>>0;return()=>{t=t+1831565813>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}function D(e){return Math.sqrt(-2*Math.log(Math.max(1e-6,e())))*Math.cos(Math.PI*2*e())}function O(){let i=(0,x.useRef)(null),c=(0,x.useRef)(null),l=(0,x.useRef)(null),u=(0,x.useRef)(()=>void 0),[O,k]=(0,x.useState)(0),[A,we]=(0,x.useState)(0);(0,x.useEffect)(()=>{k(f().play.galaxy)},[]),(0,x.useEffect)(()=>{let e=i.current,t=c.current;if(!e||!t)return;let n=new se({canvas:e,antialias:!0,alpha:!1,powerPreference:`high-performance`});n.setClearColor(0,1),n.outputColorSpace=ee,n.toneMapping=4,n.toneMappingExposure=.92;let r=new ae;r.fog=new ce(0,.012);let a=new te(48,1,.2,400),o={last:performance.now()},s=!0,d=0,f={dist:16.5,polar:.46,az:.22,tx:0,ty:0,tz:0};u.current=e=>{f.dist=m.clamp(f.dist*e,T,E)};let p=Ce(7),x=new Float32Array(C*3),S=new Float32Array(C*3),O=new Float32Array(C),k=new Float32Array(C),A=new Float32Array(C),we=new Float32Array(C),Te=new Float32Array(C);for(let e=0;e<C;e+=1){let t=p(),n,r,i,a,o,s,c;if(t<.1)n=.95+Math.abs(D(p))*.7,r=p()*Math.PI*2,i=1,a=.72+p()*.16,o=.38+p()*.16,s=1.1+p()*1.6,c=D(p)*.08;else if(t<.9){let e=Math.floor(p()*4),t=.28+p()*4.4;n=.2*Math.exp(.34*t)*(.86+p()*.28),n<.98&&(n=.98+p()*.85),r=t+Math.PI*.5*e+D(p)*.08;let l=p();l>.78?(i=1,a=.82,o=.55):l>.45?(i=.62+p()*.2,a=.78+p()*.15,o=1):(i=.95,a=.55+p()*.2,o=.62),s=.7+p()*1.6,c=D(p)*(.05+.12*Math.exp(-n*.35))}else n=3.2+p()*5.4,r=p()*Math.PI*2,i=.55+p()*.3,a=.62+p()*.25,o=.95,s=.45+p()*.8,c=D(p)*.9;k[e]=n,A[e]=r,we[e]=1.15/(.45+n*1.35),Te[e]=c,O[e]=s,S[e*3]=i,S[e*3+1]=a,S[e*3+2]=o,x[e*3]=Math.cos(r)*n,x[e*3+1]=c,x[e*3+2]=Math.sin(r)*n}let j=new y;j.setAttribute(`position`,new b(x,3)),j.setAttribute(`aColor`,new b(S,3)),j.setAttribute(`aSize`,new b(O,1));let M=new g({uniforms:{uScale:{value:90}},vertexShader:ve,fragmentShader:ye,transparent:!0,depthWrite:!1,blending:2}),Ee=new v(j,M),N=new Float32Array(w*3),P=new Float32Array(w*3),De=new Float32Array(w);for(let e=0;e<w;e+=1){let t=8+p()*28,n=p()*Math.PI*2,r=Math.acos(2*p()-1);N[e*3]=t*Math.sin(r)*Math.cos(n),N[e*3+1]=t*Math.cos(r),N[e*3+2]=t*Math.sin(r)*Math.sin(n);let i=p();P[e*3]=.55+i*.4,P[e*3+1]=.6+i*.3,P[e*3+2]=.9,De[e]=.5+p()*1.1}let F=new y;F.setAttribute(`position`,new b(N,3)),F.setAttribute(`aColor`,new b(P,3)),F.setAttribute(`aSize`,new b(De,1));let Oe=new v(F,M),I=new g({uniforms:{uTime:{value:0}},vertexShader:ge,fragmentShader:_e,transparent:!0,depthWrite:!1,blending:2,side:2}),L=new _(new h(16.5,16.5,1,1),I);L.rotation.x=-Math.PI/2;let R=.72,ke=new _(new ne(R,48,32),new re({color:0})),Ae=new g({uniforms:{uTime:{value:0}},vertexShader:ge,fragmentShader:be,transparent:!0,depthWrite:!1,blending:2,side:2}),z=new _(new h(5.4,5.4,1,1),Ae);z.rotation.x=-Math.PI/2,z.position.y=.03;let B=new Float32Array(1920),V=new Float32Array(1920),je=new Float32Array(640),H=new Float32Array(640),U=new Float32Array(640),Me=new Float32Array(640);for(let e=0;e<640;e+=1){let t=R*1.15+p()*1.7;H[e]=t,U[e]=p()*Math.PI*2,Me[e]=2.4/(.25+t),je[e]=1.4+p()*2.2;let n=1-(t-R)/1.8;V[e*3]=1,V[e*3+1]=.35+n*.5,V[e*3+2]=.12+n*.35,B[e*3]=Math.cos(U[e])*t,B[e*3+1]=D(p)*.03,B[e*3+2]=Math.sin(U[e])*t}let W=new y;W.setAttribute(`position`,new b(B,3)),W.setAttribute(`aColor`,new b(V,3)),W.setAttribute(`aSize`,new b(je,1));let Ne=new v(W,M),Pe=new y,G=new Float32Array(48);for(let e=0;e<16;e+=1){let t=e/16*Math.PI*2,n=e===0?0:.08+e%4*.07;G[e*3]=Math.cos(t)*n,G[e*3+1]=e%3*.02,G[e*3+2]=Math.sin(t)*n}Pe.setAttribute(`position`,new b(G,3));let Fe=new ue({color:16774338,size:.34,sizeAttenuation:!0,transparent:!0,blending:2,depthWrite:!1}),K=new v(Pe,Fe);K.position.set(4.6,.16,1.4);let q=new oe,J=new le;J.add(L,Ee,z,Ne,ke,K),J.rotation.x=.42,J.rotation.z=.12,r.add(J,Oe);let Y=new de(n);Y.addPass(new pe(r,a));let X=new fe({uniforms:{tDiffuse:{value:null},uHole:{value:new ie(.5,.5)},uRadius:{value:.08},uAspect:{value:1},uTime:{value:0}},vertexShader:xe,fragmentShader:Se});Y.addPass(X);let Ie=new he(new ie(1,1),.7,.55,.18);Y.addPass(Ie),Y.addPass(new me);let Le=()=>{let e=t.getBoundingClientRect(),r=Math.max(1,Math.floor(e.width)),i=Math.max(1,Math.floor(e.height)),o=Math.min(2,window.devicePixelRatio||1);n.setPixelRatio(o),n.setSize(r,i,!1),Y.setSize(r,i),a.aspect=r/i,a.updateProjectionMatrix(),M.uniforms.uScale.value=Math.min(r,i)*.12};Le();let Re=new ResizeObserver(Le);Re.observe(t);let Z=new Map,Q=null,ze=e=>{let n=t.getBoundingClientRect();return{x:e.clientX-n.left,y:e.clientY-n.top}},Be=t=>{if(e.setPointerCapture(t.pointerId),Z.set(t.pointerId,ze(t)),Z.size===2){let[e,t]=[...Z.values()];Q=Math.hypot(e.x-t.x,e.y-t.y)}},Ve=e=>{let t=Z.get(e.pointerId);if(!t)return;let n=ze(e);if(Z.size===1)f.az+=(n.x-t.x)*.004,f.polar=m.clamp(f.polar+(n.y-t.y)*.003,.18,1.05),Z.set(e.pointerId,n);else if(Z.size===2&&Q){Z.set(e.pointerId,n);let[t,r]=[...Z.values()],i=Math.hypot(t.x-r.x,t.y-r.y);f.dist=m.clamp(f.dist*(Q/i),T,E),Q=i}},$=e=>{Z.delete(e.pointerId),Q=null},He=e=>{e.preventDefault(),f.dist=m.clamp(f.dist*(e.deltaY<0?.92:1.08),T,E)};e.addEventListener(`pointerdown`,Be),e.addEventListener(`pointermove`,Ve),e.addEventListener(`pointerup`,$),e.addEventListener(`pointercancel`,$),e.addEventListener(`wheel`,He,{passive:!1});let Ue=j.getAttribute(`position`),We=e=>{if(!s)return;let n=Math.min(.05,(e-o.last)/1e3);o.last=e,I.uniforms.uTime.value=e*.001,Ae.uniforms.uTime.value=e*.001;let r=Ue.array;for(let e=0;e<C;e+=1){A[e]+=we[e]*n;let t=k[e],i=A[e];r[e*3]=Math.cos(i)*t,r[e*3+1]=Te[e],r[e*3+2]=Math.sin(i)*t}Ue.needsUpdate=!0;let i=W.getAttribute(`position`),c=i.array;for(let t=0;t<640;t+=1){U[t]=(U[t]??0)+(Me[t]??0)*n,H[t]=(H[t]??1)-n*.12,(H[t]??0)<R*1.08&&(H[t]=R*1.15+Math.random()*1.7);let r=H[t],i=U[t];c[t*3]=Math.cos(i)*r,c[t*3+1]=Math.sin(i*3+e*.002)*.03,c[t*3+2]=Math.sin(i)*r}i.needsUpdate=!0,J.rotation.y+=n*.012;let u=.82+Math.sin(e*.006)*.28;K.scale.setScalar(u),K.getWorldPosition(q),q.project(a);let p=l.current;if(p){let e=t.getBoundingClientRect();p.style.left=`${(q.x*.5+.5)*e.width}px`,p.style.top=`${(-q.y*.5+.5)*e.height}px`,p.style.opacity=q.z<1?`1`:`0`}let ee=Math.sin(f.polar)*Math.sin(f.az)*f.dist,h=Math.cos(f.polar)*f.dist,g=Math.sin(f.polar)*Math.cos(f.az)*f.dist;a.position.set(ee,h,g),a.lookAt(0,0,0);let _=new oe(0,0,0).project(a),te=Math.max(.001,a.position.length()),v=Math.atan(R/te),ne=m.degToRad(a.fov);X.uniforms.uHole.value.set(_.x*.5+.5,_.y*.5+.5),X.uniforms.uAspect.value=a.aspect,X.uniforms.uRadius.value=Math.min(v/ne,.26),X.uniforms.uTime.value=e*.001,Y.render(),d=requestAnimationFrame(We)};return d=requestAnimationFrame(We),()=>{s=!1,cancelAnimationFrame(d),Re.disconnect(),e.removeEventListener(`pointerdown`,Be),e.removeEventListener(`pointermove`,Ve),e.removeEventListener(`pointerup`,$),e.removeEventListener(`pointercancel`,$),e.removeEventListener(`wheel`,He),j.dispose(),F.dispose(),W.dispose(),L.geometry.dispose(),z.geometry.dispose(),ke.geometry.dispose(),M.dispose(),I.dispose(),Ae.dispose(),Pe.dispose(),Fe.dispose(),ke.material.dispose(),Y.dispose(),n.dispose()}},[]);let Te=()=>{a(),r(),n.tap(),t(`You are here. We live here.`)},j=()=>{a(),r(),t(`This is the Milky Way Galaxy.`),n.tap(),we(e=>e+1),k(p(`galaxy`).play.galaxy)};return(0,S.jsxs)(S.Fragment,{children:[(0,S.jsx)(d,{title:`Milky Way`,hint:`A black hole sits in the center. Drag to tilt. Pinch or scroll to zoom.`,prompt:(0,S.jsx)(`p`,{className:`font-display text-title font-semibold sm:text-display`,children:`Our home galaxy`}),onHear:j,streak:A,rounds:O}),(0,S.jsxs)(`div`,{ref:c,className:`draw-surface relative mt-3 h-[max(22rem,calc(100dvh-16rem))] overflow-hidden rounded-xl bg-black shadow-card md:h-[max(28rem,calc(100dvh-14rem))]`,"data-camera-zoom":``,children:[(0,S.jsx)(`canvas`,{ref:i,className:`absolute inset-0 h-full w-full touch-none`}),(0,S.jsx)(`button`,{ref:l,type:`button`,onPointerDown:e=>e.stopPropagation(),onClick:Te,className:`absolute z-20 -translate-x-1/2 -translate-y-[130%] whitespace-nowrap rounded-full bg-ink/75 px-3 py-1 font-display text-sm font-semibold text-amber-100 opacity-0 shadow-card`,children:`You are here`}),(0,S.jsx)(`button`,{type:`button`,onPointerDown:j,className:`absolute bottom-4 left-1/2 z-10 max-w-[min(92%,22rem)] -translate-x-1/2 rounded-card bg-ink/60 px-5 py-2.5 text-center font-display text-xl font-semibold italic text-surface shadow-card backdrop-blur-sm sm:text-2xl`,children:`Milky Way Galaxy`}),(0,S.jsxs)(`div`,{className:`absolute right-3 top-3 z-10 flex gap-2`,children:[(0,S.jsx)(e,{variant:`paper`,size:`icon`,"aria-label":`Zoom in`,onPointerDown:()=>u.current(.86),children:(0,S.jsx)(s,{className:`size-5`})}),(0,S.jsx)(e,{variant:`paper`,size:`icon`,"aria-label":`Zoom out`,onPointerDown:()=>u.current(1.16),children:(0,S.jsx)(o,{className:`size-5`})})]})]})]})}function k(){return(0,S.jsx)(i,{children:(0,S.jsx)(O,{})})}export{k as component};