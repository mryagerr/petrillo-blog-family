---
name: refresh-library-data
description: Replace the Movie Library (/library) data with a new catalog export, anonymized so it never shows which server has a title or what the owner owns. Use when the owner provides a new library/catalog export or asks to update the movie list.
---

# Refresh the Movie Library data

The page `/library` reads `public/data/library/index.json` (at build time) and
`public/data/library/titles.json` (in the browser). Everything in `public/` is
served to anyone, so the data must be anonymized first.

## Rules

- **Never copy a raw export into `public/`.** A raw export (schema v1) has
  server names, ids and a `mine` flag. Run it through the anonymizer first, and
  never commit the raw files anywhere in the repo. The repo is public and git
  history keeps everything.
- **Never merge `plex-catalog-data` or `claude/determined-curie-rl0qbm`.**
  Those branches hold commits with real server names.
- Keep the page ambiguous: no media-server software name, no ownership wording,
  no per-server filters.

## Steps

1. Put the export somewhere **outside the repo**, e.g. the session scratchpad:
   `<scratch>/export/index.json` and `<scratch>/export/titles.json`.
2. Run the anonymizer from the repo root:

   ```bash
   node scripts/anonymize-library-data.mjs <scratch>/export
   ```

   It writes schema v2 to `public/data/library/` and refuses to write output
   that still mentions servers or ownership.
3. Check the result:

   ```bash
   python3 -c "import json,collections; t=json.load(open('public/data/library/titles.json'))['titles']; print(len(t)); print(collections.Counter(k for x in t for c in x['copies'] for k in c))"
   ```

   Copy keys should be only `library`, `added`, `sizeGb`, `resolution`,
   `seasons`, `episodes`, `versions`, `albums`. If you see `server`, `mine`,
   `owner` or a host name, stop.
4. Make sure `public/data/plex/` does not exist (the build fails if it does).
5. `npm install` if needed, then `npm run check`. `assertAnonymized()` in
   `src/lib/library.ts` fails the build on un-anonymized data.
6. Commit only `public/data/library/*`, then follow `ship-to-main`.
