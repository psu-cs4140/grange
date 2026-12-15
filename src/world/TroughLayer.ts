import * as ex from "excalibur";
import type { ActiveFarm, FarmTrough } from "../../shared/types";
import type { BlockRegistry } from "./blocking";
import { TILE_SIZE } from "./mapData";
import { feedingTroughImage, waterTroughImage } from "./troughData";

const BLOCK_SOURCE = "troughs";

/** Draws placed feeding and water troughs and keeps their tile blocks in sync. */
export class TroughLayer {
	private readonly actors = new Map<number, { actor: ex.Actor; key: string }>();

	constructor(
		private readonly scene: ex.Scene,
		private readonly blocks: BlockRegistry,
	) {}

	sync(farm: ActiveFarm | null): void {
		const troughs = farm?.troughs ?? [];
		const nextIds = new Set(troughs.map((t) => t.id));

		for (const [id, entry] of this.actors.entries()) {
			if (!nextIds.has(id)) {
				this.scene.remove(entry.actor);
				this.actors.delete(id);
			}
		}

		this.blocks.add(
			BLOCK_SOURCE,
			troughs.map((t) => ({ column: t.x, row: t.y })),
		);
		for (const trough of troughs) {
			const key = `${trough.kind}:${trough.x},${trough.y}:${trough.stock > 0 ? 1 : 0}`;
			const existing = this.actors.get(trough.id);
			if (existing && existing.key === key) continue;
			if (existing) this.scene.remove(existing.actor);

			const actor = this.buildActor(trough);
			this.scene.add(actor);
			this.actors.set(trough.id, { actor, key });
		}
	}

	private buildActor(trough: FarmTrough): ex.Actor {
		const image =
			trough.kind === "feeding" ? feedingTroughImage : waterTroughImage;
		const sprite = image.toSprite();
		const scale = (TILE_SIZE * 0.88) / Math.max(1, image.width);
		sprite.scale = ex.vec(scale, scale);
		if (trough.stock === 0) sprite.opacity = 0.85;

		const actor = new ex.Actor({
			pos: ex.vec(
				trough.x * TILE_SIZE + TILE_SIZE / 2,
				trough.y * TILE_SIZE + TILE_SIZE / 2,
			),
			anchor: ex.vec(0.5, 0.5),
			z: 4,
		});
		actor.graphics.use(sprite);
		return actor;
	}
}
