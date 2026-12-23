#!/usr/bin/env node
// Render each event's SVG hero image to a PNG for chat link previews.
//
// Why: iMessage, WhatsApp, Slack, Facebook and friends do not show SVG images
// in link previews. For every `public/*-hero.svg` this writes a matching
// `public/*-hero.png` (1200 × 630, the standard link-preview size). BaseHead
// then uses that PNG as the page's preview image, so each event page (and its
// invitation page) gets its own picture instead of the generic site preview.
//
// Run it again whenever you add or change a hero SVG:
//
//     node scripts/render-share-images.mjs            # every hero SVG
//     node scripts/render-share-images.mjs nye-2026   # only matching names
//
// Needs Playwright with Chromium (`require('playwright')`). It is not a site
// dependency; install it on your machine if needed (`npx playwright install
// chromium` after `npm i -D playwright`), or ask Claude to run it.

import { readdir, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const WIDTH = 1200;
const HEIGHT = 630;

const filters = process.argv.slice(2);
const svgs = (await readdir(PUBLIC_DIR))
	.filter((f) => f.endsWith("-hero.svg"))
	.filter((f) => filters.length === 0 || filters.some((x) => f.includes(x)))
	.sort();

if (svgs.length === 0) {
	console.error("No matching public/*-hero.svg files.");
	process.exit(1);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });

for (const file of svgs) {
	let svg = await readFile(join(PUBLIC_DIR, file), "utf8");
	// Fill the 1200 × 630 frame edge to edge (the heroes are 2:1, so this
	// trims a sliver off the left and right rather than leaving bars).
	svg = svg.replace(
		/<svg\b/,
		`<svg width="${WIDTH}" height="${HEIGHT}" preserveAspectRatio="xMidYMid slice"`,
	);
	// Inline the SVG in a page so any web fonts it names (e.g. Fredoka) load.
	const html = `<!doctype html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&display=block">
<style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block}
/* Hero SVGs animate; a link preview is the still drawing. */
*{animation:none!important}</style>
</head><body>${svg}</body></html>`;
	await page.setContent(html, { waitUntil: "networkidle" });
	await page.evaluate(() => document.fonts.ready);
	const out = join(PUBLIC_DIR, file.replace(/\.svg$/, ".png"));
	await page.screenshot({ path: out, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
	console.log(`wrote public/${file.replace(/\.svg$/, ".png")}`);
}

await browser.close();
