import { describe, expect, it } from "vitest";
import { cropSvgDataUrlToBounds, findOpaqueBounds } from "./image-trim";

function makeRgba(
  width: number,
  height: number,
  opaque: Array<[number, number]>,
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y] of opaque) {
    const index = (y * width + x) * 4;
    data[index] = 255;
    data[index + 1] = 255;
    data[index + 2] = 255;
    data[index + 3] = 255;
  }
  return data;
}

describe("findOpaqueBounds", () => {
  it("returns the tight inclusive-to-exclusive box of visible pixels", () => {
    const data = makeRgba(8, 6, [
      [2, 1],
      [5, 1],
      [4, 4],
    ]);
    expect(findOpaqueBounds(data, 8, 6)).toEqual({
      left: 2,
      top: 1,
      right: 6,
      bottom: 5,
    });
  });

  it("ignores pixels at or below the alpha threshold", () => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    data[(1 * 4 + 1) * 4 + 3] = 8;
    data[(2 * 4 + 2) * 4 + 3] = 9;
    expect(findOpaqueBounds(data, 4, 4, 8)).toEqual({
      left: 2,
      top: 2,
      right: 3,
      bottom: 3,
    });
  });

  it("returns null when the buffer is fully transparent", () => {
    expect(findOpaqueBounds(new Uint8ClampedArray(4 * 4 * 4), 4, 4)).toBeNull();
  });
});

describe("cropSvgDataUrlToBounds", () => {
  const prefix = "data:image/svg+xml;utf8,";
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64" fill="none"><rect x="8" y="16" width="48" height="32" fill="#000"/></svg>';
  const dataUrl = `${prefix}${encodeURIComponent(svg)}`;

  it("tightens the viewBox and keeps the aspect dimensions", () => {
    const result = cropSvgDataUrlToBounds(
      dataUrl,
      { left: 16, top: 32, right: 112, bottom: 96 },
      128,
      128,
      0,
    );
    expect(result).not.toBeNull();
    expect(result!.width).toBe(96);
    expect(result!.height).toBe(64);
    const decoded = decodeURIComponent(result!.dataUrl.slice(prefix.length));
    expect(decoded).toContain('width="96" height="64"');
    expect(decoded).toContain('viewBox="8 16 48 32"');
    expect(decoded).toContain('<rect x="8" y="16" width="48" height="32"');
  });

  it("adds padding in source pixels and clamps to the source edges", () => {
    const result = cropSvgDataUrlToBounds(
      dataUrl,
      { left: 0, top: 0, right: 128, bottom: 128 },
      128,
      128,
      4,
    );
    expect(result).not.toBeNull();
    expect(result!.width).toBe(128);
    expect(result!.height).toBe(128);
    const decoded = decodeURIComponent(result!.dataUrl.slice(prefix.length));
    expect(decoded).toContain('viewBox="0 0 64 64"');
  });

  it("rejects non-SVG or invalid viewBox inputs", () => {
    expect(
      cropSvgDataUrlToBounds(
        "data:image/png;base64,abc",
        { left: 0, top: 0, right: 2, bottom: 2 },
        4,
        4,
      ),
    ).toBeNull();
    expect(
      cropSvgDataUrlToBounds(
        dataUrl,
        { left: 0, top: 0, right: 2, bottom: 2 },
        0,
        4,
      ),
    ).toBeNull();
  });
});
