import { expect, test, type Page } from "@playwright/test";
import {
	BASE,
	clickWorld,
	registerFast,
	uniqueName,
	useDoor,
	waitForWorld,
	walkToHardwareStore,
} from "./helpers";

/** Where the barn's sprite sits on the farm map (bottom-anchored). */
const BARN = { x: 935, y: 200 };

/** Opens the barn storage window by clicking the barn sprite. */
async function openBarn(page: Page) {
	await clickWorld(page, BARN.x, BARN.y);
	await expect(page.getByTestId("barn-window")).toBeVisible();
}

test("the hardware store sells and buys back decorations", async ({ page }) => {
	await registerFast(page, uniqueName("Decor"), { area: "marketplace" });
	await walkToHardwareStore(page);
	await useDoor(page);

	await expect(page.getByTestId("market-window")).toBeVisible();
	await page.getByTestId("market-subtab-decor").click();

	await expect(page.getByTestId("decor-owned-daisies")).toContainText("0");
	await page.getByTestId("decor-buy-daisies").click();
	await expect(page.getByTestId("decor-owned-daisies")).toContainText("1");
	await expect(page.getByTestId("farm-balance")).toContainText("85");
	await expect(page.getByTestId("decor-message")).toContainText(
		"Bought 1 Daisies",
	);

	await page.getByTestId("decor-sell-daisies").click();
	await expect(page.getByTestId("decor-owned-daisies")).toContainText("0");
	await expect(page.getByTestId("farm-balance")).toContainText("92");
	await expect(page.getByTestId("decor-message")).toContainText(
		"Sold 1 Daisies",
	);
});

test("a decoration can be stored in and taken out of the barn", async ({
	page,
}) => {
	await registerFast(page, uniqueName("Storer"));

	const bought = await page.request.post(`${BASE}/api/decor/buy`, {
		data: { item: "daisies", quantity: 1 },
	});
	expect(bought.ok(), await bought.text()).toBe(true);

	await page.reload();
	await waitForWorld(page);
	await openBarn(page);

	// The carried decoration sits in the player's inventory inside the barn.
	const decorSlot = page
		.getByTestId("barn-window")
		.locator('[data-item="daisies"]');
	await expect(decorSlot).toHaveCount(1);

	await decorSlot.click({ modifiers: ["Shift"] });
	await expect(page.getByTestId("barn-slot-0")).toHaveAttribute(
		"data-item",
		"daisies",
	);
	await expect(page.getByTestId("barn-message")).toContainText("Stored 1");

	// Taking it back restores exactly one stack, and the barn slot clears.
	await page.getByTestId("barn-slot-0").click();
	await expect(page.getByTestId("barn-slot-0")).toHaveAttribute("data-item", "");
	await expect(
		page.getByTestId("barn-window").locator('[data-item="daisies"]'),
	).toHaveCount(1);
});
