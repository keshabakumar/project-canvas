export interface AlphaBounds {
  /** Inclusive leftmost opaque pixel column. */
  left: number;
  /** Inclusive topmost opaque pixel row. */
  top: number;
  /** Exclusive rightmost opaque pixel column. */
  right: number;
  /** Exclusive bottommost opaque pixel row. */
  bottom: number;
}

const SVG_DATA_URL_PREFIX = "data:image/svg+xml;utf8,";

export interface CroppedSvgDataUrl {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Finds the tight bounding box of pixels with meaningful alpha in an RGBA buffer.
 * Returns null when every pixel is effectively transparent.
 */
export function findOpaqueBounds(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 8,
): AlphaBounds | null {
  if (width <= 0 || height <= 0) return null;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      if (rgba[rowOffset + x * 4 + 3]! <= alphaThreshold) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (maxX < 0 || maxY < 0) return null;
  return { left: minX, top: minY, right: maxX + 1, bottom: maxY + 1 };
}

/**
 * Rewrites an SVG data URL's root viewBox / width / height to a tight crop.
 * Keeping the original vector markup means trimmed icons remain crisp at any zoom.
 */
export function cropSvgDataUrlToBounds(
  dataUrl: string,
  bounds: AlphaBounds,
  pixelWidth: number,
  pixelHeight: number,
  paddingSourcePx = 0,
): CroppedSvgDataUrl | null {
  if (
    !dataUrl.startsWith(SVG_DATA_URL_PREFIX) ||
    pixelWidth <= 0 ||
    pixelHeight <= 0 ||
    bounds.right <= bounds.left ||
    bounds.bottom <= bounds.top
  ) {
    return null;
  }

  let svg: string;
  try {
    svg = decodeURIComponent(dataUrl.slice(SVG_DATA_URL_PREFIX.length));
  } catch {
    return null;
  }

  const rootMatch = /^<svg\b[^>]*>/i.exec(svg);
  if (!rootMatch) return null;
  const rootTag = rootMatch[0];

  const readAttr = (name: string): string | null => {
    const match = new RegExp(`\\b${name}="([^"]*)"`, "i").exec(rootTag);
    return match?.[1] ?? null;
  };

  const viewBoxParts = readAttr("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  if (
    !viewBoxParts ||
    viewBoxParts.length !== 4 ||
    viewBoxParts.some((value) => !Number.isFinite(value)) ||
    viewBoxParts[2]! <= 0 ||
    viewBoxParts[3]! <= 0
  ) {
    return null;
  }

  const [vbX, vbY, vbW, vbH] = viewBoxParts as [number, number, number, number];
  const left = Math.max(0, bounds.left - paddingSourcePx);
  const top = Math.max(0, bounds.top - paddingSourcePx);
  const right = Math.min(pixelWidth, bounds.right + paddingSourcePx);
  const bottom = Math.min(pixelHeight, bounds.bottom + paddingSourcePx);
  if (right <= left || bottom <= top) return null;

  const cropX = vbX + (left / pixelWidth) * vbW;
  const cropY = vbY + (top / pixelHeight) * vbH;
  const cropW = ((right - left) / pixelWidth) * vbW;
  const cropH = ((bottom - top) / pixelHeight) * vbH;

  const parseSize = (attr: string | null): number | null => {
    if (!attr) return null;
    const value = Number.parseFloat(attr);
    return Number.isFinite(value) && value > 0 ? value : null;
  };

  const originalWidth = parseSize(readAttr("width")) ?? pixelWidth;
  const originalHeight = parseSize(readAttr("height")) ?? pixelHeight;
  const nextWidth = Math.max(1, Math.round(cropW * (originalWidth / vbW)));
  const nextHeight = Math.max(1, Math.round(cropH * (originalHeight / vbH)));

  const round = (value: number): number => Math.round(value * 100) / 100;
  const nextRoot = rootTag
    .replace(/\swidth="[^"]*"/i, ` width="${nextWidth}"`)
    .replace(/\sheight="[^"]*"/i, ` height="${nextHeight}"`)
    .replace(
      /\sviewBox="[^"]*"/i,
      ` viewBox="${round(cropX)} ${round(cropY)} ${round(cropW)} ${round(cropH)}"`,
    );

  const nextSvg = svg.replace(rootTag, nextRoot);
  return {
    dataUrl: `${SVG_DATA_URL_PREFIX}${encodeURIComponent(nextSvg)}`,
    width: nextWidth,
    height: nextHeight,
  };
}
