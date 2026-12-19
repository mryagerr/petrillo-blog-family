// Types and pure helpers for the /library (Movie Library) page.
//
// The data lives in public/data/plex/ (generated outside this repo — don't
// hand-edit it):
//   index.json   small summary, read at build time by src/pages/library.astro
//   titles.json  every title across every server, fetched in the browser
//
// The page never says which server has a title — only "in my collection" or
// not. Titles are re-keyed to neutral ids (see aliasServers below) in the
// browser before anything is rendered, and those ids are never displayed.
//
// Optional fields are OMITTED (not null) when empty, so every optional key
// below is `?:` and the helpers degrade gracefully when one is missing.
// Nothing in this file touches the DOM, so it can be used both at build time
// and from the page's client-side script.

// ---------------------------------------------------------------------------
// Data shapes
// ---------------------------------------------------------------------------

export type CatalogKind = "movie" | "show" | "artist";

export interface CatalogLibrary {
	name: string;
	type: CatalogKind;
	titles: number;
	episodes?: number;
	tracks?: number;
	sizeGb?: number;
}

export interface CatalogServer {
	id: string;
	name: string;
	/** True for Michael's own server. */
	mine: boolean;
	libraries: CatalogLibrary[];
}

export interface CatalogIndex {
	generatedAt: string;
	schemaVersion: number;
	totals: {
		uniqueTitles: number;
		byKind: Record<CatalogKind, number>;
		onAllServers: number;
		episodes: number;
		tracks: number;
	};
	servers: CatalogServer[];
	files?: { titles?: string };
}

export interface CatalogAlbum {
	title: string;
	year?: number;
	tracks: number;
}

/** One server's copy of a title. */
export interface CatalogCopy {
	library: string;
	resolution?: string;
	sizeGb?: number;
	versions?: number;
	seasons?: number;
	episodes?: number;
	/** ISO date (YYYY-MM-DD) the title was added to that server. */
	added?: string;
	albums?: CatalogAlbum[];
}

export interface CatalogTitle {
	kind: CatalogKind;
	title: string;
	year?: number;
	genres?: string[];
	contentRating?: string;
	rating?: number;
	audienceRating?: number;
	studio?: string;
	durationMin?: number;
	released?: string;
	/** Ids of the servers that have this title. */
	servers: string[];
	on: Record<string, CatalogCopy>;
}

export interface CatalogTitles {
	generatedAt: string;
	titles: CatalogTitle[];
}

// ---------------------------------------------------------------------------
// Labels and formatting
// ---------------------------------------------------------------------------

export const KIND_LABELS: Record<CatalogKind, string> = {
	movie: "Movies",
	show: "Shows",
	artist: "Music",
};

export const KIND_SINGULAR: Record<CatalogKind, string> = {
	movie: "Movie",
	show: "Show",
	artist: "Artist",
};

/** Human size: "389.5 GB" or "29.6 TB" (1 TB = 1000 GB). */
export function formatSize(gb: number | undefined): string {
	if (gb === undefined || !Number.isFinite(gb)) return "";
	if (gb >= 1000) return `${(gb / 1000).toFixed(1)} TB`;
	if (gb >= 10) return `${Math.round(gb)} GB`;
	return `${gb.toFixed(1)} GB`;
}

export function formatCount(n: number): string {
	return n.toLocaleString("en-US");
}

/** Lowercase, accent-free form used for search ("Amélie" → "amelie"). */
export function normalizeText(s: string): string {
	return s
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.trim();
}

/**
 * Sort key that ignores leading punctuation ("¡Three Amigos!", "[OSHI NO KO]")
 * and a leading "The", "A" or "An". Falls back to the plain text if nothing
 * alphanumeric is left.
 */
export function titleSortKey(s: string): string {
	const key = normalizeText(s)
		.replace(/^[^\p{L}\p{N}]+/u, "")
		.replace(/^(the|a|an)\s+/, "")
		.replace(/^[^\p{L}\p{N}]+/u, "");
	return key || normalizeText(s);
}

/**
 * Turns "2026-12-19 15:16 UTC" (the generator's format) into an ISO string
 * for <time datetime>. Returns undefined if it can't be parsed.
 */
export function generatedAtIso(s: string): string | undefined {
	const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::\d{2})?\s*(UTC|Z)?$/.exec(
		s.trim(),
	);
	if (m) return `${m[1]}T${m[2]}:00Z`;
	const d = new Date(s);
	return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

// ---------------------------------------------------------------------------
// Resolution buckets
// ---------------------------------------------------------------------------

export type ResolutionBucket = "4k" | "1080" | "720" | "sd";

export const RESOLUTION_LABELS: Record<ResolutionBucket, string> = {
	"4k": "4K",
	"1080": "1080p",
	"720": "720p",
	sd: "SD",
};

/**
 * The data reports "4k", "2k", "1080", "720", "576", "480" or "sd". "2k" (DCI,
 * ~2048 px wide) is grouped with 1080p; 576 and 480 are SD. Unknown values
 * and missing resolutions fall in no bucket.
 */
export function resolutionBucket(
	res: string | undefined,
): ResolutionBucket | undefined {
	if (!res) return undefined;
	const r = res.toLowerCase();
	if (r === "4k") return "4k";
	if (r === "2k" || r === "1080") return "1080";
	if (r === "720") return "720";
	if (r === "sd" || r === "576" || r === "480") return "sd";
	return undefined;
}

export function resolutionLabel(res: string | undefined): string {
	if (!res) return "";
	const r = res.toLowerCase();
	if (r === "4k" || r === "2k" || r === "sd") return r.toUpperCase();
	return /^\d+$/.test(r) ? `${r}p` : res;
}

// ---------------------------------------------------------------------------
// Categories ("what kind of movie?") — the quick-pick buttons on the page.
// Most group the data's genres; "Holiday" and "Stand-up" use their own rules
// because the data has no such genre. Edit the lists below to tune them.
// ---------------------------------------------------------------------------

export type CategoryId =
	| "holiday"
	| "family"
	| "animated"
	| "comedy"
	| "action"
	| "scary"
	| "scifi"
	| "romance"
	| "drama"
	| "documentary"
	| "standup"
	| "musical";

export interface Category {
	id: CategoryId;
	label: string;
	emoji: string;
}

export const CATEGORIES: readonly Category[] = [
	{ id: "holiday", label: "Holiday", emoji: "🎄" },
	{ id: "family", label: "Family & kids", emoji: "🧸" },
	{ id: "animated", label: "Animated", emoji: "🎨" },
	{ id: "comedy", label: "Comedy", emoji: "😂" },
	{ id: "action", label: "Action & adventure", emoji: "💥" },
	{ id: "scary", label: "Horror & thrillers", emoji: "👻" },
	{ id: "scifi", label: "Sci-fi & fantasy", emoji: "🚀" },
	{ id: "romance", label: "Romance", emoji: "💕" },
	{ id: "drama", label: "Drama", emoji: "🎭" },
	{ id: "documentary", label: "Documentary", emoji: "🎥" },
	{ id: "standup", label: "Stand-up", emoji: "🎤" },
	{ id: "musical", label: "Musicals", emoji: "🎶" },
];

const CATEGORY_IDS: readonly string[] = CATEGORIES.map((c) => c.id);

const CATEGORY_GENRES: Partial<Record<CategoryId, readonly string[]>> = {
	animated: ["Animation", "Anime"],
	comedy: ["Comedy"],
	action: ["Action", "Adventure", "War", "Western"],
	scary: ["Horror", "Thriller", "Mystery"],
	scifi: ["Science Fiction", "Fantasy"],
	romance: ["Romance"],
	drama: ["Drama", "Biography", "History"],
	documentary: ["Documentary"],
	musical: ["Musical"],
};

/** Family & kids: a family/kids genre or a kid-friendly rating, never R / TV-MA. */
const FAMILY_GENRES = ["Family", "Children", "Kids"];
const FAMILY_RATINGS = ["G", "TV-Y", "TV-Y7", "TV-G"];
const ADULT_RATINGS = ["R", "NC-17", "TV-MA", "18+"];

/** Title words that mean "holiday" (matched as whole words, accent-free). */
const HOLIDAY_WORDS =
	/\b(christmas|xmas|holiday|holidays|grinch|elf|noel|mistletoe|reindeer|nutcracker|scrooge|scrooged|krampus|jingle|sleigh|north pole|yule|hanukkah|kwanzaa|rudolph|frosty|snowman|new year'?s eve|thanksgiving|polar express)\b|\bsanta\b(?! clarita)/;

/** Well-known holiday movies whose titles don't say so (accent-free, lowercase). */
const HOLIDAY_TITLES = new Set([
	"home alone",
	"home alone 2: lost in new york",
	"home alone 3",
	"die hard",
	"die hard 2",
	"gremlins",
	"love actually",
	"it's a wonderful life",
	"miracle on 34th street",
	"klaus",
	"jack frost",
	"fred claus",
	"four christmases",
	"the family stone",
	"trading places",
	"violent night",
	"red one",
	"spirited",
	"the holdovers",
	"tokyo godfathers",
	"planes, trains and automobiles",
	"edward scissorhands",
	"while you were sleeping",
	"the polar express",
	"arthur christmas",
	"the santa clause",
	"the santa clause 2",
	"the santa clause 3: the escape clause",
]);

export function isHoliday(t: CatalogTitle): boolean {
	if (t.kind === "artist") return false;
	const n = normalizeText(t.title);
	return HOLIDAY_WORDS.test(n) || HOLIDAY_TITLES.has(n);
}

export function matchesCategory(t: CatalogTitle, id: CategoryId): boolean {
	if (id === "holiday") return isHoliday(t);
	if (t.kind === "artist") return false;
	const genres = t.genres ?? [];
	if (id === "family") {
		if (t.contentRating && ADULT_RATINGS.includes(t.contentRating)) return false;
		return (
			genres.some((g) => FAMILY_GENRES.includes(g)) ||
			(t.contentRating !== undefined && FAMILY_RATINGS.includes(t.contentRating))
		);
	}
	if (id === "standup") {
		return t.servers.some((s) => /stand.?up/i.test(t.on[s]?.library ?? ""));
	}
	const wanted = CATEGORY_GENRES[id] ?? [];
	return genres.some((g) => wanted.includes(g));
}

// ---------------------------------------------------------------------------
// Filter state (also the URL query string)
// ---------------------------------------------------------------------------

export type WhereFilter = "any" | "mine" | "only-mine" | "not-mine";
export type SortKey = "title" | "year" | "rating" | "added";

export const WHERE_LABELS: Record<WhereFilter, string> = {
	any: "Anywhere",
	mine: "In my collection",
	"only-mine": "Only in my collection",
	"not-mine": "Not in my collection",
};

export const SORT_LABELS: Record<SortKey, string> = {
	title: "Title A–Z",
	year: "Year (newest first)",
	rating: "Rating (highest first)",
	added: "Recently added",
};

export interface CatalogFilters {
	q: string;
	kind: CatalogKind | "";
	/** A CATEGORIES id ("holiday", "family"…), or "" for all. */
	cat: CategoryId | "";
	library: string;
	genre: string;
	yearMin?: number;
	yearMax?: number;
	res: ResolutionBucket | "";
	where: WhereFilter;
	sort: SortKey;
}

export const DEFAULT_FILTERS: CatalogFilters = {
	q: "",
	kind: "",
	cat: "",
	library: "",
	genre: "",
	res: "",
	where: "any",
	sort: "title",
};

const KINDS: readonly string[] = ["movie", "show", "artist"];
const BUCKETS: readonly string[] = ["4k", "1080", "720", "sd"];
const WHERES: readonly string[] = ["any", "mine", "only-mine", "not-mine"];
const SORTS: readonly string[] = ["title", "year", "rating", "added"];

function parseYear(v: string | null): number | undefined {
	if (!v) return undefined;
	const n = Number.parseInt(v, 10);
	return Number.isFinite(n) && n > 1800 && n < 3000 ? n : undefined;
}

/** Reads filters from a query string. Unknown or bad values fall back to defaults. */
export function filtersFromParams(params: URLSearchParams): CatalogFilters {
	const kind = params.get("kind") ?? "";
	const res = params.get("res") ?? "";
	const where = params.get("where") ?? "";
	const sort = params.get("sort") ?? "";
	const cat = params.get("cat") ?? "";
	return {
		q: params.get("q") ?? "",
		kind: KINDS.includes(kind) ? (kind as CatalogKind) : "",
		cat: CATEGORY_IDS.includes(cat) ? (cat as CategoryId) : "",
		library: params.get("library") ?? "",
		genre: params.get("genre") ?? "",
		yearMin: parseYear(params.get("from")),
		yearMax: parseYear(params.get("to")),
		res: BUCKETS.includes(res) ? (res as ResolutionBucket) : "",
		where: WHERES.includes(where) ? (where as WhereFilter) : "any",
		sort: SORTS.includes(sort) ? (sort as SortKey) : "title",
	};
}

/** Writes only the non-default filters, so shared links stay short. */
export function filtersToParams(f: CatalogFilters): URLSearchParams {
	const p = new URLSearchParams();
	if (f.q.trim()) p.set("q", f.q.trim());
	if (f.kind) p.set("kind", f.kind);
	if (f.cat) p.set("cat", f.cat);
	if (f.library) p.set("library", f.library);
	if (f.genre) p.set("genre", f.genre);
	if (f.yearMin !== undefined) p.set("from", String(f.yearMin));
	if (f.yearMax !== undefined) p.set("to", String(f.yearMax));
	if (f.res) p.set("res", f.res);
	if (f.where !== "any") p.set("where", f.where);
	if (f.sort !== "title") p.set("sort", f.sort);
	return p;
}

// ---------------------------------------------------------------------------
// Prepared titles: precompute what filtering and sorting need, once.
// ---------------------------------------------------------------------------

export interface PreparedTitle {
	t: CatalogTitle;
	search: string;
	sortKey: string;
	/** Newest `added` date across servers (ISO string, "" if none). */
	latestAdded: string;
	/** rating, falling back to audienceRating. */
	score?: number;
}

export function prepareTitles(titles: readonly CatalogTitle[]): PreparedTitle[] {
	return titles.map((t) => {
		let latestAdded = "";
		for (const id of t.servers) {
			const added = t.on[id]?.added;
			if (added && added > latestAdded) latestAdded = added;
		}
		return {
			t,
			search: normalizeText(t.title),
			sortKey: titleSortKey(t.title),
			latestAdded,
			score: t.rating ?? t.audienceRating,
		};
	});
}

/**
 * Filter semantics:
 * - library / resolution: at least one copy matches.
 * - where: "mine" = in my collection; "only-mine" = in mine and nowhere else;
 *   "not-mine" = somewhere else but not in mine.
 * - cat: see CATEGORIES.
 */
export function matchesFilters(
	p: PreparedTitle,
	f: CatalogFilters,
	ctx: { mineId: string | undefined; query: string },
): boolean {
	const t = p.t;
	if (f.kind && t.kind !== f.kind) return false;
	if (ctx.query && !p.search.includes(ctx.query)) return false;
	if (f.genre && !(t.genres ?? []).includes(f.genre)) return false;
	if (f.yearMin !== undefined && (t.year === undefined || t.year < f.yearMin))
		return false;
	if (f.yearMax !== undefined && (t.year === undefined || t.year > f.yearMax))
		return false;
	if (f.cat && !matchesCategory(t, f.cat)) return false;

	const onMine = ctx.mineId !== undefined && t.servers.includes(ctx.mineId);
	switch (f.where) {
		case "mine":
			if (!onMine) return false;
			break;
		case "only-mine":
			if (!onMine || t.servers.length !== 1) return false;
			break;
		case "not-mine":
			if (onMine) return false;
			break;
	}

	const copies = t.servers.map((id) => t.on[id]).filter((c) => c !== undefined);
	if (!copies.length) return false;
	if (f.library && !copies.some((c) => c.library === f.library)) return false;
	if (f.res && !copies.some((c) => resolutionBucket(c.resolution) === f.res))
		return false;
	return true;
}

export function filterTitles(
	all: readonly PreparedTitle[],
	f: CatalogFilters,
	mineId: string | undefined,
): PreparedTitle[] {
	const ctx = { mineId, query: normalizeText(f.q) };
	return all.filter((p) => matchesFilters(p, f, ctx));
}

/** Descending numeric compare where a missing value always sorts last. */
function descMissingLast(a: number | undefined, b: number | undefined): number {
	if (a === undefined && b === undefined) return 0;
	if (a === undefined) return 1;
	if (b === undefined) return -1;
	return b - a;
}

export function sortTitles(
	list: PreparedTitle[],
	sort: SortKey,
): PreparedTitle[] {
	const byTitle = (a: PreparedTitle, b: PreparedTitle) =>
		a.sortKey.localeCompare(b.sortKey, "en", { numeric: true }) ||
		descMissingLast(a.t.year, b.t.year);
	const cmp: Record<SortKey, (a: PreparedTitle, b: PreparedTitle) => number> = {
		title: byTitle,
		year: (a, b) => descMissingLast(a.t.year, b.t.year) || byTitle(a, b),
		rating: (a, b) => descMissingLast(a.score, b.score) || byTitle(a, b),
		added: (a, b) =>
			(b.latestAdded > a.latestAdded ? 1 : b.latestAdded < a.latestAdded ? -1 : 0) ||
			byTitle(a, b),
	};
	return [...list].sort(cmp[sort]);
}

// ---------------------------------------------------------------------------
// Facets for the filter controls
// ---------------------------------------------------------------------------

/** Genres with how many titles carry each, most common first. */
export function genreCounts(
	titles: readonly CatalogTitle[],
): { genre: string; count: number }[] {
	const counts = new Map<string, number>();
	for (const t of titles)
		for (const g of t.genres ?? []) counts.set(g, (counts.get(g) ?? 0) + 1);
	return [...counts]
		.map(([genre, count]) => ({ genre, count }))
		.sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre));
}

export function yearBounds(
	titles: readonly CatalogTitle[],
): { min: number; max: number } | undefined {
	let min = Infinity;
	let max = -Infinity;
	for (const t of titles) {
		if (t.year === undefined) continue;
		if (t.year < min) min = t.year;
		if (t.year > max) max = t.year;
	}
	return Number.isFinite(min) ? { min, max } : undefined;
}

/** Distinct library names across all servers, alphabetical. */
export function libraryNames(index: CatalogIndex): string[] {
	const names = new Set<string>();
	for (const s of index.servers) for (const l of s.libraries) names.add(l.name);
	return [...names].sort((a, b) => a.localeCompare(b));
}

export function serverTotalGb(s: CatalogServer): number | undefined {
	let total = 0;
	let any = false;
	for (const l of s.libraries) {
		if (l.sizeGb !== undefined) {
			total += l.sizeGb;
			any = true;
		}
	}
	return any ? total : undefined;
}

// ---------------------------------------------------------------------------
// Anonymous server aliases
// ---------------------------------------------------------------------------

export interface ServerAlias {
	/** Real id from the data. Used only to re-key data; never rendered. */
	realId: string;
	/** Neutral id used in the page, its URLs and its markup ("mine", "friend-a"). */
	id: string;
	/** Display label ("Mine", "Friend A"). */
	label: string;
	mine: boolean;
	/** Index into the page's badge colors. */
	color: number;
}

/**
 * Deterministic aliases in index.json order: the server marked `mine` is
 * "Mine", the others are "Friend A", "Friend B", … Build time and the browser
 * both call this on the same index.json, so they agree.
 */
export function aliasServers(index: CatalogIndex): ServerAlias[] {
	let friend = 0;
	return index.servers.map((s, i) => {
		if (s.mine) {
			return { realId: s.id, id: "mine", label: "Mine", mine: true, color: i % 4 };
		}
		const n = friend++;
		const letter =
			n < 26 ? String.fromCharCode(65 + n) : String(n + 1);
		return {
			realId: s.id,
			id: `friend-${letter.toLowerCase()}`,
			label: `Friend ${letter}`,
			mine: false,
			color: i % 4,
		};
	});
}

/** Returns copies of the titles with server ids replaced by their aliases. */
export function aliasTitles(
	titles: readonly CatalogTitle[],
	aliases: readonly ServerAlias[],
): CatalogTitle[] {
	const map = new Map(aliases.map((a) => [a.realId, a.id]));
	return titles.map((t) => {
		const on: Record<string, CatalogCopy> = {};
		const servers: string[] = [];
		for (const realId of t.servers) {
			const id = map.get(realId);
			if (!id) continue;
			servers.push(id);
			const copy = t.on[realId];
			if (copy) on[id] = copy;
		}
		return { ...t, servers, on };
	});
}
