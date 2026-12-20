import { describe, expect, it } from "vitest";
import {
  STICKY_MIN_HEIGHT,
  STICKY_MIN_WIDTH,
  TEXT_PADDING_X,
  TEXT_PADDING_Y,
  computeStickyAutoSize,
  computeTextAutoSize,
  fitTextFontSize,
  textFontSpec,
  textLineHeight,
} from "./text-layout";

const measureMono = (text: string, fontSize: number): number =>
  text.length * fontSize * 0.5;

describe("text layout", () => {
  it("auto-sizes a single line tightly around the measured text", () => {
    const size = computeTextAutoSize("Hello", 18, measureMono);
    expect(size.width).toBe(Math.ceil(5 * 9 + TEXT_PADDING_X * 2));
    expect(size.height).toBe(
      Math.ceil(textLineHeight(18) + TEXT_PADDING_Y * 2),
    );
    expect(size.lineCount).toBe(1);
  });

  it("grows height with explicit newlines while fitting the longest line", () => {
    const size = computeTextAutoSize("Hi\nThere", 18, measureMono);
    expect(size.width).toBe(Math.ceil(5 * 9 + TEXT_PADDING_X * 2));
    expect(size.height).toBe(
      Math.ceil(2 * textLineHeight(18) + TEXT_PADDING_Y * 2),
    );
    expect(size.lineCount).toBe(2);
  });

  it("keeps a minimum usable width for very short text", () => {
    const size = computeTextAutoSize("I", 18, measureMono);
    expect(size.width).toBeGreaterThanOrEqual(24);
  });

  it("shrinks the font size when the text box is resized smaller", () => {
    const auto = computeTextAutoSize("Hello", 18, measureMono);
    const fitted = fitTextFontSize(
      "Hello",
      auto.width / 2,
      auto.height / 2,
      measureMono,
    );
    expect(fitted).toBeLessThan(18);
    expect(fitted).toBeGreaterThan(2);
    expect(measureMono("Hello", fitted)).toBeLessThanOrEqual(
      auto.width / 2 - TEXT_PADDING_X * 2 + 0.01,
    );
    expect(textLineHeight(fitted)).toBeLessThanOrEqual(
      auto.height / 2 - TEXT_PADDING_Y * 2 + 0.01,
    );
  });

  it("restores the natural font size when the box is enlarged back", () => {
    const auto = computeTextAutoSize("Hello", 18, measureMono);
    const fitted = fitTextFontSize(
      "Hello",
      auto.width,
      auto.height,
      measureMono,
    );
    expect(fitted).toBeGreaterThanOrEqual(17.9);
    expect(fitted).toBeLessThanOrEqual(18.1);
  });

  it("fits multiline text using both width and height constraints", () => {
    const smallHeight = fitTextFontSize(
      "Hello\nWorld",
      200,
      textLineHeight(10) * 2 + TEXT_PADDING_Y * 2 + 0.01,
      measureMono,
    );
    expect(smallHeight).toBeLessThanOrEqual(10);
    const smallWidth = fitTextFontSize("Hello\nWorld", 30, 200, measureMono);
    expect(smallWidth).toBeLessThanOrEqual(10.4);
    expect(smallWidth).toBeGreaterThan(10);
    expect(
      fitTextFontSize("Hello\nWorld", 1000, 1000, measureMono),
    ).toBeGreaterThan(18);
  });

  it("auto-sizes sticky notes as text grows and shrinks back to minimums", () => {
    const empty = computeStickyAutoSize("", measureMono);
    expect(empty.width).toBe(STICKY_MIN_WIDTH);
    expect(empty.height).toBe(STICKY_MIN_HEIGHT);

    const tall = computeStickyAutoSize(
      "Line 1\nLine 2\nLine 3\nLine 4\nLine 5\nLine 6",
      measureMono,
    );
    expect(tall.height).toBeGreaterThan(STICKY_MIN_HEIGHT);

    const wide = computeStickyAutoSize(
      "This is a fairly long sticky note sentence on one line",
      measureMono,
    );
    expect(wide.width).toBeGreaterThan(STICKY_MIN_WIDTH);

    expect(textFontSpec(18, 700, "serif", true)).toContain("italic 700 18px Georgia");
    expect(textFontSpec(18, 500, "mono", false)).toContain("Consolas");
  });
});
