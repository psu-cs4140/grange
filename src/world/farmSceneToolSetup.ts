import { canRearrangeProps } from "./farmPropActions";
import { canEditFarm } from "./farmPermissions";
import { useGameStore } from "../store";
import type { FarmMapScene } from "./FarmMapScene";
import { FarmToolInput } from "./farmToolInput";

/** The scene hooks the tool layer cannot reach through the scene's own fields. */
type SceneOverrides = {
	isDeactivated: () => boolean;
	performAction: (col: number, row: number) => void;
};

/**
 * Builds the tool layer's wiring for a farm scene.
 *
 * Kept beside the scene rather than inside it: this is a long list of hooks and
 * placement tables, and the scene itself has the world to set up.
 */
export function farmSceneToolInput(
	scene: FarmMapScene,
	overrides: SceneOverrides,
): FarmToolInput {
	const placements = scene.placements;
	return new FarmToolInput({
		owner: scene.owner,
		player: scene.player,
		blocks: scene.blocks,
		farmProps: scene.farmProps,
		barn: scene.barn,
		greenhouse: scene.greenhouse,
		placement: placements.prop,
		fencePlacement: placements.fence,
		sprinklerPlacement: placements.sprinkler,
		animalPlacement: placements.animal,
		troughPlacement: placements.trough,
		animals: scene.animals,
		onOpenTrough: scene.onOpenTrough,
		canEdit: () => canEditFarm(useGameStore.getState().activeFarm, scene.isOwner),
		canRearrangeProps: () => canRearrangeProps(scene.isOwner),
		isDeactivated: overrides.isDeactivated,
		report: (msg) => scene.hud.report(msg),
		reportReadOnly: () => scene.hud.report("The owner has visitor editing off."),
		updateHover: (pos) => scene.hud.hover(pos),
		performAction: overrides.performAction,
		bonkAt: (pos) => scene.presence?.bonkAt(pos.x, pos.y) ?? false,
		sign: scene.sign,
		onUseSign: scene.onOpenSignTravel,
	});
}
