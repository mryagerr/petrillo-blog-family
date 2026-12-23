// Dates and times, including the days the clocks change. Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import {
	countdownInstant, daysBetween, deadline, eventStatus, longWhen, parseTime, shortTimes, shortWhen,
	timedInstants, today, whenLines, type EventDates,
} from "../src/lib/dates.ts";

/** A frontmatter date. */
const day = (s: string) => new Date(`${s}T00:00:00Z`);
/** A moment in San Diego: "-08:00" in winter, "-07:00" in summer. */
const winter = (s: string) => new Date(`${s}-08:00`);
const summer = (s: string) => new Date(`${s}-07:00`);

const party: EventDates = { eventDate: day("2026-12-31"), startTime: "4:00 PM", endTime: "10:00 PM" };
const trip: EventDates = { eventDate: day("2027-06-15"), endDate: day("2027-06-25") };

test("times are San Diego times, on both sides of a clock change", () => {
	const start = (date: string) => timedInstants({ eventDate: day(date), startTime: "10:00 AM" })?.start;
	assert.deepEqual(timedInstants(party), { start: winter("2026-12-31T16:00"), end: winter("2026-12-31T22:00") });
	assert.deepEqual(start("2027-03-13"), winter("2027-03-13T10:00")); // the day before the clocks change
	assert.deepEqual(start("2027-03-14"), summer("2027-03-14T10:00")); // the day they do
	assert.deepEqual(start("2027-11-07"), winter("2027-11-07T10:00")); // and back
});

test("a party that runs past midnight ends the next day", () => {
	const late = { ...party, startTime: "8:00 PM", endTime: "1:00 AM" };
	assert.deepEqual(timedInstants(late)?.end, winter("2027-01-01T01:00"));
	assert.equal(eventStatus(late, winter("2027-01-01T00:30")), "now");
	assert.equal(eventStatus(late, winter("2027-01-01T01:00")), "past");
});

test("times can be written a few ways", () => {
	assert.deepEqual(parseTime("6 pm"), { h: 18, m: 0 });
	assert.deepEqual(parseTime("18:30"), { h: 18, m: 30 });
	assert.deepEqual(parseTime("12:15 AM"), { h: 0, m: 15 });
	assert.deepEqual(parseTime("12:00 p.m."), { h: 12, m: 0 });
	assert.equal(parseTime("after dinner"), null);
	assert.equal(parseTime(undefined), null);
});

test("today is San Diego's date, even when it's already tomorrow elsewhere", () => {
	assert.deepEqual(today(winter("2026-12-30T23:30")), day("2026-12-30"));
	assert.deepEqual(today(winter("2026-12-31T00:00")), day("2026-12-31"));
	assert.equal(daysBetween(day("2026-12-23"), day("2026-12-31")), 8);
});

test("upcoming, now, past", () => {
	assert.equal(eventStatus(party, winter("2026-12-31T15:59")), "upcoming");
	assert.equal(eventStatus(party, winter("2026-12-31T16:00")), "now");
	assert.equal(eventStatus(party, winter("2026-12-31T23:59")), "now", "until midnight, so the page doesn't flip mid-cleanup");
	assert.equal(eventStatus(party, winter("2027-01-01T00:00")), "past");
	assert.equal(eventStatus(trip, summer("2027-06-14T23:59")), "upcoming");
	assert.equal(eventStatus(trip, summer("2027-06-15T00:00")), "now");
	assert.equal(eventStatus(trip, summer("2027-06-25T23:59")), "now");
	assert.equal(eventStatus(trip, summer("2027-06-26T00:00")), "past");
	assert.equal(eventStatus({}), "undated");
	assert.equal(eventStatus({ ...party, tbd: true }), "undated");
});

test("countdowns aim for the start time, or 9 AM without one", () => {
	assert.deepEqual(countdownInstant(party), winter("2026-12-31T16:00"));
	assert.deepEqual(countdownInstant(trip), summer("2027-06-15T09:00"));
	assert.equal(countdownInstant({ tbd: true }), undefined);
});

test("dates in words", () => {
	assert.equal(shortTimes("4:00 PM", "10:00 PM"), "4 – 10 PM");
	assert.equal(shortTimes("11:00 AM", "1:30 PM"), "11 AM – 1:30 PM");
	assert.deepEqual(whenLines(party), ["Thursday, December 31", "4 – 10 PM"]);
	assert.equal(longWhen(party), "Thursday, December 31, 2026 · 4:00 PM – 10:00 PM");
	assert.equal(longWhen(trip), "Tuesday, June 15 – Friday, June 25, 2027");
	assert.equal(shortWhen(trip), "Jun 15 – 25");
	assert.equal(shortWhen({ eventDate: day("2026-12-28"), endDate: day("2027-01-02") }), "Dec 28 – Jan 2");
	assert.equal(shortWhen({ eventDate: day("2027-03-13") }), "Sat, Mar 13");
	assert.equal(shortWhen({}), "Date TBD");
});

test("the RSVP deadline counts down, and says so when it's gone", () => {
	const on = (now: Date) => deadline(day("2027-03-01"), "sign up", now);
	assert.deepEqual(on(winter("2026-12-23T12:00")), { text: "Please sign up by March 1, 2027.", state: "open" });
	assert.deepEqual(on(winter("2027-02-20T12:00")), { text: "9 days left to sign up (by March 1).", state: "soon" });
	assert.equal(on(winter("2027-02-28T12:00"))?.text, "1 day left to sign up (by March 1).");
	assert.equal(on(winter("2027-03-01T23:59"))?.text, "Today is the last day to sign up.");
	assert.equal(on(winter("2027-03-02T00:00"))?.state, "passed");
	assert.equal(deadline(undefined), undefined);
});
