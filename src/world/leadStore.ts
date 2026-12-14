import { create } from "zustand";
import type { AnimalId } from "./livestockData";

/**
 * The animals a player is currently leading.
 *
 * Leads are free: attaching one never costs anything. Livestock no longer shows
 * up in the inventory grid, so a led animal is the only way to move owned stock
 * to the train. The server stays authoritative for the counts (`farms.animals`
 * and the train cargo); this store only tracks which animals are following the
 * player and persists them per tab so a scene hop keeps the herd together.
 */

/** A small herd follows the player in a single line. */
export const LEAD_MAX = 4;

const ANIMALS: readonly AnimalId[] = ["cow", "hen", "sheep", "pig"];

export const isAnimalId = (value: unknown): value is AnimalId =>
	typeof value === "string" && ANIMALS.some((animal) => animal === value);

/** Appends one animal; returns the same array when it is full or invalid. */
export function addLeadAnimal(
	animals: AnimalId[],
	animal: AnimalId,
	max: number = LEAD_MAX,
): AnimalId[] {
	if (!isAnimalId(animal) || animals.length >= max) return animals;
	return [...animals, animal];
}

/** Removes the first instance of `animal`; returns the same array when absent. */
export function removeLeadAnimal(
	animals: AnimalId[],
	animal: AnimalId,
): AnimalId[] {
	const index = animals.indexOf(animal);
	if (index < 0) return animals;
	return [...animals.slice(0, index), ...animals.slice(index + 1)];
}

/** Keeps only valid, capped animal ids from persisted state. */
export function normalizeLead(value: unknown, max: number = LEAD_MAX): AnimalId[] {
	if (!Array.isArray(value)) return [];
	const valid = value.filter(isAnimalId);
	return valid.slice(0, max);
}

export function leadStorageKey(username: string): string {
	return `grange:lead:${username}`;
}

function storage(): Storage | null {
	return typeof sessionStorage === "undefined" ? null : sessionStorage;
}

function loadLead(username: string): AnimalId[] {
	if (!username) return [];
	try {
		const raw = storage()?.getItem(leadStorageKey(username));
		return normalizeLead(raw ? JSON.parse(raw) : null);
	} catch {
		return [];
	}
}

function saveLead(username: string, animals: readonly AnimalId[]): void {
	if (!username) return;
	try {
		storage()?.setItem(leadStorageKey(username), JSON.stringify(animals));
	} catch {
		// A full or blocked session storage must not break the lead.
	}
}

interface LeadState {
	username: string;
	animals: AnimalId[];
	/** Loads the persisted herd for `username` (no-op for the current one). */
	syncFor: (username: string) => void;
	/** Attaches one animal. Returns false when the lead is already full. */
	attach: (animal: AnimalId) => boolean;
	/** Detaches one animal. Returns false when it is not on the lead. */
	detach: (animal: AnimalId) => boolean;
	clear: () => void;
	count: (animal: AnimalId) => number;
	full: () => boolean;
}

export const useLeadStore = create<LeadState>((set, get) => ({
	username: "",
	animals: [],

	syncFor: (username) => {
		if (get().username === username) return;
		set({ username, animals: loadLead(username) });
	},

	attach: (animal) => {
		const next = addLeadAnimal(get().animals, animal);
		if (next === get().animals) return false;
		set({ animals: next });
		saveLead(get().username, next);
		return true;
	},

	detach: (animal) => {
		const next = removeLeadAnimal(get().animals, animal);
		if (next === get().animals) return false;
		set({ animals: next });
		saveLead(get().username, next);
		return true;
	},

	clear: () => {
		set({ animals: [] });
		saveLead(get().username, []);
	},

	count: (animal) => get().animals.filter((entry) => entry === animal).length,
	full: () => get().animals.length >= LEAD_MAX,
}));