import type * as ex from "excalibur";
import { useInventoryStore } from "../inventory/inventoryStore";
import { withinBreweryReach } from "./breweryData";
import type { InputManager } from "./InputManager";
import { useLeadStore } from "./leadStore";
import {
	FARM_HOUSE_REACH,
	isNearFarmRide,
	isNearFarmTrain,
	isNearFarmTrainCart,
} from "./mapData";
import type { TrainController } from "./train";
import type { WorldArea } from "./WalkingScene";

const BOARD_PROMPT = "Press E or Enter to board the train";
const CARGO_HINT = " · C to load the train";

interface ScenePosition {
	x: number;
	y: number;
}

export class FarmTravel {
	private activePrompt: string | null = null;

	constructor(
		private readonly onPromptChange: (prompt: string | null) => void,
		private readonly onAreaChange: (area: WorldArea) => void,
		private readonly onOpenMenu: () => void,
		private readonly isOwner: boolean,
		private readonly isNight: () => boolean = () => false,
		private readonly onRideToMarketplace: (() => void) | null = null,
	) {}

	/**
	 * The farmhouse prompt when the owner stands close enough to its prop, else
	 * null. Lives here because this class owns prompt priority.
	 */
	housePrompt(
		isOwner: boolean,
		player: ScenePosition,
		house: ScenePosition | null,
	): string | null {
		if (!isOwner || !house) return null;
		const distance = Math.hypot(player.x - house.x, player.y - house.y);
		return distance <= FARM_HOUSE_REACH
			? "Press E to enter the farmhouse"
			: null;
	}

	activate(): void {
		this.onAreaChange("Farm");
		this.setPrompt(null);
	}

	update(
		player: ex.Actor,
		input: InputManager,
		train: TrainController,
		gatePrompt: string | null = null,
		npcPrompt: string | null = null,
		onTalkToNpc: (() => void) | null = null,
		housePrompt: string | null = null,
		onOpenHouse: (() => void) | null = null,
		breweryPosition: ScenePosition | null = null,
		onOpenBrewery: (() => void) | null = null,
		signPrompt: string | null = null,
		onUseSign: (() => void) | null = null,
		leadPrompt: string | null = null,
		onReleaseLead: (() => void) | null = null,
		mounted = false,
	): void {
		// R releases one led animal regardless of what owns the prompt.
		if (leadPrompt && onReleaseLead && input.consumePress("KeyR")) {
			onReleaseLead();
			return;
		}
		// A nearby gate or barn owns the prompt and the E key while in range.
		if (gatePrompt) {
			this.setPrompt(gatePrompt);
			return;
		}
		// The farmhand stands beside the house, so he gets first claim on E
		// before the house menu.
		if (npcPrompt && onTalkToNpc) {
			this.setPrompt(npcPrompt);
			if (input.consumePress("KeyE")) onTalkToNpc();
			return;
		}
		if (housePrompt && onOpenHouse) {
			this.setPrompt(housePrompt);
			if (input.consumePress("KeyE")) onOpenHouse();
			return;
		}
		if (
			breweryPosition &&
			onOpenBrewery &&
			withinBreweryReach(player.pos, breweryPosition)
		) {
			this.setPrompt("Press E to open the brewery");
			if (input.consumePress("KeyE")) onOpenBrewery();
			return;
		}
		if (signPrompt && onUseSign) {
			this.setPrompt(signPrompt);
			if (input.consumePress("KeyE", "Enter")) onUseSign();
			return;
		}
		const nearTrain = isNearFarmTrain(player.pos.x, player.pos.y);
		if (nearTrain && this.isNight()) {
			this.setPrompt("The Hub World Market is closed at night.");
			return;
		}
		// The road east of the farm is the rider's way into the marketplace,
		// and it is deliberately not the train platform.
		if (isNearFarmRide(player.pos.x, player.pos.y) && mounted && this.onRideToMarketplace) {
			this.setPrompt(
				this.isNight()
					? "The Hub World Market is closed at night."
					: "Press E to ride to the marketplace",
			);
			if (this.isNight()) return;
			if (!input.consumePress("KeyE")) return;
			this.setPrompt(null);
			this.onRideToMarketplace();
			return;
		}
if (nearTrain && this.isNight()) {
			this.setPrompt("The Hub World Market is closed at night.");
			return;
		}
		// Boarding works anywhere on the train; at the cart end the owner can
		// also press C to open the cargo window. Splitting the key keeps the
		// walk-up-and-board flow unchanged while cargo stays reachable.
		if (nearTrain && train.canBoard()) {
			if (this.isOwner && useLeadStore.getState().animals.length > 0) {
				this.setPrompt("Load your led animals into a cart before boarding · E opens cargo");
				if (input.consumePress("KeyE", "Enter")) {
					this.setPrompt(null);
					useInventoryStore.getState().setTrainCargoOpen(true);
					return;
				}
				return;
			}
			const atCarts =
				this.isOwner && isNearFarmTrainCart(player.pos.x, player.pos.y);
			this.setPrompt(atCarts ? BOARD_PROMPT + CARGO_HINT : BOARD_PROMPT);
			if (input.consumePress("KeyE", "Enter")) {
				this.setPrompt(null);
				this.onOpenMenu();
				return;
			}
			if (atCarts && input.consumePress("KeyC")) {
				this.setPrompt(null);
				useInventoryStore.getState().setTrainCargoOpen(true);
				return;
			}
			return;
		}
		if (leadPrompt) {
			this.setPrompt(leadPrompt);
			return;
		}
		this.setPrompt(null);
	}

	deactivate(): void {
		this.setPrompt(null);
	}

	private setPrompt(prompt: string | null): void {
		if (this.activePrompt === prompt) return;
		this.activePrompt = prompt;
		this.onPromptChange(prompt);
	}
}