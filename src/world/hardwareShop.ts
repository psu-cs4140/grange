import type { TrainUpgradeId } from "../../shared/train";
import type { ActiveFarm } from "../../shared/types";
import { useInventoryStore } from "../inventory/inventoryStore";
import type { ItemId } from "../inventory/items";
import { useGameStore } from "../store";
import { economy } from "./EconomyManager";
import { MARKET_ITEMS, type MarketItemId } from "./marketData";

/** Purchases hardware stock, materials, or player items from the server. */
export async function purchaseHardwareItem(
	id: ItemId,
	quantity: number,
	isMaterial: boolean,
	isPlayerItem: boolean,
	farmField: keyof ActiveFarm | undefined,
): Promise<string> {
	const item = MARKET_ITEMS[id as MarketItemId];
	try {
		const res = await fetch("/api/hardware/buy", {
			method: "POST",
			credentials: "same-origin",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ item: id, quantity }),
		});
		const data = (await res.json()) as {
			ok: boolean;
			error?: string;
			balance?: number;
			count?: number;
		};
		if (!res.ok || !data.ok || data.balance === undefined) {
			return data.error ?? "Purchase failed.";
		}
		economy.setBalance(data.balance);
		if (data.count !== undefined) {
			useInventoryStore.getState().setItemCount(id, data.count);
			const state = useGameStore.getState();
			if (!isMaterial && !isPlayerItem && state.activeFarm && farmField) {
				state.setActiveFarm({ ...state.activeFarm, [farmField]: data.count });
			}
		}
		return `Bought ${quantity} ${item.name}${quantity > 1 ? "s" : ""} for $${item.price * quantity}.`;
	} catch {
		return "Could not reach the hardware store.";
	}
}

/** Purchases a train engine, cart, or cart capacity upgrade from the server. */
export async function purchaseTrainUpgrade(id: TrainUpgradeId): Promise<string> {
	const item = MARKET_ITEMS[id];
	try {
		const res = await fetch("/api/train/buy", {
			method: "POST",
			credentials: "same-origin",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ item: id }),
		});
		const data = (await res.json()) as {
			ok: boolean;
			error?: string;
			balance?: number;
		};
		if (!res.ok || !data.ok || data.balance === undefined) {
			return data.error ?? "Purchase failed.";
		}
		economy.setBalance(data.balance);
		return `Bought the ${item.name}.`;
	} catch {
		return "Could not reach the train depot.";
	}
}
