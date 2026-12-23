// The live head count for Michael's 40th. Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { publicTotals, signUpTotals, tally, type TallyPage } from "../src/lib/signups.ts";

const GROUPS = ["MGM Grand", "Zion", "Mandalay Bay"];
const MGM = "Las Vegas · MGM Grand (Jun 15–18)";
const ZION = "Zion National Park (Jun 19–21)";
const BAY = "Las Vegas · Mandalay Bay (Jun 22–25)";

const questions = [
	{ id: "q-name", title: "Your name" },
	{ id: "q-parts", title: "Which parts of the trip are you joining?" },
	{ id: "q-adults", title: "How many adults?" },
	{ id: "q-kids", title: "How many kids?" },
	{ id: "q-note", title: "Anything we should know about the kids?" },
];
/** One made-up household. */
const household = (id: string, parts: unknown, adults: unknown, kids: unknown, extra = {}) => ({
	id,
	isCompleted: true,
	responses: [
		{ questionId: "q-name", answer: "Somebody Zion" },
		{ questionId: "q-parts", answer: parts },
		{ questionId: "q-adults", answer: adults },
		{ questionId: "q-kids", answer: kids },
		{ questionId: "q-note", answer: "12 and 9 years old" },
	],
	...extra,
});
const page = (...submissions: ReturnType<typeof household>[]): TallyPage => ({
	hasMore: false,
	questions,
	submissions,
});
const people = (pages: TallyPage[]) => tally(pages, GROUPS).groups.map((g) => g.people);

test("adds up adults and kids for each part they join", () => {
	const pages = [page(household("a", [MGM, ZION], 2, 2), household("b", [ZION], "3", "0"))];
	assert.deepEqual(people(pages), [4, 7, 0]);
	assert.equal(tally(pages, GROUPS).households, 2);
});

test("only the 'which parts' answer decides the parts, and only 'how many' answers count people", () => {
	// The name says "Zion" and the note starts with a number: neither counts.
	assert.deepEqual(people([page(household("a", ["Not sure yet"], 2, 1))]), [0, 0, 0]);
	assert.deepEqual(people([page(household("a", [BAY], 1, 0))]), [0, 0, 1]);
});

test("copes with other ways the answer might be written", () => {
	const wordy = { ...household("a", null, null, null), responses: [
		{ questionId: "q-parts", answer: ["id-1", "id-2"], formattedAnswer: `${MGM}, ${BAY}` },
		{ questionId: "q-adults", value: 2 },
		{ questionId: "q-kids", formattedAnswer: "1" },
	] };
	assert.deepEqual(people([page(wordy as never)]), [3, 0, 3]);
});

test("someone who left the numbers blank still counts as one", () => {
	assert.deepEqual(people([page(household("a", [ZION], "", undefined))]), [0, 1, 0]);
});

test("silly numbers don't break the total", () => {
	assert.deepEqual(people([page(household("a", [ZION], 9999, -4))]), [0, 30, 0]);
	assert.deepEqual(people([page(household("a", [ZION], "2.5", "lots"))]), [0, 1, 0]);
});

test("unfinished and repeated answers are skipped", () => {
	const done = household("a", [ZION], 2, 0);
	const pages = [page(done, household("b", [ZION], 5, 0, { isCompleted: false })), page(done)];
	assert.deepEqual(people(pages), [0, 2, 0]);
	assert.equal(tally(pages, GROUPS).households, 1);
});

test("nothing shows until enough households have signed up", () => {
	const four = tally([page(...["a", "b", "c", "d"].map((id) => household(id, [ZION], 2, 1)))], GROUPS);
	assert.equal(publicTotals(four, 5), undefined);
	assert.deepEqual(publicTotals(four, 4)?.groups, [{ name: "Zion", people: 12 }]);
	assert.equal(publicTotals(undefined, 1), undefined);
	assert.equal(publicTotals(tally([page(household("a", ["Not sure yet"], 2, 1))], GROUPS), 1), undefined);
});

// --- Asking Tally, with a pretend Tally ------------------------------------

const config = { form: "TestForm", groups: GROUPS, showAfter: 2 };
const answers = (...pages: TallyPage[]) => {
	const asked: { url: string; auth: string | null }[] = [];
	const fetch = (async (url: string, init: RequestInit) => {
		asked.push({ url, auth: new Headers(init.headers).get("authorization") });
		return Response.json(pages[asked.length - 1]);
	}) as unknown as typeof globalThis.fetch;
	return { asked, fetch };
};
const memoryCache = () => {
	const saved = new Map<string, string>();
	return {
		saved,
		match: async (key: RequestInfo | URL) => {
			const body = saved.get(String(key));
			return body === undefined ? undefined : new Response(body);
		},
		put: async (key: RequestInfo | URL, response: Response) => {
			saved.set(String(key), await response.text());
		},
	};
};

test("reads every page, sends the key, and keeps only totals", async () => {
	const first = { ...page(household("a", [ZION], 2, 2)), hasMore: true };
	const { asked, fetch } = answers(first, page(household("b", [ZION, BAY], 1, 0)));
	const cache = memoryCache();
	const waiting: Promise<unknown>[] = [];
	const totals = await signUpTotals(config, { apiKey: "secret", fetch, cache, waitUntil: (p) => waiting.push(p) });
	assert.deepEqual(totals?.groups, [{ name: "Zion", people: 5 }, { name: "Mandalay Bay", people: 1 }]);
	assert.equal(asked.length, 2);
	assert.match(asked[1].url, /\/forms\/TestForm\/submissions\?filter=completed&page=2$/);
	assert.equal(asked[0].auth, "Bearer secret");

	await Promise.all(waiting);
	const kept = [...cache.saved.values()].join();
	assert.doesNotMatch(kept, /Somebody|years old|secret/);

	// The next visitor is served from the saved totals.
	const again = await signUpTotals(config, { apiKey: "secret", fetch, cache });
	assert.deepEqual(again, totals);
	assert.equal(asked.length, 2);
});

test("shows nothing when something is off", async () => {
	const { fetch, asked } = answers(page(household("a", [ZION], 2, 2)));
	assert.equal(await signUpTotals(config, { fetch }), undefined, "no key");
	assert.equal(await signUpTotals(undefined, { apiKey: "secret", fetch }), undefined, "no form");
	assert.equal(asked.length, 0, "Tally isn't asked without a key and a form");

	const failing = (reply: () => Response | Promise<Response>) => (async () => reply()) as unknown as typeof globalThis.fetch;
	const quiet = console.warn;
	console.warn = () => {};
	try {
		for (const reply of [
			() => new Response("no", { status: 401 }),
			() => Response.json({ surprise: true }),
			() => new Response("<html>"),
			() => Promise.reject(new Error("offline")),
		]) assert.equal(await signUpTotals(config, { apiKey: "secret", fetch: failing(reply) }), undefined);
	} finally {
		console.warn = quiet;
	}
});
