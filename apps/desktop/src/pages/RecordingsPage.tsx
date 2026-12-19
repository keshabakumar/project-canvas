import React, { useCallback, useEffect, useRef, useState } from "react";
import { FolderOpen, Mic, MicOff, Square, Trash2, Video } from "lucide-react";
import {
  formatBytes,
  formatDuration,
  selectSupportedMimeType,
} from "@project-canvas/media-engine";
import type { CaptureSourceInfo, RecordingRecord } from "@project-canvas/shared-types";
import { useAppStore } from "../stores/useAppStore";

export function RecordingsPage(): React.ReactElement {
  const setStatusMessage = useAppStore((s) => s.setStatusMessage);

  const [sources, setSources] = useState<CaptureSourceInfo[]>([]);
  const [selectedSourceId, setSelectedSourceId] = useState("");
  const [includeMic, setIncludeMic] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recordings, setRecordings] = useState<RecordingRecord[]>([]);
  const [ffmpegAvailable, setFfmpegAvailable] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const startedAtRef = useRef(0);

  const refreshLibrary = useCallback(async () => {
    if (!window.desktopAPI) return;
    const list = await window.desktopAPI.recording.list();
    setRecordings(list);
  }, []);

  const refreshSources = useCallback(() => {
    if (!window.desktopAPI) return;
    void window.desktopAPI.recording
      .listSources()
      .then((list) => {
        setSources(list);
        if (list[0]) setSelectedSourceId((prev) => prev || list[0]!.id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to list capture sources"));
  }, []);

  useEffect(() => {
    if (!window.desktopAPI) return;
    refreshSources();
    void refreshLibrary();
    void window.desktopAPI.system.checkFfmpeg().then(setFfmpegAvailable).catch(() => {});
  }, [refreshLibrary, refreshSources]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((Date.now() - startedAtRef.current) / 1000);
    }, 500);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  const startRecording = async () => {
    if (!window.desktopAPI) {
      setStatusMessage("Screen recording runs inside the Electron desktop app");
      return;
    }

    try {
      setError(null);
      const sourceId = selectedSourceId || sources[0]?.id;
      if (!sourceId) {
        setStatusMessage("No capture source available");
        return;
      }

      const displayStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: "desktop",
            chromeMediaSourceId: sourceId,
          },
        } as unknown as MediaTrackConstraints,
      });

      const tracks = [...displayStream.getVideoTracks()];
      if (includeMic) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          tracks.push(...micStream.getAudioTracks());
        } catch {
          setStatusMessage("Microphone unavailable — recording screen only");
        }
      }

      const combined = new MediaStream(tracks);
      streamRef.current = combined;

      const { id } = await window.desktopAPI.recording.start();
      activeIdRef.current = id;

      const mimeType = selectSupportedMimeType((m) => MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(combined, { mimeType });
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0 && activeIdRef.current) {
          void event.data.arrayBuffer().then((buf) => {
            if (activeIdRef.current) {
              void window.desktopAPI?.recording.appendChunk(
                activeIdRef.current,
                new Uint8Array(buf),
              );
            }
          });
        }
      };

      recorder.onstop = () => {
        const recId = activeIdRef.current;
        const duration = Math.max(1, (Date.now() - startedAtRef.current) / 1000);
        activeIdRef.current = null;
        combined.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (recId) {
          void window.desktopAPI?.recording.stop(recId, duration).then(() => {
            void refreshLibrary();
            setStatusMessage("Recording saved locally");
          });
        }
      };

      startedAtRef.current = Date.now();
      setElapsedSeconds(0);
      setIsRecording(true);
      recorder.start(1000); // Stream chunks to disk every second
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to start recording";
      setError(msg);
      setStatusMessage(msg);
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    recorderRef.current?.stop();
    recorderRef.current = null;
  };

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-6 px-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-medium tracking-[-0.02em]" style={{ color: "var(--text-primary)" }}>
            Recordings
          </h2>
          <p className="mt-1 text-[13px]" style={{ color: "var(--text-secondary)" }}>
            Disk-backed screen and microphone recording saved locally in WebM format
          </p>
        </div>
        <span className="text-[12px]" style={{ color: "var(--text-muted)" }}>
          FFmpeg: {ffmpegAvailable === null ? "—" : ffmpegAvailable ? "Detected on PATH" : "Not installed (WebM mode)"}
        </span>
      </div>

      {/* Capture controls */}
      <section
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedSourceId}
            onChange={(e) => setSelectedSourceId(e.target.value)}
            disabled={isRecording || sources.length === 0}
            className="h-9 rounded-md border px-3 text-[12px]"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {sources.length === 0 ? (
              <option value="">Desktop capture (Electron required)</option>
            ) : (
              sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.kind === "screen" ? "Screen: " : "Window: "}
                  {s.name}
                </option>
              ))
            )}
          </select>

          <button
            type="button"
            disabled={isRecording}
            onClick={refreshSources}
            className="flex h-9 items-center rounded-md border px-2.5 text-[12px]"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            Refresh
          </button>

          <button
            type="button"
            disabled={isRecording}
            onClick={() => setIncludeMic((m) => !m)}
            className="flex h-9 items-center gap-1.5 rounded-md border px-3 text-[12px]"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
              color: includeMic ? "var(--text-primary)" : "var(--text-muted)",
            }}
          >
            {includeMic ? <Mic size={14} strokeWidth={1.5} /> : <MicOff size={14} strokeWidth={1.5} />}
            <span>{includeMic ? "Mic on" : "Mic off"}</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {isRecording ? (
            <span className="tabular-nums text-[13px] font-medium" style={{ color: "var(--status-danger)" }}>
              REC {formatDuration(elapsedSeconds)}
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => (isRecording ? stopRecording() : void startRecording())}
            className="flex h-9 items-center gap-2 rounded-md px-4 text-[12px] font-medium"
            style={{
              backgroundColor: isRecording ? "var(--status-danger)" : "var(--accent)",
              color: "#ffffff",
            }}
          >
            {isRecording ? <Square size={13} strokeWidth={1.5} /> : <Video size={14} strokeWidth={1.5} />}
            <span>{isRecording ? "Stop recording" : "Start recording"}</span>
          </button>
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border px-4 py-2.5 text-[12px]"
          style={{
            borderColor: "var(--status-danger)",
            color: "var(--status-danger)",
            backgroundColor: "rgba(239, 68, 68, 0.08)",
          }}
        >
          {error}
        </div>
      ) : null}

      {/* Library */}
      <section
        className="overflow-hidden rounded-xl border"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div
          className="flex h-11 items-center justify-between border-b px-5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <span className="text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
            Saved recordings
          </span>
          <span className="tabular-nums text-[11px]" style={{ color: "var(--text-muted)" }}>
            {recordings.length} {recordings.length === 1 ? "file" : "files"}
          </span>
        </div>

        {recordings.length === 0 ? (
          <div className="px-6 py-14 text-center text-[12px]" style={{ color: "var(--text-muted)" }}>
            No recordings saved yet. Chunks stream directly to disk every second during capture.
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
            {recordings.map((rec) => (
              <div key={rec.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
                    {rec.filePath.split(/[/\\]/).pop() ?? rec.id}
                  </div>
                  <div className="tabular-nums text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {formatDuration(rec.durationSeconds)} · {formatBytes(rec.sizeBytes)} ·{" "}
                    {new Date(rec.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    title="Show in folder"
                    onClick={() => void window.desktopAPI?.recording.reveal(rec.filePath)}
                    className="flex h-8 w-8 items-center justify-center rounded-md border"
                    style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
                  >
                    <FolderOpen size={14} strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    title="Delete recording"
                    onClick={() =>
                      void window.desktopAPI?.recording.delete(rec.id).then(refreshLibrary)
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-md border"
                    style={{ borderColor: "var(--border-subtle)", color: "var(--status-danger)" }}
                  >
                    <Trash2 size={14} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
