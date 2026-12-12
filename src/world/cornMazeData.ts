import cornMazeText from "./cornMaze.txt?raw";
import { TILE_SIZE } from "./mapData";
import type { WalkObstacle } from "./walkCollisions";

export type MazeCell = "X" | "O" | "S" | "E";

export interface MazeCoord {
	column: number;
	row: number;
}

export interface CornMazeLayout {
	columns: number;
	rows: number;
	grid: MazeCell[][];
	start: MazeCoord;
	end: MazeCoord;
	obstacles: WalkObstacle[];
}

/** Parses an ASCII corn maze layout (`X` wall, `O` path, `S` start, `E` end). */
export function parseCornMaze(raw: string): CornMazeLayout {
	const lines = raw
		.trim()
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean);
	const rows = lines.length;
	const columns = lines[0]?.length ?? 0;
	let start: MazeCoord = { column: 0, row: 0 };
	let end: MazeCoord = { column: 0, row: rows - 1 };
	const obstacles: WalkObstacle[] = [];

	const grid: MazeCell[][] = lines.map((line, row) =>
		Array.from(line, (char, column) => {
			const cell = char as MazeCell;
			if (cell === "S") start = { column, row };
			else if (cell === "E") end = { column, row };
			else if (cell === "X") {
				obstacles.push({
					left: column * TILE_SIZE,
					right: (column + 1) * TILE_SIZE,
					top: row * TILE_SIZE,
					bottom: (row + 1) * TILE_SIZE,
				});
			}
			return cell;
		}),
	);

	return { columns, rows, grid, start, end, obstacles };
}

export const CORN_MAZE = parseCornMaze(cornMazeText);

/** World pixel center of a maze tile. */
export function mazeTileCenter(coord: MazeCoord): { x: number; y: number } {
	return {
		x: coord.column * TILE_SIZE + TILE_SIZE / 2,
		y: coord.row * TILE_SIZE + TILE_SIZE / 2,
	};
}

/** Spawn position just inside the top entrance `S` so the player faces down. */
export const CORN_MAZE_SPAWN = {
	x: CORN_MAZE.start.column * TILE_SIZE + TILE_SIZE / 2,
	y: (CORN_MAZE.start.row + 1) * TILE_SIZE + TILE_SIZE / 2,
} as const;

let mazePlayerPos: { x: number; y: number } = { ...CORN_MAZE_SPAWN };

/** Updates the tracked player position used by the corn maze vision cutout. */
export function setCornMazePlayerPos(x: number, y: number): void {
	mazePlayerPos = { x, y };
}

/** Returns the current player position inside the corn maze. */
export function getCornMazePlayerPos(): { x: number; y: number } {
	return mazePlayerPos;
}
