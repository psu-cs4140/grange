import type { ActiveFarm } from "../../shared/types";
import {
	isMovablePropAsset,
	type MapProp,
	type MovablePropKey,
	props,
	propTemplate,
	STARTER_CARRIED_PROPS,
} from "./mapData";

export interface PlacedFarmProp extends MapProp {
	index: number;
}
type Override = ActiveFarm["prop_overrides"][number];

/** A prop that is carried, stored in the barn, or sold is not on the map. */
const hidden = (change: Override): boolean =>
	change.carried || change.stored || change.sold;

/** Apply per-farm overrides to the shared starter layout; the train stays fixed. */
export function placedFarmProps(
	overrides: Override[],
	hasTrain = true,
): PlacedFarmProp[] {
	const byIndex = new Map(overrides.map((change) => [change.index, change]));
	const starter = props.flatMap((original, index) => {
		if (original.asset === "starter-train" && !hasTrain) return [];
		const change = byIndex.get(index);
		if (STARTER_CARRIED_PROPS.has(index)) {
			if (!change || change.asset !== original.asset || change.carried)
				return [];
			return [{ ...original, x: change.x, y: change.y, index }];
		}
		if (
			!change ||
			original.asset === "starter-train" ||
			change.asset !== original.asset
		)
			return [{ ...original, index }];
		if (hidden(change)) return [];
		return [{ ...original, x: change.x, y: change.y, index }];
	});
	const purchased = overrides.flatMap((change) => {
		if (hidden(change) || props[change.index]) return [];
		const template = propTemplate(change.asset as MovablePropKey);
		if (!template) return [];
		return [{ ...template, x: change.x, y: change.y, index: change.index }];
	});
	return [...starter, ...purchased];
}

export function movablePropAt(index: number): MovablePropKey | null {
	const asset = props[index]?.asset;
	return asset && isMovablePropAsset(asset) ? asset : null;
}
