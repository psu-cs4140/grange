import type * as ex from "excalibur";
import { useGameStore } from "../store";
import { publishHubPosition } from "./hubClient";
import type { HubArea } from "../../shared/types";

/**
 * Publishes the local player's position to the hub room they are standing in.
 *
 * Untrained players do not publish at all: a farm without a train is not on the
 * hub's map yet, and the marketplace only shows players who are.
 */
export function publishWalkPresence(
	area: HubArea | null | undefined,
	position: ex.Vector,
): void {
	if (!area) return;
	const hasTrain = useGameStore.getState().activeFarm?.has_train !== false;
	if (hasTrain) publishHubPosition(position.x, position.y);
}

/**
 * Reports the player's position when it has moved far enough to matter.
 *
 * Throttled because the world re-renders `data-player-x/y` for tooling, and a
 * per-frame React update would cost more than the feature is worth.
 */
export function reportWalkPosition(
	position: ex.Vector,
	last: ex.Vector | null,
	report: ((at: { x: number; y: number }) => void) | undefined,
): ex.Vector | null {
	if (!report) return last;
	if (last && last.distance(position) < 12) return last;
	report({ x: position.x, y: position.y });
	return position.clone();
}
