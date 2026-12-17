import { CROPS, type CropId } from "../../shared/crops";
import type { TrainUpgradeId } from "../../shared/train";
import type { BrewItemId } from "../inventory/brewItems";
import { ITEMS, type ItemId } from "../inventory/items";
import { DRINK_MARKET_ITEMS } from "./drinkMarketData";
import {
	FISH,
	FISH_ORDER,
	type FishId,
	ROD_ORDER,
	RODS,
	type RodId,
} from "./fishingData";
import { TRAIN_MARKET_ITEMS } from "./trainDepotData";

import { livestockProductIds, livestockProducts, type LivestockProductId } from "./livestockProducts";

/** The market stalls placed in the marketplace. */
export type MarketId = "seed" | "produce" | "hardware" | "train-depot" | "butcher";

/** A buy/sell tab shown inside a market window. */
export type MarketCategoryId =
	| "seeds"
	| "train"
	| "animal-products"
	| "sell"
	| "drinks"
	| "fish"
	| "rods"
	| "supplies"
	| "equipment"
	| "build"
	| "materials"
	| "decor";

/**
 * A good that can be traded at a market. Produce ids double as crop ids, and
 * fish/rod ids double as their fishing ids.
 */
export type MarketItemId =
	| "tomato-seed"
	| "wheat-seed"
	| "lettuce-seed"
	| "tomato"
	| "wheat"
	| "lettuce"
	| "midas_wheat"
	| "frost_lettuce"
	| "sunburst_tomato"
	| "sprinkler"
	| "feeding-trough"
	| "water-trough"
	| "empty-bucket"
	| "animal-feed"
	| "hoe"
	| "watering-can"
	| "scythe"
	| "shovel"
	| "fence"
	| "gate"
	| "wood-plank"
	| "stone"
	| "nails"
	| LivestockProductId
	| FishId
	| RodId
	| BrewItemId
	| TrainUpgradeId;

export interface MarketItem {
	id: MarketItemId;
	name: string;
	emoji: string;
	/** Item art path; when set the shop shows it instead of the emoji. */
	icon?: string;
	/** "buy" spends grangecoin, "sell" earns it. */
	kind: "buy" | "sell";
	/** Grangecoin spent or earned per unit. */
	price: number;
	/** Units granted or taken per transaction. */
	quantity: number;
	blurb: string;
}

function seedItem(id: MarketItemId, crop: CropId, emoji: string): MarketItem {
	const { name, seedCost } = CROPS[crop];
	return {
		id,
		name: `${name} Seeds`,
		emoji,
		kind: "buy",
		price: seedCost,
		quantity: 1,
		blurb: `$${seedCost} each`,
	};
}

function produceItem(
	id: MarketItemId,
	crop: CropId,
	emoji: string,
): MarketItem {
	const { name, sellValue } = CROPS[crop];
	return {
		id,
		name,
		emoji,
		kind: "sell",
		price: sellValue,
		quantity: 1,
		blurb: `$${sellValue} each`,
	};
}

function fishItem(id: FishId): MarketItem {
	const fish = FISH[id];
	return {
		id,
		name: fish.name,
		emoji: fish.emoji,
		kind: "sell",
		price: fish.value,
		quantity: 1,
		blurb: `$${fish.value} each`,
	};
}

function rodItem(id: RodId): MarketItem {
	const rod = RODS[id];
	return {
		id,
		name: rod.name,
		emoji: "🎣",
		kind: "buy",
		price: rod.cost,
		quantity: 1,
		blurb: `$${rod.cost.toLocaleString()} · ${rod.blurb}`,
	};
}

function toolItem(
	id: MarketItemId,
	emoji: string,
	price: number,
	blurb: string,
): MarketItem {
	// Reuse the existing item's name and icon so the shop shows the same art as
	// the inventory and hotbar instead of a stand-in emoji.
	const def = ITEMS[id as ItemId];
	return {
		id,
		name: def.name,
		emoji,
		icon: def.icon,
		kind: "buy",
		price,
		quantity: 1,
		blurb: `$${price} · ${blurb}`,
	};
}

export const MARKET_ITEMS = {
	"tomato-seed": seedItem("tomato-seed", "tomato", "🌱"),
	"wheat-seed": seedItem("wheat-seed", "wheat", "🌱"),
	"lettuce-seed": seedItem("lettuce-seed", "lettuce", "🌱"),
	...Object.fromEntries(livestockProductIds.map((id) => [
		id, { id, ...livestockProducts[id], kind: "sell", quantity: 1, blurb: `$${livestockProducts[id].price} each` },
	])) as Record<LivestockProductId, MarketItem>,
	tomato: produceItem("tomato", "tomato", "🍅"),
	wheat: produceItem("wheat", "wheat", "🌾"),
	lettuce: produceItem("lettuce", "lettuce", "🥬"),
	midas_wheat: produceItem("midas_wheat", "midas_wheat", "🌟"),
	frost_lettuce: produceItem("frost_lettuce", "frost_lettuce", "❄️"),
	sunburst_tomato: produceItem("sunburst_tomato", "sunburst_tomato", "☀️"),
	sprinkler: toolItem("sprinkler", "💧", 75, "Waters the four tiles around it."),
	"feeding-trough": toolItem("feeding-trough", "🌾", 35, "Feeds up to 3 animals per day."),
	"water-trough": toolItem("water-trough", "🪣", 35, "Waters up to 3 animals per day."),
	"empty-bucket": toolItem("empty-bucket", "🪣", 15, "Fill at the river, then add to a water trough."),
	"animal-feed": toolItem("animal-feed", "🌾", 10, "Add to a feeding trough for your animals."),
	hoe: toolItem("hoe", "⛏️", 50, "Till soil for planting."),
	"watering-can": toolItem("watering-can", "🚿", 60, "Water planted crops."),
	scythe: toolItem("scythe", "🌾", 80, "Harvest sturdy crops."),
	shovel: toolItem("shovel", "🧹", 40, "Dig up fences and objects."),
	fence: toolItem("fence", "🪵", 5, "Click grass to place a fence post."),
	gate: toolItem("gate", "🚪", 25, "Click grass to place a gate."),
	...DRINK_MARKET_ITEMS,
	...TRAIN_MARKET_ITEMS,
	"wood-plank": toolItem("wood-plank", "🪵", 20, "Sawn timber for building projects."),
	stone: toolItem("stone", "🪨", 15, "Rough stone for foundations."),
	nails: toolItem("nails", "🔨", 5, "Iron nails for timber work."),
	...Object.fromEntries(FISH_ORDER.map((id) => [id, fishItem(id)])),
	...Object.fromEntries(ROD_ORDER.map((id) => [id, rodItem(id)])),
} as Record<MarketItemId, MarketItem>;

export type { MarketCategory } from "./marketCategories";
export { MARKET_CATEGORIES } from "./marketCategories";

export interface MarketDefinition {
	id: Exclude<MarketId, "butcher">;
	title: string;
	categories: MarketCategoryId[];
	/** Tab selected when the window first opens. */
	defaultCategory: MarketCategoryId;
}

export const MARKETS: Record<Exclude<MarketId, "butcher">, MarketDefinition> = {
	seed: {
		id: "seed",
		title: "Seed Market",
		categories: ["seeds"],
		defaultCategory: "seeds",
	},
	produce: {
		id: "produce",
		title: "Produce Market",
		categories: ["sell", "drinks", "animal-products", "fish"],
		defaultCategory: "sell",
	},
	hardware: {
		id: "hardware",
		title: "Hardware Store",
		categories: [
			"materials",
			"equipment",
			"rods",
			"build",
			"supplies",
			"decor",
		],
		defaultCategory: "materials",
	},
	"train-depot": {
		id: "train-depot",
		title: "Train Depot",
		categories: ["train"],
		defaultCategory: "train",
	},
};

export { clampQuantity, MAX_SEED_STACK, maxSeedPurchase } from "./marketMath";
