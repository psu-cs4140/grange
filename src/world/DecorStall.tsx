import { useDecorStall } from "./useDecorStall";
import { useEconomyBalance } from "./useEconomy";

/**
 * The Decorations stall inside the Hardware Store: buy movable decor or sell
 * carried pieces back. Stored and placed decorations are not sold here; dig
 * one up first so it is carried.
 */
export function DecorStall() {
	const { message, busy, owned, listings, buy, sell } = useDecorStall();
	const balance = useEconomyBalance();

	return (
		<section className="market-produce" aria-label="Decorations stall">
			<p className="market-description">
				Buy or sell farm decorations. Store extra pieces in your barn to clear
				space.
			</p>
			<div className="market-generic-grid">
				{listings.map((listing) => {
					const count = owned(listing.id);
					return (
						<article
							key={listing.id}
							className="market-generic-card"
							data-testid={`decor-item-${listing.id}`}
						>
							<img
								className="market-generic-icon"
								src={listing.icon}
								alt=""
								aria-hidden="true"
								draggable={false}
							/>
							<span className="market-card-name">{listing.name}</span>
							<span className="market-card-price">
								Buy {listing.buy} · Sell {listing.sell} GC
							</span>
							<span
								className="market-stock"
								data-testid={`decor-owned-${listing.id}`}
							>
								Owned: {count}
							</span>
							<div className="decor-actions">
								<button
									type="button"
									className="market-btn market-btn-buy"
									data-testid={`decor-buy-${listing.id}`}
									disabled={busy || balance < listing.buy}
									onClick={() => buy(listing)}
								>
									Buy
								</button>
								<button
									type="button"
									className="market-btn market-btn-sell"
									data-testid={`decor-sell-${listing.id}`}
									disabled={busy || count < 1}
									onClick={() => sell(listing)}
								>
									Sell
								</button>
							</div>
						</article>
					);
				})}
			</div>
			{message && (
				<p className="market-message" data-testid="decor-message">
					{message}
				</p>
			)}
		</section>
	);
}
