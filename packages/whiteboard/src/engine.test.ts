import { describe, expect, it } from "vitest";
import {
  duplicateElement,
  elementsInEllipse,
  elementsInMarquee,
  exportSceneToSvg,
  getElementBounds,
  getSelectionBounds,
  hitTestElement,
  hitTestRotationHandle,
  isDarkHexColor,
  moveElement,
  resizeElementFromHandle,
  rotatePointAround,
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

  it("ellipse-selects elements inside a circle/ellipse and excludes corner misses", () => {
    const inside: CanvasElement = { ...sampleRect, id: "in", x: 130, y: 130, width: 40, height: 40 };
    const cornerMiss: CanvasElement = { ...sampleRect, id: "corner", x: 50, y: 50, width: 20, height: 20 };
    const locked: CanvasElement = { ...inside, id: "lock", locked: true };
    const els = [inside, cornerMiss, locked];
    // Circle centered at (150, 150) with radius 100 => bounding box (50, 50, 200, 200)
    // Corner at (50, 50)-(70, 70) is outside the circle radius even though inside its box
    expect(elementsInEllipse(els, { x: 50, y: 50, width: 200, height: 200 })).toEqual(["in"]);
  });

  it("computes combined selection bounds for multi-select", () => {
    const els: CanvasElement[] = [
      sampleRect,
      { ...sampleRect, id: "r2", x: 300, y: 200, width: 50, height: 60 },
    ];
    expect(getSelectionBounds(els, ["r1", "r2"])).toEqual({
      x: 100,
      y: 80,
      width: 250,
      height: 180,
    });
    expect(getSelectionBounds(els, [])).toBeNull();
  });

  it("exports diamond and rounded rectangle SVG markup cleanly", () => {
    const diamond: CanvasElement = { ...sampleRect, id: "d1", type: "diamond" };
    const svg = exportSceneToSvg([sampleRect, diamond], "#111214");
    expect(svg).toContain("<polygon ");
    expect(svg).toContain("#3b82f6");
  });

  it("omits SVG background rect when board color is transparent and detects dark hex colors", () => {
    const svg = exportSceneToSvg([sampleRect], "transparent");
    expect(svg.match(/<rect /g)?.length).toBe(1);
    expect(svg).not.toContain(`x="60" y="40"`);
    expect(isDarkHexColor("#101114")).toBe(true);
    expect(isDarkHexColor("#f7f8fa")).toBe(false);
  });

  it("rotates SVG output and hit-tests rotated shapes accurately", () => {
    const rotated: CanvasElement = { ...sampleRect, rotation: 45 };
    expect(exportSceneToSvg([rotated], "#101114")).toContain(`transform="rotate(45.0 `);
    const rotatedCenter = rotatePointAround({ x: 170, y: 80 }, { x: 170, y: 125 }, 90);
    expect(Math.round(rotatedCenter.x)).toBe(215);
    expect(Math.round(rotatedCenter.y)).toBe(125);
    expect(hitTestRotationHandle(sampleRect, { x: 170, y: 50 }, 1)).toBe(true);
  });

  it("exports adjustable rectangle borderRadius clamped safely to half min dimension", () => {
    const rounded: CanvasElement = { ...sampleRect, borderRadius: 24 };
    expect(exportSceneToSvg([rounded], "#101114")).toContain(`rx="24"`);
    const overRounded: CanvasElement = { ...sampleRect, width: 40, height: 20, borderRadius: 99 };
    expect(exportSceneToSvg([overRounded], "#101114")).toContain(`rx="10"`);
  });

  it("exports curved arrows as quadratic SVG paths and hit-tests along the curve", () => {
    const curvedArrow: CanvasElement = {
      id: "arr-1",
      type: "arrow",
      x: 100,
      y: 200,
      width: 200,
      height: 0,
      controlOffset: { x: 100, y: -120 },
      headSize: 18,
      stroke: "#3b82f6",
      fill: "transparent",
      strokeWidth: 3,
      opacity: 1,
    };
    const svg = exportSceneToSvg([curvedArrow], "#101114");
    expect(svg).toContain(`Q 200.0 80.0 300.0 200.0`);
    // Apex at t=0.5 is (200, 140), far from the straight chord y=200
    expect(hitTestElement(curvedArrow, { x: 200, y: 140 }, 8)).toBe(true);
    expect(hitTestElement(curvedArrow, { x: 200, y: 200 }, 8)).toBe(false);
    expect(getElementBounds(curvedArrow).y).toBeLessThanOrEqual(142);
  });

  it("exports horizontal and vertical flip transforms and hit-tests flipped elements accurately", () => {
    const flippedLine: CanvasElement = {
      id: "line-flip",
      type: "line",
      x: 100,
      y: 100,
      width: 100,
      height: 100, // unflipped diagonal: (100,100) -> (200,200)
      flipX: true, // flipped horizontally around (150,150): (200,100) -> (100,200)
      stroke: "#f8fafc",
      fill: "transparent",
      strokeWidth: 2,
      opacity: 1,
    };
    const svgH = exportSceneToSvg([flippedLine], "#101114");
    expect(svgH).toContain("scale(-1 1)");
    expect(hitTestElement(flippedLine, { x: 200, y: 100 }, 8)).toBe(true);
    expect(hitTestElement(flippedLine, { x: 100, y: 100 }, 8)).toBe(false);

    const flippedBoth: CanvasElement = { ...flippedLine, flipY: true };
    expect(exportSceneToSvg([flippedBoth], "#101114")).toContain("scale(-1 -1)");
  });
});
