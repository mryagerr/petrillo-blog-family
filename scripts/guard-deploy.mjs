// Only `main` may publish to petrillo.vip.
//
// Cloudflare builds every branch that gets pushed, and its branch builds were
// running `wrangler deploy`, which replaces the live site with whatever that
// branch happens to contain. Unmerged work went live, and merged work vanished
// whenever another branch was pushed after it.
//
// Wrangler runs this script before it builds anything (see "build" in
// wrangler.json) and stops if it exits with an error. Preview builds
// (`wrangler versions upload`) always pass: they get their own link and never
// touch petrillo.vip. Nothing here affects local work or `npm run check`.
import process from "node:process";
import { fileURLToPath } from "node:url";

export const LIVE_BRANCH = "main";

/** Why this publish must stop, or `undefined` when it may go ahead. */
export function blockReason(env) {
	const onCloudflare = Boolean(env.WORKERS_CI);
	const publishing = env.WRANGLER_COMMAND === "deploy";
	const branch = env.WORKERS_CI_BRANCH?.trim();
	if (!onCloudflare || !publishing || branch === LIVE_BRANCH) return undefined;
	if (!branch) return undefined; // Cloudflare always sets it; never block main by accident.
	return [
		`Not publishing: "${branch}" is not "${LIVE_BRANCH}".`,
		`petrillo.vip has NOT been changed. Merge the pull request to publish this work.`,
		`To get a preview link for every branch instead of this message, set the`,
		`non-production branch deploy command in Cloudflare to: npx wrangler versions upload`,
	].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const reason = blockReason(process.env);
	if (reason) {
		console.error(`\n${reason}\n`);
		process.exit(1);
	}
}
