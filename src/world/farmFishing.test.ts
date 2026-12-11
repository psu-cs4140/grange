import { beforeEach, describe, expect, it, vi } from "vitest";
import { FarmFishing } from "./farmFishing";
import { selectedFarmItem } from "./fenceActions";
import type { InputManager } from "./InputManager";
import { isNearWater } from "./mapData";

vi.mock("./fenceActions", () => ({
	selectedFarmItem: vi.fn(() => "bamboo"),
}));

/** Near enough to the water to fish; 0 is far up the field. */
const SHORE = 700;
const FIELD = 100;

function fakeInput(pressed = false): InputManager {
	let queued = pressed;
	return {
		consumePressed: () => {
			const value = queued;
			queued = false;
			return value;
		},
	} as unknown as InputManager;
}

function setup(isOwner = true, pressed = false) {
	const prompts: Array<string | null> = [];
	const onOpen = vi.fn();
	const onFillBucket = vi.fn();
	const fishing = new FarmFishing(
		isOwner,
		onOpen,
		(prompt) => prompts.push(prompt),
		onFillBucket,
	);
	const input = fakeInput(pressed);
	return { fishing, prompts, onOpen, onFillBucket, input };
}

describe("FarmFishing", () => {
	beforeEach(() => {
		vi.mocked(selectedFarmItem).mockReturnValue("bamboo");
	});

	it("confirms the shore threshold matches the water reach", () => {
		expect(isNearWater(SHORE)).toBe(true);
		expect(isNearWater(FIELD)).toBe(false);
	});

	it("shows nothing near the water when holding no rod or bucket", () => {
		vi.mocked(selectedFarmItem).mockReturnValue("hoe");
		const { fishing, prompts, onOpen, onFillBucket, input } = setup(true, true);
		fishing.update(SHORE, input);
		expect(prompts).toEqual([]);
		expect(onOpen).not.toHaveBeenCalled();
		expect(onFillBucket).not.toHaveBeenCalled();
	});

	it("publishes the fishing prompt only once at the water with a rod", () => {
		const { fishing, prompts, input } = setup();
		fishing.update(SHORE, input);
		fishing.update(SHORE, fakeInput());
		expect(prompts).toEqual(["Press E to fish"]);
	});

	it("shows fill bucket prompt and fills when holding an empty bucket", () => {
		vi.mocked(selectedFarmItem).mockReturnValue("empty-bucket");
		const { fishing, prompts, onOpen, onFillBucket, input } = setup(true, true);
		fishing.update(SHORE, input);
		expect(prompts).toEqual(["Press E to fill bucket"]);
		expect(onFillBucket).toHaveBeenCalledTimes(1);
		expect(onOpen).not.toHaveBeenCalled();
	});

	it("lets the train prompt win over fishing", () => {
		const { fishing, prompts, input } = setup();
		fishing.update(SHORE, input);
		fishing.setTravelPrompt("Press E to travel");
		expect(prompts).toEqual(["Press E to fish", "Press E to travel"]);
		fishing.setTravelPrompt(null);
		expect(prompts[prompts.length - 1]).toBe("Press E to fish");
	});

	it("clears the prompt when walking away", () => {
		const { fishing, prompts, input } = setup();
		fishing.update(SHORE, input);
		fishing.update(FIELD, fakeInput());
		expect(prompts[prompts.length - 1]).toBe(null);
	});

	it("opens fishing on a fresh E press at the water", () => {
		const { fishing, onOpen, input } = setup(true, true);
		fishing.update(SHORE, input);
		expect(onOpen).toHaveBeenCalledTimes(1);
	});

	it("drains E pressed away from the water instead of opening later", () => {
		const { fishing, onOpen } = setup(true, true);
		fishing.update(FIELD, fakeInput());
		fishing.update(SHORE, fakeInput());
		expect(onOpen).not.toHaveBeenCalled();
	});

	it("never offers fishing to a visitor", () => {
		const { fishing, onOpen, prompts, input } = setup(false, true);
		fishing.update(SHORE, input);
		expect(onOpen).not.toHaveBeenCalled();
		expect(prompts).toEqual([]);
	});

	it("hides the prompt while paused and reports it", () => {
		const { fishing, prompts, input } = setup();
		fishing.update(SHORE, input);
		fishing.setPaused(true);
		expect(fishing.isPaused).toBe(true);
		expect(prompts[prompts.length - 1]).toBe(null);
	});
});
