// Pages made to print (the photo sign, the kids' sheet) are laid out at paper
// size. On a phone this shrinks that sheet to the width of the screen; the
// printed page always uses the real size (see `.sheet` in each page's styles).
export function fitSheet() {
	const sheet = document.querySelector<HTMLElement>(".sheet");
	if (!sheet) return;
	const paper = 8.5 * 96; // CSS pixels in 8.5 inches
	const fit = () => {
		const scale = Math.min(1, document.documentElement.clientWidth / paper);
		sheet.style.setProperty("--fit", String(scale));
	};
	fit();
	addEventListener("resize", fit);
}
