import type * as ex from "excalibur";
import type { InputManager } from "./InputManager";
import { MAX_INTERACTION_DISTANCE } from "./interaction";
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

	nextPrompt(interaction?.prompt ?? null);
	if (!interaction || !input.consumePress("KeyE")) return;
	nextPrompt(null);
	if (interaction.action) {
		interaction.action();
		return;
	}
	if (interaction.destination) args.startTravel(interaction);
}
