import type { APIRoute } from "astro";
import { buildEventICS } from "../../lib/calendar";
import { eventPageUrl, getPublishedEvent } from "../../lib/events";

// "Add to calendar" for one event. Made on each visit so it follows the same
// rules as the event's page (see src/middleware.ts).
export const prerender = false;

export const GET: APIRoute = async ({ params, url, locals }) => {
	const event = await getPublishedEvent(params.slug);
	if (!event) return new Response(null, { status: 404 });
	const body = buildEventICS(event, {
		pageUrl: () => eventPageUrl(event, url.origin),
		unlocked: locals.unlocked,
	});
	return new Response(body, {
		headers: {
			"Content-Type": "text/calendar; charset=utf-8",
			"Content-Disposition": `inline; filename="${event.id}.ics"`,
		},
	});
};
