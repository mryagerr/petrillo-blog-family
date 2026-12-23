// Every page and picture an event points at really exists, so a typo can't
// leave a dead link on the homepage. Run with: npm test
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { OPEN_PAGES } from "../src/lib/access.ts";

const root = new URL("..", import.meta.url);
const there = (path: string) => existsSync(new URL(path, root));
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const events = readdirSync(new URL("src/content/events", root))
	.filter((f) => /\.mdx?$/.test(f))
	.map((f) => ({
		id: f.replace(/\.mdx?$/, ""),
		text: read(`src/content/events/${f}`),
		frontmatter: read(`src/content/events/${f}`).split(/^---$/m)[1] ?? "",
	}));
const field = (frontmatter: string, name: string) =>
	new RegExp(`^${name}:\\s*"?([^"\\n]+)"?`, "m").exec(frontmatter)?.[1].trim();

/** Whether an address on this site leads to a page or a file. */
function works(address: string): boolean {
	const path = address.replace(/[?#].*$/, "");
	const name = path.replace(/^\/|\/$/g, "");
	const [folder, slug] = name.split("/");
	return (
		name === "" ||
		there(`public/${name}`) ||
		["", ".ts", ".astro", "/index.astro"].some((end) => end && there(`src/pages/${name}${end}`)) ||
		(["events", "sign"].includes(folder) && events.some((e) => e.id === slug?.replace(/\.ics$/, ""))) ||
		(/^20\d\d$/.test(name) && there("src/pages/[year].astro"))
	);
}

test("events link to pages that exist", () => {
	assert.ok(events.length > 0);
	for (const { id, text, frontmatter } of events) {
		const addresses = [
			field(frontmatter, "inviteUrl"),
			...[...frontmatter.matchAll(/url: "(\/[^"]*)"/g)].map((m) => m[1]),
			...[...text.matchAll(/\]\((\/[^)\s]*)/g)].map((m) => m[1]),
		].filter((a) => a !== undefined);
		for (const address of addresses) assert.ok(works(address), `${id} links to ${address}, which isn't there`);
	}
	assert.equal(works("/nye-2062/"), false, "the test itself notices a typo");
});

test("every hero drawing has its still pictures", () => {
	for (const { id, frontmatter } of events) {
		const hero = field(frontmatter, "heroImage");
		if (!hero?.endsWith("-hero.svg")) continue;
		const name = hero.slice(1, -".svg".length);
		for (const file of [`public/${name}.svg`, `public/${name}.png`, `public/thumbs/${name}.webp`]) {
			assert.ok(there(file), `${id} needs ${file}. Run: node scripts/render-share-images.mjs ${name}`);
		}
		const moving = field(frontmatter, "heroAnimation");
		if (moving) assert.ok(there(`public${moving}`), `${id} needs public${moving}`);
	}
});

test("pages that open without the family link exist, and none is the photo sign", () => {
	for (const page of OPEN_PAGES) assert.ok(works(page), page);
	assert.ok(!OPEN_PAGES.some((p) => p.startsWith("/sign/")), "the sign shows the album link");
});

test("photos belong to events", () => {
	for (const id of Object.keys(JSON.parse(read("src/data/photos.json")))) {
		assert.ok(events.some((e) => e.id === id), `photos.json has photos for ${id}, which isn't an event`);
	}
});
