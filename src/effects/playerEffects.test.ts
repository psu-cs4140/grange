import { beforeEach, describe, expect, it } from "vitest";
import {
	extraCropChance,
	rareSeedChance,
	speedMultiplierFromPercent,
} from "../../shared/potions";
import {
	playerLuck,
	playerSpeedMultiplier,
	resetPlayerEffects,
	setPlayerEffects,
	usePlayerEffects,
} from "./playerEffects";

beforeEach(() => resetPlayerEffects());

describe("player potion effects", () => {
	it("starts with no bonuses", () => {
		expect(playerLuck()).toBe(0);
		expect(playerSpeedMultiplier()).toBe(1);
		expect(usePlayerEffects.getState().speed_percent).toBe(0);
	});

	it("mirrors the server's effect map", () => {
		setPlayerEffects({ luck: 3, speed: 2, speed_percent: 10 });
		expect(playerLuck()).toBe(3);
		expect(playerSpeedMultiplier()).toBeCloseTo(1.1);
	});

	it("clears the bonuses when signed out", () => {
		setPlayerEffects({ luck: 5, speed: 4, speed_percent: 20 });
		resetPlayerEffects();
		expect(playerLuck()).toBe(0);
		expect(playerSpeedMultiplier()).toBe(1);
	});

	it("scales the luck harvest odds and caps them", () => {
		expect(extraCropChance(0)).toBe(0);
		expect(extraCropChance(2)).toBeCloseTo(0.1);
		expect(extraCropChance(100)).toBeCloseTo(0.6);
		expect(rareSeedChance(0)).toBe(0);
		expect(rareSeedChance(5)).toBeCloseTo(0.1);
		expect(rareSeedChance(100)).toBeCloseTo(0.3);
	});

	it("converts a stored percent into a walk multiplier", () => {
		expect(speedMultiplierFromPercent(0)).toBe(1);
		expect(speedMultiplierFromPercent(5)).toBeCloseTo(1.05);
		expect(speedMultiplierFromPercent(20)).toBeCloseTo(1.2);
	});
});
