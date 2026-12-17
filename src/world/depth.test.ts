import { describe, expect, it } from "vitest";
import { depthForY, TERRAIN_DEPTH } from "./depth";
import { FARM_WORLD_MIN_ROW, TILE_SIZE } from "./mapData";

describe("depthForY", () => {
	it("puts actors in the same band as props", () => {
		expect(depthForY(0)).toBe(100);
		expect(depthForY(260)).toBe(360);
		expect(depthForY(619.9)).toBe(719);
	});

	it("draws a player below a prop in front of it", () => {
		// The farmhouse stands at y = 260; a player at y = 300 is below it.
		expect(depthForY(300)).toBeGreaterThan(depthForY(260));
	});

	it("draws a player above a prop behind it", () => {
		expect(depthForY(200)).toBeLessThan(depthForY(260));
	});

	it("keeps the terrain behind actors on the highest rows", () => {
		// Negative world rows give negative depth values; the ground must be
		// below the lowest of them or the farmer disappears behind it.
		const topRowY = FARM_WORLD_MIN_ROW * TILE_SIZE;
		expect(depthForY(topRowY)).toBeLessThan(0);
		expect(TERRAIN_DEPTH).toBeLessThan(depthForY(topRowY));
	});
});
