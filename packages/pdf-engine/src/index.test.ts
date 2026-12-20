import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { exportAnnotatedPdf, hexToPdfRgb } from "./index";

describe("pdf-engine", () => {
  it("converts hex colors to PDF RGB components", () => {
    const color = hexToPdfRgb("#ff0080");
    expect(color.red).toBeCloseTo(1, 2);
    expect(color.green).toBeCloseTo(0, 2);
    expect(color.blue).toBeCloseTo(0.5, 2);
  });

  it("exports text and text-highlight rectangles", async () => {
    const sourceDoc = await PDFDocument.create();
    sourceDoc.addPage([600, 800]);
    const sourceBytes = await sourceDoc.save();

    const exportedBytes = await exportAnnotatedPdf(sourceBytes, {
      1: [
        {
          id: "text-1",
          kind: "text",
          color: "#111827",
          width: 1,
          opacity: 1,
          text: "Placed text",
          fontSize: 14,
          points: [{ x: 0.2, y: 0.3 }],
        },
        {
          id: "text-highlight-1",
          kind: "text-highlight",
          color: "#eab308",
          width: 1,
          opacity: 0.35,
          points: [{ x: 0.1, y: 0.2 }],
          rects: [{ x: 0.1, y: 0.2, width: 0.25, height: 0.04 }],
        },
      ],
    });

    expect(exportedBytes.byteLength).toBeGreaterThan(sourceBytes.byteLength);
  });

  it("exports an annotated PDF without mutating the source document", async () => {
    const sourceDoc = await PDFDocument.create();
    sourceDoc.addPage([600, 800]);
    const sourceBytes = await sourceDoc.save();

    const exportedBytes = await exportAnnotatedPdf(sourceBytes, {
      1: [
        {
          id: "st-1",
          color: "#ef4444",
          width: 3,
          opacity: 1,
          points: [
            { x: 0.1, y: 0.1 },
            { x: 0.5, y: 0.5 },
            { x: 0.8, y: 0.2 },
          ],
        },
      ],
    });

    expect(exportedBytes.byteLength).toBeGreaterThan(sourceBytes.byteLength);
    const reloaded = await PDFDocument.load(exportedBytes);
    expect(reloaded.getPageCount()).toBe(1);
  });
});
