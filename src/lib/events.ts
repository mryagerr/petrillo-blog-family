import { getCollection, getEntry, type CollectionEntry } from "astro:content";
import { ACCESS_MODE, SITE_TIMEZONE, SITE_TITLE } from "../consts";

export type EventEntry = CollectionEntry<"events">;

// Event dates in frontmatter (e.g. 2026-12-31) are stored as midnight UTC on
// that calendar day. "Today" is represented the same way, using the calendar
// date in SITE_TIMEZONE — so an event moves to Past at midnight family time,
// whatever time zone the server runs in.
const startOfToday = (): Date => {
	const ymd = new Intl.DateTimeFormat("en-CA", {
		timeZone: SITE_TIMEZONE,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(new Date()); // "YYYY-MM-DD"
	return new Date(`${ymd}T00:00:00Z`);
};

// The last day an event is "active" (endDate for multi-day, else eventDate).
const lastDayOf = (e: EventEntry): Date | undefined =>
	e.data.endDate ?? e.data.eventDate;

export const hasDate = (e: EventEntry): boolean =>
	!e.data.tbd && !!e.data.eventDate;

// Whether an event has finished (its last day is before today).
export function isPastEvent(e: EventEntry): boolean {
	const last = lastDayOf(e);
	return !e.data.tbd && !!last && last < startOfToday();
}

// All published (non-draft) events.
export async function getPublishedEvents(): Promise<EventEntry[]> {
	return (await getCollection("events")).filter((e) => !e.data.draft);
}

// One published event by its slug, or undefined if it doesn't exist or is a
// draft. Use this anywhere a single event is looked up from a URL.
export async function getPublishedEvent(
	slug: string | undefined,
): Promise<EventEntry | undefined> {
	if (!slug) return undefined;
	const e = await getEntry("events", slug);
	return e && !e.data.draft ? e : undefined;
}

// Sort events into upcoming (soonest first) and past (most recent first).
// Undated / TBD events are treated as upcoming and sorted to the end.
export async function getSortedEvents(): Promise<{
	upcoming: EventEntry[];
	past: EventEntry[];
}> {
	const all = await getPublishedEvents();
	const isPast = isPastEvent;

	const upcoming = all
		.filter((e) => !isPast(e))
		.sort((a, b) => {
			const av = a.data.eventDate?.valueOf() ?? Infinity;
			const bv = b.data.eventDate?.valueOf() ?? Infinity;
			return av - bv;
		});

	const past = all
		.filter(isPast)
		.sort(
			(a, b) =>
				(lastDayOf(b)?.valueOf() ?? 0) - (lastDayOf(a)?.valueOf() ?? 0),
		);

	return { upcoming, past };
}

// Where an event's card and title link to: its custom invitation page if it
// has one (inviteUrl), otherwise its own event page.
export function eventLink(e: EventEntry): string {
	return e.data.inviteUrl ?? `/events/${e.id}/`;
}

// A plain-text, PII-safe location string for calendars and cards.
export function displayLocation(e: EventEntry): string {
	const parts: string[] = [];
	if (e.data.locationName) parts.push(e.data.locationName);
	if (e.data.locationCity) parts.push(e.data.locationCity);
	return parts.join(", ");
}

// Whether the exact address / map link may be shown for this event.
export function mayRevealAddress(e: EventEntry): boolean {
	return !e.data.locationPrivate || ACCESS_MODE === "gated";
}

// Whether a photo gallery may be shown (galleries are gated by default).
export function mayRevealGallery(): boolean {
	return ACCESS_MODE === "gated";
}

// -------------------------------------------------------------------------
// Calendar helpers (.ics files + Google Calendar links)
// -------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");

// All-day value: YYYYMMDD (uses UTC parts so it is stable across servers).
const icsDateOnly = (d: Date) =>
	`${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;

const addDays = (d: Date, days: number) => {
	const r = new Date(d);
	r.setUTCDate(r.getUTCDate() + days);
	return r;
};

// Parse "6:00 PM" / "18:00" into { h, m }. Returns null if unparseable.
function parseTime(s?: string): { h: number; m: number } | null {
	if (!s) return null;
	const m = s.trim().match(/^(\d{1,2}):?(\d{2})?\s*([ap]\.?m\.?)?$/i);
	if (!m) return null;
	let h = parseInt(m[1], 10);
	const min = m[2] ? parseInt(m[2], 10) : 0;
	const ampm = m[3]?.toLowerCase();
	if (ampm?.startsWith("p") && h < 12) h += 12;
	if (ampm?.startsWith("a") && h === 12) h = 0;
	return { h, m: min };
}

// How far ahead of UTC a time zone is at a given instant, in milliseconds
// (e.g. -8 h for Los Angeles in winter). Uses the built-in Intl time-zone data.
function tzOffsetMs(instant: number, timeZone: string): number {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone,
		hourCycle: "h23",
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "numeric",
		minute: "numeric",
		second: "numeric",
	}).formatToParts(new Date(instant));
	const get = (type: string) =>
		Number(parts.find((p) => p.type === type)?.value ?? 0);
	const asUTC = Date.UTC(
		get("year"),
		get("month") - 1,
		get("day"),
		get("hour"),
		get("minute"),
		get("second"),
	);
	return asUTC - (instant - (instant % 1000));
}

// The exact instant of a wall-clock time on a calendar day in SITE_TIMEZONE.
// `day` is a frontmatter date (midnight UTC); `minutes` may run past 24h for
// events that end after midnight.
function zonedInstant(day: Date, minutes: number): Date {
	const wall = Date.UTC(
		day.getUTCFullYear(),
		day.getUTCMonth(),
		day.getUTCDate(),
		0,
		minutes,
	);
	// Two passes so a guess that lands on the other side of a DST change
	// settles on the right offset.
	let instant = wall - tzOffsetMs(wall, SITE_TIMEZONE);
	instant = wall - tzOffsetMs(instant, SITE_TIMEZONE);
	return new Date(instant);
}

// UTC date-time value: YYYYMMDDTHHMMSSZ. Calendar apps convert it to each
// viewer's own time zone, so a 4 PM Pacific party shows as 7 PM in New York.
const icsUtcDateTime = (d: Date) =>
	`${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(
		d.getUTCHours(),
	)}${pad(d.getUTCMinutes())}00Z`;

const escapeICS = (s: string) =>
	s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(
		/\n/g,
		"\\n",
	);

// Fold a single content line to 75 octets per RFC 5545, without splitting a
// multi-byte UTF-8 character. Continuation lines begin with a single space.
function foldLine(line: string): string {
	const enc = new TextEncoder();
	if (enc.encode(line).length <= 75) return line;
	const out: string[] = [];
	let current = "";
	let bytes = 0;
	let limit = 75;
	for (const ch of line) {
		const chBytes = enc.encode(ch).length;
		if (bytes + chBytes > limit) {
			out.push(current);
			current = " " + ch; // leading space marks a continuation
			bytes = 1 + chBytes;
			limit = 75;
		} else {
			current += ch;
			bytes += chBytes;
		}
	}
	if (current) out.push(current);
	return out.join("\r\n");
}

const foldICS = (ics: string) =>
	ics.split("\r\n").map(foldLine).join("\r\n");

// Start and end instants for events with a startTime, read as wall-clock time
// in SITE_TIMEZONE. The end comes from endTime when given, otherwise start + 2
// hours. An end that falls on or before the start (e.g. 8 PM to 1 AM) rolls
// to the next day.
function timedInstants(e: EventEntry): { start: Date; end: Date } | null {
	const startDay = e.data.eventDate;
	const time = parseTime(e.data.startTime);
	if (!startDay || !time) return null;
	const startMin = time.h * 60 + time.m;
	const endTime = parseTime(e.data.endTime);
	let endMin = endTime ? endTime.h * 60 + endTime.m : startMin + 120;
	const endDay = e.data.endDate ?? startDay;
	if (!e.data.endDate && endMin <= startMin) endMin += 24 * 60;
	return {
		start: zonedInstant(startDay, startMin),
		end: zonedInstant(endDay, endMin),
	};
}

function timedRange(e: EventEntry): { start: string; end: string } | null {
	const t = timedInstants(e);
	return t ? { start: icsUtcDateTime(t.start), end: icsUtcDateTime(t.end) } : null;
}

// The moment an event begins, for the countdown: its startTime on its first
// day, or 9:00 AM (a friendly, non-midnight time) for all-day events — both
// in SITE_TIMEZONE. Undefined for undated / TBD events.
export function eventStartInstant(e: EventEntry): Date | undefined {
	if (!hasDate(e)) return undefined;
	return timedInstants(e)?.start ?? zonedInstant(e.data.eventDate!, 9 * 60);
}

// Build the DTSTART / DTEND lines for one event.
function dtLines(e: EventEntry): string[] {
	const start = e.data.eventDate!;
	const timed = timedRange(e);
	if (timed) {
		return [`DTSTART:${timed.start}`, `DTEND:${timed.end}`];
	}
	// All-day (DTEND is exclusive → +1 day past the last day).
	const last = e.data.endDate ?? start;
	return [
		`DTSTART;VALUE=DATE:${icsDateOnly(start)}`,
		`DTEND;VALUE=DATE:${icsDateOnly(addDays(last, 1))}`,
	];
}

function vevent(e: EventEntry): string {
	const uid = `${e.id}@petrillo-family-events`;
	const lines = [
		"BEGIN:VEVENT",
		`UID:${uid}`,
		`DTSTAMP:${icsDateOnly(new Date())}T000000Z`,
		`SUMMARY:${escapeICS(e.data.title)}`,
		...dtLines(e),
	];
	if (e.data.description)
		lines.push(`DESCRIPTION:${escapeICS(e.data.description)}`);
	const loc = displayLocation(e);
	if (loc) lines.push(`LOCATION:${escapeICS(loc)}`);
	lines.push("END:VEVENT");
	return lines.join("\r\n");
}

function wrap(body: string, calName: string): string {
	const raw = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//Petrillo Family Events//EN",
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		`X-WR-CALNAME:${escapeICS(calName)}`,
		body,
		"END:VCALENDAR",
	].join("\r\n");
	return foldICS(raw);
}

// A single-event .ics file.
export function buildEventICS(e: EventEntry): string {
	return wrap(vevent(e), e.data.title);
}

// The subscribable feed: every dated event in one calendar.
export function buildFeedICS(events: EventEntry[]): string {
	const body = events.filter(hasDate).map(vevent).join("\r\n");
	return wrap(body, `${SITE_TITLE} Events`);
}

// A one-tap "Add to Google Calendar" link.
export function googleCalendarUrl(e: EventEntry): string {
	const start = e.data.eventDate!;
	const timed = timedRange(e);
	let dates: string;
	if (timed) {
		dates = `${timed.start}/${timed.end}`;
	} else {
		const last = e.data.endDate ?? start;
		dates = `${icsDateOnly(start)}/${icsDateOnly(addDays(last, 1))}`;
	}
	const params = new URLSearchParams({
		action: "TEMPLATE",
		text: e.data.title,
		dates,
		details: e.data.description ?? "",
		location: displayLocation(e),
	});
	return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
