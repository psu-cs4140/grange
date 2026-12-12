import * as ex from "excalibur";
import { useInventoryStore } from "../inventory/inventoryStore";
import { useNotificationStore } from "../notifications/notificationStore";
import { useGameStore } from "../store";
import {
	LIVESTOCK_EXIT,
	LIVESTOCK_SPAWN,
	livestockPens,
	livestockWalkObstacles,
	type AnimalId,
} from "./livestockData";
import { LEAD_MAX, useLeadStore } from "./leadStore";
import {
	livestockAnimalImages,
	livestockInteriorImage,
	livestockPenImage,
	livestockSignImages,
	livestockTroughImage,
} from "./livestockResources";
import { MAP_HEIGHT, MAP_WIDTH } from "./mapData";
import { MARKETPLACE_LIVESTOCK_ENTRANCE } from "./marketplaceData";
import { WalkingScene, type WorldArea } from "./WalkingScene";

/** True when the owner has an un-led animal of this species and herd room. */
function canLead(animal: AnimalId): boolean {
	const state = useGameStore.getState();
	const farm = state.activeFarm;
	if (!farm || farm.owner !== state.username) return false;
	const lead = useLeadStore.getState();
	return (farm.animals[animal] ?? 0) > lead.count(animal) && lead.animals.length < LEAD_MAX;
}

/** Attaches one owned animal to a free lead; leads cost nothing. */
function leadFromPen(animal: AnimalId): void {
	if (!canLead(animal)) return;
	useLeadStore.getState().attach(animal);
	// Clear any legacy inventory stack so the animal is only shown on the lead.
	useInventoryStore.getState().removeItem(animal, 1);
	useNotificationStore
		.getState()
		.push(
			`You're leading a ${animal}. Load it onto the train to move it between the farm and the hubs, or press R on your farm to release it.`,
			"system",
		);
}

export class LivestockMarketScene extends WalkingScene {
	constructor(
		onPromptChange: (prompt: string | null) => void,
		onAreaChange: (area: WorldArea) => void,
		onOpenPen: (animal: AnimalId) => void,
	) {
		super({
			area: "Livestock Market",
			spawn: ex.vec(LIVESTOCK_SPAWN.x, LIVESTOCK_SPAWN.y),
			obstacles: livestockWalkObstacles,
			interactions: [
				{
					position: ex.vec(LIVESTOCK_EXIT.x, LIVESTOCK_EXIT.y),
					destination: "marketplace",
					destinationSpawn: {
						x: MARKETPLACE_LIVESTOCK_ENTRANCE.x,
						y: MARKETPLACE_LIVESTOCK_ENTRANCE.y + 48,
					},
					prompt: "Press E or Enter to leave the livestock market",
					radius: 54,
				},
				...livestockPens.flatMap((pen) => [
					{
						position: ex.vec(pen.approachX, pen.approachY),
						prompt: `Press E to lead your ${pen.name.toLowerCase()}`,
						radius: 68,
						canInteract: () => canLead(pen.id),
						action: () => leadFromPen(pen.id),
					},
					{
						position: ex.vec(pen.approachX, pen.approachY),
						prompt: `Press E to buy a ${pen.name.toLowerCase()} ($${pen.price})`,
						radius: 68,
						canInteract: () => !canLead(pen.id),
						action: () => onOpenPen(pen.id),
					},
				]),
			],
			onAreaChange,
			onPromptChange,
		});
	}

	override onInitialize(): void {
		this.backgroundColor = ex.Color.fromHex("#342317");
		this.addImage(
			livestockInteriorImage,
			MAP_WIDTH / 2,
			MAP_HEIGHT,
			MAP_WIDTH,
			0,
		);
		for (const pen of livestockPens) this.addPen(pen);
		this.addPlayer();
	}

	private addPen(pen: (typeof livestockPens)[number]): void {
		// Draw the animal above the pen/fence (z 30) so the fence never covers
		// its head, but below the sign (z 40).
		this.addImage(
			livestockAnimalImages[pen.id],
			pen.x,
			pen.y - 76,
			pen.animalWidth,
			35,
		);
		this.addImage(livestockTroughImage, pen.x + 88, pen.y - 56, 62, 12);
		this.addImage(livestockPenImage, pen.x, pen.y, pen.width, 30);
		const signX = pen.x < MAP_WIDTH / 2 ? pen.x + 160 : pen.x - 160;
		this.addImage(livestockSignImages[pen.id], signX, pen.y - 8, 48, 40);
	}

	private addImage(
		source: ex.ImageSource,
		x: number,
		y: number,
		width: number,
		z: number,
	): void {
		const sprite = source.toSprite();
		const scale = width / source.width;
		sprite.scale = ex.vec(scale, scale);
		const actor = new ex.Actor({
			pos: ex.vec(x, y),
			anchor: ex.vec(0.5, 1),
			z,
		});
		actor.graphics.use(sprite);
		this.add(actor);
	}
}
