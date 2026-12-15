import type { NpcStage } from "../../shared/types";
import { CASINO_POKER_TABLE } from "./casinoData";
import { depthForY } from "./depth";

export const CASINO_BARNABY_POS = {
	x: CASINO_POKER_TABLE.x,
	y: CASINO_POKER_TABLE.y - 160,
} as const;

export const CASINO_FELIX_POS = {
	x: CASINO_POKER_TABLE.x - 132,
	y: CASINO_POKER_TABLE.y - 65,
} as const;

export const BARNABY_HEIGHT = 76;
export const FELIX_HEIGHT = 72;

/** Keep NPC name tags above the poker table sprite regardless of seat Y. */
export const POKER_LABEL_Z = depthForY(CASINO_POKER_TABLE.y) + 10;

export function pokerNpcLabelZ(npcY: number): number {
	return Math.max(depthForY(npcY) + 10, POKER_LABEL_Z);
}

export function shouldShowCasinoStoryNpcs(
	hasTrain: boolean,
	stage?: NpcStage,
): boolean {
	if (hasTrain) return false;
	return stage !== "poker_won" && stage !== "unlocked";
}
