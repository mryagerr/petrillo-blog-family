// The real photos of each event. They're added by scripts/add-photos.mjs,
// which strips the location data, shrinks them, saves them in
// public/photos/<event>/ and lists them in src/data/photos.json.
//
// Photos only show to people with the family link: the pages leave them out
// for everyone else, and src/worker.ts refuses to serve the files.
import manifest from "../data/photos.json";
import { mayRevealPrivate } from "./events";

export interface Photo {
	src: string;
	/** Small version for strips and tiles. */
	thumb: string;
	width: number;
	height: number;
	/** What's in the picture, for people who can't see it. */
	alt: string;
}

const photos = manifest as Record<string, Photo[]>;

export const photosFor = (eventId: string, unlocked: boolean): Photo[] =>
	mayRevealPrivate(unlocked) ? (photos[eventId] ?? []) : [];

/** Whether an event has photos at all, even if this visitor can't see them. */
export const hasPhotos = (eventId: string): boolean => (photos[eventId]?.length ?? 0) > 0;
