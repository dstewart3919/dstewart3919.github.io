/* Predator Engine · sky · its core shader programs (split out of the core's init in v105). Each is built once, at the engine's init: GE_PROG.<name>() -> this.p.<name> */
GE_PROG.skyGen = () => geProgram(RL_HEAD + `in vec2 vUv; out vec4 o; uniform vec3 uSunL,uSunC; uniform vec2 uSunLobe; ${FXR.glsl.cam} ${RL_SKY}
        void main(){ vec3 rd=rayDir(vUv), c=skyCol(rd); float mu=dot(rd,uSunL);${typeof GE_WRF_CUBE !== 'undefined' ? GE_WRF_CUBE : ''}
          /* the bright haze round the sun (Mie forward scattering, as in the atmospheric sky), fading below the horizon and once the sun has set */
          c+=uSunC*.018*.4224/pow(max(1.5776-1.52*mu,1e-3),1.5)*smoothstep(-.05,.1,rd.y)*smoothstep(-.2,.05,uSunL.y); o=vec4(c,1.); }`);
GE_PROG.bgCube = () => geProgram(GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; ${FXR.glsl.cam} uniform samplerCube uSkyCube; void main(){ o0=vec4(textureLod(uSkyCube,rayDir(vUv),0.).rgb,6e4); }`);
GE_PROG.bgTex = () => geProgram(GE_HEAD + `in vec2 vUv; layout(location=0) out vec4 o0; uniform sampler2D uS; void main(){ o0=vec4(texture(uS,vUv).rgb,6e4); }`);
GE_PROG.csBake = () => geProgram(RL_HEAD + `in vec2 vUv; out vec4 o; uniform vec3 uSunL; uniform float uHalf;
        void main(){ vec2 xz=(vUv*2.-1.)*uHalf+uSunL.xz*(700./max(uSunL.y,.15)), cp=xz/700.*1.4; o=vec4(1.-.85*smoothstep(.5,.85,fbm(vec3(cp,1.7),5))); }`);
