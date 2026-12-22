/* =====================================================================
   Predator Engine · water · reflection fixes (water/water_reflfix.js): class ReflFixSystem (ReflFix). v185. Two faults in what the water mirrors, each a setting.
   1. Stripes in the sky's reflection close up. Two causes. (a) A reflection direction that pointed below the horizon was folded back up (R.y = |R.y|), so
    along every wave face that tips toward the camera both sides of the fold mirrored the bright band of sky at the horizon: a white line round each such face.
    Now such a face shows the water in front of it. (b) The water shader took its surface normal from the mesh's own triangles (the change of the surface's
    place across neighbouring pixels), so near the camera every triangle was one flat mirror and the lines came doubled along the rows of the mesh.
    Setting waterNormals "Smooth": the open sea's base is flat (its waves come from the wave formula, which the shader adds anyway) and lakes and rivers
    take their slope from the water map (ground + depth, read between the texels) wherever the four neighbours are wet; the bank keeps the mesh normal.
    "Faceted (as before)" is the old look.
   2. The sun in reflections. The water added a wide soft glint (a 4 degree lobe) wherever the folded reflection direction neared the sun, on top of the sky
    cube's own 2 degree sun, so the mirrored sun was a blob, a degree off, larger than the sun in the sky. Setting sunRefl "Exact disc": the sun is mirrored
    where the true reflection direction meets it, at the size the sky draws it (the cloud sky's 0.3 degree disc with a darker limb; under the skybox and
    the atmospheric sky the cube already holds the sun, and it is read at the unfolded direction), hidden by land and clouds through the shadow term;
    the blurred sun the cube and the cloud image hold is taken out round it. A share of the old soft glint can stay as glitter (sunGlintSoft).
    The sky cube (car, boat, objects, wet ground) draws its sun at the smallest size its 256-pixel faces can hold while the cloud sky is the visible sky.
   Hooks: three in the water shader (water/shaders.js), one in the sky cube's shader (sky/shaders.js), one in its uniforms (sky/render.js). The FFT ocean
   surface (water/ocean_surface.js) has its own sun glitter and normals and is not touched.
   ===================================================================== */
const GE_WRF_NORMALS = ['Smooth (flat sea, lakes and rivers from the water map)', 'Faceted (the mesh, as before v185)'], GE_WRF_SUN = ['Exact disc (where and as large as the sky\'s sun)', 'Soft glint (as before v185)'];
const GE_WRF_DECL = `
        uniform vec4 uSunFx; uniform vec3 uSunFx2; vec3 wrfSun=vec3(0.);   /* exact sun on, share of the old glint kept, smooth normals on, the sky has a true disc | the disc's radius (rad), its brightness, how much of the ripples and waves move it */`;
const GE_WRF_NG = `
          if(uSunFx.z>.5){ float so=t.a*smoothstep(.2,3.5,dW); ng=normalize(mix(ng,vec3(0.,1.,0.),so));   /* the sea: flat under the wave formula */
            if(so<.99&&length(vP-uEye)<300.){ float tx=1./float(textureSize(uT,0).x); vec2 a=vec2(tx,0.), b=vec2(0.,tx); float wl=texture(uW,uv-a).r, wr=texture(uW,uv+a).r, wd=texture(uW,uv-b).r, wu=texture(uW,uv+b).r, mn=min(min(wl,wr),min(wd,wu));
              if(mn>.01){ vec3 ns=normalize(vec3(wl+texture(uT,uv-a).r-wr-texture(uT,uv+a).r,2.*uS*tx,wd+texture(uT,uv-b).r-wu-texture(uT,uv+b).r)); ng=normalize(mix(ng,ns,smoothstep(.01,.1,mn)*(1.-so))); } } }`;
const GE_WRF_REFL = `
          if(uSunFx.z>.5) refl=mix(refl,body,smoothstep(.02,-.1,reflect(V,n).y)*.85);   /* a wave face that looks below the horizon mirrors the water in front of it, not the sky folded back up (the fold drew a bright line of horizon along every such face) */
          if(uSunFx.x>.5){ vec3 R0=reflect(V,normalize(mix(vec3(0.,1.,0.),n,uSunFx2.z))); float sd=dot(R0,uSunL);   /* the disc sits where still water would mirror it; ripples and waves only nudge it (the glitter they make is the soft glint) */ if(sd>.994&&R0.y>0.){
              if(uSunFx.w>.5){ float ang=length(cross(R0,uSunL)); refl=mix(refl,min(refl,textureLod(uSkyCube,normalize(R+normalize(vec3(uSunL.z,0.,-uSunL.x))*.3),2.).rgb*2.2),smoothstep(.9994,.9998,sd));   /* the blurred sun out: no brighter here than the sky 17 degrees to the side of it */
                wrfSun=uSunC*uExp*uSunFx2.y*smoothstep(uSunFx2.x,uSunFx2.x*.83,ang)*(.4+.6*sqrt(max(1.-ang*ang/(uSunFx2.x*uSunFx2.x),0.)))*clamp((shd-.45)/.55,0.,1.); refl+=wrfSun; }   /* the disc in */
              else if(R0.y>.02) refl=mix(refl,textureLod(uSkyCube,R0,0.).rgb,smoothstep(.994,.997,sd)); } }   /* the cube holds the sun: read where it truly is */`;
const GE_WRF_COL = `
          if(uSunFx.x>.5){ vec3 blob=uSunC*uExp*pow(max(dot(R,uSunL),0.),350.)*4.*shd; float keep=mix(uSunFx.y,max(uSunFx.y,.6),oc*clamp(uWaveH*2.5,0.,1.)); col-=blob*(1.-keep); ocGl=blob*keep+wrfSun*F; }   /* a sea with waves keeps most of the soft glitter (its ripples are finer than a pixel); calm water shows the disc */`;
/* the sky cube's sun (sky/shaders.js): the lobe the library's sky draws is swapped for one of the asked width (uSunLobe: exponent, brightness; 0 = leave it) */
const GE_WRF_CUBE = `
          if(uSunLobe.x>0.&&uEnv==0&&rd.y>-.03){ float sd=max(dot(rd,uSunL),0.); c+=uSunC*(pow(sd,uSunLobe.x)*uSunLobe.y-pow(sd,1400.)*28.); }`;
class ReflFixSystem extends PESystem {
  static key = 'reflfix';
  static needs = [];
  constructor() {
    super('water.reflfix', { label: 'Water reflections: smooth normals, the sun as a disc', file: 'water/water_reflfix.js', groups: ['Reflections'] });
    this.mode = 1;
    this.P = null;
  }
  exact(P) {
    return (P.sunRefl || GE_WRF_SUN[0]) === GE_WRF_SUN[0];
  }
  init(R) {
    this.R = R;
    const S = this;
    Predator.uniforms(this.name, 3, function (X) {
      const P = X.P;
      S.P = P;
      S.mode = X.skyMode;
      return { uSunFx: [S.exact(P) ? 1 : 0, P.sunGlintSoft ?? .1, (P.waterNormals || GE_WRF_NORMALS[0]) === GE_WRF_NORMALS[0] ? 1 : 0, X.skyMode === 0 ? 1 : 0], uSunFx2: [.0053, P.sunReflGain ?? 40, P.sunRipple ?? .25] };
    });
    R.commands.on('reflfix', () => this.report(), 'water reflection fixes: normals, the sun');
  }
  /* for the sky cube (sky/render.js): while the cloud sky is what is seen, the cube's sun is as small as its faces can hold */
  envU(P) {
    return { uSunLobe: this.exact(P) && this.mode === 0 ? [20000, 90] : [0, 0] };
  }
  report() {
    const P = this.P || {};
    return { waterNormals: P.waterNormals || GE_WRF_NORMALS[0], sunRefl: P.sunRefl || GE_WRF_SUN[0], sky: this.mode === 0 ? 'cloud sky: analytic disc, 0.3 degrees' : 'the sky cube holds the sun' };
  }
  line() {
    const P = this.P || {};
    return `water reflections: normals ${(P.waterNormals || GE_WRF_NORMALS[0]).split(' ')[0].toLowerCase()} · sun ${this.exact(P) ? (this.mode === 0 ? 'exact disc (0.3 degrees, the cloud sky\'s)' : 'exact (read from the sky cube at the true direction)') : 'soft glint (old)'}`;
  }
}
GameEngine.schema.Reflections = { ...(GameEngine.schema.Reflections || {}), waterNormals: { v: GE_WRF_NORMALS[0], options: GE_WRF_NORMALS, label: 'Water normals (smooth: no stripes in the sky\'s reflection close up)' }, sunRefl: { v: GE_WRF_SUN[0], options: GE_WRF_SUN, label: 'The sun in the water' },
  sunGlintSoft: [.1, 0, 1, .05, 'Sun in the water: share of the old soft glint kept on calm water (a sea with waves keeps 60%)'], sunReflGain: [40, 5, 200, 1, 'Sun in the water: the disc\'s brightness (\u00d7 sunlight)'], sunRipple: [.25, 0, 1, .01, 'Sun in the water: how much ripples and waves move the disc (1 = fully: it breaks into glitter)'] };
