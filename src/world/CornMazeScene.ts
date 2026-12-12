import * as ex from "excalibur";
import {
	CORN_MAZE,
	CORN_MAZE_SPAWN,
	mazeTileCenter,
	setCornMazePlayerPos,
} from "./cornMazeData";
import { depthForY } from "./depth";
import { BRIDGE_RETURN_SPAWN, TILE_SIZE } from "./mapData";
import {
	cornTileImage,
	dirtTileImage,
	treasureChestImage,
} from "./resources";
import { cameraAxis } from "./viewport";
import { WalkingScene, type WorldArea } from "./WalkingScene";

export class CornMazeScene extends WalkingScene {
	override readonly backgroundColor = ex.Color.fromHex("#3a2414");

	constructor(
		onPromptChange: (prompt: string | null) => void,
		onAreaChange: (area: WorldArea) => void,
		onOpenChest: () => void,
	) {
		const startCenter = mazeTileCenter(CORN_MAZE.start);
		const endCenter = mazeTileCenter(CORN_MAZE.end);
		super({
			area: "Corn Maze",
			spawn: ex.vec(CORN_MAZE_SPAWN.x, CORN_MAZE_SPAWN.y),
			worldWidth: CORN_MAZE.columns * TILE_SIZE,
			worldHeight: CORN_MAZE.rows * TILE_SIZE,
			obstacles: CORN_MAZE.obstacles,
			interactions: [
				{
					position: ex.vec(startCenter.x, startCenter.y),
					prompt: "Press E to return to the farm",
					destination: "farm-map",
					destinationSpawn: BRIDGE_RETURN_SPAWN,
				},
				{
					position: ex.vec(endCenter.x, endCenter.y),
					prompt: "Press E to open the treasure chest",
					radius: 80,
					action: onOpenChest,
				},
			],
			onAreaChange,
			onPromptChange,
		});
	}

	override onInitialize(engine: ex.Engine): void {
		const tileMap = new ex.TileMap({
			pos: ex.vec(0, 0),
			tileWidth: TILE_SIZE,
			tileHeight: TILE_SIZE,
			columns: CORN_MAZE.columns,
			rows: CORN_MAZE.rows,
			renderFromTopOfGraphic: true,
		});
		const cornSprite = cornTileImage.toSprite();
		const dirtSprite = dirtTileImage.toSprite();

		for (let row = 0; row < CORN_MAZE.rows; row += 1) {
			for (let column = 0; column < CORN_MAZE.columns; column += 1) {
				const cell = CORN_MAZE.grid[row][column];
				tileMap
					.getTile(column, row)
					?.addGraphic(cell === "X" ? cornSprite : dirtSprite);
			}
		}
		this.add(tileMap);

		const endCenter = mazeTileCenter(CORN_MAZE.end);
		const chest = new ex.Actor({
			pos: ex.vec(endCenter.x, endCenter.y),
			anchor: ex.vec(0.5, 0.5),
			z: depthForY(endCenter.y),
		});
		chest.graphics.use(treasureChestImage.toSprite());
		this.add(chest);

		this.addPlayer();
		this.camera.pos = ex.vec(
			cameraAxis(
				this.player.pos.x,
				engine.halfDrawWidth,
				0,
				CORN_MAZE.columns * TILE_SIZE,
			),
			cameraAxis(
				this.player.pos.y,
				engine.halfDrawHeight,
				0,
				CORN_MAZE.rows * TILE_SIZE,
			),
		);
		setCornMazePlayerPos(this.player.pos.x, this.player.pos.y);
	}

	override onActivate(
		context: ex.SceneActivationContext<import("./WalkingScene").SceneActivationData>,
	): void {
		super.onActivate(context);
		this.camera.pos = ex.vec(
			cameraAxis(
				this.player.pos.x,
				this.engine.halfDrawWidth,
				0,
				CORN_MAZE.columns * TILE_SIZE,
			),
			cameraAxis(
				this.player.pos.y,
				this.engine.halfDrawHeight,
				0,
				CORN_MAZE.rows * TILE_SIZE,
			),
		);
		setCornMazePlayerPos(this.player.pos.x, this.player.pos.y);
	}

	override onPreUpdate(engine: ex.Engine, delta: number): void {
		super.onPreUpdate(engine, delta);
		setCornMazePlayerPos(this.player.pos.x, this.player.pos.y);
	}
}
