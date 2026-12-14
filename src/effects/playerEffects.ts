import { create } from "zustand";
import type { PlayerEffects } from "../../shared/types";
import { speedMultiplierFromPercent } from "../../shared/potions";

const NONE: PlayerEffects = { luck: 0, speed: 0, speed_percent: 0 };

interface PlayerEffectsState extends PlayerEffects {
	setEffects: (effects: PlayerEffects | null) => void;
}

/**
 * The signed-in account's permanent potion bonuses. The lobby join reply and
 * every potion ack replace this wholesale; visitors never see or use another
 * player's effects.
 */
export const usePlayerEffects = create<PlayerEffectsState>((set) => ({
	...NONE,
	setEffects: (effects) => set(effects ?? NONE),
}));

export function setPlayerEffects(
	effects: PlayerEffects | null | undefined,
): void {
	usePlayerEffects.getState().setEffects(effects ?? null);
}

export function resetPlayerEffects(): void {
	usePlayerEffects.getState().setEffects(null);
}

/** Luck Potion points, added to fishing and harvest rolls. */
export function playerLuck(): number {
	return usePlayerEffects.getState().luck;
}

/** Walking multiplier from Speed Potion stacks (1.0 .. 1.2). */
export function playerSpeedMultiplier(): number {
	return speedMultiplierFromPercent(usePlayerEffects.getState().speed_percent);
}
