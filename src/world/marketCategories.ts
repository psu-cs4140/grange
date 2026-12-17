import { BREW_ITEM_IDS } from "../inventory/brewItems";
import { FISH_ORDER, ROD_ORDER } from "./fishingData";
import { livestockProductIds } from "./livestockProducts";
import type { MarketCategoryId, MarketItemId } from "./marketData";

export interface MarketCategory {
	id: MarketCategoryId;
	label: string;
	description: string;
	/** Items sold here; empty squares fill the rest of the grid. */
	items: MarketItemId[];
	/** Total cells drawn in the grid. */
	slots: number;
}

export const MARKET_CATEGORIES: Record<MarketCategoryId, MarketCategory> = {
	seeds: {
		id: "seeds",
		label: "Seeds",
		description: "Buy seeds to plant on your farm.",
		items: ["wheat-seed", "lettuce-seed", "tomato-seed"],
		slots: 8,
	},
	materials: {
		id: "materials",
		label: "Materials",
		description: "Building supplies for real-estate projects.",
		items: ["wood-plank", "stone", "nails"],
		slots: 8,
	},
	train: {
		id: "train",
		label: "Train",
		description: "Upgrade your engine and cargo carts.",
		items: ["train-engine", "train-cart", "train-cart-upgrade"],
		slots: 6,
	},
	sell: {
		id: "sell",
		label: "Sell",
		description: "Sell crops from your barn.",
		items: [
			"wheat",
			"lettuce",
			"tomato",
			"midas_wheat",
			"frost_lettuce",
			"sunburst_tomato",
		],
		slots: 12,
	},
	drinks: {
		id: "drinks",
		label: "Drinks",
		description: "Sell the beer and juices brewed at your brewery.",
		items: [...BREW_ITEM_IDS],
		slots: 8,
	},
	"animal-products": {
		id: "animal-products",
		label: "Animal Products",
		description: "Sell products from your livestock and butcher orders.",
		items: livestockProductIds,
		slots: 8,
	},
	fish: {
		id: "fish",
		label: "Fish",
		description: "Sell your catch for grangecoin.",
		items: [...FISH_ORDER],
		slots: 12,
	},
	rods: {
		id: "rods",
		label: "Rods",
		description: "Upgrade your rod for better luck at the water.",
		items: [...ROD_ORDER],
		slots: 8,
	},
	supplies: {
		id: "supplies",
		label: "Automation",
		description: "Buy equipment to automate your fields and care for animals.",
		items: [
			"sprinkler",
			"feeding-trough",
			"water-trough",
			"empty-bucket",
			"animal-feed",
		],
		slots: 8,
	},
	equipment: {
		id: "equipment",
		label: "Tools",
		description: "Tools for working the fields.",
		items: ["hoe", "watering-can", "scythe", "shovel"],
		slots: 8,
	},
	build: {
		id: "build",
		label: "Building",
		description: "Fencing and gates for your farm.",
		items: ["fence", "gate"],
		slots: 8,
	},
	decor: {
		id: "decor",
		label: "Decorations",
		description: "Buy decorations, or sell carried pieces back.",
		items: [],
		slots: 12,
	},
};
