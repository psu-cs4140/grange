import { EMOTES, type EmoteId, getEmote } from "../../shared/emotes";

/**
 * A leading-slash chat message, parsed into either a known emote or an
 * unrecognised command.
 */
export type ChatCommand =
	| { kind: "emote"; emote: EmoteId }
	| { kind: "unknown"; message: string };

/** Every emote command, in wheel order, for the failed-command hint. */
const EMOTE_HINT = EMOTES.map((emote) => `/${emote.id}`).join(", ");

/**
 * Interprets a chat line that starts with `/`.
 *
 * Returns null for ordinary chat (anything not starting with `/`) so the caller
 * sends it as a message. A recognised emote id becomes an `emote` command; every
 * other slash word becomes an `unknown` command carrying the notice to show.
 * Only the first word is treated as the command, so `/cheer go team` cheers.
 */
export function parseChatCommand(raw: string): ChatCommand | null {
	const text = raw.trim();
	if (!text.startsWith("/")) return null;

	const token = text.split(/\s+/)[0] ?? text;
	const emote = getEmote(token.slice(1).toLowerCase());
	if (emote) return { kind: "emote", emote: emote.id };

	return {
		kind: "unknown",
		message: `Unknown command ${token}. Try ${EMOTE_HINT}.`,
	};
}
