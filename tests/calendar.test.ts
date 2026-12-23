// Calendar files and links. Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildEventICS, buildFeedICS, googleCalendarUrl, type CalendarEvent } from "../src/lib/calendar.ts";

const day = (s: string) => new Date(`${s}T00:00:00Z`);
const party: CalendarEvent = {
	id: "party",
	data: {
		title: "Cake, games; and more",
		description: "A long description with a 🎂 in it, so the file has to fold a line without cutting the cake in half. ".repeat(2),
		eventDate: day("2026-12-31"),
		startTime: "4:00 PM",
		endTime: "10:00 PM",
		locationName: "Our place",
		locationCity: "San Diego, CA",
		locationPrivate: true,
		fullAddress: "The house on Made Up Hill",
	},
};
const trip: CalendarEvent = { id: "trip", data: { title: "Trip", eventDate: day("2027-06-15"), endDate: day("2027-06-25") } };
const undated: CalendarEvent = { id: "someday", data: { title: "Someday", tbd: true } };
/** Undo the folding, so a value is on one line. */
const unfold = (ics: string) => ics.replace(/\r\n /g, "");

test("a party has exact times, and a trip has whole days", () => {
	assert.match(buildEventICS(party), /DTSTART:20270101T000000Z\r\nDTEND:20270101T060000Z/);
	// The end date is the morning after the last day.
	assert.match(buildEventICS(trip), /DTSTART;VALUE=DATE:20270615\r\nDTEND;VALUE=DATE:20270626/);
});

test("a home address is only in it for people with the family link", () => {
	for (const make of [buildEventICS, (e: CalendarEvent, o = {}) => buildFeedICS([e], o), googleCalendarUrl]) {
		assert.doesNotMatch(decodeURIComponent(make(party)), /Made.Up/);
		assert.match(decodeURIComponent(make(party)), /Our.place/);
		assert.match(decodeURIComponent(make(party, { unlocked: true })), /The.house.on.Made.Up.Hill/);
	}
	const venue = { ...party, data: { ...party.data, locationPrivate: false } };
	assert.match(buildEventICS(venue), /The house on Made Up Hill/, "a public venue's address is for everyone");
});

test("the file follows the calendar format", () => {
	const ics = buildEventICS(party, { pageUrl: () => "https://example.com/party/" });
	for (const line of ics.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
	assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
	assert.match(unfold(ics), /SUMMARY:Cake\\, games\\; and more/);
	assert.match(unfold(ics), /🎂/);
	assert.match(unfold(ics), /URL:https:\/\/example\.com\/party\//);
});

test("the feed has every dated event", () => {
	const ics = buildFeedICS([party, trip, undated]);
	assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 2);
	assert.doesNotMatch(ics, /Someday/);
});

test("the Google link has the same times", () => {
	assert.equal(new URL(googleCalendarUrl(party)).searchParams.get("dates"), "20270101T000000Z/20270101T060000Z");
	assert.equal(new URL(googleCalendarUrl(trip)).searchParams.get("dates"), "20270615/20270626");
});
