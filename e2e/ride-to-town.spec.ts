import { expect, type Page, test } from "@playwright/test";
import { register, uniqueName } from "./helpers";
import { BASE } from "./support/auth";
import { expectArea, TRAVEL_TIMEOUT } from "./support/nav";

/**
 * Waits for the world to be interactive, re-entering the route once if the
 * first load raced the session check and bounced to a menu (a cold Phoenix
 * takes noticeably longer to answer `/api/auth/me` than a warm one).
 */
async function ensureWorld(page: Page): Promise<void> {
	const ready = () =>
		page.evaluate(() =>
			Boolean(document.querySelector('main[data-world-ready="true"]')),
		);
	for (let attempt = 0; attempt < 2; attempt++) {
		await page
			.waitForFunction(
				() => Boolean(document.querySelector('main[data-world-ready="true"]')),
				null,
				{ timeout: 45_000 },
			)
			.catch(() => {});
		if (await ready()) return;
		await page.goto(`${BASE}/world`);
	}
	if (!(await ready())) throw new Error("the world never became interactive");
}

/** Movement key for each axis, matching the world's KeyboardEvent.code names. */
const KEY = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown" };

/**
 * Steers toward a point until the travel prompt names `prompt`, or the point is
 * within `radius`.
 *
 * A fixed held key cannot do this: the e2e walk runs at triple speed, so a few
 * seconds overshoot the grazing herd and pin the player against the map edge.
 */
async function walkToward(
	page: Page,
	target: { x: number; y: number },
	prompt: string,
	timeout = 40_000,
	radius = 45,
): Promise<void> {
	const deadline = Date.now() + timeout;
	const held = new Set<string>();
	try {
		for (;;) {
			const state = await page.evaluate(() => {
				const main = document.querySelector("main")!;
				return {
					x: Number(main.dataset.playerX),
					y: Number(main.dataset.playerY),
					prompt:
						document.querySelector('[data-testid="travel-prompt"]')
							?.textContent ?? null,
				};
			});
			if (state.prompt?.includes(prompt)) return;
			const dx = target.x - state.x;
			const dy = target.y - state.y;
			if (Math.hypot(dx, dy) <= radius) return;
			if (Date.now() >= deadline)
				throw new Error(
					`never reached ${prompt} near ${JSON.stringify(target)}; at ${state.x},${state.y} the prompt reads ${JSON.stringify(state.prompt)}`,
				);

			const want = new Set<string>();
			if (dx > 20) want.add(KEY.right);
			else if (dx < -20) want.add(KEY.left);
			if (dy > 20) want.add(KEY.down);
			else if (dy < -20) want.add(KEY.up);
			for (const key of held) if (!want.has(key)) await page.keyboard.up(key);
			for (const key of want) if (!held.has(key)) await page.keyboard.down(key);
			held.clear();
			for (const key of want) held.add(key);
			await page.waitForTimeout(200);
		}
	} finally {
		for (const key of held) await page.keyboard.up(key);
	}
}

/**
 * The train is the only way into town today, so a farm without one has no
 * marketplace at all. Riding out gives every player a second route long before
 * the storyline hands them a train.
 */
test("a rider reaches the marketplace without a train", async ({ page }) => {
	test.setTimeout(180_000);

	// The UI signup signs the account in *and* opens the farm, so the world is
	// live before the first keystroke; the API shortcut raced the cookie here.
	await register(page, uniqueName("Rider")).catch(() => {});
	await ensureWorld(page);

	// The black horse grazes east of the spawn, beside the barn.
	await walkToward(page, { x: 890, y: 470 }, "ride a horse");
	await page.keyboard.press("e");
	await expect(page.getByTestId("travel-prompt")).toContainText("dismount");

	// Ride to the platform and take the road into town instead of the train.
	await walkToward(page, { x: 930, y: 600 }, "ride to the marketplace", 60_000);
	await page.keyboard.press("e");

	await expectArea(page, /^Marketplace map/, TRAVEL_TIMEOUT);
});
