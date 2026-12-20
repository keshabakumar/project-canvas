import {
  getElementBounds,
  getElementCenter,
  rotatePointAround,
  type Bounds,
  type CanvasElement,
  type CanvasPoint,
} from "./engine";

export interface MinimapTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  contentBounds: Bounds | null;
  viewportBounds: Bounds;
  fitBounds: Bounds;
}

export interface MinimapTransformInput {
  elements: readonly CanvasElement[];
  viewportWidth: number;
  viewportHeight: number;
  zoom: number;
  offset: CanvasPoint;
  mapWidth: number;
  mapHeight: number;
  padding?: number;
}

export function unionBounds(a: Bounds, b: Bounds): Bounds {
  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.width, b.x + b.width);
  const maxY = Math.max(a.y + a.height, b.y + b.height);
  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

export function getViewportWorldBounds(
  viewportWidth: number,
  viewportHeight: number,
  zoom: number,
  offset: CanvasPoint,
): Bounds {
  const safeZoom = zoom > 0 ? zoom : 1;
  const x = -offset.x / safeZoom;
  const y = -offset.y / safeZoom;
  return {
    x: x === 0 ? 0 : x,
    y: y === 0 ? 0 : y,
    width: Math.max(1, viewportWidth) / safeZoom,
    height: Math.max(1, viewportHeight) / safeZoom,
  };
}

export function getElementAabb(el: CanvasElement): Bounds {
  const bounds = getElementBounds(el);
  if (!el.rotation) return bounds;

  const center = getElementCenter(el);
  const corners: CanvasPoint[] = [
    { x: bounds.x, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
    { x: bounds.x, y: bounds.y + bounds.height },
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const corner of corners) {
    const rotated = rotatePointAround(corner, center, el.rotation);
    if (rotated.x < minX) minX = rotated.x;
    if (rotated.y < minY) minY = rotated.y;
    if (rotated.x > maxX) maxX = rotated.x;
    if (rotated.y > maxY) maxY = rotated.y;
  }

  return {
    x: minX,
    y: minY,
    width: Math.max(4, maxX - minX),
    height: Math.max(4, maxY - minY),
  };
}

export function getVisibleContentBounds(elements: readonly CanvasElement[]): Bounds | null {
  let combined: Bounds | null = null;
  for (const el of elements) {
    if (el.visible === false) continue;
    const bounds = getElementAabb(el);
    combined = combined ? unionBounds(combined, bounds) : bounds;
  }
  return combined;
}

export function computeMinimapTransform(input: MinimapTransformInput): MinimapTransform {
  const mapWidth = Math.max(1, input.mapWidth);
  const mapHeight = Math.max(1, input.mapHeight);
  const requestedPadding = input.padding ?? 6;
  const padding = Math.max(0, Math.min(requestedPadding, Math.min(mapWidth, mapHeight) / 4));

  const viewportBounds = getViewportWorldBounds(
    input.viewportWidth,
    input.viewportHeight,
    input.zoom,
    input.offset,
  );
  const contentBounds = getVisibleContentBounds(input.elements);
  const fitBounds = contentBounds ? unionBounds(contentBounds, viewportBounds) : viewportBounds;

  const usableWidth = Math.max(1, mapWidth - padding * 2);
  const usableHeight = Math.max(1, mapHeight - padding * 2);
  const fitWidth = Math.max(1, fitBounds.width);
  const fitHeight = Math.max(1, fitBounds.height);
  const scale = Math.min(usableWidth / fitWidth, usableHeight / fitHeight);

  const offsetX = (mapWidth - fitBounds.width * scale) / 2 - fitBounds.x * scale;
  const offsetY = (mapHeight - fitBounds.height * scale) / 2 - fitBounds.y * scale;

  return {
    scale,
    offsetX,
    offsetY,
    contentBounds,
    viewportBounds,
    fitBounds,
  };
}

export function worldPointToMinimap(pt: CanvasPoint, transform: MinimapTransform): CanvasPoint {
  return {
    x: pt.x * transform.scale + transform.offsetX,
    y: pt.y * transform.scale + transform.offsetY,
  };
}

export function minimapPointToWorld(pt: CanvasPoint, transform: MinimapTransform): CanvasPoint {
  const safeScale = transform.scale > 0 ? transform.scale : 1;
  return {
    x: (pt.x - transform.offsetX) / safeScale,
    y: (pt.y - transform.offsetY) / safeScale,
  };
}

export function computeMinimapNavigationOffset(
  mapPoint: CanvasPoint,
  transform: MinimapTransform,
  viewportWidth: number,
  viewportHeight: number,
  zoom: number,
): CanvasPoint {
  const safeZoom = zoom > 0 ? zoom : 1;
  const worldPoint = minimapPointToWorld(mapPoint, transform);
  return {
    x: Math.max(1, viewportWidth) / 2 - worldPoint.x * safeZoom,
    y: Math.max(1, viewportHeight) / 2 - worldPoint.y * safeZoom,
  };
}
