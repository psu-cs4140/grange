import type * as ex from "excalibur";
import { AnimalPlacementPreview } from "./AnimalPlacementPreview";
import { FarmPlacementPreview } from "./FarmPlacementPreview";
import type { FarmPropLayer } from "./farmPropLayer";
import { FencePlacementPreview } from "./FencePlacementPreview";
import { SprinklerPlacementPreview } from "./SprinklerPlacementPreview";
import { TroughPlacementPreview } from "./TroughPlacementPreview";

/** Groups all farm placement preview overlays so the scene can clear them uniformly. */
export class FarmPlacements {
	readonly prop: FarmPlacementPreview;
	readonly fence: FencePlacementPreview;
	readonly sprinkler: SprinklerPlacementPreview;
	readonly animal: AnimalPlacementPreview;
	readonly trough: TroughPlacementPreview;

	constructor(scene: ex.Scene, farmProps: FarmPropLayer) {
		this.prop = new FarmPlacementPreview(scene, farmProps);
		this.fence = new FencePlacementPreview(scene);
		this.sprinkler = new SprinklerPlacementPreview(scene);
		this.animal = new AnimalPlacementPreview(scene);
		this.trough = new TroughPlacementPreview(scene);
	}

	clear(): void {
		this.prop.clear();
		this.fence.clear();
		this.sprinkler.clear();
		this.animal.clear();
		this.trough.clear();
	}
}
