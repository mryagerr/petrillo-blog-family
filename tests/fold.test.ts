// The tap-to-open days and topics on long event pages. Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { foldSections, rehypeFoldSections } from "../src/lib/fold-sections.mjs";

type Tag = { type: string; tagName?: string; value?: string; properties?: Record<string, unknown>; children?: Tag[] };
const el = (tagName: string, ...children: (Tag | string)[]): Tag => ({
	type: "element", tagName, properties: {},
	children: children.map((c) => (typeof c === "string" ? { type: "text", value: c } : c)),
});
/** The page as an outline: "details(summary(h2 …) div(…))". */
const outline = (n: Tag): string =>
	n.type === "text" ? n.value! : `${n.tagName}(${(n.children ?? []).map(outline).join(" ")})`;

const page = () => [
	el("p", "Intro"),
	el("h2", "Sign Up"), el("p", "Button"),
	el("h2", "Itinerary"), el("p", "Ten days"),
	el("h3", "Vegas"),
	el("h4", "Tue"), el("p", el("strong", "☀️ Arrive."), " Then rest."), el("p", el("strong", "🌙 The Strip"), " and dinner."),
	el("h4", "Wed"), el("p", "Pool"),
	el("h3", "Zion"), el("p", "Drive"),
	el("h2", "Packing"), el("ul", "Hat"),
];

test("days and topics fold; sign-up and the intro stay open", () => {
	const got = foldSections(page()).map(outline);
	assert.deepEqual(got, [
		"p(Intro)",
		"h2(Sign Up)", "p(Button)",
		"h2(Itinerary)", "p(Ten days)", "h3(Vegas)",
		"details(summary(h4(Tue) span(☀️ Arrive · 🌙 The Strip)) div(p(strong(☀️ Arrive.)  Then rest.) p(strong(🌙 The Strip)  and dinner.)))",
		"details(summary(h4(Wed)) div(p(Pool)))",
		"h3(Zion)", "p(Drive)",
		"details(summary(h2(Packing)) div(ul(Hat)))",
	]);
});

test("nothing is lost, and other events are left alone", () => {
	const words = (nodes: Tag[]): string => nodes.map((n) => n.value ?? words(n.children ?? [])).join("");
	const before = words(page());
	const hint = "☀️ Arrive · 🌙 The Strip";
	assert.equal(words(foldSections(page())).replace(hint, ""), before);

	const run = (frontmatter: Record<string, unknown>) => {
		const tree: Tag = { type: "root", children: page() };
		rehypeFoldSections()(tree, { data: { astro: { frontmatter } } });
		return outline(tree).includes("details(");
	};
	assert.equal(run({ foldSections: true }), true);
	assert.equal(run({}), false);
});
