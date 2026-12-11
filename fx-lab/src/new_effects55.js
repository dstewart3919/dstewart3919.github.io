
/* =====================================================================
   v35 — Polygon Shredder (spite/polygon-shredder, MIT © 2014 Jaume Sanchez): its curl-noise simulation
   shader (Ashima simplex noise with analytic derivatives, MIT © 2011 Ashima Arts) and its box-particle
   shading, on FX Lab's renderer. Boxes are oriented along their motion (look-at previous position),
   sized by a life parabola, coloured from the same 15-colour palette, lit by a spotlight with a PCF
   shadow map. Drag to move the emitter; it follows a figure-eight when idle.
   ===================================================================== */
const SHRED_NOISE=`//
// Description : Array and textureless GLSL 2D/3D/4D simplex
//               noise functions.
//      Author : Ian McEwan, Ashima Arts.
//  Maintainer : ijm
//     Lastmod : 20110822 (ijm)
//     License : Copyright (C) 2011 Ashima Arts. All rights reserved.
//               Distributed under the MIT License. See LICENSE file.
//               https://github.com/ashima/webgl-noise
//

vec3 mod289(vec3 x) {
	return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 mod289(vec4 x) {
	return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 permute(vec4 x) {
	return mod289(((x*34.0)+1.0)*x);
}

vec4 taylorInvSqrt(vec4 r){
	return 1.79284291400159 - 0.85373472095314 * r;
}

float snoise(vec3 v) {

	const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
	const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

	// First corner
	vec3 i  = floor(v + dot(v, C.yyy) );
	vec3 x0 =   v - i + dot(i, C.xxx) ;

	// Other corners
	vec3 g = step(x0.yzx, x0.xyz);
	vec3 l = 1.0 - g;
	vec3 i1 = min( g.xyz, l.zxy );
	vec3 i2 = max( g.xyz, l.zxy );

	//   x0 = x0 - 0.0 + 0.0 * C.xxx;
	//   x1 = x0 - i1  + 1.0 * C.xxx;
	//   x2 = x0 - i2  + 2.0 * C.xxx;
	//   x3 = x0 - 1.0 + 3.0 * C.xxx;
	vec3 x1 = x0 - i1 + C.xxx;
	vec3 x2 = x0 - i2 + C.yyy; // 2.0*C.x = 1/3 = C.y
	vec3 x3 = x0 - D.yyy;      // -1.0+3.0*C.x = -0.5 = -D.y

	// Permutations
	i = mod289(i);
	vec4 p = permute( permute( permute(
		  i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
		+ i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
		+ i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

	// Gradients: 7x7 points over a square, mapped onto an octahedron.
	// The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)
	float n_ = 0.142857142857; // 1.0/7.0
	vec3  ns = n_ * D.wyz - D.xzx;

	vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)

	vec4 x_ = floor(j * ns.z);
	vec4 y_ = floor(j - 7.0 * x_ );    // mod(j,N)

	vec4 x = x_ *ns.x + ns.yyyy;
	vec4 y = y_ *ns.x + ns.yyyy;
	vec4 h = 1.0 - abs(x) - abs(y);

	vec4 b0 = vec4( x.xy, y.xy );
	vec4 b1 = vec4( x.zw, y.zw );

	//vec4 s0 = vec4(lessThan(b0,0.0))*2.0 - 1.0;
	//vec4 s1 = vec4(lessThan(b1,0.0))*2.0 - 1.0;
	vec4 s0 = floor(b0)*2.0 + 1.0;
	vec4 s1 = floor(b1)*2.0 + 1.0;
	vec4 sh = -step(h, vec4(0.0));

	vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
	vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

	vec3 p0 = vec3(a0.xy,h.x);
	vec3 p1 = vec3(a0.zw,h.y);
	vec3 p2 = vec3(a1.xy,h.z);
	vec3 p3 = vec3(a1.zw,h.w);

	//Normalise gradients
	vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
	p0 *= norm.x;
	p1 *= norm.y;
	p2 *= norm.z;
	p3 *= norm.w;

	// Mix final noise value
	vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
	m = m * m;
	return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3) ) );

}

vec3 snoiseVec3( vec3 x ){

	float s  = snoise(vec3( x ));
	float s1 = snoise(vec3( x.y - 19.1 , x.z + 33.4 , x.x + 47.2 ));
	float s2 = snoise(vec3( x.z + 74.2 , x.x - 124.5 , x.y + 99.4 ));
	vec3 c = vec3( s , s1 , s2 );
	return c;

}

vec3 curlNoise( vec3 p ){

	const float e = .1;
	vec3 dx = vec3( e   , 0.0 , 0.0 );
	vec3 dy = vec3( 0.0 , e   , 0.0 );
	vec3 dz = vec3( 0.0 , 0.0 , e   );

	vec3 p_x0 = snoiseVec3( p - dx );
	vec3 p_x1 = snoiseVec3( p + dx );
	vec3 p_y0 = snoiseVec3( p - dy );
	vec3 p_y1 = snoiseVec3( p + dy );
	vec3 p_z0 = snoiseVec3( p - dz );
	vec3 p_z1 = snoiseVec3( p + dz );

	float x = p_y1.z - p_y0.z - p_z1.y + p_z0.y;
	float y = p_z1.x - p_z0.x - p_x1.z + p_x0.z;
	float z = p_x1.y - p_x0.y - p_y1.x + p_y0.x;

	const float divisor = 1.0 / ( 2.0 * e );
	return normalize( vec3( x , y , z ) * divisor );

}

vec3 curlNoise2( vec3 p ) {

	const float e = .1;

	vec3 xNoisePotentialDerivatives = snoiseVec3( p );
	vec3 yNoisePotentialDerivatives = snoiseVec3( p + e * vec3( 3., -3.,  1. ) );
	vec3 zNoisePotentialDerivatives = snoiseVec3( p + e * vec3( 2.,  4., -3. ) );

	vec3 noiseVelocity = vec3(
		zNoisePotentialDerivatives.y - yNoisePotentialDerivatives.z,
		xNoisePotentialDerivatives.z - zNoisePotentialDerivatives.x,
		yNoisePotentialDerivatives.x - xNoisePotentialDerivatives.y
	);

	return normalize( noiseVelocity );

}

vec4 snoiseD(vec3 v) { //returns vec4(value, dx, dy, dz)
  const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i  = floor(v + dot(v, C.yyy) );
  vec3 x0 =   v - i + dot(i, C.xxx) ;

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min( g.xyz, l.zxy );
  vec3 i2 = max( g.xyz, l.zxy );

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod289(i);
  vec4 p = permute( permute( permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

  float n_ = 0.142857142857; // 1.0/7.0
  vec3  ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_ );

  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4( x.xy, y.xy );
  vec4 b1 = vec4( x.zw, y.zw );

  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  vec4 values = vec4( dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3) ); //value of contributions from each corner (extrapolate the gradient)

  vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0); //kernel function from each corner

  vec4 m2 = m * m;
  vec4 m3 = m * m * m;

  vec4 temp = -6.0 * m2 * values;
  float dx = temp[0] * x0.x + temp[1] * x1.x + temp[2] * x2.x + temp[3] * x3.x + m3[0] * p0.x + m3[1] * p1.x + m3[2] * p2.x + m3[3] * p3.x;
  float dy = temp[0] * x0.y + temp[1] * x1.y + temp[2] * x2.y + temp[3] * x3.y + m3[0] * p0.y + m3[1] * p1.y + m3[2] * p2.y + m3[3] * p3.y;
  float dz = temp[0] * x0.z + temp[1] * x1.z + temp[2] * x2.z + temp[3] * x3.z + m3[0] * p0.z + m3[1] * p1.z + m3[2] * p2.z + m3[3] * p3.z;

  return vec4(dot(m3, values), dx, dy, dz) * 42.0;
}


vec3 curlNoise3 (vec3 p) {

    vec3 xNoisePotentialDerivatives = snoiseD( p ).yzw; //yzw are the xyz derivatives
    vec3 yNoisePotentialDerivatives = snoiseD(vec3( p.y - 19.1 , p.z + 33.4 , p.x + 47.2 )).zwy;
    vec3 zNoisePotentialDerivatives = snoiseD(vec3( p.z + 74.2 , p.x - 124.5 , p.y + 99.4 )).wyz;
    vec3 noiseVelocity = vec3(
        zNoisePotentialDerivatives.y - yNoisePotentialDerivatives.z,
        xNoisePotentialDerivatives.z - zNoisePotentialDerivatives.x,
        yNoisePotentialDerivatives.x - xNoisePotentialDerivatives.y
    );

	const float e = .1;
	const float divisor = 1.0 / ( 2.0 * e );
	return normalize( noiseVelocity * divisor );

}`;
const PolygonShredder={
  id:'polygon_shredder', name:'Polygon Shredder', tag:'spite/polygon-shredder (MIT) · GPGPU curl noise + shadow map',
  blurb:'Thousands of slivers of polygon peel off a sphere and are shredded by curl noise, each one oriented along its path, growing and shrinking over its life, lit by a spotlight with soft shadows. Drag to move the emitter.',
  schema:{
    Simulation:{ size:{v:'128',options:['64','128','256'],rebuild:1,label:'Particles (N×N)'}, factor:[.5,.1,1,.01,'Factor'], evolution:[.5,0,1,.01,'Evolution'], speed:[.5,0,2,.01,'Speed'],
      radius:[2,0,4,.01,'Core radius'], pulsate:{v:false,label:'Pulsate'}, rotation:[.5,0,2,.01,'Rotation'] },
    Shape:{ scaleX:[.1,.02,2,.01,'Scale X'], scaleY:[1,.02,3,.01,'Scale Y'], scaleZ:[5,.1,10,.05,'Scale Z'], scale:[1,.1,3,.01,'Overall scale'], palette:{v:'Original',options:['Original','Mono teal','Fire','Ice','Neon'],rebuild:1,label:'Palette'} },
    Light:{ spread:[4,0,10,.1,'Shadow softness'], ambient:[.2,0,1,.01,'Ambient'], shininess:[200,4,400,1,'Shininess'], back:'#202020', dist:[8,4,16,.1,'Camera distance'] }
  },
  postDefaults:{bloom:.25,bloomThresh:1.3,vignette:.3,tonemap:'None'},
  presets:{ 'Polygon shredder':{}, 'Ribbons':{scaleX:.05,scaleY:.4,scaleZ:9}, 'Confetti cubes':{scaleX:1,scaleY:1,scaleZ:1,scale:1.4}, 'Pulsing core':{pulsate:true,radius:3}, 'Fire shreds':{palette:'Fire',back:'#120806'}, 'Ice shards':{palette:'Ice',back:'#0a1218'}, 'Dense (256²)':{size:'256',scale:.7} },
  init(){
    this.sim=frag(SHRED_NOISE+`
      uniform sampler2D tPositions,oPositions; uniform vec3 vOff; uniform float timer,delta,speed,reset,factor,evolution,radius;
      mat4 rotationMatrix(vec3 axis,float angle){ axis=normalize(axis); float s=sin(angle),c=cos(angle),oc=1.-c;
        return mat4(oc*axis.x*axis.x+c,oc*axis.x*axis.y-axis.z*s,oc*axis.z*axis.x+axis.y*s,0.,oc*axis.x*axis.y+axis.z*s,oc*axis.y*axis.y+c,oc*axis.y*axis.z-axis.x*s,0.,oc*axis.z*axis.x-axis.y*s,oc*axis.y*axis.z+axis.x*s,oc*axis.z*axis.z+c,0.,0.,0.,0.,1.); }
      void main(){ vec4 c=texture(tPositions,vUv); vec3 pos=c.xyz; float life=c.a; float s=vUv.x*life/100.; float speedInc=s>.95?.75:s>.9?.85:1.;
        vec3 v=factor*speedInc*delta*speed*curlNoise(.2*pos+factor*evolution*.1*timer); pos+=v; life-=factor;
        if(length(pos)<radius) pos=normalize(pos)*radius;
        if(life<=0.||reset==1.){ pos=(rotationMatrix(vec3(1,0,0),timer)*texture(oPositions,vUv)).xyz+vOff; life=100.; }
        o=vec4(pos,life); }`);
    const VS=(shadow)=>`#version 300 es
      precision highp float; precision highp sampler2D; uniform sampler2D map,prevMap,diffuse; uniform float N; uniform vec3 boxScale; uniform float meshScale; uniform mat4 model,viewProj,shadowVP;
      out vec3 vPosition; out vec4 vColor; out vec4 vShadowCoord;
      float parabola(float x,float k){ return pow(4.*x*(1.-x),k); }
      mat3 calcLookAtMatrix(vec3 origin,vec3 target,float roll){ vec3 rr=vec3(sin(roll),cos(roll),0.); vec3 ww=normalize(target-origin+vec3(1e-6)); vec3 uu=normalize(cross(ww,rr)); vec3 vv=normalize(cross(uu,ww)); return mat3(uu,vv,ww); }
      const vec3 CV[8]=vec3[8](vec3(-1,-1,-1),vec3(1,-1,-1),vec3(1,1,-1),vec3(-1,1,-1),vec3(-1,-1,1),vec3(1,-1,1),vec3(1,1,1),vec3(-1,1,1));
      const int CI[36]=int[36](0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 3,7,6,3,6,2, 0,4,7,0,7,3, 1,2,6,1,6,5);
      void main(){ int id=gl_VertexID/36, k=gl_VertexID%36; int n=int(N); ivec2 tc=ivec2(id%n,id/n);
        vec4 cp=texelFetch(map,tc,0), pp=texelFetch(prevMap,tc,0); float alpha=cp.a/100.; float scale=.025*parabola(1.-alpha,1.);
        mat3 R=calcLookAtMatrix(cp.xyz,pp.xyz,0.); vec3 mv=R*(CV[CI[k]]*.5*scale*boxScale*meshScale); vec3 lp=cp.xyz+mv;
        vec4 wp=model*vec4(lp,1.); vPosition=wp.xyz; vColor=texelFetch(diffuse,tc,0); vShadowCoord=shadowVP*wp;
        gl_Position=${shadow?'shadowVP':'viewProj'}*wp; }`;
    this.draw=program(`#version 300 es
      precision highp float; precision highp sampler2DShadow; in vec3 vPosition; in vec4 vColor; in vec4 vShadowCoord; out vec4 o;
      uniform sampler2DShadow depthTexture; uniform vec3 lightPosition,cameraPosition; uniform float spread,res,ambient,shininess;
      void main(){ vec3 n=normalize(cross(dFdx(vPosition),dFdy(vPosition))); vec3 L=normalize(lightPosition-vPosition), E=normalize(cameraPosition-vPosition);
        float diffuse=max(0.,dot(L,n)); float bias=clamp(.005*tan(acos(clamp(diffuse,.001,1.))),0.,.01);
        vec3 sc=vShadowCoord.xyz/vShadowCoord.w*.5+.5; float inc=spread/res, shadow=0.;
        shadow+=texture(depthTexture,vec3(sc.xy+vec2(0,-inc),sc.z-bias)); shadow+=texture(depthTexture,vec3(sc.xy+vec2(-inc,0),sc.z-bias)); shadow+=texture(depthTexture,vec3(sc.xy,sc.z-bias));
        shadow+=texture(depthTexture,vec3(sc.xy+vec2(inc,0),sc.z-bias)); shadow+=texture(depthTexture,vec3(sc.xy+vec2(0,inc),sc.z-bias)); shadow/=5.;
        float mask=smoothstep(.5,.3,length(sc.xy-.5)); // the spotlight's round projector
        float spec=pow(max(0.,dot(n,normalize(E+L))),shininess); float oo=diffuse*shadow*mask;
        vec3 color=mix(vColor.rgb,vec3(1.),.8*clamp(-n.y,0.,1.)); vec3 dc=color*mix(vec3(oo),vec3(1.),ambient);
        o=vec4(mix(dc,vec3(1.),spec*oo),1.); }`,VS(false));
    this.shadowProg=program(`#version 300 es
      precision highp float; out vec4 o; void main(){ o=vec4(1); }`,VS(true));
    this.blit=frag(`uniform sampler2D uS; void main(){ vec3 c=texture(uS,vUv).rgb; o=vec4(pow(c,vec3(2.2)),1.); }`); // its colours are display-space
    this.t=0; this.offset=[0,0,0]; this.target=null; },
  build(P){ this.dispose(); const N=this.N=parseInt(P.size)||128; this.pos=dfbo(N,N,{fmt:FULL,filter:gl.NEAREST});
    const d=new Float32Array(N*N*4); for(let i=0;i<N*N;i++){ const ph=Math.random()*2*Math.PI, th=Math.acos(Math.random()*2-1), r=.85+.15*Math.random();
      d[i*4]=r*Math.sin(th)*Math.cos(ph); d[i*4+1]=r*Math.sin(th)*Math.sin(ph); d[i*4+2]=r*Math.cos(th); d[i*4+3]=Math.random()*100; }
    this.orig=ossDataTex(N,N,d); this.reset=1;
    const PAL={Original:[0xed6a5a,0xf4f1bb,0x9bc1bc,0x5ca4a9,0xe6ebe0,0xf0b67f,0xfe5f55,0xd6d1b1,0xc7efcf,0xeef5db,0x50514f,0xf25f5c,0xffe066,0x247ba0,0x70c1b3],'Mono teal':[0x70c1b3],
      Fire:[0xff4400,0xff8800,0xffcc33,0xffeeaa,0x992200],Ice:[0xe6f7ff,0x9fd8ff,0x5aa9e6,0xffffff,0x3a6ea5],Neon:[0xff2a6d,0x05d9e8,0xd1f7ff,0xff9f1c,0x7b2cbf]}[P.palette]||[0xffffff];
    const cd=new Uint8Array(N*N*4); for(let i=0;i<N*N;i++){ const c=PAL[(Math.random()*PAL.length)|0]; cd[i*4]=c>>16&255; cd[i*4+1]=c>>8&255; cd[i*4+2]=c&255; cd[i*4+3]=255; }
    const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,cd); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST); this.col={tex:t,dispose(){ gl.deleteTexture(t); }};
    // shadow map (depth texture, hardware compare)
    const S=this.SR=2048; this.sTex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.sTex); gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,S,S,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    this.sFB=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,this.sFB); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.sTex,0); gl.bindFramebuffer(gl.FRAMEBUFFER,null); },
  ensureMain(){ if(this.mainW===rw&&this.mainH===rh) return; this.mainW=rw; this.mainH=rh; if(this.mC){ gl.deleteTexture(this.mC); gl.deleteRenderbuffer(this.mD); gl.deleteFramebuffer(this.mFB); }
    this.mC=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.mC); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,rw,rh,0,gl.RGBA,gl.UNSIGNED_BYTE,null); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    this.mD=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,this.mD); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,rw,rh);
    this.mFB=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,this.mFB); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.mC,0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.mD); gl.bindFramebuffer(gl.FRAMEBUFFER,null); },
  dispose(){ ['pos','orig','col'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } }); if(this.sTex){ gl.deleteTexture(this.sTex); gl.deleteFramebuffer(this.sFB); this.sTex=null; } },
  update(dt,t,P){ this.t+=dt; const T=this.t; const goal=this.target&&T-this.target.t<2?this.target.p:[3*Math.sin(T),3*Math.cos(.9*T),0];
    for(let i=0;i<3;i++) this.offset[i]+=(goal[i]-this.offset[i])*.1*Math.min(dt*60,3);
    if(!this.pos) return; gl.disable(gl.BLEND); const ry=P.rotation*T, c=Math.cos(-ry), s=Math.sin(-ry), o=this.offset; this.model=[Math.cos(ry),0,-Math.sin(ry),0, 0,1,0,0, Math.sin(ry),0,Math.cos(ry),0, 0,0,0,1];
    const vOff=[c*o[0]-s*o[2]*-1*0+(-s)*o[2]*0+o[0]*0, o[1], 0]; const lx=Math.cos(ry)*o[0]-Math.sin(ry)*o[2], lz=Math.sin(ry)*o[0]+Math.cos(ry)*o[2]; // inverse(model)·offset
    const rad=P.pulsate?(.5+.5*Math.cos(T))*P.radius:P.radius;
    pass(this.sim,{tPositions:this.pos.read,oPositions:this.orig,vOff:[lx,o[1],lz],timer:T,delta:Math.min(dt,.05)*10,speed:P.speed,reset:this.reset,factor:P.factor,evolution:P.evolution,radius:rad},this.pos.write);
    this.reset=0; this.pos.swap(); },
  render(out,P,t){ if(!this.pos) this.build(P); this.ensureMain(); const N=this.N, count=N*N*36;
    const eye=[Math.sin(this.camA||0)*P.dist,1.2,Math.cos(this.camA||0)*P.dist], view=M4.look(eye,[0,0,0],[0,1,0]), proj=M4.persp(60*Math.PI/180,rw/rh,.1,100), VP=M4.mul(proj,view);
    const s=10, lp=[10,4,10], lview=M4.look(lp,[0,0,0],[0,1,0]), lproj=new Float32Array([1/s,0,0,0, 0,1/s,0,0, 0,0,-2/19.9,0, 0,0,-(20+.1)/19.9,1]), SVP=M4.mul(lproj,lview);
    const U={map:this.pos.read,prevMap:this.pos.write,diffuse:this.col,N,boxScale:[P.scaleX,P.scaleY,P.scaleZ],meshScale:P.scale,model:this.model,viewProj:VP,shadowVP:SVP};
    gl.bindVertexArray(emptyVAO); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    use(this.shadowProg,U); gl.bindFramebuffer(gl.FRAMEBUFFER,this.sFB); gl.viewport(0,0,this.SR,this.SR); gl.clear(gl.DEPTH_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES,0,count);
    use(this.draw,{...U,lightPosition:lp,cameraPosition:eye,spread:P.spread,res:this.SR,ambient:P.ambient,shininess:P.shininess});
    gl.activeTexture(gl.TEXTURE0+7); gl.bindTexture(gl.TEXTURE_2D,this.sTex); gl.uniform1i(this.draw.u.depthTexture,7);
    const bc=parseInt(P.back.slice(1),16); gl.bindFramebuffer(gl.FRAMEBUFFER,this.mFB); gl.viewport(0,0,rw,rh); gl.clearColor((bc>>16&255)/255,(bc>>8&255)/255,(bc&255)/255,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,count); gl.disable(gl.DEPTH_TEST); gl.clearColor(0,0,0,1); gl.bindVertexArray(quadVAO);
    pass(this.blit,{uS:{tex:this.mC}},out); },
  pointer(e,P){ const a=this.camA||0, x=(e.x-.5)*2*rw/rh*P.dist*.58, y=(e.y-.5)*2*P.dist*.58; this.target={t:this.t,p:[Math.cos(a)*x,y-1.2*0,-Math.sin(a)*x]}; return []; },
  hud(){ return this.N?(this.N*this.N)+' shreds':''; }
};

/* =====================================================================
   SDF Physics (spite/sdf-physics, MIT © Jaume Sanchez): a quarter-million particles poured from above
   bounce off a field of spheres, rotated boxes and tori, tested against their signed distance functions
   in the velocity shader (reflect + hemisphere scatter + friction, the original's code). The obstacles are
   raymarched from the same SDFs and write depth, so the particle streaks sort against them.
   ===================================================================== */
const SDFP_GLSL=`
  uniform vec4 spherePositions[10], cubePositions[10], cubeQuaternions[10], torusPositions[10], torusQuaternions[10];
  uniform int numSpheres, numCubes, numTori;
  float sdSphere(vec3 p,float s){ return length(p)-s; }
  float sdBox(vec3 p,vec3 b){ vec3 d=abs(p)-b; return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.)); }
  float sdTorus(vec3 p,vec2 t){ vec2 q=vec2(length(p.xz)-t.x,p.y); return length(q)-t.y; }
  vec3 rotateVector(vec4 quat,vec3 v){ return v+2.*cross(cross(v,quat.xyz)+quat.w*v,quat.xyz); }`;
const SdfPhysics={
  id:'sdf_physics', name:'SDF Physics', tag:'spite/sdf-physics (MIT) · GPU particles vs signed distance fields',
  blurb:'A quarter-million particles pour from above and ricochet off spheres, boxes and tori, with every collision tested against the shapes\' signed distance functions on the GPU. Drag to aim the pour.',
  schema:{
    Particles:{ size:{v:'512',options:['256','512','768'],rebuild:1,label:'Particles (N×N)'}, scatter:[1,0,1,.01,'Scatter'], friction:[.7,0,1,.01,'Friction'], gravity:[1,0,3,.01,'Gravity'],
      spread:[1,0,3,.01,'Pour width'], streak:[1,.2,3,.01,'Streak size'], alpha:[.1,.02,.5,.005,'Opacity'], streaks:'#ffffff' },
    Obstacles:{ spheres:[10,0,10,1,'Spheres'], cubes:[10,0,10,1,'Boxes'], tori:[10,0,10,1,'Tori'], spin:[0,0,1,.01,'Spin'], seed:[1,1,50,1,'Layout seed',{rebuild:1}], shapes:'#ffffff' },
    Scene:{ background:'#202020', orbit:[.05,0,.5,.01,'Orbit speed'], dist:[480,200,800,1,'Camera distance'], aim:{v:true,label:'Auto-aim pour'} }
  },
  postDefaults:{bloom:.15,vignette:.35,tonemap:'None'},
  presets:{ 'SDF physics':{}, 'Gentle drizzle':{scatter:.2,friction:.3,gravity:.6,alpha:.2,size:'256'}, 'Sparks':{streaks:'#ffb347',background:'#08060a',shapes:'#556070',alpha:.18}, 'Spinning obstacles':{spin:.5}, 'Spheres only':{cubes:0,tori:0}, 'Snow on blocks':{spheres:0,tori:0,streaks:'#dff4ff',background:'#0d1622',scatter:.1,friction:.95,gravity:.4} },
  init(){
    this.velP=frag(SDFP_GLSL+`
      uniform sampler2D source,positions,particles,original; uniform float reset,scatter,friction,gravity; uniform vec3 spawnVelocity;
      const float PI=3.14159265359, EPSILON=.1;
      float hash(float n){ return fract(sin(n)*3538.5453); }
      vec3 randomSphereDir(vec2 rnd){ float s=rnd.x*PI*2., t=rnd.y*2.-1.; return vec3(sin(s),cos(s),t)/sqrt(1.+t*t); }
      vec3 randomHemisphereDir(vec3 dir,float i){ vec3 v=randomSphereDir(vec2(hash(i+1.),hash(i+2.))); return v*sign(dot(v,dir)); }
      vec3 calcBoxNormal(vec3 p,vec4 q,vec3 b,float e){ const vec3 v1=vec3(1,-1,-1),v2=vec3(-1,-1,1),v3=vec3(-1,1,-1),v4=vec3(1); return normalize(v1*sdBox(rotateVector(q,p+v1*e),b)+v2*sdBox(rotateVector(q,p+v2*e),b)+v3*sdBox(rotateVector(q,p+v3*e),b)+v4*sdBox(rotateVector(q,p+v4*e),b)); }
      vec3 calcTorusNormal(vec3 p,vec4 q,vec2 b,float e){ const vec3 v1=vec3(1,-1,-1),v2=vec3(-1,-1,1),v3=vec3(-1,1,-1),v4=vec3(1); return normalize(v1*sdTorus(rotateVector(q,p+v1*e),b)+v2*sdTorus(rotateVector(q,p+v2*e),b)+v3*sdTorus(rotateVector(q,p+v3*e),b)+v4*sdTorus(rotateVector(q,p+v4*e),b)); }
      vec3 bounce(vec3 v,vec3 n){ vec3 r=reflect(v,n); n=normalize(mix(r,randomHemisphereDir(r,length(v)),scatter)); return n*length(v)*(1.-friction); }
      void main(){ vec4 inf=texture(particles,vUv), v=texture(source,vUv), p=texture(positions,vUv); vec4 q;
        for(int k=0;k<10;k++){ if(k>=numSpheres) break; vec3 pp=spherePositions[k].xyz-(p.xyz+v.xyz); if(sdSphere(pp,spherePositions[k].w)<=EPSILON) v.xyz=bounce(v.xyz,normalize(-pp)); }
        for(int k=0;k<10;k++){ if(k>=numCubes) break; q=cubeQuaternions[k]; vec3 b=vec3(.5*cubePositions[k].w); vec3 pp=cubePositions[k].xyz-(p.xyz+v.xyz);
          if(sdBox(rotateVector(q,pp),b)<=EPSILON) v.xyz=bounce(v.xyz,-calcBoxNormal(pp,q,b,EPSILON)); }
        for(int k=0;k<10;k++){ if(k>=numTori) break; q=torusQuaternions[k]; vec3 pp=torusPositions[k].xyz-(p.xyz+v.xyz); vec2 b=vec2(10.,2.)*torusPositions[k].w;
          if(sdTorus(rotateVector(q,pp),b)<=EPSILON) v.xyz=bounce(v.xyz,-calcTorusNormal(pp,q,b,EPSILON)); }
        vec3 dist=normalize(vec3(.5-hash(v.x+v.a),.5-hash(v.y+vUv.x),.5-hash(v.z+vUv.y))+1e-5); v.xyz+=.01*dist;
        v.a-=.1; if(v.a<=0.){ v.xyz=spawnVelocity; v.a=100.; } else v.y-=.0098*inf.w*gravity;
        if(reset==1.){ v=vec4(0,0,0,texture(original,vUv).w); }
        o=v; }`);
    this.posP=frag(`uniform sampler2D source,velocities,original; uniform float reset,spread; uniform vec3 spawnSource;
      void main(){ if(reset==1.){ o=vec4(texture(original,vUv).xyz,1.); return; }
        vec4 v=texture(velocities,vUv), p=texture(source,vUv); if(v.a==100.) p.xyz=spawnSource+spread*texture(original,vUv).xyz; o=p; o.xyz+=v.xyz; }`);
    // obstacles: raymarched from the same SDFs, writing depth for the particles
    this.objP=frag(SDFP_GLSL+`
      uniform vec3 ro,cf,cr,cu,lightDir,ocol,back; uniform float zoom,aspect; uniform mat4 VP;
      float map(vec3 p){ float d=1e9;
        for(int k=0;k<10;k++){ if(k>=numSpheres) break; d=min(d,sdSphere(spherePositions[k].xyz-p,spherePositions[k].w)); }
        for(int k=0;k<10;k++){ if(k>=numCubes) break; d=min(d,sdBox(rotateVector(cubeQuaternions[k],cubePositions[k].xyz-p),vec3(.5*cubePositions[k].w))); }
        for(int k=0;k<10;k++){ if(k>=numTori) break; d=min(d,sdTorus(rotateVector(torusQuaternions[k],torusPositions[k].xyz-p),vec2(10.,2.)*torusPositions[k].w)); }
        return d; }
      vec3 nrm(vec3 p){ const vec2 e=vec2(.05,-.05); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
      float shadow(vec3 p,vec3 l){ float r=1., t=1.; for(int i=0;i<40;i++){ float h=map(p+l*t); r=min(r,8.*h/t); t+=clamp(h,.5,20.); if(r<.001||t>400.) break; } return clamp(r,0.,1.); }
      void main(){ vec2 s=(vUv*2.-1.)*vec2(aspect,1.); vec3 rd=normalize(cf*zoom+cr*s.x+cu*s.y); float t=0.; bool hit=false;
        for(int i=0;i<140;i++){ vec3 p=ro+rd*t; float d=map(p); if(d<.02*(1.+t*.002)){ hit=true; break; } t+=d; if(t>1200.) break; }
        if(!hit){ o=vec4(back,1.); gl_FragDepth=1.; return; }
        vec3 p=ro+rd*t, n=nrm(p); float dif=max(dot(n,lightDir),0.), sh=shadow(p+n*.3,lightDir);
        vec3 R=reflect(-lightDir,n); float spec=pow(max(dot(R,-rd),0.),100.)*sh*dif;
        float rim=.5*(1.-smoothstep(0.,.5,abs(dot(n,-rd)))); float ao=clamp(map(p+n*4.)/4.,0.,1.);
        vec3 c=ocol*(.2+.8*mix(dif,1.,rim)*sh)*(.6+.4*ao); c=mix(c,vec3(1.5),spec);
        o=vec4(c,1.); vec4 cp=VP*vec4(p,1.); gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,1.); }`);
    this.partP=program(`#version 300 es
      precision highp float; in vec2 vQ; in float vA; uniform vec3 pcol; uniform float alpha; out vec4 o;
      void main(){ float d=smoothstep(.4,.5,length(vQ-.5)); o=vec4(pcol,(1.-d)*alpha*vA); }`,`#version 300 es
      precision highp float; precision highp sampler2D; uniform sampler2D positions,particles,velocities; uniform float N,size; uniform vec2 resolution; uniform mat4 V,P;
      out vec2 vQ; out float vA;
      const vec2 C[6]=vec2[6](vec2(-.5,-.5),vec2(.5,-.5),vec2(.5,.5),vec2(-.5,-.5),vec2(.5,.5),vec2(-.5,.5));
      void main(){ int id=gl_VertexID/6; vec2 q=C[gl_VertexID%6]; vQ=q+.5; int n=int(N); ivec2 tc=ivec2(id%n,id/n);
        vec4 inf=texelFetch(particles,tc,0), p=texelFetch(positions,tc,0), v=texelFetch(velocities,tc,0); vec4 pp=p-v;
        vec4 tlp=P*V*vec4(p.xyz,1.), tlpp=P*V*vec4(pp.xyz,1.); float l=max(1.,length(tlp.xy-tlpp.xy));
        vec2 dir=normalize(tlp.xy/tlp.w-tlpp.xy/tlpp.w+1e-6); dir.x*=resolution.x/resolution.y; vec2 perp=normalize(vec2(-dir.y,dir.x));
        if(l==1.){ dir=vec2(0,1); perp=vec2(1,0); } dir*=l; perp/=l;
        vec4 mv=V*vec4(p.xyz,1.); mv.xy+=(dir*q.x+perp*q.y)*size*inf.w; vA=v.a<99.9?1.:0.; gl_Position=P*mv; }`);
    this.blit=frag(`uniform sampler2D uS; void main(){ o=vec4(pow(texture(uS,vUv).rgb,vec3(2.2)),1.); }`);
    this.acc=0; this.t=0; this.aim=[0,0,0]; this.target=null; },
  build(P){ this.dispose(); const N=this.N=parseInt(P.size)||512, R=(a,b)=>a+Math.random()*(b-a);
    const inf=new Float32Array(N*N*4), org=new Float32Array(N*N*4);
    for(let j=0;j<N*N*4;j+=4){ inf[j+3]=R(1,3); const a=R(0,2*Math.PI), u=R(0,2); const rr=(u>1?2-u:u)*100*.1; org[j]=rr*Math.cos(a); org[j+1]=R(150,160)-150; org[j+2]=rr*Math.sin(a); org[j+3]=R(0,100); }
    this.inf=ossDataTex(N,N,inf); this.org=ossDataTex(N,N,org);
    this.vel=dfbo(N,N,{fmt:FULL,filter:gl.NEAREST}); this.pos=dfbo(N,N,{fmt:FULL,filter:gl.NEAREST}); this.reset=1;
    let sd=P.seed*9301+49297; const rnd=(a,b)=>{ sd=(sd*9301+49297)%233280; return a+sd/233280*(b-a); }, r=100, qn=()=>{ const q=[rnd(-1,1),rnd(-1,1),rnd(-1,1),rnd(-1,1)], l=Math.hypot(...q)||1; return q.map(x=>x/l); };
    this.sph=[]; this.cub=[]; this.cq=[]; this.tor=[]; this.tq=[];
    for(let j=0;j<10;j++) this.sph.push(rnd(-r,r),rnd(-r,r),rnd(-r,r),rnd(10,20));
    for(let j=0;j<10;j++){ this.cq.push(...qn()); this.cub.push(rnd(-r,r),rnd(-r,r),rnd(-r,r),rnd(20,30)); }
    for(let j=0;j<10;j++){ this.tq.push(...qn()); this.tor.push(rnd(-r,r),rnd(-r,r),rnd(-r,r),rnd(1,3)); }
    this.cq0=this.cq.slice(); this.tq0=this.tq.slice(); },
  ensureMain(){ if(this.mW===rw&&this.mH===rh) return; this.mW=rw; this.mH=rh; if(this.mC){ gl.deleteTexture(this.mC); gl.deleteRenderbuffer(this.mD); gl.deleteFramebuffer(this.mFB); }
    this.mC=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.mC); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,rw,rh,0,gl.RGBA,gl.HALF_FLOAT,null); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    this.mD=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,this.mD); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,rw,rh);
    this.mFB=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,this.mFB); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.mC,0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.mD); gl.bindFramebuffer(gl.FRAMEBUFFER,null); },
  dispose(){ ['inf','org','vel','pos'].forEach(k=>{ if(this[k]){ this[k].dispose(); this[k]=null; } }); },
  objU(P){ return {spherePositions:{v4:this.sph},cubePositions:{v4:this.cub},cubeQuaternions:{v4:this.cq},torusPositions:{v4:this.tor},torusQuaternions:{v4:this.tq},numSpheres:{i:P.spheres|0},numCubes:{i:P.cubes|0},numTori:{i:P.tori|0}}; },
  update(dt,t,P){ if(!this.vel) return; this.t+=dt; const T=this.t;
    if(P.spin>0){ const a=T*P.spin; for(const [Q,Q0] of [[this.cq,this.cq0],[this.tq,this.tq0]]) for(let j=0;j<10;j++){ // spin each about y: q·(axis y, angle a·(j+1)/5)
      const h=a*(j%3+1)*.5, s=Math.sin(h), c=Math.cos(h), x=Q0[j*4],y=Q0[j*4+1],z=Q0[j*4+2],w=Q0[j*4+3]; Q[j*4]=c*x+s*z; Q[j*4+1]=c*y+s*w; Q[j*4+2]=c*z-s*x; Q[j*4+3]=c*w-s*y; } }
    const goal=this.target&&(T-this.target.t<3||!P.aim)?this.target.p:P.aim?[60*Math.sin(T*.3),0,60*Math.cos(T*.23)]:[0,0,0];
    for(let i=0;i<3;i++) this.aim[i]+=(goal[i]-this.aim[i])*Math.min(1,dt*3);
    // the original's aim: from the spout at y=150, a horizontal velocity that reaches the target as it falls
    const src=[0,150,0], d=[src[0]-this.aim[0],src[1]-0,src[2]-this.aim[2]], steps=d[1]/.98, l=Math.hypot(...d), sv=[-d[0]/l*l/steps,0,-d[2]/l*l/steps];
    this.acc=Math.min(this.acc+dt,.1); gl.disable(gl.BLEND); const U=this.objU(P);
    while(this.acc>=1/60){ this.acc-=1/60;
      pass(this.velP,{...U,source:this.vel.read,positions:this.pos.read,particles:this.inf,original:this.org,reset:this.reset,scatter:P.scatter,friction:P.friction,gravity:P.gravity,spawnVelocity:sv},this.vel.write); this.vel.swap();
      pass(this.posP,{source:this.pos.read,velocities:this.vel.read,original:this.org,reset:this.reset,spread:P.spread,spawnSource:src},this.pos.write); this.pos.swap(); this.reset=0; } },
  render(out,P,t){ if(!this.vel) this.build(P); this.ensureMain(); const N=this.N;
    const az=this.t*P.orbit+.8, ro=[Math.sin(az)*P.dist*.75,P.dist*.45,Math.cos(az)*P.dist*.75], ta=[0,10,0], c=camBasis(ro,ta), fov=45*Math.PI/180, zoom=1/Math.tan(fov/2);
    const V=M4.look(ro,ta,[0,1,0]), Pm=M4.persp(fov,rw/rh,1,3000), VP=M4.mul(Pm,V); this.cam={c,zoom};
    const lt=V3.nrm(V3.sub([0,200,0],this.aim)), bc=hex2lin(P.background);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.mFB); gl.viewport(0,0,rw,rh); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); gl.disable(gl.BLEND);
    const gamma=x=>x.map(v=>Math.pow(v,1/2.2));
    use(this.objP,{...this.objU(P),ro,cf:c.f,cr:c.r,cu:c.u,zoom,aspect:rw/rh,VP,lightDir:lt,ocol:gamma(hex2lin(P.shapes)),back:gamma(bc)}); gl.bindVertexArray(quadVAO); gl.drawArrays(gl.TRIANGLES,0,3);
    gl.depthFunc(gl.LESS); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    use(this.partP,{positions:this.pos.read,particles:this.inf,velocities:this.vel.read,N,size:P.streak,resolution:[rw,rh],V,P:Pm,pcol:gamma(hex2lin(P.streaks)).map(x=>x*1.1),alpha:P.alpha});
    gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES,0,N*N*6);
    gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(quadVAO);
    pass(this.blit,{uS:{tex:this.mC}},out); },
  pointer(e,P){ if(!this.cam) return []; const {c,zoom}=this.cam, s=[(e.x*2-1)*rw/rh,e.y*2-1], rd=V3.nrm([c.f[0]*zoom+c.r[0]*s[0]+c.u[0]*s[1],c.f[1]*zoom+c.r[1]*s[0]+c.u[1]*s[1],c.f[2]*zoom+c.r[2]*s[0]+c.u[2]*s[1]]);
    if(rd[1]>-1e-3) return []; const k=-c.ro[1]/rd[1]; this.target={t:this.t,p:[Math.max(-120,Math.min(120,c.ro[0]+rd[0]*k)),0,Math.max(-120,Math.min(120,c.ro[2]+rd[2]*k))]}; return []; },
  hud(){ return this.N?(this.N*this.N/1000|0)+'k particles':''; }
};
CREDITS[0][1].push(['Polygon Shredder by Jaume Sanchez (spite)','MIT © 2014 Jaume Sanchez; simplex noise with derivatives MIT © 2011 Ashima Arts — ported to FX Lab\'s renderer','https://github.com/spite/polygon-shredder','Polygon Shredder (curl-noise simulation, oriented box particles, PCF shadow).'],
  ['SDF Physics by Jaume Sanchez (spite)','MIT © Jaume Sanchez — ported to FX Lab\'s renderer','https://github.com/spite/sdf-physics','SDF Physics (particle collisions against sphere/box/torus distance fields).']);

/* =====================================================================
   Jacob's Ladder (acher249/codevember-2026 #21 "Bolt", ladder version — MIT © 2026 Adam Chernick): the arc as a
   physical string of 44 points, ported from its arc.ts — it strikes at the throat, the hot air carries it up,
   its feet slide up the copper rods, convection stirs it, it stretches until the voltage can't hold it and
   snaps, leaving a rising ghost, then strikes again. Drawn here in one raymarched pass: rods, insulators and
   case lit by the arc itself, the arc as a 3D line glow occluded by the set.
   ===================================================================== */
const JL={ POINTS:44, STEP:1/240, ROD_RADIUS:.0045, POST_X:.082, BOX_TOP:.15, POST_TOP:.292, THROAT_Y:.385, THROAT_HALF:.0078, TIP_Y:1.13 };
JL.spreadOf=s=>.045+s*.25;
JL.rodLine=(side,spread)=>{ const t0=[side*JL.THROAT_HALF,JL.THROAT_Y,0], t1=[side*(JL.THROAT_HALF+spread),JL.TIP_Y,0], d=[t1[0]-t0[0],t1[1]-t0[1],0], L=Math.hypot(d[0],d[1]); return {t0,t1,d:[d[0]/L,d[1]/L,0],L}; };
JL.rootAt=(side,spread,u,out)=>{ const r=JL.rodLine(side,spread), RISE=JL.TIP_Y-JL.THROAT_Y; out[0]=r.t0[0]+(r.t1[0]-r.t0[0])*u-side*JL.ROD_RADIUS*.85*(RISE/Math.hypot(RISE,spread)); out[1]=r.t0[1]+(r.t1[1]-r.t0[1])*u; out[2]=0; return out; };
JL.alongRod=(side,spread,p)=>{ const r=JL.rodLine(side,spread); return (r.d[0]*(p[0]-r.t0[0])+r.d[1]*(p[1]-r.t0[1]))/r.L; };
class JLArc{
  constructor(){ const n=JL.POINTS, V=()=>Array.from({length:n},()=>[0,0,0]); this.p=V(); this.v=V(); this.ghost=V(); this.tmp=V(); this.cum=new Float32Array(n);
    this.ghostAge=10; this.feet=[0,0]; this.on=false; this.age=0; this.dark=0; this.wait=.1; this.length=0; this.flash=0; this.voltage=.7; this.spread=[.13,.13];
    this.probe=[0,0,0]; this.probing=false; this.caught=-1; this.strain=0; this.time=0; this.heat=0; this.events=[]; }
  limit(){ return .2+this.voltage*.56; }
  strike(){ this.on=true; this.age=0; this.flash=1; this.caught=-1; this.feet=[Math.random()*.012,Math.random()*.012]; const a=JL.rootAt(-1,this.spread[0],this.feet[0],[0,0,0]), b=JL.rootAt(1,this.spread[1],this.feet[1],[0,0,0]), n=JL.POINTS;
    for(let i=0;i<n;i++){ const t=i/(n-1), p=this.p[i]; for(let k=0;k<3;k++) p[k]=a[k]+(b[k]-a[k])*t; p[1]+=Math.sin(t*Math.PI)*(Math.random()-.3)*.004; p[2]+=Math.sin(t*Math.PI)*(Math.random()-.5)*.004; this.v[i]=[0,.05,0]; } this.events.push('strike'); }
  snap(){ if(!this.on) return; this.on=false; this.dark=0; this.caught=-1; for(let i=0;i<JL.POINTS;i++) this.ghost[i]=this.p[i].slice(); this.ghostAge=0; this.wait=.035+Math.random()*.09+(1-this.voltage)*.12; this.events.push('snap'); }
  update(delta){ const steps=Math.max(1,Math.ceil(delta/JL.STEP-1e-6)), h=delta/steps; for(let k=0;k<steps;k++) this.step(h); this.resample(); this.measure(); }
  step(h){ this.time+=h; this.flash*=Math.exp(-h*14); this.ghostAge+=h; if(this.ghostAge<1) for(const g of this.ghost) g[1]+=h*.35;
    if(!this.on){ this.dark+=h; if(this.voltage>.02&&this.dark>this.wait) this.strike(); return; } if(this.voltage<=.02){ this.snap(); return; }
    this.age+=h; const n=JL.POINTS, p=this.p, v=this.v, ss=(x,a,b)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
    this.heat=(.35+.65*ss(this.age,0,.45))*(.7+this.voltage*.5);
    for(let s=0;s<2;s++){ const side=s?1:-1, next=p[s?n-2:1], spread=this.spread[s], L=JL.rodLine(side,spread).L, want=clamp(JL.alongRod(side,spread,next),0,1);
      let foot=this.feet[s]+clamp(want-this.feet[s],-(.25*h)/L,(1.4*h)/L)+(.16*this.heat*h)/L; if(Math.random()<h*3) foot+=Math.random()*.012/L; this.feet[s]=clamp(foot,0,1); }
    JL.rootAt(-1,this.spread[0],this.feet[0],p[0]); JL.rootAt(1,this.spread[1],this.feet[1],p[n-1]);
    const buoy=3.3*this.heat, fade=Math.exp(-h*4.2), T=this.time;
    for(let i=1;i<n-1;i++){ const pi=p[i], x=pi[0], y=pi[1], z=pi[2], above=clamp((y-JL.THROAT_Y)/.4,0,1.4), yy=y-T*.55;
      const f=[Math.sin(yy*17+Math.sin(z*11+T*1.7)*1.3+T*2.1)+.25*Math.sin(yy*41-x*23+T*5.3), .5*Math.sin(x*19+T*1.3+Math.sin(yy*9))+.35*Math.sin(z*29-T*3.9), Math.sin(yy*13+Math.sin(x*15-T*1.1)*1.4-T*1.6)+.25*Math.sin(yy*37+z*21-T*4.7)];
      const sw=1.3+above*2.2, a=[f[0]*sw, buoy+f[1]*sw*.6, f[2]*sw*.45];
      if(this.probing){ const q=[this.probe[0]-x,this.probe[1]-y,this.probe[2]-z], d=Math.hypot(...q), pull=140*Math.exp(-(d*d)/(.11*.11))+6; for(let k=0;k<3;k++) a[k]+=q[k]*pull; }
      const t=i/(n-1); a[0]+=(p[0][0]+(p[n-1][0]-p[0][0])*t-x)*42; a[2]+=(p[0][2]+(p[n-1][2]-p[0][2])*t-z)*40;
      for(let k=0;k<3;k++){ v[i][k]=v[i][k]*fade+a[k]*h; pi[k]+=v[i][k]*h; } }
    if(this.caught>0&&this.caught<n-1){ const c=p[this.caught], e=1-Math.exp(-h*40); for(let k=0;k<3;k++) c[k]+=(this.probe[k]-c[k])*e; v[this.caught]=[0,0,0]; }
    const tmp=this.tmp; for(let i=1;i<n-1;i++) for(let k=0;k<3;k++) tmp[i][k]=(p[i-1][k]+p[i+1][k])*.5-p[i][k];
    for(let i=1;i<n-1;i++) if(i!==this.caught) for(let k=0;k<3;k++) p[i][k]+=tmp[i][k]*.42; }
  resample(){ if(!this.on) return; const p=this.p, c=this.cum, tmp=this.tmp, n=JL.POINTS, D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]); c[0]=0; for(let i=1;i<n;i++) c[i]=c[i-1]+D(p[i],p[i-1]);
    const total=c[n-1]; this.length=total; if(total<1e-5) return; let j=1;
    for(let i=0;i<n;i++){ const want=i/(n-1)*total; while(j<n-1&&c[j]<want) j++; const span=c[j]-c[j-1], t=clamp(span>1e-9?(want-c[j-1])/span:0,0,1); for(let k=0;k<3;k++) tmp[i][k]=p[j-1][k]+(p[j][k]-p[j-1][k])*t; }
    for(let i=1;i<n-1;i++) p[i]=tmp[i].slice();
    if(this.caught>0){ let best=this.caught, bd=1e9; for(let i=1;i<n-1;i++){ const d=D(p[i],this.probe); if(d<bd){ bd=d; best=i; } } this.caught=best; } }
  measure(){ if(!this.on){ this.strain=0; return; } const p=this.p, n=JL.POINTS; let best=0, bd=1e9; for(let i=0;i<n;i++){ const d=Math.hypot(p[i][0]-this.probe[0],p[i][1]-this.probe[1],p[i][2]-this.probe[2]); if(d<bd){ bd=d; best=i; } }
    if(!this.probing) this.caught=-1; else if(this.caught<0&&bd<.024&&best>1&&best<n-2) this.caught=best;
    this.strain=this.length/(this.limit()*(this.caught>0?1.3:1)); const top=Math.max(p[0][1],p[n-1][1]); let crest=0; for(const q of p) crest=Math.max(crest,q[1]);
    const wob=.93+.14*Math.sin(this.time*7.3+this.age*3.1); if(this.strain>wob||(top>JL.TIP_Y-.01&&crest>JL.TIP_Y+.28)) this.snap(); }
}
const JacobsLadder={
  id:'jacobs_ladder', name:"Jacob's Ladder", tag:'acher249/codevember-2026 #21 Bolt · ladder (MIT)',
  blurb:'A high-voltage arc strikes between two copper rods, rides its own hot air up the V, stretches into a loop and snaps, again and again. Press between the rods to reach into it: it bends toward you and, close enough, catches and stretches until it breaks.',
  schema:{
    Arc:{ voltage:[.7,0,1,.01,'Voltage'], spread:[.34,0,1,.01,'Rod spread'], slow:{v:false,label:'Slow motion'}, core:[1,.3,3,.01,'Core width'], glow:[1,0,3,.01,'Glow'], hue:'#6f58ff' },
    Scene:{ orbit:[.08,0,.5,.01,'Sway speed'], dist:[1.9,.8,3,.01,'Camera distance'], room:[.6,0,2,.01,'Room light'] }
  },
  postDefaults:{bloom:.42,bloomThresh:.95,vignette:.55,grain:.02,exposure:1.05,tonemap:'ACES'},
  presets:{ "Jacob's ladder":{}, 'Low hum':{voltage:.3}, 'Full power':{voltage:1,spread:.6}, 'Narrow V':{spread:.1}, 'Slow motion':{slow:true}, 'Green arc':{hue:'#38ff7a'}, 'Close-up':{dist:.9,orbit:.03} },
  init(){
    this.prog=frag(`
      #define NP 44
      uniform vec4 arcP[NP]; uniform vec4 ghostP[NP]; uniform vec4 lights[8]; uniform float live,ghostA,coreW,glowW,room,spread,flash; uniform vec3 ro,cf,cr,cu,hue; uniform float zoom,aspect;
      const float RR=.0045, PX=.082, BT=.15, PT=.292, TY=.385, TH=.0078, TIPY=1.13;
      float sdCap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
      float sdBox(vec3 p,vec3 b){ vec3 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.); }
      float sdCylY(vec3 p,float r,float y0,float y1){ vec2 d=vec2(length(p.xz)-r, abs(p.y-(y0+y1)*.5)-(y1-y0)*.5); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
      // material ids: 1 copper, 2 brass, 3 porcelain, 4 case, 5 floor
      vec2 rod(vec3 p,float s){ vec3 t0=vec3(s*TH,TY,0), t1=vec3(s*(TH+spread),TIPY,0), d0=normalize(t1-t0);
        vec3 a=vec3(s*PX,PT-.02,0), b=vec3(s*PX,PT+.012,0), c=vec3(s*PX*.52,PT+.048,0), e=t0-d0*.03; e.x=s*(TH+.0045);
        float d=min(min(sdCap(p,a,b,RR),sdCap(p,b,c,RR)),min(sdCap(p,c,e,RR),min(sdCap(p,e,t0,RR),sdCap(p,t0,t1,RR))));
        return vec2(d,1.); }
      vec2 opU(vec2 a,vec2 b){ return a.x<b.x?a:b; }
      vec2 map(vec3 p){ vec2 r=opU(rod(p,-1.),rod(p,1.));
        for(int i=0;i<2;i++){ float s=i==0?-1.:1.; vec3 q=p-vec3(s*PX,0,0);
          float ins=sdCylY(q,.022,BT,PT-.04); ins=min(ins,sdCylY(q,.03-.006*step(.5,fract((q.y-BT)*45.)),BT+.01,PT-.06)); r=opU(r,vec2(ins,3.));
          r=opU(r,vec2(sdCylY(q,.008,PT-.045,PT-.005),2.)); }
        r=opU(r,vec2(sdBox(p-vec3(0,BT*.5,0),vec3(.17,BT*.5,.09))-.004,4.)); r=opU(r,vec2(p.y,5.)); return r; }
      vec3 nrm(vec3 p){ const vec2 e=vec2(.0004,-.0004); return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x); }
      float segRay(vec3 ro,vec3 rd,vec3 a,vec3 b,float tmax,out float ts){ vec3 ba=b-a, oa=ro-a; float bb=dot(ba,ba), bd=dot(ba,rd), bo=dot(ba,oa), dO=dot(rd,oa);
        float den=bb-bd*bd; float h=clamp(den>1e-9?(bo-bd*dO)/den*0.+((bo*1.-dO*bd)/den):0.,0.,1.);
        // closest points between ray and segment
        float t=max(dot(a+ba*h-ro,rd),0.); for(int k=0;k<2;k++){ h=clamp(dot(ro+rd*t-a,ba)/bb,0.,1.); t=max(dot(a+ba*h-ro,rd),0.); }
        ts=t; if(t>tmax) return 1e3; return length(ro+rd*t-(a+ba*h)); }
      void main(){ vec2 s=(vUv*2.-1.)*vec2(aspect,1.); vec3 rd=normalize(cf*zoom+cr*s.x+cu*s.y); float t=.05; vec2 h=vec2(0); bool hit=false;
        for(int i=0;i<200;i++){ h=map(ro+rd*t); if(h.x<.0002*t){ hit=true; break; } t+=h.x*.9; if(t>8.) break; }
        vec3 col=vec3(.006,.006,.009)*room; float tmax=hit?t:1e3;
        if(hit){ vec3 p=ro+rd*t, n=nrm(p); float id=h.y; vec3 alb; float rough, metal;
          if(id<1.5){ alb=vec3(.78,.42,.25); rough=.25; metal=1.; float ht=clamp((p.y-TY)/.6,0.,1.); alb=mix(alb,vec3(.42,.23,.47),.5*smoothstep(.02,.0,abs(p.y-TY-.02))*.0+.35*smoothstep(.0,.15,ht)*(1.-smoothstep(.2,.7,ht))); }
          else if(id<2.5){ alb=vec3(.85,.65,.3); rough=.3; metal=1.; } else if(id<3.5){ alb=vec3(.9,.88,.83); rough=.15; metal=0.; } else if(id<4.5){ alb=vec3(.03,.032,.03); rough=.5; metal=0.; } else { alb=vec3(.02); rough=.7; metal=0.; }
          vec3 V=-rd; vec3 F0=mix(vec3(.04),alb,metal); vec3 acc=vec3(0);
          for(int k=0;k<8;k++){ vec3 L=lights[k].xyz-p; float d2=dot(L,L); L*=inversesqrt(d2); float nl=max(dot(n,L),0.); vec3 H=normalize(L+V); float a2=pow(rough,4.);
            float D=a2/(3.14159*pow(dot(n,H)*dot(n,H)*(a2-1.)+1.,2.)); vec3 F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.);
            acc+=lights[k].w/(d2+.002)*nl*(alb*(1.-metal)/3.14159+F*D*.25); }
          vec3 amb=room*.06*(alb*(1.-metal)+F0*.5)*(.5+.5*n.y); col=acc*hue*0.+acc*mix(vec3(1),hue*1.6+.3,.55)+amb; }
        // the arc: a 3D line glow, occluded by the set
        float core=0., halo=0.;
        for(int i=0;i<NP-1;i++){ float ts; float d=segRay(ro,rd,arcP[i].xyz,arcP[i+1].xyz,tmax,ts); if(d>=.2) continue;
          float w=.0011*coreW*(1.+ts*.0); core+=exp(-d*d/(w*w))*live; float g=.014*glowW; halo+=max(g*g/(d*d+g*g)-g*g/(.04+g*g),0.)*live*.025; }
        float gh=0.; if(ghostA>0.) for(int i=0;i<NP-1;i+=2){ float ts; float d=segRay(ro,rd,ghostP[i].xyz,ghostP[i+2>NP-1?NP-1:i+2].xyz,tmax,ts); float g=.02; gh+=g*g/(d*d+g*g)*ghostA*.03; }
        col+=mix(vec3(.78,.71,1.),vec3(1.,.98,1.),clamp(core,0.,1.))*core*3.+hue*halo*(1.+flash)+vec3(1.,.54,.36)*gh*.6+hue*.2*gh;
        o=vec4(col,1.); }`);
    this.arc=new JLArc(); this.arc.spread=[JL.spreadOf(.34),JL.spreadOf(.34)]; for(let i=0;i<240;i++) this.arc.update(1/60); this.arc.events.length=0; this.t=0; this.lastPtr=-9; this.flick=1; },
  build(){}, dispose(){},
  update(dt,t,P){ this.t+=dt; const a=this.arc; a.voltage=P.voltage; a.spread=[JL.spreadOf(P.spread),JL.spreadOf(P.spread)]; a.probing=this.t-this.lastPtr<.12; a.update(Math.min(dt,.05)*(P.slow?.2:1)); a.events.length=0; this.flick=.82+Math.random()*.3; },
  render(out,P,t){ const a=this.arc, az=.7*Math.sin(this.t*P.orbit*2.5), ta=[0,.6,0], ro=[Math.sin(az)*P.dist,.7,Math.cos(az)*P.dist], c=camBasis(ro,ta), zoom=1/Math.tan(32*Math.PI/360); this.cam={c,zoom};
    const live=a.on?(.6+P.voltage*.7)*(1+a.flash*.9)*this.flick:0, ap=[], gp=[], L=[];
    for(let i=0;i<JL.POINTS;i++){ ap.push(...a.p[i],0); gp.push(...a.ghost[i],0); }
    for(let k=0;k<8;k++){ const q=a.p[Math.round(k/7*(JL.POINTS-1))]; L.push(q[0],q[1],q[2],live*.009); }
    pass(this.prog,{arcP:{v4:ap},ghostP:{v4:gp},lights:{v4:L},live,ghostA:a.ghostAge<1?Math.max(0,1-a.ghostAge)*(.5+P.voltage*.5):0,coreW:P.core,glowW:P.glow,room:P.room,spread:JL.spreadOf(P.spread),flash:a.flash,
      ro,cf:c.f,cr:c.r,cu:c.u,zoom,aspect:rw/rh,hue:hex2lin(P.hue)},out); },
  pointer(e,P){ if(!this.cam) return []; const {c,zoom}=this.cam, s=[(e.x*2-1)*rw/rh,e.y*2-1], rd=V3.nrm([0,1,2].map(k=>c.f[k]*zoom+c.r[k]*s[0]+c.u[k]*s[1]));
    // onto the ladder's plane through the rods, facing the camera
    const n=V3.nrm([c.f[0],0,c.f[2]]), den=V3.dot(rd,n); if(Math.abs(den)<1e-4) return []; const k=-V3.dot(c.ro,n)/den; this.arc.probe=[c.ro[0]+rd[0]*k,c.ro[1]+rd[1]*k,c.ro[2]+rd[2]*k]; this.lastPtr=this.t; return []; },
  hud(){ return this.arc.on?'arc '+(this.arc.length*100).toFixed(0)+' cm · strain '+(this.arc.strain*100|0)+'%':'striking…'; }
};
CREDITS[0][1].push(["Jacob's Ladder (Codevember 2026 #21 Bolt) by Adam Chernick",'MIT © 2026 Adam Chernick — arc physics ported from ladder/arc.ts and rods.ts onto FX Lab\'s renderer','https://github.com/acher249/codevember-2026/tree/main/21-bolt/ladder',"Jacob's Ladder (arc string simulation, rods, ghost)."]);
