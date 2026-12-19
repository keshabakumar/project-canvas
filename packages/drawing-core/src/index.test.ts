import { describe, expect, it } from "vitest";
import {
  clampScaledRect,
  distanceBetween,
  getToolCursor,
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

  it("recognizes a straight single-stroke hook arrow (shaft -> tip -> wing)", () => {
    const sampleSeg = (a: { x: number; y: number }, b: { x: number; y: number }, n = 10) =>
      Array.from({ length: n }, (_, i) => ({
        x: a.x + ((b.x - a.x) * i) / n,
        y: a.y + ((b.y - a.y) * i) / n,
      }));
    const pts = [
      ...sampleSeg({ x: 40, y: 100 }, { x: 240, y: 100 }, 16),
      ...sampleSeg({ x: 240, y: 100 }, { x: 210, y: 120 }, 6),
      { x: 210, y: 120 },
    ];
    const shape = recognizeShapeFromStroke(pts);
    expect(shape?.kind).toBe("arrow");
    if (shape?.kind === "arrow") {
      expect(shape.control).toBeUndefined();
      expect(shape.end.x).toBeGreaterThan(230);
    }
  });

  it("recognizes a straight backtrack V/Z arrow drawn in one stroke", () => {
    const sampleSeg = (a: { x: number; y: number }, b: { x: number; y: number }, n = 10) =>
      Array.from({ length: n }, (_, i) => ({
        x: a.x + ((b.x - a.x) * i) / n,
        y: a.y + ((b.y - a.y) * i) / n,
      }));
    const pts = [
      ...sampleSeg({ x: 40, y: 100 }, { x: 220, y: 100 }, 16),
      ...sampleSeg({ x: 220, y: 100 }, { x: 195, y: 82 }, 5),
      ...sampleSeg({ x: 195, y: 82 }, { x: 240, y: 100 }, 6),
      ...sampleSeg({ x: 240, y: 100 }, { x: 205, y: 122 }, 5),
      { x: 205, y: 122 },
    ];
    const shape = recognizeShapeFromStroke(pts);
    expect(shape?.kind).toBe("arrow");
    if (shape?.kind === "arrow") {
      expect(shape.control).toBeUndefined();
      expect(shape.end.x).toBeGreaterThan(230);
    }
  });

  it("recognizes a curved single-stroke arrow (arc -> tip -> hook)", () => {
    const sampleQuad = (
      p0: { x: number; y: number },
      c: { x: number; y: number },
      p2: { x: number; y: number },
      n = 20,
    ) =>
      Array.from({ length: n }, (_, i) => {
        const t = i / n;
        const u = 1 - t;
        return {
          x: u * u * p0.x + 2 * u * t * c.x + t * t * p2.x,
          y: u * u * p0.y + 2 * u * t * c.y + t * t * p2.y,
        };
      });
    const pts = [
      ...sampleQuad({ x: 40, y: 180 }, { x: 130, y: 80 }, { x: 240, y: 130 }, 24),
      { x: 240, y: 130 },
      { x: 230, y: 138 },
      { x: 218, y: 146 },
      { x: 210, y: 152 },
    ];
    const shape = recognizeShapeFromStroke(pts);
    expect(shape?.kind).toBe("arrow");
    if (shape?.kind === "arrow") {
      expect(shape.control).toBeDefined();
      expect(shape.control!.y).toBeLessThan(115);
    }
  });

  it("recognizes a curved arrow with backtrack two-wing arrowhead", () => {
    const sampleQuad = (
      p0: { x: number; y: number },
      c: { x: number; y: number },
      p2: { x: number; y: number },
      n = 20,
    ) =>
      Array.from({ length: n }, (_, i) => {
        const t = i / n;
        const u = 1 - t;
        return {
          x: u * u * p0.x + 2 * u * t * c.x + t * t * p2.x,
          y: u * u * p0.y + 2 * u * t * c.y + t * t * p2.y,
        };
      });
    const pts = [
      ...sampleQuad({ x: 50, y: 200 }, { x: 120, y: 90 }, { x: 220, y: 120 }, 22),
      { x: 205, y: 105 },
      { x: 196, y: 98 },
      { x: 212, y: 108 },
      { x: 232, y: 122 },
      { x: 218, y: 138 },
      { x: 208, y: 148 },
    ];
    const shape = recognizeShapeFromStroke(pts);
    expect(shape?.kind).toBe("arrow");
    if (shape?.kind === "arrow") {
      expect(shape.control).toBeDefined();
      expect(shape.end.x).toBeGreaterThan(220);
    }
  });

  it("does not misclassify a plain curved arc without an arrowhead as an arrow", () => {
    const pts = Array.from({ length: 24 }, (_, i) => {
      const t = i / 23;
      const u = 1 - t;
      return {
        x: u * u * 40 + 2 * u * t * 140 + t * t * 240,
        y: u * u * 180 + 2 * u * t * 80 + t * t * 180,
      };
    });
    expect(recognizeShapeFromStroke(pts)).toBeNull();
  });

  it("returns tool-specific SVG data-URL cursors for eraser, pen, marker, and shapes", () => {
    expect(getToolCursor("eraser")).toContain("data:image/svg+xml");
    expect(getToolCursor("pen", "#3b82f6")).toContain("data:image/svg+xml");
    expect(getToolCursor("marker", "#eab308")).toContain("data:image/svg+xml");
    expect(getToolCursor("highlighter", "#eab308")).toContain("data:image/svg+xml");
    expect(getToolCursor("marquee")).toContain("data:image/svg+xml");
    expect(getToolCursor("circle-select")).toContain("data:image/svg+xml");
    expect(getToolCursor("arrow")).toContain("data:image/svg+xml");
    expect(getToolCursor("rect")).toContain("data:image/svg+xml");
    expect(getToolCursor("ellipse")).toContain("data:image/svg+xml");
    expect(getToolCursor("sticky")).toContain("data:image/svg+xml");
    expect(getToolCursor("select")).toBe("default");
    expect(getToolCursor("pan")).toBe("grab");
    expect(getToolCursor("text")).toBe("text");
    expect(getToolCursor("pen", "transparent")).toContain("data:image/svg+xml");
  });
});
