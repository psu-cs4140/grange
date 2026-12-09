import { describe, expect, it } from "vitest";
import {
	farmHorseSpawns,
	HORSE_SPAWNS,
	OWNED_HORSE_HOME,
} from "./horseData";

describe("farmHorseSpawns", () => {
	it("keeps the starter herd while the farm owns no horse", () => {
		expect(farmHorseSpawns(null)).toBe(HORSE_SPAWNS);
		expect(farmHorseSpawns(undefined)).toBe(HORSE_SPAWNS);
	});

	it("grazes the owned horse alone, at its home by the barn", () => {
		const spawns = farmHorseSpawns("pintohorse");

		expect(spawns).toEqual([{ color: "pintohorse", ...OWNED_HORSE_HOME }]);
	});

	it("falls back to the starter herd for an unknown color", () => {
		expect(farmHorseSpawns("unicorn")).toBe(HORSE_SPAWNS);
	});
});
