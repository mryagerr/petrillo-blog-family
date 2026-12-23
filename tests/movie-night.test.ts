// The movie-night picker's rules. Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareTitles, type CatalogTitle } from "../src/lib/library.ts";
import { CARDS, SWAPS, VOTES, deal, drawMovies, facts, isForKids, moviePool, pickNow, runtime, voteOff } from "../src/lib/movie-night.ts";

const movie = (title: string, extra: Partial<CatalogTitle> = {}): CatalogTitle => ({
	kind: "movie", title, year: 2000, copies: [{ library: "Movies" }], ...extra,
});
const many = (n: number) => prepareTitles(Array.from({ length: n }, (_, i) => movie(`Movie ${i}`, { rating: 7 })));
const all = { kids: false, holiday: false, unwatched: false };

test("kid-friendly means a family or animated movie rated for kids", () => {
	assert.equal(isForKids(movie("A", { genres: ["Family"], contentRating: "PG" })), true);
	assert.equal(isForKids(movie("B", { genres: ["Family"], contentRating: "PG-13" })), false);
	assert.equal(isForKids(movie("C", { genres: ["Family"] })), false, "no rating, no guess");
	assert.equal(isForKids(movie("D", { genres: ["Comedy"], contentRating: "PG" })), false);
	assert.equal(isForKids(movie("Old drama", { genres: ["Drama", "History"], contentRating: "G" })), false);
	assert.equal(isForKids(movie("Cartoon", { genres: ["Animation"], contentRating: "PG" })), true);
	assert.equal(isForKids(movie("E", { genres: ["Family"], contentRating: "R" })), false);
});

test("filters narrow the pool, and only movies are in it", () => {
	const titles = prepareTitles([
		movie("Home Alone", { genres: ["Family"], contentRating: "PG" }),
		movie("Die Hard", { contentRating: "R" }),
		movie("Plain Drama"),
		{ ...movie("A Christmas Show"), kind: "show" },
	]);
	const names = (f: Partial<typeof all>, watched: string[] = []) =>
		moviePool(titles, { ...all, ...f }, new Set(watched)).map((p) => p.t.title);
	assert.deepEqual(names({}), ["Home Alone", "Die Hard", "Plain Drama"]);
	assert.deepEqual(names({ holiday: true }), ["Home Alone", "Die Hard"]);
	assert.deepEqual(names({ holiday: true, kids: true }), ["Home Alone"]);
	assert.deepEqual(names({ unwatched: true }, [titles[1].key]), ["Home Alone", "Plain Drama"]);
});

test("a game always ends with one winner, and no movie comes up twice", () => {
	for (let round = 0; round < 200; round += 1) {
		let game = deal(many(30))!;
		const seen = game.cards.map((c) => c!.key);
		let votes = 0;
		while (!game.winner) {
			const inPlay = game.cards.flatMap((c, i) => (c ? [i] : []));
			const spot = inPlay[Math.floor(Math.random() * inPlay.length)];
			const loser = game.cards[spot]!;
			game = voteOff(game, spot);
			votes += 1;
			assert.ok(!game.cards.includes(loser));
			if (votes <= SWAPS) seen.push(game.cards[spot]!.key);
		}
		assert.equal(votes, VOTES);
		assert.equal(new Set(seen).size, CARDS + SWAPS);
	}
});

test("small pools still work, and tiny ones say so", () => {
	assert.equal(deal(many(2)), undefined);
	let game = deal(many(3))!;
	game = voteOff(game, 0); // nothing left to swap in
	assert.equal(game.cards[0], null);
	game = voteOff(game, 1);
	assert.equal(game.winner, game.cards[2]);
	// A second deal from the same three starts over instead of coming up short.
	assert.equal(deal(many(3), game.shown)?.cards.length, 3);
});

test("voting on an empty spot or after the end changes nothing", () => {
	const game = voteOff(deal(many(3))!, 1);
	assert.equal(voteOff(game, 1), game);
	const done = pickNow(game, 0);
	assert.equal(done.winner, game.cards[0]);
	assert.equal(voteOff(done, 2), done);
});

test("well-rated movies come up more often than bad ones", () => {
	const pool = prepareTitles([movie("Good", { rating: 8 }), movie("Bad", { rating: 2 })]);
	let good = 0;
	for (let i = 0; i < 2000; i += 1) if (drawMovies(pool, 1, new Set())[0].t.title === "Good") good += 1;
	assert.ok(good > 1800 && good < 2000, `${good} of 2000`);
});

test("facts line", () => {
	assert.equal(runtime(104), "1 h 44 min");
	assert.equal(runtime(60), "1 h");
	assert.equal(runtime(45), "45 min");
	assert.equal(runtime(undefined), undefined);
	assert.equal(facts(movie("X", { year: 1994, durationMin: 88, contentRating: "G" })), "1994 · 1 h 28 min · G");
	assert.equal(facts(movie("Y", { year: undefined })), "");
});
