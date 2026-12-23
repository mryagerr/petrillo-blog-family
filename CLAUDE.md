# CLAUDE.md

Guidance for AI assistants working in this repository.

## What this is

A small, warm, mobile-first **family events website** for the Petrillo family,
live at petrillo.vip: what's coming up, what we did, and the invitations. No
accounts, no database: every event is a Markdown file. Built with **Astro** and
deployed on **Cloudflare Workers** (`@astrojs/cloudflare`). Pages, RSS and
calendar files render on each visit in the Worker.

The site is **locked behind a family link**: a texted link with a secret key
unlocks a phone for a year. Invitations open for anyone.

`README.md` is the human-facing guide and is authoritative for editorial
workflow, the family link, photos and the head count. This file covers what an
AI assistant needs to work safely.

## Commands

```bash
npm install      # a fresh container has no node_modules
npm run dev      # http://localhost:4321, everything unlocked; add ?guest to see a guest's view
npm run check    # tests, privacy scan, astro check, build, tsc, deploy --dry-run  ← run before finishing
npm test         # node --test tests/*.test.ts (needs Node 22.18+)
npm run preview  # build, then serve the real Worker locally: the lock applies here
npm run deploy   # do NOT run unless asked
```

GitHub runs the same checks on every pull request (`.github/workflows/check.yml`).

## Architecture

```
src/
  consts.ts                # site title, organizer, contact alias, ACCESS_MODE, SIGN_OFF, EVENT_TYPES
  content.config.ts        # Zod schema (.strict()) = every event field
  content/events/*.md      # one file per event; the file name is the URL slug
  middleware.ts            # the lock for pages (sets Astro.locals: unlocked, openPage, wholeSite, familyKey)
  worker.ts                # the lock for files (/photos/, /data/), before Astro sees the request
  data/family-link.json    # the key's SHA-256 fingerprint only
  data/photos.json         # written by scripts/add-photos.mjs
  lib/
    access.ts              # the lock's rules: keys, OPEN_PAGES, private folders, shareUrl()
    events.ts              # finding and sorting events, may-reveal helpers
    dates.ts               # status, countdowns, time zone, dates in words
    calendar.ts            # .ics files and Google Calendar links
    signups.ts             # live head count from Tally (totals only)
    years.ts  photos.ts  bricks.ts  kid-questions.ts  library.ts  movie-night.ts
    fold-sections.mjs      # rehype plugin behind `foldSections: true`
  components/  layouts/EventPost.astro  scripts/  styles/{global,party}.css
  pages/
    index.astro            # one big card for the next event, compact rows, past tiles
    [year].astro           # year in review, e.g. /2026/
    nye-2026.astro  nye-2026/{tv,trivia}.astro  michaels-40th.astro  kids-sheet.astro
    sign/[slug].astro      # printable QR sign for an event's photo album
    events/[...slug].astro  events/[slug].ics.ts  calendar.ics.ts  rss.xml.ts
    library/{index,pick}.astro  subscribe.astro  locked.astro  404.astro
    now.json.ts  version.txt.ts
scripts/                   # see each file's header for how to run it
tests/                     # pure-logic tests; lib files they load import with .ts and no Astro
```

Key flows:

- **Upcoming, now and past are computed**, never set by hand (`eventStatus()` in
  `dates.ts`, in `SITE_TIMEZONE`). Pages render per request so this stays right
  without a redeploy: keep them `prerender = false`. Undated and `tbd` events
  stay in Upcoming. Don't add a status field.
- **Dates and times:** frontmatter dates are midnight UTC of the calendar day, so
  format them with `timeZone: "UTC"`. `startTime`/`endTime` are wall-clock times
  in `SITE_TIMEZONE`; `timedInstants()` turns them into exact instants.
- **Look events up** with `getPublishedEvents()` / `getPublishedEvent()`, never raw
  `getCollection("events")`, or drafts leak.
- **Absolute URLs** come from `Astro.url`. Use `shareUrl()` for links people pass
  on: it adds the key on locked pages and never on open ones.

## Three things that must not be broken

### 1. The lock

- **Everything is locked unless `isOpenPath()` says otherwise.** Open: each
  event's `inviteUrl` page and event page, `shareable: true` events, and
  `OPEN_PAGES` in `access.ts`. Before adding a page to `OPEN_PAGES`, be sure it
  shows no photo, no address, no album link and nothing about when the house is
  empty.
- `/sign/…` shows an album link, so it must stay locked.
- **Never write the family link or its key** in code, docs, commits, PR text,
  issues or logs. The owner has it. Give a new one in chat only, and only when
  asked (`scripts/new-family-link.mjs`; it can't be recovered, only replaced).
- Private details go through `mayRevealPrivate()`, `mayRevealAddress()` and
  `mayRevealAlbum()` with `Astro.locals.unlocked`. Don't re-derive the check.
- `ACCESS_MODE` is `"family-link"`. `"public"` turns the lock off. **Never** set
  `"gated"` unless another gate (e.g. Cloudflare Access) is already in front of
  the site: it shows private addresses to everyone.
- Every page is `noindex` and there's no sitemap, on purpose. Keep it that way.
- After changing any of this, test the real Worker (`npm run preview`), not just
  `npm run dev`, which unlocks everything.

### 2. Privacy

`README.md` → "What never goes on the site" has the rules. In short: addresses
only in `fullAddress` with `locationPrivate: true`; no personal phone or email;
"who's coming" is a number (`comingCount`), never names; no minors' last names,
birthdates or schools; no health or financial data; `mapUrl` for public venues
only. The same goes for commits, branch names and PR text. Treat the repository
as public: it was until at least late December 2026, so its history has been seen.

Real photos go in **only** through `scripts/add-photos.mjs`. It strips hidden
data and refuses to run while the repository is public. Files elsewhere in
`public/` open for anyone.

### 3. Non-developers edit this repo

`consts.ts` and the event files are edited by people who aren't developers. Keep
the comments, keep site-wide values in `consts.ts`, keep most fields optional.
Sign-up links, deadlines and potluck lists live in the event file, and every
page reads them from there.

## Invitation pages

- An event's `inviteUrl` page is what the homepage opens until the event is
  over, so it's the page guests and the owner actually see. Afterwards the card
  opens the event page.
- Text sits in the `.astro` markup. The RSVP link, deadline, potluck list and
  head count come from the event file.
- Once the event is past, an invitation turns into a thank-you by itself.
- New invitations: copy one, keep `prerender = false` and `BaseHead`, set
  `inviteUrl`, and put a sign-up button near the top as well as at the bottom.

## New Year's Eve

- `tv.astro`: `BALL_DROPS` and `TONIGHT` sit at the top. Give an item a `time` and
  the screen counts down to it. Its script is old-style JavaScript on purpose
  (TVs have old browsers), and `/now.json` corrects a wrong clock.
- `trivia.astro`: every answer must be a fact from an event page. The questions
  show to family any time and to everyone only during the party.
- `kids-sheet.astro`: the eight questions in `kid-questions.ts` are permanent, so
  answers can be compared year to year. Filled-in answers go on a locked page,
  never on the sheet's page.
- Next year: copy `nye-2026.astro` and the `nye-2026/` folder, and change the
  event name in each.

## Pictures

The owner wants pictures to move wherever they can.

- Every hero SVG in `public/` carries its own CSS animation in a `<style>` at the
  top. Use CSS keyframes, not SMIL or scripts (scripts don't run in `<img>`).
  Wrap an element that already has a `transform` attribute in a `<g class>` and
  animate the wrapper. Hidden extras (falling petals, extra snow) start at
  `opacity: 0`, so the still frame is the original drawing.
- After adding or changing a `*-hero.svg` (1200 × 630), run
  `node scripts/render-share-images.mjs <name>` and commit the PNG (link previews
  can't show SVGs) and the small WebP (homepage). `tests/content.test.ts` checks
  that they exist.
- The 40th's river is `public/michaels-40th-river.avif` plus a `.webp` for older
  phones, made by `node scripts/render-river.mjs` from the hero SVG and
  `scripts/river-characters.mjs`. Change those, then re-run it.
- Always honor `prefers-reduced-motion`: each SVG and page turns its animation
  off, and `HeroImage.astro` swaps in the still PNG.

## Movie Library

- `/library/` and `/library/pick/` need the family link, and so does the data in
  `public/data/library/`.
- **It must stay ambiguous.** Never name the media-server software, say which
  server has a title, or say what the owner owns. No ownership wording, no server
  filters.
- **Never hand-edit the data or copy a raw export into `public/`.** A GitHub job
  refreshes it every Sunday (`library-refresh.yml`). By hand:
  `node scripts/refresh-library.mjs <export-dir>`, with the export outside the
  repo. The build stops if the data isn't clean.
- **Never merge the `plex-catalog-data` branch or its pull requests**, or
  `claude/determined-curie-rl0qbm`. They hold real server names. The Sunday job
  closes the export's pull request by itself.
- "Watched" marks live in each visitor's `localStorage`
  (`src/scripts/watched.ts`). Don't change the storage key; that would erase them.

## Publishing

- **Only `main` publishes.** Cloudflare builds every pushed branch, and until
  December 2026 it also *published* every branch, so unmerged work went live and
  merged work vanished. `scripts/guard-deploy.mjs` (run by wrangler, see
  `wrangler.json`) now stops any other branch. Don't remove it.
- A red Cloudflare check on a pull request is that guard, until the owner sets
  the preview command (README → "How a change goes live"). `/version.txt` says
  which commit is live.
- Branches made before the guard don't have it. Pushing one of those can still
  replace the live site, so merge `main` into it first.
- **Open PRs against `main`**, never stacked on another branch.
- **Old PRs can undo merged work.** Before merging one, compare it with current
  `main`: `git diff origin/main origin/<branch> --stat`.
- Before starting, `git fetch` and check for open PRs that touch the same files.

## Working notes from past sessions

- **The owner works from a phone.** Requests are short and often come as a
  screenshot. Transcribe what's shown; don't invent anything that isn't in it,
  and say what you couldn't read.
- **Form responses → event page:** dishes and counts, never names. Potluck dishes
  go in the event's `potluck` field.
- **Past events stay on the site.** Hiding them with `draft: true` was tried and
  reverted at the owner's request (December 2026). Use `draft` only when asked to
  hide a specific event.
- **No placeholders in shipped content.** Ask for the missing detail or leave it
  out.
- **Don't invent details** (who's bringing what, times, addresses, logistics). If
  you add a suggestion of your own, say so.
- **Put sign-up buttons near the top** as well as at the bottom. Guests didn't
  scroll to find them.
- **Michael's 40th sign-ups go through Tally only** (`rsvpUrl` in
  `michaels-40th-birthday-trip.md`). The old Google Form is retired: never link it
  again or bring it back from git history. The Tally form links to
  `/events/michaels-40th-birthday-trip/`, so that address must keep working.
- **Checking Tally or Google Sheets for sign-ups:** read only the column you need,
  never the names.

Waiting on the owner (delete each line once it's done):

- The older son's 8th birthday page needs his first name, the date and a theme.
- `albumUrl` in `nye-2026.md`, for the photo sign.
- A photo of the boys' New Year's Eve sheets, to start their locked page.
- Favorite photos of past events.

## Project skills

In `.claude/skills/`:

- `update-event`: add or update an event, including from a screenshot of form
  responses.
- `add-photos`: put photos the owner sends on an event.
- `refresh-library-data`: update the Movie Library by hand.
- `ship-to-main`: check, commit, push and open a PR; explain what's live.

## Session tips (cloud container)

- During `npm run check`, proxy 403s for `sparrow.cloudflare.com` and
  `telemetry.astro.build` are telemetry only. The `SESSION` binding warning is
  harmless too: the site doesn't use sessions.
- Restart `npm run dev` after changing `astro.config.mjs` or the fold plugin, and
  bump `FOLD_VERSION` when the plugin's output changes.
- An `is:inline` script inside a JSX expression doesn't run. Put it at the top
  level of the page.

## Git workflow

Small commits with clear messages. Feature work lands on `main` via PR. Run
`npm run check` before finishing. Tabs for indentation; TypeScript is strict.
