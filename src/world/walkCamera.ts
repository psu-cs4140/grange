import * as ex from "excalibur";
import { MAP_HEIGHT } from "./mapData";
import { cameraAxis } from "./viewport";

/**
 * Applies the scene's viewport defaults: the scene's own backdrop tone (the
 * shared grass green otherwise) and 1:1 camera pacing.
 */
export function applyWalkViewport(
	engine: ex.Engine,
	camera: ex.Camera,
	background: ex.Color | undefined,
): void {
	if (background) engine.backgroundColor = background;
	camera.zoom = 1;
}

/** The world edges a walking scene clamps its camera to. */
interface WalkBounds {
	worldWidth?: number;
	worldHeight?: number;
	worldMinX?: number;
	worldMinY?: number;
}

/**
 * Keeps the camera centred on the player inside the scene's world edges.
 *
 * Scenes without an explicit `worldWidth` (indoor rooms that fit the viewport)
 * leave the camera alone.
 */
export function followWalkCamera(
	engine: ex.Engine,
	camera: ex.Camera,
	position: ex.Vector,
	bounds: WalkBounds,
): void {
	if (!bounds.worldWidth) return;
	const minX = bounds.worldMinX ?? 0;
	const minY = bounds.worldMinY ?? 0;
	camera.pos = ex.vec(
		cameraAxis(position.x, engine.halfDrawWidth, minX, bounds.worldWidth),
		cameraAxis(
			position.y,
			engine.halfDrawHeight,
			minY,
			bounds.worldHeight ?? MAP_HEIGHT,
		),
	);
}
