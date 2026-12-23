# CLAUDE.md

Guidance for AI assistants working in this repository.

## What this is

A small, warm, mobile-first **family events website** for the Petrillo family —
upcoming and past gatherings shown as cards, with add-to-calendar buttons, a
countdown, and a subscribable calendar feed. No accounts, no database: every
event is a Markdown (`.md` / `.mdx`) file. Built with **Astro** (MDX integration)
and deployed on **Cloudflare Workers** via the `@astrojs/cloudflare` adapter.
The HTML pages and RSS render on demand in the Worker (`prerender = false`); the
`.ics` files are prerendered at build time.

`README.md` is the human-facing guide and is authoritative for editorial
workflow; this file focuses on what an AI assistant needs to work safely and
correctly.

## Commands

```bash
npm install
npm run dev      # dev server at http://localhost:4321
npm run build    # static build to ./dist/
npm run check    # astro build && tsc && wrangler deploy --dry-run  ← run before finishing
npm run deploy   # build + deploy to Cloudflare Workers (do NOT run unless asked)
npm run preview  # build, then serve the Worker locally via wrangler
```

There is no test suite and no separate linter. `npm run check` (typecheck +
build + deploy dry-run) is the closest thing to CI — prefer it as the gate
before you consider a change done. Requires **Node ≥ 22**.

## Architecture

Content is the source of truth. Each event is one Markdown file in
`src/content/events/`; the file name becomes the URL slug. Everything else
derives from those files at build time.

```
src/
  consts.ts               # site title, organizer, RSVP/contact, ACCESS_MODE, EVENT_TYPES
  content.config.ts       # Zod schema = the full event data model (frontmatter)
  content/events/*.md     # one file per event  ← this is where events live
  lib/events.ts           # sorting, PII gating, and .ics / Google Calendar generation
  components/              # EventCard, HeroImage, Countdown, CalendarButtons, EventWhen,
                          #   EventLocation, RsvpButton, TypeTag, Header/HeaderLink,
                          #   Footer, FormattedDate, BaseHead (all scoped-CSS .astro)
  layouts/EventPost.astro # single-event page (includes print styles)
  pages/
    index.astro           # homepage: countdown + Upcoming + Past sections
    nye-2026.astro         # hand-built invitation pages (see "Invitation pages")
    michaels-40th.astro
    events/[...slug].astro # renders one event's page
    events/[slug].ics.ts   # per-event .ics download endpoint
    calendar.ics.ts        # subscribable /calendar.ics feed
    rss.xml.js             # human-readable RSS feed
  styles/global.css        # global styles + CSS custom properties (--accent, --gray-*)
public/                   # images and fonts; event photos go here
```

Key flows:
- **Upcoming vs. Past is computed, never set by hand.** `getSortedEvents()` /
  `isPastEvent()` in `src/lib/events.ts` split events by `endDate ?? eventDate`
  vs. today, where "today" is the calendar date in `SITE_TIMEZONE` (`consts.ts`).
  `index.astro` and `events/[...slug].astro` render per request so this stays
  current without a redeploy — don't switch them back to prerendering. Undated
  / `tbd` events stay in Upcoming and render "Date TBD". Don't add a status field.
- **Times are wall-clock in `SITE_TIMEZONE`.** Frontmatter dates are midnight
  UTC of the calendar day (write them `YYYY-MM-DD`). `eventStartInstant()` and the
  `.ics` / Google output convert `startTime`/`endTime` to exact UTC instants;
  format dates with `timeZone: "UTC"` so the day never shifts.
- **Calendar output is generated** from event frontmatter — never hand-edit
  `.ics`. All the date/time parsing, RFC 5545 line-folding, and Google Calendar
  link building lives in `src/lib/events.ts`.
- **`draft: true`** hides an event everywhere (list, its page → 404, its .ics,
  the feed, RSS). Look events up with `getPublishedEvents()` /
  `getPublishedEvent()`, never raw `getCollection("events")`, or drafts leak.

## Invitation pages

Some events have a standalone, self-styled invitation page in `src/pages/`
(`/nye-2026/`, `/michaels-40th/`). The event's `inviteUrl` points at it, and then
**the homepage card opens the invitation, not the event page** (`eventLink()` in
`src/lib/events.ts`), so that's the page guests and the owner actually see.

- Text is written directly in the `.astro` markup; constants (title, RSVP link,
  palette) sit at the top of the frontmatter. Keep them `prerender = false` and
  using `BaseHead` (link previews + `noindex`).
- The 40th invite reads its sign-up link from the event's `rsvpUrl` via
  `getPublishedEvent()`; the NYE invite hard-codes `RSVP_URL`. Change the link in
  the right place, and prefer the 40th's pattern for new invites.
- Guest-facing updates (dishes, sign-up links, times) usually belong on **both**
  the event `.md` and the invitation page. Check for an `inviteUrl` before
  deciding a change is done.
- Same PII rules: no street address ("at our place"), no guest names.

## Two conventions that must not be broken

### 1. The PII / privacy model

This is the most important thing in the repo. The site is designed to be safe on
the open web. Before adding or editing event content, follow the rules in
`README.md` → "PII rules". In short:

- Full street addresses go in `fullAddress` with `locationPrivate: true`; public
  cards show only `locationName` + `locationCity`. `mapUrl` is for **public
  venues only**.
- Route responses through `rsvpUrl` (a form) or the shared `CONTACT_URL` alias in
  `consts.ts` — **never** a personal phone number or personal email.
- "Who's coming" is a **number only** (`comingCount`) — never a named guest list.
- No minors' last names, birthdates, schools; no health/financial data; strip
  EXIF from photos before putting them in `public/`.
- Two photo mechanisms with **different visibility**: an in-repo `gallery` is
  gated (shown only via `mayRevealGallery()` in gated mode), whereas `albumUrl`
  is a link to an external shared album (e.g. Google Photos) rendered as a
  public button near the top of the event — anyone with the site link can open
  it. Only use `albumUrl` for albums you're happy to share that widely.

`ACCESS_MODE` in `src/consts.ts` (`"public"` | `"gated"`) is the switch that
gates `fullAddress`, private-home `mapUrl`, and photo galleries. The gating logic
is `mayRevealAddress()` / `mayRevealGallery()` in `src/lib/events.ts` — reuse
those helpers; don't re-derive the check inline. **Never** set `ACCESS_MODE` to
`"gated"` unless an actual access gate (e.g. Cloudflare Access) is already in
front of the site — doing so on an open URL leaks private info.

### 2. Non-developers edit this repo

`src/consts.ts` and the event Markdown files are meant to be edited by people who
aren't developers. Keep them approachable: preserve the explanatory comments,
keep site-wide values (title, organizer, RSVP wording, event types) centralized
in `consts.ts` rather than scattering literals through components, and keep the
event schema forgiving (most fields optional, degrade gracefully when omitted).

## Adding or editing an event

Copy an existing file in `src/content/events/`, rename it, edit the frontmatter.
Only `title`, `description`, and `pubDate` are required; the authoritative field
list is the Zod schema in `src/content.config.ts`, with a worked example in
`README.md`. `type` must be one of the keys in `EVENT_TYPES` (`consts.ts`). The
Markdown body below the frontmatter becomes the event's page (tables, headings,
etc. are fine).

## Other notes

- **Absolute URLs come from the live request.** `BaseHead.astro` builds
  canonical / `og:url` / `og:image` from `Astro.url`, which is only the real host
  on on-demand pages — keep HTML pages `prerender = false`. `site:` in
  `astro.config.mjs` is still the `https://example.com` placeholder. Link-preview
  scrapers don't render SVG, so social images must be PNG/JPG — `BaseHead.astro`
  uses the SVG hero's PNG twin (`public/<name>-hero.png`, 1200 × 630) and
  falls back to `public/event-preview.png` if there isn't one. After adding or
  changing a `*-hero.svg`, run `node scripts/render-share-images.mjs <name>`
  and commit the PNG, or that page's link preview is the generic one.
- **The 40th invite's river scene is an animated GIF** (`public/michaels-40th-river.gif`)
  generated from `public/michaels-40th-hero.svg` plus the extra Vegas/Zion
  characters in `scripts/river-characters.mjs` (animation only, not in the SVG).
  After changing either, run `node scripts/render-river-gif.mjs` (needs ffmpeg)
  and commit the new GIF.
- **Every page is `noindex`** (in `BaseHead.astro`) and there is no sitemap, on
  purpose: it's a family site. Don't add a sitemap or remove the tag.
- **The GitHub repo is public.** Anything committed — including content later
  removed from the site — stays readable in git history.
- Styling is plain scoped CSS in each `.astro` file plus `src/styles/global.css`;
  colors come from CSS custom properties (`--accent`, `--gray-*`). No CSS
  framework, no client JS framework — the only client-side script is the
  countdown timer in `Countdown.astro`.
- TypeScript is `astro/tsconfigs/strict` with `strictNullChecks`. Keep it typed.
- Indentation is tabs, matching existing files.

## Movie Library (`/library`)

An unlisted page for browsing the family movie/TV/music library (merged in #34).

- Files: `src/pages/library.astro` (page + its client script), `src/lib/library.ts`
  (types and helpers), `public/data/library/{index,titles}.json` (data),
  `scripts/anonymize-library-data.mjs` (anonymizer). The header has a
  "Movie Library" link (shown as "Movies" on phones).
- **It must stay ambiguous.** The page never names the media-server software,
  never says which server has a title, and never says what the site owner owns.
  The data is schema v2: no servers, no owner flag, just each title's `copies[]`.
  Don't add ownership wording, "in my collection" badges, or server filters back.
- **Never hand-edit or copy a raw export into `public/`.** To refresh the data,
  run `node scripts/anonymize-library-data.mjs <export-dir>` (see the
  `refresh-library-data` skill). The build fails (`assertAnonymized()`) if
  `index.json` lists servers or isn't schema v2, or if `public/data/plex/` exists.
- "Watched" marks live only in each visitor's browser (`localStorage`); nothing
  is sent or stored server-side. Keep it that way: there is no backend.
- Unlike the event pages, `/library` is prerendered at build time (it reads
  `index.json` then), so its canonical/og URLs use the `site:` placeholder.
- It's `noindex` like every page (there's no sitemap), but the header link is
  public, so treat everything on it as public.

## Working notes from past sessions

Lessons learned in earlier sessions. Keep these in mind; they reflect what the
owner actually wanted.

- **The owner works from a phone.** Requests are short and often come as a
  screenshot (e.g. a Google Forms response summary). Transcribe what's shown;
  don't invent anything that isn't in it, and say what you couldn't read.
- **Form responses → event page:** list items (dishes, counts) without names.
  The form doesn't show who said what, and the site is public anyway. Use
  `comingCount` only for a number you can actually read.
- **Past events stay on the site.** "Retiring" past events with `draft: true`
  was tried and reverted at the owner's request (Dec 2026). Past events belong
  in the Past section; only use `draft` when asked to hide a specific event.
- **No placeholders in shipped content.** Don't leave `[PLACEHOLDER]` bullets or
  notes-to-self in event pages; ask for the missing detail or leave it out.
- **Don't invent details** (who's bringing what, times, addresses, logistics).
  If you add your own suggestion (e.g. "still could use: dessert"), say so.
- **Put sign-up / RSVP buttons near the top** as well as at the bottom. Guests
  didn't scroll to find them; both invites and the 40th event page now have
  one at the top and one at the bottom.
- **Animate the images.** The owner wants pictures to move wherever they can,
  and the homepage hero to move just like the page its card links to. So:
  - An event with an animated hero (e.g. `/michaels-40th-river.gif`) sets
    `heroAnimation` in its `.md`; `HeroImage.astro` shows it on the homepage card
    and the event page, matching the invitation.
  - Every hero SVG in `public/` carries its own CSS animation in a `<style>` at
    the top (twinkle, drift, bob, bursts…), so it moves on cards, event pages and
    invites alike. Use CSS keyframes, not SMIL or scripts (scripts don't run in
    `<img>`). Wrap an element that already has a `transform` attribute in a
    `<g class>` and animate the wrapper (a CSS `transform` replaces the
    attribute). Hidden extras (falling petals, extra snow) start at
    `opacity: 0` so the still frame is the original drawing.
  - Inline SVG art on invitation pages (NYE sky, fireworks, bricks, the tile
    icons on both invites) is animated in each page's scoped `<style>`.
  - New heroes, icons or invitation art should get the same treatment.
  - Always honor `prefers-reduced-motion`: each SVG and page turns its
    animation off, and `HeroImage.astro` swaps in the still PNG twin (some
    browsers don't pass that setting into SVG-as-image). Link previews stay
    still: `render-share-images.mjs` freezes animation before screenshotting.
- **Michael's 40th sign-ups go through Tally only** (`https://tally.so/r/Dq1Rrb`,
  set as `rsvpUrl` in `michaels-40th-birthday-trip.md`; the invite page at
  `/michaels-40th/` reads it from there). The old Google Form for that trip is
  retired: never link it again or restore it from git history.

## Deploys and branches

- **Only `main` is deployed.** Cloudflare builds and deploys from `main`; there
  is no GitHub Actions workflow. Anything that exists only on a branch, even if
  it was once deployed by hand, **disappears on the next deploy of `main`**.
  If the owner says something "was removed" from the live site, first check
  whether it was ever merged into `main` (`git log origin/main -- <path>`).
- **Open PRs against `main`, not stacked on another feature branch.** A PR whose
  base is another branch stays open and unmerged after its base merges (this
  happened with #32).
- **Never merge `plex-catalog-data` or `claude/determined-curie-rl0qbm`.** They
  hold commits with real (un-anonymized) server names. The library content they
  had is already on `main` via #34. The session can't delete branches (the
  GitHub API returns 403); the owner deletes them in the GitHub UI.
- **Keep PII out of commits, branch names, commit messages and PR text** too:
  the repo is public (see "Other notes").
- **Stale PRs can undo merged work.** Open PR #40 (`claude/determined-dirac-4a9mbe`)
  has the same changes as merged #42, but its branch predates #41, so merging
  it would **delete `src/pages/michaels-40th.astro`** and change the trip's RSVP
  back. It should be closed without merging. Before merging any old PR, diff
  it against current `main` (`git diff origin/main origin/<branch> --stat`).
- Open PR #37 (`claude/optimistic-davinci-dtuaxn`) is still pending: NYE invite
  potluck list (`POTLUCK` array in `nye-2026.astro`) plus an `update-event`
  skill note. Check it before touching either file.
- Before starting work, `git fetch` and check for open PRs and unmerged
  branches that touch the same files, so a fix doesn't collide with pending
  work. (The Dec 2026 site cleanup sat unnoticed on a branch for days before
  it became #36.)

## Project skills

Repeatable workflows live in `.claude/skills/`:

- `update-event`: add or update an event page, including from a screenshot of
  form responses (potluck sign-ups, head counts).
- `refresh-library-data`: replace the Movie Library data with a new export,
  anonymized.
- `ship-to-main`: verify, commit, push and open a PR into `main`; explains that
  nothing is live until it's merged and `main` is deployed.

## Session tips (cloud container)

- A fresh container has no `node_modules`: run `npm install` before
  `npm run check`, or it fails with `astro: not found`.
- During `npm run check`, proxy 403s for `sparrow.cloudflare.com` and
  `telemetry.astro.build` are telemetry only; the check still passes.
- The `SESSION` binding warning from `@astrojs/cloudflare` is harmless: the site
  doesn't use sessions.

## Git workflow

Small commits with clear messages. `main` is the default branch; feature work
lands via PR. Run `npm run check` before finishing. Do not run `npm run deploy`
unless explicitly asked.
