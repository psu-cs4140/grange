/** Overlap in screen px so each cart's coupler meets the rear of the one ahead. */
const CART_GAP = -2;
/** Fallback width when `trainCartImage` has not loaded yet (e.g. unit tests). */
const FALLBACK_CART_WIDTH = 124;

/** One cart's on-screen width matched to the engine's pixel scale. */
export function cartWidth(
	restWidth = 320,
	imageWidth = 0,
	trainImgWidth = 0,
): number {
	if (imageWidth > 0 && trainImgWidth > 0) {
		return imageWidth * (restWidth / trainImgWidth);
	}
	return FALLBACK_CART_WIDTH;
}

/**
 * Computes each extra cart's x-offset relative to the engine's centre.
 * `carts[0]` is already built into `starter-train.webp`, so only `carts.slice(1)`
 * are positioned behind the train.
 */
export function extraCartOffsets(
	extraCount: number,
	trainWidth: number,
	width: number,
	flipHorizontal = false,
): number[] {
	const dir = flipHorizontal ? 1 : -1;
	const offsets: number[] = [];
	let edge = (dir * trainWidth) / 2;
	for (let i = 0; i < extraCount; i += 1) {
		const center = edge + dir * (CART_GAP + width / 2);
		offsets.push(center);
		edge = center + (dir * width) / 2;
	}
	return offsets;
}
