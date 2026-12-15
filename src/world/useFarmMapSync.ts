import { type MutableRefObject, useEffect } from "react";
import type { ActiveFarm } from "../../shared/types";
import type { FarmToolId } from "../../shared/farm";
import { useInventoryPersistence } from "../inventory/useInventoryPersistence";
import { subscribeEmotes } from "./emoteClient";
import type { FarmMapScene } from "./FarmMapScene";
import { useLeadStore } from "./leadStore";
import { useBarnReconcile } from "./useBarnReconcile";
import {
	useFarmItemNotices,
	useFarmObjectInventory,
} from "./useFarmObjectInventory";

interface FarmMapSyncOptions {
	sceneRef: MutableRefObject<FarmMapScene | null>;
	heldTool: FarmToolId | null;
	heldItem: string | null;
	selectedHotbar: number;
	farm: ActiveFarm | null;
	isOwner: boolean;
	inventoryHydrated: boolean;
	username: string;
	setEmotes: (emotes: string[]) => void;
}

/** Keeps the scene's held tool, inventory, barn, lead herd, and emote state in sync. */
export function useFarmMapSync({
	sceneRef,
	heldTool,
	heldItem,
	selectedHotbar,
	farm,
	isOwner,
	inventoryHydrated,
	username,
	setEmotes,
}: FarmMapSyncOptions): void {
	useEffect(() => {
		sceneRef.current?.setHeldTool(heldTool);
	}, [sceneRef, heldTool]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: fires on slot change by design
	useEffect(() => {
		sceneRef.current?.noteHotbarSwap();
	}, [sceneRef, selectedHotbar]);

	useFarmItemNotices(heldItem);
	useFarmObjectInventory(farm, isOwner);

	useEffect(() => {
		useLeadStore.getState().syncFor(username);
	}, [username]);

	useBarnReconcile(farm?.barn ?? null, isOwner);
	useInventoryPersistence(inventoryHydrated, username);

	useEffect(() => subscribeEmotes(setEmotes), [setEmotes]);
}
