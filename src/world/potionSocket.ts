import type { ActiveFarm } from "../../shared/types";
import { type PotionAck, reasonOf } from "../socket";
import { farmChannelFor } from "./farmSocket";

/**
 * Owner-only potion use. Lives apart from `farmSocket.ts` so the main farm
 * channel wrapper stays under the repository's source-line budget.
 */
export function emitUsePotion(
	owner: string,
	item: string,
	cb?: (res: PotionAck) => void,
): void {
	const channel = farmChannelFor(owner);
	if (!channel) {
		cb?.({ ok: false, error: "not visiting farm" });
		return;
	}

	channel
		.push("usePotion", { item })
		.receive("ok", (payload: unknown) => {
			const data = (payload ?? {}) as {
				effects?: PotionAck["effects"];
				balance?: number;
				grown?: number;
				farm?: ActiveFarm;
			};
			cb?.({ ok: true, ...data });
		})
		.receive("error", (payload: unknown) =>
			cb?.({
				ok: false,
				error: reasonOf(payload) ?? "Could not use potion",
			}),
		)
		.receive("timeout", () => cb?.({ ok: false, error: "Timed out" }));
}
