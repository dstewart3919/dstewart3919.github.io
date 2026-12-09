# Creators Guild Archives

A searchable archive of what Creators Guild members have built. Live at
[dstewart3919.github.io/Creators-Guild-Archives](https://dstewart3919.github.io/Creators-Guild-Archives/)
(`/creators-guild-archives/` in lowercase redirects there).

It is a static page driven entirely by JSON. **You never edit HTML or JS to add a person, a tab, a category or a project.**

## The rule that keeps merges painless

| File | Who edits it | How often |
| --- | --- | --- |
| `data/creators/<your-github-handle>.json` | **You, only your own file** | Whenever you like |
| `data/tabs.json` | The **one shared file**. Touch it only to add a new tab or category | Rarely |
| `data/index.json` | Nobody. A GitHub Action regenerates it | Never by hand |

Everything about you (profile and all your entries) lives in your own file, so two people adding themselves never touch the same file.
`data/tabs.json` is small and has **one tab or category per line**, so an addition is a one-line change.

## Add yourself

1. Copy [`template/creator.template.json`](template/creator.template.json) to `data/creators/<your-github-handle>.json`
   (lowercase handle; the file name and the `"handle"` field must match).
2. Fill in your name and your entries. Each entry needs only a `title`; everything else is optional:

   | Field | What it does |
   | --- | --- |
   | `title` | Card title (searched) |
   | `description` | Card text (searched) |
   | `image` | Icon, `https://…` or a path relative to this folder. Square, 144px+ is best |
   | `url` | Shows a **Launch** button |
   | `code` | Shows a **Code** button (GitHub repo) |
   | `tab` | Id of a tab in `data/tabs.json` (e.g. `apps`) |
   | `category` | Id of a category in `data/tabs.json` (e.g. `education`) |
   | `tags` | Free-form tags. Tapping a tag finds related work across all creators, so reuse common ones |

3. Open a pull request (fork, then PR) or, if you are a collaborator, push to `main`. That's it.

## Add a tab or a category

Add **one line** to `data/tabs.json`, anywhere in the list but ideally in the middle (not the last line, so the commas never collide with someone else's addition):

```json
{"kind":"tab","id":"music","label":"Music","description":"Songs, instruments and audio tools."},
{"kind":"category","id":"audio","label":"Audio"},
```

`kind` is `"tab"` (the pill row across the top) or `"category"` (the chips under it). `id` is lowercase letters, digits and dashes. Then use that `id` in `tab` / `category` in any entry. If an entry names a tab or category that isn't listed, the page still shows it under an auto-created one, so nothing is ever hidden.

## Search and links

Search matches title, description, tags, creator name/handle, category and tab; several words must all match. Filter by tab, category, creator and tag. The address bar always reflects the view, so you can share it:
`?q=fire&tab=open-source&category=graphics&creator=dstewart3919&tag=webgl,3d`.

## How it works / safety

- The page reads `data/tabs.json`, `data/index.json` (the list of files in `data/creators/`; static hosting can't list a folder), then each creator file.
- A creator file that is missing, invalid JSON or malformed is skipped and mentioned in a small notice. Everyone else still loads. Entries without a title are skipped.
- Only `http(s)` links and images are used, and all text is inserted as plain text.
- `.github/workflows/archives.yml` (shipped as `tools/archives-workflow.yml`; copy it to `.github/workflows/archives.yml` once to switch it on): on pull requests it validates the JSON (read-only); on a push to `main` it regenerates `data/index.json` and commits **only that file**. GitHub Pages keeps deploying from `main`, folder `/`.

## Check your file locally (optional)

```sh
node tools/archives.mjs validate     # needs Node 18+, no installs
node tools/archives.mjs build        # regenerates data/index.json (the Action does this for you after merge)
python3 -m http.server               # run from the repo root, then open http://localhost:8000/Creators-Guild-Archives/
```

JSON Schemas for editor autocomplete are in `schema/`.

## Layout

```
Creators-Guild-Archives/
  index.html  archives.css  archives.js     the page (no need to touch)
  data/tabs.json                            the one shared file: tabs + categories, one per line
  data/index.json                           generated list of creator files
  data/creators/<handle>.json               one file per creator
  template/creator.template.json            copy this
  schema/                                   JSON Schemas
  tools/archives.mjs                        validate + build-index (used by the Action)
  tools/archives-workflow.yml               the GitHub Action; copy to .github/workflows/archives.yml to activate
```

Reuses the Creators Guild phoenix page's fonts (`../creators-guild/assets/fonts.css`) and palette; David's seed entries reuse the portfolio icons in `../assets/apps/`.
