export type TextFontStyle = "sans" | "serif" | "mono" | "handwriting" | "display";

export interface TextFontOption {
  id: TextFontStyle;
  label: string;
  cssFamily: string;
}

export const TEXT_FONT_OPTIONS: TextFontOption[] = [
  { id: "sans", label: "Sans", cssFamily: "Inter, 'Segoe UI', -apple-system, sans-serif" },
  { id: "serif", label: "Serif", cssFamily: "Georgia, 'Times New Roman', serif" },
  { id: "mono", label: "Mono", cssFamily: "'JetBrains Mono', Consolas, 'Courier New', monospace" },
  { id: "handwriting", label: "Script", cssFamily: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive" },
  { id: "display", label: "Display", cssFamily: "'Trebuchet MS', 'Arial Black', sans-serif" },
];

export const TEXT_FONT_FAMILY = TEXT_FONT_OPTIONS[0]!.cssFamily;
export const TEXT_FONT_WEIGHT = 500;
export const DEFAULT_TEXT_FONT_SIZE = 18;
export const TEXT_LINE_HEIGHT_RATIO = 1.3;
export const TEXT_PADDING_X = 2;
export const TEXT_PADDING_Y = 2;
export const TEXT_MIN_BOX_WIDTH = 24;
export const TEXT_MIN_FONT_SIZE = 2;
export const TEXT_MAX_FONT_SIZE = 400;
export const TEXT_EMPTY_PLACEHOLDER = "Type text…";

export const STICKY_FONT_SIZE = 13;
export const STICKY_LINE_HEIGHT = 18;
export const STICKY_PADDING_X = 12;
export const STICKY_PADDING_Y = 12;
export const STICKY_MIN_WIDTH = 140;
export const STICKY_MIN_HEIGHT = 80;
export const STICKY_MAX_AUTO_WIDTH = 420;

export function getTextFontFamily(style: TextFontStyle | undefined): string {
  return TEXT_FONT_OPTIONS.find((o) => o.id === style)?.cssFamily ?? TEXT_FONT_FAMILY;
}

export type MeasureTextWidth = (text: string, fontSize: number) => number;

export function textFontSizeValue(fontSize: number): number {
  return Math.round(fontSize * 100) / 100;
}

export function textFontSpec(
  fontSize: number,
  fontWeight = TEXT_FONT_WEIGHT,
  fontFamily: TextFontStyle = "sans",
  fontItalic = false,
): string {
  const italic = fontItalic ? "italic " : "";
  return `${italic}${fontWeight} ${textFontSizeValue(fontSize)}px ${getTextFontFamily(fontFamily)}`;
}

export function textLineHeight(fontSize: number): number {
  return fontSize * TEXT_LINE_HEIGHT_RATIO;
}

export interface AutoTextSize {
  width: number;
  height: number;
  lineHeight: number;
  lineCount: number;
}

/**
 * Measures the natural box needed for the given text at a fixed font size.
 * Width includes all lines; height includes explicit newline breaks.
 */
export function computeTextAutoSize(
  text: string,
  fontSize: number,
  measureWidth: MeasureTextWidth,
): AutoTextSize {
  const lines = text.split("\n");
  const lineHeight = textLineHeight(fontSize);
  let maxLineWidth = 0;
  for (const line of lines) {
    maxLineWidth = Math.max(maxLineWidth, measureWidth(line, fontSize));
  }
  return {
    width: Math.max(
      TEXT_MIN_BOX_WIDTH,
      Math.ceil(maxLineWidth + TEXT_PADDING_X * 2),
    ),
    height: Math.max(
      1,
      Math.ceil(lines.length * lineHeight + TEXT_PADDING_Y * 2),
    ),
    lineHeight,
    lineCount: lines.length,
  };
}

/**
 * Auto-sizes a Sticky Note so its box grows and shrinks smoothly with the typed content,
 * respecting minimum note dimensions and wrapping lines cleanly beyond STICKY_MAX_AUTO_WIDTH.
 */
export function computeStickyAutoSize(
  text: string,
  measureWidth: MeasureTextWidth,
  minWidth = STICKY_MIN_WIDTH,
  minHeight = STICKY_MIN_HEIGHT,
): AutoTextSize {
  const rawLines = text.split("\n");
  let maxLineWidth = 0;
  let visualLineCount = 0;
  const maxContentW = STICKY_MAX_AUTO_WIDTH - STICKY_PADDING_X * 2;

  for (const line of rawLines) {
    const w = measureWidth(line, STICKY_FONT_SIZE);
    maxLineWidth = Math.max(maxLineWidth, Math.min(w, maxContentW));
    visualLineCount += Math.max(1, Math.ceil((w || 1) / Math.max(1, maxContentW)));
  }

  return {
    width: Math.max(minWidth, Math.min(STICKY_MAX_AUTO_WIDTH, Math.ceil(maxLineWidth + STICKY_PADDING_X * 2 + 8))),
    height: Math.max(minHeight, Math.ceil(visualLineCount * STICKY_LINE_HEIGHT + STICKY_PADDING_Y * 2 + 4)),
    lineHeight: STICKY_LINE_HEIGHT,
    lineCount: visualLineCount,
  };
}

/**
 * Picks the largest font size whose measured text block fits inside the box.
 * Used when resizing a text element so shrinking the box shrinks the font.
 */
export function fitTextFontSize(
  text: string,
  boxWidth: number,
  boxHeight: number,
  measureWidth: MeasureTextWidth,
  minFontSize = TEXT_MIN_FONT_SIZE,
  maxFontSize = TEXT_MAX_FONT_SIZE,
): number {
  const lines = text.split("\n");
  const usableWidth = Math.max(1, boxWidth - TEXT_PADDING_X * 2);
  const usableHeight = Math.max(1, boxHeight - TEXT_PADDING_Y * 2);
  const loBound = Math.max(0.5, minFontSize);
  const hiBound = Math.max(loBound, maxFontSize);

  const fits = (size: number): boolean => {
    if (lines.length * textLineHeight(size) > usableHeight + 0.001)
      return false;
    for (const line of lines) {
      if (measureWidth(line, size) > usableWidth + 0.001) return false;
    }
    return true;
  };

  if (fits(hiBound)) return textFontSizeValue(hiBound);
  if (!fits(loBound)) return textFontSizeValue(loBound);

  let low = loBound;
  let high = hiBound;
  for (let i = 0; i < 20; i += 1) {
    const mid = (low + high) / 2;
    if (fits(mid)) low = mid;
    else high = mid;
  }
  return textFontSizeValue(Math.floor(low * 10) / 10);
}
