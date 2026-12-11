import * as ex from "excalibur";
import type { ActiveFarm } from "../../shared/types";
import type { BlockRegistry } from "./blocking";
import { withinInteractionRange } from "./interaction";
import { TILE_SIZE } from "./mapData";
import {
	feedingTroughImage,
	placeTrough,
	type TroughItemId,
	troughPlacementReason,
	waterTroughImage,
} from "./troughData";

/** Ghost tile preview when dragging or hovering a trough to place. */
export class TroughPlacementPreview {
	private ghost: ex.Actor | null = null;
	private currentItem: TroughItemId | null = null;

	constructor(private readonly scene: ex.Scene) {}

	get active(): boolean {
		return this.currentItem !== null;
	}

	get selectedItem(): TroughItemId | null {
		return this.currentItem;
	}

	start(
		item: TroughItemId,
		worldPos: ex.Vector,
		farm: ActiveFarm,
		blocks: BlockRegistry,
		playerPos: ex.Vector,
	): void {
		this.currentItem = item;
		this.update(worldPos, farm, blocks, playerPos);
	}

	update(
		worldPos: ex.Vector,
		farm: ActiveFarm,
		blocks: BlockRegistry,
		playerPos: ex.Vector,
	): void {
		if (!this.currentItem) return;
		const x = Math.floor(worldPos.x / TILE_SIZE);
		const y = Math.floor(worldPos.y / TILE_SIZE);
		const inReach = withinInteractionRange(playerPos, worldPos);
		const valid =
			inReach &&
			troughPlacementReason(farm, this.currentItem, x, y, blocks) === null;

		if (!this.ghost) {
			this.ghost = new ex.Actor({
				anchor: ex.vec(0.5, 0.5),
				z: 9,
			});
			this.scene.add(this.ghost);
		}
		const image =
			this.currentItem === "feeding-trough"
				? feedingTroughImage
				: waterTroughImage;
		const sprite = image.toSprite();
		const scale = (TILE_SIZE * 0.88) / Math.max(1, image.width);
		sprite.scale = ex.vec(scale, scale);
		sprite.opacity = 0.65;
		sprite.tint = valid
			? ex.Color.fromRGB(160, 255, 160)
			: ex.Color.fromRGB(255, 120, 120);
		this.ghost.graphics.use(sprite);
		this.ghost.pos = ex.vec(
			x * TILE_SIZE + TILE_SIZE / 2,
			y * TILE_SIZE + TILE_SIZE / 2,
		);
	}

	release(
		worldPos: ex.Vector,
		_farm: ActiveFarm,
		blocks: BlockRegistry,
		playerPos: ex.Vector,
		owner: string,
		report: (message: string) => void,
	): void {
		const item = this.currentItem;
		this.clear();
		if (!item) return;
		if (!withinInteractionRange(playerPos, worldPos)) {
			report("Too far away to reach that.");
			return;
		}
		const x = Math.floor(worldPos.x / TILE_SIZE);
		const y = Math.floor(worldPos.y / TILE_SIZE);
		placeTrough(owner, item, x, y, blocks, report);
	}

	clear(): void {
		if (this.ghost) {
			this.scene.remove(this.ghost);
			this.ghost = null;
		}
		this.currentItem = null;
	}
}
