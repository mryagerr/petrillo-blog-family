import type { APIRoute } from "astro";
import {
	buildEventICS,
	getPublishedEvents,
	type EventEntry,
} from "../../lib/events";

// One .ics file per published event (drafts are skipped).
export async function getStaticPaths() {
	const events = await getPublishedEvents();
	return events.map((event) => ({
		params: { slug: event.id },
		props: { event },
	}));
}

export const GET: APIRoute = ({ props }) => {
	const event = props.event as EventEntry;
	return new Response(buildEventICS(event), {
		headers: {
			"Content-Type": "text/calendar; charset=utf-8",
			"Content-Disposition": `attachment; filename="${event.id}.ics"`,
		},
	});
};
