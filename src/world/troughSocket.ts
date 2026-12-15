import { useInventoryStore } from "../inventory/inventoryStore";
import type { ItemId } from "../inventory/items";
import { reasonOf } from "../socket";
import { farmChannelFor } from "./farmSocket";

const TROUGH_DURABLE_ITEMS: ItemId[] = [
	"empty-bucket",
	"water-bucket",
	"animal-feed",
];

function applyDurableItems(items: Record<string, number> | undefined): void {
	if (!items) return;
	const setItemCount = useInventoryStore.getState().setItemCount;
	for (const id of TROUGH_DURABLE_ITEMS) {
		setItemCount(id, items[id] ?? 0);
	}
}

export interface TroughAck {
	ok: boolean;
	error?: string;
}

/** Converts 1 empty-bucket into 1 water-bucket at the river. */
export function emitFillBucket(
	owner: string,
	cb?: (res: TroughAck) => void,
): void {
	const channel = farmChannelFor(owner);
	if (!channel) {
		cb?.({ ok: false, error: "not visiting farm" });
		return;
	}
	channel
		.push("fillBucket", {})
		.receive("ok", (payload: unknown) => {
			const { items } = (payload ?? {}) as { items?: Record<string, number> };
			applyDurableItems(items);
			cb?.({ ok: true });
		})
		.receive("error", (payload: unknown) =>
			cb?.({ ok: false, error: reasonOf(payload) ?? "Could not fill bucket" }),
		)
		.receive("timeout", () => cb?.({ ok: false, error: "Timed out" }));
}

export type TroughServerAction =
	| { kind: "add_stock"; trough_id: number; count?: number }
	| { kind: "collect_buckets"; trough_id: number };

/** Adds feed/water to a trough or collects returned empty buckets. */
export function emitTroughAction(
	owner: string,
	action: TroughServerAction,
	cb?: (res: TroughAck) => void,
): void {
	const channel = farmChannelFor(owner);
	if (!channel) {
		cb?.({ ok: false, error: "not visiting farm" });
		return;
	}
	channel
		.push("troughAction", { action })
		.receive("ok", (payload: unknown) => {
			const { items } = (payload ?? {}) as { items?: Record<string, number> };
			applyDurableItems(items);
			cb?.({ ok: true });
		})
		.receive("error", (payload: unknown) =>
			cb?.({ ok: false, error: reasonOf(payload) ?? "Trough action failed" }),
		)
		.receive("timeout", () => cb?.({ ok: false, error: "Timed out" }));
}

/** Clears the persisted animal runaway notice after the owner reads it. */
export function emitDismissRunawayNotice(
	owner: string,
	cb?: (res: TroughAck) => void,
): void {
	const channel = farmChannelFor(owner);
	if (!channel) {
		cb?.({ ok: false, error: "not visiting farm" });
		return;
	}
	channel
		.push("dismissRunawayNotice", {})
		.receive("ok", () => cb?.({ ok: true }))
		.receive("error", (payload: unknown) =>
			cb?.({ ok: false, error: reasonOf(payload) ?? "Could not dismiss notice" }),
		)
		.receive("timeout", () => cb?.({ ok: false, error: "Timed out" }));
}
