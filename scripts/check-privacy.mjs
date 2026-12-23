#!/usr/bin/env node
// Looks for things that must never be in this repository or on the site: phone
// numbers, personal email addresses, home addresses, the family link's key,
// photos that still say where they were taken, and a few more.
//
//     node scripts/check-privacy.mjs
//
// GitHub runs it on every change (.github/workflows/check.yml). It says where a
// problem is and what kind, but never repeats what it found: logs get read too.
//
// Something flagged by mistake? A public place's street address is fine: put
// <!-- public place --> on the same line.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { normalizeKey } from "../src/lib/access.ts";
import { libraryProblems } from "./check-library-data.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const PHONE = /(?<![\w./-])(?:\+?1[-. ])?(?:\([2-9]\d{2}\) ?|[2-9]\d{2}[-. ])\d{3}[-. ]\d{4}(?![\w-])/;
const PERSONAL_EMAIL =
	/[\w.+-]+@(?:gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|mac|aol|comcast|att|sbcglobal|verizon|cox|proton|protonmail|pm)\.[a-z]{2,}/i;
const STREET =
	/\b\d{1,5} (?:[NSEW]\.? )?(?:[A-Z][\w'’]+ ){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd|Way|Place|Pl|Circle|Cir|Terrace|Ter|Trail|Parkway|Pkwy)\b/;
const SECRET =
	/\b(?:tly-\w{16,}|AIza[\w-]{30,}|gh[pousr]_\w{30,}|github_pat_\w{30,}|sk-[\w-]{20,}|AKIA[0-9A-Z]{16}|xox[abp]-[\w-]{10,})|-----BEGIN [A-Z ]*PRIVATE KEY-----/;
const PLACEHOLDER = /\[\s*(?:placeholder|todo|tbd|insert|fill in)\b[^\]]*\]|\blorem ipsum\b|\bFIXME\b/i;
/** Long enough to be a key: letters and digits, maybe with dashes between. */
const KEY_SHAPED = /[A-Za-z0-9](?:[–—-]?[A-Za-z0-9]){15,}/g;

const FOR_GUESTS = /^src\/(?:content|pages|components|layouts)\//;
const THE_40TH = /michaels-40th[^/]*\.(?:md|astro)$/;
const TEXT = /\.(?:md|mdx|astro|ts|tsx|js|mjs|cjs|json|jsonc|css|html|txt|svg|ya?ml|toml)$|(?:^|\/)\.[\w.]+$/;
const PICTURE = /\.(?:jpe?g|png|webp|avif|gif|heic|heif|tiff?)$/i;

/** Is this the family link's key? Compared by fingerprint, so this script doesn't need to know it. */
function isFamilyKey(text, fingerprints) {
	const key = normalizeKey(text);
	return !!key && fingerprints.includes(createHash("sha256").update(`petrillo-family-link:${key}`).digest("hex"));
}

/** Problems in one text file, as { line, problem }. */
export function textProblems(path, text, fingerprints = []) {
	const found = [];
	const homeIsPrivate = /^locationPrivate:\s*true\b/m.test(text);
	text.split("\n").forEach((line, i) => {
		const add = (problem) => found.push({ line: i + 1, problem });
		if ((line.match(KEY_SHAPED) ?? []).some((word) => isFamilyKey(word, fingerprints))) {
			add("This is the family link's key. Take it out, then make a new link: node scripts/new-family-link.mjs");
		}
		if (SECRET.test(line)) add("This looks like a password or API key. Take it out, and replace it where it came from.");
		if (path.endsWith(".svg")) return; // drawings are full of numbers
		if (PHONE.test(line)) add("This looks like a phone number.");
		if (PERSONAL_EMAIL.test(line)) add("This looks like somebody's personal email address.");
		const privateField = homeIsPrivate && /^fullAddress:/.test(line);
		if (STREET.test(line) && !privateField && !line.includes("<!-- public place -->")) {
			add("This looks like a street address. A home address belongs in fullAddress, with locationPrivate: true.");
		}
		if (FOR_GUESTS.test(path) && PLACEHOLDER.test(line)) add("A placeholder was left in.");
		if (THE_40TH.test(path) && /docs\.google\.com\/forms|forms\.gle/.test(line)) {
			add("Sign-ups for the 40th go through Tally only. The old Google Form is retired.");
		}
	});
	return found;
}

/** Problems with one picture in public/, given what's hidden in the file. */
export function pictureProblems(path, hidden, listed) {
	const found = [];
	const inPhotos = path.startsWith("public/photos/");
	if (/\.(?:jpe?g|heic|heif)$/i.test(path) && !inPhotos) {
		found.push("A photo here opens without the family link. Add photos with scripts/add-photos.mjs.");
	}
	if (inPhotos && !listed.has(path)) found.push("This photo isn't in src/data/photos.json. Add photos with scripts/add-photos.mjs.");
	if (hidden.length > 0) found.push(`This picture still has hidden data (${hidden.join(", ")}), maybe where it was taken.`);
	return found;
}

/** The kinds of hidden data in a picture: camera details, location, captions. */
async function hiddenData(file) {
	const { default: sharp } = await import("sharp"); // comes with Astro
	try {
		const meta = await sharp(file).metadata();
		return ["exif", "xmp", "iptc"].filter((kind) => meta[kind]);
	} catch {
		// Some moving pictures can't be opened that way: look for the labels.
		const bytes = readFileSync(file);
		return ["Exif", "application/rdf+xml"].filter((label) => bytes.includes(label));
	}
}

async function check() {
	const read = (path) => readFileSync(join(ROOT, path), "utf8");
	const fingerprints = JSON.parse(read("src/data/family-link.json")).keys;
	const photos = Object.values(JSON.parse(read("src/data/photos.json"))).flat();
	const listed = new Set(photos.flatMap((p) => [`public${p.src}`, `public${p.thumb}`]));

	const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" })
		.split("\0")
		.filter((path) => path && existsSync(join(ROOT, path)));
	const problems = libraryProblems(ROOT).map((problem) => ({ path: "public/data/library", problem }));

	for (const path of files) {
		// Titles of thousands of movies and packages, checked in their own ways.
		if (path.startsWith("public/data/") || path === "package-lock.json") continue;
		if (TEXT.test(path)) {
			for (const p of textProblems(path, read(path), fingerprints)) problems.push({ path, ...p });
		} else if (PICTURE.test(path) && path.startsWith("public/")) {
			const hidden = await hiddenData(join(ROOT, path));
			for (const problem of pictureProblems(path, hidden, listed)) problems.push({ path, problem });
		}
	}
	for (const path of listed) {
		if (!existsSync(join(ROOT, path))) problems.push({ path, problem: "src/data/photos.json lists this photo, but it isn't there." });
	}
	if (!/name="robots"[^>]*noindex/.test(read("src/components/BaseHead.astro"))) {
		problems.push({ path: "src/components/BaseHead.astro", problem: "Pages must tell search engines to stay away (noindex)." });
	}
	return { problems, count: files.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { problems, count } = await check();
	for (const { path, line, problem } of problems) {
		console.error(`${path}${line ? `:${line}` : ""}  ${problem}`);
		// Shows the problem right on the change in GitHub.
		if (process.env.GITHUB_ACTIONS) console.log(`::error file=${path}${line ? `,line=${line}` : ""}::${problem}`);
	}
	if (problems.length > 0) process.exit(1);
	console.log(`Privacy check passed: ${count} files, nothing private in them.`);
}
