# The Petrillo Family

The website at [petrillo.vip](https://petrillo.vip): what's coming up, what we
did, and the invitations to it. Every event is one text file. There are no
accounts and no database.

Most changes are easiest to ask Claude for, from your phone. This page explains
how the site works, and how to do things by hand.

- [How a change goes live](#how-a-change-goes-live)
- [The family link](#the-family-link)
- [Adding or editing an event](#adding-or-editing-an-event)
- [Photos](#photos)
- [Live head count](#live-head-count)
- [Special pages](#special-pages)
- [The Movie Library](#the-movie-library)
- [Calendars](#calendars)
- [Pictures](#pictures)
- [What never goes on the site](#what-never-goes-on-the-site)
- [Working on it yourself](#working-on-it-yourself)

## How a change goes live

1. The change is opened as a pull request.
2. GitHub checks it: the tests, a scan for anything private, and a full build.
   A red ✗ on **Check** means don't merge yet.
3. You merge it. Cloudflare publishes `main` to petrillo.vip a minute or two
   later.

Only `main` can publish. Work that isn't merged can't reach the live site, even
by accident (`scripts/guard-deploy.mjs` stops it). To see which version is live,
open [petrillo.vip/version.txt](https://petrillo.vip/version.txt).

**See a change on your phone before you merge it.** Set this up once: in
Cloudflare, open Workers & Pages → petrillo-blog-family → Settings → Build, and
set the **non-production branch deploy command** to
`npx wrangler versions upload`. Each pull request then gets its own preview
link. Until that's set, Cloudflare shows a red ✗ on every pull request. That's
only the guard refusing to publish it.

## The family link

The site is locked. The link you text to family has a secret key at the end
(`?k=…`). Opening it once unlocks that phone for a year. Everyone else sees a
page that says to ask for the link.

| | Anyone | With the family link |
| --- | :---: | :---: |
| Invitations, and the pages of those events | ✓ | ✓ |
| Events marked `shareable: true` | ✓ | ✓ |
| The homepage, other events, the year in review, the Movie Library | | ✓ |
| Photos, photo albums and home addresses | | ✓ |

- **Someone's phone is locked again** (a new phone, or a different browser):
  text them the link once more.
- **Sharing one page:** use its **Share** button. On a locked page the link it
  makes has the key in it. On an invitation it doesn't, so a guest only gets
  that page.
- **The link got out:** ask Claude for a new one, or run
  `node scripts/new-family-link.mjs`. The old link stops working as soon as the
  change is live. Add `--keep` to let both work for a while.
- **Keep your own copy of the link.** This project only has its fingerprint, so
  nobody can look the link up here, and it can only be replaced.
- **Turning the lock off:** set `ACCESS_MODE` to `"public"` in `src/consts.ts`.
  Every page then opens for anyone, album links included. Photos and home
  addresses stay hidden from everyone.

## Adding or editing an event

Each event is a file in **`src/content/events/`**. Copy one, rename it (the file
name becomes the web address) and change what's between the `---` lines. Only
`title`, `description` and `pubDate` are required. A misspelled field name stops
the build, so a typo can't quietly hide something.

```markdown
---
title: "Summer BBQ"
description: "A casual afternoon in the park: burgers, games, and cousins."
type: "gathering"          # birthday | holiday | wedding | reunion | gathering | memorial | celebration
pubDate: 2027-05-22        # when you posted it (always write dates as YYYY-MM-DD)

# When
eventDate: 2027-07-15      # leave it out, or set tbd: true, if it isn't decided
endDate: 2027-07-17        # only for events longer than a day
startTime: "12:00 PM"      # leave it out for all day
endTime: "4:00 PM"         # calendars assume 2 hours without it

# Where
locationName: "Riverside Park Pavilion"
locationCity: "Springfield, IL"
mapUrl: "https://maps.google.com/?q=..."
locationPrivate: false     # true for somebody's home
fullAddress: "..."         # at a home, only people with the family link see it

# RSVP
host: "the Maria & Tony side"
rsvpUrl: "https://forms.gle/your-form"   # without one, people are told to ask Michael
rsvpLabel: "Sign up"       # the words on the button (default: RSVP)
rsvpNote: "Tell us how many are coming."
rsvpBy: 2027-07-01         # the deadline; the site counts down to it
comingCount: 14            # a number only, never names
potluck:                   # dishes only, never who's bringing them
  Mains: ["Brisket"]
  Dessert: ["Rice Krispies treats"]
potluckNeeded: "a salad"

# What people see
details:                   # "What to know"
  - "Kid-friendly!"
  - "Parking behind the pavilion."
heroImage: "/summer-bbq-hero.svg"
heroAnimation: "/summer-bbq.avif"        # a moving version of the picture
inviteUrl: "/summer-bbq/"  # its own invitation page
shareable: true            # opens without the family link, so you can invite friends
hostLinks:                 # buttons only people with the family link see
  - { label: "Photo sign to print", url: "/sign/summer-bbq-2027/" }
foldSections: true         # for a long page: each day and topic opens with a tap

# Afterwards
recap: "Forty burgers and one very close tug-of-war."
albumUrl: "https://photos.app.goo.gl/..."
stats:                     # big numbers for the year in review
  - { number: "40", label: "burgers" }

draft: false               # true hides the event everywhere
---

Write the rest here: the plan, a table, whatever helps.
```

- **Upcoming or past is worked out for you.** An event moves to the past at
  midnight in San Diego after its last day. Nothing needs publishing for that.
- **Times are San Diego times.** Calendars convert them, so a 4 PM party shows
  as 7 PM for a relative in New York.
- **Names, the contact address and event types** are in `src/consts.ts`.
- **An invitation page** is a hand-made page in `src/pages/`, like
  `nye-2026.astro`. The homepage opens it instead of the event page until the
  event is over. The RSVP link, the deadline and the potluck list come from the
  event file, so you only change them there.

## Photos

Send them to Claude with the event's name. Or do it yourself:

```bash
node scripts/add-photos.mjs japan-june-2026 "torii.jpg=Walking through the red gates" "fuji.jpg=Mt. Fuji from the boat"
```

After each `=` comes what's in the picture, for people who can't see it. No last
names, please.

The script turns each photo the right way up, shrinks it, and removes its hidden
data (where and when it was taken). The photos then show up on the event, the
homepage and the year in review, for people with the family link only.

It refuses to run while the GitHub repository is public, because anyone could
see the photos there. Don't put photos in `public/` by hand: outside
`public/photos/`, they open without the family link.

## Live head count

The 40th trip page can show how many people have signed up for each part of the
trip. It reads the totals from the Tally form. Names never reach the site, and
nothing shows until 5 households are in.

To turn it on:

1. In [Tally](https://tally.so), open Settings → API keys and create a key. It's
   shown only once.
2. In Cloudflare, open Workers & Pages → petrillo-blog-family → Settings →
   Variables and Secrets, and add a **secret** named `TALLY_API_KEY` with that
   key as its value.

If the key is missing or Tally doesn't answer, the page simply leaves the count
out. To use it for another event, copy the `signUps` lines from
`michaels-40th-birthday-trip.md`.

## Special pages

| Page | What it's for | Opens for |
| --- | --- | --- |
| `/nye-2026/` | New Year's Eve invitation | Anyone |
| `/nye-2026/tv/` | Countdown for the TV. Press a key for full screen and a rehearsal. | Anyone |
| `/nye-2026/trivia/` | Ten questions about our year, for the big screen | Family; everyone during the party |
| `/sign/nye-2026/` | Sign with a QR code, so guests can add photos to a shared album. Works for any event with an `albumUrl`. | Family |
| `/kids-sheet/` | Eight questions for the kids to answer every New Year's Eve. Never reword them, so the answers can be compared. | Anyone |
| `/michaels-40th/` | The 40th's invitation | Anyone |
| `/2026/` | The year in review. It builds itself from that year's events, and so will `/2027/`. | Family |
| `/library/pick/` | Movie night: three movies, and the room votes | Family |
| `/subscribe/` | How to get every event in your own calendar | Family |

## The Movie Library

`/library/` lists the movies, shows and music. It updates itself every Sunday: a
computer at home exports the list, and a GitHub job takes out the server names,
checks that none are left, and publishes the rest
(`.github/workflows/library-refresh.yml`). If anything looks wrong, it changes
nothing and GitHub emails you.

It never says which server has a title. "Watched" marks are saved only on the
phone that made them.

## Calendars

- **One event:** every upcoming event has buttons for Google Calendar and for a
  calendar file.
- **All of them:** relatives open `/subscribe/` once, and new events show up in
  their own calendar. That calendar address has the family key in it. Anyone who
  subscribed before the lock should do it again there: the old address now lists
  only the events that are open to everyone.

Both are made from the event files. Never edit a calendar file by hand.

## Pictures

Each event's drawing is an SVG file in `public/` named `<event>-hero.svg`, and
it moves on its own. After adding or changing one, run:

```bash
node scripts/render-share-images.mjs <event>
```

That makes the still picture chat apps show under a link, and the small one on
the homepage. The river on the 40th's page is made by
`node scripts/render-river.mjs`. Anyone whose phone is set to reduce motion sees
still pictures everywhere.

Chat apps keep their own copy of a link's picture, so an old one can stick
around for a while after a change.

## What never goes on the site

GitHub scans every change for most of these (`npm run check:privacy`). The rest
is up to whoever is writing.

- **Home addresses**, except in `fullAddress` with `locationPrivate: true`.
  Everywhere else, write "at our place".
- **Personal phone numbers and email addresses.** Use a form, or the shared
  address in `src/consts.ts`.
- **Who's coming.** Show a number, never names.
- **Kids' last names, schools and routines, and anyone's full birth date.** A
  full name, a milestone age and a dated "birthday dinner" together give one
  away just as well.
- **Full names in file names**, because those become web addresses.
- **Health or money matters.** A link to a gift registry is fine.
- **Notes to yourself**, like "[PLACEHOLDER]".
- **The family link**, passwords and API keys.

## Working on it yourself

You need [Node](https://nodejs.org) 22.18 or newer.

```bash
npm install
npm run dev      # the site at http://localhost:4321, unlocked
npm run check    # everything GitHub checks, before you push
```

Add `?guest` to an address on your computer to see what someone without the
family link sees.

```
src/
  content/events/     one file per event  ← add events here
  consts.ts           names, contact address, the lock's on/off switch
  content.config.ts   every field an event can have
  pages/              the homepage, invitations and special pages
  layouts/            the event page
  components/         the pieces pages are made of
  lib/                dates, calendars, the family link, the head count…
  data/               the family link's fingerprint, the list of photos
public/               drawings, fonts, photos and the movie list
scripts/              the tools mentioned above
tests/                checks that run on every change (npm test)
```

Built with [Astro](https://astro.build), and hosted on Cloudflare Workers. The
theme started from the Astro blog starter, itself based on
[Bear Blog](https://github.com/HermanMartinus/bearblog/). Fonts: [Atkinson
Hyperlegible](https://www.brailleinstitute.org/freefont/), Fredoka and Nunito.
