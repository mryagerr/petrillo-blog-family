// The rules of the movie-night picker (/library/pick/). No page code here, so
// tests can load it.
//
// Three movies face off. In each of the first votes the loser is swapped for a
// new one; after that nothing new comes in, so the last votes knock it down to
// two and then to the winner. Every game ends.
import { matchesCategory, type CatalogTitle, type PreparedTitle } from "./library.ts";

export const CARDS = 3;
/** Votes where the loser is swapped for a new movie. */
export const SWAPS = 3;
/** Votes in a whole game: the swaps, then three to two, then two to one. */
export const VOTES = SWAPS + CARDS - 1;

export interface PickFilters {
	kids: boolean;
	holiday: boolean;
	unwatched: boolean;
}

/**
 * Made for kids: a family or animated movie, rated G or PG (or the TV
 * versions). Stricter than the library's "Family & kids" shelf, which has some
 * PG-13 movies, and old dramas that happen to be rated G.
 */
const KID_RATINGS = ["G", "PG", "TV-Y", "TV-Y7", "TV-G", "TV-PG"];
const KID_GENRES = ["Family", "Children", "Kids", "Animation"];
export const isForKids = (t: CatalogTitle): boolean =>
	KID_RATINGS.includes(t.contentRating ?? "") &&
	(t.genres ?? []).some((g) => KID_GENRES.includes(g));

/** Every movie that fits the filters. */
export function moviePool(
	all: readonly PreparedTitle[],
	f: PickFilters,
	watched: ReadonlySet<string>,
): PreparedTitle[] {
	return all.filter(
		({ t, key }) =>
			t.kind === "movie" &&
			(!f.kids || isForKids(t)) &&
			(!f.holiday || matchesCategory(t, "holiday")) &&
			(!f.unwatched || !watched.has(key)),
	);
}

/** Better-rated movies come up more often; badly rated ones can still show up. */
const weight = ({ score }: PreparedTitle): number =>
	score === undefined ? 0.4 : Math.min(1.5, Math.max(0.05, (score - 3) / 4));

/** Draw movies at random, skipping ones already shown (`skip`) until they run out. */
export function drawMovies(
	pool: readonly PreparedTitle[],
	count: number,
	skip: ReadonlySet<string>,
	random: () => number = Math.random,
): PreparedTitle[] {
	const fresh = pool.filter((p) => !skip.has(p.key));
	const drawn: PreparedTitle[] = [];
	while (drawn.length < count && fresh.length > 0) {
		let target = random() * fresh.reduce((sum, p) => sum + weight(p), 0);
		let at = 0;
		while (at < fresh.length - 1 && target >= weight(fresh[at])) {
			target -= weight(fresh[at]);
			at += 1;
		}
		drawn.push(...fresh.splice(at, 1));
	}
	return drawn;
}

export interface Game {
	pool: readonly PreparedTitle[];
	/** What's on screen. A spot is null once its movie is out for good. */
	cards: (PreparedTitle | null)[];
	/** Everything shown so far, so nothing comes up twice. */
	shown: ReadonlySet<string>;
	/** Votes taken. */
	votes: number;
	winner?: PreparedTitle;
}

/** Deal three. Undefined if there aren't enough movies to choose between. */
export function deal(
	pool: readonly PreparedTitle[],
	shown: ReadonlySet<string> = new Set(),
	random?: () => number,
): Game | undefined {
	if (pool.length < CARDS) return undefined;
	// Start over once every movie has had its turn.
	const skip = pool.filter((p) => !shown.has(p.key)).length >= CARDS ? shown : new Set<string>();
	const cards = drawMovies(pool, CARDS, skip, random);
	return { pool, cards, shown: new Set([...skip, ...cards.map((c) => c.key)]), votes: 0 };
}

/** The room voted this one off. */
export function voteOff(game: Game, spot: number, random?: () => number): Game {
	if (game.winner || !game.cards[spot]) return game;
	const votes = game.votes + 1;
	const [fresh] = votes <= SWAPS ? drawMovies(game.pool, 1, game.shown, random) : [];
	const cards = game.cards.map((card, i) => (i === spot ? (fresh ?? null) : card));
	const left = cards.filter((card) => card !== null);
	return {
		...game,
		cards,
		votes,
		shown: fresh ? new Set([...game.shown, fresh.key]) : game.shown,
		winner: left.length === 1 ? left[0] : undefined,
	};
}

/** Everyone already agrees: stop voting. */
export function pickNow(game: Game, spot: number): Game {
	const winner = game.cards[spot];
	return winner ? { ...game, winner } : game;
}

/** "1 h 44 min" */
export function runtime(minutes: number | undefined): string | undefined {
	if (!minutes) return undefined;
	const h = Math.floor(minutes / 60);
	const m = Math.round(minutes % 60);
	return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ");
}

/** "1994 · 1 h 28 min · PG" */
export const facts = (t: CatalogTitle): string =>
	[t.year, runtime(t.durationMin), t.contentRating].filter(Boolean).join(" · ");
