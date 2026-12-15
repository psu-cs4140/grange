import * as ex from "excalibur";
import type { NpcStage } from "../../shared/types";
import { depthForY } from "./depth";
import { FARM_NPC_HEIGHT, FARM_NPC_WIDTH } from "./farmNpc";
import { FARM_NPC_NAME } from "./farmNpcPosition";
import { createNameLabel } from "./nameLabel";
import { marketplaceWalkObstacles } from "./sceneObstacles";
import { moveAroundObstacles } from "./walkCollisions";
import { addWaltGraphics, WALT_WALK, type WaltPose } from "./waltSprites";

export const WALT_MARKET_SPAWN = { x: 890, y: 620 } as const;
export const WALT_CASINO_EXIT = { x: 920, y: 390 } as const;
export const WALT_REACH = 85;

export function shouldShowMarketWalt(
	hasTrain: boolean,
	stage?: NpcStage,
): boolean {
	if (hasTrain) return false;
	return (
		stage === "complete" || stage === "casino_directed" || stage === "poker_won"
	);
}

export function marketWaltPosition(stage?: NpcStage): { x: number; y: number } {
	return stage === "poker_won" ? WALT_CASINO_EXIT : WALT_MARKET_SPAWN;
}

export class MarketplaceWalt {
	readonly actor: ex.Actor;
	readonly label: ex.Actor;
	private home: { x: number; y: number } | null = null;
	private patrolTime = 0;
	private greetingTime = 0;
	private walkTime = 0;

	constructor(scene: ex.Scene) {
		this.actor = new ex.Actor({
			pos: ex.vec(WALT_MARKET_SPAWN.x, WALT_MARKET_SPAWN.y),
			width: FARM_NPC_WIDTH,
			height: FARM_NPC_HEIGHT,
			anchor: ex.vec(0.5, 1),
			z: depthForY(WALT_MARKET_SPAWN.y),
		});
		addWaltGraphics(this.actor, FARM_NPC_HEIGHT);
		this.pose("idle");
		this.actor.graphics.visible = false;

		this.label = createNameLabel(FARM_NPC_NAME, "#ffd76e");
		this.label.graphics.visible = false;

		scene.add(this.actor);
		scene.add(this.label);
	}

	update(
		hasTrain: boolean,
		stage: NpcStage | undefined,
		playerPos: ex.Vector,
		step: number,
	): void {
		const visible = shouldShowMarketWalt(hasTrain, stage);
		this.actor.graphics.visible = visible;
		this.label.graphics.visible = visible;
		if (!visible) {
			this.home = null;
			return;
		}
		const home = marketWaltPosition(stage);
		if (home.x !== this.home?.x || home.y !== this.home?.y) {
			this.home = home;
			this.place(home);
			this.patrolTime = 0;
			this.greetingTime = 0;
			this.walkTime = 0;
		}
		if (playerPos.distance(this.actor.pos) <= WALT_REACH) {
			this.greetingTime += step;
			const gesture =
				this.greetingTime < 650
					? "wave"
					: this.greetingTime < 1350
						? "point"
						: "idle";
			this.pose(gesture, gesture === "point" || playerPos.x < this.actor.pos.x);
		} else {
			this.greetingTime = 0;
			this.patrol(home, step);
		}
	}

	private patrol(home: { x: number; y: number }, step: number): void {
		this.patrolTime = (this.patrolTime + step) % 6000;
		const time = this.patrolTime;
		const offset =
			Math.max(0, Math.min(time - 1800, 1500, 5300 - time)) * (42 / 1500);
		const next = moveAroundObstacles(
			home.x,
			home.y,
			offset,
			0,
			marketplaceWalkObstacles,
		);
		const moved = next.x - this.actor.pos.x;
		this.place(next);
		this.walkTime = moved === 0 ? 0 : this.walkTime + step;
		const frame = WALT_WALK[Math.floor(this.walkTime / 115) % WALT_WALK.length];
		this.pose(moved === 0 ? "idle" : frame, moved < 0);
	}

	private pose(pose: WaltPose, facingLeft = false): void {
		if (this.actor.graphics.current !== this.actor.graphics.getGraphic(pose)) {
			this.actor.graphics.use(pose);
		}
		this.actor.graphics.flipHorizontal = facingLeft;
	}

	private place(pos: { x: number; y: number }): void {
		this.actor.pos = ex.vec(pos.x, pos.y);
		this.actor.z = depthForY(pos.y);
		this.label.pos = ex.vec(pos.x, pos.y - FARM_NPC_HEIGHT - 6);
		this.label.z = this.actor.z + 1;
	}
}
