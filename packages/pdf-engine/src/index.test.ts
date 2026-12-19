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
