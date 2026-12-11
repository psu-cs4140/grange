/**
 * Brewery potions and their personal effects.
 *
 * Potions are consumed from the inventory and only ever affect the signed-in
 * account and that account's own farm. The Elixir mirror lives in
 * `backend/lib/grange/potions.ex`.
 */

export type PotionItemId =
	| "luck_potion"
	| "growth_potion"
	| "speed_potion"
	| "capital_gain_potion";

export type PotionEffect = "luck" | "growth" | "speed" | "capital";

export interface PotionDef {
	id: PotionItemId;
	name: string;
	icon: string;
	/** Effect kind the server applies when the potion is consumed. */
	effect: PotionEffect;
	description: string;
}

export const LUCK_PER_POTION = 1;
/** Extra produce chance added by each point of luck. */
export const LUCK_EXTRA_CROP_PER_POINT = 0.05;
/** Rare-seed chance added by each point of luck. */
export const LUCK_RARE_SEED_PER_POINT = 0.02;
export const LUCK_EXTRA_CROP_CAP = 0.6;
export const LUCK_RARE_SEED_CAP = 0.3;

export const SPEED_PER_POTION = 0.05;
export const SPEED_POTION_MAX_STACKS = 4;
export const SPEED_MAX_PERCENT = SPEED_PER_POTION * SPEED_POTION_MAX_STACKS;

/** Grangecoin credited by one Capital Gain Potion. */
export const CAPITAL_GAIN = 10_000;

export const POTIONS: Record<PotionItemId, PotionDef> = {
	luck_potion: {
		id: "luck_potion",
		name: "Luck Potion",
		icon: "/assets/items/luck-potion.jpg",
		effect: "luck",
		description:
			"A permanent +1 luck. Better fish, bonus harvests, and a chance at rare seeds.",
	},
	growth_potion: {
		id: "growth_potion",
		name: "Growth Potion",
		icon: "/assets/items/growth-potion.jpg",
		effect: "growth",
		description: "Instantly ripens every planted crop on your farm.",
	},
	speed_potion: {
		id: "speed_potion",
		name: "Speed Potion",
		icon: "/assets/items/speed-potion.jpg",
		effect: "speed",
		description: "Permanently +5% walking speed. Stacks up to +20%.",
	},
	capital_gain_potion: {
		id: "capital_gain_potion",
		name: "Capital Gain Potion",
		icon: "/assets/items/capital-gain-potion.jpg",
		effect: "capital",
		description: "Instantly adds 10,000 Grangecoin to your wallet.",
	},
};

export const POTION_IDS = Object.keys(POTIONS) as PotionItemId[];

export function isPotionItemId(value: unknown): value is PotionItemId {
	return typeof value === "string" && value in POTIONS;
}

export function potionForItem(value: unknown): PotionDef | null {
	return isPotionItemId(value) ? POTIONS[value] : null;
}

export function extraCropChance(luck: number): number {
	return Math.min(
		LUCK_EXTRA_CROP_CAP,
		Math.max(0, luck) * LUCK_EXTRA_CROP_PER_POINT,
	);
}

export function rareSeedChance(luck: number): number {
	return Math.min(
		LUCK_RARE_SEED_CAP,
		Math.max(0, luck) * LUCK_RARE_SEED_PER_POINT,
	);
}

/** Walking-speed multiplier for a stored speed percentage (0..20). */
export function speedMultiplierFromPercent(percent: number): number {
	return 1 + Math.max(0, percent) / 100;
}
