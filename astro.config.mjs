// @ts-check
import cloudflare from "@astrojs/cloudflare";
import mdx from "@astrojs/mdx";
import { defineConfig } from "astro/config";
import { libraryProblems } from "./scripts/check-library-data.mjs";
import { FOLD_VERSION, rehypeFoldSections } from "./src/lib/fold-sections.mjs";

/**
 * Stop the build rather than publish a movie list that names a server.
 * @returns {import("astro").AstroIntegration}
 */
const libraryCheck = () => ({
	name: "library-check",
	hooks: {
		"astro:build:start": () => {
			const problems = libraryProblems();
			if (problems.length > 0) throw new Error(`Movie Library data: ${problems.join(" ")}`);
		},
	},
});

// https://astro.build/config
export default defineConfig({
	// Pages build their own links from the address they're opened at, so this is
	// only used where there's no visitor.
	site: "https://petrillo.vip",
	markdown: {
		// Tap-to-open sections for events with `foldSections: true`. The version
		// makes Astro rebuild its saved copies when the folding code changes.
		rehypePlugins: [[rehypeFoldSections, { version: FOLD_VERSION }]],
	},
	integrations: [mdx(), libraryCheck()],
	adapter: cloudflare({
		platformProxy: { enabled: true },
		// Our own front door for files (photos, the movie list): src/worker.ts.
		workerEntryPoint: { path: "src/worker.ts" },
	}),
});
