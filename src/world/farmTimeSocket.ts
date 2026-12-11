import type { Ack } from "../socket";
import { farmChannelFor } from "./farmSocket";

/** Jumps the owner's farm ahead by one full day-and-night cycle. */
export function emitAdvanceCycle(
	owner: string,
	cb?: (res: Ack) => void,
): void {
	const channel = farmChannelFor(owner);
	if (!channel) {
		cb?.({ ok: false, error: "not visiting farm" });
		return;
	}

	channel
		.push("advanceCycle", {})
		.receive("ok", () => cb?.({ ok: true }))
		.receive("error", (payload: unknown) => {
			const msg =
				payload && typeof payload === "object"
					? ((payload as { error?: string; reason?: string }).error ??
						(payload as { error?: string; reason?: string }).reason)
					: undefined;
			cb?.({ ok: false, error: msg ?? "Could not advance cycle" });
		})
		.receive("timeout", () => cb?.({ ok: false, error: "Timed out" }));
}
