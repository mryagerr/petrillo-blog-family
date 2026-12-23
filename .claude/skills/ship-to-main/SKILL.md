---
name: ship-to-main
description: Check, commit, push and open a pull request into main for this site, and explain what still has to happen before the change is live. Use at the end of any change, or when the owner asks to open a PR, or asks why something isn't (or is no longer) on the live site.
---

# Ship a change to `main`

Cloudflare publishes petrillo.vip from `main`, and only from `main`
(`scripts/guard-deploy.mjs`). A change is live a minute or two after its pull
request is merged. petrillo.vip/version.txt says which commit is live.

## Steps

1. **Check for collisions.** `git fetch origin`, then look at open PRs touching
   the same files, and mention any overlap to the owner:

   ```bash
   gh api "repos/mryagerr/petrillo-blog-family/pulls?state=open&per_page=50" --jq '.[] | "\(.number) \(.head.ref) -> \(.base.ref) | \(.title)"'
   ```

2. **Start from the latest `main`.** If your branch's earlier PR already merged,
   restart it: `git checkout -B <branch> origin/main`.
3. **Check:** `npm install` (a fresh container has none), then `npm run check`.
   Proxy 403s for `sparrow.cloudflare.com` and `telemetry.astro.build` don't mean
   it failed. If you touched the lock, also open the built site with
   `npm run preview` and try it without the family link.
4. **Commit** small, clear messages. Nothing private in messages or branch
   names, and never the family link.
5. **Push** with `git push -u origin <branch>`.
6. **Open a PR into `main`** (never stacked on another branch), only when the
   owner asks:

   ```bash
   gh api repos/mryagerr/petrillo-blog-family/pulls -f title="..." -f head=<branch> -f base=main -F body=@<file>
   ```

   Say what changed, why, and how it was checked.
7. **Never run `npm run deploy`** unless explicitly asked.

Two checks show on the PR. **Check** is ours: red means don't merge. Cloudflare's
**Workers Builds** is red on every branch until the owner turns on preview links
(README → "How a change goes live"); that's the guard, not a problem.

## "Something isn't on the live site"

1. Open petrillo.vip/version.txt and compare its commit with `main`:
   `git log --oneline -5 origin/main`. If it's older, the last build of `main`
   failed: look at the Cloudflare check on that commit.
2. If it's current, was the change ever on `main`?
   `git log origin/main --oneline -- <path>` and
   `git log --all --oneline -i --grep=<keyword>`. If it's only on a branch, it
   was never merged.
3. If version.txt names a branch other than `main`, an old branch without the
   guard was pushed. Merge anything into `main`, or retry its latest build in
   Cloudflare, to put it back.
4. If the page asks for the link, it isn't gone: it's locked. Text them the
   family link again.
