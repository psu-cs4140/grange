import type * as ex from "excalibur";
import type { InputManager } from "./InputManager";
import { MAX_INTERACTION_DISTANCE } from "./interaction";
import type { CarriedHorse } from "./carriedHorse";
import type { SceneInteraction } from "./WalkingScene";

/** The interaction the player can currently use, if any. */
export function nearbyInteraction(
	interactions: SceneInteraction[],
	position: ex.Vector,
	mounted: boolean,
): SceneInteraction | null {
	return (
		interactions.find(
			(candidate) =>
				Boolean(candidate.mountedOnly) === mounted &&
				(candidate.canInteract?.() ?? true) &&
				position.distance(candidate.position) <=
					(candidate.radius ?? MAX_INTERACTION_DISTANCE),
		) ?? null
	);
}

/** Builds the remount offer for a scene that carried a horse in. */
export function remountOption(
	horse: CarriedHorse | undefined,
	from: ex.Vector,
): { available: boolean; mount: () => void } | null {
	if (!horse) return null;
	return { available: horse.canRemount(from), mount: () => horse.mount() };
}

/**
 * Runs the frame's prompt and E handling.
 *
 * Off the road a rider can only step down — the horse waits where they left it —
 * so the dismount prompt describes a scene with no interaction in reach.
 */
export function runWalkInteraction(args: {
	interaction: SceneInteraction | null;
	nextPrompt: (prompt: string | null) => void;
	input: InputManager;
	mounted: boolean;
	dismount: () => void;
	startTravel: (interaction: SceneInteraction) => void;
	/** Offered when the farmer has stepped off and is standing by the horse. */
	remount?: { available: boolean; mount: () => void } | null;
}): void {
	const { interaction, nextPrompt, input, mounted } = args;

	if (mounted && !interaction) {
		nextPrompt("Press E or Enter to dismount");
		if (input.consumePress("KeyE", "Enter")) {
			args.dismount();
			nextPrompt(null);
		}
		return;
	}

	// Stepping off in town must not strand the farmer: the horse waits where it
	// was left, and E climbs back on when nothing else is in reach.
	if (!mounted && !interaction && args.remount?.available) {
		nextPrompt("Press E or Enter to ride the horse");
		if (input.consumePress("KeyE", "Enter")) {
			args.remount.mount();
			nextPrompt(null);
		}
		return;
	}

	nextPrompt(interaction?.prompt ?? null);
	if (!interaction || !input.consumePress("KeyE")) return;
	nextPrompt(null);
	if (interaction.action) {
		interaction.action();
		return;
	}
	if (interaction.destination) args.startTravel(interaction);
}
