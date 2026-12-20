import { describe, expect, it } from "vitest";
import {
  BUILT_IN_OBJECT_MAX_DIMENSION,
  computePlacedImageSize,
} from "./object-library";

describe("object placement sizing", () => {
  it("scales labeled built-in devices down to the compact default", () => {
    const size = computePlacedImageSize(92, 60, true);
    expect(Math.max(size.width, size.height)).toBe(
      BUILT_IN_OBJECT_MAX_DIMENSION,
    );
    expect(size.width).toBe(44);
    expect(size.height).toBe(29);
  });

  it("preserves tall aspect ratios for labeled devices and does not upscale tiny icons", () => {
    const tall = computePlacedImageSize(30, 90, true);
    expect(tall.height).toBe(44);
    expect(tall.width).toBe(16);

    const tiny = computePlacedImageSize(24, 24, true);
    expect(tiny).toEqual({ width: 24, height: 24 });
  });

  it("keeps the roomier default for uploaded unlabeled images", () => {
    expect(computePlacedImageSize(1000, 500, false)).toEqual({
      width: 240,
      height: 120,
    });
    expect(computePlacedImageSize(120, 60, false)).toEqual({
      width: 120,
      height: 60,
    });
    expect(computePlacedImageSize(20, 20, false)).toEqual({
      width: 64,
      height: 64,
    });
  });
});
