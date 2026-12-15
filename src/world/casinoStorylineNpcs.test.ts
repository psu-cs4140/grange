import { describe, expect, it } from "vitest";
import { CASINO_POKER_TABLE } from "./casinoData";
import {
	CASINO_BARNABY_POS,
	CASINO_FELIX_POS,
	pokerNpcLabelZ,
	shouldShowCasinoStoryNpcs,
} from "./casinoStorylineLayout";
import { depthForY } from "./depth";

describe("casino storyline NPC layout", () => {
	it("shows NPCs only before the train is unlocked or poker is won", () => {
		expect(shouldShowCasinoStoryNpcs(false, "casino_directed")).toBe(true);
		expect(shouldShowCasinoStoryNpcs(false, "complete")).toBe(true);
		expect(shouldShowCasinoStoryNpcs(false, "poker_won")).toBe(false);
		expect(shouldShowCasinoStoryNpcs(false, "unlocked")).toBe(false);
		expect(shouldShowCasinoStoryNpcs(true, "casino_directed")).toBe(false);
	});

	it("places Barnaby and Felix name labels above the poker table depth", () => {
		const tableZ = depthForY(CASINO_POKER_TABLE.y);

		expect(pokerNpcLabelZ(CASINO_BARNABY_POS.y)).toBeGreaterThan(tableZ);
		expect(pokerNpcLabelZ(CASINO_FELIX_POS.y)).toBeGreaterThan(tableZ);
		expect(depthForY(CASINO_BARNABY_POS.y)).toBeLessThan(tableZ);
		expect(depthForY(CASINO_FELIX_POS.y)).toBeLessThan(tableZ);
	});
});
