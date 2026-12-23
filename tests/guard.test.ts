// Only main may publish to petrillo.vip. Run with: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { blockReason } from "../scripts/guard-deploy.mjs";

const cloudflare = (branch: string | undefined, command = "deploy") =>
	blockReason({ WORKERS_CI: "1", WORKERS_CI_BRANCH: branch, WRANGLER_COMMAND: command });

test("only main publishes; other branches may make previews", () => {
	assert.equal(cloudflare("main"), undefined);
	assert.match(cloudflare("claude/some-work") ?? "", /NOT been changed/);
	assert.match(cloudflare("maintenance") ?? "", /NOT been changed/);
	assert.equal(cloudflare("claude/some-work", "versions upload"), undefined);
	assert.equal(blockReason({ WRANGLER_COMMAND: "deploy" }), undefined, "not on Cloudflare: npm run check");
});

test("the guard is switched on, and photos can't go around the lock", () => {
	const settings = JSON.parse(readFileSync(new URL("../wrangler.json", import.meta.url), "utf8"));
	assert.match(settings.build.command, /guard-deploy\.mjs/);
	// Every request goes to src/worker.ts first, except these harmless files.
	const rules: string[] = settings.assets.run_worker_first;
	assert.ok(rules.includes("/*"));
	for (const rule of rules.filter((r) => r.startsWith("!"))) {
		assert.ok(rule.startsWith("!/_astro/") || rule.startsWith("!/fonts/"), rule);
	}
});
