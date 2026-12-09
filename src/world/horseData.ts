import type { HorseColor } from "./horseResources";

export interface HorseSpawn {
	color: HorseColor;
	/** Home point the horse wanders around. */
	x: number;
	y: number;
	/** Radius of the roam circle around home, in world pixels. */
	roam: number;
}

/** The three farm horses graze in the open grass clear of the tilled field:
 * two beside the barn on the right, one by the farmhouse on the left. */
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
 * The herd a farm should have.
 *
 * A farm that owns a horse (`farm.horse`) gets exactly that one, tied to the
 * farm so it can be carried into town. Farms that have not met the storyline's
 * first horse keep the free-roaming starter herd, which is also what keeps a
 * brand-new account able to ride anywhere at all.
 */
export function farmHorseSpawns(horse: string | null | undefined): readonly HorseSpawn[] {
	if (!horse) return HORSE_SPAWNS;
	const color = KNOWN_COLORS.find((known) => known === horse);
	if (!color) return HORSE_SPAWNS;
	return [{ color, ...OWNED_HORSE_HOME }];
}
