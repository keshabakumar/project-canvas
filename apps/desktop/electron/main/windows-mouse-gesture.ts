import { spawn, type ChildProcessByStdio } from "node:child_process";
import type { Readable, Writable } from "node:stream";

export type WindowsMouseGestureEvent =
  | { type: "down"; x: number; y: number; double: boolean }
  | { type: "move"; x: number; y: number }
  | { type: "up"; x: number; y: number };

export class WindowsMouseGestureDetector {
  private process: ChildProcessByStdio<Writable, Readable, null> | null = null;
  private buffer = "";

  constructor(private readonly onEvent: (event: WindowsMouseGestureEvent) => void) {}

  start(): void {
    if (this.process) return;
    if (process.platform !== "win32") return;

    const child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "-"], {
      stdio: ["pipe", "pipe", "ignore"],
      windowsHide: true,
    });
    this.process = child;

    child.stdout.on("data", (chunk: Buffer) => {
      this.buffer += chunk.toString("utf8");
      let newline = this.buffer.indexOf("\n");
      while (newline >= 0) {
        const line = this.buffer.slice(0, newline).trim();
        this.buffer = this.buffer.slice(newline + 1);
        if (line) {
          try {
            const event = JSON.parse(line) as WindowsMouseGestureEvent;
            this.onEvent(event);
          } catch {
            // Ignore incomplete or unrelated PowerShell output.
          }
        }
        newline = this.buffer.indexOf("\n");
      }
    });

    child.stdin.write(String.raw`
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class ProjectCanvasMouseApi {
  [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int vKey);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT lpPoint);
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
}
"@
$lastLeft = $false
$lastDown = $null
$lastUpAt = [DateTime]::MinValue
$lastUpPos = @(0, 0)
while ($true) {
  $left = ([ProjectCanvasMouseApi]::GetAsyncKeyState(1) -band 0x8000) -ne 0
  $p = New-Object ProjectCanvasMouseApi+POINT
  [void][ProjectCanvasMouseApi]::GetCursorPos([ref]$p)
  if ($left -and -not $lastLeft) {
    $double = (([DateTime]::Now - $lastUpAt).TotalMilliseconds -lt 420)
    if ($double) {
      $distance = [Math]::Sqrt([Math]::Pow($p.X - $lastUpPos[0], 2) + [Math]::Pow($p.Y - $lastUpPos[1], 2))
      $double = $distance -lt 18
    }
    $payload = @{ type = "down"; x = $p.X; y = $p.Y; double = $double } | ConvertTo-Json -Compress
    [Console]::WriteLine($payload)
    $lastDown = @($p.X, $p.Y)
  }
  elseif (-not $left -and $lastLeft) {
    $payload = @{ type = "up"; x = $p.X; y = $p.Y } | ConvertTo-Json -Compress
    [Console]::WriteLine($payload)
    $lastUpAt = [DateTime]::Now
    $lastUpPos = @($p.X, $p.Y)
  }
  elseif ($left -and $lastDown) {
    $distance = [Math]::Sqrt([Math]::Pow($p.X - $lastDown[0], 2) + [Math]::Pow($p.Y - $lastDown[1], 2))
    if ($distance -gt 8) {
      $payload = @{ type = "move"; x = $p.X; y = $p.Y } | ConvertTo-Json -Compress
      [Console]::WriteLine($payload)
    }
  }
  $lastLeft = $left
  Start-Sleep -Milliseconds 12
}
`);
  }

  stop(): void {
    if (!this.process) return;
    this.process.stdin.destroy();
    this.process.kill();
    this.process = null;
    this.buffer = "";
  }
}
