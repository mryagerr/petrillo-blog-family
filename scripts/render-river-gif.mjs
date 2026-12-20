// Turns the lazy-river hero (public/michaels-40th-hero.svg) into a looping
// animated GIF (public/michaels-40th-river.gif): the floaters drift downstream,
// bob and sway, leave on the right and float back in on the left, and the
// water ripples run along with them.
//
// Usage: node scripts/render-river-gif.mjs
// Needs Playwright's Chromium (preinstalled in the cloud container) and ffmpeg.
//
// The SVG stays the source of truth: change the picture there, then re-run this.

import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const SRC = join(PUBLIC_DIR, "michaels-40th-hero.svg");
const OUT = join(PUBLIC_DIR, "michaels-40th-river.gif");

const W = 1200; // SVG viewBox width
const H = 600;
// One lap is longer than the picture is wide, so a floater is fully out of
// sight on the right before it reappears on the left (never on both edges).
const LAP = 1500;
const OUT_WIDTH = 720; // GIF width in pixels (height follows, 2:1)
const FPS = 12;
const SECONDS = 12; // one full lap
const FRAMES = FPS * SECONDS;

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
		shadow: { x: +s[1], y: +s[2], rest: shadow.slice(s[0].length) },
		body: { x: +b[1], y: +b[2], rot: +(b[3] ?? 0), rest: body.slice(b[0].length) },
	});
}

const RIPPLE = /^<path d="M(-?[\d.]+) (-?[\d.]+)/;
const TAU = Math.PI * 2;

/** Copies of something at x drifting by `shift`, wrapped every `span` so it re-enters on the left. */
function wrapped(x, shift, span = W) {
	const base = ((x + shift) % span + span) % span;
	return [base - span, base, base + span];
}

function frameSvg(f) {
	const t = f / FRAMES; // 0 … 1, loops seamlessly
	const out = [];
	// Ripples run a bit faster than the floaters (two widths per lap).
	for (const r of ripples) {
		const m = r.match(RIPPLE);
		if (!m) continue;
		for (const x of wrapped(+m[1], 2 * W * t)) {
			if (x < -60 || x > W + 60) continue;
			out.push(r.replace(RIPPLE, `<path d="M${x.toFixed(1)} ${m[2]}`));
		}
	}
	floaters.forEach((fl, i) => {
		// Each floater gets its own gentle bob, sway and drift, all whole cycles
		// per lap so frame FRAMES lines up with frame 0.
		const phase = i * 0.37;
		const dx = 10 * Math.sin(TAU * (2 * t + phase));
		const dy = 6 * Math.sin(TAU * (3 * t + phase * 1.7));
		const sway = 9 * Math.sin(TAU * (2 * t + phase * 2.3));
		// Spread the floaters over the whole lap so the spacing stays even.
		for (const x of wrapped((fl.body.x * LAP) / W - 150, LAP * t, LAP)) {
			if (x < -200 || x > W + 200) continue;
			const sx = x + (fl.shadow.x - fl.body.x) + dx;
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

const work = await mkdtemp(join(tmpdir(), "river-gif-"));
try {
	const browser = await chromium.launch();
	const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
	await page.setContent(
		`<!doctype html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@700&display=block">
<style>html,body{margin:0;padding:0;overflow:hidden}svg{display:block;width:${W}px;height:${H}px}</style>
</head><body><div id="s"></div></body></html>`,
		{ waitUntil: "networkidle" },
	);
	for (let f = 0; f < FRAMES; f++) {
		await page.evaluate((markup) => {
			document.getElementById("s").innerHTML = markup;
		}, frameSvg(f));
		if (f === 0) await page.evaluate(() => document.fonts.ready);
		await page.screenshot({ path: join(work, `f${String(f).padStart(4, "0")}.png`) });
	}
	await browser.close();

	const scale = `scale=${OUT_WIDTH}:-1:flags=lanczos`;
	const palette = join(work, "palette.png");
	const ffmpeg = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
	ffmpeg(["-framerate", String(FPS), "-i", join(work, "f%04d.png"), "-vf", `${scale},palettegen=max_colors=64:stats_mode=full`, palette]);
	ffmpeg([
		"-framerate", String(FPS),
		"-i", join(work, "f%04d.png"),
		"-i", palette,
		"-lavfi", `${scale}[x];[x][1:v]paletteuse=dither=none:diff_mode=rectangle`,
		"-loop", "0",
		OUT,
	]);
	console.log(`Wrote ${OUT} (${FRAMES} frames, ${SECONDS}s loop).`);
} finally {
	await rm(work, { recursive: true, force: true });
}
