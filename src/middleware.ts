// The front door. Runs before every page and decides whether this visitor may
// see it. The rules are in src/lib/access.ts; files like photos are checked in
// src/worker.ts, because they never reach this code.
import { defineMiddleware } from "astro:middleware";
import { ACCESS_MODE } from "./consts";
import familyLink from "./data/family-link.json";
import {
	KEY_COOKIE,
	KEY_COOKIE_SECONDS,
	KEY_PARAM,
	isOpenPath,
	validKey,
} from "./lib/access";
import { getPublishedEvents } from "./lib/events";

export const onRequest = defineMiddleware(async (context, next) => {
	// Files made at build time have no visitor.
	if (context.isPrerendered) return next();

	const { url, cookies, locals } = context;
	const inLink = url.searchParams.get(KEY_PARAM);
	const saved = cookies.get(KEY_COOKIE)?.value;
	const fromLink = await validKey(inLink, familyLink.keys);
	const key = fromLink ?? (await validKey(saved, familyLink.keys));

	const lockOn = ACCESS_MODE === "family-link";
	locals.familyKey = lockOn ? key : undefined;
	// While working on the site locally, everything is open. Add ?guest to a
	// page's address to see what people without the link see.
	const working = import.meta.env.DEV && !url.searchParams.has("guest");
	locals.unlocked = ACCESS_MODE === "gated" || (lockOn && (!!key || working));
	locals.openPage = !lockOn || isOpenPath(url.pathname, await getPublishedEvents());
	locals.wholeSite = locals.unlocked || !lockOn;
	locals.oldLink = !!inLink && !key;

	// Opened from the family link: remember it on this device for a year.
	if (lockOn && fromLink && fromLink !== saved) {
		cookies.set(KEY_COOKIE, fromLink, {
			path: "/",
			httpOnly: true,
			secure: url.protocol === "https:",
			sameSite: "lax",
			maxAge: KEY_COOKIE_SECONDS,
		});
	}

	const allowed = locals.unlocked || locals.openPage;
	const response = allowed ? await next() : await next("/locked/");

	// The key can be in the address bar, so never tell other sites where a
	// visitor came from, and never let anything in between keep a copy.
	response.headers.set("Referrer-Policy", "same-origin");
	if (!response.headers.has("Cache-Control")) {
		response.headers.set("Cache-Control", "private, no-cache");
	}
	return response;
});
