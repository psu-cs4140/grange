import { useState } from "react";
import { depositTarget } from "../../shared/train";
import { emitTrainAction } from "../socket";
import { useGameStore } from "../store";
import {
	freeSpaceFor,
	type SlotRef,
	useInventoryStore,
} from "./inventoryStore";
import { getItemDef, type ItemId } from "./items";
import { isAnimalId, useLeadStore } from "../world/leadStore";
import type { AnimalId } from "../world/livestockData";

export interface TrainCargoControls {
	message: string | null;
	/** Loads the stack in one player inventory slot into the first cart with room. */
	depositFrom: (ref: SlotRef) => void;
	/** Loads one animal from the player's lead into the first cart with room. */
	loadAnimal: (animal: AnimalId) => void;
	/** Unloads as much of a cart's item as the inventory or lead can hold. */
	withdraw: (cartIndex: number, item: ItemId) => void;
}

/**
 * Load/unload actions for the train cargo window. The server owns the cargo, so
 * each move is optimistic locally and reconciled against the `farmUpdate`
 * broadcast; a rejected move restores the player inventory. Mirrors
 * `useBarnStorage`. Livestock rides cargo as an item id but is tracked on the
 * lead while it is not loaded.
 */
export function useTrainCargo(owner: string): TrainCargoControls {
	const train = useGameStore((s) => s.activeFarm?.train);
	const [message, setMessage] = useState<string | null>(null);

	function depositFrom(ref: SlotRef) {
		const state = useInventoryStore.getState();
		const slot = state[ref.area][ref.index];
		if (!slot?.itemId || slot.count <= 0) return;
		const item = slot.itemId;
		const target = depositTarget(train?.carts ?? [], item);
		if (!target || target.room <= 0) {
			setMessage("The train is full.");
			return;
		}
		const amount = Math.min(slot.count, target.room);
		state.removeAt(ref, amount);
		emitTrainAction(owner, { kind: "deposit", item, count: amount }, (res) => {
			if (!res.ok) {
				useInventoryStore.getState().addItem(item, amount);
				setMessage(res.error ?? "Could not load the cargo.");
				return;
			}
			setMessage(`Loaded ${amount} × ${getItemDef(item).name}.`);
		});
	}

	function loadAnimal(animal: AnimalId) {
		if (!useLeadStore.getState().animals.includes(animal)) return;
		const target = depositTarget(train?.carts ?? [], animal);
		if (!target || target.room <= 0) {
			setMessage("The train is full.");
			return;
		}
		emitTrainAction(owner, { kind: "deposit", item: animal, count: 1 }, (res) => {
			if (!res.ok) {
				setMessage(res.error ?? "Could not load the animal.");
				return;
			}
			useLeadStore.getState().detach(animal);
			setMessage(`Loaded your ${animal} into cart ${target.cart.index}.`);
		});
	}

	function withdraw(cartIndex: number, item: ItemId) {
		const cart = train?.carts.find(
			(candidate) => candidate.index === cartIndex,
		);
		const stored = cart?.cargo[item] ?? 0;
		if (stored <= 0) return;

		if (isAnimalId(item)) {
			if (useLeadStore.getState().full()) {
				setMessage("Your lead is full. Release or load one first.");
				return;
			}
			emitTrainAction(
				owner,
				{ kind: "withdraw", item, count: 1, cart: cartIndex },
				(res) => {
					if (!res.ok) {
						setMessage(res.error ?? "Could not unload the cargo.");
						return;
					}
					useLeadStore.getState().attach(item);
					setMessage(`Your ${item} is following you now.`);
				},
			);
			return;
		}

		const room = freeSpaceFor(useInventoryStore.getState(), item);
		if (room <= 0) {
			setMessage("Your inventory is full.");
			return;
		}
		const amount = Math.min(stored, room);
		emitTrainAction(
			owner,
			{ kind: "withdraw", item, count: amount, cart: cartIndex },
			(res) => {
				if (!res.ok) {
					setMessage(res.error ?? "Could not unload the cargo.");
					return;
				}
				useInventoryStore.getState().addItem(item, amount);
				setMessage(`Unloaded ${amount} × ${getItemDef(item).name}.`);
			},
		);
	}

	return { message, depositFrom, loadAnimal, withdraw };
}