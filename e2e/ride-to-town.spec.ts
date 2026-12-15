import { expect, type Page, test } from "@playwright/test";
import { registerFast, uniqueName } from "./helpers";
import { BASE, waitForWorld } from "./support/auth";
import { expectArea, TRAVEL_TIMEOUT } from "./support/nav";

/** Movement key for each axis, matching the world's KeyboardEvent.code names. */
const KEY = {
	left: "ArrowLeft",
	right: "ArrowRight",
	up: "ArrowUp",
	down: "ArrowDown",
};

/**
 * Steers toward a point until the travel prompt names `prompt`, or the point is
 * within `radius`.
 *
 * A fixed held key cannot do this: the e2e walk runs at triple speed, so a few
 * seconds overshoot the horse and pin the player against the map edge.
 */
async function walkToward(
	page: Page,
	target: { x: number; y: number },
	prompt: string | null,
	timeout = 40_000,
	radius = 45,
): Promise<void> {
	const deadline = Date.now() + timeout;
	const held = new Set<string>();
	let lastPos = { x: -1, y: -1 };
	let stalledSince = Date.now();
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
			if (prompt !== null && state.prompt?.includes(prompt)) return;
			const dx = target.x - state.x;
			const dy = target.y - state.y;
			if (Math.hypot(dx, dy) <= radius) return;
			if (Date.now() >= deadline)
				throw new Error(
					`never reached ${prompt} near ${JSON.stringify(target)}; at ${state.x},${state.y} the prompt reads ${JSON.stringify(state.prompt)}`,
				);

			// Farm props and fences pin a straight-line walk; sidestep when the
			// player stops making progress rather than burning the whole budget.
			if (Math.hypot(state.x - lastPos.x, state.y - lastPos.y) > 4) {
				lastPos = { x: state.x, y: state.y };
				stalledSince = Date.now();
			} else if (Date.now() - stalledSince > 1_200) {
				const dodge = dx >= 0 ? KEY.up : KEY.down;
				await page.keyboard.down(dodge);
				await page.waitForTimeout(350);
				await page.keyboard.up(dodge);
				stalledSince = Date.now();
				continue;
			}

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
 * Presses an action key until `check` passes.
 *
 * Deliberately not a long hold: the world counts every keydown, so holding E
 * mounts the horse and then dismounts again on the auto-repeat. A single quick
 * press is occasionally dropped between frames, so it is repeated instead.
 */
async function pressUntil(
	page: Page,
	key: string,
	check: () => Promise<boolean>,
	attempts = 5,
): Promise<void> {
	for (let attempt = 0; attempt < attempts; attempt++) {
		await page.keyboard.press(key);
		await page.waitForTimeout(500);
		if (await check()) return;
	}
	throw new Error(`pressing ${key} never reached the expected state`);
}

/** True when the world canvas is showing `label`. */
async function showsArea(page: Page, label: RegExp): Promise<boolean> {
	const aria = await page
		.locator("canvas.farm-map-canvas")
		.getAttribute("aria-label");
	return aria !== null && label.test(aria);
}

/** Blocks until the world is interactive, re-entering the route once. */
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

/**
 * Walt's tomato order is the only way a farm gets a horse, so the spec grants
 * one through the test hook before booting the world it rides in.
 */
test("a rider takes the horse to the marketplace and back", async ({ page }) => {
	test.setTimeout(240_000);

	// The API signup is a fraction of the UI flow's cost, and `ensureWorld`
	// retries the route it races against.
	await registerFast(page, uniqueName("Rider")).catch(() => {});
	await ensureWorld(page);
	await page.request.post(`${BASE}/api/dev/horse`, {
		data: { color: "pintohorse" },
	});
	// The market — and the ride into it — closes at night, and the world clock
	// runs on real time, so the trip has to start in daylight.
	await page.request.post(`${BASE}/api/dev/day`);
	await page.goto(`${BASE}/world`);
	await waitForWorld(page);

	// The farm's own horse grazes beside the barn.
	await walkToward(page, { x: 900, y: 500 }, "ride a horse");
	await pressUntil(page, "e", async () =>
		(await page.getByTestId("travel-prompt").textContent())?.includes(
			"dismount",
		) ?? false,
	);

	// Ride east to the road out of the valley — not the train platform.
	await walkToward(page, { x: 1105, y: 620 }, "ride to the marketplace", 60_000);
	await pressUntil(page, "e", () => showsArea(page, /^Marketplace map/));

	// The same horse comes along: the arrival is mounted, not on foot.
	await expectArea(page, /^Marketplace map/, TRAVEL_TIMEOUT);
	await expect(page.getByTestId("travel-prompt")).toContainText(
		/dismount|ride home/,
	);

	// Stepping off in town must not strand the farmer. The west road is the
	// ride home, so walk clear of it first, then step down.
	await walkToward(page, { x: -150, y: 600 }, null, 40_000, 25);
	await pressUntil(page, "e", async () =>
		(await page.getByTestId("travel-prompt").textContent())?.includes(
			"ride the horse",
		) ?? false,
	);
	await expect(page.getByTestId("travel-prompt")).toContainText(
		"Press E or Enter to ride the horse",
	);
	// And climbing back on is just as easy.
	await pressUntil(page, "e", async () =>
		(await page.getByTestId("travel-prompt").textContent())?.includes(
			"dismount",
		) ?? false,
	);

	// And it carries the player home again. The prompt has to name the ride
	// home before E means anything but dismount.
	await walkToward(page, { x: -400, y: 600 }, "ride home", 40_000, 15);
	await pressUntil(page, "e", () => showsArea(page, /^Farm map/));
	await expectArea(page, /^Farm map/, TRAVEL_TIMEOUT);
	// Back in the saddle on the same horse: standing at the platform the prompt
	// offers the trip to town again, off the platform it offers the dismount.
	await expect(page.getByTestId("travel-prompt")).toContainText(
		/ride to the marketplace|dismount/,
	);
});
