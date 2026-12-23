// The privacy check catches what it should, and stays quiet otherwise.
// Everything here is made up, and put together from pieces so the check
// doesn't trip over its own tests. Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { displayKey, hashKey, normalizeKey } from "../src/lib/access.ts";
import { pictureProblems, textProblems } from "../scripts/check-privacy.mjs";

const EVENT = "src/content/events/party.md";
const says = (text: string, path = EVENT, keys: string[] = []) => textProblems(path, text, keys).map((p) => p.problem);
const j = (...pieces: string[]) => pieces.join("");

test("phone numbers and personal email", () => {
	for (const phone of [j("619-", "555-", "0100"), j("(619) ", "555-", "0100"), j("+1 619.", "555.", "0100")]) {
		assert.match(says(`Text us at ${phone}.`)[0] ?? "", /phone number/, phone);
	}
	assert.match(says(`Email ${j("somebody", "@", "gmail.com")}`)[0], /personal email/);
	for (const fine of ["events@petrillo.vip", "June 15-25, 2027", "$2,250–$3,395", "2027-06-15", "/photos/123-456-7890.webp", "call 911"]) {
		assert.deepEqual(says(fine), [], fine);
	}
});

test("home addresses belong in fullAddress, on a private event", () => {
	const address = j("123 Made", " Up ", "Street");
	assert.match(says(`Come to ${address}`)[0], /street address/);
	assert.match(says(`fullAddress: "${address}"`)[0], /street address/, "without locationPrivate it would show");
	assert.deepEqual(says(`locationPrivate: true\nfullAddress: "${address}"`), []);
	assert.deepEqual(says(`The ballpark: ${address} <!-- public place -->`), []);
	for (const fine of ["19 nights and 2 day trips", "a 10 hour drive", "Michael's 40th Birthday Trip", "June 15 Drive to Zion"]) {
		assert.deepEqual(says(fine), [], fine);
	}
});

test("the family link's key and API keys, in any file", async () => {
	const key = j("abcde12345", "fghjk67890");
	const fingerprints = [await hashKey(normalizeKey(key)!)];
	for (const text of [`https://petrillo.vip/?k=${displayKey(key)}`, key.toUpperCase(), `key = "${displayKey(key).replaceAll("-", "–")}"`]) {
		assert.match(says(text, "README.md", fingerprints)[0] ?? "", /family link's key/, text);
	}
	assert.deepEqual(says(`https://petrillo.vip/?k=${j("zzzzz-22222-", "zzzzz-22222")}`, "README.md", fingerprints), [], "some other word");
	assert.match(says(`TALLY_API_KEY=${j("tly-", "a1b2c3d4e5f6g7h8i9")}`, ".dev.vars.example")[0], /API key/);
});

test("placeholders and the old Google Form", () => {
	assert.match(says(`- ${j("[PLACE", "HOLDER: time]")}`)[0], /placeholder/);
	assert.deepEqual(says(j("[PLACE", "HOLDER]"), "CLAUDE.md"), [], "notes about placeholders are fine");
	assert.match(says("https://forms.gle/abc", "src/content/events/michaels-40th-birthday-trip.md")[0], /Tally only/);
	assert.deepEqual(says("https://forms.gle/abc"), []);
});

test("it never repeats what it found", () => {
	const phone = j("619-", "555-", "0100");
	assert.ok(!says(`Text ${phone}`).join().includes(phone));
});

test("pictures", () => {
	const listed = new Set(["public/photos/party/a.webp"]);
	assert.deepEqual(pictureProblems("public/photos/party/a.webp", [], listed), []);
	assert.match(pictureProblems("public/photos/party/b.webp", [], listed)[0], /photos\.json/);
	assert.match(pictureProblems("public/photos/party/a.webp", ["exif"], listed)[0], /hidden data/);
	assert.match(pictureProblems("public/IMG_1234.jpg", [], listed)[0], /without the family link/);
	assert.deepEqual(pictureProblems("public/nye-2026-hero.png", [], listed), []);
});
