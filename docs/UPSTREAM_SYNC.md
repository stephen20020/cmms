# Keeping up with upstream

Think of upstream as the original recipe book and our branches as our handwritten notes in the margins. We keep pulling the newest edition of the book, then copy our notes into it.

## Remotes

| Name | Points at | Use |
|---|---|---|
| `origin` | `github.com/stephen20020/cmms` (our fork) | push our branches here |
| `upstream` | `github.com/Grashjs/cmms` (the original) | fetch only, never push |

Fresh clone setup:

```bash
git clone https://github.com/stephen20020/cmms.git && cd cmms
git remote add upstream https://github.com/Grashjs/cmms.git
```

## Routine sync (every few weeks, or when the watcher opens an issue)

```bash
git fetch upstream --tags
git switch main && git merge --ff-only upstream/main && git push origin main
git switch -c sync/upstream-<version> feat/mobile-ux-overhaul
git merge upstream/main          # resolve conflicts, keep our UX changes plus upstream fixes
cd mobile && npm install && npm run typecheck
git push -u origin sync/upstream-<version>   # open a PR into feat/mobile-ux-overhaul
git push origin <version>                    # push the upstream tag so the watcher knows it is handled
```

Rules:
- `main` only ever fast-forwards to `upstream/main`. If `--ff-only` fails, someone committed to `main` by mistake.
- Merge, don't rebase, our long-lived branch: rebasing 20+ pushed commits rewrites history and makes every sync painful.
- New features branch off `feat/mobile-ux-overhaul` (or whatever our integration branch is) and merge back into it by PR.
- After a sync, re-run the offline smoke test in `PROJECT_MEMORY.md` if `mobile/utils/api.ts` or `mobile/slices/` conflicted.

## Release watcher

`.github/workflows/upstream-watch.yml` runs every Monday. It compares upstream's latest release with the newest tag in our fork. When upstream has a new release, it opens a GitHub issue titled `Upstream release <tag> available`, and doesn't open a duplicate. GitHub only runs scheduled workflows from the repo's **default branch**, so our fork's default branch is set to `feat/mobile-ux-overhaul`. The watcher counts a release as handled once its tag exists in our fork.
