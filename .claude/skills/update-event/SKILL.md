---
name: update-event
description: Add or update a family event page (src/content/events/*.md), including from a screenshot of form responses such as potluck sign-ups or head counts. Use when the owner asks to add an event, change an event's details, or "update the party with ..." something.
---

# Add or update an event

Events are Markdown files in `src/content/events/`. The file name is the URL
slug. The schema is `src/content.config.ts`; `README.md` has a worked example.

## 1. Find the event

- `ls src/content/events/` and `grep -il "<keyword>" src/content/events/*`.
- Names drift. A form titled "NYE 2027" is the party in `nye-2026.md` (Dec 31,
  2026). Match on date and content, not just the title.
- Some events also have a hand-built invitation page in `src/pages/` (e.g.
  `src/pages/nye-2026.astro`, linked by `inviteUrl`). **Until the event is over,
  the homepage opens that page, not the event page**, so that's what the owner
  sees. The RSVP link, deadline, potluck list and head count on it come from the
  event file. Its other text (times, activities) is in the page itself, so a
  change there usually belongs in both.

## 2. Make the change

New event: copy an existing file, rename it (no full names in the file name:
it becomes the web address), and edit the frontmatter. Only `title`,
`description` and `pubDate` are required. `type` must be a key of `EVENT_TYPES`
in `src/consts.ts`. Write dates as `YYYY-MM-DD`. A misspelled field name stops
the build.

- **Who may see it?** A new event is locked. If friends without the family link
  should be able to open it, give it an invitation page or `shareable: true`.
  Think twice for trips: an open page tells strangers when the house is empty.
- **Picture:** draw a moving `public/<name>-hero.svg` in the style of the others,
  then run `node scripts/render-share-images.mjs <name>`.
- **After the event:** a one-line `recap`, two or three `stats` for the year in
  review, the `albumUrl`, and photos (the `add-photos` skill). Use only what the
  owner tells you.

Existing event: edit only what was asked. Keep the tone warm and plain.

### From a form-response screenshot

- Transcribe exactly what's visible. If part of it is cut off (e.g. a chart's
  numbers), say so in your reply and leave it out. Don't guess.
- **No names.** List items, not who brought them.
- One response with several items ("Champagne; steak; Dino nuggets") can be
  split across categories. Keep hedges ("street corn or lumpia").
- Potluck dishes go in the event's `potluck` field, by course. The event page and
  the invitation both show it:

  ```yaml
  potluck:
    Appetizers: ["Mini quiche"]
    Mains: ["Brisket", "Lasagna"]
    Drinks: ["Champagne"]
  potluckNeeded: "another dessert"
  ```

- `potluckNeeded` is fine, but it's your suggestion: tell the owner so they can
  change it. Don't make up who is covering what.
- Use `comingCount` only for a total you can actually read.

## 3. Privacy check (must pass)

From README.md, "What never goes on the site" (`npm run check:privacy` catches
some of it, not all):

- Street addresses only in `fullAddress` with `locationPrivate: true`. Guests see
  `locationName` + `locationCity`. `mapUrl` only for public venues.
- RSVP goes through `rsvpUrl` (a form) or `CONTACT_URL`: no personal phone or email.
- "Who's coming" is a number (`comingCount`), never a list of names.
- No minors' last names, birthdates or schools; no health or financial details.
- Photos go in through `scripts/add-photos.mjs`, never by hand. `albumUrl` shows
  to people with the family link.
- Don't leave `[PLACEHOLDER]` text or notes-to-self in the page.
- Don't hide past events with `draft: true` unless asked for that specific event.

## 4. Ship it

Follow the `ship-to-main` skill: `npm install` (fresh container), then
`npm run check`, commit, push, and offer a PR into `main`.
