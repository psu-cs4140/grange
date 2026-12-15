import * as ex from "excalibur";
import { depthForY } from "./depth";
import { createRider, followRider } from "./farmRider";
import type { HorseColor } from "./horseResources";
import {
	addHorseGraphics,
	buildHorseGraphics,
	type HorseGraphics,
	updateHorseGraphics,
} from "./horseSprite";

/**
 * The player's own horse in a walking scene that has no herd of its own.
 *
 * It exists because riding into town should not hand the horse back at the
 * gate: the same horse carries the rider around the marketplace and back home.
 * Movement stays with `WalkingScene` (which already owns collisions, bounds and
 * the camera), so this class only keeps the horse and its rider drawn under the
 * player and flips them as they turn.
 */
export class CarriedHorse {
	private horse?: ex.Actor;
	private art?: HorseGraphics;
	private rider?: ex.Actor;
	private facing: "left" | "right" = "right";
	private mounted = false;
	private colour: HorseColor | null = null;

	constructor(
		private readonly scene: ex.Scene,
		private readonly player: ex.Actor,
	) {}

	get isMounted(): boolean {
		return this.mounted;
	}

	/** Where the horse stands, mounted or not. */
	get position(): ex.Vector | null {
		return this.horse?.pos ?? null;
	}

	/** True when the farmer has stepped off but is within reach of the horse. */
	canRemount(from: ex.Vector, reach = 70): boolean {
		if (this.mounted || !this.horse) return false;
		return this.horse.pos.distance(from) <= reach;
	}

	/** Colour of the horse under the player, for carrying it onward. */
	get color(): HorseColor | null {
		return this.colour;
	}

	/** Puts the horse under the player and seats them on it. */
	attach(color: HorseColor): void {
		this.horse?.kill();
		this.rider?.kill();

		this.colour = color;
		const start = this.player.pos.clone();
		const horse = new ex.Actor({
			pos: start,
			width: 56,
			height: 36,
			anchor: ex.vec(0.5, 1),
			z: depthForY(start.y),
		});
		this.art = buildHorseGraphics(color);
		addHorseGraphics(horse, this.art);
		this.scene.add(horse);
		this.horse = horse;

		const rider = createRider();
		this.scene.add(rider);
		this.rider = rider;

		this.mount();
	}

	mount(): void {
		this.mounted = true;
		this.player.graphics.visible = false;
		this.follow({ x: 0, y: 0 });
	}

	/** Steps the farmer off, leaving the horse standing where they dismounted. */
	dismount(): void {
		this.mounted = false;
		this.player.graphics.visible = true;
		if (this.rider) this.rider.graphics.visible = false;
		if (this.horse && this.art) {
			updateHorseGraphics(this.horse, this.art, this.facing, false);
		}
	}

	/** One frame: carry the horse under the player and face the way they ride. */
	follow(direction: { x: number; y: number }): void {
		const horse = this.horse;
		const rider = this.rider;
		if (!horse || !this.art || !rider || !this.mounted) return;

		const pos = this.player.pos;
		if (direction.x !== 0) this.facing = direction.x < 0 ? "left" : "right";
		horse.pos = ex.vec(pos.x, pos.y);
		horse.z = depthForY(pos.y);
		const moving = direction.x !== 0 || direction.y !== 0;
		updateHorseGraphics(horse, this.art, this.facing, moving);
		followRider(rider, { pos, side: this.facing, moving });
	}
}
