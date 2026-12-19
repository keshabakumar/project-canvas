# Security Policy

## Architectural Security Baseline

Project Canvas runs as a local-only desktop application built on Electron. All implementations must maintain these baseline controls:

- `contextIsolation: true` and `nodeIntegration: false` on every `BrowserWindow`
- Strict Content Security Policy (CSP)
- No direct exposure of `ipcRenderer` or unrestricted filesystem APIs to renderer code
- Runtime validation (Zod) and size limits on all IPC payloads
- Explicit path validation before reading or writing local files
- Explicit OS permission checks before screen capture or microphone access

## Reporting a Vulnerability

Please report security issues privately via GitHub Security Advisories on this repository once enabled, or contact the repository owner directly rather than opening a public issue with exploit details.
