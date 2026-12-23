// Calendar files (.ics) and Google Calendar links, built from an event's
// frontmatter. Never hand-write these: change the event file instead.
// No Astro imports here, so tests can load it.
import { SITE_TITLE } from "../consts.ts";
import { addDays, hasDates, timedInstants, type EventDates } from "./dates.ts";

/** What a calendar entry needs from an event. */
export interface CalendarEvent {
	id: string;
	data: EventDates & {
		title: string;
		description?: string;
		locationName?: string;
		locationCity?: string;
		locationPrivate?: boolean;
		fullAddress?: string;
	};
}

export interface CalendarOptions {
	/** Page to open from the calendar entry. */
	pageUrl?: (e: CalendarEvent) => string;
	/** The reader has the family link, so private addresses may be included. */
	unlocked?: boolean;
}

/** A one-line place name, e.g. "Petco Park, San Diego, CA". No street address. */
export function displayLocation(e: CalendarEvent): string {
	return [e.data.locationName, e.data.locationCity].filter(Boolean).join(", ");
}

function entryLocation(e: CalendarEvent, unlocked = false): string {
	const { fullAddress, locationPrivate } = e.data;
	if (fullAddress && (unlocked || !locationPrivate)) return fullAddress;
	return displayLocation(e);
}

const pad = (n: number) => String(n).padStart(2, "0");

// All-day value: YYYYMMDD (UTC parts, so it's stable across servers).
const dateOnly = (d: Date) =>
	`${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;

// UTC date-time: YYYYMMDDTHHMMSSZ. Calendar apps convert it to each viewer's
// own time zone, so a 4 PM Pacific party shows as 7 PM in New York.
const utcDateTime = (d: Date) =>
	`${dateOnly(d)}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;

const escapeText = (s: string) =>
	s
		.replace(/\\/g, "\\\\")
		.replace(/;/g, "\\;")
		.replace(/,/g, "\\,")
		.replace(/\r?\n/g, "\\n");

// Fold a content line to 75 octets per RFC 5545, without splitting a
// multi-byte UTF-8 character. Continuation lines begin with a single space.
function foldLine(line: string): string {
	const enc = new TextEncoder();
	if (enc.encode(line).length <= 75) return line;
	const out: string[] = [];
	let current = "";
	let bytes = 0;
	for (const ch of line) {
		const chBytes = enc.encode(ch).length;
		if (bytes + chBytes > 75) {
			out.push(current);
			current = ` ${ch}`; // the leading space marks a continuation
			bytes = 1 + chBytes;
		} else {
			current += ch;
			bytes += chBytes;
		}
	}
	if (current) out.push(current);
	return out.join("\r\n");
}

const isTimed = (e: CalendarEvent) => timedInstants(e.data);

function dateLines(e: CalendarEvent): string[] {
	const timed = isTimed(e);
	if (timed) {
		return [
			`DTSTART:${utcDateTime(timed.start)}`,
			`DTEND:${utcDateTime(timed.end)}`,
		];
	}
	// All-day (DTEND is exclusive, so one day past the last day).
	const start = e.data.eventDate!;
	return [
		`DTSTART;VALUE=DATE:${dateOnly(start)}`,
		`DTEND;VALUE=DATE:${dateOnly(addDays(e.data.endDate ?? start, 1))}`,
	];
}

function vevent(e: CalendarEvent, options: CalendarOptions): string[] {
	const url = options.pageUrl?.(e);
	const description = [e.data.description, url].filter(Boolean).join("\n\n");
	const place = entryLocation(e, options.unlocked);
	return [
		"BEGIN:VEVENT",
		`UID:${e.id}@petrillo-family-events`,
		`DTSTAMP:${dateOnly(new Date())}T000000Z`,
		`SUMMARY:${escapeText(e.data.title)}`,
		...dateLines(e),
		...(description ? [`DESCRIPTION:${escapeText(description)}`] : []),
		...(place ? [`LOCATION:${escapeText(place)}`] : []),
		...(url ? [`URL:${url}`] : []),
		"END:VEVENT",
	];
}

function calendar(name: string, extra: string[], body: string[]): string {
	return `${[
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//Petrillo Family Events//EN",
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		`X-WR-CALNAME:${escapeText(name)}`,
		...extra,
		...body,
		"END:VCALENDAR",
	]
		.map(foldLine)
		.join("\r\n")}\r\n`;
}

/** A single-event .ics file. */
export function buildEventICS(e: CalendarEvent, options: CalendarOptions = {}): string {
	return calendar(e.data.title, [], vevent(e, options));
}

/** The subscribable feed: every dated event in one calendar. */
export function buildFeedICS(events: CalendarEvent[], options: CalendarOptions = {}): string {
	return calendar(
		`${SITE_TITLE} Events`,
		// Ask calendar apps to check for new events twice a day.
		["REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"],
		events.filter((e) => hasDates(e.data)).flatMap((e) => vevent(e, options)),
	);
}

/** A one-tap "Add to Google Calendar" link. */
export function googleCalendarUrl(e: CalendarEvent, options: CalendarOptions = {}): string {
	const timed = isTimed(e);
	const start = e.data.eventDate!;
	const dates = timed
		? `${utcDateTime(timed.start)}/${utcDateTime(timed.end)}`
		: `${dateOnly(start)}/${dateOnly(addDays(e.data.endDate ?? start, 1))}`;
	const params = new URLSearchParams({
		action: "TEMPLATE",
		text: e.data.title,
		dates,
		details: [e.data.description, options.pageUrl?.(e)].filter(Boolean).join("\n\n"),
		location: entryLocation(e, options.unlocked),
	});
	return `https://calendar.google.com/calendar/render?${params}`;
}
