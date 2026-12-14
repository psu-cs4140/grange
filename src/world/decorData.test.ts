import { describe, expect, it } from "vitest";
import { DECOR_LISTINGS } from "./decorData";
import { DECOR_PROP_ASSETS, isDecorPropAsset } from "./mapData";

describe("decoration listings", () => {
	it("covers every tradable decoration exactly once, in order", () => {
		expect(DECOR_LISTINGS.map((listing) => listing.id)).toEqual([
			...DECOR_PROP_ASSETS,
		]);
	});

	it("sells for half the buy price, rounded down", () => {
		for (const listing of DECOR_LISTINGS) {
			expect(listing.buy).toBeGreaterThan(0);
			expect(listing.sell).toBe(Math.floor(listing.buy / 2));
			expect(listing.icon.startsWith("/")).toBe(true);
		}
	});

	it("does not treat the core buildings or the brewery as decor", () => {
		for (const id of ["farmhouse", "barn", "brewery", "starter-train"]) {
			expect(isDecorPropAsset(id)).toBe(false);
		}
	});
});
