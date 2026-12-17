import type * as ex from "excalibur";
import { isChatComposing } from "../chat/chatStore";
import { playerSpeedMultiplier } from "../effects/playerEffects";
import { isEmoteWheelOpen } from "../emotes/emoteStore";
import { isInventoryBlockingInput } from "../inventory/inventoryStore";
import { useGameStore } from "../store";
import type { AnimalLayer } from "./AnimalLayer";
import type { BlockRegistry } from "./blocking";
import type { FarmBarn } from "./FarmBarn";
import type { FarmGreenhouse } from "./FarmGreenhouse";
import type { FarmPlacements } from "./farmPlacements";
import type { FarmTravel } from "./FarmTravel";
import type { ComboController } from "./farmCombo";
import type { FarmFishing } from "./farmFishing";
import type { FarmNpc } from "./farmNpc";
import { canEditFarm } from "./farmPermissions";
import { canRearrangeProps } from "./farmPropActions";
import type { FarmPropLayer } from "./farmPropLayer";
import type { FarmRider } from "./farmRider";
import type { FarmEmotes } from "./farmSceneEmotes";
import type { FarmSceneHud } from "./farmSceneHud";
import { clearStalePlacements, farmActionOnSpace } from "./farmSceneInput";
import { updateFarmInteractions } from "./farmSceneInteractions";
import type { FarmScenePresence } from "./farmScenePresence";
import {
	freezeFarmPlayer,
	moveFarmPlayer,
	stepFarmWorld,
} from "./farmSceneSetup";
import type { FarmTileSync } from "./farmSceneTiles";
import { crossFarmBridgeIfReady } from "./farmTerrain";
import { FarmToolInput } from "./farmToolInput";
import { selectedFarmItem } from "./fenceActions";
import type { FenceLayer } from "./fenceRendering";
import type { HorseRiding } from "./horseRiding";
import type { InputManager } from "./InputManager";
import { useNpcStore } from "./npcStore";
import type { SprinklerLayer } from "./sprinklerRendering";
import type { StorylineSign } from "./storylineSign";
import type { SweepFx } from "./sweepFx";
import type { TrainController } from "./train";
import type { TroughLayer } from "./TroughLayer";

export interface FarmUpdateRefs {
	owner: string;
	isOwner: boolean;
	player: ex.Actor;
	camera: ex.Camera;
	blocks: BlockRegistry;
	farmProps: FarmPropLayer;
	fences: FenceLayer;
	sprinklers: SprinklerLayer;
	animals: AnimalLayer;
	troughs: TroughLayer;
	placements: FarmPlacements;
	tileSync: FarmTileSync;
	train: TrainController;
	travel: FarmTravel;
	barn: FarmBarn;
	greenhouse: FarmGreenhouse;
	fishing: FarmFishing;
	riding: HorseRiding;
	npc?: FarmNpc;
	sign: StorylineSign;
	presence?: FarmScenePresence;
	rider: FarmRider;
	emotes: FarmEmotes;
	hud: FarmSceneHud;
	combo: ComboController;
	sweepFx: SweepFx;
	onTalkToNpc: () => void;
	onOpenHouse: () => void;
	onOpenBrewery: () => void;
	onOpenSign: () => void;
	onOpenSignTravel?: () => void;
	onOpenTrough?: (troughId: number) => void;
	performAction: (column: number, row: number) => void;
}

export interface FarmUpdateState {
	paused: boolean;
	travelingToMaze: boolean;
	inputManager: InputManager;
}

/** Runs one pre-update frame for the farm scene. Returns true if maze travel started. */
export function runFarmPreUpdate(
	engine: ex.Engine,
	step: number,
	refs: FarmUpdateRefs,
	state: FarmUpdateState,
): boolean {
	if (refs.emotes.handle(state.inputManager)) return false;
	const blocked = isInventoryBlockingInput() || isChatComposing();
	clearStalePlacements(
		selectedFarmItem(),
		blocked,
		refs.placements.prop,
		refs.placements.fence,
		refs.placements.sprinkler,
		refs.placements.animal,
		refs.placements.trough,
	);
	const farm = useGameStore.getState().activeFarm;
	stepFarmWorld(
		farm,
		step,
		refs.player,
		refs.train,
		refs.riding,
		refs.tileSync,
		refs.blocks,
		refs.farmProps,
		refs.fences,
		refs.sprinklers,
		refs.animals,
		refs.troughs,
		refs.presence,
	);

	// Freeze and hide the player while the inventory modal or the chat
	// composer captures input, while a farmhouse/train/barn menu is open,
	// while the fishing overlay is open, or while the train carries them.
	if (
		state.paused ||
		blocked ||
		isEmoteWheelOpen() ||
		refs.fishing.isPaused ||
		!refs.train.isParked()
	) {
		freezeFarmPlayer(refs.player, state.inputManager);
		return false;
	}

	refs.emotes.cancelOnAction(state.inputManager);
	moveFarmPlayer(
		refs.player,
		refs.camera,
		engine,
		refs.riding,
		state.inputManager.getMovementVector(),
		step,
		refs.combo.moveSpeed * playerSpeedMultiplier(),
		farm?.land_level ?? 0,
		refs.hud.landBorderHint,
		(pos) => refs.hud.trackPlayer(pos),
	);

	if (
		!state.travelingToMaze &&
		crossFarmBridgeIfReady(refs.player, state.inputManager, engine)
	) {
		return true;
	}

	refs.rider.update();
	updateFarmInteractions({
		owner: refs.owner,
		isOwner: refs.isOwner,
		player: refs.player,
		input: state.inputManager,
		train: refs.train,
		travel: refs.travel,
		barn: refs.barn,
		greenhouse: refs.greenhouse,
		fishing: refs.fishing,
		riding: refs.riding,
		farmProps: refs.farmProps,
		farm,
		npc: refs.npc,
		step,
		npcStatus: useNpcStore.getState().status,
		sign: refs.sign,
		animals: refs.animals,
		onTalkToNpc: refs.onTalkToNpc,
		onOpenHouse: refs.onOpenHouse,
		onOpenBrewery: refs.onOpenBrewery,
		onOpenSign: refs.onOpenSign,
		onUseSign: refs.onOpenSignTravel,
		report: (message) => refs.hud.report(message),
	});

	if (canEditFarm(farm, refs.isOwner)) {
		farmActionOnSpace(state.inputManager, refs.player.pos, refs.performAction);
	}
	if (refs.tileSync.sync(useGameStore.getState().activeFarm)) {
		refs.hud.refresh();
	}
	refs.tileSync.syncGrowing(useGameStore.getState().activeFarm, Date.now());
	refs.sweepFx.update(step);
	refs.combo.update();
	return false;
}

/** Clears all active placement previews when leaving the farm scene. */
export function clearFarmPlacements(refs: FarmUpdateRefs): void {
	refs.placements.clear();
}

/** Wires the farm's pointer/tool input controller using the shared scene refs. */
export function createFarmToolInput(
	refs: FarmUpdateRefs,
	isDeactivated: () => boolean,
): FarmToolInput {
	return new FarmToolInput({
		owner: refs.owner,
		player: refs.player,
		blocks: refs.blocks,
		farmProps: refs.farmProps,
		barn: refs.barn,
		placement: refs.placements.prop,
		fencePlacement: refs.placements.fence,
		sprinklerPlacement: refs.placements.sprinkler,
		animalPlacement: refs.placements.animal,
		troughPlacement: refs.placements.trough,
		animals: refs.animals,
		onOpenTrough: refs.onOpenTrough,
		canEdit: () =>
			canEditFarm(useGameStore.getState().activeFarm, refs.isOwner),
		canRearrangeProps: () => canRearrangeProps(refs.isOwner),
		isDeactivated,
		report: (msg) => refs.hud.report(msg),
		reportReadOnly: () => refs.hud.report("The owner has visitor editing off."),
		updateHover: (pos) => refs.hud.hover(pos),
		performAction: refs.performAction,
		bonkAt: (pos) => refs.presence?.bonkAt(pos.x, pos.y) ?? false,
		sign: refs.sign,
		onUseSign: refs.onOpenSignTravel,
	});
}
