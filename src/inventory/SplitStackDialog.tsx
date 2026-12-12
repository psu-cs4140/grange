import { useEffect, useMemo, useRef, useState } from "react";
import { getItemDef } from "./items";
import { useInventoryStore } from "./inventoryStore";
import { useSplitStore } from "./splitStore";

const DIALOG_WIDTH = 224;
const DIALOG_HEIGHT = 176;
const EDGE = 8;

/**
 * A small popover for splitting a chosen number of items off a stack. It opens
 * from a right-click on a stackable slot; the amount defaults to half and is
 * clamped to `1..count - 1`. The split lands in the first empty slot.
 */
export function SplitStackDialog() {
	const source = useSplitStore((s) => s.source);
	const anchor = useSplitStore((s) => s.anchor);
	const closeSplit = useSplitStore((s) => s.closeSplit);
	const grid = useInventoryStore((s) => s.grid);
	const hotbar = useInventoryStore((s) => s.hotbar);
	const splitStack = useInventoryStore((s) => s.splitStack);

	const slot = useMemo(() => {
		if (!source) return null;
		return (source.area === "grid" ? grid : hotbar)[source.index] ?? null;
	}, [source, grid, hotbar]);

	// The split lands in the first empty slot, grid before hotbar.
	const destination = useMemo(() => {
		const gridIndex = grid.findIndex((s) => !s.itemId);
		if (gridIndex >= 0) return { area: "grid" as const, index: gridIndex };
		const hotbarIndex = hotbar.findIndex((s) => !s.itemId);
		if (hotbarIndex >= 0) {
			return { area: "hotbar" as const, index: hotbarIndex };
		}
		return null;
	}, [grid, hotbar]);

	const [amount, setAmount] = useState("");
	const inputRef = useRef<HTMLInputElement>(null);
	const count = slot?.count ?? 0;

	useEffect(() => {
		if (!source) return;
		setAmount(String(Math.max(1, Math.floor(count / 2))));
		inputRef.current?.focus();
		inputRef.current?.select();
	}, [source, count]);

	if (!source || !slot?.itemId || count <= 1) return null;
	const def = getItemDef(slot.itemId);
	if (def.maxStack <= 1) return null;

	const parsed = Number(amount);
	const valid = Number.isInteger(parsed) && parsed >= 1 && parsed < count;
	const canSplit = valid && destination !== null;

	function confirm() {
		if (!source || !destination || !valid) return;
		splitStack(source, destination, parsed);
		closeSplit();
	}

	function onKeyDown(e: React.KeyboardEvent) {
		if (e.key === "Escape") {
			e.preventDefault();
			e.stopPropagation();
			closeSplit();
			return;
		}
		if (e.key === "Enter") {
			e.preventDefault();
			e.stopPropagation();
			confirm();
		}
	}

	const left = Math.max(
		EDGE,
		Math.min(anchor.x, window.innerWidth - DIALOG_WIDTH - EDGE),
	);
	const top = Math.max(
		EDGE,
		Math.min(anchor.y, window.innerHeight - DIALOG_HEIGHT - EDGE),
	);

	return (
		<>
			<button
				type="button"
				data-testid="split-backdrop"
				className="split-backdrop"
				aria-label="Close split dialog"
				onClick={closeSplit}
			/>
			<div
				data-testid="split-dialog"
				role="dialog"
				aria-modal="true"
				aria-label={`Split ${def.name}`}
				className="split-dialog"
				style={{ left, top, width: DIALOG_WIDTH }}
				onKeyDown={onKeyDown}
			>
				<p className="split-title">Split stack</p>
				<label className="split-field">
					<span>Amount</span>
					<input
						ref={inputRef}
						data-testid="split-input"
						className="split-input"
						type="number"
						min={1}
						max={count - 1}
						value={amount}
						onChange={(e) => setAmount(e.target.value)}
					/>
				</label>
				<p className="split-note" data-testid="split-note">
					{count} available
				</p>
				{destination === null && (
					<p className="split-error" data-testid="split-error">
						No empty slot to split into.
					</p>
				)}
				<div className="split-actions">
					<button
						type="button"
						data-testid="split-half"
						className="split-button"
						onClick={() => setAmount(String(Math.floor(count / 2)))}
					>
						Half
					</button>
					<button
						type="button"
						data-testid="split-confirm"
						className="split-button split-button-primary"
						disabled={!canSplit}
						onClick={confirm}
					>
						Split
					</button>
					<button
						type="button"
						data-testid="split-cancel"
						className="split-button"
						onClick={closeSplit}
					>
						Cancel
					</button>
				</div>
			</div>
		</>
	);
}
