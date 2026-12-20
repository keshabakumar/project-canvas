import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FolderOpen,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import pdfWorkerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import {
  exportAnnotatedPdf,
  type PdfAnnotationStroke,
  type PdfAnnotationsByPage,
} from "@project-canvas/pdf-engine";
import { ANNOTATION_COLORS, getToolCursor } from "@project-canvas/drawing-core";
import { useAppStore } from "../stores/useAppStore";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfTextRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function PdfWorkspacePage(): React.ReactElement {
  const lastPickedPdf = useAppStore((s) => s.lastPickedPdf);
  const setLastPickedPdf = useAppStore((s) => s.setLastPickedPdf);
  const setStatusMessage = useAppStore((s) => s.setStatusMessage);

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [zoom, setZoom] = useState(1.25);
  const [color, setColor] = useState<string>(ANNOTATION_COLORS[0]);
  const [pdfTool, setPdfTool] = useState<"pen" | "highlighter" | "text-highlighter" | "text" | "eraser">("pen");
  const [strokeWidth, setStrokeWidth] = useState(2.5);
  const [textInput, setTextInput] = useState("Text");
  const [textFontSize, setTextFontSize] = useState(14);
  const [textRectsByPage, setTextRectsByPage] = useState<Record<number, PdfTextRect[]>>({});
  const [annotations, setAnnotations] = useState<PdfAnnotationsByPage>({});
  const [error, setError] = useState<string | null>(null);

  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const annotCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<PdfAnnotationStroke | null>(null);
  const isDrawingRef = useRef(false);

  const openPdfFromDisk = async () => {
    setError(null);
    if (window.desktopAPI) {
      const picked = await window.desktopAPI.project.pickPdf();
      if (!picked) return;
      try {
        const bytes = await window.desktopAPI.pdf.readBytes(picked);
        setLastPickedPdf(picked);
        setPdfBytes(bytes);
        setAnnotations({});
        setPageNumber(1);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load PDF");
      }
      return;
    }

    // Browser preview fallback using native file input
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/pdf";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const bytes = new Uint8Array(await file.arrayBuffer());
      setLastPickedPdf(file.name);
      setPdfBytes(bytes);
      setAnnotations({});
      setPageNumber(1);
    };
    input.click();
  };

  useEffect(() => {
    if (!pdfBytes) {
      setPdfDoc(null);
      setPageCount(0);
      return;
    }
    let cancelled = false;
    const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() });
    void loadingTask.promise
      .then((doc) => {
        if (cancelled) return;
        setPdfDoc(doc);
        setPageCount(doc.numPages);
        setPageNumber(1);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to parse PDF");
        }
      });

    return () => {
      cancelled = true;
      void loadingTask.destroy();
    };
  }, [pdfBytes]);

  // Load previously picked PDF inside Electron if available
  useEffect(() => {
    if (!pdfBytes && lastPickedPdf && window.desktopAPI) {
      void window.desktopAPI.pdf
        .readBytes(lastPickedPdf)
        .then(setPdfBytes)
        .catch(() => {});
    }
  }, [lastPickedPdf, pdfBytes]);

  const redrawAnnotations = useCallback(
    (active: PdfAnnotationStroke | null) => {
      const canvas = annotCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const pageStrokes = annotations[pageNumber] ?? [];
      const toDraw = active ? [...pageStrokes, active] : pageStrokes;

      for (const stroke of toDraw) {
        ctx.save();
        ctx.globalAlpha = stroke.opacity;

        if (stroke.kind === "text" && stroke.text && stroke.points[0]) {
          const point = stroke.points[0];
          ctx.fillStyle = stroke.color;
          ctx.font = `${(stroke.fontSize ?? 14) * zoom}px sans-serif`;
          ctx.textBaseline = "top";
          ctx.fillText(stroke.text, point.x * canvas.width, point.y * canvas.height);
          ctx.restore();
          continue;
        }

        if (stroke.kind === "text-highlight" && stroke.rects) {
          ctx.fillStyle = stroke.color;
          for (const rect of stroke.rects) {
            ctx.fillRect(
              rect.x * canvas.width,
              rect.y * canvas.height,
              rect.width * canvas.width,
              rect.height * canvas.height,
            );
          }
          ctx.restore();
          continue;
        }

        if (stroke.points.length < 2) {
          ctx.restore();
          continue;
        }
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.width * zoom;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        const first = stroke.points[0]!;
        ctx.moveTo(first.x * canvas.width, first.y * canvas.height);
        for (let i = 1; i < stroke.points.length; i += 1) {
          const pt = stroke.points[i]!;
          ctx.lineTo(pt.x * canvas.width, pt.y * canvas.height);
        }
        ctx.stroke();
        ctx.restore();
      }
    },
    [annotations, pageNumber, zoom],
  );

  useEffect(() => {
    if (!pdfDoc || !pdfCanvasRef.current || !annotCanvasRef.current) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    void pdfDoc.getPage(pageNumber).then((page) => {
      if (cancelled || !pdfCanvasRef.current || !annotCanvasRef.current) return;
      const viewport = page.getViewport({ scale: zoom });
      const pdfCanvas = pdfCanvasRef.current;
      const annotCanvas = annotCanvasRef.current;
      pdfCanvas.width = Math.ceil(viewport.width);
      pdfCanvas.height = Math.ceil(viewport.height);
      annotCanvas.width = pdfCanvas.width;
      annotCanvas.height = pdfCanvas.height;

      const ctx = pdfCanvas.getContext("2d");
      if (!ctx) return;
      renderTask = page.render({ canvasContext: ctx, viewport, canvas: pdfCanvas });
      void page.getTextContent().then((content) => {
        if (cancelled) return;
        const rects: PdfTextRect[] = [];
        for (const item of content.items) {
          if (!("str" in item) || !item.str.trim()) continue;
          const transform = item.transform;
          if (!Array.isArray(transform) || transform.length < 6) continue;
          const point = viewport.convertToViewportPoint(transform[4]!, transform[5]!);
          const fontHeight = Math.max(6, Math.abs(item.height ?? transform[3]!) * viewport.scale);
          const itemWidth = Math.max(2, Math.abs(item.width) * viewport.scale);
          rects.push({
            x: point[0] / pdfCanvas.width,
            y: Math.max(0, (point[1] - fontHeight) / pdfCanvas.height),
            width: itemWidth / pdfCanvas.width,
            height: fontHeight / pdfCanvas.height,
          });
        }
        setTextRectsByPage((prev) => ({ ...prev, [pageNumber]: rects }));
      }).catch(() => {});
      void renderTask.promise
        .then(() => {
          if (!cancelled) redrawAnnotations(null);
        })
        .catch((err) => {
          if (err && typeof err === "object" && (err as { name?: string }).name === "RenderingCancelledException") {
            return;
          }
          if (!cancelled) {
            setError(err instanceof Error ? err.message : "PDF render failed");
          }
        });
    });

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, pageNumber, zoom, redrawAnnotations]);

  useEffect(() => {
    redrawAnnotations(activeStrokeRef.current);
  }, [redrawAnnotations]);

  const normalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || !pdfDoc) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = normalizedPoint(e);
    if (pdfTool === "eraser") {
      isDrawingRef.current = true;
      setAnnotations((prev) => {
        const list = prev[pageNumber] ?? [];
        const next = list.filter((st) => {
          if (st.kind === "text" && st.points[0]) {
            const textPoint = st.points[0];
            return !(pt.x >= textPoint.x - 0.03 && pt.x <= textPoint.x + 0.2 && pt.y >= textPoint.y - 0.03 && pt.y <= textPoint.y + 0.06);
          }
          if (st.kind === "text-highlight" && st.rects) {
            return !st.rects.some((rect) => pt.x >= rect.x && pt.x <= rect.x + rect.width && pt.y >= rect.y && pt.y <= rect.y + rect.height);
          }
          return !st.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 0.03);
        });
        return next.length === list.length ? prev : { ...prev, [pageNumber]: next };
      });
      return;
    }
    if (pdfTool === "text") {
      const value = textInput.trim();
      if (value) {
        setAnnotations((prev) => ({
          ...prev,
          [pageNumber]: [
            ...(prev[pageNumber] ?? []),
            {
              id: `pdf-text-${Date.now()}`,
              kind: "text",
              color,
              width: 1,
              opacity: 1,
              text: value,
              fontSize: textFontSize,
              points: [pt],
            },
          ],
        }));
      }
      return;
    }

    isDrawingRef.current = true;
    if (pdfTool === "text-highlighter") {
      activeStrokeRef.current = {
        id: `pdf-text-highlight-${Date.now()}`,
        kind: "text-highlight",
        color,
        width: 1,
        opacity: 0.35,
        points: [pt],
        rects: [],
      };
      return;
    }

    const isHighlight = pdfTool === "highlighter";
    activeStrokeRef.current = {
      id: `pdf-st-${Date.now()}`,
      color,
      width: isHighlight ? strokeWidth * 4 : strokeWidth,
      opacity: isHighlight ? 0.35 : 0.92,
      points: [pt],
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const pt = normalizedPoint(e);
    if (pdfTool === "eraser") {
      setAnnotations((prev) => {
        const list = prev[pageNumber] ?? [];
        const next = list.filter((st) => {
          if (st.kind === "text" && st.points[0]) {
            const textPoint = st.points[0];
            return !(pt.x >= textPoint.x - 0.03 && pt.x <= textPoint.x + 0.2 && pt.y >= textPoint.y - 0.03 && pt.y <= textPoint.y + 0.06);
          }
          if (st.kind === "text-highlight" && st.rects) {
            return !st.rects.some((rect) => pt.x >= rect.x && pt.x <= rect.x + rect.width && pt.y >= rect.y && pt.y <= rect.y + rect.height);
          }
          return !st.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 0.03);
        });
        return next.length === list.length ? prev : { ...prev, [pageNumber]: next };
      });
      return;
    }
    if (!activeStrokeRef.current) return;
    activeStrokeRef.current.points.push(pt);

    if (pdfTool === "text-highlighter") {
      const rects = textRectsByPage[pageNumber] ?? [];
      const stroke = activeStrokeRef.current;
      const previousPoint = stroke.points.at(-2) ?? stroke.points[0]!;
      const hitPoints: { x: number; y: number }[] = [];
      for (let step = 0; step <= 12; step += 1) {
        const amount = step / 12;
        hitPoints.push({
          x: previousPoint.x + (pt.x - previousPoint.x) * amount,
          y: previousPoint.y + (pt.y - previousPoint.y) * amount,
        });
      }
      stroke.rects = [
        ...stroke.rects ?? [],
        ...rects.filter((rect) => hitPoints.some((hit) =>
          hit.x >= rect.x &&
          hit.x <= rect.x + rect.width &&
          hit.y >= rect.y &&
          hit.y <= rect.y + rect.height,
        )),
      ].filter((rect, index, all) =>
        all.findIndex((candidate) =>
          candidate.x === rect.x && candidate.y === rect.y &&
          candidate.width === rect.width && candidate.height === rect.height,
        ) === index,
      );
    }

    redrawAnnotations(activeStrokeRef.current);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (finished.kind === "text-highlight") {
      if ((finished.rects?.length ?? 0) > 0) {
        setAnnotations((prev) => ({
          ...prev,
          [pageNumber]: [...(prev[pageNumber] ?? []), finished],
        }));
      }
      return;
    }
    if (finished.points.length >= 2) {
      setAnnotations((prev) => ({
        ...prev,
        [pageNumber]: [...(prev[pageNumber] ?? []), finished],
      }));
    }
  };

  const handleDropPdf = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.name.toLowerCase().endsWith(".pdf")) return;
    setError(null);
    const bytes = new Uint8Array(await file.arrayBuffer());
    setLastPickedPdf(file.name);
    setPdfBytes(bytes);
    setAnnotations({});
    setPageNumber(1);
  };

  const handleExportAnnotated = async () => {
    if (!pdfBytes) return;
    try {
      const exported = await exportAnnotatedPdf(pdfBytes, annotations);
      const baseName = (lastPickedPdf?.split(/[/\\]/).pop() ?? "document.pdf").replace(
        /\.pdf$/i,
        "",
      );
      const outName = `${baseName}-annotated.pdf`;

      if (window.desktopAPI) {
        const res = await window.desktopAPI.pdf.saveAnnotated(outName, exported);
        if (!res.canceled && res.filePath) {
          setStatusMessage(`Exported ${res.filePath.split(/[/\\]/).pop() ?? outName}`);
        }
        return;
      }

      const blob = new Blob([exported.buffer.slice(exported.byteOffset, exported.byteOffset + exported.byteLength) as ArrayBuffer], {
        type: "application/pdf",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = outName;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage(`Downloaded ${outName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF export failed");
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Toolbar */}
      <div
        className="flex h-12 shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4"
        style={{ backgroundColor: "var(--bg-sidebar)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void openPdfFromDisk()}
            className="flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-medium"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <FolderOpen size={14} strokeWidth={1.5} />
            <span>Open PDF</span>
          </button>

          {pdfDoc ? (
            <>
              <div className="ml-2 flex items-center gap-1">
                <button
                  type="button"
                  disabled={pageNumber <= 1}
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-md disabled:opacity-40"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <ChevronLeft size={15} strokeWidth={1.5} />
                </button>
                <span className="tabular-nums text-[12px]" style={{ color: "var(--text-primary)" }}>
                  {pageNumber} / {pageCount}
                </span>
                <button
                  type="button"
                  disabled={pageNumber >= pageCount}
                  onClick={() => setPageNumber((p) => Math.min(pageCount, p + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-md disabled:opacity-40"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <ChevronRight size={15} strokeWidth={1.5} />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  className="flex h-8 w-8 items-center justify-center rounded-md"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <ZoomOut size={14} strokeWidth={1.5} />
                </button>
                <span className="tabular-nums text-[12px]" style={{ color: "var(--text-muted)" }}>
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  className="flex h-8 w-8 items-center justify-center rounded-md"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <ZoomIn size={14} strokeWidth={1.5} />
                </button>
              </div>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {(["pen", "highlighter", "text-highlighter", "text", "eraser"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setPdfTool(t)}
              className="h-7 rounded-md border px-2 text-[11px] font-medium capitalize"
              style={{
                borderColor: pdfTool === t ? "var(--accent)" : "var(--border-subtle)",
                backgroundColor: pdfTool === t ? "var(--accent-soft)" : "var(--bg-surface)",
                color: pdfTool === t ? "var(--accent-text)" : "var(--text-secondary)",
              }}
            >
              {t === "text-highlighter" ? "Text highlight" : t}
            </button>
          ))}
          {pdfTool === "text" ? (
            <>
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Text to place"
                className="h-7 w-28 rounded-md border bg-transparent px-2 text-[11px]"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
              />
              <input
                type="number"
                min={6}
                max={72}
                value={textFontSize}
                onChange={(e) => setTextFontSize(Math.max(6, Math.min(72, Number(e.target.value) || 14)))}
                title="Text size"
                className="h-7 w-12 rounded-md border bg-transparent px-1 text-[11px]"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
              />
            </>
          ) : null}
          <input
            type="range"
            min={1}
            max={10}
            step={0.5}
            value={strokeWidth}
            title={`Stroke width ${strokeWidth}px`}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
            className="w-16 accent-[#3b82f6]"
          />
          {ANNOTATION_COLORS.slice(0, 5).map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => setColor(swatch)}
              aria-label={`Ink color ${swatch}`}
              className="flex h-6 w-6 items-center justify-center rounded-full border"
              style={{ borderColor: color === swatch ? "var(--text-primary)" : "var(--border-subtle)" }}
            >
              <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: swatch }} />
            </button>
          ))}
          <button
            type="button"
            title="Undo last stroke on page"
            onClick={() =>
              setAnnotations((prev) => ({
                ...prev,
                [pageNumber]: (prev[pageNumber] ?? []).slice(0, -1),
              }))
            }
            className="flex h-8 w-8 items-center justify-center rounded-md"
            style={{ color: "var(--text-secondary)" }}
          >
            <RotateCcw size={14} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            title="Clear page annotations"
            onClick={() => setAnnotations((prev) => ({ ...prev, [pageNumber]: [] }))}
            className="flex h-8 w-8 items-center justify-center rounded-md"
            style={{ color: "var(--text-secondary)" }}
          >
            <Trash2 size={14} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            disabled={!pdfBytes}
            onClick={() => void handleExportAnnotated()}
            className="flex h-8 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium disabled:opacity-40"
            style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
          >
            <Download size={14} strokeWidth={1.5} />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Viewer stage (also accepts drag-and-drop PDFs) */}
      <div
        className="flex flex-1 items-start justify-center overflow-auto p-6"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => void handleDropPdf(e)}
      >
        {error ? (
          <div className="rounded-xl border px-5 py-4 text-[13px]" style={{ borderColor: "var(--status-danger)", color: "var(--status-danger)" }}>
            {error}
          </div>
        ) : !pdfDoc ? (
          <div
            className="my-auto flex max-w-md flex-col items-center rounded-xl border px-8 py-12 text-center"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <FolderOpen size={24} strokeWidth={1.5} style={{ color: "var(--text-muted)" }} />
            <h2 className="mt-4 text-[15px] font-medium" style={{ color: "var(--text-primary)" }}>
              Open a local PDF to annotate
            </h2>
            <p className="mt-1.5 text-[12px]" style={{ color: "var(--text-secondary)" }}>
              Annotations stay on a normalized overlay layer and export to a fresh PDF copy via pdf-lib without modifying your original file
            </p>
            <button
              type="button"
              onClick={() => void openPdfFromDisk()}
              className="mt-5 flex h-9 items-center gap-2 rounded-md px-4 text-[12px] font-medium"
              style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
            >
              <FolderOpen size={14} strokeWidth={1.5} />
              <span>Choose PDF</span>
            </button>
          </div>
        ) : (
          <div className="relative rounded-md border" style={{ borderColor: "var(--border-strong)" }}>
            <canvas ref={pdfCanvasRef} className="block" />
            <canvas
              ref={annotCanvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="absolute inset-0"
              style={{ touchAction: "none", cursor: getToolCursor(pdfTool === "text-highlighter" ? "text" : pdfTool, color) }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
