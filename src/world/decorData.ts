import { ITEMS, type ItemId } from "../inventory/items";
import { DECOR_PROP_ASSETS, type DecorPropKey } from "./mapData";

/** A decoration offered in the marketplace's Decorations stall. */
export interface DecorListing {
	id: DecorPropKey;
	name: string;
	/** Item art shared with the inventory and hotbar. */
	icon: string;
	/** Grangecoin spent per unit; mirrors Grange.Decor on the server. */
	buy: number;
	/** Grangecoin earned per unit; half the buy price. */
	sell: number;
}

/** Buy prices, kept in sync with `Grange.Decor.@prices`. */
const DECOR_PRICES: Record<DecorPropKey, number> = {
	well: 150,
	bench: 40,
	sign: 30,
	barrel: 35,
	crate: 30,
	"oak-tree": 80,
	"pine-tree": 75,
	"apple-tree": 90,
	daisies: 15,
	marigolds: 15,
	"blue-flowers": 20,
};

export const DECOR_LISTINGS: DecorListing[] = DECOR_PROP_ASSETS.map((id) => {
	const buy = DECOR_PRICES[id];
	const def = ITEMS[id as ItemId];
	return {
		id,
		name: def.name,
		icon: def.icon,
		buy,
		sell: Math.floor(buy / 2),
	};
});
