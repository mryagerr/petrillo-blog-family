// The New Year's Eve sheet (/kids-sheet/): every kid answers the same eight
// questions each December 31, so years later you can lay the answers side by
// side. That only works if the questions stay the same, so don't reword them
// once the first sheets are filled in.
//
// Filled-in answers are never typed into this public-facing page. When a sheet
// comes back, they go on a page behind the family link.

export interface KidQuestion {
	/** A short, permanent name, used to match answers from year to year. */
	id: string;
	ask: string;
	/** Blanks with a label each ("food ____ song ____") instead of plain lines. */
	blanks?: string[];
	/** An empty box to draw in. */
	draw?: boolean;
}

export const KID_QUESTIONS: readonly KidQuestion[] = [
	{ id: "best-day", ask: "What was your best day this year?" },
	{ id: "grow-up", ask: "What do you want to be?" },
	{ id: "laugh", ask: "Who makes you laugh the most?" },
	{ id: "favorites", ask: "What are your favorites right now?", blanks: ["Food", "Song", "Movie"] },
	{ id: "new-skill", ask: "What can you do now that you couldn't do last year?" },
	{ id: "learn-next", ask: "What do you want to learn next year?" },
	{ id: "house-rule", ask: "If you could make one rule for the whole family, what would it be?" },
	{ id: "draw-you", ask: "Draw yourself right now.", draw: true },
];
