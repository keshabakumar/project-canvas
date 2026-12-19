import React from "react";
import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";

export interface WhiteboardSceneData {
  elements?: readonly Record<string, unknown>[];
  appState?: Record<string, unknown>;
  files?: Record<string, unknown>;
}

export interface WhiteboardCanvasProps {
  pageKey: string;
  theme: "dark" | "light";
  initialData?: WhiteboardSceneData;
  onSceneChange?: (scene: WhiteboardSceneData) => void;
}

const EXCALIDRAW_UI_OPTIONS = {
  canvasActions: {
    loadScene: false,
    export: { saveFileToDisk: true },
    toggleTheme: false,
  },
} as const;

function computeSceneSignature(
  elements: readonly { id?: string; version?: number; isDeleted?: boolean }[],
  files: Record<string, unknown>,
  viewBackgroundColor: string,
  gridSize: number | null | undefined,
): string {
  let versionSum = 0;
  let activeCount = 0;
  for (const el of elements) {
    if (!el.isDeleted) activeCount += 1;
    versionSum += el.version ?? 0;
  }
  const fileCount = Object.keys(files).length;
  return `${activeCount}:${elements.length}:${versionSum}:${fileCount}:${viewBackgroundColor}:${gridSize ?? ""}`;
}

export const WhiteboardCanvas = React.memo(function WhiteboardCanvas({
  pageKey,
  theme,
  initialData,
  onSceneChange,
}: WhiteboardCanvasProps): React.ReactElement {
  const onSceneChangeRef = React.useRef(onSceneChange);
  onSceneChangeRef.current = onSceneChange;

  const lastSignatureRef = React.useRef<string>("");
  const debounceTimerRef = React.useRef<number | null>(null);
  const pendingSnapshotRef = React.useRef<WhiteboardSceneData | null>(null);
  const mountedRef = React.useRef(false);

  React.useEffect(() => {
    mountedRef.current = true;
    lastSignatureRef.current = "";
    pendingSnapshotRef.current = null;
    return () => {
      mountedRef.current = false;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (pendingSnapshotRef.current) {
        const pending = pendingSnapshotRef.current;
        pendingSnapshotRef.current = null;
        onSceneChangeRef.current?.(pending);
      }
    };
  }, [pageKey]);

  const safeInitialData = React.useMemo(() => {
    const bg = theme === "dark" ? "#111214" : "#f8f9fb";
    return {
      elements: (initialData?.elements ?? []) as never,
      appState: {
        ...(initialData?.appState ?? {}),
        theme,
        viewBackgroundColor:
          typeof initialData?.appState?.viewBackgroundColor === "string"
            ? initialData.appState.viewBackgroundColor
            : bg,
      } as never,
      files: (initialData?.files ?? {}) as never,
    };
    // Intentionally keyed only by pageKey so active canvas isn't reset on edits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey]);

  const handleChange = React.useCallback(
    (
      elements: readonly Record<string, unknown>[],
      appState: {
        viewBackgroundColor: string;
        gridSize: number | null;
        zoom: { value: number };
        scrollX: number;
        scrollY: number;
      },
      files: Record<string, unknown>,
    ) => {
      if (!mountedRef.current) return;

      const sig = computeSceneSignature(
        elements as readonly { id?: string; version?: number; isDeleted?: boolean }[],
        files,
        appState.viewBackgroundColor,
        appState.gridSize,
      );

      // First callback right after mount just records the baseline signature — never triggers setState
      if (lastSignatureRef.current === "") {
        lastSignatureRef.current = sig;
        return;
      }

      if (sig === lastSignatureRef.current) {
        return;
      }
      lastSignatureRef.current = sig;

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      const snapshot: WhiteboardSceneData = {
        elements,
        appState: {
          viewBackgroundColor: appState.viewBackgroundColor,
          gridSize: appState.gridSize,
          zoom: appState.zoom,
          scrollX: appState.scrollX,
          scrollY: appState.scrollY,
        },
        files,
      };
      pendingSnapshotRef.current = snapshot;
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        pendingSnapshotRef.current = null;
        if (mountedRef.current) {
          onSceneChangeRef.current?.(snapshot);
        }
      }, 250);
    },
    [],
  );

  return (
    <div style={{ width: "100%", height: "100%" }}>
      <Excalidraw
        key={pageKey}
        theme={theme}
        initialData={safeInitialData}
        onChange={handleChange as never}
        UIOptions={EXCALIDRAW_UI_OPTIONS}
      />
    </div>
  );
});
