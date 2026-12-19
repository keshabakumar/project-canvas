import { describe, expect, it } from "vitest";
import { formatBytes, formatDuration, selectSupportedMimeType } from "./index";

describe("media-engine helpers", () => {
  it("formats recording durations cleanly", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(75)).toBe("01:15");
    expect(formatDuration(3661)).toBe("1:01:01");
  });

  it("formats byte sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("picks the best supported recording MIME type", () => {
    expect(selectSupportedMimeType((m) => m === "video/webm;codecs=vp8,opus")).toBe(
      "video/webm;codecs=vp8,opus",
    );
    expect(selectSupportedMimeType(() => false)).toBe("video/webm");
  });
});
