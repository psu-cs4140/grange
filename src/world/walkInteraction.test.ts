import { describe, expect, it, vi } from "vitest";
import type { InputManager } from "./InputManager";
import { remountOption, runWalkInteraction } from "./walkInteraction";

function inputWith(press: boolean): InputManager {
	let remaining = press ? 1 : 0;
	return {
		consumePress: () => remaining-- > 0,
	} as unknown as InputManager;
}

function harness(options: {
	mounted?: boolean;
	interaction?: { prompt: string; action?: () => void } | null;
	press?: boolean;
	remount?: { available: boolean; mount: () => void } | null;
}) {
	const prompts: (string | null)[] = [];
	const dismount = vi.fn();
	const action = vi.fn();
	const interaction = options.interaction
		? {
				position: { x: 0, y: 0, distance: () => 0 },
				prompt: options.interaction.prompt,
				action,
			}
		: null;

	runWalkInteraction({
		interaction: interaction as never,
		nextPrompt: (prompt) => prompts.push(prompt),
		input: inputWith(options.press ?? false),
		mounted: options.mounted ?? false,
		dismount,
		startTravel: vi.fn(),
		remount: options.remount ?? null,
	});

	return { prompts, dismount, action };
}

describe("runWalkInteraction", () => {
	it("offers a dismount to a rider with nothing in reach", () => {
		const { prompts, dismount } = harness({ mounted: true, press: true });

		expect(prompts).toContain("Press E or Enter to dismount");
		expect(dismount).toHaveBeenCalledTimes(1);
	});

	it("lets a scene interaction win over the dismount", () => {
		const { prompts, dismount, action } = harness({
			mounted: true,
			press: true,
			interaction: { prompt: "Press E to ride home to your farm" },
		});

		expect(prompts).toContain("Press E to ride home to your farm");
		expect(action).toHaveBeenCalledTimes(1);
		expect(dismount).not.toHaveBeenCalled();
	});

	it("offers the horse back to a farmer standing beside it", () => {
		const mount = vi.fn();
		const { prompts } = harness({
			mounted: false,
			press: true,
			remount: { available: true, mount },
		});

		expect(prompts).toContain("Press E or Enter to ride the horse");
		expect(mount).toHaveBeenCalledTimes(1);
	});

	it("leaves the remount prompt out while the horse is out of reach", () => {
		const mount = vi.fn();
		const { prompts } = harness({
			mounted: false,
			press: true,
			remount: { available: false, mount },
		});

		expect(prompts).toEqual([null]);
		expect(mount).not.toHaveBeenCalled();
	});
});

describe("remountOption", () => {
	it("reports the horse's reach and mounts through it", () => {
		const mount = vi.fn();
		const horse = {
			canRemount: () => true,
			mount,
		} as never;

		const option = remountOption(horse, { x: 0, y: 0 } as never);

		expect(option?.available).toBe(true);
		option?.mount();
		expect(mount).toHaveBeenCalledTimes(1);
	});

	it("has nothing to offer when no horse came along", () => {
		expect(remountOption(undefined, { x: 0, y: 0 } as never)).toBeNull();
	});
});
