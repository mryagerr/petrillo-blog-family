#!/usr/bin/env node
// Add real photos to an event.
//
//     node scripts/add-photos.mjs japan-june-2026 "torii.jpg=Walking through the red gates" "fuji.jpg=Mt. Fuji from the boat"
//
// After each file comes "=" and what's in the picture, for people who can't see
// it. No last names, please.
//
// Every photo is turned the right way up, shrunk, and saved without its hidden
// data (where it was taken, when, with which phone). The copies go in
// public/photos/<event>/ and are listed in src/data/photos.json; the event page,
// the homepage and the year page pick them up from there. They only show to
// people with the family link.
//
//     node scripts/add-photos.mjs japan-june-2026             # list its photos
//     node scripts/add-photos.mjs japan-june-2026 --remove 2  # take one off
//
// The first photo is the one the homepage shows. Remember to commit.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const sharp = createRequire(import.meta.url)("sharp"); // comes with Astro

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = join(ROOT, "src/data/photos.json");
const FULL = 1600; // longest side, in pixels
const SMALL = 720;

function stop(message) {
	console.error(message);
	process.exit(1);
}

/** The site's lock doesn't cover GitHub: in a public repo, anyone can see the photos. */
function stopIfRepoIsPublic() {
	let repo;
	let answer;
	try {
		const remote = execFileSync("git", ["-C", ROOT, "remote", "get-url", "origin"]).toString().trim();
		repo = remote.match(/([^/:]+\/[^/]+?)(?:\.git)?$/)?.[1];
		answer = JSON.parse(execFileSync("curl", ["-sS", "--max-time", "15", `https://api.github.com/repos/${repo}`]).toString());
	} catch {
		stop("Couldn't ask GitHub whether the repository is private, so no photos were added. Try again when you're online.");
	}
	// A private repository looks missing to strangers.
	const hidden = answer.private === true || answer.message === "Not Found";
	if (!hidden) {
		stop(
			`The GitHub repository ${repo} looks public, so anyone could see the photos there.\n` +
				"Make it private first: GitHub → the repository → Settings → General → Danger Zone → Change visibility.",
		);
	}
}

const [eventId, ...rest] = process.argv.slice(2);
if (!eventId) stop('Which event? For example: node scripts/add-photos.mjs japan-june-2026 "torii.jpg=The red gates"');
const isEvent = ["md", "mdx"].some((ext) => existsSync(join(ROOT, "src/content/events", `${eventId}.${ext}`)));
if (!/^[\w-]+$/.test(eventId) || !isEvent) stop(`There's no event called "${eventId}" in src/content/events/.`);

const manifest = JSON.parse(await readFile(MANIFEST, "utf8"));
const photos = manifest[eventId] ?? [];
const folder = join(ROOT, "public/photos", eventId);

async function save() {
	if (photos.length > 0) manifest[eventId] = photos;
	else delete manifest[eventId];
	const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
	await writeFile(MANIFEST, `${JSON.stringify(sorted, null, "\t")}\n`);
}
function list() {
	if (photos.length === 0) console.log(`No photos on ${eventId} yet.`);
	photos.forEach((p, i) => console.log(`${i + 1}. ${p.alt}`));
}

if (rest.length === 0) {
	list();
} else if (rest[0] === "--remove") {
	const n = Number(rest[1]);
	const photo = photos[n - 1];
	if (!photo) stop(`Give the photo's number, 1 to ${photos.length}.`);
	photos.splice(n - 1, 1);
	await Promise.all([photo.src, photo.thumb].map((p) => rm(join(ROOT, "public", p), { force: true })));
	await save();
	console.log(`Took off "${photo.alt}".`);
	list();
} else {
	const wanted = rest.map((arg) => {
		const at = arg.indexOf("=");
		const file = at < 0 ? arg : arg.slice(0, at);
		const alt = at < 0 ? "" : arg.slice(at + 1).trim();
		if (!alt) stop(`Say what's in ${basename(file)}, like this: "${file}=Two kids on a beach"`);
		if (!existsSync(file)) stop(`Can't find ${file}.`);
		return { file, alt };
	});
	stopIfRepoIsPublic();
	await mkdir(folder, { recursive: true });

	for (const { file, alt } of wanted) {
		const original = await readFile(file);
		// A name nobody can guess, and the same photo twice is only added once.
		const name = createHash("sha256").update(original).digest("hex").slice(0, 16);
		const src = `/photos/${eventId}/${name}.webp`;
		if (photos.some((p) => p.src === src)) {
			console.log(`Already there: ${basename(file)}`);
			continue;
		}
		let full;
		let small;
		try {
			const upright = sharp(original).rotate();
			const shrink = (side, quality) =>
				upright
					.clone()
					.resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
					.webp({ quality })
					.toBuffer({ resolveWithObject: true });
			[full, small] = await Promise.all([shrink(FULL, 82), shrink(SMALL, 78)]);
		} catch {
			stop(`Can't read ${basename(file)}. If it came from an iPhone as .HEIC, send it as a JPEG instead.`);
		}
		// Never save a photo that still carries hidden data.
		for (const { data } of [full, small]) {
			const m = await sharp(data).metadata();
			if (m.exif || m.xmp || m.iptc) stop(`${basename(file)} still has hidden data in it. Nothing was saved.`);
		}
		const thumb = `/photos/${eventId}/${name}-small.webp`;
		await writeFile(join(ROOT, "public", src), full.data);
		await writeFile(join(ROOT, "public", thumb), small.data);
		photos.push({ src, thumb, width: full.info.width, height: full.info.height, alt });
		console.log(`Added ${basename(file)} (${Math.round(full.data.length / 1024)} KB)`);
	}
	await save();
	list();
}
