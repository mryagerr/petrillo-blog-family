// Anonymizes the media-catalog export before it goes in public/.
//
// Everything in public/ is served to anyone, so the published data must not
// say which server (or whose server) has a title. The export (schema v1) lists
// servers with names, ids and a `mine` flag; this script writes schema v2,
// which has no servers at all:
//
//   index.json   { generatedAt, schemaVersion: 2, totals, libraries[], files }
//                libraries[] is grouped by library NAME across all servers:
//                { name, type, titles (unique), episodes?, tracks?, sizeGb? }
//   titles.json  { generatedAt?, titles[] } where each title has `copies[]`
//                (library, resolution, size, seasons, episodes, versions,
//                added, albums) instead of `servers[]` + `on{}`. Copies are
//                ordered by date added, so their order says nothing about
//                which server they came from.
//
// To update the site, run scripts/refresh-library.mjs instead: it uses this
// script and checks the result before anything is replaced.
//
// Usage (Node ≥ 22, no dependencies):
//   node scripts/anonymize-library-data.mjs <input-dir> [output-dir]
// <input-dir> holds the exporter's index.json + titles.json. output-dir
// defaults to public/data/library. Re-running it on its own output is safe.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [inDir, outDir = "public/data/library"] = process.argv.slice(2);
if (!inDir) {
	console.error("Usage: node scripts/anonymize-library-data.mjs <input-dir> [output-dir]");
	process.exit(1);
}

const index = JSON.parse(await readFile(join(inDir, "index.json"), "utf8"));
const titlesDoc = JSON.parse(await readFile(join(inDir, "titles.json"), "utf8"));

const round1 = (n) => Math.round(n * 10) / 10;

/** v1 title -> v2 title. v2 titles pass through unchanged. */
function toV2(t) {
	if (Array.isArray(t.copies)) return t;
	const copies = (t.servers ?? [])
		.map((id) => t.on?.[id])
		.filter((c) => c !== undefined)
		.sort(
			(a, b) =>
				(a.added ?? "").localeCompare(b.added ?? "") ||
				(a.library ?? "").localeCompare(b.library ?? "") ||
				(b.sizeGb ?? 0) - (a.sizeGb ?? 0),
		);
	const { servers: _s, on: _o, ...rest } = t;
	return { ...rest, copies };
}

const titles = titlesDoc.titles.map(toV2);

// Libraries grouped by name. Title counts are unique titles with at least one
// copy in a library of that name; episodes / tracks / size are summed.
const libs = new Map();
for (const t of titles) {
	const seen = new Set();
	for (const c of t.copies) {
		let lib = libs.get(c.library);
		if (!lib) {
			lib = { name: c.library, type: t.kind, titles: 0, episodes: 0, tracks: 0, sizeGb: 0 };
			libs.set(c.library, lib);
		}
		if (!seen.has(c.library)) {
			lib.titles++;
			seen.add(c.library);
		}
		lib.episodes += c.episodes ?? 0;
		lib.tracks += (c.albums ?? []).reduce((n, a) => n + (a.tracks ?? 0), 0);
		lib.sizeGb += c.sizeGb ?? 0;
	}
}
// Prefer the export's own episode/track/size figures, summed by library name,
// since titles.json omits some (e.g. sizes for music).
if (Array.isArray(index.servers)) {
	const byName = new Map();
	for (const s of index.servers) {
		for (const l of s.libraries ?? []) {
			const agg = byName.get(l.name) ?? { episodes: 0, tracks: 0, sizeGb: 0, hasSize: false };
			agg.episodes += l.episodes ?? 0;
			agg.tracks += l.tracks ?? 0;
			if (l.sizeGb !== undefined) {
				agg.sizeGb += l.sizeGb;
				agg.hasSize = true;
			}
			byName.set(l.name, agg);
		}
	}
	for (const [name, agg] of byName) {
		const lib = libs.get(name);
		if (!lib) continue;
		lib.episodes = agg.episodes;
		lib.tracks = agg.tracks;
		lib.sizeGb = agg.hasSize ? agg.sizeGb : 0;
	}
} else if (Array.isArray(index.libraries)) {
	for (const l of index.libraries) {
		const lib = libs.get(l.name);
		if (!lib) continue;
		lib.episodes = l.episodes ?? 0;
		lib.tracks = l.tracks ?? 0;
		lib.sizeGb = l.sizeGb ?? 0;
	}
}
const libraries = [...libs.values()]
	.sort((a, b) => a.name.localeCompare(b.name))
	.map(({ episodes, tracks, sizeGb, ...l }) => ({
		...l,
		...(episodes ? { episodes } : {}),
		...(tracks ? { tracks } : {}),
		...(sizeGb ? { sizeGb: round1(sizeGb) } : {}),
	}));

const byKind = { movie: 0, show: 0, artist: 0 };
for (const t of titles) byKind[t.kind] = (byKind[t.kind] ?? 0) + 1;
const sizeGb = libraries.reduce((n, l) => n + (l.sizeGb ?? 0), 0);

const anonIndex = {
	generatedAt: index.generatedAt,
	schemaVersion: 2,
	totals: {
		uniqueTitles: titles.length,
		byKind,
		episodes: libraries.reduce((n, l) => n + (l.episodes ?? 0), 0),
		tracks: libraries.reduce((n, l) => n + (l.tracks ?? 0), 0),
		...(sizeGb ? { sizeGb: round1(sizeGb) } : {}),
	},
	libraries,
	files: { titles: "/data/library/titles.json" },
};

// index.json: pretty-printed. titles.json: one title per line.
const { titles: _t, ...titlesRest } = titlesDoc;
const indexOut = `${JSON.stringify(anonIndex, null, 1)}\n`;
const head = Object.keys(titlesRest).length
	? `${JSON.stringify(titlesRest).slice(0, -1)},"titles":[\n`
	: `{"titles":[\n`;
const titlesOut = `${head}${titles.map((t) => JSON.stringify(t)).join(",\n")}\n]}\n`;

// Safety net: no server ids, names or ownership may survive anywhere.
const forbidden = ['"servers"', '"on"', '"mine"'];
for (const s of index.servers ?? []) {
	forbidden.push(`"${s.id}"`, `"${s.name}"`);
}
for (const [file, text] of [["index.json", indexOut], ["titles.json", titlesOut]]) {
	for (const f of forbidden) {
		// Don't repeat what it found: this can end up in a log.
		if (text.includes(f)) throw new Error(`${file} would still say which server has a title.`);
	}
}

await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, "index.json"), indexOut);
await writeFile(join(outDir, "titles.json"), titlesOut);
console.log(
	`Wrote ${outDir}: ${titles.length} titles, ${libraries.length} libraries (${libraries.map((l) => l.name).join(", ")}).`,
);
