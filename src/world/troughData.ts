import type { ActiveFarm, FarmTrough } from "../../shared/types";
import { emitFarmAction } from "../socket";
import { useGameStore } from "../store";
import type { BlockRegistry } from "./blocking";
import { ownsFarmTile } from "./mapData";
import { image } from "./resources";

export type TroughItemId = "feeding-trough" | "water-trough";

export const feedingTroughImage = image("farm/objects/feeding-trough.webp");
export const waterTroughImage = image("farm/objects/water-trough.webp");
export const troughResources = [feedingTroughImage, waterTroughImage];

export function isTroughItem(item: string | null): item is TroughItemId {
	return item === "feeding-trough" || item === "water-trough";
}

export function troughKindForItem(item: TroughItemId): "feeding" | "water" {
	return item === "feeding-trough" ? "feeding" : "water";
}

export function troughAt(
	farm: ActiveFarm | null | undefined,
	x: number,
	y: number,
): FarmTrough | null {
	return (farm?.troughs ?? []).find((t) => t.x === x && t.y === y) ?? null;
}

export function troughPlacementReason(
	farm: ActiveFarm,
	item: TroughItemId,
	x: number,
	y: number,
	blocks: BlockRegistry,
): string | null {
	const kind = troughKindForItem(item);
	const count =
		kind === "feeding"
			? (farm.feeding_trough_count ?? 0)
			: (farm.water_trough_count ?? 0);
	if (count <= 0)
		return `No ${kind === "feeding" ? "feeding" : "water"} troughs in inventory.`;
	if (!ownsFarmTile(x, y, farm.land_level ?? 0))
		return "Buy this land from the mayor first.";
	if (blocks.isBlocked(x, y)) return "Something is in the way.";
	if ((farm.tiles ?? []).some((t) => t.x === x && t.y === y))
		return "Cannot place a trough on tilled soil.";
	if ((farm.placed_animals ?? []).some((a) => a.x === x && a.y === y))
		return "An animal is standing there.";
	if (troughAt(farm, x, y)) return "A trough is already here.";
	return null;
}

export function placeTrough(
	owner: string,
	item: TroughItemId,
	x: number,
	y: number,
	blocks: BlockRegistry,
	report: (message: string) => void,
): void {
	const farm = useGameStore.getState().activeFarm;
	if (!farm) return;
	const reason = troughPlacementReason(farm, item, x, y, blocks);
	if (reason) {
		report(reason);
		return;
	}
	const kind = troughKindForItem(item);
	emitFarmAction(owner, { kind: "place_trough", trough_kind: kind, x, y }, (res) => {
		if (!res.ok) report(res.error ?? "Could not place trough.");
		else report(`Placed ${kind === "feeding" ? "feeding" : "water"} trough.`);
	});
}

export function removeTrough(
	owner: string,
	x: number,
	y: number,
	report: (message: string) => void,
): void {
	emitFarmAction(owner, { kind: "remove_trough", x, y }, (res) => {
		if (!res.ok) report(res.error ?? "Could not pick up trough.");
		else report("Picked up trough into inventory.");
	});
}
