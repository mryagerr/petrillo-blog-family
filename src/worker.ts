// Cloudflare runs this for every request (see "run_worker_first" in
// wrangler.json). It guards files: photos and the movie list need the family
// link just like the pages that show them. Everything else goes straight to
// Astro, where src/middleware.ts guards the pages.
import type { SSRManifest } from "astro";
import { App } from "astro/app";
import { handle } from "@astrojs/cloudflare/handler";
import { ACCESS_MODE } from "./consts";
import familyLink from "./data/family-link.json";
import { KEY_COOKIE, KEY_PARAM, isPrivateFile, readCookie, validKey } from "./lib/access";

// What Astro's handler takes. It names these types differently from this
// project, though they're the same request and settings.
type Handle = Parameters<typeof handle>;

async function hasFamilyLink(request: Request, url: URL): Promise<boolean> {
	const saved = readCookie(request.headers.get("Cookie"), KEY_COOKIE);
	const inLink = url.searchParams.get(KEY_PARAM);
	return !!(
		(await validKey(saved, familyLink.keys)) ?? (await validKey(inLink, familyLink.keys))
	);
}

export function createExports(manifest: SSRManifest) {
	const app = new App(manifest);
	return {
		default: {
			async fetch(request, env, context) {
				const url = new URL(request.url);
				const locked = ACCESS_MODE === "family-link" && isPrivateFile(url.pathname);
				if (!locked) {
					return handle(
						manifest,
						app,
						request as unknown as Handle[2],
						env as unknown as Handle[3],
						context,
					);
				}

				if (!(await hasFamilyLink(request, url))) {
					return new Response("This opens with the family link.\n", {
						status: 403,
						headers: {
							"Content-Type": "text/plain; charset=utf-8",
							"Cache-Control": "private, no-store",
						},
					});
				}
				const file = await env.ASSETS.fetch(request);
				const response = new Response(file.body, file);
				// Only this person's own browser may keep a copy.
				response.headers.set("Cache-Control", "private, max-age=3600");
				response.headers.set("X-Robots-Tag", "noindex");
				return response;
			},
		} satisfies ExportedHandler<Env>,
	};
}
