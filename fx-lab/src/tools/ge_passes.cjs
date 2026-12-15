// One-time code change, kept as a record and for reuse: splits the engine's single render() into one method per pass, sharing a frame context X.
//   node tools/ge_passes.cjs            report only: the passes, what each reads from and writes to the frame context, and anything that needs a hand fix
//   node tools/ge_passes.cjs --write    rewrite engine/ge_render.js
// How: render()'s top-level statements are cut into segments at each `this.pm('label')` (the timed passes) plus two named cuts. Every variable declared at
// render()'s top level is a "frame variable". A pass starts by taking the frame variables it reads out of X and ends by putting the ones it made back, so the
// code inside each pass is the original text, unchanged. A closure that reads a variable made by a later pass reads it through X instead.
// Symbols are resolved with the TypeScript compiler, so shadowed names and property names are never confused with frame variables.
const fs = require('fs'), path = require('path'), ts = require('typescript');
const FILE = path.join(path.dirname(__dirname), 'engine/ge_render.js'); let src = fs.readFileSync(FILE, 'utf8');
const parse = s => ts.createSourceFile('/v/render.js', s, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const findRender = sf => { let R = null; const f = n => { if (ts.isMethodDeclaration(n) && n.name.getText(sf) === 'render') R = n; else ts.forEachChild(n, f); }; f(sf); return R; };
// ---- step 1: the last big `if(fin){...} else {...}` holds four passes; lift them to the top level, each under its own `if(fin)` ----
{ const sf = parse(src), R = findRender(sf); if (!R) { console.log('render() not found: already split?'); process.exit(); }
  const S = R.body.statements.find(s => ts.isIfStatement(s) && s.expression.getText(sf) === 'fin' && s.elseStatement && ts.isBlock(s.thenStatement) && /this\.pm\('water, effect object'\)/.test(s.thenStatement.getText(sf)));
  if (S) { const B = S.thenStatement.statements, at = re => B.findIndex(q => re.test(q.getText(sf))), i1 = at(/^this\.pm\('water, effect object'\)/), i2 = at(/^this\.pm\('light shafts, spot beam'\)/), iS = at(/^let scT=this\.fin;$/), i3 = at(/^this\.pm\('atmosphere'\)/);
    if (i1 < 0 || i2 < 0 || i3 < 0 || iS !== i2 + 1) throw new Error('the final block is not the shape this step expects');
    const span = (a, b) => src.slice(B[a].getStart(sf), b + 1 < B.length ? B[b + 1].getStart(sf) : S.thenStatement.end - 1).trimEnd();
    const txt = `if(fin){ ${span(0, i1)} } if(fin){ ${span(i1 + 1, i2)} } let scT=this.fin; if(fin){ ${span(iS + 1, i3)} } if(fin){ ${span(i3 + 1, B.length - 1)} } else ${S.elseStatement.getText(sf)}`;
    src = src.slice(0, S.getStart(sf)) + txt + src.slice(S.end); } }
// ---- step 2: segments ----
const sf = parse(src), R = findRender(sf), ST = R.body.statements;
const host = ts.createCompilerHost({ allowJs: true }); const gsf = host.getSourceFile.bind(host); host.getSourceFile = (n, ...a) => n === '/v/render.js' ? sf : gsf(n, ...a); host.fileExists = n => n === '/v/render.js'; host.readFile = n => n === '/v/render.js' ? src : undefined;
const checker = ts.createProgram(['/v/render.js'], { allowJs: true, noLib: true, noResolve: true, target: ts.ScriptTarget.Latest }, host).getTypeChecker();
const NAMES = { 'clouds (volumetric sky)': 'passClouds', 'culling, sea sim': 'passCull', 'footprints': 'passFootprints', 'sun shadow cascades': 'passShadows', 'setup, ground bake': 'passSetup', 'water reflection (planar)': 'passPlanar',
  'planet, misc': 'passPlanet', 'sky': 'passSky', 'terrain, plants, objects': 'passWorld', 'water, effect object': 'passWater', 'light shafts, spot beam': 'passShafts', 'atmosphere': 'passAtmosphere', 'final pass': 'passFinal' };
const SYS = { frameSetup: 'core', passClouds: 'sky', passCull: 'vegetation', passFootprints: 'decals', passShadows: 'lighting', passSetup: 'renderer', passPlanar: 'water', passPlanet: 'planet', passSky: 'sky', passWorld: 'terrain',
  passWater: 'water', passShafts: 'lighting', passAtmosphere: 'planet', passFinal: 'renderer', frameEnd: 'gui' };
const pmLabel = s => { const t = s.getText(sf); let m = /^this\.pm\('([^']+)'\);?$/.exec(t); if (m) return m[1]; m = /this\.pm\('([^']+)'\);?\s*\}$/.exec(t); return m && /^if\(fin\)\{/.test(t) ? m[1] : null; };
const segs = []; let cur = { name: 'frameSetup', label: null, a: 0 };
ST.forEach((s, i) => { if (cur.name === 'frameSetup' && /^const envU=/.test(s.getText(sf))) { cur.b = i; segs.push(cur); cur = { name: null, label: null, a: i }; }   // the frame's set-up ends where the sky begins
  const L = pmLabel(s); if (L) { cur.b = i + 1; cur.label = L; cur.name = NAMES[L]; if (!cur.name) throw new Error('no name for pass ' + L); segs.push(cur); cur = { name: null, label: null, a: i + 1 }; } });
cur.b = ST.length; cur.name = 'frameEnd'; segs.push(cur);
const segOf = pos => segs.findIndex(g => pos >= ST[g.a].getFullStart() && pos < ST[g.b - 1].end);
// ---- step 3: frame variables and where each is used ----
const isFrameDecl = d => { if (!d) return false; if (ts.isParameter(d)) return d.parent === R; let v = d; while (v && ts.isBindingElement(v)) v = v.parent.parent; return v && ts.isVariableDeclaration(v) && v.parent.parent && ts.isVariableStatement(v.parent.parent) && v.parent.parent.parent === R.body; };
const V = new Map();   // name -> {decl: seg (-1 = parameter), uses:[{seg,pos,write,closure,short}]}
const visit = n => { if (ts.isIdentifier(n)) { const p = n.parent; let sym = null, short = false;
    if (ts.isShorthandPropertyAssignment(p) && p.name === n) { sym = checker.getShorthandAssignmentValueSymbol(p); short = true; } else if (!(ts.isPropertyAccessExpression(p) && p.name === n) && !(ts.isPropertyAssignment(p) && p.name === n) && !(ts.isMethodDeclaration(p) && p.name === n)) sym = checker.getSymbolAtLocation(n);
    const d = sym && sym.valueDeclaration; if (d && isFrameDecl(d)) { const name = n.text, e = V.get(name) || { decl: ts.isParameter(d) ? -1 : segOf(d.getStart(sf)), uses: [] }; V.set(name, e);
      if (d.name !== n) { let q = n, w = false; while (q.parent && (ts.isArrayLiteralExpression(q.parent) || ts.isObjectLiteralExpression(q.parent) || ts.isShorthandPropertyAssignment(q.parent) || ts.isPropertyAssignment(q.parent) || ts.isSpreadElement(q.parent) || ts.isParenthesizedExpression(q.parent))) q = q.parent;
        const pp = q.parent; if (ts.isBinaryExpression(pp) && pp.left === q && pp.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && pp.operatorToken.kind <= ts.SyntaxKind.LastAssignment) w = true;
        if ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken)) w = true;
        let c = false; for (let a = n.parent; a && a !== R; a = a.parent) if (ts.isFunctionLike(a)) { c = true; break; }
        e.uses.push({ seg: segOf(n.getStart(sf)), pos: n.getStart(sf), end: n.end, write: w, closure: c, short }); } } }
  ts.forEachChild(n, visit); };
visit(R.body);
// ---- step 4: per pass: what it takes from X, what it gives back, what closures must read through X ----
const problems = [];
segs.forEach((g, i) => { g.ins = []; g.insW = []; g.outs = []; g.viaX = []; });
for (const [name, e] of V) { const usedIn = new Set(e.uses.map(u => u.seg)), writes = new Set(e.uses.filter(u => u.write).map(u => u.seg));
  for (const u of e.uses) if (u.seg < e.decl) { if (!u.closure) problems.push(`${name}: used in ${segs[u.seg].name} before ${segs[e.decl].name} declares it, outside a closure`); segs[u.seg].viaX.push(u); }
  for (const w of writes) for (const u of e.uses) if (u.closure && u.seg < w) problems.push(`${name}: a closure made in ${segs[u.seg].name} captures it, and ${segs[w].name} assigns it later`);
  const fwd = e.uses.some(u => u.seg < e.decl);
  segs.forEach((g, i) => { if (i === e.decl) { if (fwd || [...usedIn].some(s => s > i)) g.outs.push(name); return; }
    if (i < e.decl || !usedIn.has(i)) return; (writes.has(i) ? g.insW : g.ins).push(name); if (writes.has(i) && [...usedIn].some(s => s > i)) g.outs.push(name); }); }
// ---- step 5: write the methods ----
const body = g => { const a = g.a ? ST[g.a - 1].end : R.body.getStart(sf) + 1, b = ST[g.b - 1].end; let t = src.slice(a, b); const ed = g.viaX.slice().sort((x, y) => y.pos - x.pos);
  for (const u of ed) t = t.slice(0, u.pos - a) + (u.short ? `${src.slice(u.pos, u.end)}:X.${src.slice(u.pos, u.end)}` : 'X.' + src.slice(u.pos, u.end)) + t.slice(u.end - a); return t.trim(); };
const meth = segs.map(g => `  /* ${g.label ? "pass '" + g.label + "'" : g.name === 'frameSetup' ? 'the frame: sizes, sun and sky colours, camera, projection, the director' : 'after the passes: the read-out'} (${SYS[g.name]}) */\n  ${g.name}(X){ ${g.ins.length ? 'const {' + g.ins.join(',') + '}=X; ' : ''}${g.insW.length ? 'let {' + g.insW.join(',') + '}=X; ' : ''}${body(g)}${g.outs.length ? '\n    Object.assign(X,{' + g.outs.join(',') + '}); },' : ' },'}`).join('\n');
const table = `/* The frame's passes, in order. render() runs them through the core's pass list; each takes what it reads from the frame context X and puts back what it makes.\n   reads / makes are worked out from the code by tools/ge_passes.cjs. */\nconst GE_PASSES=[\n${segs.map(g => `  {fn:'${g.name}',sys:'${SYS[g.name]}',label:${g.label ? "'" + g.label + "'" : 'null'},reads:'${[...g.ins, ...g.insW].join(' ')}',makes:'${g.outs.join(' ')}'}`).join(',\n')} ];\n`;
const lead = src.slice(0, R.getFullStart()), leadTrim = lead.replace(/\s+$/, ''), render = `\n  /* one frame: the core runs the pass list (GE_PASSES, plus any pass another file signed in), all sharing the frame context X */\n  render(out,P,t){ Predator.render(this,{out,P,t,P0:P}); },\n${meth}`;
let out = leadTrim + render + src.slice(R.end).replace(/^,/, '');
out = out.replace("Object.assign(GameEngine,{", table + "Object.assign(GameEngine,{");
out = out.replace(/\s*$/, '') + "\nGE_PASSES.forEach((p,i)=>Predator.pass({...p,at:(i+1)*10}));\n";
console.log(`${segs.length} passes from ${ST.length} statements, ${V.size} frame variables`);
for (const g of segs) console.log(`  ${g.name.padEnd(15)} ${String(g.b - g.a).padStart(3)} stmts | reads ${String(g.ins.length + g.insW.length).padStart(2)} | makes ${String(g.outs.length).padStart(2)}${g.viaX.length ? ' | through X: ' + [...new Set(g.viaX.map(u => src.slice(u.pos, u.end)))].join(',') : ''}${g.insW.length ? ' | assigns: ' + g.insW.join(',') : ''}`);
console.log(problems.length ? 'NEEDS A HAND FIX:\n  ' + [...new Set(problems)].join('\n  ') : 'no hand fixes needed');
if (process.argv.includes('--write')) { if (problems.length) { console.log('not written'); process.exit(1); } fs.writeFileSync(FILE, out); console.log('written', FILE); } else fs.writeFileSync('/tmp/ge_render_split.js', out);
