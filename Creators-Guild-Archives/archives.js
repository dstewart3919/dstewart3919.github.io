/* Creators Guild Archives. Everything shown comes from JSON:
     data/tabs.json            the one shared file: tabs and categories, one per line
     data/index.json           generated list of creator files (GitHub Action; do not hand-edit)
     data/creators/<handle>.json   one file per creator: profile + entries
   Nothing here needs editing to add a tab, category, creator or entry. */
(() => {
'use strict';
const PAGE = 48;
const FILE_RE = /^[a-z0-9][a-z0-9-]{0,38}\.json$/;
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null) n.append(c);
  return n;
};
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const slug = (s) => norm(s).trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const titleCase = (s) => String(s).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const str = (v, max = 600) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
/* Only http(s) links and images are ever used (relative paths resolve against this page). */
function safeUrl(v) {
  if (typeof v !== 'string' || !v.trim()) return null;
  try { const u = new URL(v.trim(), location.href); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; }
}
async function getJSON(path, ms = 10000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(path, { cache: 'no-cache', signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

/* ---------- the panel (opened from the invitation card) and its hooks into the fire scene ---------- */
const arc = $('arc');
const cg = window.cgArc = {
  open: false,
  /* elements that get the scene's burning edge while visible: primary buttons, the active tab, Back */
  buttons() {
    if (!cg.open) return [];
    const out = [], vh = innerHeight;
    for (const b of arc.querySelectorAll('.btn:not(.ghost):not([hidden]), .tab[aria-selected=true], #arcBack')) {
      const r = b.getBoundingClientRect(); if (r.width > 4 && r.bottom > 0 && r.top < vh) out.push(b);
      if (out.length >= 10) break;
    }
    return out;
  },
  show() { cg.open = true; document.body.classList.add('arc-open'); arc.removeAttribute('inert'); arc.setAttribute('aria-hidden', 'false'); if (!location.hash) writeURL(); },
  hide() { cg.open = false; document.body.classList.remove('arc-open'); arc.setAttribute('inert', ''); arc.setAttribute('aria-hidden', 'true'); if (location.hash === '#archive') { try { history.replaceState(null, '', location.pathname + location.search); } catch {} } },
};
const fx = (n, el) => { try { if (window.cgFx) { if (el) window.cgFx.flare(el); if (n) window.cgFx.play(n); } } catch { /* the scene is optional */ } };
function openArc() { fx('reignite'); cg.show(); arc.scrollTop = 0; $('arcBack').focus({ preventScroll: true }); }
function closeArc() { cg.hide(); const e = $('enter'); if (e) e.focus({ preventScroll: true }); }

/* ---------- data ---------- */
const data = { tabs: [], cats: [], creators: new Map(), items: [], problems: [] };

function readTaxonomy(list) {
  const tabs = new Map(), cats = new Map();
  if (!Array.isArray(list)) throw new Error('tabs.json must be an array');
  list.forEach((t, i) => {
    const id = slug(t && t.id), label = str(t && t.label, 60);
    if (!t || !id || !label || (t.kind !== 'tab' && t.kind !== 'category')) { data.problems.push(`tabs.json line ${i + 1} skipped (needs kind, id, label)`); return; }
    const m = t.kind === 'tab' ? tabs : cats;
    if (!m.has(id)) m.set(id, { id, label, description: str(t.description, 200) });
  });
  return { tabs, cats };
}

function readCreator(file, raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('not an object');
  const handle = slug(raw.handle) || file.replace(/\.json$/, '');
  const c = {
    handle, name: str(raw.name, 80) || handle, bio: str(raw.bio, 300),
    avatar: safeUrl(raw.avatar) || (raw.avatar == null ? `https://github.com/${encodeURIComponent(handle)}.png?size=64` : null),
    url: safeUrl(raw.url) || `https://github.com/${encodeURIComponent(handle)}`,
  };
  if (!Array.isArray(raw.entries)) throw new Error('"entries" must be an array');
  let bad = 0;
  const items = [];
  raw.entries.forEach((e) => {
    const title = str(e && e.title, 120);
    if (!title) { bad++; return; }
    const tags = [...new Set((Array.isArray(e.tags) ? e.tags : []).map((t) => slug(str(t, 40))).filter(Boolean))];
    items.push({
      title, description: str(e.description, 600), image: safeUrl(e.image), url: safeUrl(e.url), code: safeUrl(e.code),
      tab: slug(e.tab), category: slug(e.category), tags, creator: c,
    });
  });
  if (bad) data.problems.push(`${file}: ${bad} entr${bad > 1 ? 'ies' : 'y'} without a title skipped`);
  return { c, items };
}

async function load() {
  let tax = { tabs: new Map(), cats: new Map() };
  try { tax = readTaxonomy(await getJSON('data/tabs.json')); } catch (e) { data.problems.push('data/tabs.json could not be read (' + e.message + '); tabs are built from the entries instead'); }
  let files = [];
  try {
    const idx = await getJSON('data/index.json');
    files = (Array.isArray(idx.creators) ? idx.creators : []).filter((f) => typeof f === 'string' && FILE_RE.test(f));
  } catch (e) { data.problems.push('data/index.json could not be read (' + e.message + '); no creators loaded'); }
  const results = await Promise.allSettled(files.map(async (f) => readCreator(f, await getJSON('data/creators/' + f))));
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') { data.creators.set(r.value.c.handle, r.value.c); data.items.push(...r.value.items); }
    else data.problems.push(`${files[i]} skipped (${r.reason && r.reason.message || 'could not load'})`);
  });
  /* entries that name an unknown tab/category still show up under an auto-created one */
  for (const it of data.items) {
    if (!it.tab) it.tab = 'other';
    if (!tax.tabs.has(it.tab)) tax.tabs.set(it.tab, { id: it.tab, label: titleCase(it.tab), description: '' });
    if (it.category && !tax.cats.has(it.category)) tax.cats.set(it.category, { id: it.category, label: titleCase(it.category), description: '' });
  }
  data.tabs = [...tax.tabs.values()];
  data.cats = [...tax.cats.values()];
  const tabLabel = (id) => (tax.tabs.get(id) || {}).label || '';
  const catLabel = (id) => (tax.cats.get(id) || {}).label || '';
  data.tabLabel = tabLabel; data.catLabel = catLabel;
  data.items.forEach((it, i) => {
    it.i = i;
    it.f = { title: norm(it.title), tags: norm(it.tags.join(' ')), who: norm(it.creator.name + ' ' + it.creator.handle), cat: norm(catLabel(it.category) + ' ' + it.category + ' ' + tabLabel(it.tab) + ' ' + it.tab), desc: norm(it.description) };
  });
}

/* ---------- state <-> URL ---------- */
const S = { q: '', tab: '', category: '', creator: '', tags: [], shown: PAGE };
function readURL() {
  const p = new URLSearchParams(location.search);
  S.q = p.get('q') || ''; S.tab = slug(p.get('tab')); S.category = slug(p.get('category')); S.creator = slug(p.get('creator'));
  S.tags = (p.get('tag') || '').split(',').map(slug).filter(Boolean);
}
function writeURL() {
  const p = new URLSearchParams();
  if (S.q.trim()) p.set('q', S.q.trim()); if (S.tab) p.set('tab', S.tab); if (S.category) p.set('category', S.category);
  if (S.creator) p.set('creator', S.creator); if (S.tags.length) p.set('tag', S.tags.join(','));
  const qs = p.toString();
  const hash = location.hash || (cg.open ? '#archive' : '');
  try { history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + hash); } catch { /* sandboxed/file: ignore */ }
}

/* ---------- search ---------- */
const W = { title: 6, tags: 4, who: 3, cat: 2, desc: 1 };
function score(it, toks) {
  let total = 0;
  for (const t of toks) {
    let best = 0;
    for (const k in W) { const f = it.f[k]; const at = f.indexOf(t); if (at >= 0) best = Math.max(best, W[k] * (at === 0 || f[at - 1] === ' ' ? 2 : 1)); }
    if (!best) return 0;
    total += best;
  }
  return total;
}
function filtered(skip) {
  const toks = norm(S.q).split(/\s+/).filter(Boolean);
  const out = [];
  for (const it of data.items) {
    if (skip !== 'tab' && S.tab && it.tab !== S.tab) continue;
    if (skip !== 'category' && S.category && it.category !== S.category) continue;
    if (S.creator && it.creator.handle !== S.creator) continue;
    if (S.tags.length && !S.tags.every((t) => it.tags.includes(t))) continue;
    const s = toks.length ? score(it, toks) : 1;
    if (s) out.push({ it, s });
  }
  return out;
}

/* ---------- render ---------- */
function cardFor(it) {
  const img = it.image
    ? el('img', { class: 'icon', src: it.image, width: 72, height: 72, alt: '', loading: 'lazy', decoding: 'async', onerror(e) { const d = el('span', { class: 'icon', 'aria-hidden': 'true', text: it.title.charAt(0).toUpperCase() }); e.target.replaceWith(d); } })
    : el('span', { class: 'icon', 'aria-hidden': 'true', text: it.title.charAt(0).toUpperCase() });
  const avatar = it.creator.avatar ? el('img', { class: 'avatar', src: it.creator.avatar, width: 26, height: 26, alt: '', loading: 'lazy', onerror(e) { e.target.remove(); } }) : null;
  const links = [];
  if (it.url) links.push(el('a', { class: 'btn', href: it.url, target: '_blank', rel: 'noopener noreferrer' }, 'LAUNCH ↗', el('span', { class: 'sr-only', text: ` ${it.title} (opens in new tab)` })));
  if (it.code) links.push(el('a', { class: 'btn ghost', href: it.code, target: '_blank', rel: 'noopener noreferrer' }, 'CODE', el('span', { class: 'sr-only', text: ` for ${it.title} on GitHub (opens in new tab)` })));
  const chips = [];
  if (it.category) chips.push(el('button', { type: 'button', class: 'chip', 'data-cat': it.category, 'aria-label': 'Category ' + data.catLabel(it.category), text: data.catLabel(it.category) }));
  for (const t of it.tags) chips.push(el('button', { type: 'button', class: 'chip tag', 'data-tag': t, 'aria-label': 'Find related: tag ' + t, text: t }));
  return el('li', { class: 'card' },
    el('div', { class: 'card-head' }, img, el('div', {}, el('span', { class: 'kind', text: data.tabLabel(it.tab) }), el('h3', { text: it.title }))),
    it.description && el('p', { class: 'desc', text: it.description }),
    el('p', { class: 'owner' }, 'by ', el('button', { type: 'button', 'data-creator': it.creator.handle, 'aria-label': 'Show only ' + it.creator.name }, avatar, it.creator.name)),
    chips.length ? el('div', { class: 'chips' }, chips) : null,
    links.length ? el('div', { class: 'links' }, links) : null);
}

function render() {
  const results = filtered();
  const q = norm(S.q).trim();
  if (q) results.sort((a, b) => b.s - a.s || a.it.f.title.localeCompare(b.it.f.title)); else results.sort((a, b) => a.it.f.title.localeCompare(b.it.f.title));

  /* tabs */
  const forTabs = filtered('tab');
  const tabCount = (id) => forTabs.filter((r) => r.it.tab === id).length;
  const tabs = $('tabs'); tabs.replaceChildren(
    el('button', { type: 'button', role: 'tab', class: 'tab', 'aria-selected': String(!S.tab), 'data-tab': '' }, 'All', el('small', { text: forTabs.length })),
    ...data.tabs.map((t) => el('button', { type: 'button', role: 'tab', class: 'tab', title: t.description || null, 'aria-selected': String(S.tab === t.id), 'data-tab': t.id }, t.label, el('small', { text: tabCount(t.id) }))));
  /* categories (those present with the other filters applied) */
  const forCats = filtered('category');
  const cats = data.cats.map((c) => ({ c, n: forCats.filter((r) => r.it.category === c.id).length })).filter((x) => x.n || S.category === x.c.id);
  $('cats').replaceChildren(...cats.map(({ c, n }) => el('button', { type: 'button', class: 'chip', 'data-cat': c.id, 'aria-pressed': String(S.category === c.id), text: `${c.label} (${n})` })));
  /* creators */
  const sel = $('creator');
  if (sel.options.length !== data.creators.size + 1) {
    sel.replaceChildren(el('option', { value: '', text: 'All creators' }), ...[...data.creators.values()].sort((a, b) => a.name.localeCompare(b.name)).map((c) => el('option', { value: c.handle, text: c.name })));
  }
  sel.value = S.creator;
  /* tags */
  $('activeTags').replaceChildren(...S.tags.map((t) => el('button', { type: 'button', class: 'chip tag', 'aria-pressed': 'true', 'data-tag': t, 'aria-label': 'Remove tag ' + t, text: t })));
  const freq = new Map();
  results.forEach((r) => r.it.tags.forEach((t) => { if (!S.tags.includes(t)) freq.set(t, (freq.get(t) || 0) + 1); }));
  const rel = [...freq].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 14);
  $('relTags').replaceChildren(...rel.map(([t, n]) => el('button', { type: 'button', class: 'chip tag', 'data-tag': t, title: `${n} result${n > 1 ? 's' : ''}`, text: t })));
  /* results */
  const active = !!(S.q.trim() || S.tab || S.category || S.creator || S.tags.length);
  $('clear').hidden = !active;
  $('count').textContent = `${results.length} of ${data.items.length} item${data.items.length === 1 ? '' : 's'}` + (S.creator && data.creators.get(S.creator) ? ` · by ${data.creators.get(S.creator).name}` : '');
  const grid = $('grid');
  grid.replaceChildren(...results.slice(0, S.shown).map((r) => cardFor(r.it)));
  $('more').hidden = results.length <= S.shown;
  $('empty').hidden = results.length > 0;
  const n = $('notice');
  if (!data.items.length && !data.problems.length) { n.hidden = false; n.className = 'notice'; n.textContent = 'No creators listed yet.'; $('empty').hidden = true; }
  else if (data.problems.length) { n.hidden = false; n.className = 'notice err'; n.textContent = 'Some data was skipped: ' + data.problems.join(' · '); }
  else n.hidden = true;
  writeURL();
}

/* ---------- events ---------- */
const update = (patch, keepShown) => { Object.assign(S, patch); if (!keepShown) S.shown = PAGE; render(); };
const toggleTag = (t) => update({ tags: S.tags.includes(t) ? S.tags.filter((x) => x !== t) : [...S.tags, t] });
const clearAll = () => { update({ q: '', tab: '', category: '', creator: '', tags: [] }); $('q').value = ''; };

function wire() {
  let timer;
  const en = $('enter'); if (en) en.addEventListener('click', openArc);
  $('arcBack').addEventListener('click', closeArc);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && cg.open && !e.defaultPrevented) closeArc(); });
  /* the scene answers touches on the archive's controls with a flare of sparks around them */
  arc.addEventListener('pointerdown', (e) => { const b = e.target.closest('.btn, .tab'); if (b) fx(null, b); }, { passive: true });
  $('q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => update({ q: e.target.value }), 120); });
  $('q').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); }); /* dismiss the iOS keyboard */
  $('creator').addEventListener('change', (e) => update({ creator: e.target.value }));
  $('clear').addEventListener('click', clearAll); $('clear2').addEventListener('click', clearAll);
  $('more').addEventListener('click', () => update({ shown: S.shown + PAGE }, true));
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) update({ tab: b.dataset.tab }); });
  $('tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const all = [...$('tabs').children]; const i = all.indexOf(document.activeElement); if (i < 0) return;
    const j = (i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length; e.preventDefault();
    update({ tab: all[j].dataset.tab }); $('tabs').children[j].focus();
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tag]'); if (t) { toggleTag(t.dataset.tag); return; }
    const c = e.target.closest('[data-cat]'); if (c) { update({ category: S.category === c.dataset.cat ? '' : c.dataset.cat }); return; }
    const w = e.target.closest('[data-creator]'); if (w) { update({ creator: S.creator === w.dataset.creator ? '' : w.dataset.creator }); $('arc').scrollTo({ top: 0, behavior: 'smooth' }); }
  });
  $('share').addEventListener('click', async () => {
    const url = location.href, b = $('share'), old = b.textContent;
    try { if (navigator.share) { await navigator.share({ title: 'Creators Guild Archives', url }); return; } } catch (err) { if (err && err.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch { prompt('Copy this link', url); }
    setTimeout(() => { b.textContent = old; }, 1800);
  });
}

(async () => {
  readURL(); $('q').value = S.q; wire();
  if (location.hash === '#archive' || ['q', 'tab', 'category', 'creator', 'tag'].some((k) => new URLSearchParams(location.search).has(k))) cg.show();
  $('count').textContent = 'Loading…';
  await load();
  if (S.tab && !data.tabs.some((t) => t.id === S.tab)) S.tab = '';
  if (S.category && !data.cats.some((c) => c.id === S.category)) S.category = '';
  if (S.creator && !data.creators.has(S.creator)) S.creator = '';
  render();
})();
})();
