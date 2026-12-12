import type * as ex from "excalibur";
import type { EmoteId } from "../../shared/emotes";
import {
	clearLocalHandler,
	closeEmoteWheel,
	isEmoteWheelOpen,
	openEmoteWheel,
	setLocalHandler,
} from "../emotes/emoteStore";
import { publishEmote } from "./emoteClient";
import { clearEmote } from "./farmerEmoteState";
import { playFarmerEmote } from "./farmerEmotes";
import { updateFarmerGraphics } from "./farmerSprite";
import type { InputManager } from "./InputManager";

/**
 * Registers this scene as the local emote player and returns a cleanup fn.
 *
 * Extracted from WalkingScene to keep the base class within the repo's
 * per-file size budget (AGENTS.md §1.3).
 */
export function registerLocalEmoteHandler(player: ex.Actor): () => void {
	const handler = (id: EmoteId) => {
		playFarmerEmote(player, id);
		publishEmote(id);
	};
	setLocalHandler(handler);
	return () => clearLocalHandler(handler);
}

/**
 * Handles T (toggle wheel) and reports whether the wheel owns this frame.
 *
 * While the wheel is open the walker must stand still, even as the cursor
 * moves over the wheel's options.
 */
export function handleEmoteWheelInput(input: InputManager): boolean {
	if (input.consumePress("KeyT")) {
		if (isEmoteWheelOpen()) closeEmoteWheel();
		else openEmoteWheel();
		input.clearHeld();
		return true;
	}
	return isEmoteWheelOpen();
}

/** Any interact press cancels a playing emote so it does not linger. */
export function clearEmoteOnAction(input: InputManager, player: ex.Actor): void {
	if (input.wasPressed("KeyE", "Enter", "Space")) clearEmote(player);
}

/**
 * Handles the emote wheel and freezes the walker for this frame when the wheel
 * owns input. Returns true when the caller should stop processing the frame.
 */
export function emoteWheelFreezesFrame(
	input: InputManager,
	player: ex.Actor,
): boolean {
	if (!handleEmoteWheelInput(input)) return false;
	player.vel.x = 0;
	player.vel.y = 0;
	updateFarmerGraphics(player, { x: 0, y: 0 });
	return true;
}
