import { describe, expect, it } from "vitest";
import {
  duplicateElement,
  exportSceneToSvg,
  getElementBounds,
  hitTestElement,
  moveElement,
  type CanvasElement,
} from "./engine";

describe("custom whiteboard engine", () => {
  const sampleRect: CanvasElement = {
    id: "r1",
    type: "rect",
    x: 100,
    y: 80,
    width: 140,
    height: 90,
    stroke: "#3b82f6",
    fill: "transparent",
    strokeWidth: 2,
    opacity: 1,
  };

  it("computes element bounds including negative drags", () => {
    const flipped = { ...sampleRect, width: -100, height: -50 };
    expect(getElementBounds(flipped)).toEqual({
      x: 0,
      y: 30,
      width: 100,
      height: 50,
    });
  });

  it("moves and duplicates elements cleanly with a fresh id", () => {
    const moved = moveElement(sampleRect, 20, -10);
    expect(moved.x).toBe(120);
    expect(moved.y).toBe(70);

    const dup = duplicateElement(sampleRect, 24);
    expect(dup.id).not.toBe(sampleRect.id);
    expect(dup.x).toBe(124);
    expect(dup.y).toBe(104);
  });

  it("hit-tests rectangles and freehand strokes accurately", () => {
    expect(hitTestElement(sampleRect, { x: 150, y: 120 })).toBe(true);
    expect(hitTestElement(sampleRect, { x: 10, y: 10 })).toBe(false);

    const stroke: CanvasElement = {
      id: "p1",
      type: "pen",
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      stroke: "#ef4444",
      fill: "transparent",
      strokeWidth: 4,
      opacity: 1,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
    };
    expect(hitTestElement(stroke, { x: 50, y: 4 })).toBe(true);
    expect(hitTestElement(stroke, { x: 50, y: 40 })).toBe(false);
  });

  it("exports valid standalone SVG markup without Excalidraw", () => {
    const svg = exportSceneToSvg([sampleRect], "#111214");
    expect(svg.startsWith("<svg ")).toBe(true);
    expect(svg).toContain("#3b82f6");
    expect(svg.endsWith("</svg>")).toBe(true);
  });
});
