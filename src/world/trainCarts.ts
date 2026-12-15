import * as ex from "excalibur";
import type { TrainCart } from "../../shared/types";
import { depthForY } from "./depth";
import { trainCartImage, trainImage } from "./resources";
import type { TrainRest } from "./train";
import { cartWidth, extraCartOffsets } from "./trainCartLayout";

export { cartWidth, extraCartOffsets };

/**
 * The extra coupled cargo cars drawn behind `starter-train.webp`.
 *
 * The starter train art already includes the first cart on its rear, so only
 * additional carts (`carts.slice(1)`) are spawned here. Each cart uses the
 * matching `train-cart.webp` sprite at the train's exact pixel scale and
 * slides in lockstep with the engine.
 */
export class TrainCarts {
	private actors: ex.Actor[] = [];
	private offsets: number[] = [];
	private signature: string | null = null;
	private visible = true;

	constructor(private readonly scene: ex.Scene) {}

	/** Rebuilds the extra carts when `carts` changes; a no-op otherwise. */
	set(
		carts: readonly TrainCart[],
		rest: TrainRest,
		engineX = rest.x,
		flipHorizontal = false,
	): void {
		const extra = carts.slice(1);
		const signature = JSON.stringify(
			extra.map((cart) => [cart.index, cart.tier, cart.capacity]),
		);
		if (signature === this.signature) return;
		this.signature = signature;
		this.destroy();
		const width = cartWidth(
			rest.width,
			trainCartImage.width,
			trainImage.width,
		);
		const offsets = extraCartOffsets(
			extra.length,
			rest.width,
			width,
			flipHorizontal,
		);
		const scale = trainImage.width > 0 ? rest.width / trainImage.width : 1;
		for (let i = 0; i < extra.length; i += 1) {
			const actor = this.build(
				engineX + offsets[i],
				rest.y,
				scale,
				flipHorizontal,
			);
			this.scene.add(actor);
			this.actors.push(actor);
		}
		this.offsets = offsets;
	}

	/** Slides every extra cart so it trails the engine at `engineX`. */
	setX(engineX: number, rest: TrainRest): void {
		this.actors.forEach((actor, i) => {
			actor.pos = ex.vec(engineX + (this.offsets[i] ?? 0), rest.y);
		});
	}

	setVisible(visible: boolean): void {
		this.visible = visible;
		for (const actor of this.actors) {
			actor.graphics.visible = visible;
		}
	}

	/** Removes every cart actor, e.g. when the scene tears down. */
	destroy(): void {
		for (const actor of this.actors) actor.kill();
		this.actors = [];
		this.offsets = [];
		this.signature = null;
	}

	private build(
		x: number,
		y: number,
		scale: number,
		flipHorizontal: boolean,
	): ex.Actor {
		const sprite = trainCartImage.toSprite();
		sprite.scale = ex.vec(scale, scale);
		sprite.flipHorizontal = flipHorizontal;
		const actor = new ex.Actor({
			pos: ex.vec(x, y),
			anchor: ex.vec(0.5, 1),
			z: depthForY(y) - 1,
		});
		actor.graphics.use(sprite);
		actor.graphics.visible = this.visible;
		return actor;
	}
}
