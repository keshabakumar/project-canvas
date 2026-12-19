import { describe, expect, it } from "vitest";
import {
  duplicateElement,
  elementsInMarquee,
  exportSceneToSvg,
  getElementBounds,
  hitTestElement,
  moveElement,
  resizeElementFromHandle,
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

  it("moves, duplicates, and resizes elements from handles", () => {
    const moved = moveElement(sampleRect, 20, -10);
    expect(moved.x).toBe(120);
    expect(moved.y).toBe(70);

    const dup = duplicateElement(sampleRect, 24);
    expect(dup.id).not.toBe(sampleRect.id);

    const resized = resizeElementFromHandle(sampleRect, "se", 60, 30);
    expect(resized.width).toBe(200);
    expect(resized.height).toBe(120);

    const resizedNw = resizeElementFromHandle(sampleRect, "nw", 20, 10);
    expect(resizedNw.x).toBe(120);
    expect(resizedNw.y).toBe(90);
    expect(resizedNw.width).toBe(120);
    expect(resizedNw.height).toBe(80);
  });

  it("hit-tests shapes, strokes, and respects hidden elements", () => {
    expect(hitTestElement(sampleRect, { x: 150, y: 120 })).toBe(true);
    expect(hitTestElement({ ...sampleRect, visible: false }, { x: 150, y: 120 })).toBe(false);
  });

  it("marquee-selects visible unlocked elements intersecting a box", () => {
    const els: CanvasElement[] = [
      sampleRect,
      { ...sampleRect, id: "r2", x: 500, y: 500 },
      { ...sampleRect, id: "r3", x: 120, y: 100, locked: true },
      { ...sampleRect, id: "r4", x: 120, y: 100, visible: false },
    ];
    expect(elementsInMarquee(els, { x: 80, y: 60, width: 200, height: 150 })).toEqual(["r1"]);
  });

  it("exports diamond and rounded rectangle SVG markup cleanly", () => {
    const diamond: CanvasElement = { ...sampleRect, id: "d1", type: "diamond" };
    const svg = exportSceneToSvg([sampleRect, diamond], "#111214");
    expect(svg).toContain("<polygon ");
    expect(svg).toContain("#3b82f6");
  });
});
