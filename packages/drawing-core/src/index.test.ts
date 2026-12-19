import { describe, expect, it } from "vitest";
import {
  clampScaledRect,
  distanceBetween,
  hitTestStroke,
  pointToSegmentDistance,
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
