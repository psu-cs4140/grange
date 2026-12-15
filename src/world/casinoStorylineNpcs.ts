import * as ex from "excalibur";
import type { NpcStage } from "../../shared/types";
import { casinoNpcImages } from "./casinoResources";
import {
	BARNABY_HEIGHT,
	CASINO_BARNABY_POS,
	CASINO_FELIX_POS,
	FELIX_HEIGHT,
	pokerNpcLabelZ,
	shouldShowCasinoStoryNpcs,
} from "./casinoStorylineLayout";
import { depthForY } from "./depth";
import { createNameLabel } from "./nameLabel";

export {
	CASINO_BARNABY_POS,
	CASINO_FELIX_POS,
	shouldShowCasinoStoryNpcs,
};

function createSeatedNpc(
	scene: ex.Scene,
	name: string,
	color: string,
	pos: { x: number; y: number },
	height: number,
	source: ex.ImageSource,
): { actor: ex.Actor; label: ex.Actor } {
	const actor = new ex.Actor({
		pos: ex.vec(pos.x, pos.y),
		width: 44,
		height,
		anchor: ex.vec(0.5, 1),
		z: depthForY(pos.y),
	});
	const sprite = source.toSprite();
	const scale = source.height > 0 ? height / source.height : 1;
	sprite.scale = ex.vec(scale, scale);
	actor.graphics.use(sprite);
	actor.graphics.visible = false;
	scene.add(actor);

	const label = createNameLabel(name, color);
	label.pos = ex.vec(pos.x, pos.y - height - 6);
	label.z = pokerNpcLabelZ(pos.y);
	label.graphics.visible = false;
	scene.add(label);

	return { actor, label };
}

export class CasinoStorylineNpcs {
	readonly barnaby: ex.Actor;
	readonly barnabyLabel: ex.Actor;
	readonly felix: ex.Actor;
	readonly felixLabel: ex.Actor;

	constructor(scene: ex.Scene) {
		const barnabyNpc = createSeatedNpc(
			scene,
			"Barnaby",
			"#93c5fd",
			CASINO_BARNABY_POS,
			BARNABY_HEIGHT,
			casinoNpcImages.barnaby,
		);
		this.barnaby = barnabyNpc.actor;
		this.barnabyLabel = barnabyNpc.label;

		const felixNpc = createSeatedNpc(
			scene,
			"Felix",
			"#a7f3d0",
			CASINO_FELIX_POS,
			FELIX_HEIGHT,
			casinoNpcImages.felix,
		);
		this.felix = felixNpc.actor;
		this.felixLabel = felixNpc.label;
	}

	update(hasTrain: boolean, stage?: NpcStage): void {
		const visible = shouldShowCasinoStoryNpcs(hasTrain, stage);
		this.barnaby.graphics.visible = visible;
		this.barnabyLabel.graphics.visible = visible;
		this.felix.graphics.visible = visible;
		this.felixLabel.graphics.visible = visible;
	}
}
