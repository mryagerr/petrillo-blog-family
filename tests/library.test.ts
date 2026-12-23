// The Movie Library must never say which server has a title. These tests use a
// small made-up export. Run with: npm test
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { libraryProblems } from "../scripts/check-library-data.mjs";
import { refresh } from "../scripts/refresh-library.mjs";

const temp = mkdtempSync(join(tmpdir(), "library-test-"));
after(() => rmSync(temp, { recursive: true, force: true }));

const copy = (library: string, extra = {}) => ({ library, resolution: "1080", sizeGb: 2, added: "2026-01-02", ...extra });
/** A raw export: two servers, one of them "mine". */
function rawExport(name: string, { generatedAt = "2026-12-20 15:48 UTC", titles = 10, change = (_: any) => {} } = {}) {
	const dir = join(temp, name);
	mkdirSync(dir, { recursive: true });
	const servers = [
		{ id: "srv-aaa", name: "Moonbase", mine: true, libraries: [{ name: "Movies", titles, sizeGb: 20 }] },
		{ id: "srv-bbb", name: "Uncle Box", mine: false, libraries: [{ name: "Movies", titles, sizeGb: 20 }] },
	];
	const data = {
		index: { generatedAt, schemaVersion: 1, servers },
		titles: {
			generatedAt,
			titles: Array.from({ length: titles }, (_, i) => ({
				kind: "movie", title: `Movie ${i}`, year: 2000 + i,
				servers: ["srv-aaa", "srv-bbb"], on: { "srv-aaa": copy("Movies"), "srv-bbb": copy("Movies") },
			})),
		},
	};
	change(data);
	writeFileSync(join(dir, "index.json"), JSON.stringify(data.index));
	writeFileSync(join(dir, "titles.json"), JSON.stringify(data.titles));
	return dir;
}
/** What's on the site before the update. */
function published(name: string, count = 10) {
	const dir = join(temp, name);
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, "index.json"), JSON.stringify({ generatedAt: "2026-12-13 15:48 UTC", schemaVersion: 2, totals: {}, libraries: [] }));
	writeFileSync(join(dir, "titles.json"), JSON.stringify({ titles: Array.from({ length: count }, () => ({ kind: "movie", title: "Old", copies: [] })) }));
	return dir;
}
const everything = (dir: string) => ["index.json", "titles.json"].map((f) => readFileSync(join(dir, f), "utf8")).join("\n");

test("a good export replaces the list, with no trace of the servers", () => {
	const site = published("site-good");
	assert.match(refresh(rawExport("good"), { published: site }), /10 titles \(it had 10\)/);
	assert.doesNotMatch(everything(site), /moonbase|uncle box|srv-|mine|servers/i);
	assert.equal(JSON.parse(readFileSync(join(site, "titles.json"), "utf8")).titles[0].copies.length, 2);
});

const refuses = (name: string, reason: RegExp, options: Parameters<typeof rawExport>[1], size = 10) =>
	test(`changes nothing when ${name}`, () => {
		const site = published(`site ${name}`, size);
		const before = everything(site);
		assert.throws(
			() => refresh(rawExport(name, options), { published: site }),
			(error: Error) => {
				assert.match(error.message, reason);
				assert.doesNotMatch(error.message, /moonbase|uncle box|srv-/i, "the message names a server");
				return true;
			},
		);
		assert.equal(everything(site), before);
	});

refuses("a library is named after a server", /mention a server/, {
	change: (d) => { d.titles.titles[0].on["srv-aaa"].library = "Movies (moonbase)"; },
});
refuses("a title has a field nobody has seen before", /Unexpected fields: addedBy/, {
	change: (d) => { d.titles.titles[0].addedBy = "somebody"; },
});
refuses("a copy has a new field", /Unexpected fields: path/, {
	change: (d) => { d.titles.titles[0].on["srv-aaa"].path = "/volume/x"; },
});
refuses("the export doesn't list its servers", /doesn't list its servers/, { change: (d) => { delete d.index.servers; } });
refuses("the list shrank a lot", /Was a server offline/, { titles: 10 }, 100);

test("a shorter list goes through when told it's fine", () => {
	assert.match(refresh(rawExport("short"), { published: published("site-short", 100), shorterIsFine: true }), /10 titles \(it had 100\)/);
});

test("an export that was already used is skipped", () => {
	const site = published("site-old");
	const before = everything(site);
	assert.match(refresh(rawExport("old", { generatedAt: "2026-12-13 15:48 UTC" }), { published: site }), /Nothing new/);
	assert.equal(everything(site), before);
});

test("the list on the site right now is safe to publish", () => {
	assert.deepEqual(libraryProblems(), []);
});
