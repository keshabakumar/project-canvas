import { describe, expect, it } from "vitest";
import type { CanvasElement } from "./engine";
import {
  getCableInterfaceAnchors,
  getCableInterfaceWorldAnchors,
  getDeviceLabelAnchor,
  getDeviceLabelWorldAnchor,
  hitTestCableInterfaceBadge,
  hitTestDeviceLabel,
} from "./network-labels";

const device: CanvasElement = {
  id: "dev-1",
  name: "Cloud 1",
  type: "image",
  x: 100,
  y: 100,
  width: 44,
  height: 30,
  stroke: "#3b82f6",
  fill: "transparent",
  strokeWidth: 1,
  opacity: 1,
  showLabel: true,
  imageDataUrl: "data:image/svg+xml;utf8,<svg/>",
};

const cable: CanvasElement = {
  id: "cab-1",
  type: "cable",
  cableType: "straight",
  x: 100,
  y: 200,
  width: 300,
  height: 0,
  srcInterface: "Gi0/0",
  dstInterface: "Gi0/1",
  stroke: "#334155",
  fill: "transparent",
  strokeWidth: 2.2,
  opacity: 1,
};

describe("network label geometry", () => {
  it("anchors device labels beneath the image and hit-tests the label pill", () => {
    expect(getDeviceLabelAnchor(device)).toEqual({ x: 122, y: 143 });
    expect(hitTestDeviceLabel(device, { x: 122, y: 143 })).toBe(true);
    expect(hitTestDeviceLabel(device, { x: 122, y: 120 })).toBe(false);
    expect(
      hitTestDeviceLabel({ ...device, showLabel: false }, { x: 122, y: 143 }),
    ).toBe(false);
  });

  it("rotates device label anchors and hit-tests rotated labels", () => {
    const rotated: CanvasElement = { ...device, rotation: 90 };
    const anchor = getDeviceLabelWorldAnchor(rotated);
    // Local offset (0, +13 + 15) below image center rotates 90deg to the left.
    expect(Math.round(anchor.x)).toBe(94);
    expect(Math.round(anchor.y)).toBe(115);
    expect(hitTestDeviceLabel(rotated, anchor)).toBe(true);
  });

  it("places cable interface badges along the line and hit-tests both badges", () => {
    const anchors = getCableInterfaceAnchors(cable);
    expect(anchors.src).toEqual({ x: 172, y: 188 });
    expect(anchors.dst).toEqual({ x: 328, y: 188 });
    expect(hitTestCableInterfaceBadge(cable, { x: 172, y: 188 })).toBe(
      "srcInterface",
    );
    expect(hitTestCableInterfaceBadge(cable, { x: 328, y: 188 })).toBe(
      "dstInterface",
    );
    expect(hitTestCableInterfaceBadge(cable, { x: 250, y: 200 })).toBeNull();
  });

  it("omits badges for short cables and respects rotation transforms", () => {
    expect(getCableInterfaceAnchors({ ...cable, width: 40 })).toEqual({});
    expect(
      hitTestCableInterfaceBadge({ ...cable, width: 40 }, { x: 120, y: 188 }),
    ).toBeNull();

    const rotated: CanvasElement = { ...cable, rotation: 90 };
    const world = getCableInterfaceWorldAnchors(rotated);
    expect(world.src).toBeDefined();
    expect(hitTestCableInterfaceBadge(rotated, world.src!)).toBe(
      "srcInterface",
    );
  });
});
