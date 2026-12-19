// Anonymizes the media-catalog export before it goes in public/.
//
// The export names each server (and uses those names as ids). Everything in
// public/ is served to anyone, so this rewrites both files so the data never
// says which server is which:
//   - the server marked `mine` becomes  id "mine",     name "My collection"
//   - every other server becomes        id "friend-a", name "Friend A", …
//     (in the order they appear in index.json)
//   - titles.json is re-keyed to those ids (`servers[]` and `on{}`)
//   - the `files.titles` path points at the new folder
//
// Usage (Node ≥ 22, no dependencies):
//   node scripts/anonymize-library-data.mjs <input-dir> [output-dir]
// <input-dir> holds the exporter's index.json + titles.json. output-dir
// defaults to public/data/library. Safe to re-run on already-anonymized data.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [inDir, outDir = "public/data/library"] = process.argv.slice(2);
if (!inDir) {
	console.error("Usage: node scripts/anonymize-library-data.mjs <input-dir> [output-dir]");
	process.exit(1);
}

const index = JSON.parse(await readFile(join(inDir, "index.json"), "utf8"));
const titlesDoc = JSON.parse(await readFile(join(inDir, "titles.json"), "utf8"));

// Real id -> neutral id/name, in index.json order.
const idMap = new Map();
let friend = 0;
for (const s of index.servers) {
	if (s.mine) {
		idMap.set(s.id, { id: "mine", name: "My collection" });
	} else {
		const letter = friend < 26 ? String.fromCharCode(65 + friend) : String(friend + 1);
		friend++;
		idMap.set(s.id, { id: `friend-${letter.toLowerCase()}`, name: `Friend ${letter}` });
	}
}
if ([...idMap.values()].filter((v) => v.id === "mine").length > 1) {
	throw new Error("More than one server is marked mine");
}

const anonIndex = {
	...index,
	servers: index.servers.map((s) => ({ ...s, ...idMap.get(s.id) })),
	files: { ...(index.files ?? {}), titles: "/data/library/titles.json" },
};

const unknown = new Set();
const titles = titlesDoc.titles.map((t) => {
	const on = {};
	const servers = [];
	for (const realId of t.servers) {
		const mapped = idMap.get(realId);
		if (!mapped) {
			unknown.add(realId);
			continue;
		}
		servers.push(mapped.id);
		if (t.on?.[realId]) on[mapped.id] = t.on[realId];
	}
	// Keep the exporter's key order: put `on` and `servers` back where they were.
	return { ...t, on, servers };
});
if (unknown.size) {
	throw new Error(`titles.json uses server ids missing from index.json: ${[...unknown].join(", ")}`);
}

// Final safety net: no real server id or name may survive anywhere.
const realStrings = index.servers.flatMap((s) => [s.id, s.name]).filter(
	(v) => v && !/^(mine|friend-[a-z]+|My collection|Friend [A-Z]+)$/.test(v),
);

// index.json: pretty-printed. titles.json: one title per line, as exported.
const { titles: _ignored, ...titlesRest } = titlesDoc;
const indexOut = `${JSON.stringify(anonIndex, null, 1)}\n`;
const head = Object.keys(titlesRest).length
	? `${JSON.stringify(titlesRest).slice(0, -1)},"titles":[\n`
	: `{"titles":[\n`;
const titlesOut = `${head}${titles.map((t) => JSON.stringify(t)).join(",\n")}\n]}\n`;

for (const [file, text] of [["index.json", indexOut], ["titles.json", titlesOut]]) {
	for (const real of realStrings) {
		if (text.includes(`"${real}"`)) {
			throw new Error(`${file} still contains the server id/name "${real}"`);
		}
	}
}

await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, "index.json"), indexOut);
await writeFile(join(outDir, "titles.json"), titlesOut);
console.log(
	`Wrote ${outDir}: ${anonIndex.servers.length} servers (${anonIndex.servers.map((s) => s.id).join(", ")}), ${titles.length} titles.`,
);
