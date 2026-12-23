// Live head count for an event whose sign-up form is on Tally.
//
// Only totals leave this file: names and contact details in the form's answers
// are read past, never stored or shown. The count is left out completely until
// enough households have signed up, when the key is missing, or when Tally
// doesn't answer. A missing count is fine; a wrong one isn't.
//
// Needs a free Tally API key, saved in Cloudflare as a secret named
// TALLY_API_KEY (see README.md → "Live head count").

const API = "https://api.tally.so";
const API_VERSION = "2025-02-01";
const CACHE_SECONDS = 600;
const TIMEOUT_MS = 2500;
const MAX_PAGES = 5;

export interface SignUpConfig {
	/** The form's id: the last part of its link. */
	form: string;
	/** Households needed before the count shows. */
	showAfter: number;
	/** Parts of the trip to count, by words in the form's answer. */
	groups: string[];
}

export interface SignUpTotals {
	households: number;
	/** People per part of the trip, in the order of `groups`. */
	groups: { name: string; people: number }[];
}

// --- Reading Tally's answers ----------------------------------------------

interface TallyResponse {
	questionId?: string;
	/** Tally's own clients disagree on the name, so accept both. */
	answer?: unknown;
	value?: unknown;
	formattedAnswer?: unknown;
}
export interface TallyPage {
	hasMore?: boolean;
	questions?: { id: string; title?: string | null }[];
	submissions?: { id: string; isCompleted?: boolean; responses?: TallyResponse[] }[];
}

/** Everything readable in an answer, as one string. */
function answerText(r: TallyResponse): string {
	const flat = (v: unknown): string[] => {
		if (typeof v === "string" || typeof v === "number") return [String(v)];
		if (Array.isArray(v)) return v.flatMap(flat);
		if (v && typeof v === "object") return Object.values(v).flatMap(flat);
		return [];
	};
	return [r.answer, r.value, r.formattedAnswer].flatMap(flat).join(" | ");
}

/** A sensible number of people, or 0. */
function people(r: TallyResponse): number {
	const text = [r.answer, r.value, r.formattedAnswer].find((v) => v !== null && v !== undefined);
	const n = Number(String(text).trim());
	return Number.isInteger(n) && n > 0 ? Math.min(n, 30) : 0;
}

/** "How many adults?", "How many kids?" */
const ASKS_FOR_A_NUMBER = /^\s*(how many|number of)\b/;
/** "Which parts of the trip are you joining?" */
const ASKS_WHICH_PARTS = /\b(which|what) (parts?|legs?)\b/;

/** Adds up people per part of the trip. Exported for tests. */
export function tally(pages: readonly TallyPage[], groups: readonly string[]): SignUpTotals {
	const titles = new Map<string, string>();
	for (const page of pages)
		for (const q of page.questions ?? []) titles.set(q.id, (q.title ?? "").toLowerCase());

	const totals = groups.map((name) => ({ name, people: 0 }));
	let households = 0;
	const seen = new Set<string>();
	for (const submission of pages.flatMap((p) => p.submissions ?? [])) {
		if (submission.isCompleted === false || seen.has(submission.id)) continue;
		seen.add(submission.id);
		households += 1;

		let size = 0;
		let parts = "";
		for (const r of submission.responses ?? []) {
			const title = titles.get(r.questionId ?? "") ?? "";
			if (ASKS_FOR_A_NUMBER.test(title)) size += people(r);
			else if (ASKS_WHICH_PARTS.test(title)) parts += ` ${answerText(r).toLowerCase()}`;
		}
		for (const t of totals) {
			// Someone who left the numbers blank is still coming.
			if (parts.includes(t.name.toLowerCase())) t.people += Math.max(size, 1);
		}
	}
	return { households, groups: totals };
}

/** What may be shown: nothing until there are enough households. */
export function publicTotals(
	totals: SignUpTotals | undefined,
	showAfter: number,
): SignUpTotals | undefined {
	if (!totals || totals.households < showAfter) return undefined;
	const groups = totals.groups.filter((g) => g.people > 0);
	return groups.length > 0 ? { ...totals, groups } : undefined;
}

// --- Asking Tally ----------------------------------------------------------

/** The parts of the Cloudflare runtime this needs; tests pass stand-ins. */
export interface SignUpRuntime {
	apiKey?: string;
	cache?: Pick<Cache, "match" | "put">;
	waitUntil?: (work: Promise<unknown>) => void;
	fetch?: typeof fetch;
}

async function fetchTotals(
	{ form, groups }: SignUpConfig,
	{ apiKey, fetch: get = fetch }: SignUpRuntime,
): Promise<SignUpTotals> {
	const pages: TallyPage[] = [];
	const signal = AbortSignal.timeout(TIMEOUT_MS);
	for (let page = 1; page <= MAX_PAGES; page += 1) {
		const response = await get(
			`${API}/forms/${encodeURIComponent(form)}/submissions?filter=completed&page=${page}`,
			{
				headers: { Authorization: `Bearer ${apiKey}`, "tally-version": API_VERSION },
				signal,
			},
		);
		if (!response.ok) throw new Error(`Tally answered ${response.status}`);
		const body = (await response.json()) as TallyPage;
		if (!Array.isArray(body.submissions)) throw new Error("Unexpected answer from Tally");
		pages.push(body);
		if (!body.hasMore) break;
	}
	return tally(pages, groups);
}

/** The totals to show for an event, or undefined to show nothing. */
export async function signUpTotals(
	config: SignUpConfig | undefined,
	runtime: SignUpRuntime,
): Promise<SignUpTotals | undefined> {
	if (!config || !runtime.apiKey) return undefined;
	// Only the totals are kept, never the answers they came from.
	const cacheKey = `https://petrillo.vip/_sign-ups/${encodeURIComponent(config.form)}`;
	try {
		const saved = await runtime.cache?.match(cacheKey);
		if (saved) return publicTotals((await saved.json()) as SignUpTotals, config.showAfter);

		const totals = await fetchTotals(config, runtime);
		const save = runtime.cache?.put(
			cacheKey,
			new Response(JSON.stringify(totals), {
				headers: { "Cache-Control": `max-age=${CACHE_SECONDS}` },
			}),
		);
		if (save) runtime.waitUntil?.(save.catch(() => undefined));
		return publicTotals(totals, config.showAfter);
	} catch (error) {
		console.warn("Sign-up totals left out:", error instanceof Error ? error.message : error);
		return undefined;
	}
}
