# The Petrillo Family — Events Website

A simple, warm, mobile-first site for sharing **upcoming and past family events**
with friends and relatives. No accounts, no app, no learning curve — open the
link and you immediately see what's happening, when, and roughly where.

Built with [Astro](https://astro.build) as a static site and deployed on
Cloudflare Workers.

## What's on the site

- **Upcoming Events** (soonest first) and **Past Events** (most recent first),
  each shown as a friendly card.
- A **live countdown** on the homepage to the next event.
- **Add-to-calendar** buttons on every upcoming event — a `.ics` download and a
  one-tap "Add to Google Calendar" link.
- A **subscribable calendar feed** at `/calendar.ics` — relatives subscribe once
  and every new event appears in their own calendar automatically.
- A **footer info strip** with how to RSVP, a privacy note, and a contact path.
- A **print-friendly** layout on each event page.

---

## Adding or editing an event

Each event is a single Markdown file in **`src/content/events/`**. Copy an
existing file, rename it (the file name becomes the URL), and edit the
frontmatter at the top. Only `title`, `description`, and `pubDate` are required —
everything else is optional and the card adjusts automatically.

```markdown
---
title: "Summer BBQ"
description: "A casual afternoon in the park — burgers, games, and cousins."
type: "gathering"          # birthday | holiday | wedding | reunion | gathering | memorial | celebration
pubDate: 2026-07-22        # when you posted it (always write dates as YYYY-MM-DD)
eventDate: 2026-08-15      # the day it happens (omit or set tbd: true if undecided)
endDate: 2026-08-15        # optional — only for multi-day events
startTime: "12:00 PM"      # optional — omit for an all-day event (time in SITE_TIMEZONE)
endTime: "4:00 PM"         # optional — calendars assume 2 hours without it
locationName: "Riverside Park Pavilion"
locationCity: "Springfield, IL"
locationPrivate: false     # true = a private home (see PII rules below)
mapUrl: "https://maps.google.com/?q=..."   # OK for PUBLIC venues only
host: "the Maria & Tony side"
rsvpUrl: "https://forms.gle/your-form"      # optional; falls back to the contact path
rsvpNote: "Let us know by Aug 1."           # optional
comingCount: 14            # optional — a NUMBER ONLY, never a guest list
heroImage: "/event-placeholder.svg"         # optional
heroAnimation: "/summer-bbq.gif"           # optional — a moving version of the hero (card + event page)
inviteUrl: "/summer-bbq-invite/"            # optional — a custom invitation page the card opens
details:                   # optional bullet list of "what to know"
  - "Kid-friendly!"
  - "Parking behind the pavilion."
gallery:                   # optional; encouraged for past events (shown gated)
  - { src: "/photos/bbq-1.jpg", alt: "Cousins at the grill" }
recap: "What a day — see you next year!"     # optional; for past events
tbd: false                 # true forces "Date TBD"
draft: false               # true hides the event without deleting it
---

Write the full description here in Markdown — itinerary tables, highlights,
whatever you like. This body shows on the event's own page.
```

**Upcoming vs. Past is automatic.** Events are sorted by `eventDate` (or `endDate`
for multi-day events). Anything today or later is Upcoming; anything in the past
moves to Past. Undated / `tbd` events stay in Upcoming and read "Date TBD".
The homepage and event pages are rendered on each visit, so an event moves to
Past at midnight in `SITE_TIMEZONE` (set in `src/consts.ts`) — no redeploy needed.

**Times and time zones.** `startTime` / `endTime` are read as local time in
`SITE_TIMEZONE`. Calendar files and Google Calendar links convert them, so a
4:00 PM Pacific party shows as 7:00 PM for a relative in New York.

**Dates:** write them as `YYYY-MM-DD` (e.g. `2026-12-31`). Other formats such as
`"Dec 31 2026"` can shift by a day depending on where the site is built.

**Drafts:** `draft: true` hides an event everywhere — homepage, its own page
(404), its `.ics` file, the calendar feed, and RSS.

### Site-wide settings

Names, the organizer/contact link, RSVP wording, the privacy note, and the
access mode all live in **`src/consts.ts`** — edit them there in one place.

---

## Public vs. gated mode

The site can run two ways. The choice is a single line in `src/consts.ts`:

```ts
export const ACCESS_MODE: "public" | "gated" = "public";
```

- **`"public"` (default, shipped):** anyone with the link can view. Private home
  addresses, exact map pins, and photo galleries stay **hidden**. Cards for
  private-home events show only the city plus the note _"you'll get the full
  address after you RSVP."_
- **`"gated"`:** full street addresses (`fullAddress`), private-home map links,
  and photo galleries are **revealed**.

> ⚠️ **Only switch to `"gated"` after you have actually put a gate in front of
> the site**, or you'll expose private info on the open web. To add a gate on
> Cloudflare, the simplest option is [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/)
> (email-based, or a shared PIN) in front of the Worker — no code changes
> needed. Once the gate is live, set `ACCESS_MODE = "gated"` and redeploy.

Switching modes changes only what's rendered, so it's easy to flip later.

---

## The calendar feed (ICS)

Everything is generated automatically from your event files — you never hand-edit
an `.ics`.

- **Per-event file:** `/events/<event-id>.ics` (the "Add to calendar (.ics)"
  button). Generated by `src/pages/events/[slug].ics.ts`.
- **Subscribable feed:** `/calendar.ics` — all events in one calendar. Generated
  by `src/pages/calendar.ics.ts`. Relatives subscribe **once** and new events
  appear automatically. To subscribe, use the site URL with `webcal://`, e.g.
  `webcal://your-site.example.com/calendar.ics`, in Google/Apple Calendar → "Add
  from URL".
- **Google Calendar link:** built on the fly per event ("Add to Google Calendar"
  button).

The generation logic lives in `src/lib/events.ts` (dates, times, line-folding
per RFC 5545, Google links). The feed carries **only** the PII-scrubbed info
shown on the page — never a private street address.

---

## Link previews (the image shown when you paste a URL in a chat)

When you paste a page URL into iMessage, WhatsApp, Slack, Discord, Facebook, X,
etc., those apps fetch the page and show a preview card with a title, description,
and image. This site already emits the tags for that (`src/components/BaseHead.astro`).
Two things make the image actually appear:

1. **Pages render on each visit**, so the preview links (`og:image`, `og:url`,
   canonical) are built from whatever host served the page — nothing to configure.
   Still set `site:` in `astro.config.mjs` to your real domain for tidiness; it's
   only used for build-time output.
2. **Use a PNG/JPG image, not an SVG.** Preview scrapers don't render SVG. The
   bundled preview card `public/event-preview.png` (1200×630) is used by default,
   and any event whose `heroImage` is an `.svg` automatically falls back to it for
   the preview. To give an event its own preview image, set `heroImage` to a
   **`.png` or `.jpg`** (ideally ~1200×630).

**Moving pictures.** The hero SVGs in `public/` animate on their own (a short
`<style>` block at the top of each one), on the homepage cards, the event pages
and the invitations alike. If an event has an animated GIF of its hero (like the
40th's lazy river), set `heroAnimation` to it so the card and event page play it
too. Anyone whose phone is set to "reduce motion" sees the still picture instead,
and link previews always use the still PNG.

Note: in **gated** mode the preview scraper can't get past the access gate, so
private links won't show a preview — that's expected.

Every page carries `<meta name="robots" content="noindex, nofollow">`, which keeps
it out of Google and other search engines without affecting chat previews. There
is deliberately no sitemap.

After changing the domain or an image, use Facebook's
[Sharing Debugger](https://developers.facebook.com/tools/debug/) to re-scrape the
URL, since chat apps cache previews aggressively.

---

## PII rules (please follow these)

Include enough to understand and attend an event; strip anything that identifies
or exposes individuals on the open web.

**Omit or gate:**

- Full home/street addresses — use `locationCity` + `locationName`; put the exact
  address in `fullAddress` (revealed only in gated mode) and set
  `locationPrivate: true` for private homes.
- Personal phone numbers and personal emails — route responses through
  `rsvpUrl` (a form) or the shared `CONTACT_URL` alias in `src/consts.ts`.
- Last names of minors; children's schools, grades, or routines.
- Anyone's full date of birth ("80th" is fine; "born 03/14/1945" is not). Watch
  for combinations: a full name, a milestone age, and a dated "birthday dinner"
  together give away a birth date just as well.
- Full names in URLs — the file name becomes the URL, so name files after the
  event ("michaels-40th-birthday-trip"), not the person's full name.
- Placeholder text — remove any `[PLACEHOLDER …]` notes before publishing.
- Financial/account info (a gift-registry **link** is fine).
- Health, medical, or other sensitive context.
- Photo metadata — **strip EXIF** from images before adding them to
  `public/` (most phones can "remove location" when sharing; or use a tool like
  `exiftool -all= photo.jpg`).

**"Who's coming"** may be shown as a **number only** (`comingCount`) — never a
named guest list.

---

## Running locally

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # production build to ./dist/
npm run deploy   # build + deploy to Cloudflare Workers
```

## Project layout

```
src/
  consts.ts               # site title, organizer, RSVP/contact, ACCESS_MODE, event types
  content.config.ts       # the event data model (frontmatter schema)
  content/events/*.md     # one Markdown file per event  ← add events here
  lib/events.ts           # sorting, PII gating, and .ics / Google Calendar helpers
  components/             # cards, countdown, calendar buttons, footer strip, etc.
  layouts/EventPost.astro # single-event page (with print styles)
  pages/
    index.astro           # homepage: countdown + Upcoming + Past
    events/[...slug].astro # an event's own page
    events/[slug].ics.ts   # per-event .ics download
    calendar.ics.ts        # subscribable feed
    rss.xml.js             # human-readable content feed
public/                   # images and fonts (put event photos here)
```

## Credit

Theme based on the Astro blog starter, itself based on
[Bear Blog](https://github.com/HermanMartinus/bearblog/). Uses the
[Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/) font for
readability.
