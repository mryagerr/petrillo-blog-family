// Folds a long event write-up so it reads like a menu. Turned on per event
// with `foldSections: true` in its frontmatter.
//
// - Each day ("#### Tue, Jun 15") opens with a tap. Its line shows the bold
//   start of its ☀️ and 🌙 paragraphs, so the plan is readable while closed.
// - Each other "## Heading" opens with a tap. The one that holds the days
//   stays open, and so does "## Sign Up" (or "## RSVP").
//
// Nothing is removed from the write-up: it's the same Markdown, wrapped in the
// browser's own <details>. EventPost.astro opens the right one when a link
// points inside it, and opens them all for printing.

/** Change this when the output changes, so saved copies are rebuilt. */
export const FOLD_VERSION = 2;

/** Sections people must not miss. */
const STAYS_OPEN = /^\W*(sign[- ]?up|rsvp)\b/i;

/** @typedef {{ type: string, tagName?: string, value?: string, properties?: Record<string, unknown>, children?: Node[] }} Node */

/** @param {Node} node */
const isBlank = (node) => node.type === "text" && !node.value?.trim();

/** @param {Node} node @param {string} tag */
const is = (node, tag) => node.type === "element" && node.tagName === tag;

/** @param {Node} node @returns {string} */
const textOf = (node) => node.value ?? (node.children ?? []).map(textOf).join("");

/** Split a flat list of nodes at each heading of one level.
 * @param {Node[]} nodes @param {string} tag @param {string[]} [stop] tags that end a group */
function splitAt(nodes, tag, stop = []) {
	/** @type {(Node | { heading: Node, body: Node[] })[]} */
	const out = [];
	/** @type {{ heading: Node, body: Node[] } | undefined} */
	let group;
	for (const node of nodes) {
		if (is(node, tag)) {
			group = { heading: node, body: [] };
			out.push(group);
		} else if (group && !stop.some((s) => is(node, s))) {
			group.body.push(node);
		} else {
			group = undefined;
			out.push(node);
		}
	}
	return out;
}

/** @param {string} tagName @param {string | undefined} className @param {Node[]} children @returns {Node} */
const el = (tagName, className, children) => ({
	type: "element",
	tagName,
	properties: className ? { className: [className] } : {},
	children,
});

/** "☀️ Arrive & settle in · 🌙 Walk the Strip", from the bold starts of a day.
 * @param {Node[]} body */
function dayHint(body) {
	return body
		.filter((node) => is(node, "p"))
		.map((p) => p.children?.find((c) => !isBlank(c)))
		.filter((first) => first && is(first, "strong"))
		.map((strong) => textOf(/** @type {Node} */ (strong)).trim())
		.filter((text) => /^(☀️|🌙)/u.test(text))
		.map((text) => text.replace(/[.:]$/, ""))
		.join(" · ");
}

/** @param {Node} heading @param {Node[]} body @param {string} kind @param {string} [hint] */
const fold = (heading, body, kind, hint) => ({
	...el("details", undefined, [
		el("summary", undefined, [
			heading,
			...(hint ? [el("span", "fold-hint", [{ type: "text", value: hint }])] : []),
		]),
		el("div", "fold-body", body),
	]),
	properties: { className: ["fold", kind] },
});

/** @param {Node[]} nodes */
const foldDays = (nodes) =>
	splitAt(nodes, "h4", ["h3", "h2"]).map((part) =>
		"heading" in part
			? fold(part.heading, part.body, "fold-day", dayHint(part.body))
			: part,
	);

/** @param {Node[]} children */
export function foldSections(children) {
	return splitAt(children, "h2").flatMap((part) => {
		if (!("heading" in part)) return [part];
		const { heading, body } = part;
		if (body.some((node) => is(node, "h4"))) return [heading, ...foldDays(body)];
		if (STAYS_OPEN.test(textOf(heading))) return [heading, ...body];
		return [fold(heading, body, "fold-topic")];
	});
}

/** The rehype plugin (see astro.config.mjs). */
export function rehypeFoldSections() {
	/** @param {Node} tree @param {{ data: { astro?: { frontmatter?: Record<string, unknown> } } }} file */
	return (tree, file) => {
		if (file.data.astro?.frontmatter?.foldSections !== true) return;
		tree.children = foldSections(tree.children ?? []);
	};
}
