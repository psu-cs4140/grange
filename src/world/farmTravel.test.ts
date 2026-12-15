import { describe, expect, it, vi } from "vitest";
import { FarmTravel } from "./FarmTravel";
import type { InputManager } from "./InputManager";
import { FARM_RIDE_STOP, FARM_TRAIN_STOP } from "./mapData";
import type { TrainController } from "./train";

function scriptedInput(press = false): InputManager {
	let remaining = press ? 1 : 0;
	return {
		consumePress: () => remaining-- > 0,
	} as unknown as InputManager;
}

function canBoardTrain(canBoard = true): TrainController {
	return { canBoard: () => canBoard } as unknown as TrainController;
}

const atStation = { pos: { x: FARM_TRAIN_STOP.x, y: FARM_TRAIN_STOP.y } };
const onRoad = { pos: { x: FARM_RIDE_STOP.x, y: FARM_RIDE_STOP.y } };
const awayFromStation = { pos: { x: 200, y: 200 } };

/**
 * `FarmTravel.update` takes a long positional list where every slot before the
 * last is an optional interaction; this keeps the tests to the two that matter.
 */
function update(
	travel: FarmTravel,
	position: { pos: { x: number; y: number } },
	input: InputManager,
	mounted: boolean,
	canBoard = true,
): void {
	travel.update(
		position as never,
		input,
		canBoardTrain(canBoard),
		null,
		null,
		null,
		null,
		null,
		null,
		null,
		null,
		null,
		null,
		null,
		mounted,
	);
}

describe("riding into town", () => {
	it("offers the horse on the eastern road while mounted", () => {
		const prompts: (string | null)[] = [];
		const ride = vi.fn();
		const board = vi.fn();
		const travel = new FarmTravel(
			(prompt) => prompts.push(prompt),
			vi.fn(),
			board,
			true,
			() => false,
			ride,
		);

		update(travel, onRoad, scriptedInput(true), true);

		expect(prompts).toContain("Press E to ride to the marketplace");
		expect(ride).toHaveBeenCalledTimes(1);
		expect(board).not.toHaveBeenCalled();
	});

	it("still boards the train on foot", () => {
		const prompts: (string | null)[] = [];
		const ride = vi.fn();
		const board = vi.fn();
		const travel = new FarmTravel(
			(prompt) => prompts.push(prompt),
			vi.fn(),
			board,
			true,
			() => false,
			ride,
		);

		update(travel, atStation, scriptedInput(true), false);

		expect(prompts.some((prompt) => prompt?.includes("board the train"))).toBe(
			true,
		);
		expect(board).toHaveBeenCalledTimes(1);
		expect(ride).not.toHaveBeenCalled();
	});

	it("keeps the market closed for riders at night", () => {
		const prompts: (string | null)[] = [];
		const ride = vi.fn();
		const travel = new FarmTravel(
			(prompt) => prompts.push(prompt),
			vi.fn(),
			vi.fn(),
			true,
			() => true,
			ride,
		);

		update(travel, onRoad, scriptedInput(true), true);

		expect(prompts[prompts.length - 1]).toBe(
			"The Hub World Market is closed at night.",
		);
		expect(ride).not.toHaveBeenCalled();
	});

	it("keeps the train platform for the train, even on horseback", () => {
		const prompts: (string | null)[] = [];
		const ride = vi.fn();
		const travel = new FarmTravel(
			(prompt) => prompts.push(prompt),
			vi.fn(),
			vi.fn(),
			true,
			() => false,
			ride,
		);

		update(travel, atStation, scriptedInput(true), true);

		expect(prompts).not.toContain("Press E to ride to the marketplace");
		expect(ride).not.toHaveBeenCalled();
	});

	it("says nothing about town when the rider is away from the road", () => {
		const prompts: (string | null)[] = [];
		const travel = new FarmTravel(
			(prompt) => prompts.push(prompt),
			vi.fn(),
			vi.fn(),
			true,
			() => false,
			vi.fn(),
		);

		update(travel, awayFromStation, scriptedInput(true), true);

		expect(prompts).toEqual([]);
	});
});
