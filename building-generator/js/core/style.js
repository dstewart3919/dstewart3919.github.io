// Facade recipes: turns a style name and bay sizes into a material for the texture worker. Pure JS.
// A material spec: { def, P, tile: [w, h] metres, label, seed, rooms: [across, up] per tile, roomD, tint, refl, cut, two, amb }
import { makeRng } from '../../vendor/dynamic-plants/core/rng.js';
export const rngOf = (s) => { const r = makeRng(s * 7919 + 13); r(); r.pick = (a) => a[Math.floor(r() * a.length) % a.length]; r.int = (a, b) => a + Math.floor(r() * (b - a + 1)); return r; };

/* sRGB palettes */
export const BRICKS = { red: [[.45, .2, .15], [.39, .17, .13], [.5, .25, .18], [.34, .15, .12]], brown: [[.33, .22, .17], [.28, .18, .14], [.39, .27, .2], [.24, .16, .13]], buff: [[.66, .55, .4], [.6, .48, .34], [.72, .62, .47], [.55, .44, .33]], grey: [[.44, .43, .42], [.37, .36, .36], [.52, .5, .48], [.32, .32, .33]], white: [[.78, .76, .72], [.74, .72, .68], [.81, .8, .76], [.7, .68, .64]], dark: [[.2, .18, .18], [.16, .15, .15], [.25, .22, .21], [.13, .12, .13]] };
export const TONE = { concrete: [.6, .59, .56], white: [.83, .82, .79], sand: [.72, .64, .52], limestone: [.72, .68, .6], granite: [.42, .41, .42], cream: [.84, .77, .64], blue: [.32, .43, .54], sage: [.5, .56, .46], grey: [.52, .54, .55], charcoal: [.2, .21, .23], terracotta: [.62, .36, .26], bronze: [.27, .2, .15], silver: [.66, .68, .7], navy: [.15, .21, .32], barn: [.44, .13, .1], green: [.2, .31, .25], mustard: [.72, .54, .24], rose: [.7, .5, .45], black: [.08, .08, .09] };
export const GLASS = { clear: { tint: [.8, .86, .86], refl: .1 }, blue: { tint: [.42, .6, .78], refl: .34 }, green: { tint: [.46, .68, .6], refl: .28 }, bronze: { tint: [.55, .42, .3], refl: .3 }, silver: { tint: [.66, .72, .76], refl: .5 }, dark: { tint: [.3, .34, .38], refl: .26 } };
export const FRAME = { white: [.86, .85, .82], black: [.07, .07, .08], bronze: [.2, .15, .11], silver: [.62, .64, .66], green: [.12, .22, .17], brown: [.27, .17, .1] };
export const WORDS = ['BAKERY', 'BOOKS', 'CAFE', 'HARDWARE', 'FLOWERS', 'BARBER', 'DELI', 'PHARMACY', 'RECORDS', 'TAILOR', 'GROCERY', 'OPTICIAN', 'LAUNDRY', 'PIZZA', 'TOYS', 'SHOES', 'BANK', 'BICYCLES', 'NOODLES', 'ANTIQUES'];
export const GLASS_OPT = [['blue', 'Blue'], ['clear', 'Clear'], ['green', 'Green'], ['bronze', 'Bronze'], ['silver', 'Mirror'], ['dark', 'Dark']];
export const STYLE_OPT = [['curtain', 'Glass curtain wall'], ['mies', 'Dark steel and glass'], ['deco', 'Art deco piers'], ['grid', 'Stone grid'], ['ribbon', 'Ribbon windows'], ['brick', 'Brick'], ['stucco', 'Painted plaster'], ['panel', 'Concrete panels']];

export function wallOf(kind, tone, brick) {
  if (kind === 'brick') return { kind: 'brick', pal: BRICKS[brick] || BRICKS.red };
  if (kind === 'stucco') return { kind: 'stucco', col: TONE[tone] || TONE.cream };
  if (kind === 'stone') return { kind: 'stone', col: TONE[tone] || TONE.limestone };
  if (kind === 'metal') return { kind: 'metal', col: TONE[tone] || TONE.silver };
  if (kind === 'siding') return { kind: 'siding', col: TONE[tone] || TONE.white };
  if (kind === 'batten') return { kind: 'batten', col: TONE[tone] || TONE.barn };
  if (kind === 'ribbed') return { kind: 'ribbed', col: TONE[tone] || TONE.grey };
  return { kind: 'concrete', col: TONE[tone] || TONE.concrete, pw: 3, ph: 1.8 };
}
const winBase = { t: 'win', rev: .14, fw: .055, nx: 1, ny: 1, fc: FRAME.white, tc: TONE.limestone, st: .6, bl: .45, lit: .3 };

/* repeating upper-floor facade. o: { style, bays, floors, bw, fh, tone, brick, glass, frame, seed, wear, door: index of a bay with a balcony door } */
export function facade(o) {
  const { style, bw, fh, bays, floors } = o, W = bays * bw, H = floors * fh, R = rngOf(o.seed || 1), g = GLASS[o.glass || 'clear'], items = [], bands = [], cols = [], wear = o.wear == null ? .4 : o.wear; let wall, roomD = 4.5, id = 0;
  const each = (f) => { for (let j = 0; j < floors; j++) for (let i = 0; i < bays; i++) f((i + .5) * bw, j * fh, i, j, id++); };
  if (style === 'curtain' || style === 'mies') {
    const mies = style === 'mies', fc = mies ? FRAME.bronze : FRAME[o.frame] || FRAME.silver, nx = o.panes || 2, pw = bw / nx, sp = mies ? .34 : .26; wall = { kind: 'plain', col: fc, m: .8, ro: .4 }; roomD = 7;
    each((x, y, i, j, k) => { for (let p = 0; p < nx; p++) { const cx = x - bw / 2 + (p + .5) * pw; items.push({ ...winBase, cx, cy: y + fh * (sp + (1 - sp) / 2), w: pw, h: fh * (1 - sp), rev: .05, fw: .035, fc, fm: .8, tint: g.tint, id: k * 8 + p, bl: .3, st: .2, lit: .35 }); items.push({ t: 'span', cx, cy: y + fh * sp / 2, w: pw - .07, h: fh * sp - .07, dh: -.05, c: mies ? [.09, .08, .075] : g.tint.map((v) => v * .42 + .03), g: mies ? .12 : .5, ro: mies ? .4 : .1 }); } });
    for (let i = 0; i <= bays * nx; i++) cols.push({ x0: i * pw - (mies ? .06 : .035), x1: i * pw + (mies ? .06 : .035), dh: mies ? .16 : .07, bev: .008 }); for (let j = 0; j <= floors; j++) for (const q of [0, sp]) bands.push({ y0: (j + q) * fh - .03, y1: (j + q) * fh + .03, dh: .045, bev: .008, over: false });
  } else if (style === 'deco') {
    const c = TONE[o.tone] || TONE.limestone, pw = bw * .36, dk = [.2, .19, .18]; wall = { kind: 'stone', col: c, bh: .6, bw: 1.2 };
    each((x, y, i, j, k) => { const w = bw - pw; items.push({ ...winBase, cx: x, cy: y + fh * .64, w, h: fh * .62, rev: .12, nx: 2, ny: 2, sash: true, fc: FRAME[o.frame] || FRAME.bronze, id: k, tint: g.tint, st: .3 }); items.push({ t: 'span', cx: x, cy: y + fh * .165, w, h: fh * .33, dh: -.06, c: dk, g: 0, ro: .45, m: .5, chev: true }); });
    for (let i = 0; i <= bays; i++) { cols.push({ x0: i * bw - pw / 2, x1: i * bw + pw / 2, dh: .2, bev: .03 }); cols.push({ x0: i * bw - pw / 5, x1: i * bw + pw / 5, dh: .1, bev: .03 }); }
  } else if (style === 'grid') {
    const c = TONE[o.tone] || TONE.limestone, p = .55, b = .6; wall = { kind: o.wallKind || 'stone', col: c, bw: 1.4, bh: .7, pw: bw, ph: fh, ties: false }; roomD = 6;
    each((x, y, i, j, k) => items.push({ ...winBase, cx: x, cy: y + b + (fh - b) / 2, w: bw - p, h: fh - b, rev: .32, fw: .05, nx: 2, ny: 1, fc: FRAME[o.frame] || FRAME.black, fm: .6, tint: g.tint, id: k, st: .3 }));
  } else if (style === 'ribbon') {
    const c = TONE[o.tone] || TONE.white; wall = { kind: o.wallKind || 'metal', col: c, pw: bw / 2, ph: fh * .5, m: .2, ro: .5 }; roomD = 7;
    each((x, y, i, j, k) => items.push({ ...winBase, cx: x, cy: y + fh * .68, w: bw - .002, h: fh * .5, rev: .16, fw: .04, nx: 3, ny: 1, fc: FRAME[o.frame] || FRAME.silver, fm: .7, tint: g.tint, id: k, bl: .6, st: .4 })); for (let j = 0; j < floors; j++) { bands.push({ y0: j * fh + fh * .4, y1: j * fh + fh * .43, dh: .06 }); bands.push({ y0: j * fh + fh * .93, y1: j * fh + fh * .96, dh: .03 }); }
  } else {
    const kind = style === 'panel' ? 'concrete' : style; wall = wallOf(kind, o.tone, o.brick); if (style === 'panel') Object.assign(wall, { pw: bw, ph: fh });
    const br = style === 'brick', ww = Math.min(bw - 1, o.ww || (style === 'panel' ? 1.7 : 1.15)), wh = o.wh || (br ? 1.7 : 1.5), arch = o.arch || 0, tc = br ? (R() < .6 ? TONE.limestone : TONE.concrete) : wall.col.map((v) => Math.min(.92, v * 1.12));
    each((x, y, i, j, k) => {
      if (i === o.door) { items.push({ ...winBase, cx: x, cy: y + 1.12, w: 1.9, h: 2.2, nx: 2, ny: 1, fw: .07, fc: FRAME[o.frame] || FRAME.white, tint: g.tint, id: k, rev: .12, lin: br ? .2 : 0, lk: 'soldier', tc }); return; }
      items.push({ ...winBase, cx: x, cy: y + .85 + wh / 2, w: ww, h: wh, arch, nx: ww > 1.4 ? 2 : (o.panes || 1), ny: ww > 1.4 ? 1 : 2, sash: ww <= 1.4, fc: FRAME[o.frame] || FRAME.white, tint: g.tint, sill: true, lin: arch ? 0 : br ? .22 : 0, lk: R() < .5 && !o.stoneHead ? 'soldier' : 'stone', sur: arch || style === 'stucco' ? .13 : 0, tc, id: k, st: wear * 1.4 });
    });
    if (o.belt && !arch) for (let j = 0; j < floors; j++) bands.push({ y0: j * fh - .001, y1: j * fh + .18, dh: .035, wall: br ? { kind: 'stone', col: tc, bh: .2 } : null });
    if (o.pipes) items.push({ t: 'pipe', cx: bw * bays - .12, cy: H / 2, w: .1, h: H, c: [.3, .3, .29] });
  }
  return { def: 'elev', label: 'Facade', P: { wall, items, bands, cols, dirt: wear }, tile: [W, H], rooms: [bays, floors], roomD, seed: o.seed || 1, tint: g.tint, refl: g.refl };
}

/* ground floor. kind: lobby | shops | base | industrial. One tile is `bays` wide and one floor high */
export function groundFloor(o) {
  const { kind, bw, bays, h } = o, W = bays * bw, R = rngOf((o.seed || 1) + 5), g = GLASS[o.glass || 'clear'], items = [], bands = [], cols = [], wall = o.wall || { kind: 'stone', col: TONE[o.tone] || TONE.granite, bw: 1.2, bh: .6 }, fc = FRAME[o.frame] || FRAME.black, G = { ...winBase, fc, fm: .6, tint: g.tint, st: .2, bl: .12, lit: .75, rev: .16 };
  for (let i = 0; i < bays; i++) {
    const x = (i + .5) * bw, dr = i === (bays >> 1);
    if (kind === 'lobby') {
      const w = bw - .7, t = h - .7; if (dr) { const dw = Math.min(w, 2.2); items.push({ ...G, cx: x, cy: .1 + t / 2, w, h: t, nx: 3, ny: 2, tran: true, id: i }); items.push({ t: 'door', cx: x, cy: 1.25, w: dw, h: 2.5, n: 2, full: true, c: fc, fc, m: .6, rev: .12 }); items.push({ t: 'span', cx: x, cy: 2.85, w: w + .2, h: .22, dh: .1, c: [.12, .12, .13], g: 0, m: .7, ro: .35 }); } else items.push({ ...G, cx: x, cy: .35 + (t - .25) / 2, w, h: t - .25, nx: 2, ny: 2, id: i });
      cols.push({ x0: i * bw, x1: i * bw + .35, dh: .12, bev: .03 }, { x0: (i + 1) * bw - .35, x1: (i + 1) * bw, dh: .12, bev: .03 }); if (!i) bands.push({ y0: h - .5, y1: h, dh: .16, bev: .03 });
    } else if (kind === 'shops') {
      const w = bw - .5, sh = .62, c = o.colors ? o.colors[i % o.colors.length] : R.pick([TONE.navy, TONE.green, TONE.barn, TONE.charcoal, TONE.mustard, TONE.black]), dx = R() < .5 ? -1 : 1, dw = 1.1, gw = w - dw - .15, y1 = h - sh - .35;
      items.push({ t: 'span', cx: x, cy: y1 / 2, w, h: y1, dh: -.04, c, g: 0, ro: .45 }); items.push({ ...G, cx: x - dx * (dw + .1) / 2, cy: .55 + (y1 - .65) / 2, w: gw, h: y1 - .65, nx: 2, ny: 2, tran: true, fc: c, fm: 0, id: i, rev: .12 });
      items.push({ t: 'door', cx: x + dx * (w / 2 - dw / 2 - .02), cy: 1.12, w: dw, h: 2.24, n: 1, full: true, c, fc: c, rev: .14 }); items.push({ ...G, cx: x + dx * (w / 2 - dw / 2 - .02), cy: 2.3 + (y1 - 2.4) / 2, w: dw, h: Math.max(.2, y1 - 2.4), fc: c, fm: 0, id: i, rev: .12 });
      items.push({ t: 'sign', cx: x, cy: h - .35 - sh / 2 + .08, w: w + .1, h: sh, c, tc: [.92, .88, .76], dh: .1, em: .8, text: o.signs ? o.signs[i % o.signs.length] : R.pick(WORDS), font: R() < .5 ? 'serif' : 'sans', ts: .72 }); if (!i) bands.push({ y0: h - .16, y1: h, dh: .16, bev: .04 });
    } else if (kind === 'industrial') {
      if (i % 2 === 0) items.push({ t: 'roll', cx: x, cy: Math.min(h - .5, 4.2) / 2, w: Math.min(bw - .8, 4), h: Math.min(h - .5, 4.2), c: TONE.silver, fc: TONE.charcoal, p: .5, wr: 3, haz: true }); else { items.push({ ...G, cx: x - .7, cy: 2.2, w: 1.6, h: 1.2, nx: 2, id: i, sill: true, tc: TONE.concrete }); items.push({ t: 'door', cx: x + 1.1, cy: 1.08, w: 1.05, h: 2.16, n: 1, rows: 1, cols: 1, c: TONE.grey, fc: TONE.charcoal }); }
    } else {
      if (dr) { items.push({ ...G, cx: x, cy: 2.62, w: 1.7, h: .5, fc: FRAME.white, fm: 0, id: i, rev: .12 }); items.push({ t: 'door', cx: x, cy: 1.15, w: 1.7, h: 2.3, n: 2, rows: 3, cols: 1, glass: 2, c: R.pick([TONE.green, TONE.barn, TONE.navy, TONE.charcoal]), fc: FRAME.white, rev: .16 }); items.push({ t: 'span', cx: x, cy: 3, w: 2.3, h: .16, dh: .12, c: TONE.limestone, g: 0, ro: .7 }); } else items.push({ ...winBase, fc: FRAME[o.frame] || FRAME.white, cx: x, cy: 1 + 1.6 / 2, w: Math.min(1.3, bw - 1), h: 1.7, ny: 2, sash: true, sill: true, lin: .22, lk: 'stone', tc: TONE.limestone, id: i, tint: g.tint });
      if (!i) bands.push({ y0: h - .22, y1: h, dh: .07, wall: { kind: 'stone', col: TONE.limestone } }, { y0: 0, y1: .5, dh: .05, wall: { kind: 'stone', col: TONE.granite } });
    }
  }
  return { def: 'elev', label: 'Ground floor', P: { wall, items, bands, cols, dirt: o.wear == null ? .4 : o.wear, base: true }, tile: [W, h], rooms: [bays, 1], litK: kind === 'base' ? 1.5 : kind === 'industrial' ? 2 : 5, roomD: 6, seed: (o.seed || 1) + 3, tint: g.tint, refl: Math.min(.16, g.refl) };
}

/* ---------- shared stock materials ---------- */
export const M = {
  trim: (c = TONE.limestone, seed = 1) => ({ def: 'elev', label: 'Trim', P: { wall: { kind: 'concrete', col: c, pw: 1.5, ph: 3, ties: false }, dirt: .45 }, tile: [3, 3], seed }),
  concrete: (c = TONE.concrete, seed = 1, o = {}) => ({ def: 'conc', label: 'Concrete', P: { col: c, pw: 2.4, ph: 1.2, ...o }, tile: [4.8, 4.8], seed }),
  roofing: (seed = 1, kind = 'membrane') => ({ def: 'roofing', label: 'Flat roof', P: { kind, col: kind === 'gravel' ? [.5, .48, .44] : [.42, .42, .42] }, tile: [8, 8], seed }),
  hvac: (seed = 1) => ({ def: 'elev', label: 'Roof units', P: { wall: { kind: 'metal', col: [.64, .65, .64], pw: 1.2, ph: 1.6, m: .3, ro: .5 }, items: [{ t: 'louv', cx: .6, cy: .85, w: .95, h: 1.1, c: [.5, .51, .5] }, { t: 'fan', cx: 1.8, cy: .8, w: 1, h: 1, c: [.6, .61, .6] }], dirt: .6 }, tile: [2.4, 1.6], seed }),
  louvre: (c = TONE.grey, seed = 1) => ({ def: 'elev', label: 'Louvres', P: { wall: { kind: 'metal', col: c, pw: 2, ph: 4 }, items: [{ t: 'louv', cx: 1, cy: 2, w: 1.9, h: 3.9, c, p: .14 }], dirt: .4 }, tile: [2, 4], seed }),
  steel: (c = [.58, .6, .61], rust = .15, seed = 1) => ({ def: 'steel', label: 'Steel', P: { col: c, rust, m: .6 }, tile: [1.2, 1.2], seed }),
  paint: (c, o = {}, tile = [6, 5.4], seed = 1) => ({ def: 'paint', label: 'Painted steel', P: { col: c, ...o }, tile, seed }),
  rail: (c = [.3, .31, .32], kind = 'rail', w = 1.5, h = 1.1, o = {}) => ({ def: 'cut', label: 'Railing', cut: true, P: { kind, col: c, ...o }, tile: [w, h], seed: 1 }),
  wood: (c = [.4, .32, .25], kind = 'pole', tile = [1, 3], o = {}) => ({ def: 'wood', label: 'Timber', P: { kind, col: c, ...o }, tile, seed: 1 }),
  cable: () => ({ def: 'steel', wire: true, label: 'Wires', P: { col: [.13, .13, .14], m: .3, sp: 0 }, tile: [1, 1], seed: 1 }),
  insul: (c = [.42, .24, .16]) => ({ def: 'insul', label: 'Insulators', P: { col: c, n: 4 }, tile: [.6, .6], seed: 1 }),
  glow: (c) => ({ def: 'glow', label: 'Lamp', P: { col: c }, tile: [1, 1], seed: 1 }),
  /* from the Parallax Texture Generator library: tile in metres, relief depth in metres */
  lib: (id, tile, P = {}, depth = .03, label, seed = 7) => ({ def: id, lib: true, label: label || id, P, tile: [tile, tile], depth, seed }),
};
