import type { ItemDef } from "./items";

export type TroughRelatedItemId =
	| "feeding-trough"
	| "water-trough"
	| "empty-bucket"
	| "water-bucket"
	| "animal-feed";

export const TROUGH_ITEM_DEFS: Record<TroughRelatedItemId, ItemDef> = {
	"feeding-trough": {
		id: "feeding-trough",
		name: "Feeding Trough",
		kind: "building",
		maxStack: 99,
		icon: "/assets/farm/objects/feeding-trough.webp",
		description: "Holds animal feed for up to 3 animals a day.",
	},
	"water-trough": {
		id: "water-trough",
		name: "Water Trough",
		kind: "building",
		maxStack: 99,
		icon: "/assets/farm/objects/water-trough.webp",
		description: "Holds water buckets for up to 3 animals a day.",
	},
	"empty-bucket": {
		id: "empty-bucket",
		name: "Empty Bucket",
		kind: "tool",
		maxStack: 99,
		icon: "/assets/farm/objects/empty-bucket.webp",
		description: "Press E near the river to fill with water.",
	},
	"water-bucket": {
		id: "water-bucket",
		name: "Bucket of Water",
		kind: "tool",
		maxStack: 99,
		icon: "/assets/farm/objects/water-bucket.webp",
		description: "Add to a water trough for your animals.",
	},
	"animal-feed": {
		id: "animal-feed",
		name: "Animal Feed",
		kind: "tool",
		maxStack: 99,
		icon: "/assets/farm/objects/animal-feed.webp",
		description: "Add to a feeding trough for your animals.",
	},
};
