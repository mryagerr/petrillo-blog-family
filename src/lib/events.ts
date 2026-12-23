// Finding and sorting events, and deciding what each visitor may see of them.
// The date rules live in dates.ts, calendar output in calendar.ts, and the
// family-link rules in access.ts.
import { getCollection, getEntry, type CollectionEntry } from "astro:content";
import { ACCESS_MODE } from "../consts.ts";
import { eventStatus, hasDates, type EventStatus } from "./dates.ts";
import type { SignUpRuntime } from "./signups.ts";

export { displayLocation } from "./calendar.ts";

export type EventEntry = CollectionEntry<"events">;

/** Whether an event has a date to count down to or put in a calendar. */
export const hasDate = (e: EventEntry): boolean => hasDates(e.data);

export const statusOf = (e: EventEntry, now?: Date): EventStatus =>
	eventStatus(e.data, now);

/** Whether an event has finished. */
export const isPastEvent = (e: EventEntry, now?: Date): boolean =>
	statusOf(e, now) === "past";

// The last day an event is "active" (endDate for multi-day, else eventDate).
const lastDayOf = (e: EventEntry): Date | undefined =>
	e.data.endDate ?? e.data.eventDate;

/** All published (non-draft) events. */
export async function getPublishedEvents(): Promise<EventEntry[]> {
	return (await getCollection("events")).filter((e) => !e.data.draft);
}

/**
 * One published event by its slug, or undefined if it doesn't exist or is a
 * draft. Use this anywhere a single event is looked up from a URL.
 */
export async function getPublishedEvent(
	slug: string | undefined,
): Promise<EventEntry | undefined> {
	if (!slug) return undefined;
	const e = await getEntry("events", slug);
	return e && !e.data.draft ? e : undefined;
}

export interface SortedEvents {
	/** Soonest first; undated events last. Includes anything happening now. */
	upcoming: EventEntry[];
	/** Most recent first. */
	past: EventEntry[];
}

export async function getSortedEvents(now?: Date): Promise<SortedEvents> {
	const all = await getPublishedEvents();
	const upcoming = all
		.filter((e) => !isPastEvent(e, now))
		.sort(
			(a, b) =>
				(a.data.eventDate?.valueOf() ?? Infinity) -
				(b.data.eventDate?.valueOf() ?? Infinity),
		);
	const past = all
		.filter((e) => isPastEvent(e, now))
		.sort((a, b) => (lastDayOf(b)?.valueOf() ?? 0) - (lastDayOf(a)?.valueOf() ?? 0));
	return { upcoming, past };
}

export interface HomeEvents {
	/** Trips under way: a slim strip, not the headline. */
	now: EventEntry[];
	/** The headline: the next event that hasn't started, or a party that's on right now. */
	next?: EventEntry;
	/** Everything after that. */
	later: EventEntry[];
	past: EventEntry[];
}

/**
 * How the homepage arranges events. A trip that's already under way doesn't
 * hold the headline (it can't be RSVP'd to), but a party does until it's over.
 */
export function arrangeForHome({ upcoming, past }: SortedEvents, now?: Date): HomeEvents {
	const underWay = (e: EventEntry) => statusOf(e, now) === "now";
	const isTrip = (e: EventEntry) => !!e.data.endDate;
	const strip = upcoming.filter((e) => underWay(e) && isTrip(e));
	const rest = upcoming.filter((e) => !strip.includes(e));
	return { now: strip, next: rest[0], later: rest.slice(1), past };
}

/**
 * Where an event's card and title link to. Before and during the event that's
 * its invitation if it has one; afterwards it's always the event page, where
 * the photos and recap are.
 */
export function eventLink(e: EventEntry, now?: Date): string {
	const page = `/events/${e.id}/`;
	return isPastEvent(e, now) ? page : (e.data.inviteUrl ?? page);
}

/**
 * An event's full address for calendar entries: its invitation if it has one.
 * Never carries the family key, because calendar entries get passed around;
 * a locked page still opens on a phone that has used the family link.
 */
export const eventPageUrl = (e: EventEntry, origin: string): string =>
	new URL(e.data.inviteUrl ?? `/events/${e.id}/`, origin).href;

/**
 * Whether private details (a home address, a photo gallery) may be shown.
 * `unlocked` is `Astro.locals.unlocked`: this visitor has the family link.
 */
export const mayRevealPrivate = (unlocked: boolean): boolean =>
	ACCESS_MODE === "gated" || (ACCESS_MODE === "family-link" && unlocked);

/** Whether links to outside photo albums may be shown. */
export const mayRevealAlbum = (unlocked: boolean): boolean =>
	ACCESS_MODE === "public" || mayRevealPrivate(unlocked);

/** Whether the exact address / map link may be shown for this event. */
export const mayRevealAddress = (e: EventEntry, unlocked: boolean): boolean =>
	!e.data.locationPrivate || mayRevealPrivate(unlocked);

/** What the Cloudflare runtime offers src/lib/signups.ts, for this visit. */
export function signUpRuntime(locals: App.Locals): SignUpRuntime {
	const { env, caches, ctx } = locals.runtime ?? {};
	return {
		apiKey: env?.TALLY_API_KEY,
		cache: caches?.default as unknown as SignUpRuntime["cache"],
		waitUntil: (work) => ctx?.waitUntil(work),
	};
}
