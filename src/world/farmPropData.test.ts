import { describe, expect, it } from "vitest";
import type { ActiveFarm } from "../../shared/types";
import { movablePropAt, placedFarmProps } from "./farmPropData";

type Override = ActiveFarm["prop_overrides"][number];

/** A placed override with the stored/sold flags defaulted off. */
function override(
	partial: Pick<Override, "index" | "asset" | "x" | "y" | "carried">,
): Override {
	return { stored: false, sold: false, ...partial };
}

describe("per-farm movable props", () => {
	it("starts with the shared props and keeps the train fixed", () => {
		expect(placedFarmProps([])).toHaveLength(17);
		expect(movablePropAt(0)).toBe("farmhouse");
		expect(movablePropAt(1)).toBe("barn");
		expect(movablePropAt(12)).toBeNull();
		expect(movablePropAt(17)).toBe("greenhouse");
	});

	it("renders a placed greenhouse once placed with an override", () => {
		const placed = placedFarmProps([
			override({ index: 17, asset: "greenhouse", x: 400, y: 300, carried: false }),
		]);
		expect(placed).toHaveLength(18);
		expect(placed.find(({ index }) => index === 17)).toMatchObject({
			asset: "greenhouse",
			x: 400,
			y: 300,
		});
	});

	it("removes a carried prop and restores it at its saved position", () => {
		const carried = override({
			index: 2,
			asset: "well",
			x: 0,
			y: 0,
			carried: true,
		});
		expect(placedFarmProps([carried]).some(({ index }) => index === 2)).toBe(
			false,
		);
		const moved = placedFarmProps([
			{ ...carried, x: 480, y: 416, carried: false },
		]);
		expect(moved.find(({ index }) => index === 2)).toMatchObject({
			asset: "well",
			x: 480,
			y: 416,
		});
		expect(moved.find(({ index }) => index === 12)?.asset).toBe(
			"starter-train",
		);
	});

	it("hides a stored or sold starter prop so its default spot stays empty", () => {
		const stored: Override = {
			index: 2,
			asset: "well",
			x: 0,
			y: 0,
			carried: false,
			stored: true,
			sold: false,
		};
		const sold: Override = { ...stored, stored: false, sold: true };
		expect(placedFarmProps([stored]).some(({ index }) => index === 2)).toBe(
			false,
		);
		expect(placedFarmProps([sold]).some(({ index }) => index === 2)).toBe(
			false,
		);
	});

	it("ignores a mismatched asset override", () => {
		expect(
			placedFarmProps([
				override({ index: 2, asset: "train", x: 0, y: 0, carried: true }),
			]).find(({ index }) => index === 2)?.asset,
		).toBe("well");
	});

	it("renders a purchased brewery once it is placed", () => {
		const carried = override({
			index: 100,
			asset: "brewery",
			x: 0,
			y: 0,
			carried: true,
		});
		expect(placedFarmProps([carried]).some(({ index }) => index === 100)).toBe(
			false,
		);

		const placed = placedFarmProps([
			{ ...carried, x: 480, y: 400, carried: false },
		]);
		expect(placed.find(({ index }) => index === 100)).toMatchObject({
			asset: "brewery",
			x: 480,
			y: 400,
			width: 250,
		});
	});

	it("renders a purchased decoration at its own source index", () => {
		const placed = override({
			index: 1000,
			asset: "bench",
			x: 480,
			y: 400,
			carried: false,
		});
		expect(
			placedFarmProps([placed]).find(({ index }) => index === 1000),
		).toMatchObject({
			asset: "bench",
			x: 480,
			y: 400,
			width: 96,
		});
	});
});
