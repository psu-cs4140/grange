import { useCallback, useState } from "react";
import { useGameStore } from "../store";
import { emitDismissRunawayNotice, emitTroughAction } from "./troughSocket";

export function useTroughs(
	owner: string | undefined,
	onCloseSceneResume: () => void,
) {
	const farm = useGameStore((s) => s.activeFarm);
	const [openTroughId, setOpenTroughId] = useState<number | null>(null);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState<string | null>(null);

	const activeTrough =
		openTroughId !== null
			? (farm?.troughs?.find((t) => t.id === openTroughId) ?? null)
			: null;

	const openTrough = useCallback((id: number) => {
		setMessage(null);
		setOpenTroughId(id);
	}, []);

	const closeTrough = useCallback(() => {
		setOpenTroughId(null);
		setMessage(null);
		onCloseSceneResume();
	}, [onCloseSceneResume]);

	const addStock = useCallback(
		(troughId: number, count: number) => {
			if (!owner || busy) return;
			setBusy(true);
			setMessage(null);
			emitTroughAction(owner, { kind: "add_stock", trough_id: troughId, count }, (res) => {
				setBusy(false);
				if (!res.ok) setMessage(res.error ?? "Could not add to trough.");
			});
		},
		[owner, busy],
	);

	const collectBuckets = useCallback(
		(troughId: number) => {
			if (!owner || busy) return;
			setBusy(true);
			setMessage(null);
			emitTroughAction(owner, { kind: "collect_buckets", trough_id: troughId }, (res) => {
				setBusy(false);
				if (!res.ok) setMessage(res.error ?? "Could not collect buckets.");
			});
		},
		[owner, busy],
	);

	const dismissRunaway = useCallback(() => {
		if (!owner || busy) return;
		setBusy(true);
		emitDismissRunawayNotice(owner, () => {
			setBusy(false);
		});
	}, [owner, busy]);

	return {
		activeTrough,
		busy,
		message,
		openTrough,
		closeTrough,
		addStock,
		collectBuckets,
		dismissRunaway,
	};
}
