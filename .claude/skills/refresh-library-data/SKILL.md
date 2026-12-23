---
name: refresh-library-data
description: Update the Movie Library (/library) from a raw catalog export by hand, or find out why the Sunday update didn't happen. Use when the owner provides an export, asks to update the movie list, or gets an email that "Update the Movie Library" failed.
---

# Refresh the Movie Library

This normally happens by itself. A computer at home pushes a raw export to the
`plex-catalog-data` branch on Sundays, and
`.github/workflows/library-refresh.yml` cleans it, checks it and commits the
result to `main`.

## Rules

- **The raw export has server names in it.** Keep it outside the repo (the
  session's scratchpad), never commit it, and never print the names, not even in
  chat.
- **Never merge `plex-catalog-data` or `claude/determined-curie-rl0qbm`.**
- Keep the pages ambiguous: no media-server software name, no ownership wording,
  no per-server filters.

## By hand

1. Put the export's `index.json` and `titles.json` in `<scratch>/export/`. To use
   the latest Sunday export:

   ```bash
   git fetch origin plex-catalog-data
   for f in index titles; do git show origin/plex-catalog-data:public/data/plex/$f.json > <scratch>/export/$f.json; done
   ```

2. Run it from the repo root:

   ```bash
   node scripts/refresh-library.mjs <scratch>/export
   ```

   It takes the names out, checks that none are left, and only then replaces
   `public/data/library/`. If it says "Not updated", nothing changed.
3. Delete the export, run `npm run check`, commit only `public/data/library/*`,
   and follow `ship-to-main`.

## When the Sunday update failed

The job's log says why:

- **"mention a server"** or **"Unexpected fields"**: the export changed shape.
  Look at what's new, decide whether it's safe to publish, and teach
  `anonymize-library-data.mjs` and `check-library-data.mjs` about it. Don't
  loosen the check to get it through.
- **"Was a server offline?"**: the list is much shorter than last week's. Usually
  next Sunday fixes it. If the list really shrank, run it by hand with
  `--shorter-is-fine`.
- **The push was refused:** `main` may have become protected. The job needs to be
  allowed to push to it.
