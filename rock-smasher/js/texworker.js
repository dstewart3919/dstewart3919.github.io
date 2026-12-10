/* Rock smasher texture worker: the Parallax Texture Generator library plus rock materials made for boulders.
   The new materials use the library's own def() API and helpers, so they tile and export like the rest. */
importScripts('../vendor/parallax-texture-generator/lib.js');

const warpU = (u, v, s, a) => u + a * (fbm(u, v, 3, 3, s + 201) - .5);
const warpV = (u, v, s, a) => v + a * (fbm(u, v, 3, 3, s + 202) - .5);
/* hairline fractures: thin ridges of warped noise, broken up so they start and stop */
function hairline(u, v, s, amt, p = 3) { if (amt <= 0) return 0; return amt * ss(.962, .994, ridged(warpU(u, v, s, .12), warpV(u, v, s, .12), p, 4, s + 7)) * ss(.3, .55, fbm(u, v, 2, 3, s + 8) + .25 * amt); }
/* spalled facets: big tilted chips separated by soft grooves. Returns the height change. */
let SPE = 0;
function spall(C, u, v, s, amt) {
  const wu = warpU(u, v, s, .07), wv = warpV(u, v, s, .07); vor(C, wu, wv); const n = C.n, e = (V2 - V1) * .5; SPE = e;
  return amt * (.5 * ((wu * n - VCX) * (hash(VID, 2, s) - .5) + (wv * n - VCY) * (hash(VID, 3, s) - .5)) * ss(0, .09, e) + .07 * (hash(VID, 4, s) - .5) - .09 * ss(.035, 0, e));
}

/* ---------------- Weathered granite ---------------- */
const BGR = { grey: [[.55, .55, .54], [.8, .79, .76], [.11, .11, .12], [.42, .4, .38]], pink: [[.6, .48, .44], [.84, .7, .64], [.13, .11, .11], [.45, .36, .32]], dark: [[.3, .31, .33], [.52, .52, .52], [.06, .06, .07], [.24, .23, .22]], tan: [[.6, .54, .44], [.82, .76, .64], [.18, .14, .1], [.45, .38, .28]] };
function granitePx(P, s) {
  const g = P.grain | 0, C1 = cells(g, s + 1, 1), C2 = cells(Math.round(g * 1.7), s + 2, 1), C3 = cells(Math.round(g * 2.6), s + 3, 1), F = cells(4, s + 4, .9), pal = BGR[P.tone];
  return (u, v, o) => {
    const big = fbm(warpU(u, v, s, .1), warpV(u, v, s, .1), 3, 5, s + 10), mid = fbm(u, v, 14, 4, s + 11), fine = nz(u, v, 256, s + 12);
    vor(C1, u, v); col(o, pal[0], .86 + .28 * hash(VID, 1, s)); let sp = 0;
    vor(C2, u, v); if (hash(VID, 1, s + 1) < .48) { const m = ss(.03, .12, (V2 - V1) * .5); mixc(o, pal[1], m * (.6 + .4 * hash(VID, 2, s))); sp = .012 * m; }
    vor(C3, u, v); let mica = 0; if (hash(VID, 1, s + 2) < .26) { mica = ss(.05, .16, (V2 - V1) * .5); mixc(o, pal[2], mica); sp -= .014 * mica; }
    shade(o, .82 + .36 * big);
    let h = .5 + .3 * (big - .5) + .1 * (mid - .5) + .014 * (fine - .5) + sp + spall(F, u, v, s, P.chips);
    const ck = Math.max(hairline(u, v, s, P.cracks), .6 * P.chips * ss(.012, 0, SPE)); h -= .28 * ck; shade(o, 1 - .6 * ck);
    const low = ss(.52, .3, h), st = P.weather * (.5 * low + .5 * ss(.5, .75, fbm(u, v, 5, 4, s + 13))); mixc(o, pal[3], st * .55); shade(o, 1 - .12 * st);
    const lc = P.lichen * ss(.6, .7, fbm(u, v, 7, 4, s + 14) + .12 * (nz(u, v, 64, s + 15) - .5)) * (1 - ck);
    if (lc > 0) { mixv(o, .6, .63, .44, lc * .75); mixv(o, .78, .55, .16, lc * ss(.72, .82, nz(u, v, 48, s + 16))); h += .012 * lc; }
    o.h = h; o.ro = .86 - .3 * mica + .08 * st;
  };
}
def('bgranite', { name: 'Weathered granite', g: 13, look: { depth: .08, puddle: 0, tile: 1 },
  p: [['grain', 'Crystals across', 20, 70, 1, 40], ['chips', 'Spalled chips', 0, 1, .01, .55], ['cracks', 'Hairline cracks', 0, 1, .01, .4], ['weather', 'Staining', 0, 1, .01, .4], ['lichen', 'Lichen', 0, 1, .01, .2]],
  sel: [['tone', 'Granite', [['grey', 'Grey'], ['pink', 'Pink'], ['dark', 'Dark'], ['tan', 'Tan']]]] }, granitePx);

/* ---------------- Layered sandstone ---------------- */
const BSA = { red: [[.6, .32, .2], [.7, .42, .27], [.5, .26, .18], [.76, .54, .36]], buff: [[.7, .58, .4], [.78, .68, .5], [.6, .48, .32], [.84, .76, .6]], white: [[.8, .76, .68], [.86, .83, .76], [.7, .65, .56], [.74, .6, .44]], banded: [[.62, .3, .2], [.84, .74, .58], [.46, .24, .2], [.76, .5, .3]] };
def('bsand', { name: 'Layered sandstone', g: 13, look: { depth: .09, puddle: 0, tile: 1 },
  p: [['layers', 'Beds per tile', 5, 24, 1, 11], ['warp', 'Folding', 0, 1, .01, .45], ['pits', 'Wind pits', 0, 1, .01, .4], ['grain', 'Sand grain', 0, 1, .01, .5], ['iron', 'Iron staining', 0, 1, .01, .35]],
  sel: [['tone', 'Sandstone', [['red', 'Red'], ['buff', 'Buff'], ['white', 'White'], ['banded', 'Banded']]]] },
  (P, s) => {
    const n = P.layers | 0, C = cells(8, s + 3, .95), C2 = cells(19, s + 4, .95), pal = BSA[P.tone];
    return (u, v, o) => {
      const lp = v * n + P.warp * n * .45 * (fbm(u, v, 2, 4, s) - .5) + .35 * (fbm(u, v, 9, 3, s + 1) - .5), k = Math.floor(lp), fl = lp - k;
      const ka = ((k % n) + n) % n, kb = (ka + 1) % n, t = ss(.72, 1, fl), hd = mix(hash(ka, 1, s), hash(kb, 1, s), t), er = fbm(u, v, 5, 5, s + 2), gr = nz(u, v, 256, s + 5);
      const lam = .5 + .5 * Math.sin(2 * Math.PI * (lp * 5 + .6 * fbm(u, v, 6, 3, s + 6)));
      let h = .42 + .26 * (hd - .5) + .22 * (er - .5) + .03 * (lam - .5) * (1.2 - hd) + .022 * P.grain * (gr - .5) - .05 * ss(.1, 0, Math.min(fl, 1 - fl)) * (1 - hd);
      const ca = pick(pal, hash(ka, 2, s)), cb = pick(pal, hash(kb, 2, s)), tn = (.84 + .26 * er) * (.94 + .1 * lam) * (1 + .12 * P.grain * (gr - .5));
      rgb(o, mix(ca[0], cb[0], t) * tn, mix(ca[1], cb[1], t) * tn, mix(ca[2], cb[2], t) * tn);
      const ir = P.iron * ss(.62, .9, mix(hash(ka, 3, s), hash(kb, 3, s), t)) * ss(.3, .6, fbm(u, v, 4, 3, s + 7)); mixv(o, .42, .18, .1, ir * .6);
      let pit = 0; vor(C, u, v, 1.6); if (hash(VID, 1, s) < P.pits * .55) pit = ss(.36, .1, V1) * (.5 + .5 * hash(VID, 2, s)) * (1.1 - hd);
      vor(C2, u, v, 1.4); if (hash(VID, 1, s + 1) < P.pits * .4) pit = Math.max(pit, .5 * ss(.34, .12, V1));
      h -= .26 * pit; shade(o, 1 - .32 * pit);
      const ck = hairline(u, v, s, .25, 2); h -= .2 * ck; shade(o, 1 - .5 * ck);
      o.h = h; o.ro = .95;
    };
  });

/* ---------------- Vesicular basalt ---------------- */
const BBA = { black: [.13, .13, .14], grey: [.3, .3, .31], red: [.36, .17, .12], olive: [.24, .25, .18] };
def('bbasalt', { name: 'Vesicular basalt', g: 13, look: { depth: .07, puddle: 0, tile: 1 },
  p: [['pores', 'Gas bubbles', 0, 1, .01, .5], ['size', 'Bubble size', 12, 46, 1, 24], ['joints', 'Cooling joints', 0, 1, .01, .45], ['dust', 'Dust in hollows', 0, 1, .01, .35]],
  sel: [['tone', 'Basalt', [['black', 'Black'], ['grey', 'Grey'], ['red', 'Oxidised red'], ['olive', 'Olivine']]]] },
  (P, s) => {
    const k = P.size | 0, C = cells(k, s, 1), C2 = cells(k * 2, s + 1, 1), J = cells(4, s + 2, .85), c = BBA[P.tone];
    return (u, v, o) => {
      const big = fbm(warpU(u, v, s, .08), warpV(u, v, s, .08), 3, 5, s + 3), mid = fbm(u, v, 18, 4, s + 4), fine = nz(u, v, 256, s + 5);
      col(o, c, .78 + .4 * big + .12 * (fine - .5)); if (fine > .9) lift(o, .05);
      let h = .56 + .26 * (big - .5) + .09 * (mid - .5) + .012 * (fine - .5);
      vor(J, warpU(u, v, s, .09), warpV(u, v, s, .09)); const jt = P.joints * ss(.04, .008, (V2 - V1) * .5 + (mid - .5) * .03); h += .08 * P.joints * (hash(VID, 2, s) - .5) - .32 * jt; shade(o, 1 - .6 * jt);
      const zone = ss(.3, .6, fbm(u, v, 3, 3, s + 6) + .4 * P.pores - .2);
      vor(C, u, v); if (hash(VID, 1, s) < P.pores * zone) { const p = ss(.36, .14, V1) * (.6 + .4 * hash(VID, 2, s)); h -= .26 * p; shade(o, 1 - .65 * p); }
      vor(C2, u, v); if (hash(VID, 1, s + 1) < P.pores * zone) { const p = ss(.3, .12, V1); h -= .12 * p; shade(o, 1 - .45 * p); }
      const d = P.dust * ss(.5, .3, h) * ss(.35, .6, fbm(u, v, 6, 3, s + 7)); mixv(o, .46, .41, .33, d * .7);
      o.h = h; o.ro = .82 + .12 * d;
    };
  });

/* ---------------- Pitted limestone ---------------- */
const BLI = { pale: [[.74, .72, .66], [.64, .62, .56], [.82, .8, .74]], grey: [[.56, .56, .54], [.46, .46, .45], [.66, .66, .63]], cream: [[.8, .74, .6], [.7, .63, .5], [.88, .83, .7]], chalk: [[.88, .87, .83], [.8, .79, .75], [.93, .92, .89]] };
def('blime', { name: 'Pitted limestone', g: 13, look: { depth: .08, puddle: 0, tile: 1 },
  p: [['pits', 'Solution pits', 0, 1, .01, .5], ['rills', 'Rain rills', 0, 1, .01, .4], ['fossils', 'Fossil shells', 0, 1, .01, .3], ['stain', 'Dark streaks', 0, 1, .01, .35]],
  sel: [['tone', 'Limestone', [['pale', 'Pale'], ['grey', 'Grey'], ['cream', 'Cream'], ['chalk', 'Chalk']]]] },
  (P, s) => {
    const C = cells(7, s + 1, .95), C2 = cells(17, s + 2, .95), Fz = cells(22, s + 3, .9), pal = BLI[P.tone];
    return (u, v, o) => {
      const big = fbm(warpU(u, v, s, .1), warpV(u, v, s, .1), 3, 5, s + 4), mid = fbm(u, v, 12, 4, s + 5), fine = nz(u, v, 256, s + 6);
      earth(o, u, v, s, pal, .5); let h = .55 + .28 * (big - .5) + .08 * (mid - .5) + .01 * (fine - .5);
      const rl = P.rills * ss(.6, .2, Math.abs(2 * vn(u * 16 + 2.5 * fbm(u, v, 3, 3, s + 7), v * 2, 16, 2, s + 8) - 1)) * ss(.35, .6, fbm(u, v, 3, 3, s + 9)); h -= .12 * rl; shade(o, 1 - .14 * rl);
      let pit = 0; vor(C, warpU(u, v, s, .06), warpV(u, v, s, .06)); if (hash(VID, 1, s) < P.pits * .6) pit = ss(.4, .08, V1) * (.5 + .5 * hash(VID, 2, s));
      vor(C2, u, v); if (hash(VID, 1, s + 1) < P.pits * .5) pit = Math.max(pit, .55 * ss(.36, .1, V1));
      h -= .3 * pit; shade(o, 1 - .35 * pit);
      vor(Fz, u, v); if (hash(VID, 1, s + 2) < P.fossils * .25) { const n = Fz.n, a = Math.atan2(v * n - VCY, u * n - VCX), R = .2 + .12 * hash(VID, 2, s), ring = ss(.05, .015, Math.abs(V1 - R)) * (.6 + .4 * Math.abs(Math.sin(a * 7))) * (1 - pit); lift(o, .09 * ring); h += .018 * ring; }
      const st = P.stain * ss(.52, .8, vn(u * 9 + fbm(u, v, 4, 2, s + 10), v * 2, 9, 2, s + 11)) * (.5 + .5 * ss(.55, .35, h)); mixv(o, .2, .2, .19, st * .55);
      const ck = hairline(u, v, s, .3); h -= .22 * ck; shade(o, 1 - .5 * ck);
      o.h = h; o.ro = .9;
    };
  });

/* ---------------- Slate ---------------- */
const BSL = { blue: [[.26, .29, .34], [.32, .34, .39], [.2, .23, .27]], green: [[.27, .33, .29], [.33, .39, .34], [.21, .26, .23]], purple: [[.32, .27, .34], [.38, .33, .4], [.25, .21, .27]], black: [[.12, .12, .13], [.17, .17, .18], [.09, .09, .1]] };
def('bslate', { name: 'Split slate', g: 13, look: { depth: .09, puddle: 0, tile: 1 },
  p: [['plates', 'Cleavage layers', 4, 18, 1, 9], ['split', 'Broken steps', 0, 1, .01, .55], ['sheen', 'Sheen', 0, 1, .01, .5], ['rust', 'Rust on edges', 0, 1, .01, .3]],
  sel: [['tone', 'Slate', [['blue', 'Blue grey'], ['green', 'Green'], ['purple', 'Purple'], ['black', 'Black']]]] },
  (P, s) => {
    const n = P.plates | 0, B = cells(4, s + 1, .9), pal = BSL[P.tone];
    return (u, v, o) => {
      const wu = warpU(u, v, s, .08), wv = warpV(u, v, s, .08); vor(B, wu, wv); const be = (V2 - V1) * .5, off = Math.floor(hash(VID, 1, s) * n) * (P.split > hash(VID, 2, s) ? 1 : 0);
      const lp = v * n + off + .5 * n * .25 * (fbm(u, v, 2, 4, s + 2) - .5) + .12 * (fbm(u, v, 10, 3, s + 3) - .5), k = Math.floor(lp), fl = lp - k, ka = ((k % n) + n) % n, hd = hash(ka, 3, s);
      const lin = vn(u * 5, v * n * 22, 5, n * 22, s + 4), er = fbm(u, v, 6, 4, s + 5), edge = ss(.1, 0, 1 - fl), brk = P.split * ss(.03, .004, be);
      let h = .3 + .42 * hd + .1 * fl + .02 * (lin - .5) + .1 * (er - .5) - .1 * edge - .25 * brk;
      col(o, pick(pal, hd), (.82 + .3 * er) * (.95 + .1 * lin)); shade(o, (1 - .35 * edge) * (1 - .5 * brk));
      const ru = P.rust * Math.max(ss(.25, 0, 1 - fl), .7 * ss(.07, .01, be)) * ss(.35, .6, fbm(u, v, 7, 3, s + 6)); mixv(o, .45, .25, .13, ru * .7);
      o.h = h; o.ro = mix(.8, .32, P.sheen * (1 - edge)) + .15 * ru;
    };
  });

/* ---------------- Mossy boulder ---------------- */
def('bmoss', { name: 'Mossy boulder', g: 13, look: { depth: .08, puddle: 0, tile: 1 },
  p: [['moss', 'Moss', 0, 1, .01, .55], ['tufts', 'Moss cushions', 0, 1, .01, .5], ['chips', 'Spalled chips', 0, 1, .01, .5], ['lichen', 'Lichen', 0, 1, .01, .3]],
  sel: [['tone', 'Stone under it', [['grey', 'Grey granite'], ['dark', 'Dark granite'], ['tan', 'Tan granite'], ['pink', 'Pink granite']]]] },
  (P, s) => {
    const gp = granitePx({ grain: 40, chips: P.chips, cracks: .4, weather: .55, lichen: P.lichen, tone: P.tone }, s), C = cells(13, s + 31, .9);
    return (u, v, o) => {
      gp(u, v, o); const low = ss(.56, .34, o.h), m = P.moss * ss(.5, .62, fbm(u, v, 5, 4, s + 32) + .32 * low + .25 * (P.moss - .5)); if (m <= 0) return;
      vor(C, u, v); const dome = Math.sqrt(ss(0, .4, (V2 - V1) * .5)), hr = hash(VID, 1, s), fz = nz(u, v, 256, s + 33), t = (.62 + .5 * fz) * (.8 + .25 * dome);
      mixv(o, mix(.2, .36, hr) * t, mix(.33, .42, hr) * t, mix(.09, .14, hr) * t, m); o.h += m * (.03 + .1 * P.tufts * dome + .03 * (fz - .5)); o.ro = mix(o.ro, .96, m);
    };
  });

/* ---------------- River stone ---------------- */
const BRV = { grey: [[.42, .43, .44], [.52, .52, .51], [.33, .34, .36]], brown: [[.42, .32, .24], [.52, .42, .32], [.32, .25, .2]], green: [[.3, .36, .32], [.38, .44, .38], [.24, .29, .27]], white: [[.78, .77, .74], [.86, .85, .82], [.68, .67, .65]] };
def('briver', { name: 'River stone', g: 13, look: { depth: .03, puddle: 0, tile: 1 },
  p: [['veins', 'Quartz veins', 0, 1, .01, .45], ['speck', 'Speckle', 0, 1, .01, .5], ['polish', 'Water polish', 0, 1, .01, .5], ['pocks', 'Pock marks', 0, 1, .01, .3]],
  sel: [['tone', 'Stone', [['grey', 'Grey'], ['brown', 'Brown'], ['green', 'Greenstone'], ['white', 'Quartzite']]]] },
  (P, s) => {
    const C = cells(30, s + 1, 1), K = cells(26, s + 2, .95), pal = BRV[P.tone];
    return (u, v, o) => {
      const big = fbm(u, v, 3, 5, s + 3), fine = nz(u, v, 256, s + 4);
      earth(o, u, v, s, pal, .35 + .5 * P.speck); let h = .6 + .22 * (big - .5) + .05 * (fbm(u, v, 14, 3, s + 5) - .5) + .008 * (fine - .5);
      vor(C, u, v); if (hash(VID, 1, s) < P.speck * .4) { const m = ss(.04, .14, (V2 - V1) * .5); hash(VID, 2, s) < .5 ? lift(o, .12 * m) : shade(o, 1 - .4 * m); }
      const wu = warpU(u, v, s, .18), wv = warpV(u, v, s, .18), vq = P.veins * Math.max(ss(.95, .99, ridged(wu, wv, 2, 4, s + 6)), .7 * ss(.965, .995, ridged(wv, wu, 3, 3, s + 7)));
      mixv(o, .9, .89, .86, Math.min(1, vq) * .85); h += .035 * vq;
      vor(K, u, v); let pk = 0; if (hash(VID, 1, s + 1) < P.pocks * .3) { pk = ss(.26, .1, V1); h -= .1 * pk; shade(o, 1 - .3 * pk); }
      o.h = h; o.ro = mix(.8, .3, P.polish) + .3 * pk;
    };
  });


/* ---------------- Native metal (gold nugget and friends). The app renders it as metal. ---------------- */
const BME = { gold: [[1, .77, .34], [.55, .36, .14]], silver: [[.95, .93, .88], [.3, .3, .32]], copper: [[.95, .62, .5], [.25, .45, .38]], iron: [[.56, .57, .58], [.4, .22, .12]] };
def('bgold', { name: 'Gold nugget', g: 13, look: { depth: .06, puddle: 0, tile: 1 },
  p: [['lumps', 'Lumps', 0, 1, .01, .6], ['pits', 'Dimples', 0, 1, .01, .3], ['tarnish', 'Tarnish in hollows', 0, 1, .01, .25], ['polish', 'Polish', 0, 1, .01, .6]],
  sel: [['metal', 'Metal', [['gold', 'Gold'], ['silver', 'Silver'], ['copper', 'Copper'], ['iron', 'Iron meteorite']]]] },
  (P, s) => {
    const C = cells(9, s + 1, .95), C2 = cells(21, s + 2, .95), [mc, tc] = BME[P.metal];
    return (u, v, o) => {
      const big = fbm(warpU(u, v, s, .12), warpV(u, v, s, .12), 3, 4, s + 3), mid = fbm(u, v, 9, 3, s + 4), fine = nz(u, v, 192, s + 5);
      let h = .55 + .34 * P.lumps * (big - .5) + .12 * P.lumps * (mid - .5) + .006 * (fine - .5), pit = 0;
      vor(C, warpU(u, v, s, .05), warpV(u, v, s, .05)); if (hash(VID, 1, s) < P.pits * .6) pit = ss(.42, .1, V1) * (.5 + .5 * hash(VID, 2, s));
      vor(C2, u, v); if (hash(VID, 1, s + 1) < P.pits * .45) pit = Math.max(pit, .5 * ss(.36, .12, V1));
      h -= .11 * pit; const tr = P.tarnish * Math.max(ss(.5, .3, h), pit) * ss(.3, .6, fbm(u, v, 6, 3, s + 6) + .2);
      col(o, mc, .9 + .14 * (big - .5) + .05 * (fine - .5)); mixc(o, tc, tr * .8);
      o.h = h; o.ro = mix(.5, .16, P.polish) + .35 * tr + .08 * (fine - .5);
    };
  });

/* ---------------- Obsidian ---------------- */
def('bobsid', { name: 'Obsidian', g: 13, look: { depth: .05, puddle: 0, tile: 1 },
  p: [['facets', 'Fracture scars', 2, 7, 1, 3], ['ripples', 'Shell ripples', 0, 1, .01, .6], ['bands', 'Flow bands', 0, 1, .01, .4], ['scuffs', 'Scuffs', 0, 1, .01, .25]],
  sel: [['tone', 'Obsidian', [['black', 'Black'], ['mahogany', 'Mahogany'], ['snow', 'Snowflake']]]] },
  (P, s) => {
    const F = cells(P.facets | 0, s + 1, .9), Sn = cells(14, s + 2, .9);
    return (u, v, o) => {
      const wu = warpU(u, v, s, .05), wv = warpV(u, v, s, .05); vor(F, wu, wv); const n = F.n, e = (V2 - V1) * .5, dx = wu * n - VCX, dy = wv * n - VCY;
      const ox = (hash(VID, 5, s) - .5) * 1.2, oy = (hash(VID, 6, s) - .5) * 1.2, r = Math.hypot(dx - ox, dy - oy), rip = Math.sin(r * (16 + 12 * hash(VID, 7, s))) * Math.exp(-r * 1.6);
      let h = .55 + .3 * (dx * (hash(VID, 2, s) - .5) + dy * (hash(VID, 3, s) - .5)) + .1 * (hash(VID, 4, s) - .5) + .07 * P.ripples * rip - .12 * ss(.03, 0, e) + .1 * (fbm(u, v, 3, 3, s + 3) - .5);
      const bd = .5 + .5 * Math.sin(2 * Math.PI * (v * 7 + 1.5 * fbm(u, v, 3, 4, s + 4))), fl = P.bands * bd;
      grey(o, .035 + .02 * fl); o.b *= 1.15;
      if (P.tone === 'mahogany') mixv(o, .32, .1, .05, ss(.45, .7, fbm(u, v, 4, 4, s + 5) + .2 * bd));
      if (P.tone === 'snow') { vor(Sn, u, v); if (hash(VID, 1, s) < .4) { const m = ss(.36, .2, V1 + .1 * (nz(u, v, 96, s + 6) - .5)); mixv(o, .7, .7, .68, m * .9); } }
      const sc = P.scuffs * ss(.9, .98, ridged(u, v, 5, 3, s + 7)) * ss(.4, .6, fbm(u, v, 3, 3, s + 8)); lift(o, .06 * sc);
      o.h = h; o.ro = .07 + .06 * fl + .5 * sc + .2 * ss(.03, 0, e);
    };
  });

/* list the new materials with the library's rock biome so they get the same crevice shading */
BIOMES.find((b) => b[0] === 'Rock and mountain')[1].push('bgranite', 'bsand', 'bbasalt', 'blime', 'bslate', 'bmoss', 'briver', 'bgold', 'bobsid');
