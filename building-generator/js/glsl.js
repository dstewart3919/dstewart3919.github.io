/* Turns a painter (the closure that colours one texel, built by paint.gen.js) into a GLSL fragment shader plus the numbers it needs.
   Every finish is written once, in JavaScript; this reads its syntax tree and the values it closed over, so the graphics card
   paints the same picture. Structure that depends on settings (which finish, which fittings) is folded into the shader text;
   plain numbers go to a uniform block and long lists to a data texture, so buildings that differ only in numbers share a shader.
   Anything it cannot express throws, and the caller paints that surface on the processor instead. */
class No extends Error {} class Again extends Error {}
const no = (s) => { throw new No(s); };
const lit = (v) => { if (!Number.isFinite(v)) return v > 0 ? '1e30' : v < 0 ? '-1e30' : no('NaN'); let s = String(Math.fround(v) === v ? v : +v.toPrecision(10)); if (!/[.e]/.test(s)) s += '.0'; return v < 0 ? `(${s})` : s; };
const isNumArr = (v) => (Array.isArray(v) || ArrayBuffer.isView(v)) && (ArrayBuffer.isView(v) || v.every((x) => typeof x === 'number'));
const HEAD = `
float D(int i){ return texelFetch(dT, ivec2((i >> 2) & 2047, i >> 13), 0)[i & 3]; }
vec4 D4(int i){ return texelFetch(dT, ivec2((i >> 2) & 2047, i >> 13), 0); }
vec2 DV2(int i){ return vec2(D(i), D(i + 1)); }
vec3 DV3(int i){ return vec3(D(i), D(i + 1), D(i + 2)); }
vec4 DV4(int i){ return vec4(D(i), D(i + 1), D(i + 2), D(i + 3)); }
float mod_(float a, float b){ float r = a - b * trunc(a / b), m = abs(b); if(abs(r) >= m) r -= sign(r) * m; if(r != 0.0 && (r < 0.0) != (a < 0.0)) r += a < 0.0 ? -m : m; return r; }
float pow_(float a, float b){ return a > 0.0 ? pow(a, b) : a == 0.0 ? (b == 0.0 ? 1.0 : 0.0) : (mod(b, 2.0) == 1.0 ? -1.0 : 1.0) * pow(-a, b); }
float atan_(float y, float x){ return x == 0.0 && y == 0.0 ? 0.0 : atan(y, x); }
float hash_(float x, float y, float s){ uint h = uint(int(x)) * 374761393u + uint(int(y)) * 668265263u + uint(int(s)) * 1442695041u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return float(h) / 4294967296.0; }
`;
const M1 = { abs: 'abs', floor: 'floor', ceil: 'ceil', sqrt: 'sqrt', sin: 'sin', cos: 'cos', tan: 'tan', exp: 'exp', log: 'log', sign: 'sign', trunc: 'trunc', asin: 'asin', acos: 'acos', atan: 'atan', log2: 'log2' };
export function toGLSL(px, OUT, tags, AST) {
  const dyn = new Set(); for (let k = 0; k < 40; k++) { try { return compile(px, OUT, tags, AST, dyn); } catch (e) { if (!(e instanceof Again)) throw e; } } return no('did not settle');
}
function compile(px, OUT, tags, AST, dyn) {
  const data = [], slots = new Map(), slotV = [], globals = new Map(), outs = new Set(['r', 'g', 'b', 'h', 'ro', 'm', 'gl', 'em', 'a']), fnDone = new Map(), protos = [], bodies = []; let uid = 0;
  /* ---------- identity of closed-over values ---------- */
  const insts = new Map(), keyMemo = new Map(), ids = new Map(), idOf = (v) => { if (!ids.has(v)) ids.set(v, ids.size + 1); return ids.get(v); };
  const caps = (f) => { const t = tags.get(f); if (!t) no('unknown function ' + (f.name || String(f).slice(0, 40))); let c = capM.get(f); if (!c) capM.set(f, c = t.cap()); return c; }, capM = new Map();
  function keyOf(v, deep = 0) { if (v === null) return 'null'; switch (typeof v) { case 'number': return String(v); case 'string': return JSON.stringify(v); case 'boolean': case 'undefined': return String(v); case 'function': { if (keyMemo.has(v)) return keyMemo.get(v); const t = tags.get(v); if (!t) return 'fn' + idOf(v); keyMemo.set(v, 'rec' + idOf(v)); const c = caps(v), a = AST[t.id]; const k = `f${t.id}(${a ? a[2].map((n) => keyOf(c[n], deep + 1)).join() : idOf(v)})`; keyMemo.set(v, k); return k; } default: if (v === OUT) return 'OUT'; if (dyn.has(v)) return 'x' + idOf(v); if (deep > 5 || ArrayBuffer.isView(v) || v instanceof Map || (Array.isArray(v) && v.length > 64)) return 'o' + idOf(v); return Array.isArray(v) ? `[${v.map((x) => keyOf(x, deep + 1)).join()}]` : `{${Object.keys(v).map((k) => k + ':' + keyOf(v[k], deep + 1)).join()}}`; } }
  const instOf = (f) => { const k = keyOf(f); let i = insts.get(k); if (!i) insts.set(k, i = { n: insts.size, f, id: tags.get(f).id, c: caps(f) }); return i; };
  /* ---------- nodes ---------- */
  const S = (v, key, l = false) => ({ s: true, v, key, l }), Dn = (t, g, x) => ({ t, g, ...x });
  const slot = (key, v) => { let i = slots.get(key); if (i === undefined) { slots.set(key, i = slotV.length); slotV.push(v); } else if (slotV[i] !== v) { key += '~' + v; return slot(key, v); } return `u[${i >> 2}].${'xyzw'[i & 3]}`; };
  const f = (n) => { if (n.s) { if (typeof n.v === 'number') return n.l ? lit(n.v) : slot(n.key, n.v); if (typeof n.v === 'boolean') return n.v ? '1.0' : '0.0'; if (n.v === null) return '0.0'; no('not a number: ' + n.key + ' ' + typeof n.v); } if (n.t === 'f') return n.g; if (n.t === 'b') return `(${n.g} ? 1.0 : 0.0)`; return no('not a number: ' + n.t); };
  const b = (n) => { if (n.s) return n.v ? 'true' : 'false'; if (n.t === 'b') return n.g; if (n.t === 'f') return `(${n.g} != 0.0)`; if (n.t === 'F') return `(${n.g} != 0)`; return 'true'; };
  const vecN = (n) => { if (n.s) { if (!isNumArr(n.v) || n.v.length < 2 || n.v.length > 4) no('not a short list: ' + n.key); return Dn('v' + n.v.length, `vec${n.v.length}(${Array.from(n.v, (x, i) => (n.l ? lit(x) : slot(`${n.key}.${i}`, x))).join(', ')})`); } return /^v/.test(n.t) ? n : no('not a short list'); };
  const int = (n) => (n.s && n.l ? String(Math.trunc(n.v)) : `int(${f(n)})`);
  /* ---------- long data ---------- */
  const mem = new Map(), loops = new Map(), pad = (k) => { while (data.length % k) data.push(0); };
  const kindOf = (v) => { if (typeof v === 'number') return 'n'; if (isNumArr(v)) return v.length >= 2 && v.length <= 4 && !ArrayBuffer.isView(v) ? 'v' + v.length : Array.isArray(v) && v.length <= 8 && v.length ? 'a' + v.length : 'list'; if (Array.isArray(v)) return v.length ? 'list' : 'fixed'; if (v && typeof v === 'object' && v !== OUT && !(v instanceof Map)) return 'obj'; return 'fixed'; };
  /* a list whose elements are all alike: { base, n, el } with el = n | vK | aK | layout */
  function upList(v) { if (mem.has(v)) return mem.get(v); let r; if (isNumArr(v)) { pad(4); r = { base: data.length, n: v.length, el: { k: 'n', st: 1 } }; for (const x of v) data.push(x); } else { const k = kindOf(v[0]); if (!v.every((x) => kindOf(x) === k)) no('mixed list'); if (/^[va]\d/.test(k)) { const st = +k.slice(1); pad(4); r = { base: data.length, n: v.length, el: { k, st } }; for (const q of v) for (const x of q) data.push(x); } else if (k === 'obj') { const L = v.map((q) => layout(q)); if (L.some((l) => l.key !== L[0].key)) no('objects of different shapes in a list'); pad(4); const st = L[0].size; r = { base: data.length, n: v.length, el: { k: 'rec', st, lay: L[0] } }; const at = data.length; for (let i = 0; i < v.length * st; i++) data.push(0); v.forEach((q, i) => fill(L[0], q, at + i * st)); } else if (k === 'list') { const Q = v.map(upList); if (Q.some((q) => q.el.k !== Q[0].el.k || q.el.k === 'rec')) no('nested list'); pad(4); r = { base: data.length, n: v.length, el: { k: 'll', st: 2, el: Q[0].el } }; for (const q of Q) data.push(q.base, q.n); } else no('list of ' + k); } mem.set(v, r); return r; }
  const lays = new Map(); function layout(o, first = 0) { const fl = {}, sig = []; let at = first; for (const k of Object.keys(o).sort()) { const v = o[k], q = kindOf(v); if (q === 'n') { fl[k] = { k: 'n', at: at++ }; sig.push(k); } else if (/^[va]\d/.test(q)) { fl[k] = { k: q, at }; at += +q.slice(1); sig.push(k + q); } else if (q === 'list') { const u = upList(v); fl[k] = { k: 'ref', at, el: u.el }; at += 2; sig.push(k + 'ref' + u.el.k + (u.el.lay?.key || '')); } else { if (v === undefined) continue; fl[k] = { k: 's', v, key: keyOf(v) }; sig.push(k + '=' + (typeof v === 'function' ? 'i' + instOf(v).n : fl[k].key)); } } const key = sig.join(';') + '@' + first; if (!lays.has(key)) lays.set(key, { key, fl, size: Math.max(1, at) }); return lays.get(key); }
  function fill(L, o, at) { for (const k in L.fl) { const q = L.fl[k], v = o[k]; if (q.k === 'n') data[at + q.at] = v; else if (/^[va]\d/.test(q.k)) v.forEach((x, i) => { data[at + q.at + i] = x; }); else if (q.k === 'ref') { const u = upList(v); data[at + q.at] = u.base; data[at + q.at + 1] = u.n; } } }
  const refOf = (n) => { const u = upList(n.v); return Dn('ref', `int(${slot(n.key + '#b', u.base)})`, { el: u.el, len: `int(${slot(n.key + '#n', u.n)})` }); };
  const recOf = (n) => { let r = mem.get(n.v); if (!r) { const L = layout(n.v); pad(4); r = { L, base: data.length }; for (let i = 0; i < L.size; i++) data.push(0); fill(L, n.v, r.base); mem.set(n.v, r); } return Dn('rec', `int(${slot(n.key + '#o', r.base)})`, { lay: r.L }); };
  const elem = (el, at) => { if (el.k === 'n') return Dn('f', `D(${at})`); if (el.k[0] === 'v') return Dn(el.k, `D${el.k.toUpperCase()}(${at})`); if (el.k[0] === 'a') return Dn('arr', at, { n: +el.k.slice(1) }); if (el.k === 'rec') return Dn('rec', at, { lay: el.lay }); if (el.k === 'll') return Dn('ref', `int(D(${at}))`, { el: el.el, len: `int(D(${at} + 1))` }); return no('element ' + el.k); };
  const field = (n, p) => { const q = n.lay.fl[p]; if (!q) return S(undefined, n.g + '.' + p); if (q.k === 's') return S(q.v, `L${p}${q.key.length < 60 ? q.key : idOf(q.v)}`); const at = `${n.g} + ${q.at}`; if (q.k === 'ref') return Dn('ref', `int(D(${at}))`, { el: q.el, len: `int(D(${at} + 1))` }); return elem({ k: q.k }, at); };
  /* ---------- one function, for one set of argument types ---------- */
  const assigned = new Map(); function writes(a) { if (assigned.has(a)) return assigned.get(a); const w = new Set(), go = (n) => { if (!Array.isArray(n)) return; if ((n[0] === '=' || n[0] === '++') && typeof n[2] === 'string') w.add(n[2]); for (const x of n) go(x); }; go(a[1]); assigned.set(a, w); return w; }
  const TY = { f: 'float', b: 'bool', v2: 'vec2', v3: 'vec3', v4: 'vec4', rec: 'int', arr: 'int', F: 'int' };
  const sets = [], calls = []; const setOf = () => { const s = { items: new Set(), from: new Set() }; sets.push(s); return s; }; const flat = (s, seen = new Set()) => { if (seen.has(s)) return []; seen.add(s); return [...s.items, ...[...s.from].flatMap((q) => flat(q, seen))]; };
  const fnId = (fn) => (fn ? instOf(fn).n + 1 : 0);
  const asF = (n, set) => { if (n.s) { if (n.v && typeof n.v !== 'function') no('function or nothing expected'); if (n.v) set.items.add(n.v); return String(fnId(n.v)); } if (n.t !== 'F') no('function expected'); if (n.set !== set) set.from.add(n.set); return n.g; };
  /* how an argument travels: [signature, GLSL argument, what the body sees given parameter name] */
  function pass(n) {
    if (n.s) { const v = n.v; if (typeof v === 'number') return ['f', f(n), (p) => Dn('f', p)]; if (isNumArr(v) && v.length >= 2 && v.length <= 4) n = vecN(n); else if (Array.isArray(v) || ArrayBuffer.isView(v)) { try { n = refOf(n); } catch (e) { if (!(e instanceof No)) throw e; return ['s' + keyOf(v), null, () => n]; } } else if (v && typeof v === 'object' && v !== OUT && !dyn.has(v) && Object.values(v).every((x) => typeof x === 'number' || ArrayBuffer.isView(x))) n = recOf(n); else { const m = S(v, typeof v === 'function' ? 'i' + instOf(v).n : n.key); return ['s' + (typeof v === 'function' ? 'i' + instOf(v).n : keyOf(v)), null, () => m]; } }
    if (n.t === 'ref') return ['ref' + elSig(n.el), n.g + ', ' + n.len, (p) => Dn('ref', p, { el: n.el, len: p + 'n' }), (p) => `int ${p}, int ${p}n`]; if (n.t === 'rec') return ['rec' + n.lay.key, n.g, (p) => Dn('rec', p, { lay: n.lay })]; if (n.t === 'arr') return ['arr' + n.n, n.g, (p) => Dn('arr', p, { n: n.n })]; if (n.t === 'F') return ['F', n.g, (p) => Dn('F', p, { set: n.set })]; return [n.t, n.g, (p) => Dn(n.t, p)];
  }
  const elSig = (e) => e.k + (e.lay?.key || '') + (e.el ? elSig(e.el) : '');
  function callFn(fn, args) {
    const I = instOf(fn), a = AST[I.id]; if (!a) no('builds a function'); const P = a[0].map((p, i) => { let n = args[i]; if (Array.isArray(p)) { if (p[0] === '!') no('parameter pattern'); if (!n || (n.s && n.v === undefined)) n = expr(p[1], { vars: new Map(), I, w: new Set(), out: [] }); return [p[0], n]; } return [p, n || S(undefined, 'undefined')]; });
    const T = P.map(([, n]) => pass(n)), key = I.n + '|' + T.map((t) => t[0]).join('|'); let d = fnDone.get(key);
    if (d === 'busy') no('recursion'); if (!d) {
      fnDone.set(key, 'busy'); const name = `f${I.id}_${fnDone.size}`, scope = { vars: new Map(), I, w: writes(a), out: [], rets: [] }, decl = []; P.forEach(([p], i) => { const g = `v${p.replace(/\W/g, '')}_${uid++}`, node = T[i][2](g); if (T[i][1] !== null) decl.push(T[i][3] ? T[i][3](g) : `${TY[node.t]} ${g}`); scope.vars.set(p, { n: node, mut: true }); });
      stmt(a[1], scope); let ty = 'void', set = null; const R = scope.rets; if (R.some((r) => r)) { const live = R.filter((r) => r); if (live.length !== R.length) no('returns sometimes'); const kinds = new Set(live.map((r) => (r.s ? (typeof r.v === 'number' ? 'f' : typeof r.v === 'boolean' ? 'b' : isNumArr(r.v) && r.v.length < 5 ? 'v' + r.v.length : typeof r.v === 'function' || r.v === null ? 'F' : no('returns ' + typeof r.v)) : r.t))); ty = kinds.size === 1 ? [...kinds][0] : [...kinds].every((k) => k === 'f' || k === 'b') ? 'f' : no('returns ' + [...kinds]); if (ty === 'F') set = setOf(); if (/rec|arr|ref/.test(ty)) no('returns a record'); }
      const text = scope.out.join('\n').replace(/§(\d+)§/g, (_, i) => conv(R[+i], ty, set)); d = { name, ty, set, sig: `${ty === 'void' ? 'void' : TY[ty]} ${name}(${decl.join(', ')})` }; protos.push(d.sig + ';'); bodies.push(`${d.sig}{\n${text}\n${ty === 'void' ? '' : `return ${ty === 'f' ? '0.0' : ty === 'b' ? 'false' : ty === 'F' ? '0' : TY[ty] + '(0.0)'};\n`}}`); fnDone.set(key, d);
    }
    return Dn(d.ty, `${d.name}(${T.map((t) => t[1]).filter((x) => x !== null).join(', ')})`, d.set ? { set: d.set } : {});
  }
  const conv = (n, ty, set) => (ty === 'f' ? f(n) : ty === 'b' ? b(n) : ty === 'F' ? asF(n, set) : ty[0] === 'v' && ty !== 'void' ? vecN(n).g : no('cannot store ' + ty));
  const kind = (n) => (n.s ? (typeof n.v === 'number' ? 'f' : typeof n.v === 'boolean' ? 'b' : isNumArr(n.v) && n.v.length >= 2 && n.v.length < 5 ? 'v' + n.v.length : typeof n.v === 'function' || n.v === null || n.v === undefined ? 'F' : 'x') : n.t);
  /* ---------- names ---------- */
  function look(name, sc) { for (let s = sc; s; s = s.up) if (s.vars.has(name)) return s.vars.get(name).n; const c = sc.I.c; if (!(name in c)) { if (name === 'Math') return S(Math, 'Math'); if (name === 'undefined') return S(undefined, 'undefined'); if (name === 'Infinity') return S(1e30, 'inf', true); return no('unknown name ' + name); } const near = AST[sc.I.id]?.[2].includes(name), gk = near ? `i${sc.I.n}_${name}` : name; if (dyn.has(gk)) return global(gk, c[name]); return S(c[name], gk); }
  function global(gk, v0) { let g = globals.get(gk); if (!g) { const n0 = S(v0, gk + '0'), t = kind(n0) === 'x' ? no('global ' + gk) : kind(n0), set = t === 'F' ? setOf() : null; g = { t, g: 'G_' + gk.replace(/\$/g, '_'), set }; globals.set(gk, g); g.init = conv(n0, t, set); } return Dn(g.t, g.g, g.set ? { set: g.set } : {}); }
  /* ---------- expressions ---------- */
  const val = (v, key, l) => S(v, key, l);
  function expr(e, sc) {
    if (typeof e === 'number') return val(e, String(e), true); if (typeof e === 'string') return look(e, sc);
    switch (e[0]) {
      case 's': return val(e[1], JSON.stringify(e[1]), true); case 'k': return val(e[1], String(e[1]), true);
      case 'u': { const a = expr(e[2], sc); switch (e[1]) { case '-': return a.s ? val(-a.v, `-(${a.key})`, a.l) : Dn('f', `(-${f(a)})`); case '+': return a.s ? val(+a.v, `+(${a.key})`, a.l) : Dn('f', f(a)); case '!': return a.s ? val(!a.v, `!(${a.key})`, a.l) : Dn('b', `(!${b(a)})`); case '~': return a.s ? val(~a.v, `~(${a.key})`, a.l) : Dn('f', `float(~int(${f(a)}))`); case 'typeof': return a.s ? val(typeof a.v, 'typeof ' + a.key) : val(a.t === 'f' ? 'number' : a.t === 'b' ? 'boolean' : 'object', 'typeof'); case 'void': if (!a.s && /\(/.test(a.g)) sc.out.push(a.g + ';'); return val(undefined, 'undefined'); default: return no(e[1]); } }
      case 'b': return bin(e[1], expr(e[2], sc), expr(e[3], sc));
      case 'l': { const a = expr(e[2], sc), op = e[1]; if (op === '??') return a.s && a.v == null ? expr(e[3], sc) : a; if (a.s) return (op === '||') === !!a.v ? a : expr(e[3], sc); const c = expr(e[3], sc); if (a.t === 'F' || (a.t !== 'f' && a.t !== 'b')) { if (op === '&&') return Dn('b', `(${b(a)} && ${b(c)})`); return no('|| on ' + a.t); } if (a.t === 'b' && kind(c) === 'b') return Dn('b', `(${a.g} ${op} ${b(c)})`); if (kind(c) === 'f' || kind(c) === 'b') return op === '||' ? Dn('f', `(${b(a)} ? ${f(a)} : ${f(c)})`) : Dn('f', `(${b(a)} ? ${f(c)} : 0.0)`); return Dn('b', `(${b(a)} ${op} ${b(c)})`); }
      case '?': { const t = expr(e[1], sc); if (t.s) return expr(e[t.v ? 2 : 3], sc); const x = expr(e[2], sc), y = expr(e[3], sc), kx = kind(x), ky = kind(y); if (kx === 'F' || ky === 'F') { const set = setOf(); return Dn('F', `(${b(t)} ? ${asF(x, set)} : ${asF(y, set)})`, { set }); } if (kx === 'x' || ky === 'x') { const p = x.s ? refOf(x) : x, q = y.s ? refOf(y) : y; if (p.t === 'ref' && q.t === 'ref' && elSig(p.el) === elSig(q.el)) return Dn('ref', `(${b(t)} ? ${p.g} : ${q.g})`, { el: p.el, len: `(${b(t)} ? ${p.len} : ${q.len})` }); no('choice of lists'); } const ty = kx === ky ? kx : /^[fb]$/.test(kx) && /^[fb]$/.test(ky) ? 'f' : no(`choice of ${kx} and ${ky}`); return Dn(ty, `(${b(t)} ? ${conv(x, ty)} : ${conv(y, ty)})`); }
      case '.': return member(expr(e[1], sc), e[2]);
      case '[': return index(expr(e[1], sc), expr(e[2], sc));
      case 'A': { const L = e.slice(1).map((x) => expr(x, sc)); if (L.every((x) => x.s)) return val(memoLit(L), `[${L.map((x) => x.key).join()}]`, L.every((x) => x.l)); if (L.length > 1 && L.length < 5) return Dn('v' + L.length, `vec${L.length}(${L.map(f).join(', ')})`); return no('list of ' + L.length); }
      case 'f': return { t: 'inline', id: e[1], sc };
      case 'c': return call(e, sc);
      case '=': return assign(e, sc);
      case '++': { const t = expr(e[2], sc); if (typeof e[2] === 'string') touch(e[2], sc); return Dn('f', e[3] ? `(${e[1]}${f(expr(e[2], sc))})` : `(${f(t)}${e[1]})`); }
      case 'q': { let r; e.slice(1).forEach((x, i) => { r = expr(x, sc); if (i < e.length - 2 && !r.s) sc.out.push(r.g + ';'); }); return r; }
      default: return no(e[1] || e[0]);
    }
  }
  const litMemo = new Map(); function memoLit(L) { const k = L.map((x) => (x.v && typeof x.v === 'object' ? 'o' + idOf(x.v) : JSON.stringify(x.v))).join(); if (!litMemo.has(k)) litMemo.set(k, L.map((x) => x.v)); return litMemo.get(k); }
  function member(o, p) { if (o.s) { if (o.v === OUT) { outs.add(p); return Dn('f', 'o_' + p); } if (dyn.has(o.v)) { const k = `x${idOf(o.v)}_${p}`; return global(k, o.v[p]); } if (o.v == null) no('reading ' + p + ' of nothing'); const v = o.v[p]; return S(v, `${o.key}.${p}`, o.l); } if (o.t === 'rec') return field(o, p); if (p === 'length') { if (o.t[0] === 'v') return S(+o.t[1], o.t[1], true); if (o.t === 'arr') return S(o.n, String(o.n), true); if (o.t === 'ref') return Dn('f', `float(${o.len})`); } return no(`${p} of ${o.t}`); }
  function index(o, i) { if (o.s && i.s) { if (o.v === OUT) no('o[]'); return S(o.v[i.v], `${o.key}[${i.key}]`, o.l); } if (o.s) { if (isNumArr(o.v) && o.v.length < 5 && o.v.length > 1) o = vecN(o); else if (Array.isArray(o.v) || ArrayBuffer.isView(o.v)) o = refOf(o); else no('looking up by a changing name'); } if (o.t[0] === 'v') return Dn('f', `${o.g}[${int(i)}]`); if (o.t === 'arr') return Dn('f', `D(${o.g} + ${int(i)})`); if (o.t === 'ref') return elem(o.el, `${o.g} + ${o.el.st === 1 ? '' : o.el.st + ' * '}${int(i)}`); return no('index of ' + o.t); }
  function bin(op, a, c) {
    if (a.s && c.s) { const x = a.v, y = c.v, k = `(${a.key}${op}${c.key})`, l = a.l && c.l; switch (op) { case '+': return val(x + y, k, l); case '-': return val(x - y, k, l); case '*': return val(x * y, k, l); case '/': return val(x / y, k, l); case '%': return val(x % y, k, l); case '**': return val(x ** y, k, l); case '<': return val(x < y, k, l); case '>': return val(x > y, k, l); case '<=': return val(x <= y, k, l); case '>=': return val(x >= y, k, l); case '===': case '==': return val(op === '==' ? x == y : x === y, k, l); case '!==': case '!=': return val(op === '!=' ? x != y : x !== y, k, l); case '&': return val(x & y, k, l); case '|': return val(x | y, k, l); case '^': return val(x ^ y, k, l); case '<<': return val(x << y, k, l); case '>>': return val(x >> y, k, l); case '>>>': return val(x >>> y, k, l); default: return no(op); } }
    if (/^[=!]==?$/.test(op)) { const eq = op[0] === '='; if ((a.s && (a.v == null || typeof a.v === 'string')) || (c.s && (c.v == null || typeof c.v === 'string'))) { const d = a.s ? c : a; if (d.t === 'F') return Dn('b', `(${d.g} ${eq ? '==' : '!='} 0)`); return val(!eq, 'never', true); } return Dn('b', `(${f(a)} ${eq ? '==' : '!='} ${f(c)})`); }
    if (/^[<>]=?$/.test(op)) return Dn('b', `(${f(a)} ${op} ${f(c)})`); if (/^[-+*/]$/.test(op)) return Dn('f', `(${f(a)} ${op} ${f(c)})`); if (op === '%') return Dn('f', `mod_(${f(a)}, ${f(c)})`);
    if (op === '**') { const p = f(a); if (c.s && c.l && c.v === 2) { return Dn('f', /^[\w.]+$/.test(p) ? `(${p} * ${p})` : `pow_(${p}, 2.0)`); } return Dn('f', `pow_(${p}, ${f(c)})`); } if (/^([&|^]|<<|>>)$/.test(op)) return Dn('f', `float(int(${f(a)}) ${op} int(${f(c)}))`); if (op === '>>>') return Dn('f', `float(uint(int(${f(a)})) >> uint(${f(c)}))`); return no(op);
  }
  function touch(name, sc) { for (let s = sc; s; s = s.up) if (s.vars.has(name)) return s.vars.get(name); const near = AST[sc.I.id]?.[2].includes(name), gk = near ? `i${sc.I.n}_${name}` : name; if (!dyn.has(gk)) { dyn.add(gk); throw new Again(); } return { n: look(name, sc) }; }
  function assign(e, sc) {
    const op = e[1], T = e[2]; let t; if (typeof T === 'string') t = touch(T, sc).n; else { t = expr(T, sc); if (t.s && T[0] === '.') { const ob = expr(T[1], sc); if (ob.s && ob.v && typeof ob.v === 'object') { dyn.add(ob.v); throw new Again(); } } } if (t.s) no('writing to a fixed value ' + t.key); const r = expr(e[3], sc);
    if (op === '=') { if (t.t === 'F') return Dn('F', `(${t.g} = ${asF(r, t.set)})`, { set: t.set }); if (/^(rec|ref|arr|inline)$/.test(t.t)) no('replacing a record'); return Dn(t.t, `(${t.g} = ${conv(r, t.t)})`); }
    if (t.t !== 'f') no(op + ' on ' + t.t); const o = op.slice(0, -1); if (/^[-+*/]$/.test(o)) return Dn('f', `(${t.g} ${op} ${f(r)})`); return Dn('f', `(${t.g} = ${f(bin(o, t, r))})`);
  }
  function call(e, sc) {
    const C = e[1]; if (Array.isArray(C) && C[0] === '.' && C[1] === 'Math') { const A = e.slice(2).map((x) => expr(x, sc)), m = C[2]; if (A.every((x) => x.s)) return val(Math[m](...A.map((x) => x.v)), `${m}(${A.map((x) => x.key).join()})`, A.every((x) => x.l)); const g = A.map(f); if (M1[m]) return Dn('f', `${M1[m]}(${g[0]})`); if (m === 'min' || m === 'max') return Dn('f', g.reduce((p, q) => `${m}(${p}, ${q})`)); if (m === 'round') return Dn('f', `floor(${g[0]} + 0.5)`); if (m === 'hypot') return Dn('f', `length(vec${g.length}(${g.join(', ')}))`); if (m === 'pow') return Dn('f', `pow_(${g[0]}, ${g[1]})`); if (m === 'atan2') return Dn('f', `atan_(${g[0]}, ${g[1]})`); if (m === 'imul') return Dn('f', `float(int(${g[0]}) * int(${g[1]}))`); return no('Math.' + m); }
    if (C === 'hash') { const A = e.slice(2).map((x) => expr(x, sc)); return Dn('f', `hash_(${A.map(f).join(', ')})`); }
    if (Array.isArray(C) && C[0] === '.') { const o = expr(C[1], sc); if (o.s && o.v !== OUT && o.v != null && !tags.has(o.v[C[2]])) { const A = e.slice(2).map((x) => expr(x, sc)); if (typeof o.v[C[2]] === 'function' && A.every((x) => x.s)) return val(o.v[C[2]](...A.map((x) => x.v)), `${o.key}.${C[2]}(${A.map((x) => x.key).join()})`); } return invoke(member(o, C[2]), e, sc); }
    return invoke(expr(C, sc), e, sc);
  }
  function invoke(fn, e, sc) {
    if (fn.t === 'inline') { const a = AST[fn.id]; if (!a || a[1][0] !== 'R' || a[1].length < 2) no('local function with a body'); const s2 = { vars: new Map(), I: sc.I, w: new Set(), out: sc.out, rets: null, up: fn.sc }; a[0].forEach((p, i) => { if (Array.isArray(p)) no('default in a local function'); let n = expr(e[2 + i], sc); if (!n.s && !/^[\w.]+$/.test(n.g) && TY[n.t] && n.t !== 'F') { const g = `t_${uid++}`; sc.out.push(`${TY[n.t]} ${g} = ${n.g};`); n = { ...n, g }; } s2.vars.set(p, { n }); }); return expr(a[1][1], s2); }
    const A = e.slice(2).map((x) => expr(x, sc)); if (fn.s) { if (typeof fn.v !== 'function') no('calling ' + fn.key); return callFn(fn.v, A); }
    if (fn.t !== 'F') no('calling ' + fn.t); const i = calls.length; calls.push({ set: fn.set, A, g: fn.g }); return Dn('void', `call${i}_(${[fn.g, ...A.map((x) => pass(x)[1]).filter((x) => x !== null)].join(', ')})`);
  }
  /* ---------- statements ---------- */
  const sub = (sc) => ({ ...sc, vars: new Map(), up: sc });
  function decl(name, n, sc, mut) { if (n.s && !mut) { sc.vars.set(name, { n }); return; } if (n.t === 'inline' || (!mut && /^(rec|ref|arr)$/.test(n.t))) { if (n.t === 'inline') { sc.vars.set(name, { n }); return; } const g = `v${name}_${uid++}`; sc.out.push(`int ${g} = ${n.g};`); if (n.t === 'ref') sc.out.push(`int ${g}n = ${n.len};`); sc.vars.set(name, { n: { ...n, g, ...(n.t === 'ref' ? { len: g + 'n' } : {}) } }); return; } let k = kind(n); if (n.s && n.v === undefined) k = 'f'; if (k === 'x' || k === 'void') no('keeping ' + (n.key || n.t)); const g = `v${name.replace(/\W/g, '')}_${uid++}`, set = k === 'F' ? setOf() : null; sc.out.push(`${TY[k] || no('type ' + k)} ${g} = ${n.s && n.v === undefined ? '0.0' : conv(n, k, set)};`); sc.vars.set(name, { n: Dn(k, g, set ? { set } : {}) }); }
  function stmt(a, sc) {
    if (!a) return false; switch (a[0]) {                      // true when nothing after it can run
      case '{': { const s = sub(sc); sc.out.push('{'); let end = false; for (const x of a.slice(1)) if (stmt(x, s)) { end = true; break; } sc.out.push('}'); return end; }
      case 'v': for (const d of a.slice(2)) { if (d[0] === '!') no('pattern'); if (Array.isArray(d[0])) { let n = expr(d[1], sc); d[0].forEach((nm, i) => decl(nm, index(n, S(i, String(i), true)), sc, sc.w.has(nm))); continue; } decl(d[0], d[1] ? expr(d[1], sc) : S(undefined, 'undefined'), sc, sc.w.has(d[0]) || !d[1]); } return false;
      case 'e': return effect(a[1], sc);
      case 'i': { const t = expr(a[1], sc); if (t.s) return stmt(a[t.v ? 2 : 3], sc); sc.out.push(`if(${b(t)}){`); const x = stmt(a[2], sub(sc)); let y = false; if (a[3]) { sc.out.push('} else {'); y = stmt(a[3], sub(sc)); } sc.out.push('}'); return x && y; }
      case 'R': { if (a.length < 2) { sc.rets.push(null); sc.out.push('return;'); return true; } const n = expr(a[1], sc); if (n.t === 'void' || (n.s && n.v === undefined)) { if (!n.s) sc.out.push(n.g + ';'); sc.rets.push(null); sc.out.push('return;'); return true; } sc.rets.push(n); sc.out.push(`return §${sc.rets.length - 1}§;`); return true; }
      case 'C': sc.out.push('continue;'); return true; case 'B': sc.out.push('break;'); return true;
      case 'F': { const s = sub(sc); sc.out.push('{'); if (a[1]) { if (a[1][0] === 'v') for (const d of a[1].slice(2)) decl(d[0], d[1] ? expr(d[1], s) : S(undefined, 'undefined'), s, a[1][1] !== 'c'); else stmt(a[1], s); } const n0 = sc.out.length, t = a[2] ? expr(a[2], s) : S(true, 'true'), up = []; if (a[3]) { const s2 = { ...s, out: up, up: s, vars: new Map() }; effect(a[3], s2); } if (sc.out.length !== n0) no('loop test with steps'); if (up.length > 4) no('loop step'); sc.out.push(`for(; ${b(t)}; ${up.map((x) => x.replace(/;$/, '')).join(', ')}){`); stmt(a[4], sub(s)); sc.out.push('}}'); return false; }
      case 'O': return over(a, sc);
      default: return no(a[1] || a[0]);
    }
  }
  function effect(e, sc) { if (Array.isArray(e)) { if (e[0] === '?') return stmt(['i', e[1], ['e', e[2]], ['e', e[3]]], sc); if (e[0] === 'l' && e[1] !== '??') return stmt(['i', e[1] === '&&' ? e[2] : ['u', '!', e[2]], ['e', e[3]], 0], sc); if (e[0] === 'q') { for (const x of e.slice(1)) effect(x, sc); return false; } } const n = expr(e, sc); if (!n.s && n.g) sc.out.push(n.g + ';'); return false; }
  /* for (const x of list): objects of different shapes become a small switch inside one loop, in the original order */
  function over(a, sc) {
    let near = null, L; if (Array.isArray(a[2]) && a[2][0] === 'c' && a[2][1] === 'itemsAt') { near = a[2].slice(3).map((x) => f(expr(x, sc))); const at0 = caps(look('itemsAt', sc).v); near.W = at0.W; near.H = at0.H; const T = expr(a[2][2], sc); if (!T.s) no('items'); L = S(T.v.list, T.key + '.list'); } else L = expr(a[2], sc);
    const go = (n, s) => { const q = sub(s); if (n.t === 'f' || n.t[0] === 'v') decl(a[1], n, q, true); else q.vars.set(a[1], { n }); stmt(a[3], q); }, i = `i_${uid++}`, at = `p_${uid++}`;
    if (L.s) { if (!Array.isArray(L.v)) no('looping over ' + typeof L.v); if (!L.v.length) return false; if (kindOf(L.v[0]) === 'obj') {
      const LY = L.v.map((o) => layout(o, near ? 5 : 1)), groups = [...new Set(LY)], size = Math.max(...LY.map((l) => l.size)), st = Math.ceil(size / 4) * 4; if (groups.length > 24) no('too many shapes'); let m = loops.get(L.v); if (!m) { pad(4); m = { base: data.length }; loops.set(L.v, m); for (let k = 0; k < L.v.length * st; k++) data.push(0); L.v.forEach((o, k) => { const p = m.base + k * st; if (near) { [o.x0, o.x1, o.y0, o.y1, groups.indexOf(LY[k])].forEach((v, z) => { data[p + z] = v; }); } else data[p] = groups.indexOf(LY[k]); fill(LY[k], o, p); }); }
      sc.out.push(`{ int ${at} = int(${slot(L.key + '#b', m.base)}), ${i}n = int(${slot(L.key + '#n', L.v.length)});`); if (near) sc.out.push(`vec2 ${i}c = min(vec2(39.0), floor(vec2(${near[0]} / ${f(S(near.W, 'W'))}, ${near[1]} / ${f(S(near.H, 'H'))}) * 40.0));`); sc.out.push(`for(int ${i} = 0; ${i} < ${i}n; ${i}++, ${at} += ${st}){`); if (near) sc.out.push(`vec4 ${i}b = D4(${at}); if(${i}c.x < ${i}b.x || ${i}c.x > ${i}b.y || ${i}c.y < ${i}b.z || ${i}c.y > ${i}b.w) continue;`);
      if (groups.length > 1) sc.out.push(`int ${i}g = int(D(${at} + ${near ? 4 : 0}));`); groups.forEach((g, k) => { if (groups.length > 1) sc.out.push(`${k ? 'else ' : ''}if(${i}g == ${k}){`); go(Dn('rec', at, { lay: g }), sc); if (groups.length > 1) sc.out.push('}'); }); sc.out.push('}}'); return false; }
      L = refOf(L); }
    if (L.t !== 'ref') no('looping over ' + L.t); sc.out.push(`for(int ${i} = 0; ${i} < ${L.len}; ${i}++){ int ${at} = ${L.g} + ${L.el.st} * ${i};`); go(elem(L.el, at), sc); sc.out.push('}'); return false;
  }
  /* ---------- put it together ---------- */
  const main = callFn(px, [Dn('f', 'xy.x'), Dn('f', 'xy.y')]).g, disp = [];
  for (let i = 0; i < calls.length; i++) { const { set, A } = calls[i], T = A.map(pass), ps = [], N = A.map((n, k) => { const g = `a${k}`; const q = T[k][2](g); if (T[k][1] !== null) ps.push(T[k][3] ? T[k][3](g) : `${TY[q.t]} ${g}`); return q; }), L = [...new Set(flat(set))]; const lines = L.map((fn) => { const r = callFn(fn, N); return `if(sel == ${fnId(fn)}) { ${r.g}; return; }`; }); const sig = `void call${i}_(int sel${ps.map((p) => ', ' + p).join('')})`; protos.push(sig + ';'); disp.push(`${sig}{ ${lines.join('\n')} }`); }
  const nu = Math.max(1, Math.ceil(slotV.length / 4)); if (nu > 1024) no('too many numbers'); if (data.length > 2048 * 2048 * 4) no('too much data');
  const src = `#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\nlayout(std140) uniform Nums { vec4 u[${nu}]; }; uniform sampler2D dT; uniform vec4 win; uniform vec4 size; uniform vec2 alpha;\nlayout(location = 0) out vec4 q0; layout(location = 1) out vec4 q1; layout(location = 2) out vec4 q2;\nfloat ${[...outs].map((k) => 'o_' + k).join(', ')};\n${[...globals.values()].map((g) => `${TY[g.t]} ${g.g};`).join('\n')}\n${HEAD}\n${protos.join('\n')}\n${bodies.join('\n')}\n${disp.join('\n')}
void main(){
  vec2 p = floor(gl_FragCoord.xy) + vec2(0.0, size.w), xy = win.xy + (p + 0.5) / size.xy * win.zw; if(size.z > 0.5) xy -= floor(xy / alpha.xy) * alpha.xy;
  ${[...outs].map((k) => `o_${k} = ${k === 'ro' ? '0.9' : k === 'a' ? '1.0' : '0.0'};`).join(' ')} ${[...globals.values()].map((g) => `${g.g} = ${g.init};`).join(' ')}
  ${main};
  q0 = floor(clamp(vec4(o_r, o_g, o_b, CUT), 0.0, 1.0) * 255.0 + 0.5) / 255.0; q1 = floor(clamp(vec4(1.0, clamp(o_ro, 0.03, 1.0), o_m, o_gl), 0.0, 1.0) * 255.0 + 0.5) / 255.0;
  uint h = floatBitsToUint(o_h); q2 = vec4(h & 255u, (h >> 8) & 255u, (h >> 16) & 255u, h >> 24) / 255.0;
}`;
  return { src, nums: Float32Array.from(slotV), data: Float32Array.from(data) };
}
