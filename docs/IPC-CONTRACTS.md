# IPC Contracts

All communication between Electron renderer and main processes flows through a typed, restricted preload bridge.

## Conceptual `DesktopAPI` Surface

```ts
interface DesktopAPI {
  overlay: {
    activate(): Promise<void>;
    deactivate(): Promise<void>;
    setClickThrough(enabled: boolean): Promise<void>;
    clear(): Promise<void>;
  };

  screenshot: {
    captureRegion(): Promise<string>;
    captureScreen(): Promise<string>;
  };

  project: {
    open(): Promise<string | null>;
    save(data: unknown): Promise<void>;
  };

  system: {
    getDisplays(): Promise<DisplayInfo[]>;
  };
}
```

## Security & Validation Rules

1. Never expose `ipcRenderer` directly to the renderer.
2. Validate every inbound payload with Zod schemas in the main process.
3. Enforce payload size limits on all IPC channels.
4. Never accept arbitrary filesystem paths from the renderer without dialog/allowlist validation.
5. Check and surface OS permission prompts explicitly (screen capture, microphone, accessibility/global shortcuts on macOS).
6. Keep `contextIsolation: true`, `nodeIntegration: false`, and strict CSP enabled on all windows.
