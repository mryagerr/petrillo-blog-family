// Extra floaters for the animated lazy river (scripts/render-river-gif.mjs):
// Vegas and Zion characters drawn in the same top-down style as the hero SVG.
// Each is drawn around (0, 0) on a tube of radius 60, head on the left, feet
// on the right (they float feet-first, left to right).
//
// Order matters: they join the loop after the hero's floaters, alternating
// the far (upper) and near (lower) side of the channel.

const SEAMS =
	'<circle cx="22.0" cy="38.1" r="5" fill="DARK"/><circle cx="22.0" cy="-38.1" r="5" fill="DARK"/>' +
	'<circle cx="-28.3" cy="-33.7" r="5" fill="DARK"/><circle cx="-28.3" cy="33.7" r="5" fill="DARK"/>';

function tube(fill, dark, light) {
	return (
		`<circle r="60" fill="${fill}"/><circle r="60" fill="none" stroke="${dark}" stroke-width="3"/>` +
		`<path d="M-44-34A56 56 0 0 1 24-54" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round" stroke-opacity="0.8"/>` +
		`<circle r="27" fill="${dark}"/>` +
		SEAMS.replaceAll("DARK", dark)
	);
}

const eyes = '<rect x="-44" y="-9" width="5" height="7" rx="2" fill="#1B2433"/><rect x="-44" y="2" width="5" height="7" rx="2" fill="#1B2433"/>';
const drink = (x, y, color = "#FF6B5B") =>
	`<circle cx="${x}" cy="${y}" r="8" fill="#F3D2B3"/><circle cx="${x}" cy="${y}" r="6.5" fill="${color}" stroke="#8A97A3" stroke-width="2"/>`;

// --- Vegas: a jumpsuit-and-pompadour lounge singer, mid-song ---------------
const crooner = (() => {
	const skin = "#F3D2B3";
	const suit = "#F7F4EC";
	const gold = "#E8B931";
	const hair = "#151515";
	return (
		tube("#E8483C", "#B8362C", "#FF9A8F") +
		// White flared jumpsuit legs with gold piping and white boots
		`<path d="M6-9L72-16M6 9L72 13" stroke="${suit}" stroke-width="15" stroke-linecap="round"/>` +
		`<path d="M64-25L84-29L86-6L66-8zM66 4L86 2L84 26L64 22z" fill="${suit}" stroke="#DDD6C4" stroke-width="1.5"/>` +
		`<path d="M10-10L66-16M10 10L66 13" stroke="${gold}" stroke-width="2.5" stroke-dasharray="3 5"/>` +
		`<ellipse cx="90" cy="-17" rx="7" ry="6" fill="#FFFFFF" stroke="#CFC8B8"/><ellipse cx="90" cy="14" rx="7" ry="6" fill="#FFFFFF" stroke="#CFC8B8"/>` +
		// Arm down along the side, with a flared cuff
		`<path d="M-30 17Q-18 44 12 48" fill="none" stroke="${suit}" stroke-width="11" stroke-linecap="round"/><circle cx="16" cy="48" r="6" fill="${skin}"/>` +
		// Jumpsuit torso with studs, deep V and a huge gold belt buckle
		`<ellipse cx="-18" rx="25" ry="20" fill="${suit}" stroke="#DDD6C4" stroke-width="1.5"/>` +
		`<path d="M-40-7L-20 0L-40 7z" fill="${skin}"/>` +
		[[-28, -13], [-20, -15], [-12, -13], [-28, 13], [-20, 15], [-12, 13], [-10, -6], [-10, 6]]
			.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="${gold}"/>`)
			.join("") +
		`<rect x="-3" y="-19" width="8" height="38" rx="3" fill="${gold}"/><rect x="-5" y="-8" width="12" height="16" rx="3" fill="#F7D65A" stroke="#B88A12" stroke-width="2"/>` +
		// Big pointed collar
		`<path d="M-36-8L-26-24L-30-4zM-36 8L-26 24L-30 4z" fill="${suit}" stroke="#DDD6C4"/>` +
		// Arm up, holding a microphone
		`<path d="M-30-17Q-18-46 10-50" fill="none" stroke="${suit}" stroke-width="11" stroke-linecap="round"/><circle cx="14" cy="-50" r="6" fill="${skin}"/>` +
		`<path d="M14-50L30-58" stroke="#2B2F36" stroke-width="4" stroke-linecap="round"/><circle cx="33" cy="-60" r="5.5" fill="#9AA3AD" stroke="#5E6873" stroke-width="1.5"/>` +
		// Pompadour, sideburns and gold aviators
		`<ellipse cx="-55" rx="18" ry="16" fill="${hair}"/>` +
		`<ellipse cx="-44" rx="11" ry="12" fill="${skin}"/>` +
		`<path d="M-58-14Q-32-18-37-1Q-44-8-58-4z" fill="${hair}"/>` +
		`<rect x="-48" y="-13" width="11" height="4" rx="2" fill="${hair}"/><rect x="-48" y="9" width="11" height="4" rx="2" fill="${hair}"/>` +
		`<rect x="-46" y="-11" width="8" height="9" rx="3" fill="#3A2A10" stroke="${gold}" stroke-width="1.6"/>` +
		`<rect x="-46" y="2" width="8" height="9" rx="3" fill="#3A2A10" stroke="${gold}" stroke-width="1.6"/>` +
		`<path d="M-42-2V2" stroke="${gold}" stroke-width="1.6"/>`
	);
})();

// --- Zion: a bighorn sheep in sunglasses, drink in hoof ----------------------
const bighorn = (() => {
	const fur = "#B8875A";
	const horn = "#7A5A36";
	return (
		tube("#FF8A3D", "#D9651C", "#FFC08A") +
		// Hind legs stretched out, black hooves
		`<path d="M8-10L70-20M8 10L70 18" stroke="${fur}" stroke-width="10" stroke-linecap="round"/>` +
		`<ellipse cx="76" cy="-21" rx="6" ry="5" fill="#2B2420"/><ellipse cx="76" cy="19" rx="6" ry="5" fill="#2B2420"/>` +
		// Body, pale belly, white rump
		`<ellipse cx="-10" rx="32" ry="22" fill="${fur}"/>` +
		`<ellipse cx="-12" rx="21" ry="13" fill="#E8D3B5"/>` +
		`<circle cx="20" r="10" fill="#F2EDE3"/>` +
		// Front legs: one resting, one raising a drink
		`<path d="M-30 14Q-22 38 0 44" fill="none" stroke="${fur}" stroke-width="9" stroke-linecap="round"/><ellipse cx="4" cy="44" rx="5" ry="4.5" fill="#2B2420"/>` +
		`<path d="M-30-14Q-22-40 2-46" fill="none" stroke="${fur}" stroke-width="9" stroke-linecap="round"/>` +
		`<circle cx="8" cy="-48" r="6.5" fill="#3FBF6A" stroke="#8A97A3" stroke-width="2"/><ellipse cx="3" cy="-46" rx="5" ry="4.5" fill="#2B2420"/>` +
		// Head, ears, muzzle
		`<ellipse cx="-44" cy="-15" rx="6" ry="4" fill="${fur}"/><ellipse cx="-44" cy="15" rx="6" ry="4" fill="${fur}"/>` +
		`<ellipse cx="-50" rx="15" ry="13" fill="${fur}"/>` +
		`<ellipse cx="-63" rx="7" ry="8" fill="#F2EDE3"/><ellipse cx="-67" rx="2" ry="3.5" fill="#3B2A20"/>` +
		// Big curled horns
		`<path d="M-46-10C-40-32-64-40-72-26C-77-17-67-11-61-17" fill="none" stroke="${horn}" stroke-width="12" stroke-linecap="round"/>` +
		`<path d="M-46 10C-40 32-64 40-72 26C-77 17-67 11-61 17" fill="none" stroke="${horn}" stroke-width="12" stroke-linecap="round"/>` +
		`<path d="M-45-14C-41-30-62-37-69-26M-45 14C-41 30-62 37-69 26" fill="none" stroke="#A8875E" stroke-width="2.5" stroke-dasharray="2 4"/>` +
		// Sunglasses
		`<rect x="-55" y="-10" width="9" height="8" rx="3" fill="#1B2433"/><rect x="-55" y="2" width="9" height="8" rx="3" fill="#1B2433"/><path d="M-51-2V2" stroke="#1B2433" stroke-width="2"/>`
	);
})();

// --- Vegas: a showgirl in a giant feather headdress -------------------------
const showgirl = (() => {
	const skin = "#E0A47A";
	const sequin = "#E0218A";
	const feathers = [];
	const colors = ["#FF4FA3", "#FFFFFF", "#B04FE0", "#FFFFFF"];
	for (let i = 0; i < 9; i++) {
		const deg = 125 + i * 13.75; // fan out behind the head, to the left
		const rad = (deg * Math.PI) / 180;
		const cx = -52 + 30 * Math.cos(rad);
		const cy = 30 * Math.sin(rad);
		feathers.push(
			`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="24" ry="7" transform="rotate(${deg} ${cx.toFixed(1)} ${cy.toFixed(1)})" fill="${colors[i % colors.length]}" stroke="#E36BAE" stroke-width="1.2"/>`,
		);
	}
	return (
		tube("#FF6FB5", "#D94A92", "#FFC2E0") +
		// Long legs, pink heels
		`<path d="M6-9L80-17M6 9L80 14" stroke="${skin}" stroke-width="12" stroke-linecap="round"/>` +
		`<path d="M80-21L94-17L80-12zM80 10L94 14L80 19z" fill="${sequin}"/>` +
		// Silver hip piece, sequined leotard
		`<path d="M-4-9L18-11M-4 9L18 10" stroke="#C0C6D0" stroke-width="19" stroke-linecap="round"/>` +
		`<ellipse cx="-18" rx="25" ry="20" fill="${sequin}"/>` +
		[[-30, -8], [-24, 4], [-16, -12], [-12, 8], [-6, -2], [-20, 14], [-26, -14]]
			.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#FFFFFF"/>`)
			.join("") +
		// Both arms up in a wave, one with a cocktail
		`<path d="M-30-17Q-18-46 14-50" fill="none" stroke="${skin}" stroke-width="9" stroke-linecap="round"/>` +
		drink(18, -50, "#FF4FA3").replaceAll("#F3D2B3", skin) +
		`<path d="M-30 17Q-14 44 18 44" fill="none" stroke="${skin}" stroke-width="9" stroke-linecap="round"/><circle cx="20" cy="44" r="6" fill="${skin}"/>` +
		// Feather headdress, then the head on top
		feathers.join("") +
		`<circle cx="-52" r="15" fill="#5A3420"/>` +
		`<ellipse cx="-46" rx="11" ry="12" fill="${skin}"/>` +
		`<path d="M-58-14Q-63 0-58 14" fill="none" stroke="#F5D04A" stroke-width="4" stroke-linecap="round"/><circle cx="-61" r="4" fill="#6FD6FF" stroke="#F5D04A" stroke-width="1.5"/>` +
		`<rect x="-46" y="-10" width="6" height="3" rx="1.5" fill="#B04FE0"/><rect x="-46" y="7" width="6" height="3" rx="1.5" fill="#B04FE0"/>` +
		eyes +
		`<ellipse cx="-37" rx="2" ry="4" fill="#E8483C"/>`
	);
})();

// --- Zion: a rock squirrel that has stolen a whole bag of chips --------------
const squirrel = (() => {
	const fur = "#8C7A66";
	return (
		tube("#3FBF6A", "#2A9150", "#A8EBBF") +
		// Chips scattered on the tube
		[[32, -34, 0], [40, 24, 40], [-12, 48, 80], [-44, -32, 20], [16, 50, 60]]
			.map(
				([x, y, r]) =>
					`<path d="M${x - 6} ${y}Q${x} ${y - 8} ${x + 6} ${y}Q${x} ${y + 5} ${x - 6} ${y}z" transform="rotate(${r} ${x} ${y})" fill="#F5C84A" stroke="#D9A01C" stroke-width="1"/>`,
			)
			.join("") +
		// The squirrel itself, drawn small and scaled up to fill the tube
		`<g transform="translate(6 0) scale(1.55)">` +
		// Big bushy tail curling off to the right
		`<path d="M8 2C22-22 42-12 36 6C32 18 20 16 24 8" fill="none" stroke="#A08E78" stroke-width="17" stroke-linecap="round"/>` +
		`<path d="M8 2C22-22 42-12 36 6C32 18 20 16 24 8" fill="none" stroke="#C7B8A2" stroke-width="5" stroke-linecap="round"/>` +
		// Body
		`<ellipse cx="-4" rx="19" ry="15" fill="${fur}"/>` +
		// The bag (bigger than he is), red with a yellow band and crimped top
		`<g transform="rotate(-8 -6 0)"><rect x="-20" y="-17" width="28" height="34" rx="4" fill="#E8483C" stroke="#B8362C" stroke-width="2"/>` +
		`<rect x="-12" y="-17" width="9" height="34" fill="#F5D04A"/>` +
		`<path d="M-20-17V17" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="2 3"/></g>` +
		// Little paws gripping it
		`<ellipse cx="-14" cy="-17" rx="4" ry="3.5" fill="${fur}"/><ellipse cx="-14" cy="17" rx="4" ry="3.5" fill="${fur}"/>` +
		// Head with ears and cheeks stuffed full
		`<circle cx="-30" cy="-9" r="4.5" fill="${fur}"/><circle cx="-30" cy="9" r="4.5" fill="${fur}"/>` +
		`<circle cx="-30" r="11" fill="${fur}"/>` +
		`<circle cx="-34" cy="-7" r="5.5" fill="#A8977F"/><circle cx="-34" cy="7" r="5.5" fill="#A8977F"/>` +
		`<circle cx="-35" cy="-3.5" r="2.4" fill="#1B2433"/><circle cx="-35" cy="3.5" r="2.4" fill="#1B2433"/>` +
		`<circle cx="-35.6" cy="-4.2" r="0.8" fill="#FFFFFF"/><circle cx="-35.6" cy="2.8" r="0.8" fill="#FFFFFF"/>` +
		// A chip in its mouth
		`<path d="M-48 0Q-42-8-38 0Q-42 6-48 0z" fill="#F5C84A" stroke="#D9A01C" stroke-width="1"/>` +
		`</g>`
	);
})();

// --- Vegas: a sunburned tourist with a yard-long slushie ----------------------
const tourist = (() => {
	const skin = "#F29C7E";
	return (
		tube("#2F6FE0", "#1B4FB0", "#7FB0FF") +
		// Legs, white socks with sandals
		`<path d="M6-9L80-18M6 9L80 15" stroke="${skin}" stroke-width="13" stroke-linecap="round"/>` +
		`<ellipse cx="86" cy="-19" rx="9" ry="6.5" fill="#FFFFFF"/><ellipse cx="86" cy="16" rx="9" ry="6.5" fill="#FFFFFF"/>` +
		`<path d="M84-25V-13M84 10V22" stroke="#7A4E2D" stroke-width="3"/>` +
		// Khaki shorts, loud flowered shirt
		`<path d="M-4-9L22-11M-4 9L22 10" stroke="#C9B27C" stroke-width="19" stroke-linecap="round"/>` +
		`<ellipse cx="-18" rx="25" ry="20" fill="#1FB5A8"/>` +
		[[-30, -10, "#FFD23F"], [-18, 10, "#FF6B5B"], [-8, -12, "#FF6B5B"], [-28, 12, "#FFFFFF"], [-14, -2, "#FFD23F"]]
			.map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="${c}"/><circle cx="${x}" cy="${y}" r="1.2" fill="#1FB5A8"/>`)
			.join("") +
		// The yard-long slushie, held on the belly, straw to the mouth
		`<path d="M-36 0L-10 -2" stroke="#FF4FA3" stroke-width="3" stroke-linecap="round"/>` +
		`<g transform="rotate(-6 -10 0)"><path d="M-12-7L58-5Q78-16 86 0Q78 16 58 5L-12 7Q-16 0-12-7z" fill="#C8F6FA" stroke="#7FD9E3" stroke-width="2"/>` +
		`<path d="M-6-4L58-3Q74-12 80 0Q74 12 58 3L-6 4z" fill="#FF5A3C"/>` +
		`<path d="M8-4V4M28-4V4M48-4V4" stroke="#FFB199" stroke-width="2"/></g>` +
		// Arms hugging it
		`<path d="M-30-17Q-18-26 0-12" fill="none" stroke="${skin}" stroke-width="10" stroke-linecap="round"/><circle cx="2" cy="-10" r="6" fill="${skin}"/>` +
		`<path d="M-30 17Q-18 26 0 12" fill="none" stroke="${skin}" stroke-width="10" stroke-linecap="round"/><circle cx="2" cy="10" r="6" fill="${skin}"/>` +
		// Bucket hat, red face, white sunglasses
		`<ellipse cx="-53" rx="17" ry="20" fill="#D8C9A0" stroke="#B8A576" stroke-width="1.5"/>` +
		`<ellipse cx="-44" rx="10" ry="11" fill="${skin}"/>` +
		`<ellipse cx="-57" rx="11" ry="13" fill="#C9B27C"/>` +
		`<rect x="-46" y="-10" width="7" height="8" rx="2.5" fill="#1B2433" stroke="#FFFFFF" stroke-width="1.8"/>` +
		`<rect x="-46" y="2" width="7" height="8" rx="2.5" fill="#1B2433" stroke="#FFFFFF" stroke-width="1.8"/>`
	);
})();

// --- Zion: a worn-out Narrows hiker, napping under a sun hat -----------------
const hiker = (() => {
	const skin = "#E0A47A";
	return (
		tube("#19A7B8", "#127A87", "#8FE3EC") +
		// Legs, wool socks, big wet hiking boots
		`<path d="M6-9L76-17M6 9L76 14" stroke="${skin}" stroke-width="13" stroke-linecap="round"/>` +
		`<path d="M66-16L76-17M66 13L76 14" stroke="#9AA3AD" stroke-width="14" stroke-linecap="round"/>` +
		`<ellipse cx="86" cy="-18" rx="13" ry="9" fill="#6B4A2E"/><ellipse cx="86" cy="15" rx="13" ry="9" fill="#6B4A2E"/>` +
		`<path d="M80-21L88-15M80-15L88-21M80 12L88 18M80 18L88 12" stroke="#E8C77A" stroke-width="1.6"/>` +
		// Olive shorts, orange shirt, backpack straps
		`<path d="M-4-9L22-11M-4 9L22 10" stroke="#6E7A45" stroke-width="19" stroke-linecap="round"/>` +
		`<ellipse cx="-18" rx="25" ry="20" fill="#E07A2E"/>` +
		`<path d="M-38-11L-2-15M-38 11L-2 15" stroke="#2E3A44" stroke-width="5" stroke-linecap="round"/>` +
		`<path d="M-20-12V12" stroke="#2E3A44" stroke-width="3"/>` +
		// Arms folded on the chest
		`<path d="M-32-17Q-14-10-8 6" fill="none" stroke="${skin}" stroke-width="10" stroke-linecap="round"/>` +
		`<path d="M-32 17Q-14 10-8-6" fill="none" stroke="${skin}" stroke-width="10" stroke-linecap="round"/>` +
		// Trekking poles across the lap
		`<path d="M-18-50L58 38M-6-54L66 30" stroke="#9AA3AD" stroke-width="3.5" stroke-linecap="round"/>` +
		`<path d="M-18-50L-12-43M-6-54L0-47" stroke="#2B2F36" stroke-width="6" stroke-linecap="round"/>` +
		`<circle cx="58" cy="38" r="4" fill="none" stroke="#2B2F36" stroke-width="2"/><circle cx="66" cy="30" r="4" fill="none" stroke="#2B2F36" stroke-width="2"/>` +
		// Sun hat over the face
		`<circle cx="-48" r="23" fill="#D9C79B" stroke="#B8A576" stroke-width="2"/>` +
		`<circle cx="-48" r="13" fill="#C9B585"/><circle cx="-48" r="13" fill="none" stroke="#6E7A45" stroke-width="3"/>` +
		// Zzz
		`<g font-family="Fredoka, Nunito, Arial, sans-serif" font-weight="700" fill="#FFFFFF">` +
		`<text x="-66" y="-36" font-size="14" transform="rotate(12 -66 -36)">z</text>` +
		`<text x="-80" y="-50" font-size="18" transform="rotate(12 -80 -50)">z</text>` +
		`<text x="-96" y="-66" font-size="22" transform="rotate(12 -96 -66)">z</text></g>`
	);
})();

/** Drawn in loop order; `far` = upper side of the channel. */
export const EXTRA_FLOATERS = [
	{ name: "lounge singer", far: false, rot: -6, markup: crooner },
	{ name: "bighorn sheep", far: true, rot: 8, markup: bighorn },
	{ name: "showgirl", far: false, rot: -10, markup: showgirl },
	{ name: "rock squirrel", far: true, rot: 6, markup: squirrel },
	{ name: "tourist", far: false, rot: 4, markup: tourist },
	{ name: "hiker", far: true, rot: -8, markup: hiker },
];
