/**
 * World depth shared by props and walking actors.
 *
 * Props are drawn at `100 + floor(y)` so anything lower on the screen overlaps
 * anything above it. Player avatars must use the same band or they render
 * behind every prop regardless of where they stand.
 */
export function depthForY(y: number): number {
	return 100 + Math.floor(y);
}

/**
 * Backdrop depth for the farm terrain.
 *
 * The farm world reaches negative rows (`FARM_WORLD_MIN_ROW = -4`), so actors
 * standing on the highest rows have a negative `depthForY`. The tile map must
 * sit below *all* of them, otherwise the farmer, props, and top-border fences
 * draw behind the ground and appear to vanish.
 */
export const TERRAIN_DEPTH = -1000;
