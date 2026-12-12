import { describe, expect, it } from "vitest";
import type { AnimalId } from "./livestockData";
import {
	addLeadAnimal,
	LEAD_MAX,
	normalizeLead,
	removeLeadAnimal,
} from "./leadStore";

describe("lead animals", () => {
	it("appends an animal until the herd is full", () => {
		let animals: AnimalId[] = [];
		for (let i = 0; i < LEAD_MAX; i += 1) {
			animals = addLeadAnimal(animals, "cow");
		}
		expect(animals).toHaveLength(LEAD_MAX);
		expect(addLeadAnimal(animals, "pig")).toBe(animals);
	});

	it("keeps duplicates and removes one at a time", () => {
		const herd = addLeadAnimal(addLeadAnimal(["cow"], "cow"), "pig");
		expect(herd).toEqual(["cow", "cow", "pig"]);
		expect(removeLeadAnimal(herd, "cow")).toEqual(["cow", "pig"]);
		expect(removeLeadAnimal(["pig"], "cow")).toEqual(["pig"]);
	});

	it("normalizes persisted state, dropping junk and excess", () => {
		expect(normalizeLead(["cow", "spaceship", 3, "hen"])).toEqual(["cow", "hen"]);
		expect(normalizeLead(null)).toEqual([]);
		expect(normalizeLead(Array(LEAD_MAX + 3).fill("cow"))).toHaveLength(LEAD_MAX);
	});
});