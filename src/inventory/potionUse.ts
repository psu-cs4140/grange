import { potionForItem } from "../../shared/potions";
import { setPlayerEffects } from "../effects/playerEffects";
import { useNotificationStore } from "../notifications/notificationStore";
import { useGameStore } from "../store";
import { economy } from "../world/EconomyManager";
import { emitUsePotion } from "../world/potionSocket";
import type { ItemId } from "./items";

function successNotice(
	item: string,
	result: { effects?: { luck: number; speed_percent: number }; grown?: number },
): string {
	const potion = potionForItem(item);
	switch (potion?.effect) {
		case "luck":
			return `Luck Potion: +1 luck (now ${result.effects?.luck ?? 1}).`;
		case "growth":
			return `Growth Potion ripened ${result.grown ?? 1} crop${result.grown === 1 ? "" : "s"}.`;
		case "speed":
			return `Speed Potion: +5% walk speed (now +${result.effects?.speed_percent ?? 5}%).`;
		case "capital":
			return "Capital Gain Potion: +10,000 Grangecoin.";
		default:
			return "Potion consumed.";
	}
}

/**
 * Drinks a brewery potion from the owner's barn. The server consumes the item
 * and applies the effect; the local effects, balance, and farm only change from
 * the ack/broadcast, never optimistically.
 */
export function activatePotion(itemId: ItemId): void {
	const potion = potionForItem(itemId);
	if (!potion) return;

	const push = useNotificationStore.getState().push;
	const farm = useGameStore.getState().activeFarm;
	const username = useGameStore.getState().username;

	if (!farm) {
		push("Visit your farm to drink a potion.", "system");
		return;
	}
	if (farm.owner !== username) {
		push("Only the farm owner can drink potions.", "system");
		return;
	}

	emitUsePotion(farm.owner, itemId, (res) => {
		if (!res.ok) {
			push(res.error ?? "Could not use potion.", "error");
			return;
		}
		if (res.effects) setPlayerEffects(res.effects);
		if (typeof res.balance === "number") economy.setBalance(res.balance);
		if (res.farm) useGameStore.getState().setActiveFarm(res.farm);
		push(successNotice(itemId, res), "system");
	});
}
