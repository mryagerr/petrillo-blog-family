// Every picture directly in public/, as site paths like "/japan-hero.png".
// Checked when the site is built, so pages never point at a missing picture.
const files = new Set(
	Object.keys(import.meta.glob(["/public/*.{png,svg,webp}", "/public/thumbs/*.webp"])).map(
		(p) => p.replace(/^\/public/, ""),
	),
);

/** The still PNG of a hero drawing ("/japan-hero.svg" → "/japan-hero.png"), if it was made. */
export function pngTwin(src: string): string | undefined {
	if (!src.endsWith(".svg")) return undefined;
	const png = src.replace(/\.svg$/, ".png");
	return files.has(png) ? png : undefined;
}

/** The WebP copy of an AVIF animation, for phones too old for AVIF. */
export function webpTwin(src: string): string | undefined {
	const webp = src.replace(/\.avif$/, ".webp");
	return webp !== src && files.has(webp) ? webp : undefined;
}

/** The small still version for cards and tiles, falling back to the still picture. */
export function thumbnail(src: string): string {
	const thumb = src.replace(/^\/(.+)\.\w+$/, "/thumbs/$1.webp");
	return files.has(thumb) ? thumb : (pngTwin(src) ?? src);
}
