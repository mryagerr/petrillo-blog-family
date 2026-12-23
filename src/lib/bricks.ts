// Numbers built from toy bricks: the "2027" on the New Year's Eve invitation
// and the TV countdown, and the year on each year-in-review page.
// Each digit is a grid 3 bricks wide and 5 high.
const DIGITS: Record<string, string[]> = {
	"0": ["111", "101", "101", "101", "111"],
	"1": ["010", "110", "010", "010", "111"],
	"2": ["111", "001", "111", "100", "111"],
	"3": ["111", "001", "111", "001", "111"],
	"4": ["101", "101", "111", "001", "001"],
	"5": ["111", "100", "111", "001", "111"],
	"6": ["111", "100", "111", "101", "111"],
	"7": ["111", "001", "001", "001", "001"],
	"8": ["111", "101", "111", "101", "111"],
	"9": ["111", "101", "111", "001", "111"],
};

export const RED = "#E8483C";
export const YELLOW = "#FFC83D";
export const BLUE = "#3D8BFF";
export const GREEN = "#3FBF6A";

// One color per digit, with a darker shade for the brick's lower edge.
const COLORS = [
	{ color: RED, dark: "#B8362C" },
	{ color: YELLOW, dark: "#D9A01C" },
	{ color: BLUE, dark: "#2A67C9" },
	{ color: GREEN, dark: "#2D9450" },
];

export const BRICK_W = 40;
export const BRICK_H = 24;
export const STUD_H = 6;
const GAP = 2;
const DIGIT_GAP = 26;
const DIGIT_W = 3 * BRICK_W + 2 * GAP;

export interface Brick {
	x: number;
	y: number;
	color: string;
	dark: string;
	/** Nothing sits on top of it, so its two studs show. */
	topmost: boolean;
	/** Which digit it belongs to, from the left. */
	digit: number;
	/** Which row it's in; 0 is the bottom. */
	row: number;
}

export interface BrickNumber {
	bricks: Brick[];
	width: number;
	height: number;
}

/** A number in bricks, ordered the way you'd build it: bottom row first. */
export function brickNumber(value: number | string): BrickNumber {
	const digits = [...String(value)];
	const bricks = digits.flatMap((digit, d) => {
		const rows = DIGITS[digit] ?? [];
		return rows.flatMap((cells, r) =>
			[...cells].flatMap((cell, c): Brick[] =>
				cell !== "1"
					? []
					: [
							{
								x: d * (DIGIT_W + DIGIT_GAP) + c * (BRICK_W + GAP),
								y: STUD_H + r * (BRICK_H + GAP),
								...COLORS[d % COLORS.length],
								topmost: r === 0 || rows[r - 1][c] !== "1",
								digit: d,
								row: rows.length - 1 - r,
							},
						],
			),
		);
	});
	bricks.sort((a, b) => a.row - b.row || a.x - b.x);
	return {
		bricks,
		width: digits.length * DIGIT_W + (digits.length - 1) * DIGIT_GAP,
		height: STUD_H + 5 * BRICK_H + 4 * GAP,
	};
}
