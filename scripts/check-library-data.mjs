// The Movie Library must never say which server has a title or who owns it.
// The build runs this check first (see astro.config.mjs) and stops if the raw
// export is in public/, or if the published data isn't the anonymized kind.
//
// Run it by hand against a raw export to be sure no server name got through:
//
//     node scripts/check-library-data.mjs <raw-export-dir>
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DATA = join(ROOT, "public/data/library");

// Every field the published files may have. Anything else is refused, so a new
// field in the export can't slip through unnoticed.
const INDEX_KEYS = ["generatedAt", "schemaVersion", "totals", "libraries", "files"];
const LIBRARY_KEYS = ["name", "type", "titles", "episodes", "tracks", "sizeGb"];
const TITLE_KEYS = [
	"kind", "title", "year", "genres", "contentRating", "rating", "audienceRating",
	"studio", "durationMin", "released", "copies",
];
const COPY_KEYS = [
	"library", "resolution", "sizeGb", "versions", "seasons", "episodes", "added", "albums",
];
const ALBUM_KEYS = ["title", "year", "tracks"];

const extras = (thing, allowed) => Object.keys(thing).filter((k) => !allowed.includes(k));

/** Problems with the published data, in words. Never repeats a server's name. */
export function libraryProblems(root = ROOT) {
	const problems = [];
	const dir = join(root, "public/data/library");
	if (existsSync(join(root, "public/data/plex"))) {
		problems.push(
			"public/data/plex/ is the raw export, with server names in it. Delete it and run scripts/anonymize-library-data.mjs instead.",
		);
	}
	const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8"));
	const { titles } = JSON.parse(readFileSync(join(dir, "titles.json"), "utf8"));
	if (index.schemaVersion !== 2) problems.push("index.json isn't the anonymized kind (schema 2).");

	const unknown = new Set([
		...extras(index, INDEX_KEYS),
		...index.libraries.flatMap((l) => extras(l, LIBRARY_KEYS)),
		...titles.flatMap((t) => [
			...extras(t, TITLE_KEYS),
			...t.copies.flatMap((c) => [
				...extras(c, COPY_KEYS),
				...(c.albums ?? []).flatMap((a) => extras(a, ALBUM_KEYS)),
			]),
		]),
	]);
	if (unknown.size > 0) problems.push(`Unexpected fields: ${[...unknown].sort().join(", ")}.`);
	return problems;
}

/** Every string that isn't a title: the places a server's name could hide. */
function* hidingPlaces(index, titles) {
	yield index.generatedAt;
	for (const l of index.libraries) yield l.name;
	for (const path of Object.values(index.files ?? {})) yield path;
	for (const t of titles) for (const c of t.copies) yield c.library;
}

/** Server names and ids from a raw export. */
export function serverSecrets(rawIndex) {
	return (rawIndex.servers ?? [])
		.flatMap((s) => Object.values(s))
		.filter((v) => typeof v === "string")
		.map((v) => v.toLowerCase().trim())
		.filter((v) => v.length >= 3 && !/^\d{4}-\d{2}-\d{2}/.test(v));
}

/** How many published values mention a server from the raw export. */
export function leakCount(rawIndex, dir = DATA) {
	const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8"));
	const { titles } = JSON.parse(readFileSync(join(dir, "titles.json"), "utf8"));
	const secrets = serverSecrets(rawIndex);
	let leaks = 0;
	for (const value of hidingPlaces(index, titles)) {
		const text = String(value ?? "").toLowerCase();
		if (secrets.some((s) => text.includes(s))) leaks += 1;
	}
	return leaks;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const problems = libraryProblems();
	const rawDir = process.argv[2];
	if (rawDir) {
		const raw = JSON.parse(readFileSync(join(rawDir, "index.json"), "utf8"));
		if (serverSecrets(raw).length === 0) problems.push("The raw export lists no servers, so there was nothing to check against.");
		const leaks = leakCount(raw);
		if (leaks > 0) problems.push(`${leaks} published values mention a server.`);
	}
	if (problems.length > 0) {
		console.error(`Movie Library data is NOT safe to publish:\n- ${problems.join("\n- ")}`);
		process.exit(1);
	}
	console.log(`Movie Library data is safe to publish${rawDir ? " (checked against the raw export)" : ""}.`);
}
