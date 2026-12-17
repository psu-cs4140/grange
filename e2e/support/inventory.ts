import { expect, type Page } from "@playwright/test";
import { BASE } from "./auth";

/** The HUD hotbar slot currently holding `item`. */
export function hotbarSlot(page: Page, item: string) {
	return page.getByTestId("hotbar").locator(`[data-item="${item}"]`);
}

/**
 * Grants a test item through the dev-only endpoint. Fence and gate grants
 * update the farm supply and broadcast, so the hotbar mirrors them live.
 */
export async function grantDevItem(
	page: Page,
	item: string,
	count = 1,
): Promise<void> {
	const response = await page.request.post(`${BASE}/api/dev/item`, {
		data: { item, count },
	});
	expect(response.ok(), await response.text()).toBe(true);
}

/** Finds a hotbar stack by item id and selects it. */
export async function selectHotbarItem(
	page: Page,
	item: string,
): Promise<void> {
	const slot = hotbarSlot(page, item);
	await expect(slot).toHaveCount(1);
	await slot.click();
	await expect(slot).toHaveClass(/inv-slot-selected/);
}
