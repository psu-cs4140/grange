import { create } from "zustand";

interface MazeChestState {
	open: boolean;
	claimed: boolean;
	onClose: (() => void) | null;
	openChest: (onClose: () => void) => void;
	closeChest: () => void;
	markClaimed: () => void;
	resetClaimed: () => void;
}

export const useMazeChestStore = create<MazeChestState>((set, get) => ({
	open: false,
	claimed: false,
	onClose: null,
	openChest: (onClose) => set({ open: true, onClose }),
	closeChest: () => {
		const cb = get().onClose;
		set({ open: false, onClose: null });
		cb?.();
	},
	markClaimed: () => set({ claimed: true }),
	resetClaimed: () => set({ claimed: false }),
}));
