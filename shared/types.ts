import type { CropId } from "./crops";
import type { FarmTileState } from "./farm";
import type { DayPhase, WorldTime } from "./mechanics";

/** A registered account as sent over the wire (no password hash). */
export interface Player {
	name: string;
}

/** The shared, multiplayer areas of the hub world. Farms are not hubs. */
export type HubArea = "marketplace" | "casino";

/** Another player standing in the same hub area. */
export interface HubPeer {
	name: string;
	x: number;
	y: number;
}

/** One line of room-scoped player chat. Chat is ephemeral and never persisted. */
export interface ChatLine {
	/** Server-assigned from the socket session, never the payload. */
	author: string;
	text: string;
	/** Epoch ms, stamped by the server. */
	at: number;
}

/** One tile of a farm's field, as sent by the server. */
export interface FarmTile {
	x: number;
	y: number;
	state: FarmTileState;
	/** Encoded crop id, optionally suffixed with remaining harvests. */
	crop?: string;
	planted_at?: number | null;
	watered_at?: number | null;
	ready_at?: number | null;
}

export type GateDirection = "horizontal" | "vertical";

/** A gate post with a swinging leaf and a shared, persisted open state. */
export interface FenceGate {
	x: number;
	y: number;
	direction: GateDirection;
	open: boolean;
}

/** A sprinkler anchored at the top-left tile of the 2x2 block it waters. */
export interface FarmSprinkler {
	x: number;
	y: number;
}

/** One cargo cart coupled behind the train's engine. */
export interface TrainCart {
	/** Stable coupling slot (1-based, left-to-right); cargo is keyed by it. */
	index: number;
	/** Cart tier, 1..3; a higher tier holds more distinct item stacks. */
	tier: number;
	/** How many distinct item stacks the cart can hold at once. */
	capacity: number;
	/** Item id -> count currently loaded into this cart. */
	cargo: Record<string, number>;
}

/** The owner's train: engine upgrade level plus the coupled carts. */
export interface TrainView {
	/** Engine tier, 0..3. Higher tiers go faster and pull more carts. */
	engine: number;
	/** How many carts the current engine can pull. */
	max_carts: number;
	carts: TrainCart[];
}

/** A deposit into or withdrawal from one of the train's carts. */
export interface TrainAction {
	kind: "deposit" | "withdraw";
	item: string;
	count: number;
	/** Withdraw only: the cart index to take the item from. */
	cart?: number;
}
export type BreweryStatusKind = "idle" | "brewing";

/** The owner's brewery batch state, sent with the farm view. */
export interface BreweryStatus {
	status: BreweryStatusKind;
	input_item: string | null;
	input_count: number;
	output_item: string | null;
	started_at: number | null;
	ready_at: number | null;
	last_output: string | null;
	last_output_at: number | null;
}

export type BreweryAction =
	| { kind: "insert"; item: string; count?: number }
	| { kind: "remove" }
	| { kind: "start" };

export interface FarmTroughAnimal {
	id: number;
	species: "cow" | "hen" | "sheep" | "pig";
}

export interface FarmTrough {
	id: number;
	kind: "feeding" | "water";
	x: number;
	y: number;
	stock: number;
	empty_buckets: number;
	connected_animals: FarmTroughAnimal[];
}

export interface RunawayNotice {
	count: number;
	species: string[];
	at: number;
}
/** Permanent, owner-only potion bonuses mirrored from `player_effects`. */
export interface PlayerEffects {
	/** Luck Potion points: fishing, bonus produce, and rare seeds. */
	luck: number;
	/** Speed Potion stacks, 0..4. */
	speed: number;
	/** Derived walking-speed percentage, 0..20. */
	speed_percent: number;
}

/** The full field and barn inventory for one farm. */
export interface ActiveFarm {
	owner: string;
	tiles: FarmTile[];
	/** Legacy tomato count, derived from `barn.tomato`. */
	tomatoes: number;
	/** Produce held per produce item id (crop id), e.g. `{ tomato: 3 }`. */
	barn: Record<string, number>;
	livestock_goods?: Record<string, number>;
	/** Livestock owned by this farm, keyed by animal species. */
	animals: Record<string, number>;
	/** Individual animals placed on the map; `animals` counts only carried ones. */
	placed_animals?: Array<{
		id: number;
		facing_right?: boolean;
		produce_at?: number | null;
		species: "cow" | "hen" | "sheep" | "pig";
		x: number;
		y: number;
	}>;
	land_level?: number;
	/** Whether strangers may join this farm. */
	is_public: boolean;
	/** Whether visitors may farm, build fences/gates, and move props. */
	visitor_edit: boolean;
	sign_text: string;
	/** Whether this farm owns a train (unlocked via the introductory storyline). */
	has_train?: boolean;
	/** The color of the farm's own horse, or null while it only has the starter herd. */
	horse?: string | null;
	fences: Array<{ x: number; y: number }>;
	fence_count: number;
	gates: FenceGate[];
	gate_count: number;
	sprinklers: FarmSprinkler[];
	sprinkler_count: number;
	troughs?: FarmTrough[];
	feeding_trough_count?: number;
	water_trough_count?: number;
	runaway_notice?: RunawayNotice | null;
	prop_overrides: Array<{
		index: number;
		asset: string;
		x: number;
		y: number;
		carried: boolean;
		/** True while the prop sits in the barn's storage container. */
		stored: boolean;
		/** True once a decoration has been sold back to the market. */
		sold: boolean;
	}>;
	prop_inventory: Record<string, number>;
	/** Items stored in the barn's storage container. */
	storage: Record<string, number>;
	greenhouse?: GreenhouseState;
	/** The owner's train upgrades and cargo carts. */
	train?: TrainView;
	/** The owner's brewery batch state. */
	brewery?: BreweryStatus | null;
	/** The shared day/night clock snapshot, attached to every farm view. */
	time?: WorldTime;
	/** Convenience top-level mirrors of `time`, for simple UI checks. */
	cycle_time_ms?: number;
	day_phase?: DayPhase;
}

/** A farm-wide sleep vote prompt pushed while the clock is at night. */
export interface SleepVote {
	initiator: string;
	required: string[];
	accepted: string[];
	declined: string[];
}

export type SleepVoteResult = "accepted" | "declined" | "expired" | "skipped";

/** The outcome of a sleep vote, broadcast to everyone on the farm. */
export interface SleepVoteResultPayload {
	result: SleepVoteResult;
	initiator: string;
}

export interface GreenhouseState {
	input_item: string | null;
	input_count: number;
	output_item: string | null;
	output_count: number;
	growing_crop: string | null;
	ready_at: number | null;
	grow_ms: number | null;
}

export type GreenhouseAction =
	| { kind: "insert_seed"; item: string; count?: number }
	| { kind: "take_output" }
	| { kind: "take_input" };

export type FarmPropAction =
	| { kind: "dig"; index: number }
	| { kind: "place"; asset: string; x: number; y: number };

/** Where the farmhand's starter quest stands. */
export type NpcStage =
	| "intro"
	| "tomatoes"
	| "supplies"
	| "complete"
	| "casino_directed"
	| "poker_won"
	| "unlocked";

/** The owner's farmhand quest progress, sent with the farm join reply. */
export interface NpcQuestStatus {
	stage: NpcStage;
	/** Crops handed in so far, each capped at the quest goal. */
	tomatoes: number;
	lettuce: number;
	wheat: number;
}

/** A deposit into or withdrawal from a farm's barn storage. */
export interface BarnAction {
	kind: "deposit" | "withdraw";
	item: string;
	count: number;
}

/** A visitor-safe request to open or close a gate. */
export interface FarmGateAction {
	kind: "toggle_gate";
	x: number;
	y: number;
}

/** A lightweight view of a farm for lobby listings. */
export interface FarmSummary {
	owner: string;
	tiles: number;
	planted: number;
	watered: number;
	ready: number;
	tomatoes: number;
	/** Whether the farm currently accepts visitors. */
	is_public: boolean;
	/** Whether the farm has unlocked the train. */
	has_train?: boolean;
}

/** A player's request to act on a tile of their own farm. */
export type FarmAction = {
	kind:
		| "till"
		| "plant"
		| "water"
		| "harvest"
		| "place_fence"
		| "remove_fence"
		| "place_gate"
		| "remove_gate"
		| "place_animal"
		| "remove_animal"
		| "place_sprinkler"
		| "remove_sprinkler"
		| "place_trough"
		| "remove_trough";
	x: number;
	y: number;
	/** Seed crop to plant (kind === "plant"). */
	crop?: CropId;
	/** Species to place from the farm's unplaced-animal inventory. */
	animal?: "cow" | "hen" | "sheep" | "pig";
	/** Stable target for picking up an animal while it is moving. */
	animal_id?: number;
	/** Trough kind when placing a trough (kind === "place_trough"). */
	trough_kind?: "feeding" | "water";
	/** Harvest tool in hand, so the server can enforce scythe-only crops. */
	tool?: "hand" | "scythe";
	/** Combo mutation multiplier carried on a harvest for the rare-seed roll. */
	comboMutationMultiplier?: number;
};

export interface ServerState {
	players: Player[];
	farms: FarmSummary[];
}

/** A per-tab participant in a WebRTC voice room. */
export interface VoicePeer {
	/** Server-generated per-tab id, distinct from the username. */
	id: string;
	name: string;
}

/** A WebRTC signaling payload relayed by the voice channel. */
export type VoiceSignal =
	| { type: "offer" | "answer"; sdp: string }
	| { type: "ice"; candidate: RTCIceCandidateInit | null };

/** A signal addressed to one voice peer; `from` is stamped by the server. */
export interface VoiceSignalMessage {
	from: string;
	to: string;
	signal: VoiceSignal;
}
