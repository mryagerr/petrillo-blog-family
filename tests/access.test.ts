// The family link: what opens for whom. Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { displayKey, hashKey, isOpenPath, isPrivateFile, normalizeKey, readCookie, shareUrl, validKey } from "../src/lib/access.ts";

// A made-up key, not the real one.
const KEY = "abcde12345fghjk67890";
const hashes = [await hashKey(normalizeKey(KEY)!)];

test("the key works however it arrives", async () => {
	const works = async (raw: string) => (await validKey(raw, hashes)) !== undefined;
	assert.ok(await works(KEY));
	assert.ok(await works(displayKey(KEY)));
	assert.ok(await works("ABCDE–12345–FGHJK–67890 "), "capitals, dashes from a chat app, a space at the end");
	assert.ok(await works("abcdel2345fghjk6789O"), "l for 1 and O for 0");
	assert.equal(await works("abcde12345fghjk67891"), false);
	for (const nothing of ["", undefined, null, "short", "a".repeat(500)]) {
		assert.equal(await validKey(nothing, hashes), undefined);
	}
	assert.equal(await validKey(KEY, []), undefined, "no keys set up means nobody gets in");
});

const events = [
	{ id: "party", data: { inviteUrl: "/party-invite/" } },
	{ id: "expo", data: { shareable: true } },
	{ id: "trip", data: {} },
];
test("invitations and shareable events open for guests; everything else needs the key", () => {
	const open = (path: string) => isOpenPath(path, events);
	for (const path of ["/party-invite/", "/party-invite", "/events/party/", "/events/party.ics", "/events/expo/", "/calendar.ics"]) {
		assert.ok(open(path), path);
	}
	for (const path of ["/", "/library/", "/library/pick/", "/2026/", "/subscribe/", "/sign/party/", "/events/trip/", "/events/trip.ics", "/events/", "/party-invite/more/", "/events/party/../trip/"]) {
		assert.equal(open(path), false, path);
	}
});

test("photos and the movie list need the key, however the address is written", () => {
	for (const path of ["/photos/a.jpg", "/data/library/titles.json", "/PHOTOS/a.jpg", "//photos/a.jpg", "/%70hotos/a.jpg", "/photos%2Fa.jpg", "\\photos\\a.jpg", "/%"]) {
		assert.ok(isPrivateFile(path), path);
	}
	for (const path of ["/year-hero.svg", "/thumbs/photos.webp", "/_astro/page.js", "/"]) {
		assert.equal(isPrivateFile(path), false, path);
	}
});

test("links people pass on carry the key only for locked pages", () => {
	const share = (openPage: boolean, familyKey?: string) =>
		shareUrl("/events/trip/", "https://example.com", { openPage, familyKey });
	assert.equal(share(false, KEY), `https://example.com/events/trip/?k=${displayKey(KEY)}`);
	assert.equal(share(true, KEY), "https://example.com/events/trip/");
	assert.equal(share(false), "https://example.com/events/trip/");
});

test("reading the cookie", () => {
	assert.equal(readCookie("a=1; family=abc=def; b=2", "family"), "abc=def");
	assert.equal(readCookie("notfamily=1", "family"), undefined);
	assert.equal(readCookie(null, "family"), undefined);
});
