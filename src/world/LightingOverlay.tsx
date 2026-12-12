import type * as ex from "excalibur";
import { useEffect, useRef } from "react";
import { useGameStore } from "../store";
import { LightingLayer } from "./lightingLayer";
import { getLightSources } from "./lightSources";
import { MAP_HEIGHT, MAP_WIDTH } from "./mapData";
import type { WorldArea } from "./WalkingScene";

interface LightingOverlayProps {
	engine: ex.Engine | null;
	area: WorldArea;
	gameCanvasRef: { current: HTMLCanvasElement | null };
}

/** A full-screen canvas overlay that tints the world for the current phase. */
export function LightingOverlay({
	engine,
	area,
	gameCanvasRef,
}: LightingOverlayProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!engine || !canvas) return;
		const layer = new LightingLayer(canvas, {
			resolution: { width: MAP_WIDTH, height: MAP_HEIGHT },
			getResolution: () => ({
				width: engine.drawWidth || MAP_WIDTH,
				height: engine.drawHeight || MAP_HEIGHT,
			}),
			getGameCanvas: () => gameCanvasRef.current,
			getTime: () => useGameStore.getState().worldTime,
			getCamera: () => {
				const camera = engine.currentScene?.camera;
				if (!camera) return null;
				const zoom = camera.zoom || 1;
				const w = (engine.drawWidth || MAP_WIDTH) / zoom;
				const h = (engine.drawHeight || MAP_HEIGHT) / zoom;
				return {
					x: camera.pos.x - w / 2,
					y: camera.pos.y - h / 2,
					zoom,
				};
			},
			getLightSources: () =>
				getLightSources(area, useGameStore.getState().activeFarm),
			isCaveDarkness: () => area === "Corn Maze",
		});
		layer.start();
		return () => layer.stop();
	}, [engine, area, gameCanvasRef]);

	return <canvas ref={canvasRef} className="farm-map-lighting-canvas" />;
}
