import { useState } from "react";
import { countItem, useInventoryStore } from "../inventory/inventoryStore";
import type { ItemId } from "../inventory/items";
import { DECOR_LISTINGS, type DecorListing } from "./decorData";
import { economy } from "./EconomyManager";

interface DecorResponse {
	ok: boolean;
	error?: string;
	balance?: number;
	count?: number;
	prop_inventory?: Record<string, number>;
}

/**
 * Buy/sell controls for the Decorations stall. The server owns the prices and
 * the carried `farm_props` count; the response's `prop_inventory` is applied to
 * the hotbar so a purchase or sale shows up immediately.
 */
export function useDecorStall() {
	const grid = useInventoryStore((s) => s.grid);
	const hotbar = useInventoryStore((s) => s.hotbar);
	const [message, setMessage] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const inventory = { grid, hotbar };

	const owned = (id: ItemId): number => countItem(inventory, id);

	async function trade(kind: "buy" | "sell", listing: DecorListing) {
		if (busy) return;
		setBusy(true);
		setMessage(null);
		try {
			const res = await fetch(`/api/decor/${kind}`, {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ item: listing.id, quantity: 1 }),
			});
			const data = (await res.json()) as DecorResponse;
			if (!res.ok || !data.ok || data.balance === undefined) {
				setMessage(
					data.error ?? (kind === "buy" ? "Purchase failed." : "Sale failed."),
				);
				return;
			}
			economy.setBalance(data.balance);
			const count = data.prop_inventory?.[listing.id];
			if (typeof count === "number") {
				useInventoryStore.getState().setItemCount(listing.id, count);
			}
			setMessage(
				kind === "buy"
					? `Bought 1 ${listing.name} for $${listing.buy}.`
					: `Sold 1 ${listing.name} for $${listing.sell}.`,
			);
		} catch {
			setMessage("Could not reach the market.");
		} finally {
			setBusy(false);
		}
	}

	return {
		message,
		busy,
		owned,
		listings: DECOR_LISTINGS,
		buy: (listing: DecorListing) => void trade("buy", listing),
		sell: (listing: DecorListing) => void trade("sell", listing),
	};
}
