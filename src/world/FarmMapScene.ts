import * as ex from "excalibur";
import type { FarmToolId } from "../../shared/farm";
import { farmToolForItem } from "../inventory/items";
import { isNightNow, useGameStore } from "../store";
import { AnimalLayer } from "./AnimalLayer";
import { BlockRegistry } from "./blocking";
import { useComboStore } from "./comboStore";
import { CropLayer } from "./cropLayer";
import { FarmBarn } from "./FarmBarn";
import { FarmGreenhouse } from "./FarmGreenhouse";
import { FarmPlacements } from "./farmPlacements";
import { FarmTravel } from "./FarmTravel";
import { performFarmAction } from "./farmActionRunner";
import { ComboController } from "./farmCombo";
import { playFarmerAction } from "./farmerSprite";
import { FarmFishing } from "./farmFishing";
import type { FarmHudSnapshot } from "./farmHud";
import { FarmNpc } from "./farmNpc";
import { FarmPropLayer } from "./farmPropLayer";
import { FarmRider } from "./farmRider";
import { canOpenFarmEmotes, FarmEmotes } from "./farmSceneEmotes";
import { FarmSceneHud } from "./farmSceneHud";
import { pauseFarmScene } from "./farmScenePause";
import { FarmScenePresence } from "./farmScenePresence";
import { createFarmPlayer, syncSceneLayers } from "./farmSceneSetup";
import { FarmTileSync } from "./farmSceneTiles";
import {
	createFarmToolInput,
	type FarmUpdateRefs,
	runFarmPreUpdate,
} from "./farmSceneUpdate";
import { addFarmBridge, buildTerrain } from "./farmTerrain";
import type { FarmToolInput } from "./farmToolInput";
import { selectedFarmItem } from "./fenceActions";
import { FenceLayer } from "./fenceRendering";
import { FrameClock } from "./frameClock";
import { farmHorseSpawns } from "./horseData";
import { setCarriedHorse, takeCarriedHorse } from "./ridingState";
import { HorseRiding } from "./horseRiding";
import { InputManager } from "./InputManager";
import { clearLeadFollowers } from "./leadFollowers";
import { MAP_HEIGHT, MAP_WIDTH, props } from "./mapData";
import { useNpcStore } from "./npcStore";
import { farmWalkObstacles, setFarmLandLevel } from "./sceneObstacles";
import { SprinklerLayer } from "./sprinklerRendering";
import { StorylineSign } from "./storylineSign";
import { SweepFx } from "./sweepFx";
import { findTrainRest, TrainController } from "./train";
import { farmTrainOptions } from "./trainOptions";
import { TroughLayer } from "./TroughLayer";
import { emitFillBucket } from "./troughSocket";
import type { SceneActivationData, WorldArea } from "./WalkingScene";

export class FarmMapScene extends ex.Scene<SceneActivationData> {
	onFarmUpdate: ((snapshot: FarmHudSnapshot) => void) | null = null;

	private inputManager!: InputManager;
	player!: ex.Actor;
	private sheet!: ex.SpriteSheet;
	private terrain!: ex.TileMap;
	private tileSync!: FarmTileSync;
	private travelingToMaze = false;
	private readonly crops = new CropLayer(this);
	private readonly sweepFx = new SweepFx(this);
	private readonly combo = new ComboController();
	readonly blocks = new BlockRegistry();
	readonly fences = new FenceLayer(this, this.blocks);
	readonly farmProps = new FarmPropLayer(this, this.blocks);
	readonly placements = new FarmPlacements(this, this.farmProps);
	readonly sprinklers = new SprinklerLayer(this);
	readonly animals = new AnimalLayer(this, () => this.isOwner);
	readonly troughs = new TroughLayer(this, this.blocks);
	private toolInput!: FarmToolInput;
	readonly hud = new FarmSceneHud((s) => this.onFarmUpdate?.(s));
	private deactivated = false;
	private readonly travel: FarmTravel;
	private readonly riding: HorseRiding;
	readonly barn: FarmBarn;
	readonly greenhouse: FarmGreenhouse;
	private readonly fishing: FarmFishing;
	private npc?: FarmNpc;
	private train!: TrainController;
	sign!: StorylineSign;
	presence?: FarmScenePresence;
	private rider!: FarmRider;
	private emotes!: FarmEmotes;
	private paused = false;
	private updateRefs!: FarmUpdateRefs;
	/** Wall-clock gameplay step; see `frameClock.ts`. */
	private readonly frameClock = new FrameClock();

	constructor(
		readonly owner: string,
		readonly isOwner: boolean,
		onPromptChange: (prompt: string | null) => void,
		onAreaChange: (area: WorldArea) => void,
		onFish: () => void,
		private readonly onOpenHouse: () => void,
		private readonly onTalkToNpc: () => void,
		private readonly onOpenBrewery: () => void,
		private readonly onOpenSign: () => void,
		onOpenTravel: () => void,
		readonly onOpenSignTravel?: () => void,
		onRideToMarketplace?: () => void,
		readonly onOpenTrough?: (troughId: number) => void,
	) {
		super();
		this.fishing = new FarmFishing(
			isOwner,
			onFish,
			onPromptChange,
			() => this.fillBucket(),
		);
		this.travel = new FarmTravel(
			(p) => this.fishing.setTravelPrompt(p),
			onAreaChange,
			onOpenTravel,
			isOwner,
			isNightNow,
			() => {
				const color = this.riding.currentColor();
				if (color) setCarriedHorse(color);
				onRideToMarketplace?.();
			},
		);
		this.riding = new HorseRiding((p) => this.fishing.setRidePrompt(p));
		this.barn = new FarmBarn(isOwner);
		this.greenhouse = new FarmGreenhouse(isOwner);
	}

	override onInitialize(engine: ex.Engine): void {
		this.backgroundColor = ex.Color.fromHex("#79a44d");
		this.inputManager = new InputManager();

		const farm = this.ownedFarm();
		const terrain = buildTerrain(farm?.land_level ?? 0);
		this.sheet = terrain.sheet;
		this.terrain = terrain.tileMap;
		this.add(this.terrain);
		addFarmBridge(this);

		this.tileSync = new FarmTileSync({
			terrain: this.terrain,
			sheet: this.sheet,
			crops: this.crops,
		});

		// Populate saved farm props and their collision/tool footprints.
		setFarmLandLevel(farm?.land_level ?? 0);
		syncSceneLayers(this, farm);
		this.tileSync.syncLandLevel(farm);

		// The train is animated separately from the static prop layer. Its
		// engine and cargo come from the farm snapshot, so upgrades show here.
		this.train = new TrainController(
			findTrainRest(props),
			this,
			farmTrainOptions(),
		);
		this.sign = new StorylineSign(this);

		this.player = createFarmPlayer(this);
		this.rider = new FarmRider(
			this,
			this.player,
			this.riding,
			this.inputManager,
		);
		this.presence = new FarmScenePresence(this, this.player, (t) =>
			this.hud.report(t),
		);
		this.npc = new FarmNpc(this);
		this.emotes = new FarmEmotes(this.player, () =>
			canOpenFarmEmotes(
				this.paused,
				this.fishing.isPaused,
				this.train.isParked(),
			),
		);

		// Populate the herd: the farm's own horse once the storyline grants one,
		// otherwise the starter herd.
		this.riding.spawn(this, farmWalkObstacles, farmHorseSpawns(farm?.horse));

		this.updateRefs = {
			owner: this.owner,
			isOwner: this.isOwner,
			player: this.player,
			camera: this.camera,
			blocks: this.blocks,
			farmProps: this.farmProps,
			fences: this.fences,
			sprinklers: this.sprinklers,
			animals: this.animals,
			troughs: this.troughs,
			placements: this.placements,
			tileSync: this.tileSync,
			train: this.train,
			travel: this.travel,
			barn: this.barn,
			greenhouse: this.greenhouse,
			fishing: this.fishing,
			riding: this.riding,
			npc: this.npc,
			sign: this.sign,
			presence: this.presence,
			rider: this.rider,
			emotes: this.emotes,
			hud: this.hud,
			combo: this.combo,
			sweepFx: this.sweepFx,
			onTalkToNpc: this.onTalkToNpc,
			onOpenHouse: this.onOpenHouse,
			onOpenBrewery: this.onOpenBrewery,
			onOpenSign: this.onOpenSign,
			onOpenSignTravel: this.onOpenSignTravel,
			onOpenTrough: this.onOpenTrough,
			performAction: (c, r) => this.performAction(c, r),
		};
		this.toolInput = createFarmToolInput(
			this.updateRefs,
			() => this.deactivated,
		);
		this.toolInput.attach(engine);
		engine.input.pointers.primary.on("down", () =>
			playFarmerAction(this.player),
		);

		this.camera.pos = ex.vec(MAP_WIDTH / 2, MAP_HEIGHT / 2);
		this.setHeldTool(farmToolForItem(selectedFarmItem()));
	}

	setHeldTool(tool: FarmToolId | null): void {
		this.hud.setTool(tool);
	}

	/** The hotbar reports a slot change so the combo tracker grants its grace. */
	noteHotbarSwap(): void {
		this.combo.noteHotbarSwap();
	}

	override onActivate(
		context: ex.SceneActivationContext<SceneActivationData>,
	): void {
		if (this.deactivated) this.inputManager = new InputManager();
		this.deactivated = false;
		this.paused = false;
		this.travelingToMaze = false;
		this.frameClock.reset();
		this.travel.activate();
		if (context.data?.spawn) {
			this.player.pos = ex.vec(context.data.spawn.x, context.data.spawn.y);
		}
		const hasTrain = this.ownedFarm()?.has_train !== false;
		this.train.setVisible(hasTrain);
		this.train.reset(context.data?.trainArriving ?? false);
		this.sign.syncVisibility(hasTrain, useNpcStore.getState().status?.stage);
		this.presence?.update(0);
		this.emotes.attach();
		// Coming back from town, the player lands in the saddle on the same
		// horse. Scenes are activated, not re-initialised, so this lives here.
		const carried = takeCarriedHorse();
		if (carried) this.riding.mountOwned(this.player, carried);
	}

	/** Swaps the herd in place when the farm gains or loses its own horse. */
	private syncHerd(): void {
		const spawns = farmHorseSpawns(useGameStore.getState().activeFarm?.horse);
		this.riding.sync(this, farmWalkObstacles, spawns);
	}

	override onPreUpdate(engine: ex.Engine, _delta: number): void {
		const step = this.frameClock.step();
		this.syncHerd();
		if (
			runFarmPreUpdate(engine, step, this.updateRefs, {
				paused: this.paused,
				travelingToMaze: this.travelingToMaze,
				inputManager: this.inputManager,
			})
		) {
			this.travelingToMaze = true;
		}
	}

	private ownedFarm() {
		const farm = useGameStore.getState().activeFarm;
		return farm?.owner === this.owner ? farm : null;
	}

	/** Freezes the scene while the fishing overlay is open. */
	setOverlayPaused(paused: boolean): void {
		this.fishing.setPaused(paused);
		this.setMenuPaused(paused);
	}

	/** Freezes movement while a farmhouse, brewery, or train-menu overlay is open. */
	setMenuPaused(paused: boolean): void {
		this.paused = paused; pauseFarmScene(this.inputManager, this.player, paused);
	}

	/** Plays the train's departure, resolving once it has left the screen. */
	async departTrain(): Promise<void> {
		if (!this.train.canBoard()) return;
		await new Promise<void>((resolve) => this.train.depart(resolve));
	}

	override onDeactivate(): void {
		this.deactivated = true;
		this.emotes.detach();
		this.placements.clear();
		this.toolInput?.clear();
		this.inputManager?.destroy();
		this.travel.deactivate();
		this.riding.deactivate(this.player);
		this.presence?.clear();
		clearLeadFollowers(this);
		useComboStore.getState().clearCombo();
	}

	private fillBucket(): void {
		emitFillBucket(this.owner, (res) =>
			this.hud.report(
				res.ok
					? "Filled bucket with river water."
					: (res.error ?? "Could not fill bucket."),
			),
		);
	}
	private performAction(column: number, row: number): void {
		performFarmAction(this.owner, this.combo, this.sweepFx, column, row, {
			message: (text) => this.hud.report(text),
			shake: () => this.camera.shake(2, 2, 180),
		});
	}
}
