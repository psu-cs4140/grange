import type { RunawayNotice } from "../../shared/types";
import "./trough.css";

interface AnimalRunawayModalProps {
	notice: RunawayNotice;
	busy: boolean;
	onDismiss: () => void;
}

export function AnimalRunawayModal({
	notice,
	busy,
	onDismiss,
}: AnimalRunawayModalProps) {
	const speciesList = notice.species.join(", ");

	return (
		<div className="market-overlay">
			<div
				className="market-window runaway-window"
				role="dialog"
				aria-modal="true"
				aria-label="Animals Ran Away"
				data-testid="runaway-modal"
			>
				<header className="market-header">
					<h2 className="market-title">ANIMALS RAN AWAY</h2>
					<button
						type="button"
						className="market-close"
						aria-label="Close notice"
						onClick={onDismiss}
						disabled={busy}
					>
						×
					</button>
				</header>

				<div className="runaway-body">
					<p className="runaway-text">
						Your animals ran away in search of more food and water. Remember to
						take care of your animals!
					</p>
					<p className="runaway-summary" data-testid="runaway-summary">
						Lost {notice.count} {notice.count === 1 ? "animal" : "animals"}
						{speciesList ? ` (${speciesList})` : ""}.
					</p>
					<div className="trough-actions">
						<button
							type="button"
							className="trough-btn"
							data-testid="runaway-dismiss"
							disabled={busy}
							onClick={onDismiss}
						>
							Okay
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
