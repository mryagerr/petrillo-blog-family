type Runtime = import("@astrojs/cloudflare").Runtime<Env>;
type Access = import("./lib/access").Access;

interface Env {
	/** Optional: lets the 40th trip page show live sign-up totals (src/lib/signups.ts). */
	TALLY_API_KEY?: string;
}

declare namespace App {
	// Set for every visit by src/middleware.ts.
	interface Locals extends Runtime, Access {
		/** They opened a family link that no longer works (it was replaced). */
		oldLink?: boolean;
	}
}
