import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { SITE_DESCRIPTION, SITE_TITLE } from "../consts";
import { isOpenEvent } from "../lib/access";
import { getPublishedEvents } from "../lib/events";

// A feed for news-reader apps. Like the calendar, it lists every event with the
// family key in its address and only the open ones without it.
export const prerender = false;

export const GET: APIRoute = async ({ url, locals }) => {
	const events = (await getPublishedEvents()).filter((e) => locals.unlocked || isOpenEvent(e));
	return rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: url.origin,
		items: events.map((event) => ({
			title: event.data.title,
			description: event.data.description,
			pubDate: event.data.pubDate,
			link: `/events/${event.id}/`,
		})),
	});
};
