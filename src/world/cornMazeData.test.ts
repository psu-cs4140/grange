import { describe, expect, it } from "vitest";
import { CORN_MAZE, mazeTileCenter } from "./cornMazeData";
import { TILE_SIZE } from "./mapData";

describe("cornMazeData", () => {
	it("loads a square ASCII maze with top-center S and bottom-center E", () => {
		expect(CORN_MAZE.rows).toBeGreaterThanOrEqual(15);
		expect(CORN_MAZE.columns).toBeGreaterThanOrEqual(15);
		expect(CORN_MAZE.start.row).toBe(0);
		expect(CORN_MAZE.end.row).toBeGreaterThan(CORN_MAZE.start.row);
		expect(mazeTileCenter(CORN_MAZE.start)).toEqual({
			x: CORN_MAZE.start.column * TILE_SIZE + TILE_SIZE / 2,
			y: TILE_SIZE / 2,
		});
	});

	it("has a valid walkable path from S to E", () => {
		const queue: Array<[number, number]> = [
			[CORN_MAZE.start.row, CORN_MAZE.start.column],
		];
		const visited = new Set<string>([
			`${CORN_MAZE.start.row},${CORN_MAZE.start.column}`,
		]);
		let reachedEnd = false;

		while (queue.length > 0) {
			const next = queue.shift();
			if (!next) break;
			const [r, c] = next;
			if (r === CORN_MAZE.end.row && c === CORN_MAZE.end.column) {
				reachedEnd = true;
				break;
			}
			for (const [dr, dc] of [
				[-1, 0],
				[1, 0],
				[0, -1],
				[0, 1],
			]) {
				const nr = r + dr;
				const nc = c + dc;
				const key = `${nr},${nc}`;
				if (
					nr >= 0 &&
					nr < CORN_MAZE.rows &&
					nc >= 0 &&
					nc < CORN_MAZE.columns &&
					!visited.has(key) &&
					CORN_MAZE.grid[nr][nc] !== "X"
				) {
					visited.add(key);
					queue.push([nr, nc]);
				}
			}
		}

		expect(reachedEnd).toBe(true);
		expect(CORN_MAZE.obstacles.length).toBeGreaterThan(0);
	});
});
