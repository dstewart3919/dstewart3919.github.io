// Shadow test screen: top fives, ranked list, head-to-head photos, speed run on this device.
{
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
if (BENCH) {
const B = BENCH, by = Object.fromEntries(S.map(s => [s.id, s])), sz = z => +z ? (z >= 1024 ? z / 1024 + 'K' : z) : 'no map', virt = id => by[id].need?.includes('virt'), lab = r => virt(r.id) ? '16K virtual' : sz(r.z), nm = r => by[r.id].n + (r.z ? ' at ' + sz(r.z) : '');
const KEY = 'shadow-speed-v1'; let speed = null, lk = 'both', sort = 'looks', busy = false, stop = false, seq = 0;
try { speed = JSON.parse(localStorage.getItem(KEY)); } catch { }
const pick = { a: { id: 'pcf', z: 4096 }, b: { id: 'pcss', z: 512 } };
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const look = (id, z) => { const g = k => { const r = SCORES[k]?.[id]?.[z]; return r ? avg(r) : 0; }; return lk === 'both' ? (g('sharp') + g('soft')) / 2 : g(lk); };
// cost of the shadow alone: the frame with it minus the frame with no shadows
const src = () => speed || SPEED0, cost = (id, z) => { const s = src(), v = s.t[id + '@' + z]; return v === undefined ? null : Math.max(.01, v - s.none); };
const rows = () => B.TESTED.flatMap(s => B.sizesOf(s).map(z => ({ id: s.id, z, s: look(s.id, z), t: cost(s.id, z) })));
const ms = t => t === null ? '?' : t < .095 ? t.toFixed(2) : t < 10 ? t.toFixed(1) : t.toFixed(0);
const PASS = 65; // the least a shadow must score to count as a real choice for speed
const bestOf = (list, f) => { const m = new Map(); for (const r of [...list].sort(f)) if (!m.has(r.id)) m.set(r.id, r); return [...m.values()]; };
const speedTxt = t => speed ? ms(t) + ' ms' : (t / RELBASE()).toFixed(1) + '× cost';
const RELBASE = () => cost('bilinear', 1024) || 1;
function tops() { const R = rows().filter(r => !B.RAYS.includes(r.id) && !B.isLamp(by[r.id])), a = bestOf(R, (x, y) => y.s - x.s || x.t - y.t).slice(0, 5), f = bestOf(R.filter(r => r.s >= PASS && r.t !== null), (x, y) => x.t - y.t || y.s - x.s).slice(0, 5);
 const li = (l, k) => l.map((r, i) => `<button class="tp" data-i="${r.id}" data-z="${r.z}"><b>${i + 1}</b><span>${esc(nm(r))}</span><em>${k ? speedTxt(r.t) : Math.round(r.s)}</em><small>${k ? 'looks ' + Math.round(r.s) : speedTxt(r.t)}</small></button>`).join('');
 $('t-look').innerHTML = li(a, 0); $('t-fast').innerHTML = li(f, 1);
 $('t-src').textContent = speed ? `Speed measured on this device, ${new Date(speed.at).toLocaleDateString()}, at 960 x 720 with the map redrawn every frame.` : 'Speed is an estimate until you run it here. It came from a computer with no graphics chip, where 1× is Hardware bilinear PCF at 1K and lower is faster.'; }
function table() { const f = { looks: (a, b) => b.b.s - a.b.s, fast: (a, b) => a.f.t - b.f.t, name: (a, b) => by[a.id].n.localeCompare(by[b.id].n) }[sort]; const all = rows(), T = B.TESTED.map(s => { const r = all.filter(x => x.id === s.id); return { id: s.id, r, b: r.reduce((a, b) => b.s > a.s ? b : a), f: r.reduce((a, b) => b.t < a.t ? b : a) }; }).sort(f);
 $('t-rows').innerHTML = T.map(x => `<div class="tr"><h3>${esc(by[x.id].n)}${B.RAYS.includes(x.id) ? ' <i>yardstick</i>' : B.isLamp(by[x.id]) ? ' <i>lamps only</i>' : ''}</h3><div class="cells">${x.r.map(r => `<button class="cell" data-i="${r.id}" data-z="${r.z}" aria-label="${esc(nm(r))}, looks ${Math.round(r.s)}, speed ${speedTxt(r.t)}"><u>${lab(r)}</u><b>${Math.round(r.s)}</b><i style="width:${Math.max(2, r.s)}%"></i><small>${speedTxt(r.t)}</small></button>`).join('')}</div></div>`).join(''); }
const draw = () => { tops(); table(); for (const b of $('t-light').children) b.setAttribute('aria-pressed', b.dataset.k === lk); for (const b of $('t-sort').children) b.setAttribute('aria-pressed', b.dataset.k === sort); $('t-run').textContent = busy === 'speed' ? 'Stop' : speed ? 'Run the speed test again' : 'Run the speed test on this device'; };

// ---------- head to head ----------
const next = () => new Promise(r => setTimeout(r, 0));
function selUI() { for (const k of ['a', 'b']) { const s = by[pick[k].id], g = {}; for (const d of B.TESTED) (g[d.g] ||= []).push(d); $('h-' + k).innerHTML = Object.entries(g).map(([n, a]) => `<optgroup label="${esc(n)}">${a.map(d => `<option value="${d.id}">${esc(d.n)}</option>`).join('')}</optgroup>`).join(''); $('h-' + k).value = s.id; const z = $('h-' + k + 'z'), has = B.hasMap(s); if (has && !pick[k].z) pick[k].z = 1024; if (!has) pick[k].z = 0; z.innerHTML = has ? B.SIZES.map(n => `<button data-z="${n}" aria-pressed="${n === pick[k].z}">${sz(n)}</button>`).join('') : `<p class="note">${virt(s.id) ? 'Uses a 16K virtual map that picks its own detail.' : 'Uses no regular shadow map, so size does not apply.'}</p>`; } }
async function duel() { const me = ++seq; stop = busy === 'speed'; while (busy) await next(); if (me !== seq || $('test').hidden) return; busy = 'duel'; selUI(); draw(); const L_ = lk === 'sharp' ? 'sharp' : 'soft', P = [pick.a, pick.b].map(p => ({ ...p })); $('h-say').textContent = 'Taking photos'; $('h-lt').textContent = `Photos use the ${L_ === 'sharp' ? 'real sun' : 'soft light'}. Switch the light at the top to change them. Tap a photo to enlarge it.`;
 $('shots').innerHTML = B.VIEWS.map((v, i) => `<h3>${v.n}</h3><div class="trio">${['A', 'B', 'Ray traced'].map((t, k) => `<figure><canvas width="${B.W}" height="${B.H}" data-k="${i}-${k}" tabindex="0" role="img" aria-label="${t}, ${v.n}"></canvas><figcaption>${t === 'Ray traced' ? t : t + ': ' + esc(nm(P[k]))}</figcaption></figure>`).join('')}</div>`).join('');
 try { const c = k => $('shots').querySelector(`[data-k="${k}"]`); for (let i = 0; i < B.VIEWS.length; i++) for (let k = 0; k < 3; k++) { if (me !== seq) return; if (k < 2) B.photo(c(i + '-' + k), by[P[k].id], P[k].z, L_, i); else B.photo(c(i + '-2'), B.ref, 0, L_, i, 64); await next(); }
  const t = []; const T0 = B.time(B.none, 0, 120); for (const p of P) { t.push(Math.max(.01, B.time(by[p.id], p.z, 160) - T0)); await next(); if (me !== seq) return; }
  const say = k => { const s = P.map(p => { const r = SCORES[k]?.[p.id]?.[p.z]; return r ? avg(r) : 0; }); return `<span><b>${k === 'sharp' ? 'Sun' : 'Soft'}</b>A ${Math.round(s[0])}, B ${Math.round(s[1])}. ${Math.abs(s[0] - s[1]) < 2 ? 'Too close to call.' : `${s[0] > s[1] ? 'A' : 'B'} is closer to ray tracing.`}</span>`; }, q = t[0] < t[1] ? 0 : 1, ra = Math.max(...t) / Math.min(...t);
  $('h-say').innerHTML = say('sharp') + say('soft') + `<span><b>Speed</b>A ${ms(t[0])} ms, B ${ms(t[1])} ms. ${ra < 1.15 ? 'About the same.' : `${'AB'[q]} is ${ra < 10 ? ra.toFixed(1) : Math.round(ra)} times faster.`}</span>`; }
 catch (e) { console.error(e); $('h-say').textContent = 'The photos could not be taken on this device. Try smaller map sizes.'; } finally { busy = false; draw(); } }

// ---------- speed run ----------
async function run() { if (busy === 'speed') { stop = true; return; } seq++; while (busy) await next(); busy = 'speed'; stop = false; draw(); const jobs = B.TESTED.flatMap(s => B.sizesOf(s).map(z => [s, z])), t = {}, nn = []; const bar = $('t-bar'); bar.hidden = false;
 try { B.time(B.none, 0, 300); for (let pass = 0; pass < 2 && !stop; pass++) for (let i = 0; i < jobs.length && !stop; i++) { const [s, z] = jobs[i], k = s.id + '@' + z; if (i % 12 === 0) nn.push(B.time(B.none, 0, 60)); if (pass === 0) B.time(s, z, 1); const v = B.time(s, z, 55); t[k] = t[k] === undefined ? v : Math.min(t[k], v); const f = (pass * jobs.length + i + 1) / jobs.length / 2; bar.firstElementChild.style.width = f * 100 + '%'; $('t-src').textContent = `Timing ${s.n}${z ? ' at ' + sz(z) : ''}, ${Math.round(f * 100)}% done. Keep this screen open.`; await next(); }
  if (!stop) { nn.sort((a, b) => a - b); speed = { t, none: nn[nn.length >> 2], at: Date.now() }; try { localStorage.setItem(KEY, JSON.stringify(speed)); } catch { } } }
 catch (e) { console.error(e); } finally { busy = false; bar.hidden = true; draw(); order(); } }

// ---------- wiring ----------
function open(a, b) { if (a) pick.a = a; if (b) pick.b = b; $('test').hidden = false; LAB.pause(true); selUI(); draw(); duel(); }
function close() { seq++; stop = true; $('test').hidden = true; const f = () => busy ? setTimeout(f, 30) : LAB.pause(false); f(); }
$('t-close').onclick = close; $('openTest').onclick = () => open(LAB.st.tab === 'S' && B.TESTED.some(s => s.id === LAB.st.S) && LAB.st.S !== pick.b.id ? { id: LAB.st.S, z: B.hasMap(by[LAB.st.S]) ? 4096 : 0 } : null); $('t-run').onclick = run;
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('test').hidden) $('zoom').hidden ? close() : $('zoom').hidden = true; });
$('t-light').onclick = e => { const k = e.target.dataset.k; if (k && k !== lk) { lk = k; draw(); order(); duel(); } }; $('t-sort').onclick = e => { const k = e.target.dataset.k; if (k) { sort = k; table(); draw(); } };
for (const k of ['a', 'b']) { $('h-' + k).onchange = e => { pick[k] = { id: e.target.value, z: pick[k].z }; duel(); }; $('h-' + k + 'z').onclick = e => { const z = +e.target.dataset.z; if (z) { pick[k].z = z; duel(); } }; }
let slot = 'a'; $('t-body').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; pick[slot] = { id: b.dataset.i, z: +b.dataset.z }; slot = slot === 'a' ? 'b' : 'a'; $('duel').scrollIntoView({ block: 'start' }); duel(); });
const big = e => { const c = e.target.closest('canvas'); if (!c) return; const z = $('zoom'), o = z.querySelector('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); z.querySelector('p').textContent = c.nextElementSibling.textContent; z.hidden = false; }; $('shots').onclick = big; $('shots').onkeydown = e => { if (e.key === 'Enter') big(e); }; $('zoom').onclick = () => { $('zoom').hidden = true; };

// ---------- ranked order for the main list ----------
function order() { const all = rows(), m = {}; for (const s of B.TESTED) { const r = all.filter(x => x.id === s.id), b = r.reduce((a, c) => c.s > a.s ? c : a), ok = r.filter(x => x.s >= PASS), f = (ok.length ? ok : r).reduce((a, c) => c.t < a.t ? c : a); m[s.id] = { s: b.s, z: b.z, t: f.t, tz: f.z, ok: !!ok.length, ray: B.RAYS.includes(s.id), lamp: B.isLamp(s), txt: speedTxt(f.t), size: sz }; } LAB.rank(m); }
window.TEST = { open, run, order, get busy() { return busy; } }; order();
}
}
