import { BREW_ITEM_IDS } from "../inventory/brewItems";
import type { MarketItemControl } from "./MarketWindow";
import { MARKET_ITEMS, type MarketItemId } from "./marketData";

interface DrinkStallProps {
	controls: Record<MarketItemId, MarketItemControl>;
}

/**
 * The Drinks tab of the Produce Stall. Brewery outputs live in the barn beside
 * crops, so they sell through the same `sellProduce` channel event.
 */
export function DrinkStall({ controls }: DrinkStallProps) {
	return (
		<section className="market-produce" aria-label="Drinks">
			<p className="market-subheader">Sell drinks from your brewery here!</p>
			<div className="market-produce-grid">
				{BREW_ITEM_IDS.map((id) => {
					const item = MARKET_ITEMS[id];
					const control = controls[id];
					const empty = control.disabled || control.owned < 1;
					return (
						<article
							key={id}
							className="market-card market-produce-card"
							data-testid={`market-item-${id}`}
						>
							<img
								className="market-card-sprite market-produce-sprite"
								src={item.icon}
								alt=""
								draggable={false}
							/>
							<div className="market-produce-info">
								<span className="market-card-name">
									{item.name.toUpperCase()}
								</span>
								<span className="market-card-price">{item.price} GC</span>
								<span
									className="market-stock"
									data-testid={`market-stock-${id}`}
								>
									STOCK: {control.owned}
								</span>
							</div>
							<div className="market-produce-actions">
								<button
									type="button"
									className="market-btn market-btn-sell"
									data-testid={`market-sell-${id}`}
									disabled={empty}
									onClick={() => control.onAction(1)}
								>
									SELL 1
								</button>
								<button
									type="button"
									className="market-btn market-btn-sellall"
									data-testid={`market-sellall-${id}`}
									disabled={empty}
									onClick={() => control.onAction(control.owned)}
								>
									SELL ALL
								</button>
							</div>
						</article>
					);
				})}
			</div>
		</section>
	);
}
