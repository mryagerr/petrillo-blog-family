#!/usr/bin/env node
// Make a new family link (the secret link that unlocks the site).
//
//     node scripts/new-family-link.mjs          # the old link stops working
//     node scripts/new-family-link.mjs --keep   # the old link keeps working too
//
// This prints the new link ONCE and saves only its fingerprint, in
// src/data/family-link.json. Copy the link from the screen: it can't be
// recovered later, only replaced. The new link works once the change is live.
//
// Never commit the link itself, or paste it into an issue or pull request.
import { randomInt } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { displayKey, hashKey, KEY_PARAM } from "../src/lib/access.ts";

const FILE = new URL("../src/data/family-link.json", import.meta.url);
const SITE = "https://petrillo.vip";
// No i, l, o or u: they're easy to mix up with 1, 0 and v.
const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";
const LENGTH = 20; // 100 bits: far beyond guessing

const keep = process.argv.includes("--keep");
const current = JSON.parse(await readFile(FILE, "utf8").catch(() => '{"keys":[]}'));

const key = Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const keys = [await hashKey(key), ...(keep ? current.keys : [])];
await writeFile(FILE, `${JSON.stringify({ keys }, null, "\t")}\n`);

const link = `${SITE}/?${KEY_PARAM}=${displayKey(key)}`;
if (process.argv.includes("--quiet")) {
	// For scripts: just the link, nothing else.
	console.log(link);
} else {
	console.log(`\nNew family link (text this to family, don't commit it):\n\n  ${link}\n`);
	console.log(
		keep
			? "The previous link keeps working too."
			: "Every earlier link stops working once this change is live.",
	);
}
