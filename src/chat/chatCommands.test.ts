import { describe, expect, it } from "vitest";
import { parseChatCommand } from "./chatCommands";

describe("parseChatCommand", () => {
	it("leaves ordinary chat alone", () => {
		expect(parseChatCommand("hello there")).toBeNull();
		expect(parseChatCommand("2/3 of the field is done")).toBeNull();
		expect(parseChatCommand("   ")).toBeNull();
	});

	it("recognises emote commands, case-insensitively", () => {
		expect(parseChatCommand("/cheer")).toEqual({
			kind: "emote",
			emote: "cheer",
		});
		expect(parseChatCommand("/WAVE")).toEqual({
			kind: "emote",
			emote: "wave",
		});
	});

	it("uses only the first word and ignores surrounding space", () => {
		expect(parseChatCommand("  /dance go team  ")).toEqual({
			kind: "emote",
			emote: "dance",
		});
	});

	it("reports an unknown command with the failing token and a hint", () => {
		const command = parseChatCommand("/fly away");
		expect(command?.kind).toBe("unknown");
		if (command?.kind === "unknown") {
			expect(command.message).toContain("/fly");
			expect(command.message).not.toContain("away");
			expect(command.message).toContain("/cheer");
		}
	});

	it("treats a bare slash as an unknown command", () => {
		expect(parseChatCommand("/")?.kind).toBe("unknown");
	});
});
