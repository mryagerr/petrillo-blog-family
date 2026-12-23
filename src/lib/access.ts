// The family link: who can see what.
//
// The link you text to family carries a secret key (?k=…). Opening it once
// saves the key in a cookie for a year, so that phone stays unlocked. Everyone
// else sees a friendly "ask for the link" page, except on the pages listed
// below: invitations are for guests, and guests don't have the key.
//
// Only the key's fingerprint (a SHA-256 hash) is in this repo, in
// src/data/family-link.json. The key itself is never saved anywhere in the
// code. Make a new one with: node scripts/new-family-link.mjs
//
// No Astro imports here, so tests and the Worker entry point can load it.

export const KEY_PARAM = "k";
export const KEY_COOKIE = "family";
export const KEY_COOKIE_SECONDS = 60 * 60 * 24 * 365;

// ---------------------------------------------------------------------------
// The key
// ---------------------------------------------------------------------------

/**
 * One shape for a key however it arrives: chat apps turn hyphens into dashes,
 * and people typing it mix up 0/o and 1/l/i. Returns undefined for anything
 * that can't be a key.
 */
export function normalizeKey(raw: string | null | undefined): string | undefined {
	const key = raw
		?.toLowerCase()
		.replace(/[^a-z0-9]/g, "")
		.replace(/o/g, "0")
		.replace(/[il]/g, "1");
	return key && key.length >= 16 && key.length <= 64 ? key : undefined;
}

/** How a key looks in a link: groups of five, easier to read out loud. */
export const displayKey = (key: string): string =>
	key.match(/.{1,5}/g)?.join("-") ?? key;

/** SHA-256 of a normalized key, as hex. */
export async function hashKey(key: string): Promise<string> {
	const bytes = new TextEncoder().encode(`petrillo-family-link:${key}`);
	const digest = await crypto.subtle.digest("SHA-256", bytes);
	return [...new Uint8Array(digest)]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

/** The normalized key if it's one that currently works, otherwise undefined. */
export async function validKey(
	raw: string | null | undefined,
	hashes: readonly string[],
): Promise<string | undefined> {
	const key = normalizeKey(raw);
	if (!key) return undefined;
	return hashes.includes(await hashKey(key)) ? key : undefined;
}

/** One cookie's value from a raw Cookie header. */
export function readCookie(header: string | null, name: string): string | undefined {
	for (const part of (header ?? "").split(";")) {
		const [k, ...v] = part.trim().split("=");
		if (k === name) return v.join("=") || undefined;
	}
	return undefined;
}

// ---------------------------------------------------------------------------
// What opens without the key
// ---------------------------------------------------------------------------

/**
 * Pages that open for anyone, besides each event's own invitation. Nothing
 * here may show an address, a photo, or when the house is empty.
 */
export const OPEN_PAGES: readonly string[] = [
	// New Year's Eve extras: the TV can't type a key.
	"/nye-2026/tv/",
	"/nye-2026/trivia/", // shows no questions until the party starts
	"/now.json",
	// Printable question sheet with nothing filled in.
	"/kids-sheet/",
	// An old shared address that forwards to the 40th trip page.
	"/events/michael-petrillo-40th-birthday/",
	// Without the key these list only the events that open without the key.
	"/calendar.ics",
	"/rss.xml",
	// Which version of the site is live (no family details).
	"/version.txt",
];

/** What this module needs to know about an event. */
export interface AccessEvent {
	id: string;
	data: { inviteUrl?: string; shareable?: boolean };
}

/** Events guests can open without the key: they have an invitation, or are marked shareable. */
export const isOpenEvent = (e: AccessEvent): boolean =>
	!!e.data.inviteUrl || !!e.data.shareable;

/** "/nye-2026" and "/nye-2026/" are the same page; "/calendar.ics" is a file. */
const asPage = (path: string): string =>
	path.endsWith("/") || /\.[a-z0-9]+$/i.test(path) ? path : `${path}/`;

/** Whether a page opens without the family link. */
export function isOpenPath(pathname: string, events: readonly AccessEvent[]): boolean {
	const path = asPage(pathname);
	if (OPEN_PAGES.includes(path)) return true;
	return events.some(
		(e) =>
			isOpenEvent(e) &&
			(path === `/events/${e.id}/` ||
				path === `/events/${e.id}.ics` ||
				(!!e.data.inviteUrl && path === asPage(e.data.inviteUrl))),
	);
}

/** Folders of files (not pages) that need the key: real photos and the movie list. */
const PRIVATE_FOLDERS = ["/photos/", "/data/"];

/** Whether a file needs the key, however its address is written. */
export function isPrivateFile(pathname: string): boolean {
	let path: string;
	try {
		path = decodeURIComponent(pathname);
	} catch {
		return true; // Unreadable address: don't guess, keep it locked.
	}
	path = path.replace(/[\\/]+/g, "/").toLowerCase();
	return PRIVATE_FOLDERS.some((folder) => path.startsWith(folder));
}

// ---------------------------------------------------------------------------
// Links that work for whoever gets them
// ---------------------------------------------------------------------------

/** What the middleware works out for each visit (see src/middleware.ts). */
export interface Access {
	/** This visitor has the family link. */
	unlocked: boolean;
	/** Their key, so links they pass on can carry it. */
	familyKey?: string;
	/** This page opens without the key. */
	openPage: boolean;
	/** Links to the rest of the site work for this visitor. */
	wholeSite: boolean;
}

/**
 * The address to share for a page. Locked pages carry the key, so they open
 * for the person you send them to; invitations never do, so sharing one with a
 * guest doesn't hand them the whole site.
 */
export function shareUrl(
	pathname: string,
	origin: string,
	access: Pick<Access, "familyKey" | "openPage">,
): string {
	const url = new URL(pathname, origin);
	if (!access.openPage && access.familyKey) {
		url.searchParams.set(KEY_PARAM, displayKey(access.familyKey));
	}
	return url.href;
}
