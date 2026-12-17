import { BREW_ITEM_IDS, type BrewItemId } from "../inventory/brewItems";
import { ITEMS } from "../inventory/items";
import type { MarketItem } from "./marketData";

/** What one finished brewery drink sells for at the produce market. */
const DRINK_PRICES: Record<BrewItemId, number> = {
	beer: 100,
	tomato_juice: 250,
	lettuce_juice: 200,
};

const DRINK_EMOJI: Record<BrewItemId, string> = {
	beer: "🍺",
	tomato_juice: "🍅",
	lettuce_juice: "🥬",
};

function drinkItem(id: BrewItemId): MarketItem {
	const def = ITEMS[id];
	const price = DRINK_PRICES[id];
	return {
		id,
		name: def.name,
		emoji: DRINK_EMOJI[id],
		icon: def.icon,
		kind: "sell",
		price,
		quantity: 1,
		blurb: `$${price} each`,
	};
}

/** The Drinks category's sell listings, keyed by brewery output id. */
export const DRINK_MARKET_ITEMS = Object.fromEntries(
	BREW_ITEM_IDS.map((id) => [id, drinkItem(id)]),
) as Record<BrewItemId, MarketItem>;
