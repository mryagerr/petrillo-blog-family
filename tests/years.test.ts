// The year-in-review pages, and numbers built from bricks. Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { brickNumber } from "../src/lib/bricks.ts";
import { eventsOfYear, finishedYears, hasReview, nameInYear, reviewToAnnounce } from "../src/lib/years.ts";

const event = (id: string, eventDate?: string) => ({
	id,
	data: { eventDate: eventDate ? new Date(`${eventDate}T00:00:00Z`) : undefined },
});
const events = [
	event("party", "2026-12-31"), event("trip", "2026-06-05"), event("con", "2026-07-23"),
	event("old", "2025-07-24"), event("next", "2027-06-15"), event("someday"),
];
const at = (s: string) => new Date(`${s}-08:00`);

test("a year lists what has started, oldest first", () => {
	const ids = (now: Date) => eventsOfYear(events, 2026, now).map((e) => e.id);
	assert.deepEqual(ids(at("2026-12-23T12:00")), ["trip", "con"]);
	assert.deepEqual(ids(at("2027-01-01T12:00")), ["trip", "con", "party"]);
	assert.equal(hasReview(events, 2026, at("2027-01-01T12:00")), true);
	assert.equal(hasReview(events, 2025, at("2027-01-01T12:00")), false, "one event isn't a year in review");
});

test("the homepage announces it from New Year's Eve through January", () => {
	const on = (now: string) => reviewToAnnounce(events, at(now));
	assert.equal(on("2026-12-30T12:00"), undefined);
	assert.equal(on("2026-12-31T12:00"), 2026);
	assert.equal(on("2027-01-31T23:00"), 2026);
	assert.equal(on("2027-02-01T00:00"), undefined);
	assert.deepEqual(finishedYears(events, at("2026-12-31T23:59")), []);
	assert.deepEqual(finishedYears(events, at("2027-01-01T12:00")), [2026]);
});

test("titles lose their date on a page that's all one year", () => {
	assert.equal(nameInYear("Japan — June 2026"), "Japan");
	assert.equal(nameInYear("San Diego Comic-Con 2026"), "San Diego Comic-Con");
	assert.equal(nameInYear("Joshua's Splash Party"), "Joshua's Splash Party");
	assert.equal(nameInYear("2026"), "2026");
});

test("2027 is built from 41 bricks (the trivia tie-breaker)", () => {
	const { bricks } = brickNumber(2027);
	assert.equal(bricks.length, 41);
	assert.equal(bricks[0].row, 0, "from the bottom up");
	assert.equal(bricks.at(-1)?.row, 4);
});
