#!/usr/bin/env node
// Creators Guild Archives helper. No dependencies (Node 18+).
//   node tools/archives.mjs build      regenerate data/index.json (list of creator files)
//   node tools/archives.mjs validate   check tabs.json and every creator file; exit 1 on errors
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'data', 'creators');
const FILE_RE = /^[a-z0-9](?:[a-z0-9-]{0,38})\.json$/;
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

const creatorFiles = () => readdirSync(dir).filter((f) => !f.startsWith('_') && f.endsWith('.json')).sort();

function build() {
  const files = creatorFiles();
  const bad = files.filter((f) => !FILE_RE.test(f));
  if (bad.length) console.warn(`Skipping badly named files (use lowercase github-handle.json): ${bad.join(', ')}`);
  const out = JSON.stringify({ creators: files.filter((f) => FILE_RE.test(f)) }, null, 2) + '\n';
  const path = join(root, 'data', 'index.json');
  const prev = existsSync(path) ? readFileSync(path, 'utf8') : '';
  if (prev !== out) { writeFileSync(path, out); console.log('data/index.json updated'); } else console.log('data/index.json already current');
}

const isHttp = (v) => { try { return /^https?:$/.test(new URL(v).protocol); } catch { return false; } };
const isUrlOrPath = (v) => typeof v === 'string' && v.length > 0 && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? !v.startsWith('//') : isHttp(v);

function validate() {
  const errors = [], warns = [];
  const err = (f, m) => errors.push(`${f}: ${m}`);
  let tabs = [];
  try {
    tabs = JSON.parse(readFileSync(join(root, 'data', 'tabs.json'), 'utf8'));
    if (!Array.isArray(tabs)) throw new Error('must be an array');
  } catch (e) { err('data/tabs.json', e.message); tabs = []; }
  const tabIds = new Set(), catIds = new Set();
  tabs.forEach((t, i) => {
    const w = `data/tabs.json[${i}]`;
    if (!t || typeof t !== 'object') return err(w, 'must be an object');
    if (t.kind !== 'tab' && t.kind !== 'category') err(w, 'kind must be "tab" or "category"');
    if (!ID_RE.test(t.id || '')) err(w, 'id must be lowercase letters, digits and dashes');
    if (!t.label || typeof t.label !== 'string') err(w, 'label is required');
    const set = t.kind === 'tab' ? tabIds : catIds;
    if (set.has(t.id)) err(w, `duplicate ${t.kind} id "${t.id}"`);
    set.add(t.id);
  });
  for (const f of creatorFiles()) {
    const w = `data/creators/${f}`;
    if (!FILE_RE.test(f)) { err(w, 'file name must be lowercase github-handle.json'); continue; }
    let c;
    try { c = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { err(w, `invalid JSON (${e.message})`); continue; }
    if (c.handle !== f.slice(0, -5)) err(w, `"handle" must equal the file name ("${f.slice(0, -5)}")`);
    if (!c.name || typeof c.name !== 'string') err(w, '"name" is required');
    for (const k of ['avatar']) if (c[k] != null && !isUrlOrPath(c[k])) err(w, `"${k}" must be an http(s) URL or a relative path`);
    if (c.url != null && !isHttp(c.url)) err(w, '"url" must be an http(s) URL');
    if (!Array.isArray(c.entries)) { err(w, '"entries" must be an array'); continue; }
    c.entries.forEach((e, i) => {
      const ew = `${w} entries[${i}]${e && e.title ? ` (${e.title})` : ''}`;
      if (!e || typeof e !== 'object') return err(ew, 'must be an object');
      if (!e.title || typeof e.title !== 'string') err(ew, '"title" is required');
      if (e.image != null && !isUrlOrPath(e.image)) err(ew, '"image" must be an http(s) URL or a relative path');
      for (const k of ['url', 'code']) if (e[k] != null && !isHttp(e[k])) err(ew, `"${k}" must be an http(s) URL`);
      if (e.tags != null && (!Array.isArray(e.tags) || e.tags.some((t) => typeof t !== 'string'))) err(ew, '"tags" must be an array of strings');
      if (e.tab && !tabIds.has(e.tab)) warns.push(`${ew}: tab "${e.tab}" is not in tabs.json (page will show it as an auto-created tab)`);
      if (e.category && !catIds.has(e.category)) warns.push(`${ew}: category "${e.category}" is not in tabs.json (page will show it as an auto-created category)`);
    });
  }
  const idx = join(root, 'data', 'index.json');
  const want = JSON.stringify({ creators: creatorFiles().filter((f) => FILE_RE.test(f)) }, null, 2) + '\n';
  if (!existsSync(idx) || readFileSync(idx, 'utf8') !== want) warns.push('data/index.json is out of date (the GitHub Action regenerates it after merge; or run `node tools/archives.mjs build`)');
  warns.forEach((m) => console.warn('warning: ' + m));
  errors.forEach((m) => console.error('error: ' + m));
  console.log(errors.length ? `\n${errors.length} error(s)` : '\nAll good.');
  process.exit(errors.length ? 1 : 0);
}

const cmd = process.argv[2];
if (cmd === 'build') build(); else if (cmd === 'validate') validate();
else { console.error('usage: node tools/archives.mjs build|validate'); process.exit(2); }
