import { POTIONS, POTION_IDS, type PotionItemId } from "../../shared/potions";
import type { ItemDef } from "./items";

export type { PotionItemId } from "../../shared/potions";

/** Brewery potions as inventory items, backed by the shared registry. */
export const POTION_ITEM_DEFS = Object.fromEntries(
	POTION_IDS.map((id) => [
		id,
		{
			id,
			name: POTIONS[id].name,
			kind: "potion",
			maxStack: 99,
			icon: POTIONS[id].icon,
			description: POTIONS[id].description,
		},
	]),
) as Record<PotionItemId, ItemDef>;
