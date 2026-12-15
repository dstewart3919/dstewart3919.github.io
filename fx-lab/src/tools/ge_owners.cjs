// Ownership map for the Predator Engine: which system each method and each piece of state belongs to, and who reaches into whose state.
//   node tools/ge_owners.cjs            writes engine/SYSTEMS.md and engine/systems.json
//   node tools/ge_owners.cjs --who HW   prints every method that reads or writes this.HW
// It parses the engine files (acorn), finds every method put on GameEngine and every `this.name` inside it, and counts reads and writes per system.
// A method's system is its file's system unless METHOD below says otherwise. A state field belongs to the system that writes it most (ties: the first file).
// "Reach" = a read or write of a field (or a call of a method) that belongs to another system: the number to drive down as the engine is split.
const fs = require('fs'), path = require('path'), acorn = require('acorn'), walk = require('acorn-walk');
const ROOT = path.dirname(__dirname), E = f => path.join(ROOT, f);
// file -> system. One line per file; the order is the build order.
const FILES = [['engine/ge_core.js', 'core'], ['engine/pe_core.js', 'core'], ['engine/pe_spatial.js', 'spatial'], ['engine/pe_log.js', 'log'], ['engine/pe_switches.js', 'core'], ['engine/ge_events.js', 'events'], ['engine/ge_clock.js', 'core'], ['engine/ge_tiers.js', 'tiers'], ['engine/ge_world.js', 'terrain'], ['engine/ge_water.js', 'water'],
  ['engine/ge_plants.js', 'vegetation'], ['engine/ge_render.js', 'renderer'], ['engine/ge_planet.js', 'planet'], ['engine/ge_orbfx.js', 'effects'], ['engine/ge_lights.js', 'lighting'], ['engine/ge_weather.js', 'weather'],
  ['engine/ge_taa.js', 'renderer'], ['engine/ge_texcomp.js', 'materials'], ['engine/ge_api.js', 'api'], ['engine/ge_bookmarks.js', 'camera'], ['engine/sea_state.js', 'water'], ['engine/sea_fft.js', 'water'], ['engine/ge_exposure.js', 'renderer'],
  ['engine/ge_under.js', 'water'], ['engine/ge_props.js', 'props'], ['engine/ge_prints.js', 'decals'], ['new_effects67.js', 'player']].filter(f => fs.existsSync(E(f[0])));
// method name (regular expression) -> system, where a file holds more than one system's code
const METHOD = [[/^(composeT|hAt|pick|dab|importMap|exportMap|importR16|cellAt)$/, 'terrain'], [/^(road|climate|biomes|applyClimate)/, 'terrain'], [/^(mats|texStep|noiseTex|softGL)$/, 'materials'], [/^(director|texScale)$/, 'tiers'],
  [/^(pm0|pm|pmEnd|pmSync|profStart|now|seed|rnd|busy|cap[A-Z])/, 'core'], [/^(update|build|init|dispose|sized)$/, 'core'], [/^(hud|say|panelSync|playUI)$/, 'gui'], [/^(pointer|pointerUp)$/, 'input'],
  [/^(fly[A-Z]|playView|playCam|playCycle|playToggle|bm[A-Z])/, 'camera'], [/^(obj[A-Z]|objs)/, 'entities'], [/^(balls[A-Z]|playShoot|col[A-Z]|trunkCollide|inBush|playCollide)/, 'physics'], [/^(buckets[A-Z])/, 'terrain'], [/^(cloudShadowU|atmSky|flareU|light)$/, 'sky'], [/^(spot[A-Z]|shaft)/, 'lighting'], [/^(veg|scatter)/, 'vegetation'],
  [/^(wx)/, 'weather'], [/^(orb)/, 'effects'], [/^(planet|atmo)/, 'planet'], [/^(ocean|uw|sea|waterAt|stillWaterAt|step|settle|drain|activity|bake|shoreMap|wake|water[A-Z])/, 'water'], [/^(pr[A-Z])/, 'decals'], [/^(taa|ae)[A-Z]/, 'renderer'], [/^(tier|device)/, 'tiers'], [/^(ev[A-Z]|setDebug)/, 'events']];
const PASS = {}; { const f = E('engine/ge_render.js'); if (fs.existsSync(f)) for (const m of fs.readFileSync(f, 'utf8').matchAll(/\{fn:'(\w+)',sys:'(\w+)'/g)) PASS[m[1]] = m[2]; }   // the pass table in ge_render.js
const sysOf = (name, fileSys) => { if (PASS[name]) return PASS[name]; if (/^(step|job|busy|fresh):/.test(name)) return name.split(':')[1]; for (const [re, s] of METHOD) if (re.test(name)) return s; return fileSys; };
const methods = {}, fields = {};   // name -> {sys,file,reads:{field:n},writes:{field:n}} ; field -> {r:{sys:n}, w:{sys:n}, rm:{method:n}, wm:{method:n}}
function scan(name, fn, file, fileSys) {
  const M = methods[name] = { sys: sysOf(name, fileSys), file, reads: {}, writes: {} }, wr = new Set();
  const lhs = n => { if (n.type === 'MemberExpression' && n.object.type === 'ThisExpression' && !n.computed) wr.add(n); else if (n.type === 'MemberExpression') { let o = n; while (o.type === 'MemberExpression') { if (o.object.type === 'ThisExpression' && !o.computed) { wr.add(o); break; } o = o.object; } } };
  walk.full(fn.body, n => { if (n.type === 'AssignmentExpression') lhs(n.left); else if (n.type === 'UpdateExpression') lhs(n.argument); });
  walk.ancestor(fn.body, { MemberExpression(n, st, anc) {
    if (n.object.type !== 'ThisExpression' || n.computed) return;
    for (let i = anc.length - 2; i >= 0; i--) { const a = anc[i]; if (a.type === 'FunctionExpression' || a.type === 'FunctionDeclaration' || (a.type === 'MethodDefinition')) return; }   // a nested function has its own `this` (arrows do not)
    const k = n.property.name, w = wr.has(n); (w ? M.writes : M.reads)[k] = ((w ? M.writes : M.reads)[k] || 0) + 1; } });
}
for (const [f, fsys] of FILES) {
  const src = fs.readFileSync(E(f), 'utf8'); let ast; try { ast = acorn.parse(src, { ecmaVersion: 'latest' }); } catch (e) { console.error('parse failed', f, e.message); continue; }
  const isFn = v => v && (v.type === 'FunctionExpression' || v.type === 'ArrowFunctionExpression');
  const obj = (o) => { for (const p of o.properties) if (p.type === 'Property' && !p.computed && isFn(p.value) && p.value.type === 'FunctionExpression') scan(p.key.name || p.key.value, p.value, f, fsys); };
  walk.simple(ast, {
    CallExpression(n) { const c = n.callee; if (c.type === 'MemberExpression' && c.object.name === 'Object' && c.property.name === 'assign' && n.arguments[0] && ['GameEngine', 'G'].includes(n.arguments[0].name)) for (const a of n.arguments.slice(1)) if (a.type === 'ObjectExpression') obj(a);
      if (c.type === 'MemberExpression' && c.object.name === 'Predator' && ['step', 'job', 'busyIf', 'freshIf'].includes(c.property.name)) { const fn = n.arguments.find(a => a.type === 'FunctionExpression'), kind = { step: 'step', job: 'job', busyIf: 'busy', freshIf: 'fresh' }[c.property.name];
        if (fn && n.arguments[0].type === 'Literal') { let nm = `${kind}:${n.arguments[0].value}:${n.arguments[1] && n.arguments[1].type === 'Literal' ? n.arguments[1].value : ''}`; while (methods[nm]) nm += "'"; scan(nm, fn, f, fsys); } } },
    VariableDeclarator(n) { if (n.id.name === 'GameEngine' && n.init && n.init.type === 'ObjectExpression') obj(n.init); },
    AssignmentExpression(n) { const l = n.left; if (l.type === 'MemberExpression' && ['GameEngine', 'G'].includes(l.object.name) && !l.computed && isFn(n.right) && n.right.type === 'FunctionExpression') scan(l.property.name, n.right, f, fsys); } });
}
for (const [m, M] of Object.entries(methods)) for (const [kind, set] of [['r', M.reads], ['w', M.writes]]) for (const [k, n] of Object.entries(set)) {
  if (methods[k]) continue; const F = fields[k] || (fields[k] = { r: {}, w: {}, rm: {}, wm: {} }); F[kind][M.sys] = (F[kind][M.sys] || 0) + n; F[kind + 'm'][m] = n; }
const order = [...new Set(FILES.map(f => f[1]).concat(METHOD.map(m => m[1])))];
// owner: the system that writes it most, not counting the engine's start-up and reset code (init, build, dispose, the shot clock), which touches everything once;
// a field nobody else writes belongs to whoever reads it most; one only start-up code touches stays with the core
const LIFE = /^(init|build|dispose|sized|capBegin|capEnd)$/;
for (const [k, F] of Object.entries(fields)) { const tally = (kind) => { const t = {}; for (const [m, n] of Object.entries(F[kind + 'm'])) if (!LIFE.test(m)) t[methods[m].sys] = (t[methods[m].sys] || 0) + n; return t; };
  let cand = tally('w'); if (!Object.keys(cand).length) cand = tally('r'); if (!Object.keys(cand).length) cand = Object.keys(F.w).length ? F.w : F.r;
  F.sys = Object.entries(cand).sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]))[0][0]; }
if (process.argv.includes('--who')) { const k = process.argv[process.argv.indexOf('--who') + 1], F = fields[k]; if (!F) { console.log(methods[k] ? `${k} is a method of ${methods[k].sys} (${methods[k].file})` : 'not found'); process.exit(); }
  console.log(`${k}: owned by ${F.sys}\n  written in: ${Object.keys(F.wm).map(m => m + ' [' + methods[m].sys + ']').join(', ') || '-'}\n  read in: ${Object.keys(F.rm).map(m => m + ' [' + methods[m].sys + ']').join(', ') || '-'}`); process.exit(); }
// per system: its methods, its fields, and its reaches into other systems
const S = {}; const get = s => S[s] || (S[s] = { methods: [], fields: [], reachOut: {}, reachIn: {}, calls: {} });
for (const [m, M] of Object.entries(methods)) { const A = get(M.sys); if (!/^(step|job|busy|fresh):/.test(m)) A.methods.push(m);
  for (const [kind, set] of [['r', M.reads], ['w', M.writes]]) for (const [k, n] of Object.entries(set)) { const own = methods[k] ? methods[k].sys : fields[k].sys; if (own === M.sys) continue; const key = own + (methods[k] ? '()' : kind === 'w' ? ' write' : ' read');
    A.reachOut[key] = (A.reachOut[key] || 0) + n; get(own).reachIn[M.sys] = (get(own).reachIn[M.sys] || 0) + n; } }
for (const [k, F] of Object.entries(fields)) get(F.sys).fields.push(k);
const tot = { methods: Object.keys(methods).filter(m => !/^(step|job|busy|fresh):/.test(m)).length, fields: Object.keys(fields).length, reach: 0, writes: 0 };
for (const A of Object.values(S)) for (const [k, n] of Object.entries(A.reachOut)) { tot.reach += n; if (/ write$/.test(k)) tot.writes += n; }
const names = Object.keys(S).sort((a, b) => order.indexOf(a) - order.indexOf(b)), out = ['# Predator Engine: systems and who owns what', '',
  'Generated by `node tools/ge_owners.cjs` from the engine source. A method belongs to its file\'s system unless the tool\'s table says otherwise; a piece of state belongs to the system that writes it most.',
  '"Reaches out" counts every place a system reads or writes another system\'s state, or calls its methods, directly. Splitting the engine means driving the writes to zero first, then the reads, then the calls (through the core).', '',
  `**Totals:** ${names.length} systems, ${tot.methods} methods, ${tot.fields} state fields, ${tot.reach} reaches across systems (${tot.writes} of them writes into another system's state).`, '',
  '| System | Methods | State fields | Reaches out | of which writes | Reached by others |', '| --- | ---: | ---: | ---: | ---: | ---: |'];
for (const s of names) { const A = S[s], ro = Object.values(A.reachOut).reduce((a, b) => a + b, 0), rw = Object.entries(A.reachOut).filter(e => / write$/.test(e[0])).reduce((a, b) => a + b[1], 0), ri = Object.values(A.reachIn).reduce((a, b) => a + b, 0); out.push(`| ${s} | ${A.methods.length} | ${A.fields.length} | ${ro} | ${rw} | ${ri} |`); }
for (const s of names) { const A = S[s]; out.push('', `## ${s}`, '', `**Methods (${A.methods.length}):** ${A.methods.sort().map(m => '`' + m + '`').join(', ') || 'none'}`, '', `**State (${A.fields.length}):** ${A.fields.sort().map(m => '`' + m + '`').join(', ') || 'none'}`, '',
  `**Reaches out:** ${Object.entries(A.reachOut).sort((a, b) => b[1] - a[1]).map(e => e[0] + ' ' + e[1]).join(', ') || 'none'}`, '', `**Reached by:** ${Object.entries(A.reachIn).sort((a, b) => b[1] - a[1]).map(e => e[0] + ' ' + e[1]).join(', ') || 'none'}`); }
fs.writeFileSync(E('engine/SYSTEMS.md'), out.join('\n') + '\n');
fs.writeFileSync(E('engine/systems.json'), JSON.stringify({ totals: tot, systems: Object.fromEntries(names.map(s => [s, { methods: S[s].methods.sort(), fields: S[s].fields.sort() }])) }));
console.log(`${names.length} systems, ${tot.methods} methods, ${tot.fields} fields, ${tot.reach} reaches (${tot.writes} writes)`);
for (const s of names) { const A = S[s]; console.log(s.padEnd(11), String(A.methods.length).padStart(4), 'methods', String(A.fields.length).padStart(4), 'fields  out', String(Object.values(A.reachOut).reduce((a, b) => a + b, 0)).padStart(5), ' in', String(Object.values(A.reachIn).reduce((a, b) => a + b, 0)).padStart(5)); }
