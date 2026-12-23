// Dates and times for events. No Astro imports here, so tests can load it.
//
// Two rules keep the calendar day right for everyone:
// - Frontmatter dates (2026-12-31) are stored as midnight UTC of that day, so
//   always format them with timeZone: "UTC".
// - Times (startTime: "4:00 PM") are wall-clock times in SITE_TIMEZONE.
import { SITE_TIMEZONE } from "../consts.ts";

/** The date fields of an event (a subset of its frontmatter). */
export interface EventDates {
	eventDate?: Date;
	endDate?: Date;
	startTime?: string;
	endTime?: string;
	tbd?: boolean;
}

/** Where an event stands right now. */
export type EventStatus = "undated" | "upcoming" | "now" | "past";

export const hasDates = (d: EventDates): boolean => !d.tbd && !!d.eventDate;

/** Today's calendar date in SITE_TIMEZONE, as midnight UTC of that day. */
export function today(now: Date = new Date()): Date {
	const ymd = new Intl.DateTimeFormat("en-CA", {
		timeZone: SITE_TIMEZONE,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(now); // "YYYY-MM-DD"
	return new Date(`${ymd}T00:00:00Z`);
}

export function addDays(d: Date, days: number): Date {
	const r = new Date(d);
	r.setUTCDate(r.getUTCDate() + days);
	return r;
}

/** Whole days from one calendar day to another (both midnight UTC). */
export const daysBetween = (from: Date, to: Date): number =>
	Math.round((to.valueOf() - from.valueOf()) / 86_400_000);

/** Parse "6:00 PM", "6 pm" or "18:00". Returns null if it isn't a time. */
export function parseTime(s?: string): { h: number; m: number } | null {
	if (!s) return null;
	const m = s.trim().match(/^(\d{1,2}):?(\d{2})?\s*([ap]\.?m\.?)?$/i);
	if (!m) return null;
	let h = Number.parseInt(m[1], 10);
	const min = m[2] ? Number.parseInt(m[2], 10) : 0;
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

/**
 * The exact instant of a wall-clock time on a calendar day in SITE_TIMEZONE.
 * `day` is a frontmatter date (midnight UTC); `minutes` may run past 24 hours
 * for events that end after midnight.
 */
export function zonedInstant(day: Date, minutes: number): Date {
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

/**
 * Start and end instants for events with a startTime. The end comes from
 * endTime when given, otherwise start + 2 hours. An end that falls on or
 * before the start (8 PM to 1 AM) rolls to the next day.
 */
export function timedInstants(d: EventDates): { start: Date; end: Date } | null {
	const startDay = d.eventDate;
	const time = parseTime(d.startTime);
	if (!startDay || !time) return null;
	const startMin = time.h * 60 + time.m;
	const endTime = parseTime(d.endTime);
	let endMin = endTime ? endTime.h * 60 + endTime.m : startMin + 120;
	const endDay = d.endDate ?? startDay;
	if (!d.endDate && endMin <= startMin) endMin += 24 * 60;
	return {
		start: zonedInstant(startDay, startMin),
		end: zonedInstant(endDay, endMin),
	};
}

/**
 * The moment the countdown counts to: the startTime on the first day, or
 * 9:00 AM (a friendly, non-midnight time) for all-day events.
 */
export function countdownInstant(d: EventDates): Date | undefined {
	if (!hasDates(d)) return undefined;
	return timedInstants(d)?.start ?? zonedInstant(d.eventDate!, 9 * 60);
}

/**
 * Where an event stands. It turns "now" at its start time (or at midnight for
 * all-day events) and "past" at midnight after its last day, or when it really
 * ends if that's after midnight.
 */
export function eventStatus(d: EventDates, now: Date = new Date()): EventStatus {
	if (!hasDates(d)) return "undated";
	const timed = timedInstants(d);
	const start = timed?.start ?? zonedInstant(d.eventDate!, 0);
	const lastDay = d.endDate ?? d.eventDate!;
	const midnightAfter = zonedInstant(addDays(lastDay, 1), 0);
	const end = timed && timed.end > midnightAfter ? timed.end : midnightAfter;
	if (now >= end) return "past";
	return now >= start ? "now" : "upcoming";
}

const isMultiDay = (d: EventDates): boolean =>
	!!d.eventDate && !!d.endDate && d.endDate.valueOf() !== d.eventDate.valueOf();

const fmt = (d: Date, options: Intl.DateTimeFormatOptions): string =>
	d.toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

/** "4:00 PM" + "10:00 PM" → "4 – 10 PM"; "11:00 AM" + "1:30 PM" → "11 AM – 1:30 PM". */
export function shortTimes(start?: string, end?: string): string {
	const tidy = (s: string) => s.trim().replace(/:00(?=\s|$)/, "");
	if (!start) return "";
	if (!end) return tidy(start);
	const half = (s: string) => /([ap])\.?m\.?$/i.exec(s.trim())?.[1].toLowerCase();
	const sameHalf = half(start) && half(start) === half(end);
	const from = sameHalf ? tidy(start).replace(/\s*[ap]\.?m\.?$/i, "") : tidy(start);
	return `${from} – ${tidy(end)}`;
}

/** The date and time for the homepage's big card, on a line each. */
export function whenLines(d: EventDates): string[] {
	if (!hasDates(d) || isMultiDay(d)) return [longWhen(d)];
	const day = fmt(d.eventDate!, { weekday: "long", month: "long", day: "numeric" });
	return [day, shortTimes(d.startTime, d.endTime)].filter(Boolean);
}

/** The full date line on event pages. */
export function longWhen(d: EventDates): string {
	if (!hasDates(d)) return "Date TBD, check back soon";
	const full: Intl.DateTimeFormatOptions = {
		weekday: "long",
		month: "long",
		day: "numeric",
		year: "numeric",
	};
	if (isMultiDay(d)) {
		const oneYear = d.eventDate!.getUTCFullYear() === d.endDate!.getUTCFullYear();
		const from = fmt(d.eventDate!, oneYear ? { ...full, year: undefined } : full);
		return `${from} – ${fmt(d.endDate!, full)}`;
	}
	const day = fmt(d.eventDate!, full);
	if (!d.startTime) return `${day} · All day`;
	return `${day} · ${d.startTime}${d.endTime ? ` – ${d.endTime}` : ""}`;
}

/**
 * The compact date for cards and tiles: "Sat, Mar 13", "Jun 15 – 25" or
 * "Dec 20 – Jan 2". Pass `withYear` to add the year.
 */
export function shortWhen(d: EventDates, withYear = false): string {
	if (!hasDates(d)) return "Date TBD";
	const start = d.eventDate!;
	const year = withYear ? `, ${start.getUTCFullYear()}` : "";
	if (!isMultiDay(d)) {
		return `${fmt(start, { weekday: "short", month: "short", day: "numeric" })}${year}`;
	}
	const end = d.endDate!;
	const sameMonth =
		start.getUTCMonth() === end.getUTCMonth() &&
		start.getUTCFullYear() === end.getUTCFullYear();
	const to = sameMonth
		? String(end.getUTCDate())
		: fmt(end, { month: "short", day: "numeric" });
	return `${fmt(start, { month: "short", day: "numeric" })} – ${to}${year}`;
}

/** "March 1, 2027" for deadlines. */
export const longDay = (d: Date): string =>
	fmt(d, { month: "long", day: "numeric", year: "numeric" });

/** "Aug 2026" for past-event tiles. */
export const monthYear = (d: Date): string =>
	fmt(d, { month: "short", year: "numeric" });

/**
 * The RSVP deadline in words, and whether it's close or gone. `verb` is what
 * people are asked to do: "RSVP" or "sign up".
 */
export function deadline(
	rsvpBy: Date | undefined,
	verb = "RSVP",
	now: Date = new Date(),
): { text: string; state: "open" | "soon" | "passed" } | undefined {
	if (!rsvpBy) return undefined;
	const left = daysBetween(today(now), rsvpBy);
	const day = fmt(rsvpBy, { month: "long", day: "numeric" });
	if (left < 0) return { text: `The deadline was ${day}. Still want in? Ask right away.`, state: "passed" };
	if (left === 0) return { text: `Today is the last day to ${verb}.`, state: "soon" };
	if (left <= 14) {
		return { text: `${left} ${left === 1 ? "day" : "days"} left to ${verb} (by ${day}).`, state: "soon" };
	}
	return { text: `Please ${verb} by ${longDay(rsvpBy)}.`, state: "open" };
}
