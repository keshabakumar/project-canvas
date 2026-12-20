import { describe, expect, it } from "vitest";
import type { CanvasElement } from "./engine";
import {
  computeMinimapNavigationOffset,
  computeMinimapTransform,
  getElementAabb,
  getViewportWorldBounds,
  minimapPointToWorld,
  worldPointToMinimap,
} from "./minimap-utils";

function makeRect(overrides: Partial<CanvasElement> = {}): CanvasElement {
  return {
    id: "r1",
    type: "rect",
    x: 400,
    y: 300,
    width: 200,
    height: 100,
    stroke: "#3b82f6",
    fill: "transparent",
    strokeWidth: 2,
    opacity: 1,
    ...overrides,
  };
}

describe("whiteboard minimap geometry", () => {
  it("derives the visible world rectangle from zoom and pan offset", () => {
    expect(
      getViewportWorldBounds(1000, 600, 2, { x: -200, y: -100 }),
    ).toEqual({
      x: 100,
      y: 50,
      width: 500,
      height: 300,
    });
  });

  it("fits both content and the current viewport inside the map with padding", () => {
    const transform = computeMinimapTransform({
      elements: [makeRect()],
      viewportWidth: 1000,
      viewportHeight: 600,
      zoom: 1,
      offset: { x: 0, y: 0 },
      mapWidth: 180,
      mapHeight: 108,
      padding: 6,
    });

    expect(transform.contentBounds).toEqual({ x: 400, y: 300, width: 200, height: 100 });
    expect(transform.fitBounds).toEqual({ x: 0, y: 0, width: 1000, height: 600 });
    expect(transform.scale).toBeCloseTo(Math.min(168 / 1000, 96 / 600));

    const topLeft = worldPointToMinimap({ x: 0, y: 0 }, transform);
    const bottomRight = worldPointToMinimap({ x: 1000, y: 600 }, transform);
    expect(topLeft.x).toBeGreaterThanOrEqual(6 - 1e-6);
    expect(topLeft.y).toBeGreaterThanOrEqual(6 - 1e-6);
    expect(bottomRight.x).toBeLessThanOrEqual(180 - 6 + 1e-6);
    expect(bottomRight.y).toBeLessThanOrEqual(108 - 6 + 1e-6);

    const roundTrip = minimapPointToWorld(worldPointToMinimap({ x: 512, y: 256 }, transform), transform);
    expect(roundTrip.x).toBeCloseTo(512);
    expect(roundTrip.y).toBeCloseTo(256);
  });

  it("ignores hidden elements when computing content bounds", () => {
    const transform = computeMinimapTransform({
      elements: [
        makeRect({ id: "visible", x: 0, y: 0, width: 100, height: 100 }),
        makeRect({ id: "hidden", x: 5000, y: 5000, width: 400, height: 400, visible: false }),
      ],
      viewportWidth: 800,
      viewportHeight: 600,
      zoom: 1,
      offset: { x: 0, y: 0 },
      mapWidth: 180,
      mapHeight: 108,
    });

    expect(transform.contentBounds).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    expect(transform.fitBounds).toEqual({ x: 0, y: 0, width: 800, height: 600 });
  });

  it("includes rotated element corners in its bounding box", () => {
    const bounds = getElementAabb(
      makeRect({ x: 0, y: 0, width: 100, height: 100, rotation: 45 }),
    );
    expect(bounds.width).toBeCloseTo(Math.SQRT2 * 100, 5);
    expect(bounds.height).toBeCloseTo(Math.SQRT2 * 100, 5);
    expect(bounds.x).toBeCloseTo(50 - bounds.width / 2, 5);
    expect(bounds.y).toBeCloseTo(50 - bounds.height / 2, 5);
  });

  it("turns a minimap click into an offset that centers that world point", () => {
    const transform = computeMinimapTransform({
      elements: [makeRect()],
      viewportWidth: 1000,
      viewportHeight: 600,
      zoom: 1,
      offset: { x: 0, y: 0 },
      mapWidth: 180,
      mapHeight: 108,
    });

    const mapPoint = worldPointToMinimap({ x: 500, y: 350 }, transform);
    const offset = computeMinimapNavigationOffset(mapPoint, transform, 1000, 600, 2);

    // After panning, the clicked world point should sit at the viewport center.
    expect(offset.x + 500 * 2).toBeCloseTo(500);
    expect(offset.y + 350 * 2).toBeCloseTo(300);
  });
});
