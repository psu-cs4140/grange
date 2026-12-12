import { create } from "zustand";
import type { SlotRef } from "./inventoryStore";

interface SplitState {
	/** The stack the player asked to split, or null while the dialog is shut. */
	source: SlotRef | null;
	/** Viewport coordinates captured from the click that opened the dialog. */
	anchor: { x: number; y: number };
	openSplit: (source: SlotRef, anchor: { x: number; y: number }) => void;
	closeSplit: () => void;
}

/** UI state for the "split stack" dialog, kept apart from inventory data. */
export const useSplitStore = create<SplitState>((set) => ({
	source: null,
	anchor: { x: 0, y: 0 },
	openSplit: (source, anchor) => set({ source, anchor }),
	closeSplit: () => set({ source: null }),
}));
