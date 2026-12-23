// Central site configuration.
// Non-developers can safely edit the values in this file — see README.md.

export const SITE_TITLE = "The Petrillo Family";
export const SITE_DESCRIPTION =
	"Upcoming and past gatherings for the Petrillo family, friends, and relatives.";

// The time zone event times are written in (e.g. startTime: "4:00 PM" means
// 4 PM here). Calendars convert it for relatives in other time zones, and the
// site uses it to decide when "today" starts. Uses IANA names, e.g.
// "America/New_York", "America/Chicago", "America/Los_Angeles".
export const SITE_TIMEZONE = "America/Los_Angeles";

// ---------------------------------------------------------------------------
// Who can see the site
// ---------------------------------------------------------------------------
// "family-link" – the site opens for people who have the family link (the one
//                 you text them). Invitations open for everyone. People with
//                 the link also see photos and home addresses.
// "public"      – no lock: every page opens for anyone. Private home addresses
//                 and photo galleries stay hidden. Use this to turn the lock off.
// "gated"       – some other lock is in front of the whole site (e.g. Cloudflare
//                 Access), so everything is shown to whoever gets through.
//
// IMPORTANT: only use "gated" if that other lock is really there. On an open
// site it would show private addresses to everyone. To change the family link
// itself, see README.md → "The family link".
export type AccessMode = "family-link" | "public" | "gated";
export const ACCESS_MODE = "family-link" as AccessMode;

// ---------------------------------------------------------------------------
// How people respond & reach the organizer (routed through a form / alias,
// never a raw personal phone or email in public view).
// ---------------------------------------------------------------------------
export const ORGANIZER_NAME = "Michael";
// A form URL or shared alias. Replace with your real RSVP/contact form or a
// mailto to a shared family alias (not a personal address).
export const CONTACT_URL = "mailto:events@petrillo.vip";
export const PRIVACY_NOTE =
	"We keep home addresses private — you'll get the full address after you RSVP.";
// How the family signs off (the year-in-review page).
export const SIGN_OFF = "Michael, Brittany, and the boys";

// ---------------------------------------------------------------------------
// Event types: emoji icon + warm color tag for each category.
// ---------------------------------------------------------------------------
export type EventType =
	| "birthday"
	| "holiday"
	| "wedding"
	| "reunion"
	| "gathering"
	| "memorial"
	| "celebration";

export const EVENT_TYPES: Record<
	EventType,
	{ label: string; icon: string; color: string }
> = {
	birthday: { label: "Birthday", icon: "🎂", color: "#c05621" },
	holiday: { label: "Holiday", icon: "🎄", color: "#2f855a" },
	wedding: { label: "Wedding", icon: "💍", color: "#b83280" },
	reunion: { label: "Reunion", icon: "👨‍👩‍👧‍👦", color: "#2b6cb0" },
	gathering: { label: "Gathering", icon: "🍽️", color: "#b7791f" },
	memorial: { label: "Memorial", icon: "🕊️", color: "#6b7280" },
	celebration: { label: "Celebration", icon: "✨", color: "#805ad5" },
};
