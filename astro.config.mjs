// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

import cloudflare from "@astrojs/cloudflare";

// https://astro.build/config
export default defineConfig({
	// Set this to the real URL where the site is deployed (e.g.
	// "https://petrillo-blog-family.<account>.workers.dev" or a custom domain).
	// The HTML pages and RSS render on each visit and build their absolute links
	// (canonical, og:image, og:url) from the live request, so link previews work
	// even while this is a placeholder. Only build-time output would use it.
	site: "https://example.com",
	integrations: [mdx()],
	adapter: cloudflare({
		platformProxy: {
			enabled: true,
		},
	}),
});
