import { useEffect, useState } from "react";
import { useInventoryStore } from "../inventory/inventoryStore";
import { useGameStore } from "../store";
import { STARTER_ROD } from "./fishingData";
import { useMazeChestStore } from "./mazeChestStore";

/** Reward modal opened when interacting with the treasure chest at the end of the corn maze. */
export function MazeChestModal() {
	const open = useMazeChestStore((s) => s.open);
	const claimed = useMazeChestStore((s) => s.claimed);
	const closeChest = useMazeChestStore((s) => s.closeChest);
	const markClaimed = useMazeChestStore((s) => s.markClaimed);
	const user = useGameStore((s) => s.user);
	const setUser = useGameStore((s) => s.setUser);
	const [busy, setBusy] = useState(false);
	const [notice, setNotice] = useState<string | null>(null);

	const alreadyClaimed = claimed || Boolean(user?.mazeChestClaimed);

	useEffect(() => {
		if (!open) {
			setNotice(null);
			setBusy(false);
			return;
		}
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") closeChest();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [open, closeChest]);

	if (!open) return null;

	async function claimRod() {
		if (alreadyClaimed || busy) return;
		const inv = useInventoryStore.getState();
		const hasOpenSlot =
			inv.hotbar.some((slot) => !slot.itemId) ||
			inv.grid.some((slot) => !slot.itemId);
		if (!hasOpenSlot) {
			setNotice(
				"Your hotbar and inventory are full! Make some room and come back to get it.",
			);
			return;
		}
		setBusy(true);
		setNotice(null);
		try {
			const res = await fetch("/api/inventory/claim-maze-chest", {
				method: "POST",
				credentials: "include",
			});
			const data = (await res.json().catch(() => ({}))) as {
				ok?: boolean;
				error?: string;
			};
			if (res.status === 409) {
				markClaimed();
				if (user) setUser({ ...user, mazeChestClaimed: true });
				setNotice("You already claimed the fishing pole.");
				return;
			}
			if (!res.ok || !data.ok) {
				setNotice(data.error ?? "Could not claim fishing pole.");
				return;
			}
			useInventoryStore.getState().addItem(STARTER_ROD, 1);
			markClaimed();
			if (user) setUser({ ...user, mazeChestClaimed: true });
			setNotice("The Bamboo Fishing Rod was added to your inventory!");
		} catch {
			setNotice("Could not reach the server. Please try again.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<div
			data-testid="maze-chest-modal"
			role="dialog"
			aria-modal="true"
			aria-label="Maze Treasure Chest"
			className="pause-backdrop"
		>
			<div className="pause-panel">
				<h2 className="pause-title">Treasure Chest</h2>
				<img
					src="/assets/farm/objects/treasure-chest.webp"
					alt="Treasure Chest"
					width={64}
					height={64}
					style={{ margin: "0 auto 0.75rem", imageRendering: "pixelated" }}
				/>
				<p className="pause-user">
					{alreadyClaimed
						? "You already claimed the fishing pole from this chest."
						: "Congratulations! You solved the corn maze and unlocked the Bamboo Fishing Rod!"}
				</p>

				<nav className="pause-actions">
					{!alreadyClaimed && (
						<button
							type="button"
							data-testid="maze-chest-claim"
							className="pause-button pause-button-primary"
							disabled={busy}
							onClick={claimRod}
						>
							{busy ? "Claiming..." : "Claim Fishing Pole"}
						</button>
					)}
					<button
						type="button"
						data-testid="maze-chest-close"
						className="pause-button"
						onClick={closeChest}
					>
						Close
					</button>
				</nav>

				{notice && (
					<p className="pause-note" data-testid="maze-chest-notice">
						{notice}
					</p>
				)}
				<p className="pause-hint">[Esc] Close</p>
			</div>
		</div>
	);
}
