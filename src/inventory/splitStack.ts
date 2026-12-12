import { ITEMS } from "./items";
import type { InventorySlot, SlotRef } from "./inventoryStore";

/**
 * Clamps a requested split to a whole number inside `1..count - 1`, so the
 * source always keeps at least one item. Returns 0 when nothing can be split.
 */
export function clampSplitCount(count: number, requested: number): number {
	if (!Number.isFinite(requested)) return 0;
	const whole = Math.floor(requested);
	if (whole < 1 || whole >= count) return 0;
	return whole;
}

/**
 * Moves `requested` items from `from` into the empty slot `to`, leaving the
 * remainder on the source. Returns null when the split is impossible: a
 * non-stackable item, a single-item source, an occupied target, or an amount
 * outside `1..count - 1`.
 */
export function splitStackIn(
	grid: InventorySlot[],
	hotbar: InventorySlot[],
	from: SlotRef,
	to: SlotRef,
	requested: number,
): { grid: InventorySlot[]; hotbar: InventorySlot[] } | null {
	const sourceList = from.area === "grid" ? grid : hotbar;
	const destList = to.area === "grid" ? grid : hotbar;
	const source = sourceList[from.index];
	const dest = destList[to.index];
	if (!source?.itemId || source.count <= 1) return null;
	if (dest?.itemId) return null;
	if (ITEMS[source.itemId].maxStack <= 1) return null;
	const moveCount = clampSplitCount(source.count, requested);
	if (moveCount <= 0) return null;

	const nextGrid = [...grid];
	const nextHotbar = [...hotbar];
	const listFor = (area: SlotRef["area"]) =>
		area === "grid" ? nextGrid : nextHotbar;
	listFor(from.area)[from.index] = {
		itemId: source.itemId,
		count: source.count - moveCount,
	};
	listFor(to.area)[to.index] = { itemId: source.itemId, count: moveCount };
	return { grid: nextGrid, hotbar: nextHotbar };
}
