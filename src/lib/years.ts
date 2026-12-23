// The year-in-review pages (/2026/, /2027/ …). Each one builds itself from
// that year's events; there's nothing to write by hand.
import { eventStatus, today, type EventDates } from "./dates.ts";

interface YearEvent {
	id: string;
	data: EventDates;
}

/** A year needs a few events before a review is worth reading. */
const MIN_EVENTS = 3;

const yearOf = (e: YearEvent): number | undefined => e.data.eventDate?.getUTCFullYear();

/** That year's events that have started, oldest first. */
export function eventsOfYear<T extends YearEvent>(
	events: readonly T[],
	year: number,
	now?: Date,
): T[] {
	return events
		.filter((e) => yearOf(e) === year)
		.filter((e) => ["now", "past"].includes(eventStatus(e.data, now)))
		.sort((a, b) => a.data.eventDate!.valueOf() - b.data.eventDate!.valueOf());
}

export const hasReview = (events: readonly YearEvent[], year: number, now?: Date): boolean =>
	eventsOfYear(events, year, now).length >= MIN_EVENTS;

/** Finished years that have a review page, newest first. */
export function finishedYears(events: readonly YearEvent[], now?: Date): number[] {
	const thisYear = today(now).getUTCFullYear();
	const years = new Set(events.map(yearOf).filter((y): y is number => !!y && y < thisYear));
	return [...years].filter((y) => hasReview(events, y, now)).sort((a, b) => b - a);
}

/** The review to announce on the homepage: from New Year's Eve to the end of January. */
export function reviewToAnnounce(events: readonly YearEvent[], now?: Date): number | undefined {
	const day = today(now);
	const month = day.getUTCMonth();
	const year = day.getUTCFullYear();
	const candidate =
		month === 11 && day.getUTCDate() === 31 ? year : month === 0 ? year - 1 : undefined;
	return candidate && hasReview(events, candidate, now) ? candidate : undefined;
}

const MONTHS =
	"January|February|March|April|May|June|July|August|September|October|November|December";

/** An event's title without its date, for a page that's all one year: "Japan — June 2026" → "Japan". */
export const nameInYear = (title: string): string =>
	title.replace(new RegExp(`\\s*[—–:,-]?\\s*(?:(?:${MONTHS})\\s+)?\\b20\\d\\d$`), "") || title;
