import rss from "@astrojs/rss";
import { getPublishedEvents } from "../lib/events";
import { SITE_TITLE, SITE_DESCRIPTION } from "../consts";

// A human-readable content feed (news-reader style). For adding events to a
// calendar app, use /calendar.ics instead.
// Rendered on each visit so its links use the live host.
export const prerender = false;

export async function GET(context) {
	const events = await getPublishedEvents();
	return rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: context.url.origin,
		items: events.map((event) => ({
			title: event.data.title,
			description: event.data.description,
			pubDate: event.data.eventDate ?? event.data.pubDate,
			link: `/events/${event.id}/`,
		})),
	});
}
