# Creators Guild

Burning-sigil invite page. Live at [dstewart3919.github.io/creators-guild](https://dstewart3919.github.io/creators-guild/).

Open `#forge` on that URL to mint a personal invite.

## Hosting more than one project

`dstewart3919.github.io` is the front door (Busy Bee). Do not replace its `index.html`.

Each extra project is its own **public** repo. The repo name is the path:

| Repo | URL |
| --- | --- |
| `dstewart3919.github.io` | https://dstewart3919.github.io/ |
| `creators-guild` | https://dstewart3919.github.io/creators-guild/ |
| `your-next-project` | https://dstewart3919.github.io/your-next-project/ |

1. Create a public repo named the path you want.
2. Put the static site at the repo root. Include an empty `.nojekyll` so Pages serves the files as-is.
3. Use relative asset paths (`assets/...`), not `/assets/...`, so the page works under `/repo-name/`.
4. Settings → Pages → Deploy from branch `main`, folder `/` (root).

That publishes the project beside the main site instead of overwriting it.
