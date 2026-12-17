import { expect, test } from "@playwright/test";
import { TILE_SIZE } from "../src/world/mapData";
import {
	clickWorld,
	movePlayerNear,
	playerPosition,
	registerFast,
	uniqueName,
	waitForWorld,
} from "./helpers";

/** Owns every parcel through the dev shortcut instead of buying each one. */
async function unlockAllLand(page: import("@playwright/test").Page) {
	const unlocked = await page.request.post("/api/dev/land");
	const body = await unlocked.text();
	expect(unlocked.ok(), `${unlocked.status()} ${body}`).toBe(true);
	await page.reload();
	await waitForWorld(page);
}

test("a fence reaches the southern world border under the HUD", async ({
	page,
}) => {
	test.setTimeout(150_000);
	await registerFast(page, uniqueName("BorderFence"));
	await unlockAllLand(page);

	// Stand on the shore near the middle of the map. The (12, 10) post is the
	// world border, and its click point falls under the bottom-center HUD.
	await movePlayerNear(page, 800, 660, 24, { reach: 24, timeout: 30_000 });
	await page.keyboard.press("6");
	await clickWorld(page, 12 * TILE_SIZE, 10 * TILE_SIZE);
	await expect(
		page.getByTestId("hotbar").getByTestId("slot-hotbar-5"),
	).toHaveAttribute("data-count", "19");
});

test("a fence reaches the northern world border and the farmer stays in view", async ({
	page,
}) => {
	test.setTimeout(150_000);
	await registerFast(page, uniqueName("NorthFence"));
	await unlockAllLand(page);

	// All five parcels are owned, so the top row is -4. Walking to its clamp
	// puts the farmer above y=-100, the band that used to fall behind terrain.
	await movePlayerNear(page, 12 * TILE_SIZE, -4 * TILE_SIZE + 40, 24, {
		reach: 24,
		timeout: 30_000,
	});
	const farmer = await playerPosition(page);
	expect(farmer?.y).toBeLessThan(-100);

	// The camera must pan above the top owned row, or the top fence's posts
	// and rails are clipped off the canvas even though they were placed.
	const viewTop = Number(
		await page.locator(".farm-map-canvas").getAttribute("data-view-top"),
	);
	expect(viewTop).toBeLessThanOrEqual(-4 * TILE_SIZE - 64);

	await page.keyboard.press("6");
	await clickWorld(page, 12 * TILE_SIZE, -4 * TILE_SIZE);
	await expect(
		page.getByTestId("hotbar").getByTestId("slot-hotbar-5"),
	).toHaveAttribute("data-count", "19");
});
