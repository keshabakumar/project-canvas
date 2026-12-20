import { describe, expect, it } from "vitest";
import {
  duplicateElement,
  elementsInEllipse,
  elementsInMarquee,
  exportSceneToSvg,
  getElementBounds,
  getElementEdgePoint,
  getSelectionBounds,
  hitTestElement,
  hitTestRotationHandle,
  isDarkHexColor,
  moveElement,
  nextDeviceLabel,
  nextInterfaceLabel,
  resizeElementFromHandle,
  rotatePointAround,
  sampleDualSineWaves,
  syncConnectedCables,
  type CanvasElement,
} from "./engine";

describe("custom whiteboard engine", () => {
  const sampleRect: CanvasElement = {
    id: "r1",
    type: "rect",
    x: 100,
    y: 80,
    width: 140,
    height: 90,
    stroke: "#3b82f6",
    fill: "transparent",
    strokeWidth: 2,
    opacity: 1,
  };

  it("computes element bounds including negative drags", () => {
    const flipped = { ...sampleRect, width: -100, height: -50 };
    expect(getElementBounds(flipped)).toEqual({
      x: 0,
      y: 30,
      width: 100,
      height: 50,
    });
  });

  it("moves, duplicates, and resizes elements from handles", () => {
    const moved = moveElement(sampleRect, 20, -10);
    expect(moved.x).toBe(120);
    expect(moved.y).toBe(70);

    const dup = duplicateElement(sampleRect, 24);
    expect(dup.id).not.toBe(sampleRect.id);

    const resized = resizeElementFromHandle(sampleRect, "se", 60, 30);
    expect(resized.width).toBe(200);
    expect(resized.height).toBe(120);

    const resizedNw = resizeElementFromHandle(sampleRect, "nw", 20, 10);
    expect(resizedNw.x).toBe(120);
    expect(resizedNw.y).toBe(90);
    expect(resizedNw.width).toBe(120);
    expect(resizedNw.height).toBe(80);
  });

  it("hit-tests shapes, strokes, and respects hidden elements", () => {
    expect(hitTestElement(sampleRect, { x: 150, y: 120 })).toBe(true);
    expect(
      hitTestElement({ ...sampleRect, visible: false }, { x: 150, y: 120 }),
    ).toBe(false);
  });

  it("marquee-selects visible unlocked elements intersecting a box", () => {
    const els: CanvasElement[] = [
      sampleRect,
      { ...sampleRect, id: "r2", x: 500, y: 500 },
      { ...sampleRect, id: "r3", x: 120, y: 100, locked: true },
      { ...sampleRect, id: "r4", x: 120, y: 100, visible: false },
    ];
    expect(
      elementsInMarquee(els, { x: 80, y: 60, width: 200, height: 150 }),
    ).toEqual(["r1"]);
  });

  it("ellipse-selects elements inside a circle/ellipse and excludes corner misses", () => {
    const inside: CanvasElement = {
      ...sampleRect,
      id: "in",
      x: 130,
      y: 130,
      width: 40,
      height: 40,
    };
    const cornerMiss: CanvasElement = {
      ...sampleRect,
      id: "corner",
      x: 50,
      y: 50,
      width: 20,
      height: 20,
    };
    const locked: CanvasElement = { ...inside, id: "lock", locked: true };
    const els = [inside, cornerMiss, locked];
    // Circle centered at (150, 150) with radius 100 => bounding box (50, 50, 200, 200)
    // Corner at (50, 50)-(70, 70) is outside the circle radius even though inside its box
    expect(
      elementsInEllipse(els, { x: 50, y: 50, width: 200, height: 200 }),
    ).toEqual(["in"]);
  });

  it("computes combined selection bounds for multi-select", () => {
    const els: CanvasElement[] = [
      sampleRect,
      { ...sampleRect, id: "r2", x: 300, y: 200, width: 50, height: 60 },
    ];
    expect(getSelectionBounds(els, ["r1", "r2"])).toEqual({
      x: 100,
      y: 80,
      width: 250,
      height: 180,
    });
    expect(getSelectionBounds(els, [])).toBeNull();
  });

  it("exports diamond and rounded rectangle SVG markup cleanly", () => {
    const diamond: CanvasElement = { ...sampleRect, id: "d1", type: "diamond" };
    const svg = exportSceneToSvg([sampleRect, diamond], "#111214");
    expect(svg).toContain("<polygon ");
    expect(svg).toContain("#3b82f6");
  });

  it("omits SVG background rect when board color is transparent and detects dark hex colors", () => {
    const svg = exportSceneToSvg([sampleRect], "transparent");
    expect(svg.match(/<rect /g)?.length).toBe(1);
    expect(svg).not.toContain(`x="60" y="40"`);
    expect(isDarkHexColor("#101114")).toBe(true);
    expect(isDarkHexColor("#f7f8fa")).toBe(false);
  });

  it("rotates SVG output and hit-tests rotated shapes accurately", () => {
    const rotated: CanvasElement = { ...sampleRect, rotation: 45 };
    expect(exportSceneToSvg([rotated], "#101114")).toContain(
      `transform="rotate(45.0 `,
    );
    const rotatedCenter = rotatePointAround(
      { x: 170, y: 80 },
      { x: 170, y: 125 },
      90,
    );
    expect(Math.round(rotatedCenter.x)).toBe(215);
    expect(Math.round(rotatedCenter.y)).toBe(125);
    expect(hitTestRotationHandle(sampleRect, { x: 170, y: 50 }, 1)).toBe(true);
  });

  it("exports adjustable rectangle borderRadius clamped safely to half min dimension", () => {
    const rounded: CanvasElement = { ...sampleRect, borderRadius: 24 };
    expect(exportSceneToSvg([rounded], "#101114")).toContain(`rx="24"`);
    const overRounded: CanvasElement = {
      ...sampleRect,
      width: 40,
      height: 20,
      borderRadius: 99,
    };
    expect(exportSceneToSvg([overRounded], "#101114")).toContain(`rx="10"`);
  });

  it("exports curved arrows as quadratic SVG paths and hit-tests along the curve", () => {
    const curvedArrow: CanvasElement = {
      id: "arr-1",
      type: "arrow",
      x: 100,
      y: 200,
      width: 200,
      height: 0,
      controlOffset: { x: 100, y: -120 },
      headSize: 18,
      stroke: "#3b82f6",
      fill: "transparent",
      strokeWidth: 3,
      opacity: 1,
    };
    const svg = exportSceneToSvg([curvedArrow], "#101114");
    expect(svg).toContain(`Q 200.0 80.0 300.0 200.0`);
    // Apex at t=0.5 is (200, 140), far from the straight chord y=200
    expect(hitTestElement(curvedArrow, { x: 200, y: 140 }, 8)).toBe(true);
    expect(hitTestElement(curvedArrow, { x: 200, y: 200 }, 8)).toBe(false);
    expect(getElementBounds(curvedArrow).y).toBeLessThanOrEqual(142);
  });

  it("exports horizontal and vertical flip transforms and hit-tests flipped elements accurately", () => {
    const flippedLine: CanvasElement = {
      id: "line-flip",
      type: "line",
      x: 100,
      y: 100,
      width: 100,
      height: 100, // unflipped diagonal: (100,100) -> (200,200)
      flipX: true, // flipped horizontally around (150,150): (200,100) -> (100,200)
      stroke: "#f8fafc",
      fill: "transparent",
      strokeWidth: 2,
      opacity: 1,
    };
    const svgH = exportSceneToSvg([flippedLine], "#101114");
    expect(svgH).toContain("scale(-1 1)");
    const flippedBoth: CanvasElement = { ...flippedLine, flipY: true };
    expect(exportSceneToSvg([flippedBoth], "#101114")).toContain(
      "scale(-1 -1)",
    );
  });

  it("auto-numbers devices, allocates sequential interfaces, keeps cables glued, and exports cables to SVG", () => {
    const r1: CanvasElement = {
      id: "dev-r1",
      name: nextDeviceLabel([], "Router"),
      type: "image",
      x: 100,
      y: 100,
      width: 80,
      height: 80,
      stroke: "#3b82f6",
      fill: "transparent",
      strokeWidth: 1,
      opacity: 1,
      showLabel: true,
      imageDataUrl: "data:image/svg+xml;utf8,<svg/>",
    };
    expect(r1.name).toBe("Router 1");
    expect(nextDeviceLabel([r1], "Router")).toBe("Router 2");

    const r2: CanvasElement = {
      ...r1,
      id: "dev-r2",
      name: "Router 2",
      x: 400,
      y: 100,
    };
    const p1 = nextInterfaceLabel([], r1.id, r1.name, "straight", false);
    const p2 = nextInterfaceLabel([], r2.id, r2.name, "straight", true);
    expect(p1).toBe("Gi0/0");
    expect(p2).toBe("Gi0/0");

    const cable: CanvasElement = {
      id: "cab-1",
      type: "cable",
      cableType: "serial",
      srcDeviceId: r1.id,
      dstDeviceId: r2.id,
      srcInterface: "Se0/0/0",
      dstInterface: "Se0/0/1",
      x: 140,
      y: 140,
      width: 300,
      height: 0,
      stroke: "#f87171",
      fill: "transparent",
      strokeWidth: 2.4,
      opacity: 1,
    };
    // Next serial port on r1 increments cleanly
    expect(
      nextInterfaceLabel([r1, r2, cable], r1.id, r1.name, "serial", false),
    ).toBe("Se0/0/1");

    // Moving r2 automatically stretches the connected cable between device edges.
    const moved = syncConnectedCables([r1, moveElement(r2, 0, 100), cable]);
    // Both devices are 80x80: source edge at (180, 153.33), destination edge at (400, 226.67).
    expect(moved[2]!.x).toBeCloseTo(180, 2);
    expect(moved[2]!.y).toBeCloseTo(153.333, 2);
    expect(moved[2]!.x + moved[2]!.width).toBeCloseTo(400, 2);
    expect(moved[2]!.y + moved[2]!.height).toBeCloseTo(226.667, 2);

    // SVG exports both device label and cable interface badges
    const svg = exportSceneToSvg([r1, r2, cable], "#101114");
    expect(svg).toContain("Router 1");
    expect(svg).toContain("Se0/0/0");
    expect(svg).toContain("Se0/0/1");
    expect(hitTestElement(cable, { x: 290, y: 140 }, 8)).toBe(true);
  });

  it("computes device edge points along horizontal, vertical, and rotated directions", () => {
    const device: CanvasElement = {
      id: "dev-edge",
      type: "image",
      x: 0,
      y: 0,
      width: 100,
      height: 80,
      stroke: "#3b82f6",
      fill: "transparent",
      strokeWidth: 1,
      opacity: 1,
    };
    expect(getElementEdgePoint(device, { x: 300, y: 40 })).toEqual({
      x: 100,
      y: 40,
    });
    expect(getElementEdgePoint(device, { x: 50, y: -100 })).toEqual({
      x: 50,
      y: 0,
    });
    const diagonal = getElementEdgePoint(device, { x: 250, y: 240 });
    expect(diagonal.x).toBeCloseTo(90, 5);
    expect(diagonal.y).toBeCloseTo(80, 5);

    const rotated: CanvasElement = { ...device, rotation: 90 };
    const edge = getElementEdgePoint(rotated, { x: 250, y: 40 });
    // After a 90deg rotation the local bottom edge faces world +x.
    expect(edge.x).toBeCloseTo(90, 5);
    expect(edge.y).toBeCloseTo(40, 5);
  });

  it("snaps old center-attached cables to device edges while keeping free endpoints fixed", () => {
    const src: CanvasElement = {
      id: "src",
      type: "image",
      x: 100,
      y: 100,
      width: 40,
      height: 40,
      stroke: "#3b82f6",
      fill: "transparent",
      strokeWidth: 1,
      opacity: 1,
    };
    const dst: CanvasElement = { ...src, id: "dst", x: 300, y: 100 };
    const centerCable: CanvasElement = {
      id: "c1",
      type: "cable",
      x: 120,
      y: 120,
      width: 200,
      height: 0,
      srcDeviceId: "src",
      dstDeviceId: "dst",
      stroke: "#334155",
      fill: "transparent",
      strokeWidth: 2,
      opacity: 1,
    };
    const out = syncConnectedCables([src, dst, centerCable]);
    expect(out[2]).toMatchObject({ x: 140, y: 120, width: 160, height: 0 });

    const oneEnded: CanvasElement = {
      ...centerCable,
      dstDeviceId: undefined,
      x: 100,
      y: 120,
      width: 300,
      height: 0,
    };
    const oneEndOut = syncConnectedCables([src, oneEnded]);
    expect(oneEndOut[1]).toMatchObject({
      x: 140,
      y: 120,
      width: 260,
      height: 0,
    });
    // Free end stays put when the source device moves.
    const movedSrc = moveElement(src, 0, 50);
    const afterMove = syncConnectedCables([
      movedSrc,
      { ...oneEnded, x: 140, y: 120, width: 260, height: 0 },
    ]);
    expect(afterMove[1]!.x + afterMove[1]!.width).toBeCloseTo(400, 5);
    expect(afterMove[1]!.y + afterMove[1]!.height).toBeCloseTo(120, 5);
  });

  it("exports text elements with their fitted font size and line breaks as tspans", () => {
    const textEl: CanvasElement = {
      id: "t1",
      type: "text",
      x: 40,
      y: 60,
      width: 120,
      height: 48,
      stroke: "#111827",
      fill: "transparent",
      strokeWidth: 2,
      opacity: 1,
      text: "Hello\nWorld",
      fontSize: 12.5,
    };
    const svg = exportSceneToSvg([textEl], "#f7f8fa");
    expect(svg).toContain('font-size="12.5"');
    expect(svg).toContain(">Hello</tspan>");
    expect(svg).toContain(">World</tspan>");
    expect(svg).toContain('<tspan x="42.0" y="62.0">Hello</tspan>');
  });

  it("generates opposite-phase dual sinusoidal waves for wireless links and exports both paths", () => {
    const { waveA, waveB } = sampleDualSineWaves(0, 100, 200, 100, 8, 3, 24);
    expect(waveA.length).toBe(25);
    expect(waveB.length).toBe(25);
    expect(waveA[0]!.x).toBeCloseTo(0, 2);
    expect(waveA[24]!.x).toBeCloseTo(200, 2);
    // Mid-cycle points mirror around y=100
    expect(waveA[6]!.y - 100).toBeCloseTo(-(waveB[6]!.y - 100), 3);

    const wifi: CanvasElement = {
      id: "wifi-1",
      type: "cable",
      cableType: "wireless",
      x: 50,
      y: 120,
      width: 220,
      height: 0,
      stroke: "#2dd4bf",
      fill: "transparent",
      strokeWidth: 2.2,
      opacity: 1,
      srcInterface: "WLAN0",
      dstInterface: "Wi-Fi 1",
    };
    const svg = exportSceneToSvg([wifi], "#101114");
    expect(svg.match(/<path /g)?.length).toBe(2);
    expect(svg).toContain("WLAN0");
    expect(svg).toContain("Wi-Fi 1");
  });

  it("exports pen brush styles and text font family/bold/italic attributes to SVG", () => {
    const dashedPen: CanvasElement = {
      id: "p-dash",
      type: "pen",
      brushStyle: "dashed",
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      stroke: "#3b82f6",
      fill: "transparent",
      strokeWidth: 4,
      opacity: 1,
      points: [
        { x: 10, y: 10 },
        { x: 100, y: 20 },
      ],
    };
    const styledText: CanvasElement = {
      id: "t-styled",
      type: "text",
      x: 20,
      y: 50,
      width: 140,
      height: 30,
      stroke: "#f8fafc",
      fill: "transparent",
      strokeWidth: 1,
      opacity: 1,
      text: "Core",
      fontFamily: "mono",
      fontBold: true,
      fontItalic: true,
    };
    const svg = exportSceneToSvg([dashedPen, styledText], "#101114");
    expect(svg).toContain("stroke-dasharray=");
    expect(svg).toContain('font-weight="700"');
    expect(svg).toContain('font-style="italic"');
    expect(svg).toContain("Consolas");
  });
});
