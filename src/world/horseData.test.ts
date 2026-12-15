import { describe, expect, it } from "vitest";
import { farmHorseSpawns, OWNED_HORSE_HOME } from "./horseData";

describe("farmHorseSpawns", () => {
	it("spawns nothing while the farm owns no horse", () => {
		expect(farmHorseSpawns(null)).toEqual([]);
		expect(farmHorseSpawns(undefined)).toEqual([]);
	});

	it("grazes the owned horse alone, at its home by the barn", () => {
		const spawns = farmHorseSpawns("pintohorse");

		expect(spawns).toEqual([{ color: "pintohorse", ...OWNED_HORSE_HOME }]);
	});

	it("spawns nothing for an unknown color", () => {
		expect(farmHorseSpawns("unicorn")).toEqual([]);
	});
});
