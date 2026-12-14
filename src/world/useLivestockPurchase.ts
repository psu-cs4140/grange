import { useState } from "react";
import { useGameStore } from "../store";
import { economy } from "./EconomyManager";
import { livestockPens, type AnimalId } from "./livestockData";

/** Keeps the HTTP purchase and farm-count update out of the scene renderer. */
export function useLivestockPurchase(isOwner: boolean, username: string) {
	const [selected, select] = useState<AnimalId | null>(null);
	const [message, setMessage] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const pen = livestockPens.find((candidate) => candidate.id === selected);

	async function buy() {
		if (!pen || busy || !isOwner) return;
		setBusy(true);
		setMessage(null);
		try {
			const response = await fetch("/api/livestock/buy", {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ animal: pen.id }),
			});
			const result = (await response.json()) as {
				ok: boolean;
				balance?: number;
				owned?: number;
				error?: string;
			};
			if (
				!response.ok ||
				!result.ok ||
				result.balance === undefined ||
				result.owned === undefined
			) {
				setMessage(result.error ?? "Purchase failed.");
				return;
			}
			economy.setBalance(result.balance);
			const current = useGameStore.getState().activeFarm;
			if (current && current.owner === username)
				useGameStore.getState().setActiveFarm({
					...current,
					animals: { ...current.animals, [pen.id]: result.owned },
				});
			setMessage(
				`${pen.name} purchased! Close this, then press E at its pen to lead it to the train.`,
			);
		} catch {
			setMessage("Could not reach the livestock market server.");
		} finally {
			setBusy(false);
		}
	}

	return { pen, select, message, setMessage, busy, buy };
}
