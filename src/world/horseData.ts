import type { HorseColor } from "./horseResources";

export interface HorseSpawn {
	color: HorseColor;
	/** Home point the horse wanders around. */
	x: number;
	y: number;
	/** Radius of the roam circle around home, in world pixels. */
	roam: number;
}

/**
 * Where the starter herd used to graze. Kept as the layout a farm's own horse
 * uses when it has no home of its own; nothing spawns here for free any more —
 * Walt's tomato order is what puts a horse on the farm.
 */
export const HORSE_SPAWNS: readonly HorseSpawn[] = [
	{ color: "blackhorse", x: 890, y: 470, roam: 110 },
	{ color: "pintohorse", x: 1060, y: 495, roam: 85 },
	{ color: "whitehorse", x: 170, y: 540, roam: 100 },
];

const KNOWN_COLORS: readonly HorseColor[] = [
	"blackhorse",
	"pintohorse",
	"whitehorse",
];

/** Where a farm's own horse waits for its owner, beside the barn. */
export const OWNED_HORSE_HOME = { x: 900, y: 500, roam: 70 } as const;

/**
 * The herd a farm should have: exactly the horse it owns, or none at all.
 *
 * A farm with no horse cannot ride anywhere, which is the point — Walt's ten
 * tomatoes are the first way into the marketplace. The train is the other.
 */
export function farmHorseSpawns(horse: string | null | undefined): readonly HorseSpawn[] {
	const color = KNOWN_COLORS.find((known) => known === horse);
	if (!color) return [];
	return [{ color, ...OWNED_HORSE_HOME }];
}
