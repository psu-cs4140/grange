import { useEffect } from "react";
import type { FarmTrough } from "../../shared/types";
import { countItem, useInventoryStore } from "../inventory/inventoryStore";
import { ITEMS } from "../inventory/items";
import "./trough.css";

interface TroughWindowProps {
	trough: FarmTrough;
	isOwner: boolean;
	busy: boolean;
	message: string | null;
	onAddStock: (troughId: number, count: number) => void;
	onCollectBuckets: (troughId: number) => void;
	onClose: () => void;
}

const MAX_SLOTS = 3;
const EMPTY_SLOT_KEYS = ["slot-1", "slot-2", "slot-3"] as const;

export function TroughWindow({
	trough,
	isOwner,
	busy,
	message,
	onAddStock,
	onCollectBuckets,
	onClose,
}: TroughWindowProps) {
	const grid = useInventoryStore((s) => s.grid);
	const hotbar = useInventoryStore((s) => s.hotbar);
	const itemId = trough.kind === "feeding" ? "animal-feed" : "water-bucket";
	const itemDef = ITEMS[itemId];
	const held = countItem({ grid, hotbar }, itemId);

	useEffect(() => {
		function onKeyDown(event: KeyboardEvent) {
			if (event.repeat || busy) return;
			if (event.code === "Escape" || event.code === "KeyE") {
				event.preventDefault();
				event.stopImmediatePropagation();
				onClose();
			}
		}
		window.addEventListener("keydown", onKeyDown, true);
		return () => window.removeEventListener("keydown", onKeyDown, true);
	}, [busy, onClose]);

	const slots = Array.from({ length: MAX_SLOTS }, (_, index) => {
		return trough.connected_animals[index] ?? null;
	});

	return (
		<div className="market-overlay">
			<div
				className="market-window trough-window"
				role="dialog"
				aria-modal="true"
				aria-label={trough.kind === "feeding" ? "Feeding Trough" : "Water Trough"}
				data-testid="trough-window"
			>
				<header className="market-header">
					<h2 className="market-title">
						{trough.kind === "feeding" ? "FEEDING TROUGH" : "WATER TROUGH"}
					</h2>
					<button
						type="button"
						className="market-close"
						data-testid="trough-close"
						aria-label="Close trough"
						onClick={onClose}
						disabled={busy}
					>
						×
					</button>
				</header>

				<div className="trough-body">
					<section className="trough-section">
						<h3 className="trough-section-title">
							Connected Animals ({trough.connected_animals.length}/{MAX_SLOTS})
						</h3>
						<div className="trough-animals">
							{slots.map((animal, idx) =>
								animal ? (
									<div
										key={animal.id}
										className="trough-animal-slot trough-animal-slot-filled"
										data-testid={`trough-animal-${idx}`}
									>
										<img
											src={`/assets/farm/animals/${animal.species}/idle-01.webp`}
											alt={animal.species}
											className="trough-animal-icon"
										/>
										<span>
											{animal.species[0].toUpperCase() + animal.species.slice(1)} #{animal.id}
										</span>
									</div>
								) : (
									<div key={EMPTY_SLOT_KEYS[idx]} className="trough-animal-slot">
										<span>Empty</span>
									</div>
								),
							)}
						</div>
					</section>

					<section className="trough-section">
						<h3 className="trough-section-title">
							{trough.kind === "feeding" ? "Animal Feed" : "Water Buckets"}
						</h3>
						<div className="trough-stock-row">
							<div className="trough-stock-info">
								<img
									src={itemDef.icon}
									alt={itemDef.name}
									className="trough-item-icon"
								/>
								<div>
									<div className="trough-stock-count" data-testid="trough-stock">
										In trough: {trough.stock}
									</div>
									<div className="trough-stock-sub">
										In inventory: {held}
									</div>
								</div>
							</div>
							<div className="trough-actions">
								<button
									type="button"
									className="trough-btn"
									data-testid="trough-add-one"
									disabled={!isOwner || busy || held < 1}
									onClick={() => onAddStock(trough.id, 1)}
								>
									Add 1
								</button>
								{held > 1 && (
									<button
										type="button"
										className="trough-btn trough-btn-secondary"
										data-testid="trough-add-all"
										disabled={!isOwner || busy}
										onClick={() => onAddStock(trough.id, held)}
									>
										Add All
									</button>
								)}
							</div>
						</div>
					</section>

					{trough.kind === "water" && (
						<section className="trough-section" data-testid="trough-empty-section">
							<h3 className="trough-section-title">Empty Buckets</h3>
							<div className="trough-stock-row">
								<div className="trough-stock-info">
									<img
										src={ITEMS["empty-bucket"].icon}
										alt="Empty Bucket"
										className="trough-item-icon"
									/>
									<div>
										<div
											className="trough-stock-count"
											data-testid="trough-empty-count"
										>
											Returned: {trough.empty_buckets}
										</div>
										<div className="trough-stock-sub">
											Refill at the river with E
										</div>
									</div>
								</div>
								<button
									type="button"
									className="trough-btn"
									data-testid="trough-collect-buckets"
									disabled={!isOwner || busy || trough.empty_buckets <= 0}
									onClick={() => onCollectBuckets(trough.id)}
								>
									Collect
								</button>
							</div>
						</section>
					)}

					{!isOwner && (
						<p className="trough-message">
							Only the farm owner can manage troughs.
						</p>
					)}
					{message && (
						<p className="trough-message" role="status">
							{message}
						</p>
					)}
				</div>
			</div>
		</div>
	);
}
