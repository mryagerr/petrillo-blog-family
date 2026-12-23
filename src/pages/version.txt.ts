import type { APIRoute } from "astro";

// Which version of the site is live? Open /version.txt to find out. Cloudflare
// fills these in when it builds; a build on someone's own computer says "local".
export const prerender = true;

export const GET: APIRoute = () => {
	const env = process.env;
	const lines = [
		`commit: ${env.WORKERS_CI_COMMIT_SHA ?? "local"}`,
		`branch: ${env.WORKERS_CI_BRANCH ?? "local"}`,
		`built: ${new Date().toISOString()}`,
	];
	return new Response(`${lines.join("\n")}\n`, {
		headers: { "Content-Type": "text/plain; charset=utf-8" },
	});
};
