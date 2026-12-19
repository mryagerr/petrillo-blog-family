---
name: ship-to-main
description: Verify, commit, push and open a pull request into main for this site, and explain what still has to happen before the change is live. Use at the end of any change, or when the owner asks to open a PR, or asks why something isn't (or is no longer) on the live site.
---

# Ship a change to `main`

Only `main` is deployed (Cloudflare builds from it; there's no GitHub Actions
workflow). A change is not live until its PR is merged **and** `main` is
deployed. Anything that only ever lived on a branch disappears on the next
deploy of `main`.

## Steps

1. **Check for collisions.** `git fetch origin`, then look at open PRs and
   unmerged branches touching the same files:

   ```bash
   gh api "repos/mryagerr/petrillo-blog-family/pulls?state=open&per_page=50" --jq '.[] | "\(.number) \(.head.ref) -> \(.base.ref) | \(.title)"'
   ```

   Mention any overlap to the owner; don't silently merge other branches in.
2. **Branch from the latest `main`.** If your branch's earlier PR already
   merged, restart it: `git checkout -B <branch> origin/main`.
3. **Verify:** `npm install` (a fresh container has none), then
   `npm run check`. Proxy 403s for `sparrow.cloudflare.com` and
   `telemetry.astro.build` are telemetry only and don't mean failure.
4. **Commit** small, clear messages. No PII in messages or branch names: the
   repo is public.
5. **Push** with `git push -u origin <branch>`.
6. **PR into `main`** (never stacked on another feature branch), only when
   the owner asks:

   ```bash
   gh api repos/mryagerr/petrillo-blog-family/pulls -f title="..." -f head=<branch> -f base=main -F body=@<file>
   ```

   Summary of what changed, why, and how it was verified.
7. **Never run `npm run deploy`** unless explicitly asked.

## "Something disappeared from the live site"

1. Check whether it was ever on `main`: `git log origin/main --oneline -- <path>`
   and `git log --all --oneline -i --grep=<keyword>`.
2. If it only exists on a branch, that's the cause: a deploy of `main` replaced
   a deploy that had it. Fix by merging that branch (or a clean version of it)
   into `main` via PR.
3. If several branches have competing versions, compare them and ask which to
   ship. Never pick `plex-catalog-data` or `claude/determined-curie-rl0qbm`
   (real server names).
