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

export function WhiteboardCanvas({
  pageKey,
  theme,
  initialData,
  onSceneChange,
}: WhiteboardCanvasProps): React.ReactElement {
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
    // Intentionally keyed only by pageKey so active canvas isn't reset on every edit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey]);

  return (
    <div style={{ width: "100%", height: "100%" }}>
      <Excalidraw
        key={pageKey}
        theme={theme}
        initialData={safeInitialData}
        onChange={(elements, appState, files) => {
          onSceneChange?.({
            elements: elements as unknown as readonly Record<string, unknown>[],
            appState: {
              viewBackgroundColor: appState.viewBackgroundColor,
              gridSize: appState.gridSize,
              zoom: appState.zoom,
              scrollX: appState.scrollX,
              scrollY: appState.scrollY,
            },
            files: files as unknown as Record<string, unknown>,
          });
        }}
        UIOptions={{
          canvasActions: {
            loadScene: false,
            export: { saveFileToDisk: true },
            toggleTheme: false,
          },
        }}
      />
    </div>
  );
}
