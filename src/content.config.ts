import { glob } from "astro/loaders";
import { defineCollection } from "astro:content";
import { z } from "astro/zod";

// Each Markdown file in src/content/events/ is one event.
// The frontmatter below is the full event data model. Only `title`,
// `description`, and `pubDate` are required — everything else is optional and
// degrades gracefully when omitted. See README.md for a field-by-field guide.
// A misspelled field name stops the build (`.strict()`), so a typo can't
// quietly hide something.
const events = defineCollection({
	loader: glob({ base: "./src/content/events", pattern: "**/*.{md,mdx}" }),
	schema: z.object({
		// --- Required ---
		title: z.string(),
		// Short description: 1–3 sentences on what the event is and what to expect.
		description: z.string(),
		// When this post was written/published (used as a fallback sort key).
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),

		// --- When ---
		// The day the event happens. Omit (or set tbd: true) if the date is
		// not yet decided — the card will read "Date TBD".
		eventDate: z.coerce.date().optional(),
		// Optional last day for multi-day events (e.g. a trip).
		endDate: z.coerce.date().optional(),
		// Human-readable start time, e.g. "6:00 PM". Omit for an all-day event.
		startTime: z.string().optional(),
		// Optional human-readable end time, e.g. "10:00 PM". Used for calendar
		// entries; without it, calendars assume the event runs 2 hours.
		endTime: z.string().optional(),
		// Force "Date TBD" even if no date is set.
		tbd: z.boolean().default(false),
		// Last day to RSVP, e.g. 2027-03-01. Shown next to the RSVP button, on the
		// invitation and on the homepage, so change it here and nowhere else.
		rsvpBy: z.coerce.date().optional(),

		// --- Type ---
		type: z
			.enum([
				"birthday",
				"holiday",
				"wedding",
				"reunion",
				"gathering",
				"memorial",
				"celebration",
			])
			.default("gathering"),

		// --- Where (PII-aware — see README) ---
		// Venue name (public venues) or a general area. Shown to everyone.
		locationName: z.string().optional(),
		// City / neighborhood only, e.g. "Las Vegas, NV". Shown to everyone.
		locationCity: z.string().optional(),
		// Set true when the event is at a private home. The exact address and map
		// link then show only to people who have the family link.
		locationPrivate: z.boolean().default(false),
		// Map / directions link.
		mapUrl: z.string().url().optional(),
		// Full street address. For a private home, always set locationPrivate too.
		fullAddress: z.string().optional(),

		// --- Who / how to respond ---
		// First name or family branch only, e.g. "the Maria & Tony side".
		host: z.string().optional(),
		// RSVP form/link. If omitted, a "let [organizer] know" prompt is shown.
		rsvpUrl: z.string().url().optional(),
		// Words on the RSVP button, e.g. "Sign up for the trip". Default: "RSVP".
		rsvpLabel: z.string().optional(),
		rsvpNote: z.string().optional(),
		// Optional "who's coming" — a NUMBER ONLY, never a named guest list.
		comingCount: z.number().int().nonnegative().optional(),
		// Live head count from a Tally sign-up form. `form` is the last part of the
		// form's link; `groups` are words to look for in the "which parts?" answer.
		// Shows totals only, never names, and only once `showAfter` households have
		// signed up. See README.md → "Live head count".
		signUps: z
			.object({
				form: z.string(),
				groups: z.array(z.string()).min(1),
				showAfter: z.number().int().default(5),
			})
			.optional(),

		// Potluck sign-ups by course: dishes only, never who's bringing them.
		// Shown on the event page and its invitation, e.g.
		//   potluck:
		//     Appetizers: ["Mini quiche", "Buffalo chicken dip"]
		potluck: z.record(z.array(z.string())).optional(),
		// What's still missing, e.g. "another dessert and kid-friendly drinks".
		potluckNeeded: z.string().optional(),

		// --- Details / what to know (dress code, parking, kid-friendly, etc.) ---
		details: z.array(z.string()).default([]),

		// --- Photos ---
		// Real photos don't go here: add them with scripts/add-photos.mjs and they
		// show up on the event by themselves.
		heroImage: z.string().optional(),
		// Optional moving version of the hero (e.g. an animation made from it),
		// shown on the event page in place of heroImage. People who turn off
		// motion on their phone still see heroImage.
		heroAnimation: z.string().optional(),
		// One-line recap for past events.
		recap: z.string().optional(),
		// Link to an external shared photo album (e.g. a Google Photos link).
		// Shown as a button to people who have the family link.
		albumUrl: z.string().url().optional(),
		// Big numbers for the year-in-review page, e.g.
		//   stats:
		//     - { number: "19", label: "nights in Japan" }
		stats: z
			.array(z.object({ number: z.coerce.string(), label: z.string() }))
			.default([]),

		// --- Pages and links ---
		// Optional link to a custom invitation page for this event (e.g.
		// "/nye-2026/"). When set, the event's card on the homepage opens that
		// page, and the event's own page shows a button to it. An event with an
		// invitation opens without the family link, so guests can see it.
		inviteUrl: z.string().optional(),
		// Let people open this event's page without the family link, so you can
		// invite friends to it. Its Share button then sends a link to just this
		// page. Photos and home addresses still need the family link.
		shareable: z.boolean().default(false),
		// Extra buttons for whoever is hosting (TV countdown, signs to print).
		// Only people with the family link see them.
		hostLinks: z
			.array(z.object({ label: z.string(), url: z.string() }))
			.default([]),
		// Fold a long write-up: each "## Heading" and each day ("#### Tue, Jun 15")
		// opens with a tap. See src/lib/fold-sections.mjs.
		foldSections: z.boolean().default(false),

		// Hide an event from the site without deleting it.
		draft: z.boolean().default(false),
	}).strict(),
});

export const collections = { events };
