// The server's clock, so the TV countdown is right even when the TV's isn't.
export const prerender = false;

export const GET = () =>
	new Response(JSON.stringify({ now: Date.now() }), {
		headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
	});
