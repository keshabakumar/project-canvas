import { describe, expect, it } from "vitest";
import {
  clampScaledRect,
  distanceBetween,
  hitTestStroke,
  pointToSegmentDistance,
  recognizeShapeFromStroke,
  shapeToPoints,
} from "./index";

describe("drawing-core geometry", () => {
  it("computes Euclidean distance", () => {
    expect(distanceBetween({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it("computes point-to-segment distance", () => {
    expect(pointToSegmentDistance({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(3);
    expect(pointToSegmentDistance({ x: -3, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
  });

  it("hit-tests a stroke accurately", () => {
    const stroke = {
      id: "s1",
      tool: "pen" as const,
      color: "#ef4444",
      width: 4,
      opacity: 1,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
    };
    expect(hitTestStroke(stroke, { x: 50, y: 5 })).toBe(true);
    expect(hitTestStroke(stroke, { x: 50, y: 40 })).toBe(false);
  });

  it("scales and clamps crop rectangles safely for HiDPI displays", () => {
    expect(clampScaledRect({ x: 100, y: 50, width: 200, height: 100 }, 1.5, 1920, 1080)).toEqual({
      x: 150,
      y: 75,
      width: 300,
      height: 150,
    });
    expect(clampScaledRect({ x: -20, y: 1000, width: 500, height: 400 }, 1, 1280, 1080)).toEqual({
      x: 0,
      y: 1000,
      width: 500,
      height: 80,
    });
  });
});

describe("shape recognition (hold-to-autocorrect)", () => {
  it("recognizes a wobbly hand-drawn circle", () => {
    const pts = Array.from({ length: 40 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2;
      const wobble = i % 2 === 0 ? 4 : -4;
      return {
        x: 200 + (80 + wobble) * Math.cos(a),
        y: 200 + (78 - wobble) * Math.sin(a),
      };
    });
    pts.push({ x: pts[0]!.x + 6, y: pts[0]!.y + 4 });
    const shape = recognizeShapeFromStroke(pts);
    expect(shape?.kind).toBe("circle");
    expect(shape && shapeToPoints(shape).length).toBeGreaterThan(20);
  });

  it("recognizes a hand-drawn triangle", () => {
    const sampleEdge = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Array.from({ length: 8 }, (_, i) => ({
        x: a.x + ((b.x - a.x) * i) / 8,
        y: a.y + ((b.y - a.y) * i) / 8,
      }));
    const pts = [
      ...sampleEdge({ x: 100, y: 20 }, { x: 190, y: 170 }),
      ...sampleEdge({ x: 190, y: 170 }, { x: 20, y: 170 }),
      ...sampleEdge({ x: 20, y: 170 }, { x: 102, y: 24 }),
    ];
    expect(recognizeShapeFromStroke(pts)?.kind).toBe("triangle");
  });

  it("recognizes a hand-drawn rectangle", () => {
    const sampleEdge = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Array.from({ length: 8 }, (_, i) => ({
        x: a.x + ((b.x - a.x) * i) / 8,
        y: a.y + ((b.y - a.y) * i) / 8,
      }));
    const pts = [
      ...sampleEdge({ x: 40, y: 40 }, { x: 240, y: 42 }),
      ...sampleEdge({ x: 240, y: 42 }, { x: 238, y: 150 }),
      ...sampleEdge({ x: 238, y: 150 }, { x: 42, y: 148 }),
      ...sampleEdge({ x: 42, y: 148 }, { x: 40, y: 44 }),
    ];
    expect(recognizeShapeFromStroke(pts)?.kind).toBe("rect");
  });

  it("recognizes a straight line", () => {
    const pts = Array.from({ length: 12 }, (_, i) => ({
      x: 20 + i * 18,
      y: 100 + (i % 2 === 0 ? 2 : -2),
    }));
    expect(recognizeShapeFromStroke(pts)?.kind).toBe("line");
  });

  it("rejects tiny strokes", () => {
    expect(
      recognizeShapeFromStroke([
        { x: 0, y: 0 },
        { x: 5, y: 5 },
        { x: 8, y: 2 },
        { x: 2, y: 0 },
        { x: 0, y: 0 },
      ]),
    ).toBeNull();
  });
});
