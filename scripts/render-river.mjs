// Turns the lazy-river hero (public/michaels-40th-hero.svg) into a looping
// animation: the floaters drift downstream, bob and sway, leave on the right
// and float back in on the left, and the water ripples run along with them.
// After the hero's own floaters come the extra Vegas and Zion characters from
// scripts/river-characters.mjs.
//
// It writes two files with the same name: public/michaels-40th-river.avif
// (about 0.3 MB, what nearly every phone shows) and public/michaels-40th-river.webp
// for older ones. They replaced a GIF that was 12 times bigger.
//
// Usage: node scripts/render-river.mjs   (takes about a minute)
// Needs Playwright's Chromium (preinstalled in the cloud container) and ffmpeg.
//
// The SVG stays the source of truth: change the picture there, then re-run this.

import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import process from "node:process";
import { EXTRA_FLOATERS } from "./river-characters.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const SRC = join(PUBLIC_DIR, "michaels-40th-hero.svg");
const OUT = join(PUBLIC_DIR, "michaels-40th-river");

const W = 1200; // SVG viewBox width
const H = 600;
// The hero's floaters are spread over HERO_SPAN, then the extra characters
// follow every EXTRA_GAP. One lap is longer than the picture is wide, so a
// floater is fully out of sight on the right before it reappears on the left.
const HERO_SPAN = 1500;
const EXTRA_GAP = 190;
const LAP = HERO_SPAN + EXTRA_GAP * EXTRA_FLOATERS.length + 100;
const FPS = 10;
const SECONDS = Math.round(LAP / 125); // one full lap, at a lazy ~125 px/s
const FRAMES = FPS * SECONDS;
const PAGES = 4; // browser pages drawing frames side by side

const svg = await readFile(SRC, "utf8");
const lines = svg.split("\n");

// The river channel is one <g clip-path="url(#chan)"> … </g> block. Inside it:
// ripple <path>s, then each floater as a pair of lines (a shadow group, then
// the floater group), each starting with <g transform="translate(X Y) …">.
const start = lines.findIndex((l) => l.startsWith('<g clip-path="url(#chan)">'));
const end = lines.indexOf("</g>", start);
if (start < 0 || end < 0) throw new Error("Couldn't find the river channel group in the SVG.");
const inner = lines.slice(start + 1, end);
const ripples = inner.filter((l) => l.startsWith("<path"));
const groups = inner.filter((l) => l.startsWith("<g transform="));
if (groups.length % 2 !== 0) throw new Error("Expected shadow/floater line pairs.");

const LEAD = /^<g transform="translate\((-?[\d.]+) (-?[\d.]+)\)(?: rotate\((-?[\d.]+)\))?">/;
const floaters = [];
for (let i = 0; i < groups.length; i += 2) {
	const [shadow, body] = [groups[i], groups[i + 1]];
	const s = shadow.match(LEAD);
	const b = body.match(LEAD);
	if (!s || !b) throw new Error(`Unexpected floater markup near: ${body.slice(0, 80)}`);
	floaters.push({
		lapX: (+b[1] * HERO_SPAN) / W - 150,
		shadow: { dx: +s[1] - +b[1], y: +s[2], rest: shadow.slice(s[0].length) },
		body: { y: +b[2], rot: +(b[3] ?? 0), rest: body.slice(b[0].length) },
	});
}
const shadowRest = floaters[0].shadow.rest;
EXTRA_FLOATERS.forEach((c, i) => {
	const y = c.far ? 242 : 386;
	floaters.push({
		lapX: HERO_SPAN - 150 + EXTRA_GAP * (i + 1),
		shadow: { dx: 8, y: y + 10, rest: shadowRest },
		body: { y, rot: c.rot, rest: `${c.markup}</g>` },
	});
});

const RIPPLE = /^<path d="M(-?[\d.]+) (-?[\d.]+)/;
const TAU = Math.PI * 2;
// Whole bob/sway cycles per lap (about one every 6 s and 4 s).
const BOB_SLOW = Math.max(1, Math.round(SECONDS / 6));
const BOB_FAST = Math.max(1, Math.round(SECONDS / 4));

/** Copies of something at x drifting by `shift`, wrapped every `span` so it re-enters on the left. */
function wrapped(x, shift, span = W) {
	const base = ((x + shift) % span + span) % span;
	return [base - span, base, base + span];
}

function frameSvg(f) {
	const t = f / FRAMES; // 0 … 1, loops seamlessly
	const out = [];
	// Ripples run a bit faster than the floaters (whole picture widths per lap).
	const rippleLaps = Math.max(1, Math.round((1.6 * LAP) / W));
	for (const r of ripples) {
		const m = r.match(RIPPLE);
		if (!m) continue;
		for (const x of wrapped(+m[1], rippleLaps * W * t)) {
			if (x < -60 || x > W + 60) continue;
			out.push(r.replace(RIPPLE, `<path d="M${x.toFixed(1)} ${m[2]}`));
		}
	}
	floaters.forEach((fl, i) => {
		// Each floater gets its own gentle bob, sway and drift, all whole cycles
		// per lap so frame FRAMES lines up with frame 0.
		const phase = i * 0.37;
		const dx = 10 * Math.sin(TAU * (BOB_SLOW * t + phase));
		const dy = 6 * Math.sin(TAU * (BOB_FAST * t + phase * 1.7));
		const sway = 9 * Math.sin(TAU * (BOB_SLOW * t + phase * 2.3));
		for (const x of wrapped(fl.lapX, LAP * t, LAP)) {
			if (x < -200 || x > W + 200) continue;
			const sx = x + fl.shadow.dx + dx;
			const sy = fl.shadow.y + dy * 0.6;
			out.push(`<g transform="translate(${sx.toFixed(1)} ${sy.toFixed(1)})">${fl.shadow.rest}`);
			const bx = x + dx;
			const by = fl.body.y + dy;
			const rot = fl.body.rot + sway;
			out.push(
				`<g transform="translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${rot.toFixed(1)})">${fl.body.rest}`,
			);
		}
	});
	return [...lines.slice(0, start + 1), ...out, ...lines.slice(end)].join("\n");
}

const work = await mkdtemp(join(tmpdir(), "river-"));
try {
	const browser = await chromium.launch();
	const drawFrames = async (first) => {
		const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
		await page.setContent(
			`<!doctype html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@700&display=block">
<style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block;width:${W}px;height:${H}px}</style>
</head><body><div id="s"></div></body></html>`,
			{ waitUntil: "networkidle" },
		);
		for (let f = first; f < FRAMES; f += PAGES) {
			await page.evaluate((markup) => {
				document.getElementById("s").innerHTML = markup;
			}, frameSvg(f));
			await page.evaluate(() => document.fonts.ready);
			await page.screenshot({ path: join(work, `f${String(f).padStart(4, "0")}.png`) });
		}
	};
	await Promise.all(Array.from({ length: PAGES }, (_, i) => drawFrames(i)));
	await browser.close();

	const encode = (width, options, file) =>
		execFileSync(
			"ffmpeg",
			[
				"-y", "-loglevel", "error",
				"-framerate", String(FPS),
				"-i", join(work, "f%04d.png"),
				"-vf", `scale=${width}:-2:flags=lanczos`,
				...options,
				"-loop", "0",
				file,
			],
			{ stdio: "inherit", env: { ...process.env, SVT_LOG: "1" } },
		);
	encode(960, ["-c:v", "libsvtav1", "-crf", "38", "-preset", "6", "-pix_fmt", "yuv420p"], `${OUT}.avif`);
	encode(640, ["-c:v", "libwebp_anim", "-quality", "45", "-compression_level", "4"], `${OUT}.webp`);
	console.log(`Wrote ${OUT}.avif and .webp (${FRAMES} frames, ${SECONDS}s loop).`);
} finally {
	await rm(work, { recursive: true, force: true });
}
