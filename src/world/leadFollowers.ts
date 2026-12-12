import * as ex from "excalibur";
import { useGameStore } from "../store";
import type { AnimalId } from "./livestockData";
import { animalAnimationFrames } from "./livestockResources";
import { useLeadStore } from "./leadStore";

type LeadPhase = "idle" | "walk";

interface Follower {
	actor: ex.Actor;
	species: AnimalId;
	phase: LeadPhase;
	elapsed: number;
	painted: string;
}

const SAMPLE_DISTANCE = 8;
const TRAIL_SAMPLES = 48;
/** Trail samples between each follower, roughly 32px of spacing. */
const SPACING_SAMPLES = 4;
const FOLLOW_SPEED = 240;

/**
 * Draws the animals a player is leading as a trailing line behind the farmer.
 *
 * Purely cosmetic and client-local: the server only tracks the counts in
 * `farms.animals` and the train cargo. Followers are shown only to the owner in
 * their own world, so visitors never see someone else's herd.
 */
export class LeadFollowers {
	private followers: Follower[] = [];
	private trail: ex.Vector[] = [];
	private signature = "";

	constructor(
		private readonly scene: ex.Scene,
		private readonly player: () => ex.Actor | null,
	) {}

	/** Only the owner sees their herd, and only in their own world. */
	private active(): boolean {
		const state = useGameStore.getState();
		const farm = state.activeFarm;
		return farm !== null && farm.owner === state.username;
	}

	/** Reconciles actors with the lead store; safe to call every frame. */
	sync(): void {
		if (!this.active()) {
			this.removeAll();
			return;
		}
		const animals = useLeadStore.getState().animals;
		const signature = animals.join("|");
		if (signature === this.signature) return;
		this.signature = signature;
		this.reconcile(animals);
	}

	update(step: number): void {
		this.sync();
		const player = this.player();
		if (!player || !this.active()) return;

		this.recordTrail(player.pos);

		for (let i = 0; i < this.followers.length; i += 1) {
			const follower = this.followers[i];
			const target = this.targetFor(i, player.pos);
			const diff = target.sub(follower.actor.pos);
			const distance = diff.size;

			if (distance > 0.5) {
				const move = Math.min(distance, (FOLLOW_SPEED * step) / 1000);
				follower.actor.pos = follower.actor.pos.add(
					diff.normalize().scale(move),
				);
				follower.phase = "walk";
			} else {
				follower.phase = "idle";
			}

			follower.actor.z = 100 + follower.actor.pos.y;
			this.paint(follower, diff.x, step);
		}
	}

	clear(): void {
		this.removeAll();
		this.signature = "";
	}

	private recordTrail(position: ex.Vector): void {
		const head = this.trail[0];
		if (head && head.distance(position) < SAMPLE_DISTANCE) return;
		this.trail.unshift(position.clone());
		if (this.trail.length > TRAIL_SAMPLES) this.trail.pop();
	}

	private targetFor(index: number, fallback: ex.Vector): ex.Vector {
		const sample = this.trail[
			Math.min(this.trail.length - 1, (index + 1) * SPACING_SAMPLES)
		];
		return sample ?? fallback;
	}

	private reconcile(animals: AnimalId[]): void {
		while (this.followers.length > animals.length) {
			const follower = this.followers.pop();
			if (follower) this.scene.remove(follower.actor);
		}

		animals.forEach((species, index) => {
			const follower = this.followers[index];
			if (follower) {
				if (follower.species !== species) {
					follower.species = species;
					follower.painted = "";
				}
				return;
			}

			const start = this.player()?.pos.clone() ?? ex.vec(0, 0);
			const actor = new ex.Actor({ pos: start, anchor: ex.vec(0.5, 1) });
			this.scene.add(actor);
			this.followers[index] = {
				actor,
				species,
				phase: "idle",
				elapsed: 0,
				painted: "",
			};
		});
	}

	private removeAll(): void {
		for (const follower of this.followers) this.scene.remove(follower.actor);
		this.followers = [];
		this.trail = [];
		this.signature = "";
	}

	private paint(follower: Follower, directionX: number, step: number): void {
		follower.elapsed += step;
		const frames = animalAnimationFrames[follower.species][follower.phase];
		const frameMs = follower.phase === "walk" ? 130 : 260;
		const frame = Math.floor(follower.elapsed / frameMs) % frames.length;
		const width = follower.species === "hen" ? 48 : 58;
		const key = `${follower.species}:${follower.phase}:${frame}:${directionX < 0}`;
		if (key === follower.painted) return;
		follower.painted = key;

		const source = frames[frame];
		const sprite = source.toSprite();
		sprite.scale = ex.vec(width / source.width, width / source.width);
		if (Math.abs(directionX) > 0.5) sprite.flipHorizontal = directionX < 0;
		follower.actor.graphics.use(sprite);
	}
}

const trackers = new WeakMap<ex.Scene, LeadFollowers>();

/** Creates the scene's follower tracker when its player is built. */
export function attachLeadFollowers(
	scene: ex.Scene,
	player: () => ex.Actor | null,
): void {
	trackers.set(scene, new LeadFollowers(scene, player));
}

/** Advances the scene's herd; call once per frame. */
export function updateLeadFollowers(scene: ex.Scene, step: number): void {
	trackers.get(scene)?.update(step);
}

/** Drops the scene's follower actors when it deactivates. */
export function clearLeadFollowers(scene: ex.Scene): void {
	trackers.get(scene)?.clear();
}