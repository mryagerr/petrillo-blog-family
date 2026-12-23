// "Watched" marks for the Movie Library. They live only in this browser
// (localStorage): nothing is sent anywhere, and nobody else sees them.
import { titleKey, type CatalogTitle } from "../lib/library";

// Changing this name would lose everyone's marks.
const STORE_KEY = "movie-library:watched:v1";

export function loadWatched(): Set<string> {
	try {
		const saved: unknown = JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]");
		return new Set(Array.isArray(saved) ? saved.filter((x) => typeof x === "string") : []);
	} catch {
		return new Set(); // private window, or storage turned off
	}
}

/** False if this browser won't remember it. */
export function saveWatched(watched: ReadonlySet<string>): boolean {
	try {
		localStorage.setItem(STORE_KEY, JSON.stringify([...watched]));
		return true;
	} catch {
		return false;
	}
}

export function setWatched(title: CatalogTitle, on: boolean): boolean {
	const watched = loadWatched();
	if (on) watched.add(titleKey(title));
	else watched.delete(titleKey(title));
	return saveWatched(watched);
}
