import { describe, expect, it } from "vitest";
import type { InventorySlot } from "./inventoryStore";
import { clampSplitCount, splitStackIn } from "./splitStack";

function emptySlots(count: number): InventorySlot[] {
	return Array.from({ length: count }, () => ({ itemId: null, count: 0 }));
}

describe("clampSplitCount", () => {
	it("keeps whole amounts inside 1..count - 1", () => {
		expect(clampSplitCount(10, 3)).toBe(3);
		expect(clampSplitCount(10, 9.9)).toBe(9);
	});

	it("rejects amounts that would empty or overflow the source", () => {
		expect(clampSplitCount(10, 0)).toBe(0);
		expect(clampSplitCount(10, 10)).toBe(0);
		expect(clampSplitCount(10, 12)).toBe(0);
		expect(clampSplitCount(10, Number.NaN)).toBe(0);
	});
});

describe("splitStackIn", () => {
	it("moves the requested amount into the empty target", () => {
		const hotbar = emptySlots(3);
		hotbar[1] = { itemId: "seed-bag", count: 10 };
		const grid = emptySlots(2);

		const result = splitStackIn(
			grid,
			hotbar,
			{ area: "hotbar", index: 1 },
			{ area: "grid", index: 0 },
			3,
		);

		expect(result).not.toBeNull();
		expect(result?.hotbar[1]).toEqual({ itemId: "seed-bag", count: 7 });
		expect(result?.grid[0]).toEqual({ itemId: "seed-bag", count: 3 });
	});

	it("leaves the original arrays untouched", () => {
		const hotbar = emptySlots(3);
		hotbar[1] = { itemId: "seed-bag", count: 10 };
		const grid = emptySlots(1);

		splitStackIn(
			grid,
			hotbar,
			{ area: "hotbar", index: 1 },
			{ area: "grid", index: 0 },
			4,
		);

		expect(hotbar[1]).toEqual({ itemId: "seed-bag", count: 10 });
		expect(grid[0]).toEqual({ itemId: null, count: 0 });
	});

	it("refuses an occupied target", () => {
		const hotbar = emptySlots(2);
		hotbar[0] = { itemId: "seed-bag", count: 10 };
		const grid = emptySlots(1);
		grid[0] = { itemId: "fence", count: 2 };

		expect(
			splitStackIn(
				grid,
				hotbar,
				{ area: "hotbar", index: 0 },
				{ area: "grid", index: 0 },
				3,
			),
		).toBeNull();
	});

	it("refuses non-stackable items and out-of-range amounts", () => {
		const hotbar = emptySlots(2);
		hotbar[0] = { itemId: "seed-bag", count: 10 };
		hotbar[1] = { itemId: "hoe", count: 1 };
		const grid = emptySlots(1);

		expect(
			splitStackIn(
				grid,
				hotbar,
				{ area: "hotbar", index: 1 },
				{ area: "grid", index: 0 },
				1,
			),
		).toBeNull();
		expect(
			splitStackIn(
				grid,
				hotbar,
				{ area: "hotbar", index: 0 },
				{ area: "grid", index: 0 },
				10,
			),
		).toBeNull();
	});
});
