import type { HorseColor } from "./horseResources";

/**
 * The horse a player rode out of a scene on, carried across the scene change.
 *
 * The world remounts scenes through the router (`goToScene`), so a plain module
 * variable is the smallest thing that survives the trip: the farm writes it on
 * departure and the marketplace reads it on arrival, then clears it.
 */
let carried: HorseColor | null = null;

export function setCarriedHorse(color: HorseColor | null): void {
	carried = color;
}

export function peekCarriedHorse(): HorseColor | null {
	return carried;
}

/** Reads and clears the carried horse, so it is seated exactly once. */
export function takeCarriedHorse(): HorseColor | null {
	const horse = carried;
	carried = null;
	return horse;
}
