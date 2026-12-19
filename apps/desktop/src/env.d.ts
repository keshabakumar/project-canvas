import type { DesktopAPI } from "@project-canvas/shared-types";

declare global {
  interface Window {
    desktopAPI?: DesktopAPI;
  }
}

export {};
