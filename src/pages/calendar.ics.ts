import type { APIRoute } from "astro";
import { isOpenEvent } from "../lib/access";
import { buildFeedICS } from "../lib/calendar";
import { eventPageUrl, getPublishedEvents } from "../lib/events";

// The calendar people subscribe to (see /subscribe/). Subscribed once, new
// events show up by themselves. With the family key in its address it has
// every event; without it, only the ones that open without the key.
export const prerender = false;

export const GET: APIRoute = async ({ url, locals }) => {
	const events = (await getPublishedEvents()).filter((e) => locals.unlocked || isOpenEvent(e));
	const byId = new Map(events.map((e) => [e.id, e]));
	const body = buildFeedICS(events, {
		pageUrl: ({ id }) => eventPageUrl(byId.get(id)!, url.origin),
		unlocked: locals.unlocked,
	});
	return new Response(body, {
		headers: {
			"Content-Type": "text/calendar; charset=utf-8",
			"Content-Disposition": 'inline; filename="petrillo-family-events.ics"',
		},
	});
};
