/* The real stars: name, right ascension (hours), declination (degrees), brightness (magnitude: smaller is brighter),
   how far (light years), kind. They stand where they truly do, so the
   Big Dipper, Orion and the rest are there to find. The thousands of faint ones between them (main.js) are made up.
   The map of the galaxy uses the same list (galaxy.js). */
import { AT_FAR, SKY_ORDER } from '../engine/world.js';
import { REL_GLSL, U as REL } from '../jump/swift.js';
import * as THREE from 'three';

const RAW = `Sirius,6.752,-16.716,-1.46,8.6,A1|Canopus,6.399,-52.696,-.74,310,A9|Alpha Centauri,14.66,-60.834,-.27,4.37,G2|Arcturus,14.261,19.182,-.05,36.7,K1|Vega,18.616,38.784,.03,25,A0|Capella,5.278,45.998,.08,42.9,G3|Rigel,5.242,-8.202,.13,860,B8|Procyon,7.655,5.225,.34,11.5,F5|Achernar,1.629,-57.237,.46,139,B6|Betelgeuse,5.919,7.407,.5,550,M1|Hadar,14.064,-60.373,.61,390,B1|Altair,19.846,8.868,.76,16.7,A7|Acrux,12.443,-63.099,.76,320,B0|Aldebaran,4.599,16.509,.86,65,K5|Antares,16.49,-26.432,.96,550,M1|Spica,13.42,-11.161,.97,250,B1|Pollux,7.755,28.026,1.14,33.8,K0|Fomalhaut,22.961,-29.622,1.16,25,A3|Deneb,20.69,45.28,1.25,2600,A2|Mimosa,12.795,-59.689,1.25,280,B0|Regulus,10.14,11.967,1.36,79,B8|Adhara,6.977,-28.972,1.5,430,B2|Castor,7.577,31.888,1.58,51,A1|Gacrux,12.519,-57.113,1.63,88,M3|Shaula,17.56,-37.104,1.62,570,B2|Bellatrix,5.419,6.35,1.64,250,B2|Elnath,5.438,28.608,1.65,134,B7|Miaplacidus,9.22,-69.717,1.69,113,A1|Alnilam,5.604,-1.202,1.69,2000,B0|Alnitak,5.679,-1.943,1.74,1260,O9|Alnair,22.137,-46.961,1.74,101,B6|Alioth,12.9,55.96,1.77,83,A1|Dubhe,11.062,61.751,1.79,123,K0|Mirfak,3.405,49.861,1.8,510,F5|Wezen,7.14,-26.393,1.84,1600,F8|Kaus Australis,18.403,-34.385,1.85,143,B9|Alkaid,13.792,49.313,1.86,104,B3|Avior,8.375,-59.51,1.86,605,K3|Sargas,17.622,-42.998,1.87,300,F1|Menkalinan,5.992,44.947,1.9,81,A1|Atria,16.811,-69.028,1.91,391,K2|Alhena,6.629,16.399,1.92,109,A1|Peacock,20.427,-56.735,1.94,179,B2|Alsephina,8.745,-54.709,1.96,80,A1|Mirzam,6.378,-17.956,1.98,490,B1|Alphard,9.46,-8.659,1.98,180,K3|Polaris,2.53,89.264,1.98,433,F7|Hamal,2.12,23.462,2,66,K2|Diphda,.726,-17.987,2.04,96,K0|Mizar,13.399,54.925,2.04,83,A2|Nunki,18.921,-26.297,2.05,228,B2|Mirach,1.162,35.621,2.05,197,M0|Alpheratz,.14,29.09,2.06,97,B8|Rasalhague,17.582,12.56,2.07,49,A5|Kochab,14.845,74.156,2.08,131,K4|Saiph,5.796,-9.67,2.09,650,B0|Algieba,10.333,19.842,2.1,130,K1|Algol,3.136,40.956,2.12,90,B8|Denebola,11.818,14.572,2.13,36,A3|Almach,2.065,42.33,2.17,350,K3|Suhail,9.133,-43.433,2.21,545,K4|Sadr,20.37,40.257,2.23,1800,F8|Mintaka,5.533,-.299,2.23,1200,O9|Alphecca,15.578,26.715,2.23,75,A0|Eltanin,17.943,51.489,2.23,154,K5|Schedar,.675,56.537,2.24,228,K0|Naos,8.06,-40.003,2.25,1080,O4|Caph,.153,59.15,2.27,54,F2|Larawag,16.836,-34.293,2.29,64,K1|Dschubba,16.006,-22.622,2.32,440,B0|Merak,11.031,56.382,2.37,79,A1|Ankaa,.438,-42.306,2.38,85,K0|Enif,21.736,9.875,2.39,690,K2|Izar,14.75,27.074,2.4,203,K0|Scheat,23.063,28.083,2.42,196,M2|Phecda,11.897,53.695,2.44,83,A0|Aludra,7.402,-29.303,2.45,2000,B5|Gamma Cassiopeiae,.945,60.717,2.47,550,B0|Markab,23.079,15.205,2.48,133,B9|Gienah Cygni,20.77,33.97,2.48,73,K0|Menkar,3.038,4.09,2.53,250,M1|Zosma,11.235,20.524,2.56,58,A4|Arneb,5.546,-17.822,2.58,2200,F0|Gienah,12.263,-17.542,2.59,154,B8|Acrab,16.091,-19.805,2.62,400,B1|Kraz,12.573,-23.397,2.65,146,G5|Phact,5.661,-34.074,2.65,260,B7|Ruchbah,1.43,60.235,2.68,99,A5|Tarazed,19.771,10.613,2.72,395,K3|Algenib,.221,15.184,2.84,390,B2|Alcyone,3.791,24.105,2.87,440,B7|Fawaris,19.75,45.131,2.87,165,B9|Algorab,12.498,-16.515,2.95,87,B9|Minkar,12.169,-22.62,3,318,K2|Albireo,19.512,27.96,3.05,430,K3|Sulafat,18.982,32.69,3.25,620,B9|Megrez,12.257,57.033,3.31,80,A3|Segin,1.907,63.67,3.37,410,B3|Tau Ceti,1.734,-15.937,3.5,11.9,G8|Meissa,5.586,9.934,3.5,1100,O8|Sheliak,18.835,33.363,3.5,960,B7|Atlas,3.819,24.053,3.63,440,B8|Electra,3.748,24.113,3.7,440,B6|Epsilon Eridani,3.549,-9.458,3.73,10.5,K2|Maia,3.763,24.368,3.87,440,B8|Merope,3.772,23.948,4.18,440,B6|Taygeta,3.753,24.467,4.3,440,B6|61 Cygni,21.115,38.749,5.2,11.4,K5|51 Pegasi,22.958,20.769,5.5,50.5,G5|55 Cancri,8.876,28.331,5.95,41,K0|Lalande 21185,11.056,35.97,7.5,8.3,M2|HD 209458,22.053,18.884,7.65,159,G0|Barnard's Star,17.963,4.693,9.5,5.96,M4|Luyten's Star,7.457,5.226,9.87,12.2,M3|Gliese 581,15.324,-7.722,10.6,20.5,M3|Proxima Centauri,14.495,-62.679,11.1,4.24,M5|Ross 128,11.796,.804,11.1,11,M4|Kepler-452,19.737,44.279,13.4,1800,G2|Wolf 359,10.941,7.015,13.5,7.9,M6|Kepler-186,19.91,43.955,14.6,580,M1|Teegarden's Star,2.884,16.881,15.1,12.5,M7|TRAPPIST-1,23.108,-5.041,18.8,40.7,M8`;
const D = Math.PI / 180;
/** a direction in the still frame (orbits.js) */
export const dirOf = (ra, dec) =>
  new THREE.Vector3(Math.cos(dec * D) * Math.cos(ra * 15 * D), Math.cos(dec * D) * Math.sin(ra * 15 * D), Math.sin(dec * D));
const TEMP = { O: [40000, 33000], B: [30000, 10500], A: [9900, 7500], F: [7300, 6050], G: [5950, 5300], K: [5250, 3950], M: [3850, 2300] };

export const heat = c => {
  const [a, b] = TEMP[c[0]];
  return a + (b - a) * (+c.slice(1) / 10);
};

/** the colour of a star at a temperature, brightest part 1 */
export function tint(T, out = new THREE.Vector3()) {
  const t = T / 100,
    r = t <= 66 ? 1 : 1.293 * Math.pow(t - 60, -0.1332),
    g = t <= 66 ? 0.3901 * Math.log(t) - 0.6318 : 1.1299 * Math.pow(t - 60, -0.0755),
    b = t >= 66 ? 1 : t <= 19 ? 0 : 0.5432 * Math.log(t - 10) - 1.1963;
  const m = Math.max(r, g, b);
  return out.set(Math.pow(r / m, 1.6), Math.pow(Math.max(g, 0) / m, 1.6), Math.pow(Math.max(b, 0) / m, 1.6));
}

export const STARS = RAW.split('|').map(s => {
  const [name, ra, dec, mag, ly, cls] = s.split(',');
  const m = +mag,
    d = +ly,
    T = heat(cls),
    lum = Math.pow(10, (4.83 - (m - 5 * Math.log10(d / 32.6))) / 2.5); // times the sun's light
  return { name, ra: +ra, dec: +dec, mag: m, ly: d, cls, T, lum, dir: dirOf(+ra, +dec) };
});

/* the bright ones, as points on the sky */
export function sky() {
  const S = STARS.filter(s => s.mag < 5.6),
    n = S.length,
    p = new Float32Array(n * 3),
    c = new Float32Array(n * 3),
    k = new Float32Array(n),
    v = new THREE.Vector3();
  S.forEach((s, i) => {
    s.dir.toArray(p, i * 3);
    tint(s.T, v).toArray(c, i * 3);
    k[i] = s.mag;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aC', new THREE.BufferAttribute(c, 3));
  g.setAttribute('aM', new THREE.BufferAttribute(k, 1));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      depthWrite: false, // not marked transparent, or it would be drawn after the worlds and shine through them
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      uniforms: { ...REL, uK: { value: 1 }, uPx: { value: 1 }, uT: { value: 0 }, uTw: { value: 0 } },
      vertexShader:
        REL_GLSL +
        `
attribute vec3 aC;
attribute float aM;
uniform float uK, uPx, uT, uTw;
varying vec3 vC;
void main(){
  vec3 dd=normalize(position);
  if(uRel.w>0.0) dd=relBend(dd,uRel.w);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(dd*length(position)*9.0,1.0);
  ` +
        AT_FAR +
        `
  float b=pow(10.0,-0.4*(aM-1.0)*0.62), tw=1.0-uTw*0.4*(0.5+0.5*sin(uT*(6.0+fract(aM*7.3)*7.0)+aM*50.0));
  vC=aC*uK*tw*(0.45+1.5*b);
  if(uRel.w>0.0) vC*=min(relTint(relShift(dd)),vec3(6.0));
  gl_PointSize=uPx*(4.2+4.4*min(b,2.6));
}`,
      fragmentShader: `
varying vec3 vC;
void main(){
  vec2 q=gl_PointCoord*2.0-1.0;
  float r=dot(q,q);
  if(r>1.0) discard;
  float a=exp(-r*13.0)*2.0+0.14*(1.0-r)*(1.0-r);
  gl_FragColor=vec4(vC*a,1.0);
}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = SKY_ORDER + 1;
  return m;
}
