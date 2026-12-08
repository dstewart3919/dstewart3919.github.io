import{m as e,o as t,p as n}from"./index-Pj2CbuM2.js";import{G as r,J as i,M as a,O as o,P as s,Q as c,R as l,U as u,X as ee,Y as d,Z as te,a as ne,c as re,i as ie,m as ae,n as oe,nt as se,o as ce,p as le,q as ue,t as de}from"./three.module-6KOd9aZC.js";import{n as fe,t as pe}from"./RenderPass-COVC86Ru.js";import{t as me}from"./OutputPass-Bt9xP7dm.js";import{t as he}from"./UnrealBloomPass-7-BKWcav.js";import{n as f}from"./play-hud-BO6BrVu4.js";import{M as p,N as m,P as h,S as g,f as _,t as v,v as y}from"./site-shell-BXbUiLFR.js";import{i as b,t as x}from"./progress-0GyZVQ43.js";var S=e(n(),1),C=29.530588853,w=Date.UTC(2e3,0,6,18,14,0),T=[{id:`new`,name:`New moon`,say:`New moon. The bright side faces away.`,at:0},{id:`wax-crescent`,name:`Waxing crescent`,say:`Waxing crescent. A small bright sliver.`,at:.125},{id:`first`,name:`First quarter`,say:`First quarter. The right half is bright.`,at:.25},{id:`wax-gibbous`,name:`Waxing gibbous`,say:`Waxing gibbous. Almost full.`,at:.375},{id:`full`,name:`Full moon`,say:`Full moon. The whole face is bright.`,at:.5},{id:`wan-gibbous`,name:`Waning gibbous`,say:`Waning gibbous. Still big, now shrinking.`,at:.625},{id:`last`,name:`Last quarter`,say:`Last quarter. The left half is bright.`,at:.75},{id:`wan-crescent`,name:`Waning crescent`,say:`Waning crescent. A small sliver is left.`,at:.875}];function E(e=Date.now()){return((e-w)/864e5%C+C)%C/C}function ge(e){let t=(e%1+1)%1,n=T[0],r=1;for(let e of T){let i=Math.abs(t-e.at);i>.5&&(i=1-i),i<r&&(n=e,r=i)}return n}var D=t(),_e=`
attribute float aSize;
attribute vec3 aColor;
uniform float uTime;
varying vec3 vColor;
varying float vTwinkle;
void main() {
  float tw = 0.62 + 0.38 * sin(uTime * (0.7 + aSize * 0.35) + position.x * 0.17 + position.y * 0.11);
  vTwinkle = tw;
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * tw * (720.0 / max(1.0, -mv.z));
  gl_Position = projectionMatrix * mv;
}
`,ve=`
varying vec3 vColor;
varying float vTwinkle;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = dot(p, p);
  if (d > 0.25) discard;
  float glow = smoothstep(0.25, 0.0, d);
  float core = smoothstep(0.05, 0.0, d);
  vec3 col = vColor * glow + vec3(1.0) * core;
  gl_FragColor = vec4(col, glow * vTwinkle);
}
`,ye=`
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;
uniform float uTime;
void main() {
  vUv = uv;
  float boil = 0.014 * sin(uTime * 2.1 + position.y * 9.0) * sin(uTime * 1.6 + position.x * 8.0);
  vec3 p = position + normal * boil;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`,be=`
uniform float uTime;
uniform sampler2D uTex;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  vec3 n = normalize(vNormal);
  vec2 uv = vUv + vec2(uTime * 0.02, uTime * 0.006);
  vec3 tex = texture2D(uTex, uv).rgb;
  float boil = 0.5 + 0.5 * sin(uTime * 2.8 + n.x * 10.0) * sin(uTime * 2.1 + n.z * 9.0);
  vec3 col = tex * (0.78 + 0.46 * boil);
  col += vec3(1.0, 0.52, 0.1) * boil * 0.18;
  float fres = pow(1.0 - max(dot(n, normalize(vViewDir)), 0.0), 2.15);
  col += vec3(1.0, 0.78, 0.32) * fres * 0.65;
  gl_FragColor = vec4(col, 1.0);
}
`,xe=`
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`,Se=`
uniform float uTime;
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 1.45);
  float pulse = 0.78 + 0.22 * sin(uTime * 1.55);
  vec3 col = vec3(1.0, 0.62, 0.16) * fres * pulse;
  gl_FragColor = vec4(col, fres * 0.42 * pulse);
}
`;function Ce(e){let t=document.createElement(`canvas`);t.width=512,t.height=256;let n=t.getContext(`2d`),r=document.createElement(`canvas`);r.width=512,r.height=256;let i=r.getContext(`2d`),a=new ce(r);if(a.wrapS=u,a.wrapT=re,a.colorSpace=``,a.anisotropy=8,!n||!i)return a;n.drawImage(e,0,0,512,256);let o=n.getImageData(0,0,512,256),s=i.createImageData(512,256),c=(e,t)=>{let n=(e+512)%512,r=(Math.min(255,Math.max(0,t))*512+n)*4;return((o.data[r]??0)+(o.data[r+1]??0)+(o.data[r+2]??0))/3};for(let e=0;e<256;e+=1)for(let t=0;t<512;t+=1){let n=(c(t+1,e)-c(t-1,e))/255,r=(c(t,e+1)-c(t,e-1))/255,i=-n*2.2,a=r*2.2,o=Math.hypot(i,a,1)||1,l=(e*512+t)*4;s.data[l]=i/o*127.5+127.5,s.data[l+1]=a/o*127.5+127.5,s.data[l+2]=1/o*127.5+127.5,s.data[l+3]=255}for(let e=0;e<256;e+=1){let t=e*512*4,n=(e*512+512-1)*4;s.data[n]=s.data[t]??0,s.data[n+1]=s.data[t+1]??0,s.data[n+2]=s.data[t+2]??0}return i.putImageData(s,0,0),a.needsUpdate=!0,a}function O(e,t){g(t?`Tonight. ${e.say}`:e.say)}function k({at:e,id:t,className:n}){let r=(e%1+1)%1,i=r<=.5,a=i?r/.5:(1-r)/.5,o=(i?-1:1)*a*13*2,s=`moon-${t}`;return(0,D.jsxs)(`svg`,{viewBox:`0 0 32 32`,className:n??`size-7 shrink-0`,"aria-hidden":`true`,children:[(0,D.jsx)(`clipPath`,{id:s,children:(0,D.jsx)(`circle`,{cx:`16`,cy:`16`,r:13})}),(0,D.jsxs)(`g`,{clipPath:`url(#${s})`,children:[(0,D.jsx)(`circle`,{cx:`16`,cy:`16`,r:13,fill:`#f6f1dc`}),(0,D.jsx)(`circle`,{cx:16+o,cy:`16`,r:13,fill:`#141820`})]})]})}function A(e){let t=[...T],n=t[Math.floor(Math.random()*t.length)]??t[0];e&&n.id===e&&t.length>1&&(n=t[(t.findIndex(e=>e.id===n.id)+3)%t.length]??n);let r=t.filter(e=>e.id!==n.id);for(let e=r.length-1;e>0;--e){let t=Math.floor(Math.random()*(e+1)),n=r[e];r[e]=r[t],r[t]=n}let i=[n,...r.slice(0,3)];for(let e=i.length-1;e>0;--e){let t=Math.floor(Math.random()*(e+1)),n=i[e];i[e]=i[t],i[t]=n}return{target:n,picks:i}}function j(e,t){let n=-Math.PI/2+e*Math.PI*2/t,r=50+Math.cos(n)*(t>4?34:36),i=50+Math.sin(n)*(t>4?37:36),a=Math.abs(Math.cos(n))>Math.abs(Math.sin(n))?`perspective(500px) rotateY(${Math.cos(n)>0?-16:16}deg)`:`perspective(500px) rotateX(${Math.sin(n)>0?-14:16}deg)`;return{left:`${r}%`,top:`${i}%`,tilt:a}}function M(){let e=(0,S.useRef)(null),t=(0,S.useRef)(null),n=(0,S.useRef)(E()),v=(0,S.useRef)(.18),C=(0,S.useRef)(E()),[w,M]=(0,S.useState)(()=>ge(n.current)),[N,P]=(0,S.useState)(!0),[F,I]=(0,S.useState)(0),[L,we]=(0,S.useState)(0),[R]=(0,S.useState)(A),[z,B]=(0,S.useState)(!0),[V,H]=(0,S.useState)(R.target.id),[Te,U]=(0,S.useState)(R.picks.map(e=>e.id)),W=(0,S.useRef)(new Set),G=(0,S.useRef)(!1),K=(0,S.useRef)(0),[q,J]=(0,S.useState)(null);(0,S.useEffect)(()=>{I(b().play.phases)},[]),(0,S.useEffect)(()=>{if(!z||!V)return;let e=T.find(e=>e.id===V);if(!e)return;let t=()=>{G.current||(p(),g(`Find ${e.name}.`))};t();let n=window.setInterval(t,5e3);return()=>window.clearInterval(n)},[z,V]),(0,S.useEffect)(()=>{let f=e.current,p=t.current;if(!f||!p)return;let m=new de({canvas:f,antialias:!0,alpha:!1});m.setClearColor(461590,1),m.outputColorSpace=r,m.toneMapping=4,m.toneMappingExposure=1.08;let h=new ue,g=new s(38,1,.1,80);g.position.set(0,.15,5.1);let _=1500,y=new Float32Array(_*3),b=new Float32Array(_),x=new Float32Array(_*3),S=[[.82,.88,1],[1,.97,.9],[1,.86,.7],[.75,.84,1]];for(let e=0;e<_;e+=1){let t=e>1100,n=16+Math.random()*22,r=Math.random()*Math.PI*2,i=t?(Math.random()-.5)*.55:Math.acos(2*Math.random()-1),a=t?Math.sin(i)*.35+(Math.random()-.5)*.12:Math.cos(i),o=Math.sqrt(Math.max(0,1-a*a));y[e*3]=n*o*Math.cos(r),y[e*3+1]=n*a,y[e*3+2]=n*o*Math.sin(r),b[e]=Math.random()>.97?2.8+Math.random()*2.2:.45+Math.random()*(t?1.1:1.7);let s=S[Math.floor(Math.random()*S.length)]??S[0];x[e*3]=s[0],x[e*3+1]=s[1],x[e*3+2]=s[2]}let w=new ne;w.setAttribute(`position`,new ie(y,3)),w.setAttribute(`aSize`,new ie(b,1)),w.setAttribute(`aColor`,new ie(x,3));let T=new i({uniforms:{uTime:{value:0}},vertexShader:_e,fragmentShader:ve,transparent:!0,depthWrite:!1,blending:2}),E=new l(w,T);h.add(E);let D=new c,O=new a({color:0xd5d0c6,roughness:.96,metalness:0}),k=new o(new d(1.55,96,64),O);h.add(k);let A=null,j=null;D.load(`/busy-bee-for-kids/images/play/moon-globe.jpg`,e=>{e.colorSpace=r,e.wrapS=u,e.wrapT=re,e.anisotropy=8,A=e,j=Ce(e.image),O.map=e,O.normalMap=j,O.normalScale.set(.7,.7),O.needsUpdate=!0});let N=new ae(0xfff2d4,3.4);h.add(N),h.add(N.target);let F=new ae(9350356,.22);F.position.set(0,.4,4),h.add(F),h.add(new oe(1713988,.28));let I=new le(new Uint8Array([255,168,42,255]),1,1);I.colorSpace=r,I.needsUpdate=!0;let L={uTime:{value:0},uTex:{value:I}},we=new i({uniforms:L,vertexShader:ye,fragmentShader:be}),R=new o(new d(.34,48,32),we),z=I;D.load(`/busy-bee-for-kids/images/play/sun-globe.jpg`,e=>{e.colorSpace=r,e.wrapS=u,e.wrapT=u,e.anisotropy=8,z=e,L.uTex.value=e});let B=document.createElement(`canvas`);B.width=256,B.height=256;let V=B.getContext(`2d`);if(V){let e=V.createRadialGradient(128,128,8,128,128,128);e.addColorStop(0,`rgba(255,246,214,0.95)`),e.addColorStop(.28,`rgba(255,186,70,0.4)`),e.addColorStop(.62,`rgba(255,120,30,0.1)`),e.addColorStop(1,`rgba(255,80,0,0)`),V.fillStyle=e,V.fillRect(0,0,256,256)}let H=new ce(B),Te=new ee(new te({map:H,transparent:!0,blending:2,depthWrite:!1}));Te.scale.set(2.1,2.1,1);let U=new o(new d(.5,32,24),new i({uniforms:{uTime:{value:0}},vertexShader:xe,fragmentShader:Se,transparent:!0,blending:2,depthWrite:!1,side:1}));R.add(U),R.add(Te),h.add(R);let W=new fe(m);W.addPass(new pe(h,g));let G=new he(new se(1,1),.26,.42,.98);W.addPass(G),W.addPass(new me);let K=!0,q=0,J=()=>{let e=p.getBoundingClientRect(),t=Math.min(1.75,window.devicePixelRatio||1);m.setPixelRatio(t),m.setSize(Math.max(1,e.width),Math.max(1,e.height),!1),W.setSize(Math.max(1,e.width),Math.max(1,e.height)),g.aspect=e.width/Math.max(1,e.height),g.updateProjectionMatrix()};J();let Y=new ResizeObserver(J);Y.observe(p);let Ee=()=>{let e=n.current*Math.PI*2;N.position.set(Math.sin(e)*8,1.1,-Math.cos(e)*8),R.position.set(Math.sin(e)*3.6,.85,-Math.cos(e)*3.6),k.rotation.x=v.current,k.rotation.y=.15},De=()=>{if(!K)return;Ee();let e=performance.now()*.001;L.uTime.value=e,U.material.uniforms.uTime.value=e,T.uniforms.uTime.value=e,R.rotation.y=e*.12,E.rotation.y=e*.01,W.render(),q=requestAnimationFrame(De)};q=requestAnimationFrame(De);let X=null,Z=e=>{X={x:e.clientX,y:e.clientY};try{f.setPointerCapture(e.pointerId)}catch{}},Q=e=>{if(!X)return;let t=e.clientX-X.x,r=e.clientY-X.y;if(X={x:e.clientX,y:e.clientY},Math.hypot(t,r)<1)return;n.current=(n.current+t*.0014+1)%1,v.current=Math.max(-.55,Math.min(.7,v.current+r*.004));let i=ge(n.current);M(i),P(Math.abs(n.current-C.current)<.02||Math.abs(n.current-C.current)>.98)},$=()=>{X=null};return f.addEventListener(`pointerdown`,Z),f.addEventListener(`pointermove`,Q),f.addEventListener(`pointerup`,$),f.addEventListener(`pointercancel`,$),()=>{K=!1,cancelAnimationFrame(q),Y.disconnect(),f.removeEventListener(`pointerdown`,Z),f.removeEventListener(`pointermove`,Q),f.removeEventListener(`pointerup`,$),f.removeEventListener(`pointercancel`,$),A?.dispose(),j?.dispose(),z!==I&&z.dispose(),I.dispose(),H.dispose(),w.dispose(),T.dispose(),W.dispose(),m.dispose()}},[]);let Y=(e,t)=>{y(),p(),_.tap(),O(e,t),W.current.has(e.id)||(W.current.add(e.id),W.current.size>=T.length&&(_.success(),we(e=>e+1),I(x(`phases`).play.phases),W.current.clear()))},Ee=(e,t)=>{n.current=e;let r=ge(e);M(r),P(t),Y(r,t)},De=()=>{let e=A();G.current=!1,H(e.target.id),U(e.picks.map(e=>e.id)),B(!0)},X=()=>{y(),p(),z?(G.current=!1,B(!1)):De()},Z=e=>{y(),p(),e.id===V?(J(null),_.success(),G.current=!0,n.current=e.at,M(e),P(!1),g(e.say),I(x(`phases`).play.phases),window.setTimeout(()=>{G.current=!1;let t=A(e.id);H(t.target.id),U(t.picks.map(e=>e.id))},1600)):(_.wrong(),g(`Try again.`),J(e.id),window.clearTimeout(K.current),K.current=window.setTimeout(()=>J(t=>t===e.id?null:t),480))},Q=T.find(e=>e.id===V)??null,$=Te.map(e=>T.find(t=>t.id===e)).filter(e=>!!e);return(0,D.jsxs)(D.Fragment,{children:[(0,D.jsx)(f,{title:`Moon Phases`,hint:`Drag sideways to move through the month. The sun lights one side.`,prompt:(0,D.jsx)(`p`,{className:`font-display text-title font-semibold sm:text-display`,children:z&&Q?`Find ${Q.name}`:w.name}),onHear:()=>Y(w,N),streak:L,rounds:F}),(0,D.jsxs)(`p`,{className:`mt-1 flex items-center justify-between gap-2 text-sm text-muted`,children:[(0,D.jsx)(`span`,{children:z?`Find the moon you hear.`:N?`This is tonight's moon.`:`Drag, or tap a moon.`}),(0,D.jsxs)(`span`,{className:`flex shrink-0 gap-2`,children:[z?null:(0,D.jsx)(m,{variant:`honey`,onClick:()=>Ee(C.current,!0),children:`Tonight`}),(0,D.jsx)(m,{variant:z?`leaf`:`paper`,onClick:X,children:z?`Quiz on`:`Quiz`})]})]}),(0,D.jsxs)(`div`,{ref:t,className:`draw-surface relative mt-3 h-[max(22rem,calc(100dvh-18rem))] overflow-hidden rounded-xl bg-ink shadow-card md:h-[max(28rem,calc(100dvh-16rem))]`,children:[(0,D.jsx)(`canvas`,{ref:e,className:`absolute inset-0 h-full w-full touch-none`}),(z?$:T).map((e,t,n)=>{let r=j(t,n.length),i=z&&q===e.id,a=!z&&e.id===w.id;return(0,D.jsx)(`div`,{className:z?`absolute z-10 w-24`:`absolute z-10 w-20`,style:{left:r.left,top:r.top,transform:`translate(-50%, -50%) ${r.tilt}`},children:(0,D.jsxs)(`button`,{type:`button`,"aria-label":e.name,onPointerDown:e=>e.stopPropagation(),onClick:()=>z?Z(e):Ee(e.at,!1),className:h(`flex w-full flex-col items-center gap-1 rounded-card px-1.5 py-1.5 font-display text-[11px] font-semibold leading-tight shadow-[0_7px_0_#120e0a,0_12px_16px_rgba(0,0,0,0.45)]`,i?`shake-x bg-danger text-danger-fg`:a?`bg-primary text-primary-fg`:`bg-surface text-fg`),children:[(0,D.jsx)(k,{at:e.at,id:`${z?`q`:`p`}-${e.id}`,className:`size-8`}),(0,D.jsx)(`span`,{children:e.name})]})},e.id)})]})]})}function N(){return(0,D.jsx)(v,{children:(0,D.jsx)(M,{})})}export{N as component};