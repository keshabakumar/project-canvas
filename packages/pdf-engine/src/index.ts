import { PDFDocument, rgb, type RGB } from "pdf-lib";

export interface NormalizedPoint {
  x: number; // 0..1 across page width
  y: number; // 0..1 across page height (top-down)
}

export interface PdfAnnotationStroke {
  id: string;
  color: string;
  width: number; // thickness in PDF points
  opacity: number;
  points: NormalizedPoint[];
}

export type PdfAnnotationsByPage = Record<number, PdfAnnotationStroke[]>;

export function hexToPdfRgb(hex: string): RGB {
  const normalized = hex.replace("#", "");
  if (normalized.length !== 6) {
    return rgb(0.94, 0.27, 0.27);
  }
  const r = Number.parseInt(normalized.slice(0, 2), 16) / 255;
  const g = Number.parseInt(normalized.slice(2, 4), 16) / 255;
  const b = Number.parseInt(normalized.slice(4, 6), 16) / 255;
  return rgb(
    Number.isFinite(r) ? r : 0,
    Number.isFinite(g) ? g : 0,
    Number.isFinite(b) ? b : 0,
  );
}

/**
 * Exports a copy of `sourcePdfBytes` with normalized annotation strokes burned
 * onto each matching 1-indexed page. Never mutates the original file bytes.
 */
export async function exportAnnotatedPdf(
  sourcePdfBytes: Uint8Array,
  annotationsByPage: PdfAnnotationsByPage,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(sourcePdfBytes);
  const pages = doc.getPages();

  for (const [pageNumberStr, strokes] of Object.entries(annotationsByPage)) {
    const pageIndex = Number(pageNumberStr) - 1;
    const page = pages[pageIndex];
    if (!page || !strokes || strokes.length === 0) continue;

    const { width, height } = page.getSize();

    for (const stroke of strokes) {
      if (stroke.points.length < 2) continue;
      const color = hexToPdfRgb(stroke.color);

      for (let i = 1; i < stroke.points.length; i += 1) {
        const a = stroke.points[i - 1];
        const b = stroke.points[i];
        if (!a || !b) continue;
        page.drawLine({
          start: { x: a.x * width, y: (1 - a.y) * height },
          end: { x: b.x * width, y: (1 - b.y) * height },
          thickness: stroke.width,
          color,
          opacity: stroke.opacity,
        });
      }
    }
  }

  return doc.save();
}
