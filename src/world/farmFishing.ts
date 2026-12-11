import { selectedFarmItem } from "./fenceActions";
import { isRodId } from "./fishingData";
import type { InputManager } from "./InputManager";
import { isNearWater } from "./mapData";

type RiverMode = "fish" | "fill" | null;

/**
 * Offers shoreline fishing and bucket filling on the farm.
 * Shows "Press E to fish" only while holding a rod, "Press E to fill bucket"
 * only while holding an empty bucket, and nothing otherwise.
 */
export class FarmFishing {
	private travel: string | null = null;
	private ride: string | null = null;
	private mode: RiverMode = null;
	private paused = false;
	private published: string | null = null;

	constructor(
		private readonly isOwner: boolean,
		private readonly onOpen: () => void,
		private readonly publish: (prompt: string | null) => void,
		private readonly onFillBucket: () => void = () => {},
	) {}

	/** True while the fishing overlay owns input. */
	get isPaused(): boolean {
		return this.paused;
	}

	/** Routes the train travel prompt so fishing can defer to it. */
	setTravelPrompt(prompt: string | null): void {
		this.travel = prompt;
		this.flush();
	}

	/** Routes the horse mount prompt, which outranks fishing but not travel. */
	setRidePrompt(prompt: string | null): void {
		this.ride = prompt;
		this.flush();
	}

	/** Called each frame after travel; handles fishing or bucket filling on E. */
	update(y: number, input: InputManager): void {
		const held = selectedFarmItem();
		const near = this.isOwner && isNearWater(y);
		const nextMode: RiverMode = !near
			? null
			: held && isRodId(held)
				? "fish"
				: held === "empty-bucket"
					? "fill"
					: null;
		if (nextMode !== this.mode) {
			this.mode = nextMode;
			this.flush();
		}
		// Always drain the key so a press made away from the water cannot
		// linger and fire the moment the player reaches the shore.
		const pressed = input.consumePressed("KeyE");
		if (nextMode === "fish" && pressed) this.onOpen();
		else if (nextMode === "fill" && pressed) this.onFillBucket();
	}

	setPaused(paused: boolean): void {
		if (this.paused === paused) return;
		this.paused = paused;
		if (paused && this.mode !== null) {
			this.mode = null;
			this.flush();
		}
	}

	private flush(): void {
		const riverPrompt =
			this.mode === "fish"
				? "Press E to fish"
				: this.mode === "fill"
					? "Press E to fill bucket"
					: null;
		const next = this.travel ?? this.ride ?? riverPrompt;
		if (next === this.published) return;
		this.published = next;
		this.publish(next);
	}
}
