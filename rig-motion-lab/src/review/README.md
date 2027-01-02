# Model review: 20 angles per model, then a sculpt pass

- `shoot.cjs`: contact sheets of any or all models, headless (20 angles; `--clips` adds five frames of four clips). About 3 to 10 s a model.
- `sculpt.py`: edit a model's current mesh, textures, materials and clips in Python and save it back.
- `passes/<id>.py`: the pass made on each model. Each starts from the version in commit 0269c62, so it can be re-run or undone. Files starting with `_`, and `*_kit.py` / `propsA_*.py`, are shared helpers. Some need g++ and scikit-image.
- `REVIEW-2026-12-26.json`: per model, the score before and after (the reviewers' own), faults found, what was done, what is left.
- `BRIEF.md`: the instructions the reviewers worked from.
- Undo one model: `git show 0269c62:<id>.js > <id>.js`.
