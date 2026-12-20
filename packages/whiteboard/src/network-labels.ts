import {
  DEVICE_LABEL_OFFSET_Y,
  getElementBounds,
  getElementCenter,
  rotatePointAround,
  type Bounds,
  type CanvasElement,
  type CanvasPoint,
} from "./engine";

export const DEVICE_LABEL_FONT_SIZE = 11;
export const DEVICE_LABEL_PILL_HEIGHT = 16;
export const CABLE_BADGE_Y_OFFSET = -12;
export const CABLE_BADGE_HEIGHT = 15;
export const CABLE_BADGE_MIN_CABLE_LENGTH = 48;

function localToWorldPoint(el: CanvasElement, local: CanvasPoint): CanvasPoint {
  const center = getElementCenter(el);
  let dx = local.x - center.x;
  let dy = local.y - center.y;
  if (el.flipX) dx = -dx;
  if (el.flipY) dy = -dy;
  if (!el.rotation) return { x: center.x + dx, y: center.y + dy };
  return rotatePointAround(
    { x: center.x + dx, y: center.y + dy },
    center,
    el.rotation,
  );
}

function worldToLocalPoint(el: CanvasElement, world: CanvasPoint): CanvasPoint {
  const center = getElementCenter(el);
  const rotated = el.rotation
    ? rotatePointAround(world, center, -el.rotation)
    : world;
  let dx = rotated.x - center.x;
  let dy = rotated.y - center.y;
  if (el.flipX) dx = -dx;
  if (el.flipY) dy = -dy;
  return { x: center.x + dx, y: center.y + dy };
}

/**
 * Center of the label pill in the image's local (unrotated) coordinate space.
 * Matches the canvas and SVG label positions.
 */
export function getDeviceLabelAnchor(el: CanvasElement): CanvasPoint {
  const b = getElementBounds(el);
  return { x: b.x + b.width / 2, y: b.y + b.height + DEVICE_LABEL_OFFSET_Y };
}

/** Label pill center transformed into world coordinates (accounts for image rotation/flip). */
export function getDeviceLabelWorldAnchor(el: CanvasElement): CanvasPoint {
  return localToWorldPoint(el, getDeviceLabelAnchor(el));
}

/** Rough on-canvas label width; used for hit-testing and inline editor placement. */
export function estimateDeviceLabelWidth(name: string | undefined): number {
  return Math.max(18, Math.ceil((name ?? "").length * 6.4) + 12);
}

export function getDeviceLabelRect(el: CanvasElement): Bounds | null {
  if (el.type !== "image" || el.visible === false) return null;
  const b = getElementBounds(el);
  const anchor = getDeviceLabelAnchor(el);
  const width = Math.max(b.width, estimateDeviceLabelWidth(el.name));
  const height = DEVICE_LABEL_PILL_HEIGHT;
  return { x: anchor.x - width / 2, y: anchor.y - height / 2, width, height };
}

export function hitTestDeviceLabel(
  el: CanvasElement,
  pt: CanvasPoint,
): boolean {
  if (el.type !== "image" || el.visible === false || !el.showLabel || !el.name)
    return false;
  const rect = getDeviceLabelRect(el);
  if (!rect) return false;
  const local = worldToLocalPoint(el, pt);
  return (
    local.x >= rect.x - 2 &&
    local.x <= rect.x + rect.width + 2 &&
    local.y >= rect.y - 2 &&
    local.y <= rect.y + rect.height + 2
  );
}

export interface CableInterfaceAnchors {
  src?: CanvasPoint;
  dst?: CanvasPoint;
}

/**
 * Centers of the From/To interface badges in the cable's local coordinate space.
 * Both anchors are omitted when the cable is too short to display readable badges.
 */
export function getCableInterfaceAnchors(
  el: CanvasElement,
): CableInterfaceAnchors {
  if (el.type !== "cable" || el.visible === false) return {};
  const x2 = el.x + el.width;
  const y2 = el.y + el.height;
  const len = Math.hypot(x2 - el.x, y2 - el.y);
  if (len <= CABLE_BADGE_MIN_CABLE_LENGTH) return {};
  const ux = (x2 - el.x) / len;
  const uy = (y2 - el.y) / len;
  const offsetDist =
    len > 160
      ? Math.min(78, Math.max(66, len * 0.24))
      : Math.max(24, len * 0.28);
  return {
    src: {
      x: el.x + ux * offsetDist,
      y: el.y + uy * offsetDist + CABLE_BADGE_Y_OFFSET,
    },
    dst: {
      x: x2 - ux * offsetDist,
      y: y2 - uy * offsetDist + CABLE_BADGE_Y_OFFSET,
    },
  };
}

/** Badge centers transformed into world coordinates for inline editing/placement. */
export function getCableInterfaceWorldAnchors(
  el: CanvasElement,
): CableInterfaceAnchors {
  const anchors = getCableInterfaceAnchors(el);
  return {
    src: anchors.src ? localToWorldPoint(el, anchors.src) : undefined,
    dst: anchors.dst ? localToWorldPoint(el, anchors.dst) : undefined,
  };
}

export function estimateCableBadgeWidth(text: string | undefined): number {
  return Math.max(20, Math.ceil((text ?? "").length * 6.1) + 10);
}

export function hitTestCableInterfaceBadge(
  el: CanvasElement,
  pt: CanvasPoint,
): "srcInterface" | "dstInterface" | null {
  if (el.type !== "cable" || el.visible === false || el.locked) return null;
  const anchors = getCableInterfaceAnchors(el);
  if (!anchors.src || !anchors.dst) return null;
  const local = worldToLocalPoint(el, pt);
  const hits = (anchor: CanvasPoint, text: string | undefined): boolean => {
    if (!text) return false;
    const width = estimateCableBadgeWidth(text);
    return (
      Math.abs(local.x - anchor.x) <= width / 2 + 2 &&
      Math.abs(local.y - anchor.y) <= CABLE_BADGE_HEIGHT / 2 + 3
    );
  };
  // Destination badge is drawn after the source badge, so test it first.
  if (hits(anchors.dst, el.dstInterface)) return "dstInterface";
  if (hits(anchors.src, el.srcInterface)) return "srcInterface";
  return null;
}
