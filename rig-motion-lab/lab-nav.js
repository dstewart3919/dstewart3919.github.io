/* Finding a model: the library (tap the model's name) with groups, shelves, search, favourites and recent ones, and the set that ‹ ›, [ ] and
   Auto-cycle step through. Groups: library.js. Pictures and numbers: thumbs/ and thumbs.json (src/nav). */
(fn => window.LabHost ? fn(window.LabHost) : (window.LAB_READY = window.LAB_READY || []).push(fn))(H => {
  'use strict';
  const { S, MODELS } = H, $ = i => document.getElementById(i), LIB = window.LAB_LIBRARY, KEY = 'rml.nav', COLS = 8;
  const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) if (n === 'text') e.textContent = v; else if (n.startsWith('on')) e.addEventListener(n.slice(2), v); else if (v === true) e.setAttribute(n, ''); else if (v !== false && v != null) e.setAttribute(n, v); e.append(...k.filter(Boolean)); return e; };
  let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { }
  const st = { g: mem.g || 'all', s: mem.s || '', q: '', fav: new Set(mem.fav || []), recent: mem.recent || [] };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ g: st.g, s: st.s, fav: [...st.fav], recent: st.recent, last: S.model && S.model.entry && S.model.entry.src ? S.model.entry.id : mem.last })); } catch (e) { } };
  let info = { rows: [], m: {} }, set = [];

  // ---- which group and shelf
  const at = new Map(), shelfGroup = {}, order = new Map(); let n0 = 0;
  for (const [g, , sh] of LIB.groups) for (const [s, ids] of Object.entries(sh)) { shelfGroup[g + '/' + s] = g; for (const k of ids.split(' ')) { at.set(k, [g, s]); order.set(k, n0++); } }
  const isNew = new Set(LIB.NEW.split(' ')), short = e => at.has(e.id) || isNew.has(e.id) ? e.id : e.id.split('_')[0];
  const find = s => { for (const [g, , sh] of LIB.groups) if (sh[s] !== undefined) return [g, s]; return null; };
  const place = e => { if (e._at) return e._at; let p = !e.src ? ['mine', 'My models'] : (e.shelf && find(e.shelf)) || at.get(short(e)); if (!p) { const h = LIB.GUESS.find(([r]) => r.test(e.name)); p = (h && find(h[1])) || ['other', 'Other']; } return e._at = p; };
  const label = g => ({ all: 'All', new: 'New', fav: 'Favorites', recent: 'Recent', mine: 'My models', other: 'Other' })[g] || (LIB.groups.find(q => q[0] === g) || [0, g])[1];
  const rank = i => { const o = order.get(short(MODELS[i])); return o === undefined ? 1e5 + i : o; };

  // ---- search: every word must be found in the name, group, clips or first words of the description; 212 or 210-246 are model numbers
  const words = i => { const e = MODELS[i]; if (!e._words || e._wm !== !!info.m[e.id]) { const [g, s] = place(e), d = info.m[e.id]; e._wm = !!d; e._words = [e.name, label(g), s, e.id, (d && d[3] || []).join(' '), (e.about || '').slice(0, 110)].join(' ').toLowerCase(); } return e._words; };
  const hit = (i, q) => { if (!q) return true; const r = q.match(/^#?(\d+)(?:\s*(?:-|–|to)\s*#?(\d+))?$/); if (r) { const a = +r[1], b = r[2] ? +r[2] : a; if (i + 1 >= Math.min(a, b) && i + 1 <= Math.max(a, b)) return true; if (r[2]) return false; return new RegExp('\\b' + r[1] + '\\b').test(MODELS[i].name.toLowerCase()); } const w = words(i); return q.split(/\s+/).every(t => w.includes(t) || (t.length > 3 && t.endsWith('s') && w.includes(t.slice(0, -1)))); };
  const inGroup = (i, g) => { const e = MODELS[i]; return g === 'all' || (g === 'new' ? isNew.has(short(e)) : g === 'fav' ? st.fav.has(e.id) : g === 'recent' ? st.recent.includes(e.id) : place(e)[0] === g); };
  const pick = (g, s, q) => { const r = []; MODELS.forEach((e, i) => { if (inGroup(i, g) && (!s || place(e)[1] === s) && hit(i, q)) r.push(i); }); return g === 'recent' ? r.sort((a, b) => st.recent.indexOf(MODELS[a].id) - st.recent.indexOf(MODELS[b].id)) : r.sort((a, b) => rank(a) - rank(b)); };
  const title = () => (st.q ? '“' + st.q + '”' : '') + (st.g === 'all' ? (st.q ? '' : 'All models') : (st.q ? ' in ' : '') + (st.s || label(st.g)));

  // ---- one model as a card
  const k = n => n >= 1000 ? Math.round(n / 1000) + 'k' : String(n);
  const face = e => {
    const d = info.m[e.id], p = el('span', { class: 'face', 'aria-hidden': 'true' });
    if (d) { const c = d[1] % COLS, r = Math.floor(d[1] / COLS), R = info.rows[d[0]]; p.style.cssText = `background-image:url(thumbs/${d[0]}.webp);background-size:${COLS * 100}% ${R * 100}%;background-position:${c / (COLS - 1) * 100}% ${R > 1 ? r / (R - 1) * 100 : 0}%`; }
    else p.textContent = e.name.replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    return p;
  };
  const card = i => {
    const e = MODELS[i], d = info.m[e.id], on = st.fav.has(e.id);
    const star = el('button', { class: 'star', 'aria-pressed': String(on), 'aria-label': 'Favorite ' + e.name, text: on ? '★' : '☆', onclick: ev => { const b = ev.currentTarget, v = !st.fav.has(e.id); v ? st.fav.add(e.id) : st.fav.delete(e.id); b.textContent = v ? '★' : '☆'; b.setAttribute('aria-pressed', String(v)); save(); groups(); } });
    return el('div', { class: 'card' + (i === S.mi ? ' now' : ''), 'data-i': i }, el('button', { class: 'open', 'aria-current': i === S.mi ? 'true' : null, onclick: () => go(i) }, face(e), el('span', { class: 'nm', text: e.name }), el('small', { text: '#' + (i + 1) + (d ? ' · ' + k(d[2]) + ' tris' : '') })), star);
  };
  const go = i => { S.cycleT = 0; if (!wide()) close(); H.showModel(i); };

  const tile = g => {   // a group on the first page
    const l = pick(g, '', ''); if (!l.length) return null; const c = LIB.COVER[g], i = c ? l.find(x => short(MODELS[x]) === c) : l[0];
    return el('div', { class: 'card tile' }, el('button', { class: 'open', onclick: () => { st.g = g; st.s = ''; draw(); } }, face(MODELS[i === undefined ? l[0] : i]), el('span', { class: 'nm', text: label(g) }), el('small', { text: l.length + (l.length === 1 ? ' model' : ' models') })));
  };
  // ---- the library
  const wide = () => window.matchMedia('(min-width:900px)').matches;
  let back = null;                                   // a search looks through everything; clearing it returns to the group from before
  const q = el('input', { type: 'search', id: 'libq', placeholder: 'Search', 'aria-label': 'Search models by name, type, color, clip or number', autocomplete: 'off', enterkeyhint: 'search', oninput: () => { const v = q.value.trim().toLowerCase(); if (v && !st.q) { back = [st.g, st.s]; st.g = 'all'; st.s = ''; } st.q = v; if (!v && back) { [st.g, st.s] = back; back = null; } draw(); }, onkeydown: e => { if (e.key === 'Enter') { q.blur(); if (set.length === 1) go(set[0]); } } });
  const gRow = el('div', { class: 'librow', role: 'group', 'aria-label': 'Groups' }), sRow = el('div', { class: 'librow sub', role: 'group', 'aria-label': 'Shelves' }), body = el('div', { id: 'libbody' });
  const box = el('section', { id: 'lib', role: 'dialog', 'aria-label': 'Model library', hidden: true }, el('header', {}, q, el('button', { class: 'btn', text: 'Done', onclick: () => close() })), gRow, sRow, body);
  $('app').append(box);
  const tab = (t, n, on, f) => el('button', { class: 'chip', 'aria-pressed': String(on), onclick: f }, el('span', { text: t }), el('small', { text: n }));
  const keep = row => { const c = row.querySelector('[aria-pressed="true"]'); if (c) row.scrollLeft = Math.max(0, c.offsetLeft - 60); };
  function groups() {
    const L = ['all', 'new', 'fav', 'recent', ...LIB.groups.map(x => x[0]), 'mine', 'other'], x = gRow.scrollLeft; gRow.textContent = '';
    for (const g of L) { const n = pick(g, '', st.q).length; if (!n && g !== st.g) continue; gRow.append(tab(label(g), n, g === st.g, () => { st.g = g; st.s = ''; draw(); })); }
    gRow.scrollLeft = x;
  }
  function shelves() {
    sRow.textContent = ''; const G = LIB.groups.find(x => x[0] === st.g); sRow.hidden = !G || Object.keys(G[2]).length < 2; if (sRow.hidden) return;
    sRow.append(tab('All', pick(st.g, '', st.q).length, !st.s, () => { st.s = ''; draw(); })); for (const s of Object.keys(G[2])) { const n = pick(st.g, s, st.q).length; if (n || s === st.s) sRow.append(tab(s, n, s === st.s, () => { st.s = s; draw(); })); }
  }
  function draw(stay) {
    set = pick(st.g, st.s, st.q); groups(); shelves(); keep(gRow); keep(sRow); body.textContent = '';
    if (!set.length) {
      const all = st.g !== 'all' ? pick('all', '', st.q).length : 0;
      body.append(el('p', { class: 'note', text: st.q ? 'Nothing matches “' + st.q + '”' + (st.g === 'all' ? '.' : ' in ' + label(st.g) + '.') : st.g === 'fav' ? 'Tap ☆ on a model to keep it here.' : 'Nothing here yet.' })); if (all) body.append(el('button', { class: 'btn', text: 'Show ' + all + ' in all models', onclick: () => { st.g = 'all'; draw(); } }));
    }
    if (st.g === 'all' && !st.q) body.append(el('div', { class: 'cards tiles' }, ...['new', 'fav', 'recent', ...LIB.groups.map(x => x[0]), 'mine', 'other'].map(tile).filter(Boolean)));
    const by = new Map(), flat = st.g === 'recent' || (st.g !== 'all' && st.s); for (const i of set) { const [g, s] = place(MODELS[i]), h = flat ? '' : ['all', 'new', 'fav'].includes(st.g) ? label(g) : s; if (!by.has(h)) by.set(h, []); by.get(h).push(i); }
    for (const [h, l] of by) body.append(el('div', { class: 'shelf' }, h ? el('h3', { text: h + ' · ' + l.length }) : null, el('div', { class: 'cards' }, ...l.map(card))));
    if (!stay) body.scrollTop = 0; sync(); save();
  }
  function open() {
    box.hidden = false; $('browse').setAttribute('aria-expanded', 'true'); if (!wide()) for (const i of ['stage', 'panel']) $(i).inert = true;
    draw(); const c = st.g === 'all' && !st.q ? null : body.querySelector('.now'); if (c) c.scrollIntoView({ block: 'center' }); if (wide()) q.focus();
  }
  function close() { if (box.hidden) return; box.hidden = true; for (const i of ['stage', 'panel']) $(i).inert = false; $('browse').setAttribute('aria-expanded', 'false'); $('browse').focus({ preventScroll: true }); }
  $('browse').addEventListener('click', () => box.hidden ? open() : close()); $('browse2').addEventListener('click', open);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { close(); e.preventDefault(); } else if (e.key === '/' && !(e.target.closest && e.target.closest('input,textarea,select'))) { if (box.hidden) open(); q.focus(); e.preventDefault(); } });

  // ---- what the rest of the lab calls
  const step = d => { if (!set.length) return S.mi + d; const p = set.indexOf(S.mi); return p < 0 ? set[d > 0 ? 0 : set.length - 1] : set[(p + d + set.length) % set.length]; };
  function sync() {
    const e = MODELS[S.mi], p = set.indexOf(S.mi), t = title() || 'Search'; if (!e) return;
    $('mcount').textContent = p < 0 ? '#' + (S.mi + 1) + ' · ‹ › steps through ' + t : t + ' · ' + (p + 1) + ' of ' + set.length + ' · #' + (S.mi + 1);
    for (const c of box.querySelectorAll('.card')) { const on = +c.dataset.i === S.mi; if (c.classList.contains('now') !== on) { c.classList.toggle('now', on); on ? c.firstChild.setAttribute('aria-current', 'true') : c.firstChild.removeAttribute('aria-current'); } }
  }
  function strip() {   // the Model tab: the rest of the shelf, a sideways row
    const e = MODELS[S.mi], [g, s] = place(e), l = pick(g, s, ''), r = $('models'); $('morehead').textContent = 'More in ' + s + ' · ' + l.length; r.textContent = ''; r.append(...l.map(card)); const c = r.querySelector('.now'); if (c) r.scrollLeft = c.offsetLeft - 90;
  }
  H.HOOKS.model.push(m => { const e = m.entry; if (!e) return; if (e.src) st.recent = [e.id, ...st.recent.filter(x => x !== e.id)].slice(0, 24); $('fullname').textContent = e.name; save(); strip(); sync(); });
  const rebuild = () => { set = pick(st.g, st.s, st.q); if (!box.hidden) draw(true); strip(); sync(); };
  if (st.g !== 'all' && !pick(st.g, st.s, '').length) { st.g = 'all'; st.s = ''; }
  window.LabNav = { step, sync, rebuild, open, close }; q.placeholder = 'Search ' + MODELS.length + ' models'; rebuild();
  fetch('thumbs.json').then(r => r.ok ? r.json() : null).then(j => { if (j) { info = j; rebuild(); } }).catch(() => { });
});
