#!/usr/bin/env node
// Update the Movie Library from a raw export:
//
//     node scripts/refresh-library.mjs <folder with the export's index.json and titles.json>
//
// It takes the server names out, checks that none are left, and only then
// replaces the files in public/data/library/. If anything looks wrong it stops
// and changes nothing. GitHub runs it every Sunday
// (.github/workflows/library-refresh.yml). It never prints a server's name.
//
// It also stops if the new list is much shorter than the current one, which
// usually means a server was offline during the export. If the list really did
// shrink, add --shorter-is-fine.

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { leakCount, libraryProblems, serverSecrets } from "./check-library-data.mjs";

const SCRIPTS = fileURLToPath(new URL(".", import.meta.url));
const PUBLISHED = fileURLToPath(new URL("../public/data/library", import.meta.url));
const KEEP_AT_LEAST = 0.8;

const read = (dir, file) => JSON.parse(readFileSync(join(dir, file), "utf8"));
/** "2026-12-20 15:48 UTC" sorts by date as plain text. */
const madeAt = (dir) => String(read(dir, "index.json").generatedAt ?? "");

/** Returns a sentence about what happened. Throws, changing nothing, if the export can't be published. */
export function refresh(rawDir, { published = PUBLISHED, shorterIsFine = false } = {}) {
	for (const file of ["index.json", "titles.json"]) {
		if (!existsSync(join(rawDir, file))) throw new Error(`There's no ${file} in the export.`);
	}
	const raw = read(rawDir, "index.json");
	if (serverSecrets(raw).length === 0) {
		throw new Error("The export doesn't list its servers, so there's no way to check that their names are gone.");
	}
	if (madeAt(rawDir) <= madeAt(published)) return `Nothing new: the library already has the export from ${madeAt(published)}.`;

	const temp = mkdtempSync(join(tmpdir(), "library-"));
	try {
		const clean = join(temp, "public/data/library");
		execFileSync(process.execPath, [join(SCRIPTS, "anonymize-library-data.mjs"), rawDir, clean], { stdio: ["ignore", "ignore", "inherit"] });

		const problems = libraryProblems(temp);
		const leaks = leakCount(raw, clean);
		if (leaks > 0) problems.push(`${leaks} values still mention a server.`);
		if (problems.length > 0) throw new Error(`The cleaned export isn't safe to publish:\n- ${problems.join("\n- ")}`);

		const before = read(published, "titles.json").titles.length;
		const after = read(clean, "titles.json").titles.length;
		if (after < before * KEEP_AT_LEAST && !shorterIsFine) {
			throw new Error(`The new list has ${after} titles and the current one has ${before}. Was a server offline? Nothing was changed.`);
		}
		cpSync(clean, published, { recursive: true });
		return `Updated the Movie Library: ${after} titles (it had ${before}), from the export of ${madeAt(published)}.`;
	} finally {
		rmSync(temp, { recursive: true, force: true });
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const args = process.argv.slice(2);
	const rawDir = args.find((a) => !a.startsWith("--"));
	try {
		if (!rawDir) throw new Error("Which folder is the export in? node scripts/refresh-library.mjs <folder>");
		console.log(refresh(rawDir, { shorterIsFine: args.includes("--shorter-is-fine") }));
	} catch (error) {
		console.error(`Not updated. ${error.message}`);
		process.exit(1);
	}
}
