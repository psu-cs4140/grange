import { ITEMS, type ItemId } from "../inventory/items";

/**
 * Caps an incremental seed purchase at what the player can afford and what a
 * single inventory stack can hold. Never drops below 1 so the slider always has
 * a valid position, even when the player cannot currently afford a seed.
 */
export function seedPurchaseCap(
	balance: number,
	unitPrice: number,
	itemId: ItemId,
): number {
	const stackMax = ITEMS[itemId].maxStack;
	if (unitPrice <= 0) return stackMax;
	const affordable = Math.floor(balance / unitPrice);
	return Math.max(1, Math.min(stackMax, affordable));
}

/** The server caps every seed stack at this many seeds. */
export const MAX_SEED_STACK = 99;

/**
 * The most seeds a buyer can purchase in one order. Limited by what their
 * balance affords and the remaining room in the seed stack; returns 0 when
 * even a single seed is out of reach.
 */
export function maxSeedPurchase(
	price: number,
	balance: number,
	owned: number,
): number {
	if (!Number.isFinite(price) || price <= 0) return 0;
	const affordable = Math.floor(Math.max(0, balance) / price);
	const room = Math.max(0, MAX_SEED_STACK - Math.max(0, Math.floor(owned)));
	return Math.max(0, Math.min(affordable, room));
}
