import { describe, expect, it } from "vitest";
import { cartWidth, extraCartOffsets } from "./trainCartLayout";

describe("trainCartLayout", () => {
	it("scales cart width proportionally to the train image", () => {
		expect(cartWidth(320, 684, 1759)).toBeCloseTo(124.43, 1);
		expect(cartWidth(320, 0, 0)).toBe(124);
	});

	it("places each extra cart strictly behind the train and previous cart", () => {
		const width = 124;
		const trainWidth = 320;
		const offsets = extraCartOffsets(3, trainWidth, width, false);

		expect(offsets).toHaveLength(3);
		// Every cart sits to the left of the train's left edge (-160)
		expect(offsets[0] + width / 2).toBeLessThanOrEqual(-trainWidth / 2 + 2);
		// Each subsequent cart sits behind the previous one without overlapping its body
		expect(offsets[1]).toBeLessThan(offsets[0] - width + 4);
		expect(offsets[2]).toBeLessThan(offsets[1] - width + 4);
	});
});
